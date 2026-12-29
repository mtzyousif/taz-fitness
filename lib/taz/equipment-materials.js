/**
 * What a piece of equipment is made of, in one table.
 *
 * Two consumers read this file and neither has its own copy of the colours:
 *
 *   tools/build-equipment.mjs  decides which Taz material every mesh of a vendored GYM3D piece
 *                              becomes, and writes that colour into the GLB it exports
 *   components/taz/anatomy-viewer.tsx  builds the actual THREE materials the stage renders with
 *
 * GYM3D names each mesh's material after its finish slot ('powder-coat', 'upholstery', 'uhmw',
 * 'zinc', 'chrome', 'rubber', 'grip-tape') and paints them for a bright showroom. Taz draws on a
 * near-black card with no environment map, so a metal at metalness 0.8 has nothing to reflect and
 * reads flat and dark - measured on the app's own steel prop on 29 Dec. Every slot is therefore
 * mapped onto one of five materials whose values were chosen on that stage, beside the figure.
 *
 * The one non-obvious entry is `footplate`: GYM3D paints its UHMW plastic (a leg press footplate,
 * a sled striker) near-black, which on our card is a hole rather than a surface. It gets its own
 * bucket, lighter and flatter than rubber, so the plate the user pushes against reads as a surface.
 */

/** The five materials an equipment piece can be made of. Values are what the stage was tuned to. */
export const EQUIPMENT_BUCKETS = {
  /** upholstery: seat and back pads, the fabric a body sits on */
  pad: { color: "#5f5b55", metalness: 0.03, roughness: 0.88 },
  /** rubber: bumpers, grip tape, cable sheaths */
  rubber: { color: "#5a6066", metalness: 0.04, roughness: 0.7 },
  /** the plastic surface a hand or a foot pushes against */
  footplate: { color: "#646b71", metalness: 0.02, roughness: 0.85 },
  /** the painted tube frame: every welded 2x3 and 2x4 on a machine */
  frame: { color: "#6f6b66", metalness: 0.15, roughness: 0.6 },
  /** bare metal: shafts, sleeves, chrome, zinc hardware */
  steel: { color: "#b6b0a6", metalness: 0.25, roughness: 0.42 },
}

/**
 * GYM3D's finish slots, in match order. First hit wins, so the specific slots come before the
 * general ones: 'uhmw' must be tested before 'rubber', or a footplate becomes a rubber sheet.
 */
const SLOTS = [
  [/uhmw|foot ?plate|plastic/, "footplate"],
  [/upholst|pad\b|padding|foam/, "pad"],
  [/grip.?tape|rubber/, "rubber"],
  [/powder|frame|paint/, "frame"],
]

/** The Taz material a GYM3D material name becomes. Anything unlisted is bare metal. */
export function bucketForSlot(name) {
  const slot = String(name || "").toLowerCase()
  for (const [pattern, bucket] of SLOTS) if (pattern.test(slot)) return bucket
  return "steel"
}
