"use client"

import { exportPdfTables, type PdfSection } from "@/components/export/pdf/pdf"
import type { ChannelLogExportRow } from "./excel-export"

type BranchOption = { id: string; name: string }

type ExportChannelLogsPdfParams = {
  items: ChannelLogExportRow[]
  isSuperAdmin: boolean
  branchIds: string[]
  branches: BranchOption[]
  buildQuery: () => URLSearchParams
  apiPath?: string
}

function toSection(sectionName: string | undefined, rows: ChannelLogExportRow[]): PdfSection {
  return {
    title: "Channel Delivery Logs Report",
    sectionName,
    columns: [
      { key: "date", header: "Date" },
      { key: "channel", header: "Channel" },
      { key: "branch", header: "Branch" },
      { key: "recipient", header: "Recipient" },
      { key: "subject", header: "Subject / Preview" },
      { key: "provider", header: "Provider" },
      { key: "status", header: "Status" },
    ],
    rows: rows.map((row) => ({
      date: String(row.created_at || "").replace("T", " ").slice(0, 19),
      channel: String(row.channel || "—").toUpperCase(),
      branch: row.branch_name || "—",
      recipient: row.recipient || "—",
      subject: row.subject || "—",
      provider: row.provider || "—",
      status: row.status || "—",
    })),
  }
}

export async function exportChannelLogsPdf({
  items,
  isSuperAdmin,
  branchIds,
  branches,
  buildQuery,
  apiPath = "/api/institution/reports/channels",
}: ExportChannelLogsPdfParams): Promise<number> {
  const sections: PdfSection[] = []
  let exportedRows = 0

  const addSection = (name: string | undefined, rows: ChannelLogExportRow[]) => {
    sections.push(toSection(name, rows))
    exportedRows += rows.length
  }

  if (isSuperAdmin && branchIds.length > 1) {
    for (const branchId of branchIds) {
      const label = branches.find((b) => b.id === branchId)?.name || "Branch"
      const q = buildQuery()
      q.set("branches", branchId)
      const res = await fetch(`${apiPath}?${q.toString()}`, { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) continue
      addSection(label, Array.isArray(data.items) ? (data.items as ChannelLogExportRow[]) : [])
    }
  } else {
    const activeBranch = branchIds.length === 1 ? branches.find((b) => b.id === branchIds[0]) : null
    addSection(activeBranch?.name, items)
  }

  if (sections.length === 0) return 0
  const stamp = new Date().toISOString().slice(0, 10)
  await exportPdfTables({ filename: `channel-logs-report-${stamp}.pdf`, sections })
  return exportedRows
}
