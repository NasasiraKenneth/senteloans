import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { runWithAuth } from "@/lib/db"
import { resolveActorContext } from "@/lib/api/rbac"
import { isUsableInstitutionLogo } from "@/lib/institution-brand"
import { normalizeBranchConfig } from "@/lib/institution-branch-config"
import type { SessionData } from "@/lib/session"
import type { NavPermissions } from "@/lib/dashboard/nav-permissions"
import { resolveNavPermissionsForActor } from "@/lib/dashboard/resolve-nav-permissions"

export interface DashboardBootstrapData {
  initialSession: SessionData | null
  initialNavPermissions: NavPermissions | null
}

/**
 * Loads staff session branding, branch module config, and sidebar navigation
 * permissions on the server so the dashboard sidebar renders immediately on
 * page reload without flashing "Sente Loan" or only the "Dashboard" link.
 */
export async function getDashboardBootstrap(): Promise<DashboardBootstrapData> {
  try {
    const session = await getServerSession(authOptions)
    const user = session?.user
    if (!user?.authUserId || user.type !== "staff") {
      return { initialSession: null, initialNavPermissions: null }
    }

    return await runWithAuth(user.authUserId, async (client) => {
      const actor = await resolveActorContext(client, user.authUserId)
      if (!actor?.institution_id) {
        return { initialSession: null, initialNavPermissions: null }
      }

      const instRes = await client.query<{
        id: string
        name: string
        type: string
        logo: string | null
      }>(
        `SELECT id, name, type, logo
           FROM institutions
          WHERE id = $1
          LIMIT 1`,
        [actor.institution_id],
      )

      const cfgRes = actor.branch_id
        ? await client.query<Record<string, unknown>>(
            `SELECT *
               FROM config
              WHERE branch_id = $1
              ORDER BY created_at DESC
              LIMIT 1`,
            [actor.branch_id],
          )
        : { rows: [] as Record<string, unknown>[] }

      const initialNavPermissions = await resolveNavPermissionsForActor(client, actor)

      const inst = instRes.rows[0]
      const cfg = (cfgRes.rows[0] as Record<string, unknown> | undefined) || {}

      const logo = isUsableInstitutionLogo(inst?.logo) ? inst.logo.trim() : null

      const initialSession: SessionData = {
        userId: user.userId || actor.id,
        authUserId: user.authUserId,
        email: user.email || "",
        name: user.name || "",
        role: user.role || actor.role || "",
        type: "staff",
        activeRole: user.activeRole,
        availableRoles: user.availableRoles,
        institutionId: actor.institution_id,
        institution: inst
          ? {
              id: inst.id,
              name: inst.name,
              type: inst.type,
              logo,
              config: normalizeBranchConfig(cfg, inst.type),
            }
          : undefined,
      }

      return { initialSession, initialNavPermissions }
    })
  } catch {
    return { initialSession: null, initialNavPermissions: null }
  }
}
