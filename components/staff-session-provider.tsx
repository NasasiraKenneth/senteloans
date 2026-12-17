"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { getSession, setSession, type SessionData } from "@/lib/session"
import { hydrateStaffSession } from "@/lib/staff-session-hydration"
import { applyAppearanceToDom, extractAppearanceFromConfig } from "@/lib/appearance"

type StaffSessionContextValue = {
  session: SessionData | null
  refresh: () => Promise<SessionData | null>
}

const StaffSessionContext = createContext<StaffSessionContextValue | null>(null)

export function StaffSessionProvider({
  children,
  initialSession = null,
}: {
  children: ReactNode
  initialSession?: SessionData | null
}) {
  // Initialized from server bootstrap when available so SSR + client hydration match without flashing.
  const [session, setSessionState] = useState<SessionData | null>(initialSession)

  const refresh = useCallback(async () => {
    const local = getSession()
    if (local && !initialSession) setSessionState(local)

    const merged = await hydrateStaffSession()
    if (merged) setSessionState(merged)
    return merged
  }, [initialSession])

  // Sync localStorage before paint (or seed it from server initialSession).
  useLayoutEffect(() => {
    if (initialSession) {
      const local = getSession()
      const merged: SessionData = {
        ...local,
        ...initialSession,
        institution: initialSession.institution
          ? {
              ...local?.institution,
              ...initialSession.institution,
              config: {
                ...(local?.institution?.config || {}),
                ...(initialSession.institution.config || {}),
              },
            }
          : local?.institution,
      }
      setSession(merged)
      setSessionState(merged)
      return
    }
    const local = getSession()
    if (local) setSessionState(local)
  }, [initialSession])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Apply branch appearance saved in `config` whenever saved appearance values change.
  const savedAppearance = extractAppearanceFromConfig(
    session?.institution?.config as Record<string, unknown> | undefined,
  )
  useEffect(() => {
    if (!savedAppearance) return
    applyAppearanceToDom(savedAppearance, { persistLocal: true })
  }, [
    savedAppearance?.themeMode,
    savedAppearance?.accentColor,
    savedAppearance?.compactTables,
    savedAppearance?.reducedMotion,
  ])

  const value = useMemo(() => ({ session, refresh }), [session, refresh])

  return <StaffSessionContext.Provider value={value}>{children}</StaffSessionContext.Provider>
}

export function useStaffSession() {
  const ctx = useContext(StaffSessionContext)
  if (!ctx) {
    throw new Error("useStaffSession must be used within <StaffSessionProvider>")
  }
  return ctx
}

export function useOptionalStaffSession() {
  return useContext(StaffSessionContext)
}
