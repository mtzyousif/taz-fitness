"use client"

import React from "react"
import Link from "next/link"
import { storedLang, uiFor } from "@/lib/taz/strings"

interface State { error: Error | null }

/**
 * Last line of defence. A render error anywhere below this boundary shows a recovery screen
 * with a reload, instead of leaving the app on a blank page it cannot come back from.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[Taz] render error:", error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    const ui = uiFor(storedLang())
    return (
      <div className="min-h-dvh grid place-items-center bg-background px-6">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-destructive/10 border border-destructive/30 grid place-items-center text-destructive text-2xl">
            !
          </div>
          <h1 className="text-xl font-black">{ui.crashTitle}</h1>
          <p className="text-sm text-muted-foreground text-pretty">{ui.crashBody}</p>
          <button
            onClick={() => { if (typeof window !== "undefined") window.location.reload() }}
            className="w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground tz-press"
          >
            {ui.reload}
          </button>
          <Link href="/preview" className="block text-xs font-semibold text-primary underline underline-offset-4">
            {ui.continuePreview}
          </Link>
        </div>
      </div>
    )
  }
}
