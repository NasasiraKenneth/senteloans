import type { SendSmsResult, SmsEnvironment } from "../types"

export interface SmsProviderSendParams {
  environment: SmsEnvironment
  senderId?: string | null
  username?: string | null
  apiKey: string
  apiBaseUrl?: string | null
  toE164: string
  toDigits: string
  message: string
}

/**
 * Africa's Talking SMS API (Sandbox & Production)
 */
export async function sendAfricasTalkingSms(
  params: SmsProviderSendParams,
): Promise<SendSmsResult> {
  const username = String(params.username || "").trim()
  const apiKey = String(params.apiKey || "").trim()
  if (!username || !apiKey) return { ok: false, error: "africastalking_config_incomplete" }

  const url =
    params.environment === "production"
      ? "https://api.africastalking.com/version1/messaging"
      : "https://api.sandbox.africastalking.com/version1/messaging"

  const form = new URLSearchParams()
  form.set("username", username)
  form.set("to", params.toE164)
  form.set("message", params.message)
  if (params.senderId && params.senderId.trim()) {
    form.set("from", params.senderId.trim())
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      apiKey,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.SMSMessageData?.Message || data?.message || `Africa's Talking HTTP ${res.status}`,
    }
  }

  const recipient = data?.SMSMessageData?.Recipients?.[0]
  if (recipient && recipient.statusCode && ![100, 101, 102].includes(Number(recipient.statusCode))) {
    return {
      ok: false,
      error: `${recipient.status || "Rejected"} (code ${recipient.statusCode})`,
    }
  }

  return {
    ok: true,
    provider: "africastalking",
    messageId: recipient?.messageId ? String(recipient.messageId) : undefined,
    cost: recipient?.cost ? String(recipient.cost) : null,
  }
}

/**
 * EgoSMS Uganda JSON API (`https://www.egosms.co/api/v1/json/`)
 */
export async function sendEgoSms(params: SmsProviderSendParams): Promise<SendSmsResult> {
  const username = String(params.username || "").trim()
  const password = String(params.apiKey || "").trim()
  if (!username || !password) return { ok: false, error: "egosms_config_incomplete" }

  const url =
    String(params.apiBaseUrl || "").trim() ||
    (params.environment === "production"
      ? "https://www.egosms.co/api/v1/json/"
      : "https://sandbox.egosms.co/api/v1/json/")

  const payload = {
    method: "SendSms",
    userdata: {
      username,
      password,
    },
    msgdata: [
      {
        number: params.toDigits,
        message: params.message,
        senderid: String(params.senderId || "INFO").trim(),
        priority: "0",
      },
    ],
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  const statusStr = String(data?.Status || data?.status || "").toUpperCase()
  if (!res.ok || (statusStr && statusStr !== "OK" && statusStr !== "SUCCESS")) {
    return {
      ok: false,
      error: data?.Message || data?.message || `EgoSMS HTTP ${res.status}`,
    }
  }

  return {
    ok: true,
    provider: "egosms",
    messageId: data?.MsgFollowUpUniqueCode
      ? String(data.MsgFollowUpUniqueCode)
      : data?.id
        ? String(data.id)
        : undefined,
  }
}

/**
 * Twilio Programmable SMS (`Messages.json`)
 */
export async function sendTwilioSms(params: SmsProviderSendParams): Promise<SendSmsResult> {
  const accountSid = String(params.username || "").trim()
  const authToken = String(params.apiKey || "").trim()
  const from = String(params.senderId || "").trim()
  if (!accountSid || !authToken || !from) {
    return { ok: false, error: "twilio_sms_config_incomplete" }
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    accountSid,
  )}/Messages.json`

  const form = new URLSearchParams()
  form.set("From", from)
  form.set("To", params.toE164)
  form.set("Body", params.message)

  const basic = Buffer.from(`${accountSid}:${authToken}`).toString("base64")
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return { ok: false, error: data?.message || `Twilio SMS HTTP ${res.status}` }
  }

  return {
    ok: true,
    provider: "twilio",
    messageId: data?.sid ? String(data.sid) : undefined,
    cost: data?.price ? `${data.price} ${data.price_unit || ""}`.trim() : null,
  }
}

/**
 * Infobip SMS API (`/sms/2/text/advanced`)
 */
export async function sendInfobipSms(params: SmsProviderSendParams): Promise<SendSmsResult> {
  const apiKey = String(params.apiKey || "").trim()
  const baseUrl = String(params.apiBaseUrl || "").trim().replace(/\/+$/, "")
  if (!apiKey || !baseUrl) return { ok: false, error: "infobip_sms_config_incomplete" }

  const res = await fetch(`${baseUrl}/sms/2/text/advanced`, {
    method: "POST",
    headers: {
      Authorization: `App ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messages: [
        {
          ...(params.senderId ? { from: params.senderId.trim() } : {}),
          destinations: [{ to: params.toDigits }],
          text: params.message,
        },
      ],
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.requestError?.serviceException?.text || data?.message || `Infobip SMS HTTP ${res.status}`,
    }
  }

  const msg = data?.messages?.[0]
  return {
    ok: true,
    provider: "infobip",
    messageId: msg?.messageId ? String(msg.messageId) : undefined,
  }
}

/**
 * Termii Pan-African SMS API (`https://api.ng.termii.com/api/sms/send`)
 */
export async function sendTermiiSms(params: SmsProviderSendParams): Promise<SendSmsResult> {
  const apiKey = String(params.apiKey || "").trim()
  const from = String(params.senderId || "").trim()
  if (!apiKey || !from) return { ok: false, error: "termii_config_incomplete" }

  const url =
    String(params.apiBaseUrl || "").trim() || "https://api.ng.termii.com/api/sms/send"

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      to: params.toDigits,
      from,
      sms: params.message,
      type: "plain",
      channel: "generic",
      api_key: apiKey,
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok || data?.code === "error") {
    return { ok: false, error: data?.message || `Termii HTTP ${res.status}` }
  }

  return {
    ok: true,
    provider: "termii",
    messageId: data?.message_id ? String(data.message_id) : undefined,
  }
}

/**
 * Custom HTTP / REST SMS Gateway
 */
export async function sendCustomHttpSms(params: SmsProviderSendParams): Promise<SendSmsResult> {
  const url = String(params.apiBaseUrl || "").trim()
  if (!url) return { ok: false, error: "custom_sms_endpoint_missing" }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  }
  if (params.apiKey && params.apiKey.trim()) {
    headers.Authorization = `Bearer ${params.apiKey.trim()}`
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      to: params.toE164,
      from: params.senderId || undefined,
      username: params.username || undefined,
      environment: params.environment,
      message: params.message,
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return { ok: false, error: data?.error || data?.message || `Custom SMS Gateway HTTP ${res.status}` }
  }

  return {
    ok: true,
    provider: "custom",
    messageId: data?.messageId || data?.id ? String(data.messageId || data.id) : undefined,
  }
}
