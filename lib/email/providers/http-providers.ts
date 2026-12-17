import type { EmailAttachmentInput } from "./mailgun"

export type ApiEmailSendInput = {
  apiKey: string
  from: string
  to: string
  subject: string
  text: string
  html?: string
  replyTo?: string | null
  attachments?: EmailAttachmentInput[]
}

export type ApiEmailSendResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string }

/** SendGrid v3 Mail Send API */
export async function sendSendGridMessage(input: ApiEmailSendInput): Promise<ApiEmailSendResult> {
  try {
    const payload: Record<string, unknown> = {
      personalizations: [{ to: [{ email: input.to }] }],
      from: { email: input.from },
      subject: input.subject,
      content: [
        { type: "text/plain", value: input.text },
        ...(input.html ? [{ type: "text/html", value: input.html }] : []),
      ],
    }
    if (input.replyTo) {
      payload.reply_to = { email: input.replyTo }
    }
    if (input.attachments && input.attachments.length > 0) {
      payload.attachments = input.attachments.map((a) => ({
        content: a.content.toString("base64"),
        filename: a.filename,
        type: "application/pdf",
        disposition: "attachment",
      }))
    }

    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => "")
      return { ok: false, error: errText || `sendgrid_http_${res.status}` }
    }

    const messageId = res.headers.get("x-message-id") || undefined
    return { ok: true, messageId }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "sendgrid_request_failed" }
  }
}

/** Resend Emails REST API */
export async function sendResendMessage(input: ApiEmailSendInput): Promise<ApiEmailSendResult> {
  try {
    const payload: Record<string, unknown> = {
      from: input.from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
    }
    if (input.attachments && input.attachments.length > 0) {
      payload.attachments = input.attachments.map((a) => ({
        filename: a.filename,
        content: a.content.toString("base64"),
      }))
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })

    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string; error?: string }
    if (!res.ok) {
      return { ok: false, error: json.message || json.error || `resend_http_${res.status}` }
    }

    return { ok: true, messageId: json.id }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "resend_request_failed" }
  }
}

/** Postmark Transactional Email API */
export async function sendPostmarkMessage(input: ApiEmailSendInput): Promise<ApiEmailSendResult> {
  try {
    const payload: Record<string, unknown> = {
      From: input.from,
      To: input.to,
      Subject: input.subject,
      TextBody: input.text,
      ...(input.html ? { HtmlBody: input.html } : {}),
      ...(input.replyTo ? { ReplyTo: input.replyTo } : {}),
      MessageStream: "outbound",
    }
    if (input.attachments && input.attachments.length > 0) {
      payload.Attachments = input.attachments.map((a) => ({
        Name: a.filename,
        Content: a.content.toString("base64"),
        ContentType: "application/pdf",
      }))
    }

    const res = await fetch("https://api.postmarkapp.com/email", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Postmark-Server-Token": input.apiKey,
      },
      body: JSON.stringify(payload),
    })

    const json = (await res.json().catch(() => ({}))) as { MessageID?: string; Message?: string }
    if (!res.ok) {
      return { ok: false, error: json.Message || `postmark_http_${res.status}` }
    }

    return { ok: true, messageId: json.MessageID }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "postmark_request_failed" }
  }
}

/** Brevo (formerly Sendinblue) Transactional Email API */
export async function sendBrevoMessage(input: ApiEmailSendInput): Promise<ApiEmailSendResult> {
  try {
    const payload: Record<string, unknown> = {
      sender: { email: input.from },
      to: [{ email: input.to }],
      subject: input.subject,
      textContent: input.text,
      ...(input.html ? { htmlContent: input.html } : {}),
      ...(input.replyTo ? { replyTo: { email: input.replyTo } } : {}),
    }
    if (input.attachments && input.attachments.length > 0) {
      payload.attachment = input.attachments.map((a) => ({
        name: a.filename,
        content: a.content.toString("base64"),
      }))
    }

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "api-key": input.apiKey,
      },
      body: JSON.stringify(payload),
    })

    const json = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string }
    if (!res.ok) {
      return { ok: false, error: json.message || `brevo_http_${res.status}` }
    }

    return { ok: true, messageId: json.messageId }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || "brevo_request_failed" }
  }
}
