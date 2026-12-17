"use client"

import { AlertCircle, CheckCircle2, Clock, Copy, Check } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"

export type ChannelLogDetailRow = {
  id: string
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
  metadata?: Record<string, unknown> | null
}

export default function ChannelLogDetail({ row }: { row: ChannelLogDetailRow }) {
  const [copiedId, setCopiedId] = useState(false)

  const copyMessageId = () => {
    if (!row.provider_message_id) return
    navigator.clipboard?.writeText(row.provider_message_id).catch(() => {})
    setCopiedId(true)
    setTimeout(() => setCopiedId(false), 1800)
  }

  const isSent = row.status === "sent" || row.status === "delivered" || row.status === "read"
  const isFailed = row.status === "failed"

  return (
    <div className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-4 text-sm">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Status</p>
          <div className="mt-1 flex items-center gap-1.5 font-medium text-foreground">
            {isSent ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : isFailed ? (
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            ) : (
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            )}
            <span className="capitalize">{row.status}</span>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Channel & Provider</p>
          <p className="mt-1 font-medium capitalize text-foreground">
            {row.channel || "—"}
            {row.provider ? ` · ${row.provider}` : ""}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Template</p>
          <p className="mt-1 font-mono text-xs text-foreground">{row.template || "—"}</p>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Provider Message ID</p>
          {row.provider_message_id ? (
            <div className="mt-1 flex items-center gap-1.5">
              <span className="truncate font-mono text-xs text-foreground">{row.provider_message_id}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={copyMessageId}
                title="Copy message ID"
              >
                {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">—</p>
          )}
        </div>
      </div>

      {row.subject && (
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Subject / Message Preview
          </p>
          <p className="mt-1 break-words text-sm text-foreground">{row.subject}</p>
        </div>
      )}

      {row.error_message && (
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Delivery Error
          </p>
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-700 dark:text-rose-300">
            {row.error_message}
          </pre>
        </div>
      )}

      {row.metadata && Object.keys(row.metadata).length > 0 && (
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Metadata</p>
          <pre className="mt-1 overflow-x-auto rounded-md border border-border bg-card p-3 font-mono text-xs text-foreground">
            {JSON.stringify(row.metadata, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
