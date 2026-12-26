/**
 * Whether this browser can give us a WebGL context at all.
 *
 * Kept in its own module with no three.js import, so the page can ask the question before it
 * pays for the 3D bundle, and so the SVG figure can be the answer when the answer is no.
 */
export function webglAvailable(): boolean {
  if (typeof window === "undefined") return false
  try {
    const canvas = document.createElement("canvas")
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl")
    return context !== null
  } catch {
    return false
  }
}
