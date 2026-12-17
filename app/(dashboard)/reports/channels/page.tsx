"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import StyledMultiSelect from "@/components/newUI/styled_multi_select"
import RangeDatePicker, { type DateRangeValue } from "@/components/newUI/range_date_picker"
import TooltipButton from "@/components/newUI/tooltip_button"
import DataTable, { type DataTableColumn } from "@/components/datatables/DataTable"
import { useToast } from "@/components/ui/toast"
import { getSession } from "@/lib/session"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
} from "lucide-react"
import { RiFileExcel2Line, RiResetLeftFill } from "react-icons/ri"
import { BsFileEarmarkPdf } from "react-icons/bs"
import ChannelLogDetail, { type ChannelLogDetailRow } from "./components/channel-log-detail"
import { exportChannelLogsExcel } from "./components/excel-export"
import { exportChannelLogsPdf } from "./components/pdf-export"

type BranchOption = { id: string; name: string; branch_code?: string }

type ChannelSummary = {
  total: number
  sent: number
  failed: number
  skipped: number
  delivery_rate: number
  by_channel: {
    email: number
    sms: number
    whatsapp: number
  }
}

const EMPTY_SUMMARY: ChannelSummary = {
  total: 0,
  sent: 0,
  failed: 0,
  skipped: 0,
  delivery_rate: 0,
  by_channel: { email: 0, sms: 0, whatsapp: 0 },
}

const KNOWN_PROVIDERS = [
  "mailgun",
  "smtp",
  "sendgrid",
  "resend",
  "postmark",
  "brevo",
  "platform_mailgun",
  "africastalking",
  "egosms",
  "twilio",
  "infobip",
  "termii",
  "meta_cloud",
  "360dialog",
  "custom",
  "custom_http",
]

function ChannelBadge({ channel }: { channel: string }) {
  const c = String(channel || "").toLowerCase()
  if (c === "sms") {
    return (
      <Badge variant="outline" className="gap-1 border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300">
        <MessageSquare className="h-3 w-3" />
        SMS
      </Badge>
    )
  }
  if (c === "whatsapp") {
    return (
      <Badge variant="outline" className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
        <MessageCircle className="h-3 w-3" />
        WhatsApp
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1 border-brand/30 bg-brand/10 text-brand">
      <Mail className="h-3 w-3" />
      Email
    </Badge>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s = String(status || "").toLowerCase()
  if (s === "read") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
        <CheckCircle2 className="h-3 w-3" />
        Read
      </span>
    )
  }
  if (s === "delivered" || s === "sent") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        {s === "delivered" ? "Delivered" : "Sent"}
      </span>
    )
  }
  if (s === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">
        <AlertCircle className="h-3 w-3" />
        Failed
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
      <Clock className="h-3 w-3" />
      Skipped
    </span>
  )
}

export default function ChannelLogsReportPage() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const [items, setItems] = useState<ChannelLogDetailRow[]>([])
  const [summary, setSummary] = useState<ChannelSummary>(EMPTY_SUMMARY)
  const [availableProviders, setAvailableProviders] = useState<string[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])

  const [channel, setChannel] = useState("all")
  const [status, setStatus] = useState("all")
  const [provider, setProvider] = useState("all")
  const [search, setSearch] = useState("")
  const [branchIds, setBranchIds] = useState<string[]>([])
  const [dateRange, setDateRange] = useState<DateRangeValue>({ start: "", end: "" })
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string | number>>(new Set())
  const [resetVersion, setResetVersion] = useState(0)

  const loadBranches = useCallback(async () => {
    try {
      const res = await fetch("/api/institution/branches", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (res.ok && Array.isArray(data.items)) {
        setBranches(data.items)
      }
    } catch {
      // ignore
    }
  }, [])

  const buildQuery = useCallback(() => {
    const p = new URLSearchParams()
    p.set("pageSize", "1000")
    if (channel !== "all") p.set("channel", channel)
    if (status !== "all") p.set("status", status)
    if (provider !== "all") p.set("provider", provider)
    if (search.trim()) p.set("q", search.trim())
    if (dateRange.start.trim()) p.set("dateStart", dateRange.start.trim())
    if (dateRange.end.trim()) p.set("dateEnd", dateRange.end.trim())
    if (isSuperAdmin && branchIds.length > 0) p.set("branches", branchIds.join(","))
    return p
  }, [channel, status, provider, search, dateRange.start, dateRange.end, isSuperAdmin, branchIds])

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/institution/reports/channels?${buildQuery().toString()}`, {
        cache: "no-store",
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
      setItems(Array.isArray(data.items) ? data.items : [])
      setSummary({
        total: Number(data?.summary?.total || 0),
        sent: Number(data?.summary?.sent || 0),
        failed: Number(data?.summary?.failed || 0),
        skipped: Number(data?.summary?.skipped || 0),
        delivery_rate: Number(data?.summary?.delivery_rate || 0),
        by_channel: {
          email: Number(data?.summary?.by_channel?.email || 0),
          sms: Number(data?.summary?.by_channel?.sms || 0),
          whatsapp: Number(data?.summary?.by_channel?.whatsapp || 0),
        },
      })
      if (Array.isArray(data.providers)) {
        setAvailableProviders(data.providers)
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to load channel logs"
      toast({ variant: "destructive", title: "Could not load channel logs", description: msg })
      setItems([])
      setSummary(EMPTY_SUMMARY)
    } finally {
      setLoading(false)
    }
  }, [buildQuery, toast])

  useEffect(() => {
    const s = getSession()
    const role = String(s?.role || "").trim().toLowerCase()
    const superAdmin = role === "super_admin"
    setIsSuperAdmin(superAdmin)
    if (superAdmin) void loadBranches()
  }, [loadBranches])

  useEffect(() => {
    void loadReport()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (resetVersion === 0) return
    void loadReport()
  }, [resetVersion, loadReport])

  const branchOptions = useMemo(
    () =>
      branches.map((b) => ({
        value: b.id,
        label: b.branch_code ? `${b.name} (${b.branch_code})` : b.name,
      })),
    [branches],
  )

  const channelOptions = useMemo(
    () => [
      { value: "all", label: "All channels" },
      { value: "email", label: "Email" },
      { value: "sms", label: "SMS" },
      { value: "whatsapp", label: "WhatsApp" },
    ],
    [],
  )

  const statusOptions = useMemo(
    () => [
      { value: "all", label: "All statuses" },
      { value: "sent", label: "Sent" },
      { value: "delivered", label: "Delivered" },
      { value: "read", label: "Read" },
      { value: "failed", label: "Failed" },
      { value: "skipped", label: "Skipped" },
    ],
    [],
  )

  const providerOptions = useMemo(() => {
    const merged = Array.from(new Set([...availableProviders, ...KNOWN_PROVIDERS]))
    return [
      { value: "all", label: "All providers" },
      ...merged.map((p) => ({
        value: p,
        label: p.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      })),
    ]
  }, [availableProviders])

  const columns = useMemo<DataTableColumn<ChannelLogDetailRow>[]>(() => {
    const cols: DataTableColumn<ChannelLogDetailRow>[] = [
      {
        key: "created_at",
        header: "Date",
        render: (r) =>
          String(r.created_at || "")
            .replace("T", " ")
            .slice(0, 19) || "—",
      },
      {
        key: "channel",
        header: "Channel",
        render: (r) => <ChannelBadge channel={r.channel} />,
      },
    ]

    if (isSuperAdmin) {
      cols.push({
        key: "branch_name",
        header: "Branch",
        render: (r) => r.branch_name || "—",
      })
    }

    cols.push(
      {
        key: "recipient",
        header: "Recipient",
        render: (r) => <span className="font-medium text-foreground">{r.recipient || "—"}</span>,
      },
      {
        key: "subject",
        header: "Subject / Preview",
        render: (r) => (
          <div className="max-w-[320px] truncate" title={r.subject || ""}>
            {r.subject || "—"}
          </div>
        ),
      },
      {
        key: "provider",
        header: "Provider",
        render: (r) =>
          r.provider ? (
            <Badge variant="outline" className="border-border bg-muted/50 text-[11px] uppercase">
              {r.provider}
            </Badge>
          ) : (
            "—"
          ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => <StatusBadge status={r.status} />,
      },
    )

    return cols
  }, [isSuperAdmin])

  const toggleExpand = (rowId: string | number) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev)
      if (next.has(rowId)) next.delete(rowId)
      else next.add(rowId)
      return next
    })
  }

  const handleReset = () => {
    setChannel("all")
    setStatus("all")
    setProvider("all")
    setSearch("")
    setBranchIds([])
    setDateRange({ start: "", end: "" })
    setResetVersion((v) => v + 1)
  }

  const handleExportExcel = async () => {
    const rows = await exportChannelLogsExcel({
      items,
      isSuperAdmin,
      branchIds,
      branches: branches.map((b) => ({ id: b.id, name: b.name })),
      buildQuery,
    })
    if (rows > 0) {
      toast({ variant: "success", title: "Export started", description: `${rows} row(s) exported to XLSX.` })
    } else {
      toast({ variant: "warning", title: "No data exported", description: "No channel logs found to export." })
    }
  }

  const handleExportPdf = async () => {
    const rows = await exportChannelLogsPdf({
      items,
      isSuperAdmin,
      branchIds,
      branches: branches.map((b) => ({ id: b.id, name: b.name })),
      buildQuery,
    })
    if (rows > 0) {
      toast({ variant: "success", title: "Export started", description: `${rows} row(s) exported to PDF.` })
    } else {
      toast({ variant: "warning", title: "No data exported", description: "No channel logs found to export." })
    }
  }

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Channel Delivery Logs</h1>
        <p className="text-muted-foreground">
          Monitor outbound Email, SMS, and WhatsApp delivery status, provider responses, and errors.
        </p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Messages</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{summary.total.toLocaleString()}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Email {summary.by_channel.email} · SMS {summary.by_channel.sms} · WhatsApp {summary.by_channel.whatsapp}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Delivered (Sent)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {summary.sent.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Accepted by provider</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Failed / Skipped</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {summary.failed.toLocaleString()}
              <span className="ml-2 text-sm font-medium text-amber-600 dark:text-amber-400">
                / {summary.skipped.toLocaleString()} skipped
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Click any row to inspect error details</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Delivery Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-brand">{summary.delivery_rate.toFixed(1)}%</div>
            <p className="mt-1 text-xs text-muted-foreground">Sent vs. attempted deliveries</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
          <CardDescription>
            Filter outbound delivery history by channel, delivery status, provider, recipient, date, or branch.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-row flex-wrap items-end gap-3">
            {isSuperAdmin && (
              <div className="w-auto min-w-[260px] space-y-2">
                <Label>Branch</Label>
                <StyledMultiSelect
                  value={branchIds}
                  onChange={setBranchIds}
                  placeholder="All branches"
                  options={branchOptions}
                  searchable
                />
              </div>
            )}

            <div className="w-auto min-w-[180px] space-y-2">
              <Label>Channel</Label>
              <StyledSelect
                value={channel}
                onChange={setChannel}
                placeholder="All channels"
                options={channelOptions}
              />
            </div>

            <div className="w-auto min-w-[180px] space-y-2">
              <Label>Status</Label>
              <StyledSelect
                value={status}
                onChange={setStatus}
                placeholder="All statuses"
                options={statusOptions}
              />
            </div>

            <div className="w-auto min-w-[200px] space-y-2">
              <Label>Provider</Label>
              <StyledSelect
                value={provider}
                onChange={setProvider}
                placeholder="All providers"
                options={providerOptions}
              />
            </div>

            <div className="w-auto min-w-[280px] space-y-2">
              <Label>Date range</Label>
              <RangeDatePicker
                value={dateRange}
                onChange={setDateRange}
                placeholder="Filter by delivery date"
              />
            </div>

            <div className="w-auto min-w-[240px] flex-1 space-y-2">
              <Label htmlFor="channelLogSearch">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="channelLogSearch"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void loadReport()
                  }}
                  placeholder="Recipient, subject, template, error…"
                  className="h-10 pl-9"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <TooltipButton
              tooltip="Apply filters"
              onClick={() => void loadReport()}
              disabled={loading}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
            </TooltipButton>
            <TooltipButton
              tooltip="Reset filters"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <RiResetLeftFill className="h-4 w-4" />
            </TooltipButton>
            <TooltipButton
              tooltip="Refresh"
              onClick={() => void loadReport()}
              disabled={loading}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-input bg-background transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </TooltipButton>
            <TooltipButton
              tooltip="Export XLS"
              onClick={() => void handleExportExcel()}
              disabled={loading || items.length === 0}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-green-200 bg-background text-green-600 transition-colors hover:bg-green-50 hover:text-green-700 dark:border-green-800 dark:hover:bg-green-950/40"
            >
              <RiFileExcel2Line className="h-4 w-4" />
            </TooltipButton>
            <TooltipButton
              tooltip="Export PDF"
              onClick={() => void handleExportPdf()}
              disabled={loading || items.length === 0}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-red-200 bg-background text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:border-red-800 dark:hover:bg-red-950/40"
            >
              <BsFileEarmarkPdf className="h-4 w-4" />
            </TooltipButton>
          </div>
        </CardContent>
      </Card>

      <DataTable
        title="Delivery log entries"
        columns={columns}
        rows={items}
        loading={loading}
        emptyMessage="No channel delivery logs match the current filters."
        renderDetail={(row) => <ChannelLogDetail row={row} />}
        expandedRowIds={expandedRowIds}
        onToggleExpand={toggleExpand}
        onRowClick={(row) => toggleExpand(row.id)}
      />
    </>
  )
}
