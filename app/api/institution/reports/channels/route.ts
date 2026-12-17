import { NextResponse } from "next/server"
import { runWithAuth } from "@/lib/db"
import { apiLog, getApiPath } from "@/lib/api/api-log"
import {
  hasPermission,
  isSuperAdmin,
  requireStaffSession,
  resolveActorContext,
  scopeWhere,
} from "@/lib/api/rbac"

const VALID_CHANNELS = new Set(["email", "sms", "whatsapp"])
const VALID_STATUSES = new Set(["sent", "delivered", "read", "failed", "skipped"])

export interface ChannelLogRow {
  id: string
  created_at: string
  branch_id: string
  branch_name: string | null
  channel: string
  recipient: string
  subject: string | null
  template: string | null
  provider: string | null
  status: string
  provider_message_id: string | null
  error_message: string | null
  metadata: Record<string, unknown> | null
}

export async function GET(req: Request) {
  const apiPath = getApiPath(req)
  try {
    const auth = await requireStaffSession()
    if (!auth.ok) {
      apiLog("warn", "channel_reports.unauthorized", {
        method: "GET",
        apiPath,
        status: auth.status,
        error: auth.error,
      })
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const url = new URL(req.url)
    const channel = (url.searchParams.get("channel") || "").trim().toLowerCase()
    const status = (url.searchParams.get("status") || "").trim().toLowerCase()
    const provider = (url.searchParams.get("provider") || "").trim().toLowerCase()
    const q = (url.searchParams.get("q") || "").trim()
    const dateStart = (url.searchParams.get("dateStart") || "").trim()
    const dateEnd = (url.searchParams.get("dateEnd") || "").trim()
    const branchesRaw = (url.searchParams.get("branches") || "").trim()
    const selectedBranchIds = branchesRaw
      ? branchesRaw
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      : []
    const pageSize = Math.min(
      Math.max(parseInt(url.searchParams.get("pageSize") || "500", 10) || 500, 1),
      5000,
    )

    const result = await runWithAuth(auth.authUserId, async (client) => {
      const actor = await resolveActorContext(client, auth.authUserId)
      if (!actor?.institution_id) return { error: "user_not_linked" as const }

      const allowed =
        isSuperAdmin(actor) ||
        (await hasPermission(client, actor, "generate_channel_reports")) ||
        (await hasPermission(client, actor, "nav_report_channels"))
      if (!allowed) return { error: "missing_permission:generate_channel_reports" as const }

      if (!isSuperAdmin(actor) && !actor.branch_id) {
        return { error: "actor_branch_missing" as const }
      }

      const scope = scopeWhere({
        tableAlias: "l",
        actor,
        selectedBranchIds,
        startIndex: 1,
      })

      let where = scope.where
      const params: unknown[] = [...scope.values]
      let idx = scope.nextIndex

      if (channel && VALID_CHANNELS.has(channel)) {
        where += ` AND lower(l.channel) = $${idx++}`
        params.push(channel)
      }
      if (status && VALID_STATUSES.has(status)) {
        where += ` AND lower(l.status) = $${idx++}`
        params.push(status)
      }
      if (provider && provider !== "all") {
        where += ` AND lower(COALESCE(l.provider, '')) = $${idx++}`
        params.push(provider)
      }
      if (q) {
        where += ` AND (
          l.recipient ILIKE $${idx}
          OR COALESCE(l.subject, '') ILIKE $${idx}
          OR COALESCE(l.template, '') ILIKE $${idx}
          OR COALESCE(l.error_message, '') ILIKE $${idx}
          OR COALESCE(l.provider_message_id, '') ILIKE $${idx}
        )`
        params.push(`%${q}%`)
        idx++
      }
      if (dateStart) {
        where += ` AND l.created_at >= (($${idx}::timestamp AT TIME ZONE 'Africa/Nairobi')::timestamptz)`
        params.push(`${dateStart} 00:00:00`)
        idx++
      }
      if (dateEnd) {
        where += ` AND l.created_at <= (($${idx}::timestamp AT TIME ZONE 'Africa/Nairobi')::timestamptz)`
        params.push(`${dateEnd} 23:59:59`)
        idx++
      }

      const rowsRes = await client.query<ChannelLogRow>(
        `SELECT
           l.id,
           l.created_at,
           l.branch_id,
           b.name AS branch_name,
           l.channel,
           l.recipient,
           l.subject,
           l.template,
           l.provider,
           l.status,
           l.provider_message_id,
           l.error_message,
           l.metadata
         FROM channel_delivery_logs l
         LEFT JOIN branches b ON b.id = l.branch_id
         WHERE ${where}
         ORDER BY l.created_at DESC
         LIMIT $${idx}`,
        [...params, pageSize],
      )

      const summaryRes = await client.query<{
        total: number
        sent: number
        failed: number
        skipped: number
        email_count: number
        sms_count: number
        whatsapp_count: number
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE lower(l.status) IN ('sent', 'delivered', 'read'))::int AS sent,
           COUNT(*) FILTER (WHERE lower(l.status) = 'failed')::int AS failed,
           COUNT(*) FILTER (WHERE lower(l.status) = 'skipped')::int AS skipped,
           COUNT(*) FILTER (WHERE lower(l.channel) = 'email')::int AS email_count,
           COUNT(*) FILTER (WHERE lower(l.channel) = 'sms')::int AS sms_count,
           COUNT(*) FILTER (WHERE lower(l.channel) = 'whatsapp')::int AS whatsapp_count
         FROM channel_delivery_logs l
         WHERE ${where}`,
        params,
      )

      const providersRes = await client.query<{ provider: string }>(
        `SELECT DISTINCT lower(l.provider) AS provider
         FROM channel_delivery_logs l
         WHERE ${scope.where}
           AND l.provider IS NOT NULL
           AND trim(l.provider) <> ''
         ORDER BY provider ASC`,
        scope.values,
      )

      const s = summaryRes.rows[0] || {
        total: 0,
        sent: 0,
        failed: 0,
        skipped: 0,
        email_count: 0,
        sms_count: 0,
        whatsapp_count: 0,
      }
      const attempted = s.sent + s.failed
      const deliveryRate = attempted > 0 ? Math.round((s.sent / attempted) * 1000) / 10 : 0

      return {
        items: rowsRes.rows,
        summary: {
          total: s.total,
          sent: s.sent,
          failed: s.failed,
          skipped: s.skipped,
          delivery_rate: deliveryRate,
          by_channel: {
            email: s.email_count,
            sms: s.sms_count,
            whatsapp: s.whatsapp_count,
          },
        },
        providers: providersRes.rows.map((r) => r.provider),
      }
    })

    if (result && "error" in result) {
      const status =
        result.error === "user_not_linked" ||
        result.error === "actor_branch_missing" ||
        String(result.error).startsWith("missing_permission:")
          ? 403
          : 400
      apiLog("warn", "channel_reports.denied", {
        method: "GET",
        apiPath,
        status,
        error: result.error,
        authUserId: auth.authUserId,
      })
      return NextResponse.json({ error: result.error }, { status })
    }

    apiLog("info", "channel_reports.success", {
      method: "GET",
      apiPath,
      status: 200,
      authUserId: auth.authUserId,
      count: result.items.length,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "channel_reports.error", {
      method: "GET",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
