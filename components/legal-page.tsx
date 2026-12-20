import Link from "next/link"
import type { ReactNode } from "react"
import { SITE } from "@/lib/site"

/** Shared shell for the static /privacy and /terms routes. */
export function LegalPage({ title, updated, children }: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <div dir="ltr" lang="en" className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-5 pb-16 pt-8 text-left">
        <Link href="/" className="text-xs font-semibold text-primary underline underline-offset-4">
          ← {SITE.name}
        </Link>
        <h1 className="mt-4 text-3xl font-black tracking-tight">{title}</h1>
        <p className="mt-1 text-xs text-muted-foreground">Last updated {updated}</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-foreground [&_li]:ms-5 [&_li]:list-disc [&_strong]:text-foreground">
          {children}
        </div>
        <p className="mt-10 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          Questions about this page: <a className="text-primary underline underline-offset-4" href={`mailto:${SITE.contact}`}>{SITE.contact}</a>
        </p>
      </div>
    </div>
  )
}
