"use client"

import React from "react"
import { useTaz } from "@/contexts/taz-context"
import { cx } from "@/components/taz/ui"
import { IconHome, IconDumbbell, IconCoach, IconTrophy, IconUser } from "@/components/taz/icons"

export type TabId = "home" | "workouts" | "coach" | "community" | "profile"

export function BottomNav({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  const { dict } = useTaz()
  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: "home", label: dict.navHome, icon: <IconHome width={22} height={22} /> },
    { id: "workouts", label: dict.navWorkouts, icon: <IconDumbbell width={22} height={22} /> },
    { id: "coach", label: dict.navCoach, icon: <IconCoach width={22} height={22} /> },
    { id: "community", label: dict.navCommunity, icon: <IconTrophy width={22} height={22} /> },
    { id: "profile", label: dict.navProfile, icon: <IconUser width={22} height={22} /> },
  ]
  return (
    <nav className="tz-bottom-nav fixed bottom-0 inset-x-0 z-40 border-t border-border/60 bg-background/90 backdrop-blur-lg tz-safe-bottom">
      <div className="mx-auto max-w-md flex items-stretch">
        {tabs.map((t) => {
          const on = active === t.id
          return (
            <button key={t.id} onClick={() => onChange(t.id)} aria-label={t.label} aria-current={on}
              className="tz-press flex-1 flex flex-col items-center gap-1 py-2.5">
              <span className={cx("transition-colors", on ? "text-primary" : "text-muted-foreground")}>{t.icon}</span>
              <span className={cx("text-[10px] font-semibold transition-colors", on ? "text-primary" : "text-muted-foreground")}>{t.label}</span>
              <span className={cx("h-1 w-6 rounded-full transition-colors", on ? "bg-primary" : "bg-transparent")} />
            </button>
          )
        })}
      </div>
    </nav>
  )
}
