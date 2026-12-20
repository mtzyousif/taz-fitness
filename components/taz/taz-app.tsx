"use client"

import React, { useState } from "react"
import { TazProvider, useTaz, type AppMode, type TazSeed } from "@/contexts/taz-context"
import { BootErrorScreen, LoadingScreen, StorageNotice, ToastHost } from "@/components/taz/feedback"
import { Onboarding } from "@/components/taz/onboarding"
import { BottomNav, type TabId } from "@/components/taz/bottom-nav"
import { HomeScreen } from "@/components/taz/screen-home"
import { WorkoutsScreen } from "@/components/taz/screen-workouts"
import { CoachScreen } from "@/components/taz/screen-coach"
import { CommunityScreen } from "@/components/taz/screen-community"
import { ProfileScreen } from "@/components/taz/screen-profile"
import { uiFor } from "@/lib/taz/strings"
import type { StorageAdapter } from "@/lib/taz/storage"

function PreviewBanner() {
  const { lang } = useTaz()
  return (
    <div className="sticky top-0 z-[80] bg-primary-soft/90 border-b border-border-gold/40 backdrop-blur">
      <p className="mx-auto max-w-md px-4 py-2 text-center text-[11px] font-semibold text-primary">
        {uiFor(lang).previewBanner}
      </p>
    </div>
  )
}

function AppInner() {
  const { ready, bootError, retryBoot, dict, hasPlan, mode } = useTaz()
  const [tab, setTab] = useState<TabId>("home")

  if (bootError) return <BootErrorScreen onRetry={retryBoot} />
  if (!ready) return <LoadingScreen label={dict.appName} />

  if (!hasPlan) {
    return (
      <div className="min-h-dvh bg-background">
        {mode === "preview" && <PreviewBanner />}
        <Onboarding />
        <StorageNotice />
        <ToastHost />
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background">
      {mode === "preview" && <PreviewBanner />}
      <div className="tz-safe-top" />
      <main className="mx-auto max-w-md">
        {tab === "home" && <HomeScreen onTab={(t) => setTab(t as TabId)} />}
        {tab === "workouts" && <WorkoutsScreen />}
        {tab === "coach" && (
          <div className="h-[calc(100dvh-4.5rem)] flex flex-col">
            <CoachScreen />
          </div>
        )}
        {tab === "community" && <CommunityScreen />}
        {tab === "profile" && <ProfileScreen />}
      </main>
      <BottomNav active={tab} onChange={setTab} />
      <StorageNotice />
      <ToastHost />
    </div>
  )
}

export function TazApp({ store, mode = "pi", seed }: {
  store: StorageAdapter
  mode?: AppMode
  seed?: TazSeed
}) {
  return (
    <TazProvider store={store} mode={mode} seed={seed}>
      <AppInner />
    </TazProvider>
  )
}
