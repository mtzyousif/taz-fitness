"use client"

import React, { useMemo, useState } from "react"
import { useTaz } from "@/contexts/taz-context"
import { BADGES, BADGE_MAP, type BadgeId } from "@/lib/taz/data"
import { LANGUAGES, langDir, extrasFor, type Lang } from "@/lib/taz/i18n"
import { Button, Card, Pill, SectionTitle, cx } from "@/components/taz/ui"
import Link from "next/link"
import { uiFor } from "@/lib/taz/strings"
import { Sheet } from "@/components/taz/feedback"
import {
  IconUser, IconGlobe, IconWallet, IconMedal, IconLock, IconCheck, IconCheckCircle,
  IconShield, IconFlame, IconBolt, IconTrophy, IconChevronRight, IconSparkle,
} from "@/components/taz/icons"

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
    dict, lang, setLang, progress, settings, mode,
    toggleWeb3, connectWallet, disconnectWallet, earnedBadges, mintedBadges, mintBadge, resetOnboarding,
  } = useTaz()
  const ui = uiFor(lang)
  const extras = extrasFor(lang)
  const [langOpen, setLangOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const username = useMemo(() => detectUsername(), [])
  const isPreview = mode === "preview"
  const displayName = isPreview ? ui.previewIdentity : (username ?? dict.pMember)
  const activeLang = LANGUAGES.find((l) => l.id === lang)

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
            <p className="text-xs text-muted-foreground flex items-center gap-1.5"><IconShield width={12} height={12} /> {isPreview ? ui.previewBadge : extras.signedInPi}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <MiniStat icon={<IconFlame width={15} height={15} />} label={dict.hStreak} value={progress.streak} />
          <MiniStat icon={<IconBolt width={15} height={15} />} label={dict.hTotalReps} value={progress.totalReps} />
          <MiniStat icon={<IconTrophy width={15} height={15} />} label={dict.hWorkouts} value={progress.totalWorkouts} />
        </div>
      </Card>

      {/* NFT badges */}
      <section className="mb-5">
        <SectionTitle action={<Pill tone={settings.web3Enabled ? "success" : "neutral"}>{settings.web3Enabled ? dict.pWeb3On : dict.pWeb3Off}</Pill>}>
          {dict.pBadges}
        </SectionTitle>
        {!settings.web3Enabled && (
          <p className="mb-3 text-xs text-muted-foreground text-pretty">{dict.pWeb3Desc}</p>
        )}
        <div className="grid grid-cols-3 gap-3">
          {BADGES.map((b) => {
            const earned = earnedBadges.has(b.id)
            const minted = mintedBadges.includes(b.id)
            const canMint = settings.web3Enabled && earned && !minted
            return (
              <BadgeTile key={b.id} id={b.id} earned={earned} minted={minted} canMint={canMint}
                onMint={() => mintBadge(b.id)} web3={settings.web3Enabled} />
            )
          })}
        </div>
      </section>

      {/* settings list */}
      <SectionTitle>{dict.pSettings}</SectionTitle>
      <Card className="mb-4 divide-y divide-border/60">
        <Row icon={<IconGlobe width={18} height={18} />} label={dict.pLanguage} value={activeLang ? activeLang.native : lang} onClick={() => setLangOpen(true)} />
        <Row icon={<IconWallet width={18} height={18} />} label={dict.pWeb3} value={settings.web3Enabled ? dict.pWeb3On : dict.pWeb3Off} onClick={() => setWalletOpen(true)} />
      </Card>

      {/* web3 card */}
      <Card gold className="p-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-accent-soft/50 text-accent grid place-items-center"><IconWallet width={20} height={20} /></div>
            <div>
              <p className="font-bold text-sm">{dict.pWeb3}</p>
              <p className="text-[11px] text-muted-foreground">{dict.pTestnet}</p>
            </div>
          </div>
          <Toggle on={settings.web3Enabled} onChange={(v) => toggleWeb3(v)} />
        </div>
        {settings.web3Enabled && (
          <div className="mt-3 tz-fade-in">
            {settings.walletAddress ? (
              <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground uppercase">{settings.walletKind}</p>
                  <p className="text-xs font-mono truncate">{shortAddr(settings.walletAddress)}</p>
                </div>
                <button onClick={disconnectWallet} className="text-xs font-semibold text-destructive shrink-0 ms-2">{dict.pDisconnect}</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="soft" onClick={() => connectWallet("metamask")}>{dict.pConnectMeta}</Button>
                <Button variant="soft" onClick={() => connectWallet("walletconnect")}>{dict.pConnectWc}</Button>
              </div>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground text-pretty">{dict.pWeb3Desc}</p>
          </div>
        )}
      </Card>

      {/* reset */}
      <Button full variant="ghost" onClick={resetOnboarding}>{dict.pResetOnboarding}</Button>

      {/* legal + safety */}
      <p className="mt-5 text-[11px] leading-relaxed text-muted-foreground text-pretty">{ui.medical}</p>
      <div className="mt-3 flex items-center justify-center gap-4 text-[11px] font-semibold">
        <Link href="/privacy" className="text-primary underline underline-offset-4">{ui.privacy}</Link>
        <Link href="/terms" className="text-primary underline underline-offset-4">{ui.terms}</Link>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">{dict.appName} · v1</p>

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

      {/* wallet sheet */}
      <Sheet open={walletOpen} onClose={() => setWalletOpen(false)} title={dict.pWeb3}>
        <div className="pt-2 space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-secondary/50 px-4 py-3.5">
            <span className="font-semibold text-sm">{dict.pWeb3}</span>
            <Toggle on={settings.web3Enabled} onChange={(v) => toggleWeb3(v)} />
          </div>
          <p className="text-xs text-muted-foreground text-pretty">{dict.pWeb3Desc}</p>
          {settings.web3Enabled && !settings.walletAddress && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="soft" onClick={() => { connectWallet("metamask"); setWalletOpen(false) }}>{dict.pConnectMeta}</Button>
              <Button variant="soft" onClick={() => { connectWallet("walletconnect"); setWalletOpen(false) }}>{dict.pConnectWc}</Button>
            </div>
          )}
        </div>
      </Sheet>
    </div>
  )
}

function shortAddr(a: string) { return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a }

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

function BadgeTile({ id, earned, minted, canMint, onMint, web3 }: {
  id: BadgeId; earned: boolean; minted: boolean; canMint: boolean; onMint: () => void; web3: boolean
}) {
  const { dict, lang } = useTaz()
  const b = BADGE_MAP[id]
  const [open, setOpen] = useState(false)
  const hue = b.hue
  return (
    <>
      <button onClick={() => setOpen(true)} className="tz-press">
        <div className={cx("relative rounded-2xl border p-3 aspect-square grid place-items-center overflow-hidden",
          earned ? "border-border-gold/50" : "border-border/60")}
          style={earned ? { background: `radial-gradient(120% 120% at 30% 0%, hsl(${hue} 60% 30% / 0.55), var(--card))` } : undefined}>
          <div className={cx("h-11 w-11 rounded-full grid place-items-center",
            earned ? "text-primary-foreground" : "text-muted-foreground bg-secondary/60")}
            style={earned ? { background: `hsl(${hue} 70% 45%)` } : undefined}>
            {earned ? <IconMedal width={24} height={24} /> : <IconLock width={20} height={20} />}
          </div>
          {minted && <div className="absolute top-1.5 end-1.5 text-success"><IconCheckCircle width={16} height={16} /></div>}
          <p className="mt-2 text-[10px] font-semibold text-center tz-clamp-2 leading-tight">{b.name[lang]}</p>
        </div>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)}>
        <div className="pt-1 flex flex-col items-center text-center">
          <div className={cx("h-20 w-20 rounded-2xl grid place-items-center mb-3", earned ? "text-primary-foreground tz-pop" : "text-muted-foreground bg-secondary/60")}
            style={earned ? { background: `hsl(${hue} 70% 45%)` } : undefined}>
            {earned ? <IconMedal width={40} height={40} /> : <IconLock width={34} height={34} />}
          </div>
          <p className="font-black text-lg">{b.name[lang]}</p>
          <p className="mt-1 text-sm text-muted-foreground">{b.criteria[lang]}</p>
          <div className="mt-3">
            {minted ? (
              <Pill tone="success"><IconCheckCircle width={13} height={13} /> {dict.pMinted}</Pill>
            ) : earned ? (
              <Pill tone="primary"><IconSparkle width={13} height={13} /> {dict.pBadgesEarned}</Pill>
            ) : (
              <Pill tone="neutral"><IconLock width={12} height={12} /> {dict.pLocked}</Pill>
            )}
          </div>
          <div className="mt-5 w-full">
            {canMint ? (
              <Button full onClick={() => { onMint(); setOpen(false) }}><IconSparkle width={18} height={18} /> {dict.pMint}</Button>
            ) : minted ? (
              <Button full variant="ghost" disabled>{dict.pMinted}</Button>
            ) : !web3 ? (
              <p className="text-xs text-muted-foreground text-pretty">{dict.pMintDisabled}</p>
            ) : (
              <p className="text-xs text-muted-foreground text-pretty">{dict.pLocked}</p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  )
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} role="switch" aria-checked={on}
      className={cx("relative h-7 w-12 rounded-full transition-colors tz-press", on ? "bg-success" : "bg-secondary")}>
      <span className={cx("absolute top-1 h-5 w-5 rounded-full bg-white transition-all", on ? "start-6" : "start-1")} />
    </button>
  )
}
