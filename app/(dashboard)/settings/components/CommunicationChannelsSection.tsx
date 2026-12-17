"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import { useToast } from "@/components/ui/toast"
import { countSmsSegments } from "@/lib/sms/types"
import { SettingsSection, SettingRow, SettingToggle, SettingCheckbox } from "./SettingsPrimitives"

export interface EmailSettingsForm {
  provider: string
  fromEmail: string
  replyToEmail: string
  domain: string
  mailgunRegion: "us" | "eu"
  apiKey: string
  smtpHost: string
  smtpPort: string
  smtpUsername: string
  smtpPassword: string
  isActive: boolean
  hasApiKey: boolean
  apiKeyMasked: string | null
  hasSmtpPassword: boolean
}

interface EmailChannelSectionProps {
  emailSettings: EmailSettingsForm
  setEmailSettings: React.Dispatch<React.SetStateAction<EmailSettingsForm>>
  canEdit: boolean
  isSuperAdmin?: boolean
  isEditing: boolean
  isSendingTest: boolean
  onSendTest: (recipientEmail?: string) => Promise<void> | void
  inputClass: string
}

const API_KEY_PROVIDER_META: Record<
  string,
  { label: string; keyLabel: string; placeholder: string; hint: string }
> = {
  sendgrid: {
    label: "SendGrid",
    keyLabel: "SendGrid API Key",
    placeholder: "SG.xxxxxxxxxxxxxxxx",
    hint: "Create a Mail Send API key in SendGrid → Settings → API Keys.",
  },
  resend: {
    label: "Resend",
    keyLabel: "Resend API Key",
    placeholder: "re_xxxxxxxxxxxxxxxx",
    hint: "Generate an API key in Resend with your verified sender domain.",
  },
  postmark: {
    label: "Postmark",
    keyLabel: "Postmark Server Token",
    placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
    hint: "Found under Postmark → Server → API Tokens (outbound stream).",
  },
  brevo: {
    label: "Brevo",
    keyLabel: "Brevo API Key (v3)",
    placeholder: "xkeysib-xxxxxxxxxxxxxxxx",
    hint: "Generate a Transactional SMTP & API v3 key in Brevo settings.",
  },
}

export function EmailChannelSection({
  emailSettings,
  setEmailSettings,
  canEdit,
  isSuperAdmin = false,
  isEditing,
  isSendingTest,
  onSendTest,
  inputClass,
}: EmailChannelSectionProps) {
  const editable = canEdit && isEditing
  const [testRecipient, setTestRecipient] = useState("")

  const handleTestClick = async () => {
    await onSendTest(testRecipient.trim() || undefined)
  }

  const canSendTestNow = canEdit && !isEditing && emailSettings.isActive && !isSendingTest
  const testDisabledReason = !canEdit
    ? isSuperAdmin
      ? "Switch to a branch admin role to test branch email delivery."
      : "Missing edit_branch_financial_info permission."
    : isEditing
      ? "Save or cancel your pending changes before sending a test email."
      : !emailSettings.isActive
        ? "Enable and save email delivery first to send a live test email."
        : null

  const apiProviderMeta = API_KEY_PROVIDER_META[emailSettings.provider]

  return (
    <div className="space-y-10">
      <SettingsSection
        title="Email Delivery"
        description="Configure outbound transactional email delivery for member welcome messages, invoices, fees, and receipts. Credentials are encrypted with AES-256-GCM at rest."
        action={
          <Badge
            variant="outline"
            className={
              emailSettings.isActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
                : "border-border bg-muted/60 text-[11px] text-muted-foreground"
            }
          >
            {emailSettings.isActive ? "Active" : "Inactive"}
          </Badge>
        }
      >
        {!canEdit && (
          <div className="my-3 flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <p>
              {isSuperAdmin
                ? "Email settings are branch-scoped. Super Admins have read-only access here."
                : "You need the “Edit Branch Financial Info” permission to modify branch email settings."}
            </p>
          </div>
        )}

        <SettingRow
          label="Enable Email Delivery"
          htmlFor="emailIsActive"
          description="Send automated notifications for this branch via background workers."
          controlWidth="auto"
        >
          <SettingToggle
            id="emailIsActive"
            checked={emailSettings.isActive}
            disabled={!editable}
            ariaLabel="Enable email delivery for this branch"
            onChange={(checked) => setEmailSettings((p) => ({ ...p, isActive: checked }))}
          />
        </SettingRow>

        <SettingRow label="Provider" description="Mail delivery service used for outbound transactional emails.">
          <StyledSelect
            value={emailSettings.provider}
            onChange={(v) => setEmailSettings((p) => ({ ...p, provider: v }))}
            disabled={!editable}
            placeholder="Select provider"
            options={[
              { value: "mailgun", label: "Mailgun", description: "US / EU REST API delivery" },
              { value: "smtp", label: "SMTP", description: "Gmail, Office 365, Amazon SES, or custom SMTP" },
              { value: "sendgrid", label: "SendGrid", description: "Twilio SendGrid v3 Web API" },
              { value: "resend", label: "Resend", description: "Modern transactional email API" },
              { value: "postmark", label: "Postmark", description: "High-deliverability transactional API" },
              { value: "brevo", label: "Brevo", description: "Brevo (Sendinblue) v3 REST API" },
            ]}
          />
        </SettingRow>

        <SettingRow label="From Email" htmlFor="emailFrom" description="Verified sender address shown to recipients (required when active).">
          <Input
            id="emailFrom"
            type="email"
            value={emailSettings.fromEmail}
            onChange={(e) => setEmailSettings((p) => ({ ...p, fromEmail: e.target.value }))}
            disabled={!editable}
            placeholder="noreply@yourdomain.com"
            className={inputClass}
          />
        </SettingRow>

        <SettingRow label="Reply-to Email" htmlFor="emailReplyTo" description="Optional address where member replies are routed.">
          <Input
            id="emailReplyTo"
            type="email"
            value={emailSettings.replyToEmail}
            onChange={(e) => setEmailSettings((p) => ({ ...p, replyToEmail: e.target.value }))}
            disabled={!editable}
            placeholder="support@yourdomain.com"
            className={inputClass}
          />
        </SettingRow>

        {emailSettings.provider === "mailgun" ? (
          <>
            <SettingRow
              label="Mailgun Region"
              description="Choose US (api.mailgun.net) or EU (api.eu.mailgun.net) to match your Mailgun domain."
              controlWidth="sm"
            >
              <StyledSelect
                value={emailSettings.mailgunRegion || "us"}
                onChange={(v) =>
                  setEmailSettings((p) => ({ ...p, mailgunRegion: v === "eu" ? "eu" : "us" }))
                }
                disabled={!editable}
                placeholder="Select region"
                options={[
                  { value: "us", label: "US (api.mailgun.net)" },
                  { value: "eu", label: "EU (api.eu.mailgun.net)" },
                ]}
              />
            </SettingRow>
            <SettingRow label="Mailgun Domain" htmlFor="emailDomain" description="Verified sending domain in Mailgun.">
              <Input
                id="emailDomain"
                value={emailSettings.domain}
                onChange={(e) => setEmailSettings((p) => ({ ...p, domain: e.target.value }))}
                disabled={!editable}
                placeholder="mg.yourdomain.com"
                className={inputClass}
              />
            </SettingRow>
            <SettingRow label="Mailgun API Key" htmlFor="emailApiKey" controlWidth="lg">
              <Input
                id="emailApiKey"
                type="password"
                value={emailSettings.apiKey}
                onChange={(e) => setEmailSettings((p) => ({ ...p, apiKey: e.target.value }))}
                disabled={!editable}
                placeholder={
                  emailSettings.hasApiKey
                    ? `Encrypted & saved (${emailSettings.apiKeyMasked || "••••"}) — leave blank to keep`
                    : "key-xxxxxxxx"
                }
                className={inputClass}
              />
            </SettingRow>
          </>
        ) : emailSettings.provider === "smtp" ? (
          <>
            <SettingRow label="SMTP Host" htmlFor="smtpHost" description="e.g. smtp.gmail.com, smtp.office365.com, email-smtp.us-east-1.amazonaws.com">
              <Input
                id="smtpHost"
                value={emailSettings.smtpHost}
                onChange={(e) => setEmailSettings((p) => ({ ...p, smtpHost: e.target.value }))}
                disabled={!editable}
                placeholder="smtp.example.com"
                className={inputClass}
              />
            </SettingRow>
            <SettingRow label="SMTP Port" htmlFor="smtpPort" description="587 (STARTTLS) or 465 (SSL/TLS)." controlWidth="sm">
              <Input
                id="smtpPort"
                type="number"
                value={emailSettings.smtpPort}
                onChange={(e) => setEmailSettings((p) => ({ ...p, smtpPort: e.target.value }))}
                disabled={!editable}
                placeholder="587"
                className={inputClass}
              />
            </SettingRow>
            <SettingRow label="SMTP Username" htmlFor="smtpUsername" description="Required when SMTP delivery is active.">
              <Input
                id="smtpUsername"
                value={emailSettings.smtpUsername}
                onChange={(e) => setEmailSettings((p) => ({ ...p, smtpUsername: e.target.value }))}
                disabled={!editable}
                placeholder="user@yourdomain.com"
                className={inputClass}
              />
            </SettingRow>
            <SettingRow
              label="SMTP Password / App Password"
              htmlFor="smtpPassword"
              description="Required when active. Spaces in Gmail App Passwords are stripped automatically."
              controlWidth="lg"
            >
              <Input
                id="smtpPassword"
                type="password"
                value={emailSettings.smtpPassword}
                onChange={(e) => setEmailSettings((p) => ({ ...p, smtpPassword: e.target.value }))}
                disabled={!editable}
                placeholder={
                  emailSettings.hasSmtpPassword
                    ? "Encrypted & saved — leave blank to keep"
                    : "Enter SMTP password or app password"
                }
                className={inputClass}
              />
            </SettingRow>
          </>
        ) : (
          <SettingRow
            label={apiProviderMeta?.keyLabel || "Provider API Key"}
            htmlFor="emailApiKey"
            description={apiProviderMeta?.hint || "API key required when email delivery is active."}
            controlWidth="lg"
          >
            <Input
              id="emailApiKey"
              type="password"
              value={emailSettings.apiKey}
              onChange={(e) => setEmailSettings((p) => ({ ...p, apiKey: e.target.value }))}
              disabled={!editable}
              placeholder={
                emailSettings.hasApiKey
                  ? `Encrypted & saved (${emailSettings.apiKeyMasked || "••••"}) — leave blank to keep`
                  : apiProviderMeta?.placeholder || "Enter API key"
              }
              className={inputClass}
            />
          </SettingRow>
        )}
      </SettingsSection>

      {/* Live Connection Verification & Test Email */}
      <SettingsSection
        title="Verify & Send Test Email"
        description="Runs a direct synchronous connection check and sends a test message so credential errors surface immediately."
      >
        <SettingRow
          label="Test Recipient Email"
          htmlFor="emailTestRecipient"
          description={
            testDisabledReason || "Leave blank to send to your signed-in staff email address."
          }
          controlWidth="lg"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="emailTestRecipient"
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              disabled={!canEdit || isEditing || !emailSettings.isActive || isSendingTest}
              placeholder="you@yourdomain.com (optional)"
              className={inputClass}
            />
            <Button
              type="button"
              size="sm"
              disabled={!canSendTestNow}
              onClick={() => void handleTestClick()}
              className="h-10 shrink-0 bg-brand px-4 text-xs font-medium text-brand-foreground hover:bg-brand-700 cursor-pointer"
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {isSendingTest ? "Verifying & sending…" : "Send test email"}
            </Button>
          </div>
        </SettingRow>
        <SettingRow
          label="Delivery History"
          description="Inspect sent, failed, and skipped outbound messages with filters and Excel/PDF exports."
          controlWidth="auto"
        >
          <Button variant="outline" size="sm" asChild className="h-9 text-xs">
            <Link href="/reports/channels">
              Open Channel Logs Report
              <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Automated Email Triggers"
        description="Transactional templates dispatched automatically when email delivery is enabled."
      >
        <div className="py-4 grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { label: "Member welcome & KYC updates", desc: "Onboarding invite, KYC approvals & rejections" },
            { label: "Loan lifecycle & repayments", desc: "Approvals, disbursements, schedules & receipts" },
            { label: "Invoices & fee receipts", desc: "New invoices, overdue reminders & payments" },
            { label: "Savings & share transactions", desc: "Deposits, withdrawals & share purchases" },
            { label: "Opening balance confirmations", desc: "Migrated savings and loan balance summaries" },
            { label: "Investment monthly reports", desc: "Monthly investment performance updates" },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-2.5 py-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </SettingsSection>
    </div>
  )
}

export interface SmsSettingsForm {
  provider: "africastalking" | "egosms" | "twilio" | "infobip" | "termii" | "custom"
  environment: "sandbox" | "production"
  senderId: string
  username: string
  apiKey: string
  apiBaseUrl: string
  defaultCountryCode: string
  triggers: {
    loanApproved: boolean
    paymentReceipt: boolean
    overdueReminder: boolean
    savingsDeposit: boolean
    otpVerification: boolean
  }
  isActive: boolean
  hasApiKey: boolean
  apiKeyMasked: string | null
}

export const DEFAULT_SMS_SETTINGS_FORM: SmsSettingsForm = {
  provider: "africastalking",
  environment: "sandbox",
  senderId: "",
  username: "",
  apiKey: "",
  apiBaseUrl: "",
  defaultCountryCode: "+256",
  triggers: {
    loanApproved: true,
    paymentReceipt: true,
    overdueReminder: true,
    savingsDeposit: false,
    otpVerification: true,
  },
  isActive: false,
  hasApiKey: false,
  apiKeyMasked: null,
}

interface SmsChannelSectionProps {
  smsSettings: SmsSettingsForm
  setSmsSettings: React.Dispatch<React.SetStateAction<SmsSettingsForm>>
  canEdit: boolean
  isSuperAdmin?: boolean
  isEditing: boolean
  isSendingTest: boolean
  onSendTest: (params: { to?: string; message?: string }) => Promise<void> | void
  inputClass: string
}

const SMS_PROVIDER_META: Record<
  SmsSettingsForm["provider"],
  {
    label: string
    showEnvironment?: boolean
    usernameLabel?: string
    usernamePlaceholder?: string
    keyLabel: string
    keyPlaceholder: string
    senderLabel: string
    senderPlaceholder: string
    senderDescription: string
    senderMaxLength?: number
    baseUrlLabel?: string
    baseUrlPlaceholder?: string
    hint: string
  }
> = {
  africastalking: {
    label: "Africa's Talking",
    showEnvironment: true,
    usernameLabel: "Africa's Talking Username",
    usernamePlaceholder: "sandbox or your live app username",
    keyLabel: "Africa's Talking API Key",
    keyPlaceholder: "atsk_xxxxxxxxxxxxxxxx",
    senderLabel: "Sender ID / Short Code (Optional)",
    senderPlaceholder: "e.g. MYSACCO",
    senderDescription: "Carrier-approved alphanumeric Sender ID (max 11 chars) or short code.",
    senderMaxLength: 11,
    hint: "Use username “sandbox” in Sandbox mode, or your live app username in Production.",
  },
  egosms: {
    label: "EgoSMS",
    showEnvironment: true,
    usernameLabel: "EgoSMS Username",
    usernamePlaceholder: "Your EgoSMS account username",
    keyLabel: "EgoSMS Password / API Key",
    keyPlaceholder: "Account password or API key",
    senderLabel: "Approved Sender ID",
    senderPlaceholder: "e.g. MYSACCO",
    senderDescription: "Approved Uganda telecom Sender ID (max 11 chars).",
    senderMaxLength: 11,
    baseUrlLabel: "API Endpoint (Optional)",
    baseUrlPlaceholder: "https://www.egosms.co/api/v1/json/",
    hint: "Uganda bulk & transactional SMS gateway with MTN / Airtel delivery.",
  },
  twilio: {
    label: "Twilio SMS",
    usernameLabel: "Twilio Account SID",
    usernamePlaceholder: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    keyLabel: "Twilio Auth Token",
    keyPlaceholder: "Twilio Auth Token",
    senderLabel: "Twilio From Number / Sender ID",
    senderPlaceholder: "+14155551234 or MYSACCO",
    senderDescription: "E.164 Twilio phone number or alphanumeric Sender ID.",
    hint: "Global programmable SMS via Twilio Messages REST API.",
  },
  infobip: {
    label: "Infobip",
    keyLabel: "Infobip API Key",
    keyPlaceholder: "Infobip API key",
    senderLabel: "Sender ID (Optional)",
    senderPlaceholder: "e.g. InfoSMS or MYSACCO",
    senderDescription: "Registered alphanumeric sender or numeric long code.",
    baseUrlLabel: "Infobip Base URL",
    baseUrlPlaceholder: "https://xxxxx.api.infobip.com",
    hint: "Find your personalized Base URL and API Key in the Infobip portal.",
  },
  termii: {
    label: "Termii",
    keyLabel: "Termii API Key",
    keyPlaceholder: "TLxxxxxxxxxxxxxxxx",
    senderLabel: "Approved Sender ID",
    senderPlaceholder: "e.g. MYSACCO",
    senderDescription: "Alphanumeric Sender ID registered in your Termii dashboard (max 11 chars).",
    senderMaxLength: 11,
    baseUrlLabel: "API Endpoint (Optional)",
    baseUrlPlaceholder: "https://api.ng.termii.com/api/sms/send",
    hint: "Pan-African transactional SMS & OTP delivery API.",
  },
  custom: {
    label: "Custom HTTP / REST Gateway",
    showEnvironment: true,
    usernameLabel: "Account / Client ID (Optional)",
    usernamePlaceholder: "Optional gateway username",
    keyLabel: "Bearer Token / API Key (Optional)",
    keyPlaceholder: "Sent as Authorization: Bearer <token>",
    senderLabel: "Sender ID (Optional)",
    senderPlaceholder: "e.g. MYSACCO",
    senderDescription: "Passed as `from` in the JSON payload.",
    baseUrlLabel: "Gateway POST Endpoint URL",
    baseUrlPlaceholder: "https://api.your-sms-provider.com/v1/send",
    hint: "Posts standardized JSON ({ to, from, message, username, environment }) to your endpoint.",
  },
}

export function SmsChannelSection({
  smsSettings,
  setSmsSettings,
  canEdit,
  isSuperAdmin = false,
  isEditing,
  isSendingTest,
  onSendTest,
  inputClass,
}: SmsChannelSectionProps) {
  const editable = canEdit && isEditing
  const [origin, setOrigin] = useState("https://your-domain.com")
  const [copied, setCopied] = useState(false)
  const [testRecipient, setTestRecipient] = useState("")
  const [testMessage, setTestMessage] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin)
  }, [])

  const meta = SMS_PROVIDER_META[smsSettings.provider] || SMS_PROVIDER_META.africastalking
  const dlrWebhookUrl = `${origin}/api/webhooks/sms`
  const smsStats = countSmsSegments(
    testMessage || "Test SMS message from your branch gateway.",
  )

  const canSendTestNow = canEdit && !isEditing && smsSettings.isActive && !isSendingTest
  const testDisabledReason = !canEdit
    ? isSuperAdmin
      ? "Switch to a branch admin role to test branch SMS delivery."
      : "Missing edit_branch_financial_info permission."
    : isEditing
      ? "Save or cancel your pending changes before sending a test SMS."
      : !smsSettings.isActive
        ? "Enable and save SMS delivery first to send a live test SMS."
        : null

  return (
    <div className="space-y-10">
      <SettingsSection
        title="SMS Gateway"
        description="Configure bulk and transactional SMS alerts for loan reminders, receipts, and OTP verification. Credentials are encrypted with AES-256-GCM at rest."
        action={
          <Badge
            variant="outline"
            className={
              smsSettings.isActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
                : "border-border bg-muted/60 text-[11px] text-muted-foreground"
            }
          >
            {smsSettings.isActive ? "Active" : "Inactive"}
          </Badge>
        }
      >
        {!canEdit && (
          <div className="my-3 flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <p>
              {isSuperAdmin
                ? "SMS settings are branch-scoped. Super Admins have read-only access here."
                : "You need the “Edit Branch Financial Info” permission to modify branch SMS settings."}
            </p>
          </div>
        )}

        <SettingRow
          label="Enable SMS Notifications"
          htmlFor="smsEnabled"
          description="Dispatch automated SMS messages to member phone numbers for this branch."
          controlWidth="auto"
        >
          <SettingToggle
            id="smsEnabled"
            checked={smsSettings.isActive}
            disabled={!editable}
            ariaLabel="Enable SMS Notifications"
            onChange={(checked) => setSmsSettings((p) => ({ ...p, isActive: checked }))}
          />
        </SettingRow>

        <SettingRow label="SMS Provider" description={meta.hint}>
          <StyledSelect
            value={smsSettings.provider}
            onChange={(v) =>
              setSmsSettings((p) => ({
                ...p,
                provider: v as SmsSettingsForm["provider"],
              }))
            }
            placeholder="Select SMS provider"
            disabled={!editable}
            options={[
              { value: "africastalking", label: "Africa's Talking", description: "East & Pan-African SMS API" },
              { value: "egosms", label: "EgoSMS", description: "Uganda bulk & transactional SMS" },
              { value: "twilio", label: "Twilio SMS", description: "Global programmable messaging" },
              { value: "infobip", label: "Infobip", description: "Enterprise omnichannel SMS" },
              { value: "termii", label: "Termii", description: "Pan-African transactional & OTP SMS" },
              { value: "custom", label: "Custom HTTP / REST API", description: "Connect any external SMS endpoint" },
            ]}
          />
        </SettingRow>

        {meta.showEnvironment && (
          <SettingRow label="Environment" controlWidth="sm">
            <StyledSelect
              value={smsSettings.environment}
              onChange={(v) =>
                setSmsSettings((p) => ({
                  ...p,
                  environment: v === "production" ? "production" : "sandbox",
                }))
              }
              placeholder="Select environment"
              disabled={!editable}
              options={[
                { value: "sandbox", label: "Sandbox" },
                { value: "production", label: "Production (Live)" },
              ]}
            />
          </SettingRow>
        )}

        <SettingRow
          label={meta.senderLabel}
          htmlFor="smsSenderId"
          description={meta.senderDescription}
          controlWidth="sm"
        >
          <Input
            id="smsSenderId"
            maxLength={meta.senderMaxLength}
            value={smsSettings.senderId}
            onChange={(e) => setSmsSettings((p) => ({ ...p, senderId: e.target.value }))}
            disabled={!editable}
            placeholder={meta.senderPlaceholder}
            className={inputClass}
          />
        </SettingRow>

        {meta.usernameLabel && (
          <SettingRow label={meta.usernameLabel} htmlFor="smsUsername">
            <Input
              id="smsUsername"
              value={smsSettings.username}
              onChange={(e) => setSmsSettings((p) => ({ ...p, username: e.target.value }))}
              disabled={!editable}
              placeholder={meta.usernamePlaceholder}
              className={inputClass}
            />
          </SettingRow>
        )}

        <SettingRow
          label={meta.keyLabel}
          htmlFor="smsApiKey"
          description={
            smsSettings.hasApiKey
              ? `Encrypted credential saved (${smsSettings.apiKeyMasked || "••••••••"}). Leave blank to keep current.`
              : "Stored encrypted with AES-256-GCM."
          }
          controlWidth="lg"
        >
          <Input
            id="smsApiKey"
            type="password"
            value={smsSettings.apiKey}
            onChange={(e) => setSmsSettings((p) => ({ ...p, apiKey: e.target.value }))}
            disabled={!editable}
            placeholder={
              smsSettings.hasApiKey ? "Leave blank to keep saved credential" : meta.keyPlaceholder
            }
            className={inputClass}
          />
        </SettingRow>

        {meta.baseUrlLabel && (
          <SettingRow label={meta.baseUrlLabel} htmlFor="smsApiBaseUrl" controlWidth="lg">
            <Input
              id="smsApiBaseUrl"
              value={smsSettings.apiBaseUrl}
              onChange={(e) => setSmsSettings((p) => ({ ...p, apiBaseUrl: e.target.value }))}
              disabled={!editable}
              placeholder={meta.baseUrlPlaceholder}
              className={inputClass}
            />
          </SettingRow>
        )}

        <SettingRow
          label="Default Country Code"
          htmlFor="smsCountryCode"
          description="Used to normalize local member phone numbers (e.g. 0772… → +256772…)."
          controlWidth="sm"
        >
          <Input
            id="smsCountryCode"
            value={smsSettings.defaultCountryCode}
            onChange={(e) => setSmsSettings((p) => ({ ...p, defaultCountryCode: e.target.value }))}
            disabled={!editable}
            placeholder="+256"
            className={inputClass}
          />
        </SettingRow>

        <SettingRow
          label="Delivery Report (DLR) Webhook URL"
          description="Register this callback URL in Africa's Talking, Twilio, or Infobip to receive live delivered/failed receipts in Channel Logs."
          controlWidth="lg"
        >
          <div className="flex items-center gap-2">
            <Input readOnly value={dlrWebhookUrl} className={`${inputClass} font-mono text-xs`} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(dlrWebhookUrl).catch(() => {})
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
              className="h-10 shrink-0 px-3 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </SettingRow>

        <SettingRow
          label="Test SMS Delivery"
          htmlFor="smsTestRecipient"
          description={
            testDisabledReason ||
            `${smsStats.length} chars · ${smsStats.segments} ${smsStats.encoding} segment(s). Leave phone blank to use your staff number.`
          }
          controlWidth="lg"
        >
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                id="smsTestRecipient"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                disabled={!canSendTestNow}
                placeholder="+256772123456 (optional)"
                className={inputClass}
              />
              <Button
                type="button"
                size="sm"
                disabled={!canSendTestNow}
                onClick={() =>
                  void onSendTest({
                    to: testRecipient.trim() || undefined,
                    message: testMessage.trim() || undefined,
                  })
                }
                className="h-10 shrink-0 bg-brand px-4 text-xs font-medium text-brand-foreground hover:bg-brand-700 cursor-pointer"
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {isSendingTest ? "Sending…" : "Send test SMS"}
              </Button>
            </div>
            <Input
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              disabled={!canSendTestNow}
              placeholder="Optional custom test message (defaults to standard test text)"
              className={inputClass}
            />
          </div>
        </SettingRow>

        <SettingRow
          label="Delivery History"
          description="Inspect sent, delivered, failed, and skipped SMS logs with segment stats and exports."
          controlWidth="auto"
        >
          <Button variant="outline" size="sm" asChild className="h-9 text-xs">
            <Link href="/reports/channels">
              Open Channel Logs Report
              <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Notify Members via SMS When…"
        description="Choose which events dispatch outbound SMS notifications for this branch."
      >
        <div className="py-4 space-y-1">
          <SettingCheckbox
            id="sms_trig_loan"
            checked={smsSettings.triggers.loanApproved}
            disabled={!editable}
            label="Loan approved or disbursed"
            description="Send loan amount, first due date, and repayment reference."
            onChange={(checked) =>
              setSmsSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, loanApproved: checked },
              }))
            }
          />
          <SettingCheckbox
            id="sms_trig_receipt"
            checked={smsSettings.triggers.paymentReceipt}
            disabled={!editable}
            label="Payment or repayment received"
            description="Instant receipt confirmation with updated balance."
            onChange={(checked) =>
              setSmsSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, paymentReceipt: checked },
              }))
            }
          />
          <SettingCheckbox
            id="sms_trig_overdue"
            checked={smsSettings.triggers.overdueReminder}
            disabled={!editable}
            label="Upcoming & overdue repayment reminders"
            description="Automated nudges before and after due dates."
            onChange={(checked) =>
              setSmsSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, overdueReminder: checked },
              }))
            }
          />
          <SettingCheckbox
            id="sms_trig_savings"
            checked={smsSettings.triggers.savingsDeposit}
            disabled={!editable}
            label="Savings deposit or withdrawal posted"
            description="Notify members whenever savings balances change."
            onChange={(checked) =>
              setSmsSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, savingsDeposit: checked },
              }))
            }
          />
          <SettingCheckbox
            id="sms_trig_otp"
            checked={smsSettings.triggers.otpVerification}
            disabled={!editable}
            label="Client portal OTP & security alerts"
            description="One-time passcodes for login and sensitive actions."
            onChange={(checked) =>
              setSmsSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, otpVerification: checked },
              }))
            }
          />
        </div>
      </SettingsSection>
    </div>
  )
}

export interface WhatsAppSettingsForm {
  mode: "own_waba" | "service_api"
  provider: "meta_cloud" | "twilio" | "infobip" | "360dialog" | "africastalking" | "custom_http"
  phoneNumberId: string
  wabaId: string
  apiVersion: string
  accessToken: string
  appSecret: string
  webhookVerifyToken: string
  accountSid: string
  apiKey: string
  senderNumber: string
  apiBaseUrl: string
  defaultLanguage: string
  defaultCountryCode: string
  templateMap: {
    testMessage: string
    welcomeOnboarding: string
    loanApproved: string
    paymentReceipt: string
    arrearsReminder: string
  }
  triggers: {
    welcomeOnboarding: boolean
    loanSchedulePdf: boolean
    paymentReceipts: boolean
    arrearsReminders: boolean
    twoWaySupportBot: boolean
  }
  isActive: boolean
  hasAccessToken: boolean
  accessTokenMasked: string | null
  hasAppSecret: boolean
  hasApiKey: boolean
  apiKeyMasked: string | null
}

export const DEFAULT_WHATSAPP_SETTINGS_FORM: WhatsAppSettingsForm = {
  mode: "own_waba",
  provider: "meta_cloud",
  phoneNumberId: "",
  wabaId: "",
  apiVersion: "v21.0",
  accessToken: "",
  appSecret: "",
  webhookVerifyToken: "",
  accountSid: "",
  apiKey: "",
  senderNumber: "",
  apiBaseUrl: "",
  defaultLanguage: "en_US",
  defaultCountryCode: "+256",
  templateMap: {
    testMessage: "hello_world",
    welcomeOnboarding: "member_welcome",
    loanApproved: "loan_approved_notice",
    paymentReceipt: "payment_receipt",
    arrearsReminder: "loan_arrears_reminder",
  },
  triggers: {
    welcomeOnboarding: true,
    loanSchedulePdf: true,
    paymentReceipts: true,
    arrearsReminders: true,
    twoWaySupportBot: false,
  },
  isActive: false,
  hasAccessToken: false,
  accessTokenMasked: null,
  hasAppSecret: false,
  hasApiKey: false,
  apiKeyMasked: null,
}

interface WhatsappChannelSectionProps {
  whatsappSettings: WhatsAppSettingsForm
  setWhatsappSettings: React.Dispatch<React.SetStateAction<WhatsAppSettingsForm>>
  canEdit: boolean
  isSuperAdmin?: boolean
  isEditing: boolean
  isSendingTest: boolean
  onSendTest: (params: { to?: string; kind?: "template" | "text" }) => Promise<void> | void
  inputClass: string
}

const SERVICE_PROVIDER_META: Record<
  Exclude<WhatsAppSettingsForm["provider"], "meta_cloud">,
  {
    label: string
    accountLabel?: string
    accountPlaceholder?: string
    keyLabel: string
    keyPlaceholder: string
    senderLabel?: string
    senderPlaceholder?: string
    baseUrlLabel?: string
    baseUrlPlaceholder?: string
    hint: string
  }
> = {
  twilio: {
    label: "Twilio for WhatsApp",
    accountLabel: "Twilio Account SID",
    accountPlaceholder: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    keyLabel: "Twilio Auth Token",
    keyPlaceholder: "Auth token from Twilio Console",
    senderLabel: "WhatsApp Sender Number",
    senderPlaceholder: "whatsapp:+14155238886 or +256...",
    hint: "Supports free-form session messages and Twilio Content Template SIDs (HX...).",
  },
  infobip: {
    label: "Infobip WhatsApp",
    keyLabel: "Infobip API Key",
    keyPlaceholder: "Infobip API key",
    senderLabel: "Registered WhatsApp Sender",
    senderPlaceholder: "e.g. 447860099299",
    baseUrlLabel: "Infobip Base URL",
    baseUrlPlaceholder: "https://xxxxx.api.infobip.com",
    hint: "Find your personalized Base URL and API Key in the Infobip portal.",
  },
  "360dialog": {
    label: "360dialog",
    keyLabel: "D360-API-KEY",
    keyPlaceholder: "360dialog channel API key",
    baseUrlLabel: "API Base URL (Optional)",
    baseUrlPlaceholder: "https://waba-v2.360dialog.io",
    hint: "Dedicated WhatsApp BSP using Meta Cloud-compatible templates and payloads.",
  },
  africastalking: {
    label: "Africa's Talking WhatsApp",
    accountLabel: "Africa's Talking Username",
    accountPlaceholder: "sandbox or your live app username",
    keyLabel: "Africa's Talking API Key",
    keyPlaceholder: "atsk_xxxxxxxxxxxxxxxx",
    senderLabel: "WhatsApp Business Number",
    senderPlaceholder: "+256700000000",
    baseUrlLabel: "Endpoint URL (Optional)",
    baseUrlPlaceholder: "https://chat.africastalking.com/whatsapp/message/send",
    hint: "Unified East African messaging API alongside Africa's Talking SMS.",
  },
  custom_http: {
    label: "Custom HTTP / REST Gateway",
    accountLabel: "Account / Client ID (Optional)",
    accountPlaceholder: "Optional gateway account ID",
    keyLabel: "Bearer Token / API Key (Optional)",
    keyPlaceholder: "Sent as Authorization: Bearer <token>",
    senderLabel: "Sender Number / ID (Optional)",
    senderPlaceholder: "+256700000000",
    baseUrlLabel: "Gateway POST Endpoint URL",
    baseUrlPlaceholder: "https://api.your-provider.com/v1/whatsapp/send",
    hint: "Posts standardized JSON ({ to, from, kind, templateName, bodyParams, textBody }) to your gateway.",
  },
}

export function WhatsappChannelSection({
  whatsappSettings,
  setWhatsappSettings,
  canEdit,
  isSuperAdmin = false,
  isEditing,
  isSendingTest,
  onSendTest,
  inputClass,
}: WhatsappChannelSectionProps) {
  const { toast } = useToast()
  const editable = canEdit && isEditing
  const [origin, setOrigin] = useState("https://your-domain.com")
  const [copied, setCopied] = useState(false)
  const [testRecipient, setTestRecipient] = useState("")
  const [testKind, setTestKind] = useState<"template" | "text">("template")
  const [syncingTemplates, setSyncingTemplates] = useState(false)
  const [metaTemplates, setMetaTemplates] = useState<
    Array<{ id: string; name: string; status: string; category: string; language: string }>
  >([])

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin)
  }, [])

  const webhookUrl = `${origin}/api/webhooks/whatsapp`
  const isOwnWaba = whatsappSettings.mode === "own_waba" || whatsappSettings.provider === "meta_cloud"
  const serviceMeta =
    whatsappSettings.provider !== "meta_cloud"
      ? SERVICE_PROVIDER_META[whatsappSettings.provider]
      : null

  const canSendTestNow = canEdit && !isEditing && whatsappSettings.isActive && !isSendingTest
  const testDisabledReason = !canEdit
    ? isSuperAdmin
      ? "Switch to a branch admin role to test branch WhatsApp delivery."
      : "Missing edit_branch_financial_info permission."
    : isEditing
      ? "Save or cancel your pending changes before sending a test message."
      : !whatsappSettings.isActive
        ? "Enable and save WhatsApp delivery first to send a live test message."
        : null

  const handleModeSwitch = (nextMode: "own_waba" | "service_api") => {
    if (!editable) return
    setWhatsappSettings((prev) => ({
      ...prev,
      mode: nextMode,
      provider:
        nextMode === "own_waba"
          ? "meta_cloud"
          : prev.provider === "meta_cloud"
            ? "twilio"
            : prev.provider,
    }))
  }

  const handleSyncMetaTemplates = async () => {
    setSyncingTemplates(true)
    try {
      const res = await fetch("/api/institution/whatsapp-settings/templates", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Could not fetch Meta templates")
      const list = Array.isArray(data?.templates) ? data.templates : []
      setMetaTemplates(list)
      toast({
        title: "Templates synced",
        description: `Loaded ${list.length} template(s) from Meta WABA.`,
        variant: "success",
      })
    } catch (e: unknown) {
      toast({
        title: "Template sync failed",
        description: e instanceof Error ? e.message : "Could not load Meta templates.",
        variant: "destructive",
      })
    } finally {
      setSyncingTemplates(false)
    }
  }

  return (
    <div className="space-y-10">
      <SettingsSection
        title="WhatsApp Business Channel"
        description="Connect your own WhatsApp Business Account (Meta Cloud API) or a managed Service API / BSP. All secrets are encrypted with AES-256-GCM at rest."
        action={
          <Badge
            variant="outline"
            className={
              whatsappSettings.isActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-300"
                : "border-border bg-muted/60 text-[11px] text-muted-foreground"
            }
          >
            {whatsappSettings.isActive ? "Active" : "Inactive"}
          </Badge>
        }
      >
        {!canEdit && (
          <div className="my-3 flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <p>
              {isSuperAdmin
                ? "WhatsApp settings are branch-scoped. Super Admins have read-only access here."
                : "You need the “Edit Branch Financial Info” permission to modify branch WhatsApp settings."}
            </p>
          </div>
        )}

        <SettingRow
          label="Enable WhatsApp Messaging"
          htmlFor="waEnabled"
          description="Allow automated template notifications, receipts, and delivery tracking for this branch."
          controlWidth="auto"
        >
          <SettingToggle
            id="waEnabled"
            checked={whatsappSettings.isActive}
            disabled={!editable}
            ariaLabel="Enable WhatsApp Messaging"
            onChange={(checked) => setWhatsappSettings((p) => ({ ...p, isActive: checked }))}
          />
        </SettingRow>

        <SettingRow
          label="Connection Mode"
          description="Choose direct Meta Cloud API (Own WABA) or a third-party Service API / BSP."
          controlWidth="lg"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={!editable}
              onClick={() => handleModeSwitch("own_waba")}
              className={`rounded-lg border p-3 text-left transition-all ${
                isOwnWaba
                  ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                  : "border-border bg-card hover:border-brand/40"
              } ${!editable ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
            >
              <p className="text-sm font-semibold text-foreground">Own WABA (Meta Cloud)</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Direct Meta Graph API · raw Meta rates, native PDF media upload & template sync.
              </p>
            </button>

            <button
              type="button"
              disabled={!editable}
              onClick={() => handleModeSwitch("service_api")}
              className={`rounded-lg border p-3 text-left transition-all ${
                !isOwnWaba
                  ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                  : "border-border bg-card hover:border-brand/40"
              } ${!editable ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
            >
              <p className="text-sm font-semibold text-foreground">Service API / BSP</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Twilio, Infobip, 360dialog, Africa&apos;s Talking, or custom HTTP gateway.
              </p>
            </button>
          </div>
        </SettingRow>

        {isOwnWaba ? (
          <>
            <SettingRow
              label="Phone Number ID"
              htmlFor="waPhoneNumberId"
              description="Found in Meta App Dashboard → WhatsApp → API Setup."
            >
              <Input
                id="waPhoneNumberId"
                value={whatsappSettings.phoneNumberId}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, phoneNumberId: e.target.value }))}
                disabled={!editable}
                placeholder="e.g. 104291847291038"
                className={inputClass}
              />
            </SettingRow>

            <SettingRow
              label="WhatsApp Business Account ID (WABA)"
              htmlFor="waWabaId"
              description="Used to sync and inspect approved message templates directly from Meta."
            >
              <Input
                id="waWabaId"
                value={whatsappSettings.wabaId}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, wabaId: e.target.value }))}
                disabled={!editable}
                placeholder="e.g. 204819204819204"
                className={inputClass}
              />
            </SettingRow>

            <SettingRow
              label="Graph API Version"
              htmlFor="waApiVersion"
              description="Meta Graph API version (default v21.0)."
              controlWidth="sm"
            >
              <Input
                id="waApiVersion"
                value={whatsappSettings.apiVersion}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, apiVersion: e.target.value }))}
                disabled={!editable}
                placeholder="v21.0"
                className={inputClass}
              />
            </SettingRow>

            <SettingRow
              label="Permanent Access Token"
              htmlFor="waAccessToken"
              description={
                whatsappSettings.hasAccessToken
                  ? `Encrypted token saved (${whatsappSettings.accessTokenMasked || "••••••••"}). Leave blank to keep current.`
                  : "System User permanent token with whatsapp_business_messaging permission."
              }
              controlWidth="lg"
            >
              <Input
                id="waAccessToken"
                type="password"
                value={whatsappSettings.accessToken}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, accessToken: e.target.value }))}
                disabled={!editable}
                placeholder={
                  whatsappSettings.hasAccessToken ? "Leave blank to keep saved token" : "EAAG..."
                }
                className={inputClass}
              />
            </SettingRow>

            <SettingRow
              label="Meta App Secret (Optional)"
              htmlFor="waAppSecret"
              description={
                whatsappSettings.hasAppSecret
                  ? "Encrypted secret saved. Used to verify X-Hub-Signature-256 on incoming webhooks."
                  : "Recommended for cryptographic verification of Meta webhook callbacks."
              }
            >
              <Input
                id="waAppSecret"
                type="password"
                value={whatsappSettings.appSecret}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, appSecret: e.target.value }))}
                disabled={!editable}
                placeholder={
                  whatsappSettings.hasAppSecret ? "Leave blank to keep saved secret" : "Meta App Secret"
                }
                className={inputClass}
              />
            </SettingRow>

            <SettingRow
              label="Webhook Verify Token"
              htmlFor="waVerifyToken"
              description="Custom secret string matched during Meta's webhook verification handshake."
            >
              <Input
                id="waVerifyToken"
                value={whatsappSettings.webhookVerifyToken}
                onChange={(e) =>
                  setWhatsappSettings((p) => ({ ...p, webhookVerifyToken: e.target.value }))
                }
                disabled={!editable}
                placeholder="e.g. my-branch-wa-verify-token"
                className={inputClass}
              />
            </SettingRow>
          </>
        ) : (
          <>
            <SettingRow
              label="Service API Provider"
              description={serviceMeta?.hint || "Select your WhatsApp Business Solution Provider."}
            >
              <StyledSelect
                value={whatsappSettings.provider === "meta_cloud" ? "twilio" : whatsappSettings.provider}
                onChange={(v) =>
                  setWhatsappSettings((p) => ({
                    ...p,
                    mode: "service_api",
                    provider: v as WhatsAppSettingsForm["provider"],
                  }))
                }
                placeholder="Select WhatsApp provider"
                disabled={!editable}
                options={[
                  { value: "twilio", label: "Twilio for WhatsApp", description: "Twilio Messages & Content Templates" },
                  { value: "infobip", label: "Infobip WhatsApp", description: "Enterprise omnichannel messaging API" },
                  { value: "360dialog", label: "360dialog", description: "Dedicated WhatsApp BSP (Cloud-compatible)" },
                  { value: "africastalking", label: "Africa's Talking", description: "East & Pan-African WhatsApp API" },
                  { value: "custom_http", label: "Custom HTTP / REST API", description: "Connect any external WhatsApp gateway" },
                ]}
              />
            </SettingRow>

            {serviceMeta?.accountLabel && (
              <SettingRow label={serviceMeta.accountLabel} htmlFor="waAccountSid">
                <Input
                  id="waAccountSid"
                  value={whatsappSettings.accountSid}
                  onChange={(e) => setWhatsappSettings((p) => ({ ...p, accountSid: e.target.value }))}
                  disabled={!editable}
                  placeholder={serviceMeta.accountPlaceholder}
                  className={inputClass}
                />
              </SettingRow>
            )}

            <SettingRow
              label={serviceMeta?.keyLabel || "API Key / Auth Token"}
              htmlFor="waServiceApiKey"
              description={
                whatsappSettings.hasApiKey
                  ? `Encrypted credential saved (${whatsappSettings.apiKeyMasked || "••••••••"}). Leave blank to keep current.`
                  : "Stored encrypted with AES-256-GCM."
              }
              controlWidth="lg"
            >
              <Input
                id="waServiceApiKey"
                type="password"
                value={whatsappSettings.apiKey}
                onChange={(e) => setWhatsappSettings((p) => ({ ...p, apiKey: e.target.value }))}
                disabled={!editable}
                placeholder={
                  whatsappSettings.hasApiKey
                    ? "Leave blank to keep saved credential"
                    : serviceMeta?.keyPlaceholder || "API Key"
                }
                className={inputClass}
              />
            </SettingRow>

            {serviceMeta?.senderLabel && (
              <SettingRow label={serviceMeta.senderLabel} htmlFor="waSenderNumber">
                <Input
                  id="waSenderNumber"
                  value={whatsappSettings.senderNumber}
                  onChange={(e) => setWhatsappSettings((p) => ({ ...p, senderNumber: e.target.value }))}
                  disabled={!editable}
                  placeholder={serviceMeta.senderPlaceholder}
                  className={inputClass}
                />
              </SettingRow>
            )}

            {serviceMeta?.baseUrlLabel && (
              <SettingRow label={serviceMeta.baseUrlLabel} htmlFor="waApiBaseUrl" controlWidth="lg">
                <Input
                  id="waApiBaseUrl"
                  value={whatsappSettings.apiBaseUrl}
                  onChange={(e) => setWhatsappSettings((p) => ({ ...p, apiBaseUrl: e.target.value }))}
                  disabled={!editable}
                  placeholder={serviceMeta.baseUrlPlaceholder}
                  className={inputClass}
                />
              </SettingRow>
            )}
          </>
        )}

        <SettingRow
          label="Webhook Callback URL"
          description="Register this URL in Meta or your BSP to receive live delivered / read / failed receipts in Channel Logs."
          controlWidth="lg"
        >
          <div className="flex items-center gap-2">
            <Input readOnly value={webhookUrl} className={`${inputClass} font-mono text-xs`} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(webhookUrl).catch(() => {})
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }}
              className="h-10 shrink-0 px-3 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </SettingRow>

        <SettingRow
          label="Default Language & Country Code"
          description="Default template locale and E.164 country code used to normalize local member phone numbers."
          controlWidth="lg"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <StyledSelect
              value={whatsappSettings.defaultLanguage}
              onChange={(v) => setWhatsappSettings((p) => ({ ...p, defaultLanguage: v }))}
              placeholder="Select language"
              disabled={!editable}
              options={[
                { value: "en_US", label: "English (US)" },
                { value: "en_GB", label: "English (UK)" },
                { value: "en", label: "English (Generic)" },
                { value: "sw", label: "Swahili" },
                { value: "fr", label: "French" },
              ]}
            />
            <Input
              value={whatsappSettings.defaultCountryCode}
              onChange={(e) =>
                setWhatsappSettings((p) => ({ ...p, defaultCountryCode: e.target.value }))
              }
              disabled={!editable}
              placeholder="+256"
              className={inputClass}
            />
          </div>
        </SettingRow>

        <SettingRow
          label="Test WhatsApp Delivery"
          htmlFor="waTestRecipient"
          description={
            testDisabledReason ||
            "Send a live test message to verify credentials. Leave blank to use your staff phone number."
          }
          controlWidth="lg"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              id="waTestRecipient"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              disabled={!canSendTestNow}
              placeholder="+256772123456 (optional)"
              className={inputClass}
            />
            <div className="w-full sm:w-36 shrink-0">
              <StyledSelect
                value={testKind}
                onChange={(v) => setTestKind(v === "text" ? "text" : "template")}
                disabled={!canSendTestNow}
                placeholder="Type"
                options={[
                  { value: "template", label: "Template" },
                  { value: "text", label: "Text" },
                ]}
              />
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!canSendTestNow}
              onClick={() =>
                void onSendTest({
                  to: testRecipient.trim() || undefined,
                  kind: testKind,
                })
              }
              className="h-10 shrink-0 bg-brand px-4 text-xs font-medium text-brand-foreground hover:bg-brand-700 cursor-pointer"
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {isSendingTest ? "Sending…" : "Send test"}
            </Button>
          </div>
        </SettingRow>

        <SettingRow
          label="Delivery History"
          description="Inspect sent, delivered, read, and failed WhatsApp logs with filters and exports."
          controlWidth="auto"
        >
          <Button variant="outline" size="sm" asChild className="h-9 text-xs">
            <Link href="/reports/channels">
              Open Channel Logs Report
              <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Template Name Mapping"
        description="Map system events to approved WhatsApp template names (or Twilio Content SIDs)."
        action={
          isOwnWaba ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canEdit || isEditing || syncingTemplates}
              onClick={() => void handleSyncMetaTemplates()}
              className="h-8 text-xs cursor-pointer"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncingTemplates ? "animate-spin" : ""}`} />
              {syncingTemplates ? "Syncing…" : "Sync Meta Templates"}
            </Button>
          ) : undefined
        }
      >
        {metaTemplates.length > 0 && (
          <div className="my-3 rounded-lg border border-border bg-muted/30 p-3">
            <p className="mb-2 text-xs font-medium text-foreground">
              Available Meta WABA Templates ({metaTemplates.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {metaTemplates.map((t) => (
                <Badge
                  key={t.id || `${t.name}-${t.language}`}
                  variant="outline"
                  className="border-border bg-card font-mono text-[11px]"
                >
                  {t.name} · {t.language} ({t.status})
                </Badge>
              ))}
            </div>
          </div>
        )}

        <SettingRow label="Test Message Template" htmlFor="waTplTest">
          <Input
            id="waTplTest"
            value={whatsappSettings.templateMap.testMessage}
            onChange={(e) =>
              setWhatsappSettings((p) => ({
                ...p,
                templateMap: { ...p.templateMap, testMessage: e.target.value },
              }))
            }
            disabled={!editable}
            placeholder="hello_world"
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Member Welcome Template" htmlFor="waTplWelcome">
          <Input
            id="waTplWelcome"
            value={whatsappSettings.templateMap.welcomeOnboarding}
            onChange={(e) =>
              setWhatsappSettings((p) => ({
                ...p,
                templateMap: { ...p.templateMap, welcomeOnboarding: e.target.value },
              }))
            }
            disabled={!editable}
            placeholder="member_welcome"
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Loan Approved Template" htmlFor="waTplLoan">
          <Input
            id="waTplLoan"
            value={whatsappSettings.templateMap.loanApproved}
            onChange={(e) =>
              setWhatsappSettings((p) => ({
                ...p,
                templateMap: { ...p.templateMap, loanApproved: e.target.value },
              }))
            }
            disabled={!editable}
            placeholder="loan_approved_notice"
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Payment Receipt Template" htmlFor="waTplReceipt">
          <Input
            id="waTplReceipt"
            value={whatsappSettings.templateMap.paymentReceipt}
            onChange={(e) =>
              setWhatsappSettings((p) => ({
                ...p,
                templateMap: { ...p.templateMap, paymentReceipt: e.target.value },
              }))
            }
            disabled={!editable}
            placeholder="payment_receipt"
            className={inputClass}
          />
        </SettingRow>
        <SettingRow label="Arrears Reminder Template" htmlFor="waTplArrears">
          <Input
            id="waTplArrears"
            value={whatsappSettings.templateMap.arrearsReminder}
            onChange={(e) =>
              setWhatsappSettings((p) => ({
                ...p,
                templateMap: { ...p.templateMap, arrearsReminder: e.target.value },
              }))
            }
            disabled={!editable}
            placeholder="loan_arrears_reminder"
            className={inputClass}
          />
        </SettingRow>
      </SettingsSection>

      <SettingsSection
        title="Send WhatsApp Messages When…"
        description="Control which automated events dispatch WhatsApp notifications for this branch."
      >
        <div className="py-4 space-y-1">
          <SettingCheckbox
            id="wa_trig_welcome"
            checked={whatsappSettings.triggers.welcomeOnboarding}
            disabled={!editable}
            label="Member welcome & account activation"
            description="Send welcome template with member number and portal link."
            onChange={(checked) =>
              setWhatsappSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, welcomeOnboarding: checked },
              }))
            }
          />
          <SettingCheckbox
            id="wa_trig_schedule"
            checked={whatsappSettings.triggers.loanSchedulePdf}
            disabled={!editable}
            label="Loan approval & repayment schedule PDF"
            description="Attach generated PDF schedule when a loan is disbursed."
            onChange={(checked) =>
              setWhatsappSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, loanSchedulePdf: checked },
              }))
            }
          />
          <SettingCheckbox
            id="wa_trig_receipt"
            checked={whatsappSettings.triggers.paymentReceipts}
            disabled={!editable}
            label="Payment & savings deposit receipts"
            description="Send formatted transaction receipts immediately upon payment."
            onChange={(checked) =>
              setWhatsappSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, paymentReceipts: checked },
              }))
            }
          />
          <SettingCheckbox
            id="wa_trig_arrears"
            checked={whatsappSettings.triggers.arrearsReminders}
            disabled={!editable}
            label="Due date & arrears follow-up reminders"
            description="Remind members before installment dates with payment instructions."
            onChange={(checked) =>
              setWhatsappSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, arrearsReminders: checked },
              }))
            }
          />
          <SettingCheckbox
            id="wa_trig_bot"
            checked={whatsappSettings.triggers.twoWaySupportBot}
            disabled={!editable}
            label="Two-way self-service balance lookup (Future)"
            description="Allow members to reply with keywords like BALANCE or STATEMENT."
            onChange={(checked) =>
              setWhatsappSettings((p) => ({
                ...p,
                triggers: { ...p.triggers, twoWaySupportBot: checked },
              }))
            }
          />
        </div>
      </SettingsSection>
    </div>
  )
}
