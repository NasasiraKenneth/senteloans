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
  getDefaultPublicWhatsAppSettings,
  loadBranchWhatsAppSettings,
  normalizeTemplateMap,
  normalizeTriggers,
  normalizeWhatsAppMode,
  normalizeWhatsAppProvider,
  toPublicWhatsAppSettings,
} from "@/lib/whatsapp/settings"
import type { WhatsAppMode, WhatsAppTemplateMap, WhatsAppTriggers } from "@/lib/whatsapp/types"

type PutBody = {
  mode?: string
  provider?: string
  phoneNumberId?: string | null
  wabaId?: string | null
  apiVersion?: string | null
  accessToken?: string | null
  appSecret?: string | null
  webhookVerifyToken?: string | null
  accountSid?: string | null
  apiKey?: string | null
  senderNumber?: string | null
  apiBaseUrl?: string | null
  defaultLanguage?: string | null
  defaultCountryCode?: string | null
  templateMap?: Partial<WhatsAppTemplateMap> | null
  triggers?: Partial<WhatsAppTriggers> | null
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

      const row = await loadBranchWhatsAppSettings(client, actor.branch_id)
      if (!row) {
        return { settings: getDefaultPublicWhatsAppSettings() }
      }
      return { settings: toPublicWhatsAppSettings(row) }
    })

    if (result && "error" in result) {
      const status = result.error === "missing_permission:edit_branch_financial_info" ? 403 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    apiLog("info", "institution.whatsapp_settings.get.success", {
      method: "GET",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.whatsapp_settings.get.error", {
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
    const provider = normalizeWhatsAppProvider(body.provider)
    if (!provider) {
      return NextResponse.json(
        {
          error:
            "Provider must be one of: meta_cloud, twilio, infobip, 360dialog, africastalking, custom_http.",
        },
        { status: 400 },
      )
    }

    const mode: WhatsAppMode =
      provider === "meta_cloud" ? "own_waba" : normalizeWhatsAppMode(body.mode || "service_api")
    const isActive = Boolean(body.isActive)

    const phoneNumberId = String(body.phoneNumberId ?? "").trim() || null
    const wabaId = String(body.wabaId ?? "").trim() || null
    const apiVersion = String(body.apiVersion ?? "v21.0").trim() || "v21.0"
    const rawAccessToken = String(body.accessToken ?? "").trim()
    const rawAppSecret = String(body.appSecret ?? "").trim()
    const webhookVerifyToken = String(body.webhookVerifyToken ?? "").trim() || null

    const accountSid = String(body.accountSid ?? "").trim() || null
    const rawApiKey = String(body.apiKey ?? "").trim()
    const senderNumber = String(body.senderNumber ?? "").trim() || null
    const apiBaseUrl = String(body.apiBaseUrl ?? "").trim() || null

    const defaultLanguage = String(body.defaultLanguage ?? "en_US").trim() || "en_US"
    const defaultCountryCode = String(body.defaultCountryCode ?? "+256").trim() || "+256"
    const templateMap = normalizeTemplateMap(body.templateMap)
    const triggers = normalizeTriggers(body.triggers)

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id) return { error: "user_not_linked" as const }

      const writeGuard = assertNotSuperAdmin(actor)
      if (!writeGuard.ok) return { error: SUPER_ADMIN_WRITE_BLOCKED }
      if (!actor.branch_id) return { error: "actor_branch_missing" as const }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const existing = await loadBranchWhatsAppSettings(client, actor.branch_id)
      const finalAccessTokenPlain = rawAccessToken || decryptSecret(existing?.access_token) || null
      const finalAppSecretPlain = rawAppSecret || decryptSecret(existing?.app_secret) || null
      const finalApiKeyPlain = rawApiKey || decryptSecret(existing?.api_key) || null

      if (isActive) {
        if (provider === "meta_cloud") {
          if (!phoneNumberId) return { error: "Phone Number ID is required for Own WABA (Meta Cloud API)." }
          if (!finalAccessTokenPlain) {
            return { error: "Permanent Access Token is required for Own WABA (Meta Cloud API)." }
          }
        } else if (provider === "twilio") {
          if (!accountSid) return { error: "Twilio Account SID is required when active." }
          if (!finalApiKeyPlain) return { error: "Twilio Auth Token is required when active." }
          if (!senderNumber) return { error: "Twilio WhatsApp Sender Number is required when active." }
        } else if (provider === "infobip") {
          if (!apiBaseUrl) return { error: "Infobip API Base URL is required when active." }
          if (!finalApiKeyPlain) return { error: "Infobip API Key is required when active." }
          if (!senderNumber) return { error: "Infobip WhatsApp Sender Number is required when active." }
        } else if (provider === "360dialog") {
          if (!finalApiKeyPlain) return { error: "360dialog D360-API-KEY is required when active." }
        } else if (provider === "africastalking") {
          if (!accountSid) return { error: "Africa's Talking Username is required when active." }
          if (!finalApiKeyPlain) return { error: "Africa's Talking API Key is required when active." }
          if (!senderNumber) return { error: "Africa's Talking WhatsApp Number is required when active." }
        } else if (provider === "custom_http") {
          if (!apiBaseUrl) return { error: "Custom HTTP Endpoint URL is required when active." }
        }
      }

      const encryptedAccessToken = finalAccessTokenPlain ? encryptSecret(finalAccessTokenPlain) : null
      const encryptedAppSecret = finalAppSecretPlain ? encryptSecret(finalAppSecretPlain) : null
      const encryptedApiKey = finalApiKeyPlain ? encryptSecret(finalApiKeyPlain) : null

      await client.query(
        `INSERT INTO whatsapp_settings (
           institution_id, branch_id, mode, provider,
           phone_number_id, waba_id, api_version, access_token, app_secret, webhook_verify_token,
           account_sid, api_key, sender_number, api_base_url,
           default_language, default_country_code, template_map, triggers, is_active, updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,$19,NOW()
         )
         ON CONFLICT (branch_id) DO UPDATE SET
           mode = EXCLUDED.mode,
           provider = EXCLUDED.provider,
           phone_number_id = EXCLUDED.phone_number_id,
           waba_id = EXCLUDED.waba_id,
           api_version = EXCLUDED.api_version,
           access_token = EXCLUDED.access_token,
           app_secret = EXCLUDED.app_secret,
           webhook_verify_token = EXCLUDED.webhook_verify_token,
           account_sid = EXCLUDED.account_sid,
           api_key = EXCLUDED.api_key,
           sender_number = EXCLUDED.sender_number,
           api_base_url = EXCLUDED.api_base_url,
           default_language = EXCLUDED.default_language,
           default_country_code = EXCLUDED.default_country_code,
           template_map = EXCLUDED.template_map,
           triggers = EXCLUDED.triggers,
           is_active = EXCLUDED.is_active,
           updated_at = NOW()`,
        [
          actor.institution_id,
          actor.branch_id,
          mode,
          provider,
          phoneNumberId,
          wabaId,
          apiVersion,
          encryptedAccessToken,
          encryptedAppSecret,
          webhookVerifyToken,
          accountSid,
          encryptedApiKey,
          senderNumber,
          apiBaseUrl,
          defaultLanguage,
          defaultCountryCode,
          JSON.stringify(templateMap),
          JSON.stringify(triggers),
          isActive,
        ],
      )

      const updated = await loadBranchWhatsAppSettings(client, actor.branch_id)
      return {
        settings: updated ? toPublicWhatsAppSettings(updated) : getDefaultPublicWhatsAppSettings(),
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

    apiLog("info", "institution.whatsapp_settings.put.success", {
      method: "PUT",
      apiPath,
      status: 200,
      authUserId: session.user.authUserId,
      mode,
      provider,
      isActive,
    })
    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    apiLog("error", "institution.whatsapp_settings.put.error", {
      method: "PUT",
      apiPath,
      status: 500,
      error: err?.message || "Unexpected error",
    })
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
