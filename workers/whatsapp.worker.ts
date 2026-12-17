import { Worker, type Job } from "bullmq"
import { createConnection } from "../lib/queue/redis"
import {
  WHATSAPP_QUEUE_NAME,
  type WhatsAppJobName,
} from "../queues/whatsapp.queue"
import type { WhatsAppMessageJob } from "../lib/whatsapp/types"
import { sendWhatsAppMessage } from "../lib/whatsapp/sender"

export function startWhatsAppWorker() {
  const worker = new Worker<WhatsAppMessageJob, unknown, WhatsAppJobName>(
    WHATSAPP_QUEUE_NAME,
    async (job: Job<WhatsAppMessageJob, unknown, WhatsAppJobName>) => {
      const result = await sendWhatsAppMessage(job.data)
      if (!result.ok && result.skipped) {
        console.warn(
          `[whatsapp.worker] skipped job=${job.id} to=${job.data.to} reason=${result.error}`,
        )
        return { skipped: true, reason: result.error }
      }
      if (!result.ok) {
        throw new Error(result.error)
      }
      console.log(
        `[whatsapp.worker] sent job=${job.id} to=${job.data.to} provider=${result.provider}`,
      )
      return result
    },
    {
      connection: createConnection("whatsapp-worker"),
      concurrency: Number(process.env.WHATSAPP_WORKER_CONCURRENCY || 5),
    },
  )

  worker.on("completed", (job) => {
    console.log(`[whatsapp.worker] completed ${job.id}`)
  })
  worker.on("failed", (job, err) => {
    console.error(`[whatsapp.worker] failed ${job?.id ?? "?"}: ${err.message}`)
  })
  worker.on("error", (err) => {
    console.error(`[whatsapp.worker] error: ${err.message}`)
  })

  return worker
}
