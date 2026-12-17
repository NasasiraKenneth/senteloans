"use client"

import { PageLoader } from "@/components/page-loader"
import { cn } from "@/lib/utils"

type ClientPortalLoadingProps = {
  institutionName?: string
  institutionLogo?: string | null
  message?: string
  className?: string
}

export function ClientPortalLoading({
  institutionName,
  institutionLogo,
  message = "Loading your account…",
  className,
}: ClientPortalLoadingProps) {
  return (
    <PageLoader
      fullScreen
      institutionName={institutionName}
      institutionLogo={institutionLogo}
      message={message}
      className={cn("client-portal-theme bg-background", className)}
    />
  )
}
