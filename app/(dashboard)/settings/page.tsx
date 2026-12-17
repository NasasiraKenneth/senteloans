"use client"

import { motion, AnimatePresence } from "framer-motion"
import { useCallback, useMemo, useRef, useState, useEffect, type ChangeEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import StyledSelect from "@/components/newUI/styled_select"
import {
  SettingsSection,
  SettingRow,
  SettingToggle,
} from "./components/SettingsPrimitives"
import { AppearanceSettingsSection } from "./components/AppearanceSettingsSection"
import { BillingPaymentsSection, type DraftSectionActions } from "./components/BillingPaymentsSection"
import {
  DEFAULT_SMS_SETTINGS_FORM,
  DEFAULT_WHATSAPP_SETTINGS_FORM,
  EmailChannelSection,
  SmsChannelSection,
  WhatsappChannelSection,
  type EmailSettingsForm,
  type SmsSettingsForm,
  type WhatsAppSettingsForm,
} from "./components/CommunicationChannelsSection"
import {
  SecuritySettingsSection,
  AuditDataSettingsSection,
} from "./components/SecurityAndAuditSections"
import {
  NotificationsSettingsSection,
  TemplatesSettingsSection,
  IntegrationsApiSettingsSection,
} from "./components/SystemModulesSections"
import { RolePermissionsTabbedSection } from "./components/RolePermissionsTabbedSection"
import { Badge } from "@/components/ui/badge"
import {
  Save,
  User,
  SettingsIcon,
  DollarSign,
  ShieldAlert,
  SlidersHorizontal,
  Building2,
  Pencil,
  MessageCircle,
  MessageSquare,
  CreditCard,
  Mail,
  Tags,
  Image as ImageIcon,
  Upload,
  ChevronRight,
  X,
  Shield,
  Plus,
  Calendar,
  Palette,
  BellRing,
  FileText,
  Lock,
  Webhook,
  Database,
} from "lucide-react"

import { getSession, updateInstitutionConfig } from "@/lib/session"
import { NAV_PERMISSIONS_UPDATED_EVENT } from "@/lib/dashboard/nav-permissions"
import { applyAppearanceToDom, DEFAULT_APPEARANCE } from "@/lib/appearance"
import type { BranchConfigAppearance } from "@/lib/institution-branch-config"
import { DEFAULT_CURRENCY_IN_WORDS } from "@/lib/invoices/utils"
import { useToast } from "@/components/ui/toast"
import { useStaffSession } from "@/components/staff-session-provider"
import { PageLoader } from "@/components/page-loader"
import { upload } from "@vercel/blob/client"
import { calculateNextBillingDate } from "@/lib/members/savings-calculation"
import ReeveDatePicker from "@/components/newUI/date_picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface InstitutionConfig {
  modules: { loans: boolean; shares: boolean; savings: boolean; mobile_money: boolean; chats: boolean }
  currency: string
  currencyInWords?: string
  shareValue?: number
  minimumShares?: number
  maximumShares?: number
  membershipFee?: number
  membershipFeePayment?: string
  maximumParallelLoans?: number
  loanLatePenalty?: number
  loanLatePenaltyPeriodDays?: number
  membershipLatePenalty?: number
  membershipLatePenaltyPeriodDays?: number
  membershipLatePenaltyPeriodUnit?: string
  loanLatePenaltyPeriodUnit?: string
  autoInvoices?: boolean
  invoicePeriodDays?: number
  defaultedAfterDays?: number
  savingsOverduePeriod?: number
  newMemberBillPrevMonths?: boolean
  financialYear?: string
  financialYearStart?: string
  financialYearEnd?: string
  appearance?: BranchConfigAppearance
}

interface AccountTypeRow {
  id: string
  institution_id: string
  branch_id: string
  account_name: string
  status: string
  auto_bill_savings: string
  created_at: string
  updated_at: string
  branch_name?: string
  accounts_count?: number
}

interface InstitutionOrg {
  id: string
  name: string
  type: string
  license_number: string
  registration_number: string
  website: string
  logo: string
}

/** Current staff branch (`branches`): name, address, phone, email, established_date */
interface BranchProfile {
  id: string
  name: string
  address: string
  phone_number: string
  email: string
  established_date: string
  branch_code: string
  status: string
}

type InstitutionSettingsWorkspace = "appearance" | "general" | "loan" | "penalties" | "shares"

interface StaffMember {
  id: string
  full_name: string
  email: string | null
  phone_number: string | null
  role: string | null
  status: string | null
  joined_at: string | null
}

type RolePermissionsRow = { id: string; name: string; description: string | null }
type RolePermissionCatalogRow = { id: string; name: string; module: string }
type RolePermissionsPayload = {
  branch: { id: string; name: string }
  roles: RolePermissionsRow[]
  permissions: RolePermissionCatalogRow[]
  rolePermissionIds: Record<string, string[]>
  actorIsSuperAdmin?: boolean
}

type SettingsPermissions = {
  editInstitutionSettings: boolean
  editBranchFinancialInfo: boolean
  editInstitutionInfo: boolean
  editBranchInfo: boolean
  editRolePermissions: boolean
  isSuperAdmin: boolean
}

const CURRENCY_IN_WORDS_PRESETS: Record<string, string> = {
  UGX: "Ugandan shillings only",
  USD: "US dollars only",
  KES: "Kenyan shillings only",
  TZS: "Tanzanian shillings only",
}

const ACCOUNT_TYPE_STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Suspended", label: "Suspended" },
  { value: "Closed", label: "Closed" },
]

export default function SettingsPage() {
  const { toast } = useToast()
  const { refresh: refreshStaffSession } = useStaffSession()
  const [session, setSession] = useState<any>(null)
  const [institution, setInstitution] = useState<{ id: string; name: string; type: string } | null>(null)
  const [config, setConfig] = useState<InstitutionConfig | null>(null)
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])

  const [isSavingInstitution, setIsSavingInstitution] = useState(false)
  const [isSavingOrg, setIsSavingOrg] = useState(false)
  const [org, setOrg] = useState<InstitutionOrg | null>(null)
  const [branchProfile, setBranchProfile] = useState<BranchProfile | null>(null)
  const [branchProfileDraftBackup, setBranchProfileDraftBackup] = useState<BranchProfile | null>(null)
  /** Branch snapshot when opening the dedicated Organization Profile tab editor */
  const [branchProfileOrgTabBackup, setBranchProfileOrgTabBackup] = useState<BranchProfile | null>(null)
  const [isOrgEditMode, setIsOrgEditMode] = useState(false)
  const [orgDraftBackup, setOrgDraftBackup] = useState<InstitutionOrg | null>(null)
  interface SavingsPlanRow {
    id?: string
    branch_id?: string
    auto_savings_day: string | null
    frequency_unit: string
    frequency_value: string
    use_account_saving_day?: string
    start_date: string | null
    next_billing_date: string | null
    last_billing_date: string | null
  }

  const FIXED_WEEK_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const ORDINAL_WEEKDAY_OPTIONS = [
    { value: "1st Sunday", label: "1st Sunday" },
    { value: "2nd Sunday", label: "2nd Sunday" },
    { value: "3rd Sunday", label: "3rd Sunday" },
    { value: "4th Sunday", label: "4th Sunday" },
    { value: "1st Monday", label: "1st Monday" },
    { value: "2nd Monday", label: "2nd Monday" },
    { value: "3rd Monday", label: "3rd Monday" },
    { value: "4th Monday", label: "4th Monday" },
    { value: "1st Tuesday", label: "1st Tuesday" },
    { value: "2nd Tuesday", label: "2nd Tuesday" },
    { value: "3rd Tuesday", label: "3rd Tuesday" },
    { value: "4th Tuesday", label: "4th Tuesday" },
    { value: "1st Wednesday", label: "1st Wednesday" },
    { value: "2nd Wednesday", label: "2nd Wednesday" },
    { value: "3rd Wednesday", label: "3rd Wednesday" },
    { value: "4th Wednesday", label: "4th Wednesday" },
    { value: "1st Thursday", label: "1st Thursday" },
    { value: "2nd Thursday", label: "2nd Thursday" },
    { value: "3rd Thursday", label: "3rd Thursday" },
    { value: "4th Thursday", label: "4th Thursday" },
    { value: "1st Friday", label: "1st Friday" },
    { value: "2nd Friday", label: "2nd Friday" },
    { value: "3rd Friday", label: "3rd Friday" },
    { value: "4th Friday", label: "4th Friday" },
    { value: "1st Saturday", label: "1st Saturday" },
    { value: "2nd Saturday", label: "2nd Saturday" },
    { value: "3rd Saturday", label: "3rd Saturday" },
    { value: "4th Saturday", label: "4th Saturday" },
  ]
  const INCLUDES_DAY_OPTIONS = [
    { value: "includes 1", label: "Includes 1 (Days 1, 11, 21, 31)" },
    { value: "includes 2", label: "Includes 2 (Days 2, 12, 22)" },
    { value: "includes 3", label: "Includes 3 (Days 3, 13, 23)" },
    { value: "includes 4", label: "Includes 4 (Days 4, 14, 24)" },
    { value: "includes 5", label: "Includes 5 (Days 5, 15, 25)" },
    { value: "includes 6", label: "Includes 6 (Days 6, 16, 26)" },
    { value: "includes 7", label: "Includes 7 (Days 7, 17, 27)" },
    { value: "includes 8", label: "Includes 8 (Days 8, 18, 28)" },
    { value: "includes 9", label: "Includes 9 (Days 9, 19, 29)" },
    { value: "includes 0", label: "Includes 0 (Days 10, 20, 30)" },
  ]
  function detectAutoSavingsDayMode(day: string | null): "fixed" | "custom" | "includes" | "ordinal" {
    if (!day) return "custom"
    const trimmed = day.trim()
    if (/^includes\s+\d+$/i.test(trimmed)) return "includes"
    if (/^(1st|2nd|3rd|4th|first|second|third|fourth)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/i.test(trimmed)) return "ordinal"
    if (FIXED_WEEK_DAYS.includes(trimmed)) return "fixed"
    return "custom"
  }

  type SettingsTabKey =
    | "appearance"
    | "notifications"
    | "general"
    | "loan"
    | "penalties"
    | "shares"
    | "templates"
    | "savings_plan"
    | "email"
    | "sms"
    | "whatsapp"
    | "security"
    | "integrations"
    | "audit_data"
    | "billing"
    | "organization"
    | "admin"
    | "permissions"

  const [activeTab, setActiveTab] = useState<SettingsTabKey>("general")
  const [rolePermPayload, setRolePermPayload] = useState<RolePermissionsPayload | null>(null)
  const [rolePermLoading, setRolePermLoading] = useState(false)
  const [selectedRoleId, setSelectedRoleId] = useState("")
  const [draftRolePermissionIds, setDraftRolePermissionIds] = useState<string[]>([])
  const [isSavingRolePermissions, setIsSavingRolePermissions] = useState(false)
  const [settingsPermissions, setSettingsPermissions] = useState<SettingsPermissions>({
    editInstitutionSettings: false,
    editBranchFinancialInfo: false,
    editInstitutionInfo: false,
    editBranchInfo: false,
    editRolePermissions: false,
    isSuperAdmin: false,
  })
  const canEditInstitutionConfig = settingsPermissions.editInstitutionSettings
  const canEditEmailSettings = settingsPermissions.editBranchFinancialInfo && !settingsPermissions.isSuperAdmin
  const canEditOrganizationProfile = settingsPermissions.editInstitutionInfo && settingsPermissions.editBranchInfo
  const selectedRoleIdRef = useRef("")
  const [workspaceSearch, setWorkspaceSearch] = useState("")
  const [workspaceCategory, setWorkspaceCategory] = useState<"All" | "Core" | "Profile">("All")
  const [institutionEditWorkspace, setInstitutionEditWorkspace] = useState<InstitutionSettingsWorkspace | null>(null)
  const [institutionConfigDraftBackup, setInstitutionConfigDraftBackup] = useState<InstitutionConfig | null>(null)
  const [isEditingSavingsPlan, setIsEditingSavingsPlan] = useState(false)
  const [savingsPlanBackup, setSavingsPlanBackup] = useState<SavingsPlanRow | null>(null)
  const [autoSavingsDayModeBackup, setAutoSavingsDayModeBackup] = useState<"fixed" | "custom" | "includes" | "ordinal">("custom")
  const [isEditingEmail, setIsEditingEmail] = useState(false)
  const [emailSettingsBackup, setEmailSettingsBackup] = useState<EmailSettingsForm | null>(null)
  const [isEditingWhatsApp, setIsEditingWhatsApp] = useState(false)
  const [whatsappSettingsBackup, setWhatsappSettingsBackup] = useState<WhatsAppSettingsForm | null>(null)
  const [isEditingSms, setIsEditingSms] = useState(false)
  const [smsSettingsBackup, setSmsSettingsBackup] = useState<SmsSettingsForm | null>(null)
  const [activeDraftEditTab, setActiveDraftEditTab] = useState<SettingsTabKey | null>(null)
  const [isEditingPermissions, setIsEditingPermissions] = useState(false)
  const activeDraftActionsRef = useRef<DraftSectionActions | null>(null)
  const generalLogoInputRef = useRef<HTMLInputElement | null>(null)
  const [isLogoUploading, setIsLogoUploading] = useState(false)

  // Savings Plan State
  const [savingsPlan, setSavingsPlan] = useState<SavingsPlanRow | null>(null)
  const [loadingSavingsPlan, setLoadingSavingsPlan] = useState(false)
  const [isSavingSavingsPlan, setIsSavingSavingsPlan] = useState(false)
  const [autoSavingsDayMode, setAutoSavingsDayMode] = useState<"fixed" | "custom" | "includes" | "ordinal">("custom")
  const [savingsPlanForm, setSavingsPlanForm] = useState<SavingsPlanRow>({
    auto_savings_day: "1",
    frequency_unit: "MONTH",
    frequency_value: "1",
    use_account_saving_day: "false",
    start_date: "",
    next_billing_date: "",
    last_billing_date: "",
  })
  const [emailSettings, setEmailSettings] = useState<EmailSettingsForm>({
    provider: "mailgun",
    fromEmail: "",
    replyToEmail: "",
    domain: "",
    mailgunRegion: "us",
    apiKey: "",
    smtpHost: "",
    smtpPort: "587",
    smtpUsername: "",
    smtpPassword: "",
    isActive: false,
    hasApiKey: false,
    apiKeyMasked: null,
    hasSmtpPassword: false,
  })
  const [isSavingEmailSettings, setIsSavingEmailSettings] = useState(false)
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false)
  const [whatsappSettings, setWhatsappSettings] = useState<WhatsAppSettingsForm>(
    DEFAULT_WHATSAPP_SETTINGS_FORM,
  )
  const [isSavingWhatsAppSettings, setIsSavingWhatsAppSettings] = useState(false)
  const [isSendingTestWhatsApp, setIsSendingTestWhatsApp] = useState(false)
  const [smsSettings, setSmsSettings] = useState<SmsSettingsForm>(DEFAULT_SMS_SETTINGS_FORM)
  const [isSavingSmsSettings, setIsSavingSmsSettings] = useState(false)
  const [isSendingTestSms, setIsSendingTestSms] = useState(false)
  const memberInputClass =
    "h-10 rounded-md border border-input bg-background dark:bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-all duration-200 hover:border-brand/50 focus:border-brand focus-visible:border-brand disabled:bg-muted/50 disabled:text-muted-foreground disabled:border-border"

  useEffect(() => {
    const sessionData = getSession()
    setSession(sessionData)
    ;(async () => {
      try {
        const [
          instRes,
          orgRes,
          staffRes,
          branchRes,
          settingsPermRes,
          emailSettingsRes,
          whatsappSettingsRes,
          smsSettingsRes,
        ] = await Promise.all([
          fetch("/api/institution/settings", { cache: "no-store" }),
          fetch("/api/institution/organization", { cache: "no-store" }),
          fetch("/api/institution/staff?limit=200", { cache: "no-store" }),
          fetch("/api/institution/branch", { cache: "no-store" }),
          fetch("/api/institution/settings/permissions", { cache: "no-store" }),
          fetch("/api/institution/email-settings", { cache: "no-store" }),
          fetch("/api/institution/whatsapp-settings", { cache: "no-store" }),
          fetch("/api/institution/sms-settings", { cache: "no-store" }),
        ])
        if (instRes.ok) {
          const inst = await instRes.json()
          setInstitution({ id: inst.id, name: inst.name, type: inst.type })
          setConfig(inst.config)
        }
        if (orgRes.ok) {
          const o = await orgRes.json()
          setOrg({
            id: o.id,
            name: o.name,
            type: o.type,
            license_number: o.license_number || "",
            registration_number: o.registration_number || "",
            website: o.website || "",
            logo: o.logo || "",
          })
        }
        if (staffRes.ok) {
          const staffData = await staffRes.json()
          setStaffMembers(Array.isArray(staffData?.staff) ? staffData.staff : [])
        }
        if (branchRes.ok) {
          const b = await branchRes.json()
          if (b?.id) {
            setBranchProfile({
              id: String(b.id),
              name: String(b.name || ""),
              address: String(b.address || ""),
              phone_number: String(b.phone_number || ""),
              email: String(b.email || ""),
              established_date: typeof b.established_date === "string" ? b.established_date : "",
              branch_code: String(b.branch_code || ""),
              status: String(b.status || ""),
            })
          }
        }
        if (settingsPermRes.ok) {
          const permsData = await settingsPermRes.json().catch(() => ({}))
          setSettingsPermissions({
            editInstitutionSettings: !!permsData?.permissions?.editInstitutionSettings,
            editBranchFinancialInfo: !!permsData?.permissions?.editBranchFinancialInfo,
            editInstitutionInfo: !!permsData?.permissions?.editInstitutionInfo,
            editBranchInfo: !!permsData?.permissions?.editBranchInfo,
            editRolePermissions: !!permsData?.permissions?.editRolePermissions,
            isSuperAdmin: !!permsData?.permissions?.isSuperAdmin,
          })
        }
        if (emailSettingsRes.ok) {
          const emailData = await emailSettingsRes.json().catch(() => ({}))
          const s = emailData?.settings
          if (s) {
            setEmailSettings({
              provider: String(s.provider || "mailgun"),
              fromEmail: String(s.fromEmail || ""),
              replyToEmail: String(s.replyToEmail || ""),
              domain: String(s.domain || ""),
              mailgunRegion: s.mailgunRegion === "eu" ? "eu" : "us",
              apiKey: "",
              smtpHost: String(s.smtpHost || ""),
              smtpPort: s.smtpPort != null ? String(s.smtpPort) : "587",
              smtpUsername: String(s.smtpUsername || ""),
              smtpPassword: "",
              isActive: Boolean(s.isActive),
              hasApiKey: Boolean(s.hasApiKey),
              apiKeyMasked: s.apiKeyMasked ? String(s.apiKeyMasked) : null,
              hasSmtpPassword: Boolean(s.hasSmtpPassword),
            })
          }
        }
        if (whatsappSettingsRes.ok) {
          const waData = await whatsappSettingsRes.json().catch(() => ({}))
          const w = waData?.settings
          if (w) {
            setWhatsappSettings({
              ...DEFAULT_WHATSAPP_SETTINGS_FORM,
              mode: w.mode === "service_api" ? "service_api" : "own_waba",
              provider: w.provider || "meta_cloud",
              phoneNumberId: String(w.phoneNumberId || ""),
              wabaId: String(w.wabaId || ""),
              apiVersion: String(w.apiVersion || "v21.0"),
              accessToken: "",
              appSecret: "",
              webhookVerifyToken: String(w.webhookVerifyToken || ""),
              accountSid: String(w.accountSid || ""),
              apiKey: "",
              senderNumber: String(w.senderNumber || ""),
              apiBaseUrl: String(w.apiBaseUrl || ""),
              defaultLanguage: String(w.defaultLanguage || "en_US"),
              defaultCountryCode: String(w.defaultCountryCode || "+256"),
              templateMap: {
                ...DEFAULT_WHATSAPP_SETTINGS_FORM.templateMap,
                ...(w.templateMap || {}),
              },
              triggers: {
                ...DEFAULT_WHATSAPP_SETTINGS_FORM.triggers,
                ...(w.triggers || {}),
              },
              isActive: Boolean(w.isActive),
              hasAccessToken: Boolean(w.hasAccessToken),
              accessTokenMasked: w.accessTokenMasked ? String(w.accessTokenMasked) : null,
              hasAppSecret: Boolean(w.hasAppSecret),
              hasApiKey: Boolean(w.hasApiKey),
              apiKeyMasked: w.apiKeyMasked ? String(w.apiKeyMasked) : null,
            })
          }
        }
        if (smsSettingsRes.ok) {
          const smsData = await smsSettingsRes.json().catch(() => ({}))
          const sm = smsData?.settings
          if (sm) {
            setSmsSettings({
              ...DEFAULT_SMS_SETTINGS_FORM,
              provider: sm.provider || "africastalking",
              environment: sm.environment === "production" ? "production" : "sandbox",
              senderId: String(sm.senderId || ""),
              username: String(sm.username || ""),
              apiKey: "",
              apiBaseUrl: String(sm.apiBaseUrl || ""),
              defaultCountryCode: String(sm.defaultCountryCode || "+256"),
              triggers: {
                ...DEFAULT_SMS_SETTINGS_FORM.triggers,
                ...(sm.triggers || {}),
              },
              isActive: Boolean(sm.isActive),
              hasApiKey: Boolean(sm.hasApiKey),
              apiKeyMasked: sm.apiKeyMasked ? String(sm.apiKeyMasked) : null,
            })
          }
        }
      } catch (_) {
        // swallow
      }
    })()
  }, [])

  useEffect(() => {
    selectedRoleIdRef.current = selectedRoleId
  }, [selectedRoleId])

  useEffect(() => {
    if (activeTab !== "permissions") return

    let cancelled = false
    ;(async () => {
      setRolePermLoading(true)
      try {
        const res = await fetch("/api/institution/role-permissions", { cache: "no-store" })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          if (!cancelled) {
            toast({
              title: "Unable to load roles",
              description: typeof body?.error === "string" ? body.error : "Request failed",
              variant: "destructive",
            })
          }
          return
        }
        const data = (await res.json()) as RolePermissionsPayload
        if (cancelled) return
        setRolePermPayload(data)
        const roles = data.roles || []
        const preferred = selectedRoleIdRef.current
        const nextId = roles.some((r) => r.id === preferred) ? preferred : roles[0]?.id || ""
        setSelectedRoleId(nextId)
        setDraftRolePermissionIds([...(data.rolePermissionIds[nextId] || [])])
      } catch (e: unknown) {
        if (!cancelled) {
          const message = e instanceof Error ? e.message : "Request failed"
          toast({ title: "Unable to load roles", description: message, variant: "destructive" })
        }
      } finally {
        if (!cancelled) setRolePermLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [activeTab, toast])

  const loadSavingsPlan = useCallback(async () => {
    setLoadingSavingsPlan(true)
    try {
      const res = await fetch("/api/institution/savings-plan", { cache: "no-store" })
      if (res.ok) {
        const data = await res.json()
        if (data?.savingsPlan) {
          setSavingsPlan(data.savingsPlan)
          const loadedDay = data.savingsPlan.auto_savings_day || "1"
          setAutoSavingsDayMode(detectAutoSavingsDayMode(loadedDay))
          setSavingsPlanForm({
            id: data.savingsPlan.id,
            branch_id: data.savingsPlan.branch_id,
            auto_savings_day: loadedDay,
            frequency_unit: data.savingsPlan.frequency_unit || "MONTH",
            frequency_value: data.savingsPlan.frequency_value || "1",
            use_account_saving_day: data.savingsPlan.use_account_saving_day || "false",
            start_date: data.savingsPlan.start_date || "",
            next_billing_date: data.savingsPlan.next_billing_date || "",
            last_billing_date: data.savingsPlan.last_billing_date || "",
          })
        } else {
          setSavingsPlan(null)
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingSavingsPlan(false)
    }
  }, [])

  useEffect(() => {
    loadSavingsPlan()
  }, [loadSavingsPlan])

  useEffect(() => {
    if (!savingsPlanForm.start_date) return
    const computed = calculateNextBillingDate({
      startDate: savingsPlanForm.start_date,
      frequencyUnit: savingsPlanForm.frequency_unit,
      frequencyValue: savingsPlanForm.frequency_value,
      autoSavingsDay: savingsPlanForm.auto_savings_day,
    })
    if (computed && computed !== savingsPlanForm.next_billing_date) {
      setSavingsPlanForm((prev) => ({ ...prev, next_billing_date: computed }))
    }
  }, [
    savingsPlanForm.start_date,
    savingsPlanForm.frequency_unit,
    savingsPlanForm.frequency_value,
    savingsPlanForm.auto_savings_day,
  ])

  const handleSaveSavingsPlan = async (): Promise<boolean> => {
    setIsSavingSavingsPlan(true)
    try {
      const res = await fetch("/api/institution/savings-plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(savingsPlanForm),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to save savings plan"))
      }
      toast({
        title: "Savings Plan updated",
        description: "Branch savings plan schedule updated successfully.",
        variant: "success",
      })
      if (data?.savingsPlan) {
        setSavingsPlan(data.savingsPlan)
      }
      return true
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save savings plan",
        variant: "destructive",
      })
      return false
    } finally {
      setIsSavingSavingsPlan(false)
    }
  }

  const setConfigField = (field: keyof InstitutionConfig, value: any) => {
    setConfig((prev) => (prev ? { ...prev, [field]: value } : prev))
  }
  const setModule = (key: keyof InstitutionConfig["modules"], value: boolean) => {
    setConfig((prev) => (prev ? { ...prev, modules: { ...prev.modules, [key]: value } } : prev))
  }

  const cloneConfig = (value: InstitutionConfig): InstitutionConfig => JSON.parse(JSON.stringify(value))

  const handleSaveInstitution = async (): Promise<boolean> => {
    if (!config || !institution) return false
    // basic client-side validations
    const isSaccoOrMfi = institution.type === "SACCO" || institution.type === "MFI"
    if (isSaccoOrMfi && config.modules.shares) {
      if (!config.shareValue || config.shareValue <= 0) {
        toast({ title: "Validation", description: "Please set a valid Value per Share for shares-enabled institutions.", variant: "warning" })
        return false
      }
      if (typeof config.minimumShares === "number" && config.minimumShares < 0) {
        toast({ title: "Validation", description: "Minimum shares must be >= 0", variant: "warning" })
        return false
      }
      if (
        typeof config.minimumShares === "number" &&
        typeof config.maximumShares === "number" &&
        config.minimumShares > config.maximumShares
      ) {
        toast({ title: "Validation", description: "Minimum shares cannot be greater than maximum shares", variant: "warning" })
        return false
      }
    }
    if ((config.defaultedAfterDays ?? 0) < 1) {
      toast({ title: "Validation", description: "Auto default days must be at least 1.", variant: "warning" })
      return false
    }
    if ((config.invoicePeriodDays ?? 0) < 1) {
      toast({ title: "Validation", description: "Invoice due period must be at least 1 day.", variant: "warning" })
      return false
    }
    if ((config.loanLatePenaltyPeriodDays ?? 0) < 1 || (config.membershipLatePenaltyPeriodDays ?? 0) < 1) {
      toast({ title: "Validation", description: "Penalty periods must be at least 1 day.", variant: "warning" })
      return false
    }
    if ((config.savingsOverduePeriod ?? 0) < 1) {
      toast({ title: "Validation", description: "Savings overdue period must be at least 1 day.", variant: "warning" })
      return false
    }
    if ((config.loanLatePenalty ?? 0) < 0 || (config.loanLatePenalty ?? 0) > 100) {
      toast({ title: "Validation", description: "Loan late penalty must be between 0% and 100%.", variant: "warning" })
      return false
    }
    if (!Number.isInteger(config.maximumParallelLoans ?? 1) || (config.maximumParallelLoans ?? 1) < 1) {
      toast({ title: "Validation", description: "Maximum number of parallel loans must be at least 1.", variant: "warning" })
      return false
    }
    const currencyInWords = String(config.currencyInWords || "").trim()
    if (!currencyInWords) {
      toast({
        title: "Validation",
        description: `Currency in words is required (e.g. "${DEFAULT_CURRENCY_IN_WORDS}").`,
        variant: "warning",
      })
      return false
    }
    if (currencyInWords.length > 250) {
      toast({ title: "Validation", description: "Currency in words must be 250 characters or fewer.", variant: "warning" })
      return false
    }

    setIsSavingInstitution(true)
    try {
      const a = await fetch("/api/institution/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      })
      if (!a.ok) {
        const body = await a.json().catch(() => ({} as Record<string, unknown>))
        const error = String(body?.error || "")
        if (error === "currency_inwords_invalid") {
          throw new Error("Currency in words is required and must be 250 characters or fewer.")
        }
        throw new Error(error || "Failed to save institution settings")
      }
      const updated = await a.json()
      // update local session config immediately so the app reflects changes without reload
      if (updated?.config) {
        try { updateInstitutionConfig(updated.config) } catch {}
        setConfig(updated.config)
        setInstitutionConfigDraftBackup(cloneConfig(updated.config))
        if (updated.config.appearance) {
          applyAppearanceToDom(updated.config.appearance, { persistLocal: true })
        }
        void refreshStaffSession()
      }
      toast({ title: "Saved", description: "Institution settings updated.", variant: "success" })
      return true
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to save settings", variant: "destructive" })
      return false
    } finally {
      setIsSavingInstitution(false)
    }
  }

  const handleSaveEmailSettings = async (): Promise<boolean> => {
    if (emailSettings.isActive) {
      if (!emailSettings.fromEmail.trim()) {
        toast({ title: "Validation", description: "From email is required when email delivery is active.", variant: "warning" })
        return false
      }
      if (emailSettings.provider === "mailgun" && !emailSettings.domain.trim()) {
        toast({ title: "Validation", description: "Mailgun domain is required when email delivery is active.", variant: "warning" })
        return false
      }
      if (
        emailSettings.provider !== "smtp" &&
        !emailSettings.hasApiKey &&
        !emailSettings.apiKey.trim()
      ) {
        toast({ title: "Validation", description: "Provider API key is required when email delivery is active.", variant: "warning" })
        return false
      }
      if (emailSettings.provider === "smtp") {
        if (!emailSettings.smtpHost.trim()) {
          toast({ title: "Validation", description: "SMTP host is required when email delivery is active.", variant: "warning" })
          return false
        }
        if (!emailSettings.smtpPort.trim() || Number(emailSettings.smtpPort) <= 0) {
          toast({ title: "Validation", description: "Valid SMTP port is required when email delivery is active.", variant: "warning" })
          return false
        }
        if (!emailSettings.smtpUsername.trim()) {
          toast({ title: "Validation", description: "SMTP username is required when email delivery is active.", variant: "warning" })
          return false
        }
        if (!emailSettings.hasSmtpPassword && !emailSettings.smtpPassword.trim()) {
          toast({ title: "Validation", description: "SMTP password is required when email delivery is active.", variant: "warning" })
          return false
        }
      }
    }

    setIsSavingEmailSettings(true)
    try {
      const res = await fetch("/api/institution/email-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: emailSettings.provider,
          fromEmail: emailSettings.fromEmail.trim() || null,
          replyToEmail: emailSettings.replyToEmail.trim() || null,
          domain: emailSettings.domain.trim() || null,
          mailgunRegion: emailSettings.mailgunRegion || "us",
          apiKey: emailSettings.apiKey.trim() || null,
          smtpHost: emailSettings.smtpHost.trim() || null,
          smtpPort: emailSettings.smtpPort.trim() ? Number(emailSettings.smtpPort) : null,
          smtpUsername: emailSettings.smtpUsername.trim() || null,
          smtpPassword: emailSettings.smtpPassword.trim() || null,
          isActive: emailSettings.isActive,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to save email settings"))
      }
      const s = data?.settings
      if (s) {
        setEmailSettings((prev) => ({
          ...prev,
          provider: String(s.provider || prev.provider),
          fromEmail: String(s.fromEmail || ""),
          replyToEmail: String(s.replyToEmail || ""),
          domain: String(s.domain || ""),
          mailgunRegion: s.mailgunRegion === "eu" ? "eu" : "us",
          apiKey: "",
          smtpHost: String(s.smtpHost || ""),
          smtpPort: s.smtpPort != null ? String(s.smtpPort) : prev.smtpPort,
          smtpUsername: String(s.smtpUsername || ""),
          smtpPassword: "",
          isActive: Boolean(s.isActive),
          hasApiKey: Boolean(s.hasApiKey),
          apiKeyMasked: s.apiKeyMasked ? String(s.apiKeyMasked) : null,
          hasSmtpPassword: Boolean(s.hasSmtpPassword),
        }))
      }
      toast({ title: "Saved", description: "Email delivery settings updated and encrypted.", variant: "success" })
      return true
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save email settings",
        variant: "destructive",
      })
      return false
    } finally {
      setIsSavingEmailSettings(false)
    }
  }

  const handleSendTestEmail = async (recipientEmail?: string) => {
    setIsSendingTestEmail(true)
    try {
      const res = await fetch("/api/institution/email-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(recipientEmail ? { to: recipientEmail } : {}),
          mode: "direct",
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to send test email"))
      }
      toast({
        title: "Test email sent",
        description: `Verified and delivered to ${String(data?.to || "your staff email")} via ${String(data?.provider || emailSettings.provider).toUpperCase()}.`,
        variant: "success",
      })
    } catch (e: unknown) {
      toast({
        title: "Test email failed",
        description: e instanceof Error ? e.message : "Failed to send test email",
        variant: "destructive",
      })
    } finally {
      setIsSendingTestEmail(false)
    }
  }

  const handleSaveWhatsAppSettings = async (): Promise<boolean> => {
    if (whatsappSettings.isActive) {
      if (whatsappSettings.provider === "meta_cloud") {
        if (!whatsappSettings.phoneNumberId.trim()) {
          toast({ title: "Validation", description: "Phone Number ID is required for Own WABA.", variant: "warning" })
          return false
        }
        if (!whatsappSettings.hasAccessToken && !whatsappSettings.accessToken.trim()) {
          toast({ title: "Validation", description: "Permanent Access Token is required for Own WABA.", variant: "warning" })
          return false
        }
      } else if (whatsappSettings.provider === "twilio") {
        if (!whatsappSettings.accountSid.trim() || (!whatsappSettings.hasApiKey && !whatsappSettings.apiKey.trim()) || !whatsappSettings.senderNumber.trim()) {
          toast({ title: "Validation", description: "Twilio Account SID, Auth Token, and Sender Number are required.", variant: "warning" })
          return false
        }
      } else if (whatsappSettings.provider === "infobip") {
        if (!whatsappSettings.apiBaseUrl.trim() || (!whatsappSettings.hasApiKey && !whatsappSettings.apiKey.trim()) || !whatsappSettings.senderNumber.trim()) {
          toast({ title: "Validation", description: "Infobip Base URL, API Key, and Sender Number are required.", variant: "warning" })
          return false
        }
      } else if (whatsappSettings.provider === "360dialog") {
        if (!whatsappSettings.hasApiKey && !whatsappSettings.apiKey.trim()) {
          toast({ title: "Validation", description: "360dialog D360-API-KEY is required.", variant: "warning" })
          return false
        }
      } else if (whatsappSettings.provider === "africastalking") {
        if (!whatsappSettings.accountSid.trim() || (!whatsappSettings.hasApiKey && !whatsappSettings.apiKey.trim()) || !whatsappSettings.senderNumber.trim()) {
          toast({ title: "Validation", description: "Africa's Talking Username, API Key, and WhatsApp Number are required.", variant: "warning" })
          return false
        }
      } else if (whatsappSettings.provider === "custom_http" && !whatsappSettings.apiBaseUrl.trim()) {
        toast({ title: "Validation", description: "Custom HTTP Gateway Endpoint URL is required.", variant: "warning" })
        return false
      }
    }

    setIsSavingWhatsAppSettings(true)
    try {
      const res = await fetch("/api/institution/whatsapp-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: whatsappSettings.mode,
          provider: whatsappSettings.provider,
          phoneNumberId: whatsappSettings.phoneNumberId.trim() || null,
          wabaId: whatsappSettings.wabaId.trim() || null,
          apiVersion: whatsappSettings.apiVersion.trim() || "v21.0",
          accessToken: whatsappSettings.accessToken.trim() || null,
          appSecret: whatsappSettings.appSecret.trim() || null,
          webhookVerifyToken: whatsappSettings.webhookVerifyToken.trim() || null,
          accountSid: whatsappSettings.accountSid.trim() || null,
          apiKey: whatsappSettings.apiKey.trim() || null,
          senderNumber: whatsappSettings.senderNumber.trim() || null,
          apiBaseUrl: whatsappSettings.apiBaseUrl.trim() || null,
          defaultLanguage: whatsappSettings.defaultLanguage.trim() || "en_US",
          defaultCountryCode: whatsappSettings.defaultCountryCode.trim() || "+256",
          templateMap: whatsappSettings.templateMap,
          triggers: whatsappSettings.triggers,
          isActive: whatsappSettings.isActive,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to save WhatsApp settings"))
      }
      const w = data?.settings
      if (w) {
        setWhatsappSettings({
          ...DEFAULT_WHATSAPP_SETTINGS_FORM,
          mode: w.mode === "service_api" ? "service_api" : "own_waba",
          provider: w.provider || "meta_cloud",
          phoneNumberId: String(w.phoneNumberId || ""),
          wabaId: String(w.wabaId || ""),
          apiVersion: String(w.apiVersion || "v21.0"),
          accessToken: "",
          appSecret: "",
          webhookVerifyToken: String(w.webhookVerifyToken || ""),
          accountSid: String(w.accountSid || ""),
          apiKey: "",
          senderNumber: String(w.senderNumber || ""),
          apiBaseUrl: String(w.apiBaseUrl || ""),
          defaultLanguage: String(w.defaultLanguage || "en_US"),
          defaultCountryCode: String(w.defaultCountryCode || "+256"),
          templateMap: {
            ...DEFAULT_WHATSAPP_SETTINGS_FORM.templateMap,
            ...(w.templateMap || {}),
          },
          triggers: {
            ...DEFAULT_WHATSAPP_SETTINGS_FORM.triggers,
            ...(w.triggers || {}),
          },
          isActive: Boolean(w.isActive),
          hasAccessToken: Boolean(w.hasAccessToken),
          accessTokenMasked: w.accessTokenMasked ? String(w.accessTokenMasked) : null,
          hasAppSecret: Boolean(w.hasAppSecret),
          hasApiKey: Boolean(w.hasApiKey),
          apiKeyMasked: w.apiKeyMasked ? String(w.apiKeyMasked) : null,
        })
      }
      toast({
        title: "Saved",
        description: "WhatsApp channel settings updated and encrypted.",
        variant: "success",
      })
      return true
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save WhatsApp settings",
        variant: "destructive",
      })
      return false
    } finally {
      setIsSavingWhatsAppSettings(false)
    }
  }

  const handleSendTestWhatsApp = async (params: { to?: string; kind?: "template" | "text" }) => {
    setIsSendingTestWhatsApp(true)
    try {
      const res = await fetch("/api/institution/whatsapp-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to send test WhatsApp message"))
      }
      toast({
        title: "Test WhatsApp sent",
        description: `Sent to ${String(data?.to || "recipient")} via ${String(data?.provider || whatsappSettings.provider).toUpperCase()}. Check Reports → Channel Logs for delivery status.`,
        variant: "success",
      })
    } catch (e: unknown) {
      toast({
        title: "Test WhatsApp failed",
        description: e instanceof Error ? e.message : "Failed to send test WhatsApp message",
        variant: "destructive",
      })
    } finally {
      setIsSendingTestWhatsApp(false)
    }
  }

  const handleSaveSmsSettings = async (): Promise<boolean> => {
    if (smsSettings.isActive) {
      if (smsSettings.provider === "africastalking" || smsSettings.provider === "egosms") {
        if (!smsSettings.username.trim() || (!smsSettings.hasApiKey && !smsSettings.apiKey.trim())) {
          toast({ title: "Validation", description: "Username and API key / password are required when SMS is active.", variant: "warning" })
          return false
        }
      } else if (smsSettings.provider === "twilio") {
        if (!smsSettings.username.trim() || (!smsSettings.hasApiKey && !smsSettings.apiKey.trim()) || !smsSettings.senderId.trim()) {
          toast({ title: "Validation", description: "Twilio Account SID, Auth Token, and From Number are required.", variant: "warning" })
          return false
        }
      } else if (smsSettings.provider === "infobip") {
        if (!smsSettings.apiBaseUrl.trim() || (!smsSettings.hasApiKey && !smsSettings.apiKey.trim())) {
          toast({ title: "Validation", description: "Infobip Base URL and API Key are required.", variant: "warning" })
          return false
        }
      } else if (smsSettings.provider === "termii") {
        if (!smsSettings.senderId.trim() || (!smsSettings.hasApiKey && !smsSettings.apiKey.trim())) {
          toast({ title: "Validation", description: "Termii Sender ID and API Key are required.", variant: "warning" })
          return false
        }
      } else if (smsSettings.provider === "custom" && !smsSettings.apiBaseUrl.trim()) {
        toast({ title: "Validation", description: "Custom SMS Gateway Endpoint URL is required.", variant: "warning" })
        return false
      }
    }

    setIsSavingSmsSettings(true)
    try {
      const res = await fetch("/api/institution/sms-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: smsSettings.provider,
          environment: smsSettings.environment,
          senderId: smsSettings.senderId.trim() || null,
          username: smsSettings.username.trim() || null,
          apiKey: smsSettings.apiKey.trim() || null,
          apiBaseUrl: smsSettings.apiBaseUrl.trim() || null,
          defaultCountryCode: smsSettings.defaultCountryCode.trim() || "+256",
          triggers: smsSettings.triggers,
          isActive: smsSettings.isActive,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to save SMS settings"))
      }
      const sm = data?.settings
      if (sm) {
        setSmsSettings({
          ...DEFAULT_SMS_SETTINGS_FORM,
          provider: sm.provider || "africastalking",
          environment: sm.environment === "production" ? "production" : "sandbox",
          senderId: String(sm.senderId || ""),
          username: String(sm.username || ""),
          apiKey: "",
          apiBaseUrl: String(sm.apiBaseUrl || ""),
          defaultCountryCode: String(sm.defaultCountryCode || "+256"),
          triggers: {
            ...DEFAULT_SMS_SETTINGS_FORM.triggers,
            ...(sm.triggers || {}),
          },
          isActive: Boolean(sm.isActive),
          hasApiKey: Boolean(sm.hasApiKey),
          apiKeyMasked: sm.apiKeyMasked ? String(sm.apiKeyMasked) : null,
        })
      }
      toast({
        title: "Saved",
        description: "SMS gateway settings updated and encrypted.",
        variant: "success",
      })
      return true
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to save SMS settings",
        variant: "destructive",
      })
      return false
    } finally {
      setIsSavingSmsSettings(false)
    }
  }

  const handleSendTestSms = async (params: { to?: string; message?: string }) => {
    setIsSendingTestSms(true)
    try {
      const res = await fetch("/api/institution/sms-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(String(data?.error || "Failed to send test SMS"))
      }
      toast({
        title: "Test SMS sent",
        description: `Sent to ${String(data?.to || "recipient")} via ${String(data?.provider || smsSettings.provider).toUpperCase()}. Check Reports → Channel Logs for delivery status.`,
        variant: "success",
      })
    } catch (e: unknown) {
      toast({
        title: "Test SMS failed",
        description: e instanceof Error ? e.message : "Failed to send test SMS",
        variant: "destructive",
      })
    } finally {
      setIsSendingTestSms(false)
    }
  }

  const getInstitutionTerminology = () => {
    if (!institution) return { name: "Institution", type: "Institution" }
    switch (institution.type) {
      case "SACCO":
        return { name: "SACCO", type: "SACCO" }
      case "MFI":
        return { name: "MFI", type: "Microfinance Institution" }
      case "Money Lender":
        return { name: "Money Lender", type: "Money Lending Business" }
      default:
        return { name: "Institution", type: "Institution" }
    }
  }

  const terminology = getInstitutionTerminology()
  const tabMeta: Record<SettingsTabKey, { title: string; subtitle: string }> = {
    appearance: {
      title: "Appearance",
      subtitle: "Customize light/dark mode, brand accent palette, and display density.",
    },
    notifications: {
      title: "Notifications",
      subtitle: "Configure staff operational alerts and automated member reminder schedules.",
    },
    general: {
      title: "General",
      subtitle: "Core institution preferences, modules, branding, and branch details.",
    },
    loan: {
      title: "Loan Policies",
      subtitle: "Configure processing, invoicing, overdue and default behavior.",
    },
    penalties: {
      title: "Penalty Rules",
      subtitle: "Define late-penalty values and recurrence periods.",
    },
    shares: {
      title: "Shares",
      subtitle: "Enable shares and set share pricing requirements.",
    },
    templates: {
      title: "Document Templates",
      subtitle: "Standardize document numbering prefixes, PDF branding, and layouts.",
    },
    savings_plan: {
      title: "Savings Plan",
      subtitle: "Configure automated savings billing frequency, days, and start dates.",
    },
    email: {
      title: "Email Delivery",
      subtitle: "Configure Mailgun or SMTP settings for transactional member emails.",
    },
    sms: {
      title: "SMS Gateway",
      subtitle: "Prepare SMS provider credentials and automated member SMS alerts.",
    },
    whatsapp: {
      title: "WhatsApp",
      subtitle: "Configure WhatsApp Business Cloud API credentials and message templates.",
    },
    security: {
      title: "Security",
      subtitle: "Enforce 2FA, password policies, session timeouts, IP allowlists, and dual approvals.",
    },
    integrations: {
      title: "API & Webhooks",
      subtitle: "Manage REST API access, outbound webhooks, and third-party connectors.",
    },
    audit_data: {
      title: "Audit & Data",
      subtitle: "Configure compliance audit retention, automated backups, and bulk exports.",
    },
    billing: {
      title: "Billing & Payments",
      subtitle: "Manage workspace billing preferences and Mobile Money / card payment gateways.",
    },
    organization: {
      title: "Organization Profile",
      subtitle: "Maintain official institutional records and contacts.",
    },
    admin: {
      title: "Institution Admins",
      subtitle: "View institution administrators and staff directory.",
    },
    permissions: {
      title: "Roles & Permissions",
      subtitle: "Choose a branch role and assign capabilities for your location.",
    },
  }
  const isSaccoOrMfi = institution?.type === "SACCO" || institution?.type === "MFI"
  const canEditTab = (tab: SettingsTabKey): boolean => {
    if (tab === "organization") return canEditOrganizationProfile
    if (tab === "permissions") return settingsPermissions.editRolePermissions
    return canEditInstitutionConfig
  }
  const workspaceItems: Array<{
    key: SettingsTabKey
    title: string
    subtitle: string
    category: "Core" | "Profile"
    icon: any
    visible?: boolean
  }> = [
    { key: "appearance", title: "Appearance", subtitle: "Theme mode and accent palette", category: "Profile", icon: Palette },
    { key: "notifications", title: "Notifications", subtitle: "Alerts, digests and reminders", category: "Profile", icon: BellRing },
    { key: "general", title: "General", subtitle: "Currency, modules and membership", category: "Core", icon: SettingsIcon },
    { key: "loan", title: "Loan Policies", subtitle: "Loan and invoice behavior", category: "Core", icon: SlidersHorizontal },
    { key: "penalties", title: "Penalty Rules", subtitle: "Late penalties and periods", category: "Core", icon: ShieldAlert },
    { key: "shares", title: "Shares", subtitle: "Share limits and value setup", category: "Core", icon: DollarSign, visible: isSaccoOrMfi },
    { key: "templates", title: "Templates", subtitle: "Numbering and PDF branding", category: "Core", icon: FileText },
    { key: "savings_plan", title: "Savings Plan", subtitle: "Billing day, frequency and schedule", category: "Core", icon: Calendar, visible: isSaccoOrMfi },
    { key: "email", title: "Email", subtitle: "Transactional email provider & SMTP", category: "Core", icon: Mail },
    { key: "sms", title: "SMS", subtitle: "SMS gateway credentials & triggers", category: "Core", icon: MessageSquare },
    { key: "whatsapp", title: "WhatsApp", subtitle: "WhatsApp Business Cloud API", category: "Core", icon: MessageCircle },
    { key: "security", title: "Security", subtitle: "2FA, passwords, sessions & approvals", category: "Core", icon: Lock },
    { key: "integrations", title: "API & Webhooks", subtitle: "REST API, webhooks & connectors", category: "Core", icon: Webhook },
    { key: "audit_data", title: "Audit & Data", subtitle: "Compliance logs, backups & exports", category: "Core", icon: Database },
    { key: "billing", title: "Billing & Payments", subtitle: "Plan & payment gateway connectors", category: "Profile", icon: CreditCard },
    { key: "organization", title: "Organization Profile", subtitle: "Legal and contact details", category: "Profile", icon: Building2, visible: false },
    { key: "admin", title: "Institution Admins", subtitle: "Admins and staff directory", category: "Profile", icon: User },
    {
      key: "permissions",
      title: "Roles & Permissions",
      subtitle: "Branch access, roles, and permission catalog",
      category: "Core",
      icon: Shield,
      visible: settingsPermissions.editRolePermissions,
    },
  ]

  const filteredWorkspaceItems = useMemo(() => {
    const term = workspaceSearch.trim().toLowerCase()
    return workspaceItems.filter((item) => {
      if (item.visible === false) return false
      if (workspaceCategory !== "All" && item.category !== workspaceCategory) return false
      if (!term) return true
      return item.title.toLowerCase().includes(term) || item.subtitle.toLowerCase().includes(term)
    })
  }, [workspaceItems, workspaceCategory, workspaceSearch])

  const groupedWorkspaceNav = useMemo(() => {
    const core = filteredWorkspaceItems.filter((i) => i.category === "Core")
    const profile = filteredWorkspaceItems.filter((i) => i.category === "Profile")
    return { core, profile }
  }, [filteredWorkspaceItems])

  const operationalSnapshot = useMemo(() => {
    if (!config) return null
    const mmOn = config.modules.mobile_money
    const mmStatus = mmOn ? "Active" : "Inactive"
    const mmDetail = mmOn ? "Mobile Money module enabled" : "Turn on Mobile Money in General settings."
    const mmPct = mmOn ? 100 : 12

    const adminRows = staffMembers.filter((s) => s.role === "institution_admin")
    const adminsWithEmail = adminRows.filter((s) => s.email && String(s.email).trim()).length
    const hasWebsite = !!(org?.website && String(org.website).trim())
    let emailStatus = "Limited"
    let emailDetail = "Add a website or ensure admins have email on file."
    let emailPct = 35
    if (hasWebsite && adminsWithEmail >= 1) {
      emailStatus = "Healthy"
      emailDetail = `${adminsWithEmail} admin email(s) · website linked`
      emailPct = 100
    } else if (hasWebsite || adminsWithEmail >= 1) {
      emailStatus = "OK"
      emailDetail = hasWebsite
        ? "Website set · complete admin emails for stronger reach"
        : `${adminsWithEmail} admin email(s) on file · add website in Organization`
      emailPct = 72
    }

    const moduleFlags = [
      config.modules.loans,
      config.modules.shares,
      config.modules.savings,
      config.modules.mobile_money,
    ]
    const moduleOn = moduleFlags.filter(Boolean).length
    const modulePct = Math.round((moduleOn / 4) * 100)

    return { mmStatus, mmDetail, mmPct, emailStatus, emailDetail, emailPct, moduleOn, modulePct }
  }, [config, org, staffMembers])

  const rolePermissionsByModule = useMemo(() => {
    if (!rolePermPayload?.permissions?.length) return [] as Array<[string, RolePermissionCatalogRow[]]>
    const map = new Map<string, RolePermissionCatalogRow[]>()
    for (const p of rolePermPayload.permissions) {
      const mod = (p.module || "other").trim() || "other"
      if (!map.has(mod)) map.set(mod, [])
      map.get(mod)!.push(p)
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [rolePermPayload])

  const rolePermDirty = useMemo(() => {
    if (!rolePermPayload || !selectedRoleId) return false
    const saved = [...(rolePermPayload.rolePermissionIds[selectedRoleId] || [])].sort()
    const draft = [...draftRolePermissionIds].sort()
    if (saved.length !== draft.length) return true
    return saved.some((id, i) => id !== draft[i])
  }, [rolePermPayload, selectedRoleId, draftRolePermissionIds])

  useEffect(() => {
    if (institutionEditWorkspace && institutionEditWorkspace !== activeTab) {
      if (institutionConfigDraftBackup) {
        setConfig(cloneConfig(institutionConfigDraftBackup))
        if (institutionEditWorkspace === "appearance" && institutionConfigDraftBackup.appearance) {
          applyAppearanceToDom(institutionConfigDraftBackup.appearance, { persistLocal: true })
        }
      }
      if (branchProfileDraftBackup) {
        setBranchProfile(JSON.parse(JSON.stringify(branchProfileDraftBackup)) as BranchProfile)
        setBranchProfileDraftBackup(null)
      }
      setInstitutionEditWorkspace(null)
    }
    if (isEditingSavingsPlan && activeTab !== "savings_plan") {
      if (savingsPlanBackup) setSavingsPlanForm(savingsPlanBackup)
      setAutoSavingsDayMode(autoSavingsDayModeBackup)
      setIsEditingSavingsPlan(false)
    }
    if (isEditingEmail && activeTab !== "email") {
      if (emailSettingsBackup) setEmailSettings(emailSettingsBackup)
      setIsEditingEmail(false)
    }
    if (isEditingWhatsApp && activeTab !== "whatsapp") {
      if (whatsappSettingsBackup) setWhatsappSettings(whatsappSettingsBackup)
      setIsEditingWhatsApp(false)
    }
    if (isEditingSms && activeTab !== "sms") {
      if (smsSettingsBackup) setSmsSettings(smsSettingsBackup)
      setIsEditingSms(false)
    }
    if (activeDraftEditTab && activeDraftEditTab !== activeTab) {
      setActiveDraftEditTab(null)
    }
    if (isEditingPermissions && activeTab !== "permissions") {
      if (rolePermPayload && selectedRoleId) {
        setDraftRolePermissionIds([...(rolePermPayload.rolePermissionIds[selectedRoleId] || [])])
      }
      setIsEditingPermissions(false)
    }
  }, [activeTab])

  if (!institution || !config) {
    return <PageLoader message="Loading settings…" />
  }

  const setOrgField = (field: keyof InstitutionOrg, value: string) => {
    setOrg((prev) => (prev ? { ...prev, [field]: value } as InstitutionOrg : prev))
  }

  const handleGeneralLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "warning" })
      return
    }
    if (!institution?.id) {
      toast({ title: "Missing institution", description: "Cannot upload logo without institution context.", variant: "destructive" })
      return
    }
    try {
      setIsLogoUploading(true)
      const name = `institution-logos/${institution.id}/logo-${Date.now()}-${file.name}`
      const blobResult = await upload(name, file, {
        handleUploadUrl: "/api/vercel_blob/upload",
        access: "public",
        contentType: file.type,
      })
      if (!blobResult?.url) throw new Error("Upload completed but no URL was returned")
      setOrgField("logo", blobResult.url)
      toast({ title: "Logo uploaded", description: "Logo uploaded to Blob. Save General to persist in database.", variant: "success" })
    } catch (e: any) {
      toast({ title: "Upload failed", description: e?.message || "Failed to upload logo", variant: "destructive" })
    } finally {
      setIsLogoUploading(false)
      event.target.value = ""
    }
  }

  const isValidUrl = (url: string) => {
    try { new URL(url); return true } catch { return false }
  }
  const getInitials = (name: string | null | undefined) =>
    (name || "")
      .split(" ")
      .map((part) => part.trim()[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "NA"
  const formatRole = (role: string | null | undefined) => (role || "staff").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())

  const formatPermissionLabel = (name: string) =>
    name.replaceAll("_", " ").replace(/\b\w/g, (c) => String(c).toUpperCase())

  const selectedRoleForPerms = rolePermPayload?.roles?.find((r) => r.id === selectedRoleId)
  const isAdminBranchRole = selectedRoleForPerms?.name === "Admin"
  const actorIsSuperForPerms = !!rolePermPayload?.actorIsSuperAdmin

  const isPermissionLockedForRole = (perm: RolePermissionCatalogRow) =>
    (perm.name === "edit_role_permissions" || perm.name === "nav_settings") &&
    isAdminBranchRole &&
    !actorIsSuperForPerms

  const handleToggleRolePermission = (perm: RolePermissionCatalogRow) => {
    if (isPermissionLockedForRole(perm)) return
    const pid = perm.id
    setDraftRolePermissionIds((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]))
  }

  const handleRolePermissionRoleChange = (id: string) => {
    setSelectedRoleId(id)
    setDraftRolePermissionIds([...(rolePermPayload?.rolePermissionIds[id] || [])])
  }

  const handleSaveRolePermissions = async (): Promise<boolean> => {
    if (!settingsPermissions.editRolePermissions) {
      toast({ title: "Access denied", description: "You do not have permission to edit role permissions.", variant: "warning" })
      return false
    }
    if (!selectedRoleId || rolePermLoading || isSavingRolePermissions) return false
    setIsSavingRolePermissions(true)
    try {
      const res = await fetch("/api/institution/role-permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId: selectedRoleId, permissionIds: draftRolePermissionIds }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof body?.error === "string" ? body.error : "Save failed")
      const nextIds = Array.isArray(body.permissionIds) ? (body.permissionIds as string[]) : draftRolePermissionIds
      setRolePermPayload((prev) =>
        prev ? { ...prev, rolePermissionIds: { ...prev.rolePermissionIds, [selectedRoleId]: nextIds } } : prev,
      )
      setDraftRolePermissionIds(nextIds)
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(NAV_PERMISSIONS_UPDATED_EVENT))
      }
      toast({ title: "Saved", description: "Role permissions updated for this branch.", variant: "success" })
      return true
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Save failed"
      toast({ title: "Error", description: message, variant: "destructive" })
      return false
    } finally {
      setIsSavingRolePermissions(false)
    }
  }

  const getActiveInstitutionWorkspace = (): InstitutionSettingsWorkspace | null => {
    if (
      activeTab === "appearance" ||
      activeTab === "general" ||
      activeTab === "loan" ||
      activeTab === "penalties" ||
      activeTab === "shares"
    ) return activeTab
    return null
  }

  const canEditInstitutionWorkspace = (workspace: InstitutionSettingsWorkspace): boolean =>
    institutionEditWorkspace === workspace && canEditTab(workspace)

  const handleStartInstitutionEdit = () => {
    if (!config) return
    const workspace = getActiveInstitutionWorkspace()
    if (!workspace) return
    if (!canEditTab(workspace)) {
      toast({ title: "Access denied", description: "You do not have permission to edit this settings section.", variant: "warning" })
      return
    }
    setInstitutionConfigDraftBackup(cloneConfig(config))
    if (branchProfile) setBranchProfileDraftBackup(JSON.parse(JSON.stringify(branchProfile)) as BranchProfile)
    setInstitutionEditWorkspace(workspace)
  }

  const handleCancelInstitutionEdit = () => {
    if (institutionConfigDraftBackup) {
      setConfig(cloneConfig(institutionConfigDraftBackup))
      if (institutionEditWorkspace === "appearance" && institutionConfigDraftBackup.appearance) {
        applyAppearanceToDom(institutionConfigDraftBackup.appearance, { persistLocal: true })
      }
    }
    if (branchProfileDraftBackup) {
      setBranchProfile(JSON.parse(JSON.stringify(branchProfileDraftBackup)) as BranchProfile)
      setBranchProfileDraftBackup(null)
    }
    setInstitutionEditWorkspace(null)
  }

  const handleSaveInstitutionEdit = async () => {
    let ok = await handleSaveInstitution()
    if (ok && activeTab === "general") {
      if (settingsPermissions.editInstitutionInfo && org) ok = await handleSaveOrg()
      if (ok && settingsPermissions.editBranchInfo && branchProfile) ok = await handleSaveBranch()
    }
    if (ok) {
      setInstitutionEditWorkspace(null)
      setBranchProfileDraftBackup(null)
    }
  }

  const cloneOrg = (value: InstitutionOrg): InstitutionOrg => JSON.parse(JSON.stringify(value))

  const setBranchField = (field: keyof BranchProfile, value: string) => {
    setBranchProfile((prev) => (prev ? { ...prev, [field]: value } : prev))
  }

  const handleSaveBranch = async (): Promise<boolean> => {
    if (!branchProfile) return true
    if (!branchProfile.name.trim()) {
      toast({ title: "Validation", description: "Branch name is required.", variant: "warning" })
      return false
    }
    if (branchProfile.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(branchProfile.email.trim())) {
      toast({ title: "Validation", description: "Enter a valid branch email address.", variant: "warning" })
      return false
    }
    try {
      const res = await fetch("/api/institution/branch", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: branchProfile.name.trim(),
          address: branchProfile.address.trim(),
          phone_number: branchProfile.phone_number.trim(),
          email: branchProfile.email.trim(),
          established_date: branchProfile.established_date.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save branch profile")
      setBranchProfile({
        id: String(data.id),
        name: String(data.name || ""),
        address: String(data.address || ""),
        phone_number: String(data.phone_number || ""),
        email: String(data.email || ""),
        established_date: typeof data.established_date === "string" ? data.established_date : "",
        branch_code: String(data.branch_code || ""),
        status: String(data.status || ""),
      })
      return true
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to save branch profile"
      toast({ title: "Error", description: message, variant: "destructive" })
      return false
    }
  }

  const handleSaveOrg = async (): Promise<boolean> => {
    if (!org) return false
    // client-side validation
    if (org.website && !isValidUrl(org.website)) {
      toast({ title: "Validation", description: "Enter a valid website URL (include http/https)", variant: "warning" })
      return false
    }

    setIsSavingOrg(true)
    try {
      const res = await fetch("/api/institution/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          license_number: org.license_number,
          registration_number: org.registration_number,
          website: org.website,
          logo: org.logo,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save institution profile")
      setOrg((prev) => (prev ? { ...prev, ...data } : prev))
      setOrgDraftBackup((prev) => {
        const next = prev ? { ...prev, ...data } : data
        return cloneOrg(next)
      })
      toast({ title: "Saved", description: "Institution profile updated.", variant: "success" })
      void refreshStaffSession()
      return true
    } catch (e: any) {
      toast({ title: "Error", description: e?.message || "Failed to save institution profile", variant: "destructive" })
      return false
    } finally {
      setIsSavingOrg(false)
    }
  }

  const handleStartOrgEdit = () => {
    if (!org) return
    if (!canEditOrganizationProfile) {
      toast({ title: "Access denied", description: "You do not have permission to edit organization profile.", variant: "warning" })
      return
    }
    setOrgDraftBackup(cloneOrg(org))
    if (branchProfile) setBranchProfileOrgTabBackup(JSON.parse(JSON.stringify(branchProfile)) as BranchProfile)
    setIsOrgEditMode(true)
  }

  const handleCancelOrgEdit = () => {
    if (orgDraftBackup) setOrg(cloneOrg(orgDraftBackup))
    if (branchProfileOrgTabBackup) {
      setBranchProfile(JSON.parse(JSON.stringify(branchProfileOrgTabBackup)) as BranchProfile)
      setBranchProfileOrgTabBackup(null)
    }
    setIsOrgEditMode(false)
  }

  const handleSaveOrgEdit = async () => {
    if (!canEditOrganizationProfile) {
      toast({ title: "Access denied", description: "You do not have permission to edit organization profile.", variant: "warning" })
      return
    }
    let ok = await handleSaveOrg()
    if (ok && branchProfile) ok = await handleSaveBranch()
    if (ok) {
      setIsOrgEditMode(false)
      setBranchProfileOrgTabBackup(null)
    }
  }

  const navGroups = [
    {
      heading: "Preferences",
      items: workspaceItems.filter(
        (i) => i.visible !== false && ["appearance", "notifications"].includes(i.key),
      ),
    },
    {
      heading: "Configuration",
      items: workspaceItems.filter(
        (i) => i.visible !== false && ["general", "loan", "penalties", "shares", "savings_plan", "templates"].includes(i.key),
      ),
    },
    {
      heading: "Channels",
      items: workspaceItems.filter(
        (i) => i.visible !== false && ["email", "sms", "whatsapp"].includes(i.key),
      ),
    },
    {
      heading: "Security & System",
      items: workspaceItems.filter(
        (i) => i.visible !== false && ["security", "integrations", "audit_data"].includes(i.key),
      ),
    },
    {
      heading: "Workspace",
      items: workspaceItems.filter(
        (i) => i.visible !== false && ["billing", "admin", "permissions"].includes(i.key),
      ),
    },
  ].filter((g) => g.items.length > 0)

  const isDraftEditableTab =
    activeTab === "notifications" ||
    activeTab === "templates" ||
    activeTab === "security" ||
    activeTab === "integrations" ||
    activeTab === "audit_data" ||
    activeTab === "billing"

  const isInstitutionConfigTab =
    activeTab === "appearance" ||
    activeTab === "general" ||
    activeTab === "loan" ||
    activeTab === "penalties" ||
    activeTab === "shares"

  const canEditSavingsPlan = canEditInstitutionConfig && isEditingSavingsPlan

  const handleStartSavingsPlanEdit = () => {
    setSavingsPlanBackup({ ...savingsPlanForm })
    setAutoSavingsDayModeBackup(autoSavingsDayMode)
    setIsEditingSavingsPlan(true)
  }

  const handleCancelSavingsPlanEdit = () => {
    if (savingsPlanBackup) setSavingsPlanForm(savingsPlanBackup)
    setAutoSavingsDayMode(autoSavingsDayModeBackup)
    setIsEditingSavingsPlan(false)
  }

  const handleSaveSavingsPlanEdit = async () => {
    const ok = await handleSaveSavingsPlan()
    if (ok) {
      setSavingsPlanBackup(null)
      setIsEditingSavingsPlan(false)
    }
  }

  const handleStartEmailEdit = () => {
    setEmailSettingsBackup({ ...emailSettings })
    setIsEditingEmail(true)
  }

  const handleCancelEmailEdit = () => {
    if (emailSettingsBackup) setEmailSettings(emailSettingsBackup)
    setIsEditingEmail(false)
  }

  const handleSaveEmailEdit = async () => {
    const ok = await handleSaveEmailSettings()
    if (ok) {
      setEmailSettingsBackup(null)
      setIsEditingEmail(false)
    }
  }

  const handleStartWhatsAppEdit = () => {
    setWhatsappSettingsBackup({
      ...whatsappSettings,
      templateMap: { ...whatsappSettings.templateMap },
      triggers: { ...whatsappSettings.triggers },
    })
    setIsEditingWhatsApp(true)
  }

  const handleCancelWhatsAppEdit = () => {
    if (whatsappSettingsBackup) setWhatsappSettings(whatsappSettingsBackup)
    setIsEditingWhatsApp(false)
  }

  const handleSaveWhatsAppEdit = async () => {
    const ok = await handleSaveWhatsAppSettings()
    if (ok) {
      setWhatsappSettingsBackup(null)
      setIsEditingWhatsApp(false)
    }
  }

  const handleStartSmsEdit = () => {
    setSmsSettingsBackup({
      ...smsSettings,
      triggers: { ...smsSettings.triggers },
    })
    setIsEditingSms(true)
  }

  const handleCancelSmsEdit = () => {
    if (smsSettingsBackup) setSmsSettings(smsSettingsBackup)
    setIsEditingSms(false)
  }

  const handleSaveSmsEdit = async () => {
    const ok = await handleSaveSmsSettings()
    if (ok) {
      setSmsSettingsBackup(null)
      setIsEditingSms(false)
    }
  }

  const handleCancelPermissionsEdit = () => {
    if (rolePermPayload && selectedRoleId) {
      setDraftRolePermissionIds([...(rolePermPayload.rolePermissionIds[selectedRoleId] || [])])
    }
    setIsEditingPermissions(false)
  }

  const handleSavePermissionsEdit = async () => {
    const ok = await handleSaveRolePermissions()
    if (ok) {
      setIsEditingPermissions(false)
    }
  }

  return (
    <>
      <div className="w-full py-2">
        <div className="space-y-8">
          {/* Top Breadcrumb Bar (Screenshot-inspired) */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeTab}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 6 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="truncate text-base font-medium text-muted-foreground"
                >
                  {tabMeta[activeTab].title}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isInstitutionConfigTab && (
                institutionEditWorkspace === activeTab ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelInstitutionEdit}
                      disabled={isSavingInstitution}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveInstitutionEdit}
                      disabled={isSavingInstitution}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingInstitution ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartInstitutionEdit}
                    disabled={!canEditTab(activeTab)}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {activeTab === "savings_plan" && (
                isEditingSavingsPlan ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelSavingsPlanEdit}
                      disabled={isSavingSavingsPlan}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveSavingsPlanEdit()}
                      disabled={isSavingSavingsPlan}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingSavingsPlan ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartSavingsPlanEdit}
                    disabled={!canEditInstitutionConfig}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {activeTab === "email" && (
                isEditingEmail ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelEmailEdit}
                      disabled={isSavingEmailSettings}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveEmailEdit()}
                      disabled={isSavingEmailSettings}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingEmailSettings ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartEmailEdit}
                    disabled={!canEditEmailSettings}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {activeTab === "whatsapp" && (
                isEditingWhatsApp ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelWhatsAppEdit}
                      disabled={isSavingWhatsAppSettings}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveWhatsAppEdit()}
                      disabled={isSavingWhatsAppSettings}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingWhatsAppSettings ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartWhatsAppEdit}
                    disabled={!canEditEmailSettings}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {activeTab === "sms" && (
                isEditingSms ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelSmsEdit}
                      disabled={isSavingSmsSettings}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSaveSmsEdit()}
                      disabled={isSavingSmsSettings}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingSmsSettings ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartSmsEdit}
                    disabled={!canEditEmailSettings}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {isDraftEditableTab && (
                activeDraftEditTab === activeTab ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        activeDraftActionsRef.current?.cancel()
                        setActiveDraftEditTab(null)
                      }}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        if (activeDraftActionsRef.current?.save()) {
                          setActiveDraftEditTab(null)
                        }
                      }}
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      Save changes
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveDraftEditTab(activeTab)}
                    disabled={!canEditInstitutionConfig}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}

              {activeTab === "permissions" && (
                isEditingPermissions ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleCancelPermissionsEdit}
                      disabled={isSavingRolePermissions}
                      className="h-9 px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleSavePermissionsEdit()}
                      disabled={
                        !settingsPermissions.editRolePermissions ||
                        !rolePermDirty ||
                        rolePermLoading ||
                        isSavingRolePermissions ||
                        !selectedRoleId
                      }
                      className="h-9 bg-brand px-4 text-brand-foreground hover:bg-brand-700 cursor-pointer"
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {isSavingRolePermissions ? "Saving…" : "Save changes"}
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingPermissions(true)}
                    disabled={!settingsPermissions.editRolePermissions || rolePermLoading || !selectedRoleId}
                    className="h-9 px-3.5 cursor-pointer hover:border-brand/50 hover:text-brand"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                )
              )}
            </div>
          </header>

          {/* 2-Column Settings Body */}
          <div className="flex flex-col gap-8 lg:flex-row lg:gap-12 items-start">
            {/* Minimalist Left Navigation Rail */}
            <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-56">
              <nav className="space-y-6" aria-label="Settings sections">
                {navGroups.map((group) => (
                  <div key={group.heading} className="space-y-1">
                    <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                      {group.heading}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const active = activeTab === item.key
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setActiveTab(item.key)}
                            className={`relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer ${
                              active
                                ? "font-medium text-foreground"
                                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="settings-nav-active-pill"
                                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                                className="absolute inset-0 rounded-lg bg-muted"
                                aria-hidden
                              />
                            )}
                            <Icon
                              className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                                active ? "text-brand" : "text-muted-foreground/80"
                              }`}
                              aria-hidden
                            />
                            <span className="relative z-10 truncate">{item.title}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </aside>

            {/* Right Airy Content Canvas */}
            <div className="w-full min-w-0 flex-1 pb-8">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 12, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-10"
                >
              {/* APPEARANCE TAB */}
              {activeTab === "appearance" && (
                <AppearanceSettingsSection
                  appearance={config.appearance || DEFAULT_APPEARANCE}
                  canEdit={canEditTab("appearance")}
                  isEditing={institutionEditWorkspace === "appearance"}
                  onChange={(nextAppearance) => {
                    setConfigField("appearance", nextAppearance)
                    applyAppearanceToDom(nextAppearance, { persistLocal: false })
                  }}
                />
              )}

              {/* NOTIFICATIONS TAB */}
              {activeTab === "notifications" && (
                <NotificationsSettingsSection
                  institutionId={institution.id}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "notifications"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* GENERAL TAB */}
              {activeTab === "general" && institution && (
                <>
                  <SettingsSection
                    title="Organization & Currency"
                    description={`Core preferences and currency formatting for your ${terminology.type.toLowerCase()}.`}
                  >
                    <SettingRow
                      label={`${terminology.name} Name`}
                      description="Managed at platform level."
                    >
                      <Input value={institution.name} readOnly className={memberInputClass} />
                    </SettingRow>

                    <SettingRow
                      label="Institution Type"
                      description="Determines terminology and available cooperative modules."
                    >
                      <Input value={institution.type} readOnly className={memberInputClass} />
                    </SettingRow>

                    <SettingRow
                      label="Preferred Currency"
                      htmlFor="currency"
                      description="Default currency displayed on balances, loans, and reports."
                    >
                      <StyledSelect
                        disabled={!canEditInstitutionWorkspace("general")}
                        value={config.currency}
                        onChange={(value) => {
                          setConfig((prev) => {
                            if (!prev) return prev
                            const preset = CURRENCY_IN_WORDS_PRESETS[value]
                            const currentInWords = String(prev.currencyInWords || "").trim()
                            const previousPreset = CURRENCY_IN_WORDS_PRESETS[prev.currency]
                            const shouldApplyPreset =
                              !currentInWords ||
                              currentInWords === previousPreset ||
                              currentInWords === DEFAULT_CURRENCY_IN_WORDS
                            return {
                              ...prev,
                              currency: value,
                              ...(preset && shouldApplyPreset ? { currencyInWords: preset } : {}),
                            }
                          })
                        }}
                        placeholder="Select currency"
                        searchable
                        options={[
                          { value: "UGX", label: "Ugandan Shilling (UGX)" },
                          { value: "USD", label: "US Dollar (USD)" },
                          { value: "KES", label: "Kenyan Shilling (KES)" },
                          { value: "TZS", label: "Tanzanian Shilling (TZS)" },
                        ]}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Currency in Words"
                      htmlFor="currencyInWords"
                      description={`Suffix used on invoices after the amount (e.g. "Five thousand ${config.currencyInWords || DEFAULT_CURRENCY_IN_WORDS}").`}
                      controlWidth="lg"
                    >
                      <Input
                        id="currencyInWords"
                        value={config.currencyInWords || ""}
                        onChange={(e) => setConfigField("currencyInWords", e.target.value)}
                        disabled={!canEditInstitutionWorkspace("general")}
                        placeholder={DEFAULT_CURRENCY_IN_WORDS}
                        maxLength={250}
                        className={memberInputClass}
                      />
                    </SettingRow>
                  </SettingsSection>

                  <SettingsSection
                    title="Modules & Automation"
                    description="Enable or disable capabilities for staff and members across this branch."
                  >
                    {[
                      { id: "moduleLoans", label: "Loans", hint: "Loan origination, disbursements, and repayment tracking.", active: !!config.modules.loans, type: "module" as const, key: "loans" as const },
                      { id: "moduleMobileMoney", label: "Mobile Money", hint: "Airtel and MTN mobile money collections and payouts.", active: !!config.modules.mobile_money, type: "module" as const, key: "mobile_money" as const },
                      { id: "moduleSavings", label: "Savings", hint: "Savings accounts, deposits, withdrawals, and compliance rules.", active: !!config.modules.savings, type: "module" as const, key: "savings" as const },
                      { id: "moduleShares", label: "Shares", hint: isSaccoOrMfi ? "Member share purchases, transfers, and share capital limits." : "Only available for SACCO and MFI institutions.", active: !!config.modules.shares, type: "module" as const, key: "shares" as const },
                      { id: "moduleChats", label: "Chats", hint: "Real-time in-app messaging between staff and members.", active: !!config.modules.chats, type: "module" as const, key: "chats" as const },
                      { id: "moduleAutoInvoices", label: "Auto Invoices", hint: "Automatically generate recurring billing invoices when due.", active: !!config.autoInvoices, type: "flag" as const, key: "autoInvoices" as const },
                    ].map((item) => {
                      const disabled =
                        !canEditInstitutionWorkspace("general") ||
                        (item.key === "shares" && !isSaccoOrMfi)
                      return (
                        <SettingRow
                          key={item.id}
                          label={item.label}
                          htmlFor={item.id}
                          description={item.hint}
                          controlWidth="auto"
                        >
                          <SettingToggle
                            id={item.id}
                            checked={item.active}
                            disabled={disabled}
                            ariaLabel={item.label}
                            onChange={(checked) => {
                              if (item.type === "module") setModule(item.key, checked)
                              else setConfigField("autoInvoices", checked)
                            }}
                          />
                        </SettingRow>
                      )
                    })}
                  </SettingsSection>

                  <SettingsSection
                    title="Membership & Financial Year"
                    description="Configure joining fees, financial year boundaries, and member billing defaults."
                  >
                    <SettingRow
                      label={`Membership Fee (${config.currency})`}
                      htmlFor="membershipFee"
                      description="Standard fee charged for institutional membership."
                    >
                      <Input
                        id="membershipFee"
                        type="number"
                        min={0}
                        value={Number(config.membershipFee ?? 0)}
                        onChange={(e) => setConfigField("membershipFee", Number.parseInt(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("general")}
                        placeholder="e.g. 50000"
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Membership Fee Frequency"
                      description="Choose whether membership fees are billed once or annually."
                    >
                      <StyledSelect
                        value={config.membershipFeePayment === "one time" ? "one_time" : (config.membershipFeePayment || "annual")}
                        onChange={(val) => setConfigField("membershipFeePayment", val)}
                        placeholder="Select payment frequency"
                        disabled={!canEditInstitutionWorkspace("general")}
                        options={[
                          { value: "one_time", label: "One time", description: "Charged once when joining" },
                          { value: "annual", label: "Annual", description: "Charged every financial year" },
                        ]}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Financial Year"
                      htmlFor="financialYear"
                      description="Label for the active accounting year (e.g. 2026)."
                    >
                      <Input
                        id="financialYear"
                        type="text"
                        value={config.financialYear || ""}
                        onChange={(e) => setConfigField("financialYear", e.target.value)}
                        disabled={!canEditInstitutionWorkspace("general")}
                        placeholder="e.g. 2026"
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Financial Year Start"
                      description="First day of the active financial year."
                    >
                      <ReeveDatePicker
                        value={config.financialYearStart || ""}
                        onChange={(val) => setConfigField("financialYearStart", val)}
                        maxDate={config.financialYearEnd || undefined}
                        disabled={!canEditInstitutionWorkspace("general")}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Financial Year End"
                      description="Closing day of the active financial year."
                    >
                      <ReeveDatePicker
                        value={config.financialYearEnd || ""}
                        onChange={(val) => setConfigField("financialYearEnd", val)}
                        minDate={config.financialYearStart || undefined}
                        disabled={!canEditInstitutionWorkspace("general")}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Bill New Members for Previous Months"
                      htmlFor="newMemberBillPrevMonths"
                      description="Automatically bill newly registered members for prior unbilled months in the active financial year."
                      controlWidth="auto"
                    >
                      <SettingToggle
                        id="newMemberBillPrevMonths"
                        checked={!!config.newMemberBillPrevMonths}
                        disabled={!canEditInstitutionWorkspace("general")}
                        ariaLabel="Bill New Members For Previous Months"
                        onChange={(checked) => setConfigField("newMemberBillPrevMonths", checked)}
                      />
                    </SettingRow>
                  </SettingsSection>

                  {(org || branchProfile) && (
                    <SettingsSection
                      title="Organization & Branch Details"
                      description="Official registration metadata, branding logo, and branch contact information."
                    >
                      {org && (
                        <>
                          <SettingRow
                            label="Organization Logo"
                            description={
                              isLogoUploading
                                ? "Uploading image…"
                                : org.logo
                                  ? "Shown in the sidebar, portal headers, and PDF reports."
                                  : "Upload a square PNG, JPG, or SVG logo."
                            }
                            controlWidth="lg"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40">
                                {org.logo ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={org.logo} alt="Organization logo preview" className="h-full w-full object-cover" />
                                ) : (
                                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => generalLogoInputRef.current?.click()}
                                  disabled={!canEditInstitutionWorkspace("general") || isLogoUploading}
                                  className="h-8 cursor-pointer"
                                >
                                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                                  {isLogoUploading ? "Uploading…" : org.logo ? "Change" : "Upload"}
                                </Button>
                                {org.logo && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setOrgField("logo", "")}
                                    disabled={!canEditInstitutionWorkspace("general") || isLogoUploading}
                                    className="h-8 text-rose-600 hover:text-rose-700 cursor-pointer"
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                              <input
                                ref={generalLogoInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleGeneralLogoFileChange}
                                disabled={!canEditInstitutionWorkspace("general") || isLogoUploading}
                              />
                            </div>
                          </SettingRow>

                          <SettingRow label="Registration Number" htmlFor="generalRegNo">
                            <Input
                              id="generalRegNo"
                              value={org.registration_number || ""}
                              onChange={(e) => setOrgField("registration_number", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={memberInputClass}
                            />
                          </SettingRow>

                          <SettingRow label="License Number" htmlFor="generalLicenseNo">
                            <Input
                              id="generalLicenseNo"
                              value={org.license_number || ""}
                              onChange={(e) => setOrgField("license_number", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={memberInputClass}
                            />
                          </SettingRow>

                          <SettingRow label="Website" htmlFor="generalWebsite">
                            <Input
                              id="generalWebsite"
                              value={org.website || ""}
                              onChange={(e) => setOrgField("website", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              placeholder="https://example.com"
                              className={memberInputClass}
                            />
                          </SettingRow>
                        </>
                      )}

                      {branchProfile && (
                        <>
                          <SettingRow label="Branch Name" htmlFor="branchName">
                            <Input
                              id="branchName"
                              value={branchProfile.name}
                              onChange={(e) => setBranchField("name", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={memberInputClass}
                            />
                          </SettingRow>

                          <SettingRow label="Branch Code" htmlFor="branchCode" description="Read-only system identifier.">
                            <Input id="branchCode" value={branchProfile.branch_code} readOnly className={memberInputClass} />
                          </SettingRow>

                          <SettingRow label="Established Date">
                            <ReeveDatePicker
                              value={branchProfile.established_date}
                              onChange={(val) => setBranchField("established_date", val)}
                              placeholder="Established date"
                              disabled={!canEditInstitutionWorkspace("general")}
                            />
                          </SettingRow>

                          <SettingRow label="Branch Phone" htmlFor="branchPhone">
                            <Input
                              id="branchPhone"
                              value={branchProfile.phone_number}
                              onChange={(e) => setBranchField("phone_number", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={memberInputClass}
                            />
                          </SettingRow>

                          <SettingRow label="Branch Email" htmlFor="branchEmail">
                            <Input
                              id="branchEmail"
                              type="email"
                              value={branchProfile.email}
                              onChange={(e) => setBranchField("email", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={memberInputClass}
                            />
                          </SettingRow>

                          <SettingRow label="Branch Address" htmlFor="branchAddress" align="start" controlWidth="lg">
                            <Textarea
                              id="branchAddress"
                              rows={3}
                              value={branchProfile.address}
                              onChange={(e) => setBranchField("address", e.target.value)}
                              disabled={!canEditInstitutionWorkspace("general")}
                              className={`${memberInputClass} min-h-[84px] resize-y`}
                            />
                          </SettingRow>
                        </>
                      )}
                    </SettingsSection>
                  )}
                </>
              )}

              {/* LOAN POLICIES TAB */}
              {activeTab === "loan" && (
                <SettingsSection
                  title="Lending & Invoicing Rules"
                  description="Control concurrent member loans, overdue thresholds, and automatic default timelines."
                >
                  <SettingRow
                    label="Maximum Parallel Loans"
                    htmlFor="maximumParallelLoans"
                    description="Maximum number of active loans a single member can hold at the same time."
                    controlWidth="sm"
                  >
                    <Input
                      id="maximumParallelLoans"
                      type="number"
                      min={1}
                      step="1"
                      value={Number(config.maximumParallelLoans ?? 1)}
                      onChange={(e) => setConfigField("maximumParallelLoans", Number.parseInt(e.target.value || "1"))}
                      disabled={!canEditInstitutionWorkspace("loan")}
                      className={memberInputClass}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Auto Default After Days Past Due"
                    htmlFor="defaultedAfterDays"
                    description="Number of days after a missed repayment before a loan is marked defaulted."
                    controlWidth="sm"
                  >
                    <Input
                      id="defaultedAfterDays"
                      type="number"
                      min={1}
                      value={Number(config.defaultedAfterDays ?? 90)}
                      onChange={(e) => setConfigField("defaultedAfterDays", Number.parseInt(e.target.value || "90"))}
                      disabled={!canEditInstitutionWorkspace("loan")}
                      className={memberInputClass}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Invoice Due Period (days)"
                    htmlFor="invoicePeriodDays"
                    description="Default grace period before newly generated invoices become overdue."
                    controlWidth="sm"
                  >
                    <Input
                      id="invoicePeriodDays"
                      type="number"
                      min={1}
                      value={Number(config.invoicePeriodDays ?? 30)}
                      onChange={(e) => setConfigField("invoicePeriodDays", Number.parseInt(e.target.value || "30"))}
                      disabled={!canEditInstitutionWorkspace("loan")}
                      className={memberInputClass}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Savings Overdue Period (days)"
                    htmlFor="savingsOverduePeriod"
                    description="Days before unpaid scheduled savings contributions are flagged overdue."
                    controlWidth="sm"
                  >
                    <Input
                      id="savingsOverduePeriod"
                      type="number"
                      min={1}
                      value={Number(config.savingsOverduePeriod ?? 30)}
                      onChange={(e) => setConfigField("savingsOverduePeriod", Number.parseInt(e.target.value || "30"))}
                      disabled={!canEditInstitutionWorkspace("loan")}
                      className={memberInputClass}
                    />
                  </SettingRow>
                </SettingsSection>
              )}

              {/* PENALTIES TAB */}
              {activeTab === "penalties" && (
                <>
                  <SettingsSection
                    title="Loan Late Penalties"
                    description="Interest penalty rate and recurrence period applied to overdue loan repayments."
                  >
                    <SettingRow
                      label="Loan Late Penalty (%)"
                      htmlFor="loanLatePenalty"
                      description="Percentage charged on overdue loan balances."
                      controlWidth="sm"
                    >
                      <Input
                        id="loanLatePenalty"
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={Number(config.loanLatePenalty ?? 0)}
                        onChange={(e) => setConfigField("loanLatePenalty", Number.parseFloat(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Recurrence Period (days)"
                      htmlFor="loanLatePenaltyPeriodDays"
                      description="How often after the due date the penalty is reapplied (e.g. every 30 days)."
                      controlWidth="sm"
                    >
                      <Input
                        id="loanLatePenaltyPeriodDays"
                        type="number"
                        min={1}
                        value={Number(config.loanLatePenaltyPeriodDays ?? 30)}
                        onChange={(e) => setConfigField("loanLatePenaltyPeriodDays", Number.parseInt(e.target.value || "30"))}
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Penalty Period Unit"
                      description="Time unit used when calculating recurring loan late penalties."
                      controlWidth="sm"
                    >
                      <StyledSelect
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        value={config.loanLatePenaltyPeriodUnit || "day"}
                        onChange={(value) => setConfigField("loanLatePenaltyPeriodUnit", value)}
                        placeholder="Select period unit"
                        options={[
                          { value: "day", label: "Day" },
                          { value: "week", label: "Week" },
                          { value: "month", label: "Month" },
                        ]}
                      />
                    </SettingRow>
                  </SettingsSection>

                  <SettingsSection
                    title="Membership Late Penalties"
                    description="Flat penalty amount and recurrence cycle for overdue membership fees."
                  >
                    <SettingRow
                      label={`Membership Late Penalty (${config.currency})`}
                      htmlFor="membershipLatePenalty"
                      description="Fixed penalty fee added to overdue membership invoices."
                      controlWidth="sm"
                    >
                      <Input
                        id="membershipLatePenalty"
                        type="number"
                        min={0}
                        value={Number(config.membershipLatePenalty ?? 0)}
                        onChange={(e) => setConfigField("membershipLatePenalty", Number.parseFloat(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Recurrence Period (days)"
                      htmlFor="membershipLatePenaltyPeriodDays"
                      description="Interval between recurring membership penalty charges."
                      controlWidth="sm"
                    >
                      <Input
                        id="membershipLatePenaltyPeriodDays"
                        type="number"
                        min={1}
                        value={Number(config.membershipLatePenaltyPeriodDays ?? 30)}
                        onChange={(e) => setConfigField("membershipLatePenaltyPeriodDays", Number.parseInt(e.target.value || "30"))}
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Penalty Period Unit"
                      description="Time unit applied to membership penalty intervals."
                      controlWidth="sm"
                    >
                      <StyledSelect
                        disabled={!canEditInstitutionWorkspace("penalties")}
                        value={config.membershipLatePenaltyPeriodUnit || "day"}
                        onChange={(value) => setConfigField("membershipLatePenaltyPeriodUnit", value)}
                        placeholder="Select period unit"
                        options={[
                          { value: "day", label: "Day" },
                          { value: "week", label: "Week" },
                          { value: "month", label: "Month" },
                        ]}
                      />
                    </SettingRow>
                  </SettingsSection>
                </>
              )}

              {/* SHARES TAB */}
              {activeTab === "shares" && isSaccoOrMfi && (
                !config.modules.shares ? (
                  <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-sm text-muted-foreground">
                    Shares module is currently disabled. Enable <strong className="text-foreground">Shares</strong> in{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("general")}
                      className="font-medium text-brand hover:underline cursor-pointer"
                    >
                      General → Modules &amp; Automation
                    </button>{" "}
                    to configure share pricing and holding limits.
                  </div>
                ) : (
                  <SettingsSection
                    title="Share Capital & Limits"
                    description="Define per-share valuation and minimum/maximum share holdings per member."
                    action={
                      <span className="text-xs font-medium text-muted-foreground">
                        Min capital:{" "}
                        <strong className="text-foreground tabular-nums">
                          {config.currency}{" "}
                          {((Number(config.minimumShares ?? 0) * Number(config.shareValue ?? 0)) || 0).toLocaleString()}
                        </strong>
                      </span>
                    }
                  >
                    <SettingRow
                      label={`Value per Share (${config.currency})`}
                      htmlFor="shareAmount"
                      description="Unit price for each share purchased or transferred."
                      controlWidth="sm"
                    >
                      <Input
                        id="shareAmount"
                        type="number"
                        value={Number(config.shareValue ?? 0)}
                        onChange={(e) => setConfigField("shareValue", Number.parseInt(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("shares")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Minimum Shares"
                      htmlFor="minShares"
                      description="Minimum number of shares a member must hold."
                      controlWidth="sm"
                    >
                      <Input
                        id="minShares"
                        type="number"
                        min={0}
                        value={Number(config.minimumShares ?? 0)}
                        onChange={(e) => setConfigField("minimumShares", Number.parseInt(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("shares")}
                        className={memberInputClass}
                      />
                    </SettingRow>

                    <SettingRow
                      label="Maximum Shares"
                      htmlFor="maxShares"
                      description="Leave as 0 if purchases are uncapped."
                      controlWidth="sm"
                    >
                      <Input
                        id="maxShares"
                        type="number"
                        min={0}
                        value={Number(config.maximumShares ?? 0)}
                        onChange={(e) => setConfigField("maximumShares", Number.parseInt(e.target.value || "0"))}
                        disabled={!canEditInstitutionWorkspace("shares")}
                        className={memberInputClass}
                      />
                    </SettingRow>
                  </SettingsSection>
                )
              )}

              {/* SAVINGS PLAN TAB */}
              {activeTab === "savings_plan" && (
                <SettingsSection
                  title="Savings Plan Schedule"
                  description="Configure automated recurring savings billing frequency, schedule rules, and start dates."
                  action={
                    <Badge
                      variant="outline"
                      className={
                        savingsPlan
                          ? "border-brand/35 bg-brand/10 text-brand"
                          : "border-border bg-muted text-muted-foreground"
                      }
                    >
                      {savingsPlan ? "Configured" : "Not Configured"}
                    </Badge>
                  }
                >
                  <SettingRow
                    label="Use Account Saving Day"
                    htmlFor="sp_use_account_saving_day"
                    description="Use each savings account's individual saving day instead of the branch-wide schedule day."
                    controlWidth="auto"
                  >
                    <SettingToggle
                      id="sp_use_account_saving_day"
                      checked={savingsPlanForm.use_account_saving_day === "true"}
                      disabled={!canEditSavingsPlan}
                      ariaLabel="Use Account Saving Day"
                      onChange={(checked) =>
                        setSavingsPlanForm((prev) => ({
                          ...prev,
                          use_account_saving_day: checked ? "true" : "false",
                        }))
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Frequency Unit"
                    description="Billing cycle unit for automated savings invoices."
                  >
                    <StyledSelect
                      value={savingsPlanForm.frequency_unit}
                      onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, frequency_unit: val }))}
                      placeholder="Select unit"
                      disabled={!canEditSavingsPlan}
                      options={[
                        { value: "MONTH", label: "Month" },
                        { value: "WEEK", label: "Week" },
                        { value: "DAY", label: "Day" },
                        { value: "YEAR", label: "Year" },
                      ]}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Frequency Interval"
                    htmlFor="sp_frequency_value"
                    description="Number of units between each billing run (e.g. 1 = every month/week)."
                    controlWidth="sm"
                  >
                    <Input
                      id="sp_frequency_value"
                      type="text"
                      placeholder="e.g. 1"
                      value={savingsPlanForm.frequency_value}
                      onChange={(e) => setSavingsPlanForm((prev) => ({ ...prev, frequency_value: e.target.value }))}
                      disabled={!canEditSavingsPlan}
                      className={memberInputClass}
                    />
                  </SettingRow>

                  {savingsPlanForm.use_account_saving_day !== "true" && (
                    <>
                      <SettingRow
                        label="Auto Savings Day"
                        description="Day or rule on which recurring branch savings billing triggers."
                        align="start"
                        controlWidth="lg"
                      >
                        <div className="space-y-2.5">
                          {savingsPlanForm.frequency_unit === "MONTH" && (
                            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-1 text-xs font-medium">
                              <button
                                type="button"
                                onClick={() => {
                                  setAutoSavingsDayMode("fixed")
                                  setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: "Monday" }))
                                }}
                                className={`rounded-md px-2 py-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                                  autoSavingsDayMode === "fixed"
                                    ? "bg-brand text-brand-foreground font-semibold"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                                disabled={!canEditSavingsPlan}
                              >
                                Weekday
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAutoSavingsDayMode("ordinal")
                                  setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: "1st Monday" }))
                                }}
                                className={`rounded-md px-2 py-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                                  autoSavingsDayMode === "ordinal"
                                    ? "bg-brand text-brand-foreground font-semibold"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                                disabled={!canEditSavingsPlan}
                              >
                                Ordinal
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAutoSavingsDayMode("includes")
                                  setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: "includes 4" }))
                                }}
                                className={`rounded-md px-2 py-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                                  autoSavingsDayMode === "includes"
                                    ? "bg-brand text-brand-foreground font-semibold"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                                disabled={!canEditSavingsPlan}
                              >
                                Includes
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAutoSavingsDayMode("custom")
                                  setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: "1" }))
                                }}
                                className={`rounded-md px-2 py-1 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                                  autoSavingsDayMode === "custom"
                                    ? "bg-brand text-brand-foreground font-semibold"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                                disabled={!canEditSavingsPlan}
                              >
                                Day of Month
                              </button>
                            </div>
                          )}

                          {savingsPlanForm.frequency_unit === "DAY" ? (
                            <p className="text-xs italic text-muted-foreground">
                              Not required for daily billing frequency.
                            </p>
                          ) : savingsPlanForm.frequency_unit === "WEEK" ? (
                            <StyledSelect
                              value={savingsPlanForm.auto_savings_day || ""}
                              onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: val || null }))}
                              placeholder="Select day of week (Optional)"
                              disabled={!canEditSavingsPlan}
                              options={[
                                { value: "", label: "None (Based on Start Date)" },
                                { value: "Sunday", label: "Sunday" },
                                { value: "Monday", label: "Monday" },
                                { value: "Tuesday", label: "Tuesday" },
                                { value: "Wednesday", label: "Wednesday" },
                                { value: "Thursday", label: "Thursday" },
                                { value: "Friday", label: "Friday" },
                                { value: "Saturday", label: "Saturday" },
                              ]}
                            />
                          ) : autoSavingsDayMode === "fixed" ? (
                            <StyledSelect
                              value={
                                savingsPlanForm.auto_savings_day && FIXED_WEEK_DAYS.includes(savingsPlanForm.auto_savings_day)
                                  ? savingsPlanForm.auto_savings_day
                                  : "Monday"
                              }
                              onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: val }))}
                              placeholder="Select day of week"
                              disabled={!canEditSavingsPlan}
                              options={[
                                { value: "Sunday", label: "Sunday" },
                                { value: "Monday", label: "Monday" },
                                { value: "Tuesday", label: "Tuesday" },
                                { value: "Wednesday", label: "Wednesday" },
                                { value: "Thursday", label: "Thursday" },
                                { value: "Friday", label: "Friday" },
                                { value: "Saturday", label: "Saturday" },
                              ]}
                            />
                          ) : autoSavingsDayMode === "ordinal" ? (
                            <StyledSelect
                              value={savingsPlanForm.auto_savings_day || "1st Monday"}
                              onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: val }))}
                              placeholder="Select ordinal weekday"
                              disabled={!canEditSavingsPlan}
                              options={ORDINAL_WEEKDAY_OPTIONS}
                            />
                          ) : autoSavingsDayMode === "includes" ? (
                            <StyledSelect
                              value={savingsPlanForm.auto_savings_day || "includes 4"}
                              onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: val }))}
                              placeholder="Select includes day rule"
                              disabled={!canEditSavingsPlan}
                              options={INCLUDES_DAY_OPTIONS}
                            />
                          ) : (
                            <Input
                              id="sp_auto_savings_day"
                              type="text"
                              placeholder="e.g. 1, 15, last_day"
                              value={savingsPlanForm.auto_savings_day || ""}
                              onChange={(e) => setSavingsPlanForm((prev) => ({ ...prev, auto_savings_day: e.target.value }))}
                              disabled={!canEditSavingsPlan}
                              className={memberInputClass}
                            />
                          )}
                        </div>
                      </SettingRow>

                      <SettingRow label="Start Date" description="Date when automated savings billing begins.">
                        <ReeveDatePicker
                          value={savingsPlanForm.start_date || ""}
                          onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, start_date: val }))}
                          placeholder="Select start date"
                          disabled={!canEditSavingsPlan}
                        />
                      </SettingRow>

                      <SettingRow
                        label="Next Billing Date"
                        description="Auto-calculated from the start date and schedule rule."
                      >
                        <ReeveDatePicker
                          value={savingsPlanForm.next_billing_date || ""}
                          onChange={(val) => setSavingsPlanForm((prev) => ({ ...prev, next_billing_date: val }))}
                          placeholder="Auto-calculated"
                          disabled={!canEditSavingsPlan}
                        />
                      </SettingRow>
                    </>
                  )}
                </SettingsSection>
              )}

              {/* EMAIL CHANNEL TAB */}
              {activeTab === "email" && (
                <EmailChannelSection
                  emailSettings={emailSettings}
                  setEmailSettings={setEmailSettings}
                  canEdit={canEditEmailSettings}
                  isSuperAdmin={settingsPermissions.isSuperAdmin}
                  isEditing={isEditingEmail}
                  isSendingTest={isSendingTestEmail}
                  onSendTest={handleSendTestEmail}
                  inputClass={memberInputClass}
                />
              )}

              {/* SMS CHANNEL TAB */}
              {activeTab === "sms" && (
                <SmsChannelSection
                  smsSettings={smsSettings}
                  setSmsSettings={setSmsSettings}
                  canEdit={canEditEmailSettings}
                  isSuperAdmin={settingsPermissions.isSuperAdmin}
                  isEditing={isEditingSms}
                  isSendingTest={isSendingTestSms}
                  onSendTest={handleSendTestSms}
                  inputClass={memberInputClass}
                />
              )}

              {/* WHATSAPP CHANNEL TAB */}
              {activeTab === "whatsapp" && (
                <WhatsappChannelSection
                  whatsappSettings={whatsappSettings}
                  setWhatsappSettings={setWhatsappSettings}
                  canEdit={canEditEmailSettings}
                  isSuperAdmin={settingsPermissions.isSuperAdmin}
                  isEditing={isEditingWhatsApp}
                  isSendingTest={isSendingTestWhatsApp}
                  onSendTest={handleSendTestWhatsApp}
                  inputClass={memberInputClass}
                />
              )}

              {/* DOCUMENT TEMPLATES TAB */}
              {activeTab === "templates" && (
                <TemplatesSettingsSection
                  institutionId={institution.id}
                  institutionName={institution.name}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "templates"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* SECURITY TAB */}
              {activeTab === "security" && (
                <SecuritySettingsSection
                  institutionId={institution.id}
                  currency={config.currency}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "security"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* API & WEBHOOKS TAB */}
              {activeTab === "integrations" && (
                <IntegrationsApiSettingsSection
                  institutionId={institution.id}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "integrations"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* AUDIT & DATA TAB */}
              {activeTab === "audit_data" && (
                <AuditDataSettingsSection
                  institutionId={institution.id}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "audit_data"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* BILLING & PAYMENT GATEWAYS TAB */}
              {activeTab === "billing" && (
                <BillingPaymentsSection
                  institutionId={institution.id}
                  institutionName={institution.name}
                  institutionType={terminology.type}
                  currency={config.currency}
                  branchName={branchProfile?.name}
                  mobileMoneyModuleEnabled={!!config.modules.mobile_money}
                  canEdit={canEditInstitutionConfig}
                  isEditing={activeDraftEditTab === "billing"}
                  actionsRef={activeDraftActionsRef}
                  inputClass={memberInputClass}
                />
              )}

              {/* INSTITUTION ADMINS TAB */}
              {activeTab === "admin" && (
                <SettingsSection
                  title="Institution Administrators"
                  description="Active administrators for this institution. Updates automatically when staff change."
                >
                  {staffMembers.filter((member) => member.role === "institution_admin").length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      No admin records found for this institution.
                    </div>
                  ) : (
                    staffMembers
                      .filter((member) => member.role === "institution_admin")
                      .sort((a, b) => String(a.full_name || "").localeCompare(String(b.full_name || "")))
                      .map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium text-foreground">
                                {member.full_name || "Unnamed Staff"}
                              </p>
                              <Badge
                                variant="outline"
                                className="border-brand/30 bg-brand/10 text-[10px] font-semibold text-brand"
                              >
                                {formatRole(member.role)}
                              </Badge>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {member.email || "No email"}
                              {member.phone_number ? ` · ${member.phone_number}` : ""}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center self-start rounded-full px-2.5 py-0.5 text-xs font-medium sm:self-center ${
                              member.status === "Active"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {member.status || "Unknown"}
                          </span>
                        </div>
                      ))
                  )}
                </SettingsSection>
              )}

              {/* ROLES & PERMISSIONS TAB (Tabbed by Module) */}
              {activeTab === "permissions" && (
                <RolePermissionsTabbedSection
                  branchName={rolePermPayload?.branch?.name}
                  roles={rolePermPayload?.roles || []}
                  loading={rolePermLoading}
                  selectedRoleId={selectedRoleId}
                  selectedRoleDescription={selectedRoleForPerms?.description}
                  isAdminBranchRole={isAdminBranchRole}
                  actorIsSuperForPerms={actorIsSuperForPerms}
                  rolePermissionsByModule={rolePermissionsByModule}
                  draftRolePermissionIds={draftRolePermissionIds}
                  canEdit={settingsPermissions.editRolePermissions}
                  isEditing={isEditingPermissions}
                  onRoleChange={handleRolePermissionRoleChange}
                  onTogglePermission={handleToggleRolePermission}
                  onBulkUpdatePermissions={setDraftRolePermissionIds}
                  isPermissionLocked={isPermissionLockedForRole}
                  formatPermissionLabel={formatPermissionLabel}
                  inputClass={memberInputClass}
                />
              )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
