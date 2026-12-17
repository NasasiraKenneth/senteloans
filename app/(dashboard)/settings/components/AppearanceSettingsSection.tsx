"use client"

import { Check, Monitor, Moon, Sun, Sparkles } from "lucide-react"
import StyledSelect from "@/components/newUI/styled_select"
import { SettingsSection, SettingRow, SettingToggle } from "./SettingsPrimitives"
import type {
  BranchConfigAccentColor,
  BranchConfigAppearance,
  BranchConfigThemeMode,
} from "@/lib/institution-branch-config"

interface AccentSwatch {
  id: BranchConfigAccentColor
  name: string
  description: string
  color: string
}

const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: "orange", name: "Warm Orange", description: "Default brand", color: "#f08c2b" },
  { id: "blue", name: "Classic Blue", description: "Calm & crisp", color: "#0077eb" },
  { id: "green", name: "Emerald Green", description: "Fresh & clear", color: "#16a34a" },
  { id: "yellow", name: "Sun Yellow", description: "High contrast", color: "#eab308" },
  { id: "red", name: "Crimson Red", description: "Bold accent", color: "#dc2626" },
  { id: "black", name: "Slate Black", description: "Monochrome", color: "#0f172a" },
]

interface AppearanceSettingsSectionProps {
  appearance: BranchConfigAppearance
  canEdit: boolean
  isEditing: boolean
  onChange: (next: BranchConfigAppearance) => void
}

export function AppearanceSettingsSection({
  appearance,
  canEdit,
  isEditing,
  onChange,
}: AppearanceSettingsSectionProps) {
  const editable = canEdit && isEditing

  const update = (patch: Partial<BranchConfigAppearance>) => {
    if (!editable) return
    onChange({ ...appearance, ...patch })
  }

  return (
    <div className="space-y-10">
      <SettingsSection
        title="Appearance"
        description="Configure the default workspace theme and brand accent saved in your branch configuration. Changes preview live while editing."
      >
        <SettingRow
          label="Interface Theme"
          description="Choose between Light, Dark, or follow each device's operating system preference."
          controlWidth="sm"
        >
          <StyledSelect
            value={appearance.themeMode}
            onChange={(val) => update({ themeMode: val as BranchConfigThemeMode })}
            placeholder="Select theme"
            disabled={!editable}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
          />
        </SettingRow>

        <div className="py-5">
          <p className="text-sm font-medium text-foreground">Theme Preview</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {editable
              ? "Click a mode below to preview light, dark, or system appearance before saving."
              : "Click Edit above to customize the branch theme mode."}
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                {
                  id: "light" as BranchConfigThemeMode,
                  label: "Light",
                  icon: Sun,
                  bg: "bg-white",
                  bar: "bg-zinc-100",
                  line1: "bg-zinc-300",
                  line2: "bg-zinc-200",
                },
                {
                  id: "dark" as BranchConfigThemeMode,
                  label: "Dark",
                  icon: Moon,
                  bg: "bg-zinc-950",
                  bar: "bg-zinc-900",
                  line1: "bg-zinc-700",
                  line2: "bg-zinc-800",
                },
                {
                  id: "system" as BranchConfigThemeMode,
                  label: "System",
                  icon: Monitor,
                  bg: "bg-gradient-to-br from-white via-zinc-100 to-zinc-900",
                  bar: "bg-zinc-500/20",
                  line1: "bg-zinc-500/50",
                  line2: "bg-zinc-500/30",
                },
              ] as const
            ).map((option) => {
              const Icon = option.icon
              const active = appearance.themeMode === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={!editable}
                  onClick={() => update({ themeMode: option.id })}
                  className={`group rounded-xl border p-3 text-left transition-all ${
                    editable ? "cursor-pointer" : "cursor-not-allowed opacity-75"
                  } ${
                    active
                      ? "border-brand bg-brand/5 ring-1 ring-brand/30"
                      : "border-border bg-card hover:border-brand/40"
                  }`}
                >
                  <div className={`h-16 w-full overflow-hidden rounded-lg border border-border/60 p-2 ${option.bg}`}>
                    <div className="flex h-full gap-1.5 rounded">
                      <div className={`w-1/4 rounded-sm ${option.bar}`} />
                      <div className="flex flex-1 flex-col gap-1.5 pt-0.5">
                        <div className="h-2 w-10 rounded-full bg-brand" />
                        <div className={`h-1.5 w-full rounded-full ${option.line1}`} />
                        <div className={`h-1.5 w-3/4 rounded-full ${option.line2}`} />
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      {option.label}
                    </span>
                    {active && (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-brand-foreground">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Brand Accent Color"
        description="Personalize buttons, active navigation highlights, switches, and focus states across all views for your branch."
      >
        <div className="py-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ACCENT_SWATCHES.map((swatch) => {
              const selected = appearance.accentColor === swatch.id
              return (
                <button
                  key={swatch.id}
                  type="button"
                  disabled={!editable}
                  onClick={() => update({ accentColor: swatch.id })}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                    editable ? "cursor-pointer" : "cursor-not-allowed opacity-75"
                  } ${
                    selected
                      ? "border-brand bg-brand/5 ring-1 ring-brand/30"
                      : "border-border bg-card hover:border-brand/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-6 w-6 shrink-0 rounded-full border border-black/10 shadow-xs"
                      style={{ backgroundColor: swatch.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">{swatch.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{swatch.description}</p>
                    </div>
                  </div>
                  {selected && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-brand" />
              <span>Live accent preview</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-brand/15 px-2.5 py-0.5 text-[11px] font-medium text-brand">
                Active Badge
              </span>
              <span className="inline-flex items-center rounded-md bg-brand px-3 py-1 text-xs font-medium text-brand-foreground">
                Primary Button
              </span>
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Display Preferences"
        description="Fine-tune workspace table density and motion behavior across your branch."
      >
        <SettingRow
          label="Compact Table Density"
          htmlFor="prefCompactTables"
          description="Use tighter row padding across data tables for scanning dense financial ledgers."
          controlWidth="auto"
        >
          <SettingToggle
            id="prefCompactTables"
            checked={appearance.compactTables}
            disabled={!editable}
            onChange={(checked) => update({ compactTables: checked })}
            ariaLabel="Compact Table Density"
          />
        </SettingRow>

        <SettingRow
          label="Reduce Interface Motion"
          htmlFor="prefReducedMotion"
          description="Minimize panel transitions and animations for faster navigation."
          controlWidth="auto"
        >
          <SettingToggle
            id="prefReducedMotion"
            checked={appearance.reducedMotion}
            disabled={!editable}
            onChange={(checked) => update({ reducedMotion: checked })}
            ariaLabel="Reduce Interface Motion"
          />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
