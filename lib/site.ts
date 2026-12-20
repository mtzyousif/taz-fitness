/**
 * Site-level constants. The app is exported as static files and served from a sub-path on
 * GitHub Pages, so every absolute asset URL is built from BASE_PATH.
 *
 * NEXT_PUBLIC_BASE_PATH is set to "/taz-fitness" for the Pages build and left empty for
 * local development and for any future root-domain deployment.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || ""

export const SITE = {
  name: "Taz Fitness",
  tagline: "Training plans for home and gym",
  description:
    "Strength, mobility and conditioning plans for home or gym, with a muscle map for every exercise. Built for Pi Browser.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://mtzyousif.github.io/taz-fitness",
  contact: "mtzyousif@gmail.com",
  themeColor: "#17161a",
} as const

/** Prefix a public asset path with the deployment base path. */
export function asset(path: string): string {
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`
}
