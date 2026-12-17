import { Queue, type JobsOptions } from "bullmq"
import { getSharedConnection } from "../lib/queue/redis"
import type { WhatsAppMessageJob } from "@/lib/whatsapp/types"

export const WHATSAPP_QUEUE_NAME = "whatsapp"
export type WhatsAppJobName = "send"

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 5_000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
}

let queue: Queue<WhatsAppMessageJob, unknown, WhatsAppJobName> | null = null

export function getWhatsAppQueue(): Queue<WhatsAppMessageJob, unknown, WhatsAppJobName> {
  if (!queue) {
    queue = new Queue<WhatsAppMessageJob, unknown, WhatsAppJobName>(WHATSAPP_QUEUE_NAME, {
      connection: getSharedConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    })
  }
  return queue
}

export async function enqueueWhatsApp(data: WhatsAppMessageJob, opts?: JobsOptions) {
  return getWhatsAppQueue().add("send", data, opts)
}
