"use client"

import React, { type ReactNode } from "react"

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

type BtnVariant = "primary" | "accent" | "outline" | "ghost" | "danger" | "success" | "soft"
export function Button({
  children, onClick, variant = "primary", disabled, type = "button", className, full,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: BtnVariant
  disabled?: boolean
  type?: "button" | "submit"
  className?: string
  full?: boolean
}) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-primary text-primary-foreground",
    accent: "bg-accent text-accent-foreground",
    outline: "border border-border-gold/70 text-foreground bg-transparent",
    ghost: "text-foreground bg-secondary/60",
    danger: "bg-destructive text-destructive-foreground",
    success: "bg-success text-primary-foreground",
    soft: "bg-primary-soft/50 text-primary",
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "tz-press inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold",
        "disabled:opacity-45 disabled:pointer-events-none",
        styles[variant], full && "w-full", className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({
  children, onClick, label, className, active,
}: {
  children: ReactNode
  onClick?: () => void
  label: string
  className?: string
  active?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx(
        "tz-press inline-flex items-center justify-center rounded-full h-10 w-10 shrink-0",
        active ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-foreground",
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Card({ children, className, gold }: { children: ReactNode; className?: string; gold?: boolean }) {
  return (
    <div className={cx(
      "rounded-2xl bg-card border",
      gold ? "border-border-gold/45" : "border-border/70",
      className,
    )}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="text-base font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  )
}

type PillTone = "neutral" | "primary" | "accent" | "success" | "warning" | "danger"
export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: PillTone; className?: string }) {
  const tones: Record<PillTone, string> = {
    neutral: "bg-secondary/70 text-muted-foreground",
    primary: "bg-primary-soft/50 text-primary",
    accent: "bg-accent-soft/50 text-accent",
    success: "bg-success-soft/60 text-success",
    warning: "bg-primary-soft/40 text-warning",
    danger: "bg-destructive-soft/60 text-destructive",
  }
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", tones[tone], className)}>
      {children}
    </span>
  )
}

export const inputClass =
  "w-full rounded-xl bg-input border border-border/70 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-accent/70"

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />
}
export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(inputClass, "resize-none leading-relaxed", props.className)} />
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(inputClass, "appearance-none", props.className)} />
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-xs font-semibold text-muted-foreground">
        {label}{hint ? <span className="text-[10px] font-medium opacity-70">{hint}</span> : null}
      </span>
      {children}
    </label>
  )
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      {icon ? <div className="mb-3 text-muted-foreground/70">{icon}</div> : null}
      <p className="font-bold">{title}</p>
      {text ? <p className="mt-1 text-sm text-muted-foreground max-w-xs text-pretty">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, suffix }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string
}) {
  return (
    <div className="inline-flex items-center gap-3 rounded-full bg-secondary/70 p-1">
      <button type="button" aria-label="decrease" onClick={() => onChange(Math.max(min, value - step))}
        className="tz-press h-9 w-9 rounded-full bg-card grid place-items-center text-foreground">
        <span className="text-lg leading-none">−</span>
      </button>
      <span className="min-w-14 text-center text-sm font-bold tz-nums">{value}{suffix ? <span className="text-muted-foreground font-medium"> {suffix}</span> : null}</span>
      <button type="button" aria-label="increase" onClick={() => onChange(Math.min(max, value + step))}
        className="tz-press h-9 w-9 rounded-full bg-card grid place-items-center text-foreground">
        <span className="text-lg leading-none">+</span>
      </button>
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-full bg-secondary/60 p-1 gap-1">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)}
          className={cx(
            "tz-press flex-1 rounded-full px-3 py-2 text-xs font-semibold transition-colors",
            value === o.id ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
