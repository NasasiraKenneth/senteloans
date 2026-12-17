export type NormalizedPhoneResult =
  | { ok: true; e164: string; digits: string }
  | { ok: false; error: string }

/**
 * Normalizes local or international phone numbers to E.164 (`+256772123456`)
 * and digits-only (`256772123456`, required by Meta Cloud API / Infobip / 360dialog).
 */
export function normalizePhoneE164(
  raw: string | null | undefined,
  defaultCountryCode = "+256",
): NormalizedPhoneResult {
  const input = String(raw || "").trim()
  if (!input) return { ok: false, error: "recipient_phone_empty" }

  // Strip common prefixes (e.g. "whatsapp:+256...") and formatting characters
  const stripped = input.replace(/^whatsapp:/i, "").replace(/[\s\-().]/g, "")
  const ccDigits = String(defaultCountryCode || "+256").replace(/\D/g, "") || "256"

  let digits = ""
  if (stripped.startsWith("+")) {
    digits = stripped.slice(1).replace(/\D/g, "")
  } else if (stripped.startsWith("00")) {
    digits = stripped.slice(2).replace(/\D/g, "")
  } else if (stripped.startsWith("0")) {
    digits = ccDigits + stripped.slice(1).replace(/\D/g, "")
  } else {
    const onlyDigits = stripped.replace(/\D/g, "")
    // If short local number (e.g. 9 digits like 772123456), prepend default country code
    digits = onlyDigits.length <= 9 ? ccDigits + onlyDigits : onlyDigits
  }

  if (digits.length < 8 || digits.length > 15) {
    return { ok: false, error: `invalid_phone_number:${input}` }
  }

  return {
    ok: true,
    e164: `+${digits}`,
    digits,
  }
}
