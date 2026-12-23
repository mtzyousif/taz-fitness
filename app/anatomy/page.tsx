import type { Metadata } from "next"
import { AnatomyScreen } from "@/components/taz/anatomy-screen"

export const metadata: Metadata = {
  title: "Anatomy viewer",
  description: "The rigged 3D anatomy figure: muscle highlighting, exercise clips and camera views.",
  robots: { index: false, follow: false },
}

/**
 * A real route, like /preview: no sign-in, nothing saved, no query flag. It exists so the 3D
 * figure can be looked at, tested and screenshotted on its own, and so the model's licence and
 * provenance have a page in the app rather than only in the repository.
 */
export default function AnatomyPage() {
  return <AnatomyScreen />
}
