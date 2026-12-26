/**
 * The words for the closed loop: what the log says and what the next session does about it.
 *
 * Every action the progression module can return has a sentence in all six languages the app
 * ships. A key with a missing language is a build failure in `tools/progression-check.mjs`,
 * because an English sentence in an Arabic session is the exact defect the catalogue build
 * already refuses.
 */
import type { Lang } from "../taz/i18n"

export const LANGS: Lang[] = ["en", "ar", "zh", "es", "hi", "fr"]

export type ProgressionKey =
  | "first_time"
  | "add_load"
  | "capped"
  | "hold_reps"
  | "hold_missing_set"
  | "ease"
  | "no_load_logged"
  | "return_after_break"
  | "bodyweight_add_rep"
  | "bodyweight_hold"
  | "hold_seconds"
  | "blocked"
  | "unavailable"
  | "incomplete_log"
  | "hold_jump"

const T: Record<ProgressionKey, Record<Lang, string>> = {
  first_time: {
    en: "First session on this movement. Use the plan's {sets} sets of {reps} and log what you actually did.",
    ar: "أول جلسة للتمرين ده. استخدم {sets} مجموعات × {reps} من الخطة وسجّل اللي عملته فعلًا.",
    zh: "这个动作第一次练。按计划的 {sets} 组 × {reps} 次，并记录你实际完成的。",
    es: "Primera sesión con este movimiento. Haz {sets} series de {reps} y registra lo que hiciste de verdad.",
    hi: "इस मूवमेंट की पहली सेशन। प्लान के {sets} सेट × {reps} करें और जो किया वह लॉग करें।",
    fr: "Première séance sur ce mouvement. Faites {sets} séries de {reps} et notez ce que vous avez réellement fait.",
  },
  add_load: {
    en: "You did {sets} sets of {done} at {load} kg. Next time: {next} kg.",
    ar: "عملت {sets} مجموعات × {done} على {load} كجم. المرة الجاية: {next} كجم.",
    zh: "{load} 公斤做了 {sets} 组 × {done} 次。下次：{next} 公斤。",
    es: "Hiciste {sets} series de {done} con {load} kg. La próxima: {next} kg.",
    hi: "{load} किग्रा पर {sets} सेट × {done} किए। अगली बार: {next} किग्रा।",
    fr: "Vous avez fait {sets} séries de {done} à {load} kg. La prochaine fois : {next} kg.",
  },
  capped: {
    en: "Your ceiling of {ceiling} kg applies, so the weight stays at {next} kg and the reps go up instead.",
    ar: "سقف {ceiling} كجم مطبّق، فالوزن يفضل {next} كجم والتكرارات هي اللي تزيد.",
    zh: "上限 {ceiling} 公斤生效，重量保持 {next} 公斤，改为增加次数。",
    es: "Se aplica tu límite de {ceiling} kg: el peso se queda en {next} kg y suben las repeticiones.",
    hi: "आपकी {ceiling} किग्रा की सीमा लागू है, वज़न {next} किग्रा ही रहेगा और रेप्स बढ़ेंगे।",
    fr: "Votre plafond de {ceiling} kg s'applique : le poids reste à {next} kg et les répétitions augmentent.",
  },
  hold_reps: {
    en: "{load} kg stays. Next time aim for {reps} reps on every set.",
    ar: "{load} كجم ثابت. المرة الجاية استهدف {reps} تكرار في كل مجموعة.",
    zh: "{load} 公斤不变。下次每组目标 {reps} 次。",
    es: "El peso de {load} kg se mantiene. La próxima apunta a {reps} repeticiones en cada serie.",
    hi: "{load} किग्रा वही रहेगा। अगली बार हर सेट में {reps} रेप्स का लक्ष्य रखें।",
    fr: "On garde {load} kg. La prochaine fois, visez {reps} répétitions à chaque série.",
  },
  hold_missing_set: {
    en: "You logged {done} of the {sets} sets at {load} kg. Add the missing sets before the weight moves.",
    ar: "سجّلت {done} من {sets} مجموعات على {load} كجم. كمّل المجموعات الناقصة قبل ما الوزن يزيد.",
    zh: "{load} 公斤你记录了 {sets} 组中的 {done} 组。先把组数补齐，再加重量。",
    es: "Registraste {done} de {sets} series con {load} kg. Completa las series que faltan antes de subir el peso.",
    hi: "{load} किग्रा पर {sets} में से {done} सेट लॉग किए। वज़न बढ़ाने से पहले बाकी सेट पूरे करें।",
    fr: "Vous avez noté {done} séries sur {sets} à {load} kg. Complétez les séries manquantes avant d'augmenter.",
  },
  ease: {
    en: "{done} reps at {load} kg is under the target. Keep the weight and take one set off next time.",
    ar: "{done} تكرار على {load} كجم أقل من الهدف. خلّي الوزن وقلّل مجموعة المرة الجاية.",
    zh: "{load} 公斤只做了 {done} 次，低于目标。重量不变，下次少做一组。",
    es: "{done} repeticiones con {load} kg está por debajo del objetivo. Mantén el peso y quita una serie la próxima vez.",
    hi: "{load} किग्रा पर {done} रेप्स लक्ष्य से कम है। वज़न वही रखें और अगली बार एक सेट कम करें।",
    fr: "{done} répétitions à {load} kg, c'est sous l'objectif. Gardez le poids et retirez une série la prochaine fois.",
  },
  no_load_logged: {
    en: "The last session has no weight recorded, so there is nothing to build on. Log the weight this time and the next step starts from it.",
    ar: "الجلسة اللي فاتت من غير وزن مسجّل، فمفيش حاجة نبني عليها. سجّل الوزن المرة دي والخطوة الجاية تبدأ منه.",
    zh: "上次没有记录重量，无法据此推进。这次记录重量，下一步就从它开始。",
    es: "La última sesión no tiene peso registrado, así que no hay de dónde partir. Registra el peso esta vez y el siguiente paso sale de ahí.",
    hi: "पिछली सेशन में वज़न दर्ज नहीं है, इसलिए आगे बढ़ने का आधार नहीं है। इस बार वज़न लॉग करें, अगला कदम उसी से तय होगा।",
    fr: "La dernière séance n'a pas de poids noté, donc il n'y a rien sur quoi avancer. Notez le poids cette fois et l'étape suivante partira de là.",
  },
  return_after_break: {
    en: "It has been {days} days. Repeat {sets} sets of {reps} at {load} kg before adding anything.",
    ar: "بقالك {days} يوم. كرّر {sets} مجموعات × {reps} على {load} كجم قبل ما تزوّد أي حاجة.",
    zh: "已经 {days} 天没练。先用 {load} 公斤做 {sets} 组 × {reps} 次，再谈加量。",
    es: "Han pasado {days} días. Repite {sets} series de {reps} con {load} kg antes de añadir nada.",
    hi: "{days} दिन हो गए। कुछ भी बढ़ाने से पहले {load} किग्रा पर {sets} सेट × {reps} दोहराएँ।",
    fr: "Cela fait {days} jours. Refaites {sets} séries de {reps} à {load} kg avant d'ajouter quoi que ce soit.",
  },
  bodyweight_add_rep: {
    en: "{done} reps done. Next time: {next} reps, same movement.",
    ar: "عملت {done} تكرار. المرة الجاية: {next} تكرار بنفس التمرين.",
    zh: "完成了 {done} 次。下次同一个动作做 {next} 次。",
    es: "Hiciste {done} repeticiones. La próxima: {next}, el mismo movimiento.",
    hi: "{done} रेप्स हुए। अगली बार उसी मूवमेंट में {next} रेप्स।",
    fr: "{done} répétitions faites. La prochaine fois : {next}, même mouvement.",
  },
  bodyweight_hold: {
    en: "{done} of {reps} reps last time. Repeat the movement and aim for {reps}.",
    ar: "{done} من {reps} تكرار المرة اللي فاتت. كرّر التمرين واستهدف {reps}.",
    zh: "上次 {reps} 次里完成 {done} 次。重复这个动作，目标 {reps} 次。",
    es: "{done} de {reps} repeticiones la última vez. Repite el movimiento y apunta a {reps}.",
    hi: "पिछली बार {reps} में से {done} रेप्स। मूवमेंट दोहराएँ और {reps} का लक्ष्य रखें।",
    fr: "{done} sur {reps} répétitions la dernière fois. Refaites le mouvement en visant {reps}.",
  },
  hold_seconds: {
    en: "You held {done}s against a target of {target}s. Next time: {next}s.",
    ar: "ثبتت {done} ثانية والهدف {target} ثانية. المرة الجاية: {next} ثانية.",
    zh: "你坚持了 {done} 秒，目标是 {target} 秒。下次：{next} 秒。",
    es: "Aguantaste {done} s frente a un objetivo de {target} s. La próxima: {next} s.",
    hi: "आपने {done} सेकंड किया, लक्ष्य {target} सेकंड था। अगली बार: {next} सेकंड।",
    fr: "Vous avez tenu {done} s pour un objectif de {target} s. La prochaine fois : {next} s.",
  },
  blocked: {
    en: "This movement loads an area you marked, so the plan has swapped it out. There is nothing to progress here.",
    ar: "التمرين ده بيحمّل منطقة أنت معلّمها، فالخطة بدّلته. مفيش تقدم هنا.",
    zh: "这个动作会加载你标记的部位，计划已经替换它。这里没有可推进的内容。",
    es: "Este movimiento carga una zona que marcaste, así que el plan lo ha sustituido. Aquí no hay nada que progresar.",
    hi: "यह मूवमेंट आपके चिह्नित हिस्से पर भार डालता है, इसलिए प्लान ने इसे बदल दिया है। यहाँ आगे बढ़ाने की बात नहीं।",
    fr: "Ce mouvement charge une zone que vous avez marquée : le plan l'a remplacé. Rien à progresser ici.",
  },
  hold_jump: {
    en: "The next weight on this equipment is more than 10% above {load} kg, so stay there and add a rep first.",
    ar: "أقرب وزن أعلى على المعدات دي أكتر من 10% فوق {load} كجم، فخلّيك على {load} كجم وزوّد تكرار الأول.",
    zh: "这件器材的下一档比 {load} 公斤高出 10% 以上。先保持 {load} 公斤，多加一次。",
    es: "El siguiente peso de este material supera en más del 10% los {load} kg. Quédate en {load} kg y añade una repetición.",
    hi: "इस उपकरण का अगला वज़न {load} किग्रा से 10% से अधिक है। पहले {load} किग्रा पर रहें और एक रेप बढ़ाएँ।",
    fr: "Le poids suivant sur ce matériel dépasse de plus de 10 % les {load} kg. Restez à {load} kg et ajoutez une répétition.",
  },
  incomplete_log: {
    en: "The last entry here is incomplete ({sets} sets, {reps} reps). Log a full session and the next step starts from it.",
    ar: "آخر تسجيل للتمرين ده ناقص ({sets} مجموعة، {reps} تكرار). سجّل جلسة كاملة والخطوة الجاية تبدأ منها.",
    zh: "这里上次的记录不完整（{sets} 组，{reps} 次）。完整记录一次，下一步就从那里开始。",
    es: "El último registro aquí está incompleto ({sets} series, {reps} repeticiones). Registra una sesión completa y el siguiente paso sale de ahí.",
    hi: "यहाँ पिछली एंट्री अधूरी है ({sets} सेट, {reps} रेप्स)। पूरी सेशन लॉग करें, अगला कदम उसी से तय होगा।",
    fr: "La dernière entrée ici est incomplète ({sets} séries, {reps} répétitions). Notez une séance complète et l'étape suivante partira de là.",
  },
  unavailable: {
    en: "This movement needs equipment you have not selected, so there is no prescription to progress.",
    ar: "التمرين ده محتاج معدات مش مختارة عندك، فمفيش وصفة نتقدّم فيها.",
    zh: "这个动作需要你未选择的器材，所以没有可推进的处方。",
    es: "Este movimiento necesita material que no has seleccionado, así que no hay prescripción que progresar.",
    hi: "इस मूवमेंट के लिए वह उपकरण चाहिए जो आपने नहीं चुना, इसलिए आगे बढ़ाने का कोई नुस्ख़ा नहीं।",
    fr: "Ce mouvement demande du matériel que vous n'avez pas sélectionné : il n'y a pas de prescription à progresser.",
  },
}

/** The card's own labels, kept beside the sentences so one file owns all the words. */
export const PROGRESSION_UI: Record<"title" | "last" | "weight" | "kg" | "sec" | "logAction", Record<Lang, string>> = {
  title: {
    en: "Next session", ar: "الجلسة الجاية", zh: "下次训练",
    es: "Próxima sesión", hi: "अगली सेशन", fr: "Prochaine séance",
  },
  last: {
    en: "Last time", ar: "آخر مرة", zh: "上次",
    es: "Última vez", hi: "पिछली बार", fr: "La dernière fois",
  },
  weight: {
    en: "Weight", ar: "الوزن", zh: "重量",
    es: "Peso", hi: "वज़न", fr: "Poids",
  },
  kg: { en: "kg", ar: "كجم", zh: "公斤", es: "kg", hi: "किग्रा", fr: "kg" },
  sec: { en: "s", ar: "ث", zh: "秒", es: "s", hi: "से", fr: "s" },
  logAction: {
    en: "Log {sets} × {reps}", ar: "سجّل {sets} × {reps}", zh: "记录 {sets} × {reps}",
    es: "Registrar {sets} × {reps}", hi: "{sets} × {reps} लॉग करें", fr: "Noter {sets} × {reps}",
  },
}

export const PROGRESSION_KEYS: ProgressionKey[] = [
  "first_time", "add_load", "capped", "hold_reps", "hold_missing_set", "ease",
  "no_load_logged", "return_after_break", "bodyweight_add_rep", "bodyweight_hold",
  "hold_seconds", "blocked", "unavailable", "incomplete_log", "hold_jump",
]

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    vars[key] === undefined ? whole : String(vars[key]))
}

/** The sentence for one action, in one language, with the numbers already in it. */
export function progressionText(
  key: ProgressionKey,
  lang: Lang,
  vars: Record<string, string | number> = {},
): string {
  const row = T[key]
  return fill(row[lang] ?? row.en, vars)
}

/** Every language at once, which is what the card carries so a language switch needs no recompute. */
export function progressionTextAll(
  key: ProgressionKey,
  vars: Record<string, string | number> = {},
): Record<Lang, string> {
  const out = {} as Record<Lang, string>
  for (const lang of LANGS) out[lang] = progressionText(key, lang, vars)
  return out
}

export function progressionLabel(which: "title" | "last" | "weight" | "kg" | "sec" | "logAction", lang: Lang): string {
  const row = PROGRESSION_UI[which]
  return row[lang] ?? row.en
}

/** Test surface: the raw table, so the check can prove every key has all six languages. */
export const PROGRESSION_TABLE = T
