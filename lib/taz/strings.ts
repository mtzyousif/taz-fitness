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
