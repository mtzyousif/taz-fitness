/**
 * Interface strings that are needed before (or outside) the app provider: the Pi gate,
 * the boot-failure screen, the preview banner and the legal footer.
 *
 * They live here rather than in the main dictionary so the auth screen can be translated
 * without a mounted app, and so the app dictionary stays one object per language.
 */
import { detectLang, isLang, langDir, type Lang } from "./i18n"
import { LANG_KEY } from "./storage"

export interface UiStrings {
  authTitle: string
  authWaiting: string
  authTimeout: string
  authFailed: string
  retry: string
  continuePreview: string
  bootTitle: string
  bootBody: string
  bootRetry: string
  notSaved: string
  previewBadge: string
  previewBanner: string
  previewIdentity: string
  medical: string
  privacy: string
  terms: string
  // plan assistant (rule based, no model)
  assistantTitle: string
  assistantIntro: string
  easier: string
  harder: string
  moreCardio: string
  painIn: string
  resetPlan: string
  changedEasier: string
  changedHarder: string
  changedCardio: string
  changedCardioNone: string
  changedInjury: string
  changedReset: string
  noChanges: string
  // achievements
  achievements: string
  earned: string
  locked: string
  // injuries
  injuriesTitle: string
  injuriesBody: string
  addInjury: string
  noInjuries: string
  // challenges
  soloOnly: string
  creditLabel: string
  creditPush: string
  creditSquat: string
  creditCore: string
  creditAny: string
  daysLeft: string
  ended: string
  // metrics
  energyEstimate: string
  doneToday: string
  setsShort: string
  holdLabel: string
  // failure states + validation
  crashTitle: string
  crashBody: string
  reload: string
  invalidDate: string
  milestoneNote: string
  // coaching interview
  interviewIntro: string
  buildPlan: string
  yourWeek: string
  whyThisPlan: string
  nutritionTitle: string
  changeAnswers: string
  questionOf: string
  dayFull: string
  dayUpper: string
  dayLower: string
  dayPush: string
  dayPull: string
  dayLegs: string
  kcal: string
  protein: string
  fat: string
  carbs: string
  knowledgeVersion: string
  finisher: string
  shapeTitle: string
  shapeBody: string
  shapeChange: string
  muscleWorking: string
  muscleAssisting: string
  muscleInactive: string
  anatomyCredit: string
  anatomyCreditsLink: string
  sideView: string
  quarterView: string
  changeView: string
}

const EN: UiStrings = {
  authTitle: "Pi Network Authentication",
  authWaiting: "Signing you in with Pi…",
  authTimeout:
    "Pi did not answer in time. Open this app inside Pi Browser and try again, or look around the preview.",
  authFailed: "Sign-in failed. Please try again.",
  retry: "Try again",
  continuePreview: "Continue in preview",
  bootTitle: "We couldn't load your saved data",
  bootBody:
    "Nothing was erased. Your saved copy is still on this device and in Pi. Try again.",
  bootRetry: "Try again",
  notSaved: "Not saved yet — your changes are waiting to be saved",
  previewBadge: "Preview · demo data",
  previewBanner: "Preview build — demo data. Nothing you do here is saved.",
  previewIdentity: "Preview — demo data",
  medical:
    "Taz Fitness offers general training guidance, not medical advice. Talk to a doctor before you start a new programme, and stop if something hurts.",
  privacy: "Privacy",
  terms: "Terms",
  assistantTitle: "Plan assistant",
  assistantIntro:
    "This is a rule-based plan assistant, not an AI model. It changes your plan in four ways and always says what changed.",
  easier: "Make it easier",
  harder: "Make it harder",
  moreCardio: "Add cardio",
  painIn: "Pain in…",
  resetPlan: "Reset plan changes",
  changedEasier: "Done: one set off every exercise. Reps stay where they are.",
  changedHarder: "Done: one extra set on every exercise.",
  changedCardio: "Done: a conditioning exercise added to every training day.",
  changedCardioNone: "No second conditioning exercise fits your equipment, so nothing changed.",
  changedInjury: "Done: that region is now protected. Mild takes a set off, moderate swaps the exercise, severe removes it.",
  changedReset: "Done: back to the plan's default sets and reps.",
  noChanges: "No plan changes applied yet. Use the buttons above.",
  achievements: "Achievements",
  earned: "Earned",
  locked: "Locked",
  injuriesTitle: "Injuries",
  injuriesBody: "Mark a region and how bad it is. Your plan adapts: mild takes a set off, moderate swaps the exercise, severe removes it.",
  addInjury: "Add an injury",
  noInjuries: "No injuries marked.",
  soloOnly: "Solo challenges: your own progress, no leaderboard and no other participants.",
  creditLabel: "Counts",
  creditPush: "Push exercises",
  creditSquat: "Squat and legs",
  creditCore: "Core and holds",
  creditAny: "Any exercise",
  daysLeft: "days left",
  ended: "Ended",
  energyEstimate: "Est. energy today",
  doneToday: "done today",
  setsShort: "sets",
  holdLabel: "hold",
  crashTitle: "Something broke on this screen",
  crashBody: "Nothing was changed and your saved data is untouched. Reload to continue.",
  reload: "Reload",
  invalidDate: "Enter a valid date.",
  milestoneNote: "Dates where the time to your target is 25, 50, 75 and 100% done.",
  interviewIntro: "Seven questions, then a plan with the reason for every choice. Rule-based, not a model.",
  buildPlan: "Build my plan",
  yourWeek: "Your week",
  whyThisPlan: "Why this plan",
  nutritionTitle: "Nutrition",
  changeAnswers: "Change my answers",
  questionOf: "Question {n} of {total}",
  dayFull: "Full body", dayUpper: "Upper", dayLower: "Lower", dayPush: "Push", dayPull: "Pull", dayLegs: "Legs",
  kcal: "kcal", protein: "Protein", fat: "Fat", carbs: "Carbs",
  knowledgeVersion: "Coaching data v{v}",
  finisher: "Finisher",
  muscleWorking: "Working",
  muscleAssisting: "Assisting",
  muscleInactive: "Not involved",
  shapeTitle: "Your build",
  shapeBody: "A starting point for the plan, not a measurement. It is not a body-fat estimate and not a health assessment. You can change it any time.",
  shapeChange: "Change your answer",
  anatomyCredit: "3D anatomy: muscle.fyi (CC BY-SA 4.0), derived from Z-Anatomy and BodyParts3D. Shorts and skin layer added by us.",
  anatomyCreditsLink: "Credits",
  sideView: "Side view",
  quarterView: "Three-quarter view",
  changeView: "Change view"
}

const AR: UiStrings = {
  authTitle: "الدخول عبر Pi",
  authWaiting: "جارٍ تسجيل الدخول عبر Pi…",
  authTimeout:
    "Pi ما ردّش في الوقت المحدد. افتح التطبيق من داخل Pi Browser وجرّب تاني، أو خُد لفة في المعاينة.",
  authFailed: "فشل تسجيل الدخول. جرّب تاني.",
  retry: "جرّب تاني",
  continuePreview: "افتح المعاينة",
  bootTitle: "مقدرناش نقرأ بياناتك المحفوظة",
  bootBody:
    "مفيش حاجة اتمسحت. النسخة المحفوظة لسه موجودة على الجهاز وفي Pi. جرّب تاني.",
  bootRetry: "إعادة المحاولة",
  notSaved: "لسه ما اتحفظش — التغييرات مستنية الحفظ",
  previewBadge: "معاينة · بيانات تجريبية",
  previewBanner: "نسخة معاينة — بيانات تجريبية، ومفيش أي حاجة بتتحفظ.",
  previewIdentity: "معاينة — بيانات تجريبية",
  medical:
    "تاز فيتنس بيقدّم إرشاد تدريبي عام، مش نصيحة طبية. استشير دكتور قبل ما تبدأ برنامج جديد، ووقّف لو حسّيت بألم.",
  privacy: "الخصوصية",
  terms: "الشروط",
  assistantTitle: "مساعد الخطة",
  assistantIntro:
    "ده مساعد خطة بالقواعد، مش موديل ذكاء اصطناعي. بيغيّر خطتك بأربع طرق وبيقولك إيه اللي اتغيّر.",
  easier: "سهّلها",
  harder: "صعّبها",
  moreCardio: "ضيف كارديو",
  painIn: "ألم في…",
  resetPlan: "إرجاع الخطة للأصل",
  changedEasier: "تم: مجموعة أقل من كل تمرين. التكرارات زي ما هي.",
  changedHarder: "تم: مجموعة زيادة في كل تمرين.",
  changedCardio: "تم: تمرين لياقة مضاف لكل يوم تدريب.",
  changedCardioNone: "مفيش تمرين كارديو تاني يناسب أدواتك، فمفيش حاجة اتغيرت.",
  changedInjury: "تم: المنطقة دي بقت محمية. البسيط بيشيل مجموعة، والمتوسط بيستبدل التمرين، والشديد بيشيله.",
  changedReset: "تم: رجعنا للمجموعات والتكرارات الأصلية.",
  noChanges: "مفيش تغييرات في الخطة لحد دلوقتي. استخدم الأزرار فوق.",
  achievements: "الإنجازات",
  earned: "مكتسب",
  locked: "مقفول",
  injuriesTitle: "الإصابات",
  injuriesBody: "حدد المنطقة وشدة الإصابة. خطتك بتتظبط: البسيط بيشيل مجموعة، والمتوسط بيستبدل التمرين، والشديد بيشيله.",
  addInjury: "أضف إصابة",
  noInjuries: "مفيش إصابات مسجلة.",
  soloOnly: "تحديات فردية: تقدمك انت بس، مفيش لوحة ترتيب ولا مشاركين تانيين.",
  creditLabel: "بيتحسب",
  creditPush: "تمارين الدفع",
  creditSquat: "القرفصاء والأرجل",
  creditCore: "الجذع والثبات",
  creditAny: "أي تمرين",
  daysLeft: "يوم باقي",
  ended: "انتهى",
  energyEstimate: "طاقة تقديرية النهاردة",
  doneToday: "خلصت النهاردة",
  setsShort: "مجموعات",
  holdLabel: "ثبات",
  crashTitle: "حصل خطأ في الشاشة دي",
  crashBody: "مفيش حاجة اتغيّرت وبياناتك المحفوظة زي ما هي. اعمل تحديث للصفحة.",
  reload: "تحديث",
  invalidDate: "اكتب تاريخ صحيح.",
  milestoneNote: "تواريخ بيكمل فيها ٢٥٪ و٥٠٪ و٧٥٪ و١٠٠٪ من المدة لهدفك.",
  interviewIntro: "سبع أسئلة، وبعدها خطة مع سبب كل اختيار. قواعد مش موديل.",
  buildPlan: "اعمل خطتي",
  yourWeek: "أسبوعك",
  whyThisPlan: "ليه الخطة دي",
  nutritionTitle: "التغذية",
  changeAnswers: "غيّر إجاباتي",
  questionOf: "سؤال {n} من {total}",
  dayFull: "كامل الجسم", dayUpper: "علوي", dayLower: "سفلي", dayPush: "دفع", dayPull: "سحب", dayLegs: "أرجل",
  kcal: "سعرة", protein: "بروتين", fat: "دهون", carbs: "كارب",
  knowledgeVersion: "بيانات التدريب إصدار {v}",
  finisher: "إنهاء",
  muscleWorking: "يعمل",
  muscleAssisting: "يساعد",
  muscleInactive: "غير مشارك",
  shapeTitle: "بنية جسمك",
  shapeBody: "دي نقطة بداية للخطة، مش قياس. مش تقدير دهون ومش تقييم صحي. تقدر تغيّرها في أي وقت.",
  shapeChange: "غيّر إجابتك",
  anatomyCredit: "الشكل ثلاثي الأبعاد: muscle.fyi (CC BY-SA 4.0)، مبني على Z-Anatomy وBodyParts3D. الشورت وطبقة الجلد من عملنا.",
  anatomyCreditsLink: "المصادر",
  sideView: "من الجانب",
  quarterView: "من زاوية تلات أرباع",
  changeView: "غيّر الزاوية"
}

const ZH: UiStrings = {
  authTitle: "Pi 网络登录",
  authWaiting: "正在通过 Pi 登录…",
  authTimeout: "Pi 没有及时响应。请在 Pi Browser 中打开本应用后重试，或先看看预览。",
  authFailed: "登录失败，请重试。",
  retry: "重试",
  continuePreview: "进入预览",
  bootTitle: "无法读取你保存的数据",
  bootBody: "没有任何数据被删除。保存的副本仍在这台设备和 Pi 上。请重试。",
  bootRetry: "重试",
  notSaved: "尚未保存 — 你的更改正在等待保存",
  previewBadge: "预览 · 演示数据",
  previewBanner: "预览版本 — 演示数据，此处的操作不会被保存。",
  previewIdentity: "预览 — 演示数据",
  medical:
    "Taz Fitness 提供一般训练指导，不是医疗建议。开始新计划前请咨询医生，如有疼痛请停止。",
  privacy: "隐私",
  terms: "条款",
  assistantTitle: "计划助手",
  assistantIntro: "这是基于规则的计划助手，不是 AI 模型。它通过四种方式调整计划，并说明改了什么。",
  easier: "降低强度",
  harder: "提高强度",
  moreCardio: "增加有氧",
  painIn: "疼痛部位…",
  resetPlan: "恢复默认计划",
  changedEasier: "已完成：每个动作减少一组，次数不变。",
  changedHarder: "已完成：每个动作增加一组。",
  changedCardio: "已完成：每个训练日增加一个体能动作。",
  changedCardioNone: "没有第二个适合你器械的体能动作，所以没有变化。",
  changedInjury: "已完成：该部位已受保护。轻微减一组，中等替换动作，严重则移除。",
  changedReset: "已完成：恢复默认组数与次数。",
  noChanges: "还没有调整计划。请使用上方按钮。",
  achievements: "成就",
  earned: "已获得",
  locked: "未解锁",
  injuriesTitle: "伤病",
  injuriesBody: "标记部位和严重程度。计划会调整：轻微减一组，中等替换动作，严重移除动作。",
  addInjury: "添加伤病",
  noInjuries: "没有标记伤病。",
  soloOnly: "个人挑战：只记录你自己的进度，没有排行榜，也没有其他参与者。",
  creditLabel: "计入",
  creditPush: "推类动作",
  creditSquat: "深蹲与腿部",
  creditCore: "核心与静力",
  creditAny: "任何动作",
  daysLeft: "天剩余",
  ended: "已结束",
  energyEstimate: "今日预估能量",
  doneToday: "今日已完成",
  setsShort: "组",
  holdLabel: "静力",
  crashTitle: "此页面出错了",
  crashBody: "没有改动任何内容，已保存的数据不受影响。请刷新页面。",
  reload: "刷新",
  invalidDate: "请输入有效日期。",
  milestoneNote: "距离目标 25%、50%、75% 和 100% 时间完成的日期。",
  interviewIntro: "七个问题，然后给出计划并解释每个选择。基于规则，不是模型。",
  buildPlan: "生成我的计划",
  yourWeek: "你的一周",
  whyThisPlan: "为什么这样安排",
  nutritionTitle: "营养",
  changeAnswers: "修改我的回答",
  questionOf: "第 {n} 题，共 {total} 题",
  dayFull: "全身", dayUpper: "上肢", dayLower: "下肢", dayPush: "推", dayPull: "拉", dayLegs: "腿",
  kcal: "千卡", protein: "蛋白质", fat: "脂肪", carbs: "碳水",
  knowledgeVersion: "训练数据 v{v}",
  finisher: "收尾",
  muscleWorking: "主要发力",
  muscleAssisting: "辅助",
  muscleInactive: "未参与",
  shapeTitle: "你的体型",
  shapeBody: "这是计划的起点，不是测量。它不是体脂估算，也不是健康评估。你可以随时修改。",
  shapeChange: "修改答案",
  anatomyCredit: "3D 解剖：muscle.fyi（CC BY-SA 4.0），源自 Z-Anatomy 与 BodyParts3D。短裤与皮肤层由我们添加。",
  anatomyCreditsLink: "来源",
  sideView: "侧面",
  quarterView: "四分之三视角",
  changeView: "切换视角"
}

const ES: UiStrings = {
  authTitle: "Acceso con Pi Network",
  authWaiting: "Iniciando sesión con Pi…",
  authTimeout:
    "Pi no respondió a tiempo. Abre esta app dentro de Pi Browser e inténtalo de nuevo, o mira la vista previa.",
  authFailed: "No se pudo iniciar sesión. Inténtalo de nuevo.",
  retry: "Reintentar",
  continuePreview: "Continuar en la vista previa",
  bootTitle: "No pudimos cargar tus datos guardados",
  bootBody:
    "No se borró nada. Tu copia guardada sigue en este dispositivo y en Pi. Inténtalo de nuevo.",
  bootRetry: "Reintentar",
  notSaved: "Aún sin guardar — tus cambios esperan para guardarse",
  previewBadge: "Vista previa · datos de demo",
  previewBanner: "Versión de vista previa — datos de demo. Nada de lo que hagas aquí se guarda.",
  previewIdentity: "Vista previa — datos de demo",
  medical:
    "Taz Fitness ofrece orientación general de entrenamiento, no consejo médico. Consulta a un médico antes de empezar un programa nuevo y detente si algo duele.",
  privacy: "Privacidad",
  terms: "Términos",
  assistantTitle: "Asistente de plan",
  assistantIntro:
    "Es un asistente de plan basado en reglas, no un modelo de IA. Cambia tu plan de cuatro formas y siempre dice qué cambió.",
  easier: "Hazlo más fácil",
  harder: "Hazlo más difícil",
  moreCardio: "Añadir cardio",
  painIn: "Dolor en…",
  resetPlan: "Restablecer el plan",
  changedEasier: "Hecho: una serie menos en cada ejercicio. Las repeticiones no cambian.",
  changedHarder: "Hecho: una serie más en cada ejercicio.",
  changedCardio: "Hecho: un ejercicio de acondicionamiento en cada día de entrenamiento.",
  changedCardioNone: "Ningún segundo ejercicio de acondicionamiento encaja con tu equipo, así que nada cambió.",
  changedInjury: "Hecho: esa zona queda protegida. Leve quita una serie, moderada cambia el ejercicio, grave lo elimina.",
  changedReset: "Hecho: vuelta a las series y repeticiones por defecto.",
  noChanges: "Aún no hay cambios en el plan. Usa los botones de arriba.",
  achievements: "Logros",
  earned: "Conseguido",
  locked: "Bloqueado",
  injuriesTitle: "Lesiones",
  injuriesBody: "Marca una zona y su gravedad. El plan se adapta: leve quita una serie, moderada cambia el ejercicio, grave lo elimina.",
  addInjury: "Añadir lesión",
  noInjuries: "Sin lesiones marcadas.",
  soloOnly: "Retos individuales: solo tu progreso, sin clasificación ni otros participantes.",
  creditLabel: "Cuenta",
  creditPush: "Ejercicios de empuje",
  creditSquat: "Sentadilla y piernas",
  creditCore: "Core y estáticos",
  creditAny: "Cualquier ejercicio",
  daysLeft: "días restantes",
  ended: "Terminado",
  energyEstimate: "Energía estimada hoy",
  doneToday: "hecho hoy",
  setsShort: "series",
  holdLabel: "isométrico",
  crashTitle: "Algo falló en esta pantalla",
  crashBody: "No se cambió nada y tus datos guardados siguen intactos. Recarga para continuar.",
  reload: "Recargar",
  invalidDate: "Introduce una fecha válida.",
  milestoneNote: "Fechas en las que se cumple el 25, 50, 75 y 100% del tiempo hasta tu meta.",
  interviewIntro: "Siete preguntas y un plan con el motivo de cada decisión. Basado en reglas, no un modelo.",
  buildPlan: "Crear mi plan",
  yourWeek: "Tu semana",
  whyThisPlan: "Por qué este plan",
  nutritionTitle: "Nutrición",
  changeAnswers: "Cambiar mis respuestas",
  questionOf: "Pregunta {n} de {total}",
  dayFull: "Cuerpo completo", dayUpper: "Tren superior", dayLower: "Tren inferior", dayPush: "Empuje", dayPull: "Tirón", dayLegs: "Piernas",
  kcal: "kcal", protein: "Proteína", fat: "Grasa", carbs: "Carbohidratos",
  knowledgeVersion: "Datos de entrenamiento v{v}",
  finisher: "Finalizador",
  muscleWorking: "Trabaja",
  muscleAssisting: "Asiste",
  muscleInactive: "Sin participar",
  shapeTitle: "Tu complexión",
  shapeBody: "Es un punto de partida para el plan, no una medición. No es una estimación de grasa ni una valoración de salud. Puedes cambiarla cuando quieras.",
  shapeChange: "Cambiar tu respuesta",
  anatomyCredit: "Anatomía 3D: muscle.fyi (CC BY-SA 4.0), derivada de Z-Anatomy y BodyParts3D. El short y la capa de piel los añadimos nosotros.",
  anatomyCreditsLink: "Créditos",
  sideView: "Vista lateral",
  quarterView: "Vista de tres cuartos",
  changeView: "Cambiar vista"
}

const HI: UiStrings = {
  authTitle: "Pi नेटवर्क साइन-इन",
  authWaiting: "Pi से साइन इन हो रहा है…",
  authTimeout:
    "Pi ने समय पर जवाब नहीं दिया। इस ऐप को Pi Browser में खोलकर फिर कोशिश करें, या प्रीव्यू देख लें।",
  authFailed: "साइन-इन नहीं हो सका। फिर कोशिश करें।",
  retry: "फिर कोशिश करें",
  continuePreview: "प्रीव्यू में जाएँ",
  bootTitle: "आपका सेव किया डेटा लोड नहीं हो सका",
  bootBody: "कुछ भी मिटाया नहीं गया। आपकी सेव कॉपी इस डिवाइस और Pi पर मौजूद है। फिर कोशिश करें।",
  bootRetry: "फिर कोशिश करें",
  notSaved: "अभी सेव नहीं हुआ — आपके बदलाव सेव होने का इंतज़ार कर रहे हैं",
  previewBadge: "प्रीव्यू · डेमो डेटा",
  previewBanner: "प्रीव्यू बिल्ड — डेमो डेटा। यहाँ किया कुछ भी सेव नहीं होता।",
  previewIdentity: "प्रीव्यू — डेमो डेटा",
  medical:
    "Taz Fitness सामान्य ट्रेनिंग मार्गदर्शन देता है, चिकित्सकीय सलाह नहीं। नया प्रोग्राम शुरू करने से पहले डॉक्टर से बात करें, और दर्द हो तो रुक जाएँ।",
  privacy: "गोपनीयता",
  terms: "शर्तें",
  assistantTitle: "प्लान सहायक",
  assistantIntro:
    "यह नियम-आधारित प्लान सहायक है, AI मॉडल नहीं। यह चार तरीकों से प्लान बदलता है और बताता है क्या बदला।",
  easier: "आसान करें",
  harder: "कठिन करें",
  moreCardio: "कार्डियो जोड़ें",
  painIn: "दर्द कहाँ…",
  resetPlan: "प्लान रीसेट करें",
  changedEasier: "हो गया: हर व्यायाम से एक सेट कम। रेप्स वही रहेंगे।",
  changedHarder: "हो गया: हर व्यायाम में एक सेट ज़्यादा।",
  changedCardio: "हो गया: हर ट्रेनिंग दिन में एक कंडीशनिंग व्यायाम जोड़ा।",
  changedCardioNone: "आपके उपकरणों के लिए दूसरा कंडीशनिंग व्यायाम नहीं है, इसलिए कुछ नहीं बदला।",
  changedInjury: "हो गया: वह हिस्सा सुरक्षित है। हल्का एक सेट कम करता है, मध्यम व्यायाम बदलता है, गंभीर हटा देता है।",
  changedReset: "हो गया: डिफ़ॉल्ट सेट और रेप्स पर वापस।",
  noChanges: "अभी कोई बदलाव नहीं। ऊपर के बटन इस्तेमाल करें।",
  achievements: "उपलब्धियाँ",
  earned: "अर्जित",
  locked: "लॉक",
  injuriesTitle: "चोटें",
  injuriesBody: "हिस्सा और गंभीरता चुनें। प्लान बदलता है: हल्का एक सेट कम, मध्यम व्यायाम बदल, गंभीर हटा देता है।",
  addInjury: "चोट जोड़ें",
  noInjuries: "कोई चोट दर्ज नहीं।",
  soloOnly: "सोलो चुनौतियाँ: सिर्फ आपकी प्रगति, कोई लीडरबोर्ड या अन्य प्रतिभागी नहीं।",
  creditLabel: "गिना जाता है",
  creditPush: "पुश व्यायाम",
  creditSquat: "स्क्वैट और पैर",
  creditCore: "कोर और होल्ड",
  creditAny: "कोई भी व्यायाम",
  daysLeft: "दिन बाकी",
  ended: "समाप्त",
  energyEstimate: "आज अनुमानित ऊर्जा",
  doneToday: "आज पूरा",
  setsShort: "सेट",
  holdLabel: "होल्ड",
  crashTitle: "इस स्क्रीन में कुछ गड़बड़ हुई",
  crashBody: "कुछ नहीं बदला और आपका सेव डेटा सुरक्षित है। जारी रखने के लिए रीलोड करें।",
  reload: "रीलोड",
  invalidDate: "मान्य तिथि दर्ज करें।",
  milestoneNote: "वे तारीखें जब लक्ष्य तक का 25, 50, 75 और 100% समय पूरा होता है।",
  interviewIntro: "सात सवाल, फिर हर चुनाव के कारण के साथ प्लान। नियम-आधारित, मॉडल नहीं।",
  buildPlan: "मेरा प्लान बनाएँ",
  yourWeek: "आपका हफ़्ता",
  whyThisPlan: "यह प्लान क्यों",
  nutritionTitle: "पोषण",
  changeAnswers: "मेरे जवाब बदलें",
  questionOf: "सवाल {n} / {total}",
  dayFull: "पूरा शरीर", dayUpper: "ऊपरी", dayLower: "निचला", dayPush: "पुश", dayPull: "पुल", dayLegs: "लेग्स",
  kcal: "kcal", protein: "प्रोटीन", fat: "फैट", carbs: "कार्ब्स",
  knowledgeVersion: "कोचिंग डेटा v{v}",
  finisher: "फ़िनिशर",
  muscleWorking: "काम कर रही",
  muscleAssisting: "सहायक",
  muscleInactive: "शामिल नहीं",
  shapeTitle: "आपकी बनावट",
  shapeBody: "यह प्लान की शुरुआत है, कोई माप नहीं। यह फैट का अनुमान या स्वास्थ्य मूल्यांकन नहीं है। आप इसे कभी भी बदल सकते हैं।",
  shapeChange: "अपना जवाब बदलें",
  anatomyCredit: "3D एनाटॉमी: muscle.fyi (CC BY-SA 4.0), Z-Anatomy और BodyParts3D से व्युत्पन्न। शॉर्ट्स और स्किन लेयर हमने जोड़े हैं।",
  anatomyCreditsLink: "स्रोत",
  sideView: "बगल से",
  quarterView: "तीन-चौथाई दृश्य",
  changeView: "दृश्य बदलें"
}

const FR: UiStrings = {
  authTitle: "Connexion Pi Network",
  authWaiting: "Connexion avec Pi…",
  authTimeout:
    "Pi n'a pas répondu à temps. Ouvrez cette application dans Pi Browser et réessayez, ou explorez l'aperçu.",
  authFailed: "La connexion a échoué. Réessayez.",
  retry: "Réessayer",
  continuePreview: "Continuer dans l'aperçu",
  bootTitle: "Impossible de charger vos données enregistrées",
  bootBody:
    "Rien n'a été effacé. Votre copie est toujours sur cet appareil et dans Pi. Réessayez.",
  bootRetry: "Réessayer",
  notSaved: "Pas encore enregistré — vos modifications attendent d'être sauvegardées",
  previewBadge: "Aperçu · données de démo",
  previewBanner: "Version d'aperçu — données de démo. Rien de ce que vous faites ici n'est enregistré.",
  previewIdentity: "Aperçu — données de démo",
  medical:
    "Taz Fitness propose des conseils d'entraînement généraux, pas un avis médical. Consultez un médecin avant de commencer un nouveau programme et arrêtez en cas de douleur.",
  privacy: "Confidentialité",
  terms: "Conditions",
  assistantTitle: "Assistant de plan",
  assistantIntro:
    "C'est un assistant de plan à règles, pas un modèle d'IA. Il modifie votre plan de quatre façons et dit toujours ce qui a changé.",
  easier: "Faciliter",
  harder: "Durcir",
  moreCardio: "Ajouter du cardio",
  painIn: "Douleur à…",
  resetPlan: "Réinitialiser le plan",
  changedEasier: "Fait : une série de moins par exercice. Les répétitions ne changent pas.",
  changedHarder: "Fait : une série de plus par exercice.",
  changedCardio: "Fait : un exercice de conditionnement ajouté chaque jour d'entraînement.",
  changedCardioNone: "Aucun second exercice de conditionnement ne correspond à votre matériel, donc rien n'a changé.",
  changedInjury: "Fait : cette zone est protégée. Léger retire une série, modéré remplace l'exercice, sévère le supprime.",
  changedReset: "Fait : retour aux séries et répétitions par défaut.",
  noChanges: "Aucun changement de plan pour l'instant. Utilisez les boutons ci-dessus.",
  achievements: "Succès",
  earned: "Obtenu",
  locked: "Verrouillé",
  injuriesTitle: "Blessures",
  injuriesBody: "Marquez une zone et sa gravité. Le plan s'adapte : léger retire une série, modéré remplace l'exercice, sévère le supprime.",
  addInjury: "Ajouter une blessure",
  noInjuries: "Aucune blessure indiquée.",
  soloOnly: "Défis solo : votre progression seule, sans classement ni autres participants.",
  creditLabel: "Compte",
  creditPush: "Exercices de poussée",
  creditSquat: "Squat et jambes",
  creditCore: "Gainage et statiques",
  creditAny: "Tout exercice",
  daysLeft: "jours restants",
  ended: "Terminé",
  energyEstimate: "Énergie estimée aujourd'hui",
  doneToday: "fait aujourd'hui",
  setsShort: "séries",
  holdLabel: "statique",
  crashTitle: "Un problème est survenu sur cet écran",
  crashBody: "Rien n'a été modifié et vos données enregistrées sont intactes. Rechargez pour continuer.",
  reload: "Recharger",
  invalidDate: "Saisissez une date valide.",
  milestoneNote: "Dates auxquelles 25, 50, 75 et 100 % du temps jusqu'à votre objectif sont écoulés.",
  interviewIntro: "Sept questions, puis un plan avec la raison de chaque choix. À base de règles, pas un modèle.",
  buildPlan: "Créer mon plan",
  yourWeek: "Votre semaine",
  whyThisPlan: "Pourquoi ce plan",
  nutritionTitle: "Nutrition",
  changeAnswers: "Modifier mes réponses",
  questionOf: "Question {n} sur {total}",
  dayFull: "Corps entier", dayUpper: "Haut du corps", dayLower: "Bas du corps", dayPush: "Poussée", dayPull: "Tirage", dayLegs: "Jambes",
  kcal: "kcal", protein: "Protéines", fat: "Lipides", carbs: "Glucides",
  knowledgeVersion: "Données d'entraînement v{v}",
  finisher: "Finisher",
  muscleWorking: "Travaille",
  muscleAssisting: "Assiste",
  muscleInactive: "Non sollicité",
  shapeTitle: "Ta carrure",
  shapeBody: "Un point de départ pour le plan, pas une mesure. Ce n'est ni une estimation de masse grasse ni une évaluation de santé. Tu peux la changer à tout moment.",
  shapeChange: "Changer ta réponse",
  anatomyCredit: "Anatomie 3D : muscle.fyi (CC BY-SA 4.0), dérivée de Z-Anatomy et BodyParts3D. Le short et la couche de peau sont de nous.",
  anatomyCreditsLink: "Crédits",
  sideView: "Vue de côté",
  quarterView: "Vue de trois quarts",
  changeView: "Changer de vue"
}

const UI: Record<Lang, UiStrings> = { en: EN, ar: AR, zh: ZH, es: ES, hi: HI, fr: FR }

export function uiFor(lang: Lang): UiStrings {
  return UI[lang] ?? EN
}

/** The language the device last used, readable before React hydrates. */
export function storedLang(): Lang {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LANG_KEY)
      if (isLang(saved)) return saved
    } catch {
      // storage may be blocked; fall through to the device language
    }
  }
  return detectLang()
}

export { langDir }
