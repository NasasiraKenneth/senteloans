jest.mock("bullmq", () => ({
  Worker: jest.fn(),
  Queue: jest.fn(),
}))

jest.mock("@/lib/queue/redis", () => ({
  createConnection: jest.fn(),
  getSharedConnection: jest.fn(),
}))

const mockQuery = jest.fn()
jest.mock("@/lib/db", () => ({
  runWithoutAuth: jest.fn(async (fn: (client: { query: typeof mockQuery }) => Promise<unknown>) =>
    fn({ query: mockQuery }),
  ),
}))

const mockGetLatestClosing = jest.fn()
jest.mock("@/lib/investments/investment-valuation", () => ({
  getLatestInvestmentClosingValue: (...args: unknown[]) => mockGetLatestClosing(...args),
}))

const mockGetRecipients = jest.fn()
jest.mock("@/lib/notifications/admin-recipients", () => ({
  getInstitutionStaffRecipientsWithPermission: (...args: unknown[]) => mockGetRecipients(...args),
}))

const mockCreateBulk = jest.fn()
jest.mock("@/lib/notifications/notification-service", () => ({
  notificationService: {
    createBulk: (...args: unknown[]) => mockCreateBulk(...args),
  },
}))

const mockEnqueueStaffEmail = jest.fn()
jest.mock("@/lib/email/enqueue-staff-email", () => ({
  enqueueStaffEmail: (...args: unknown[]) => mockEnqueueStaffEmail(...args),
}))

import { processInvestmentJob } from "@/workers/investment.worker"

describe("workers/investment.worker", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateBulk.mockResolvedValue({ ok: true, count: 1 })
    mockEnqueueStaffEmail.mockImplementation(
      async (_staffId: string, _job: unknown, label: string, out: { enqueued: string[] }) => {
        out.enqueued.push(label)
      },
    )
  })

  it("recompute-current-value updates investments.current_value when latest valuation differs", async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: "inv-1", branch_id: "br-1", current_value: 100000, initial_amount: 100000 }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] })
    mockGetLatestClosing.mockResolvedValueOnce(125000)

    const result = await processInvestmentJob({
      kind: "recompute-current-value",
      institutionId: "inst-1",
      investmentId: "inv-1",
    })

    expect(result).toEqual({
      ok: true,
      changed: true,
      previousValue: 100000,
      currentValue: 125000,
    })
    expect(mockQuery).toHaveBeenCalledTimes(2)
    expect(mockQuery.mock.calls[1][0]).toContain("UPDATE investments")
    expect(mockQuery.mock.calls[1][1]).toEqual([125000, "inv-1", "inst-1"])
  })

  it("recompute-current-value skips UPDATE when closing value matches current_value", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: "inv-1", branch_id: "br-1", current_value: 125000, initial_amount: 100000 }],
    })
    mockGetLatestClosing.mockResolvedValueOnce(125000)

    const result = await processInvestmentJob({
      kind: "recompute-current-value",
      institutionId: "inst-1",
      investmentId: "inv-1",
    })

    expect(result).toEqual({
      ok: true,
      changed: false,
      previousValue: 125000,
      currentValue: 125000,
    })
    expect(mockQuery).toHaveBeenCalledTimes(1)
  })

  it("post-monthly-report notifies permitted staff and enqueues emails", async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: "rep-1",
            report_number: "RPT-001",
            report_period: "November-2026",
            opening_value: 100000,
            closing_value: 112000,
            income: 15000,
            expenses: 3000,
            investment_id: "inv-1",
            investment_name: "Treasury Bill",
            investment_number: "INV-001",
            branch_id: "br-1",
            institution_name: "Demo SACCO",
            currency: "UGX",
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] })
    mockGetLatestClosing.mockResolvedValueOnce(112000)
    mockGetRecipients.mockResolvedValueOnce([
      { id: "staff-2", branch_id: "br-1", email: "mgr@sacco.ug", full_name: "Jane Manager" },
    ])

    const result = await processInvestmentJob({
      kind: "post-monthly-report",
      institutionId: "inst-1",
      actorId: "staff-1",
      investmentId: "inv-1",
      reportId: "rep-1",
    })

    expect(result).toMatchObject({
      ok: true,
      staffNotifications: 1,
      emailsEnqueued: 1,
      emailsSkipped: 0,
    })
    expect(mockCreateBulk).toHaveBeenCalledTimes(1)
    expect(mockEnqueueStaffEmail).toHaveBeenCalledTimes(1)
    expect(mockEnqueueStaffEmail.mock.calls[0][1]).toMatchObject({
      to: "mgr@sacco.ug",
      template: "investment.report_posted",
    })
  })

  it("send-status-notification creates staff notifications and enqueues status emails", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "inv-1",
          investment_name: "Treasury Bill",
          investment_number: "INV-001",
          branch_id: "br-1",
          current_value: 112000,
          institution_name: "Demo SACCO",
          currency: "UGX",
        },
      ],
    })
    mockGetRecipients.mockResolvedValueOnce([
      { id: "staff-1", branch_id: "br-1", email: "ops@sacco.ug", full_name: "Ops Lead" },
    ])

    const result = await processInvestmentJob({
      kind: "send-status-notification",
      institutionId: "inst-1",
      investmentId: "inv-1",
      previousStatus: "pending",
      nextStatus: "approved",
    })

    expect(result).toMatchObject({
      ok: true,
      staffNotifications: 1,
      emailsEnqueued: 1,
      emailsSkipped: 0,
    })
    expect(mockCreateBulk).toHaveBeenCalledTimes(1)
    expect(mockEnqueueStaffEmail).toHaveBeenCalledTimes(1)
    expect(mockEnqueueStaffEmail.mock.calls[0][1]).toMatchObject({
      to: "ops@sacco.ug",
      template: "investment.status_changed",
    })
  })
})
