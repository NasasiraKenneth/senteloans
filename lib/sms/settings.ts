import type { PoolClient } from "pg"
import { decryptSecret } from "@/lib/security/secret-box"
import {
  DEFAULT_SMS_TRIGGERS,
  SMS_ENVIRONMENTS,
  SMS_PROVIDERS,
  type BranchSmsSettingsRow,
  type PublicSmsSettings,
  type SmsEnvironment,
  type SmsProvider,
  type SmsTriggers,
} from "./types"

export function normalizeSmsProvider(value: unknown): SmsProvider | null {
  const p = String(value || "").trim().toLowerCase()
  return (SMS_PROVIDERS as readonly string[]).includes(p) ? (p as SmsProvider) : null
}

export function normalizeSmsEnvironment(value: unknown): SmsEnvironment {
  const env = String(value || "").trim().toLowerCase()
  return (SMS_ENVIRONMENTS as readonly string[]).includes(env)
    ? (env as SmsEnvironment)
    : "sandbox"
}

export function normalizeSmsTriggers(raw: Partial<SmsTriggers> | null | undefined): SmsTriggers {
  return {
    loanApproved:
      raw?.loanApproved !== undefined ? Boolean(raw.loanApproved) : DEFAULT_SMS_TRIGGERS.loanApproved,
    paymentReceipt:
      raw?.paymentReceipt !== undefined
        ? Boolean(raw.paymentReceipt)
        : DEFAULT_SMS_TRIGGERS.paymentReceipt,
    overdueReminder:
      raw?.overdueReminder !== undefined
        ? Boolean(raw.overdueReminder)
        : DEFAULT_SMS_TRIGGERS.overdueReminder,
    savingsDeposit:
      raw?.savingsDeposit !== undefined
        ? Boolean(raw.savingsDeposit)
        : DEFAULT_SMS_TRIGGERS.savingsDeposit,
    otpVerification:
      raw?.otpVerification !== undefined
        ? Boolean(raw.otpVerification)
        : DEFAULT_SMS_TRIGGERS.otpVerification,
  }
}

function maskSecret(raw: string | null | undefined): string | null {
  const plain = decryptSecret(raw)
  if (!plain) return null
  if (plain.length <= 8) return "••••••••"
  return `${plain.slice(0, 4)}••••${plain.slice(-4)}`
}

export function getDefaultPublicSmsSettings(): PublicSmsSettings {
  return {
    provider: "africastalking",
    environment: "sandbox",
    senderId: "",
    username: "",
    apiBaseUrl: "",
    defaultCountryCode: "+256",
    triggers: { ...DEFAULT_SMS_TRIGGERS },
    isActive: false,
    hasApiKey: false,
    apiKeyMasked: null,
  }
}

export function toPublicSmsSettings(row: BranchSmsSettingsRow): PublicSmsSettings {
  return {
    provider: normalizeSmsProvider(row.provider) || "africastalking",
    environment: normalizeSmsEnvironment(row.environment),
    senderId: String(row.sender_id || ""),
    username: String(row.username || ""),
    apiBaseUrl: String(row.api_base_url || ""),
    defaultCountryCode: String(row.default_country_code || "+256"),
    triggers: normalizeSmsTriggers(row.triggers),
    isActive: Boolean(row.is_active),
    hasApiKey: Boolean(row.api_key && row.api_key.trim().length > 0),
    apiKeyMasked: maskSecret(row.api_key),
  }
}

export async function loadBranchSmsSettings(
  client: PoolClient,
  branchId: string,
): Promise<BranchSmsSettingsRow | null> {
  const res = await client.query<BranchSmsSettingsRow>(
    `SELECT
       id, institution_id, branch_id, provider, environment,
       sender_id, username, api_key, api_base_url,
       default_country_code, triggers, is_active
     FROM sms_settings
     WHERE branch_id = $1
     LIMIT 1`,
    [branchId],
  )
  return res.rows[0] || null
}
