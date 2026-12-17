import { NextResponse } from "next/server"
import { runWithoutAuth } from "@/lib/db"
import { updateChannelDeliveryStatus, type DeliveryStatus } from "@/lib/channels/delivery-log"

function mapSmsDlrStatus(raw: string): DeliveryStatus | null {
  const s = String(raw || "").trim().toLowerCase()
  if (s === "success" || s === "delivered" || s === "delivrd") return "delivered"
  if (s === "sent" || s === "submitted" || s === "buffered" || s === "queued" || s === "accepted") {
    return "sent"
  }
  if (s === "failed" || s === "rejected" || s === "undelivered" || s === "expired") {
    return "failed"
  }
  return null
}

/**
 * Delivery Report (DLR) webhook for SMS providers:
 *  - Africa's Talking (application/x-www-form-urlencoded: id, status, failureReason)
 *  - Twilio (application/x-www-form-urlencoded: MessageSid, MessageStatus, ErrorMessage)
 *  - Infobip / Termii / Custom JSON callbacks
 */
export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || ""
    const rawBody = await req.text()

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const params = new URLSearchParams(rawBody)

      // Twilio SMS DLR
      const twilioSid = params.get("MessageSid") || params.get("SmsSid")
      if (twilioSid) {
        const mapped = mapSmsDlrStatus(params.get("MessageStatus") || "")
        if (mapped) {
          await runWithoutAuth(async (client) => {
            await updateChannelDeliveryStatus(client, {
              providerMessageId: twilioSid,
              status: mapped,
              errorMessage:
                mapped === "failed"
                  ? params.get("ErrorMessage") || params.get("ErrorCode") || "SMS delivery failed"
                  : null,
              metadataPatch: { dlr_provider: "twilio", dlr_at: new Date().toISOString() },
            })
          })
        }
        return NextResponse.json({ ok: true })
      }

      // Africa's Talking DLR
      const atId = params.get("id")
      if (atId) {
        const mapped = mapSmsDlrStatus(params.get("status") || "")
        if (mapped) {
          await runWithoutAuth(async (client) => {
            await updateChannelDeliveryStatus(client, {
              providerMessageId: atId,
              status: mapped,
              errorMessage:
                mapped === "failed" ? params.get("failureReason") || params.get("status") : null,
              metadataPatch: {
                dlr_provider: "africastalking",
                network_code: params.get("networkCode") || null,
                dlr_at: new Date().toISOString(),
              },
            })
          })
        }
        return NextResponse.json({ ok: true })
      }

      return NextResponse.json({ ok: true })
    }

    // JSON DLR (Infobip / Termii / Custom)
    const payload = JSON.parse(rawBody || "{}") as Record<string, unknown>

    if (Array.isArray(payload.results)) {
      const results = payload.results as Array<Record<string, unknown>>
      await runWithoutAuth(async (client) => {
        for (const item of results) {
          const msgId = String(item.messageId || "").trim()
          const stObj = (item.status || {}) as Record<string, unknown>
          const mapped = mapSmsDlrStatus(String(stObj.groupName || stObj.name || ""))
          if (!msgId || !mapped) continue
          const errObj = (item.error || {}) as Record<string, unknown>
          await updateChannelDeliveryStatus(client, {
            providerMessageId: msgId,
            status: mapped,
            errorMessage: mapped === "failed" && errObj.description ? String(errObj.description) : null,
            metadataPatch: { dlr_provider: "infobip", dlr_at: new Date().toISOString() },
          })
        }
      })
      return NextResponse.json({ ok: true })
    }

    const genericId = String(payload.message_id || payload.messageId || payload.id || "").trim()
    const genericStatus = mapSmsDlrStatus(String(payload.status || ""))
    if (genericId && genericStatus) {
      await runWithoutAuth(async (client) => {
        await updateChannelDeliveryStatus(client, {
          providerMessageId: genericId,
          status: genericStatus,
          errorMessage:
            genericStatus === "failed" && payload.error ? String(payload.error) : null,
          metadataPatch: { dlr_at: new Date().toISOString() },
        })
      })
    }

    return NextResponse.json({ ok: true })
  } catch (e: unknown) {
    const err = e as Error
    return NextResponse.json({ error: err?.message || "sms_webhook_error" }, { status: 400 })
  }
}
