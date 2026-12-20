"use client"

import Link from "next/link"
import { storedLang, uiFor } from "@/lib/taz/strings"

/** Route-level net: a render error in a page segment lands here, not on a blank screen. */
export default function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const ui = uiFor(storedLang())
  return (
    <div className="min-h-dvh grid place-items-center bg-background px-6">
      <div className="w-full max-w-sm text-center space-y-4">
        <h1 className="text-xl font-black">{ui.crashTitle}</h1>
        <p className="text-sm text-muted-foreground text-pretty">{ui.crashBody}</p>
        <button
          onClick={reset}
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
