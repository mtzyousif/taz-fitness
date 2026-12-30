import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage } from "@/components/legal-page"

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms that apply to using Taz Fitness.",
  alternates: { canonical: "/terms/" },
}

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="20 December 2026">
      <p>By using Taz Fitness you agree to these terms.</p>

      <h2>Not medical advice</h2>
      <p>
        Taz Fitness gives general training guidance. It is not medical advice, diagnosis or
        treatment, and it is not a substitute for a doctor or a qualified coach. Talk to a
        healthcare professional before you start a new training programme, especially if you are
        pregnant, recovering from injury or managing a condition. Stop and seek help if you feel
        pain, dizziness or shortness of breath.
      </p>

      <h2>Your responsibility</h2>
      <p>
        You choose the exercises you do and the effort you put in. You are responsible for using
        equipment safely and within your ability. Exercises shown in the app are general
        suggestions; they are not tailored by a human professional.
      </p>

      <h2>Your account</h2>
      <p>
        Sign-in is handled by Pi Network. You are responsible for your Pi account, and Pi&apos;s own
        terms apply to your use of Pi. The app stores the records described in the{" "}
        <Link className="text-primary underline underline-offset-4" href="/privacy/">privacy page</Link>.
      </p>

      <h2>Availability and changes</h2>
      <p>
        The app is provided as it is. Features may change, and the service may be interrupted or
        discontinued. There is no warranty that the app will be uninterrupted or error free, and
        no warranty about fitness results.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Do not attempt to break, overload or reverse the app&apos;s security, and do not use it to
        harm anyone. Access may be withdrawn for misuse.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <a className="text-primary underline underline-offset-4" href="mailto:mtzyousif@gmail.com">mtzyousif@gmail.com</a>.
      </p>
    </LegalPage>
  )
}
