/**
 * Knowledge loading: bundled default first, then a newer published version.
 *
 * The bundled knowledge is always present, so the coach works offline and on a cold start.
 * If a static URL serves a higher `version`, the app adopts it and caches it on the device.
 * Nothing else about the app changes when coaching improves - that is the point.
 */
import { DEFAULT_KNOWLEDGE, type CoachKnowledge } from "./knowledge"

const CACHE_KEY = "taz.coach.knowledge"
const REMOTE_PATH = "/coach/knowledge.json"

export interface LoadedKnowledge {
  knowledge: CoachKnowledge
  source: "bundled" | "cache" | "remote"
  version: number
  error?: string
}

function isValid(k: unknown): k is CoachKnowledge {
  if (!k || typeof k !== "object") return false
  const c = k as Partial<CoachKnowledge>
  return (
    typeof c.version === "number" &&
    Number.isFinite(c.version) &&
    Array.isArray(c.exercises) &&
    c.exercises.length > 0 &&
    Array.isArray(c.volume) &&
    c.volume.length > 0 &&
    Array.isArray(c.templates) &&
    c.templates.length > 0 &&
    Array.isArray(c.interview) &&
    c.interview.length > 0 &&
    Boolean(c.progression) &&
    Boolean(c.nutrition) &&
    Array.isArray(c.contraindications)
  )
}

function readCache(): CoachKnowledge | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isValid(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeCache(k: CoachKnowledge) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(k))
  } catch {
    // a cache that cannot be written is not a failure: the bundled copy still works
  }
}

function basePath(): string {
  return process.env.NEXT_PUBLIC_BASE_PATH || ""
}

/**
 * Resolve the knowledge to use. Never throws: any problem returns the best copy already on hand
 * with an `error` string for diagnostics.
 */
export async function loadKnowledge(signal?: AbortSignal): Promise<LoadedKnowledge> {
  const cached = typeof window === "undefined" ? null : readCache()
  const best = cached && cached.version > DEFAULT_KNOWLEDGE.version ? cached : DEFAULT_KNOWLEDGE

  try {
    const res = await fetch(`${basePath()}${REMOTE_PATH}?t=${Date.now()}`, { cache: "no-store", signal })
    if (!res.ok) {
      return { knowledge: best, source: cached === best ? "cache" : "bundled", version: best.version, error: `HTTP ${res.status}` }
    }
    const json: unknown = await res.json()
    if (!isValid(json)) {
      return { knowledge: best, source: cached === best ? "cache" : "bundled", version: best.version, error: "invalid knowledge file" }
    }
    if (json.version <= best.version) {
      return { knowledge: best, source: cached === best ? "cache" : "bundled", version: best.version }
    }
    writeCache(json)
    return { knowledge: json, source: "remote", version: json.version }
  } catch (err) {
    return {
      knowledge: best,
      source: cached === best ? "cache" : "bundled",
      version: best.version,
      error: err instanceof Error ? err.message : "network error",
    }
  }
}

/** Ship the default knowledge as a static file too, so publishing an update is a file swap. */
export function bundledKnowledgeJson(): string {
  return JSON.stringify(DEFAULT_KNOWLEDGE, null, 2)
}
