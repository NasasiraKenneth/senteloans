import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { runWithAuth } from "@/lib/db"
import { apiLog, getApiPath } from "@/lib/api/api-log"
import {
  assertNotSuperAdmin,
  resolveActorContext,
  hasPermission,
  SUPER_ADMIN_WRITE_BLOCKED,
} from "@/lib/api/rbac"
import { enqueueEmail, type EmailJobData } from "@/queues/email.queue"
import { sendTransactionalEmail } from "@/lib/email/sender"
import { loadBranchEmailSettings } from "@/lib/email/settings"

const isEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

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

    const body = (await req.json().catch(() => ({}))) as {
      to?: string
      mode?: "direct" | "queue"
    }
    const toOverride = typeof body.to === "string" ? body.to.trim() : ""
    const mode = body.mode === "queue" ? "queue" : "direct"

    if (toOverride && !isEmail(toOverride)) {
      return NextResponse.json({ error: "Enter a valid recipient email address." }, { status: 400 })
    }

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id || !actor.branch_id) {
        return { error: "actor_branch_missing" as const }
      }

      const writeGuard = assertNotSuperAdmin(actor)
      if (!writeGuard.ok) {
        return { error: writeGuard.error, message: writeGuard.message }
      }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const settings = await loadBranchEmailSettings(client, actor.branch_id)
      const fallbackOn = String(process.env.EMAIL_PLATFORM_FALLBACK || "").trim().toLowerCase() === "true"
      if (!settings?.is_active && !fallbackOn) {
        return {
          error: "email_delivery_disabled" as const,
          message: "Enable and save email delivery first before sending a test email.",
        }
      }

      const staffRes = await client.query<{ email: string; full_name: string }>(
        `SELECT email, full_name FROM users WHERE id = $1 LIMIT 1`,
        [actor.id],
      )
      const staff = staffRes.rows[0]
      const to = toOverride || String(staff?.email || "").trim()
      if (!to) return { error: "recipient_email_required" as const }

      const instRes = await client.query<{ name: string }>(
        `SELECT name FROM institutions WHERE id = $1 LIMIT 1`,
        [actor.institution_id],
      )
      const institutionName = instRes.rows[0]?.name || "Your institution"

      const job: EmailJobData = {
        to,
        subject: `Test email from ${institutionName}`,
        template: "email.test",
        kind: "template",
        data: { institutionName, memberName: staff?.full_name || "Staff" },
        context: {
          institutionId: actor.institution_id,
          branchId: actor.branch_id,
          actorId: actor.id,
        },
      }

      if (mode === "queue") {
        await enqueueEmail(job)
        return { ok: true as const, mode: "queue" as const, to }
      }

      // Direct synchronous verification & send so credential errors surface immediately
      const sendResult = await sendTransactionalEmail(job, client, { verifySmtp: true })
      if (!sendResult.ok) {
        return {
          error: "provider_send_failed" as const,
          message: sendResult.error || "Email provider rejected the test message.",
        }
      }

      return {
        ok: true as const,
        mode: "direct" as const,
        to,
        provider: sendResult.provider,
        messageId: sendResult.messageId || null,
      }
    })

    if (result && "error" in result) {
      const err = result.error
      const status =
        err === SUPER_ADMIN_WRITE_BLOCKED || err === "missing_permission:edit_branch_financial_info"
          ? 403
          : err === "provider_send_failed"
            ? 502
            : 400
      const errorText = "message" in result && result.message ? result.message : err
      return NextResponse.json({ error: errorText, code: err }, { status })
    }

    apiLog("info", "institution.email_settings.test.success", {
      method: "POST",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
      to: result.to,
      mode: result.mode,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.email_settings.test.error", {
      method: "POST",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
