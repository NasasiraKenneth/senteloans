"use client"

import type React from "react"
import { Check } from "lucide-react"

interface SettingsSectionProps {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export function SettingsSection({
  title,
  description,
  action,
  children,
  className = "",
}: SettingsSectionProps) {
  return (
    <section className={`space-y-1 ${className}`}>
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="divide-y divide-border/60">{children}</div>
    </section>
  )
}

interface SettingRowProps {
  label: string
  htmlFor?: string
  description?: React.ReactNode
  children: React.ReactNode
  align?: "center" | "start"
  controlWidth?: "sm" | "md" | "lg" | "auto"
}

export function SettingRow({
  label,
  htmlFor,
  description,
  children,
  align = "center",
  controlWidth = "md",
}: SettingRowProps) {
  const widthClass =
    controlWidth === "auto"
      ? "sm:w-auto"
      : controlWidth === "sm"
        ? "w-full sm:w-44"
        : controlWidth === "lg"
          ? "w-full sm:w-80"
          : "w-full sm:w-64"

  return (
    <div
      className={`flex flex-col gap-3 py-4 sm:flex-row sm:justify-between sm:gap-8 ${
        align === "start" ? "sm:items-start" : "sm:items-center"
      }`}
    >
      <div className="min-w-0 flex-1">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium text-foreground">{label}</p>
        )}
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      <div className={`shrink-0 ${widthClass}`}>{children}</div>
    </div>
  )
}

interface SettingToggleProps {
  id: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
  ariaLabel?: string
}

export function SettingToggle({
  id,
  checked,
  disabled = false,
  onChange,
  ariaLabel,
}: SettingToggleProps) {
  return (
    <label
      htmlFor={id}
      className={`relative inline-flex items-center shrink-0 ${
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      }`}
    >
      <input
        id={id}
        type="checkbox"
        aria-label={ariaLabel}
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="h-6 w-11 rounded-full bg-muted-foreground/25 transition-colors duration-200 peer-checked:bg-brand" />
      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 peer-checked:translate-x-5 peer-checked:bg-brand-foreground" />
    </label>
  )
}

interface SettingCheckboxProps {
  id?: string
  checked: boolean
  disabled?: boolean
  label: string
  description?: string
  onChange: (checked: boolean) => void
}

export function SettingCheckbox({
  id,
  checked,
  disabled = false,
  label,
  description,
  onChange,
}: SettingCheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`group flex items-start gap-3 py-1.5 select-none ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
    >
      <span className="relative mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center">
        <input
          id={id}
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span
          className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors ${
            checked
              ? "border-brand bg-brand text-brand-foreground"
              : "border-muted-foreground/40 bg-background group-hover:border-brand/60"
          }`}
        >
          {checked && <Check className="h-3 w-3 stroke-[3]" />}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-foreground">{label}</span>
        {description && (
          <span className="block text-xs text-muted-foreground mt-0.5">{description}</span>
        )}
      </span>
    </label>
  )
}
