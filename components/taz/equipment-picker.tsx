"use client"

import React from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  CABLE_IDS, EQUIPMENT, EQUIPMENT_GROUPS, equipmentLabel, sanitizeEquipmentItems,
  type CableId, type EquipmentId, type EquipmentSetup, type EquipmentGroup,
} from "@/lib/taz/equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import { Card, Segmented, TextInput, cx } from "@/components/taz/ui"

/** The bars: ticking one brings its plates, and the plates go when the last bar does. */
const BARBELLS: EquipmentId[] = ["barbell_olympic_men", "barbell_olympic_women", "barbell_standard_1in", "ez_bar"]

function nextItems(items: EquipmentId[], id: EquipmentId): EquipmentId[] {
  if (items.includes(id)) {
    const rest = items.filter((i) => i !== id)
    const withIncludes = sanitizeEquipmentItems(rest)
    const hasBar = withIncludes.some((i) => BARBELLS.includes(i))
    return hasBar ? withIncludes : withIncludes.filter((i) => i !== "plates_olympic")
  }
  return sanitizeEquipmentItems([...items, id])
}

/**
 * The equipment checklist.
 *
 * Every machine and every cable station is its own row, because "machine" used to stand for
 * twelve machines, three cable stations and a bike, and a gym user was granted all of them. A
 * cable station also carries its pulley ratio here: the number on the stack is not the load at
 * the handle, and only the user knows which column they are standing at.
 */
export function EquipmentPicker({ items, setup, onChange }: {
  items: EquipmentId[]
  setup: EquipmentSetup
  onChange: (items: EquipmentId[], setup: EquipmentSetup) => void
}) {
  const { lang } = useTaz()
  const eq = equipFor(lang)

  const setItems = (next: EquipmentId[]) => onChange(next, setup)
  const setSetup = (patch: Partial<EquipmentSetup>) => onChange(items, { ...setup, ...patch })
  const toggle = (id: EquipmentId) => setItems(nextItems(items, id))
  const setRatio = (id: CableId, ratio: 1 | 2) =>
    setSetup({ cableRatio: { ...setup.cableRatio, [id]: ratio } })

  const barWeightDisplay = setup.unitSystem === "metric"
    ? String(setup.barWeightKg)
    : String(Math.round(setup.barWeightKg * 2.20462262 * 10) / 10)

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <p className="text-xs font-semibold text-muted-foreground mb-2">{eq.units}</p>
        <Segmented value={setup.unitSystem} onChange={(v) => setSetup({ unitSystem: v as "metric" | "imperial" })}
          options={[{ id: "metric", label: `${eq.unitKg} / kg` }, { id: "imperial", label: `${eq.unitLb} / lb` }]} />
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground text-pretty">{eq.yourEquipmentHint}</p>
      </Card>

      {EQUIPMENT_GROUPS.map((group) => {
        const groupItems = EQUIPMENT.filter((e) => e.group === (group.id as EquipmentGroup) && e.id !== "bodyweight")
        if (groupItems.length === 0) return null
        const tickedCables = groupItems.filter((e) => CABLE_IDS.includes(e.id as CableId) && items.includes(e.id))
        return (
          <Card key={group.id} className="p-4">
            <p className="text-sm font-bold">{group.label[lang]}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {groupItems.map((item) => {
                const on = items.includes(item.id)
                return (
                  <button key={item.id} aria-pressed={on} onClick={() => toggle(item.id)}
                    className={cx("tz-press rounded-full px-3.5 py-2 text-xs font-semibold text-start",
                      on ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
                    {item.label[lang]}
                  </button>
                )
              })}
            </div>

            {tickedCables.length > 0 && (
              <div className="mt-3 space-y-2">
                {tickedCables.map((cable) => (
                  <div key={cable.id} className="rounded-xl bg-background/40 border border-border/50 p-3">
                    <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
                      {eq.pulleyRatio} · {cable.label[lang]}
                    </p>
                    <Segmented value={String(setup.cableRatio[cable.id as CableId] ?? 2)}
                      onChange={(v) => setRatio(cable.id as CableId, v === "1" ? 1 : 2)}
                      options={[{ id: "1", label: "1:1" }, { id: "2", label: "2:1" }]} />
                  </div>
                ))}
              </div>
            )}

            {group.id === "free_weight" && items.includes("barbell_standard_1in") && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
                  {eq.barWeight} ({setup.unitSystem === "metric" ? eq.unitKg : eq.unitLb})
                </p>
                <TextInput inputMode="decimal" value={barWeightDisplay}
                  onChange={(ev) => {
                    const typed = parseFloat(ev.target.value.replace(/[^0-9.]/g, "")) || 0
                    const kg = setup.unitSystem === "metric" ? typed : typed / 2.20462262
                    setSetup({ barWeightKg: Math.min(30, Math.max(1, Math.round(kg * 10) / 10)) })
                  }}
                  className="py-2 text-xs" maxLength={5} />
              </div>
            )}
          </Card>
        )
      })}

      {items.length === 0 && (
        <p className="px-1 text-xs text-muted-foreground">{eq.nothingTicked}</p>
      )}
    </div>
  )
}

/** One line naming the equipment a movement needs, for the viewer and the library. */
export function EquipmentNeeds({ needs }: { needs: EquipmentId[] }) {
  const { lang } = useTaz()
  const eq = equipFor(lang)
  if (needs.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-semibold text-muted-foreground">{eq.needs}:</span>
      {needs.map((id) => (
        <span key={id} className="rounded-full bg-secondary/70 px-2 py-1 text-[10px] font-semibold text-muted-foreground">
          {equipmentLabel(id, lang)}
        </span>
      ))}
    </div>
  )
}
