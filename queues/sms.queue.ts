import { Queue, type JobsOptions } from "bullmq"
import { getSharedConnection } from "../lib/queue/redis"
import type { SmsMessageJob } from "@/lib/sms/types"

export const SMS_QUEUE_NAME = "sms"
export type SmsJobName = "send"

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 5_000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
}

let queue: Queue<SmsMessageJob, unknown, SmsJobName> | null = null

export function getSmsQueue(): Queue<SmsMessageJob, unknown, SmsJobName> {
  if (!queue) {
    queue = new Queue<SmsMessageJob, unknown, SmsJobName>(SMS_QUEUE_NAME, {
      connection: getSharedConnection(),
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    })
  }
  return queue
}

export async function enqueueSms(data: SmsMessageJob, opts?: JobsOptions) {
  return getSmsQueue().add("send", data, opts)
}
