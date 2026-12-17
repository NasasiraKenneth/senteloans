import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { runWithAuth } from "@/lib/db"
import { apiLog, getApiPath } from "@/lib/api/api-log"
import {
  assertNotSuperAdmin,
  hasPermission,
  resolveActorContext,
  SUPER_ADMIN_WRITE_BLOCKED,
} from "@/lib/api/rbac"
import { loadBranchSmsSettings } from "@/lib/sms/settings"
import { sendSmsMessage } from "@/lib/sms/sender"

type TestSmsBody = {
  to?: string
  message?: string
}

export async function POST(req: Request) {
  const apiPath = getApiPath(req)
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.authUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (session.user.type !== "staff") {
      return NextResponse.json({ error: "no_app_user" }, { status: 403 })
    }

    const body = (await req.json().catch(() => ({}))) as TestSmsBody
    const customTo = String(body?.to || "").trim()

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id) return { error: "user_not_linked" as const }

      const writeGuard = assertNotSuperAdmin(actor)
      if (!writeGuard.ok) return { error: SUPER_ADMIN_WRITE_BLOCKED }
      if (!actor.branch_id) return { error: "actor_branch_missing" as const }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const settings = await loadBranchSmsSettings(client, actor.branch_id)
      if (!settings || !settings.is_active) {
        return {
          error:
            "SMS delivery is inactive. Enable and save your SMS gateway settings before sending a test SMS.",
        }
      }

      const staffRes = await client.query<{ phone_number: string | null }>(
        `SELECT phone_number FROM users WHERE id = $1 LIMIT 1`,
        [actor.id],
      )
      const recipientPhone = customTo || String(staffRes.rows[0]?.phone_number || "").trim()
      if (!recipientPhone) {
        return { error: "Please enter a recipient phone number (e.g. +256772123456)." }
      }

      const message =
        String(body?.message || "").trim() ||
        `Test SMS from your branch (${settings.provider}/${settings.environment}) at ${new Date().toISOString().slice(0, 19)}Z.`

      const sendResult = await sendSmsMessage(
        {
          to: recipientPhone,
          message,
          context: {
            institutionId: actor.institution_id,
            branchId: actor.branch_id,
            actorId: actor.id,
            event: "sms.test",
          },
        },
        client,
      )

      if (!sendResult.ok) {
        return { error: sendResult.error }
      }

      return {
        ok: true,
        to: recipientPhone,
        provider: sendResult.provider,
        messageId: sendResult.messageId || null,
        cost: sendResult.cost || null,
      }
    })

    if (result && "error" in result) {
      const status =
        result.error === SUPER_ADMIN_WRITE_BLOCKED ||
        result.error === "missing_permission:edit_branch_financial_info"
          ? 403
          : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    apiLog("info", "institution.sms_settings.test.success", {
      method: "POST",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
      provider: result.provider,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.sms_settings.test.error", {
      method: "POST",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
