/**
 * The canonical muscle layers, and how the current drawing shows them.
 *
 * The figure publishes 22 muscle layers. Everything the app says about which muscle a movement
 * works is expressed in these ids - the exercise records, the catalogue and the muscle map all
 * use this vocabulary and nothing else.
 *
 * The drawing now carries all 22 layers as their own shapes (lib/taz/anatomy-figure.ts), so a
 * layer colours the muscle it names. `LAYER_REGION` is only the coarser grouping used for
 * region heat and for a tap on the figure; it no longer stands in for a missing shape. A layer
 * that a view does not draw at all is listed in docs/anatomy/COVERAGE.md, and `bodyViewFor`
 * opens the view that has it.
 *
 * A layer with no shape on the current drawing collapses to null and the viewer says so instead
 * of colouring a neighbouring muscle: a wrong highlight is worse than none.
 */
import rawMap from "@/data/catalogue/muscle-map.json"
import type { RegionId } from "./data"
import type { Lang } from "./i18n"

export type MuscleLayer =
  | "neck" | "traps" | "chest"
  | "anterior-deltoid" | "lateral-deltoid" | "posterior-deltoid"
  | "biceps" | "triceps" | "forearms" | "serratus"
  | "abs" | "obliques"
  | "lats" | "rhomboids" | "lower-back"
  | "hip-flexors" | "glutes" | "quads" | "adductors" | "hamstrings" | "calves" | "shins"

export const MUSCLE_LAYERS: MuscleLayer[] = [
  "neck", "traps", "chest",
  "anterior-deltoid", "lateral-deltoid", "posterior-deltoid",
  "biceps", "triceps", "forearms", "serratus",
  "abs", "obliques",
  "lats", "rhomboids", "lower-back",
  "hip-flexors", "glutes", "quads", "adductors", "hamstrings", "calves", "shins",
]

export const MUSCLE_LAYER_SET = new Set<string>(MUSCLE_LAYERS)

export function isMuscleLayer(v: string): v is MuscleLayer {
  return MUSCLE_LAYER_SET.has(v)
}

/**
 * Which shape of the current drawing shows this layer, or null when it has none. The table lives
 * in data/catalogue/muscle-map.json because tools/build-catalogue.mjs collapses with the same one.
 */
export const LAYER_REGION = rawMap.figure as unknown as Record<MuscleLayer, RegionId | null>

export const MUSCLE_LABELS: Record<MuscleLayer, Record<Lang, string>> = {
  neck: { en: "Neck", ar: "الرقبة", zh: "颈部", es: "Cuello", hi: "गर्दन", fr: "Cou" },
  traps: { en: "Traps", ar: "شبه المنحرفة", zh: "斜方肌", es: "Trapecios", hi: "ट्रेप्स", fr: "Trapèzes" },
  chest: { en: "Chest", ar: "الصدر", zh: "胸肌", es: "Pecho", hi: "छाती", fr: "Pectoraux" },
  "anterior-deltoid": { en: "Front deltoid", ar: "الكتف الأمامي", zh: "三角肌前束", es: "Deltoides anterior", hi: "अगला डेल्टॉइड", fr: "Deltoïde antérieur" },
  "lateral-deltoid": { en: "Side deltoid", ar: "الكتف الجانبي", zh: "三角肌中束", es: "Deltoides lateral", hi: "बगल का डेल्टॉइड", fr: "Deltoïde latéral" },
  "posterior-deltoid": { en: "Rear deltoid", ar: "الكتف الخلفي", zh: "三角肌后束", es: "Deltoides posterior", hi: "पिछला डेल्टॉइड", fr: "Deltoïde postérieur" },
  biceps: { en: "Biceps", ar: "الباي", zh: "肱二头肌", es: "Bíceps", hi: "बाइसेप्स", fr: "Biceps" },
  triceps: { en: "Triceps", ar: "التراي", zh: "肱三头肌", es: "Tríceps", hi: "ट्राइसेप्स", fr: "Triceps" },
  forearms: { en: "Forearms", ar: "الساعد", zh: "前臂", es: "Antebrazos", hi: "अग्रबाहु", fr: "Avant-bras" },
  serratus: { en: "Serratus", ar: "المنشارية", zh: "前锯肌", es: "Serrato", hi: "सिरेटस", fr: "Dentelé" },
  abs: { en: "Abs", ar: "البطن", zh: "腹肌", es: "Abdominales", hi: "पेट की मांसपेशी", fr: "Abdominaux" },
  obliques: { en: "Obliques", ar: "الجانبية", zh: "腹斜肌", es: "Oblicuos", hi: "तिरछी मांसपेशी", fr: "Obliques" },
  lats: { en: "Lats", ar: "الظهر العريض", zh: "背阔肌", es: "Dorsales", hi: "लैट्स", fr: "Dorsaux" },
  rhomboids: { en: "Rhomboids", ar: "المعيّنة", zh: "菱形肌", es: "Romboides", hi: "रॉम्बॉइड्स", fr: "Rhomboïdes" },
  "lower-back": { en: "Lower back", ar: "أسفل الظهر", zh: "下背", es: "Lumbar", hi: "कमर", fr: "Lombaires" },
  "hip-flexors": { en: "Hip flexors", ar: "مثنيات الحوض", zh: "髋屈肌", es: "Flexores de cadera", hi: "हिप फ्लेक्सर", fr: "Fléchisseurs de hanche" },
  glutes: { en: "Glutes", ar: "الگلوت", zh: "臀肌", es: "Glúteos", hi: "ग्लूट्स", fr: "Fessiers" },
  quads: { en: "Quads", ar: "الفخذ الأمامي", zh: "股四头肌", es: "Cuádriceps", hi: "क्वाड्स", fr: "Quadriceps" },
  adductors: { en: "Adductors", ar: "المقرّبة", zh: "内收肌", es: "Aductores", hi: "एडक्टर", fr: "Adducteurs" },
  hamstrings: { en: "Hamstrings", ar: "الفخذ الخلفي", zh: "腘绳肌", es: "Isquios", hi: "हैमस्ट्रिंग", fr: "Ischios" },
  calves: { en: "Calves", ar: "السمانة", zh: "小腿", es: "Gemelos", hi: "पिंडली", fr: "Mollets" },
  shins: { en: "Shins", ar: "الساق الأمامية", zh: "小腿前侧", es: "Tibiales", hi: "पिंडली का अगला हिस्सा", fr: "Tibias" },
}

export function muscleLabel(layer: MuscleLayer, lang: Lang): string {
  return MUSCLE_LABELS[layer]?.[lang] ?? MUSCLE_LABELS[layer]?.en ?? layer
}

/** The layers of one movement, strongest first. */
export function musclesByIntensity(muscles: Partial<Record<MuscleLayer, number>>): MuscleLayer[] {
  return (Object.entries(muscles) as Array<[MuscleLayer, number]>)
    .filter(([layer, v]) => v > 0 && isMuscleLayer(layer))
    .sort((a, b) => b[1] - a[1])
    .map(([layer]) => layer)
}

/** Collapse canonical layers onto the shapes the current drawing has. */
export function figureHeat(muscles: Partial<Record<MuscleLayer, number>>): Partial<Record<RegionId, number>> {
  const heat: Partial<Record<RegionId, number>> = {}
  for (const [layer, v] of Object.entries(muscles) as Array<[MuscleLayer, number]>) {
    const region = LAYER_REGION[layer]
    if (!region || !(v > 0)) continue
    heat[region] = Math.max(heat[region] ?? 0, v)
  }
  return heat
}

/** The note printed when the strongest layer of a movement has no shape on the drawing. */
const UNDRAWN_NOTE: Partial<Record<MuscleLayer, Record<Lang, string>>> = {
  adductors: {
    en: "The current figure has no shape for the inner-thigh adductors, so only the assisting muscles are highlighted.",
    ar: "الشكل الحالي مش بيرسم العضلات المقرّبة في داخل الفخذ، فبيتلوّن العضلات المساعدة بس.",
    zh: "当前图示没有大腿内侧内收肌的形状，因此只高亮协助肌群。",
    es: "La figura actual no tiene forma para los aductores, así que solo se resaltan los músculos que ayudan.",
    hi: "मौजूदा आकृति में जांघ के अंदरूनी एडक्टर का आकार नहीं है, इसलिए केवल सहायक मांसपेशियाँ हाइलाइट होती हैं।",
    fr: "La silhouette actuelle n'a pas de forme pour les adducteurs : seuls les muscles assistants sont surlignés.",
  },
  serratus: {
    en: "The current figure has no shape for the serratus, so only the assisting muscles are highlighted.",
    ar: "الشكل الحالي مش بيرسم العضلة المنشارية، فبيتلوّن العضلات المساعدة بس.",
    zh: "当前图示没有前锯肌的形状，因此只高亮协助肌群。",
    es: "La figura actual no tiene forma para el serrato, así que solo se resaltan los músculos que ayudan.",
    hi: "मौजूदा आकृति में सिरेटस का आकार नहीं है, इसलिए केवल सहायक मांसपेशियाँ हाइलाइट होती हैं।",
    fr: "La silhouette actuelle n'a pas de forme pour le dentelé : seuls les muscles assistants sont surlignés.",
  },
  "hip-flexors": {
    en: "The current figure has no shape for the hip flexors, so nothing is highlighted there yet.",
    ar: "الشكل الحالي مش بيرسم مثنيات الحوض، فمفيش تلوين عليها لسه.",
    zh: "当前图示没有髋屈肌的形状，因此暂时不会高亮。",
    es: "La figura actual no tiene forma para los flexores de cadera, así que todavía no se resaltan.",
    hi: "मौजूदा आकृति में हिप फ्लेक्सर का आकार नहीं है, इसलिए अभी हाइलाइट नहीं होगा।",
    fr: "La silhouette actuelle n'a pas de forme pour les fléchisseurs de hanche, donc rien n'est encore surligné.",
  },
  shins: {
    en: "The current figure has no shape for the shins, so nothing is highlighted there yet.",
    ar: "الشكل الحالي مش بيرسم الساق الأمامية، فمفيش تلوين عليها لسه.",
    zh: "当前图示没有小腿前侧的形状，因此暂时不会高亮。",
    es: "La figura actual no tiene forma para los tibiales, así que todavía no se resaltan.",
    hi: "मौजूदा आकृति में पिंडली के अगले हिस्से का आकार नहीं है, इसलिए अभी हाइलाइट नहीं होगा।",
    fr: "La silhouette actuelle n'a pas de forme pour les tibias, donc rien n'est encore surligné.",
  },
}

/** Cardio is a state of the whole body, so it has no target layer at all. */
export const WHOLE_BODY_NOTE: Record<Lang, string> = {
  en: "Cardio is a whole-body state, not a muscle, so the figure stays neutral.",
  ar: "الكارديو حالة للجسم كله مش عضلة، فالشكل بيفضل محايد.",
  zh: "心肺训练是全身状态而非肌肉，因此图示保持中性。",
  es: "El cardio es un estado global del cuerpo, no un músculo, así que la figura queda neutra.",
  hi: "कार्डियो पूरे शरीर की अवस्था है, मांसपेशी नहीं, इसलिए आकृति तटस्थ रहती है।",
  fr: "Le cardio est un état général du corps, pas un muscle : la silhouette reste neutre.",
}

/** Why the drawing shows nothing for this movement, or null when it shows it. */
export function layerNoteForMuscles(muscles: Partial<Record<MuscleLayer, number>>, lang: Lang): string | null {
  const top = musclesByIntensity(muscles)[0]
  if (!top) return WHOLE_BODY_NOTE[lang] ?? WHOLE_BODY_NOTE.en
  if (LAYER_REGION[top]) return null
  const note = UNDRAWN_NOTE[top]
  return note ? (note[lang] ?? note.en) : null
}
