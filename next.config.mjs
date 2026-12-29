/**
 * Taz Fitness is a client-side app exported as static files, so it can be served from
 * GitHub Pages (and later from any static host or container) without a Node server.
 *
 * NEXT_PUBLIC_BASE_PATH is set by the Pages workflow to "/taz-fitness"; locally it is empty.
 * @type {import('next').NextConfig}
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ""

const nextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  // FAST_BUILD=1 skips the type check so a render iteration fits inside one command window.
  // Never set in CI or release builds; the gate and tsc are run separately.
  typescript: process.env.FAST_BUILD === "1" ? { ignoreBuildErrors: true } : undefined,
}

export default nextConfig
