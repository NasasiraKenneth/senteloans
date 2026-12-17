import type React from "react"
import { DashboardSidebar } from "@/components/dashboard-sidebar"
import { DashboardHeader } from "@/components/dashboard-header"
import { StaffSessionProvider } from "@/components/staff-session-provider"
import { RouteTransitionLoader } from "@/components/page-loader"
import { getDashboardBootstrap } from "@/lib/dashboard/bootstrap-server"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { initialSession, initialNavPermissions } = await getDashboardBootstrap()

  return (
    <StaffSessionProvider initialSession={initialSession}>
      <div className="flex h-screen bg-background">
        <DashboardSidebar initialNavPermissions={initialNavPermissions} />
        <div className="flex-1 flex flex-col overflow-hidden">
          <DashboardHeader />
          <main className="flex-1 overflow-y-auto p-6">
            <RouteTransitionLoader minDurationMs={1500}>
              {children}
            </RouteTransitionLoader>
          </main>
        </div>
      </div>
    </StaffSessionProvider>
  )
}
