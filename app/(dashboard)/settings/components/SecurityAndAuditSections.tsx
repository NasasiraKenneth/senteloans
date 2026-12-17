"use client"

import { useEffect, useRef, useState } from "react"
import { CheckCircle2, Lock } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import { useToast } from "@/components/ui/toast"
import { SettingsSection, SettingRow, SettingToggle, SettingCheckbox } from "./SettingsPrimitives"
import type { DraftSectionActions } from "./BillingPaymentsSection"

interface SystemSectionProps {
  institutionId: string
  currency?: string
  canEdit: boolean
  isEditing: boolean
  actionsRef?: React.MutableRefObject<DraftSectionActions | null>
  inputClass: string
}

interface SecurityDraft {
  enforceStaff2FA: boolean
  twoFactorMethod: string
  enforceClient2FA: boolean
  minPasswordLength: string
  passwordExpiryDays: string
  passwordRules: {
    requireUppercase: boolean
    requireNumber: boolean
    requireSpecialChar: boolean
    preventReuse: boolean
  }
  idleTimeoutMinutes: string
  maxLoginAttempts: string
  lockoutDurationMinutes: string
  restrictByIp: boolean
  allowedIps: string
  dualApprovalDisbursement: boolean
  dualApprovalThreshold: string
  dualApprovalWithdrawals: boolean
}

const DEFAULT_SECURITY_DRAFT: SecurityDraft = {
  enforceStaff2FA: false,
  twoFactorMethod: "totp",
  enforceClient2FA: false,
  minPasswordLength: "8",
  passwordExpiryDays: "90",
  passwordRules: {
    requireUppercase: true,
    requireNumber: true,
    requireSpecialChar: true,
    preventReuse: true,
  },
  idleTimeoutMinutes: "30",
  maxLoginAttempts: "5",
  lockoutDurationMinutes: "30",
  restrictByIp: false,
  allowedIps: "",
  dualApprovalDisbursement: true,
  dualApprovalThreshold: "5000000",
  dualApprovalWithdrawals: false,
}

export function SecuritySettingsSection({
  institutionId,
  currency = "UGX",
  canEdit,
  isEditing,
  actionsRef,
  inputClass,
}: SystemSectionProps) {
  const { toast } = useToast()
  const storageKey = `security_settings_${institutionId || "default"}`
  const editable = canEdit && isEditing
  const [draft, setDraft] = useState<SecurityDraft>(DEFAULT_SECURITY_DRAFT)
  const savedDraftRef = useRef<SecurityDraft>(DEFAULT_SECURITY_DRAFT)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SecurityDraft>
        const merged: SecurityDraft = {
          ...DEFAULT_SECURITY_DRAFT,
          ...parsed,
          passwordRules: {
            ...DEFAULT_SECURITY_DRAFT.passwordRules,
            ...(parsed.passwordRules || {}),
          },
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
        title: "Security policies saved",
        description: "Security rules saved as a workspace draft ready for auth enforcement APIs.",
        variant: "success",
      })
      return true
    } catch {
      toast({ title: "Error", description: "Failed to save security policies.", variant: "destructive" })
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
        title="Authentication & Two-Factor Security"
        description="Protect staff and member accounts with multi-factor verification."
        action={
          <Badge variant="outline" className="border-brand/30 bg-brand/10 text-[11px] text-brand">
            Policy Controls
          </Badge>
        }
      >
        <SettingRow
          label="Enforce Two-Factor Authentication (Staff)"
          htmlFor="secStaff2fa"
          description="Require all institution staff and administrators to verify login using 2FA."
          controlWidth="auto"
        >
          <SettingToggle
            id="secStaff2fa"
            checked={draft.enforceStaff2FA}
            disabled={!editable}
            ariaLabel="Enforce staff two-factor authentication"
            onChange={(checked) => setDraft((p) => ({ ...p, enforceStaff2FA: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Primary 2FA Method"
          description="Verification channel offered when staff enroll in two-factor authentication."
        >
          <StyledSelect
            value={draft.twoFactorMethod}
            onChange={(v) => setDraft((p) => ({ ...p, twoFactorMethod: v }))}
            placeholder="Select 2FA method"
            disabled={!editable}
            options={[
              { value: "totp", label: "Authenticator App (TOTP)", description: "Google Authenticator, Authy, 1Password" },
              { value: "email_otp", label: "Email One-Time Code", description: "6-digit verification code via Email" },
              { value: "sms_otp", label: "SMS One-Time Code", description: "Requires active SMS Gateway" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Require 2FA on Member Portal Sensitive Actions"
          htmlFor="secClient2fa"
          description="Prompt members for a verification code when updating payout details or requesting withdrawals."
          controlWidth="auto"
        >
          <SettingToggle
            id="secClient2fa"
            checked={draft.enforceClient2FA}
            disabled={!editable}
            ariaLabel="Require 2FA for client portal sensitive actions"
            onChange={(checked) => setDraft((p) => ({ ...p, enforceClient2FA: checked }))}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Password Policy"
        description="Minimum strength, rotation schedule, and complexity requirements for staff and members."
      >
        <SettingRow
          label="Minimum Password Length"
          description="Shortest password length accepted during registration or reset."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.minPasswordLength}
            onChange={(v) => setDraft((p) => ({ ...p, minPasswordLength: v }))}
            placeholder="Select length"
            disabled={!editable}
            options={[
              { value: "8", label: "8 characters" },
              { value: "10", label: "10 characters" },
              { value: "12", label: "12 characters" },
              { value: "14", label: "14 characters" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Password Rotation Period"
          description="Force staff to update their password periodically."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.passwordExpiryDays}
            onChange={(v) => setDraft((p) => ({ ...p, passwordExpiryDays: v }))}
            placeholder="Select rotation"
            disabled={!editable}
            options={[
              { value: "never", label: "Never expire" },
              { value: "30", label: "Every 30 days" },
              { value: "60", label: "Every 60 days" },
              { value: "90", label: "Every 90 days" },
              { value: "180", label: "Every 180 days" },
            ]}
          />
        </SettingRow>

        <div className="py-4">
          <p className="text-sm font-medium text-foreground">Complexity Requirements</p>
          <p className="mt-0.5 mb-2 text-xs text-muted-foreground">
            Enforce strong credentials across staff and member logins.
          </p>
          <div className="grid grid-cols-1 gap-x-8 gap-y-0.5 sm:grid-cols-2">
            <SettingCheckbox
              id="pw_upper"
              checked={draft.passwordRules.requireUppercase}
              disabled={!editable}
              label="Require uppercase & lowercase letters"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, passwordRules: { ...p.passwordRules, requireUppercase: checked } }))
              }
            />
            <SettingCheckbox
              id="pw_num"
              checked={draft.passwordRules.requireNumber}
              disabled={!editable}
              label="Require at least one number (0–9)"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, passwordRules: { ...p.passwordRules, requireNumber: checked } }))
              }
            />
            <SettingCheckbox
              id="pw_special"
              checked={draft.passwordRules.requireSpecialChar}
              disabled={!editable}
              label="Require a special character (!@#$%)"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, passwordRules: { ...p.passwordRules, requireSpecialChar: checked } }))
              }
            />
            <SettingCheckbox
              id="pw_reuse"
              checked={draft.passwordRules.preventReuse}
              disabled={!editable}
              label="Prevent reusing last 5 passwords"
              onChange={(checked) =>
                setDraft((p) => ({ ...p, passwordRules: { ...p.passwordRules, preventReuse: checked } }))
              }
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Session & Access Protection"
        description="Control session lifetimes, brute-force lockouts, and branch IP restrictions."
      >
        <SettingRow
          label="Idle Session Timeout"
          description="Automatically sign out inactive staff sessions after this duration."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.idleTimeoutMinutes}
            onChange={(v) => setDraft((p) => ({ ...p, idleTimeoutMinutes: v }))}
            placeholder="Select timeout"
            disabled={!editable}
            options={[
              { value: "15", label: "15 minutes" },
              { value: "30", label: "30 minutes" },
              { value: "60", label: "1 hour" },
              { value: "240", label: "4 hours" },
              { value: "480", label: "8 hours" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Max Failed Login Attempts"
          description="Temporarily lock an account after consecutive failed password attempts."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.maxLoginAttempts}
            onChange={(v) => setDraft((p) => ({ ...p, maxLoginAttempts: v }))}
            placeholder="Select attempts"
            disabled={!editable}
            options={[
              { value: "3", label: "3 attempts" },
              { value: "5", label: "5 attempts" },
              { value: "10", label: "10 attempts" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Account Lockout Duration"
          description="How long an account remains locked before retrying login."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.lockoutDurationMinutes}
            onChange={(v) => setDraft((p) => ({ ...p, lockoutDurationMinutes: v }))}
            placeholder="Select lockout"
            disabled={!editable}
            options={[
              { value: "15", label: "15 minutes" },
              { value: "30", label: "30 minutes" },
              { value: "60", label: "1 hour" },
              { value: "1440", label: "24 hours" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Restrict Staff Login by IP Allowlist"
          htmlFor="secRestrictIp"
          description="Only allow dashboard access from approved office or VPN IP addresses."
          controlWidth="auto"
        >
          <SettingToggle
            id="secRestrictIp"
            checked={draft.restrictByIp}
            disabled={!editable}
            ariaLabel="Restrict staff login by IP allowlist"
            onChange={(checked) => setDraft((p) => ({ ...p, restrictByIp: checked }))}
          />
        </SettingRow>

        {draft.restrictByIp && (
          <SettingRow
            label="Allowed IP Addresses / CIDR Ranges"
            htmlFor="secAllowedIps"
            description="Enter one IPv4/CIDR address per line (e.g. 196.43.128.0/24)."
            align="start"
            controlWidth="lg"
          >
            <Textarea
              id="secAllowedIps"
              rows={3}
              value={draft.allowedIps}
              onChange={(e) => setDraft((p) => ({ ...p, allowedIps: e.target.value }))}
              disabled={!editable}
              placeholder={"196.43.128.10\n41.210.145.0/24"}
              className={`${inputClass} min-h-[84px] font-mono text-xs resize-y`}
            />
          </SettingRow>
        )}
      </SettingsSection>

      <SettingsSection
        title="Maker-Checker & Dual Control"
        description="Add secondary manager approval gates for high-risk financial operations."
      >
        <SettingRow
          label="Dual Approval for Large Loan Disbursements"
          htmlFor="secDualDisb"
          description="Require a second authorized approver when disbursing loans above the threshold."
          controlWidth="auto"
        >
          <SettingToggle
            id="secDualDisb"
            checked={draft.dualApprovalDisbursement}
            disabled={!editable}
            ariaLabel="Dual approval for large loan disbursements"
            onChange={(checked) => setDraft((p) => ({ ...p, dualApprovalDisbursement: checked }))}
          />
        </SettingRow>

        {draft.dualApprovalDisbursement && (
          <SettingRow
            label={`Dual Approval Threshold (${currency})`}
            htmlFor="secDualThreshold"
            description="Loan disbursements at or above this amount require secondary sign-off."
            controlWidth="sm"
          >
            <Input
              id="secDualThreshold"
              type="number"
              min={0}
              value={draft.dualApprovalThreshold}
              onChange={(e) => setDraft((p) => ({ ...p, dualApprovalThreshold: e.target.value }))}
              disabled={!editable}
              className={inputClass}
            />
          </SettingRow>
        )}

        <SettingRow
          label="Require Approval for Savings Withdrawals"
          htmlFor="secDualWithdraw"
          description="Hold teller-initiated member withdrawals until approved by a supervisor."
          controlWidth="auto"
        >
          <SettingToggle
            id="secDualWithdraw"
            checked={draft.dualApprovalWithdrawals}
            disabled={!editable}
            ariaLabel="Require approval for savings withdrawals"
            onChange={(checked) => setDraft((p) => ({ ...p, dualApprovalWithdrawals: checked }))}
          />
        </SettingRow>
      </SettingsSection>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p>
          Security policy controls are configured and ready for backend authentication middleware enforcement (TOTP enrollment, IP gating, and maker-checker workflow hooks).
        </p>
      </div>
    </div>
  )
}

interface AuditDataDraft {
  trackLogins: boolean
  trackPermissionChanges: boolean
  maskSensitiveIds: boolean
  retentionPeriod: string
  autoDailyBackups: boolean
  backupScheduleUtc: string
  defaultExportFormat: string
}

const DEFAULT_AUDIT_DRAFT: AuditDataDraft = {
  trackLogins: true,
  trackPermissionChanges: true,
  maskSensitiveIds: false,
  retentionPeriod: "7_years",
  autoDailyBackups: true,
  backupScheduleUtc: "02:00",
  defaultExportFormat: "xlsx",
}

export function AuditDataSettingsSection({
  institutionId,
  canEdit,
  isEditing,
  actionsRef,
}: SystemSectionProps) {
  const { toast } = useToast()
  const storageKey = `audit_data_settings_${institutionId || "default"}`
  const editable = canEdit && isEditing
  const [draft, setDraft] = useState<AuditDataDraft>(DEFAULT_AUDIT_DRAFT)
  const savedDraftRef = useRef<AuditDataDraft>(DEFAULT_AUDIT_DRAFT)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AuditDataDraft>
        const merged = { ...DEFAULT_AUDIT_DRAFT, ...parsed }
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
        title: "Audit & data settings saved",
        description: "Retention and backup preferences saved for this workspace.",
        variant: "success",
      })
      return true
    } catch {
      toast({ title: "Error", description: "Failed to save audit & data preferences.", variant: "destructive" })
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
        title="Audit Trail & Compliance"
        description="Maintain an immutable trail of financial transactions, staff logins, and configuration changes."
        action={
          <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300">
            Audit Active
          </Badge>
        }
      >
        <SettingRow
          label="Financial & Ledger Transaction Logging"
          description="All loan postings, repayments, savings deposits, and journal entries are recorded automatically."
          controlWidth="auto"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Always On
          </span>
        </SettingRow>

        <SettingRow
          label="Track Staff Logins & Session Metadata"
          htmlFor="auditLogins"
          description="Record IP address, timestamp, and browser device for every staff sign-in."
          controlWidth="auto"
        >
          <SettingToggle
            id="auditLogins"
            checked={draft.trackLogins}
            disabled={!editable}
            ariaLabel="Track staff logins"
            onChange={(checked) => setDraft((p) => ({ ...p, trackLogins: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Log Role & Settings Modifications"
          htmlFor="auditPerms"
          description="Capture before/after snapshots whenever roles, permissions, or institution policies change."
          controlWidth="auto"
        >
          <SettingToggle
            id="auditPerms"
            checked={draft.trackPermissionChanges}
            disabled={!editable}
            ariaLabel="Log role and settings modifications"
            onChange={(checked) => setDraft((p) => ({ ...p, trackPermissionChanges: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Mask Member National IDs in Standard Views"
          htmlFor="auditMaskIds"
          description="Partially redact NIN / Passport numbers in list tables for non-admin staff."
          controlWidth="auto"
        >
          <SettingToggle
            id="auditMaskIds"
            checked={draft.maskSensitiveIds}
            disabled={!editable}
            ariaLabel="Mask sensitive member IDs"
            onChange={(checked) => setDraft((p) => ({ ...p, maskSensitiveIds: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Audit Log Retention Period"
          description="Minimum duration to preserve regulatory audit logs before archival."
          controlWidth="md"
        >
          <StyledSelect
            value={draft.retentionPeriod}
            onChange={(v) => setDraft((p) => ({ ...p, retentionPeriod: v }))}
            placeholder="Select retention"
            disabled={!editable}
            options={[
              { value: "1_year", label: "1 Year" },
              { value: "3_years", label: "3 Years" },
              { value: "5_years", label: "5 Years" },
              { value: "7_years", label: "7 Years (Regulatory Standard)" },
              { value: "indefinite", label: "Indefinite" },
            ]}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Automated Backups & Export Defaults"
        description="Configure snapshot schedules and default report export formats for institutional records."
      >
        <SettingRow
          label="Automated Daily Database Snapshots"
          htmlFor="auditBackups"
          description="Create encrypted daily point-in-time backups of institution ledgers and documents."
          controlWidth="auto"
        >
          <SettingToggle
            id="auditBackups"
            checked={draft.autoDailyBackups}
            disabled={!editable}
            ariaLabel="Enable automated daily backups"
            onChange={(checked) => setDraft((p) => ({ ...p, autoDailyBackups: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Snapshot Window (UTC)"
          description="Off-peak time window for scheduled daily backup snapshots."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.backupScheduleUtc}
            onChange={(v) => setDraft((p) => ({ ...p, backupScheduleUtc: v }))}
            placeholder="Select time"
            disabled={!editable}
            options={[
              { value: "00:00", label: "00:00 UTC" },
              { value: "02:00", label: "02:00 UTC" },
              { value: "04:00", label: "04:00 UTC" },
              { value: "22:00", label: "22:00 UTC" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Default Report Export Format"
          description="Preferred file format for institutional reports generated in the Reports module."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.defaultExportFormat}
            onChange={(v) => setDraft((p) => ({ ...p, defaultExportFormat: v }))}
            placeholder="Select format"
            disabled={!editable}
            options={[
              { value: "xlsx", label: "Excel (.xlsx)" },
              { value: "csv", label: "CSV (.csv)" },
              { value: "pdf", label: "PDF Archive" },
            ]}
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
