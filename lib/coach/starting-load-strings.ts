/**
 * The words for a first session's weight, in all six languages the app ships.
 *
 * Same contract as the progression strings: a key with a missing language is a build failure
 * in `tools/starting-load-check.mjs`, because an English sentence in an Arabic session is the
 * defect the catalogue build already refuses.
 *
 * Every sentence here says one of three things and never more: what the equipment's own
 * lightest setting is, how to find the right weight in one ramp, or why the app is not giving
 * a number. None of them claims a result.
 */
import type { Lang } from "../taz/i18n"

export const LANGS: Lang[] = ["en", "ar", "zh", "es", "hi", "fr"]

export type StartingKey =
  | "title"
  | "start_bar"
  | "start_below_bar"
  | "start_dumbbell"
  | "estimate_number"
  | "own_number"
  | "calibrate_machine"
  | "calibrate_free"
  | "bodyweight"
  | "hold_seconds"
  | "blocked"
  | "unavailable"
  | "refer"
  | "capped"
  | "each_hand"
  | "estimate"
  | "lightest"
  | "source_prefix"
  | "log_note"

const T: Record<StartingKey, Record<Lang, string>> = {
  title: {
    en: "Starting load",
    ar: "وزن البداية",
    zh: "起始重量",
    es: "Peso inicial",
    hi: "शुरुआती वज़न",
    fr: "Charge de départ",
  },
  start_bar: {
    en: "First session: the empty bar, {bar} kg. When the last of {reps} reps is easy, add {step} kg and go again.",
    ar: "أول جلسة: البار الفاضي، {bar} كجم. لما آخر تكرار من {reps} يبقى سهل، زوّد {step} كجم وكمّل.",
    zh: "第一次练：空杠，{bar} 公斤。等 {reps} 次的最后一次变轻松，再加 {step} 公斤。",
    es: "Primera sesión: la barra vacía, {bar} kg. Cuando la última de {reps} repeticiones sea fácil, añade {step} kg y repite.",
    hi: "पहली सेशन: खाली बार, {bar} किग्रा। जब {reps} में से आखिरी रेप आसान लगे, तो {step} किग्रा बढ़ाकर दोहराएँ।",
    fr: "Première séance : la barre à vide, {bar} kg. Quand la dernière de {reps} répétitions devient facile, ajoutez {step} kg et recommencez.",
  },
  start_below_bar: {
    en: "The estimate for this movement is under the bar, so the empty bar may already be too heavy. Use a lighter bar or a pair of dumbbells, and log what you actually use.",
    ar: "التقدير للتمرين ده أقل من وزن البار، فالبار الفاضي ممكن يكون تقيل عليك. استخدم بار أخف أو دمبل، وسجّل اللي استخدمته فعلًا.",
    zh: "这个动作的估算低于杠重，空杠可能已经太重。换轻杠或一对哑铃，并记录你实际用的重量。",
    es: "La estimación para este movimiento queda por debajo de la barra, así que la barra vacía puede ser demasiado. Usa una barra más ligera o un par de mancuernas y registra lo que uses.",
    hi: "इस मूवमेंट का अनुमान बार के वज़न से कम है, इसलिए खाली बार भी भारी हो सकती है। हल्की बार या डम्बल जोड़ा लें और जो इस्तेमाल करें वह लॉग करें।",
    fr: "L'estimation pour ce mouvement est sous le poids de la barre : la barre à vide est peut-être déjà trop lourde. Prenez une barre plus légère ou une paire d'haltères, et notez ce que vous utilisez.",
  },
  start_dumbbell: {
    en: "First session: {kg} kg in each hand. When {reps} reps feel easy, take the next dumbbell up the rack.",
    ar: "أول جلسة: {kg} كجم في كل إيد. لما {reps} تكرار يبقوا سهلين، خُد الدمبل اللي بعده على الرف.",
    zh: "第一次练：每只手 {kg} 公斤。等 {reps} 次变轻松，就换架上下一个哑铃。",
    es: "Primera sesión: {kg} kg en cada mano. Cuando {reps} repeticiones te resulten fáciles, sube a la siguiente mancuerna.",
    hi: "पहली सेशन: हर हाथ में {kg} किग्रा। जब {reps} रेप आसान लगें, रैक का अगला डम्बल लें।",
    fr: "Première séance : {kg} kg dans chaque main. Quand {reps} répétitions deviennent faciles, prenez l'haltère suivant sur le rack.",
  },
  estimate_number: {
    en: "Estimate for this movement: {kg} kg for {reps} reps. Log your set and it replaces the estimate.",
    ar: "تقدير للتمرين ده: {kg} كجم لـ {reps} تكرار. سجّل مجموعتك وهو يتحل محل التقدير.",
    zh: "这个动作的估算：{kg} 公斤做 {reps} 次。记录你的组数，估算就被替换。",
    es: "Estimación para este movimiento: {kg} kg para {reps} repeticiones. Registra tu serie y sustituye la estimación.",
    hi: "इस मूवमेंट का अनुमान: {kg} किग्रा में {reps} रेप। अपना सेट लॉग करें, अनुमान उससे बदल जाएगा।",
    fr: "Estimation pour ce mouvement : {kg} kg pour {reps} répétitions. Notez votre série et elle remplacera l'estimation.",
  },
  own_number: {
    en: "Your own measured set sets this: {kg} kg for {reps} reps.",
    ar: "رقمك أنت اللي بيحدد ده: {kg} كجم لـ {reps} تكرار.",
    zh: "这是你自己测出的数字：{kg} 公斤做 {reps} 次。",
    es: "Lo fija tu propia serie medida: {kg} kg para {reps} repeticiones.",
    hi: "यह आपके अपने मापे गए सेट से तय है: {kg} किग्रा में {reps} रेप।",
    fr: "C'est votre propre série mesurée qui le fixe : {kg} kg pour {reps} répétitions.",
  },
  calibrate_machine: {
    en: "A machine stack is not a bar or a dumbbell: plate weights differ by brand, and a pulley can halve what you feel. Start on the lightest plate, go up one plate at a time until {reps} reps are hard but clean, and log that number.",
    ar: "أوزان الأجهزة مش زي البار ولا الدمبل: وزن اللوح بيختلف من جهاز لجهاز، والبكرة ممكن تنصّف الحمل اللي بتحسّه. ابدأ بأخف لوح، واطلع لوح واحد كل مرة لحد ما {reps} تكرار يبقوا صعبين بس بنضارة، وسجّل الرقم ده.",
    zh: "器械配重和杠铃、哑铃不是一回事：每片重量因品牌而异，滑轮还可能把手感减半。从最轻一片开始，一次加一片，直到 {reps} 次吃力但动作干净，然后记录这个数字。",
    es: "La pila de una máquina no es una barra ni una mancuerna: el peso de cada placa cambia según la marca y una polea puede reducir a la mitad lo que sientes. Empieza por la placa más ligera, sube una placa cada vez hasta que {reps} repeticiones cuesten pero salgan limpias, y registra ese número.",
    hi: "मशीन का स्टैक बार या डम्बल जैसा नहीं होता: प्लेट का वज़न ब्रांड के हिसाब से बदलता है और पुली आपको आधा भार महसूस करा सकती है। सबसे हल्की प्लेट से शुरू करें, एक-एक प्लेट बढ़ाएँ जब तक {reps} रेप कठिन पर साफ़ न हों, और वही नंबर लॉग करें।",
    fr: "La pile d'une machine n'est ni une barre ni un haltère : le poids des plaques change selon la marque, et une poulie peut diviser par deux ce que vous ressentez. Commencez par la plaque la plus légère, montez d'une plaque à la fois jusqu'à ce que {reps} répétitions soient dures mais propres, et notez ce nombre.",
  },
  calibrate_free: {
    en: "There is no published starting weight for this movement, so the app will not invent one. Start light, go up until {reps} reps are hard but clean, and log the number you used.",
    ar: "مفيش وزن بداية منشور للتمرين ده، فالتطبيق مش هيخترع رقم. ابدأ خفيف، واطلع لحد ما {reps} تكرار يبقوا صعبين بس بنضارة، وسجّل الرقم اللي استخدمته.",
    zh: "这个动作没有公开的起始重量，所以应用不会编一个。先轻着来，逐级加重，直到 {reps} 次吃力但动作干净，然后记录你用的数字。",
    es: "No hay un peso inicial publicado para este movimiento, así que la app no va a inventarlo. Empieza ligero, sube hasta que {reps} repeticiones cuesten pero salgan limpias, y registra el número que usaste.",
    hi: "इस मूवमेंट के लिए कोई प्रकाशित शुरुआती वज़न नहीं है, इसलिए ऐप कोई नंबर नहीं गढ़ेगा। हल्का शुरू करें, बढ़ाते जाएँ जब तक {reps} रेप कठिन पर साफ़ न हों, और जो नंबर इस्तेमाल किया वह लॉग करें।",
    fr: "Il n'existe pas de charge de départ publiée pour ce mouvement, donc l'app n'en inventera pas. Commencez léger, montez jusqu'à ce que {reps} répétitions soient dures mais propres, et notez le nombre utilisé.",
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
    en: "Your screening answers need a clinician's review before the app sets a load.",
    ar: "إجابات الفحص محتاجة مراجعة دكتور قبل ما التطبيق يحدد وزن.",
    zh: "在应用设定重量之前，你的筛查答案需要医生看一下。",
    es: "Tus respuestas de cribado necesitan la revisión de un profesional antes de que la app fije un peso.",
    hi: "ऐप वज़न तय करने से पहले आपके स्क्रीनिंग जवाबों की डॉक्टर से समीक्षा ज़रूरी है।",
    fr: "Vos réponses de dépistage doivent être revues par un professionnel avant que l'app fixe une charge.",
  },
  capped: {
    en: "Your ceiling of {ceiling} kg applies, so the start is {kg} kg.",
    ar: "سقف {ceiling} كجم مطبّق، فالبداية {kg} كجم.",
    zh: "你的 {ceiling} 公斤上限生效，起始为 {kg} 公斤。",
    es: "Se aplica tu límite de {ceiling} kg, así que el inicio es {kg} kg.",
    hi: "आपकी {ceiling} किग्रा की सीमा लागू है, इसलिए शुरुआत {kg} किग्रा है।",
    fr: "Votre plafond de {ceiling} kg s'applique : le départ est à {kg} kg.",
  },
  each_hand: {
    en: "each hand",
    ar: "لكل إيد",
    zh: "每只手",
    es: "cada mano",
    hi: "प्रति हाथ",
    fr: "par main",
  },
  estimate: {
    en: "estimate",
    ar: "تقدير",
    zh: "估算",
    es: "estimación",
    hi: "अनुमान",
    fr: "estimation",
  },
  lightest: {
    en: "lightest setting",
    ar: "أخف وزن",
    zh: "最轻档",
    es: "ajuste más ligero",
    hi: "सबसे हल्का सेटिंग",
    fr: "réglage le plus léger",
  },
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
  "title", "start_bar", "start_below_bar", "start_dumbbell", "estimate_number", "own_number",
  "calibrate_machine",
  "calibrate_free", "bodyweight", "hold_seconds", "blocked", "unavailable", "refer",
  "capped", "each_hand", "estimate", "lightest", "source_prefix", "log_note",
]
