/**
 * Lets Node 22 load the vendored GYM3D source unchanged.
 *
 * Every GYM3D piece does `import meta from './meta.json'` with no import attribute, which Node 22
 * rejects (ERR_IMPORT_ATTRIBUTE_MISSING). Rather than edit 82 vendored files - which would make
 * the next upstream diff unreadable - this hook adds the attribute for JSON and nothing else.
 *
 * Used by tools/build-equipment.mjs:
 *   node --experimental-loader ./tools/json-module-loader.mjs tools/build-equipment.mjs
 */
export async function resolve(specifier, context, nextResolve) {
  const resolved = await nextResolve(specifier, context)
  if (resolved.url.endsWith(".json")) {
    return { ...resolved, importAttributes: { ...resolved.importAttributes, type: "json" } }
  }
  return resolved
}
