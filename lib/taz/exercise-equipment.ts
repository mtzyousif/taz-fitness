/**
 * What each of the 87 movements actually needs, and what its load number means.
 *
 * This is the table the exercise-to-equipment map in the equipment specification of 23 Dec 2026
 * (§6) records, one row per movement. It is deliberately separate from the coaching knowledge: a
 * requirement is a fact about equipment, not a coaching opinion, and it must not be replaceable by
 * publishing a new knowledge file. The coaching knowledge used to carry a `needs` list of the old
 * seven items, which is how a "bodyweight" label ended up on a back extension that needs a roman
 * chair and on a cable row that needs a pulley.
 *
 * `needs` is what the movement cannot be done without. `optional` is what makes it better or is
 * the usual setup, and never gates it. Household items that are genuinely universal - the floor, a
 * wall, a chair, stairs, a table edge - are not equipment: they are named in the movement's own
 * instructions instead, because requiring them would hide a push-up from everyone.
 */
import { satisfies, type EquipmentId, type LoadModel } from "./equipment"

export interface ExerciseEquipment {
  needs: EquipmentId[]
  optional?: EquipmentId[]
  load: LoadModel
}

const BAR = ["barbell_olympic_men", "plates_olympic"] as const
const BAR_AND_RACK = ["barbell_olympic_men", "rack_power", "plates_olympic"] as const

export const EXERCISE_EQUIPMENT: Record<string, ExerciseEquipment> = {
  // ---- body weight: the floor is enough ----
  pushup: { needs: [], load: "none" },
  inclinpushup: { needs: [], optional: ["step_platform", "bench_flat"], load: "none" },
  declinepushup: { needs: [], optional: ["step_platform", "bench_flat"], load: "none" },
  diamondpushup: { needs: [], load: "none" },
  closegrippushup: { needs: [], load: "none" },
  scapulapushup: { needs: [], load: "none" },
  pikepushup: { needs: [], load: "none" },
  // the name is the equipment, but a sturdy chair does the same job as a bench, so neither gates it
  chairdip: { needs: [], optional: ["bench_flat"], load: "none" },
  benchdip: { needs: [], optional: ["bench_flat"], load: "none" },
  squat: { needs: [], load: "none" },
  splitsquat: { needs: [], load: "none" },
  lunge: { needs: [], load: "none" },
  stepup: { needs: [], optional: ["step_platform"], load: "none" },
  calfraise: { needs: [], optional: ["step_platform"], load: "none" },
  glutebridge: { needs: [], load: "none" },
  superman: { needs: [], load: "none" },
  plank: { needs: [], load: "none" },
  sideplank: { needs: [], load: "none" },
  deadbug: { needs: [], load: "none" },
  airbike: { needs: [], load: "none" },
  russiantwist: { needs: [], load: "none" },
  sidehipabduction: { needs: [], load: "none" },
  sidehipadduction: { needs: [], load: "none" },
  necksidestretch: { needs: [], load: "none" },
  jumpingjack: { needs: [], load: "none" },
  mountainclimber: { needs: [], load: "none" },
  burpee: { needs: [], load: "none" },
  bearcrawl: { needs: [], load: "none" },
  run: { needs: [], load: "none" },
  // the heels hook under a bench or a table edge: a sofa or a table counts, so nothing gates it
  inverselegcurl: { needs: [], optional: ["bench_flat"], load: "none" },

  // ---- bands: no kilograms, ever, and an anchor where the movement pulls away from the body ----
  bandbenchpress: { needs: ["band"], load: "band" },
  bandbicepscurl: { needs: ["band"], load: "band" },
  bandhipabduction: { needs: ["band"], load: "band" },
  bandreversefly: { needs: ["band"], optional: ["band_anchor"], load: "band" },
  bandshoulderpress: { needs: ["band"], load: "band" },
  bandshrug: { needs: ["band"], load: "band" },
  bandstifflegdeadlift: { needs: ["band"], load: "band" },
  bandrow: { needs: ["band", "band_anchor"], load: "band" },
  bandpallof: { needs: ["band", "band_anchor"], load: "band" },
  bandpulldown: { needs: ["band", "band_anchor"], load: "band" },
  bandpullthrough: { needs: ["band", "band_anchor"], load: "band" },
  bandtricepsext: { needs: ["band", "band_anchor"], load: "band" },

  // ---- dumbbells: the number is per hand, and a pair moves by two steps ----
  dbcurl: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbhammercurl: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbwristcurl: { needs: ["dumbbells_fixed"], optional: ["bench_flat"], load: "dumbbell_per_hand" },
  dbtricepsext: { needs: ["dumbbells_fixed"], optional: ["bench_flat"], load: "dumbbell_per_hand" },
  dbshrug: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbsidebend: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dblateralraise: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbfrontraise: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbreardeltfly: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbrow: { needs: ["dumbbells_fixed"], optional: ["bench_flat"], load: "dumbbell_per_hand" },
  dbsldl: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbsplitsquat: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  rdl: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  gobletsquat: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  shoulderpress: { needs: ["dumbbells_fixed"], load: "dumbbell_per_hand" },
  dbbenchpress: { needs: ["dumbbells_fixed", "bench_flat"], load: "dumbbell_per_hand" },
  dbfly: { needs: ["dumbbells_fixed", "bench_flat"], load: "dumbbell_per_hand" },
  dbpullover: { needs: ["dumbbells_fixed", "bench_flat"], load: "dumbbell_per_hand" },
  dbcalfraise: { needs: ["dumbbells_fixed"], optional: ["step_platform"], load: "dumbbell_per_hand" },
  dbstepup: { needs: ["dumbbells_fixed", "step_platform"], load: "dumbbell_per_hand" },

  // ---- barbells: the total includes the bar, the plates and the collars ----
  barbellcurl: { needs: [...BAR], load: "barbell_total" },
  barbelldeadlift: { needs: [...BAR], load: "barbell_total" },
  barbellrow: { needs: [...BAR], load: "barbell_total" },
  // a squat racked from the floor is a deadlift: the bar has to come off uprights at shoulder height
  barbellsquat: { needs: [...BAR_AND_RACK], load: "barbell_total" },
  // a bench alone cannot hold the bar. The uprights and safeties are the equipment, not a nicety
  benchpress: { needs: ["barbell_olympic_men", "bench_flat", "rack_power", "plates_olympic"], load: "barbell_total" },
  skullcrusher: { needs: ["ez_bar", "bench_flat"], load: "barbell_total" },

  // ---- pull-up bar ----
  pullup: { needs: ["pullup_bar"], load: "none" },
  chinup: { needs: ["pullup_bar"], load: "none" },
  // an inverted row needs the bar at hip height in a rack; a doorway pull-up bar is above the head
  invertedrow: { needs: [...BAR_AND_RACK], load: "none" },

  // ---- machines: one identity each, and the pin number is the load ----
  legcurl: { needs: ["machine_leg_curl"], load: "machine_stack" },
  legextension: { needs: ["machine_leg_extension"], load: "machine_stack" },
  legpress: { needs: ["machine_leg_press"], load: "machine_stack" },
  machinechestpress: { needs: ["machine_chest_press"], load: "machine_stack" },
  machineshoulderpress: { needs: ["machine_shoulder_press"], load: "machine_stack" },
  machinerow: { needs: ["machine_row"], load: "machine_stack" },
  machinehipabduction: { needs: ["machine_hip_abduction"], load: "machine_stack" },
  machinehipadduction: { needs: ["machine_hip_adduction"], load: "machine_stack" },
  machinelateralraise: { needs: ["machine_lateral_raise"], load: "machine_stack" },
  seatedcalfraise: { needs: ["machine_calf_seated"], optional: ["bench_flat", "dumbbells_fixed"], load: "machine_stack" },
  // the roman chair carries body weight; a plate can be held, but no stack sets the load
  backextension: { needs: ["machine_back_extension"], load: "none" },
  hyperextension: { needs: ["machine_back_extension"], load: "none" },

  // ---- cable stations: a pulley is not a machine, and the ratio decides the load ----
  cablerow: { needs: ["cable_low"], load: "cable_effective" },
  cablepushdown: { needs: ["cable_high"], load: "cable_effective" },
  latpulldown: { needs: ["cable_high"], load: "cable_effective" },

  // ---- cardio ----
  cycling: { needs: ["bike_stationary"], load: "level" },
}

export function exerciseEquipment(id: string): ExerciseEquipment {
  return EXERCISE_EQUIPMENT[id] ?? { needs: [], load: "none" }
}

export function equipmentNeedsFor(id: string): EquipmentId[] {
  return exerciseEquipment(id).needs
}

export function loadModelFor(id: string): LoadModel {
  return exerciseEquipment(id).load
}

/** Which of the movement's requirements the user does not have. Empty means they can do it. */
export function missingEquipmentFor(id: string, owned: readonly EquipmentId[]): EquipmentId[] {
  // The same equivalence owns() applies: a need covered by an adjustable set is not missing.
  return exerciseEquipment(id).needs.filter((need) => !satisfies(owned, need))
}
