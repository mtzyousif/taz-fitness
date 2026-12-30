/**
 * The equipment model.
 *
 * The app used to know seven items - body weight, band, dumbbell, barbell, bench, machine,
 * pull-up bar - where "machine" stood for twelve unrelated machines, three cable stations and a
 * bike. A gym user was granted all of them, so the plan could prescribe a leg press in a gym that
 * has no leg press. This module replaces that list with the canonical items the 87 movements
 * actually need, each with its own load model, its own increment and, for a cable station, its own
 * pulley ratio. The numbers come from the equipment specification of 23 Dec 2026
 * (taz-fitness-equipment-spec), which traces every one of them to a published standard or a
 * manufacturer's own sheet.
 *
 * Two rules the rest of the app depends on:
 *  - a load is stored in kilograms and displayed in the unit the user's gym reads;
 *  - an item is owned only when the user ticked it. Nothing is granted by picking "gym".
 */
import type { Lang } from "./i18n"

export type EquipmentId =
  // body weight is the floor: always available, never ticked, never a load in kilograms
  | "bodyweight"
  // bands
  | "band"
  | "band_anchor"
  // free weights
  | "dumbbells_fixed"
  | "dumbbells_adjustable"
  | "ez_bar"
  | "barbell_standard_1in"
  | "barbell_olympic_men"
  | "barbell_olympic_women"
  | "plates_olympic"
  | "collars_iwf"
  // benches, racks, bars
  | "bench_flat"
  | "bench_adjustable"
  | "rack_power"
  | "rack_squat_stand"
  | "pullup_bar"
  // selectorized and plate-loaded machines, one identity each
  | "machine_leg_curl"
  | "machine_leg_extension"
  | "machine_leg_press"
  | "machine_calf_seated"
  | "machine_chest_press"
  | "machine_shoulder_press"
  | "machine_row"
  | "machine_hip_abduction"
  | "machine_hip_adduction"
  | "machine_lateral_raise"
  | "machine_back_extension"
  // cable stations: a pulley is not a machine, and the ratio changes the load
  | "cable_high"
  | "cable_low"
  | "cable_functional"
  // cardio and platform
  | "bike_stationary"
  | "step_platform"

/**
 * What a number means on a given item. The display rules in the specification (§4) follow from
 * this: a barbell total includes bar, plates and collars; a dumbbell number is per hand; a cable
 * number is the load at the handle after the pulley, not the number on the stack.
 */
export type LoadModel =
  | "none"
  | "band"
  | "barbell_total"
  | "dumbbell_per_hand"
  | "machine_stack"
  | "cable_effective"
  | "plate_inventory"
  | "collar"
  | "level"

export type UnitSystem = "metric" | "imperial"
export type EquipmentGroup = "band" | "free_weight" | "bench_rack" | "machine" | "cable" | "cardio" | "platform"

export interface EquipmentSpec {
  id: EquipmentId
  group: EquipmentGroup
  label: Record<Lang, string>
  load: LoadModel
  /** ticking this item also gives the user these: a bar is useless without its plates */
  includes?: EquipmentId[]
  /** a modifier never unlocks a movement on its own */
  modifier?: boolean
  /** bar weight in kg, for the bars whose weight is fixed by a standard */
  barWeightKg?: number
}

const L = (en: string, ar: string, zh: string, es: string, hi: string, fr: string): Record<Lang, string> =>
  ({ en, ar, zh, es, hi, fr })

/**
 * The canonical items, in the order the picker shows them. Every entry the app's 87 movements
 * need is here; the specification's full set of 34 also carries a few items no movement in this
 * catalogue requires (a trap bar, a weighted vest, a GHD), which are left out rather than offered
 * as toggles that change nothing.
 */
export const EQUIPMENT: EquipmentSpec[] = [
  { id: "bodyweight", group: "band", load: "none", label: L("Body weight", "وزن الجسم", "自重", "Peso corporal", "शरीर का वज़न", "Poids du corps") },

  { id: "band", group: "band", load: "band", label: L("Resistance band", "حبل مطاطي", "弹力带", "Banda elástica", "रेज़िस्टेंस बैंड", "Élastique") },
  { id: "band_anchor", group: "band", load: "band", modifier: true, label: L("Band anchor (door, pole)", "تثبيت الحبل (باب أو عمود)", "弹力带固定点（门或柱）", "Anclaje para banda (puerta o poste)", "बैंड एंकर (दरवाज़ा या खंभा)", "Ancrage d'élastique (porte ou poteau)") },

  { id: "dumbbells_fixed", group: "free_weight", load: "dumbbell_per_hand", label: L("Fixed dumbbells", "دمبل ثابت", "固定哑铃", "Mancuernas fijas", "फिक्स्ड डम्बल", "Haltères fixes") },
  { id: "dumbbells_adjustable", group: "free_weight", load: "dumbbell_per_hand", label: L("Adjustable dumbbells", "دمبل قابل للتعديل", "可调哑铃", "Mancuernas ajustables", "एडजस्टेबल डम्बल", "Haltères réglables") },
  { id: "ez_bar", group: "free_weight", load: "barbell_total", barWeightKg: 13.6, label: L("EZ curl bar", "بار متعرج", "EZ 弯举杆", "Barra EZ", "EZ कर्ल बार", "Barre EZ") },
  { id: "barbell_standard_1in", group: "free_weight", load: "barbell_total", barWeightKg: 5, label: L("1-inch home bar", "بار منزلي ١ إنش", "1 英寸家用杠铃杆", "Barra casera de 1 pulgada", "1-इंच होम बार", "Barre maison 1 pouce") },
  { id: "barbell_olympic_men", group: "free_weight", load: "barbell_total", barWeightKg: 20, includes: ["plates_olympic"], label: L("Olympic bar, men's 20 kg", "بار أولمبي رجالي ٢٠ كجم", "男子奥杆 20 公斤", "Barra olímpica masculina 20 kg", "ओलंपिक बार पुरुष 20 किग्रा", "Barre olympique homme 20 kg") },
  { id: "barbell_olympic_women", group: "free_weight", load: "barbell_total", barWeightKg: 15, includes: ["plates_olympic"], label: L("Olympic bar, women's 15 kg", "بار أولمبي نسائي ١٥ كجم", "女子奥杆 15 公斤", "Barra olímpica femenina 15 kg", "ओलंपिक बार महिला 15 किग्रा", "Barre olympique femme 15 kg") },
  { id: "plates_olympic", group: "free_weight", load: "plate_inventory", label: L("Olympic plates", "أقراص أولمبية", "奥杆杠铃片", "Discos olímpicos", "ओलंपिक प्लेट्स", "Disques olympiques") },
  { id: "collars_iwf", group: "free_weight", load: "collar", modifier: true, label: L("Competition collars", "أقفال المنافسة", "比赛卡箍", "Collarines de competición", "कॉलर क्लैंप", "Colliers de compétition") },

  { id: "bench_flat", group: "bench_rack", load: "none", label: L("Flat bench", "مقعد مستوي", "平凳", "Banco plano", "फ्लैट बेंच", "Banc plat") },
  { id: "bench_adjustable", group: "bench_rack", load: "none", label: L("Adjustable bench", "مقعد قابل للتعديل", "可调训练凳", "Banco ajustable", "एडजस्टेबल बेंच", "Banc réglable") },
  { id: "rack_power", group: "bench_rack", load: "none", label: L("Power rack / uprights", "قفص سكوات بحوامل", "深蹲架", "Rack de potencia", "पावर रैक", "Rack de force") },
  { id: "rack_squat_stand", group: "bench_rack", load: "none", label: L("Squat stand", "حامل سكوات", "深蹲支架", "Soporte de sentadillas", "स्क्वाट स्टैंड", "Support de squat") },
  { id: "pullup_bar", group: "bench_rack", load: "none", label: L("Pull-up bar", "بار عقلة", "单杠", "Barra de dominadas", "पुल-अप बार", "Barre de traction") },

  { id: "machine_leg_curl", group: "machine", load: "machine_stack", label: L("Leg curl machine", "جهاز ثني الرجل", "腿弯举机", "Máquina de femoral", "लेग कर्ल मशीन", "Machine à flexion") },
  { id: "machine_leg_extension", group: "machine", load: "machine_stack", label: L("Leg extension machine", "جهاز تمديد الرجل", "腿屈伸机", "Máquina de extensión", "लेग एक्सटेंशन मशीन", "Machine à extension") },
  { id: "machine_leg_press", group: "machine", load: "machine_stack", label: L("Leg press", "جهاز دفع الرجل", "腿举机", "Prensa de piernas", "लेग प्रेस", "Presse à cuisses") },
  { id: "machine_calf_seated", group: "machine", load: "machine_stack", label: L("Seated calf machine", "جهاز بطات جالس", "坐姿提踵机", "Máquina de gemelos", "बैठकर काफ़ मशीन", "Machine mollets assis") },
  { id: "machine_chest_press", group: "machine", load: "machine_stack", label: L("Chest press machine", "جهاز دفع الصدر", "推胸机", "Máquina de pecho", "चेस्ट प्रेस मशीन", "Presse poitrine") },
  { id: "machine_shoulder_press", group: "machine", load: "machine_stack", label: L("Shoulder press machine", "جهاز دفع الكتف", "推肩机", "Máquina de hombro", "शोल्डर प्रेस मशीन", "Presse épaules") },
  { id: "machine_row", group: "machine", load: "machine_stack", label: L("Seated row machine", "جهاز سحب جالس", "坐姿划船机", "Máquina de remo", "सीटेड रो मशीन", "Tirage assis") },
  { id: "machine_hip_abduction", group: "machine", load: "machine_stack", label: L("Hip abduction machine", "جهاز فتح الرجلين", "髋外展机", "Máquina de abductores", "हिप एब्डक्शन मशीन", "Abducteurs") },
  { id: "machine_hip_adduction", group: "machine", load: "machine_stack", label: L("Hip adduction machine", "جهاز ضم الرجلين", "髋内收机", "Máquina de aductores", "हिप एडक्शन मशीन", "Adducteurs") },
  { id: "machine_lateral_raise", group: "machine", load: "machine_stack", label: L("Lateral raise machine", "جهاز رفع جانبي", "侧平举机", "Máquina de elevaciones laterales", "लेटरल रेज़ मशीन", "Machine élévations latérales") },
  { id: "machine_back_extension", group: "machine", load: "none", label: L("Back extension bench (roman chair)", "جهاز تمديد الظهر", "山羊挺身架", "Banco de extensiones lumbares", "बैक एक्सटेंशन बेंच", "Banc lombaire") },

  { id: "cable_high", group: "cable", load: "cable_effective", label: L("Cable station, high pulley", "كابل بكرة عالية", "高位滑轮", "Polea alta", "हाई पुली केबल", "Poulie haute") },
  { id: "cable_low", group: "cable", load: "cable_effective", label: L("Cable station, low pulley", "كابل بكرة منخفضة", "低位滑轮", "Polea baja", "लो पुली केबल", "Poulie basse") },
  { id: "cable_functional", group: "cable", load: "cable_effective", label: L("Functional trainer (dual pulley)", "جهاز كابل مزدوج", "双滑轮综合训练器", "Entrenador funcional", "फंक्शनल ट्रेनर", "Poulie double") },

  { id: "bike_stationary", group: "cardio", load: "level", label: L("Stationary bike", "دراجة ثابتة", "健身车", "Bicicleta estática", "स्टेशनरी बाइक", "Vélo stationnaire") },
  { id: "step_platform", group: "platform", load: "none", label: L("Step or platform, 30-45 cm", "ستب أو منصة ٣٠-٤٥ سم", "踏板或平台 30-45 厘米", "Step o plataforma 30-45 cm", "स्टेप या प्लेटफ़ॉर्म 30-45 सेमी", "Step ou plateforme 30-45 cm") },
]

export const EQUIPMENT_MAP: Record<string, EquipmentSpec> = EQUIPMENT.reduce(
  (m, e) => { m[e.id] = e; return m },
  {} as Record<string, EquipmentSpec>,
)

export const EQUIPMENT_ID_SET = new Set<string>(EQUIPMENT.map((e) => e.id))

export const EQUIPMENT_GROUPS: Array<{ id: EquipmentGroup; label: Record<Lang, string> }> = [
  { id: "free_weight", label: L("Free weights", "أوزان حرة", "自由重量", "Pesas libres", "फ्री वेट", "Poids libres") },
  { id: "bench_rack", label: L("Benches, racks and bars", "مقاعد وحوامل", "训练凳、架与单杠", "Bancos, racks y barras", "बेंच, रैक और बार", "Bancs, racks et barres") },
  { id: "machine", label: L("Machines", "أجهزة", "固定器械", "Máquinas", "मशीनें", "Machines") },
  { id: "cable", label: L("Cable stations", "كابل", "滑轮", "Poleas", "केबल", "Poulies") },
  { id: "band", label: L("Bands", "حبال مطاطية", "弹力带", "Bandas", "बैंड", "Élastiques") },
  { id: "platform", label: L("Step", "ستب", "踏板", "Step", "स्टेप", "Step") },
  { id: "cardio", label: L("Cardio", "كارديو", "有氧", "Cardio", "कार्डियो", "Cardio") },
]

export function equipmentLabel(id: EquipmentId, l: Lang): string {
  return EQUIPMENT_MAP[id]?.label[l] ?? EQUIPMENT_MAP[id]?.label.en ?? id
}

export function isEquipmentId(v: unknown): v is EquipmentId {
  return typeof v === "string" && EQUIPMENT_ID_SET.has(v)
}

// ---------- what the user owns ----------

export type CableId = "cable_high" | "cable_low" | "cable_functional"
export const CABLE_IDS: CableId[] = ["cable_high", "cable_low", "cable_functional"]

export interface EquipmentSetup {
  /** the unit the user's own gym reads: it changes the display, never the stored load */
  unitSystem: UnitSystem
  /** per cable station: 1 means the pin number is the load, 2 means half of it */
  cableRatio: Partial<Record<CableId, 1 | 2>>
  /** the weight of the user's own bar when it is not a standard Olympic bar, in kg */
  barWeightKg: number
}

export function defaultSetup(): EquipmentSetup {
  return { unitSystem: "metric", cableRatio: { cable_high: 2, cable_low: 2, cable_functional: 2 }, barWeightKg: 5 }
}

/** The old seven-item list, and what each one stood for. Used only to read saved profiles. */
const LEGACY: Record<string, EquipmentId[]> = {
  bodyweight: [],
  band: ["band"],
  dumbbell: ["dumbbells_fixed"],
  barbell: ["barbell_olympic_men", "plates_olympic"],
  bench: ["bench_flat"],
  // "machine" was twelve machines, three cable stations and a bike. Guessing which ones a
  // person's gym has is exactly the defect being fixed, so it migrates to nothing and the app
  // asks; a grant here would be a claim about their gym that nothing supports.
  machine: [],
  pullup_bar: ["pullup_bar"],
}

/**
 * Read a stored item list into canonical ids. Accepts the old seven-item names, expands the items
 * that come with another (a bar brings its plates), drops anything unknown and keeps the list
 * whole: the old eight-entry cap could not hold a rack, plates, a bar weight and a step together.
 */
export function sanitizeEquipmentItems(raw: unknown): EquipmentId[] {
  const list = Array.isArray(raw) ? raw : []
  const out: EquipmentId[] = []
  const add = (id: EquipmentId) => {
    if (!out.includes(id)) out.push(id)
    const spec = EQUIPMENT_MAP[id]
    for (const extra of spec?.includes ?? []) if (!out.includes(extra)) out.push(extra)
  }
  for (const value of list.slice(0, 200)) {
    if (typeof value !== "string") continue
    if (value === "bodyweight") continue
    if (isEquipmentId(value)) { add(value); continue }
    for (const id of LEGACY[value] ?? []) add(id)
  }
  return out
}

/** True when a saved profile used an item the new model cannot resolve without asking. */
export function needsEquipmentReview(raw: unknown): boolean {
  const list = Array.isArray(raw) ? raw : []
  return list.some((v) => v === "machine")
}

export function sanitizeSetup(raw: unknown): EquipmentSetup {
  const base = defaultSetup()
  const b = (raw && typeof raw === "object") ? (raw as Record<string, unknown>) : {}
  const unitSystem: UnitSystem = b.unitSystem === "imperial" ? "imperial" : "metric"
  const cableRaw = (b.cableRatio && typeof b.cableRatio === "object") ? (b.cableRatio as Record<string, unknown>) : {}
  const cableRatio: Partial<Record<CableId, 1 | 2>> = {}
  for (const id of CABLE_IDS) {
    const v = cableRaw[id]
    cableRatio[id] = v === 1 ? 1 : v === 2 ? 2 : base.cableRatio[id]
  }
  const bar = typeof b.barWeightKg === "number" && Number.isFinite(b.barWeightKg)
    ? Math.min(30, Math.max(1, Math.round(b.barWeightKg * 10) / 10))
    : base.barWeightKg
  return { unitSystem, cableRatio, barWeightKg: bar }
}

/**
 * Does the user have everything this movement needs? Body weight is always available, and a
 * modifier (an anchor, a collar) only ever adds to an item that is already owned.
 */
/**
 * Items that stand in for one another. An adjustable set covers a movement that asks for a fixed
 * pair - you can dial it to the same weight - and a fixed pair covers a movement that asks for
 * adjustable dumbbells, because the progression is a heavier pair, not a different machine. Without
 * this a user with only adjustable dumbbells was told they were missing dumbbells.
 */
const EQUIVALENT: Partial<Record<EquipmentId, readonly EquipmentId[]>> = {
  dumbbells_fixed: ["dumbbells_adjustable"],
  dumbbells_adjustable: ["dumbbells_fixed"],
}

/** Whether the user's own kit covers one need, either directly or through an equivalent item. */
export function satisfies(owned: readonly EquipmentId[], need: EquipmentId): boolean {
  if (need === "bodyweight") return true
  if (owned.includes(need)) return true
  return (EQUIVALENT[need] ?? []).some((alternative) => owned.includes(alternative))
}

export function owns(items: readonly EquipmentId[], needs: readonly EquipmentId[]): boolean {
  return needs.every((need) => satisfies(items, need))
}

// ---------- loads ----------

export const LB_PER_KG = 2.20462262

/** The smallest real step of each load model, in each unit system (specification §3). */
export const INCREMENT: Record<Exclude<LoadModel, "none" | "band" | "level">, { metric: number; imperial: number }> = {
  barbell_total: { metric: 2.5, imperial: 5 },
  dumbbell_per_hand: { metric: 2.5, imperial: 5 },
  machine_stack: { metric: 5, imperial: 10 },
  cable_effective: { metric: 2.5, imperial: 5 },
  plate_inventory: { metric: 2.5, imperial: 5 },
  collar: { metric: 2.5, imperial: 5.5 },
}

/** A load model that carries kilograms. Bands, body weight and a bike do not. */
export function carriesLoad(model: LoadModel): boolean {
  return model === "barbell_total" || model === "dumbbell_per_hand" || model === "machine_stack"
    || model === "cable_effective" || model === "plate_inventory" || model === "collar"
}

/** One increment in the unit the user reads: 2.5 kg in a metric gym, 5 lb in a US gym. */
export function incrementNative(model: LoadModel, unitSystem: UnitSystem): number {
  if (!carriesLoad(model)) return 0
  return INCREMENT[model as keyof typeof INCREMENT][unitSystem]
}

/** The same increment expressed in kilograms, for anything that has to add it to a stored load. */
export function incrementKg(model: LoadModel, unitSystem: UnitSystem): number {
  const step = incrementNative(model, unitSystem)
  if (step === 0) return 0
  return unitSystem === "metric" ? step : step / LB_PER_KG
}

/** Convert a stored kilogram value into the number the user's gym reads. */
export function toDisplay(kg: number, unitSystem: UnitSystem): number {
  return unitSystem === "metric" ? kg : kg * LB_PER_KG
}

/** Convert a number the user typed into the stored kilogram value. */
export function toKg(value: number, unitSystem: UnitSystem): number {
  return unitSystem === "metric" ? value : value / LB_PER_KG
}

/**
 * The nearest load the equipment can actually be set to. A 1RM or a percentage that cannot be
 * loaded is a wrong answer even when the arithmetic is right, so every prescribed number passes
 * through here. The result is expressed in the display unit and converted back, which is why an
 * imperial gym gets 135 lb and not 134.9.
 */
export function roundToStep(kg: number, model: LoadModel, unitSystem: UnitSystem): number {
  const step = incrementNative(model, unitSystem)
  if (!(step > 0) || !(kg > 0)) return Math.max(0, Math.round(kg * 10) / 10)
  // round in the unit the gym reads, then store the kilograms: rounding the kilograms by a step
  // converted from pounds is how a US gym ends up being told to load 136.1 lb
  const display = toDisplay(kg, unitSystem)
  const rounded = Math.round(display / step) * step
  return Math.round(toKg(rounded, unitSystem) * 100) / 100
}

/** "60 kg", "62.5 kg", "135 lb" - never "60.0 kg", and never a number without its unit. */
export function formatLoad(kg: number, unitSystem: UnitSystem): { value: string; unit: string; text: string } {
  const display = toDisplay(kg, unitSystem)
  const rounded = Math.round(display * 10) / 10
  const value = Number.isInteger(rounded) ? String(rounded) : String(rounded)
  const unit = unitSystem === "metric" ? "kg" : "lb"
  return { value, unit, text: `${value} ${unit}` }
}

/** A cable shows the load at the handle; the number on the stack is the pin. */
export function effectiveFromPin(pinKg: number, ratio: number): number {
  return ratio >= 2 ? pinKg / 2 : pinKg
}

export function pinFromEffective(effectiveKg: number, ratio: number): number {
  return ratio >= 2 ? effectiveKg * 2 : effectiveKg
}

/** The station a movement's needs name, if it names one. */
export function cableStationFor(needs: readonly EquipmentId[]): EquipmentId | null {
  return needs.find((need) => need === "cable_high" || need === "cable_low" || need === "cable_functional") ?? null
}

export function cableRatioFor(id: EquipmentId, setup: EquipmentSetup): number {
  if (id !== "cable_high" && id !== "cable_low" && id !== "cable_functional") return 1
  return setup.cableRatio[id] ?? 2
}

/**
 * The lightest load the user's own equipment can be set to, which is where a beginner starts
 * (specification §5): the empty bar, the lightest dumbbell, the lowest pin. Null when the movement
 * carries no kilograms at all.
 */
export function startingLoadKg(
  model: LoadModel,
  items: readonly EquipmentId[],
  setup: EquipmentSetup,
  /** the station the movement actually uses; the ratio belongs to the station, not to the model */
  station?: EquipmentId | null,
): number | null {
  const imperial = setup.unitSystem === "imperial"
  switch (model) {
    case "barbell_total": {
      if (items.includes("barbell_olympic_men")) return 20
      if (items.includes("barbell_olympic_women")) return 15
      if (items.includes("ez_bar")) return 13.6
      if (items.includes("barbell_standard_1in")) return setup.barWeightKg
      return null
    }
    case "dumbbell_per_hand":
      return imperial ? toKg(5, "imperial") : 2.5
    case "machine_stack":
      return imperial ? toKg(10, "imperial") : 5
    case "cable_effective": {
      const plate = imperial ? 10 : 5
      // The ratio is the station's own: a functional trainer can be 2:1 while the high pulley is
      // 1:1, and the old line hard-coded 2 for the trainer and took the largest ratio of whatever
      // else was owned, which is neither station's ratio.
      const ratio = station
        ? cableRatioFor(station, setup)
        : Math.max(...CABLE_IDS.filter((c) => items.includes(c)).map((c) => cableRatioFor(c, setup)), 1)
      return effectiveFromPin(plate, ratio)
    }
    case "plate_inventory":
    case "collar":
      return 0
    default:
      return null
  }
}

/** The model a load is entered under: a barbell movement on a cable station is still a cable. */
export function modelForEquipment(id: EquipmentId): LoadModel {
  return EQUIPMENT_MAP[id]?.load ?? "none"
}

/**
 * The pill on a movement's card: the implement first, the support second, so a bench press reads
 * "Olympic bar · Flat bench" and never "Flat bench · Olympic bar". It reads the same canonical ids
 * the plan gates on, so the pill cannot claim kit the movement does not use.
 */
const PILL_ORDER: EquipmentGroup[] = ["free_weight", "machine", "cable", "bench_rack", "band", "platform", "cardio"]

/** "Olympic bar, men's 20 kg" reads as "Olympic bar" on a pill; the rest is on the picker. */
function shortLabel(id: string, lang: Lang): string {
  const label = equipmentLabel(id as EquipmentId, lang)
  const cut = label.split(/[,(]/)[0].trim()
  return cut || label
}

export function equipmentPill(needs: readonly string[] | undefined, lang: Lang): string | null {
  const list = (needs ?? []).filter((n) => n !== "bodyweight")
  if (list.length === 0) return null
  const rank = (id: string) => {
    const group = EQUIPMENT_MAP[id]?.group
    const index = group ? PILL_ORDER.indexOf(group) : -1
    return index < 0 ? PILL_ORDER.length : index
  }
  const ordered = [...list].sort((a, b) => rank(a) - rank(b))
  return ordered.map((id) => shortLabel(id, lang)).join(" · ")
}
