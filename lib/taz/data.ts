import type { Dict, Lang } from "./i18n"

export const APP_NAME = "Taz Fitness"

// ---------- storage keys ----------
export const KEY_PROFILE = "taz.profile"
export const KEY_SETTINGS = "taz.settings"
export const KEY_PROGRESS = "taz.progress"
export const KEY_COACH = "taz.coach"
export const KEY_CHALLENGES = "taz.challenges"
export const KEY_ONERM = "taz.onerm"
export const KEY_BADGES = "taz.badges"

export const LOG_CAP = 60
export const COACH_CAP = 60
export const CHALLENGE_CAP = 40
export const ONERM_CAP = 40
export const NOTE_MAX = 160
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

export interface Profile {
  onboarded: boolean
  injuries: Injury[]
  equipment: EquipMode
  age: number
  weight: number
  height: number
  level: Level
  goal: Goal
  targetDate: string // YYYY-MM-DD
  createdAt: number
}

export interface Settings {
  lang: Lang
  web3Enabled: boolean
  walletAddress: string
  walletKind: "" | "metamask" | "walletconnect"
}

export interface WorkoutLogEntry {
  id: string
  at: number
  exerciseId: string
  sets: number
  reps: number
  kcal: number
}

export interface Progress {
  streak: number
  lastWorkoutDate: string // YYYY-MM-DD
  totalReps: number
  totalWorkouts: number
  calorieGoal: number
  caloriesDate: string // YYYY-MM-DD
  caloriesToday: number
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
  // heatmap intensity per region 0..1
  heat: Partial<Record<RegionId, number>>
  equipment: "home" | "gym" | "both"
  difficulty: Difficulty
  defaultSets: number
  defaultReps: number
  kcalPerSet: number
  instructions: Record<Lang, string>
  voiceCue: Record<Lang, string>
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
    heat: { chest: 0.9, arms: 0.65, core: 0.45, neck_shoulders: 0.4 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 12, kcalPerSet: 8,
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
    heat: { quads: 0.9, glutes: 0.75, hamstrings: 0.5, core: 0.35 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 15, kcalPerSet: 9,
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
    heat: { core: 0.95, neck_shoulders: 0.4, arms: 0.3 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 40, kcalPerSet: 5,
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
    heat: { quads: 0.8, glutes: 0.7, hamstrings: 0.55, calves: 0.3 },
    equipment: "home", difficulty: "intermediate", defaultSets: 3, defaultReps: 12, kcalPerSet: 8,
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
    heat: { chest: 0.6, quads: 0.7, core: 0.6, arms: 0.5, calves: 0.4 },
    equipment: "home", difficulty: "advanced", defaultSets: 4, defaultReps: 10, kcalPerSet: 14,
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
    heat: { calves: 0.7, neck_shoulders: 0.5, core: 0.35, quads: 0.4 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 30, kcalPerSet: 7,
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
    heat: { glutes: 0.9, hamstrings: 0.6, core: 0.4 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 15, kcalPerSet: 6,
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
    heat: { back: 0.85, arms: 0.6, neck_shoulders: 0.45 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 14, kcalPerSet: 7,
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
    heat: { chest: 0.95, arms: 0.6, neck_shoulders: 0.5 },
    equipment: "gym", difficulty: "intermediate", defaultSets: 4, defaultReps: 8, kcalPerSet: 10,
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
    heat: { quads: 0.9, glutes: 0.7, hamstrings: 0.5, calves: 0.3 },
    equipment: "gym", difficulty: "intermediate", defaultSets: 4, defaultReps: 10, kcalPerSet: 11,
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
    heat: { quads: 0.85 },
    equipment: "gym", difficulty: "beginner", defaultSets: 3, defaultReps: 12, kcalPerSet: 7,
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
    heat: { back: 0.9, arms: 0.6, neck_shoulders: 0.45 },
    equipment: "gym", difficulty: "beginner", defaultSets: 4, defaultReps: 10, kcalPerSet: 9,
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
    heat: { neck_shoulders: 0.9, arms: 0.6, core: 0.35 },
    equipment: "both", difficulty: "intermediate", defaultSets: 3, defaultReps: 10, kcalPerSet: 8,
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
    id: "calfraise",
    name: L("Calf raise", "رفع السمانة", "提踵", "Elevación de gemelos", "काफ रेज़", "Extension mollets"),
    regions: ["calves"],
    heat: { calves: 0.9 },
    equipment: "both", difficulty: "beginner", defaultSets: 3, defaultReps: 18, kcalPerSet: 5,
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
    heat: { core: 0.85 },
    equipment: "home", difficulty: "beginner", defaultSets: 3, defaultReps: 12, kcalPerSet: 5,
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

// exercises available for an equipment mode
export function exercisesForMode(mode: EquipMode): Exercise[] {
  return EXERCISES.filter((e) => e.equipment === "both" || e.equipment === mode)
}

// ---------- plan generation (deterministic, injury + equipment aware) ----------
export function injuredRegions(p: Profile): Set<RegionId> {
  const s = new Set<RegionId>()
  for (const inj of p.injuries) {
    if (inj.severity !== "mild") s.add(inj.region)
  }
  return s
}

// returns true if exercise conflicts with an injured region (moderate/severe) with meaningful load
export function conflicts(e: Exercise, injured: Set<RegionId>): boolean {
  for (const r of e.regions) {
    if (injured.has(r) && (e.heat[r] ?? 0) >= 0.6) return true
  }
  return false
}

// adapt an exercise around injuries: swap if conflicting and a safer swap exists
export function adaptExercise(e: Exercise, injured: Set<RegionId>): { exercise: Exercise; adapted: boolean } {
  if (!conflicts(e, injured)) return { exercise: e, adapted: false }
  if (e.swapFor) {
    const alt = getExercise(e.swapFor)
    if (alt && !conflicts(alt, injured)) return { exercise: alt, adapted: true }
  }
  // find any non-conflicting exercise sharing a region and same-ish equipment
  const alt = EXERCISES.find(
    (x) => x.id !== e.id && !conflicts(x, injured) && x.regions.some((r) => e.regions.includes(r)),
  )
  if (alt) return { exercise: alt, adapted: true }
  return { exercise: e, adapted: false }
}

export type DayPlan = { rest: boolean; exerciseIds: string[] }

// build a 7-day plan seeded on profile; index 0 = today's focus start
export function buildWeekPlan(p: Profile): DayPlan[] {
  const pool = exercisesForMode(p.equipment)
  const injured = injuredRegions(p)
  const safePool = pool.map((e) => adaptExercise(e, injured).exercise)
  // dedupe by id preserving order
  const seen = new Set<string>()
  const uniq: Exercise[] = []
  for (const e of safePool) {
    if (!seen.has(e.id)) { seen.add(e.id); uniq.push(e) }
  }
  const goalRest: Record<Goal, number[]> = {
    strength: [3, 6],
    fat_loss: [6],
    endurance: [6],
    general: [3, 6],
  }
  const restDays = new Set(goalRest[p.goal] ?? [3, 6])
  const perDay = p.level === "beginner" ? 3 : p.level === "intermediate" ? 4 : 5
  const days: DayPlan[] = []
  let cursor = 0
  for (let d = 0; d < 7; d++) {
    if (restDays.has(d)) { days.push({ rest: true, exerciseIds: [] }); continue }
    const ids: string[] = []
    for (let k = 0; k < perDay && uniq.length > 0; k++) {
      ids.push(uniq[cursor % uniq.length].id)
      cursor++
    }
    days.push({ rest: false, exerciseIds: ids })
  }
  return days
}

// today's plan = first non-rest day of the week plan
export function todayExercises(p: Profile): Exercise[] {
  const week = buildWeekPlan(p)
  const first = week.find((d) => !d.rest)
  const injured = injuredRegions(p)
  const ids = first ? first.exerciseIds : []
  return ids.map((id) => {
    const e = getExercise(id)
    if (!e) return null
    return adaptExercise(e, injured).exercise
  }).filter(Boolean) as Exercise[]
}

// forecast milestone timeline from now → target date
export interface Milestone { pct: number; label: string; date: string }
export function forecastMilestones(targetDate: string, goal: Goal, dict: Dict): Milestone[] {
  const now = Date.now()
  const target = new Date(targetDate + "T00:00:00").getTime()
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
      date: dt.toISOString().slice(0, 10),
    }
  })
}

// ---------- 1RM (Epley) ----------
export function estimate1rm(weight: number, reps: number): number {
  const w = clampNum(weight, 0, 1000, 0)
  const r = clampNum(reps, 1, 30, 1)
  if (w <= 0) return 0
  return Math.round(w * (1 + r / 30))
}

// ---------- challenge templates ----------
export interface ChallengeTemplate {
  id: string
  name: Record<Lang, string>
  durationDays: 7 | 14 | 30
  goalReps: number
  baseParticipants: number
}
export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    id: "pushup30",
    name: L("30-day push-up", "تحدي الضغط 30 يومًا", "30天俯卧撑", "Flexiones 30 días", "30-दिन पुश-अप", "Pompes 30 jours"),
    durationDays: 30, goalReps: 1500, baseParticipants: 842,
  },
  {
    id: "squat14",
    name: L("14-day squat surge", "اندفاع القرفصاء 14 يومًا", "14天深蹲冲刺", "Sentadillas 14 días", "14-दिन स्क्वैट", "Squats 14 jours"),
    durationDays: 14, goalReps: 700, baseParticipants: 521,
  },
  {
    id: "core7",
    name: L("7-day core blast", "انفجار الجذع 7 أيام", "7天核心挑战", "Core 7 días", "7-दिन कोर", "Core 7 jours"),
    durationDays: 7, goalReps: 350, baseParticipants: 1203,
  },
  {
    id: "fullbody30",
    name: L("30-day full-body", "الجسم كامل 30 يومًا", "30天全身", "Cuerpo completo 30 días", "30-दिन फुल-बॉडी", "Full-body 30 jours"),
    durationDays: 30, goalReps: 2000, baseParticipants: 668,
  },
]
export const CHALLENGE_TPL_MAP: Record<string, ChallengeTemplate> = CHALLENGE_TEMPLATES.reduce(
  (m, c) => { m[c.id] = c; return m },
  {} as Record<string, ChallengeTemplate>,
)

// fake leaderboard rivals (deterministic)
export const RIVALS = [
  { name: "Nadia", base: 0.92 },
  { name: "Marcus", base: 0.81 },
  { name: "Wei", base: 0.74 },
  { name: "Sofia", base: 0.63 },
  { name: "Amir", base: 0.55 },
  { name: "Léa", base: 0.44 },
]

// ---------- NFT badges ----------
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
    criteria: L("Join a community challenge", "انضم لتحدٍّ مجتمعي", "加入社区挑战", "Únete a un reto", "समुदाय चुनौती में शामिल हों", "Rejoignez un défi"),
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
 * users and mid-morning for others, which breaks streaks, daily calories and "done today". */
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
export function calorieGoalFor(p: Profile): number {
  const base: Record<Goal, number> = { strength: 400, fat_loss: 550, endurance: 500, general: 450 }
  const levelMul: Record<Level, number> = { beginner: 0.85, intermediate: 1, advanced: 1.15 }
  return Math.round((base[p.goal] ?? 450) * (levelMul[p.level] ?? 1))
}

export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  injuries: [],
  equipment: "home",
  age: 28,
  weight: 70,
  height: 172,
  level: "beginner",
  goal: "general",
  targetDate: dayOffsetKey(60),
  createdAt: 0,
}

export function defaultSettings(lang: Lang): Settings {
  return { lang, web3Enabled: false, walletAddress: "", walletKind: "" }
}

export function defaultProgress(): Progress {
  return {
    streak: 0,
    lastWorkoutDate: "",
    totalReps: 0,
    totalWorkouts: 0,
    calorieGoal: 450,
    caloriesDate: todayKey(),
    caloriesToday: 0,
    completedToday: [],
    completedDate: todayKey(),
    logs: [],
  }
}

// ---------- coach (deterministic rule engine) ----------
export interface CoachReply {
  text: string
  swapRegion?: RegionId
  adjust?: "easier" | "cardio" | null
}

const REGION_HINTS: Record<RegionId, string[]> = {
  neck_shoulders: ["neck", "shoulder", "رقبة", "كتف", "肩", "颈", "hombro", "cuello", "गर्दन", "कंधा", "épaule", "cou"],
  arms: ["arm", "elbow", "bicep", "ذراع", "مرفق", "手臂", "肘", "brazo", "codo", "बाँह", "कोहनी", "bras", "coude"],
  chest: ["chest", "pec", "صدر", "胸", "pecho", "छाती", "poitrine"],
  back: ["back", "lower back", "ظهر", "背", "espalda", "पीठ", "dos"],
  core: ["core", "ab", "stomach", "جذع", "بطن", "核心", "腹", "abdomen", "núcleo", "कोर", "पेट", "abdo", "ventre"],
  glutes: ["glute", "butt", "مؤخرة", "臀", "glúteo", "ग्लूट", "fessier"],
  quads: ["quad", "thigh", "فخذ", "大腿", "cuádriceps", "muslo", "क्वाड", "जांघ", "quadriceps", "cuisse"],
  hamstrings: ["hamstring", "أوتار", "腘绳", "isquio", "हैमस्ट्रिंग", "ischio"],
  calves: ["calf", "calves", "سمانة", "小腿", "gemelo", "पिंडली", "mollet"],
  feet: ["foot", "feet", "ankle", "قدم", "كاحل", "脚", "踝", "pie", "tobillo", "पैर", "टखना", "pied", "cheville"],
}
const KNEE_HINTS = ["knee", "ركبة", "膝", "rodilla", "घुटना", "genou"]

export function coachRespond(input: string, dict: Dict): CoachReply {
  const t = input.toLowerCase()
  // knee -> map to quads/hamstrings protection
  if (KNEE_HINTS.some((h) => t.includes(h))) {
    return { text: coachSwapText("quads", dict), swapRegion: "quads" }
  }
  for (const r of Object.keys(REGION_HINTS) as RegionId[]) {
    if (REGION_HINTS[r].some((h) => t.includes(h))) {
      return { text: coachSwapText(r, dict), swapRegion: r }
    }
  }
  const easier = ["easier", "easy", "tired", "hard", "أسهل", "تعب", "صعب", "简单", "累", "太难", "fácil", "cansado", "difícil", "आसान", "थका", "कठिन", "facile", "fatigué", "dur"]
  if (easier.some((h) => t.includes(h))) {
    return { text: coachEasierText(dict), adjust: "easier" }
  }
  const cardio = ["cardio", "fat", "weight loss", "كارديو", "دهون", "有氧", "减脂", "cardio", "grasa", "कार्डियो", "फैट", "cardio", "gras"]
  if (cardio.some((h) => t.includes(h))) {
    return { text: coachCardioText(dict), adjust: "cardio" }
  }
  return { text: coachGenericText(dict), adjust: null }
}

function coachSwapText(r: RegionId, dict: Dict): string {
  const region = regionLabel(r, dict)
  const templates: Record<Lang, string> = {
    en: `Got it — I'll protect your ${region.toLowerCase()}. I've swapped risky moves for safer variations in your plan.`,
    ar: `تمام — سأحمي ${region}. استبدلت الحركات الخطرة ببدائل أكثر أمانًا في خطتك.`,
    zh: `明白了 — 我会保护你的${region}。已把高风险动作换成更安全的替代动作。`,
    es: `Entendido — protegeré tu ${region.toLowerCase()}. Cambié los movimientos de riesgo por variantes más seguras.`,
    hi: `समझ गया — मैं आपकी ${region} की रक्षा करूँगा। जोखिम भरे मूव्स को सुरक्षित विकल्पों से बदल दिया।`,
    fr: `Compris — je protège vos ${region.toLowerCase()}. J'ai remplacé les mouvements risqués par des variantes plus sûres.`,
  }
  return templates[dict === undefined ? "en" : (findLang(dict))]
}
function coachEasierText(dict: Dict): string {
  const templates: Record<Lang, string> = {
    en: "No problem — I've dialed down the intensity: fewer sets and lighter progressions this week.",
    ar: "لا مشكلة — خفّفت الشدة: مجموعات أقل وتدرّج أخف هذا الأسبوع.",
    zh: "没问题 — 我降低了强度：本周减少组数、进阶更温和。",
    es: "Sin problema — bajé la intensidad: menos series y progresiones más suaves esta semana.",
    hi: "कोई बात नहीं — मैंने तीव्रता घटा दी: इस सप्ताह कम सेट और हल्की प्रगति।",
    fr: "Pas de souci — j'ai réduit l'intensité : moins de séries et progressions plus douces cette semaine.",
  }
  return templates[findLang(dict)]
}
function coachCardioText(dict: Dict): string {
  const templates: Record<Lang, string> = {
    en: "Great focus — I've added more conditioning and shorter rests to raise your calorie burn.",
    ar: "تركيز رائع — أضفت المزيد من التكييف وراحات أقصر لزيادة حرق السعرات.",
    zh: "很好的重点 — 我增加了体能训练并缩短休息以提高热量消耗。",
    es: "Buen enfoque — añadí más acondicionamiento y descansos cortos para quemar más calorías.",
    hi: "अच्छा फोकस — मैंने अधिक कंडीशनिंग और छोटे विश्राम जोड़े ताकि कैलोरी बर्न बढ़े।",
    fr: "Bon choix — j'ai ajouté plus de conditionnement et des repos courts pour brûler plus de calories.",
  }
  return templates[findLang(dict)]
}
function coachGenericText(dict: Dict): string {
  const templates: Record<Lang, string> = {
    en: "Thanks for the feedback. I'll keep tuning your plan around how you feel. Anything specific to adjust?",
    ar: "شكرًا على ملاحظتك. سأواصل ضبط خطتك حسب شعورك. هل من شيء محدد لتعديله؟",
    zh: "感谢反馈。我会根据你的感受继续调整计划。有什么具体想调整的吗？",
    es: "Gracias por el comentario. Seguiré ajustando tu plan según cómo te sientas. ¿Algo específico?",
    hi: "प्रतिक्रिया के लिए धन्यवाद। मैं आपकी भावना के अनुसार योजना समायोजित करता रहूँगा। कुछ खास बदलना है?",
    fr: "Merci pour le retour. Je continuerai d'ajuster votre plan selon votre ressenti. Quelque chose de précis ?",
  }
  return templates[findLang(dict)]
}
// find which lang a dict is by matching appName-ish unique field
function findLang(dict: Dict): Lang {
  switch (dict.navHome) {
    case "الرئيسية": return "ar"
    case "首页": return "zh"
    case "Inicio": return "es"
    case "होम": return "hi"
    case "Accueil": return "fr"
    default: return "en"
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
  let targetDate = typeof b.targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.targetDate) ? b.targetDate : DEFAULT_PROFILE.targetDate
  return {
    onboarded: b.onboarded === true,
    injuries,
    equipment,
    age: clampNum(b.age, 12, 100, 28),
    weight: clampNum(b.weight, 25, 350, 70),
    height: clampNum(b.height, 90, 250, 172),
    level,
    goal,
    targetDate,
    createdAt: clampNum(b.createdAt, 0, 1e15, 0),
  }
}
export function profileToBlob(p: Profile): Record<string, unknown> {
  return { ...p, injuries: p.injuries.map((i) => ({ region: i.region, severity: i.severity, note: i.note ?? "" })) }
}

export function sanitizeSettings(blob: unknown, fallbackLang: Lang): Settings {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const lang = (typeof b.lang === "string" && ["en", "ar", "zh", "es", "hi", "fr"].includes(b.lang)) ? (b.lang as Lang) : fallbackLang
  const walletKind = b.walletKind === "metamask" || b.walletKind === "walletconnect" ? b.walletKind : ""
  return {
    lang,
    web3Enabled: b.web3Enabled === true,
    walletAddress: cleanStr(b.walletAddress, 64),
    walletKind: walletKind as Settings["walletKind"],
  }
}
export function settingsToBlob(s: Settings): Record<string, unknown> {
  return { lang: s.lang, web3Enabled: s.web3Enabled, walletAddress: s.walletAddress, walletKind: s.walletKind }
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
    logs.push({
      id,
      at: clampNum(o.at, 0, 1e15, Date.now()),
      exerciseId,
      sets: clampNum(o.sets, 0, 50, 1),
      reps: clampNum(o.reps, 0, 5000, 0),
      kcal: clampNum(o.kcal, 0, 5000, 0),
    })
  }
  logs.sort((a, b2) => a.at - b2.at)
  const completedRaw = Array.isArray(b.completedToday) ? b.completedToday : []
  const completedToday = completedRaw
    .filter((x): x is string => typeof x === "string" && EXERCISE_ID_SET.has(x))
    .slice(0, 30)
  return {
    streak: clampNum(b.streak, 0, 100000, 0),
    lastWorkoutDate: typeof b.lastWorkoutDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.lastWorkoutDate) ? b.lastWorkoutDate : "",
    totalReps: clampNum(b.totalReps, 0, 1e9, 0),
    totalWorkouts: clampNum(b.totalWorkouts, 0, 1e7, 0),
    calorieGoal: clampNum(b.calorieGoal, 100, 3000, 450),
    caloriesDate: typeof b.caloriesDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.caloriesDate) ? b.caloriesDate : todayKey(),
    caloriesToday: clampNum(b.caloriesToday, 0, 20000, 0),
    completedToday,
    completedDate: typeof b.completedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.completedDate) ? b.completedDate : todayKey(),
    logs,
  }
}
export function progressToBlob(p: Progress): Record<string, unknown> {
  return {
    streak: p.streak, lastWorkoutDate: p.lastWorkoutDate, totalReps: p.totalReps, totalWorkouts: p.totalWorkouts,
    calorieGoal: p.calorieGoal, caloriesDate: p.caloriesDate, caloriesToday: p.caloriesToday,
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
    out.push({
      id,
      custom,
      name: custom ? cleanStr(o.name, NAME_MAX) : undefined,
      durationDays: custom ? clampNum(o.durationDays, 1, 365, 30) : undefined,
      goalReps: custom ? clampNum(o.goalReps, 1, 1e7, 500) : undefined,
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

export function sanitizeBadges(blob: unknown): BadgeId[] {
  const b = (blob && typeof blob === "object") ? (blob as Record<string, unknown>) : {}
  const raw = Array.isArray(b.items) ? b.items : []
  const out: BadgeId[] = []
  const seen = new Set<string>()
  for (const x of raw) {
    if (typeof x === "string" && BADGE_ID_SET.has(x) && !seen.has(x)) {
      seen.add(x)
      out.push(x as BadgeId)
    }
  }
  return out
}
export function badgesToBlob(items: BadgeId[]): Record<string, unknown> {
  return { items: [...new Set(items)] }
}
