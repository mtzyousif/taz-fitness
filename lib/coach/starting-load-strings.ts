/**
 * The words for a first session, in all six languages the app ships.
 *
 * Same contract as the progression strings: a key with a missing language is a build failure in
 * `tools/starting-load-check.mjs`, because an English sentence in an Arabic session is the defect
 * the catalogue build already refuses.
 *
 * Every sentence here is a calibration, not a prescription: how to find a weight with clean form,
 * how to leave two or three reps in reserve, and that failure is not the goal. No sentence names a
 * starting kilogram, because the app has no personal basis for one on a first session.
 */
import type { Lang } from "../taz/i18n"

export const LANGS: Lang[] = ["en", "ar", "zh", "es", "hi", "fr"]

export type StartingKey =
  | "title"
  | "calibrate_barbell"
  | "calibrate_dumbbell"
  | "calibrate_machine"
  | "calibrate_free"
  | "no_failure"
  | "own_number"
  | "capped"
  | "bodyweight"
  | "hold_seconds"
  | "blocked"
  | "unavailable"
  | "refer"
  | "kg"
  | "each_hand"
  | "source_prefix"
  | "log_note"

const T: Record<StartingKey, Record<Lang, string>> = {
  title: {
    en: "First session",
    ar: "أول جلسة",
    zh: "第一次练",
    es: "Primera sesión",
    hi: "पहली सेशन",
    fr: "Première séance",
  },
  calibrate_barbell: {
    en: "Start with the bar alone - a lighter bar if this one is too heavy - and rehearse the movement with no plates on. Then add the smallest pair of plates at a time until you can do {reps} clean reps. Keep it light enough that your form stays the same on the last rep.",
    ar: "ابدأ بالبار لوحده، أو ببار أخف لو البار ده تقيل عليك، وأدّي الحركة من غير أي ألواح. بعد كده زوّد أصغر زوج ألواح في كل مرة لحد ما تعمل {reps} تكرار بنضارة. خلّي الوزن خفيف كفاية إن شكل الحركة يفضل زي ما هو لحد آخر تكرار.",
    zh: "先用空杠，如果这根杠太重就换更轻的杠，不加杠片把动作走一遍。然后每次加最小的一对杠片，直到你能做 {reps} 次干净的动作。重量要轻到最后一个动作形态不变。",
    es: "Empieza solo con la barra (una más ligera si esta te pesa demasiado) y ensaya el movimiento sin discos. Luego añade el par de discos más pequeño cada vez hasta hacer {reps} repeticiones limpias. Que el peso sea lo bastante ligero para que la técnica no cambie en la última repetición.",
    hi: "पहले सिर्फ़ बार से शुरू करें - अगर यह बार भारी लगे तो हल्की बार लें - और बिना प्लेट के मूवमेंट दोहराएँ। फिर हर बार सबसे छोटी प्लेट जोड़ी बढ़ाएँ जब तक {reps} साफ़ रेप न हों। वज़न इतना हल्का रखें कि आखिरी रेप तक फ़ॉर्म वही रहे।",
    fr: "Commencez avec la barre seule (une barre plus légère si celle-ci est trop lourde) et répétez le mouvement sans disques. Ajoutez ensuite la plus petite paire de disques à chaque fois jusqu'à réussir {reps} répétitions propres. Restez assez léger pour que la technique ne change pas sur la dernière répétition.",
  },
  calibrate_dumbbell: {
    en: "Take the lightest pair you can control with clean form - not a fixed number, because racks differ. Move up one pair at a time until {reps} clean reps are hard but steady, and stay at the pair where the last rep still looks like the first.",
    ar: "خُد أخف زوج دمبل تقدر تتحكم فيه بحركة نضيفة، ومش رقم ثابت لأن الرَّف بيختلف من جيم للتاني. اطلع للزوج اللي بعده في كل مرة لحد ما {reps} تكرار يبقوا صعبين بس ثابتين، وخلّيك على الزوج اللي آخر تكرار فيه لسه شبه أول تكرار.",
    zh: "先拿你能用干净动作控制的最轻一对，这不是固定数字，因为架子不一样。每次加一对，直到 {reps} 次干净动作吃力但稳，停在最后一个动作和第一个还一样的那一对。",
    es: "Coge el par más ligero que puedas controlar con técnica limpia: no es un número fijo, porque las estanterías cambian. Sube un par cada vez hasta que {reps} repeticiones limpias cuesten pero sean estables, y quédate en el par donde la última repetición se parece a la primera.",
    hi: "सबसे हल्का जोड़ा लें जिसे साफ़ फ़ॉर्म से काबू कर सकें - यह तय नंबर नहीं है, क्योंकि रैक अलग-अलग होते हैं। एक-एक जोड़ा बढ़ाएँ जब तक {reps} साफ़ रेप कठिन पर स्थिर न हों, और उसी जोड़े पर रुकें जहाँ आखिरी रेप पहली जैसी दिखे।",
    fr: "Prenez la paire la plus légère que vous contrôlez avec une technique propre : ce n'est pas un chiffre fixe, les racks diffèrent. Montez d'une paire à la fois jusqu'à ce que {reps} répétitions propres soient dures mais stables, et restez à la paire où la dernière répétition ressemble encore à la première.",
  },
  calibrate_machine: {
    en: "Machines differ from each other, and a machine's number is not a bar's or a dumbbell's. Start at the lowest setting you can control, add one increment at a time until {reps} clean reps are hard but steady, and write down the number you actually used.",
    ar: "الأجهزة بتختلف عن بعضها، ورقم الجهاز مش زي البار ولا الدمبل. ابدأ بأقل إعداد تقدر تتحكم فيه، وزوّد درجة واحدة كل مرة لحد ما {reps} تكرار يبقوا صعبين بس ثابتين، واكتب الرقم اللي استخدمته فعلًا.",
    zh: "每台器械都不一样，器械上的数字不等于杠铃或哑铃。从你能控制的最低档开始，一次加一档，直到 {reps} 次干净动作吃力但稳，并记下你实际用的数字。",
    es: "Cada máquina es distinta, y el número de una máquina no es el de una barra ni el de una mancuerna. Empieza por el ajuste más bajo que puedas controlar, sube un incremento cada vez hasta que {reps} repeticiones limpias cuesten pero sean estables, y anota el número que usaste de verdad.",
    hi: "हर मशीन अलग होती है, और मशीन का नंबर बार या डम्बल का नंबर नहीं है। सबसे कम सेटिंग से शुरू करें जिसे काबू कर सकें, एक-एक स्टेप बढ़ाएँ जब तक {reps} साफ़ रेप कठिन पर स्थिर न हों, और जो नंबर इस्तेमाल किया वह लिख लें।",
    fr: "Les machines diffèrent les unes des autres, et le numéro d'une machine n'est ni celui d'une barre ni celui d'un haltère. Commencez au réglage le plus bas que vous contrôlez, montez d'un cran à la fois jusqu'à ce que {reps} répétitions propres soient dures mais stables, et notez le numéro réellement utilisé.",
  },
  calibrate_free: {
    en: "Start with the lightest resistance you can control, add one step at a time until {reps} clean reps are hard but steady, and log the setting you used.",
    ar: "ابدأ بأخف مقاومة تقدر تتحكم فيها، وزوّد درجة كل مرة لحد ما {reps} تكرار يبقوا صعبين بس ثابتين، وسجّل الإعداد اللي استخدمته.",
    zh: "从你能控制的最轻阻力开始，一次加一档，直到 {reps} 次干净动作吃力但稳，然后记录你用的档位。",
    es: "Empieza con la resistencia más ligera que puedas controlar, sube un paso cada vez hasta que {reps} repeticiones limpias cuesten pero sean estables, y registra el ajuste que usaste.",
    hi: "सबसे हल्के प्रतिरोध से शुरू करें जिसे काबू कर सकें, एक-एक स्टेप बढ़ाएँ जब तक {reps} साफ़ रेप कठिन पर स्थिर न हों, और जो सेटिंग इस्तेमाल की वह लॉग करें।",
    fr: "Commencez avec la résistance la plus légère que vous contrôlez, montez d'un cran à la fois jusqu'à ce que {reps} répétitions propres soient dures mais stables, et notez le réglage utilisé.",
  },
  no_failure: {
    en: "Leave two or three reps in reserve, and do not push to failure on a first session. Clean movement matters more than the number today.",
    ar: "سيب 2-3 تكرارات في الآخر، ومش مطلوب توصل للفشل في أول جلسة. الحركة النضيفة أهم من الرقم النهارده.",
    zh: "留两到三次余力，第一次练不要做到力竭。今天动作干净比数字重要。",
    es: "Deja dos o tres repeticiones en reserva y no llegues al fallo en la primera sesión. Hoy la técnica limpia importa más que el número.",
    hi: "दो-तीन रेप बाकी रखें, और पहली सेशन में फ़ेलियर तक न जाएँ। आज साफ़ मूवमेंट नंबर से ज़्यादा मायने रखता है।",
    fr: "Gardez deux ou trois répétitions en réserve et n'allez pas jusqu'à l'échec lors d'une première séance. Aujourd'hui, la technique propre compte plus que le chiffre.",
  },
  own_number: {
    en: "Your own measured set sets this: {kg} kg for {reps} reps.",
    ar: "رقمك أنت اللي بيحدد ده: {kg} كجم لـ {reps} تكرار.",
    zh: "这是你自己测出的数字：{kg} 公斤做 {reps} 次。",
    es: "Lo fija tu propia serie medida: {kg} kg para {reps} repeticiones.",
    hi: "यह आपके अपने मापे गए सेट से तय है: {kg} किग्रा में {reps} रेप।",
    fr: "C'est votre propre série mesurée qui le fixe : {kg} kg pour {reps} répétitions.",
  },
  capped: {
    en: "Your ceiling of {ceiling} kg applies, so the weight stays at {kg} kg.",
    ar: "سقف {ceiling} كجم مطبّق، فالوزن يفضل {kg} كجم.",
    zh: "你的 {ceiling} 公斤上限生效，重量保持在 {kg} 公斤。",
    es: "Se aplica tu límite de {ceiling} kg, así que el peso se queda en {kg} kg.",
    hi: "आपकी {ceiling} किग्रा की सीमा लागू है, इसलिए वज़न {kg} किग्रा ही रहेगा।",
    fr: "Votre plafond de {ceiling} kg s'applique : le poids reste à {kg} kg.",
  },
  bodyweight: {
    en: "Bodyweight movement: {reps} reps. There is no weight to set.",
    ar: "تمرين بوزن الجسم: {reps} تكرار. مفيش وزن تظبطه.",
    zh: "自重动作：{reps} 次。没有重量可设。",
    es: "Movimiento con peso corporal: {reps} repeticiones. No hay peso que ajustar.",
    hi: "बॉडीवेट मूवमेंट: {reps} रेप। कोई वज़न सेट करने को नहीं।",
    fr: "Mouvement au poids du corps : {reps} répétitions. Aucun poids à régler.",
  },
  hold_seconds: {
    en: "Hold for {reps} seconds. There is no weight to set.",
    ar: "ثبّت {reps} ثانية. مفيش وزن تظبطه.",
    zh: "保持 {reps} 秒。没有重量可设。",
    es: "Aguanta {reps} segundos. No hay peso que ajustar.",
    hi: "{reps} सेकंड होल्ड करें। कोई वज़न सेट करने को नहीं।",
    fr: "Tenez {reps} secondes. Aucun poids à régler.",
  },
  blocked: {
    en: "This movement loads an area you marked, so the plan has already swapped it out.",
    ar: "التمرين ده بيحمّل منطقة أنت معلّم عليها، فالخطة بدّلته خلاص.",
    zh: "这个动作会用到你标记过的部位，计划已经换掉了。",
    es: "Este movimiento carga una zona que marcaste, así que el plan ya lo ha sustituido.",
    hi: "यह मूवमेंट आपके चिह्नित हिस्से पर भार डालता है, इसलिए प्लान इसे बदल चुका है।",
    fr: "Ce mouvement charge une zone que vous avez signalée, le plan l'a donc déjà remplacé.",
  },
  unavailable: {
    en: "You do not have the equipment this movement needs.",
    ar: "مش عندك المعدات اللي التمرين ده محتاجها.",
    zh: "你没有这个动作需要的器械。",
    es: "No tienes el equipo que este movimiento necesita.",
    hi: "इस मूवमेंट के लिए ज़रूरी साज़ो-सामान आपके पास नहीं है।",
    fr: "Vous n'avez pas le matériel que ce mouvement demande.",
  },
  refer: {
    en: "Your screening answers need a clinician's review before the app guides a load.",
    ar: "إجابات الفحص محتاجة مراجعة دكتور قبل ما التطبيق يرشدك لوزن.",
    zh: "在应用指导重量之前，你的筛查答案需要医生看一下。",
    es: "Tus respuestas de cribado necesitan la revisión de un profesional antes de que la app guíe una carga.",
    hi: "ऐप वज़न के बारे में मार्गदर्शन देने से पहले आपके स्क्रीनिंग जवाबों की डॉक्टर से समीक्षा ज़रूरी है।",
    fr: "Vos réponses de dépistage doivent être revues par un professionnel avant que l'app guide une charge.",
  },
  kg: { en: "kg", ar: "كجم", zh: "公斤", es: "kg", hi: "किग्रा", fr: "kg" },
  each_hand: { en: "each hand", ar: "لكل إيد", zh: "每只手", es: "cada mano", hi: "प्रति हाथ", fr: "par main" },
  source_prefix: {
    en: "From",
    ar: "المصدر:",
    zh: "来源：",
    es: "Fuente:",
    hi: "स्रोत:",
    fr: "Source :",
  },
  log_note: {
    en: "The weight field stays empty until you type what you actually used.",
    ar: "خانة الوزن تفضل فاضية لحد ما تكتب اللي استخدمته فعلًا.",
    zh: "重量栏会保持空白，直到你输入实际使用的重量。",
    es: "El campo de peso sigue vacío hasta que escribas lo que usaste de verdad.",
    hi: "वज़न का खाना तब तक खाली रहेगा जब तक आप वह नहीं लिखते जो असल में इस्तेमाल किया।",
    fr: "Le champ du poids reste vide jusqu'à ce que vous saisissiez ce que vous avez réellement utilisé.",
  },
}

export function startingLabel(key: StartingKey, lang: Lang): string {
  const row = T[key]
  return row ? row[lang] ?? row.en : key
}

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    vars[name] === undefined ? whole : String(vars[name]),
  )
}

export function startingText(key: StartingKey, lang: Lang, vars: Record<string, string | number> = {}): string {
  return fill(startingLabel(key, lang), vars)
}

export function startingTextAll(key: StartingKey, vars: Record<string, string | number> = {}): Record<Lang, string> {
  const out = {} as Record<Lang, string>
  for (const lang of LANGS) out[lang] = startingText(key, lang, vars)
  return out
}

export const STARTING_KEYS: StartingKey[] = [
  "title", "calibrate_barbell", "calibrate_dumbbell", "calibrate_machine", "calibrate_free",
  "no_failure", "own_number", "capped", "bodyweight", "hold_seconds", "blocked", "unavailable",
  "refer", "kg", "each_hand", "source_prefix", "log_note",
]
