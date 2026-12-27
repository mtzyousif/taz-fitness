/**
 * The words the equipment feature needs, in the app's six languages.
 *
 * Kept out of the main dictionary on purpose: these strings belong to the equipment model and
 * the load display, and a reviewer reading the equipment change should be able to read its copy
 * in one place. The unit words matter: Arabic reads "كجم" and "رطل", and a load is always printed
 * with its unit, never as a bare number.
 */
import type { Lang } from "./i18n"

export interface EquipStrings {
  /** the library filter that shows only what the user owns */
  myKit: string
  /** the library filter that shows every movement, including the ones they cannot do yet */
  allExercises: string
  /** label before the equipment a movement requires */
  needs: string
  /** generic weight label, without a unit */
  weight: string
  /** the last load logged for this movement */
  lastTime: string
  /** where a beginner starts: the empty bar, the lightest dumbbell, the lowest pin */
  startWith: string
  /** the pulley ratio selector on a cable station */
  pulleyRatio: string
  /** the unit switch in the equipment picker */
  units: string
  /** the profile row that opens the equipment picker */
  yourEquipment: string
  /** what ticking an item does */
  yourEquipmentHint: string
  /** shown when a saved profile used the old catch-all "machine" */
  reviewNeeded: string
  /** the button that opens the picker from that notice */
  review: string
  /** what a barbell total includes */
  total: string
  /** a dumbbell number is per hand */
  perHand: string
  /** a machine number is what the pin selects */
  onThePin: string
  /** a cable number is the load at the handle, after the pulley */
  atTheHandle: string
  /** the unit words themselves */
  unitKg: string
  unitLb: string
  /** title of the equipment step */
  pickTitle: string
  pickBody: string
  /** a movement the user cannot do yet, in the "all exercises" list */
  notInKit: string
  /** the bar weight the user types in for a non-standard bar */
  barWeight: string
  /** nothing ticked yet */
  nothingTicked: string
  /** the unowned-equipment log: how many movements the kit rules out ({n}) */
  excludedTitle: string
  /** why they are missing */
  excludedBody: string
  /** one item and what adding it would open ({item}, {n}) */
  excludedUnlock: string
  /** expand and collapse the list */
  excludedShow: string
  excludedHide: string
  /** the part of the log that bears on today's session ({n}) */
  excludedToday: string
  /** the log when nothing is excluded */
  excludedEmpty: string
}

/** Six full sets, written out: the helper above exists only so the type stays in one place. */
export const EQUIP_STRINGS: Record<Lang, EquipStrings> = {
  en: {
    myKit: "My equipment",
    allExercises: "All exercises",
    needs: "Needs",
    weight: "Weight",
    lastTime: "Last time",
    startWith: "Start with",
    pulleyRatio: "Pulley ratio",
    units: "Weights in",
    yourEquipment: "Your equipment",
    yourEquipmentHint: "The plan and the library only use what you tick.",
    reviewNeeded: "Tell us which machines your gym actually has.",
    review: "Review",
    total: "total",
    perHand: "per dumbbell",
    onThePin: "on the pin",
    atTheHandle: "at the handle",
    unitKg: "kg",
    unitLb: "lb",
    pickTitle: "What do you train with?",
    pickBody: "One tick per machine and per cable station. Nothing is assumed.",
    notInKit: "Not in your kit",
    barWeight: "Bar weight",
    nothingTicked: "Nothing ticked yet: body weight only.",
    excludedTitle: "{n} exercises are out of reach",
    excludedBody: "They need equipment you have not ticked. Tick it and they come back.",
    excludedUnlock: "Add {item}: opens {n}",
    excludedShow: "Show them",
    excludedHide: "Hide",
    excludedToday: "Today's session leaves out {n} for the same reason.",
    excludedEmpty: "Everything in the library fits your equipment.",
  },
  ar: {
    myKit: "أدواتي",
    allExercises: "كل التمارين",
    needs: "محتاج",
    weight: "الوزن",
    lastTime: "آخر مرة",
    startWith: "ابدأ بـ",
    pulleyRatio: "نسبة البكرة",
    units: "الأوزان بـ",
    yourEquipment: "أدواتك",
    yourEquipmentHint: "الخطة والمكتبة بيستخدموا اللي علّمت عليه بس.",
    reviewNeeded: "قول لنا الأجهزة اللي في الجيم عندك فعلاً.",
    review: "راجع",
    total: "الإجمالي",
    perHand: "لكل دمبل",
    onThePin: "على السن",
    atTheHandle: "على المقبض",
    unitKg: "كجم",
    unitLb: "رطل",
    pickTitle: "بتتمرّن بإيه؟",
    pickBody: "علّم على كل جهاز وكل كابل عندك. مفيش حاجة بتتفرض عليك.",
    notInKit: "مش عندك",
    barWeight: "وزن البار",
    nothingTicked: "لسه مفيش حاجة معلّمة: وزن الجسم بس.",
    excludedTitle: "{n} تمرين مش متاح بأدواتك",
    excludedBody: "التمارين دي محتاجة أدوات لسه معلّمتش عليها. علّم عليها وهترجع تاني.",
    excludedUnlock: "لو ضفت {item}: يفتح {n} تمرين",
    excludedShow: "اعرضهم",
    excludedHide: "اخفيهم",
    excludedToday: "جلسة النهاردة استبعدت {n} تمرين لنفس السبب.",
    excludedEmpty: "كل تمارين المكتبة متاحة بأدواتك.",
  },
  zh: {
    myKit: "我的器械",
    allExercises: "全部动作",
    needs: "需要",
    weight: "重量",
    lastTime: "上次",
    startWith: "起始",
    pulleyRatio: "滑轮比",
    units: "重量单位",
    yourEquipment: "你的器械",
    yourEquipmentHint: "计划与动作库只使用你勾选的器械。",
    reviewNeeded: "告诉我们你的健身房实际有哪些器械。",
    review: "去确认",
    total: "总重",
    perHand: "每只哑铃",
    onThePin: "插销重量",
    atTheHandle: "把手处",
    unitKg: "公斤",
    unitLb: "磅",
    pickTitle: "你用什么训练？",
    pickBody: "每台器械、每个滑轮单独勾选，不做任何假设。",
    notInKit: "你没有",
    barWeight: "杠铃杆重量",
    nothingTicked: "还没勾选任何器械：仅自重。",
    excludedTitle: "{n} 个动作暂时不可用",
    excludedBody: "它们需要你还没勾选的器械。勾选后就会出现。",
    excludedUnlock: "加上{item}：解锁 {n} 个",
    excludedShow: "查看",
    excludedHide: "收起",
    excludedToday: "今天的训练也因此少了 {n} 个动作。",
    excludedEmpty: "动作库里的动作都符合你的器械。",
  },
  es: {
    myKit: "Mi equipo",
    allExercises: "Todos",
    needs: "Necesita",
    weight: "Peso",
    lastTime: "Última vez",
    startWith: "Empieza con",
    pulleyRatio: "Relación de polea",
    units: "Pesos en",
    yourEquipment: "Tu equipo",
    yourEquipmentHint: "El plan y la biblioteca solo usan lo que marcas.",
    reviewNeeded: "Dinos qué máquinas tiene tu gimnasio.",
    review: "Revisar",
    total: "total",
    perHand: "por mancuerna",
    onThePin: "en el pasador",
    atTheHandle: "en el mango",
    unitKg: "kg",
    unitLb: "lb",
    pickTitle: "¿Con qué entrenas?",
    pickBody: "Una marca por máquina y por polea. No se da nada por hecho.",
    notInKit: "No lo tienes",
    barWeight: "Peso de la barra",
    nothingTicked: "Nada marcado: solo peso corporal.",
    excludedTitle: "{n} ejercicios quedan fuera",
    excludedBody: "Necesitan material que no has marcado. Márcalo y vuelven.",
    excludedUnlock: "Añade {item}: abre {n}",
    excludedShow: "Verlos",
    excludedHide: "Ocultar",
    excludedToday: "La sesión de hoy deja fuera {n} por lo mismo.",
    excludedEmpty: "Todo lo de la biblioteca encaja con tu equipo.",
  },
  hi: {
    myKit: "मेरे उपकरण",
    allExercises: "सभी व्यायाम",
    needs: "चाहिए",
    weight: "वज़न",
    lastTime: "पिछली बार",
    startWith: "शुरू करें",
    pulleyRatio: "पुली अनुपात",
    units: "वज़न इकाई",
    yourEquipment: "आपके उपकरण",
    yourEquipmentHint: "प्लान और लाइब्रेरी सिर्फ़ वही इस्तेमाल करते हैं जो आप चुनते हैं।",
    reviewNeeded: "बताइए आपके जिम में कौन-सी मशीनें हैं।",
    review: "देखें",
    total: "कुल",
    perHand: "प्रति डम्बल",
    onThePin: "पिन पर",
    atTheHandle: "हैंडल पर",
    unitKg: "किग्रा",
    unitLb: "पाउंड",
    pickTitle: "आप किससे ट्रेन करते हैं?",
    pickBody: "हर मशीन और हर केबल के लिए एक टिक। कुछ भी मान नहीं लिया जाता।",
    notInKit: "आपके पास नहीं",
    barWeight: "बार का वज़न",
    nothingTicked: "अभी कुछ चुना नहीं: सिर्फ़ शरीर का वज़न।",
    excludedTitle: "{n} व्यायाम अभी उपलब्ध नहीं",
    excludedBody: "इन्हें वह उपकरण चाहिए जो आपने नहीं चुना। चुनते ही ये लौट आते हैं।",
    excludedUnlock: "{item} जोड़ें: {n} खुलेंगे",
    excludedShow: "दिखाएँ",
    excludedHide: "छिपाएँ",
    excludedToday: "आज के सत्र में इसी वजह से {n} कम हैं।",
    excludedEmpty: "लाइब्रेरी का हर व्यायाम आपके उपकरण से मेल खाता है।",
  },
  fr: {
    myKit: "Mon matériel",
    allExercises: "Tous les exercices",
    needs: "Nécessite",
    weight: "Charge",
    lastTime: "Dernière fois",
    startWith: "Commencez à",
    pulleyRatio: "Rapport de poulie",
    units: "Charges en",
    yourEquipment: "Votre matériel",
    yourEquipmentHint: "Le plan et la bibliothèque n'utilisent que ce que vous cochez.",
    reviewNeeded: "Dites-nous quelles machines votre salle possède vraiment.",
    review: "Vérifier",
    total: "total",
    perHand: "par haltère",
    onThePin: "sur la broche",
    atTheHandle: "à la poignée",
    unitKg: "kg",
    unitLb: "lb",
    pickTitle: "Avec quoi vous entraînez-vous ?",
    pickBody: "Une coche par machine et par poulie. Rien n'est supposé.",
    notInKit: "Pas dans votre matériel",
    barWeight: "Poids de la barre",
    nothingTicked: "Rien de coché : poids du corps seulement.",
    excludedTitle: "{n} exercices hors de portée",
    excludedBody: "Ils demandent du matériel que vous n'avez pas coché. Cochez-le et ils reviennent.",
    excludedUnlock: "Ajoutez {item} : {n} de plus",
    excludedShow: "Les voir",
    excludedHide: "Masquer",
    excludedToday: "La séance du jour en laisse {n} de côté pour la même raison.",
    excludedEmpty: "Tout ce que contient la bibliothèque correspond à votre matériel.",
  },
}

export function equipFor(l: Lang): EquipStrings {
  return EQUIP_STRINGS[l] ?? EQUIP_STRINGS.en
}
