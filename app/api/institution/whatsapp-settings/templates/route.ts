import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { runWithAuth } from "@/lib/db"
import { hasPermission, resolveActorContext } from "@/lib/api/rbac"
import { decryptSecret } from "@/lib/security/secret-box"
import { loadBranchWhatsAppSettings } from "@/lib/whatsapp/settings"
import { fetchMetaCloudTemplates } from "@/lib/whatsapp/providers/meta-cloud"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.authUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (session.user.type !== "staff") {
      return NextResponse.json({ error: "no_app_user" }, { status: 403 })
    }

    const result = await runWithAuth(session.user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, session.user.authUserId as string)
      if (!actor?.institution_id || !actor.branch_id) {
        return { error: "actor_branch_missing" as const }
      }

      const allowed = await hasPermission(client, actor, "edit_branch_financial_info")
      if (!allowed) return { error: "missing_permission:edit_branch_financial_info" as const }

      const settings = await loadBranchWhatsAppSettings(client, actor.branch_id)
      if (!settings || settings.provider !== "meta_cloud") {
        return { error: "Template sync is only available for Own WABA (Meta Cloud API)." }
      }

      const wabaId = String(settings.waba_id || "").trim()
      const accessToken = String(decryptSecret(settings.access_token) || "").trim()
      if (!wabaId || !accessToken) {
        return { error: "Save your WABA ID and Permanent Access Token first to sync templates." }
      }

      const fetched = await fetchMetaCloudTemplates({
        wabaId,
        accessToken,
        apiVersion: settings.api_version || "v21.0",
      })
      if (!fetched.ok) return { error: fetched.error }
      return { templates: fetched.templates }
    })

    if (result && "error" in result) {
      const status = result.error === "missing_permission:edit_branch_financial_info" ? 403 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json(result)
  } catch (e: unknown) {
    const err = e as Error
    return NextResponse.json({ error: err?.message || "Unexpected error" }, { status: 500 })
  }
}
