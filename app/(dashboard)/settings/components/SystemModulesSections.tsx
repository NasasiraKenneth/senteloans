"use client"

import { useEffect, useRef, useState } from "react"
import {
  Bell,
  BookOpen,
  Check,
  Copy,
  FileText,
  KeyRound,
  Plug,
  RefreshCw,
  ShieldCheck,
  Webhook,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import { useToast } from "@/components/ui/toast"
import { SettingsSection, SettingRow, SettingToggle, SettingCheckbox } from "./SettingsPrimitives"
import type { DraftSectionActions } from "./BillingPaymentsSection"

interface ModuleSectionProps {
  institutionId: string
  institutionName?: string
  canEdit: boolean
  isEditing: boolean
  actionsRef?: React.MutableRefObject<DraftSectionActions | null>
  inputClass: string
}

/* ============================================================================
 * 1. NOTIFICATIONS SETTINGS (Directly inspired by screenshot's My Notifications)
 * ============================================================================ */

interface NotificationsDraft {
  mobilePush: boolean
  desktopNotification: boolean
  emailNotification: boolean
  dailyDigestTime: string
  notifyWhen: {
    newMemberRegistered: boolean
    loanApplicationSubmitted: boolean
    repaymentRecorded: boolean
    loanOverdueAlert: boolean
    withdrawalApprovalNeeded: boolean
    gatewayFailureAlert: boolean
  }
  upcomingReminderDays: string
  overdueCadence: string
  autoMonthlyStatements: boolean
}

const DEFAULT_NOTIFICATIONS_DRAFT: NotificationsDraft = {
  mobilePush: true,
  desktopNotification: true,
  emailNotification: true,
  dailyDigestTime: "08:00",
  notifyWhen: {
    newMemberRegistered: true,
    loanApplicationSubmitted: true,
    repaymentRecorded: true,
    loanOverdueAlert: true,
    withdrawalApprovalNeeded: true,
    gatewayFailureAlert: true,
  },
  upcomingReminderDays: "3",
  overdueCadence: "every_3_days",
  autoMonthlyStatements: false,
}

export function NotificationsSettingsSection({
  institutionId,
  canEdit,
  isEditing,
  actionsRef,
}: ModuleSectionProps) {
  const { toast } = useToast()
  const storageKey = `notifications_settings_${institutionId || "default"}`
  const editable = canEdit && isEditing
  const [draft, setDraft] = useState<NotificationsDraft>(DEFAULT_NOTIFICATIONS_DRAFT)
  const savedDraftRef = useRef<NotificationsDraft>(DEFAULT_NOTIFICATIONS_DRAFT)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NotificationsDraft>
        const merged: NotificationsDraft = {
          ...DEFAULT_NOTIFICATIONS_DRAFT,
          ...parsed,
          notifyWhen: { ...DEFAULT_NOTIFICATIONS_DRAFT.notifyWhen, ...(parsed.notifyWhen || {}) },
        }
        setDraft(merged)
        savedDraftRef.current = merged
      }
    } catch {
      // ignore
    }
  }, [storageKey])

  const handleSave = (): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      savedDraftRef.current = draft
      toast({
        title: "Notification rules saved",
        description: "Staff alerts and member reminder preferences updated.",
        variant: "success",
      })
      return true
    } catch {
      toast({ title: "Error", description: "Could not save notification preferences.", variant: "destructive" })
      return false
    }
  }

  useEffect(() => {
    if (!actionsRef) return
    actionsRef.current = {
      save: handleSave,
      cancel: () => setDraft(savedDraftRef.current),
    }
    return () => {
      actionsRef.current = null
    }
  })

  return (
    <div className="space-y-10">
      <SettingsSection
        title="Staff Notifications"
        description="Choose when and how staff members receive operational alerts from your institution."
      >
        <div className="py-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-foreground">Notify staff when…</p>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
              <Bell className="h-3.5 w-3.5" />
              Operational Alerts
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-x-8 gap-y-0.5 sm:grid-cols-2">
            <SettingCheckbox
              id="notif_member"
              checked={draft.notifyWhen.newMemberRegistered}
              disabled={!editable}
              label="New member registered or KYC uploaded"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, newMemberRegistered: checked } }))
              }
            />
            <SettingCheckbox
              id="notif_loan_app"
              checked={draft.notifyWhen.loanApplicationSubmitted}
              disabled={!editable}
              label="Loan application pending approval"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, loanApplicationSubmitted: checked } }))
              }
            />
            <SettingCheckbox
              id="notif_repayment"
              checked={draft.notifyWhen.repaymentRecorded}
              disabled={!editable}
              label="Loan repayment or deposit posted"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, repaymentRecorded: checked } }))
              }
            />
            <SettingCheckbox
              id="notif_overdue"
              checked={draft.notifyWhen.loanOverdueAlert}
              disabled={!editable}
              label="Installment becomes overdue or defaulted"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, loanOverdueAlert: checked } }))
              }
            />
            <SettingCheckbox
              id="notif_withdraw"
              checked={draft.notifyWhen.withdrawalApprovalNeeded}
              disabled={!editable}
              label="Withdrawal or expense requires approval"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, withdrawalApprovalNeeded: checked } }))
              }
            />
            <SettingCheckbox
              id="notif_gateway"
              checked={draft.notifyWhen.gatewayFailureAlert}
              disabled={!editable}
              label="Email delivery or payment webhook fails"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, notifyWhen: { ...p.notifyWhen, gatewayFailureAlert: checked } }))
              }
            />
          </div>
        </div>

        <SettingRow
          label="Mobile Push Notifications"
          htmlFor="notifMobilePush"
          description="Receive push alerts whenever your institution requires attention."
          controlWidth="auto"
        >
          <SettingToggle
            id="notifMobilePush"
            checked={draft.mobilePush}
            disabled={!editable}
            ariaLabel="Mobile push notifications"
            onChange={(checked) => setDraft((p) => ({ ...p, mobilePush: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Desktop & In-App Notifications"
          htmlFor="notifDesktop"
          description="Show real-time toast and bell notifications while logged into the dashboard."
          controlWidth="auto"
        >
          <SettingToggle
            id="notifDesktop"
            checked={draft.desktopNotification}
            disabled={!editable}
            ariaLabel="Desktop notifications"
            onChange={(checked) => setDraft((p) => ({ ...p, desktopNotification: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Email Notifications"
          htmlFor="notifEmail"
          description="Send alert summaries and critical warnings to staff email addresses."
          controlWidth="auto"
        >
          <SettingToggle
            id="notifEmail"
            checked={draft.emailNotification}
            disabled={!editable}
            ariaLabel="Email notifications"
            onChange={(checked) => setDraft((p) => ({ ...p, emailNotification: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Daily Portfolio Digest Time"
          description="Time of day to send the daily collections & arrears summary."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.dailyDigestTime}
            onChange={(v) => setDraft((p) => ({ ...p, dailyDigestTime: v }))}
            placeholder="Select time"
            disabled={!editable}
            options={[
              { value: "07:00", label: "07:00 AM" },
              { value: "08:00", label: "08:00 AM" },
              { value: "17:00", label: "05:00 PM" },
              { value: "18:00", label: "06:00 PM" },
              { value: "off", label: "Disabled" },
            ]}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Automated Member Reminders"
        description="Configure reminder timing across active messaging channels (Email, SMS, WhatsApp)."
      >
        <SettingRow
          label="Upcoming Repayment Reminder"
          description="How many days before an installment due date to remind members."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.upcomingReminderDays}
            onChange={(v) => setDraft((p) => ({ ...p, upcomingReminderDays: v }))}
            placeholder="Select lead time"
            disabled={!editable}
            options={[
              { value: "1", label: "1 day before" },
              { value: "2", label: "2 days before" },
              { value: "3", label: "3 days before" },
              { value: "5", label: "5 days before" },
              { value: "7", label: "7 days before" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Overdue Follow-Up Cadence"
          description="Frequency of reminders once a loan installment is past due."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.overdueCadence}
            onChange={(v) => setDraft((p) => ({ ...p, overdueCadence: v }))}
            placeholder="Select cadence"
            disabled={!editable}
            options={[
              { value: "daily", label: "Daily" },
              { value: "every_3_days", label: "Every 3 days" },
              { value: "weekly", label: "Weekly" },
              { value: "manual", label: "Manual only" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Auto-Send Monthly Member Statements"
          htmlFor="notifMonthlyStatements"
          description="Deliver a monthly summary of savings, shares, and active loans on the 1st of each month."
          controlWidth="auto"
        >
          <SettingToggle
            id="notifMonthlyStatements"
            checked={draft.autoMonthlyStatements}
            disabled={!editable}
            ariaLabel="Auto send monthly member statements"
            onChange={(checked) => setDraft((p) => ({ ...p, autoMonthlyStatements: checked }))}
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}

/* ============================================================================
 * 2. DOCUMENT TEMPLATES & NUMBERING
 * ============================================================================ */

interface TemplatesDraft {
  invoicePrefix: string
  receiptPrefix: string
  loanPrefix: string
  memberPrefix: string
  paperSize: string
  showLogo: boolean
  showBranchLicense: boolean
  showUnpaidWatermark: boolean
  footerDisclaimer: string
}

const DEFAULT_TEMPLATES_DRAFT: TemplatesDraft = {
  invoicePrefix: "INV-",
  receiptPrefix: "RCT-",
  loanPrefix: "LN-",
  memberPrefix: "MEM-",
  paperSize: "A4",
  showLogo: true,
  showBranchLicense: true,
  showUnpaidWatermark: true,
  footerDisclaimer:
    "Thank you for banking with us. Please keep this document for your records. Contact your branch for any discrepancies within 14 days.",
}

export function TemplatesSettingsSection({
  institutionId,
  canEdit,
  isEditing,
  actionsRef,
  inputClass,
}: ModuleSectionProps) {
  const { toast } = useToast()
  const storageKey = `templates_settings_${institutionId || "default"}`
  const editable = canEdit && isEditing
  const [draft, setDraft] = useState<TemplatesDraft>(DEFAULT_TEMPLATES_DRAFT)
  const savedDraftRef = useRef<TemplatesDraft>(DEFAULT_TEMPLATES_DRAFT)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TemplatesDraft>
        const merged = { ...DEFAULT_TEMPLATES_DRAFT, ...parsed }
        setDraft(merged)
        savedDraftRef.current = merged
      }
    } catch {
      // ignore
    }
  }, [storageKey])

  const handleSave = (): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      savedDraftRef.current = draft
      toast({
        title: "Document templates saved",
        description: "Numbering prefixes and PDF branding defaults updated.",
        variant: "success",
      })
      return true
    } catch {
      toast({ title: "Error", description: "Failed to save template settings.", variant: "destructive" })
      return false
    }
  }

  useEffect(() => {
    if (!actionsRef) return
    actionsRef.current = {
      save: handleSave,
      cancel: () => setDraft(savedDraftRef.current),
    }
    return () => {
      actionsRef.current = null
    }
  })

  return (
    <div className="space-y-10">
      <SettingsSection
        title="Document Numbering Prefixes"
        description="Standardize reference prefixes used across generated PDFs, statements, and receipts."
      >
        <SettingRow label="Invoice Prefix" htmlFor="tplInvPrefix" description={`Preview: ${draft.invoicePrefix || "INV-"}2026-0001`} controlWidth="sm">
          <Input
            id="tplInvPrefix"
            value={draft.invoicePrefix}
            onChange={(e) => setDraft((p) => ({ ...p, invoicePrefix: e.target.value }))}
            disabled={!editable}
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Transaction Receipt Prefix" htmlFor="tplRctPrefix" description={`Preview: ${draft.receiptPrefix || "RCT-"}2026-0001`} controlWidth="sm">
          <Input
            id="tplRctPrefix"
            value={draft.receiptPrefix}
            onChange={(e) => setDraft((p) => ({ ...p, receiptPrefix: e.target.value }))}
            disabled={!editable}
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Loan Reference Prefix" htmlFor="tplLoanPrefix" description={`Preview: ${draft.loanPrefix || "LN-"}2026-0001`} controlWidth="sm">
          <Input
            id="tplLoanPrefix"
            value={draft.loanPrefix}
            onChange={(e) => setDraft((p) => ({ ...p, loanPrefix: e.target.value }))}
            disabled={!editable}
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Member Number Prefix" htmlFor="tplMemPrefix" description={`Preview: ${draft.memberPrefix || "MEM-"}0001`} controlWidth="sm">
          <Input
            id="tplMemPrefix"
            value={draft.memberPrefix}
            onChange={(e) => setDraft((p) => ({ ...p, memberPrefix: e.target.value }))}
            disabled={!editable}
            className={inputClass}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="PDF Branding & Layout"
        description="Control header branding, page format, and footer notes on exported documents."
      >
        <SettingRow label="Default Paper Size" description="Page format for printable statements and receipts." controlWidth="sm">
          <StyledSelect
            value={draft.paperSize}
            onChange={(v) => setDraft((p) => ({ ...p, paperSize: v }))}
            placeholder="Select paper size"
            disabled={!editable}
            options={[
              { value: "A4", label: "A4 (Standard)" },
              { value: "LETTER", label: "US Letter" },
              { value: "THERMAL_80", label: "Thermal 80mm Receipt" },
            ]}
          />
        </SettingRow>

        <SettingRow label="Include Institution Logo" htmlFor="tplLogo" description="Render your uploaded organization logo in PDF headers." controlWidth="auto">
          <SettingToggle
            id="tplLogo"
            checked={draft.showLogo}
            disabled={!editable}
            ariaLabel="Include institution logo on PDFs"
            onChange={(checked) => setDraft((p) => ({ ...p, showLogo: checked }))}
          />
        </SettingRow>

        <SettingRow label="Show Branch Address & License No." htmlFor="tplLicense" description="Display branch registration and license details beneath the document title." controlWidth="auto">
          <SettingToggle
            id="tplLicense"
            checked={draft.showBranchLicense}
            disabled={!editable}
            ariaLabel="Show branch license details"
            onChange={(checked) => setDraft((p) => ({ ...p, showBranchLicense: checked }))}
          />
        </SettingRow>

        <SettingRow label="Watermark Unpaid / Draft Invoices" htmlFor="tplWatermark" description="Show a subtle diagonal status watermark on unpaid or voided invoices." controlWidth="auto">
          <SettingToggle
            id="tplWatermark"
            checked={draft.showUnpaidWatermark}
            disabled={!editable}
            ariaLabel="Watermark unpaid invoices"
            onChange={(checked) => setDraft((p) => ({ ...p, showUnpaidWatermark: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Default Footer & Terms"
          htmlFor="tplFooter"
          description="Printed at the bottom of invoices, receipts, and loan schedules."
          align="start"
          controlWidth="lg"
        >
          <Textarea
            id="tplFooter"
            rows={3}
            value={draft.footerDisclaimer}
            onChange={(e) => setDraft((p) => ({ ...p, footerDisclaimer: e.target.value }))}
            disabled={!editable}
            className={`${inputClass} min-h-[84px] resize-y`}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="System Document Templates"
        description="Built-in PDF templates automatically populated with live institution and member data."
      >
        <div className="py-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { name: "Payment Receipt", status: "Active", desc: "Issued for repayments, deposits, and share purchases." },
            { name: "Member Invoice", status: "Active", desc: "Itemized invoice with bank transfer & payment instructions." },
            { name: "Loan Repayment Schedule", status: "Active", desc: "Full installment breakdown with principal and interest." },
            { name: "Member Account Statement", status: "Active", desc: "Periodic ledger of savings, shares, and loan balances." },
            { name: "Loan Agreement Contract", status: "Template Ready", desc: "Printable borrower & guarantor agreement form." },
            { name: "Share Certificate", status: "Template Ready", desc: "Official shareholding certificate for SACCO members." },
          ].map((tpl) => (
            <div key={tpl.name} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <FileText className="h-4 w-4" />
                </span>
                <Badge
                  variant="outline"
                  className={
                    tpl.status === "Active"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-muted/60 text-[10px] text-muted-foreground"
                  }
                >
                  {tpl.status}
                </Badge>
              </div>
              <p className="mt-2.5 text-sm font-semibold text-foreground">{tpl.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{tpl.desc}</p>
            </div>
          ))}
        </div>
      </SettingsSection>
    </div>
  )
}

/* ============================================================================
 * 3. API & WEBHOOKS / INTEGRATIONS
 * ============================================================================ */

interface IntegrationsDraft {
  apiEnabled: boolean
  apiEnvironment: "sandbox" | "production"
  rateLimitPerMin: string
  webhookUrl: string
  webhookSecret: string
  retryPolicy: string
  webhookEvents: {
    memberCreated: boolean
    loanApproved: boolean
    loanDisbursed: boolean
    repaymentRecorded: boolean
    savingsDeposited: boolean
    invoicePaid: boolean
  }
  connectors: {
    accountingSync: boolean
    crbLookup: boolean
    kycVerification: boolean
  }
}

const DEFAULT_INTEGRATIONS_DRAFT: IntegrationsDraft = {
  apiEnabled: false,
  apiEnvironment: "sandbox",
  rateLimitPerMin: "120",
  webhookUrl: "",
  webhookSecret: "",
  retryPolicy: "exponential_3",
  webhookEvents: {
    memberCreated: true,
    loanApproved: true,
    loanDisbursed: true,
    repaymentRecorded: true,
    savingsDeposited: false,
    invoicePaid: true,
  },
  connectors: {
    accountingSync: false,
    crbLookup: false,
    kycVerification: false,
  },
}

export function IntegrationsApiSettingsSection({
  institutionId,
  canEdit,
  isEditing,
  actionsRef,
  inputClass,
}: ModuleSectionProps) {
  const { toast } = useToast()
  const storageKey = `integrations_settings_${institutionId || "default"}`
  const editable = canEdit && isEditing
  const [draft, setDraft] = useState<IntegrationsDraft>(DEFAULT_INTEGRATIONS_DRAFT)
  const savedDraftRef = useRef<IntegrationsDraft>(DEFAULT_INTEGRATIONS_DRAFT)
  const [copied, setCopied] = useState(false)
  const [origin, setOrigin] = useState("https://your-domain.com")

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin)
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<IntegrationsDraft>
        const merged: IntegrationsDraft = {
          ...DEFAULT_INTEGRATIONS_DRAFT,
          ...parsed,
          webhookEvents: { ...DEFAULT_INTEGRATIONS_DRAFT.webhookEvents, ...(parsed.webhookEvents || {}) },
          connectors: { ...DEFAULT_INTEGRATIONS_DRAFT.connectors, ...(parsed.connectors || {}) },
        }
        setDraft(merged)
        savedDraftRef.current = merged
      }
    } catch {
      // ignore
    }
  }, [storageKey])

  const handleSave = (): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      savedDraftRef.current = draft
      toast({
        title: "API & webhook settings saved",
        description: "Integration configuration saved as a draft ready for live API activation.",
        variant: "success",
      })
      return true
    } catch {
      toast({ title: "Error", description: "Failed to save integration settings.", variant: "destructive" })
      return false
    }
  }

  useEffect(() => {
    if (!actionsRef) return
    actionsRef.current = {
      save: handleSave,
      cancel: () => setDraft(savedDraftRef.current),
    }
    return () => {
      actionsRef.current = null
    }
  })

  const apiBaseUrl = `${origin}/api/v1`

  return (
    <div className="space-y-10">
      <SettingsSection
        title="Developer API Access"
        description="Connect external accounting software, mobile apps, and custom portals via REST API."
        action={
          <Badge variant="outline" className="border-border bg-muted/60 text-[11px] text-muted-foreground">
            API Integration Ready
          </Badge>
        }
      >
        <SettingRow
          label="Enable External REST API"
          htmlFor="apiEnabled"
          description="Allow authenticated server-to-server requests scoped to your institution."
          controlWidth="auto"
        >
          <SettingToggle
            id="apiEnabled"
            checked={draft.apiEnabled}
            disabled={!editable}
            ariaLabel="Enable External REST API"
            onChange={(checked) => setDraft((p) => ({ ...p, apiEnabled: checked }))}
          />
        </SettingRow>

        <SettingRow label="API Environment" controlWidth="sm">
          <StyledSelect
            value={draft.apiEnvironment}
            onChange={(v) => setDraft((p) => ({ ...p, apiEnvironment: v as "sandbox" | "production" }))}
            placeholder="Select environment"
            disabled={!editable}
            options={[
              { value: "sandbox", label: "Sandbox" },
              { value: "production", label: "Production" },
            ]}
          />
        </SettingRow>

        <SettingRow label="Base API Endpoint" description="Root URL for institution REST API calls." controlWidth="lg">
          <div className="flex items-center gap-2">
            <Input readOnly value={apiBaseUrl} className={`${inputClass} font-mono text-xs`} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(apiBaseUrl).catch(() => {})
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
              className="h-10 shrink-0 px-3 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </SettingRow>

        <SettingRow label="Rate Limit" description="Maximum API requests allowed per minute per key." controlWidth="sm">
          <StyledSelect
            value={draft.rateLimitPerMin}
            onChange={(v) => setDraft((p) => ({ ...p, rateLimitPerMin: v }))}
            placeholder="Select rate limit"
            disabled={!editable}
            options={[
              { value: "60", label: "60 req / min" },
              { value: "120", label: "120 req / min" },
              { value: "300", label: "300 req / min" },
              { value: "1000", label: "1,000 req / min" },
            ]}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Outbound Webhooks"
        description="Push real-time signed JSON event payloads to your external systems."
      >
        <SettingRow label="Webhook Endpoint URL" htmlFor="whEndpoint" controlWidth="lg">
          <Input
            id="whEndpoint"
            value={draft.webhookUrl}
            onChange={(e) => setDraft((p) => ({ ...p, webhookUrl: e.target.value }))}
            disabled={!editable}
            placeholder="https://api.your-system.com/webhooks/senteloans"
            className={inputClass}
          />
        </SettingRow>

        <SettingRow label="Signing Secret" htmlFor="whSecret" description="Used to verify X-SenteLoans-Signature HMAC headers." controlWidth="lg">
          <Input
            id="whSecret"
            type="password"
            value={draft.webhookSecret}
            onChange={(e) => setDraft((p) => ({ ...p, webhookSecret: e.target.value }))}
            disabled={!editable}
            placeholder="whsec_xxxxxxxxxxxxxxxx"
            className={inputClass}
          />
        </SettingRow>

        <SettingRow label="Retry Policy" controlWidth="md">
          <StyledSelect
            value={draft.retryPolicy}
            onChange={(v) => setDraft((p) => ({ ...p, retryPolicy: v }))}
            placeholder="Select retry policy"
            disabled={!editable}
            options={[
              { value: "exponential_3", label: "Exponential backoff (3 retries)" },
              { value: "exponential_5", label: "Exponential backoff (5 retries)" },
              { value: "none", label: "No automatic retries" },
            ]}
          />
        </SettingRow>

        <div className="py-4">
          <p className="text-sm font-medium text-foreground">Subscribed Events</p>
          <p className="mt-0.5 mb-2 text-xs text-muted-foreground">
            Select which lifecycle events emit outbound webhook deliveries.
          </p>
          <div className="grid grid-cols-1 gap-x-8 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">
            <SettingCheckbox
              id="wh_mem"
              checked={draft.webhookEvents.memberCreated}
              disabled={!editable}
              label="Member Created"
              description="member.created"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, memberCreated: checked } }))
              }
            />
            <SettingCheckbox
              id="wh_loan_app"
              checked={draft.webhookEvents.loanApproved}
              disabled={!editable}
              label="Loan Approved"
              description="loan.approved"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, loanApproved: checked } }))
              }
            />
            <SettingCheckbox
              id="wh_loan_disb"
              checked={draft.webhookEvents.loanDisbursed}
              disabled={!editable}
              label="Loan Disbursed"
              description="loan.disbursed"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, loanDisbursed: checked } }))
              }
            />
            <SettingCheckbox
              id="wh_repay"
              checked={draft.webhookEvents.repaymentRecorded}
              disabled={!editable}
              label="Repayment Recorded"
              description="repayment.recorded"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, repaymentRecorded: checked } }))
              }
            />
            <SettingCheckbox
              id="wh_sav"
              checked={draft.webhookEvents.savingsDeposited}
              disabled={!editable}
              label="Savings Deposited"
              description="savings.deposited"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, savingsDeposited: checked } }))
              }
            />
            <SettingCheckbox
              id="wh_inv"
              checked={draft.webhookEvents.invoicePaid}
              disabled={!editable}
              label="Invoice Paid"
              description="invoice.paid"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, webhookEvents: { ...p.webhookEvents, invoicePaid: checked } }))
              }
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Third-Party Connectors"
        description="Upcoming external service integrations for accounting, credit scoring, and identity verification."
      >
        <div className="py-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              key: "accountingSync" as const,
              name: "Accounting Sync",
              desc: "QuickBooks Online, Xero, and Tally journal export.",
              icon: BookOpen,
            },
            {
              key: "crbLookup" as const,
              name: "Credit Reference Bureau (CRB)",
              desc: "Automated borrower credit score & history checks.",
              icon: ShieldCheck,
            },
            {
              key: "kycVerification" as const,
              name: "National ID / KYC API",
              desc: "Verify National IDs via NIRA or SmileID automatically.",
              icon: Plug,
            },
          ].map((connector) => {
            const Icon = connector.icon
            const checked = draft.connectors[connector.key]
            return (
              <div
                key={connector.key}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Icon className="h-4 w-4" />
                    </span>
                    <SettingToggle
                      id={`conn_${connector.key}`}
                      checked={checked}
                      disabled={!editable}
                      ariaLabel={`Enable ${connector.name}`}
                      onChange={(next) =>
                        setDraft((p) => ({ ...p, connectors: { ...p.connectors, [connector.key]: next } }))
                      }
                    />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-foreground">{connector.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{connector.desc}</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" />
                    API Connector
                  </span>
                  <Badge variant="outline" className="border-border bg-muted/60 text-[10px]">
                    {checked ? "Draft Enabled" : "Ready"}
                  </Badge>
                </div>
              </div>
            )
          })}
        </div>
      </SettingsSection>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <Webhook className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p>
          External REST API key rotation, HMAC webhook delivery workers, and third-party connectors will bind directly to these settings when activated on the backend.
        </p>
      </div>
    </div>
  )
}
