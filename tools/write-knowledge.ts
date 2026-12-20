/**
 * Write public/coach/knowledge.json from the bundled knowledge.
 *
 * The app ships the knowledge twice on purpose: compiled in as the offline default (loader.ts
 * falls back to it), and as a static file a newer version can replace without a rebuild. This
 * script keeps the two identical, so the file a phone fetches is exactly the one the app carries.
 *
 *   npx tsx tools/write-knowledge.ts
 */
import { writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { DEFAULT_KNOWLEDGE } from "@/lib/coach/knowledge"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const out = join(root, "public/coach/knowledge.json")
writeFileSync(out, JSON.stringify(DEFAULT_KNOWLEDGE, null, 2) + "\n")
console.log(`wrote ${out}: version ${DEFAULT_KNOWLEDGE.version}, ${DEFAULT_KNOWLEDGE.exercises.length} exercises`)
