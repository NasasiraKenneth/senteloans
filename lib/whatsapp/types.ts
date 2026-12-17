export const WHATSAPP_MODES = ["own_waba", "service_api"] as const
export type WhatsAppMode = (typeof WHATSAPP_MODES)[number]

export const WHATSAPP_PROVIDERS = [
  "meta_cloud",
  "twilio",
  "infobip",
  "360dialog",
  "africastalking",
  "custom_http",
] as const
export type WhatsAppProvider = (typeof WHATSAPP_PROVIDERS)[number]

export const SERVICE_API_PROVIDERS: readonly WhatsAppProvider[] = [
  "twilio",
  "infobip",
  "360dialog",
  "africastalking",
  "custom_http",
]

export interface WhatsAppTriggers {
  welcomeOnboarding: boolean
  loanSchedulePdf: boolean
  paymentReceipts: boolean
  arrearsReminders: boolean
  twoWaySupportBot: boolean
}

export interface WhatsAppTemplateMap {
  testMessage: string
  welcomeOnboarding: string
  loanApproved: string
  paymentReceipt: string
  arrearsReminder: string
}

export const DEFAULT_WHATSAPP_TRIGGERS: WhatsAppTriggers = {
  welcomeOnboarding: true,
  loanSchedulePdf: true,
  paymentReceipts: true,
  arrearsReminders: true,
  twoWaySupportBot: false,
}

export const DEFAULT_WHATSAPP_TEMPLATE_MAP: WhatsAppTemplateMap = {
  testMessage: "hello_world",
  welcomeOnboarding: "member_welcome",
  loanApproved: "loan_approved_notice",
  paymentReceipt: "payment_receipt",
  arrearsReminder: "loan_arrears_reminder",
}

export interface BranchWhatsAppSettingsRow {
  id: string
  institution_id: string
  branch_id: string
  mode: WhatsAppMode
  provider: WhatsAppProvider | string
  phone_number_id: string | null
  waba_id: string | null
  api_version: string | null
  access_token: string | null
  app_secret: string | null
  webhook_verify_token: string | null
  account_sid: string | null
  api_key: string | null
  sender_number: string | null
  api_base_url: string | null
  default_language: string | null
  default_country_code: string | null
  template_map: Partial<WhatsAppTemplateMap> | null
  triggers: Partial<WhatsAppTriggers> | null
  is_active: boolean
}

export interface PublicWhatsAppSettings {
  mode: WhatsAppMode
  provider: WhatsAppProvider
  phoneNumberId: string
  wabaId: string
  apiVersion: string
  webhookVerifyToken: string
  accountSid: string
  senderNumber: string
  apiBaseUrl: string
  defaultLanguage: string
  defaultCountryCode: string
  templateMap: WhatsAppTemplateMap
  triggers: WhatsAppTriggers
  isActive: boolean
  hasAccessToken: boolean
  accessTokenMasked: string | null
  hasAppSecret: boolean
  hasApiKey: boolean
  apiKeyMasked: string | null
}

export interface WhatsAppDocumentAttachment {
  filename: string
  mimeType?: string
  content?: Buffer
  publicUrl?: string
}

export interface WhatsAppMessageJob {
  to: string
  /** 'template' for business-initiated messages; 'text' for 24h session replies or service APIs */
  kind: "template" | "text"
  /** Template name (when kind === 'template') or logical key */
  templateName?: string
  languageCode?: string
  /** Ordered body parameters ({{1}}, {{2}}, ...) for template messages */
  bodyParams?: string[]
  /** Fallback / preview text body */
  textBody?: string
  /** Optional PDF document attachment */
  document?: WhatsAppDocumentAttachment
  context: {
    institutionId?: string
    branchId: string
    actorId?: string
    event?: string
  }
}

export type SendWhatsAppResult =
  | { ok: true; provider: string; messageId?: string }
  | { ok: false; skipped?: boolean; error: string }
