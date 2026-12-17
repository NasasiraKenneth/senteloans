"use client"

import { useEffect, useState, type ReactNode } from "react"
import { MotionConfig } from "framer-motion"
import {
  APPEARANCE_PREVIEW_EVENT,
  APPEARANCE_STORAGE_KEYS,
  THEME_CHANGE_EVENT,
} from "@/lib/appearance"

/**
 * Keeps Framer Motion's `reducedMotion` and OS `prefers-color-scheme` (when
 * theme mode is `"system"`) synchronized with Appearance settings across the app.
 */
export function AppearanceRuntime({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const syncMotion = () => {
      setReducedMotion(document.documentElement.classList.contains("reduce-motion"))
    }
    syncMotion()

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      try {
        const mode = localStorage.getItem(APPEARANCE_STORAGE_KEYS.themeMode)
        if (!mode || mode === "system") {
          document.documentElement.classList.toggle("dark", e.matches)
          window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
        }
      } catch {
        // ignore
      }
    }

    window.addEventListener(THEME_CHANGE_EVENT, syncMotion)
    window.addEventListener(APPEARANCE_PREVIEW_EVENT, syncMotion)
    mediaQuery.addEventListener("change", handleSystemThemeChange)

    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, syncMotion)
      window.removeEventListener(APPEARANCE_PREVIEW_EVENT, syncMotion)
      mediaQuery.removeEventListener("change", handleSystemThemeChange)
    }
  }, [])

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      {children}
    </MotionConfig>
  )
}
