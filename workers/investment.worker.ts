import { Worker, type Job } from "bullmq"
import { createConnection } from "../lib/queue/redis"
import { runWithoutAuth } from "../lib/db"
import { getLatestInvestmentClosingValue } from "../lib/investments/investment-valuation"
import { getInstitutionStaffRecipientsWithPermission } from "../lib/notifications/admin-recipients"
import { notificationService } from "../lib/notifications/notification-service"
import {
  NotificationTemplates,
  type CreateNotificationInput,
} from "../lib/notifications/notification-types"
import { enqueueStaffEmail } from "../lib/email/enqueue-staff-email"
import type { EnqueuedEmailsResult } from "../lib/email/member-emails"
import {
  INVESTMENT_QUEUE_NAME,
  type InvestmentJobData,
  type InvestmentJobName,
} from "../queues/investment.queue"

export type InvestmentWorkerResult =
  | {
      ok: true
      skipped?: boolean
      reason?: string
      changed?: boolean
      previousValue?: number
      currentValue?: number
      staffNotifications?: number
      emailsEnqueued?: number
      emailsSkipped?: number
      errors?: string[]
    }

function investmentLabel(name: string | null | undefined, number: string | null | undefined): string {
  const n = name?.trim()
  if (n) return n
  const num = number?.trim()
  if (num) return num
  return "Investment"
}

async function handleRecomputeCurrentValue(
  data: Extract<InvestmentJobData, { kind: "recompute-current-value" }>,
): Promise<InvestmentWorkerResult> {
  return runWithoutAuth(async (client) => {
    const invRes = await client.query<{
      id: string
      branch_id: string | null
      current_value: string | number | null
      initial_amount: string | number | null
    }>(
      `SELECT id, branch_id, current_value, initial_amount
         FROM investments
        WHERE id = $1 AND institution_id = $2
        LIMIT 1`,
      [data.investmentId, data.institutionId],
    )

    const inv = invRes.rows[0]
    if (!inv) {
      return { ok: true, skipped: true, reason: "investment_not_found" }
    }

    const previousValue = Number(inv.current_value ?? 0)
    const fallbackValue = Number(inv.initial_amount ?? inv.current_value ?? 0)
    const latestClosing = await getLatestInvestmentClosingValue(
      client,
      data.investmentId,
      fallbackValue,
    )

    if (Math.abs(latestClosing - previousValue) < 1e-9) {
      return {
        ok: true,
        changed: false,
        previousValue,
        currentValue: previousValue,
      }
    }

    await client.query(
      `UPDATE investments
          SET current_value = $1,
              updated_at = NOW()
        WHERE id = $2 AND institution_id = $3`,
      [latestClosing, data.investmentId, data.institutionId],
    )

    return {
      ok: true,
      changed: true,
      previousValue,
      currentValue: latestClosing,
    }
  })
}

async function handlePostMonthlyReport(
  data: Extract<InvestmentJobData, { kind: "post-monthly-report" }>,
): Promise<InvestmentWorkerResult> {
  const errors: string[] = []
  let staffNotifications = 0
  const emailResult: EnqueuedEmailsResult = { enqueued: [], skipped: [], errors: [] }

  const payload = await runWithoutAuth(async (client) => {
    const reportRes = await client.query<{
      id: string
      report_number: string | null
      report_period: string | null
      opening_value: string | number | null
      closing_value: string | number | null
      income: string | number | null
      expenses: string | number | null
      investment_id: string
      investment_name: string | null
      investment_number: string | null
      branch_id: string | null
      institution_name: string | null
      currency: string | null
    }>(
      `SELECT
         r.id,
         r.report_number,
         r.report_period,
         r.opening_value,
         r.closing_value,
         r.income,
         r.expenses,
         i.id AS investment_id,
         i.investment_name,
         i.investment_number,
         i.branch_id,
         inst.name AS institution_name,
         COALESCE(c.currency, 'UGX') AS currency
       FROM investment_reports r
       INNER JOIN investments i ON i.id = r.investment_id
       INNER JOIN institutions inst ON inst.id = i.institution_id
       LEFT JOIN config c ON c.institution_id = i.institution_id AND (c.branch_id = i.branch_id OR c.branch_id IS NULL)
       WHERE r.id = $1
         AND r.investment_id = $2
         AND i.institution_id = $3
       ORDER BY (c.branch_id = i.branch_id) DESC NULLS LAST
       LIMIT 1`,
      [data.reportId, data.investmentId, data.institutionId],
    )

    const row = reportRes.rows[0]
    if (!row) return null

    // Ensure tracked current_value stays synced with latest valuation closing value
    const latestClosing = await getLatestInvestmentClosingValue(
      client,
      data.investmentId,
      Number(row.closing_value ?? 0),
    )
    await client.query(
      `UPDATE investments
          SET current_value = $1,
              updated_at = NOW()
        WHERE id = $2 AND institution_id = $3 AND current_value IS DISTINCT FROM $1`,
      [latestClosing, data.investmentId, data.institutionId],
    )

    const recipients = await getInstitutionStaffRecipientsWithPermission(
      client,
      data.institutionId,
      "view_investment_reports",
      { excludeUserId: data.actorId },
    )

    if (recipients.length > 0) {
      const label = investmentLabel(row.investment_name, row.investment_number)
      const period = String(row.report_period || "")
      const closingVal = Number(row.closing_value ?? latestClosing)
      const currency = String(row.currency || "UGX")
      const tpl = NotificationTemplates.investmentReportPostedForStaff(
        label,
        period,
        closingVal,
        row.investment_id,
        row.report_number,
        row.investment_number,
        currency,
      )

      const messages: CreateNotificationInput[] = recipients.map((r) => ({
        institutionId: data.institutionId,
        branchId: r.branch_id ?? row.branch_id ?? "",
        recipientType: "institution_user",
        recipientId: r.id,
        type: "investment_report_posted",
        title: tpl.title,
        message: tpl.message,
        actionUrl: tpl.actionUrl,
        metadata: {
          investment_id: row.investment_id,
          investment_number: row.investment_number ?? undefined,
          investment_name: row.investment_name ?? undefined,
          report_id: row.id,
          report_number: row.report_number ?? undefined,
          report_period: period,
          opening_value: Number(row.opening_value ?? 0),
          closing_value: closingVal,
        },
      }))

      const notifyRes = await notificationService.createBulk(messages, client)
      if (notifyRes.ok) {
        staffNotifications = notifyRes.count ?? messages.length
      } else if (notifyRes.error) {
        errors.push(`staff_notifications:investment_report_posted:${notifyRes.error}`)
      }
    }

    return { row, recipients }
  })

  if (!payload) {
    return { ok: true, skipped: true, reason: "report_not_found" }
  }

  const { row, recipients } = payload
  const label = investmentLabel(row.investment_name, row.investment_number)
  const period = String(row.report_period || "")
  const currency = String(row.currency || "UGX")
  const institutionName = String(row.institution_name || "SenteLoans")

  for (const recipient of recipients) {
    const email = recipient.email?.trim()
    if (!email) continue
    await enqueueStaffEmail(
      recipient.id,
      {
        to: email,
        subject: `Investment Report Posted — ${label}${period ? ` (${period})` : ""}`,
        template: "investment.report_posted",
        kind: "template",
        data: {
          institutionName,
          recipientName: recipient.full_name || "Team Member",
          investmentName: label,
          investmentNumber: row.investment_number ?? undefined,
          reportNumber: row.report_number ?? undefined,
          reportPeriod: period,
          openingValue: Number(row.opening_value ?? 0),
          closingValue: Number(row.closing_value ?? 0),
          income: Number(row.income ?? 0),
          expenses: Number(row.expenses ?? 0),
          currency,
        },
        context: {
          institutionId: data.institutionId,
          branchId: recipient.branch_id ?? row.branch_id ?? undefined,
          actorId: data.actorId,
        },
      },
      `staff:${recipient.id}:investment.report_posted`,
      emailResult,
    )
  }

  errors.push(...emailResult.errors)
  return {
    ok: true,
    staffNotifications,
    emailsEnqueued: emailResult.enqueued.length,
    emailsSkipped: emailResult.skipped.length,
    errors: errors.length > 0 ? errors : undefined,
  }
}

async function handleSendStatusNotification(
  data: Extract<InvestmentJobData, { kind: "send-status-notification" }>,
): Promise<InvestmentWorkerResult> {
  const errors: string[] = []
  let staffNotifications = 0
  const emailResult: EnqueuedEmailsResult = { enqueued: [], skipped: [], errors: [] }

  const payload = await runWithoutAuth(async (client) => {
    const invRes = await client.query<{
      id: string
      investment_name: string | null
      investment_number: string | null
      branch_id: string | null
      current_value: string | number | null
      institution_name: string | null
      currency: string | null
    }>(
      `SELECT
         i.id,
         i.investment_name,
         i.investment_number,
         i.branch_id,
         i.current_value,
         inst.name AS institution_name,
         COALESCE(c.currency, 'UGX') AS currency
       FROM investments i
       INNER JOIN institutions inst ON inst.id = i.institution_id
       LEFT JOIN config c ON c.institution_id = i.institution_id AND (c.branch_id = i.branch_id OR c.branch_id IS NULL)
       WHERE i.id = $1 AND i.institution_id = $2
       ORDER BY (c.branch_id = i.branch_id) DESC NULLS LAST
       LIMIT 1`,
      [data.investmentId, data.institutionId],
    )

    const inv = invRes.rows[0]
    if (!inv) return null

    const recipients = await getInstitutionStaffRecipientsWithPermission(
      client,
      data.institutionId,
      "view_investments",
    )

    if (recipients.length > 0) {
      const label = investmentLabel(inv.investment_name, inv.investment_number)
      const tpl = NotificationTemplates.investmentStatusChangedForStaff(
        label,
        data.previousStatus,
        data.nextStatus,
        inv.id,
        inv.investment_number,
      )

      const messages: CreateNotificationInput[] = recipients.map((r) => ({
        institutionId: data.institutionId,
        branchId: r.branch_id ?? inv.branch_id ?? "",
        recipientType: "institution_user",
        recipientId: r.id,
        type: "investment_status_changed",
        title: tpl.title,
        message: tpl.message,
        actionUrl: tpl.actionUrl,
        metadata: {
          investment_id: inv.id,
          investment_number: inv.investment_number ?? undefined,
          investment_name: inv.investment_name ?? undefined,
          previous_status: data.previousStatus,
          status: data.nextStatus,
        },
      }))

      const notifyRes = await notificationService.createBulk(messages, client)
      if (notifyRes.ok) {
        staffNotifications = notifyRes.count ?? messages.length
      } else if (notifyRes.error) {
        errors.push(`staff_notifications:investment_status_changed:${notifyRes.error}`)
      }
    }

    return { inv, recipients }
  })

  if (!payload) {
    return { ok: true, skipped: true, reason: "investment_not_found" }
  }

  const { inv, recipients } = payload
  const label = investmentLabel(inv.investment_name, inv.investment_number)
  const currency = String(inv.currency || "UGX")
  const institutionName = String(inv.institution_name || "SenteLoans")

  for (const recipient of recipients) {
    const email = recipient.email?.trim()
    if (!email) continue
    await enqueueStaffEmail(
      recipient.id,
      {
        to: email,
        subject: `Investment Status Updated — ${label}`,
        template: "investment.status_changed",
        kind: "template",
        data: {
          institutionName,
          recipientName: recipient.full_name || "Team Member",
          investmentName: label,
          investmentNumber: inv.investment_number ?? undefined,
          previousStatus: data.previousStatus,
          nextStatus: data.nextStatus,
          currentValue: Number(inv.current_value ?? 0),
          currency,
        },
        context: {
          institutionId: data.institutionId,
          branchId: recipient.branch_id ?? inv.branch_id ?? undefined,
        },
      },
      `staff:${recipient.id}:investment.status_changed`,
      emailResult,
    )
  }

  errors.push(...emailResult.errors)
  return {
    ok: true,
    staffNotifications,
    emailsEnqueued: emailResult.enqueued.length,
    emailsSkipped: emailResult.skipped.length,
    errors: errors.length > 0 ? errors : undefined,
  }
}

export async function processInvestmentJob(
  data: InvestmentJobData,
): Promise<InvestmentWorkerResult> {
  switch (data.kind) {
    case "post-monthly-report":
      return handlePostMonthlyReport(data)
    case "recompute-current-value":
      return handleRecomputeCurrentValue(data)
    case "send-status-notification":
      return handleSendStatusNotification(data)
    default: {
      const _exhaustive: never = data
      throw new Error(`unhandled investment job kind: ${JSON.stringify(_exhaustive)}`)
    }
  }
}

export function startInvestmentWorker() {
  const worker = new Worker<InvestmentJobData, unknown, InvestmentJobName>(
    INVESTMENT_QUEUE_NAME,
    async (job: Job<InvestmentJobData, unknown, InvestmentJobName>) => {
      console.log(
        `[investment.worker] job=${job.id} kind=${job.data.kind} investmentId=${(job.data as { investmentId?: string }).investmentId ?? "?"}`,
      )
      return processInvestmentJob(job.data)
    },
    {
      connection: createConnection("investment-worker"),
      concurrency: Number(process.env.INVESTMENT_WORKER_CONCURRENCY || 5),
    },
  )

  worker.on("completed", (job) => {
    console.log(`[investment.worker] completed ${job.id}`)
  })
  worker.on("failed", (job, err) => {
    console.error(`[investment.worker] failed ${job?.id ?? "?"}: ${err.message}`)
  })
  worker.on("error", (err) => {
    console.error(`[investment.worker] error: ${err.message}`)
  })

  return worker
}
