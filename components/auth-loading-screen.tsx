"use client"

import Link from "next/link"
import { usePiAuth } from "@/contexts/pi-auth-context"
import { storedLang, uiFor } from "@/lib/taz/strings"

/**
 * The screen every visitor sees before the app. It must never be a spinner without a way
 * out: after the 12 second deadline it shows the reason, a retry, and a link to /preview.
 */
export function AuthLoadingScreen() {
  const { authMessage, hasError, errorKind, reinitialize } = usePiAuth()
  const ui = uiFor(storedLang())

  const message = hasError
    ? errorKind === "timeout"
      ? ui.authTimeout
      : authMessage || ui.authFailed
    : ui.authWaiting

  return (
    <div className="min-h-dvh flex items-center justify-center bg-background px-6">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="flex justify-center">
          {hasError ? (
            <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center">
              <svg
                className="w-10 h-10 text-destructive"
                fill="none"
                strokeWidth="2"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                />
              </svg>
            </div>
          ) : (
            <div className="relative">
              <div className="w-20 h-20 rounded-full border-4 border-primary/20" />
              <div className="absolute inset-0 w-20 h-20 rounded-full border-4 border-primary border-t-transparent animate-spin" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold">{ui.authTitle}</h1>
          <p className={`text-sm ${hasError ? "text-destructive" : "text-muted-foreground"}`}>
            {message}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {hasError && (
            <button
              onClick={() => { void reinitialize() }}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
            >
              {ui.retry}
            </button>
          )}
          <Link
            href="/preview"
            className="text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {ui.continuePreview}
          </Link>
        </div>
      </div>
    </div>
  )
}
