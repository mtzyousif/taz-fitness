import type { Metadata } from "next"
import { PiApp } from "@/components/pi-app"

export const metadata: Metadata = {
  title: { absolute: "Taz Fitness — training plans for home and gym" },
  alternates: { canonical: "/" },
}

/** The Pi app. Everything below this route requires a completed Pi sign-in. */
export default function HomePage() {
  return <PiApp />
}
