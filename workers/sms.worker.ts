import { Worker, type Job } from "bullmq"
import { createConnection } from "../lib/queue/redis"
import { SMS_QUEUE_NAME, type SmsJobName } from "../queues/sms.queue"
import type { SmsMessageJob } from "../lib/sms/types"
import { sendSmsMessage } from "../lib/sms/sender"

export function startSmsWorker() {
  const worker = new Worker<SmsMessageJob, unknown, SmsJobName>(
    SMS_QUEUE_NAME,
    async (job: Job<SmsMessageJob, unknown, SmsJobName>) => {
      const result = await sendSmsMessage(job.data)
      if (!result.ok && result.skipped) {
        console.warn(`[sms.worker] skipped job=${job.id} to=${job.data.to} reason=${result.error}`)
        return { skipped: true, reason: result.error }
      }
      if (!result.ok) {
        throw new Error(result.error)
      }
      console.log(`[sms.worker] sent job=${job.id} to=${job.data.to} provider=${result.provider}`)
      return result
    },
    {
      connection: createConnection("sms-worker"),
      concurrency: Number(process.env.SMS_WORKER_CONCURRENCY || 5),
    },
  )

  worker.on("completed", (job) => {
    console.log(`[sms.worker] completed ${job.id}`)
  })
  worker.on("failed", (job, err) => {
    console.error(`[sms.worker] failed ${job?.id ?? "?"}: ${err.message}`)
  })
  worker.on("error", (err) => {
    console.error(`[sms.worker] error: ${err.message}`)
  })

  return worker
}
