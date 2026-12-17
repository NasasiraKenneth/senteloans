"use client"

import { useEffect, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { InstitutionLogo } from "@/components/institution-logo"
import { useOptionalStaffSession } from "@/components/staff-session-provider"
import { getSession } from "@/lib/session"
import { cn } from "@/lib/utils"

interface PageLoaderProps {
  message?: string
  institutionName?: string
  institutionLogo?: string | null
  fullScreen?: boolean
  className?: string
}

export function PageLoader({
  message = "Loading…",
  institutionName,
  institutionLogo,
  fullScreen = false,
  className,
}: PageLoaderProps) {
  const staffCtx = useOptionalStaffSession()
  const [fallbackBrand, setFallbackBrand] = useState<{
    name: string
    logo: string | null
  }>({
    name: "Sente Loan",
    logo: null,
  })

  useEffect(() => {
    if (institutionName || staffCtx?.session?.institution?.name) return
    const local = getSession()
    if (local?.institution?.name) {
      setFallbackBrand({
        name: local.institution.name,
        logo: local.institution.logo ?? null,
      })
    }
  }, [institutionName, staffCtx?.session?.institution?.name])

  const resolvedName =
    institutionName ?? staffCtx?.session?.institution?.name ?? fallbackBrand.name
  const resolvedLogo =
    institutionLogo !== undefined
      ? institutionLogo
      : (staffCtx?.session?.institution?.logo ?? fallbackBrand.logo)

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex w-full flex-col items-center justify-center bg-background/50 p-6 select-none",
        fullScreen ? "min-h-screen" : "min-h-[70vh]",
        className,
      )}
    >
      {/* Large blinking institution logo or initials */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden
          className="absolute -inset-4 rounded-[2rem] bg-brand/15 blur-2xl animate-pulse"
        />
        <div className="relative z-10 animate-[pulse_1.3s_ease-in-out_infinite]">
          <InstitutionLogo
            name={resolvedName}
            logo={resolvedLogo}
            className="h-40 w-40 rounded-3xl bg-card shadow-md border border-border/80"
            imageClassName="h-full w-full rounded-3xl object-contain p-1"
            initialsClassName="text-6xl font-extrabold tracking-tight"
          />
        </div>
      </div>

      {/* Larger spinner below the logo/initials */}
      <div
        aria-hidden
        className="mt-7 h-12 w-12 rounded-full border-[4px] border-brand/20 border-t-brand animate-spin"
      />

      {message && (
        <p className="mt-4 text-sm font-medium text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  )
}

interface RouteTransitionLoaderProps {
  children: ReactNode
  /** Minimum display duration (ms) when navigating between routes */
  minDurationMs?: number
  message?: string
}

export function RouteTransitionLoader({
  children,
  minDurationMs = 1500,
  message = "Loading…",
}: RouteTransitionLoaderProps) {
  const pathname = usePathname()
  const [showLoader, setShowLoader] = useState(true)

  useEffect(() => {
    setShowLoader(true)
    const timer = window.setTimeout(() => {
      setShowLoader(false)
    }, minDurationMs)
    return () => window.clearTimeout(timer)
  }, [pathname, minDurationMs])

  return (
    <div className="relative min-h-full w-full">
      {showLoader && (
        <div className="flex min-h-[75vh] w-full items-center justify-center bg-background">
          <PageLoader message={message} className="min-h-[75vh] bg-background" />
        </div>
      )}
      <div
        className={
          showLoader
            ? "pointer-events-none h-0 overflow-hidden opacity-0"
            : "opacity-100 transition-opacity duration-200"
        }
      >
        {children}
      </div>
    </div>
  )
}
