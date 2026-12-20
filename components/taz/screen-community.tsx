"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import {
  CHALLENGE_TEMPLATES, CHALLENGE_TPL_MAP, RIVALS, type ChallengeState,
} from "@/lib/taz/data"
import { Button, Card, Pill, SectionTitle, TextInput, Field, cx, Stepper, EmptyState } from "@/components/taz/ui"
import { Sheet } from "@/components/taz/feedback"
import {
  IconTrophy, IconPlus, IconUsers, IconMedal, IconCheck, IconBolt, IconChevronRight, IconClose,
} from "@/components/taz/icons"

export function CommunityScreen() {
  const { dict, lang, challenges, joinTemplate, leaveChallenge, createChallenge, pushToast } = useTaz()
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState("")
  const [duration, setDuration] = useState(30)
  const [goalReps, setGoalReps] = useState(1000)

  const joinedIds = new Set(challenges.map((c) => c.id))
  const available = CHALLENGE_TEMPLATES.filter((t) => !joinedIds.has(t.id))

  const submitCreate = () => {
    createChallenge(name || dict.cmChallengeName, duration, goalReps)
    setName(""); setDuration(30); setGoalReps(1000); setCreateOpen(false)
    pushToast(dict.cmCreated, "success")
  }

  return (
    <div className="px-4 pb-28 pt-3">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight">{dict.cmTitle}</h1>
          <p className="text-sm text-muted-foreground">{dict.cmSubtitle}</p>
        </div>
        <button onClick={() => setCreateOpen(true)} aria-label={dict.cmCreate}
          className="tz-press h-11 w-11 rounded-full bg-primary text-primary-foreground grid place-items-center">
          <IconPlus width={22} height={22} />
        </button>
      </header>

      <SectionTitle>{dict.cmActive}</SectionTitle>
      {challenges.length === 0 ? (
        <Card className="mb-6">
          <EmptyState icon={<IconTrophy width={40} height={40} />} title={dict.cmActive} text={dict.cmSubtitle}
            action={<Button onClick={() => setCreateOpen(true)}><IconPlus width={16} height={16} /> {dict.cmCreate}</Button>} />
        </Card>
      ) : (
        <div className="space-y-3 mb-6">
          {challenges.map((c) => (
            <ChallengeCard key={c.id} state={c} onLeave={() => leaveChallenge(c.id)} />
          ))}
        </div>
      )}

      {available.length > 0 && (
        <>
          <SectionTitle>{dict.cmBrowse}</SectionTitle>
          <div className="space-y-3">
            {available.map((t) => (
              <Card key={t.id} className="p-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-accent-soft/40 text-accent grid place-items-center shrink-0">
                    <IconTrophy width={22} height={22} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm tz-clamp-1">{t.name[lang]}</p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{t.durationDays} {dict.hDays}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1"><IconUsers width={11} height={11} /> {t.baseParticipants}</span>
                      <span>·</span>
                      <span>{t.goalReps} {dict.wReps}</span>
                    </div>
                  </div>
                  <Button variant="soft" onClick={() => joinTemplate(t.id)}>{dict.cmJoin}</Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title={dict.cmCreateTitle}>
        <div className="space-y-4 pt-2">
          <Field label={dict.cmChallengeName}>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder={dict.cmChallengeName} maxLength={48} />
          </Field>
          <Field label={dict.cmDuration}>
            <div className="flex gap-2">
              {[7, 14, 30].map((d) => (
                <button key={d} onClick={() => setDuration(d)}
                  className={cx("tz-press flex-1 rounded-xl py-3 text-sm font-semibold",
                    duration === d ? "bg-primary text-primary-foreground" : "bg-secondary/70 text-muted-foreground")}>
                  {d} {dict.hDays}
                </button>
              ))}
            </div>
          </Field>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-muted-foreground">{dict.cmGoal}</span>
            <Stepper value={goalReps} onChange={setGoalReps} min={50} max={100000} step={50} />
          </div>
          <Button full onClick={submitCreate}><IconCheck width={18} height={18} /> {dict.cmCreate}</Button>
        </div>
      </Sheet>
    </div>
  )
}

function ChallengeCard({ state, onLeave }: { state: ChallengeState; onLeave: () => void }) {
  const { dict, lang, logChallengeProgress, pushToast } = useTaz()
  const [open, setOpen] = useState(false)

  const tpl = state.custom ? null : CHALLENGE_TPL_MAP[state.id]
  const name = state.custom ? (state.name ?? dict.cmChallengeName) : tpl?.name[lang] ?? state.id
  const goal = state.custom ? (state.goalReps ?? 1000) : tpl?.goalReps ?? 1000
  const days = state.custom ? (state.durationDays ?? 30) : tpl?.durationDays ?? 30
  const base = state.custom ? 120 : tpl?.baseParticipants ?? 200
  const pct = Math.min(1, state.progressReps / goal)

  const board = useMemo(() => {
    const rivals = RIVALS.map((r) => ({ name: r.name, reps: Math.round(goal * r.base), me: false }))
    const me = { name: dict.cmYou, reps: state.progressReps, me: true }
    return [...rivals, me].sort((a, b) => b.reps - a.reps)
  }, [goal, state.progressReps, dict.cmYou])

  const myRank = board.findIndex((b) => b.me) + 1

  return (
    <Card gold className="p-4">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-primary-soft/40 text-primary grid place-items-center shrink-0">
          <IconTrophy width={22} height={22} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm tz-clamp-1">{name}</p>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>{days} {dict.hDays}</span><span>·</span>
            <span className="inline-flex items-center gap-1"><IconUsers width={11} height={11} /> {base}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1"><IconMedal width={11} height={11} /> #{myRank}</span>
          </div>
        </div>
        <button onClick={onLeave} aria-label={dict.cmLeave} className="tz-press h-8 w-8 rounded-full bg-secondary/70 grid place-items-center text-muted-foreground">
          <IconClose width={16} height={16} />
        </button>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className="text-muted-foreground">{state.progressReps} / {goal} {dict.wReps}</span>
          <span className="font-bold text-primary tz-nums">{Math.round(pct * 100)}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${pct * 100}%` }} />
        </div>
      </div>

      <button onClick={() => setOpen((o) => !o)} className="tz-press mt-3 w-full flex items-center justify-between text-xs font-semibold text-accent">
        <span>{dict.cmLeaderboard}</span>
        <IconChevronRight width={16} height={16} className={cx("transition-transform", open && "rotate-90")} />
      </button>

      {open && (
        <div className="mt-2 space-y-1.5 tz-fade-in">
          {board.slice(0, 6).map((row, i) => (
            <div key={row.name + i} className={cx("flex items-center gap-2.5 rounded-lg px-2.5 py-2",
              row.me ? "bg-primary-soft/30 border border-border-gold/40" : "bg-secondary/40")}>
              <span className={cx("w-5 text-center text-xs font-black tz-nums", i === 0 ? "text-primary" : "text-muted-foreground")}>{i + 1}</span>
              <span className={cx("flex-1 text-sm truncate", row.me && "font-bold text-primary")}>{row.name}</span>
              <span className="text-xs font-semibold tz-nums text-muted-foreground">{row.reps}</span>
            </div>
          ))}
          <button onClick={() => { logChallengeProgress(state.id, 25); pushToast(dict.cmProgress, "success") }}
            className="tz-press mt-1 w-full rounded-xl bg-accent-soft/40 text-accent py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
            <IconBolt width={14} height={14} /> {dict.cmLogProgress}
          </button>
        </div>
      )}
    </Card>
  )
}
