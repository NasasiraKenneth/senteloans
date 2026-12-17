import type { SendWhatsAppResult, WhatsAppDocumentAttachment } from "../types"

export interface MetaCloudSendParams {
  phoneNumberId: string
  accessToken: string
  apiVersion?: string
  toDigits: string
  kind: "template" | "text"
  templateName?: string
  languageCode?: string
  bodyParams?: string[]
  textBody?: string
  document?: WhatsAppDocumentAttachment
}

export interface MetaTemplateSummary {
  id: string
  name: string
  status: string
  category: string
  language: string
}

async function uploadMetaCloudMedia(params: {
  phoneNumberId: string
  accessToken: string
  apiVersion: string
  filename: string
  content: Buffer
  mimeType: string
}): Promise<{ ok: true; mediaId: string } | { ok: false; error: string }> {
  const url = `https://graph.facebook.com/${params.apiVersion}/${encodeURIComponent(
    params.phoneNumberId,
  )}/media`

  const form = new FormData()
  form.append("messaging_product", "whatsapp")
  form.append("type", params.mimeType)
  form.append(
    "file",
    new Blob([new Uint8Array(params.content)], { type: params.mimeType }),
    params.filename,
  )

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: form,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data?.id) {
    const errMsg = data?.error?.message || `Meta media upload failed (${res.status})`
    return { ok: false, error: errMsg }
  }
  return { ok: true, mediaId: String(data.id) }
}

export async function sendMetaCloudMessage(
  params: MetaCloudSendParams,
): Promise<SendWhatsAppResult> {
  const apiVersion = (params.apiVersion || "v21.0").trim() || "v21.0"
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
    params.phoneNumberId,
  )}/messages`

  let uploadedMediaId: string | null = null
  if (params.document?.content) {
    const uploaded = await uploadMetaCloudMedia({
      phoneNumberId: params.phoneNumberId,
      accessToken: params.accessToken,
      apiVersion,
      filename: params.document.filename,
      content: params.document.content,
      mimeType: params.document.mimeType || "application/pdf",
    })
    if (!uploaded.ok) {
      return { ok: false, error: uploaded.error }
    }
    uploadedMediaId = uploaded.mediaId
  }

  let payload: Record<string, unknown>

  if (params.kind === "template") {
    const templateName = String(params.templateName || "hello_world").trim()
    const languageCode = String(params.languageCode || "en_US").trim()
    const components: Array<Record<string, unknown>> = []

    if (uploadedMediaId || params.document?.publicUrl) {
      components.push({
        type: "header",
        parameters: [
          {
            type: "document",
            document: uploadedMediaId
              ? { id: uploadedMediaId, filename: params.document?.filename || "document.pdf" }
              : { link: params.document?.publicUrl, filename: params.document?.filename || "document.pdf" },
          },
        ],
      })
    }

    if (params.bodyParams && params.bodyParams.length > 0) {
      components.push({
        type: "body",
        parameters: params.bodyParams.map((text) => ({
          type: "text",
          text: String(text ?? ""),
        })),
      })
    }

    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.toDigits,
      type: "template",
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(components.length > 0 ? { components } : {}),
      },
    }
  } else if (uploadedMediaId || params.document?.publicUrl) {
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.toDigits,
      type: "document",
      document: uploadedMediaId
        ? {
            id: uploadedMediaId,
            filename: params.document?.filename || "document.pdf",
            caption: params.textBody || undefined,
          }
        : {
            link: params.document?.publicUrl,
            filename: params.document?.filename || "document.pdf",
            caption: params.textBody || undefined,
          },
    }
  } else {
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: params.toDigits,
      type: "text",
      text: {
        preview_url: false,
        body: String(params.textBody || ""),
      },
    }
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = data?.error?.error_data?.details
      ? ` (${data.error.error_data.details})`
      : ""
    const code = data?.error?.code ? ` [code ${data.error.code}]` : ""
    const msg = `${data?.error?.message || `Meta Cloud API HTTP ${res.status}`}${code}${detail}`
    return { ok: false, error: msg }
  }

  const messageId = data?.messages?.[0]?.id ? String(data.messages[0].id) : undefined
  return { ok: true, provider: "meta_cloud", messageId }
}

export async function fetchMetaCloudTemplates(params: {
  wabaId: string
  accessToken: string
  apiVersion?: string
}): Promise<{ ok: true; templates: MetaTemplateSummary[] } | { ok: false; error: string }> {
  const apiVersion = (params.apiVersion || "v21.0").trim() || "v21.0"
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(
    params.wabaId,
  )}/message_templates?fields=id,name,status,category,language&limit=100`

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
    },
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      ok: false,
      error: data?.error?.message || `Meta templates lookup failed (${res.status})`,
    }
  }

  const rows = Array.isArray(data?.data) ? data.data : []
  const templates: MetaTemplateSummary[] = rows.map((row: Record<string, unknown>) => ({
    id: String(row.id || ""),
    name: String(row.name || ""),
    status: String(row.status || ""),
    category: String(row.category || ""),
    language: String(row.language || ""),
  }))

  return { ok: true, templates }
}
