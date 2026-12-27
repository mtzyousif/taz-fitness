/**
 * What the log bar opens with, and when it can record.
 *
 * The bar used to open at zero reps with the plan's number only as a grey placeholder, so the
 * log button sat disabled until the person typed a number into a field that already looked
 * filled. One tap could not record a set, and nothing on the screen said why.
 *
 * The rule now: the plan's target is the number the bar opens with, the person can change it,
 * and the button is live whenever the entry is recordable. Keeping the two answers here - the
 * opening entry and whether it can be logged - means the check can run the same function the
 * screen runs instead of reading the screen's source.
 */

export interface LogEntry {
  /** sets recorded by this tap */
  sets: number
  /** reps actually done in each of them */
  reps: number
}

/** The entry the bar opens with for a movement whose plan asks for `targetReps`. */
export function logEntryDefaults(targetReps: number): LogEntry {
  const reps = Number.isFinite(targetReps) ? Math.round(targetReps) : 0
  // One set, never the plan's four: a tap records what was done, not what was planned.
  return { sets: 1, reps: Math.max(0, reps) }
}

/** Whether this entry is something the person actually did, and so can be recorded. */
export function canLog(entry: LogEntry): boolean {
  return entry.sets > 0 && entry.reps > 0
}
