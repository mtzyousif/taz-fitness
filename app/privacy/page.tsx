import type { Metadata } from "next"
import { LegalPage } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Taz Fitness stores, where it is stored, and how to delete it.",
  alternates: { canonical: "/privacy/" },
}

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="20 December 2026">
      <p>
        Taz Fitness is a training app. This page says exactly what it stores, where, and how to
        get rid of it. It describes the app as it is built today.
      </p>

      <h2>What the app stores</h2>
      <ul>
        <li><strong>Your plan profile</strong>: age, weight, height, training level, goal and target date.</li>
        <li><strong>Injuries and notes</strong>: any body region you mark as injured, its severity and any note you type. This is health information, and it is only used to adapt your exercises.</li>
        <li><strong>Training activity</strong>: completed exercises, sets, reps, streaks, workout logs and challenge progress.</li>
        <li><strong>Preferences</strong>: language, and the in-app display settings.</li>
      </ul>

      <h2>What it does not collect</h2>
      <p>
        No contacts, location, photos, microphone or camera access, advertising identifiers or
        analytics in this build. There are no third-party trackers, no advertising networks, no
        wallet connections and no blockchain records.
      </p>

      <h2>Where it is stored</h2>
      <ul>
        <li><strong>On your device</strong>: the app keeps a copy in your browser&apos;s local storage so it opens instantly and survives a failed connection.</li>
        <li><strong>In Pi</strong>: when you sign in through Pi, the same records are saved to Pi user state for your Pi account, which is how your data follows you between devices.</li>
        <li><strong>Preview</strong>: the preview build at <code>/preview</code> uses demo data held in memory only. Nothing you do there is saved, anywhere.</li>
      </ul>

      <h2>Who can see it</h2>
      <p>
        Your records are tied to your Pi account and are not shared with other users. Taz Fitness
        does not sell data or share it with third parties. The app does not run a public profile,
        a leaderboard of real people or a social feed.
      </p>

      <h2>Deleting your data</h2>
      <ul>
        <li>Profile → <strong>Reset onboarding</strong> clears your plan on the device.</li>
        <li>Clearing this site&apos;s data in your browser removes the device copy.</li>
        <li>To delete the copy stored in Pi, email <a className="text-primary underline underline-offset-4" href="mailto:mtzyousif@gmail.com">mtzyousif@gmail.com</a> from the address you use with Pi and ask for deletion. Requests are actioned within 30 days.</li>
      </ul>

      <h2>Children</h2>
      <p>Taz Fitness is intended for people aged 16 and over.</p>

      <h2>Changes</h2>
      <p>
        If what the app stores changes, this page changes with it and the date at the top is
        updated. Material changes will also be noted in the app.
      </p>
    </LegalPage>
  )
}
