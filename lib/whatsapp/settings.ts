import type { PoolClient } from "pg"
import { decryptSecret } from "@/lib/security/secret-box"
import {
  DEFAULT_WHATSAPP_TEMPLATE_MAP,
  DEFAULT_WHATSAPP_TRIGGERS,
  WHATSAPP_MODES,
  WHATSAPP_PROVIDERS,
  type BranchWhatsAppSettingsRow,
  type PublicWhatsAppSettings,
  type WhatsAppMode,
  type WhatsAppProvider,
  type WhatsAppTemplateMap,
  type WhatsAppTriggers,
} from "./types"

export function normalizeWhatsAppMode(value: unknown): WhatsAppMode {
  const m = String(value || "").trim().toLowerCase()
  return (WHATSAPP_MODES as readonly string[]).includes(m) ? (m as WhatsAppMode) : "own_waba"
}

export function normalizeWhatsAppProvider(value: unknown): WhatsAppProvider | null {
  const p = String(value || "").trim().toLowerCase()
  return (WHATSAPP_PROVIDERS as readonly string[]).includes(p) ? (p as WhatsAppProvider) : null
}

export function normalizeTriggers(raw: Partial<WhatsAppTriggers> | null | undefined): WhatsAppTriggers {
  return {
    welcomeOnboarding:
      raw?.welcomeOnboarding !== undefined
        ? Boolean(raw.welcomeOnboarding)
        : DEFAULT_WHATSAPP_TRIGGERS.welcomeOnboarding,
    loanSchedulePdf:
      raw?.loanSchedulePdf !== undefined
        ? Boolean(raw.loanSchedulePdf)
        : DEFAULT_WHATSAPP_TRIGGERS.loanSchedulePdf,
    paymentReceipts:
      raw?.paymentReceipts !== undefined
        ? Boolean(raw.paymentReceipts)
        : DEFAULT_WHATSAPP_TRIGGERS.paymentReceipts,
    arrearsReminders:
      raw?.arrearsReminders !== undefined
        ? Boolean(raw.arrearsReminders)
        : DEFAULT_WHATSAPP_TRIGGERS.arrearsReminders,
    twoWaySupportBot:
      raw?.twoWaySupportBot !== undefined
        ? Boolean(raw.twoWaySupportBot)
        : DEFAULT_WHATSAPP_TRIGGERS.twoWaySupportBot,
  }
}

export function normalizeTemplateMap(
  raw: Partial<WhatsAppTemplateMap> | null | undefined,
): WhatsAppTemplateMap {
  return {
    testMessage: String(raw?.testMessage || DEFAULT_WHATSAPP_TEMPLATE_MAP.testMessage).trim(),
    welcomeOnboarding: String(
      raw?.welcomeOnboarding || DEFAULT_WHATSAPP_TEMPLATE_MAP.welcomeOnboarding,
    ).trim(),
    loanApproved: String(raw?.loanApproved || DEFAULT_WHATSAPP_TEMPLATE_MAP.loanApproved).trim(),
    paymentReceipt: String(
      raw?.paymentReceipt || DEFAULT_WHATSAPP_TEMPLATE_MAP.paymentReceipt,
    ).trim(),
    arrearsReminder: String(
      raw?.arrearsReminder || DEFAULT_WHATSAPP_TEMPLATE_MAP.arrearsReminder,
    ).trim(),
  }
}

function maskSecret(raw: string | null | undefined): string | null {
  const plain = decryptSecret(raw)
  if (!plain) return null
  if (plain.length <= 8) return "••••••••"
  return `${plain.slice(0, 4)}••••${plain.slice(-4)}`
}

export function getDefaultPublicWhatsAppSettings(): PublicWhatsAppSettings {
  return {
    mode: "own_waba",
    provider: "meta_cloud",
    phoneNumberId: "",
    wabaId: "",
    apiVersion: "v21.0",
    webhookVerifyToken: "",
    accountSid: "",
    senderNumber: "",
    apiBaseUrl: "",
    defaultLanguage: "en_US",
    defaultCountryCode: "+256",
    templateMap: { ...DEFAULT_WHATSAPP_TEMPLATE_MAP },
    triggers: { ...DEFAULT_WHATSAPP_TRIGGERS },
    isActive: false,
    hasAccessToken: false,
    accessTokenMasked: null,
    hasAppSecret: false,
    hasApiKey: false,
    apiKeyMasked: null,
  }
}

export function toPublicWhatsAppSettings(row: BranchWhatsAppSettingsRow): PublicWhatsAppSettings {
  const provider = normalizeWhatsAppProvider(row.provider) || "meta_cloud"
  const mode: WhatsAppMode =
    provider === "meta_cloud" ? "own_waba" : normalizeWhatsAppMode(row.mode || "service_api")

  return {
    mode,
    provider,
    phoneNumberId: String(row.phone_number_id || ""),
    wabaId: String(row.waba_id || ""),
    apiVersion: String(row.api_version || "v21.0"),
    webhookVerifyToken: String(row.webhook_verify_token || ""),
    accountSid: String(row.account_sid || ""),
    senderNumber: String(row.sender_number || ""),
    apiBaseUrl: String(row.api_base_url || ""),
    defaultLanguage: String(row.default_language || "en_US"),
    defaultCountryCode: String(row.default_country_code || "+256"),
    templateMap: normalizeTemplateMap(row.template_map),
    triggers: normalizeTriggers(row.triggers),
    isActive: Boolean(row.is_active),
    hasAccessToken: Boolean(row.access_token && row.access_token.trim().length > 0),
    accessTokenMasked: maskSecret(row.access_token),
    hasAppSecret: Boolean(row.app_secret && row.app_secret.trim().length > 0),
    hasApiKey: Boolean(row.api_key && row.api_key.trim().length > 0),
    apiKeyMasked: maskSecret(row.api_key),
  }
}

export async function loadBranchWhatsAppSettings(
  client: PoolClient,
  branchId: string,
): Promise<BranchWhatsAppSettingsRow | null> {
  const res = await client.query<BranchWhatsAppSettingsRow>(
    `SELECT
       id, institution_id, branch_id, mode, provider,
       phone_number_id, waba_id, api_version, access_token, app_secret, webhook_verify_token,
       account_sid, api_key, sender_number, api_base_url,
       default_language, default_country_code, template_map, triggers, is_active
     FROM whatsapp_settings
     WHERE branch_id = $1
     LIMIT 1`,
    [branchId],
  )
  return res.rows[0] || null
}

export async function loadWhatsAppSettingsByPhoneNumberId(
  client: PoolClient,
  phoneNumberId: string,
): Promise<BranchWhatsAppSettingsRow | null> {
  const res = await client.query<BranchWhatsAppSettingsRow>(
    `SELECT
       id, institution_id, branch_id, mode, provider,
       phone_number_id, waba_id, api_version, access_token, app_secret, webhook_verify_token,
       account_sid, api_key, sender_number, api_base_url,
       default_language, default_country_code, template_map, triggers, is_active
     FROM whatsapp_settings
     WHERE phone_number_id = $1
     LIMIT 1`,
    [phoneNumberId],
  )
  return res.rows[0] || null
}
