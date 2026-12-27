"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  exName, regionLabel, difficultyLabel, exercisesForEquipment, missingEquipment, adaptExercise, bodyViewFor,
  EXERCISES, type Exercise, type RegionId,
} from "@/lib/taz/data"
import { equipmentLabel } from "@/lib/taz/equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import { extrasFor } from "@/lib/taz/i18n"
import { uiFor } from "@/lib/taz/strings"
import { BodyFigure } from "@/components/taz/body-figure"
import { ExerciseViewer } from "@/components/taz/exercise-viewer"
import { EquipmentPicker } from "@/components/taz/equipment-picker"
import { ExclusionLog } from "@/components/taz/equipment-exclusions"
import { exclusionReport, exclusionsForRegions } from "@/lib/taz/equipment-exclusions"
import { Button, Card, Pill, Segmented, SectionTitle, cx } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import { IconChevronRight, IconCheckCircle, IconBolt, IconFlame, IconLock } from "@/components/taz/icons"

const REGION_FILTERS: Array<RegionId | "all"> = ["all", "chest", "back", "arms", "core", "quads", "hamstrings", "glutes"]

type Scope = "mine" | "all"

export function WorkoutsScreen() {
  const {
    dict, lang, profile, equipmentItems, equipmentSetup, updateEquipment,
    isCompletedToday, planToday, setsFor, repsFor, unitFor, isFinisher, program,
  } = useTaz()
  const ex = extrasFor(lang)
  const ui = uiFor(lang)
  const eq = equipFor(lang)
  const [scope, setScope] = useState<Scope>("mine")
  const [region, setRegion] = useState<RegionId | "all">("all")
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [open, setOpen] = useState(false)
  const [editKit, setEditKit] = useState(false)

  const today = planToday.exercises

  // "My equipment" is the default list and it is filtered by what the user ticked - a home user
  // with only a band no longer sees barbell and machine work. "All exercises" still lets them
  // browse, and marks what they would need for the rest.
  const list = useMemo(() => {
    const pool = scope === "mine" ? exercisesForEquipment(equipmentItems) : EXERCISES
    const filtered = region === "all" ? pool : pool.filter((e) => e.regions.includes(region))
    return filtered.filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i)
  }, [scope, region, equipmentItems])

  // what the kit rules out, and how much of it bears on the day being trained now
  const exclusions = useMemo(() => exclusionReport(equipmentItems), [equipmentItems])
  const todayFocus = useMemo(
    () => program?.days.find((d) => d.weekday === new Date().getDay())?.focus ?? [],
    [program],
  )
  const todayExcluded = useMemo(
    () => exclusionsForRegions(exclusions, todayFocus).length,
    [exclusions, todayFocus],
  )

  const openEx = (e: Exercise) => { setSelected(e); setOpen(true) }

  return (
    <div className="px-4 pb-28 pt-3">
      <header className="mb-4">
        <h1 className="text-2xl font-black tracking-tight">{dict.wHub}</h1>
        <p className="text-sm text-muted-foreground">{dict.wHubBody}</p>
      </header>

      <div className="mb-4">
        <Segmented value={scope} onChange={(v) => setScope(v as Scope)}
          options={[{ id: "mine", label: eq.myKit }, { id: "all", label: eq.allExercises }]} />
      </div>

      <ExclusionLog report={exclusions} todayCount={todayExcluded} onEdit={() => setEditKit(true)} />

      {profile.equipmentReviewNeeded && (
        <Card gold className="p-4 mb-4">
          <p className="text-sm font-semibold">{eq.reviewNeeded}</p>
          <div className="mt-3">
            <Button onClick={() => setEditKit(true)}><IconBolt width={16} height={16} /> {eq.review}</Button>
          </div>
        </Card>
      )}

      {today.length > 0 && (
        <section className="mb-5">
          <SectionTitle action={<Pill tone="primary"><IconFlame width={12} height={12} /> {today.length}</Pill>}>{dict.hTodayPlan}</SectionTitle>
          <div className="flex gap-3 overflow-x-auto tz-no-scrollbar -mx-4 px-4 pb-1">
            {today.map((e) => {
              const done = isCompletedToday(e.id)
              return (
                <button key={e.id} onClick={() => openEx(e)} className="tz-press shrink-0 w-36 text-left">
                  <Card gold className="overflow-hidden">
                    <div className="h-28 tz-hero-grad grid place-items-center relative">
                      <div className="h-full max-w-[76px] py-2"><BodyFigure view={bodyViewFor(e)} heat={e.heat} muscles={e.muscles} /></div>
                      {done && <div className="absolute top-1.5 right-1.5 text-success"><IconCheckCircle width={18} height={18} /></div>}
                    </div>
                    <div className="p-2.5">
                      <p className="font-semibold text-sm tz-clamp-1">
                        {isFinisher(e) && <span className="text-accent">{ui.finisher} · </span>}
                        {exName(e, lang)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {setsFor(e)}×{repsFor(e)}{unitFor(e) === "seconds" ? "s" : ""}
                      </p>
                    </div>
                  </Card>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <div className="mb-3 flex gap-2 overflow-x-auto tz-no-scrollbar -mx-4 px-4">
        {REGION_FILTERS.map((r) => (
          <button key={r} onClick={() => setRegion(r)}
            className={cx("tz-press shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold",
              region === r ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
            {r === "all" ? ex.all : regionLabel(r, dict)}
          </button>
        ))}
      </div>

      <SectionTitle>{scope === "mine" ? eq.myKit : eq.allExercises} <span className="text-muted-foreground font-medium">({list.length})</span></SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {list.map((e) => (
          <ExerciseCard key={e.id} exercise={e} onClick={() => openEx(e)} done={isCompletedToday(e.id)} />
        ))}
      </div>

      <ExerciseViewer exercise={selected} open={open} onClose={() => setOpen(false)} />

      <Sheet open={editKit} onClose={() => setEditKit(false)} title={eq.pickTitle}>
        <div className="px-4 pb-10 pt-2">
          <p className="mb-3 text-xs text-muted-foreground text-pretty">{eq.pickBody}</p>
          <EquipmentPicker items={equipmentItems} setup={equipmentSetup}
            onChange={(next, nextSetup) => updateEquipment(next, nextSetup)} />
        </div>
      </Sheet>
    </div>
  )
}

function ExerciseCard({ exercise, onClick, done }: {
  exercise: Exercise; onClick: () => void; done: boolean
}) {
  const { dict, lang, profile, equipmentItems } = useTaz()
  const eq = equipFor(lang)
  const adapted = adaptExercise(exercise, profile).adapted
  const missing = missingEquipment(exercise, equipmentItems)
  return (
    <button onClick={onClick} className="tz-press text-left">
      <Card className="overflow-hidden h-full">
        <div className="h-32 tz-hero-grad grid place-items-center relative">
          <div className="h-full max-w-[84px] py-2"><BodyFigure view={bodyViewFor(exercise)} heat={exercise.heat} muscles={exercise.muscles} /></div>
          {done && <div className="absolute top-2 right-2 text-success"><IconCheckCircle width={18} height={18} /></div>}
          {adapted && <div className="absolute top-2 left-2"><Pill tone="warning"><IconBolt width={10} height={10} /></Pill></div>}
        </div>
        <div className="p-3">
          <p className="font-semibold text-sm tz-clamp-1">{exName(exercise, lang)}</p>
          {missing.length > 0 ? (
            <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
              <IconLock width={10} height={10} /> {eq.needs}: {missing.map((m) => equipmentLabel(m, lang)).join(", ")}
            </p>
          ) : null}
          <div className="mt-1 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">{difficultyLabel(exercise.difficulty, dict)}</span>
            <IconChevronRight width={15} height={15} className="text-muted-foreground" />
          </div>
        </div>
      </Card>
    </button>
  )
}
