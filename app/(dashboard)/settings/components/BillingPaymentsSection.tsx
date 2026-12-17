"use client"

import { useEffect, useRef, useState } from "react"
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Globe,
  Landmark,
  Receipt,
  ShieldCheck,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import StyledSelect from "@/components/newUI/styled_select"
import { useToast } from "@/components/ui/toast"
import { SettingsSection, SettingRow, SettingToggle, SettingCheckbox } from "./SettingsPrimitives"

export interface DraftSectionActions {
  save: () => boolean
  cancel: () => void
}

interface BillingPaymentsSectionProps {
  institutionId: string
  institutionName: string
  institutionType: string
  currency: string
  branchName?: string
  mobileMoneyModuleEnabled: boolean
  canEdit: boolean
  isEditing: boolean
  actionsRef?: React.MutableRefObject<DraftSectionActions | null>
  inputClass: string
}

interface PaymentGatewaysDraft {
  billingEmail: string
  billingCycle: string
  autoReconcile: boolean
  sendPaymentReceipts: boolean
  mtnMomo: {
    enabled: boolean
    environment: "sandbox" | "production"
    apiUser: string
    apiKey: string
    subscriptionKey: string
    collectionsEnabled: boolean
    disbursementsEnabled: boolean
  }
  airtelMoney: {
    enabled: boolean
    environment: "sandbox" | "production"
    clientId: string
    clientSecret: string
    merchantCode: string
    collectionsEnabled: boolean
    disbursementsEnabled: boolean
  }
  cardAggregator: {
    enabled: boolean
    provider: "flutterwave" | "pesapal" | "stripe" | "paystack"
    environment: "sandbox" | "production"
    publicKey: string
    secretKey: string
    webhookSecret: string
  }
  bankTransfer: {
    enabled: boolean
    bankName: string
    accountName: string
    accountNumber: string
    swiftCode: string
    branchName: string
  }
}

const DEFAULT_DRAFT: PaymentGatewaysDraft = {
  billingEmail: "",
  billingCycle: "monthly",
  autoReconcile: true,
  sendPaymentReceipts: true,
  mtnMomo: {
    enabled: false,
    environment: "sandbox",
    apiUser: "",
    apiKey: "",
    subscriptionKey: "",
    collectionsEnabled: true,
    disbursementsEnabled: false,
  },
  airtelMoney: {
    enabled: false,
    environment: "sandbox",
    clientId: "",
    clientSecret: "",
    merchantCode: "",
    collectionsEnabled: true,
    disbursementsEnabled: false,
  },
  cardAggregator: {
    enabled: false,
    provider: "flutterwave",
    environment: "sandbox",
    publicKey: "",
    secretKey: "",
    webhookSecret: "",
  },
  bankTransfer: {
    enabled: false,
    bankName: "",
    accountName: "",
    accountNumber: "",
    swiftCode: "",
    branchName: "",
  },
}

export function BillingPaymentsSection({
  institutionId,
  institutionName,
  institutionType,
  currency,
  branchName,
  mobileMoneyModuleEnabled,
  canEdit,
  isEditing,
  actionsRef,
  inputClass,
}: BillingPaymentsSectionProps) {
  const { toast } = useToast()
  const storageKey = `payment_gateways_${institutionId || "default"}`
  const editable = canEdit && isEditing

  const [draft, setDraft] = useState<PaymentGatewaysDraft>(DEFAULT_DRAFT)
  const savedDraftRef = useRef<PaymentGatewaysDraft>(DEFAULT_DRAFT)
  const [expandedGateway, setExpandedGateway] = useState<string | null>("mtnMomo")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [origin, setOrigin] = useState("https://your-domain.com")

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin)
      try {
        const raw = localStorage.getItem(storageKey)
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PaymentGatewaysDraft>
          const merged: PaymentGatewaysDraft = {
            ...DEFAULT_DRAFT,
            ...parsed,
            mtnMomo: { ...DEFAULT_DRAFT.mtnMomo, ...(parsed.mtnMomo || {}) },
            airtelMoney: { ...DEFAULT_DRAFT.airtelMoney, ...(parsed.airtelMoney || {}) },
            cardAggregator: { ...DEFAULT_DRAFT.cardAggregator, ...(parsed.cardAggregator || {}) },
            bankTransfer: { ...DEFAULT_DRAFT.bankTransfer, ...(parsed.bankTransfer || {}) },
          }
          setDraft(merged)
          savedDraftRef.current = merged
        }
      } catch {
        // ignore invalid stored draft
      }
    }
  }, [storageKey])

  const handleSaveDraft = (): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft))
      savedDraftRef.current = draft
      toast({
        title: "Gateway configuration saved",
        description: "Saved as a local draft. Live API processing will connect here when gateway endpoints are enabled.",
        variant: "success",
      })
      return true
    } catch {
      toast({
        title: "Save failed",
        description: "Unable to persist payment gateway draft in browser storage.",
        variant: "destructive",
      })
      return false
    }
  }

  useEffect(() => {
    if (!actionsRef) return
    actionsRef.current = {
      save: handleSaveDraft,
      cancel: () => setDraft(savedDraftRef.current),
    }
    return () => {
      actionsRef.current = null
    }
  })

  const copyWebhook = (id: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800)
  }

  const activeGatewayCount = [
    draft.mtnMomo.enabled,
    draft.airtelMoney.enabled,
    draft.cardAggregator.enabled,
    draft.bankTransfer.enabled,
  ].filter(Boolean).length

  const toggleExpanded = (key: string) => {
    setExpandedGateway((prev) => (prev === key ? null : key))
  }

  return (
    <div className="space-y-10">
      {/* Workspace Billing & Subscription */}
      <SettingsSection
        title="Workspace Billing"
        description="Review your institution subscription, active billing currency, and invoice contacts."
        action={
          <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            Active Workspace
          </Badge>
        }
      >
        <div className="py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Building2 className="h-3.5 w-3.5 text-brand" />
                <span>Institution Plan</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-foreground">{institutionType} Workspace</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{institutionName}</p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Receipt className="h-3.5 w-3.5 text-brand" />
                <span>Settlement Currency</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-foreground">{currency || "UGX"}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                Branch: {branchName || "Primary Branch"}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CreditCard className="h-3.5 w-3.5 text-brand" />
                <span>Payment Gateways</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {activeGatewayCount} {activeGatewayCount === 1 ? "Gateway" : "Gateways"} Enabled
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Mobile Money module: {mobileMoneyModuleEnabled ? "On" : "Off"}
              </p>
            </div>
          </div>
        </div>

        <SettingRow
          label="Billing Contact Email"
          htmlFor="billingContactEmail"
          description="Receive platform subscription invoices and gateway settlement notices."
        >
          <Input
            id="billingContactEmail"
            type="email"
            placeholder="finance@yourinstitution.org"
            value={draft.billingEmail}
            onChange={(e) => setDraft((p) => ({ ...p, billingEmail: e.target.value }))}
            disabled={!editable}
            className={inputClass}
          />
        </SettingRow>

        <SettingRow
          label="Billing Cycle"
          description="Preferred billing interval for workspace statements."
          controlWidth="sm"
        >
          <StyledSelect
            value={draft.billingCycle}
            onChange={(val) => setDraft((p) => ({ ...p, billingCycle: val }))}
            placeholder="Select billing cycle"
            disabled={!editable}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "quarterly", label: "Quarterly" },
              { value: "annual", label: "Annual" },
            ]}
          />
        </SettingRow>

        <SettingRow
          label="Auto-Reconcile Incoming Payments"
          htmlFor="autoReconcilePayments"
          description="Automatically match confirmed gateway webhooks to member invoices and loan schedules."
          controlWidth="auto"
        >
          <SettingToggle
            id="autoReconcilePayments"
            checked={draft.autoReconcile}
            disabled={!editable}
            onChange={(checked) => setDraft((p) => ({ ...p, autoReconcile: checked }))}
            ariaLabel="Auto-reconcile incoming payments"
          />
        </SettingRow>

        <SettingRow
          label="Send Automated Payment Receipts"
          htmlFor="sendPaymentReceipts"
          description="Deliver confirmation receipts to members upon successful gateway settlement."
          controlWidth="auto"
        >
          <SettingToggle
            id="sendPaymentReceipts"
            checked={draft.sendPaymentReceipts}
            disabled={!editable}
            onChange={(checked) => setDraft((p) => ({ ...p, sendPaymentReceipts: checked }))}
            ariaLabel="Send automated payment receipts"
          />
        </SettingRow>
      </SettingsSection>

      {/* Payment Gateways */}
      <SettingsSection
        title="Payment Gateways"
        description="Configure Mobile Money, card aggregators, and bank transfer details for collections and disbursements. API connectors are ready for backend activation."
      >
        <div className="space-y-3 py-4">
          {/* MTN Mobile Money */}
          <div className="rounded-xl border border-border bg-card transition-colors hover:border-brand/35">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <button
                type="button"
                onClick={() => toggleExpanded("mtnMomo")}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">MTN Mobile Money (MoMo)</p>
                    <Badge variant="outline" className="border-border bg-muted/60 text-[10px] font-medium text-muted-foreground">
                      API Ready
                    </Badge>
                    {draft.mtnMomo.enabled && (
                      <Badge variant="outline" className="border-brand/30 bg-brand/10 text-[10px] font-medium text-brand">
                        {draft.mtnMomo.environment === "production" ? "Live" : "Sandbox"}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Collect loan repayments &amp; savings deposits, or disburse loans directly to MTN MoMo wallets.
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-3">
                <SettingToggle
                  id="gw_mtn_enabled"
                  checked={draft.mtnMomo.enabled}
                  disabled={!editable}
                  ariaLabel="Enable MTN Mobile Money"
                  onChange={(checked) => {
                    setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, enabled: checked } }))
                    if (checked) setExpandedGateway("mtnMomo")
                  }}
                />
                <button
                  type="button"
                  onClick={() => toggleExpanded("mtnMomo")}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label="Toggle MTN MoMo details"
                >
                  {expandedGateway === "mtnMomo" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {expandedGateway === "mtnMomo" && (
              <div className="border-t border-border px-4 pb-4 pt-2 divide-y divide-border/60">
                <SettingRow label="Environment" description="Use Sandbox for testing credentials before going Live." controlWidth="sm">
                  <StyledSelect
                    value={draft.mtnMomo.environment}
                    onChange={(v) =>
                      setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, environment: v as "sandbox" | "production" } }))
                    }
                    placeholder="Select environment"
                    disabled={!editable}
                    options={[
                      { value: "sandbox", label: "Sandbox" },
                      { value: "production", label: "Production (Live)" },
                    ]}
                  />
                </SettingRow>
                <SettingRow label="API User (UUID)" htmlFor="mtnApiUser">
                  <Input
                    id="mtnApiUser"
                    value={draft.mtnMomo.apiUser}
                    onChange={(e) => setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, apiUser: e.target.value } }))}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="API Key" htmlFor="mtnApiKey">
                  <Input
                    id="mtnApiKey"
                    type="password"
                    value={draft.mtnMomo.apiKey}
                    onChange={(e) => setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, apiKey: e.target.value } }))}
                    placeholder="Enter MTN MoMo API Key"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Primary Subscription Key" htmlFor="mtnSubKey">
                  <Input
                    id="mtnSubKey"
                    type="password"
                    value={draft.mtnMomo.subscriptionKey}
                    onChange={(e) => setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, subscriptionKey: e.target.value } }))}
                    placeholder="Ocp-Apim-Subscription-Key"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow
                  label="Callback Webhook URL"
                  description="Paste this endpoint in your MTN MoMo Developer Portal."
                  controlWidth="lg"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={`${origin}/api/webhooks/payments/mtn-momo`}
                      className={`${inputClass} font-mono text-xs`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => copyWebhook("mtn", `${origin}/api/webhooks/payments/mtn-momo`)}
                      className="h-10 shrink-0 px-3 cursor-pointer"
                    >
                      {copiedId === "mtn" ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </SettingRow>
                <div className="pt-3">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Enabled Operations</p>
                  <div className="flex flex-wrap gap-x-8 gap-y-1">
                    <SettingCheckbox
                      id="mtn_col"
                      checked={draft.mtnMomo.collectionsEnabled}
                      disabled={!editable}
                      label="Collections (Member deposits & repayments)"
                      onChange={(checked) =>
                        setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, collectionsEnabled: checked } }))
                      }
                    />
                    <SettingCheckbox
                      id="mtn_disb"
                      checked={draft.mtnMomo.disbursementsEnabled}
                      disabled={!editable}
                      label="Disbursements (Loan payouts & withdrawals)"
                      onChange={(checked) =>
                        setDraft((p) => ({ ...p, mtnMomo: { ...p.mtnMomo, disbursementsEnabled: checked } }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Airtel Money */}
          <div className="rounded-xl border border-border bg-card transition-colors hover:border-brand/35">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <button
                type="button"
                onClick={() => toggleExpanded("airtelMoney")}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">Airtel Money</p>
                    <Badge variant="outline" className="border-border bg-muted/60 text-[10px] font-medium text-muted-foreground">
                      API Ready
                    </Badge>
                    {draft.airtelMoney.enabled && (
                      <Badge variant="outline" className="border-brand/30 bg-brand/10 text-[10px] font-medium text-brand">
                        {draft.airtelMoney.environment === "production" ? "Live" : "Sandbox"}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Enable instant Airtel Money push prompts and automated payout disbursements.
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-3">
                <SettingToggle
                  id="gw_airtel_enabled"
                  checked={draft.airtelMoney.enabled}
                  disabled={!editable}
                  ariaLabel="Enable Airtel Money"
                  onChange={(checked) => {
                    setDraft((p) => ({ ...p, airtelMoney: { ...p.airtelMoney, enabled: checked } }))
                    if (checked) setExpandedGateway("airtelMoney")
                  }}
                />
                <button
                  type="button"
                  onClick={() => toggleExpanded("airtelMoney")}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label="Toggle Airtel Money details"
                >
                  {expandedGateway === "airtelMoney" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {expandedGateway === "airtelMoney" && (
              <div className="border-t border-border px-4 pb-4 pt-2 divide-y divide-border/60">
                <SettingRow label="Environment" controlWidth="sm">
                  <StyledSelect
                    value={draft.airtelMoney.environment}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        airtelMoney: { ...p.airtelMoney, environment: v as "sandbox" | "production" },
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
                <SettingRow label="Client ID" htmlFor="airtelClientId">
                  <Input
                    id="airtelClientId"
                    value={draft.airtelMoney.clientId}
                    onChange={(e) => setDraft((p) => ({ ...p, airtelMoney: { ...p.airtelMoney, clientId: e.target.value } }))}
                    placeholder="Airtel OpenAPI Client ID"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Client Secret" htmlFor="airtelClientSecret">
                  <Input
                    id="airtelClientSecret"
                    type="password"
                    value={draft.airtelMoney.clientSecret}
                    onChange={(e) => setDraft((p) => ({ ...p, airtelMoney: { ...p.airtelMoney, clientSecret: e.target.value } }))}
                    placeholder="Enter Airtel Client Secret"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Merchant Code" htmlFor="airtelMerchant">
                  <Input
                    id="airtelMerchant"
                    value={draft.airtelMoney.merchantCode}
                    onChange={(e) => setDraft((p) => ({ ...p, airtelMoney: { ...p.airtelMoney, merchantCode: e.target.value } }))}
                    placeholder="Optional merchant short code"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Callback Webhook URL" controlWidth="lg">
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={`${origin}/api/webhooks/payments/airtel-money`}
                      className={`${inputClass} font-mono text-xs`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => copyWebhook("airtel", `${origin}/api/webhooks/payments/airtel-money`)}
                      className="h-10 shrink-0 px-3 cursor-pointer"
                    >
                      {copiedId === "airtel" ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </SettingRow>
              </div>
            )}
          </div>

          {/* Card & Multi-Rail Aggregator */}
          <div className="rounded-xl border border-border bg-card transition-colors hover:border-brand/35">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <button
                type="button"
                onClick={() => toggleExpanded("cardAggregator")}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
                  <Globe className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">Card &amp; Payment Aggregator</p>
                    <Badge variant="outline" className="border-border bg-muted/60 text-[10px] font-medium text-muted-foreground">
                      API Ready
                    </Badge>
                    {draft.cardAggregator.enabled && (
                      <Badge variant="outline" className="border-brand/30 bg-brand/10 text-[10px] font-medium capitalize text-brand">
                        {draft.cardAggregator.provider}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Accept Visa, Mastercard, and cross-network Mobile Money via Flutterwave, Pesapal, Paystack, or Stripe.
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-3">
                <SettingToggle
                  id="gw_card_enabled"
                  checked={draft.cardAggregator.enabled}
                  disabled={!editable}
                  ariaLabel="Enable Card & Payment Aggregator"
                  onChange={(checked) => {
                    setDraft((p) => ({ ...p, cardAggregator: { ...p.cardAggregator, enabled: checked } }))
                    if (checked) setExpandedGateway("cardAggregator")
                  }}
                />
                <button
                  type="button"
                  onClick={() => toggleExpanded("cardAggregator")}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label="Toggle aggregator details"
                >
                  {expandedGateway === "cardAggregator" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {expandedGateway === "cardAggregator" && (
              <div className="border-t border-border px-4 pb-4 pt-2 divide-y divide-border/60">
                <SettingRow label="Gateway Provider" controlWidth="md">
                  <StyledSelect
                    value={draft.cardAggregator.provider}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        cardAggregator: {
                          ...p.cardAggregator,
                          provider: v as PaymentGatewaysDraft["cardAggregator"]["provider"],
                        },
                      }))
                    }
                    placeholder="Select provider"
                    disabled={!editable}
                    options={[
                      { value: "flutterwave", label: "Flutterwave", description: "East & Pan-African cards & MoMo" },
                      { value: "pesapal", label: "Pesapal", description: "Uganda / Kenya / Tanzania payments" },
                      { value: "paystack", label: "Paystack", description: "Cards & bank transfers" },
                      { value: "stripe", label: "Stripe", description: "Global card processing" },
                    ]}
                  />
                </SettingRow>
                <SettingRow label="Environment" controlWidth="sm">
                  <StyledSelect
                    value={draft.cardAggregator.environment}
                    onChange={(v) =>
                      setDraft((p) => ({
                        ...p,
                        cardAggregator: { ...p.cardAggregator, environment: v as "sandbox" | "production" },
                      }))
                    }
                    placeholder="Select environment"
                    disabled={!editable}
                    options={[
                      { value: "sandbox", label: "Test / Sandbox" },
                      { value: "production", label: "Live" },
                    ]}
                  />
                </SettingRow>
                <SettingRow label="Public Key" htmlFor="aggPublicKey">
                  <Input
                    id="aggPublicKey"
                    value={draft.cardAggregator.publicKey}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, cardAggregator: { ...p.cardAggregator, publicKey: e.target.value } }))
                    }
                    placeholder="pk_test_... or FLWPUBK-..."
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Secret Key" htmlFor="aggSecretKey">
                  <Input
                    id="aggSecretKey"
                    type="password"
                    value={draft.cardAggregator.secretKey}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, cardAggregator: { ...p.cardAggregator, secretKey: e.target.value } }))
                    }
                    placeholder="sk_test_... or FLWSECK-..."
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Webhook Signing Secret" htmlFor="aggWebhookSecret">
                  <Input
                    id="aggWebhookSecret"
                    type="password"
                    value={draft.cardAggregator.webhookSecret}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, cardAggregator: { ...p.cardAggregator, webhookSecret: e.target.value } }))
                    }
                    placeholder="Used to verify incoming webhook signatures"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
              </div>
            )}
          </div>

          {/* Bank Transfer / EFT */}
          <div className="rounded-xl border border-border bg-card transition-colors hover:border-brand/35">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <button
                type="button"
                onClick={() => toggleExpanded("bankTransfer")}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Landmark className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">Bank Transfer / EFT Details</p>
                    {draft.bankTransfer.enabled && (
                      <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Display institution bank details on member invoices and payment instructions.
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-3">
                <SettingToggle
                  id="gw_bank_enabled"
                  checked={draft.bankTransfer.enabled}
                  disabled={!editable}
                  ariaLabel="Enable Bank Transfer details"
                  onChange={(checked) => {
                    setDraft((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, enabled: checked } }))
                    if (checked) setExpandedGateway("bankTransfer")
                  }}
                />
                <button
                  type="button"
                  onClick={() => toggleExpanded("bankTransfer")}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  aria-label="Toggle bank transfer details"
                >
                  {expandedGateway === "bankTransfer" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {expandedGateway === "bankTransfer" && (
              <div className="border-t border-border px-4 pb-4 pt-2 divide-y divide-border/60">
                <SettingRow label="Bank Name" htmlFor="bankName">
                  <Input
                    id="bankName"
                    value={draft.bankTransfer.bankName}
                    onChange={(e) => setDraft((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, bankName: e.target.value } }))}
                    placeholder="e.g. Stanbic Bank Uganda"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Account Name" htmlFor="bankAccName">
                  <Input
                    id="bankAccName"
                    value={draft.bankTransfer.accountName}
                    onChange={(e) => setDraft((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, accountName: e.target.value } }))}
                    placeholder={institutionName}
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Account Number" htmlFor="bankAccNum">
                  <Input
                    id="bankAccNum"
                    value={draft.bankTransfer.accountNumber}
                    onChange={(e) => setDraft((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, accountNumber: e.target.value } }))}
                    placeholder="903000xxxxxxx"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
                <SettingRow label="Branch / SWIFT Code" htmlFor="bankSwift">
                  <Input
                    id="bankSwift"
                    value={draft.bankTransfer.swiftCode}
                    onChange={(e) => setDraft((p) => ({ ...p, bankTransfer: { ...p.bankTransfer, swiftCode: e.target.value } }))}
                    placeholder="e.g. SBICUGKX"
                    disabled={!editable}
                    className={inputClass}
                  />
                </SettingRow>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <p>
              Payment gateway credentials entered here are prepared for upcoming live API connectors. Encrypted server-side vault storage and webhook verification will activate automatically once backend gateway APIs are linked.
            </p>
          </div>
        </div>
      </SettingsSection>
    </div>
  )
}
