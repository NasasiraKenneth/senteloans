"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  APPEARANCE_PREVIEW_EVENT,
  APPEARANCE_STORAGE_KEYS,
  THEME_CHANGE_EVENT,
} from "@/lib/appearance"

interface ThemeModeToggleProps {
  className?: string
}

/**
 * Local light/dark theme icon button for headers.
 * Toggles the theme in the browser only — persistent branch defaults are managed in Settings → Appearance.
 */
export function ThemeModeToggle({ className }: ThemeModeToggleProps) {
  const [isDark, setIsDark] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const sync = () => {
      setIsDark(document.documentElement.classList.contains("dark"))
    }
    sync()
    window.addEventListener(THEME_CHANGE_EVENT, sync)
    window.addEventListener(APPEARANCE_PREVIEW_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, sync)
      window.removeEventListener(APPEARANCE_PREVIEW_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const toggleTheme = () => {
    const nextDark = !isDark
    setIsDark(nextDark)
    try {
      document.documentElement.classList.toggle("dark", nextDark)
      localStorage.setItem(APPEARANCE_STORAGE_KEYS.themeMode, nextDark ? "dark" : "light")
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
    } catch {
      // ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode (session only)" : "Switch to dark mode (session only)"}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer",
        className,
      )}
    >
      {mounted ? (
        isDark ? (
          <Sun className="h-[18px] w-[18px]" />
        ) : (
          <Moon className="h-[18px] w-[18px]" />
        )
      ) : (
        <span className="h-[18px] w-[18px]" aria-hidden />
      )}
    </button>
  )
}
