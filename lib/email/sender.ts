import type { PoolClient } from "pg"
import type { EmailJobData } from "@/queues/email.queue"
import { runWithoutAuth } from "@/lib/db"
import { decryptSecret } from "@/lib/security/secret-box"
import { recordChannelDeliveryLog } from "@/lib/channels/delivery-log"
import { loadBranchEmailSettings, normalizeMailgunRegion } from "./settings"
import { renderEmailTemplate } from "./render-template"
import { resolvePlatformMailgunConfig, sendMailgunMessage } from "./providers/mailgun"
import { sendSmtpMessage } from "./providers/smtp"
import {
  sendBrevoMessage,
  sendPostmarkMessage,
  sendResendMessage,
  sendSendGridMessage,
} from "./providers/http-providers"
import {
  cleanupEmailAttachmentFiles,
  resolveEmailAttachments,
  type ResolvedEmailAttachment,
} from "./resolve-attachments"
import type { BranchEmailSettingsRow, SendEmailResult } from "./types"

const platformFallbackEnabled = (): boolean =>
  String(process.env.EMAIL_PLATFORM_FALLBACK || "").trim().toLowerCase() === "true"

async function recordDeliveryLog(
  db: PoolClient,
  params: {
    institutionId: string | null | undefined
    branchId: string
    to: string
    subject: string
    template: string | null
    provider: string | null
    result: SendEmailResult
  },
): Promise<void> {
  const status = params.result.ok
    ? "sent"
    : params.result.skipped
      ? "skipped"
      : "failed"
  const providerName = params.result.ok ? params.result.provider : params.provider
  const messageId = params.result.ok ? params.result.messageId || null : null
  const errorMessage = params.result.ok ? null : String(params.result.error || "")

  await recordChannelDeliveryLog(db, {
    institutionId: params.institutionId,
    branchId: params.branchId,
    channel: "email",
    recipient: params.to,
    subject: params.subject,
    template: params.template,
    provider: providerName,
    status,
    providerMessageId: messageId,
    errorMessage,
  })
}

async function sendWithMailgunSettings(
  settings: Pick<
    BranchEmailSettingsRow,
    "api_key" | "domain" | "mailgun_region" | "from_email" | "reply_to_email"
  >,
  job: EmailJobData,
  rendered: { html: string; text: string },
  attachments: ResolvedEmailAttachment[],
): Promise<SendEmailResult> {
  const apiKey = String(decryptSecret(settings.api_key) || "").trim()
  const domain = String(settings.domain || "").trim()
  const from = String(settings.from_email || "").trim()
  const region = normalizeMailgunRegion(settings.mailgun_region)
  if (!apiKey || !domain || !from) {
    return { ok: false, error: "mailgun_config_incomplete" }
  }

  const result = await sendMailgunMessage({
    apiKey,
    domain,
    region,
    from,
    to: job.to,
    subject: job.subject,
    text: rendered.text,
    html: rendered.html,
    replyTo: settings.reply_to_email,
    attachments,
  })

  if (!result.ok) return { ok: false, error: result.error }
  return { ok: true, provider: "mailgun", messageId: result.messageId }
}

async function sendWithSmtpSettings(
  settings: Pick<
    BranchEmailSettingsRow,
    "smtp_host" | "smtp_port" | "smtp_username" | "smtp_password" | "from_email" | "reply_to_email"
  >,
  job: EmailJobData,
  rendered: { html: string; text: string },
  attachments: ResolvedEmailAttachment[],
  verifyFirst?: boolean,
): Promise<SendEmailResult> {
  const host = String(settings.smtp_host || "").trim()
  const port = Number(settings.smtp_port)
  const from = String(settings.from_email || "").trim()
  const password = decryptSecret(settings.smtp_password)
  if (!host || !Number.isFinite(port) || port <= 0 || !from) {
    return { ok: false, error: "smtp_config_incomplete" }
  }

  const result = await sendSmtpMessage({
    host,
    port,
    username: settings.smtp_username,
    password,
    from,
    to: job.to,
    subject: job.subject,
    text: rendered.text,
    html: rendered.html,
    replyTo: settings.reply_to_email,
    attachments,
    verifyFirst,
  })

  if (!result.ok) return { ok: false, error: result.error }
  return { ok: true, provider: "smtp", messageId: result.messageId }
}

async function sendWithApiProviderSettings(
  provider: "sendgrid" | "resend" | "postmark" | "brevo",
  settings: Pick<BranchEmailSettingsRow, "api_key" | "from_email" | "reply_to_email">,
  job: EmailJobData,
  rendered: { html: string; text: string },
  attachments: ResolvedEmailAttachment[],
): Promise<SendEmailResult> {
  const apiKey = String(decryptSecret(settings.api_key) || "").trim()
  const from = String(settings.from_email || "").trim()
  if (!apiKey || !from) {
    return { ok: false, error: `${provider}_config_incomplete` }
  }

  const payload = {
    apiKey,
    from,
    to: job.to,
    subject: job.subject,
    text: rendered.text,
    html: rendered.html,
    replyTo: settings.reply_to_email,
    attachments,
  }

  const result =
    provider === "sendgrid"
      ? await sendSendGridMessage(payload)
      : provider === "resend"
        ? await sendResendMessage(payload)
        : provider === "postmark"
          ? await sendPostmarkMessage(payload)
          : await sendBrevoMessage(payload)

  if (!result.ok) return { ok: false, error: result.error }
  return { ok: true, provider, messageId: result.messageId }
}

export async function sendTransactionalEmail(
  job: EmailJobData,
  client?: PoolClient,
  options?: { verifySmtp?: boolean },
): Promise<SendEmailResult> {
  const branchId = String(job.context?.branchId || "").trim()
  if (!branchId) {
    return { ok: false, error: "missing_branch_id" }
  }

  const rendered =
    job.kind === "html" && typeof job.template === "string"
      ? { html: job.template, text: job.template.replace(/<[^>]+>/g, " ") }
      : renderEmailTemplate(job.template, job.data || {})

  const run = async (db: PoolClient): Promise<SendEmailResult> => {
    const { attachments, tempFiles } = await resolveEmailAttachments(db, job)
    try {
      const settings = await loadBranchEmailSettings(db, branchId)
      const provider = String(settings?.provider || "").toLowerCase()
      const institutionId = settings?.institution_id || job.context?.institutionId || null

      let result: SendEmailResult
      if (settings?.is_active && provider === "mailgun") {
        result = await sendWithMailgunSettings(settings, job, rendered, attachments)
      } else if (settings?.is_active && provider === "smtp") {
        result = await sendWithSmtpSettings(settings, job, rendered, attachments, options?.verifySmtp)
      } else if (
        settings?.is_active &&
        (provider === "sendgrid" || provider === "resend" || provider === "postmark" || provider === "brevo")
      ) {
        result = await sendWithApiProviderSettings(provider, settings, job, rendered, attachments)
      } else if (platformFallbackEnabled()) {
        const platform = resolvePlatformMailgunConfig()
        if (platform) {
          const fallbackRes = await sendMailgunMessage({
            apiKey: platform.apiKey,
            domain: platform.domain,
            from: platform.from,
            to: job.to,
            subject: job.subject,
            text: rendered.text,
            html: rendered.html,
            attachments,
          })
          result = fallbackRes.ok
            ? { ok: true, provider: "platform_mailgun", messageId: fallbackRes.messageId }
            : { ok: false, error: fallbackRes.error }
        } else {
          result = { ok: false, skipped: true, error: "email_not_configured" }
        }
      } else {
        result = {
          ok: false,
          skipped: true,
          error: settings ? "branch_email_inactive" : "branch_email_not_configured",
        }
      }

      await recordDeliveryLog(db, {
        institutionId,
        branchId,
        to: job.to,
        subject: job.subject,
        template: job.kind === "template" ? job.template : "custom.html",
        provider: provider || null,
        result,
      })

      return result
    } finally {
      await cleanupEmailAttachmentFiles(tempFiles)
    }
  }

  if (client) return run(client)
  return runWithoutAuth(run)
}
