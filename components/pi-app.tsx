"use client"

import { useMemo } from "react"
import { PiAuthProvider, usePiAuth } from "@/contexts/pi-auth-context"
import { AuthLoadingScreen } from "@/components/auth-loading-screen"
import { TazApp } from "@/components/taz/taz-app"
import { LocalStore, SyncedStore, type StorageAdapter, type RemoteStateApi } from "@/lib/taz/storage"

/**
 * The Pi route: sign-in first, then the app with storage that writes to this device and to
 * Pi user state. Nothing here is reachable without a completed Pi sign-in.
 */
function PiGate() {
  const { isAuthenticated, sdk } = usePiAuth()

  const store = useMemo<StorageAdapter>(() => {
    if (!sdk) return new LocalStore()
    return new SyncedStore(sdk.state as unknown as RemoteStateApi)
  }, [sdk])

  if (!isAuthenticated) return <AuthLoadingScreen />
  return <TazApp store={store} mode="pi" />
}

export function PiApp() {
  return (
    <PiAuthProvider>
      <PiGate />
    </PiAuthProvider>
  )
}
