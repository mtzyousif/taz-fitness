/**
 * Equipment names for the catalogue's own EquipmentItem ids. The viewer's equipment pill reads
 * the movement's `needs` from the coaching knowledge - the same list the plan is built from -
 * so the pill cannot claim a barbell the movement does not use.
 */
import type { EquipmentItem } from "@/lib/coach/knowledge"
import type { Lang } from "@/lib/taz/i18n"

const LABEL: Record<EquipmentItem, Record<Lang, string>> = {
  bodyweight: { en: "Bodyweight", ar: "وزن الجسم", zh: "自重", es: "Peso corporal", hi: "शरीर का वज़न", fr: "Poids du corps" },
  band: { en: "Band", ar: "حبل مطاطي", zh: "弹力带", es: "Banda", hi: "बैंड", fr: "Élastique" },
  dumbbell: { en: "Dumbbell", ar: "دمبل", zh: "哑铃", es: "Mancuerna", hi: "डम्बल", fr: "Haltère" },
  barbell: { en: "Barbell", ar: "بار حديد", zh: "杠铃", es: "Barra", hi: "बारबेल", fr: "Barre" },
  bench: { en: "Bench", ar: "مقعد", zh: "训练凳", es: "Banco", hi: "बेंच", fr: "Banc" },
  machine: { en: "Machine", ar: "جهاز", zh: "器械", es: "Máquina", hi: "मशीन", fr: "Machine" },
  pullup_bar: { en: "Pull-up bar", ar: "بار عقلة", zh: "单杠", es: "Barra de dominadas", hi: "पुल-अप बार", fr: "Barre de traction" },
}

export function equipmentLabel(item: string, lang: Lang): string {
  const row = LABEL[item as EquipmentItem]
  return row ? row[lang] ?? row.en : item
}

/** The implement first, the support second: a bench press reads "Barbell · Bench". */
const ORDER: EquipmentItem[] = ["barbell", "dumbbell", "machine", "band", "pullup_bar", "bench", "bodyweight"]

export function equipmentPill(needs: readonly string[] | undefined, lang: Lang): string | null {
  const set = new Set(needs ?? [])
  if (set.size === 0) return null
  const ordered = ORDER.filter((i) => set.has(i))
  const shown = ordered.filter((i) => i !== "bodyweight").slice(0, 2)
  const list = shown.length > 0 ? shown : ordered.slice(0, 1)
  return list.map((i) => equipmentLabel(i, lang)).join(" · ")
}
