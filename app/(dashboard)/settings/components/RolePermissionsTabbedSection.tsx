"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { CheckCheck, ChevronLeft, ChevronRight, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import StyledSelect from "@/components/newUI/styled_select"
import { SettingsSection, SettingRow, SettingCheckbox } from "./SettingsPrimitives"

export interface PermissionCatalogItem {
  id: string
  name: string
  module: string
  description?: string | null
}

export interface RoleSummaryItem {
  id: string
  name: string
  description: string | null
}

interface RolePermissionsTabbedSectionProps {
  branchName?: string | null
  roles: RoleSummaryItem[]
  loading: boolean
  selectedRoleId: string
  selectedRoleDescription?: string | null
  isAdminBranchRole: boolean
  actorIsSuperForPerms: boolean
  rolePermissionsByModule: Array<[string, PermissionCatalogItem[]]>
  draftRolePermissionIds: string[]
  canEdit: boolean
  isEditing: boolean
  onRoleChange: (roleId: string) => void
  onTogglePermission: (perm: PermissionCatalogItem) => void
  onBulkUpdatePermissions: (nextIds: string[]) => void
  isPermissionLocked: (perm: PermissionCatalogItem) => boolean
  formatPermissionLabel: (name: string) => string
  inputClass: string
}

function formatModuleLabel(mod: string): string {
  return mod
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function RolePermissionsTabbedSection({
  branchName,
  roles,
  loading,
  selectedRoleId,
  selectedRoleDescription,
  isAdminBranchRole,
  actorIsSuperForPerms,
  rolePermissionsByModule,
  draftRolePermissionIds,
  canEdit,
  isEditing,
  onRoleChange,
  onTogglePermission,
  onBulkUpdatePermissions,
  isPermissionLocked,
  formatPermissionLabel,
  inputClass,
}: RolePermissionsTabbedSectionProps) {
  const [activeModule, setActiveModule] = useState<string>("")
  const [permSearch, setPermSearch] = useState<string>("")
  const editable = canEdit && isEditing
  const tabListRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollShadows = useCallback(() => {
    const el = tabListRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    updateScrollShadows()
    window.addEventListener("resize", updateScrollShadows)
    return () => window.removeEventListener("resize", updateScrollShadows)
  }, [updateScrollShadows, rolePermissionsByModule.length, loading])

  const scrollTabs = (direction: "left" | "right") => {
    const el = tabListRef.current
    if (!el) return
    const delta = Math.max(220, Math.round(el.clientWidth * 0.55))
    el.scrollBy({ left: direction === "left" ? -delta : delta, behavior: "smooth" })
  }

  // Ensure activeModule always points to a valid module tab
  useEffect(() => {
    if (rolePermissionsByModule.length === 0) return
    const exists = rolePermissionsByModule.some(([mod]) => mod === activeModule)
    if (!exists) {
      setActiveModule(rolePermissionsByModule[0][0])
    }
  }, [rolePermissionsByModule, activeModule])

  const totalPermissions = useMemo(
    () => rolePermissionsByModule.reduce((acc, [, perms]) => acc + perms.length, 0),
    [rolePermissionsByModule],
  )

  const activeEntry = useMemo(
    () => rolePermissionsByModule.find(([mod]) => mod === activeModule) || rolePermissionsByModule[0] || null,
    [rolePermissionsByModule, activeModule],
  )

  const searchMatches = useMemo(() => {
    const q = permSearch.trim().toLowerCase()
    if (!q) return null
    return rolePermissionsByModule
      .map(([mod, perms]) => {
        const matched = perms.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            formatPermissionLabel(p.name).toLowerCase().includes(q) ||
            mod.toLowerCase().includes(q),
        )
        return [mod, matched] as [string, PermissionCatalogItem[]]
      })
      .filter(([, perms]) => perms.length > 0)
  }, [permSearch, rolePermissionsByModule, formatPermissionLabel])

  const handleSelectAllInModule = (perms: PermissionCatalogItem[]) => {
    if (!editable) return
    const nextSet = new Set(draftRolePermissionIds)
    for (const p of perms) {
      if (!isPermissionLocked(p)) {
        nextSet.add(p.id)
      }
    }
    onBulkUpdatePermissions(Array.from(nextSet))
  }

  const handleClearModule = (perms: PermissionCatalogItem[]) => {
    if (!editable) return
    const removeIds = new Set(perms.filter((p) => !isPermissionLocked(p)).map((p) => p.id))
    onBulkUpdatePermissions(draftRolePermissionIds.filter((id) => !removeIds.has(id)))
  }

  return (
    <div className="space-y-8">
      <SettingsSection
        title="Roles & Permissions"
        description={
          branchName
            ? `Capabilities apply to branch “${branchName}” only.`
            : "Select a branch role to customize its allowed actions."
        }
        action={
          !loading && totalPermissions > 0 ? (
            <span className="text-xs text-muted-foreground">
              <strong className="font-semibold text-foreground tabular-nums">
                {draftRolePermissionIds.length}
              </strong>{" "}
              / {totalPermissions} enabled
            </span>
          ) : null
        }
      >
        {loading && (
          <div className="py-6 text-sm text-muted-foreground">Loading roles and permissions…</div>
        )}
        {!loading && roles.length === 0 && (
          <div className="py-6 text-sm text-muted-foreground">
            No editable roles were returned for your institution.
          </div>
        )}
        {!loading && roles.length > 0 && (
          <>
            <SettingRow
              label="Role"
              description={
                selectedRoleDescription ||
                (isAdminBranchRole && !actorIsSuperForPerms
                  ? "The Admin role keeps “Edit role permissions” enabled so branch settings remain accessible."
                  : "Choose which branch role to edit.")
              }
            >
              <StyledSelect
                value={selectedRoleId}
                onChange={onRoleChange}
                placeholder="Select a role"
                options={roles.map((r) => ({ value: r.id, label: r.name }))}
                searchable
              />
            </SettingRow>

            <SettingRow
              label="Filter Permissions"
              description="Quickly search across all modules or browse by module tab below."
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Search permissions…"
                  className={`${inputClass} pl-9 pr-8`}
                />
                {permSearch && (
                  <button
                    type="button"
                    onClick={() => setPermSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </SettingRow>
          </>
        )}
      </SettingsSection>

      {!loading && roles.length > 0 && rolePermissionsByModule.length > 0 && (
        searchMatches ? (
          <div className="space-y-6">
            {searchMatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                No permissions matched “{permSearch}”.
              </div>
            ) : (
              searchMatches.map(([mod, perms]) => (
                <div key={mod} className="space-y-2">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {formatModuleLabel(mod)}
                    </h3>
                    <span className="text-[11px] text-muted-foreground">{perms.length} matched</span>
                  </div>
                  <div className="grid grid-cols-1 gap-x-8 gap-y-0.5 pt-1 sm:grid-cols-2 xl:grid-cols-3">
                    {perms.map((p) => {
                      const locked = isPermissionLocked(p)
                      const checked = draftRolePermissionIds.includes(p.id)
                      return (
                        <SettingCheckbox
                          key={p.id}
                          id={`perm-search-${p.id}`}
                          checked={checked}
                          disabled={!editable || locked || loading}
                          label={formatPermissionLabel(p.name)}
                          description={p.name}
                          onChange={() => onTogglePermission(p)}
                        />
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Horizontally Scrollable Underlined Module Tabs */}
            <div className="relative flex items-center border-b border-border">
              {canScrollLeft && (
                <button
                  type="button"
                  onClick={() => scrollTabs("left")}
                  aria-label="Scroll tabs left"
                  className="absolute left-0 z-10 flex h-full items-center bg-gradient-to-r from-background via-background/95 to-transparent pr-4 pl-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card shadow-xs">
                    <ChevronLeft className="h-4 w-4" />
                  </span>
                </button>
              )}

              <div
                ref={tabListRef}
                role="tablist"
                aria-label="Permission modules"
                onScroll={updateScrollShadows}
                className="flex w-full items-center gap-6 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {rolePermissionsByModule.map(([mod, perms]) => {
                  const isSelected = activeEntry?.[0] === mod
                  const enabledCount = perms.filter((p) => draftRolePermissionIds.includes(p.id)).length
                  return (
                    <button
                      key={mod}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        setActiveModule(mod)
                        e.currentTarget.scrollIntoView({
                          behavior: "smooth",
                          inline: "nearest",
                          block: "nearest",
                        })
                      }}
                      className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap pb-3 pt-1 text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? "font-semibold text-brand"
                          : "font-medium text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span>{formatModuleLabel(mod)}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums ${
                          isSelected
                            ? "bg-brand/15 text-brand"
                            : enabledCount > 0
                              ? "bg-muted text-foreground"
                              : "bg-muted/60 text-muted-foreground"
                        }`}
                      >
                        {enabledCount}/{perms.length}
                      </span>
                      {isSelected && (
                        <motion.span
                          layoutId="role-perm-tab-underline"
                          transition={{ type: "spring", stiffness: 450, damping: 35 }}
                          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand"
                          aria-hidden
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollTabs("right")}
                  aria-label="Scroll tabs right"
                  className="absolute right-0 z-10 flex h-full items-center bg-gradient-to-l from-background via-background/95 to-transparent pl-4 pr-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card shadow-xs">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              )}
            </div>

            {/* Active Module Permissions Panel */}
            <AnimatePresence mode="wait" initial={false}>
              {activeEntry && (
                <motion.div
                  key={activeEntry[0]}
                  role="tabpanel"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-xl border border-border bg-card p-5"
                >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {formatModuleLabel(activeEntry[0])} Permissions
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {activeEntry[1].filter((p) => draftRolePermissionIds.includes(p.id)).length} of{" "}
                      {activeEntry[1].length} capabilities enabled for this role.
                    </p>
                  </div>
                  {editable && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSelectAllInModule(activeEntry[1])}
                        className="h-7 px-2.5 text-xs text-brand hover:bg-brand/10 cursor-pointer"
                      >
                        <CheckCheck className="mr-1 h-3.5 w-3.5" />
                        Select all
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleClearModule(activeEntry[1])}
                        className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
                  {activeEntry[1].map((p) => {
                    const locked = isPermissionLocked(p)
                    const checked = draftRolePermissionIds.includes(p.id)
                    return (
                      <SettingCheckbox
                        key={p.id}
                        id={`perm-${p.id}`}
                        checked={checked}
                        disabled={!editable || locked || loading}
                        label={formatPermissionLabel(p.name)}
                        description={p.name}
                        onChange={() => onTogglePermission(p)}
                      />
                    )
                  })}
                </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      )}
    </div>
  )
}
