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
import { decryptSecret, encryptSecret } from "@/lib/security/secret-box"
import {
  getDefaultPublicSmsSettings,
  loadBranchSmsSettings,
  normalizeSmsEnvironment,
  normalizeSmsProvider,
  normalizeSmsTriggers,
  toPublicSmsSettings,
} from "@/lib/sms/settings"
import type { SmsTriggers } from "@/lib/sms/types"

type PutBody = {
  provider?: string
  environment?: string
  senderId?: string | null
  username?: string | null
  apiKey?: string | null
  apiBaseUrl?: string | null
  defaultCountryCode?: string | null
  triggers?: Partial<SmsTriggers> | null
  isActive?: boolean
}

export async function GET(req: Request) {
  const apiPath = getApiPath(req)
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.authUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (session.user.type !== "staff") {
      return NextResponse.json({ error: "no_app_user" }, { status: 403 })
    }

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id || !actor.branch_id) {
        return { error: "actor_branch_missing" as const }
      }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const row = await loadBranchSmsSettings(client, actor.branch_id)
      if (!row) return { settings: getDefaultPublicSmsSettings() }
      return { settings: toPublicSmsSettings(row) }
    })

    if (result && "error" in result) {
      const status = result.error === "missing_permission:edit_branch_financial_info" ? 403 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    apiLog("info", "institution.sms_settings.get.success", {
      method: "GET",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.sms_settings.get.error", {
      method: "GET",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  const apiPath = getApiPath(req)
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.authUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (session.user.type !== "staff") {
      return NextResponse.json({ error: "no_app_user" }, { status: 403 })
    }

    const body = (await req.json().catch(() => ({}))) as PutBody
    const provider = normalizeSmsProvider(body.provider)
    if (!provider) {
      return NextResponse.json(
        {
          error:
            "Provider must be one of: africastalking, egosms, twilio, infobip, termii, custom.",
        },
        { status: 400 },
      )
    }

    const environment = normalizeSmsEnvironment(body.environment)
    const isActive = Boolean(body.isActive)
    const senderId = String(body.senderId ?? "").trim() || null
    const username = String(body.username ?? "").trim() || null
    const rawApiKey = String(body.apiKey ?? "").trim()
    const apiBaseUrl = String(body.apiBaseUrl ?? "").trim() || null
    const defaultCountryCode = String(body.defaultCountryCode ?? "+256").trim() || "+256"
    const triggers = normalizeSmsTriggers(body.triggers)

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id) return { error: "user_not_linked" as const }

      const writeGuard = assertNotSuperAdmin(actor)
      if (!writeGuard.ok) return { error: SUPER_ADMIN_WRITE_BLOCKED }
      if (!actor.branch_id) return { error: "actor_branch_missing" as const }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const existing = await loadBranchSmsSettings(client, actor.branch_id)
      const finalApiKeyPlain = rawApiKey || decryptSecret(existing?.api_key) || null

      if (isActive) {
        if (provider === "africastalking") {
          if (!username) return { error: "Africa's Talking username is required when SMS is active." }
          if (!finalApiKeyPlain) return { error: "Africa's Talking API key is required when SMS is active." }
        } else if (provider === "egosms") {
          if (!username) return { error: "EgoSMS username is required when SMS is active." }
          if (!finalApiKeyPlain) return { error: "EgoSMS password / API key is required when SMS is active." }
        } else if (provider === "twilio") {
          if (!username) return { error: "Twilio Account SID is required when SMS is active." }
          if (!finalApiKeyPlain) return { error: "Twilio Auth Token is required when SMS is active." }
          if (!senderId) return { error: "Twilio From phone number or Messaging Sender ID is required." }
        } else if (provider === "infobip") {
          if (!apiBaseUrl) return { error: "Infobip Base URL is required when SMS is active." }
          if (!finalApiKeyPlain) return { error: "Infobip API key is required when SMS is active." }
        } else if (provider === "termii") {
          if (!senderId) return { error: "Termii approved Sender ID is required when SMS is active." }
          if (!finalApiKeyPlain) return { error: "Termii API key is required when SMS is active." }
        } else if (provider === "custom") {
          if (!apiBaseUrl) return { error: "Custom SMS endpoint URL is required when SMS is active." }
        }
      }

      const encryptedApiKey = finalApiKeyPlain ? encryptSecret(finalApiKeyPlain) : null

      await client.query(
        `INSERT INTO sms_settings (
           institution_id, branch_id, provider, environment,
           sender_id, username, api_key, api_base_url,
           default_country_code, triggers, is_active, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,NOW())
         ON CONFLICT (branch_id) DO UPDATE SET
           provider = EXCLUDED.provider,
           environment = EXCLUDED.environment,
           sender_id = EXCLUDED.sender_id,
           username = EXCLUDED.username,
           api_key = EXCLUDED.api_key,
           api_base_url = EXCLUDED.api_base_url,
           default_country_code = EXCLUDED.default_country_code,
           triggers = EXCLUDED.triggers,
           is_active = EXCLUDED.is_active,
           updated_at = NOW()`,
        [
          actor.institution_id,
          actor.branch_id,
          provider,
          environment,
          senderId,
          username,
          encryptedApiKey,
          apiBaseUrl,
          defaultCountryCode,
          JSON.stringify(triggers),
          isActive,
        ],
      )

      const updated = await loadBranchSmsSettings(client, actor.branch_id)
      return {
        settings: updated ? toPublicSmsSettings(updated) : getDefaultPublicSmsSettings(),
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

    apiLog("info", "institution.sms_settings.put.success", {
      method: "PUT",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
      provider,
      environment,
      isActive,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.sms_settings.put.error", {
      method: "PUT",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
