"use client"

import { useEffect, useMemo, useState } from "react"
import { PiAuthProvider, usePiAuth } from "@/contexts/pi-auth-context"
import { AuthLoadingScreen } from "@/components/auth-loading-screen"
import { TazApp } from "@/components/taz/taz-app"
import { LocalStore, SyncedStore, type StorageAdapter, type RemoteStateApi } from "@/lib/taz/storage"
import { PreviewApp } from "@/components/preview-app"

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

/**
 * True only for the SoloHost install (Pi Desktop runs the app on the operator's own
 * machine at http://127.0.0.1:<port>), where Pi sign-in cannot work from that origin and
 * the gate could only ever end in a timeout. Exact hostnames only: the Pages build, Pi
 * Browser and every real domain keep the gate, and nothing a visitor can set turns this on.
 */
function isLocalInstallHost(): boolean {
  if (typeof window === "undefined") return false
  const host = window.location.hostname
  return host === "127.0.0.1" || host === "localhost"
}

export function PiApp() {
  // Rendered on the server as the gate, then swapped on the client for the local install,
  // so the static HTML and the first client render still match.
  const [localInstall, setLocalInstall] = useState(false)
  useEffect(() => setLocalInstall(isLocalInstallHost()), [])

  // A SoloHost judge gets the preview surface, banner and all: demo data, nothing saved,
  // no account invented for them. It must never look like a signed-in user.
  if (localInstall) return <PreviewApp />

  return (
    <PiAuthProvider>
      <PiGate />
    </PiAuthProvider>
  )
}
