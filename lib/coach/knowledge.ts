/**
 * The coaching knowledge base.
 *
 * This file is data, not code: the engine reads it and computes. Every coaching claim the app
 * makes comes from here, so improving the coach means publishing a new version of this data,
 * not changing the engine. The app ships this copy as its offline default and can load a newer
 * version from a static URL (see loader.ts).
 *
 * Version bumps must be integers and must increase; the loader only adopts a strictly higher one.
 */
import type { Goal, Level, RegionId } from "@/lib/taz/data"
import type { Lang } from "@/lib/taz/i18n"
import { CATALOGUE_KNOWLEDGE } from "./catalogue"

export type JointLoad = "knee" | "shoulder" | "low_back" | "wrist" | "impact" | "ankle"
export type EquipmentItem = "bodyweight" | "band" | "dumbbell" | "barbell" | "bench" | "machine" | "pullup_bar"

/**
 * What the movement is for, which is what decides how it is prescribed:
 *  - primary      : the main compound lift of a day
 *  - accessory    : supporting work for the same pattern
 *  - core         : trunk and holds
 *  - conditioning : heart-rate work, always a finisher, never counted as a main lift
 */
export type ExerciseRole = "primary" | "accessory" | "core" | "conditioning"

export interface KnowledgeExercise {
  id: string
  primary: RegionId
  secondary: RegionId[]
  role: ExerciseRole
  /** what the movement loads, used against injuries */
  jointLoad: JointLoad[]
  /** every item that makes this exercise possible; "bodyweight" is always enough on its own */
  needs: EquipmentItem[]
  compound: boolean
  met: number
  /** tried in order when an injury or missing equipment rules this movement out */
  alternatives: string[]
}

export interface RolePrescription {
  /** multiplier on the level's per-session set ceiling */
  setFactor: number
  /** reps added to the goal's top of range (reps movements only) */
  repOffset: number
  /** how far below the goal's RPE this role sits */
  rpeOffset: number
  /** true when the movement is prescribed in seconds rather than reps */
  timed: boolean
  /** seconds per set when timed and the exercise has no natural default */
  holdSeconds?: number
}

export interface VolumeLandmark {
  level: Level
  /** direct sets per muscle per week: a band with a minimum, not a floor */
  setsPerWeek: [number, number]
  /** the same band for the groups that carry the compound lifts (quads, glutes, back, chest).
   *  §6.6 of the training-load spec splits the beginner band only: 4-9 generally, 6-9 for these. */
  majorGroupSets: [number, number]
  /** how many of the 22 layers a plan at this level must give direct work */
  coverageLayers: number
  /** hard ceiling per muscle per session */
  maxSetsPerSession: number
  /** how many sessions a beginner should start with */
  startSessions: number
}

export interface Template {
  daysPerWeek: number
  /** one label per training day, e.g. ["full", "full", "full"] */
  split: string[]
  note: Record<Lang, string>
}

export interface NutritionRule {
  /** maintenance kcal per kg of body weight, by daily activity */
  kcalPerKg: Record<"low" | "moderate" | "high", number>
  proteinPerKg: Record<Goal, number>
  fatPerKg: number
  /** weekly rate of change the rule targets, in kg per week */
  targetRate: Record<Goal, number>
  note: Record<Lang, string>
}

export interface Contraindication {
  jointLoad: JointLoad
  /** regions whose injury should keep this load out of the plan */
  regions: RegionId[]
  note: Record<Lang, string>
}

export interface InterviewQuestion {
  id: "goal" | "daysPerWeek" | "sessionMinutes" | "experience" | "sleepHours" | "activity" | "diet"
  kind: "choice" | "number"
  options?: Array<{ value: string; label: Record<Lang, string> }>
  min?: number
  max?: number
  label: Record<Lang, string>
  help: Record<Lang, string>
}

export interface CoachKnowledge {
  version: number
  updated: string
  exercises: KnowledgeExercise[]
  prescription: Record<ExerciseRole, RolePrescription>
  volume: VolumeLandmark[]
  templates: Template[]
  progression: {
    /** double progression: add reps to the top of the range, then add load */
    repRange: Record<Goal, [number, number]>
    restSeconds: Record<Goal, number>
    rpe: Record<Level, number>
    deloadEveryWeeks: number
    deloadSetFactor: number
    note: Record<Lang, string>
  }
  nutrition: NutritionRule
  contraindications: Contraindication[]
  interview: InterviewQuestion[]
}

const L = (en: string, ar: string, zh: string, es: string, hi: string, fr: string): Record<Lang, string> =>
  ({ en, ar, zh, es, hi, fr })

export const DEFAULT_KNOWLEDGE: CoachKnowledge = {
  version: 6,
  updated: "2026-12-21",

  exercises: [
    { id: "pushup", primary: "chest", secondary: ["arms", "core", "neck_shoulders"], role: "primary", jointLoad: ["shoulder", "wrist"], needs: ["bodyweight"], compound: true, met: 8, alternatives: ["inclinpushup", "benchpress"] },
    { id: "inclinpushup", primary: "chest", secondary: ["arms", "core"], role: "accessory", jointLoad: ["shoulder", "wrist"], needs: ["bodyweight"], compound: false, met: 6, alternatives: ["pushup"] },
    { id: "benchpress", primary: "chest", secondary: ["arms", "neck_shoulders"], role: "primary", jointLoad: ["shoulder", "wrist"], needs: ["barbell", "bench"], compound: true, met: 5, alternatives: ["pushup", "inclinpushup"] },
    { id: "squat", primary: "quads", secondary: ["glutes", "hamstrings", "core"], role: "primary", jointLoad: ["knee"], needs: ["bodyweight"], compound: true, met: 5.5, alternatives: ["gobletsquat", "stepup", "legextension"] },
    { id: "gobletsquat", primary: "quads", secondary: ["glutes", "core"], role: "primary", jointLoad: ["knee"], needs: ["dumbbell"], compound: true, met: 6, alternatives: ["squat", "legextension"] },
    { id: "lunge", primary: "quads", secondary: ["glutes", "hamstrings", "core"], role: "accessory", jointLoad: ["knee", "ankle"], needs: ["bodyweight"], compound: true, met: 5, alternatives: ["stepup", "legextension"] },
    { id: "stepup", primary: "quads", secondary: ["glutes", "calves"], role: "accessory", jointLoad: ["knee", "ankle"], needs: ["bodyweight"], compound: true, met: 5.5, alternatives: ["lunge", "legextension"] },
    { id: "legpress", primary: "quads", secondary: ["glutes", "hamstrings"], role: "primary", jointLoad: ["knee", "low_back"], needs: ["machine"], compound: true, met: 5, alternatives: ["legextension"] },
    { id: "legextension", primary: "quads", secondary: [], role: "accessory", jointLoad: ["knee"], needs: ["machine"], compound: false, met: 4, alternatives: [] },
    { id: "rdl", primary: "hamstrings", secondary: ["glutes", "back"], role: "primary", jointLoad: ["low_back"], needs: ["dumbbell"], compound: true, met: 6, alternatives: ["glutebridge"] },
    { id: "glutebridge", primary: "glutes", secondary: ["hamstrings", "core"], role: "accessory", jointLoad: ["low_back"], needs: ["bodyweight"], compound: false, met: 3.5, alternatives: ["rdl"] },
    { id: "calfraise", primary: "calves", secondary: [], role: "accessory", jointLoad: ["ankle"], needs: ["bodyweight"], compound: false, met: 3.5, alternatives: [] },
    { id: "bandrow", primary: "back", secondary: ["arms"], role: "primary", jointLoad: ["shoulder"], needs: ["band"], compound: true, met: 4, alternatives: ["dbrow", "invertedrow"] },
    { id: "pikepushup", primary: "neck_shoulders", secondary: ["arms", "core"], role: "primary", jointLoad: ["shoulder"], needs: ["bodyweight"], compound: true, met: 5, alternatives: ["benchpress", "pushup"] },
    { id: "chairdip", primary: "arms", secondary: ["chest"], role: "accessory", jointLoad: ["shoulder"], needs: ["bodyweight"], compound: false, met: 5, alternatives: ["pushup"] },
    { id: "superman", primary: "back", secondary: ["glutes"], role: "accessory", jointLoad: [], needs: ["bodyweight"], compound: false, met: 2.5, alternatives: ["bandrow"] },
    { id: "dbrow", primary: "back", secondary: ["arms", "neck_shoulders"], role: "primary", jointLoad: ["shoulder"], needs: ["dumbbell"], compound: true, met: 4.5, alternatives: ["bandrow", "invertedrow"] },
    { id: "invertedrow", primary: "back", secondary: ["arms", "core"], role: "primary", jointLoad: ["shoulder"], needs: ["pullup_bar"], compound: true, met: 4.5, alternatives: ["dbrow", "bandrow"] },
    { id: "latpulldown", primary: "back", secondary: ["arms"], role: "primary", jointLoad: ["shoulder"], needs: ["machine"], compound: true, met: 4.5, alternatives: ["dbrow", "bandrow"] },
    { id: "shoulderpress", primary: "neck_shoulders", secondary: ["arms", "core"], role: "primary", jointLoad: ["shoulder", "low_back"], needs: ["dumbbell"], compound: true, met: 4.5, alternatives: ["pushup"] },
    { id: "plank", primary: "core", secondary: ["neck_shoulders", "arms"], role: "core", jointLoad: ["shoulder", "low_back"], needs: ["bodyweight"], compound: false, met: 3.8, alternatives: ["deadbug", "sideplank"] },
    { id: "sideplank", primary: "core", secondary: ["neck_shoulders", "glutes"], role: "core", jointLoad: ["shoulder"], needs: ["bodyweight"], compound: false, met: 3.5, alternatives: ["deadbug"] },
    { id: "deadbug", primary: "core", secondary: [], role: "core", jointLoad: ["low_back"], needs: ["bodyweight"], compound: false, met: 3, alternatives: ["sideplank"] },
    { id: "jumpingjack", primary: "calves", secondary: ["neck_shoulders", "quads"], role: "conditioning", jointLoad: ["impact", "ankle", "knee"], needs: ["bodyweight"], compound: false, met: 8, alternatives: ["mountainclimber"] },
    { id: "mountainclimber", primary: "core", secondary: ["quads", "neck_shoulders"], role: "conditioning", jointLoad: ["shoulder", "wrist"], needs: ["bodyweight"], compound: false, met: 8, alternatives: ["jumpingjack"] },
    { id: "burpee", primary: "quads", secondary: ["chest", "core", "calves"], role: "conditioning", jointLoad: ["knee", "impact", "wrist", "shoulder"], needs: ["bodyweight"], compound: false, met: 10, alternatives: ["mountainclimber", "jumpingjack"] },
    // The catalogue, generated from data/catalogue by tools/build-catalogue.mjs. It sits after the
    // hand-written core so a tie in selection prefers a movement that was chosen by hand, and it is
    // home-first: body weight, then band, dumbbell, then the gym tiers.
    ...CATALOGUE_KNOWLEDGE,
  ],

  // The level band: direct sets per muscle per week, with a minimum rather than a floor - the
  // evidence is a graded dose-response, so nothing falls off a cliff below the bottom of the band.
  // These are the prescription lane's ruling of 2026-12-21 (§6.6 of the training-load spec): the
  // 8-12 band this table used to carry for a beginner was a trained-lifter hypertrophy target
  // wearing a beginner label, and it made a correctly dosed beginner plan read as under-dosed.
  volume: [
    { level: "beginner", setsPerWeek: [4, 9], majorGroupSets: [6, 9], coverageLayers: 8, maxSetsPerSession: 4, startSessions: 3 },
    { level: "intermediate", setsPerWeek: [8, 15], majorGroupSets: [8, 15], coverageLayers: 10, maxSetsPerSession: 5, startSessions: 4 },
    { level: "advanced", setsPerWeek: [10, 20], majorGroupSets: [10, 20], coverageLayers: 12, maxSetsPerSession: 6, startSessions: 4 },
  ],

  templates: [
    { daysPerWeek: 2, split: ["full", "full"], note: L("Two full-body sessions: the minimum that still builds strength.", "جلستان لكامل الجسم: أقل حاجة لبناء قوة.", "两次全身训练：仍能增力的最低量。", "Dos sesiones de cuerpo completo: el mínimo que aún construye fuerza.", "दो फुल-बॉडी सत्र: ताकत बनाने के लिए न्यूनतम।", "Deux séances corps entier : le minimum qui construit encore de la force.") },
    { daysPerWeek: 3, split: ["full", "full", "full"], note: L("Three full-body sessions with a rest day between them.", "ثلاث جلسات كامل الجسم وبينها يوم راحة.", "三次全身训练，之间安排休息日。", "Tres sesiones de cuerpo completo con un día de descanso entre ellas.", "तीन फुल-बॉडी सत्र, बीच में आराम के दिन।", "Trois séances corps entier avec un jour de repos entre elles.") },
    { daysPerWeek: 4, split: ["upper", "lower", "upper", "lower"], note: L("Upper/lower split: more volume per muscle without longer sessions.", "تقسيم علوي/سفلي: حجم أكبر لكل عضلة بدون جلسات أطول.", "上下肢分化：在不加长课时的前提下增加训练量。", "División tren superior/inferior: más volumen sin sesiones más largas.", "ऊपरी/निचला विभाजन: लंबे सत्रों के बिना अधिक वॉल्यूम।", "Haut/bas : plus de volume sans séances plus longues.") },
    { daysPerWeek: 5, split: ["push", "pull", "legs", "upper", "lower"], note: L("Push/pull/legs plus an upper/lower pair for extra frequency.", "دفع/سحب/أرجل مع علوي وسفلي لزيادة التكرار الأسبوعي.", "推/拉/腿加一次上下肢，提高频率。", "Empuje/tirón/pierna más superior/inferior para más frecuencia.", "पुश/पुल/लेग्स और ऊपरी/निचला, अधिक आवृत्ति के लिए।", "Poussée/tirage/jambes plus haut/bas pour plus de fréquence.") },
    { daysPerWeek: 6, split: ["push", "pull", "legs", "push", "pull", "legs"], note: L("Six sessions is for advanced lifters with recovery to match.", "ست جلسات للمتقدمين اللي عندهم تعافي كافي.", "六次训练适合恢复能力足够的进阶者。", "Seis sesiones son para avanzados con recuperación suficiente.", "छह सत्र उन्नत लोगों के लिए, जिनकी रिकवरी पर्याप्त हो।", "Six séances pour des pratiquants avancés avec une récupération suffisante.") },
  ],

  prescription: {
    primary: { setFactor: 1, repOffset: 0, rpeOffset: 0, timed: false },
    accessory: { setFactor: 0.7, repOffset: 4, rpeOffset: 1, timed: false },
    core: { setFactor: 0.7, repOffset: 0, rpeOffset: 1, timed: true, holdSeconds: 30 },
    conditioning: { setFactor: 0.6, repOffset: 0, rpeOffset: 1.5, timed: true, holdSeconds: 40 },
  },

  progression: {
    repRange: { strength: [4, 6], fat_loss: [8, 12], endurance: [12, 20], general: [8, 12] },
    restSeconds: { strength: 180, fat_loss: 75, endurance: 45, general: 90 },
    rpe: { beginner: 6, intermediate: 7.5, advanced: 8 },
    deloadEveryWeeks: 4,
    deloadSetFactor: 0.6,
    note: L(
      "Double progression: reach the top of the rep range on every set, then add the smallest load you can and drop back to the bottom. Every fourth week is a deload at 60% of the sets.",
      "تدرّج مزدوج: اوصل لأعلى عدد تكرارات في كل مجموعة، بعدها زوّد أقل وزن ممكن وارجع لأقل عدد. كل أربعة أسابيع تخفيف للشدّة بـ٦٠٪ من المجموعات.",
      "双重进阶：每组达到次数上限后，加最小重量并回到下限。每第四周减量到组数的 60%。",
      "Doble progresión: llega al tope de repeticiones en todas las series, añade la carga más pequeña y vuelve al mínimo. Cada cuarta semana es descarga al 60% de las series.",
      "डबल प्रोग्रेसन: हर सेट में रेप्स की ऊपरी सीमा तक पहुँचें, फिर सबसे छोटा वज़न बढ़ाएँ और निचली सीमा पर लौटें। हर चौथे हफ़्ते 60% सेट के साथ डीलोड।",
      "Double progression : atteignez le haut de la fourchette sur toutes les séries, ajoutez la plus petite charge et revenez en bas. Toutes les quatre semaines, décharge à 60 % des séries.",
    ),
  },

  nutrition: {
    kcalPerKg: { low: 29, moderate: 33, high: 37 },
    proteinPerKg: { strength: 1.8, fat_loss: 2.2, endurance: 1.6, general: 1.6 },
    fatPerKg: 0.9,
    targetRate: { strength: 0.15, fat_loss: -0.5, endurance: 0, general: -0.15 },
    note: L(
      "Maintenance is estimated at 29-37 kcal per kg depending on daily activity, adjusted by the goal's weekly rate, with protein, fat and the rest as carbohydrate. It is an estimate, not a prescription.",
      "الاحتياج التقديري ٢٩-٣٧ سعرة لكل كيلو حسب نشاط اليوم، وبيتعدّل حسب هدفك الأسبوعي، والباقي كارب. ده تقدير مش وصفة.",
      "维持热量按每日活动量以每公斤 29-37 千卡估算，再按目标的每周变化调整，其余为碳水。这是估算，不是处方。",
      "El mantenimiento se estima en 29-37 kcal por kg según la actividad diaria, ajustado por el ritmo semanal del objetivo, con proteína, grasa y el resto en carbohidratos. Es una estimación, no una prescripción.",
      "रखरखाव अनुमान: रोज़ की गतिविधि के अनुसार 29-37 kcal प्रति किलो, लक्ष्य की साप्ताहिक दर से समायोजित, बाकी कार्ब्स। यह अनुमान है, नुस्खा नहीं।",
      "L'entretien est estimé à 29-37 kcal par kg selon l'activité quotidienne, ajusté par le rythme hebdomadaire de l'objectif, le reste en glucides. C'est une estimation, pas une ordonnance.",
    ),
  },

  contraindications: [
    { jointLoad: "knee", regions: ["quads", "hamstrings", "calves"], note: L("Knee loading is removed while the knee area is marked.", "تحميل الركبة بيتشال طول ما المنطقة متعلّمة.", "膝盖区域标记期间移除膝关节负荷。", "Se retira la carga de rodilla mientras la zona esté marcada.", "घुटने का क्षेत्र चिह्नित रहने तक घुटने पर भार हटा दिया जाता है।", "La charge sur le genou est retirée tant que la zone est marquée.") },
    { jointLoad: "shoulder", regions: ["neck_shoulders", "chest"], note: L("Overhead and pressing work is removed while the shoulder area is marked.", "الدفع فوق الرأس بيتشال طول ما منطقة الكتف متعلّمة.", "肩部标记期间移除过头推举与推类动作。", "Se retira el trabajo por encima de la cabeza mientras el hombro esté marcado.", "कंधे का क्षेत्र चिह्नित रहने तक ऊपर धकेलने वाले व्यायाम हटाए जाते हैं।", "Le travail au-dessus de la tête est retiré tant que l'épaule est marquée.") },
    { jointLoad: "low_back", regions: ["back", "core", "glutes"], note: L("Spinal loading and long holds are removed while the back is marked.", "تحميل العمود الفقري والثبات الطويل بيتشالوا طول ما الضهر متعلّم.", "背部标记期间移除脊柱负荷与长时间静力。", "Se retira la carga espinal y los estáticos largos mientras la espalda esté marcada.", "पीठ चिह्नित रहने तक रीढ़ पर भार और लंबे होल्ड हटाए जाते हैं।", "La charge spinale et les statiques longs sont retirés tant que le dos est marqué.") },
    { jointLoad: "impact", regions: ["feet", "calves", "quads"], note: L("Jumping and impact work is removed while the foot or ankle area is marked.", "القفز والصدمات بيتشالوا طول ما القدم أو الكاحل متعلّم.", "足部或踝部标记期间移除跳跃与冲击动作。", "Se retira el trabajo de impacto mientras el pie o el tobillo estén marcados.", "पैर या टखना चिह्नित रहने तक कूदने वाले व्यायाम हटाए जाते हैं।", "Le travail d'impact est retiré tant que le pied ou la cheville est marqué.") },
  ],

  interview: [
    {
      id: "goal", kind: "choice",
      label: L("What are you training for?", "بتتمرن لإيه؟", "你的训练目标是什么？", "¿Para qué entrenas?", "आप किस लिए ट्रेनिंग कर रहे हैं?", "Pour quoi vous entraînez-vous ?"),
      help: L("This sets the rep range, rest and the nutrition target.", "ده اللي بيحدد التكرارات والراحة وهدف التغذية.", "它决定次数范围、休息和营养目标。", "Define el rango de repeticiones, el descanso y la nutrición.", "यह रेप्स, आराम और पोषण लक्ष्य तय करता है।", "Cela fixe les répétitions, le repos et la nutrition."),
      options: [
        { value: "strength", label: L("Strength", "قوة", "力量", "Fuerza", "ताकत", "Force") },
        { value: "fat_loss", label: L("Fat loss", "خسارة دهون", "减脂", "Perder grasa", "चर्बी घटाना", "Perte de gras") },
        { value: "endurance", label: L("Endurance", "تحمّل", "耐力", "Resistencia", "सहनशक्ति", "Endurance") },
        { value: "general", label: L("General fitness", "لياقة عامة", "综合体能", "Forma general", "सामान्य फ़िटनेस", "Forme générale") },
      ],
    },
    {
      id: "daysPerWeek", kind: "number", min: 2, max: 6,
      label: L("How many days a week can you train?", "تقدر تتمرن كام يوم في الأسبوع؟", "每周能训练几天？", "¿Cuántos días por semana puedes entrenar?", "हफ़्ते में कितने दिन ट्रेनिंग कर सकते हैं?", "Combien de jours par semaine pouvez-vous vous entraîner ?"),
      help: L("Choose what you can repeat every week, not your best week.", "اختار اللي تقدر تكرره كل أسبوع، مش أحسن أسبوع.", "选你每周都能坚持的天数，而不是最好的一周。", "Elige lo que puedas repetir cada semana, no tu mejor semana.", "वह चुनें जो हर हफ़्ते दोहरा सकें, सबसे अच्छा हफ़्ता नहीं।", "Choisissez ce que vous pouvez répéter chaque semaine, pas votre meilleure semaine."),
    },
    {
      id: "sessionMinutes", kind: "number", min: 20, max: 120,
      label: L("How long is one session?", "الجلسة كم دقيقة؟", "一次训练多长时间？", "¿Cuánto dura una sesión?", "एक सत्र कितने मिनट का है?", "Combien de temps dure une séance ?"),
      help: L("Exercise count is fitted to the time you actually have.", "عدد التمارين بيتظبط على الوقت اللي عندك فعلاً.", "动作数量按你实际拥有的时间安排。", "El número de ejercicios se ajusta al tiempo real.", "व्यायामों की संख्या आपके वास्तविक समय के अनुसार तय होती है।", "Le nombre d'exercices s'ajuste au temps réel."),
    },
    {
      id: "experience", kind: "choice",
      label: L("How long have you been training?", "بتتمرن من امتى؟", "你训练多久了？", "¿Cuánto tiempo llevas entrenando?", "आप कब से ट्रेनिंग कर रहे हैं?", "Depuis combien de temps vous entraînez-vous ?"),
      help: L("Experience sets volume, effort and how fast you progress.", "الخبرة بتحدد الحجم والمجهود وسرعة التقدّم.", "经验决定训练量、强度和进阶速度。", "La experiencia define el volumen, el esfuerzo y la velocidad.", "अनुभव वॉल्यूम, प्रयास और प्रगति की गति तय करता है।", "L'expérience fixe le volume, l'effort et la vitesse de progression."),
      options: [
        { value: "beginner", label: L("Under a year", "أقل من سنة", "不到一年", "Menos de un año", "एक साल से कम", "Moins d'un an") },
        { value: "intermediate", label: L("One to three years", "سنة لثلاث", "一到三年", "De uno a tres años", "एक से तीन साल", "Un à trois ans") },
        { value: "advanced", label: L("Three years or more", "ثلاث سنين أو أكثر", "三年以上", "Tres años o más", "तीन साल या अधिक", "Trois ans ou plus") },
      ],
    },
    {
      id: "sleepHours", kind: "number", min: 4, max: 12,
      label: L("How many hours do you sleep?", "بتنام كام ساعة؟", "你睡几个小时？", "¿Cuántas horas duermes?", "आप कितने घंटे सोते हैं?", "Combien d'heures dormez-vous ?"),
      help: L("Under seven hours, the plan gets one fewer hard session and a deload sooner.", "أقل من سبع ساعات: جلسة شاقة أقل وتخفيف أسرع.", "少于七小时会减少一次高强度训练并提前减量。", "Menos de siete horas: una sesión dura menos y descarga antes.", "सात घंटे से कम पर एक कठिन सत्र कम और जल्दी डीलोड।", "Moins de sept heures : une séance dure en moins et une décharge plus tôt."),
    },
    {
      id: "activity", kind: "choice",
      label: L("How active is the rest of your day?", "باقي يومك فيه حركة قد إيه؟", "一天中其他时间活动量如何？", "¿Cuánta actividad tienes el resto del día?", "बाकी दिन आप कितने सक्रिय हैं?", "Quelle est votre activité le reste de la journée ?"),
      help: L("This is the activity multiplier for the calorie estimate.", "ده معامل النشاط في تقدير السعرات.", "这是热量估算的活动系数。", "Es el multiplicador de actividad para las calorías.", "यह कैलोरी अनुमान का गतिविधि गुणक है।", "C'est le multiplicateur d'activité des calories."),
      options: [
        { value: "low", label: L("Mostly sitting", "قاعد معظم الوقت", "多数时间坐着", "Casi siempre sentado", "ज़्यादातर बैठे", "Surtout assis") },
        { value: "moderate", label: L("On my feet part of the day", "واقف جزء من اليوم", "部分时间站着", "De pie parte del día", "दिन का कुछ हिस्सा खड़े", "Debout une partie de la journée") },
        { value: "high", label: L("Physical work or lots of walking", "شغل بدني أو مشي كتير", "体力工作或大量步行", "Trabajo físico o mucho caminar", "शारीरिक काम या बहुत चलना", "Travail physique ou beaucoup de marche") },
      ],
    },
    {
      id: "diet", kind: "choice",
      label: L("Any dietary pattern to respect?", "فيه نظام أكل معين تحترمه؟", "有需要遵循的饮食方式吗？", "¿Algún patrón alimentario que respetar?", "कोई आहार शैली जिसका पालन करना है?", "Un mode alimentaire à respecter ?"),
      help: L("It changes the protein sources suggested, never the numbers.", "بيغيّر مصادر البروتين المقترحة، مش الأرقام.", "它改变建议的蛋白质来源，不改变数字。", "Cambia las fuentes de proteína, nunca los números.", "यह प्रोटीन स्रोत बदलता है, संख्याएँ नहीं।", "Cela change les sources de protéines, jamais les chiffres."),
      options: [
        { value: "none", label: L("No restriction", "بدون قيود", "无限制", "Sin restricciones", "कोई प्रतिबंध नहीं", "Sans restriction") },
        { value: "vegetarian", label: L("Vegetarian", "نباتي (بيض وألبان)", "素食（蛋奶）", "Vegetariano", "शाकाहारी", "Végétarien") },
        { value: "vegan", label: L("Vegan", "نباتي بالكامل", "纯素", "Vegano", "वीगन", "Végan") },
      ],
    },
  ],
}
