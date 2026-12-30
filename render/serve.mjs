import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join } from "node:path"
const ROOT = "/tmp/tf"
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".wasm": "application/wasm" }
const s = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname)
    const f = join(ROOT, p === "/" ? "/render/index.html" : p)
    const b = await readFile(f)
    res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "content-length": String(b.length) })
    res.end(b)
  } catch (e) { res.writeHead(404); res.end("no " + req.url) }
})
s.listen(0, "127.0.0.1", () => console.log(s.address().port))
