import type { PoolClient } from "pg"
import { decryptSecret } from "@/lib/security/secret-box"
import type { BranchEmailSettingsRow, MailgunRegion } from "./types"

export const maskSecret = (value: string | null | undefined): string | null => {
  const plain = decryptSecret(value)
  const v = String(plain || "").trim()
  if (!v) return null
  if (v.length <= 4) return "••••"
  return `••••${v.slice(-4)}`
}

export const normalizeMailgunRegion = (value: unknown): MailgunRegion => {
  const s = String(value || "").trim().toLowerCase()
  return s === "eu" ? "eu" : "us"
}

export async function loadBranchEmailSettings(
  client: PoolClient,
  branchId: string,
): Promise<BranchEmailSettingsRow | null> {
  const res = await client.query<BranchEmailSettingsRow>(
    `SELECT
       id, institution_id, branch_id, provider,
       from_email, reply_to_email, domain,
       COALESCE(mailgun_region, 'us') AS mailgun_region,
       api_key, smtp_host, smtp_port, smtp_username, smtp_password,
       is_active
     FROM email_settings
     WHERE branch_id = $1
     LIMIT 1`,
    [branchId],
  )
  return res.rows[0] || null
}

export type PublicEmailSettings = {
  provider: string
  fromEmail: string | null
  replyToEmail: string | null
  domain: string | null
  mailgunRegion: MailgunRegion
  smtpHost: string | null
  smtpPort: number | null
  smtpUsername: string | null
  isActive: boolean
  hasApiKey: boolean
  hasSmtpPassword: boolean
  apiKeyMasked: string | null
}

export function toPublicEmailSettings(row: BranchEmailSettingsRow): PublicEmailSettings {
  const decryptedApiKey = decryptSecret(row.api_key)
  const decryptedSmtpPassword = decryptSecret(row.smtp_password)
  return {
    provider: String(row.provider || "mailgun"),
    fromEmail: row.from_email,
    replyToEmail: row.reply_to_email,
    domain: row.domain,
    mailgunRegion: normalizeMailgunRegion(row.mailgun_region),
    smtpHost: row.smtp_host,
    smtpPort: row.smtp_port == null ? null : Number(row.smtp_port),
    smtpUsername: row.smtp_username,
    isActive: Boolean(row.is_active),
    hasApiKey: Boolean(String(decryptedApiKey || "").trim()),
    hasSmtpPassword: Boolean(String(decryptedSmtpPassword || "").trim()),
    apiKeyMasked: maskSecret(decryptedApiKey),
  }
}
