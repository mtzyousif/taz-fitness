import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join } from "node:path"
const ROOT = "/tmp/tf"
const TYPES = { ".html": "text/html", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".ico": "image/x-icon", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".wasm": "application/wasm" }
const s = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname)
    if (p === "/taz-fitness" || p.startsWith("/taz-fitness/")) p = p.slice("/taz-fitness".length) || "/"
    if (p.endsWith("/")) p += "index.html"
    const f = join(ROOT, p === "/" ? "/render/index.html" : p.startsWith("/render") ? p : "/out" + p)
    const b = await readFile(f)
    res.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream", "content-length": String(b.length) })
    res.end(b)
  } catch (e) { res.writeHead(404); res.end("no " + req.url) }
})
s.listen(0, "127.0.0.1", () => console.log(s.address().port))
