import type { PoolClient } from "pg"
import { runWithoutAuth } from "@/lib/db"
import { decryptSecret } from "@/lib/security/secret-box"
import { recordChannelDeliveryLog } from "@/lib/channels/delivery-log"
import { normalizePhoneE164 } from "./phone"
import { loadBranchWhatsAppSettings } from "./settings"
import { sendMetaCloudMessage } from "./providers/meta-cloud"
import {
  send360DialogWhatsAppMessage,
  sendAfricasTalkingWhatsAppMessage,
  sendCustomHttpWhatsAppMessage,
  sendInfobipWhatsAppMessage,
  sendTwilioWhatsAppMessage,
} from "./providers/service-providers"
import type { SendWhatsAppResult, WhatsAppMessageJob } from "./types"

const platformFallbackEnabled = (): boolean =>
  String(process.env.WHATSAPP_PLATFORM_FALLBACK || "").trim().toLowerCase() === "true"

function resolvePlatformMetaConfig() {
  const phoneNumberId = String(process.env.WHATSAPP_META_PHONE_NUMBER_ID || "").trim()
  const accessToken = String(process.env.WHATSAPP_META_ACCESS_TOKEN || "").trim()
  const apiVersion = String(process.env.WHATSAPP_META_API_VERSION || "v21.0").trim()
  if (!phoneNumberId || !accessToken) return null
  return { phoneNumberId, accessToken, apiVersion }
}

/**
 * Dispatches a WhatsApp message for a branch using either:
 *  - Own WABA (direct Meta WhatsApp Cloud API)
 *  - Configured Service API / BSP (Twilio, Infobip, 360dialog, Africa's Talking, Custom HTTP)
 *  - Optional platform Meta Cloud fallback (when WHATSAPP_PLATFORM_FALLBACK=true)
 * Always records delivery status into `channel_delivery_logs` (channel = 'whatsapp').
 */
export async function sendWhatsAppMessage(
  job: WhatsAppMessageJob,
  client?: PoolClient,
): Promise<SendWhatsAppResult> {
  const branchId = String(job.context?.branchId || "").trim()
  if (!branchId) {
    return { ok: false, skipped: true, error: "branch_id_required" }
  }

  const run = async (db: PoolClient): Promise<SendWhatsAppResult> => {
    const settings = await loadBranchWhatsAppSettings(db, branchId)
    const institutionId = settings?.institution_id || job.context?.institutionId || null
    const provider = String(settings?.provider || "").toLowerCase()
    const defaultCountryCode = settings?.default_country_code || "+256"
    const languageCode = job.languageCode || settings?.default_language || "en_US"

    const normalized = normalizePhoneE164(job.to, defaultCountryCode)
    if (!normalized.ok) {
      const skippedRes: SendWhatsAppResult = { ok: false, skipped: true, error: normalized.error }
      await recordChannelDeliveryLog(db, {
        institutionId,
        branchId,
        channel: "whatsapp",
        recipient: job.to,
        subject: job.textBody || job.templateName || "WhatsApp message",
        template: job.templateName || job.context?.event || null,
        provider: provider || null,
        status: "skipped",
        errorMessage: normalized.error,
        metadata: { mode: settings?.mode || null, kind: job.kind },
      })
      return skippedRes
    }

    let result: SendWhatsAppResult

    if (settings?.is_active && provider === "meta_cloud") {
      const phoneNumberId = String(settings.phone_number_id || "").trim()
      const accessToken = String(decryptSecret(settings.access_token) || "").trim()
      if (!phoneNumberId || !accessToken) {
        result = { ok: false, error: "meta_cloud_config_incomplete" }
      } else {
        result = await sendMetaCloudMessage({
          phoneNumberId,
          accessToken,
          apiVersion: settings.api_version || "v21.0",
          toDigits: normalized.digits,
          kind: job.kind,
          templateName: job.templateName,
          languageCode,
          bodyParams: job.bodyParams,
          textBody: job.textBody,
          document: job.document,
        })
      }
    } else if (
      settings?.is_active &&
      (provider === "twilio" ||
        provider === "infobip" ||
        provider === "360dialog" ||
        provider === "africastalking" ||
        provider === "custom_http")
    ) {
      const apiKey = String(decryptSecret(settings.api_key) || "").trim()
      const common = {
        accountSid: settings.account_sid,
        apiKey,
        senderNumber: settings.sender_number,
        apiBaseUrl: settings.api_base_url,
        toE164: normalized.e164,
        toDigits: normalized.digits,
        kind: job.kind,
        templateName: job.templateName,
        languageCode,
        bodyParams: job.bodyParams,
        textBody: job.textBody,
        document: job.document,
      }

      if (provider === "twilio") result = await sendTwilioWhatsAppMessage(common)
      else if (provider === "infobip") result = await sendInfobipWhatsAppMessage(common)
      else if (provider === "360dialog") result = await send360DialogWhatsAppMessage(common)
      else if (provider === "africastalking") result = await sendAfricasTalkingWhatsAppMessage(common)
      else result = await sendCustomHttpWhatsAppMessage(common)
    } else if (platformFallbackEnabled()) {
      const platform = resolvePlatformMetaConfig()
      if (platform) {
        const fallback = await sendMetaCloudMessage({
          phoneNumberId: platform.phoneNumberId,
          accessToken: platform.accessToken,
          apiVersion: platform.apiVersion,
          toDigits: normalized.digits,
          kind: job.kind,
          templateName: job.templateName,
          languageCode,
          bodyParams: job.bodyParams,
          textBody: job.textBody,
          document: job.document,
        })
        result = fallback.ok
          ? { ok: true, provider: "platform_meta_cloud", messageId: fallback.messageId }
          : fallback
      } else {
        result = { ok: false, skipped: true, error: "whatsapp_not_configured" }
      }
    } else {
      result = {
        ok: false,
        skipped: true,
        error: settings ? "branch_whatsapp_inactive" : "branch_whatsapp_not_configured",
      }
    }

    const logStatus = result.ok ? "sent" : result.skipped ? "skipped" : "failed"
    await recordChannelDeliveryLog(db, {
      institutionId,
      branchId,
      channel: "whatsapp",
      recipient: normalized.e164,
      subject:
        job.textBody ||
        (job.templateName ? `Template: ${job.templateName}` : "WhatsApp notification"),
      template: job.templateName || job.context?.event || null,
      provider: result.ok ? result.provider : provider || null,
      status: logStatus,
      providerMessageId: result.ok ? result.messageId || null : null,
      errorMessage: result.ok ? null : result.error,
      metadata: {
        mode: settings?.mode || null,
        kind: job.kind,
        language: languageCode,
        event: job.context?.event || null,
      },
    })

    return result
  }

  if (client) return run(client)
  return runWithoutAuth(run)
}
