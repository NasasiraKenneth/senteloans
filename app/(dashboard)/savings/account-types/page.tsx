"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Building2,
  Calendar,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tags,
  Users,
  X,
} from "lucide-react"
import Tooltip from "@mui/material/Tooltip"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import { useToast } from "@/components/ui/toast"

interface AccountTypeRow {
  id: string
  institution_id: string
  branch_id: string
  branch_name?: string | null
  account_name: string
  status: string
  auto_bill_savings: string
  created_at: string
  updated_at: string
  accounts_count?: number
}

const STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Suspended", label: "Suspended" },
]

const inputClass =
  "h-10 rounded-md border border-input bg-background dark:bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-200 hover:border-brand/50 focus:border-brand focus-visible:border-brand disabled:bg-muted/50 disabled:text-muted-foreground disabled:border-border"

export default function SavingsAccountTypesPage() {
  const { toast } = useToast()
  const [accountTypes, setAccountTypes] = useState<AccountTypeRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Inactive" | "Suspended">("all")
  const [autoBillFilter, setAutoBillFilter] = useState<"all" | "true" | "false">("all")
  const [branchFilter, setBranchFilter] = useState("")

  const [permissions, setPermissions] = useState({
    viewSavings: false,
    addAccount: false,
    editAccount: false,
    isSuperAdmin: false,
    branches: [] as Array<{ value: string; label: string }>,
  })

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingRow, setEditingRow] = useState<AccountTypeRow | null>(null)
  const [formName, setFormName] = useState("")
  const [formStatus, setFormStatus] = useState("Active")
  const [formAutoBill, setFormAutoBill] = useState("false")
  const [formBranchId, setFormBranchId] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const canCreateOrEdit = permissions.addAccount || permissions.editAccount || permissions.isSuperAdmin

  const loadPermissions = useCallback(async () => {
    try {
      const res = await fetch("/api/institution/savings/permissions", { cache: "no-store" })
      if (!res.ok) return
      const data = await res.json()
      const p = data?.permissions || {}
      setPermissions({
        viewSavings: !!p.viewSavings,
        addAccount: !!p.addAccount,
        editAccount: !!p.editAccount,
        isSuperAdmin: !!p.isSuperAdmin,
        branches: Array.isArray(p.branches)
          ? p.branches.map((b: { id: string; name: string }) => ({ value: b.id, label: b.name }))
          : [],
      })
    } catch {
      // keep defaults
    }
  }, [])

  const loadAccountTypes = useCallback(
    async (branchIdOverride?: string) => {
      setLoading(true)
      try {
        const params = new URLSearchParams()
        params.set("status", "all")
        const bId = branchIdOverride !== undefined ? branchIdOverride : branchFilter
        if (bId) params.set("branch_id", bId)

        const res = await fetch(`/api/institution/account-types?${params.toString()}`, {
          cache: "no-store",
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(typeof body?.error === "string" ? body.error : "Failed to load account types")
        }
        const data = await res.json()
        setAccountTypes(Array.isArray(data?.accountTypes) ? data.accountTypes : [])
      } catch (e: unknown) {
        toast({
          title: "Unable to load account types",
          description: e instanceof Error ? e.message : "Request failed",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    },
    [branchFilter, toast],
  )

  useEffect(() => {
    void loadPermissions()
    void loadAccountTypes("")
  }, [loadPermissions, loadAccountTypes])

  const filteredAccountTypes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return accountTypes.filter((item) => {
      if (q && !item.account_name.toLowerCase().includes(q)) return false
      if (statusFilter !== "all" && item.status !== statusFilter) return false
      if (autoBillFilter !== "all" && String(item.auto_bill_savings) !== autoBillFilter) return false
      return true
    })
  }, [accountTypes, search, statusFilter, autoBillFilter])

  const stats = useMemo(() => {
    const total = accountTypes.length
    const active = accountTypes.filter((a) => a.status === "Active").length
    const inactive = total - active
    const autoBilled = accountTypes.filter((a) => a.auto_bill_savings === "true").length
    const linkedAccounts = accountTypes.reduce((sum, a) => sum + Number(a.accounts_count ?? 0), 0)
    return { total, active, inactive, autoBilled, linkedAccounts }
  }, [accountTypes])

  const openAddModal = () => {
    setEditingRow(null)
    setFormName("")
    setFormStatus("Active")
    setFormAutoBill("false")
    setFormBranchId(branchFilter || permissions.branches[0]?.value || "")
    setIsModalOpen(true)
  }

  const openEditModal = (row: AccountTypeRow) => {
    setEditingRow(row)
    setFormName(row.account_name)
    setFormStatus(row.status || "Active")
    setFormAutoBill(row.auto_bill_savings || "false")
    setFormBranchId(row.branch_id || "")
    setIsModalOpen(true)
  }

  const handleSave = async () => {
    if (!formName.trim()) {
      toast({
        title: "Validation Error",
        description: "Account type name is required.",
        variant: "warning",
      })
      return
    }

    setIsSaving(true)
    try {
      const isEdit = Boolean(editingRow)
      const url = isEdit
        ? `/api/institution/account-types/${editingRow!.id}`
        : "/api/institution/account-types"
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_name: formName.trim(),
          status: formStatus,
          auto_bill_savings: formAutoBill,
          ...(!isEdit && permissions.isSuperAdmin && formBranchId ? { branch_id: formBranchId } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to save account type"))
      }

      toast({
        title: isEdit ? "Account type updated" : "Account type created",
        description: isEdit
          ? `“${formName.trim()}” updated successfully.`
          : `“${formName.trim()}” created successfully.`,
        variant: "success",
      })
      setIsModalOpen(false)
      setEditingRow(null)
      await loadAccountTypes()
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save account type",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header (mirrors Loan Products) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground text-balance">
            Savings Account Types
          </h2>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Configure and manage savings product types and automatic recurring billing rules.
          </p>
        </div>

        <Tooltip
          title={canCreateOrEdit ? "" : "You do not have permission to manage savings account types"}
          arrow
          placement="top"
        >
          <span className="inline-flex">
            <Button
              type="button"
              onClick={openAddModal}
              disabled={!canCreateOrEdit}
              className="bg-brand text-brand-foreground hover:bg-brand-700 transition-colors cursor-pointer"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Account Type
            </Button>
          </span>
        </Tooltip>
      </div>

      {/* Executive Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border border-border border-t-2 border-t-brand bg-card shadow-2xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Account Types
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand/30 bg-brand/10 text-brand">
              <Tags className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground tabular-nums">{stats.total}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.active} active, {stats.inactive} inactive
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border border-t-2 border-t-emerald-500 bg-card shadow-2xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Auto-Bill Enabled
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <RefreshCw className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground tabular-nums">{stats.autoBilled}</div>
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Automated recurring invoices
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border border-t-2 border-t-sky-500 bg-card shadow-2xs rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Linked Member Accounts
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground tabular-nums">{stats.linkedAccounts}</div>
            <p className="mt-1 text-xs text-muted-foreground">Across all savings account types</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search account types…"
              className={`${inputClass} pl-9`}
            />
          </div>

          {permissions.isSuperAdmin && permissions.branches.length > 0 && (
            <div className="w-full sm:w-56">
              <StyledSelect
                value={branchFilter}
                onChange={(val) => {
                  setBranchFilter(val)
                  void loadAccountTypes(val)
                }}
                placeholder="All Branches"
                options={[{ value: "", label: "All Branches" }, ...permissions.branches]}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
            {(["all", "Active", "Inactive", "Suspended"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  statusFilter === status
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {status === "all" ? "All" : status}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
            {(
              [
                { value: "all", label: "Any Billing" },
                { value: "true", label: "Auto-Bill" },
                { value: "false", label: "Manual" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAutoBillFilter(opt.value)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  autoBillFilter === opt.value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30 p-5"
            />
          ))}
        </div>
      ) : filteredAccountTypes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
            <Tags className="h-5 w-5" />
          </span>
          <p className="mt-3 text-base font-semibold text-foreground">
            {accountTypes.length === 0
              ? "No savings account types yet"
              : "No account types match your filters"}
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {accountTypes.length === 0
              ? "Create your first savings account type (e.g. Compulsory Savings, Voluntary, Fixed Deposit)."
              : "Try clearing the search input or switching the status/billing filter."}
          </p>
          {accountTypes.length === 0 && canCreateOrEdit && (
            <Button
              type="button"
              size="sm"
              onClick={openAddModal}
              className="mt-4 h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add Account Type
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredAccountTypes.map((row) => {
            const isAutoBill = row.auto_bill_savings === "true"
            const isActive = row.status === "Active"
            const isSuspended = row.status === "Suspended"
            const createdDate = row.created_at
              ? new Date(row.created_at).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })
              : null

            return (
              <div
                key={row.id}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-2xs transition-all hover:border-brand/45 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                      <Tags className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {row.account_name}
                      </h3>
                      {row.branch_name && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                          <Building2 className="h-3 w-3 shrink-0" />
                          {row.branch_name}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : isSuspended
                                ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {row.status || "Inactive"}
                        </span>
                        <Badge
                          variant="outline"
                          className={
                            isAutoBill
                              ? "border-brand/30 bg-brand/10 text-[11px] font-medium text-brand"
                              : "border-border bg-muted/50 text-[11px] font-normal text-muted-foreground"
                          }
                        >
                          <RefreshCw className="mr-1 h-2.5 w-2.5" />
                          {isAutoBill ? "Auto-Bill On" : "Manual Billing"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditModal(row)}
                    disabled={!canCreateOrEdit}
                    className="h-8 shrink-0 px-2.5 text-xs text-muted-foreground hover:bg-brand/10 hover:text-brand cursor-pointer"
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Edit
                  </Button>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-muted-foreground/80" />
                    <strong className="font-semibold text-foreground tabular-nums">
                      {row.accounts_count ?? 0}
                    </strong>{" "}
                    {(row.accounts_count ?? 0) === 1 ? "linked account" : "linked accounts"}
                  </span>
                  {createdDate && (
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Calendar className="h-3 w-3 text-muted-foreground/70" />
                      {createdDate}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Account Type Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => {
                if (!isSaving) {
                  setIsModalOpen(false)
                  setEditingRow(null)
                }
              }}
            />
            <motion.div
              className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-4 rounded-2xl border border-border bg-card text-card-foreground p-6 shadow-xl"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            >
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {editingRow ? "Edit Account Type" : "Add Account Type"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editingRow
                      ? "Update details and auto-billing preference for this savings account type."
                      : "Create a new savings account type for your branch."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSaving) {
                      setIsModalOpen(false)
                      setEditingRow(null)
                    }
                  }}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="atName">Account Type Name</Label>
                  <Input
                    id="atName"
                    placeholder="e.g. Voluntary Savings, Fixed Deposit"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {!editingRow && permissions.isSuperAdmin && permissions.branches.length > 0 && (
                  <div className="space-y-1.5">
                    <Label htmlFor="atBranch">Branch</Label>
                    <StyledSelect
                      value={formBranchId}
                      onChange={setFormBranchId}
                      options={permissions.branches}
                      placeholder="Select branch"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="atStatus">Status</Label>
                  <StyledSelect
                    value={formStatus}
                    onChange={setFormStatus}
                    options={STATUS_OPTIONS}
                    placeholder="Select status"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Auto-Bill Savings</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Automatically generate recurring billing invoices for accounts of this type.
                    </p>
                  </div>
                  <label htmlFor="atAutoBill" className="relative inline-flex cursor-pointer shrink-0">
                    <input
                      id="atAutoBill"
                      type="checkbox"
                      className="peer sr-only"
                      checked={formAutoBill === "true"}
                      onChange={(e) => setFormAutoBill(e.target.checked ? "true" : "false")}
                    />
                    <span className="h-5 w-9 rounded-full bg-muted-foreground/30 transition-colors peer-checked:bg-brand" />
                    <span className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4 peer-checked:bg-brand-foreground" />
                  </label>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsModalOpen(false)
                    setEditingRow(null)
                  }}
                  disabled={isSaving}
                  className="cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="bg-brand text-brand-foreground hover:bg-brand-700 cursor-pointer"
                >
                  {isSaving ? "Saving..." : editingRow ? "Update Account Type" : "Create Account Type"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
