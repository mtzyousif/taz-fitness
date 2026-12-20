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

export interface Dict {
  appName: string
  tagline: string
  // nav
  navHome: string
  navWorkouts: string
  navCoach: string
  navCommunity: string
  navProfile: string
  // common
  next: string
  back: string
  skip: string
  save: string
  cancel: string
  done: string
  start: string
  continue: string
  close: string
  add: string
  today: string
  optional: string
  // onboarding
  obWelcomeTitle: string
  obWelcomeBody: string
  obGetStarted: string
  obInjuryTitle: string
  obInjuryBody: string
  obTapBody: string
  obSeverity: string
  obMild: string
  obModerate: string
  obSevere: string
  obInjuryNote: string
  obInjuryNotePh: string
  obVoiceAdd: string
  obNoInjuries: string
  obEquipTitle: string
  obEquipBody: string
  obHome: string
  obHomeDesc: string
  obGym: string
  obGymDesc: string
  obBioTitle: string
  obBioBody: string
  obAge: string
  obWeight: string
  obHeight: string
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
  obGenerating: string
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
  hCaloriesRing: string
  hStreak: string
  hDays: string
  hTodayPlan: string
  hStartWorkout: string
  hResumeWorkout: string
  hPlanComplete: string
  hWeekPlan: string
  hRestDay: string
  hMilestones: string
  hTotalReps: string
  hWorkouts: string
  hKcal: string
  hGoalKcal: string
  // workouts
  wHub: string
  wHubBody: string
  wHomeMode: string
  wGymMode: string
  wHeatmap: string
  wFront: string
  wBack: string
  wRotate: string
  wPlay: string
  wPause: string
  wSlowMo: string
  wZoom: string
  wLoad: string
  wLow: string
  wHigh: string
  wInstructions: string
  wVoiceCue: string
  wMuscles: string
  wEquipment: string
  wDifficulty: string
  wSets: string
  wReps: string
  wLogSet: string
  wSetLogged: string
  wCompleteExercise: string
  wExerciseDone: string
  wNextExercise: string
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
  cPlaceholder: string
  cSend: string
  cListening: string
  cVoice: string
  cGreeting: string
  cQuick1: string
  cQuick2: string
  cQuick3: string
  cAdjusted: string
  // community
  cmTitle: string
  cmSubtitle: string
  cmActive: string
  cmBrowse: string
  cmJoin: string
  cmJoined: string
  cmLeave: string
  cmLeaderboard: string
  cmYou: string
  cmParticipants: string
  cmDaysLeft: string
  cmProgress: string
  cmLogProgress: string
  cmCreate: string
  cmCreateTitle: string
  cmChallengeName: string
  cmDuration: string
  cmGoal: string
  cmCreated: string
  cmCompletion: string
  // profile
  pTitle: string
  pMember: string
  pEditProfile: string
  pStats: string
  pBadges: string
  pBadgesEarned: string
  pLocked: string
  pMint: string
  pMinted: string
  pMintDisabled: string
  pSettings: string
  pLanguage: string
  pWeb3: string
  pWeb3Desc: string
  pWeb3On: string
  pWeb3Off: string
  pConnectWallet: string
  pWalletConnected: string
  pDisconnect: string
  pConnectMeta: string
  pConnectWc: string
  pTestnet: string
  pResetOnboarding: string
  pGoalLabel: string
  pLevelLabel: string
  pInjuries: string
  pNone: string
  // toasts / notices
  savingNotice: string
  loading: string
  planReady: string
  badgeReady: string
}

const en: Dict = {
  appName: "Taz Fitness",
  tagline: "AI coaching for home & gym",
  navHome: "Home", navWorkouts: "Workouts", navCoach: "Coach", navCommunity: "Community", navProfile: "Profile",
  next: "Next", back: "Back", skip: "Skip", save: "Save", cancel: "Cancel", done: "Done", start: "Start", continue: "Continue", close: "Close", add: "Add", today: "Today", optional: "optional",
  obWelcomeTitle: "Welcome to Taz Fitness",
  obWelcomeBody: "Your AI trainer builds routines around your body, your gear and your goals — safely.",
  obGetStarted: "Get started",
  obInjuryTitle: "Any injuries?",
  obInjuryBody: "Tap the body to flag areas to protect. Your coach adapts every routine around them.",
  obTapBody: "Tap a region to mark it",
  obSeverity: "Severity",
  obMild: "Mild", obModerate: "Moderate", obSevere: "Severe",
  obInjuryNote: "Add a note",
  obInjuryNotePh: "e.g. left knee, avoid deep squats",
  obVoiceAdd: "Speak",
  obNoInjuries: "No injuries flagged — you can add these later.",
  obEquipTitle: "Where do you train?",
  obEquipBody: "This shapes every exercise we suggest.",
  obHome: "Home", obHomeDesc: "Bodyweight, dumbbells, bands & common items",
  obGym: "Gym", obGymDesc: "Full machines, cables & free weights",
  obBioTitle: "About you",
  obBioBody: "We use this to size your plan and estimates.",
  obAge: "Age", obWeight: "Weight (kg)", obHeight: "Height (cm)",
  obLevel: "Fitness level",
  obBeginner: "Beginner", obIntermediate: "Intermediate", obAdvanced: "Advanced",
  obGoalTitle: "Your main goal",
  obGoalBody: "Pick one focus and a target date.",
  obStrength: "Strength", obFatLoss: "Fat loss", obEndurance: "Endurance", obGeneral: "General fitness",
  obTargetDate: "Target date",
  obForecast: "Estimated milestone timeline",
  obGenerate: "Generate my week 1",
  obGenerating: "Building your plan…",
  rgNeckShoulders: "Neck & shoulders", rgArms: "Arms", rgChest: "Chest", rgBack: "Back", rgCore: "Core", rgGlutes: "Glutes", rgQuads: "Quads", rgHamstrings: "Hamstrings", rgCalves: "Calves", rgFeet: "Feet",
  hiGreeting: "Let's move",
  hCaloriesRing: "Calories", hStreak: "Streak", hDays: "days",
  hTodayPlan: "Today's plan", hStartWorkout: "Start workout", hResumeWorkout: "Resume workout", hPlanComplete: "Today complete — great work!",
  hWeekPlan: "This week", hRestDay: "Rest day", hMilestones: "Milestones",
  hTotalReps: "Total reps", hWorkouts: "Workouts", hKcal: "kcal", hGoalKcal: "goal",
  wHub: "Workout hub", wHubBody: "Interactive models with live muscle load.",
  wHomeMode: "Home", wGymMode: "Gym",
  wHeatmap: "Muscle heatmap", wFront: "Front", wBack: "Back",
  wRotate: "Rotate", wPlay: "Play", wPause: "Pause", wSlowMo: "Slow-mo", wZoom: "Zoom",
  wLoad: "Load", wLow: "Low", wHigh: "High",
  wInstructions: "Instructions", wVoiceCue: "Voice cue", wMuscles: "Muscles worked", wEquipment: "Equipment", wDifficulty: "Difficulty",
  wSets: "Sets", wReps: "Reps", wLogSet: "Log set", wSetLogged: "Set logged", wCompleteExercise: "Complete exercise", wExerciseDone: "Done", wNextExercise: "Next", wAdaptedNote: "Adapted to protect your injuries",
  w1rm: "1RM estimator", w1rmDesc: "Estimate your one-rep max from a sub-max set.",
  wEstimate: "Estimate", wWeightLifted: "Weight (kg)", wRepsDone: "Reps", wYour1rm: "Your estimated 1RM", wTrend: "Progress trend", wNoData: "Log a set to see your trend.",
  diffBeginner: "Beginner", diffIntermediate: "Intermediate", diffAdvanced: "Advanced",
  cTitle: "AI Coach", cSubtitle: "Ask for changes or advice anytime.",
  cPlaceholder: "Type a message…", cSend: "Send", cListening: "Listening…", cVoice: "Voice",
  cGreeting: "Hi! I'm your Taz coach. Tell me how you feel or ask for a change — like \"my knee hurts\" and I'll adapt your plan.",
  cQuick1: "My knee hurts", cQuick2: "Make it easier", cQuick3: "More cardio",
  cAdjusted: "Plan adjusted",
  cmTitle: "Challenges", cmSubtitle: "Compete, stay consistent, climb the board.",
  cmActive: "Your challenges", cmBrowse: "Browse", cmJoin: "Join", cmJoined: "Joined", cmLeave: "Leave",
  cmLeaderboard: "Leaderboard", cmYou: "You", cmParticipants: "participants", cmDaysLeft: "days left", cmProgress: "progress", cmLogProgress: "Log progress",
  cmCreate: "Create challenge", cmCreateTitle: "New challenge", cmChallengeName: "Name", cmDuration: "Duration (days)", cmGoal: "Goal (total reps)", cmCreated: "Challenge created",
  cmCompletion: "completion",
  pTitle: "Profile", pMember: "Pi Pioneer", pEditProfile: "Edit profile", pStats: "Stats", pBadges: "NFT badges", pBadgesEarned: "earned",
  pLocked: "Locked", pMint: "Mint badge", pMinted: "Minted", pMintDisabled: "Enable Web3 to mint",
  pSettings: "Settings", pLanguage: "Language",
  pWeb3: "Web3 integration", pWeb3Desc: "Connect a wallet to mint NFT achievement badges. No payments — badges only.",
  pWeb3On: "Enabled", pWeb3Off: "Disabled",
  pConnectWallet: "Connect wallet", pWalletConnected: "Wallet connected", pDisconnect: "Disconnect",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "Testnet — mainnet after launch",
  pResetOnboarding: "Redo onboarding",
  pGoalLabel: "Goal", pLevelLabel: "Level", pInjuries: "Protected areas", pNone: "None",
  savingNotice: "Saving again — your data is safe.",
  loading: "Loading your fitness data…",
  planReady: "Your week 1 plan is ready!",
  badgeReady: "Badge minted to your gallery!",
}

const ar: Dict = {
  appName: "تاز فتنس",
  tagline: "تدريب ذكي للمنزل والنادي",
  navHome: "الرئيسية", navWorkouts: "التمارين", navCoach: "المدرب", navCommunity: "المجتمع", navProfile: "حسابي",
  next: "التالي", back: "رجوع", skip: "تخطي", save: "حفظ", cancel: "إلغاء", done: "تم", start: "ابدأ", continue: "متابعة", close: "إغلاق", add: "إضافة", today: "اليوم", optional: "اختياري",
  obWelcomeTitle: "مرحبًا بك في تاز فتنس",
  obWelcomeBody: "مدربك الذكي يبني برامج تناسب جسمك ومعداتك وأهدافك بأمان.",
  obGetStarted: "لنبدأ",
  obInjuryTitle: "هل لديك إصابات؟",
  obInjuryBody: "اضغط على الجسم لتحديد المناطق التي تحتاج حماية. يتكيّف المدرب مع كل برنامج.",
  obTapBody: "اضغط على منطقة لتحديدها",
  obSeverity: "الشدة",
  obMild: "خفيفة", obModerate: "متوسطة", obSevere: "شديدة",
  obInjuryNote: "أضف ملاحظة",
  obInjuryNotePh: "مثال: الركبة اليسرى، تجنّب القرفصاء العميق",
  obVoiceAdd: "تحدّث",
  obNoInjuries: "لا إصابات محددة — يمكنك إضافتها لاحقًا.",
  obEquipTitle: "أين تتمرّن؟",
  obEquipBody: "هذا يحدد كل تمرين نقترحه.",
  obHome: "المنزل", obHomeDesc: "وزن الجسم، دمبل، أحزمة وأدوات شائعة",
  obGym: "النادي", obGymDesc: "أجهزة كاملة، كابلات وأوزان حرة",
  obBioTitle: "معلومات عنك",
  obBioBody: "نستخدمها لضبط خطتك والتقديرات.",
  obAge: "العمر", obWeight: "الوزن (كجم)", obHeight: "الطول (سم)",
  obLevel: "مستوى اللياقة",
  obBeginner: "مبتدئ", obIntermediate: "متوسط", obAdvanced: "متقدم",
  obGoalTitle: "هدفك الرئيسي",
  obGoalBody: "اختر تركيزًا واحدًا وتاريخًا مستهدفًا.",
  obStrength: "القوة", obFatLoss: "خسارة الدهون", obEndurance: "التحمّل", obGeneral: "لياقة عامة",
  obTargetDate: "التاريخ المستهدف",
  obForecast: "الجدول الزمني التقديري للإنجازات",
  obGenerate: "أنشئ أسبوعي الأول",
  obGenerating: "جارٍ بناء خطتك…",
  rgNeckShoulders: "الرقبة والكتفان", rgArms: "الذراعان", rgChest: "الصدر", rgBack: "الظهر", rgCore: "الجذع", rgGlutes: "المؤخرة", rgQuads: "الفخذ الأمامي", rgHamstrings: "الفخذ الخلفي", rgCalves: "السمانة", rgFeet: "القدمان",
  hiGreeting: "لنتحرّك",
  hCaloriesRing: "السعرات", hStreak: "التتابع", hDays: "أيام",
  hTodayPlan: "خطة اليوم", hStartWorkout: "ابدأ التمرين", hResumeWorkout: "استكمل التمرين", hPlanComplete: "اكتمل اليوم — عمل رائع!",
  hWeekPlan: "هذا الأسبوع", hRestDay: "يوم راحة", hMilestones: "الإنجازات",
  hTotalReps: "إجمالي التكرارات", hWorkouts: "التمارين", hKcal: "سعرة", hGoalKcal: "الهدف",
  wHub: "مركز التمارين", wHubBody: "نماذج تفاعلية مع حِمل عضلي مباشر.",
  wHomeMode: "المنزل", wGymMode: "النادي",
  wHeatmap: "خريطة العضلات", wFront: "أمام", wBack: "خلف",
  wRotate: "تدوير", wPlay: "تشغيل", wPause: "إيقاف", wSlowMo: "بطيء", wZoom: "تكبير",
  wLoad: "الحِمل", wLow: "منخفض", wHigh: "مرتفع",
  wInstructions: "التعليمات", wVoiceCue: "تلميح صوتي", wMuscles: "العضلات العاملة", wEquipment: "المعدات", wDifficulty: "الصعوبة",
  wSets: "المجموعات", wReps: "التكرارات", wLogSet: "سجّل المجموعة", wSetLogged: "تم التسجيل", wCompleteExercise: "أكمل التمرين", wExerciseDone: "تم", wNextExercise: "التالي", wAdaptedNote: "مُعدّل لحماية إصاباتك",
  w1rm: "حاسبة أقصى تكرار", w1rmDesc: "قدّر أقصى وزن لتكرار واحد من مجموعة أقل من الأقصى.",
  wEstimate: "احسب", wWeightLifted: "الوزن (كجم)", wRepsDone: "التكرارات", wYour1rm: "أقصى تكرار تقديري", wTrend: "منحنى التقدّم", wNoData: "سجّل مجموعة لرؤية منحناك.",
  diffBeginner: "مبتدئ", diffIntermediate: "متوسط", diffAdvanced: "متقدم",
  cTitle: "المدرب الذكي", cSubtitle: "اطلب تعديلات أو نصائح في أي وقت.",
  cPlaceholder: "اكتب رسالة…", cSend: "إرسال", cListening: "يستمع…", cVoice: "صوت",
  cGreeting: "مرحبًا! أنا مدرب تاز. أخبرني كيف تشعر أو اطلب تغييرًا — مثل «ركبتي تؤلمني» وسأعدّل خطتك.",
  cQuick1: "ركبتي تؤلمني", cQuick2: "اجعلها أسهل", cQuick3: "كارديو أكثر",
  cAdjusted: "تم تعديل الخطة",
  cmTitle: "التحديات", cmSubtitle: "نافس، حافظ على الاستمرار، وتصدّر القائمة.",
  cmActive: "تحدياتك", cmBrowse: "استعرض", cmJoin: "انضم", cmJoined: "منضم", cmLeave: "غادر",
  cmLeaderboard: "لوحة الصدارة", cmYou: "أنت", cmParticipants: "مشارك", cmDaysLeft: "يوم متبقٍ", cmProgress: "التقدّم", cmLogProgress: "سجّل تقدّمك",
  cmCreate: "أنشئ تحديًا", cmCreateTitle: "تحدٍّ جديد", cmChallengeName: "الاسم", cmDuration: "المدة (أيام)", cmGoal: "الهدف (إجمالي التكرارات)", cmCreated: "تم إنشاء التحدي",
  cmCompletion: "الإكمال",
  pTitle: "حسابي", pMember: "رائد Pi", pEditProfile: "تعديل الملف", pStats: "الإحصائيات", pBadges: "شارات NFT", pBadgesEarned: "مكتسبة",
  pLocked: "مقفلة", pMint: "سكّ الشارة", pMinted: "مسكوكة", pMintDisabled: "فعّل Web3 للسكّ",
  pSettings: "الإعدادات", pLanguage: "اللغة",
  pWeb3: "تكامل Web3", pWeb3Desc: "اربط محفظة لسكّ شارات إنجاز NFT. لا مدفوعات — شارات فقط.",
  pWeb3On: "مفعّل", pWeb3Off: "معطّل",
  pConnectWallet: "اربط المحفظة", pWalletConnected: "المحفظة متصلة", pDisconnect: "قطع الاتصال",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "شبكة اختبار — الشبكة الرئيسية بعد الإطلاق",
  pResetOnboarding: "إعادة الإعداد",
  pGoalLabel: "الهدف", pLevelLabel: "المستوى", pInjuries: "المناطق المحمية", pNone: "لا شيء",
  savingNotice: "جارٍ الحفظ مجددًا — بياناتك بأمان.",
  loading: "جارٍ تحميل بيانات لياقتك…",
  planReady: "خطة أسبوعك الأول جاهزة!",
  badgeReady: "تم سكّ الشارة في معرضك!",
}

const zh: Dict = {
  appName: "Taz 健身",
  tagline: "居家与健身房的 AI 教练",
  navHome: "首页", navWorkouts: "训练", navCoach: "教练", navCommunity: "社区", navProfile: "我的",
  next: "下一步", back: "返回", skip: "跳过", save: "保存", cancel: "取消", done: "完成", start: "开始", continue: "继续", close: "关闭", add: "添加", today: "今天", optional: "可选",
  obWelcomeTitle: "欢迎来到 Taz 健身",
  obWelcomeBody: "你的 AI 教练会安全地围绕你的身体、器材和目标定制训练。",
  obGetStarted: "开始",
  obInjuryTitle: "有伤病吗？",
  obInjuryBody: "点击身体标记需要保护的部位，教练会据此调整每套训练。",
  obTapBody: "点击部位进行标记",
  obSeverity: "程度",
  obMild: "轻微", obModerate: "中等", obSevere: "严重",
  obInjuryNote: "添加备注",
  obInjuryNotePh: "例如：左膝，避免深蹲",
  obVoiceAdd: "语音",
  obNoInjuries: "未标记伤病 — 可稍后添加。",
  obEquipTitle: "你在哪里训练？",
  obEquipBody: "这将决定我们推荐的每个动作。",
  obHome: "居家", obHomeDesc: "自重、哑铃、弹力带及常见物品",
  obGym: "健身房", obGymDesc: "全套器械、绳索与自由重量",
  obBioTitle: "关于你",
  obBioBody: "用于制定计划与估算。",
  obAge: "年龄", obWeight: "体重 (kg)", obHeight: "身高 (cm)",
  obLevel: "健身水平",
  obBeginner: "初学者", obIntermediate: "中级", obAdvanced: "高级",
  obGoalTitle: "你的主要目标",
  obGoalBody: "选择一个重点和目标日期。",
  obStrength: "力量", obFatLoss: "减脂", obEndurance: "耐力", obGeneral: "综合健身",
  obTargetDate: "目标日期",
  obForecast: "预计里程碑时间线",
  obGenerate: "生成第一周",
  obGenerating: "正在生成计划…",
  rgNeckShoulders: "颈肩", rgArms: "手臂", rgChest: "胸部", rgBack: "背部", rgCore: "核心", rgGlutes: "臀部", rgQuads: "股四头肌", rgHamstrings: "腘绳肌", rgCalves: "小腿", rgFeet: "足部",
  hiGreeting: "开始运动",
  hCaloriesRing: "卡路里", hStreak: "连续", hDays: "天",
  hTodayPlan: "今日计划", hStartWorkout: "开始训练", hResumeWorkout: "继续训练", hPlanComplete: "今日完成 — 干得漂亮！",
  hWeekPlan: "本周", hRestDay: "休息日", hMilestones: "里程碑",
  hTotalReps: "总次数", hWorkouts: "训练次数", hKcal: "千卡", hGoalKcal: "目标",
  wHub: "训练中心", wHubBody: "带实时肌肉负荷的互动模型。",
  wHomeMode: "居家", wGymMode: "健身房",
  wHeatmap: "肌肉热力图", wFront: "正面", wBack: "背面",
  wRotate: "旋转", wPlay: "播放", wPause: "暂停", wSlowMo: "慢动作", wZoom: "缩放",
  wLoad: "负荷", wLow: "低", wHigh: "高",
  wInstructions: "说明", wVoiceCue: "语音提示", wMuscles: "参与肌肉", wEquipment: "器材", wDifficulty: "难度",
  wSets: "组数", wReps: "次数", wLogSet: "记录组", wSetLogged: "已记录", wCompleteExercise: "完成动作", wExerciseDone: "完成", wNextExercise: "下一个", wAdaptedNote: "已调整以保护伤病",
  w1rm: "1RM 估算", w1rmDesc: "从次极限组估算你的单次最大重量。",
  wEstimate: "估算", wWeightLifted: "重量 (kg)", wRepsDone: "次数", wYour1rm: "预计 1RM", wTrend: "进步趋势", wNoData: "记录一组以查看趋势。",
  diffBeginner: "初级", diffIntermediate: "中级", diffAdvanced: "高级",
  cTitle: "AI 教练", cSubtitle: "随时请求调整或建议。",
  cPlaceholder: "输入消息…", cSend: "发送", cListening: "聆听中…", cVoice: "语音",
  cGreeting: "你好！我是你的 Taz 教练。告诉我你的感受或请求调整 — 比如「我膝盖疼」，我会调整你的计划。",
  cQuick1: "我膝盖疼", cQuick2: "降低难度", cQuick3: "多做有氧",
  cAdjusted: "计划已调整",
  cmTitle: "挑战", cmSubtitle: "竞争、坚持、登顶排行榜。",
  cmActive: "你的挑战", cmBrowse: "浏览", cmJoin: "加入", cmJoined: "已加入", cmLeave: "退出",
  cmLeaderboard: "排行榜", cmYou: "你", cmParticipants: "参与者", cmDaysLeft: "天剩余", cmProgress: "进度", cmLogProgress: "记录进度",
  cmCreate: "创建挑战", cmCreateTitle: "新挑战", cmChallengeName: "名称", cmDuration: "时长（天）", cmGoal: "目标（总次数）", cmCreated: "挑战已创建",
  cmCompletion: "完成度",
  pTitle: "我的", pMember: "Pi 先锋", pEditProfile: "编辑资料", pStats: "统计", pBadges: "NFT 徽章", pBadgesEarned: "已获得",
  pLocked: "未解锁", pMint: "铸造徽章", pMinted: "已铸造", pMintDisabled: "启用 Web3 以铸造",
  pSettings: "设置", pLanguage: "语言",
  pWeb3: "Web3 集成", pWeb3Desc: "连接钱包以铸造 NFT 成就徽章。无支付 — 仅徽章。",
  pWeb3On: "已启用", pWeb3Off: "已禁用",
  pConnectWallet: "连接钱包", pWalletConnected: "钱包已连接", pDisconnect: "断开",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "测试网 — 发布后启用主网",
  pResetOnboarding: "重新引导",
  pGoalLabel: "目标", pLevelLabel: "水平", pInjuries: "保护部位", pNone: "无",
  savingNotice: "正在重新保存 — 你的数据是安全的。",
  loading: "正在加载你的健身数据…",
  planReady: "你的第一周计划已就绪！",
  badgeReady: "徽章已铸造到你的展廊！",
}

const es: Dict = {
  appName: "Taz Fitness",
  tagline: "Entrenamiento con IA para casa y gimnasio",
  navHome: "Inicio", navWorkouts: "Rutinas", navCoach: "Coach", navCommunity: "Comunidad", navProfile: "Perfil",
  next: "Siguiente", back: "Atrás", skip: "Omitir", save: "Guardar", cancel: "Cancelar", done: "Listo", start: "Empezar", continue: "Continuar", close: "Cerrar", add: "Añadir", today: "Hoy", optional: "opcional",
  obWelcomeTitle: "Bienvenido a Taz Fitness",
  obWelcomeBody: "Tu entrenador con IA crea rutinas según tu cuerpo, tu equipo y tus metas — de forma segura.",
  obGetStarted: "Empezar",
  obInjuryTitle: "¿Alguna lesión?",
  obInjuryBody: "Toca el cuerpo para marcar zonas a proteger. Tu coach adapta cada rutina.",
  obTapBody: "Toca una zona para marcarla",
  obSeverity: "Gravedad",
  obMild: "Leve", obModerate: "Moderada", obSevere: "Grave",
  obInjuryNote: "Añadir nota",
  obInjuryNotePh: "ej. rodilla izquierda, evitar sentadillas profundas",
  obVoiceAdd: "Hablar",
  obNoInjuries: "Sin lesiones marcadas — puedes añadirlas después.",
  obEquipTitle: "¿Dónde entrenas?",
  obEquipBody: "Esto define cada ejercicio que sugerimos.",
  obHome: "Casa", obHomeDesc: "Peso corporal, mancuernas, bandas y objetos comunes",
  obGym: "Gimnasio", obGymDesc: "Máquinas, poleas y peso libre",
  obBioTitle: "Sobre ti",
  obBioBody: "Lo usamos para dimensionar tu plan y estimaciones.",
  obAge: "Edad", obWeight: "Peso (kg)", obHeight: "Altura (cm)",
  obLevel: "Nivel físico",
  obBeginner: "Principiante", obIntermediate: "Intermedio", obAdvanced: "Avanzado",
  obGoalTitle: "Tu meta principal",
  obGoalBody: "Elige un enfoque y una fecha objetivo.",
  obStrength: "Fuerza", obFatLoss: "Pérdida de grasa", obEndurance: "Resistencia", obGeneral: "Fitness general",
  obTargetDate: "Fecha objetivo",
  obForecast: "Cronograma estimado de hitos",
  obGenerate: "Generar mi semana 1",
  obGenerating: "Creando tu plan…",
  rgNeckShoulders: "Cuello y hombros", rgArms: "Brazos", rgChest: "Pecho", rgBack: "Espalda", rgCore: "Núcleo", rgGlutes: "Glúteos", rgQuads: "Cuádriceps", rgHamstrings: "Isquios", rgCalves: "Gemelos", rgFeet: "Pies",
  hiGreeting: "A movernos",
  hCaloriesRing: "Calorías", hStreak: "Racha", hDays: "días",
  hTodayPlan: "Plan de hoy", hStartWorkout: "Empezar rutina", hResumeWorkout: "Reanudar rutina", hPlanComplete: "¡Hoy completo — buen trabajo!",
  hWeekPlan: "Esta semana", hRestDay: "Descanso", hMilestones: "Hitos",
  hTotalReps: "Reps totales", hWorkouts: "Rutinas", hKcal: "kcal", hGoalKcal: "meta",
  wHub: "Centro de rutinas", wHubBody: "Modelos interactivos con carga muscular en vivo.",
  wHomeMode: "Casa", wGymMode: "Gimnasio",
  wHeatmap: "Mapa muscular", wFront: "Frente", wBack: "Espalda",
  wRotate: "Girar", wPlay: "Reproducir", wPause: "Pausar", wSlowMo: "Lento", wZoom: "Zoom",
  wLoad: "Carga", wLow: "Baja", wHigh: "Alta",
  wInstructions: "Instrucciones", wVoiceCue: "Señal de voz", wMuscles: "Músculos trabajados", wEquipment: "Equipo", wDifficulty: "Dificultad",
  wSets: "Series", wReps: "Reps", wLogSet: "Registrar serie", wSetLogged: "Serie registrada", wCompleteExercise: "Completar ejercicio", wExerciseDone: "Hecho", wNextExercise: "Siguiente", wAdaptedNote: "Adaptado para proteger tus lesiones",
  w1rm: "Estimador 1RM", w1rmDesc: "Estima tu máximo de una repetición desde una serie submáxima.",
  wEstimate: "Estimar", wWeightLifted: "Peso (kg)", wRepsDone: "Reps", wYour1rm: "Tu 1RM estimado", wTrend: "Tendencia de progreso", wNoData: "Registra una serie para ver tu tendencia.",
  diffBeginner: "Principiante", diffIntermediate: "Intermedio", diffAdvanced: "Avanzado",
  cTitle: "Coach IA", cSubtitle: "Pide cambios o consejos cuando quieras.",
  cPlaceholder: "Escribe un mensaje…", cSend: "Enviar", cListening: "Escuchando…", cVoice: "Voz",
  cGreeting: "¡Hola! Soy tu coach Taz. Dime cómo te sientes o pide un cambio — como «me duele la rodilla» y adapto tu plan.",
  cQuick1: "Me duele la rodilla", cQuick2: "Hazlo más fácil", cQuick3: "Más cardio",
  cAdjusted: "Plan ajustado",
  cmTitle: "Retos", cmSubtitle: "Compite, sé constante, sube en la tabla.",
  cmActive: "Tus retos", cmBrowse: "Explorar", cmJoin: "Unirse", cmJoined: "Unido", cmLeave: "Salir",
  cmLeaderboard: "Clasificación", cmYou: "Tú", cmParticipants: "participantes", cmDaysLeft: "días restantes", cmProgress: "progreso", cmLogProgress: "Registrar progreso",
  cmCreate: "Crear reto", cmCreateTitle: "Nuevo reto", cmChallengeName: "Nombre", cmDuration: "Duración (días)", cmGoal: "Meta (reps totales)", cmCreated: "Reto creado",
  cmCompletion: "finalización",
  pTitle: "Perfil", pMember: "Pionero Pi", pEditProfile: "Editar perfil", pStats: "Estadísticas", pBadges: "Insignias NFT", pBadgesEarned: "obtenidas",
  pLocked: "Bloqueada", pMint: "Acuñar insignia", pMinted: "Acuñada", pMintDisabled: "Activa Web3 para acuñar",
  pSettings: "Ajustes", pLanguage: "Idioma",
  pWeb3: "Integración Web3", pWeb3Desc: "Conecta una cartera para acuñar insignias NFT. Sin pagos — solo insignias.",
  pWeb3On: "Activado", pWeb3Off: "Desactivado",
  pConnectWallet: "Conectar cartera", pWalletConnected: "Cartera conectada", pDisconnect: "Desconectar",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "Testnet — mainnet tras el lanzamiento",
  pResetOnboarding: "Rehacer configuración",
  pGoalLabel: "Meta", pLevelLabel: "Nivel", pInjuries: "Zonas protegidas", pNone: "Ninguna",
  savingNotice: "Guardando de nuevo — tus datos están a salvo.",
  loading: "Cargando tus datos de fitness…",
  planReady: "¡Tu plan de la semana 1 está listo!",
  badgeReady: "¡Insignia acuñada en tu galería!",
}

const hi: Dict = {
  appName: "Taz फिटनेस",
  tagline: "घर और जिम के लिए AI कोचिंग",
  navHome: "होम", navWorkouts: "वर्कआउट", navCoach: "कोच", navCommunity: "समुदाय", navProfile: "प्रोफ़ाइल",
  next: "आगे", back: "पीछे", skip: "छोड़ें", save: "सहेजें", cancel: "रद्द", done: "पूर्ण", start: "शुरू", continue: "जारी रखें", close: "बंद करें", add: "जोड़ें", today: "आज", optional: "वैकल्पिक",
  obWelcomeTitle: "Taz फिटनेस में आपका स्वागत है",
  obWelcomeBody: "आपका AI ट्रेनर आपके शरीर, उपकरण और लक्ष्यों के अनुसार सुरक्षित रूटीन बनाता है।",
  obGetStarted: "शुरू करें",
  obInjuryTitle: "कोई चोट?",
  obInjuryBody: "सुरक्षित रखने वाले हिस्सों को चिह्नित करने के लिए शरीर पर टैप करें। कोच हर रूटीन को ढालता है।",
  obTapBody: "चिह्नित करने के लिए क्षेत्र पर टैप करें",
  obSeverity: "गंभीरता",
  obMild: "हल्की", obModerate: "मध्यम", obSevere: "गंभीर",
  obInjuryNote: "नोट जोड़ें",
  obInjuryNotePh: "जैसे बायाँ घुटना, गहरे स्क्वैट से बचें",
  obVoiceAdd: "बोलें",
  obNoInjuries: "कोई चोट चिह्नित नहीं — बाद में जोड़ सकते हैं।",
  obEquipTitle: "आप कहाँ ट्रेन करते हैं?",
  obEquipBody: "यह हर सुझाए गए व्यायाम को तय करता है।",
  obHome: "घर", obHomeDesc: "बॉडीवेट, डम्बल, बैंड और आम वस्तुएँ",
  obGym: "जिम", obGymDesc: "पूर्ण मशीनें, केबल और फ्री वेट",
  obBioTitle: "आपके बारे में",
  obBioBody: "हम इसका उपयोग आपकी योजना और अनुमान के लिए करते हैं।",
  obAge: "उम्र", obWeight: "वज़न (किग्रा)", obHeight: "कद (सेमी)",
  obLevel: "फिटनेस स्तर",
  obBeginner: "शुरुआती", obIntermediate: "मध्यम", obAdvanced: "उन्नत",
  obGoalTitle: "आपका मुख्य लक्ष्य",
  obGoalBody: "एक फोकस और लक्ष्य तिथि चुनें।",
  obStrength: "ताकत", obFatLoss: "फैट लॉस", obEndurance: "सहनशक्ति", obGeneral: "सामान्य फिटनेस",
  obTargetDate: "लक्ष्य तिथि",
  obForecast: "अनुमानित माइलस्टोन समयरेखा",
  obGenerate: "मेरा सप्ताह 1 बनाएँ",
  obGenerating: "आपकी योजना बन रही है…",
  rgNeckShoulders: "गर्दन और कंधे", rgArms: "बाँहें", rgChest: "छाती", rgBack: "पीठ", rgCore: "कोर", rgGlutes: "ग्लूट्स", rgQuads: "क्वाड्स", rgHamstrings: "हैमस्ट्रिंग", rgCalves: "पिंडली", rgFeet: "पैर",
  hiGreeting: "चलिए शुरू करें",
  hCaloriesRing: "कैलोरी", hStreak: "स्ट्रीक", hDays: "दिन",
  hTodayPlan: "आज की योजना", hStartWorkout: "वर्कआउट शुरू करें", hResumeWorkout: "वर्कआउट जारी रखें", hPlanComplete: "आज पूरा — शानदार!",
  hWeekPlan: "इस सप्ताह", hRestDay: "आराम दिवस", hMilestones: "माइलस्टोन",
  hTotalReps: "कुल रेप्स", hWorkouts: "वर्कआउट", hKcal: "किलो कैलोरी", hGoalKcal: "लक्ष्य",
  wHub: "वर्कआउट हब", wHubBody: "लाइव मसल लोड वाले इंटरैक्टिव मॉडल।",
  wHomeMode: "घर", wGymMode: "जिम",
  wHeatmap: "मसल हीटमैप", wFront: "आगे", wBack: "पीछे",
  wRotate: "घुमाएँ", wPlay: "चलाएँ", wPause: "रोकें", wSlowMo: "धीमा", wZoom: "ज़ूम",
  wLoad: "लोड", wLow: "कम", wHigh: "अधिक",
  wInstructions: "निर्देश", wVoiceCue: "वॉइस क्यू", wMuscles: "काम करने वाली मांसपेशियाँ", wEquipment: "उपकरण", wDifficulty: "कठिनाई",
  wSets: "सेट", wReps: "रेप्स", wLogSet: "सेट लॉग करें", wSetLogged: "सेट लॉग हुआ", wCompleteExercise: "व्यायाम पूरा करें", wExerciseDone: "हो गया", wNextExercise: "अगला", wAdaptedNote: "आपकी चोटों की सुरक्षा हेतु ढाला गया",
  w1rm: "1RM अनुमानक", w1rmDesc: "सब-मैक्स सेट से अपना वन-रेप मैक्स अनुमान लगाएँ।",
  wEstimate: "अनुमान", wWeightLifted: "वज़न (किग्रा)", wRepsDone: "रेप्स", wYour1rm: "आपका अनुमानित 1RM", wTrend: "प्रगति ट्रेंड", wNoData: "ट्रेंड देखने के लिए एक सेट लॉग करें।",
  diffBeginner: "शुरुआती", diffIntermediate: "मध्यम", diffAdvanced: "उन्नत",
  cTitle: "AI कोच", cSubtitle: "कभी भी बदलाव या सलाह माँगें।",
  cPlaceholder: "संदेश लिखें…", cSend: "भेजें", cListening: "सुन रहा है…", cVoice: "आवाज़",
  cGreeting: "नमस्ते! मैं आपका Taz कोच हूँ। बताएँ आप कैसा महसूस करते हैं या बदलाव माँगें — जैसे «मेरा घुटना दुखता है» और मैं योजना ढाल दूँगा।",
  cQuick1: "मेरा घुटना दुखता है", cQuick2: "इसे आसान बनाएँ", cQuick3: "अधिक कार्डियो",
  cAdjusted: "योजना समायोजित",
  cmTitle: "चुनौतियाँ", cmSubtitle: "प्रतिस्पर्धा करें, नियमित रहें, बोर्ड में ऊपर चढ़ें।",
  cmActive: "आपकी चुनौतियाँ", cmBrowse: "ब्राउज़", cmJoin: "शामिल हों", cmJoined: "शामिल", cmLeave: "छोड़ें",
  cmLeaderboard: "लीडरबोर्ड", cmYou: "आप", cmParticipants: "प्रतिभागी", cmDaysLeft: "दिन शेष", cmProgress: "प्रगति", cmLogProgress: "प्रगति लॉग करें",
  cmCreate: "चुनौती बनाएँ", cmCreateTitle: "नई चुनौती", cmChallengeName: "नाम", cmDuration: "अवधि (दिन)", cmGoal: "लक्ष्य (कुल रेप्स)", cmCreated: "चुनौती बनाई गई",
  cmCompletion: "पूर्णता",
  pTitle: "प्रोफ़ाइल", pMember: "Pi पायनियर", pEditProfile: "प्रोफ़ाइल संपादित करें", pStats: "आँकड़े", pBadges: "NFT बैज", pBadgesEarned: "अर्जित",
  pLocked: "लॉक", pMint: "बैज मिंट करें", pMinted: "मिंट किया", pMintDisabled: "मिंट हेतु Web3 सक्षम करें",
  pSettings: "सेटिंग्स", pLanguage: "भाषा",
  pWeb3: "Web3 एकीकरण", pWeb3Desc: "NFT उपलब्धि बैज मिंट करने हेतु वॉलेट कनेक्ट करें। कोई भुगतान नहीं — केवल बैज।",
  pWeb3On: "सक्षम", pWeb3Off: "अक्षम",
  pConnectWallet: "वॉलेट कनेक्ट करें", pWalletConnected: "वॉलेट कनेक्टेड", pDisconnect: "डिस्कनेक्ट",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "टेस्टनेट — लॉन्च के बाद मेननेट",
  pResetOnboarding: "ऑनबोर्डिंग दोबारा करें",
  pGoalLabel: "लक्ष्य", pLevelLabel: "स्तर", pInjuries: "सुरक्षित क्षेत्र", pNone: "कोई नहीं",
  savingNotice: "फिर से सहेजा जा रहा है — आपका डेटा सुरक्षित है।",
  loading: "आपका फिटनेस डेटा लोड हो रहा है…",
  planReady: "आपकी सप्ताह 1 योजना तैयार है!",
  badgeReady: "बैज आपकी गैलरी में मिंट हुआ!",
}

const fr: Dict = {
  appName: "Taz Fitness",
  tagline: "Coaching IA pour la maison et la salle",
  navHome: "Accueil", navWorkouts: "Séances", navCoach: "Coach", navCommunity: "Communauté", navProfile: "Profil",
  next: "Suivant", back: "Retour", skip: "Passer", save: "Enregistrer", cancel: "Annuler", done: "Terminé", start: "Commencer", continue: "Continuer", close: "Fermer", add: "Ajouter", today: "Aujourd'hui", optional: "facultatif",
  obWelcomeTitle: "Bienvenue sur Taz Fitness",
  obWelcomeBody: "Votre coach IA crée des programmes adaptés à votre corps, votre matériel et vos objectifs — en toute sécurité.",
  obGetStarted: "Commencer",
  obInjuryTitle: "Des blessures ?",
  obInjuryBody: "Touchez le corps pour marquer les zones à protéger. Votre coach adapte chaque programme.",
  obTapBody: "Touchez une zone pour la marquer",
  obSeverity: "Gravité",
  obMild: "Légère", obModerate: "Modérée", obSevere: "Grave",
  obInjuryNote: "Ajouter une note",
  obInjuryNotePh: "ex. genou gauche, éviter les squats profonds",
  obVoiceAdd: "Parler",
  obNoInjuries: "Aucune blessure marquée — vous pourrez en ajouter plus tard.",
  obEquipTitle: "Où vous entraînez-vous ?",
  obEquipBody: "Cela détermine chaque exercice proposé.",
  obHome: "Maison", obHomeDesc: "Poids du corps, haltères, élastiques et objets courants",
  obGym: "Salle", obGymDesc: "Machines, poulies et poids libres",
  obBioTitle: "À propos de vous",
  obBioBody: "Nous l'utilisons pour dimensionner votre plan et les estimations.",
  obAge: "Âge", obWeight: "Poids (kg)", obHeight: "Taille (cm)",
  obLevel: "Niveau de forme",
  obBeginner: "Débutant", obIntermediate: "Intermédiaire", obAdvanced: "Avancé",
  obGoalTitle: "Votre objectif principal",
  obGoalBody: "Choisissez un focus et une date cible.",
  obStrength: "Force", obFatLoss: "Perte de gras", obEndurance: "Endurance", obGeneral: "Forme générale",
  obTargetDate: "Date cible",
  obForecast: "Calendrier estimé des étapes",
  obGenerate: "Générer ma semaine 1",
  obGenerating: "Création de votre plan…",
  rgNeckShoulders: "Cou & épaules", rgArms: "Bras", rgChest: "Poitrine", rgBack: "Dos", rgCore: "Sangle abdo", rgGlutes: "Fessiers", rgQuads: "Quadriceps", rgHamstrings: "Ischios", rgCalves: "Mollets", rgFeet: "Pieds",
  hiGreeting: "En mouvement",
  hCaloriesRing: "Calories", hStreak: "Série", hDays: "jours",
  hTodayPlan: "Plan du jour", hStartWorkout: "Démarrer la séance", hResumeWorkout: "Reprendre la séance", hPlanComplete: "Journée terminée — bravo !",
  hWeekPlan: "Cette semaine", hRestDay: "Repos", hMilestones: "Étapes",
  hTotalReps: "Reps totales", hWorkouts: "Séances", hKcal: "kcal", hGoalKcal: "objectif",
  wHub: "Hub d'entraînement", wHubBody: "Modèles interactifs avec charge musculaire en direct.",
  wHomeMode: "Maison", wGymMode: "Salle",
  wHeatmap: "Carte musculaire", wFront: "Face", wBack: "Dos",
  wRotate: "Pivoter", wPlay: "Lecture", wPause: "Pause", wSlowMo: "Ralenti", wZoom: "Zoom",
  wLoad: "Charge", wLow: "Faible", wHigh: "Élevée",
  wInstructions: "Instructions", wVoiceCue: "Indice vocal", wMuscles: "Muscles sollicités", wEquipment: "Matériel", wDifficulty: "Difficulté",
  wSets: "Séries", wReps: "Reps", wLogSet: "Valider la série", wSetLogged: "Série validée", wCompleteExercise: "Terminer l'exercice", wExerciseDone: "Terminé", wNextExercise: "Suivant", wAdaptedNote: "Adapté pour protéger vos blessures",
  w1rm: "Estimateur 1RM", w1rmDesc: "Estimez votre max sur une rép à partir d'une série sous-maximale.",
  wEstimate: "Estimer", wWeightLifted: "Poids (kg)", wRepsDone: "Reps", wYour1rm: "Votre 1RM estimé", wTrend: "Tendance de progression", wNoData: "Validez une série pour voir votre tendance.",
  diffBeginner: "Débutant", diffIntermediate: "Intermédiaire", diffAdvanced: "Avancé",
  cTitle: "Coach IA", cSubtitle: "Demandez des changements ou des conseils à tout moment.",
  cPlaceholder: "Écrivez un message…", cSend: "Envoyer", cListening: "Écoute…", cVoice: "Voix",
  cGreeting: "Bonjour ! Je suis votre coach Taz. Dites-moi comment vous vous sentez ou demandez un changement — comme « mon genou me fait mal » et j'adapte votre plan.",
  cQuick1: "Mon genou me fait mal", cQuick2: "Rendre plus facile", cQuick3: "Plus de cardio",
  cAdjusted: "Plan ajusté",
  cmTitle: "Défis", cmSubtitle: "Rivalisez, restez régulier, grimpez au classement.",
  cmActive: "Vos défis", cmBrowse: "Parcourir", cmJoin: "Rejoindre", cmJoined: "Rejoint", cmLeave: "Quitter",
  cmLeaderboard: "Classement", cmYou: "Vous", cmParticipants: "participants", cmDaysLeft: "jours restants", cmProgress: "progression", cmLogProgress: "Enregistrer la progression",
  cmCreate: "Créer un défi", cmCreateTitle: "Nouveau défi", cmChallengeName: "Nom", cmDuration: "Durée (jours)", cmGoal: "Objectif (reps totales)", cmCreated: "Défi créé",
  cmCompletion: "achèvement",
  pTitle: "Profil", pMember: "Pionnier Pi", pEditProfile: "Modifier le profil", pStats: "Statistiques", pBadges: "Badges NFT", pBadgesEarned: "obtenus",
  pLocked: "Verrouillé", pMint: "Frapper le badge", pMinted: "Frappé", pMintDisabled: "Activez Web3 pour frapper",
  pSettings: "Réglages", pLanguage: "Langue",
  pWeb3: "Intégration Web3", pWeb3Desc: "Connectez un portefeuille pour frapper des badges NFT. Aucun paiement — badges uniquement.",
  pWeb3On: "Activé", pWeb3Off: "Désactivé",
  pConnectWallet: "Connecter le portefeuille", pWalletConnected: "Portefeuille connecté", pDisconnect: "Déconnecter",
  pConnectMeta: "MetaMask", pConnectWc: "WalletConnect", pTestnet: "Testnet — mainnet après le lancement",
  pResetOnboarding: "Refaire la configuration",
  pGoalLabel: "Objectif", pLevelLabel: "Niveau", pInjuries: "Zones protégées", pNone: "Aucune",
  savingNotice: "Enregistrement à nouveau — vos données sont en sécurité.",
  loading: "Chargement de vos données de forme…",
  planReady: "Votre plan de la semaine 1 est prêt !",
  badgeReady: "Badge frappé dans votre galerie !",
}

export const DICTS: Record<Lang, Dict> = { en, ar, zh, es, hi, fr }
export function dictFor(l: Lang): Dict {
  return DICTS[l] ?? en
}
