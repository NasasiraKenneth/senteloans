"use client"

import {
  normalizeAccentColor,
  normalizeThemeMode,
  type BranchConfigAppearance,
} from "@/lib/institution-branch-config"

export const APPEARANCE_STORAGE_KEYS = {
  themeMode: "theme_mode",
  accentColor: "ui_accent",
  compactTables: "compact_tables",
  reducedMotion: "reduced_motion",
} as const

export const THEME_CHANGE_EVENT = "theme-change"
export const APPEARANCE_PREVIEW_EVENT = "appearance-preview"

export const DEFAULT_APPEARANCE: BranchConfigAppearance = {
  themeMode: "light",
  accentColor: "orange",
  compactTables: false,
  reducedMotion: false,
}

export function extractAppearanceFromConfig(
  config: Record<string, unknown> | null | undefined,
): BranchConfigAppearance | null {
  const raw = config?.appearance
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const a = raw as Record<string, unknown>
  return {
    themeMode: normalizeThemeMode(a.themeMode, "light"),
    accentColor: normalizeAccentColor(a.accentColor, "orange"),
    compactTables: Boolean(a.compactTables),
    reducedMotion: Boolean(a.reducedMotion),
  }
}

export function applyAppearanceToDom(
  appearance: BranchConfigAppearance,
  options?: { persistLocal?: boolean },
): void {
  if (typeof window === "undefined") return
  const persistLocal = options?.persistLocal ?? true
  const mode = normalizeThemeMode(appearance.themeMode, "light")
  const accent = normalizeAccentColor(appearance.accentColor, "orange")
  const compact = Boolean(appearance.compactTables)
  const reduced = Boolean(appearance.reducedMotion)

  try {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const isDark = mode === "dark" || (mode === "system" && prefersDark)

    document.documentElement.classList.toggle("dark", isDark)
    document.documentElement.setAttribute("data-ui-accent", accent)
    document.documentElement.classList.toggle("reduce-motion", reduced)
    document.documentElement.setAttribute("data-compact-tables", compact ? "true" : "false")

    if (persistLocal) {
      localStorage.setItem(APPEARANCE_STORAGE_KEYS.themeMode, mode)
      localStorage.setItem(APPEARANCE_STORAGE_KEYS.accentColor, accent)
      localStorage.setItem(APPEARANCE_STORAGE_KEYS.compactTables, String(compact))
      localStorage.setItem(APPEARANCE_STORAGE_KEYS.reducedMotion, String(reduced))
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
    } else {
      window.dispatchEvent(new Event(APPEARANCE_PREVIEW_EVENT))
    }
  } catch {
    // ignore browser storage restrictions
  }
}

export function clearAppearanceStorage(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(APPEARANCE_STORAGE_KEYS.themeMode)
    localStorage.removeItem(APPEARANCE_STORAGE_KEYS.accentColor)
    localStorage.removeItem(APPEARANCE_STORAGE_KEYS.compactTables)
    localStorage.removeItem(APPEARANCE_STORAGE_KEYS.reducedMotion)
    // Clean up legacy prefixed keys if present
    localStorage.removeItem("senteloans_theme_mode")
    localStorage.removeItem("senteloans_ui_accent")
    localStorage.removeItem("senteloans_compact_tables")
    localStorage.removeItem("senteloans_reduced_motion")

    document.documentElement.classList.remove("dark", "reduce-motion")
    document.documentElement.setAttribute("data-ui-accent", DEFAULT_APPEARANCE.accentColor)
    document.documentElement.removeAttribute("data-compact-tables")
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
  } catch {
    // ignore
  }
}
