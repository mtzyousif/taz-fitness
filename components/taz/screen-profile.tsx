"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import { useTaz } from "@/contexts/taz-context"
import {
  BADGES, BADGE_MAP, REGIONS, regionLabel, type BadgeId, type RegionId, type Severity,
} from "@/lib/taz/data"
import { LANGUAGES, langDir, extrasFor, type Lang } from "@/lib/taz/i18n"
import { uiFor } from "@/lib/taz/strings"
import { equipmentLabel } from "@/lib/taz/equipment"
import { equipFor } from "@/lib/taz/equipment-strings"
import { EquipmentPicker } from "@/components/taz/equipment-picker"
import { Button, Card, Pill, SectionTitle, cx } from "@/components/taz/ui"
import { ShapePicker } from "@/components/taz/shape-picker"
import { LoadSetupSheet } from "@/components/taz/load-tool"
import { WeightSheet } from "@/components/taz/weight-log"
import { loadStringsFor } from "@/lib/taz/load-strings"
import { Sheet } from "@/components/taz/feedback"
import {
  IconUser, IconGlobe, IconMedal, IconLock, IconCheck, IconCheckCircle,
  IconShield, IconFlame, IconBolt, IconTrophy, IconChevronRight, IconHeart, IconClose, IconPlus, IconDumbbell,
} from "@/components/taz/icons"

const SEVERITIES: Severity[] = ["mild", "moderate", "severe"]

function detectUsername(): string | null {
  if (typeof window === "undefined") return null
  try {
    const pi = (window as unknown as { Pi?: { currentUser?: { username?: string } } }).Pi
    const u = pi?.currentUser?.username
    return typeof u === "string" && u.trim() ? u.trim().slice(0, 24) : null
  } catch { return null }
}

export function ProfileScreen() {
  const {
    dict, lang, setLang, progress, streak, profile, mode,
    addInjury, setInjurySeverity, removeInjury, earnedBadges, resetOnboarding, updateProfile,
    equipmentItems, equipmentSetup, updateEquipment,
  } = useTaz()
  const eq = equipFor(lang)
  const ui = uiFor(lang)
  const ls = loadStringsFor(lang)
  const extras = extrasFor(lang)
  const [langOpen, setLangOpen] = useState(false)
  const [equipOpen, setEquipOpen] = useState(false)
  const [injuryOpen, setInjuryOpen] = useState(false)
  const [shapeOpen, setShapeOpen] = useState(false)
  const [numbersOpen, setNumbersOpen] = useState(false)
  const [weightOpen, setWeightOpen] = useState(false)
  const [newRegion, setNewRegion] = useState<RegionId | null>(null)
  const [newSeverity, setNewSeverity] = useState<Severity>("moderate")
  const username = useMemo(() => detectUsername(), [])
  const isPreview = mode === "preview"
  // A local install is the real app on this device: there is no Pi session to claim, and
  // no preview label either.
  const isLocal = mode === "local"
  const displayName = isPreview ? ui.previewIdentity : (username ?? dict.pMember)
  const activeLang = LANGUAGES.find((l) => l.id === lang)

  const saveInjury = () => {
    if (!newRegion) return
    addInjury(newRegion, newSeverity)
    setInjuryOpen(false)
    setNewRegion(null)
    setNewSeverity("moderate")
  }

  return (
    <div className="px-4 pb-28 pt-3">
      <header className="mb-4">
        <h1 className="text-2xl font-black tracking-tight">{dict.pTitle}</h1>
      </header>

      {/* identity */}
      <Card gold className="tz-hero-grad p-5 mb-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-primary/20 border border-border-gold/50 grid place-items-center text-primary">
            <IconUser width={32} height={32} />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-black truncate">{displayName}</p>
            {!isLocal && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <IconShield width={12} height={12} /> {isPreview ? ui.previewBadge : extras.signedInPi}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <MiniStat icon={<IconFlame width={15} height={15} />} label={dict.hStreak} value={streak} />
          <MiniStat icon={<IconBolt width={15} height={15} />} label={dict.hTotalReps} value={progress.totalReps} />
          <MiniStat icon={<IconTrophy width={15} height={15} />} label={dict.hWorkouts} value={progress.totalWorkouts} />
        </div>
      </Card>

      {/* injuries */}
      <SectionTitle action={
        <button onClick={() => setInjuryOpen(true)} className="tz-press text-xs font-semibold text-accent inline-flex items-center gap-1">
          <IconPlus width={14} height={14} /> {ui.addInjury}
        </button>
      }>{ui.injuriesTitle}</SectionTitle>
      <p className="mb-3 text-[11px] text-muted-foreground text-pretty">{ui.injuriesBody}</p>
      {profile.injuries.length === 0 ? (
        <Card className="p-4 mb-5"><p className="text-sm text-muted-foreground">{ui.noInjuries}</p></Card>
      ) : (
        <div className="space-y-2 mb-5">
          {profile.injuries.map((inj) => (
            <Card key={inj.region} className="p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm inline-flex items-center gap-1.5">
                  <IconHeart width={14} height={14} className="text-destructive" />
                  {regionLabel(inj.region, dict)}
                </span>
                <button onClick={() => removeInjury(inj.region)} aria-label={extras.remove}
                  className="tz-press h-7 w-7 rounded-full bg-secondary/70 grid place-items-center text-muted-foreground">
                  <IconClose width={14} height={14} />
                </button>
              </div>
              <div className="mt-2 flex gap-1.5">
                {SEVERITIES.map((s) => (
                  <button key={s} onClick={() => setInjurySeverity(inj.region, s)}
                    className={cx("flex-1 rounded-lg py-1.5 text-[11px] font-semibold",
                      inj.severity === s ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
                    {s === "mild" ? dict.obMild : s === "moderate" ? dict.obModerate : dict.obSevere}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* body shape: editable, never shown back as a label */}
      <SectionTitle>{ui.shapeTitle}</SectionTitle>
      <Card className="p-4 mb-5">
        <p className="text-[11px] leading-relaxed text-muted-foreground text-pretty">{ui.shapeBody}</p>
        <button
          onClick={() => setShapeOpen(true)}
          className="tz-press mt-3 rounded-xl border border-border/60 bg-secondary/50 px-3 py-2 text-xs font-semibold"
        >
          {ui.shapeChange}
        </button>
      </Card>

      {/* your numbers: the load model's inputs, editable, never shown back as a label */}
      <SectionTitle>{ls.profileRow}</SectionTitle>
      <Card className="p-4 mb-5">
        <p className="text-[11px] leading-relaxed text-muted-foreground text-pretty">{ls.profileRowHint}</p>
        <button
          onClick={() => setNumbersOpen(true)}
          className="tz-press mt-3 rounded-xl border border-border/60 bg-secondary/50 px-3 py-2 text-xs font-semibold"
        >
          {ls.setupTitle}
        </button>
      </Card>

      <LoadSetupSheet open={numbersOpen} onClose={() => setNumbersOpen(false)} />

      {/* the weight log: entries are the record, the plan reads the latest one */}
      <SectionTitle>{ls.weightTitle}</SectionTitle>
      <Card className="p-4 mb-5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] leading-relaxed text-muted-foreground text-pretty">{ls.weightBody}</p>
          <span className="ms-3 shrink-0 text-lg font-black">
            <span className="tz-nums" dir="ltr">{profile.weight}</span> {loadStringsFor(lang).unitKg}
          </span>
        </div>
        <button
          onClick={() => setWeightOpen(true)}
          className="tz-press mt-3 rounded-xl border border-border/60 bg-secondary/50 px-3 py-2 text-xs font-semibold"
        >
          {ls.profileWeightRow}
        </button>
      </Card>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} />

      {/* achievements */}
      <section className="mb-5">
        <SectionTitle action={<Pill tone="neutral">{earnedBadges.size}/{BADGES.length}</Pill>}>
          {ui.achievements}
        </SectionTitle>
        <div className="grid grid-cols-3 gap-3">
          {BADGES.map((b) => (
            <AchievementTile key={b.id} id={b.id} earned={earnedBadges.has(b.id)} />
          ))}
        </div>
      </section>

      {/* equipment: the one place a machine or a cable station can be added or removed after
          onboarding, and where the review notice sends a migrated profile */}
      <SectionTitle action={<Pill tone="neutral">{equipmentItems.length}</Pill>}>{eq.yourEquipment}</SectionTitle>
      <Card className="mb-5 p-4">
        <p className="text-[11px] leading-relaxed text-muted-foreground text-pretty">{eq.yourEquipmentHint}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {equipmentItems.length === 0
            ? <span className="text-[11px] text-muted-foreground">{eq.nothingTicked}</span>
            : equipmentItems.slice(0, 6).map((id) => (
              <Pill key={id} tone="accent">{equipmentLabel(id, lang)}</Pill>
            ))}
          {equipmentItems.length > 6 ? <Pill tone="neutral">+{equipmentItems.length - 6}</Pill> : null}
        </div>
        <div className="mt-3">
          <Button onClick={() => setEquipOpen(true)}><IconDumbbell width={16} height={16} /> {eq.review}</Button>
        </div>
      </Card>

      {/* settings */}
      <SectionTitle>{dict.pSettings}</SectionTitle>
      <Card className="mb-4 divide-y divide-border/60">
        <Row icon={<IconGlobe width={18} height={18} />} label={dict.pLanguage} value={activeLang ? activeLang.native : lang} onClick={() => setLangOpen(true)} />
      </Card>

      <Button full variant="ghost" onClick={resetOnboarding}>{dict.pResetOnboarding}</Button>

      {/* legal + safety */}
      <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground text-pretty">{ui.medical}</p>
      <div className="mt-3 flex items-center justify-center gap-4 text-[11px] font-semibold">
        <Link href="/privacy" className="text-primary underline underline-offset-4">{ui.privacy}</Link>
        <Link href="/terms" className="text-primary underline underline-offset-4">{ui.terms}</Link>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">{dict.appName} · v1</p>

      <Sheet open={equipOpen} onClose={() => setEquipOpen(false)} title={eq.pickTitle}>
        <div className="px-4 pb-10 pt-2">
          <p className="mb-3 text-xs text-muted-foreground text-pretty">{eq.pickBody}</p>
          <EquipmentPicker items={equipmentItems} setup={equipmentSetup}
            onChange={(next, nextSetup) => updateEquipment(next, nextSetup)} />
        </div>
      </Sheet>

      {/* language sheet */}
      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={dict.pLanguage}>
        <div className="space-y-1.5 pt-2">
          {LANGUAGES.map((l) => (
            <button key={l.id} onClick={() => { setLang(l.id); setLangOpen(false) }}
              dir={langDir(l.id)}
              className={cx("tz-press w-full flex items-center justify-between rounded-xl px-4 py-3.5",
                lang === l.id ? "bg-primary-soft/30 border border-border-gold/40" : "bg-secondary/40")}>
              <span className="flex items-center gap-3">
                <span className="text-xl" aria-hidden>{l.flag}</span>
                <span className={cx("font-semibold", lang === l.id && "text-primary")}>{l.native}</span>
              </span>
              {lang === l.id ? <IconCheck width={18} height={18} className="text-primary" /> : null}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={shapeOpen} onClose={() => setShapeOpen(false)} title={ui.shapeTitle}>
        <div className="p-4">
          <ShapePicker
            value={profile.bodyShape}
            onChange={(v) => { updateProfile({ bodyShape: v }); setShapeOpen(false) }}
            lang={lang}
            heading={false}
          />
        </div>
      </Sheet>

      {/* add injury sheet */}
      <Sheet open={injuryOpen} onClose={() => setInjuryOpen(false)} title={ui.addInjury}>
        <div className="pt-2 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {REGIONS.map((r) => (
              <button key={r.id} onClick={() => setNewRegion(r.id)}
                className={cx("tz-press rounded-xl px-3 py-2.5 text-xs font-semibold",
                  newRegion === r.id ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground")}>
                {regionLabel(r.id, dict)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {SEVERITIES.map((s) => (
              <button key={s} onClick={() => setNewSeverity(s)}
                className={cx("tz-press flex-1 rounded-xl py-2.5 text-xs font-semibold",
                  newSeverity === s ? "bg-accent text-accent-foreground" : "bg-secondary/60 text-muted-foreground")}>
                {s === "mild" ? dict.obMild : s === "moderate" ? dict.obModerate : dict.obSevere}
              </button>
            ))}
          </div>
          <Button full onClick={saveInjury} disabled={!newRegion}>
            <IconCheck width={18} height={18} /> {dict.save}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl bg-background/40 border border-border/50 p-2.5 text-center">
      <div className="mb-1 grid place-items-center text-primary">{icon}</div>
      <p className="text-lg font-black tz-nums leading-none">{value}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5 tz-clamp-1">{label}</p>
    </div>
  )
}

function Row({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tz-press w-full flex items-center gap-3 px-4 py-3.5 text-start">
      <div className="h-9 w-9 rounded-xl bg-secondary/70 grid place-items-center text-foreground">{icon}</div>
      <span className="flex-1 font-semibold text-sm">{label}</span>
      {value ? <span className="text-xs text-muted-foreground">{value}</span> : null}
      <IconChevronRight width={18} height={18} className="text-muted-foreground rtl:rotate-180" />
    </button>
  )
}

function AchievementTile({ id, earned }: { id: BadgeId; earned: boolean }) {
  const { dict, lang } = useTaz()
  const ui = uiFor(lang)
  const b = BADGE_MAP[id]
  const hue = b.hue
  return (
    <div className={cx("relative rounded-2xl border p-3 aspect-square grid place-items-center overflow-hidden",
      earned ? "border-border-gold/50" : "border-border/60")}
      style={earned ? { background: `radial-gradient(120% 120% at 30% 0%, hsl(${hue} 60% 30% / 0.55), var(--card))` } : undefined}>
      <div className={cx("h-11 w-11 rounded-full grid place-items-center",
        earned ? "text-primary-foreground" : "text-muted-foreground bg-secondary/60")}
        style={earned ? { background: `hsl(${hue} 70% 45%)` } : undefined}>
        {earned ? <IconMedal width={24} height={24} /> : <IconLock width={20} height={20} />}
      </div>
      <p className="mt-2 text-[10px] font-semibold text-center tz-clamp-2 leading-tight">{b.name[lang]}</p>
      <p className="mt-0.5 text-[9px] text-center text-muted-foreground tz-clamp-2 leading-tight">
        {earned ? ui.earned : b.criteria[lang]}
      </p>
    </div>
  )
}
