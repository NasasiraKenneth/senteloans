import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { runWithoutAuth } from "@/lib/db"
import { decryptSecret } from "@/lib/security/secret-box"
import { updateChannelDeliveryStatus, type DeliveryStatus } from "@/lib/channels/delivery-log"
import { loadWhatsAppSettingsByPhoneNumberId } from "@/lib/whatsapp/settings"

function mapStatus(raw: string): DeliveryStatus | null {
  const s = String(raw || "").trim().toLowerCase()
  if (s === "sent" || s === "queued" || s === "accepted" || s === "pending") return "sent"
  if (s === "delivered") return "delivered"
  if (s === "read" || s === "seen") return "read"
  if (s === "failed" || s === "undelivered" || s === "rejected") return "failed"
  return null
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false
  const received = signatureHeader.slice("sha256=".length)
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")
  const a = Buffer.from(received, "hex")
  const b = Buffer.from(expected, "hex")
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

/**
 * Meta WhatsApp Cloud API webhook verification handshake:
 * GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const mode = url.searchParams.get("hub.mode")
  const token = (url.searchParams.get("hub.verify_token") || "").trim()
  const challenge = url.searchParams.get("hub.challenge") || ""

  if (mode !== "subscribe" || !token) {
    return NextResponse.json({ error: "invalid_webhook_verification" }, { status: 403 })
  }

  const envToken = String(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "").trim()
  if (envToken && token === envToken) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } })
  }

  const matched = await runWithoutAuth(async (client) => {
    const res = await client.query(
      `SELECT 1 FROM whatsapp_settings WHERE webhook_verify_token = $1 LIMIT 1`,
      [token],
    )
    return (res.rowCount || 0) > 0
  })

  if (!matched) {
    return NextResponse.json({ error: "verify_token_mismatch" }, { status: 403 })
  }

  return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } })
}

/**
 * Inbound delivery receipt webhook supporting:
 *  - Meta WhatsApp Cloud API & 360dialog (`entry[].changes[].value.statuses[]`)
 *  - Infobip (`results[].messageId` + `results[].status.groupName`)
 *  - Twilio form-encoded status callbacks (`MessageSid` + `MessageStatus`)
 */
export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || ""
    const rawBody = await req.text()

    // 1) Twilio URL-encoded callback
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const params = new URLSearchParams(rawBody)
      const messageSid = params.get("MessageSid") || params.get("SmsSid") || ""
      const status = mapStatus(params.get("MessageStatus") || "")
      const errMsg = params.get("ErrorMessage") || params.get("ErrorCode") || null
      if (messageSid && status) {
        await runWithoutAuth(async (client) => {
          await updateChannelDeliveryStatus(client, {
            providerMessageId: messageSid,
            status,
            errorMessage: status === "failed" ? errMsg : null,
            metadataPatch: { webhook_provider: "twilio", webhook_at: new Date().toISOString() },
          })
        })
      }
      return NextResponse.json({ ok: true })
    }

    // 2) JSON payloads (Meta Cloud API, 360dialog, Infobip)
    const payload = JSON.parse(rawBody || "{}") as Record<string, unknown>

    // Meta Cloud API / 360dialog format
    if (Array.isArray(payload.entry)) {
      const entries = payload.entry as Array<Record<string, unknown>>
      const signature = req.headers.get("x-hub-signature-256")

      await runWithoutAuth(async (client) => {
        for (const entry of entries) {
          const changes = Array.isArray(entry.changes)
            ? (entry.changes as Array<Record<string, unknown>>)
            : []
          for (const change of changes) {
            const value = (change.value || {}) as Record<string, unknown>
            const metadata = (value.metadata || {}) as Record<string, unknown>
            const phoneNumberId = String(metadata.phone_number_id || "").trim()

            // Verify X-Hub-Signature-256 if branch configured an app_secret
            if (phoneNumberId) {
              const settings = await loadWhatsAppSettingsByPhoneNumberId(client, phoneNumberId)
              const appSecret = decryptSecret(settings?.app_secret)
              if (appSecret && !verifyMetaSignature(rawBody, signature, appSecret)) {
                continue
              }
            }

            const statuses = Array.isArray(value.statuses)
              ? (value.statuses as Array<Record<string, unknown>>)
              : []

            for (const st of statuses) {
              const msgId = String(st.id || "").trim()
              const mapped = mapStatus(String(st.status || ""))
              if (!msgId || !mapped) continue

              const errors = Array.isArray(st.errors)
                ? (st.errors as Array<Record<string, unknown>>)
                : []
              const firstErr = errors[0]
              const errMsg = firstErr
                ? `${firstErr.title || firstErr.message || "Delivery failed"}${
                    firstErr.code ? ` [code ${firstErr.code}]` : ""
                  }`
                : null

              await updateChannelDeliveryStatus(client, {
                providerMessageId: msgId,
                status: mapped,
                errorMessage: mapped === "failed" ? errMsg : null,
                metadataPatch: {
                  webhook_provider: "meta_cloud",
                  webhook_status: String(st.status || ""),
                  webhook_at: new Date().toISOString(),
                },
              })
            }
          }
        }
      })

      return NextResponse.json({ ok: true })
    }

    // Infobip delivery reports format (`results[]`)
    if (Array.isArray(payload.results)) {
      const results = payload.results as Array<Record<string, unknown>>
      await runWithoutAuth(async (client) => {
        for (const item of results) {
          const msgId = String(item.messageId || "").trim()
          const stObj = (item.status || {}) as Record<string, unknown>
          const mapped = mapStatus(String(stObj.groupName || stObj.name || ""))
          if (!msgId || !mapped) continue
          const errObj = (item.error || {}) as Record<string, unknown>
          const errMsg = errObj.description ? String(errObj.description) : null
          await updateChannelDeliveryStatus(client, {
            providerMessageId: msgId,
            status: mapped,
            errorMessage: mapped === "failed" ? errMsg : null,
            metadataPatch: {
              webhook_provider: "infobip",
              webhook_at: new Date().toISOString(),
            },
          })
        }
      })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ ok: true })
  } catch (e: unknown) {
    const err = e as Error
    return NextResponse.json({ error: err?.message || "webhook_error" }, { status: 400 })
  }
}
