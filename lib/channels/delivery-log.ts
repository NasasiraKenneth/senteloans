import type { PoolClient } from "pg"

export type DeliveryChannel = "email" | "sms" | "whatsapp"
export type DeliveryStatus = "sent" | "delivered" | "read" | "failed" | "skipped"

export interface RecordChannelDeliveryLogParams {
  institutionId: string | null | undefined
  branchId: string
  channel: DeliveryChannel
  recipient: string
  subject?: string | null
  template?: string | null
  provider?: string | null
  status: DeliveryStatus
  providerMessageId?: string | null
  errorMessage?: string | null
  metadata?: Record<string, unknown> | null
}

/**
 * Records an outbound communication delivery attempt (Email, SMS, or WhatsApp)
 * into the unified `channel_delivery_logs` table surfaced under Reports -> Channel Logs.
 * Never throws so logging cannot interrupt outbound message delivery.
 */
export async function recordChannelDeliveryLog(
  db: PoolClient,
  params: RecordChannelDeliveryLogParams,
): Promise<void> {
  if (!params.institutionId || !params.branchId) return
  try {
    await db.query(
      `INSERT INTO channel_delivery_logs (
         institution_id, branch_id, channel, recipient, subject, template,
         provider, status, provider_message_id, error_message, metadata
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        params.institutionId,
        params.branchId,
        params.channel,
        String(params.recipient || "").slice(0, 255),
        params.subject ? String(params.subject).slice(0, 500) : null,
        params.template ? String(params.template).slice(0, 120) : null,
        params.provider ? String(params.provider).slice(0, 40) : null,
        params.status,
        params.providerMessageId ? String(params.providerMessageId).slice(0, 255) : null,
        params.errorMessage ? String(params.errorMessage).slice(0, 1000) : null,
        params.metadata ? JSON.stringify(params.metadata) : null,
      ],
    )
  } catch {
    // Delivery logging should never break outbound communication
  }
}

/**
 * Updates an existing delivery log row when an asynchronous webhook callback
 * reports `delivered`, `read`, or `failed` for a provider message ID.
 */
export async function updateChannelDeliveryStatus(
  db: PoolClient,
  params: {
    providerMessageId: string
    status: DeliveryStatus
    errorMessage?: string | null
    metadataPatch?: Record<string, unknown> | null
  },
): Promise<number> {
  const msgId = String(params.providerMessageId || "").trim()
  if (!msgId) return 0
  try {
    const res = await db.query(
      `UPDATE channel_delivery_logs
       SET status = $2,
           error_message = COALESCE($3, error_message),
           metadata = CASE
             WHEN $4::jsonb IS NOT NULL THEN COALESCE(metadata, '{}'::jsonb) || $4::jsonb
             ELSE metadata
           END,
           updated_at = NOW()
       WHERE provider_message_id = $1`,
      [
        msgId,
        params.status,
        params.errorMessage ? String(params.errorMessage).slice(0, 1000) : null,
        params.metadataPatch ? JSON.stringify(params.metadataPatch) : null,
      ],
    )
    return res.rowCount || 0
  } catch {
    return 0
  }
}
