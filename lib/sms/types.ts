export const SMS_PROVIDERS = [
  "africastalking",
  "egosms",
  "twilio",
  "infobip",
  "termii",
  "custom",
] as const
export type SmsProvider = (typeof SMS_PROVIDERS)[number]

export const SMS_ENVIRONMENTS = ["sandbox", "production"] as const
export type SmsEnvironment = (typeof SMS_ENVIRONMENTS)[number]

export interface SmsTriggers {
  loanApproved: boolean
  paymentReceipt: boolean
  overdueReminder: boolean
  savingsDeposit: boolean
  otpVerification: boolean
}

export const DEFAULT_SMS_TRIGGERS: SmsTriggers = {
  loanApproved: true,
  paymentReceipt: true,
  overdueReminder: true,
  savingsDeposit: false,
  otpVerification: true,
}

export interface BranchSmsSettingsRow {
  id: string
  institution_id: string
  branch_id: string
  provider: SmsProvider | string
  environment: SmsEnvironment | string
  sender_id: string | null
  username: string | null
  api_key: string | null
  api_base_url: string | null
  default_country_code: string | null
  triggers: Partial<SmsTriggers> | null
  is_active: boolean
}

export interface PublicSmsSettings {
  provider: SmsProvider
  environment: SmsEnvironment
  senderId: string
  username: string
  apiBaseUrl: string
  defaultCountryCode: string
  triggers: SmsTriggers
  isActive: boolean
  hasApiKey: boolean
  apiKeyMasked: string | null
}

export interface SmsMessageJob {
  to: string
  message: string
  context: {
    institutionId?: string
    branchId: string
    actorId?: string
    event?: string
  }
}

export type SendSmsResult =
  | { ok: true; provider: string; messageId?: string; cost?: string | null }
  | { ok: false; skipped?: boolean; error: string }

/**
 * Estimates SMS character encoding and segment count (GSM-7 vs UCS-2/Unicode).
 */
export function countSmsSegments(text: string): {
  length: number
  encoding: "GSM-7" | "UCS-2"
  segments: number
  maxPerSegment: number
} {
  const str = String(text || "")
  // Basic GSM-7 check (ASCII printable + basic symbols)
  const isUnicode = /[^\x20-\x7E\r\n£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà]/.test(str)
  const singleLimit = isUnicode ? 70 : 160
  const multiLimit = isUnicode ? 67 : 153
  const length = str.length
  const segments = length === 0 ? 0 : length <= singleLimit ? 1 : Math.ceil(length / multiLimit)
  return {
    length,
    encoding: isUnicode ? "UCS-2" : "GSM-7",
    segments,
    maxPerSegment: length <= singleLimit ? singleLimit : multiLimit,
  }
}
