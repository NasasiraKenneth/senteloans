"use client"

import { exportExcelWorkbook, type ExcelSheet } from "@/components/export/excel/excel"

type BranchOption = { id: string; name: string }

export type ChannelLogExportRow = {
  created_at: string
  branch_name?: string | null
  channel: string
  recipient: string
  subject?: string | null
  template?: string | null
  provider?: string | null
  status: string
  provider_message_id?: string | null
  error_message?: string | null
}

type ExportChannelLogsExcelParams = {
  items: ChannelLogExportRow[]
  isSuperAdmin: boolean
  branchIds: string[]
  branches: BranchOption[]
  buildQuery: () => URLSearchParams
  apiPath?: string
}

function toRows(rows: ChannelLogExportRow[]): Array<Array<string>> {
  return rows.map((row) => [
    String(row.created_at || "").replace("T", " ").slice(0, 19),
    String(row.branch_name || "—"),
    String(row.channel || "—").toUpperCase(),
    String(row.recipient || "—"),
    String(row.subject || "—"),
    String(row.template || "—"),
    String(row.provider || "—"),
    String(row.status || "—"),
    String(row.provider_message_id || "—"),
    String(row.error_message || "—"),
  ])
}

export async function exportChannelLogsExcel({
  items,
  isSuperAdmin,
  branchIds,
  branches,
  buildQuery,
  apiPath = "/api/institution/reports/channels",
}: ExportChannelLogsExcelParams): Promise<number> {
  const headers = [
    "Date",
    "Branch",
    "Channel",
    "Recipient",
    "Subject / Preview",
    "Template",
    "Provider",
    "Status",
    "Message ID",
    "Error",
  ]
  const sheets: ExcelSheet[] = []
  let exportedRows = 0

  const addSheet = (name: string, rows: ChannelLogExportRow[]) => {
    sheets.push({
      name,
      title: "Channel Delivery Logs Report",
      headers,
      rows: toRows(rows),
    })
    exportedRows += rows.length
  }

  if (isSuperAdmin) {
    const targetBranchIds = branchIds.length > 0 ? branchIds : branches.map((b) => b.id)
    if (targetBranchIds.length === 0) {
      addSheet("All branches", items)
    } else {
      for (const branchId of targetBranchIds) {
        const label = branches.find((b) => b.id === branchId)?.name || "Branch"
        const q = buildQuery()
        q.set("branches", branchId)
        const res = await fetch(`${apiPath}?${q.toString()}`, { cache: "no-store" })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) continue
        addSheet(label, Array.isArray(data.items) ? (data.items as ChannelLogExportRow[]) : [])
      }
    }
  } else {
    let ownBranchName = branches[0]?.name || "Branch"
    if (!branches[0]?.name) {
      try {
        const res = await fetch("/api/institution/branches", { cache: "no-store" })
        const data = await res.json().catch(() => ({}))
        const first = Array.isArray(data.items) ? data.items[0] : null
        if (first?.name) ownBranchName = String(first.name)
      } catch {
        // fallback label
      }
    }
    addSheet(ownBranchName, items)
  }

  if (sheets.length === 0) return 0
  const stamp = new Date().toISOString().slice(0, 10)
  await exportExcelWorkbook({ filename: `channel-logs-report-${stamp}.xlsx`, sheets })
  return exportedRows
}
