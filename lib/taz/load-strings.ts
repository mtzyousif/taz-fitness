/**
 * Copy for the load module, in all six app languages.
 *
 * Kept out of lib/taz/i18n.ts because this is one feature's vocabulary, and because the
 * sentences here are the spec's own (§6.3a): they are written to be true, short and free of
 * promises. Two rules come straight from TRAINING-LOAD-SPEC and apply to every string below:
 *
 *  - never a result ("add 5 kg a week and you will..."), never a rank ("you are beginner
 *    level"), never a percentage of a maximum the user has not measured;
 *  - the screening questions say why they are asking. A question that looks like a form gets
 *    answered carelessly or not at all, and a careless answer is worse than a declined one.
 *
 * The Arabic is authored rather than translated and still needs a native speaker's read
 * before it ships, the same as the body-shape bands.
 */
import type { Lang } from "@/lib/taz/i18n"

const L = (en: string, ar: string, zh: string, es: string, hi: string, fr: string): Record<Lang, string> =>
  ({ en, ar, zh, es, hi, fr })

export const LOAD_STRINGS = {
  title: L("Load", "الأوزان", "负荷", "Carga", "भार", "Charge"),
  subtitle: L(
    "The weight to lift, and where the number came from.",
    "الوزن اللي ترفعه، ومصدر الرقم.",
    "该举多重，以及这个数字的来源。",
    "El peso que toca levantar y de dónde sale el número.",
    "कितना वज़न उठाना है, और यह आंकड़ा कहाँ से आया।",
    "Le poids à soulever, et d'où vient le chiffre.",
  ),

  needBody: L(
    "Three facts and this works: your age, your height and whether you train as a man or a woman. The weight tables differ by sex, and height is what tells a heavy frame from a strong one.",
    "محتاجين تلات حاجات: سنك، طولك، وهل بتتمرن كراجل ولا ست. جداول الأوزان بتختلف حسب النوع، والطول هو اللي بيفرّق بين جسم تقيل وجسم قوي.",
    "需要三项信息：年龄、身高，以及你按男性还是女性训练。负重表按性别区分，身高决定身体是偏重还是偏壮。",
    "Tres datos y funciona: tu edad, tu altura y si entrenas como hombre o como mujer. Las tablas de peso cambian según el sexo, y la altura distingue un cuerpo pesado de uno fuerte.",
    "तीन बातें और यह काम करेगा: आपकी उम्र, लंबाई, और आप पुरुष या महिला के रूप में ट्रेनिंग करते हैं। वज़न की तालिकाएँ लिंग के अनुसार बदलती हैं, और लंबाई भारी शरीर और मज़बूत शरीर में फ़र्क बताती है।",
    "Trois informations et cela fonctionne : votre âge, votre taille et si vous vous entraînez comme homme ou comme femme. Les tables de charge diffèrent selon le sexe, et la taille distingue une charpente lourde d'une charpente solide.",
  ),
  needBodyCta: L("Add them", "ضيفهم", "添加", "Añadirlos", "जोड़ें", "Les ajouter"),

  workingFor: L("Working weight", "وزن الشغل", "工作重量", "Peso de trabajo", "कार्य भार", "Charge de travail"),
  firstSet: L("Where to start", "من فين تبدأ", "从哪里开始", "Por dónde empezar", "कहाँ से शुरू करें", "Par où commencer"),
  eachHand: L("in each hand", "في كل إيد", "每只手", "en cada mano", "हर हाथ में", "dans chaque main"),
  plates: L("Plates per side", "الأقراص لكل ناحية", "每侧杠片", "Discos por lado", "प्रत्येक ओर प्लेट", "Disques par côté"),
  bareBar: L("the bar alone", "البار لوحده", "只有杠铃杆", "solo la barra", "सिर्फ़ बार", "la barre seule"),
  stackNumber: L("the number on the stack", "الرقم على الأثقال", "配重片上的数字", "el número de la pila", "स्टैक पर लिखा नंबर", "le numéro sur la pile"),
  repsTarget: L("reps", "تكرار", "次", "reps", "रेप", "répétitions"),
  estimateNotYours: L(
    "A population estimate is not your measurement, so it is not shown here as a weight. Start with the calibration below; your own logged set replaces it.",
    "التقدير من جداول عامة مش قياسك، فمش بنعرضه هنا كوزن. ابدأ بالمعايرة اللي تحت، ومجموعتك اللي هتسجّلها هي اللي بتحل محله.",
    "来自人群数据的估算不是你的实测，所以这里不作为重量显示。先按下面的校准来做，你自己记录的组会替换它。",
    "Una estimación poblacional no es tu medición, así que no se muestra aquí como peso. Empieza con la calibración de abajo; tu propia serie registrada la sustituye.",
    "जनसंख्या का अनुमान आपका मापा हुआ नहीं है, इसलिए यहाँ वज़न के रूप में नहीं दिखाया गया। नीचे दी कैलिब्रेशन से शुरू करें; आपका लॉग किया सेट इसे बदल देगा।",
    "Une estimation de population n'est pas votre mesure : elle n'est donc pas affichée ici comme un poids. Commencez par la calibration ci-dessous ; votre propre série enregistrée la remplacera.",
  ),
  planTarget: L("Today's plan", "خطة النهارده", "今天的计划", "El plan de hoy", "आज का प्लान", "Le plan du jour"),
  pairLabel: L("the pair", "الاتنين مع بعض", "两只合计", "el par", "जोड़ी", "la paire"),
  provisional: L("starting point", "نقطة بداية", "起点", "punto de partida", "शुरुआती बिंदु", "point de départ"),
  yourNumber: L("from your own set", "من مجموعتك إنت", "来自你自己的一组", "de tu propia serie", "आपके अपने सेट से", "d'après votre propre série"),
  nextLine: L("After one set it moves to", "بعد مجموعة واحدة يبقى", "完成一组后变为", "Tras una serie pasa a", "एक सेट के बाद हो जाएगा", "Après une série, cela passe à"),
  rampHint: L(
    "Use 3 to 8 reps for this one. Fewer reps give a better estimate, and if you get more than 8, add one step and log that set instead.",
    "استخدم من ٣ لـ ٨ تكرارات في المجموعة دي. التكرارات الأقل بتدي تقدير أدق، ولو عملت أكتر من ٨ زوّد درجة وسجّل المجموعة دي بدالها.",
    "这一组用 3 到 8 次。次数越少估算越准；如果超过 8 次，加一档后记录那一组。",
    "Usa de 3 a 8 repeticiones en esta serie. Menos repeticiones dan mejor estimación, y si pasas de 8 sube un escalón y registra esa serie.",
    "इस सेट में 3 से 8 रेप करें। कम रेप बेहतर अनुमान देते हैं, और अगर 8 से ज़्यादा हो जाएँ तो एक स्टेप बढ़ाकर वह सेट दर्ज करें।",
    "Utilisez 3 à 8 répétitions pour cette série. Moins de répétitions donnent une meilleure estimation ; au-delà de 8, montez d'un cran et enregistrez cette série.",
  ),

  calibrateTitle: L("Log a set", "سجّل مجموعة", "记录一组", "Registra una serie", "एक सेट दर्ज करें", "Enregistrer une série"),
  calibrateBody: L(
    "Tell it what you actually lifted. Your own number replaces the estimate for this exercise.",
    "قولّه إنت رفعت كام. رقمك إنت بيحل محل التقدير في التمرين ده.",
    "写下你实际举起的重量。你自己的数字会取代这个动作的估算。",
    "Di lo que levantaste de verdad. Tu número sustituye la estimación en este ejercicio.",
    "बताएँ आपने असल में कितना उठाया। आपका अपना आंकड़ा इस कसरत का अनुमान बदल देगा।",
    "Dites ce que vous avez réellement soulevé. Votre chiffre remplace l'estimation pour cet exercice.",
  ),
  weightLifted: L("Weight", "الوزن", "重量", "Peso", "वज़न", "Poids"),
  repsDone: L("Reps", "التكرارات", "次数", "Reps", "रेप", "Répétitions"),
  calibrate: L("Save this set", "احفظ المجموعة", "保存这一组", "Guardar la serie", "यह सेट सहेजें", "Enregistrer la série"),
  calibrateInvalid: L(
    "Use 3 to 8 reps. Above 8 the estimate gets unreliable, so add weight instead.",
    "استخدم من ٣ لـ ٨ تكرارات. فوق ٨ التقدير بيبقى غير دقيق، فزوّد الوزن بدل كده.",
    "请用 3 到 8 次。超过 8 次估算就不准了，请加重。",
    "Usa de 3 a 8 repeticiones. Por encima de 8 la estimación deja de ser fiable: sube el peso.",
    "3 से 8 रेप इस्तेमाल करें। 8 से ऊपर अनुमान भरोसेमंद नहीं रहता, इसलिए वज़न बढ़ाएँ।",
    "Utilisez 3 à 8 répétitions. Au-delà de 8, l'estimation n'est plus fiable : augmentez la charge.",
  ),

  referTitle: L("This needs a doctor's answer", "ده محتاج رد من دكتور", "这需要医生的答复", "Esto necesita la respuesta de un médico", "इसके लिए डॉक्टर का जवाब चाहिए", "Cela demande l'avis d'un médecin"),
  referBody: L(
    "Before we set a weight, one of your answers needs a clinician. Nothing here is a diagnosis, and you can still train: ask what you are cleared to lift, then come back and we will set the number.",
    "قبل ما نحدد وزن، إجابة من إجاباتك محتاجة دكتور. الكلام هنا مش تشخيص، وتقدر تتمرن برضه: اسأل إيه المسموح ليك تشيله، وارجع نحدد الرقم.",
    "在设定重量之前，你的一项回答需要医生确认。这里不是诊断，你仍然可以训练：问清可以举多重，再回来设定数字。",
    "Antes de poner un peso, una de tus respuestas necesita un clínico. Nada de esto es un diagnóstico y puedes seguir entrenando: pregunta qué puedes levantar y vuelve para poner el número.",
    "वज़न तय करने से पहले आपके एक जवाब पर डॉक्टर की राय चाहिए। यह निदान नहीं है, और आप ट्रेनिंग कर सकते हैं: पूछें कि आप कितना उठा सकते हैं, फिर आकर हम आंकड़ा तय करेंगे।",
    "Avant de fixer une charge, une de vos réponses demande un avis médical. Rien ici n'est un diagnostic, et vous pouvez continuer à vous entraîner : demandez ce que vous êtes autorisé à soulever, puis revenez fixer le chiffre.",
  ),

  startLightTitle: L("Start light and log it", "ابدأ خفيف وسجّلها", "先轻一点并记录", "Empieza ligero y regístralo", "हल्का शुरू करें और दर्ज करें", "Commencez léger et notez-le"),
  startLightBody: L(
    "There is no published table for this movement, so the app will not invent one. Take the lightest weight you can control for the reps, log that set, and the next number comes from you.",
    "مفيش جدول منشور للتمرين ده، والتطبيق مش هيخترع واحد. خد أخف وزن تقدر تتحكم فيه للعدد ده، سجّل المجموعة، والرقم الجاي هيبقى منك إنت.",
    "这个动作没有公开的数据表，应用不会凭空编一个。选你能控制的最轻重量完成这些次数，记录这一组，下一个数字来自你自己。",
    "No hay tabla publicada para este movimiento y la app no va a inventarla. Coge el peso más ligero que controles para esas repeticiones, registra la serie y el siguiente número saldrá de ti.",
    "इस मूवमेंट के लिए कोई प्रकाशित तालिका नहीं है, और ऐप कोई बना नहीं देगा। इतने रेप के लिए जो सबसे हल्का वज़न आप नियंत्रित कर सकें वह लें, वह सेट दर्ज करें, अगला आंकड़ा आपसे आएगा।",
    "Aucune table publiée n'existe pour ce mouvement, et l'app n'en inventera pas. Prenez la charge la plus légère que vous contrôlez sur ces répétitions, enregistrez la série, et le chiffre suivant viendra de vous.",
  ),

  setupTitle: L("Your numbers", "أرقامك", "你的数据", "Tus datos", "आपके आंकड़े", "Vos données"),
  setupBody: L(
    "Used to size the weight. Not a body-fat estimate, not a health score, and never shown back to you as a label.",
    "بتُستخدم لتحديد الوزن. مش تقدير دهون، ومش تقييم صحة، وعمرها ما هتظهرلك كتصنيف.",
    "只用于确定重量。不是体脂估算，不是健康评分，也不会作为标签显示给你。",
    "Sirven para calcular el peso. No son una estimación de grasa ni una nota de salud, y nunca se te muestran como etiqueta.",
    "वज़न तय करने के लिए इस्तेमाल होते हैं। यह फैट का अनुमान नहीं, सेहत का स्कोर नहीं, और कभी लेबल के रूप में नहीं दिखाया जाएगा।",
    "Servent à caler la charge. Ce n'est pas une estimation de masse grasse, ni une note de santé, et cela ne vous est jamais renvoyé comme une étiquette.",
  ),
  ageLabel: L("Age", "السن", "年龄", "Edad", "उम्र", "Âge"),
  sexLabel: L("You train as", "بتتمرن كـ", "你的训练身份", "Entrenas como", "आप ट्रेनिंग करते हैं", "Vous vous entraînez comme"),
  sexMale: L("A man", "راجل", "男性", "Hombre", "पुरुष", "Homme"),
  sexFemale: L("A woman", "ست", "女性", "Mujer", "महिला", "Femme"),
  sexPrivate: L("Prefer not to say", "أفضّل ما أقولش", "不想说", "Prefiero no decirlo", "नहीं बताना चाहते", "Je préfère ne pas le dire"),
  heightLabel: L("Height, cm", "الطول بالسنتيمتر", "身高（厘米）", "Altura, cm", "लंबाई, सेमी", "Taille, cm"),

  screenTitle: L("Six quick questions", "ست أسئلة سريعة", "六个小问题", "Seis preguntas rápidas", "छह छोटे सवाल", "Six questions rapides"),
  screenBody: L(
    "Each one changes the weight or stops it. Skip any you like: skipping gives you the cautious version, not a locked app.",
    "كل سؤال بيغيّر الوزن أو بيوقفه. تقدر تسيب اللي يعجبك: السكوت معناه نسخة حذرة، مش تطبيق مقفول.",
    "每个问题都会改变重量或叫停。可以跳过任何一个：跳过得到的是保守版本，不是被锁住的应用。",
    "Cada una cambia el peso o lo detiene. Puedes saltarte las que quieras: saltar te da la versión prudente, no una app bloqueada.",
    "हर सवाल वज़न बदलता है या रोक देता है। जिसे चाहें छोड़ दें: छोड़ने पर सतर्क वाला रूप मिलता है, ऐप बंद नहीं होता।",
    "Chacune change la charge ou l'arrête. Sautez celles que vous voulez : sauter donne la version prudente, pas une app verrouillée.",
  ),
  screenSkip: L("Skip the rest", "سيب الباقي", "跳过其余", "Saltar el resto", "बाकी छोड़ें", "Passer le reste"),
  why: L("Why:", "ليه:", "为什么：", "Por qué:", "क्यों:", "Pourquoi :"),

  qSymptoms: L("Chest pain, dizziness or breathlessness, or a heart, kidney or metabolic condition?", "ألم في الصدر، دوخة، أو نهجان، أو مرض في القلب أو الكلى أو التمثيل الغذائي؟", "胸痛、头晕或气短，或有心脏、肾脏或代谢疾病？", "¿Dolor en el pecho, mareos o falta de aire, o una enfermedad del corazón, riñón o metabólica?", "सीने में दर्द, चक्कर या साँस फूलना, या दिल, गुर्दे या मेटाबॉलिक बीमारी?", "Douleur thoracique, vertiges ou essoufflement, ou une maladie cardiaque, rénale ou métabolique ?"),
  whySymptoms: L("These are the answers that stop a prescription and send it to a clinician.", "دي الإجابات اللي بتوقف وصف الوزن وتروح لدكتور.", "这些回答会中止负荷建议，转交医生。", "Son las respuestas que detienen la prescripción y la envían a un clínico.", "ये जवाब भार की सलाह रोककर डॉक्टर के पास भेजते हैं।", "Ce sont les réponses qui arrêtent la prescription et l'adressent à un clinicien."),

  qBp: L("Your blood pressure", "ضغط الدم", "你的血压", "Tu presión arterial", "आपका ब्लड प्रेशर", "Votre tension artérielle"),
  whyBp: L("A high reading caps the load, a very high one stops it until a doctor clears you.", "الضغط العالي بيحدد سقف للوزن، والضغط العالي جداً بيوقفه لحد ما دكتور يوافق.", "偏高会限制重量，很高则在医生确认前叫停。", "Una lectura alta limita la carga; una muy alta la detiene hasta que un médico te autorice.", "ज़्यादा रीडिंग भार सीमित करती है, बहुत ज़्यादा डॉक्टर की मंज़ूरी तक रोक देती है।", "Une tension élevée plafonne la charge ; une tension très élevée l'arrête jusqu'à l'accord d'un médecin."),
  bpNormal: L("Normal", "طبيعي", "正常", "Normal", "सामान्य", "Normale"),
  bpHigh: L("High", "عالي", "偏高", "Alta", "ज़्यादा", "Élevée"),
  bpVeryHigh: L("180/110 or above", "١٨٠/١١٠ أو أكتر", "180/110 或更高", "180/110 o más", "180/110 या ज़्यादा", "180/110 ou plus"),
  bpUnknown: L("I don't know", "مش عارف", "不知道", "No lo sé", "पता नहीं", "Je ne sais pas"),

  qDiabetes: L("Diabetes", "السكري", "糖尿病", "Diabetes", "डायबिटीज़", "Diabète"),
  whyDiabetes: L("It changes the pace, not the weight: heavier work is better for it, so you are not sent to the lightest dumbbells.", "بيغيّر الإيقاع مش الوزن: الشغل التقيل أحسن له، فمش هتتحول لأخف دمبل.", "它改变节奏而非重量：较重训练对它更好，所以不会把你推向最轻的哑铃。", "Cambia el ritmo, no el peso: el trabajo pesado le va mejor, así que no te mandamos a las mancuernas más ligeras.", "यह गति बदलता है, वज़न नहीं: भारी काम इसके लिए बेहतर है, इसलिए आपको सबसे हल्के डम्बल पर नहीं भेजा जाता।", "Cela change le rythme, pas la charge : le travail lourd lui est préférable, vous n'êtes donc pas renvoyé aux haltères les plus légers."),
  dNone: L("No", "لا", "没有", "No", "नहीं", "Non"),
  dType2: L("Type 2", "النوع التاني", "2 型", "Tipo 2", "टाइप 2", "Type 2"),
  dType1: L("Type 1", "النوع الأول", "1 型", "Tipo 1", "टाइप 1", "Type 1"),

  qPregnancy: L("Pregnant, or within 12 weeks of giving birth?", "حامل، أو عدّى أقل من ١٢ أسبوع على الولادة؟", "怀孕中，或产后 12 周内？", "¿Embarazada o dentro de las 12 semanas tras el parto?", "गर्भवती, या प्रसव के 12 हफ़्ते के भीतर?", "Enceinte, ou dans les 12 semaines après l'accouchement ?"),
  whyPregnancy: L("Load stays moderate and breathing is never held. Your clinician's plan wins over anything here.", "الوزن بيفضل متوسط ومفيش حبس للنفس. خطة دكتورك أهم من أي حاجة هنا.", "负荷保持中等，绝不憋气。医生的方案优先于这里的一切。", "La carga se queda moderada y nunca se aguanta la respiración. El plan de tu clínico manda sobre todo esto.", "भार मध्यम रहता है और साँस कभी नहीं रोकी जाती। आपके डॉक्टर की योजना यहाँ सबसे ऊपर है।", "La charge reste modérée et la respiration n'est jamais bloquée. Le plan de votre clinicien prime sur tout ici."),
  pNo: L("No", "لا", "不是", "No", "नहीं", "Non"),
  pPregnant: L("Pregnant", "حامل", "怀孕中", "Embarazada", "गर्भवती", "Enceinte"),
  pPostpartum: L("Gave birth recently", "ولدت قريب", "近期生产", "Di a luz hace poco", "हाल में प्रसव", "Accouchement récent"),

  qJoint: L("Any injury or pain right now?", "في إصابة أو وجع دلوقتي؟", "现在有受伤或疼痛吗？", "¿Alguna lesión o dolor ahora?", "अभी कोई चोट या दर्द?", "Une blessure ou une douleur en ce moment ?"),
  whyJoint: L("Pain up to 5 of 10 that settles within a day is workable; anything sharper means less load or less range.", "وجع لحد ٥ من ١٠ ويهدى في يوم مقبول؛ أي حاجة أقوى معناها وزن أقل أو مدى أقل.", "疼痛不超过 5 分且一天内缓解可以练；更强就要减重量或缩小幅度。", "Un dolor de hasta 5 sobre 10 que baja en un día es aceptable; si es más fuerte, menos carga o menos recorrido.", "10 में 5 तक दर्द जो एक दिन में कम हो जाए ठीक है; उससे तेज़ हो तो वज़न या रेंज कम करें।", "Une douleur jusqu'à 5 sur 10 qui retombe en une journée est gérable ; au-delà, moins de charge ou d'amplitude."),

  qRestriction: L("Has a clinician given you a weight limit or told you to avoid something?", "دكتور حددلك حد للوزن أو قالك تتجنب حاجة؟", "有医生给你设过重量上限，或让你避免某些动作吗？", "¿Un clínico te ha puesto un límite de peso o te ha dicho que evites algo?", "किसी डॉक्टर ने वज़न की सीमा दी है या कुछ करने से मना किया है?", "Un clinicien vous a-t-il fixé une limite de charge ou demandé d'éviter quelque chose ?"),
  whyRestriction: L("A limit is held exactly. An instruction to avoid something means a clinician sets the plan, not the app.", "الحد بيتمسك بيه بالحرف. لو فيه حاجة اتقال تتجنبها، يبقى الدكتور هو اللي يحدد الخطة مش التطبيق.", "上限会被严格执行。如果被要求避免某些动作，由医生制定方案，而不是应用。", "El límite se respeta tal cual. Si te han dicho que evites algo, el plan lo pone un clínico, no la app.", "सीमा का ठीक से पालन होता है। कुछ टालने को कहा गया हो तो योजना डॉक्टर बनाते हैं, ऐप नहीं।", "Une limite est respectée à la lettre. Une consigne d'éviter quelque chose signifie qu'un clinicien fait le plan, pas l'app."),
  rNone: L("No", "لا", "没有", "No", "नहीं", "Non"),
  rCeiling: L("A weight limit", "حد للوزن", "重量上限", "Un límite de peso", "वज़न की सीमा", "Une limite de charge"),
  rAvoid: L("Told me to avoid something", "قالّي أتجنب حاجة", "让我避免某些动作", "Me dijeron que evitara algo", "कुछ टालने को कहा", "On m'a dit d'éviter quelque chose"),
  ceilingLabel: L("The limit, kg", "الحد بالكيلو", "上限（公斤）", "El límite, kg", "सीमा, किग्रा", "La limite, kg"),

  yes: L("Yes", "أيوه", "是", "Sí", "हाँ", "Oui"),
  no: L("No", "لا", "不是", "No", "नहीं", "Non"),
  notSure: L("Not sure", "مش متأكد", "不确定", "No estoy seguro", "पक्का नहीं", "Pas sûr"),
  preferNot: L("Rather not say", "أفضّل ما أقولش", "不想说", "Prefiero no decirlo", "नहीं बताना", "Préfère ne pas dire"),
  save: L("Save", "احفظ", "保存", "Guardar", "सहेजें", "Enregistrer"),

  sentenceFirstSession: L(
    "This is a starting weight for someone new to this lift, chosen from your bodyweight. Your first session replaces it with your own number.",
    "ده وزن بداية لواحد جديد في التمرين ده، متحدد من وزن جسمك. أول جلسة هتبدله برقمك إنت.",
    "这是根据你的体重为初次练这个动作的人选的起始重量。第一次训练后会换成你自己的数字。",
    "Es un peso de partida para alguien nuevo en este ejercicio, elegido a partir de tu peso corporal. Tu primera sesión lo cambia por tu propio número.",
    "यह इस कसरत में नए व्यक्ति के लिए शुरुआती वज़न है, आपके शरीर के वज़न से तय। आपका पहला सेशन इसे आपके अपने आंकड़े से बदल देगा।",
    "C'est une charge de départ pour quelqu'un qui débute sur ce mouvement, calculée d'après votre poids de corps. Votre première séance la remplace par votre propre chiffre.",
  ),
  sentenceFirstSessionTrained: L(
    "This is a starting point for this block, sized from your bodyweight. Your first logged set replaces it with your own number.",
    "دي نقطة بداية للبلوك ده، متحددة من وزن جسمك. أول مجموعة تسجلها هتبدلها برقمك إنت.",
    "这是本区块的起点，根据你的体重推算。你记录的第一组会换成你自己的数字。",
    "Es un punto de partida para este bloque, calculado a partir de tu peso corporal. Tu primera serie registrada lo cambia por tu propio número.",
    "यह इस ब्लॉक के लिए शुरुआती बिंदु है, आपके शरीर के वज़न से तय। आपका पहला दर्ज सेट इसे आपके अपने आंकड़े से बदल देगा।",
    "C'est un point de départ pour ce bloc, calculé d'après votre poids de corps. Votre première série enregistrée le remplace par votre propre chiffre.",
  ),
  nextDumbbell: L("next on the rack", "اللي بعده على الرف", "架上的下一档", "siguiente en la rack", "रैक पर अगला", "suivant sur le rack"),

  sentenceWorkingBeginner: L(
    "This is your working weight for 8 to 12 good repetitions. It goes up when you beat the top of the range twice.",
    "ده وزن شغلك من ٨ لـ ١٢ تكرار كويسين. بيزيد لما تعدّي آخر عدد في المدى مرتين.",
    "这是你做 8 到 12 次标准动作的工作重量。连续两次超过次数上限就会加重。",
    "Este es tu peso de trabajo para 8 a 12 repeticiones buenas. Sube cuando superas el tope del rango dos veces.",
    "यह 8 से 12 अच्छे रेप के लिए आपका कार्य भार है। जब आप दो बार रेंज के ऊपरी सिरे को पार करेंगे तो यह बढ़ेगा।",
    "C'est votre charge de travail pour 8 à 12 répétitions propres. Elle monte quand vous dépassez deux fois le haut de la fourchette.",
  ),
  sentenceWorkingTrained: L(
    "This is your working weight for this block, based on what you lifted last time.",
    "ده وزن شغلك للبلوك ده، مبني على اللي رفعته آخر مرة.",
    "这是你这个区块的工作重量，基于你上次举起的重量。",
    "Este es tu peso de trabajo para este bloque, según lo que levantaste la última vez.",
    "यह इस ब्लॉक के लिए आपका कार्य भार है, पिछली बार आपने जो उठाया उसके आधार पर।",
    "C'est votre charge de travail pour ce bloc, d'après ce que vous avez soulevé la dernière fois.",
  ),
  sentenceOlderBeginner: L(
    "This starts light on purpose. The first weeks are for the movement, not for the weight.",
    "البداية خفيفة عن قصد. الأسابيع الأولى للحركة مش للوزن.",
    "起步偏轻是故意的。前几周练的是动作，不是重量。",
    "Empieza ligero a propósito. Las primeras semanas son para el movimiento, no para el peso.",
    "शुरुआत जान-बूझकर हल्की है। पहले हफ़्ते मूवमेंट के हैं, वज़न के नहीं।",
    "Le départ est léger exprès. Les premières semaines servent au mouvement, pas à la charge.",
  ),
  sentenceStartLight: L(
    "Start at the lightest weight you control, then log the set.",
    "ابدأ بأخف وزن تتحكم فيه، وبعدين سجّل المجموعة.",
    "从你能控制的最轻重量开始，然后记录这一组。",
    "Empieza con el peso más ligero que controles y luego registra la serie.",
    "जो सबसे हल्का वज़न आप नियंत्रित कर सकें उससे शुरू करें, फिर सेट दर्ज करें।",
    "Commencez à la charge la plus légère que vous contrôlez, puis enregistrez la série.",
  ),
  sentenceCapped: L(
    "Your weight is held at a level your clinician's guidance allows. It will not go up until that changes.",
    "وزنك متثبّت عند حد إرشادات دكتورك بتسمح بيه. مش هيزيد لحد ما ده يتغير.",
    "你的重量被限制在医生指导允许的水平，直到情况改变前不会增加。",
    "Tu peso se mantiene en el nivel que permite la indicación de tu clínico. No subirá hasta que eso cambie.",
    "आपका वज़न उस स्तर पर रोका गया है जो आपके डॉक्टर की सलाह अनुमति देती है। वह बदलने तक यह नहीं बढ़ेगा।",
    "Votre charge est maintenue au niveau autorisé par votre clinicien. Elle ne montera pas tant que cela ne change pas.",
  ),

  noteCardiac: L("Capped for a heart condition.", "محدود بسبب حالة في القلب.", "因心脏状况受限。", "Limitado por una condición cardíaca.", "दिल की स्थिति के कारण सीमित।", "Plafonné pour une condition cardiaque."),
  notePregnancy: L("Moderate load, no breath-holding.", "وزن متوسط، بدون حبس نفس.", "中等负荷，不憋气。", "Carga moderada, sin aguantar la respiración.", "मध्यम भार, साँस न रोकें।", "Charge modérée, sans blocage respiratoire."),
  notePain: L("Load to pain, not to a percentage: up to 5 of 10 if it settles within a day.", "امشي على الوجع مش على نسبة: لحد ٥ من ١٠ لو هدى في يوم.", "按疼痛调节，而不是按百分比：不超过 5 分且一天内缓解。", "Guíate por el dolor, no por un porcentaje: hasta 5 sobre 10 si baja en un día.", "दर्द के हिसाब से चलें, प्रतिशत से नहीं: 10 में 5 तक अगर एक दिन में कम हो।", "Réglez sur la douleur, pas sur un pourcentage : jusqu'à 5 sur 10 si ça retombe en un jour."),
  noteDiabetes: L("Heavier work suits this better than light work. Ask your clinician about glucose around sessions.", "الشغل التقيل أنسب من الخفيف. اسأل دكتورك عن السكر حوالين التمرين.", "较重训练比轻训练更适合。请向医生咨询训练前后的血糖。", "El trabajo pesado le va mejor que el ligero. Pregunta a tu clínico por la glucosa alrededor de las sesiones.", "भारी काम हल्के से बेहतर है। सेशन के आसपास शुगर के बारे में डॉक्टर से पूछें।", "Le travail lourd convient mieux que le léger. Demandez à votre clinicien pour la glycémie autour des séances."),
  noteBp: L("Controlled blood pressure: no breath-holding on any set.", "ضغط متحكم فيه: ممنوع حبس النفس في أي مجموعة.", "血压受控：任何一组都不要憋气。", "Presión controlada: no aguantes la respiración en ninguna serie.", "नियंत्रित ब्लड प्रेशर: किसी भी सेट में साँस न रोकें।", "Tension contrôlée : ne bloquez pas la respiration sur une série."),
  noteUnscreened: L("You skipped a question, so this is the cautious version.", "سيبت سؤال، فالنسخة دي هي الحذرة.", "你跳过了一个问题，所以这是保守版本。", "Te saltaste una pregunta, así que esta es la versión prudente.", "आपने एक सवाल छोड़ा, इसलिए यह सतर्क वाला रूप है।", "Vous avez sauté une question, c'est donc la version prudente."),
  noteBmi: L("One tier lighter because of your weight and height together.", "درجة أخف بسبب وزنك وطولك مع بعض.", "因体重和身高，低一档。", "Un escalón más ligero por tu peso y altura juntos.", "वज़न और लंबाई साथ में होने से एक स्टेप हल्का।", "Un cran plus léger à cause de votre poids et taille ensemble."),
  noteCeiling: L("Held at the limit your clinician gave.", "متثبّت عند الحد اللي دكتورك حدده.", "按医生给的上限执行。", "Fijado en el límite que dio tu clínico.", "आपके डॉक्टर की दी सीमा पर रोका गया।", "Maintenu à la limite donnée par votre clinicien."),
  noteBelowBar: L("Below the 20 kg bar: use dumbbells or a lighter bar.", "أقل من بار ٢٠ كيلو: استخدم دمبل أو بار أخف.", "低于 20 公斤杠铃：用哑铃或更轻的杠。", "Por debajo de la barra de 20 kg: usa mancuernas o una barra más ligera.", "20 किग्रा बार से कम: डम्बल या हल्की बार लें।", "Sous la barre de 20 kg : haltères ou barre plus légère."),
  noteMachine: L("This is the number on the stack, not a bar.", "ده الرقم على الأثقال، مش بار.", "这是配重片上的数字，不是杠铃。", "Este es el número de la pila, no una barra.", "यह स्टैक पर लिखा नंबर है, बार नहीं।", "C'est le numéro sur la pile, pas une barre."),
  noteDumbbell: L("One hand. The pair is double this.", "إيد واحدة. الاتنين ضعف الرقم.", "单只。两只加倍。", "Una mano. El par es el doble.", "एक हाथ। जोड़ी इससे दोगुनी है।", "Une main. La paire vaut le double."),
  noteNoNumber: L("No published table for this one.", "مفيش جدول منشور للتمرين ده.", "这个动作没有公开数据表。", "No hay tabla publicada para este.", "इसके लिए कोई प्रकाशित तालिका नहीं।", "Aucune table publiée pour celui-ci."),

  bmiTitle: L("BMI", "مؤشر كتلة الجسم", "BMI", "IMC", "BMI", "IMC"),
  bmiBody: L(
    "Weight over height squared. A screening ratio, not a diagnosis and not a body-fat measure.",
    "الوزن على مربع الطول. نسبة للفرز، مش تشخيص ومش قياس دهون.",
    "体重除以身高平方。用于筛查的比例，不是诊断，也不是体脂测量。",
    "Peso dividido por la altura al cuadrado. Un ratio de cribado, no un diagnóstico ni una medida de grasa.",
    "वज़न बटा लंबाई का वर्ग। एक स्क्रीनिंग अनुपात, निदान नहीं और फैट का माप नहीं।",
    "Poids divisé par la taille au carré. Un ratio de dépistage, pas un diagnostic ni une mesure de masse grasse.",
  ),
  bmiTerms: L("Worked out", "طريقة الحساب", "计算方式", "Cómo se calcula", "गणना", "Calcul"),
  bmiReadingTitle: L("What that means for your build", "ده معناه إيه لبنيتك", "这对你的体型意味着什么", "Qué significa para tu constitución", "आपकी बनावट के लिए इसका अर्थ", "Ce que cela signifie pour votre carrure"),
  bmiNormalLean: L("In the usual range, and a lean build makes the number a fair description of it.", "في النطاق المعتاد، والبنية النحيفة بتخلي الرقم وصف عادل.", "在常规范围内，偏瘦体型使这个数字较为准确。", "En el rango habitual, y una constitución delgada hace que el número la describa bien.", "सामान्य सीमा में, और दुबली बनावट इस आंकड़े को उचित बनाती है।", "Dans la plage habituelle, et une carrure mince rend le chiffre assez juste."),
  bmiNormalAverage: L("In the usual range. The number alone cannot tell muscle from fat, which is why the shape answer matters.", "في النطاق المعتاد. الرقم لوحده مش بيفرّق العضل من الدهن، وعشان كده إجابة البنية مهمة.", "在常规范围内。单看数字分不清肌肉和脂肪，这正是体型回答的意义。", "En el rango habitual. El número solo no distingue músculo de grasa, por eso importa la respuesta de constitución.", "सामान्य सीमा में। अकेला आंकड़ा मांसपेशी और फैट में फ़र्क नहीं कर सकता, इसलिए बनावट का जवाब मायने रखता है।", "Dans la plage habituelle. Le chiffre seul ne distingue pas muscle et graisse, d'où l'importance de la carrure."),
  bmiNormalHeavier: L("In the usual range, but a heavier build at this height means more of the weight is fat than the number suggests.", "في النطاق المعتاد، لكن بنية أتقل على الطول ده معناها إن نسبة الدهن أكتر مما الرقم بيوحي.", "在常规范围内，但在这一身高下偏重的体型意味着脂肪占比高于数字所示。", "En el rango habitual, pero una constitución más pesada a esta altura implica más grasa de la que sugiere el número.", "सामान्य सीमा में, लेकिन इस लंबाई पर भारी बनावट का मतलब है कि फैट का हिस्सा आंकड़े से ज़्यादा है।", "Dans la plage habituelle, mais une carrure plus lourde à cette taille signifie plus de graisse que le chiffre ne le suggère."),
  bmiOverAverage: L("Above the usual range. Training and a measured plan matter more here than the number does.", "أعلى من النطاق المعتاد. التمرين وخطة متقاسة أهم هنا من الرقم نفسه.", "高于常规范围。在这里，训练和经过衡量的计划比数字本身更重要。", "Por encima del rango habitual. Aquí importan más el entrenamiento y un plan medido que el número.", "सामान्य सीमा से ऊपर। यहाँ आंकड़े से ज़्यादा ट्रेनिंग और मापी हुई योजना मायने रखती है।", "Au-dessus de la plage habituelle. Ici, l'entraînement et un plan mesuré comptent plus que le chiffre."),
  bmiOverHeavier: L("Above the usual range with a heavier build: the app starts you one tier lighter and prefers supported variations, then your own logged sets take over.", "أعلى من النطاق المعتاد مع بنية أتقل: التطبيق بيبدأك درجة أخف ويفضّل التمارين المسنودة، وبعدها مجموعاتك إنت اللي بتحكم.", "高于常规范围且体型偏重：应用会从低一档开始并优先选择有支撑的动作，之后以你自己记录的组数为准。", "Por encima del rango habitual con constitución más pesada: la app empieza un escalón más ligero y prefiere variantes apoyadas, luego mandan tus series registradas.", "सामान्य सीमा से ऊपर और भारी बनावट: ऐप एक स्टेप हल्का शुरू करता है और सहारे वाली किस्में चुनता है, फिर आपके दर्ज सेट चलते हैं।", "Au-dessus de la plage habituelle avec une carrure plus lourde : l'app démarre un cran plus léger et préfère les variantes soutenues, puis vos séries enregistrées prennent le relais."),
  bmiOverLean: L("Above the usual range on a lean build: the number is likely reading muscle as weight. Nothing here treats it as a problem.", "أعلى من النطاق المعتاد مع بنية نحيفة: الرقم غالبًا بيحسب العضل وزن. مفيش هنا حاجة بتعتبره مشكلة.", "偏瘦体型却高于常规范围：这个数字很可能把肌肉算成了体重。这里不把它当作问题。", "Por encima del rango habitual con constitución delgada: el número probablemente cuenta músculo como peso. Aquí no se trata como un problema.", "दुबली बनावट के साथ सामान्य सीमा से ऊपर: आंकड़ा संभवतः मांसपेशी को वज़न गिन रहा है। यहाँ इसे समस्या नहीं माना जाता।", "Au-dessus de la plage habituelle avec une carrure mince : le chiffre compte probablement le muscle comme du poids. Rien ici n'en fait un problème."),
  bmiObeseHeavier: L("Well above the usual range. A clinician is the right person to read this one; the app will still train you, starting light and supported.", "أعلى بكتير من النطاق المعتاد. الدكتور هو اللي يقرا الرقم ده، والتطبيق هيمرنك برضه بداية خفيفة ومسنودة.", "明显高于常规范围。这一项更适合由医生来解读；应用仍会带你训练，从轻、有支撑开始。", "Muy por encima del rango habitual. Un clínico es quien debe leerlo; la app seguirá entrenándote, empezando ligero y con apoyo.", "सामान्य सीमा से काफ़ी ऊपर। इसे पढ़ने के लिए डॉक्टर सही हैं; ऐप फिर भी हल्का और सहारे से शुरू करके ट्रेनिंग देगा।", "Bien au-dessus de la plage habituelle. Un clinicien est la bonne personne pour le lire ; l'app continue de vous entraîner, en démarrant léger et soutenu."),
  bmiObeseLean: L("Well above the usual range on a lean build: at this level the number is not describing your body usefully, and the app does not lower your load because of it.", "أعلى بكتير من النطاق المعتاد مع بنية نحيفة: الرقم في المستوى ده مش بيوصف جسمك بشكل مفيد، والتطبيق مش بيقلل وزنك بسببه.", "偏瘦体型却明显高于常规范围：在这一水平上，数字无法有效描述你的身体，应用也不会因此降低你的负重。", "Muy por encima del rango habitual con constitución delgada: a este nivel el número no describe bien tu cuerpo y la app no baja tu carga por él.", "दुबली बनावट के साथ सामान्य सीमा से काफ़ी ऊपर: इस स्तर पर आंकड़ा आपके शरीर का उपयोगी वर्णन नहीं करता, और ऐप इसके कारण भार नहीं घटाता।", "Bien au-dessus de la plage habituelle avec une carrure mince : à ce niveau, le chiffre ne décrit pas utilement votre corps et l'app ne réduit pas votre charge pour autant."),
  bmiUnderLean: L("Below the usual range. Training to build is the right goal here, and the app starts conservative.", "أقل من النطاق المعتاد. هدفك هنا بناء، والتطبيق بيبدأ حذر.", "低于常规范围。这里的目标是增肌，应用会从保守处开始。", "Por debajo del rango habitual. Aquí el objetivo es construir, y la app empieza con prudencia.", "सामान्य सीमा से नीचे। यहाँ लक्ष्य बनाना है, और ऐप सतर्कता से शुरू करता है।", "Sous la plage habituelle. Ici l'objectif est de construire, et l'app démarre prudemment."),
  bmiUnderHeavier: L("Below the usual range with a heavier build: check the height entry before reading anything into this.", "أقل من النطاق المعتاد مع بنية أتقل: راجع الطول اللي كتبته قبل ما تقرا حاجة في الرقم.", "体型偏重却低于常规范围：在解读之前先核对身高。", "Por debajo del rango habitual con constitución más pesada: revisa la altura antes de interpretarlo.", "भारी बनावट के साथ सामान्य सीमा से नीचे: इससे कोई अर्थ निकालने से पहले लंबाई जाँचें।", "Sous la plage habituelle avec une carrure plus lourde : vérifiez la taille avant d'en tirer quoi que ce soit."),
  bmiBasedOn: L(
    "Read against the build you described.",
    "مقروء على البنية اللي وصفتها.",
    "依据你描述的体型来解读。",
    "Leído según la constitución que describiste.",
    "आपने जो बनावट बताई, उसके अनुसार पढ़ा गया।",
    "Lu d'après la carrure que vous avez décrite.",
  ),
  bmiNoShape: L(
    "You have not described your build, so this reads the average case. Answering it makes this sentence yours.",
    "إنت ما وصفتش بنيتك، فالقراءة دي على الحالة المتوسطة. لو جاوبت هتبقى الجملة عنك إنت.",
    "你还没有描述体型，所以这里按一般情况解读。回答后这句话才会针对你。",
    "No has descrito tu constitución, así que esto lee el caso medio. Responder la hace tuya.",
    "आपने अपनी बनावट नहीं बताई, इसलिए यह औसत स्थिति पर है। जवाब देने से यह वाक्य आपका हो जाएगा।",
    "Vous n'avez pas décrit votre carrure, donc ceci lit le cas moyen. Répondre rend cette phrase la vôtre.",
  ),

  bmiNeedsBody: L("BMI needs your height and your weight. Both live in your numbers.", "مؤشر كتلة الجسم محتاج طولك ووزنك. الاتنين في أرقامك.", "BMI 需要你的身高和体重，两者都在你的数据里。", "El IMC necesita tu altura y tu peso. Ambos están en tus datos.", "BMI के लिए आपकी लंबाई और वज़न चाहिए। दोनों आपके आंकड़ों में हैं।", "L'IMC a besoin de votre taille et de votre poids. Les deux sont dans vos données."),

  notIncluded: L(
    "This isn't part of your plan.",
    "ده مش جزء من خطتك.",
    "这不在你的方案里。",
    "Esto no forma parte de tu plan.",
    "यह आपकी योजना में शामिल नहीं है।",
    "Ce n'est pas inclus dans votre formule.",
  ),
  notIncludedBody: L(
    "The rest of the app works exactly the same: your plan, your sessions and your log are untouched.",
    "باقي التطبيق شغال زي ما هو: خطتك وجلساتك وسجلك زي ما هم.",
    "应用的其他部分完全一样：你的计划、训练和记录都不受影响。",
    "El resto de la app funciona igual: tu plan, tus sesiones y tu registro no cambian.",
    "बाकी ऐप वैसा ही काम करता है: आपकी योजना, सेशन और लॉग वैसे ही रहेंगे।",
    "Le reste de l'app fonctionne à l'identique : votre plan, vos séances et votre journal ne changent pas.",
  ),

  goalsTitle: L("Today's goals", "أهداف النهارده", "今天的目标", "Objetivos de hoy", "आज के लक्ष्य", "Objectifs du jour"),
  goalsKcal: L("Exercise energy", "طاقة التمرين", "运动能量", "Energía de ejercicio", "व्यायाम ऊर्जा", "Énergie d'exercice"),
  goalsMinutes: L("Active minutes", "دقايق نشاط", "活动分钟", "Minutos activos", "सक्रिय मिनट", "Minutes actives"),
  goalsEstimate: L(
    "Estimated from your sets and reps, not timed.",
    "تقدير من مجموعاتك وتكراراتك، مش وقت متقاس.",
    "按组数和次数估算，不是计时。",
    "Estimado a partir de tus series y repeticiones, no cronometrado.",
    "आपके सेट और रेप से अनुमान, समय नहीं मापा।",
    "Estimé d'après vos séries et répétitions, pas chronométré.",
  ),
  goalsPlanned: L(
    "The goal is today's planned session, estimated the same way as the number beside it.",
    "الهدف هو تمرين النهارده المخطط، متقدّر بنفس طريقة الرقم اللي جنبه.",
    "目标就是今天计划的那次训练，估算方式与旁边的数字相同。",
    "El objetivo es la sesión prevista de hoy, estimada igual que el número de al lado.",
    "लक्ष्य आज का नियोजित सेशन है, उसी तरह अनुमानित जैसे बगल का आंकड़ा।",
    "L'objectif est la séance prévue du jour, estimée de la même façon que le chiffre à côté.",
  ),
  goalsDefault: L(
    "This is the app's default goal. Set your own in your profile.",
    "ده هدف افتراضي من التطبيق. حدد هدفك من حسابك.",
    "这是应用的默认目标。可在个人资料里设置自己的目标。",
    "Este es el objetivo por defecto. Pon el tuyo en tu perfil.",
    "यह ऐप का डिफ़ॉल्ट लक्ष्य है। अपना लक्ष्य प्रोफ़ाइल में सेट करें।",
    "C'est l'objectif par défaut. Fixez le vôtre dans votre profil.",
  ),
  goalsMet: L("met", "تم", "达成", "cumplido", "पूरा", "atteint"),
  // Units are words, not codes: an Arabic sentence says كجم and دقيقة, not kg and min.
  unitKcal: L("kcal", "سعرة", "千卡", "kcal", "किलोकैलोरी", "kcal"),
  unitMinutes: L("min", "دقيقة", "分钟", "min", "मिनट", "min"),
  unitKg: L("kg", "كجم", "公斤", "kg", "किग्रा", "kg"),
  unitMeters: L("m", "م", "米", "m", "मी", "m"),

  weightTitle: L("Weight", "الوزن", "体重", "Peso", "वज़न", "Poids"),
  weightBody: L(
    "The entries are the record. Your calories come from the latest one.",
    "التسجيلات هي السجل. السعرات بتتحسب من آخر تسجيل.",
    "记录就是凭据。热量按最新一条计算。",
    "Los registros son el historial. Tus calorías salen del último.",
    "दर्ज प्रविष्टियाँ ही रिकॉर्ड हैं। कैलोरी नवीनतम से आती है।",
    "Les entrées font foi. Vos calories viennent de la dernière.",
  ),
  weightAdd: L("Log this weight", "سجّل الوزن ده", "记录这个体重", "Registrar este peso", "यह वज़न दर्ज करें", "Enregistrer ce poids"),
  weightAssumed: L(
    "Calories assume 70 kg, because no weight is logged yet. That is a placeholder, not your number.",
    "السعرات محسوبة على 70 كجم، لأن مفيش وزن متسجل. ده رقم مؤقت مش رقمك.",
    "热量按 70 公斤估算，因为还没有记录体重。那是占位数字，不是你的。",
    "Las calorías asumen 70 kg porque aún no hay peso registrado. Es un valor provisional, no tu número.",
    "कैलोरी 70 किग्रा मानकर है, क्योंकि अभी कोई वज़न दर्ज नहीं। यह अनुमान है, आपका आंकड़ा नहीं।",
    "Les calories supposent 70 kg, faute de poids enregistré. C'est une valeur provisoire, pas la vôtre.",
  ),
  weightPromptTitle: L("This changes your calories", "ده بيغيّر سعراتك", "这会改变你的热量", "Esto cambia tus calorías", "इससे आपकी कैलोरी बदलेगी", "Cela change vos calories"),
  weightPromptBody: L(
    "Your targets were sized for the old weight. Use the new numbers, or keep the plan you are on? Either way the entry is saved.",
    "أهدافك كانت متحسبة على الوزن القديم. تستخدم الأرقام الجديدة ولا تكمّل على خطتك؟ في الحالتين التسجيل محفوظ.",
    "你的目标是按旧体重算的。使用新数字，还是保留现在的计划？两种情况下记录都会保存。",
    "Tus objetivos se calcularon con el peso anterior. ¿Usas los números nuevos o mantienes el plan? El registro se guarda igual.",
    "आपके लक्ष्य पुराने वज़न पर बने थे। नए आंकड़े लें या मौजूदा योजना रखें? दोनों में प्रविष्टि सहेजी जाएगी।",
    "Vos objectifs étaient calés sur l'ancien poids. Utiliser les nouveaux chiffres ou garder le plan ? L'entrée est enregistrée dans les deux cas.",
  ),
  weightApply: L("Use the new numbers", "استخدم الأرقام الجديدة", "使用新数字", "Usar los números nuevos", "नए आंकड़े लें", "Utiliser les nouveaux chiffres"),
  weightKeep: L("Keep my current plan", "كمّل على خطتي", "保留现在的计划", "Mantener mi plan", "मौजूदा योजना रखें", "Garder mon plan"),
  weightHistory: L("Recent entries", "آخر التسجيلات", "最近记录", "Registros recientes", "हाल की प्रविष्टियाँ", "Entrées récentes"),
  weightNone: L("Nothing logged yet.", "مفيش تسجيلات لسه.", "还没有记录。", "Aún no hay registros.", "अभी कुछ दर्ज नहीं।", "Rien d'enregistré."),
  weightKcal: L("calories a day", "سعرة في اليوم", "每天千卡", "kcal al día", "कैलोरी प्रतिदिन", "kcal par jour"),
  profileWeightRow: L("Log a weight", "سجّل وزن", "记录体重", "Registrar peso", "वज़न दर्ज करें", "Enregistrer un poids"),

  chainTitle: L("How this number was worked out", "الرقم ده اتحسب إزاي", "这个数字怎么算出来的", "Cómo se calcula este número", "यह आंकड़ा कैसे निकला", "Comment ce chiffre est calculé"),
  chainMax: L("estimated max", "أقصى تقديري", "估算最大重量", "máximo estimado", "अनुमानित अधिकतम", "maximum estimé"),
  chainOpening: L("opening set", "مجموعة البداية", "起始组", "serie inicial", "शुरुआती सेट", "série de départ"),
  chainWorking: L("working set", "مجموعة الشغل", "工作组", "serie de trabajo", "कार्य सेट", "série de travail"),
  chainFactor: L("equipment factor", "معامل الأدوات", "器械系数", "factor de equipo", "उपकरण गुणक", "facteur matériel"),
  chainRounded: L("rounded to the nearest step", "مقرّب لأقرب درجة", "取整到最近一档", "redondeado al escalón", "निकटतम स्टेप पर", "arrondi au cran le plus proche"),
  chainCalibrated: L("your own set", "مجموعتك إنت", "你自己的一组", "tu propia serie", "आपका अपना सेट", "votre propre série"),

  historyTitle: L("Your estimates", "تقديراتك", "你的估算", "Tus estimaciones", "आपके अनुमान", "Vos estimations"),
  noHistory: L("No sets logged yet.", "مفيش مجموعات متسجلة لسه.", "还没有记录任何一组。", "Aún no hay series registradas.", "अभी कोई सेट दर्ज नहीं।", "Aucune série enregistrée pour l'instant."),
  oneRmLabel: L("Estimated max", "أقصى تقديري", "估算最大重量", "Máximo estimado", "अनुमानित अधिकतम", "Maximum estimé"),
  oneRmNote: L("An estimate from one set, not a tested maximum.", "تقدير من مجموعة واحدة، مش أقصى متقاس.", "由一组推算的估算值，不是实测最大重量。", "Una estimación de una serie, no un máximo probado.", "एक सेट से अनुमान, मापा हुआ अधिकतम नहीं।", "Une estimation d'après une série, pas un maximum testé."),

  profileRow: L("Your numbers and screening", "أرقامك والأسئلة", "你的数据与筛查", "Tus datos y preguntas", "आपके आंकड़े और स्क्रीनिंग", "Vos données et questions"),
  profileRowHint: L("What the load is sized from", "اللي الوزن بيتحدد منه", "重量依据什么而定", "De dónde sale la carga", "भार किससे तय होता है", "Ce qui détermine la charge"),
} as const

export type LoadStrings = { -readonly [K in keyof typeof LOAD_STRINGS]: string }

export function loadStringsFor(lang: Lang): LoadStrings {
  const out = {} as LoadStrings
  for (const key of Object.keys(LOAD_STRINGS) as (keyof typeof LOAD_STRINGS)[]) {
    out[key] = LOAD_STRINGS[key][lang]
  }
  return out
}
