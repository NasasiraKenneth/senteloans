import type { PoolClient } from "pg"
import { runWithoutAuth } from "@/lib/db"
import { decryptSecret } from "@/lib/security/secret-box"
import { recordChannelDeliveryLog } from "@/lib/channels/delivery-log"
import { normalizePhoneE164 } from "@/lib/whatsapp/phone"
import { loadBranchSmsSettings, normalizeSmsEnvironment } from "./settings"
import {
  sendAfricasTalkingSms,
  sendCustomHttpSms,
  sendEgoSms,
  sendInfobipSms,
  sendTermiiSms,
  sendTwilioSms,
} from "./providers/sms-providers"
import { countSmsSegments, type SendSmsResult, type SmsMessageJob } from "./types"

const platformFallbackEnabled = (): boolean =>
  String(process.env.SMS_PLATFORM_FALLBACK || "").trim().toLowerCase() === "true"

function resolvePlatformAtConfig() {
  const username = String(process.env.SMS_AT_USERNAME || "").trim()
  const apiKey = String(process.env.SMS_AT_API_KEY || "").trim()
  const senderId = String(process.env.SMS_AT_SENDER_ID || "").trim() || null
  const environment = normalizeSmsEnvironment(process.env.SMS_AT_ENVIRONMENT || "sandbox")
  if (!username || !apiKey) return null
  return { username, apiKey, senderId, environment }
}

/**
 * Dispatches an outbound SMS for a branch using its configured SMS provider
 * (Africa's Talking, EgoSMS, Twilio, Infobip, Termii, or Custom HTTP),
 * recording every attempt into `channel_delivery_logs` (channel = 'sms').
 */
export async function sendSmsMessage(
  job: SmsMessageJob,
  client?: PoolClient,
): Promise<SendSmsResult> {
  const branchId = String(job.context?.branchId || "").trim()
  if (!branchId) return { ok: false, skipped: true, error: "branch_id_required" }

  const message = String(job.message || "").trim()
  if (!message) return { ok: false, skipped: true, error: "sms_message_empty" }

  const run = async (db: PoolClient): Promise<SendSmsResult> => {
    const settings = await loadBranchSmsSettings(db, branchId)
    const institutionId = settings?.institution_id || job.context?.institutionId || null
    const provider = String(settings?.provider || "").toLowerCase()
    const defaultCountryCode = settings?.default_country_code || "+256"
    const stats = countSmsSegments(message)

    const normalized = normalizePhoneE164(job.to, defaultCountryCode)
    if (!normalized.ok) {
      const skippedRes: SendSmsResult = { ok: false, skipped: true, error: normalized.error }
      await recordChannelDeliveryLog(db, {
        institutionId,
        branchId,
        channel: "sms",
        recipient: job.to,
        subject: message.slice(0, 200),
        template: job.context?.event || null,
        provider: provider || null,
        status: "skipped",
        errorMessage: normalized.error,
        metadata: { segments: stats.segments, encoding: stats.encoding, length: stats.length },
      })
      return skippedRes
    }

    let result: SendSmsResult

    if (
      settings?.is_active &&
      (provider === "africastalking" ||
        provider === "egosms" ||
        provider === "twilio" ||
        provider === "infobip" ||
        provider === "termii" ||
        provider === "custom")
    ) {
      const common = {
        environment: normalizeSmsEnvironment(settings.environment),
        senderId: settings.sender_id,
        username: settings.username,
        apiKey: String(decryptSecret(settings.api_key) || "").trim(),
        apiBaseUrl: settings.api_base_url,
        toE164: normalized.e164,
        toDigits: normalized.digits,
        message,
      }

      if (provider === "africastalking") result = await sendAfricasTalkingSms(common)
      else if (provider === "egosms") result = await sendEgoSms(common)
      else if (provider === "twilio") result = await sendTwilioSms(common)
      else if (provider === "infobip") result = await sendInfobipSms(common)
      else if (provider === "termii") result = await sendTermiiSms(common)
      else result = await sendCustomHttpSms(common)
    } else if (platformFallbackEnabled()) {
      const platform = resolvePlatformAtConfig()
      if (platform) {
        const fallback = await sendAfricasTalkingSms({
          environment: platform.environment,
          senderId: platform.senderId,
          username: platform.username,
          apiKey: platform.apiKey,
          toE164: normalized.e164,
          toDigits: normalized.digits,
          message,
        })
        result = fallback.ok
          ? { ok: true, provider: "platform_africastalking", messageId: fallback.messageId, cost: fallback.cost }
          : fallback
      } else {
        result = { ok: false, skipped: true, error: "sms_not_configured" }
      }
    } else {
      result = {
        ok: false,
        skipped: true,
        error: settings ? "branch_sms_inactive" : "branch_sms_not_configured",
      }
    }

    const logStatus = result.ok ? "sent" : result.skipped ? "skipped" : "failed"
    await recordChannelDeliveryLog(db, {
      institutionId,
      branchId,
      channel: "sms",
      recipient: normalized.e164,
      subject: message.slice(0, 200),
      template: job.context?.event || null,
      provider: result.ok ? result.provider : provider || null,
      status: logStatus,
      providerMessageId: result.ok ? result.messageId || null : null,
      errorMessage: result.ok ? null : result.error,
      metadata: {
        environment: settings?.environment || null,
        segments: stats.segments,
        encoding: stats.encoding,
        length: stats.length,
        ...(result.ok && result.cost ? { cost: result.cost } : {}),
      },
    })

    return result
  }

  if (client) return run(client)
  return runWithoutAuth(run)
}
