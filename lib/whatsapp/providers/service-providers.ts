import type { SendWhatsAppResult, WhatsAppDocumentAttachment } from "../types"

export interface ServiceWhatsAppSendParams {
  accountSid?: string | null
  apiKey: string
  senderNumber?: string | null
  apiBaseUrl?: string | null
  toE164: string
  toDigits: string
  kind: "template" | "text"
  templateName?: string
  languageCode?: string
  bodyParams?: string[]
  textBody?: string
  document?: WhatsAppDocumentAttachment
}

const formatTwilioAddress = (value: string): string => {
  const cleaned = value.trim()
  if (!cleaned) return ""
  return cleaned.toLowerCase().startsWith("whatsapp:") ? cleaned : `whatsapp:${cleaned}`
}

/**
 * Twilio for WhatsApp (`Messages.json`)
 * Supports free-form text, Content Template SIDs (`HX...`), and public MediaUrl attachments.
 */
export async function sendTwilioWhatsAppMessage(
  params: ServiceWhatsAppSendParams,
): Promise<SendWhatsAppResult> {
  const accountSid = String(params.accountSid || "").trim()
  const authToken = String(params.apiKey || "").trim()
  const from = formatTwilioAddress(String(params.senderNumber || ""))
  if (!accountSid || !authToken || !from) {
    return { ok: false, error: "twilio_config_incomplete" }
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    accountSid,
  )}/Messages.json`

  const form = new URLSearchParams()
  form.set("From", from)
  form.set("To", formatTwilioAddress(params.toE164))

  const templateName = String(params.templateName || "").trim()
  if (params.kind === "template" && /^HX[a-f0-9]{32}$/i.test(templateName)) {
    form.set("ContentSid", templateName)
    if (params.bodyParams && params.bodyParams.length > 0) {
      const vars: Record<string, string> = {}
      params.bodyParams.forEach((val, idx) => {
        vars[String(idx + 1)] = String(val ?? "")
      })
      form.set("ContentVariables", JSON.stringify(vars))
    }
  } else {
    const body =
      params.textBody ||
      (params.bodyParams?.length ? params.bodyParams.join(" ") : `Template: ${templateName || "notification"}`)
    form.set("Body", body)
  }

  if (params.document?.publicUrl) {
    form.set("MediaUrl", params.document.publicUrl)
  }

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
    return {
      ok: false,
      error: data?.message || `Twilio WhatsApp HTTP ${res.status}`,
    }
  }

  return { ok: true, provider: "twilio", messageId: data?.sid ? String(data.sid) : undefined }
}

/**
 * Infobip WhatsApp API (`/whatsapp/1/message/template` or `/whatsapp/1/message/text`)
 */
export async function sendInfobipWhatsAppMessage(
  params: ServiceWhatsAppSendParams,
): Promise<SendWhatsAppResult> {
  const apiKey = String(params.apiKey || "").trim()
  const baseUrl = String(params.apiBaseUrl || "").trim().replace(/\/+$/, "")
  const from = String(params.senderNumber || "").replace(/\D/g, "")
  if (!apiKey || !baseUrl || !from) {
    return { ok: false, error: "infobip_config_incomplete" }
  }

  const isTemplate = params.kind === "template"
  const endpoint = isTemplate
    ? `${baseUrl}/whatsapp/1/message/template`
    : `${baseUrl}/whatsapp/1/message/text`

  const payload = isTemplate
    ? {
        messages: [
          {
            from,
            to: params.toDigits,
            content: {
              templateName: String(params.templateName || "hello_world").trim(),
              templateData: {
                body: { placeholders: params.bodyParams || [] },
                ...(params.document?.publicUrl
                  ? {
                      header: {
                        type: "DOCUMENT",
                        mediaUrl: params.document.publicUrl,
                        filename: params.document.filename || "document.pdf",
                      },
                    }
                  : {}),
              },
              language: String(params.languageCode || "en_US").trim(),
            },
          },
        ],
      }
    : {
        from,
        to: params.toDigits,
        content: { text: String(params.textBody || "") },
      }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `App ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err =
      data?.requestError?.serviceException?.text ||
      data?.message ||
      `Infobip WhatsApp HTTP ${res.status}`
    return { ok: false, error: err }
  }

  const messageId =
    data?.messages?.[0]?.messageId || data?.messageId
      ? String(data?.messages?.[0]?.messageId || data?.messageId)
      : undefined
  return { ok: true, provider: "infobip", messageId }
}

/**
 * 360dialog Cloud API (`https://waba-v2.360dialog.io/messages`)
 * Uses Meta Cloud-compatible message format authenticated with `D360-API-KEY`.
 */
export async function send360DialogWhatsAppMessage(
  params: ServiceWhatsAppSendParams,
): Promise<SendWhatsAppResult> {
  const apiKey = String(params.apiKey || "").trim()
  if (!apiKey) return { ok: false, error: "360dialog_config_incomplete" }

  const baseUrl = String(params.apiBaseUrl || "https://waba-v2.360dialog.io")
    .trim()
    .replace(/\/+$/, "")
  const url = `${baseUrl}/messages`

  const payload =
    params.kind === "template"
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: params.toDigits,
          type: "template",
          template: {
            name: String(params.templateName || "hello_world").trim(),
            language: { code: String(params.languageCode || "en_US").trim() },
            ...(params.bodyParams?.length
              ? {
                  components: [
                    {
                      type: "body",
                      parameters: params.bodyParams.map((t) => ({ type: "text", text: String(t ?? "") })),
                    },
                  ],
                }
              : {}),
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: params.toDigits,
          type: "text",
          text: { body: String(params.textBody || "") },
        }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "D360-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.error?.message || data?.meta?.developer_message || `360dialog HTTP ${res.status}`,
    }
  }

  const messageId = data?.messages?.[0]?.id ? String(data.messages[0].id) : undefined
  return { ok: true, provider: "360dialog", messageId }
}

/**
 * Africa's Talking WhatsApp API (`https://chat.africastalking.com/whatsapp/message/send`)
 */
export async function sendAfricasTalkingWhatsAppMessage(
  params: ServiceWhatsAppSendParams,
): Promise<SendWhatsAppResult> {
  const username = String(params.accountSid || "").trim()
  const apiKey = String(params.apiKey || "").trim()
  const waNumber = String(params.senderNumber || "").trim()
  if (!username || !apiKey || !waNumber) {
    return { ok: false, error: "africastalking_config_incomplete" }
  }

  const url =
    String(params.apiBaseUrl || "").trim() ||
    "https://chat.africastalking.com/whatsapp/message/send"

  const body =
    params.kind === "template"
      ? {
          username,
          waNumber,
          phoneNumber: params.toE164,
          body: {
            template: {
              name: String(params.templateName || "hello_world").trim(),
              language: String(params.languageCode || "en_US").trim(),
              parameters: params.bodyParams || [],
            },
          },
        }
      : {
          username,
          waNumber,
          phoneNumber: params.toE164,
          body: {
            message: String(params.textBody || ""),
          },
        }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.message || data?.error || `Africa's Talking WhatsApp HTTP ${res.status}`,
    }
  }

  const messageId = data?.messageId || data?.id ? String(data.messageId || data.id) : undefined
  return { ok: true, provider: "africastalking", messageId }
}

/**
 * Custom HTTP / REST WhatsApp Gateway (for local or in-house BSP relays).
 */
export async function sendCustomHttpWhatsAppMessage(
  params: ServiceWhatsAppSendParams,
): Promise<SendWhatsAppResult> {
  const url = String(params.apiBaseUrl || "").trim()
  if (!url) return { ok: false, error: "custom_http_endpoint_missing" }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  }
  const token = String(params.apiKey || "").trim()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      to: params.toE164,
      from: params.senderNumber || undefined,
      accountId: params.accountSid || undefined,
      kind: params.kind,
      templateName: params.templateName,
      languageCode: params.languageCode,
      bodyParams: params.bodyParams || [],
      textBody: params.textBody || undefined,
      documentUrl: params.document?.publicUrl || undefined,
      documentFilename: params.document?.filename || undefined,
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.error || data?.message || `Custom WhatsApp Gateway HTTP ${res.status}`,
    }
  }

  const messageId =
    data?.messageId || data?.id || data?.messages?.[0]?.id
      ? String(data.messageId || data.id || data.messages[0].id)
      : undefined
  return { ok: true, provider: "custom_http", messageId }
}
