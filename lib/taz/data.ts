import type { Dict, Lang } from "./i18n"
import { CATALOGUE_EXERCISES } from "./exercises-catalogue"
import type { MuscleLayer } from "./muscles"
import { isBodyShape, type BodyShape } from "./shape"
import type { BodyBasics, LoadInput, Screening, Sex } from "./load"
import { clampGoal, type DailyGoal } from "./goals"
import {
  defaultSetup, needsEquipmentReview, owns, sanitizeEquipmentItems, sanitizeSetup,
  type EquipmentId, type EquipmentSetup, type UnitSystem,
} from "./equipment"
import { equipmentNeedsFor, missingEquipmentFor } from "./exercise-equipment"

export const APP_NAME = "Taz Fitness"

// ---------- storage keys ----------
export const KEY_PROFILE = "taz.profile"
export const KEY_SETTINGS = "taz.settings"
export const KEY_PROGRESS = "taz.progress"
export const KEY_COACH = "taz.coach"
export const KEY_CHALLENGES = "taz.challenges"
export const KEY_ONERM = "taz.onerm"

export const LOG_CAP = 60
export const COACH_CAP = 60
export const CHALLENGE_CAP = 40
export const ONERM_CAP = 40
export const NOTE_MAX = 160
export const WEIGHT_CAP = 120
export const MSG_MAX = 400
export const NAME_MAX = 48

// ---------- types ----------
export type Tab = "home" | "workouts" | "coach" | "community" | "profile"
export type RegionId =
  | "neck_shoulders" | "arms" | "chest" | "back" | "core"
  | "glutes" | "quads" | "hamstrings" | "calves" | "feet"
export type Severity = "mild" | "moderate" | "severe"
export type EquipMode = "home" | "gym"
export type Goal = "strength" | "fat_loss" | "endurance" | "general"
export type Level = "beginner" | "intermediate" | "advanced"
export type Difficulty = "beginner" | "intermediate" | "advanced"

export interface Injury {
  region: RegionId
  severity: Severity
  note?: string
}

/** What the plan assistant changed, and why the plan is what it is. */
export interface PlanAdjust {
  /** -1 easier, 0 as written, +1 harder */
  setDelta: number
  /** add one conditioning exercise to every training day */
  cardio: boolean
}

/** The interview answers the coaching engine computes from. */
export interface PlanAnswers {
  goal: Goal
  daysPerWeek: number
  sessionMinutes: number
  experience: Level
  sleepHours: number
  activity: "low" | "moderate" | "high"
  diet: "none" | "vegetarian" | "vegan"
}

export interface Profile {
  onboarded: boolean
  injuries: Injury[]
  equipment: EquipMode
  /**
   * The canonical equipment the user actually ticked, one identity per machine and per cable
   * station. This - not the home/gym mode - decides what the plan and the library may prescribe.
   * Picking "gym" grants nothing: a gym is not a claim about which machines are in it.
   */
  equipmentItems?: EquipmentId[]
  /** the unit their gym reads, the pulley ratio of each cable, and the weight of their own bar */
  equipmentSetup?: EquipmentSetup
  /** true when a saved profile used the old catch-all "machine" item and the user must confirm */
  equipmentReviewNeeded?: boolean
  /** interview answers; absent until the plan interview has been run */
  answers?: PlanAnswers
  /** body weight in kg. Derived from the latest entry in `weights`; when there are no
   *  entries this is the onboarding figure and the plan says so instead of trusting it. */
  weight: number
  /** the weight log, oldest first. Empty means the user has never given the app a weight. */
  weights?: WeightEntry[]
  /** the two daily numbers the user set. Absent means the app's defaults, stated as such. */
  goals?: DailyGoal
  /** the tier this profile resolves to. Absent means the app default (entitled); no screen reads
  /** self-reported build, three bands. Read by the plan, the exercise selection and the figure.
   *  Absent means average; see lib/taz/shape.ts. Never shown back as a label. */
  bodyShape?: BodyShape
  /** the three facts the load model cannot size a weight without: age, sex, height.
   *  All optional and skippable; without them the load card asks for them instead of guessing. */
  body?: BodyBasics
  /** the §5.1 screening answers. Absent means never asked, which the load model treats as
   *  the cautious version: a first-set number, flagged, rather than a wall. */
  screening?: Screening
  level: Level
  goal: Goal
  targetDate: string // YYYY-MM-DD
  plan: PlanAdjust
  createdAt: number
}

export interface Settings {
  lang: Lang
}

/** One body-weight entry. The entries are the record; profile.weight is derived from the
 *  latest one so the plan and the load model read a single number. */
export interface WeightEntry {
  id: string
  at: number
  kg: number
}

export interface WorkoutLogEntry {
  id: string
  at: number
  exerciseId: string
  sets: number
  reps: number
  unit: "reps" | "seconds"
  /** estimated energy for this entry, kcal */
  energy: number
  /**
   * The load actually lifted, stored once in kilograms whatever unit the user typed it in. Absent
   * for a movement that carries no kilograms (body weight, a band, a bike). Without this the
   * coach's "add load at the top of the rep range" rule had nowhere to read from or write to.
   */
  weightKg?: number
  /** the number the user typed, kept so the log reads back the way their gym does */
  weightEntered?: number
  /** which unit `weightEntered` is in; the stored load never changes when the display does */
  weightUnit?: UnitSystem
}

export interface Progress {
  streak: number
  lastWorkoutDate: string // YYYY-MM-DD
  totalReps: number
  /** seconds held across all holds; kept apart from reps on purpose */
  totalHoldSeconds: number
  totalWorkouts: number
  energyDate: string // YYYY-MM-DD
  energyToday: number
  completedToday: string[] // exercise ids
  completedDate: string
  logs: WorkoutLogEntry[]
}

export interface CoachMsg {
  id: string
  role: "user" | "coach"
  text: string
  at: number
}

export interface ChallengeState {
  id: string
  custom: boolean
  name?: string
  durationDays?: number
  goalReps?: number
  /** what counts toward it; custom challenges default to "any" */
  credit?: CreditType
  joinedAt: number
  progressReps: number
}

export interface OneRmRecord {
  id: string
  exerciseId: string
  value: number
  at: number
}

export type BadgeId = "streak7" | "streak30" | "reps1000" | "workouts10" | "firstplan" | "challenger"

// ---------- body regions ----------
export interface RegionDef {
  id: RegionId
  labelKey: keyof Dict
}
export const REGIONS: RegionDef[] = [
  { id: "neck_shoulders", labelKey: "rgNeckShoulders" },
  { id: "arms", labelKey: "rgArms" },
  { id: "chest", labelKey: "rgChest" },
  { id: "back", labelKey: "rgBack" },
  { id: "core", labelKey: "rgCore" },
  { id: "glutes", labelKey: "rgGlutes" },
  { id: "quads", labelKey: "rgQuads" },
  { id: "hamstrings", labelKey: "rgHamstrings" },
  { id: "calves", labelKey: "rgCalves" },
  { id: "feet", labelKey: "rgFeet" },
]
export const REGION_MAP: Record<RegionId, RegionDef> = REGIONS.reduce(
  (m, r) => { m[r.id] = r; return m },
  {} as Record<RegionId, RegionDef>,
)
export const REGION_ID_SET = new Set<string>(REGIONS.map((r) => r.id))
export function isRegion(v: unknown): v is RegionId {
  return typeof v === "string" && REGION_ID_SET.has(v)
}
export function regionLabel(id: RegionId, d: Dict): string {
  const def = REGION_MAP[id]
  return def ? String(d[def.labelKey]) : id
}

// ---------- exercises ----------
export interface Exercise {
  id: string
  name: Record<Lang, string>
  regions: RegionId[]
  /** which of the figure library's 22 muscle layers this works, and how hard, 0..1 */
  muscles?: Partial<Record<MuscleLayer, number>>
  /** the exercises-dataset target this movement was catalogued under, when it came from there */
  target?: string
  // the same thing collapsed onto the ten shapes the current drawing has, intensity 0..1
  heat: Partial<Record<RegionId, number>>
  equipment: "home" | "gym" | "both"
  difficulty: Difficulty
  defaultSets: number
  defaultReps: number
  /** reps, or seconds for a hold */
  unit: "reps" | "seconds"
  /** metabolic equivalent, used only for the energy estimate */
  met: number
  instructions: Record<Lang, string>
  /** one short cue to say out loud; catalogue movements ship without one */
  voiceCue?: Record<Lang, string>
  // alternate exercise id used when this one conflicts with an injury
  swapFor?: string
}

// helper to reduce verbosity for localized single-language fill fallback
function L(en: string, ar: string, zh: string, es: string, hi: string, fr: string): Record<Lang, string> {
  return { en, ar, zh, es, hi, fr }
}

export const EXERCISES: Exercise[] = [
  {
    id: "pushup",
    name: L("Push-up", "تمرين الضغط", "俯卧撑", "Flexión", "पुश-अप", "Pompes"),
    regions: ["chest", "arms", "core"],
    heat: { chest: 0.9, arms: 0.6, neck_shoulders: 0.45, core: 0.4 },
    muscles: { "chest": 0.9, "triceps": 0.6, "anterior-deltoid": 0.45, "abs": 0.4 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 12, unit: "reps", met: 8,
    instructions: L(
      "Hands under shoulders, body in a straight line. Lower your chest to the floor, then press back up.",
      "اليدان أسفل الكتفين والجسم بخط مستقيم. اخفض صدرك نحو الأرض ثم ادفع للأعلى.",
      "双手位于肩下，身体成直线。降低胸部至地面，然后撑起。",
      "Manos bajo los hombros, cuerpo recto. Baja el pecho al suelo y empuja hacia arriba.",
      "हाथ कंधों के नीचे, शरीर सीधी रेखा में। छाती को फर्श तक नीचे लाएँ, फिर ऊपर धकेलें।",
      "Mains sous les épaules, corps aligné. Descendez la poitrine puis remontez.",
    ),
    voiceCue: L("Keep your core tight", "شدّ جذعك", "收紧核心", "Aprieta el núcleo", "कोर टाइट रखें", "Gainez la sangle abdo"),
  },
  {
    id: "squat",
    name: L("Bodyweight squat", "القرفصاء", "自重深蹲", "Sentadilla", "स्क्वैट", "Squat"),
    regions: ["quads", "glutes", "hamstrings", "core"],
    heat: { quads: 0.9, glutes: 0.6, hamstrings: 0.35, core: 0.25 },
    muscles: { "quads": 0.9, "glutes": 0.6, "hamstrings": 0.35, "abs": 0.25 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 15, unit: "reps", met: 5.5,
    instructions: L(
      "Feet shoulder-width. Sit hips back and down until thighs are parallel, then stand tall.",
      "القدمان بعرض الكتفين. أنزل الوركين للخلف والأسفل حتى يوازي الفخذان الأرض ثم قف.",
      "双脚与肩同宽。臀部向后下坐至大腿平行，然后站起。",
      "Pies al ancho de hombros. Baja las caderas hasta que los muslos queden paralelos y sube.",
      "पैर कंधे-चौड़ाई पर। कूल्हों को पीछे-नीचे बैठाएँ जब तक जांघें समानांतर हों, फिर खड़े हों।",
      "Pieds largeur d'épaules. Descendez les hanches jusqu'aux cuisses parallèles puis remontez.",
    ),
    voiceCue: L("Knees track over toes", "الركبتان باتجاه أصابع القدم", "膝盖对准脚尖", "Rodillas hacia los dedos", "घुटने पंजों की दिशा में", "Genoux dans l'axe des orteils"),
    swapFor: "legextension",
  },
  {
    id: "plank",
    name: L("Plank", "البلانك", "平板支撑", "Plancha", "प्लैंक", "Gainage"),
    regions: ["core", "neck_shoulders"],
    heat: { core: 0.7, neck_shoulders: 0.35 },
    muscles: { "abs": 0.7, "obliques": 0.5, "anterior-deltoid": 0.35 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 40, unit: "seconds", met: 3.8,
    instructions: L(
      "Forearms down, body straight from head to heels. Hold and breathe steadily.",
      "الساعدان على الأرض والجسم مستقيم من الرأس للكعبين. اثبت وتنفّس بانتظام.",
      "前臂着地，从头到脚跟保持直线。保持并平稳呼吸。",
      "Antebrazos abajo, cuerpo recto de cabeza a talones. Mantén y respira.",
      "अग्रबाहु नीचे, सिर से एड़ी तक शरीर सीधा। रोकें और सांस लें।",
      "Avant-bras au sol, corps aligné de la tête aux talons. Tenez en respirant.",
    ),
    voiceCue: L("Don't let the hips sag", "لا تُرخِ الوركين", "别塌腰", "No hundas las caderas", "कूल्हे न झुकाएँ", "Ne creusez pas le bas du dos"),
  },
  {
    id: "lunge",
    name: L("Lunge", "الاندفاع", "箭步蹲", "Zancada", "लंज", "Fente"),
    regions: ["quads", "glutes", "hamstrings"],
    heat: { quads: 0.8, glutes: 0.65, hamstrings: 0.35, core: 0.25 },
    muscles: { "quads": 0.8, "glutes": 0.65, "hamstrings": 0.35, "abs": 0.25 },
    equipment: "home", difficulty: "intermediate", defaultSets: 3, defaultReps: 12, unit: "reps", met: 5,
    instructions: L(
      "Step forward and lower until both knees bend to about 90°, then push back.",
      "اخطُ للأمام واخفض حتى تنثني الركبتان بزاوية 90° ثم ادفع للخلف.",
      "向前迈步下蹲至两膝约90°，然后蹬回。",
      "Da un paso adelante y baja hasta 90° en ambas rodillas, luego empuja atrás.",
      "आगे कदम रखें और दोनों घुटने ~90° तक झुकाएँ, फिर वापस धकेलें।",
      "Avancez et descendez jusqu'à 90° aux deux genoux puis repoussez.",
    ),
    voiceCue: L("Chest up, weight in front heel", "ارفع صدرك والثقل على الكعب الأمامي", "挺胸，重心在前脚跟", "Pecho arriba, peso en el talón", "छाती ऊपर, वजन आगे की एड़ी पर", "Poitrine haute, appui sur le talon avant"),
    swapFor: "legextension",
  },
  {
    id: "burpee",
    name: L("Burpee", "البيربي", "波比跳", "Burpee", "बर्पी", "Burpee"),
    regions: ["chest", "quads", "core", "arms"],
    heat: { quads: 0.6, chest: 0.45, core: 0.45, calves: 0.4, arms: 0.35 },
    muscles: { "quads": 0.6, "chest": 0.45, "abs": 0.45, "calves": 0.4, "triceps": 0.35 },
    equipment: "home", difficulty: "advanced", defaultSets: 4, defaultReps: 10, unit: "reps", met: 10,
    instructions: L(
      "Squat, kick to plank, do a push-up, jump feet in, then jump up.",
      "اقرفص، ارمِ القدمين للبلانك، اعمل ضغطة، اسحب القدمين ثم اقفز.",
      "下蹲、跳成平板、做一个俯卧撑、收脚、向上跳。",
      "Sentadilla, salta a plancha, flexión, recoge pies y salta arriba.",
      "स्क्वैट, प्लैंक में कूदें, पुश-अप, पैर अंदर, फिर ऊपर कूदें।",
      "Squat, planche, une pompe, ramenez les pieds puis sautez.",
    ),
    voiceCue: L("Explode on the jump", "انفجر في القفزة", "跳跃要爆发", "Explota en el salto", "कूद में विस्फोट करें", "Explosez sur le saut"),
    swapFor: "jumpingjack",
  },
  {
    id: "jumpingjack",
    name: L("Jumping jack", "قفز المقص", "开合跳", "Salto de tijera", "जंपिंग जैक", "Jumping jack"),
    regions: ["calves", "neck_shoulders", "core"],
    heat: { calves: 0.6, quads: 0.4, neck_shoulders: 0.3 },
    muscles: { "calves": 0.6, "quads": 0.4, "lateral-deltoid": 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 30, unit: "reps", met: 8,
    instructions: L(
      "Jump feet out while raising arms overhead, then back. Keep a steady rhythm.",
      "اقفز بالقدمين للخارج مع رفع الذراعين، ثم عُد. حافظ على إيقاع ثابت.",
      "跳开双脚同时举臂过头，再收回。保持稳定节奏。",
      "Salta abriendo pies y subiendo brazos, luego vuelve. Ritmo constante.",
      "पैर बाहर कूदें और बाहें ऊपर उठाएँ, फिर वापस। स्थिर लय रखें।",
      "Écartez les pieds en levant les bras puis revenez. Rythme régulier.",
    ),
    voiceCue: L("Land softly", "اهبط بلطف", "轻着地", "Aterriza suave", "धीरे उतरें", "Atterrissez en douceur"),
  },
  {
    id: "glutebridge",
    name: L("Glute bridge", "جسر المؤخرة", "臀桥", "Puente de glúteos", "ग्लूट ब्रिज", "Pont fessier"),
    regions: ["glutes", "hamstrings", "core"],
    heat: { glutes: 0.8, hamstrings: 0.45, core: 0.25 },
    muscles: { "glutes": 0.8, "hamstrings": 0.45, "abs": 0.25 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 15, unit: "reps", met: 3.5,
    instructions: L(
      "Lie on your back, knees bent. Drive hips up, squeeze glutes, lower slowly.",
      "استلقِ على ظهرك والركبتان مثنيتان. ادفع الوركين للأعلى واعصر المؤخرة ثم انزل ببطء.",
      "仰卧屈膝。臀部上顶，收紧臀肌，缓慢放下。",
      "Túmbate boca arriba, rodillas flexionadas. Sube caderas, aprieta glúteos y baja lento.",
      "पीठ के बल लेटें, घुटने मुड़े। कूल्हे ऊपर उठाएँ, ग्लूट्स दबाएँ, धीरे नीचे।",
      "Allongé sur le dos, genoux fléchis. Montez les hanches, serrez les fessiers, descendez lentement.",
    ),
    voiceCue: L("Squeeze at the top", "اعصر في الأعلى", "顶端收紧", "Aprieta arriba", "ऊपर दबाएँ", "Serrez en haut"),
  },
  {
    id: "bandrow",
    name: L("Band row", "سحب بالحزام", "弹力带划船", "Remo con banda", "बैंड रो", "Rowing élastique"),
    regions: ["back", "arms", "neck_shoulders"],
    heat: { back: 0.6, arms: 0.4, neck_shoulders: 0.3 },
    muscles: { "lats": 0.6, "rhomboids": 0.6, "biceps": 0.4, "posterior-deltoid": 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 14, unit: "reps", met: 4,
    instructions: L(
      "Anchor the band, pull elbows back squeezing shoulder blades, then return slowly.",
      "ثبّت الحزام واسحب المرفقين للخلف مع عصر لوحي الكتف ثم عُد ببطء.",
      "固定弹力带，肘部后拉夹紧肩胛，再缓慢回放。",
      "Fija la banda, tira de los codos atrás juntando escápulas y vuelve lento.",
      "बैंड को स्थिर करें, कोहनियाँ पीछे खींचें और कंधे की हड्डियाँ दबाएँ, फिर धीरे लौटें।",
      "Fixez l'élastique, tirez les coudes en serrant les omoplates puis relâchez lentement.",
    ),
    voiceCue: L("Lead with the elbows", "ابدأ بالمرفقين", "用肘带动", "Guía con los codos", "कोहनी से नेतृत्व करें", "Tirez avec les coudes"),
  },
  // gym exercises
  {
    id: "benchpress",
    name: L("Bench press", "ضغط الصدر", "卧推", "Press de banca", "बेंच प्रेस", "Développé couché"),
    regions: ["chest", "arms", "neck_shoulders"],
    heat: { chest: 0.9, arms: 0.5, neck_shoulders: 0.5 },
    muscles: { "chest": 0.9, "triceps": 0.5, "anterior-deltoid": 0.5 },
    equipment: "gym", difficulty: "intermediate", defaultSets: 4, defaultReps: 8, unit: "reps", met: 5,
    instructions: L(
      "Lie on the bench, lower the bar to mid-chest with control, then press up.",
      "استلقِ على المقعد، أنزل البار لمنتصف الصدر بتحكّم ثم ادفع.",
      "躺在卧推凳上，控制下放杠铃至胸中部，然后推起。",
      "Túmbate en el banco, baja la barra al centro del pecho y empuja.",
      "बेंच पर लेटें, बार को नियंत्रण से छाती के मध्य तक लाएँ, फिर ऊपर धकेलें।",
      "Allongé sur le banc, descendez la barre au milieu de la poitrine puis poussez.",
    ),
    voiceCue: L("Controlled on the way down", "تحكّم في النزول", "下放要控制", "Controla la bajada", "नीचे आते समय नियंत्रण", "Contrôlez la descente"),
  },
  {
    id: "legpress",
    name: L("Leg press", "ضغط الأرجل", "腿举", "Prensa de piernas", "लेग प्रेस", "Presse à cuisses"),
    regions: ["quads", "glutes", "hamstrings"],
    heat: { quads: 0.9, glutes: 0.5, hamstrings: 0.35 },
    muscles: { "quads": 0.9, "glutes": 0.5, "hamstrings": 0.35 },
    equipment: "gym", difficulty: "intermediate", defaultSets: 4, defaultReps: 10, unit: "reps", met: 5,
    instructions: L(
      "Feet on the platform, lower until knees near 90°, then press without locking out hard.",
      "القدمان على المنصة، أنزل حتى تقترب الركبتان من 90° ثم ادفع دون قفل حاد.",
      "双脚踩平台，下放至膝约90°，然后推起，不要硬锁膝。",
      "Pies en la plataforma, baja hasta ~90° y empuja sin bloquear con fuerza.",
      "पैर प्लेटफॉर्म पर, घुटने ~90° तक नीचे, फिर बिना कठोर लॉक के धकेलें।",
      "Pieds sur la plateforme, descendez vers 90° puis poussez sans verrouiller brutalement.",
    ),
    voiceCue: L("Push through mid-foot", "ادفع من منتصف القدم", "用中足发力", "Empuja con el medio del pie", "मध्य-पैर से धकेलें", "Poussez avec le milieu du pied"),
    swapFor: "legextension",
  },
  {
    id: "legextension",
    name: L("Leg extension", "تمديد الساق", "腿屈伸", "Extensión de piernas", "लेग एक्सटेंशन", "Extension des jambes"),
    regions: ["quads"],
    heat: { quads: 0.9 },
    muscles: { "quads": 0.9 },
    equipment: "gym", difficulty: "beginner", defaultSets: 3, defaultReps: 12, unit: "reps", met: 4,
    instructions: L(
      "Sit with pad on shins. Extend knees smoothly, pause, then lower with control.",
      "اجلس مع الوسادة على الساقين. مدّ الركبتين بسلاسة ثم انزل بتحكّم.",
      "坐姿护垫置于小腿。平稳伸膝，停顿，控制下放。",
      "Sentado con la almohadilla en las espinillas. Extiende rodillas, pausa y baja controlado.",
      "पैड पिंडली पर रखकर बैठें। घुटने सहजता से फैलाएँ, रुकें, नियंत्रण से नीचे लाएँ।",
      "Assis, coussin sur les tibias. Tendez les genoux, pause, descendez en contrôle.",
    ),
    voiceCue: L("No swinging — smooth reps", "بدون تأرجح — تكرارات سلسة", "别借力，动作平稳", "Sin balanceo, reps suaves", "बिना झूले — सहज रेप्स", "Sans à-coups, reps fluides"),
  },
  {
    id: "latpulldown",
    name: L("Lat pulldown", "سحب علوي", "高位下拉", "Jalón al pecho", "लैट पुलडाउन", "Tirage vertical"),
    regions: ["back", "arms", "neck_shoulders"],
    heat: { back: 0.8, arms: 0.45 },
    muscles: { "lats": 0.8, "biceps": 0.45, "rhomboids": 0.35 },
    equipment: "gym", difficulty: "beginner", defaultSets: 4, defaultReps: 10, unit: "reps", met: 4.5,
    instructions: L(
      "Grip wide, pull the bar to your upper chest leading with the elbows, then release slowly.",
      "امسك واسعًا واسحب البار لأعلى صدرك بقيادة المرفقين ثم أفلت ببطء.",
      "宽握，肘部带动将杆拉至上胸，再缓慢回放。",
      "Agarre amplio, baja la barra al pecho alto guiando con codos y suelta lento.",
      "चौड़ी पकड़, कोहनी से बार को ऊपरी छाती तक खींचें, फिर धीरे छोड़ें।",
      "Prise large, tirez la barre vers le haut de la poitrine avec les coudes puis relâchez.",
    ),
    voiceCue: L("Chest proud, no leaning back", "الصدر مرفوع دون ميل للخلف", "挺胸，别后仰", "Pecho firme, sin echarte atrás", "छाती तानें, पीछे न झुकें", "Poitrine sortie, sans vous pencher"),
  },
  {
    id: "shoulderpress",
    name: L("Shoulder press", "ضغط الكتف", "肩上推举", "Press de hombros", "शोल्डर प्रेस", "Développé épaules"),
    regions: ["neck_shoulders", "arms", "core"],
    heat: { neck_shoulders: 0.75, arms: 0.45, core: 0.3 },
    muscles: { "anterior-deltoid": 0.75, "lateral-deltoid": 0.6, "triceps": 0.45, "abs": 0.3 },
    equipment: "both", difficulty: "intermediate", defaultSets: 3, defaultReps: 10, unit: "reps", met: 4.5,
    instructions: L(
      "Press the weights overhead until arms are nearly straight, then lower to ear level.",
      "ادفع الأوزان فوق الرأس حتى تستقيم الذراعان تقريبًا ثم انزل لمستوى الأذن.",
      "将重量推举过头至手臂接近伸直，再降至耳部。",
      "Empuja el peso sobre la cabeza casi hasta extender y baja al nivel de las orejas.",
      "वज़न सिर के ऊपर लगभग सीधा होने तक धकेलें, फिर कान के स्तर तक नीचे।",
      "Poussez les poids au-dessus de la tête presque tendus puis descendez au niveau des oreilles.",
    ),
    voiceCue: L("Ribs down, don't arch", "الأضلاع للأسفل بدون تقوّس", "肋骨下沉，别塌腰", "Costillas abajo, sin arquear", "पसलियाँ नीचे, कमर न मोड़ें", "Côtes basses, sans cambrer"),
    swapFor: "bandrow",
  },
  {
    id: "pikepushup",
    name: L("Pike push-up", "ضغط مقلوب", "屈体俯卧撑", "Flexión pike", "पाइक पुश-अप", "Pompe piquée"),
    regions: ["neck_shoulders", "arms", "core"],
    heat: { neck_shoulders: 0.8, arms: 0.5, core: 0.3 },
    muscles: { "anterior-deltoid": 0.8, "lateral-deltoid": 0.4, "triceps": 0.5, "abs": 0.3 },
    equipment: "home", difficulty: "intermediate", defaultSets: 3, defaultReps: 8, unit: "reps", met: 5,
    instructions: L(
      "From a push-up position walk your feet in and lift your hips so your torso is close to vertical, then lower the top of your head toward the floor and press back up.",
      "من وضع الضغط قرّب رجليك لفوق وارفع وسطك لبقة شبه عمودية، بعدين نزّل مقدمة راسك ناحية الأرض واطلع تاني.",
      "从俯卧撑姿势把脚走近、抬高髋部让上身接近垂直，头顶朝地面下放再撑起。",
      "Desde la posición de flexión, acerca los pies y sube la cadera hasta que el torso quede casi vertical; baja la cabeza y empuja.",
      "पुश-अप स्थिति से पैर पास लाएँ और कूल्हे ऊपर उठाएँ ताकि धड़ लगभग सीधा हो, फिर सिर नीचे लाएँ और ऊपर धकेलें।",
      "Depuis la position de pompe, rapprochez les pieds et montez les hanches pour un buste presque vertical, puis descendez la tête et poussez.",
    ),
    voiceCue: L("Hips high, head light", "وسطك عالي وراسك خفيف", "髋高, 头顶轻", "Cadera alta, cabeza ligera", "कूल्हे ऊँचे, सिर हल्का", "Hanches hautes, tête légère"),
    swapFor: "benchpress",
  },
  {
    id: "chairdip",
    name: L("Chair dip", "غطس على الكرسي", "椅背臂屈伸", "Fondos en silla", "कुर्सी डिप", "Dips sur chaise"),
    regions: ["arms", "chest", "neck_shoulders"],
    heat: { arms: 0.85, chest: 0.4, neck_shoulders: 0.3 },
    muscles: { "triceps": 0.85, "chest": 0.4, "anterior-deltoid": 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 10, unit: "reps", met: 5,
    instructions: L(
      "Hands on the edge of a chair behind you, legs out front, bend the elbows to lower your hips, then press back up without shrugging.",
      "إيديك على حرف كرسي ورا ضهرك ورجليك قدامك، اثني الكوع لتنزيل وسطك واطلع تاني من غير ما ترفع كتفك.",
      "双手撑在身后椅子边缘，腿向前伸，屈肘下放髋部再撑起，别耸肩。",
      "Manos en el borde de una silla detrás, piernas al frente, dobla los codos y empuja sin encoger los hombros.",
      "पीछे कुर्सी के किनारे हाथ रखें, पैर आगे, कोहनी मोड़कर कूल्हे नीचे लाएँ और कंधे चढ़ाए बिना ऊपर धकेलें।",
      "Mains sur le bord d'une chaise derrière vous, jambes devant, pliez les coudes puis poussez sans hausser les épaules.",
    ),
    voiceCue: L("Shoulders down", "كتفك نازل", "肩膀下沉", "Hombros abajo", "कंधे नीचे", "Épaules basses"),
    swapFor: "benchpress",
  },
  {
    id: "superman",
    name: L("Superman hold", "حمل السوبرمان", "超人式", "Superman", "सुपरमैन होल्ड", "Superman"),
    regions: ["back", "glutes"],
    heat: { back: 0.7, glutes: 0.45 },
    muscles: { "lower-back": 0.7, "glutes": 0.45, "rhomboids": 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 20, unit: "seconds", met: 2.5,
    instructions: L(
      "Lying face down, lift your arms and legs a few centimetres off the floor and hold, keeping your neck in line with your spine.",
      "وإنت نايم على بطنك ارفع إيديك ورجليك شوية عن الأرض واثبت، ورقبتك على استقامة ضهرك.",
      "俯卧，把手臂和腿抬离地面几厘米并保持，颈部与脊柱保持一条线。",
      "Boca abajo, levanta brazos y piernas unos centímetros y mantén, con el cuello alineado.",
      "पेट के बल लेटकर हाथ-पैर ज़मीन से थोड़ा उठाकर रोकें, गर्दन रीढ़ की सीध में रहे।",
      "Allongé sur le ventre, soulevez bras et jambes de quelques centimètres et tenez, nuque alignée.",
    ),
    voiceCue: L("Long neck, glutes on", "رقبتك طويلة والمؤخرة مشدودة", "颈部拉长, 臀部收紧", "Cuello largo, glúteos activos", "गर्दन लंबी, ग्लूट्स सक्रिय", "Nuque longue, fessiers serrés"),
    swapFor: "bandrow",
  },
  {
    id: "calfraise",
    name: L("Calf raise", "رفع السمانة", "提踵", "Elevación de gemelos", "काफ रेज़", "Extension mollets"),
    regions: ["calves"],
    heat: { calves: 0.9 },
    muscles: { "calves": 0.9 },
    equipment: "both", difficulty: "beginner", defaultSets: 3, defaultReps: 18, unit: "reps", met: 3.5,
    instructions: L(
      "Rise onto the balls of your feet as high as possible, pause, then lower slowly.",
      "ارتفع على مشط قدميك لأقصى حد ثم انزل ببطء.",
      "尽量踮起脚尖，停顿，再缓慢放下。",
      "Elévate sobre las puntas lo más alto posible, pausa y baja lento.",
      "पंजों के बल जितना हो सके ऊपर उठें, रुकें, धीरे नीचे।",
      "Montez sur la pointe des pieds au maximum, pause, descendez lentement.",
    ),
    voiceCue: L("Full range each rep", "مدى كامل لكل تكرار", "每次全幅度", "Rango completo cada rep", "हर रेप पूर्ण रेंज", "Amplitude complète à chaque rep"),
  },
  {
    id: "deadbug",
    name: L("Dead bug", "الحشرة الميتة", "死虫式", "Dead bug", "डेड बग", "Dead bug"),
    regions: ["core"],
    heat: { core: 0.7 },
    muscles: { "abs": 0.7, "hip-flexors": 0.4 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 12, unit: "reps", met: 3,
    instructions: L(
      "On your back, extend opposite arm and leg while keeping your lower back flat.",
      "على ظهرك، مدّ الذراع والساق المتعاكستين مع إبقاء أسفل الظهر مسطحًا.",
      "仰卧，伸出对侧手臂和腿，保持下背贴地。",
      "Boca arriba, extiende brazo y pierna opuestos manteniendo la lumbar plana.",
      "पीठ के बल, विपरीत हाथ-पैर फैलाएँ, निचली पीठ सपाट रखें।",
      "Sur le dos, tendez bras et jambe opposés en gardant le bas du dos plaqué.",
    ),
    voiceCue: L("Move slow and controlled", "تحرّك ببطء وتحكّم", "缓慢受控", "Muévete lento y controlado", "धीरे और नियंत्रित", "Bougez lentement et contrôlé"),
  },
  {
    id: "gobletsquat",
    name: L("Goblet squat", "قرفصاء بالدمبل", "高脚杯深蹲", "Sentadilla goblet", "गोब्लेट स्क्वैट", "Squat gobelet"),
    regions: ["quads", "glutes", "core"],
    heat: { quads: 0.9, glutes: 0.55, core: 0.35 },
    muscles: { "quads": 0.9, "glutes": 0.55, "abs": 0.35 },
    equipment: "both", difficulty: "beginner", defaultSets: 3, defaultReps: 10, unit: "reps", met: 6,
    instructions: L(
      "Hold one weight at your chest, sit down between your knees and stand back up.",
      "امسك وزن واحد عند صدرك، انزل بين ركبتيك واقف تاني.",
      "在胸前抱一个重量，坐到大腿平行再站起。",
      "Sujeta un peso al pecho, baja entre las rodillas y sube.",
      "एक वज़न छाती पर पकड़ें, घुटनों के बीच बैठें और खड़े हों।",
      "Tenez une charge contre la poitrine, descendez entre les genoux et remontez.",
    ),
    voiceCue: L("Chest up, knees out", "صدرك لفوق والركبتين للخارج", "挺胸, 膝盖外展", "Pecho arriba, rodillas afuera", "छाती ऊपर, घुटने बाहर", "Poitrine haute, genoux vers l'extérieur"),
    swapFor: "squat",
  },
  {
    id: "dbrow",
    name: L("Dumbbell row", "سحب بالدمبل", "哑铃划船", "Remo con mancuerna", "डम्बल रो", "Rowing haltère"),
    regions: ["back", "arms"],
    heat: { back: 0.7, arms: 0.4, neck_shoulders: 0.3 },
    muscles: { "lats": 0.7, "rhomboids": 0.5, "biceps": 0.4, "posterior-deltoid": 0.3 },
    equipment: "both", difficulty: "beginner", defaultSets: 3, defaultReps: 10, unit: "reps", met: 4.5,
    instructions: L(
      "Hinge over with a weight in one hand and pull it to your hip without twisting.",
      "انزل بظهر مستقيم ووزن في إيد واحدة واسحبه ناحية الوسط بدون لف.",
      "屈髋俯身，单手把重量拉到髋部，不要扭转身体。",
      "Inclínate con un peso en una mano y llévalo a la cadera sin girar.",
      "झुकें, एक हाथ में वज़न लेकर उसे कूल्हे तक खींचें, मुड़ें नहीं।",
      "Penchez-vous avec une charge dans une main et tirez vers la hanche sans tourner.",
    ),
    voiceCue: L("Elbow to the hip", "الكوع ناحية الوسط", "肘部拉向髋部", "Codo a la cadera", "कोहनी कूल्हे तक", "Coude vers la hanche"),
    swapFor: "bandrow",
  },
  {
    id: "rdl",
    name: L("Romanian deadlift", "الرفعة الرومانية", "罗马尼亚硬拉", "Peso muerto rumano", "रोमानियन डेडलिफ्ट", "Soulevé de terre roumain"),
    regions: ["hamstrings", "glutes", "back"],
    heat: { hamstrings: 0.85, glutes: 0.6, back: 0.5 },
    muscles: { "hamstrings": 0.85, "glutes": 0.6, "lower-back": 0.5 },
    equipment: "both", difficulty: "intermediate", defaultSets: 3, defaultReps: 8, unit: "reps", met: 6,
    instructions: L(
      "Knees soft, push your hips back with the weight close to your legs, then stand tall.",
      "الركبة شبه مستقيمة، ادفع الوسط للخلف والوزن قريب من رجلك وبعدها قف.",
      "膝盖微屈，把髋部向后推，重量贴近腿，然后站直。",
      "Rodillas suaves, lleva la cadera atrás con el peso cerca de las piernas y sube.",
      "घुटने थोड़े मुड़े, कूल्हे पीछे धकेलें, वज़न पैरों के पास रखें, फिर सीधे खड़े हों।",
      "Genoux souples, poussez les hanches en arrière, charge près des jambes, puis redressez-vous.",
    ),
    voiceCue: L("Hips back, back flat", "الوسط لورا والظهر مستقيم", "髋部后推, 背部挺直", "Cadera atrás, espalda recta", "कूल्हे पीछे, पीठ सीधी", "Hanches en arrière, dos plat"),
    swapFor: "glutebridge",
  },
  {
    // id kept as spelled in existing users' logs; the coach knowledge points at the same string
    id: "inclinpushup",
    name: L("Incline push-up", "ضغط مائل", "上斜俯卧撑", "Flexión inclinada", "इनक्लाइन पुश-अप", "Pompes inclinées"),
    regions: ["chest", "arms", "core"],
    heat: { chest: 0.6, arms: 0.35, neck_shoulders: 0.3 },
    muscles: { "chest": 0.6, "triceps": 0.35, "anterior-deltoid": 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 12, unit: "reps", met: 6,
    instructions: L(
      "Hands on a raised surface, body in a straight line, lower your chest and press back.",
      "اليدين على سطح مرتفع والجسم مستقيم، انزل بصدرك وادفع.",
      "双手放在高处，身体成直线，下压再撑起。",
      "Manos en una superficie elevada, cuerpo recto, baja el pecho y empuja.",
      "हाथ ऊँची सतह पर, शरीर सीधा, छाती नीचे लाएँ और धकेलें।",
      "Mains sur un support surélevé, corps aligné, descendez la poitrine et poussez.",
    ),
    voiceCue: L("Straight line, no sagging", "خط مستقيم بدون هبوط", "身体成直线", "Línea recta, sin hundirse", "सीधी रेखा, न झुकें", "Ligne droite, sans affaissement"),
    swapFor: "pushup",
  },
  {
    id: "invertedrow",
    name: L("Inverted row", "سحب أفقي", "反向划船", "Remo invertido", "इनवर्टेड रो", "Rowing inversé"),
    regions: ["back", "arms", "core"],
    heat: { back: 0.6, arms: 0.45, core: 0.3 },
    muscles: { "lats": 0.6, "rhomboids": 0.55, "biceps": 0.45, "abs": 0.3 },
    equipment: "gym", difficulty: "beginner", defaultSets: 3, defaultReps: 10, unit: "reps", met: 4.5,
    instructions: L(
      "Hang under a fixed bar, keep your body straight and pull your chest to the bar.",
      "اتعلّق تحت بار ثابت، خلّي جسمك مستقيم واسحب صدرك للبار.",
      "挂在固定横杆下，身体挺直，把胸口拉向横杆。",
      "Cuélgate bajo una barra fija, cuerpo recto, lleva el pecho a la barra.",
      "स्थिर बार के नीचे लटकें, शरीर सीधा रखें और छाती बार तक खींचें।",
      "Suspendez-vous sous une barre fixe, corps droit, amenez la poitrine à la barre.",
    ),
    voiceCue: L("Squeeze the shoulder blades", "اضغط لوح الكتف", "夹紧肩胛", "Junta los omóplatos", "कंधे की हड्डियाँ सिकोड़ें", "Serrez les omoplates"),
    swapFor: "bandrow",
  },
  {
    id: "mountainclimber",
    name: L("Mountain climber", "متسلّق الجبال", "登山跑", "Escalador", "माउंटेन क्लाइंबर", "Mountain climber"),
    regions: ["core", "quads", "neck_shoulders"],
    heat: { core: 0.6, neck_shoulders: 0.35, quads: 0.35 },
    muscles: { "abs": 0.6, "hip-flexors": 0.5, "anterior-deltoid": 0.35, "quads": 0.35 },
    equipment: "home", difficulty: "intermediate", defaultSets: 3, defaultReps: 40, unit: "seconds", met: 8,
    instructions: L(
      "From a plank, drive your knees toward your chest alternately at a steady pace.",
      "من وضع البلانك، حرّك ركبتيك ناحية صدرك بالتبادل بسرعة ثابتة.",
      "从平板支撑开始，交替把膝盖收向胸口，保持稳定节奏。",
      "Desde plancha, lleva las rodillas al pecho alternando a ritmo constante.",
      "प्लैंक से बारी-बारी घुटने छाती की ओर लाएँ, एक समान गति से।",
      "En planche, ramenez les genoux vers la poitrine en alternance, à rythme régulier.",
    ),
    voiceCue: L("Hips low, quick feet", "الوسط واطي والحركة سريعة", "髋部放低, 快速交替", "Cadera baja, pies rápidos", "कूल्हे नीचे, तेज़ कदम", "Hanches basses, pieds rapides"),
  },
  {
    id: "sideplank",
    name: L("Side plank", "بلانك جانبي", "侧平板", "Plancha lateral", "साइड प्लैंक", "Planche latérale"),
    regions: ["core", "neck_shoulders"],
    heat: { core: 0.8, glutes: 0.3 },
    muscles: { "obliques": 0.8, "abs": 0.4, "glutes": 0.3 },
    equipment: "home", difficulty: "intermediate", defaultSets: 2, defaultReps: 30, unit: "seconds", met: 3.5,
    instructions: L(
      "On one forearm and the side of your foot, lift your hips into a straight line.",
      "على ساعد واحد وجانب قدمك، ارفع وسطك لحد ما الجسم يبقى خط مستقيم.",
      "用一侧前臂和脚外侧支撑，抬起髋部成直线。",
      "Sobre un antebrazo y el canto del pie, sube la cadera en línea recta.",
      "एक अग्रबाहु और पैर के किनारे पर, कूल्हे उठाकर सीधी रेखा बनाएँ।",
      "Sur un avant-bras et le côté du pied, montez les hanches en ligne droite.",
    ),
    voiceCue: L("Hips high, no rotation", "الوسط عالي بدون لف", "髋部抬高, 不要旋转", "Cadera alta, sin rotar", "कूल्हे ऊँचे, घूमें नहीं", "Hanches hautes, sans rotation"),
  },
  {
    id: "stepup",
    name: L("Step-up", "طلوع على درجة", "登台阶", "Subida al cajón", "स्टेप-अप", "Montée sur banc"),
    regions: ["quads", "glutes", "calves"],
    heat: { quads: 0.8, glutes: 0.7, calves: 0.45 },
    muscles: { "quads": 0.8, "glutes": 0.7, "calves": 0.45 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 10, unit: "reps", met: 5.5,
    instructions: L(
      "Step onto a knee-high surface with one leg and stand up on it, then step down.",
      "اطلع على سطح بارتفاع الركبة برجل واحدة وقف عليه، بعدها انزل.",
      "单腿踏上膝高的台阶并站直，然后下来。",
      "Sube a una superficie a la altura de la rodilla con una pierna y baja.",
      "घुटने तक ऊँची सतह पर एक पैर से चढ़ें, खड़े हों, फिर नीचे उतरें।",
      "Montez sur un support à hauteur de genou sur une jambe, puis descendez.",
    ),
    voiceCue: L("Push through the whole foot", "ادفع بالقدم كلها", "整只脚发力", "Empuja con todo el pie", "पूरे पैर से धकेलें", "Poussez avec tout le pied"),
    swapFor: "lunge",
  },
  // The catalogue movements from hasaneyldrm/exercises-dataset: generated, text only, no media.
  ...CATALOGUE_EXERCISES,
]

export const EXERCISE_MAP: Record<string, Exercise> = EXERCISES.reduce(
  (m, e) => { m[e.id] = e; return m },
  {} as Record<string, Exercise>,
)
export const EXERCISE_ID_SET = new Set<string>(EXERCISES.map((e) => e.id))
export function getExercise(id: string): Exercise | undefined {
  return EXERCISE_MAP[id]
}
export function exName(e: Exercise, l: Lang): string {
  return e.name[l] ?? e.name.en
}
export function exText(rec: Record<Lang, string>, l: Lang): string {
  return rec[l] ?? rec.en
}
export function difficultyLabel(d: Difficulty, dict: Dict): string {
  return d === "beginner" ? dict.diffBeginner : d === "intermediate" ? dict.diffIntermediate : dict.diffAdvanced
}

// ---------- what the user's own equipment can actually do ----------

/** The canonical items this profile owns, already migrated from the old seven-item names. */
export function ownedEquipment(p: Profile): EquipmentId[] {
  return sanitizeEquipmentItems(p.equipmentItems ?? [])
}

/** The unit the user's gym reads. */
export function unitSystemFor(p: Profile): UnitSystem {
  return p.equipmentSetup?.unitSystem ?? "metric"
}

/** The setup, filled in with the defaults for anything a saved profile predates. */
export function setupFor(p: Profile): EquipmentSetup {
  return sanitizeSetup(p.equipmentSetup ?? defaultSetup())
}

/** Can this movement be done with these items? Body weight is always available. */
export function canDo(e: Exercise, items: readonly EquipmentId[]): boolean {
  return owns(items, equipmentNeedsFor(e.id))
}

/**
 * The library for a set of owned items. This is the fix for a home user who ticked only a band and
 * was still shown barbell and machine work: an exercise is listed when its own requirements are
 * met, not when a coarse home/gym mode happens to match.
 */
export function exercisesForEquipment(items: readonly EquipmentId[]): Exercise[] {
  return EXERCISES.filter((e) => canDo(e, items))
}

/** What is missing before this movement can be done. Empty for a movement the user can do. */
export function missingEquipment(e: Exercise, items: readonly EquipmentId[]): EquipmentId[] {
  return missingEquipmentFor(e.id, items)
}

// ---------- plan generation (deterministic, equipment + injury aware) ----------
export type SeverityMap = Map<RegionId, Severity>

export function injuryMap(p: Profile): SeverityMap {
  const m: SeverityMap = new Map()
  const rank: Record<Severity, number> = { mild: 1, moderate: 2, severe: 3 }
  for (const inj of p.injuries) {
    const cur = m.get(inj.region)
    if (!cur || rank[inj.severity] > rank[cur]) m.set(inj.region, inj.severity)
  }
  return m
}

/** How much load on an injured region counts as a conflict, per severity. */
const CONFLICT_HEAT: Record<Severity, number | null> = { mild: null, moderate: 0.6, severe: 0.4 }

export function conflicts(e: Exercise, injuries: SeverityMap): boolean {
  for (const r of e.regions) {
    const sev = injuries.get(r)
    if (!sev) continue
    const threshold = CONFLICT_HEAT[sev]
    if (threshold !== null && (e.heat[r] ?? 0) >= threshold) return true
  }
  return false
}

/** A mild injury keeps the movement and takes one set off it instead. */
export function mildLoad(e: Exercise, injuries: SeverityMap): boolean {
  for (const r of e.regions) {
    if (injuries.get(r) === "mild" && (e.heat[r] ?? 0) >= 0.6) return true
  }
  return false
}

/** Every injured region, whatever the severity. For highlighting the figure. */
export function injuredRegions(p: Profile): Set<RegionId> {
  return new Set(p.injuries.map((i) => i.region))
}

export function primaryRegion(e: Exercise): RegionId {
  let best: RegionId = e.regions[0] ?? "core"
  let bestHeat = -1
  for (const [r, h] of Object.entries(e.heat) as Array<[RegionId, number]>) {
    if (h > bestHeat) { bestHeat = h; best = r }
  }
  return best
}

const BACK_VIEW = new Set<RegionId>(["back", "glutes", "hamstrings", "calves"])

/** The side of the figure that actually shows the muscle this exercise works. */
export function bodyViewFor(e: Exercise): "front" | "back" {
  return BACK_VIEW.has(primaryRegion(e)) ? "back" : "front"
}

/**
 * What the app should show for a movement the user picked, given their injuries.
 *
 * The rule that fixed a shipped defect: a substitute must LEAD with the same region as the movement
 * it replaces. The old fallback took the first movement in the pool that shared ANY region, and a row
 * shares `arms` with a push-up, so for a profile with a back injury every pull in the library opened
 * as a push-up - fourteen of the eighty-seven, all of them training a different region than the card
 * said. `tools/substitution-check.mjs` keeps the rule.
 *
 * When there is no honest substitute the movement is shown as it is and `conflicted` is set, so the
 * screen can say "this loads the region you marked" instead of quietly swapping in something else.
 * A silent swap to the wrong movement is worse than an honest warning.
 */
export interface Adaptation {
  /** the movement the user picked; never replaced, so a screen can always name it */
  clicked: Exercise
  /** what to show and log: the same movement, or a substitute that leads with the same region */
  shown: Exercise
  adapted: boolean
  /** true when the picked movement conflicts with an injury, whether or not it was substituted */
  conflicted: boolean
  /** the injured regions the picked movement works */
  regions: RegionId[]
}

export function adaptationFor(
  e: Exercise,
  p: Profile,
  pool: Exercise[] = exercisesForEquipment(ownedEquipment(p)),
): Adaptation {
  const injuries = injuryMap(p)
  const regions = e.regions.filter((r) => injuries.has(r))
  if (!conflicts(e, injuries)) return { clicked: e, shown: e, adapted: false, conflicted: false, regions: [] }
  // The swap has to be something the person can actually do with the kit they ticked: the old
  // "both or the profile's one of seven" test was the model the equipment branch replaced.
  const kit = ownedEquipment(p)
  const usable = (x: Exercise | undefined): x is Exercise =>
    Boolean(x) && x!.id !== e.id && canDo(x!, kit) && !conflicts(x!, injuries)
  // 1. the movement's own declared swap, when it is usable and stays in the same region
  const declared = e.swapFor ? getExercise(e.swapFor) : undefined
  if (declared && usable(declared) && primaryRegion(declared) === primaryRegion(e)) {
    return { clicked: e, shown: declared, adapted: true, conflicted: true, regions }
  }
  // 2. another movement that leads with the same region - a row may become another row, never a press
  const alt = pool.find((x) => usable(x) && primaryRegion(x) === primaryRegion(e))
  if (alt) return { clicked: e, shown: alt, adapted: true, conflicted: true, regions }
  // 3. nothing honest to swap to: show it, and say it conflicts
  return { clicked: e, shown: e, adapted: false, conflicted: true, regions }
}

/** The older entry point, kept for callers that only need the movement to show. */
export function adaptExercise(
  e: Exercise,
  p: Profile,
  pool: Exercise[] = exercisesForEquipment(ownedEquipment(p)),
): { exercise: Exercise; adapted: boolean } {
  const a = adaptationFor(e, p, pool)
  return { exercise: a.shown, adapted: a.adapted }
}

/** Sets for this exercise after the plan adjustment and any mild injury. */
export function planSets(e: Exercise, p: Profile, injuries: SeverityMap = injuryMap(p)): number {
  const base = e.defaultSets + (p.plan?.setDelta ?? 0) - (mildLoad(e, injuries) ? 1 : 0)
  return clampNum(base, 1, 6, e.defaultSets)
}

/** Reps (or hold seconds) for this exercise after the plan adjustment. */
export function planReps(e: Exercise, p: Profile): number {
  if (e.unit === "seconds") return e.defaultReps
  const mult = (p.plan?.setDelta ?? 0) < 0 ? 0.8 : 1
  return clampNum(Math.round(e.defaultReps * mult), 3, 500, e.defaultReps)
}

export type DayPlan = { rest: boolean; exerciseIds: string[] }

/** 0 = Sunday … 6 = Saturday, in the device's own time zone. */
export function weekdayIndex(d = new Date()): number {
  return d.getDay()
}

const LEVEL_CEILING: Record<Level, Difficulty[]> = {
  beginner: ["beginner"],
  intermediate: ["beginner", "intermediate"],
  advanced: ["beginner", "intermediate", "advanced"],
}

/**
 * The only exercises the plan may use. Every entry is available with the user's equipment,
 * inside their level, and free of every injury conflict. A conflicting exercise is replaced
 * by its declared swap only when that swap is itself available and safe; otherwise it is
 * dropped. Nothing downstream has to re-adapt, which is what produced equipment-violating,
 * still-conflicting and duplicated exercises before.
 */
export function safePool(p: Profile): Exercise[] {
  const injuries = injuryMap(p)
  const allowed = new Set<Difficulty>(LEVEL_CEILING[p.level] ?? LEVEL_CEILING.beginner)
  const out: Exercise[] = []
  const seen = new Set<string>()
  const push = (e: Exercise) => {
    if (seen.has(e.id)) return
    seen.add(e.id)
    out.push(e)
  }
  const items = ownedEquipment(p)
  for (const e of exercisesForEquipment(items)) {
    if (!allowed.has(e.difficulty)) continue
    if (!conflicts(e, injuries)) { push(e); continue }
    const alt = e.swapFor ? getExercise(e.swapFor) : undefined
    if (!alt) continue
    const altUsable = canDo(alt, items)
    if (altUsable && allowed.has(alt.difficulty) && !conflicts(alt, injuries)) push(alt)
  }
  return out
}

export function buildWeekPlan(p: Profile): DayPlan[] {
  const pool = safePool(p)
  const goalRest: Record<Goal, number[]> = {
    strength: [3, 6],
    fat_loss: [6],
    endurance: [6],
    general: [3, 6],
  }
  const restDays = new Set(goalRest[p.goal] ?? [3, 6])
  const perDay = Math.min(
    p.level === "beginner" ? 3 : p.level === "intermediate" ? 4 : 5,
    Math.max(pool.length, 1),
  )
  // both cardio finishers need nothing at all, so the mode no longer decides which one appears
  const cardio = p.plan?.cardio ? getExercise("burpee") : undefined

  const days: DayPlan[] = []
  let cursor = 0
  for (let d = 0; d < 7; d++) {
    if (restDays.has(d) || pool.length === 0) { days.push({ rest: true, exerciseIds: [] }); continue }
    const ids: string[] = []
    // walk the pool once per day: never repeats an exercise inside the same day
    for (let k = 0; k < perDay; k++) {
      const next = pool[cursor % pool.length]
      cursor++
      if (!ids.includes(next.id)) ids.push(next.id)
    }
    if (cardio && !ids.includes(cardio.id)) ids.push(cardio.id)
    days.push({ rest: false, exerciseIds: ids })
  }
  return days
}

/** Today's day of the plan, by the device's weekday. The ids are already safe. */
export function todayPlan(p: Profile): { rest: boolean; exercises: Exercise[] } {
  const week = buildWeekPlan(p)
  const day = week[weekdayIndex()] ?? week[0]
  if (!day || day.rest) return { rest: true, exercises: [] }
  const exercises = day.exerciseIds
    .map((id) => getExercise(id))
    .filter((e): e is Exercise => Boolean(e))
  return { rest: false, exercises }
}

/**
 * Streak = consecutive days the user followed the plan: trained on a training day, or rested
 * on a rest day. Counting rest days is deliberate — the plan prescribes them, so a streak that
 * broke on every rest day punished the user for doing what the app asked.
 */
export function computeStreak(
  p: Profile,
  logs: WorkoutLogEntry[],
  restDays?: Set<number>,
  now = new Date(),
): number {
  const trained = new Set(logs.map((l) => todayKey(new Date(l.at))))
  const week = buildWeekPlan(p)
  const d = new Date(now)
  let streak = 0
  let first = true
  for (let i = 0; i < 400; i++) {
    const key = todayKey(d)
    const rest = restDays ? restDays.has(d.getDay()) : (week[d.getDay()]?.rest ?? false)
    if (trained.has(key) || rest) streak++
    else if (first) { /* today is not over yet */ }
    else break
    first = false
    d.setDate(d.getDate() - 1)
  }
  return streak
}

export function todayExercises(p: Profile): Exercise[] {
  return todayPlan(p).exercises
}

/** Parse YYYY-MM-DD strictly. Returns null for "", "2026-99-99" and other impossible dates
 * instead of the NaN that `new Date(...)` would happily produce. */
export function parseDayKey(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split("-").map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, m - 1, d)
  const t = dt.getTime()
  if (!Number.isFinite(t)) return null
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return t
}

export function isValidDayKey(value: unknown): boolean {
  return parseDayKey(value) !== null
}

// forecast milestone timeline from now → target date
export interface Milestone { pct: number; label: string; date: string }
export function forecastMilestones(targetDate: string, goal: Goal, dict: Dict): Milestone[] {
  const target = parseDayKey(targetDate)
  if (target === null) return []
  const now = Date.now()
  const span = Math.max(target - now, 7 * 86400000)
  const points = [0.25, 0.5, 0.75, 1]
  const goalWord: Record<Goal, string> = {
    strength: dict.obStrength, fat_loss: dict.obFatLoss, endurance: dict.obEndurance, general: dict.obGeneral,
  }
  return points.map((pct) => {
    const dt = new Date(now + span * pct)
    return {
      pct: Math.round(pct * 100),
      label: goalWord[goal],
      date: todayKey(dt),
    }
  })
}

// ---------- energy (estimate, labelled as one everywhere it appears) ----------
/**
 * Standard MET formula: kcal = MET × 3.5 × kg / 200 × minutes.
 * Minutes come from the work time plus a 45 s rest between sets, which is why a
 * heavier user and a longer hold produce a bigger number instead of a flat constant.
 */
export function estimateEnergyKcal(e: Exercise, sets: number, reps: number, weightKg: number): number {
  const s = clampNum(sets, 0, 50, 0)
  const r = clampNum(reps, 0, 5000, 0)
  const kg = clampNum(weightKg, 25, 350, 70)
  const minutes = e.unit === "seconds"
    ? (s * (r + 45)) / 60
    : (s * (r * 3 + 45)) / 60
  return Math.round((e.met * 3.5 * kg) / 200 * minutes)
}

// ---------- 1RM (Epley) ----------
/**
 * Epley's estimate, in kilograms, to one decimal.
 *
 * Two limits the app used to miss: it accepted 1-30 reps, where the estimate drifts far enough to
 * mislead, and it rounded to a whole kilogram, which is not a load any bar can be set to. The
 * estimate stays unrounded here; `loadableEstimate` in the same module turns it into something the
 * user's own equipment can actually be loaded to.
 */
export function estimate1rm(weight: number, reps: number): number {
  const w = clampNum(weight, 0, 1000, 0)
  const r = clampNum(reps, 1, 10, 1)
  if (w <= 0) return 0
  return Math.round(w * (1 + r / 30) * 10) / 10
}

/** The highest number of reps an Epley estimate is offered for. Past ten it is not a 1RM. */
export const ONERM_MAX_REPS = 10

// ---------- solo challenges ----------
/** What counts toward a challenge. Solo only: nobody else is credited. */
export type CreditType = "push" | "squat" | "core" | "any"

const CREDIT_IDS: Record<CreditType, string[]> = {
  push: ["pushup", "benchpress", "shoulderpress"],
  squat: ["squat", "lunge", "legpress", "legextension", "glutebridge"],
  core: ["plank", "deadbug"],
  any: [],
}

export function creditMatches(credit: CreditType, e: Exercise): boolean {
  if (credit === "any") return true
  return CREDIT_IDS[credit].includes(e.id)
}

export interface ChallengeTemplate {
  id: string
  name: Record<Lang, string>
  durationDays: 7 | 14 | 30
  goalReps: number
  credit: CreditType
}
export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    id: "pushup30",
    name: L("30-day push-up", "تحدي الضغط 30 يومًا", "30天俯卧撑", "Flexiones 30 días", "30-दिन पुश-अप", "Pompes 30 jours"),
    durationDays: 30, goalReps: 1500, credit: "push",
  },
  {
    id: "squat14",
    name: L("14-day squat surge", "اندفاع القرفصاء 14 يومًا", "14天深蹲冲刺", "Sentadillas 14 días", "14-दिन स्क्वैट", "Squats 14 jours"),
    durationDays: 14, goalReps: 700, credit: "squat",
  },
  {
    id: "core7",
    name: L("7-day core blast", "انفجار الجذع 7 أيام", "7天核心挑战", "Core 7 días", "7-दिन कोर", "Core 7 jours"),
    durationDays: 7, goalReps: 350, credit: "core",
  },
  {
    id: "fullbody30",
    name: L("30-day full-body", "الجسم كامل 30 يومًا", "30天全身", "Cuerpo completo 30 días", "30-दिन फुल-बॉडी", "Full-body 30 jours"),
    durationDays: 30, goalReps: 2000, credit: "any",
  },
]
export const CHALLENGE_TPL_MAP: Record<string, ChallengeTemplate> = CHALLENGE_TEMPLATES.reduce(
  (m, c) => { m[c.id] = c; return m },
  {} as Record<string, ChallengeTemplate>,
)

export function challengeCredit(state: ChallengeState): CreditType {
  if (state.custom) return state.credit ?? "any"
  return CHALLENGE_TPL_MAP[state.id]?.credit ?? "any"
}

export function challengeGoal(state: ChallengeState): number {
  if (state.custom) return state.goalReps ?? 1000
  return CHALLENGE_TPL_MAP[state.id]?.goalReps ?? 1000
}

export function challengeDays(state: ChallengeState): number {
  if (state.custom) return state.durationDays ?? 30
  return CHALLENGE_TPL_MAP[state.id]?.durationDays ?? 30
}

export function challengeEndsAt(state: ChallengeState): number {
  return state.joinedAt + challengeDays(state) * 86400000
}

export function challengeDaysLeft(state: ChallengeState, now = Date.now()): number {
  return Math.max(0, Math.ceil((challengeEndsAt(state) - now) / 86400000))
}

export function challengeActive(state: ChallengeState, now = Date.now()): boolean {
  return challengeEndsAt(state) > now
}

// ---------- achievements (earned in the app, nothing minted, nothing on a chain) ----------
export interface BadgeDef {
  id: BadgeId
  name: Record<Lang, string>
  criteria: Record<Lang, string>
  hue: number
}
export const BADGES: BadgeDef[] = [
  {
    id: "firstplan",
    name: L("First Steps", "الخطوات الأولى", "第一步", "Primeros Pasos", "पहला कदम", "Premiers Pas"),
    criteria: L("Generate your first plan", "أنشئ خطتك الأولى", "生成你的第一个计划", "Genera tu primer plan", "अपनी पहली योजना बनाएँ", "Générez votre premier plan"),
    hue: 85,
  },
  {
    id: "streak7",
    name: L("7-Day Flame", "شعلة 7 أيام", "7天火焰", "Llama de 7 Días", "7-दिन ज्वाला", "Flamme 7 Jours"),
    criteria: L("Hold a 7-day streak", "حافظ على تتابع 7 أيام", "保持7天连续", "Mantén una racha de 7 días", "7-दिन की स्ट्रीक रखें", "Tenez une série de 7 jours"),
    hue: 40,
  },
  {
    id: "workouts10",
    name: L("Consistent 10", "المنتظم 10", "坚持10次", "Constante 10", "निरंतर 10", "Régulier 10"),
    criteria: L("Complete 10 workouts", "أكمل 10 تمارين", "完成10次训练", "Completa 10 rutinas", "10 वर्कआउट पूरे करें", "Terminez 10 séances"),
    hue: 210,
  },
  {
    id: "reps1000",
    name: L("Rep Machine", "آلة التكرار", "千次机器", "Máquina de Reps", "रेप मशीन", "Machine à Reps"),
    criteria: L("Log 1000 total reps", "سجّل 1000 تكرار", "累计1000次", "Registra 1000 reps", "1000 रेप्स लॉग करें", "Cumulez 1000 reps"),
    hue: 300,
  },
  {
    id: "streak30",
    name: L("30-Day Titan", "عملاق 30 يومًا", "30天泰坦", "Titán de 30 Días", "30-दिन टाइटन", "Titan 30 Jours"),
    criteria: L("Hold a 30-day streak", "حافظ على تتابع 30 يومًا", "保持30天连续", "Mantén una racha de 30 días", "30-दिन की स्ट्रीक रखें", "Tenez une série de 30 jours"),
    hue: 150,
  },
  {
    id: "challenger",
    name: L("Challenger", "المتحدّي", "挑战者", "Retador", "चैलेंजर", "Challenger"),
    criteria: L("Join a solo challenge", "انضم لتحدٍّ فردي", "加入个人挑战", "Únete a un reto", "सोलो चुनौती में शामिल हों", "Rejoignez un défi"),
    hue: 260,
  },
]
export const BADGE_MAP: Record<string, BadgeDef> = BADGES.reduce(
  (m, b) => { m[b.id] = b; return m },
  {} as Record<string, BadgeDef>,
)
export const BADGE_ID_SET = new Set<string>(BADGES.map((b) => b.id))

export function earnedBadgeIds(progress: Progress, challenges: ChallengeState[], hasPlan: boolean): Set<BadgeId> {
  const s = new Set<BadgeId>()
  if (hasPlan) s.add("firstplan")
  if (progress.streak >= 7) s.add("streak7")
  if (progress.streak >= 30) s.add("streak30")
  if (progress.totalWorkouts >= 10) s.add("workouts10")
  if (progress.totalReps >= 1000) s.add("reps1000")
  if (challenges.length > 0) s.add("challenger")
  return s
}

// ---------- helpers ----------
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}
export function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
export function cleanStr(v: unknown, max: number): string {
  if (typeof v !== "string") return ""
  // strip control chars and angle brackets
  return v.replace(/[\u0000-\u001f\u007f<>]/g, "").slice(0, max)
}
/** Day key in the user's own time zone. A UTC key rolls the day over mid-evening for some
 * users and mid-morning for others, which breaks streaks, daily energy and "done today". */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}
export function dayOffsetKey(offset: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return todayKey(d)
}
export function formatNumber(n: number, l: Lang): string {
  try {
    return new Intl.NumberFormat(l === "ar" ? "ar" : l).format(n)
  } catch {
    return String(n)
  }
}
export function formatDate(iso: string, l: Lang): string {
  try {
    return new Date(iso + "T00:00:00").toLocaleDateString(l === "ar" ? "ar" : l, { month: "short", day: "numeric" })
  } catch {
    return iso
  }
}
export function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso + "T00:00:00").getTime()
  const b = new Date(bIso + "T00:00:00").getTime()
  return Math.round((b - a) / 86400000)
}

// ---------- defaults ----------
export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  injuries: [],
  equipment: "home",
  weight: 70,
  level: "beginner",
  goal: "general",
  targetDate: dayOffsetKey(60),
  plan: { setDelta: 0, cardio: false },
  createdAt: 0,
}

export function defaultSettings(lang: Lang): Settings {
  return { lang }
}

export function defaultProgress(): Progress {
  return {
    streak: 0,
    lastWorkoutDate: "",
    totalReps: 0,
    totalHoldSeconds: 0,
    totalWorkouts: 0,
    energyDate: todayKey(),
    energyToday: 0,
    completedToday: [],
    completedDate: todayKey(),
    logs: [],
  }
}

// ---------- sanitizers ----------
export function sanitizeProfile(blob: unknown): Profile {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const injRaw = Array.isArray(b.injuries) ? b.injuries : []
  const injuries: Injury[] = []
  const seen = new Set<string>()
  for (const it of injRaw.slice(0, 12)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    if (!isRegion(o.region)) continue
    if (seen.has(o.region)) continue
    seen.add(o.region)
    const sev = o.severity === "moderate" || o.severity === "severe" ? o.severity : "mild"
    injuries.push({ region: o.region, severity: sev as Severity, note: cleanStr(o.note, NOTE_MAX) || undefined })
  }
  const equipment: EquipMode = b.equipment === "gym" ? "gym" : "home"
  const level: Level = b.level === "intermediate" || b.level === "advanced" ? (b.level as Level) : "beginner"
  const goal: Goal = b.goal === "strength" || b.goal === "fat_loss" || b.goal === "endurance" ? (b.goal as Goal) : "general"
  const targetDate = isValidDayKey(b.targetDate) ? (b.targetDate as string) : DEFAULT_PROFILE.targetDate
  const planRaw = (b.plan && typeof b.plan === "object") ? (b.plan as Record<string, unknown>) : {}
  const ansRaw = (b.answers && typeof b.answers === "object") ? (b.answers as Record<string, unknown>) : null
  const answers: PlanAnswers | undefined = ansRaw
    ? {
        goal: (ansRaw.goal === "strength" || ansRaw.goal === "fat_loss" || ansRaw.goal === "endurance" ? ansRaw.goal : "general") as Goal,
        daysPerWeek: clampNum(ansRaw.daysPerWeek, 2, 6, 3),
        sessionMinutes: clampNum(ansRaw.sessionMinutes, 20, 120, 45),
        experience: (ansRaw.experience === "intermediate" || ansRaw.experience === "advanced" ? ansRaw.experience : "beginner") as Level,
        sleepHours: clampNum(ansRaw.sleepHours, 4, 12, 7),
        activity: (ansRaw.activity === "low" || ansRaw.activity === "high" ? ansRaw.activity : "moderate") as "low" | "moderate" | "high",
        diet: (ansRaw.diet === "vegetarian" || ansRaw.diet === "vegan" ? ansRaw.diet : "none") as "none" | "vegetarian" | "vegan",
      }
    : undefined
  const weightsRaw = Array.isArray(b.weights) ? b.weights : []
  const weights: WeightEntry[] = []
  const seenW = new Set<string>()
  for (const it of weightsRaw.slice(-WEIGHT_CAP)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    const id = cleanStr(o.id, 24) || uid()
    if (seenW.has(id)) continue
    seenW.add(id)
    weights.push({ id, at: clampNum(o.at, 0, 4e12, Date.now()), kg: clampNum(o.kg, 25, 350, 70) })
  }
  weights.sort((x, y) => x.at - y.at)
  // A saved profile may carry the old seven-item names. They are migrated to canonical items;
  // the old catch-all "machine" cannot be resolved to real machines, so it flags a review instead
  // of granting twelve machines the user may not have.
  const equipmentItems = sanitizeEquipmentItems(b.equipmentItems)
  const equipmentSetup = sanitizeSetup(b.equipmentSetup)
  const equipmentReviewNeeded = b.equipmentReviewNeeded === true || needsEquipmentReview(b.equipmentItems)
  return {
    onboarded: b.onboarded === true,
    injuries,
    equipment,
    weight: clampNum(b.weight, 25, 350, 70),
    weights: weights.length ? weights : undefined,
    goals: b.goals && typeof b.goals === "object" ? clampGoal(b.goals as Partial<DailyGoal>) : undefined,
    bodyShape: isBodyShape(b.bodyShape) ? b.bodyShape : undefined,
    body: sanitizeBody(b.body),
    screening: sanitizeScreening(b.screening),
    level,
    goal,
    targetDate,
    plan: {
      setDelta: clampNum(planRaw.setDelta, -1, 1, 0),
      cardio: planRaw.cardio === true,
    },
    equipmentItems,
    equipmentSetup,
    equipmentReviewNeeded,
    answers,
    createdAt: clampNum(b.createdAt, 0, 1e15, 0),
  }
}
/** Age, sex and height, each validated on its own: a bad height must not throw away a good age. */
export function sanitizeBody(blob: unknown): BodyBasics | undefined {
  if (!blob || typeof blob !== "object") return undefined
  const b = blob as Record<string, unknown>
  const out: BodyBasics = {}
  if (b.age !== undefined && b.age !== null && b.age !== "") out.age = clampNum(b.age, 13, 100, 30)
  const sex: Sex | undefined =
    b.sex === "male" || b.sex === "female" || b.sex === "unspecified" ? b.sex : undefined
  if (sex) out.sex = sex
  if (b.heightCm !== undefined && b.heightCm !== null && b.heightCm !== "") {
    out.heightCm = clampNum(b.heightCm, 120, 230, 170)
  }
  return out.age === undefined && out.sex === undefined && out.heightCm === undefined ? undefined : out
}

const SCREEN_YES_NO = new Set(["yes", "no", "unsure", "declined"])
const yn = (v: unknown) => (typeof v === "string" && SCREEN_YES_NO.has(v) ? v : undefined)

/** Screening answers. Anything unrecognised is dropped, which reads as "not answered". */
export function sanitizeScreening(blob: unknown): Screening | undefined {
  if (!blob || typeof blob !== "object") return undefined
  const b = blob as Record<string, unknown>
  const out: Screening = {}
  const symptoms = yn(b.symptoms)
  if (symptoms) out.symptoms = symptoms as Screening["symptoms"]
  const heart = yn(b.heart)
  if (heart) out.heart = heart as Screening["heart"]
  if (b.bp === "normal" || b.bp === "high" || b.bp === "very_high" || b.bp === "unknown" || b.bp === "declined") out.bp = b.bp
  if (b.diabetes === "none" || b.diabetes === "type1" || b.diabetes === "type2" || b.diabetes === "declined") out.diabetes = b.diabetes
  if (b.pregnancy === "na" || b.pregnancy === "pregnant" || b.pregnancy === "postpartum" || b.pregnancy === "declined") out.pregnancy = b.pregnancy
  const joint = yn(b.jointPain)
  if (joint) out.jointPain = joint as Screening["jointPain"]
  if (b.restriction === "none" || b.restriction === "ceiling" || b.restriction === "avoid" || b.restriction === "declined") out.restriction = b.restriction
  if (b.ceilingKg !== undefined && b.ceilingKg !== null && b.ceilingKg !== "") {
    out.ceilingKg = clampNum(b.ceilingKg, 1, 400, 20)
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** The latest logged weight, or undefined when the user has never logged one. */
export function latestWeight(p: Profile): WeightEntry | undefined {
  const list = p.weights ?? []
  return list.length ? list[list.length - 1] : undefined
}

/**
 * True when the number the plan is using is an assumption rather than something the user
 * gave us. The plan says what it assumed instead of quietly using a default.
 */
export function weightIsAssumed(p: Profile): boolean {
  return (p.weights ?? []).length === 0
}

/**
 * Weeks of training the app can actually vouch for: weeks since this profile was created.
 * Not a claim about the user's history before the app met them, which is why an imported or
 * reset profile reads as untrained and the load card says its number is provisional.
 */
export function weeksTraining(p: Profile): number | undefined {
  if (!p.createdAt || p.createdAt <= 0) return undefined
  const ms = Date.now() - p.createdAt
  if (ms < 0) return undefined
  return Math.floor(ms / (7 * 86400000))
}

/**
 * What the load model is given, from what the app already knows. The calibrated 1RM is added
 * by the caller, per exercise, because it is the only part that is per-lift.
 */
export function loadInputFrom(p: Profile, trainingWeeks?: number): Omit<LoadInput, "calibratedOneRm"> {
  return {
    weightKg: p.weight,
    body: p.body ?? {},
    level: p.level,
    trainingWeeks,
    screening: p.screening,
  }
}

export function profileToBlob(p: Profile): Record<string, unknown> {
  return {
    ...p,
    injuries: p.injuries.map((i) => ({ region: i.region, severity: i.severity, note: i.note ?? "" })),
    plan: { setDelta: p.plan.setDelta, cardio: p.plan.cardio },
  }
}

export function sanitizeSettings(blob: unknown, fallbackLang: Lang): Settings {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const lang = (typeof b.lang === "string" && ["en", "ar", "zh", "es", "hi", "fr"].includes(b.lang)) ? (b.lang as Lang) : fallbackLang
  return { lang }
}
export function settingsToBlob(s: Settings): Record<string, unknown> {
  return { lang: s.lang }
}

export function sanitizeProgress(blob: unknown): Progress {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const logsRaw = Array.isArray(b.logs) ? b.logs : []
  const logs: WorkoutLogEntry[] = []
  const seen = new Set<string>()
  for (const it of logsRaw.slice(-LOG_CAP)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    const id = cleanStr(o.id, 24) || uid()
    if (seen.has(id)) continue
    seen.add(id)
    const exerciseId = cleanStr(o.exerciseId, 32)
    if (!EXERCISE_ID_SET.has(exerciseId)) continue
    // a load is stored once in kilograms; the unit the user typed it in rides along for display
    const rawKg = typeof o.weightKg === "number" ? o.weightKg : Number(o.weightKg)
    // two decimals of a kilogram is finer than any plate; keeping the raw float would let a
    // converted pound value drift into the log
    const weightKg = Number.isFinite(rawKg) && rawKg > 0
      ? Math.round(clampNum(rawKg, 0, 1000, 0) * 100) / 100
      : undefined
    const rawEntered = typeof o.weightEntered === "number" ? o.weightEntered : Number(o.weightEntered)
    const weightEntered = weightKg !== undefined && Number.isFinite(rawEntered) && rawEntered > 0
      ? clampNum(rawEntered, 0, 2200, 0)
      : undefined
    const weightUnit: UnitSystem | undefined = weightKg !== undefined
      ? (o.weightUnit === "imperial" ? "imperial" : "metric")
      : undefined
    logs.push({
      id,
      at: clampNum(o.at, 0, 1e15, Date.now()),
      exerciseId,
      sets: clampNum(o.sets, 0, 50, 1),
      reps: clampNum(o.reps, 0, 5000, 0),
      unit: o.unit === "seconds" ? "seconds" : "reps",
      energy: clampNum(o.energy, 0, 5000, 0),
      weightKg,
      weightEntered,
      weightUnit,
    })
  }
  logs.sort((a, b2) => a.at - b2.at)
  const completedRaw = Array.isArray(b.completedToday) ? b.completedToday : []
  const completedToday = completedRaw
    .filter((x): x is string => typeof x === "string" && EXERCISE_ID_SET.has(x))
    .slice(0, 30)
  const dateOr = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : todayKey())
  return {
    streak: clampNum(b.streak, 0, 100000, 0),
    lastWorkoutDate: typeof b.lastWorkoutDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.lastWorkoutDate) ? b.lastWorkoutDate : "",
    totalReps: clampNum(b.totalReps, 0, 1e9, 0),
    totalHoldSeconds: clampNum(b.totalHoldSeconds, 0, 1e9, 0),
    totalWorkouts: clampNum(b.totalWorkouts, 0, 1e7, 0),
    energyDate: dateOr(b.energyDate),
    energyToday: clampNum(b.energyToday, 0, 20000, 0),
    completedToday,
    completedDate: dateOr(b.completedDate),
    logs,
  }
}
export function progressToBlob(p: Progress): Record<string, unknown> {
  return {
    streak: p.streak, lastWorkoutDate: p.lastWorkoutDate, totalReps: p.totalReps,
    totalHoldSeconds: p.totalHoldSeconds, totalWorkouts: p.totalWorkouts,
    energyDate: p.energyDate, energyToday: p.energyToday,
    completedToday: p.completedToday, completedDate: p.completedDate,
    logs: p.logs.map((l) => ({ ...l })),
  }
}

export function sanitizeCoach(blob: unknown): CoachMsg[] {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const raw = Array.isArray(b.items) ? b.items : []
  const out: CoachMsg[] = []
  const seen = new Set<string>()
  for (const it of raw.slice(-COACH_CAP)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    const id = cleanStr(o.id, 24) || uid()
    if (seen.has(id)) continue
    seen.add(id)
    const role = o.role === "coach" ? "coach" : "user"
    const text = cleanStr(o.text, MSG_MAX)
    if (!text) continue
    out.push({ id, role, text, at: clampNum(o.at, 0, 1e15, Date.now()) })
  }
  out.sort((a, b2) => a.at - b2.at)
  return out
}
export function coachToBlob(items: CoachMsg[]): Record<string, unknown> {
  return { items: items.slice(-COACH_CAP).map((m) => ({ ...m })) }
}

export function sanitizeChallenges(blob: unknown): ChallengeState[] {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const raw = Array.isArray(b.items) ? b.items : []
  const out: ChallengeState[] = []
  const seen = new Set<string>()
  for (const it of raw.slice(0, CHALLENGE_CAP)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    const id = cleanStr(o.id, 32)
    if (!id || seen.has(id)) continue
    const custom = o.custom === true
    if (!custom && !CHALLENGE_TPL_MAP[id]) continue
    seen.add(id)
    const credit = o.credit === "push" || o.credit === "squat" || o.credit === "core" || o.credit === "any" ? o.credit : undefined
    out.push({
      id,
      custom,
      name: custom ? cleanStr(o.name, NAME_MAX) : undefined,
      durationDays: custom ? clampNum(o.durationDays, 1, 365, 30) : undefined,
      goalReps: custom ? clampNum(o.goalReps, 1, 1e7, 500) : undefined,
      credit: custom ? (credit ?? "any") : undefined,
      joinedAt: clampNum(o.joinedAt, 0, 1e15, Date.now()),
      progressReps: clampNum(o.progressReps, 0, 1e9, 0),
    })
  }
  return out
}
export function challengesToBlob(items: ChallengeState[]): Record<string, unknown> {
  return { items: items.slice(0, CHALLENGE_CAP).map((c) => ({ ...c })) }
}

export function sanitizeOneRm(blob: unknown): OneRmRecord[] {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const raw = Array.isArray(b.items) ? b.items : []
  const out: OneRmRecord[] = []
  const seen = new Set<string>()
  for (const it of raw.slice(-ONERM_CAP)) {
    if (!it || typeof it !== "object") continue
    const o = it as Record<string, unknown>
    const id = cleanStr(o.id, 24) || uid()
    if (seen.has(id)) continue
    seen.add(id)
    const exerciseId = cleanStr(o.exerciseId, 32)
    out.push({
      id, exerciseId,
      value: clampNum(o.value, 0, 2000, 0),
      at: clampNum(o.at, 0, 1e15, Date.now()),
    })
  }
  out.sort((a, b2) => a.at - b2.at)
  return out
}
export function oneRmToBlob(items: OneRmRecord[]): Record<string, unknown> {
  return { items: items.slice(-ONERM_CAP).map((r) => ({ ...r })) }
}
