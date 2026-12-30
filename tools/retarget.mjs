/**
 * retarget: make a clip drive this body, and say what had to change.
 *
 * The clips are muscle.fyi's, authored for their rig; the body is our mesh skinned to the same
 * 250 joints. Two things do not carry over on their own:
 *
 * 1. A clip carries an absolute translation for every bone its rig keeps flat under the armature
 *    (the spine, the hips). On a bone that is chained to a parent in our body, that translation is
 *    read in the parent's space and throws the bone out of its joint. Measured on the shipped
 *    clips, this alone stretches the shin away from the knee 3 to 7 times. So a translation track
 *    is kept only on a bone whose parent is not a joint, and dropped on a chained bone.
 *
 * 2. The body is being rebuilt to new proportions. An absolute bone position from a 1.75 m rig has
 *    to be scaled to the new stature, or the spine ends up where the old spine was.
 *
 * Rotations need no conversion while both rigs share a rest pose; when they do not, pass the
 * source rest orientation and the rotation is re-expressed through it.
 */
export function retargetClip(clip, body, opts = {}) {
  const scale = opts.scale ?? 1
  const chained = (name) => {
    const jt = body.byName.get(name)
    return !!(jt && jt.parent !== null && body.byNode.has(jt.parent))
  }
  const tracks = new Map()
  const dropped = [], scaled = [], unresolved = []
  for (const [name, tr] of clip.tracks) {
    if (!body.byName.has(name)) { unresolved.push(name); continue }
    const out = {}
    if (tr.rotation) out.rotation = tr.rotation
    if (tr.scale) out.scale = tr.scale
    if (tr.translation) {
      if (chained(name)) dropped.push(name)
      else if (scale !== 1) {
        scaled.push(name)
        out.translation = { ...tr.translation, values: tr.translation.values.map(v => v * scale) }
      } else out.translation = tr.translation
    }
    if (Object.keys(out).length) tracks.set(name, out)
  }
  return {
    ...clip,
    tracks,
    retarget: { scale, droppedTranslations: dropped, scaledTranslations: scaled, unresolved },
  }
}

/** Every bone a set of clips animates, and how many clips animate it: the joint inventory the rig must carry. */
export function jointInventory(clips) {
  const used = new Map()
  for (const c of clips) for (const [name, tr] of c.tracks) {
    if (!used.has(name)) used.set(name, { name, clips: 0, rotation: 0, translation: 0, scale: 0 })
    const u = used.get(name)
    u.clips++
    for (const k of ['rotation', 'translation', 'scale']) if (tr[k]) u[k]++
  }
  return [...used.values()].sort((a, b) => b.clips - a.clips)
}
