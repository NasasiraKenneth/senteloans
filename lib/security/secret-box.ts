import crypto from "crypto"

const PREFIX = "v1:"
const ALGORITHM = "aes-256-gcm"
const IV_BYTES = 12

function deriveKey(): Buffer {
  const secret =
    process.env.SETTINGS_ENCRYPTION_KEY ||
    process.env.NEXTAUTH_SECRET ||
    "dev-insecure-fallback-key-change-in-production"
  return crypto.createHash("sha256").update(secret, "utf8").digest()
}

export function isEncryptedSecret(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(PREFIX)
}

/**
 * Encrypts a secret string with AES-256-GCM (`v1:<iv>:<tag>:<ciphertext>`).
 * Returns null for empty inputs; already-encrypted values are returned as-is.
 */
export function encryptSecret(plaintext: string | null | undefined): string | null {
  const trimmed = String(plaintext || "").trim()
  if (!trimmed) return null
  if (isEncryptedSecret(trimmed)) return trimmed

  const key = deriveKey()
  const iv = crypto.randomBytes(IV_BYTES)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()

  return `${PREFIX}${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`
}

/**
 * Decrypts a `v1:` AES-256-GCM secret.
 * Transparently returns legacy plaintext rows so existing unencrypted records keep working until re-saved.
 */
export function decryptSecret(stored: string | null | undefined): string | null {
  const raw = String(stored || "").trim()
  if (!raw) return null
  if (!isEncryptedSecret(raw)) return raw

  const parts = raw.slice(PREFIX.length).split(":")
  if (parts.length !== 3) return null

  try {
    const key = deriveKey()
    const iv = Buffer.from(parts[0], "base64")
    const authTag = Buffer.from(parts[1], "base64")
    const ciphertext = Buffer.from(parts[2], "base64")

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    decipher.setAuthTag(authTag)
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    return decrypted.toString("utf8")
  } catch {
    return null
  }
}
