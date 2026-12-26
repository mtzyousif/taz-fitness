"use client"

import React, { useEffect, useRef, type ReactNode } from "react"
import { cx } from "@/components/taz/ui"
import { IconClose, IconLogo } from "@/components/taz/icons"
import { useTaz, type Toast } from "@/contexts/taz-context"
import { storedLang, uiFor } from "@/lib/taz/strings"

export function LoadingScreen({ label }: { label?: string }) {
  return (
    <div className="min-h-dvh grid place-items-center bg-background px-6">
      <div className="flex flex-col items-center gap-5 w-full max-w-xs">
        <div className="h-16 w-16 rounded-2xl tz-hero-grad border border-border-gold/40 grid place-items-center text-primary tz-pulse-soft">
          <IconLogo width={34} height={34} />
        </div>
        <div className="w-full space-y-3">
          <div className="h-3 w-2/3 mx-auto rounded-full tz-skeleton" />
          <div className="h-24 w-full rounded-2xl tz-skeleton" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-16 rounded-2xl tz-skeleton" />
            <div className="h-16 rounded-2xl tz-skeleton" />
            <div className="h-16 rounded-2xl tz-skeleton" />
          </div>
        </div>
        {label ? <p className="text-xs text-muted-foreground">{label}</p> : null}
      </div>
    </div>
  )
}

/** Shown only when saving has actually stopped working, with the truth about it. */
export function StorageNotice() {
  const { storageTrouble, lang } = useTaz()
  if (!storageTrouble) return null
  return (
    <div className="fixed left-1/2 -translate-x-1/2 top-3 z-[95] tz-toast-in px-1 w-full max-w-md">
      <div className="mx-3 rounded-full bg-destructive-soft/90 border border-destructive/40 px-4 py-2 text-center text-xs font-semibold text-destructive backdrop-blur">
        {uiFor(lang).notSaved}
      </div>
    </div>
  )
}

/**
 * Boot failed: the saved data could not be read. This is deliberately not the onboarding
 * screen, because a failed read is not a new account and must never overwrite one.
 */
export function BootErrorScreen({ onRetry }: { onRetry: () => void }) {
  const ui = uiFor(storedLang())
  return (
    <div className="min-h-dvh grid place-items-center bg-background px-6">
      <div className="w-full max-w-sm text-center space-y-4">
        <div className="mx-auto h-16 w-16 rounded-2xl bg-destructive/10 border border-destructive/30 grid place-items-center text-destructive">
          <IconLogo width={30} height={30} />
        </div>
        <h1 className="text-xl font-black">{ui.bootTitle}</h1>
        <p className="text-sm text-muted-foreground text-pretty">{ui.bootBody}</p>
        <button
          onClick={onRetry}
          className="w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground tz-press"
        >
          {ui.bootRetry}
        </button>
      </div>
    </div>
  )
}

export function ToastHost() {
  const { toasts, dismissToast } = useTaz()
  if (toasts.length === 0) return null
  return (
    <div className="tz-toast-host flex w-full max-w-md flex-col items-center gap-2 px-4">
      {toasts.map((t: Toast) => (
        <button
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={cx(
            "tz-toast-in w-full rounded-2xl px-4 py-3 text-sm font-medium text-left shadow-lg backdrop-blur border",
            t.kind === "success" && "bg-success-soft/90 border-success/40 text-success",
            t.kind === "warn" && "bg-destructive-soft/90 border-destructive/40 text-destructive",
            t.kind === "info" && "bg-card/95 border-border-gold/40 text-foreground",
          )}
        >
          {t.text}
        </button>
      ))}
    </div>
  )
}

/** Escape closes, the dialog is announced, and focus returns to where it came from. */
function useDialog(open: boolean, onClose: () => void) {
  const restoreTo = useRef<Element | null>(null)
  useEffect(() => {
    if (!open) return
    restoreTo.current = typeof document !== "undefined" ? document.activeElement : null
    // While a dialog is up, the toast host moves above a sheet's action bar instead of
    // landing on top of it. The flag is on <html> so the CSS owns the number, not the JS.
    if (typeof document !== "undefined") document.documentElement.dataset.dialog = "1"
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      if (typeof document !== "undefined") delete document.documentElement.dataset.dialog
      const el = restoreTo.current as HTMLElement | null
      if (el && typeof el.focus === "function") el.focus()
    }
  }, [open, onClose])
}

export function Overlay({ open, onClose, children, title, right }: {
  open: boolean; onClose: () => void; children: ReactNode; title?: string; right?: ReactNode
}) {
  useDialog(open, onClose)
  if (!open) return null
  return (
    <div role="dialog" aria-modal="true" aria-label={title || "Dialog"} className="fixed inset-0 z-[70] bg-background flex flex-col tz-fade-in">
      <div className="tz-safe-top" />
      <header className="flex items-center gap-2 px-4 py-3 border-b border-border/60">
        <button aria-label="Close" autoFocus onClick={onClose} className="tz-press h-10 w-10 grid place-items-center rounded-full bg-secondary/70">
          <IconClose width={20} height={20} />
        </button>
        {title ? <h2 className="flex-1 text-center font-bold truncate px-1">{title}</h2> : <div className="flex-1" />}
        <div className="h-10 w-10 grid place-items-center">{right}</div>
      </header>
      <div className="flex-1 overflow-y-auto tz-no-scrollbar">{children}</div>
    </div>
  )
}

export function Sheet({ open, onClose, children, title }: {
  open: boolean; onClose: () => void; children: ReactNode; title?: string
}) {
  useDialog(open, onClose)
  if (!open) return null
  return (
    <div role="dialog" aria-modal="true" aria-label={title || "Sheet"} className="fixed inset-0 z-[74] flex flex-col justify-end tz-fade-in" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div className="relative tz-slide-up rounded-t-3xl bg-card border-t border-border-gold/40 max-h-[85dvh] overflow-y-auto tz-no-scrollbar"
        onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-card/95 backdrop-blur pt-3 pb-2 z-10 rounded-t-3xl">
          <div className="mx-auto h-1.5 w-12 rounded-full bg-border" />
          {title ? <h2 className="mt-2 text-center font-bold px-4">{title}</h2> : null}
        </div>
        <div className="px-4 pb-8 tz-safe-bottom">{children}</div>
      </div>
    </div>
  )
}
