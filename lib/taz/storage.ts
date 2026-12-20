/**
 * Storage for Taz Fitness.
 *
 * Every read and write goes through a StorageAdapter, and the app is given one by the
 * route that mounts it:
 *
 *   MemoryStore  - nothing is persisted. Used by /preview, whose demo data must never
 *                  touch a real account.
 *   LocalStore   - this browser's localStorage only.
 *   SyncedStore  - localStorage write-through, then Pi user state, merged by save time.
 *
 * The device copy is written first and synchronously. A Pi backend that is slow, offline
 * or unavailable can therefore never take the user's data with it, and a failed remote
 * read falls back to the device copy instead of looking like a brand new user.
 */

export interface StorageRecord {
  blob: Record<string, unknown>
}

export interface StorageAdapter {
  readonly kind: "memory" | "local" | "synced"
  get(key: string): Promise<StorageRecord | null>
  set(key: string, blob: Record<string, unknown>): Promise<void>
  flush(): Promise<void>
  /** Optional: tells the UI when saving has stopped working. Returns an unsubscribe. */
  subscribe?(listener: (trouble: boolean) => void): () => void
}

/** Language is device-level, not account-level, so it is readable before hydration. */
export const LANG_KEY = "taz.lang"

const NS = "taz.fitness.v1."
const SAVED_AT = "_savedAt"

function stamp(blob: Record<string, unknown>): Record<string, unknown> {
  return { ...blob, [SAVED_AT]: Date.now() }
}

function savedAt(blob: Record<string, unknown> | null): number {
  if (!blob) return 0
  const v = blob[SAVED_AT]
  return typeof v === "number" && Number.isFinite(v) ? v : 0
}

function readDevice(key: string): StorageRecord | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(NS + key)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return null
    return { blob: parsed as Record<string, unknown> }
  } catch {
    return null
  }
}

function writeDevice(key: string, blob: Record<string, unknown>): boolean {
  if (typeof window === "undefined") return false
  try {
    window.localStorage.setItem(NS + key, JSON.stringify(blob))
    return true
  } catch {
    return false
  }
}

export class MemoryStore implements StorageAdapter {
  readonly kind = "memory" as const
  private mem = new Map<string, Record<string, unknown>>()

  async get(key: string): Promise<StorageRecord | null> {
    const blob = this.mem.get(key)
    return blob ? { blob } : null
  }
  async set(key: string, blob: Record<string, unknown>): Promise<void> {
    this.mem.set(key, stamp(blob))
  }
  async flush(): Promise<void> {}
}

export class LocalStore implements StorageAdapter {
  readonly kind = "local" as const

  async get(key: string): Promise<StorageRecord | null> {
    return readDevice(key)
  }
  async set(key: string, blob: Record<string, unknown>): Promise<void> {
    if (!writeDevice(key, stamp(blob))) {
      throw new Error("Device storage rejected the write")
    }
  }
  async flush(): Promise<void> {}
}

/** The shape of Pi user state that this app uses (a subset of the Pi SDK surface). */
export interface RemoteStateApi {
  get(key: string): Promise<{ blob: Record<string, unknown> } | null>
  set(key: string, blob: Record<string, unknown>): Promise<void>
}

export class SyncedStore implements StorageAdapter {
  readonly kind = "synced" as const
  private remote: RemoteStateApi
  private queue = new Map<string, Record<string, unknown>>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private listeners = new Set<(trouble: boolean) => void>()
  private trouble = false

  constructor(remote: RemoteStateApi) {
    this.remote = remote
  }

  subscribe(listener: (trouble: boolean) => void): () => void {
    this.listeners.add(listener)
    listener(this.trouble)
    return () => { this.listeners.delete(listener) }
  }

  private setTrouble(value: boolean) {
    if (value === this.trouble) return
    this.trouble = value
    for (const l of this.listeners) l(value)
  }

  async get(key: string): Promise<StorageRecord | null> {
    const local = readDevice(key)
    let remote: StorageRecord | null = null
    try {
      const rec = await this.remote.get(key)
      remote = rec && rec.blob ? { blob: rec.blob } : null
    } catch (err) {
      // The device copy is the source of truth when the backend cannot answer.
      if (local) {
        this.setTrouble(true)
        return local
      }
      throw err
    }

    if (!remote) return local
    if (savedAt(local?.blob ?? null) > savedAt(remote.blob)) return local
    // Adopt the newer server copy into the device mirror.
    writeDevice(key, remote.blob)
    return remote
  }

  async set(key: string, blob: Record<string, unknown>): Promise<void> {
    const stamped = stamp(blob)
    const stored = writeDevice(key, stamped)
    try {
      await this.remote.set(key, stamped)
      this.queue.delete(key)
      if (stored) this.setTrouble(this.queue.size > 0)
    } catch (err) {
      this.queue.set(key, stamped)
      this.setTrouble(true)
      this.schedule()
      if (!stored) throw err
    }
  }

  async flush(): Promise<void> {
    for (const [key, blob] of Array.from(this.queue.entries())) {
      try {
        await this.remote.set(key, blob)
        this.queue.delete(key)
      } catch {
        // stays queued; the next flush retries
      }
    }
    this.setTrouble(this.queue.size > 0)
  }

  private schedule() {
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      void this.flush()
    }, 5000)
  }
}
