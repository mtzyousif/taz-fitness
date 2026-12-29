export type Lang = "en" | "ar" | "zh" | "es" | "hi" | "fr"

export interface LangDef {
  id: Lang
  label: string
  native: string
  flag: string
  dir: "ltr" | "rtl"
}

export const LANGUAGES: LangDef[] = [
  { id: "en", label: "English", native: "English", flag: "🇬🇧", dir: "ltr" },
  { id: "ar", label: "Arabic", native: "العربية", flag: "🇸🇦", dir: "rtl" },
  { id: "zh", label: "Chinese", native: "简体中文", flag: "🇨🇳", dir: "ltr" },
  { id: "es", label: "Spanish", native: "Español", flag: "🇪🇸", dir: "ltr" },
  { id: "hi", label: "Hindi", native: "हिन्दी", flag: "🇮🇳", dir: "ltr" },
  { id: "fr", label: "French", native: "Français", flag: "🇫🇷", dir: "ltr" },
]

export const LANG_IDS = LANGUAGES.map((l) => l.id) as Lang[]
export const LANG_SET = new Set<string>(LANG_IDS)
export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && LANG_SET.has(v)
}
export function langDir(l: Lang): "ltr" | "rtl" {
  return l === "ar" ? "rtl" : "ltr"
}

export function detectLang(): Lang {
  if (typeof navigator === "undefined") return "en"
  const raw = (navigator.language || "en").toLowerCase()
  const code = raw.split("-")[0]
  if (isLang(code)) return code
  return "en"
}

// Small extra labels that don't warrant a full Dict entry, still localized.
export interface Extras {
  all: string
  library: string
  tools: string
  exercise: string
  viewAll: string
  signedInPi: string
  remove: string
}
export const EXTRAS: Record<Lang, Extras> = {
  en: { all: "All", library: "Exercises", tools: "1RM", exercise: "Exercise", viewAll: "View all", signedInPi: "Signed in with Pi", remove: "Remove" },
  ar: { all: "الكل", library: "التمارين", tools: "أقصى تكرار", exercise: "التمرين", viewAll: "عرض الكل", signedInPi: "تم الدخول عبر Pi", remove: "إزالة" },
  zh: { all: "全部", library: "动作库", tools: "1RM", exercise: "动作", viewAll: "查看全部", signedInPi: "已通过 Pi 登录", remove: "移除" },
  es: { all: "Todo", library: "Ejercicios", tools: "1RM", exercise: "Ejercicio", viewAll: "Ver todo", signedInPi: "Sesión con Pi", remove: "Quitar" },
  hi: { all: "सभी", library: "एक्सरसाइज़", tools: "1RM", exercise: "एक्सरसाइज़", viewAll: "सभी देखें", signedInPi: "Pi से साइन इन", remove: "हटाएँ" },
  fr: { all: "Tout", library: "Exercices", tools: "1RM", exercise: "Exercice", viewAll: "Tout voir", signedInPi: "Connecté avec Pi", remove: "Retirer" },
}
export function extrasFor(l: Lang): Extras {
  return EXTRAS[l] ?? EXTRAS.en
}

/**
 * Home equipment a person may already own. The coach only prescribes what they tick, so the
 * catalogue's band and dumbbell movements are reachable without pretending to own a gym.
 */
export const HOME_EQUIPMENT: Array<{ id: string; label: Record<Lang, string> }> = [
  { id: "band", label: { en: "Band", ar: "حبل مطاطي", zh: "弹力带", es: "Banda", hi: "बैंड", fr: "Élastique" } },
  { id: "dumbbell", label: { en: "Dumbbells", ar: "دمبل", zh: "哑铃", es: "Mancuernas", hi: "डम्बल", fr: "Haltères" } },
  { id: "pullup_bar", label: { en: "Pull-up bar", ar: "بار عقلة", zh: "单杠", es: "Barra de dominadas", hi: "पुल-अप बार", fr: "Barre de traction" } },
  { id: "bench", label: { en: "Bench", ar: "مقعد", zh: "训练凳", es: "Banco", hi: "बेंच", fr: "Banc" } },
  { id: "barbell", label: { en: "Barbell", ar: "بار حديد", zh: "杠铃", es: "Barra", hi: "बारबेल", fr: "Barre" } },
]

export const HOME_EQUIPMENT_TITLE: Record<Lang, string> = {
  en: "Anything else at home?",
  ar: "عندك حاجة تانية في البيت؟",
  zh: "家里还有别的器械吗？",
  es: "¿Tienes algo más en casa?",
  hi: "घर पर और कुछ है?",
  fr: "Autre chose à la maison ?",
}

export const HOME_EQUIPMENT_HINT: Record<Lang, string> = {
  en: "Tick what you actually have. The plan only prescribes what it can see.",
  ar: "علّم على اللي عندك فعلاً. الخطة بتوصف اللي تقدر تعمله بس.",
  zh: "勾选你实际拥有的器械，计划只会安排你能做的动作。",
  es: "Marca lo que realmente tienes. El plan solo receta lo que puede usar.",
  hi: "जो वास्तव में है वही चुनें। प्लान उतना ही लिखेगा जो आप कर सकते हैं।",
  fr: "Cochez ce que vous avez vraiment. Le plan ne prescrit que ce que vous pouvez faire.",
}

export interface Dict {
  appName: string
  // nav
  navHome: string
  navWorkouts: string
  navCoach: string
  navCommunity: string
  navProfile: string
  // common
  next: string
  back: string
  save: string
  // onboarding
  obWelcomeTitle: string
  obWelcomeBody: string
  obGetStarted: string
  obInjuryTitle: string
  obInjuryBody: string
  obTapBody: string
  obMild: string
  obModerate: string
  obSevere: string
  obInjuryNote: string
  obInjuryNotePh: string
  obNoInjuries: string
  obEquipTitle: string
  obEquipBody: string
  obHome: string
  obHomeDesc: string
  obGym: string
  obGymDesc: string
  obBioTitle: string
  obBioBody: string
  obWeight: string
  obLevel: string
  obBeginner: string
  obIntermediate: string
  obAdvanced: string
  obGoalTitle: string
  obGoalBody: string
  obStrength: string
  obFatLoss: string
  obEndurance: string
  obGeneral: string
  obTargetDate: string
  obForecast: string
  obGenerate: string
  // body regions
  rgNeckShoulders: string
  rgArms: string
  rgChest: string
  rgBack: string
  rgCore: string
  rgGlutes: string
  rgQuads: string
  rgHamstrings: string
  rgCalves: string
  rgFeet: string
  // home
  hiGreeting: string
  hStreak: string
  hDays: string
  hTodayPlan: string
  hRestDay: string
  hMilestones: string
  hTotalReps: string
  hWorkouts: string
  // workouts
  wHub: string
  wHubBody: string
  wHomeMode: string
  wGymMode: string
  wHeatmap: string
  wFront: string
  wBack: string
  wRotate: string
  /** prefix for a clip that stands in for the movement, e.g. "closest clip" */
  closestClip: string
  /** the movement a stand-in clip shows, where the app has no exercise record for it */
  clipDips: string
  /** shown instead of the 3D stage when a movement has no clip at all */
  no3dClip: string
  wPlay: string
  wSlowMo: string
  wZoom: string
  wLow: string
  wHigh: string
  wInstructions: string
  wMuscles: string
  wSets: string
  wReps: string
  wLogSet: string
  wSetLogged: string
  wCompleteExercise: string
  wExerciseDone: string
  wAdaptedNote: string
  w1rm: string
  w1rmDesc: string
  wEstimate: string
  wWeightLifted: string
  wRepsDone: string
  wYour1rm: string
  wTrend: string
  wNoData: string
  diffBeginner: string
  diffIntermediate: string
  diffAdvanced: string
  // coach
  cTitle: string
  cSubtitle: string
  // community
  cmTitle: string
  cmSubtitle: string
  cmActive: string
  cmBrowse: string
  cmJoin: string
  cmLeave: string
  cmCreate: string
  cmCreateTitle: string
  cmChallengeName: string
  cmDuration: string
  cmGoal: string
  cmCreated: string
  // profile
  pTitle: string
  pMember: string
  pSettings: string
  pLanguage: string
  pResetOnboarding: string
  pInjuries: string
  // toasts / notices
}

const en: Dict = {
  appName: "Taz Fitness",
  navHome: "Home", navWorkouts: "Workouts", navCoach: "Assistant", navCommunity: "Community", navProfile: "Profile",
  next: "Next", back: "Back", save: "Save", obWelcomeTitle: "Welcome to Taz Fitness",
  obWelcomeBody: "Plans built from your gear, your level and your goal, and adjusted around any injury you mark.",
  obGetStarted: "Get started",
  obInjuryTitle: "Any injuries?",
  obInjuryBody: "Tap the body to flag areas to protect. Your coach adapts every routine around them.",
  obTapBody: "Tap a region to mark it",
  obMild: "Mild", obModerate: "Moderate", obSevere: "Severe",
  obInjuryNote: "Add a note",
  obInjuryNotePh: "e.g. left knee, avoid deep squats",
  obNoInjuries: "No injuries flagged — you can add these later.",
  obEquipTitle: "Where do you train?",
  obEquipBody: "This shapes every exercise we suggest.",
  obHome: "Home", obHomeDesc: "Bodyweight, dumbbells, bands & common items",
  obGym: "Gym", obGymDesc: "Full machines, cables & free weights",
  obBioTitle: "About you",
  obBioBody: "Your weight is used for the energy estimate only.",
  obWeight: "Weight (kg)", obLevel: "Fitness level",
  obBeginner: "Beginner", obIntermediate: "Intermediate", obAdvanced: "Advanced",
  obGoalTitle: "Your main goal",
  obGoalBody: "Pick one focus and a target date.",
  obStrength: "Strength", obFatLoss: "Fat loss", obEndurance: "Endurance", obGeneral: "General fitness",
  obTargetDate: "Target date",
  obForecast: "Estimated milestone timeline",
  obGenerate: "Generate my week 1",
  rgNeckShoulders: "Neck & shoulders", rgArms: "Arms", rgChest: "Chest", rgBack: "Back", rgCore: "Core", rgGlutes: "Glutes", rgQuads: "Quads", rgHamstrings: "Hamstrings", rgCalves: "Calves", rgFeet: "Feet",
  hiGreeting: "Let's move",
  hStreak: "Streak", hDays: "days",
  hTodayPlan: "Today's plan", hRestDay: "Rest day", hMilestones: "Milestones",
  hTotalReps: "Total reps", hWorkouts: "Workouts", wHub: "Workout hub", wHubBody: "Every exercise shows the muscles it loads, on the side of the body that shows them.",
  wHomeMode: "Home", wGymMode: "Gym",
  wHeatmap: "Muscle map", wFront: "Front", wBack: "Back",
  wRotate: "Rotate", wPlay: "Play", wSlowMo: "Slow-mo", wZoom: "Zoom", closestClip: "closest clip", clipDips: "dips", no3dClip: "No 3D clip for this movement",
  wLow: "Low", wHigh: "High",
  wInstructions: "Instructions", wMuscles: "Muscles worked", wSets: "Sets", wReps: "Reps", wLogSet: "Log set", wSetLogged: "Set logged", wCompleteExercise: "Complete exercise", wExerciseDone: "Done", wAdaptedNote: "Adapted to protect your injuries",
  w1rm: "1RM estimator", w1rmDesc: "Estimate your one-rep max from a sub-max set.",
  wEstimate: "Estimate", wWeightLifted: "Weight (kg)", wRepsDone: "Reps", wYour1rm: "Your estimated 1RM", wTrend: "Progress trend", wNoData: "Log a set to see your trend.",
  diffBeginner: "Beginner", diffIntermediate: "Intermediate", diffAdvanced: "Advanced",
  cTitle: "Plan assistant", cSubtitle: "Change sets, add cardio, or mark an injury. Every change is shown.",
  cmTitle: "Challenges", cmSubtitle: "Solo challenges: your own streak, your own numbers.",
  cmActive: "Your challenges", cmBrowse: "Browse", cmJoin: "Join", cmLeave: "Leave",
  cmCreate: "Create challenge", cmCreateTitle: "New challenge", cmChallengeName: "Name", cmDuration: "Duration (days)", cmGoal: "Goal (total reps)", cmCreated: "Challenge created",
  pTitle: "Profile", pMember: "Member", pSettings: "Settings", pLanguage: "Language",
  pResetOnboarding: "Redo onboarding",
  pInjuries: "Protected areas", }

const ar: Dict = {
  appName: "تاز فتنس",
  navHome: "الرئيسية", navWorkouts: "التمارين", navCoach: "المساعد", navCommunity: "المجتمع", navProfile: "حسابي",
  next: "التالي", back: "رجوع", save: "حفظ", obWelcomeTitle: "مرحبًا بك في تاز فتنس",
  obWelcomeBody: "خطط مبنية على معداتك ومستواك وهدفك، وبتتظبط حسب أي إصابة تسجلها.",
  obGetStarted: "لنبدأ",
  obInjuryTitle: "هل لديك إصابات؟",
  obInjuryBody: "اضغط على الجسم لتحديد المناطق التي تحتاج حماية. يتكيّف المدرب مع كل برنامج.",
  obTapBody: "اضغط على منطقة لتحديدها",
  obMild: "خفيفة", obModerate: "متوسطة", obSevere: "شديدة",
  obInjuryNote: "أضف ملاحظة",
  obInjuryNotePh: "مثال: الركبة اليسرى، تجنّب القرفصاء العميق",
  obNoInjuries: "لا إصابات محددة — يمكنك إضافتها لاحقًا.",
  obEquipTitle: "أين تتمرّن؟",
  obEquipBody: "هذا يحدد كل تمرين نقترحه.",
  obHome: "المنزل", obHomeDesc: "وزن الجسم، دمبل، أحزمة وأدوات شائعة",
  obGym: "النادي", obGymDesc: "أجهزة كاملة، كابلات وأوزان حرة",
  obBioTitle: "معلومات عنك",
  obBioBody: "الوزن بيُستخدم في تقدير الطاقة بس.",
  obWeight: "الوزن (كجم)", obLevel: "مستوى اللياقة",
  obBeginner: "مبتدئ", obIntermediate: "متوسط", obAdvanced: "متقدم",
  obGoalTitle: "هدفك الرئيسي",
  obGoalBody: "اختر تركيزًا واحدًا وتاريخًا مستهدفًا.",
  obStrength: "القوة", obFatLoss: "خسارة الدهون", obEndurance: "التحمّل", obGeneral: "لياقة عامة",
  obTargetDate: "التاريخ المستهدف",
  obForecast: "الجدول الزمني التقديري للإنجازات",
  obGenerate: "أنشئ أسبوعي الأول",
  rgNeckShoulders: "الرقبة والكتفان", rgArms: "الذراعان", rgChest: "الصدر", rgBack: "الظهر", rgCore: "الجذع", rgGlutes: "المؤخرة", rgQuads: "الفخذ الأمامي", rgHamstrings: "الفخذ الخلفي", rgCalves: "السمانة", rgFeet: "القدمان",
  hiGreeting: "لنتحرّك",
  hStreak: "التتابع", hDays: "أيام",
  hTodayPlan: "خطة اليوم", hRestDay: "يوم راحة", hMilestones: "الإنجازات",
  hTotalReps: "إجمالي التكرارات", hWorkouts: "التمارين", wHub: "مركز التمارين", wHubBody: "كل تمرين بيوضّح العضلات اللي بيحمّلها، على وش الجسم اللي بيبان فيه.",
  wHomeMode: "المنزل", wGymMode: "النادي",
  wHeatmap: "خريطة العضلات", wFront: "أمام", wBack: "خلف",
  wRotate: "تدوير", wPlay: "تشغيل", wSlowMo: "بطيء", wZoom: "تكبير", closestClip: "أقرب مقطع", clipDips: "غطس", no3dClip: "لا يوجد مقطع ثلاثي الأبعاد لهذه الحركة",
  wLow: "منخفض", wHigh: "مرتفع",
  wInstructions: "التعليمات", wMuscles: "العضلات العاملة", wSets: "المجموعات", wReps: "التكرارات", wLogSet: "سجّل المجموعة", wSetLogged: "تم التسجيل", wCompleteExercise: "أكمل التمرين", wExerciseDone: "تم", wAdaptedNote: "مُعدّل لحماية إصاباتك",
  w1rm: "حاسبة أقصى تكرار", w1rmDesc: "قدّر أقصى وزن لتكرار واحد من مجموعة أقل من الأقصى.",
  wEstimate: "احسب", wWeightLifted: "الوزن (كجم)", wRepsDone: "التكرارات", wYour1rm: "أقصى تكرار تقديري", wTrend: "منحنى التقدّم", wNoData: "سجّل مجموعة لرؤية منحناك.",
  diffBeginner: "مبتدئ", diffIntermediate: "متوسط", diffAdvanced: "متقدم",
  cTitle: "مساعد الخطة", cSubtitle: "غيّر المجموعات، ضيف كارديو، أو سجّل إصابة. كل تغيير بيظهر.",
  cmTitle: "التحديات", cmSubtitle: "تحديات فردية: تتابعك وأرقامك انت.",
  cmActive: "تحدياتك", cmBrowse: "استعرض", cmJoin: "انضم", cmLeave: "غادر",
  cmCreate: "أنشئ تحديًا", cmCreateTitle: "تحدٍّ جديد", cmChallengeName: "الاسم", cmDuration: "المدة (أيام)", cmGoal: "الهدف (إجمالي التكرارات)", cmCreated: "تم إنشاء التحدي",
  pTitle: "حسابي", pMember: "عضو", pSettings: "الإعدادات", pLanguage: "اللغة",
  pResetOnboarding: "إعادة الإعداد",
  pInjuries: "المناطق المحمية", }

const zh: Dict = {
  appName: "Taz 健身",
  navHome: "首页", navWorkouts: "训练", navCoach: "助手", navCommunity: "社区", navProfile: "我的",
  next: "下一步", back: "返回", save: "保存", obWelcomeTitle: "欢迎来到 Taz 健身",
  obWelcomeBody: "根据你的器材、水平和目标制定计划，并按你标记的伤病调整。",
  obGetStarted: "开始",
  obInjuryTitle: "有伤病吗？",
  obInjuryBody: "点击身体标记需要保护的部位，教练会据此调整每套训练。",
  obTapBody: "点击部位进行标记",
  obMild: "轻微", obModerate: "中等", obSevere: "严重",
  obInjuryNote: "添加备注",
  obInjuryNotePh: "例如：左膝，避免深蹲",
  obNoInjuries: "未标记伤病 — 可稍后添加。",
  obEquipTitle: "你在哪里训练？",
  obEquipBody: "这将决定我们推荐的每个动作。",
  obHome: "居家", obHomeDesc: "自重、哑铃、弹力带及常见物品",
  obGym: "健身房", obGymDesc: "全套器械、绳索与自由重量",
  obBioTitle: "关于你",
  obBioBody: "体重仅用于估算能量消耗。",
  obWeight: "体重 (kg)", obLevel: "健身水平",
  obBeginner: "初学者", obIntermediate: "中级", obAdvanced: "高级",
  obGoalTitle: "你的主要目标",
  obGoalBody: "选择一个重点和目标日期。",
  obStrength: "力量", obFatLoss: "减脂", obEndurance: "耐力", obGeneral: "综合健身",
  obTargetDate: "目标日期",
  obForecast: "预计里程碑时间线",
  obGenerate: "生成第一周",
  rgNeckShoulders: "颈肩", rgArms: "手臂", rgChest: "胸部", rgBack: "背部", rgCore: "核心", rgGlutes: "臀部", rgQuads: "股四头肌", rgHamstrings: "腘绳肌", rgCalves: "小腿", rgFeet: "足部",
  hiGreeting: "开始运动",
  hStreak: "连续", hDays: "天",
  hTodayPlan: "今日计划", hRestDay: "休息日", hMilestones: "里程碑",
  hTotalReps: "总次数", hWorkouts: "训练次数", wHub: "训练中心", wHubBody: "每个动作都显示它练到的肌肉，并切换到能看清的那一面。",
  wHomeMode: "居家", wGymMode: "健身房",
  wHeatmap: "肌肉图", wFront: "正面", wBack: "背面",
  wRotate: "旋转", wPlay: "播放", wSlowMo: "慢动作", wZoom: "缩放", closestClip: "最接近的片段", clipDips: "臂屈伸", no3dClip: "这个动作没有 3D 片段",
  wLow: "低", wHigh: "高",
  wInstructions: "说明", wMuscles: "参与肌肉", wSets: "组数", wReps: "次数", wLogSet: "记录组", wSetLogged: "已记录", wCompleteExercise: "完成动作", wExerciseDone: "完成", wAdaptedNote: "已调整以保护伤病",
  w1rm: "1RM 估算", w1rmDesc: "从次极限组估算你的单次最大重量。",
  wEstimate: "估算", wWeightLifted: "重量 (kg)", wRepsDone: "次数", wYour1rm: "预计 1RM", wTrend: "进步趋势", wNoData: "记录一组以查看趋势。",
  diffBeginner: "初级", diffIntermediate: "中级", diffAdvanced: "高级",
  cTitle: "计划助手", cSubtitle: "调整组数、增加有氧或标记伤病，每项改动都会显示。",
  cmTitle: "挑战", cmSubtitle: "个人挑战：你的连续记录，你的数字。",
  cmActive: "你的挑战", cmBrowse: "浏览", cmJoin: "加入", cmLeave: "退出",
  cmCreate: "创建挑战", cmCreateTitle: "新挑战", cmChallengeName: "名称", cmDuration: "时长（天）", cmGoal: "目标（总次数）", cmCreated: "挑战已创建",
  pTitle: "我的", pMember: "成员", pSettings: "设置", pLanguage: "语言",
  pResetOnboarding: "重新引导",
  pInjuries: "保护部位", }

const es: Dict = {
  appName: "Taz Fitness",
  navHome: "Inicio", navWorkouts: "Rutinas", navCoach: "Asistente", navCommunity: "Comunidad", navProfile: "Perfil",
  next: "Siguiente", back: "Atrás", save: "Guardar", obWelcomeTitle: "Bienvenido a Taz Fitness",
  obWelcomeBody: "Planes hechos según tu equipo, tu nivel y tu meta, y ajustados según las lesiones que marques.",
  obGetStarted: "Empezar",
  obInjuryTitle: "¿Alguna lesión?",
  obInjuryBody: "Toca el cuerpo para marcar zonas a proteger. Tu coach adapta cada rutina.",
  obTapBody: "Toca una zona para marcarla",
  obMild: "Leve", obModerate: "Moderada", obSevere: "Grave",
  obInjuryNote: "Añadir nota",
  obInjuryNotePh: "ej. rodilla izquierda, evitar sentadillas profundas",
  obNoInjuries: "Sin lesiones marcadas — puedes añadirlas después.",
  obEquipTitle: "¿Dónde entrenas?",
  obEquipBody: "Esto define cada ejercicio que sugerimos.",
  obHome: "Casa", obHomeDesc: "Peso corporal, mancuernas, bandas y objetos comunes",
  obGym: "Gimnasio", obGymDesc: "Máquinas, poleas y peso libre",
  obBioTitle: "Sobre ti",
  obBioBody: "El peso solo se usa para estimar la energía.",
  obWeight: "Peso (kg)", obLevel: "Nivel físico",
  obBeginner: "Principiante", obIntermediate: "Intermedio", obAdvanced: "Avanzado",
  obGoalTitle: "Tu meta principal",
  obGoalBody: "Elige un enfoque y una fecha objetivo.",
  obStrength: "Fuerza", obFatLoss: "Pérdida de grasa", obEndurance: "Resistencia", obGeneral: "Fitness general",
  obTargetDate: "Fecha objetivo",
  obForecast: "Cronograma estimado de hitos",
  obGenerate: "Generar mi semana 1",
  rgNeckShoulders: "Cuello y hombros", rgArms: "Brazos", rgChest: "Pecho", rgBack: "Espalda", rgCore: "Núcleo", rgGlutes: "Glúteos", rgQuads: "Cuádriceps", rgHamstrings: "Isquios", rgCalves: "Gemelos", rgFeet: "Pies",
  hiGreeting: "A movernos",
  hStreak: "Racha", hDays: "días",
  hTodayPlan: "Plan de hoy", hRestDay: "Descanso", hMilestones: "Hitos",
  hTotalReps: "Reps totales", hWorkouts: "Rutinas", wHub: "Centro de rutinas", wHubBody: "Cada ejercicio muestra los músculos que carga, en el lado del cuerpo donde se ven.",
  wHomeMode: "Casa", wGymMode: "Gimnasio",
  wHeatmap: "Mapa muscular", wFront: "Frente", wBack: "Espalda",
  wRotate: "Girar", wPlay: "Reproducir", wSlowMo: "Lento", wZoom: "Zoom", closestClip: "clip más cercano", clipDips: "fondos", no3dClip: "Sin clip 3D para este movimiento",
  wLow: "Baja", wHigh: "Alta",
  wInstructions: "Instrucciones", wMuscles: "Músculos trabajados", wSets: "Series", wReps: "Reps", wLogSet: "Registrar serie", wSetLogged: "Serie registrada", wCompleteExercise: "Completar ejercicio", wExerciseDone: "Hecho", wAdaptedNote: "Adaptado para proteger tus lesiones",
  w1rm: "Estimador 1RM", w1rmDesc: "Estima tu máximo de una repetición desde una serie submáxima.",
  wEstimate: "Estimar", wWeightLifted: "Peso (kg)", wRepsDone: "Reps", wYour1rm: "Tu 1RM estimado", wTrend: "Tendencia de progreso", wNoData: "Registra una serie para ver tu tendencia.",
  diffBeginner: "Principiante", diffIntermediate: "Intermedio", diffAdvanced: "Avanzado",
  cTitle: "Asistente de plan", cSubtitle: "Cambia series, añade cardio o marca una lesión. Cada cambio se muestra.",
  cmTitle: "Retos", cmSubtitle: "Retos individuales: tu racha, tus números.",
  cmActive: "Tus retos", cmBrowse: "Explorar", cmJoin: "Unirse", cmLeave: "Salir",
  cmCreate: "Crear reto", cmCreateTitle: "Nuevo reto", cmChallengeName: "Nombre", cmDuration: "Duración (días)", cmGoal: "Meta (reps totales)", cmCreated: "Reto creado",
  pTitle: "Perfil", pMember: "Miembro", pSettings: "Ajustes", pLanguage: "Idioma",
  pResetOnboarding: "Rehacer configuración",
  pInjuries: "Zonas protegidas", }

const hi: Dict = {
  appName: "Taz फिटनेस",
  navHome: "होम", navWorkouts: "वर्कआउट", navCoach: "सहायक", navCommunity: "समुदाय", navProfile: "प्रोफ़ाइल",
  next: "आगे", back: "पीछे", save: "सहेजें", obWelcomeTitle: "Taz फिटनेस में आपका स्वागत है",
  obWelcomeBody: "आपके उपकरण, स्तर और लक्ष्य से बनी योजनाएँ, जो आपकी बताई चोट के अनुसार बदलती हैं।",
  obGetStarted: "शुरू करें",
  obInjuryTitle: "कोई चोट?",
  obInjuryBody: "सुरक्षित रखने वाले हिस्सों को चिह्नित करने के लिए शरीर पर टैप करें। कोच हर रूटीन को ढालता है।",
  obTapBody: "चिह्नित करने के लिए क्षेत्र पर टैप करें",
  obMild: "हल्की", obModerate: "मध्यम", obSevere: "गंभीर",
  obInjuryNote: "नोट जोड़ें",
  obInjuryNotePh: "जैसे बायाँ घुटना, गहरे स्क्वैट से बचें",
  obNoInjuries: "कोई चोट चिह्नित नहीं — बाद में जोड़ सकते हैं।",
  obEquipTitle: "आप कहाँ ट्रेन करते हैं?",
  obEquipBody: "यह हर सुझाए गए व्यायाम को तय करता है।",
  obHome: "घर", obHomeDesc: "बॉडीवेट, डम्बल, बैंड और आम वस्तुएँ",
  obGym: "जिम", obGymDesc: "पूर्ण मशीनें, केबल और फ्री वेट",
  obBioTitle: "आपके बारे में",
  obBioBody: "वज़न सिर्फ़ ऊर्जा अनुमान के लिए इस्तेमाल होता है।",
  obWeight: "वज़न (किग्रा)", obLevel: "फिटनेस स्तर",
  obBeginner: "शुरुआती", obIntermediate: "मध्यम", obAdvanced: "उन्नत",
  obGoalTitle: "आपका मुख्य लक्ष्य",
  obGoalBody: "एक फोकस और लक्ष्य तिथि चुनें।",
  obStrength: "ताकत", obFatLoss: "फैट लॉस", obEndurance: "सहनशक्ति", obGeneral: "सामान्य फिटनेस",
  obTargetDate: "लक्ष्य तिथि",
  obForecast: "अनुमानित माइलस्टोन समयरेखा",
  obGenerate: "मेरा सप्ताह 1 बनाएँ",
  rgNeckShoulders: "गर्दन और कंधे", rgArms: "बाँहें", rgChest: "छाती", rgBack: "पीठ", rgCore: "कोर", rgGlutes: "ग्लूट्स", rgQuads: "क्वाड्स", rgHamstrings: "हैमस्ट्रिंग", rgCalves: "पिंडली", rgFeet: "पैर",
  hiGreeting: "चलिए शुरू करें",
  hStreak: "स्ट्रीक", hDays: "दिन",
  hTodayPlan: "आज की योजना", hRestDay: "आराम दिवस", hMilestones: "माइलस्टोन",
  hTotalReps: "कुल रेप्स", hWorkouts: "वर्कआउट", wHub: "वर्कआउट हब", wHubBody: "हर व्यायाम दिखाता है कौन-सी मांसपेशियाँ काम करती हैं, शरीर के उस हिस्से पर जहाँ वे दिखती हैं।",
  wHomeMode: "घर", wGymMode: "जिम",
  wHeatmap: "मसल हीटमैप", wFront: "आगे", wBack: "पीछे",
  wRotate: "घुमाएँ", wPlay: "चलाएँ", wSlowMo: "धीमा", wZoom: "ज़ूम", closestClip: "सबसे नज़दीकी क्लिप", clipDips: "डिप्स", no3dClip: "इस मूवमेंट की 3D क्लिप नहीं है",
  wLow: "कम", wHigh: "अधिक",
  wInstructions: "निर्देश", wMuscles: "काम करने वाली मांसपेशियाँ", wSets: "सेट", wReps: "रेप्स", wLogSet: "सेट लॉग करें", wSetLogged: "सेट लॉग हुआ", wCompleteExercise: "व्यायाम पूरा करें", wExerciseDone: "हो गया", wAdaptedNote: "आपकी चोटों की सुरक्षा हेतु ढाला गया",
  w1rm: "1RM अनुमानक", w1rmDesc: "सब-मैक्स सेट से अपना वन-रेप मैक्स अनुमान लगाएँ।",
  wEstimate: "अनुमान", wWeightLifted: "वज़न (किग्रा)", wRepsDone: "रेप्स", wYour1rm: "आपका अनुमानित 1RM", wTrend: "प्रगति ट्रेंड", wNoData: "ट्रेंड देखने के लिए एक सेट लॉग करें।",
  diffBeginner: "शुरुआती", diffIntermediate: "मध्यम", diffAdvanced: "उन्नत",
  cTitle: "प्लान सहायक", cSubtitle: "सेट बदलें, कार्डियो जोड़ें, या चोट दर्ज करें। हर बदलाव दिखता है।",
  cmTitle: "चुनौतियाँ", cmSubtitle: "सोलो चुनौतियाँ: आपकी स्ट्रीक, आपके आँकड़े।",
  cmActive: "आपकी चुनौतियाँ", cmBrowse: "ब्राउज़", cmJoin: "शामिल हों", cmLeave: "छोड़ें",
  cmCreate: "चुनौती बनाएँ", cmCreateTitle: "नई चुनौती", cmChallengeName: "नाम", cmDuration: "अवधि (दिन)", cmGoal: "लक्ष्य (कुल रेप्स)", cmCreated: "चुनौती बनाई गई",
  pTitle: "प्रोफ़ाइल", pMember: "सदस्य", pSettings: "सेटिंग्स", pLanguage: "भाषा",
  pResetOnboarding: "ऑनबोर्डिंग दोबारा करें",
  pInjuries: "सुरक्षित क्षेत्र", }

const fr: Dict = {
  appName: "Taz Fitness",
  navHome: "Accueil", navWorkouts: "Séances", navCoach: "Assistant", navCommunity: "Communauté", navProfile: "Profil",
  next: "Suivant", back: "Retour", save: "Enregistrer", obWelcomeTitle: "Bienvenue sur Taz Fitness",
  obWelcomeBody: "Des plans bâtis sur votre matériel, votre niveau et votre objectif, ajustés selon vos blessures.",
  obGetStarted: "Commencer",
  obInjuryTitle: "Des blessures ?",
  obInjuryBody: "Touchez le corps pour marquer les zones à protéger. Votre coach adapte chaque programme.",
  obTapBody: "Touchez une zone pour la marquer",
  obMild: "Légère", obModerate: "Modérée", obSevere: "Grave",
  obInjuryNote: "Ajouter une note",
  obInjuryNotePh: "ex. genou gauche, éviter les squats profonds",
  obNoInjuries: "Aucune blessure marquée — vous pourrez en ajouter plus tard.",
  obEquipTitle: "Où vous entraînez-vous ?",
  obEquipBody: "Cela détermine chaque exercice proposé.",
  obHome: "Maison", obHomeDesc: "Poids du corps, haltères, élastiques et objets courants",
  obGym: "Salle", obGymDesc: "Machines, poulies et poids libres",
  obBioTitle: "À propos de vous",
  obBioBody: "Nous l'utilisons pour dimensionner votre plan et les estimations.",
  obWeight: "Poids (kg)", obLevel: "Niveau de forme",
  obBeginner: "Débutant", obIntermediate: "Intermédiaire", obAdvanced: "Avancé",
  obGoalTitle: "Votre objectif principal",
  obGoalBody: "Choisissez un focus et une date cible.",
  obStrength: "Force", obFatLoss: "Perte de gras", obEndurance: "Endurance", obGeneral: "Forme générale",
  obTargetDate: "Date cible",
  obForecast: "Calendrier estimé des étapes",
  obGenerate: "Générer ma semaine 1",
  rgNeckShoulders: "Cou & épaules", rgArms: "Bras", rgChest: "Poitrine", rgBack: "Dos", rgCore: "Sangle abdo", rgGlutes: "Fessiers", rgQuads: "Quadriceps", rgHamstrings: "Ischios", rgCalves: "Mollets", rgFeet: "Pieds",
  hiGreeting: "En mouvement",
  hStreak: "Série", hDays: "jours",
  hTodayPlan: "Plan du jour", hRestDay: "Repos", hMilestones: "Étapes",
  hTotalReps: "Reps totales", hWorkouts: "Séances", wHub: "Hub d'entraînement", wHubBody: "Chaque exercice montre les muscles sollicités, du côté du corps où ils se voient.",
  wHomeMode: "Maison", wGymMode: "Salle",
  wHeatmap: "Carte musculaire", wFront: "Face", wBack: "Dos",
  wRotate: "Pivoter", wPlay: "Lecture", wSlowMo: "Ralenti", wZoom: "Zoom", closestClip: "clip le plus proche", clipDips: "dips", no3dClip: "Pas de clip 3D pour ce mouvement",
  wLow: "Faible", wHigh: "Élevée",
  wInstructions: "Instructions", wMuscles: "Muscles sollicités", wSets: "Séries", wReps: "Reps", wLogSet: "Valider la série", wSetLogged: "Série validée", wCompleteExercise: "Terminer l'exercice", wExerciseDone: "Terminé", wAdaptedNote: "Adapté pour protéger vos blessures",
  w1rm: "Estimateur 1RM", w1rmDesc: "Estimez votre max sur une rép à partir d'une série sous-maximale.",
  wEstimate: "Estimer", wWeightLifted: "Poids (kg)", wRepsDone: "Reps", wYour1rm: "Votre 1RM estimé", wTrend: "Tendance de progression", wNoData: "Validez une série pour voir votre tendance.",
  diffBeginner: "Débutant", diffIntermediate: "Intermédiaire", diffAdvanced: "Avancé",
  cTitle: "Assistant de plan", cSubtitle: "Changez les séries, ajoutez du cardio ou marquez une blessure. Chaque changement est affiché.",
  cmTitle: "Défis", cmSubtitle: "Défis solo : votre série, vos chiffres.",
  cmActive: "Vos défis", cmBrowse: "Parcourir", cmJoin: "Rejoindre", cmLeave: "Quitter",
  cmCreate: "Créer un défi", cmCreateTitle: "Nouveau défi", cmChallengeName: "Nom", cmDuration: "Durée (jours)", cmGoal: "Objectif (reps totales)", cmCreated: "Défi créé",
  pTitle: "Profil", pMember: "Membre", pSettings: "Réglages", pLanguage: "Langue",
  pResetOnboarding: "Refaire la configuration",
  pInjuries: "Zones protégées", }

export const DICTS: Record<Lang, Dict> = { en, ar, zh, es, hi, fr }
export function dictFor(l: Lang): Dict {
  return DICTS[l] ?? en
}
