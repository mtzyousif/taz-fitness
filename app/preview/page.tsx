import type { Metadata } from "next"
import { PreviewApp } from "@/components/preview-app"

export const metadata: Metadata = {
  title: "Preview",
  description: "Preview build of Taz Fitness with demo data. Nothing is saved.",
  robots: { index: false, follow: false },
}

/**
 * A real route, not a query flag: it never requires Pi, it is never the URL registered
 * with Pi, and it writes nothing anywhere.
 */
export default function PreviewPage() {
  return <PreviewApp />
}
