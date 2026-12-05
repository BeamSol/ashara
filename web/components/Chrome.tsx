"use client";
// Shared chrome: top bar, hero, footer, bottom tab bar, staff sidebar, quick exit, language and theme.
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LANGS, langName, useT, type Lang } from "@/lib/i18n";
import { quickExit } from "@/lib/ashara";
import { useTheme } from "@/lib/theme";

const NAV: { href: string; key: string; tab: string; icon: IconName }[] = [
  { href: "/report", key: "nav_report", tab: "tab_report", icon: "flag" },
  { href: "/status", key: "nav_status", tab: "tab_check", icon: "search" },
  { href: "/shield", key: "nav_shield", tab: "tab_protect", icon: "fingerprint" },
];

export function QuickExit({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <button type="button" onClick={quickExit}
      className="quick-exit inline-flex h-9 flex-none cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-madder/35 bg-paper px-3.5 text-[13px] font-semibold text-madder transition-colors hover:border-madder hover:bg-madder-soft">
      {label ?? t("quick_exit")}
    </button>
  );
}

export function ThemeToggle({ withLabel = false, english = false }: { withLabel?: boolean; english?: boolean }) {
  const { t } = useT();
  const { dark, toggle } = useTheme();
  const label = english ? (dark ? "Light mode" : "Dark mode") : t(dark ? "theme_light" : "theme_dark");
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label}
      className={`inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-paper text-ink-2 transition-colors hover:border-ink-3 hover:text-ink ${withLabel ? "w-9 text-[13px] font-semibold lg:w-auto lg:px-3" : "w-9"}`}>
      <Icon name={dark ? "sun" : "moon"} className="size-[17px]" stroke={1.8} />{withLabel && <span className="hidden lg:inline">{label}</span>}
    </button>
  );
}

function LangPicker() {
  const { lang, setLang, t } = useT();
  return (
    <label className="relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-paper px-3 text-[13px] font-semibold text-ink-2 transition-colors hover:border-ink-3 hover:text-ink focus-within:outline-2 focus-within:outline-brand">
      <Icon name="globe" className="size-[17px]" />
      <span className="hidden min-[480px]:inline">{langName(lang)}</span>
      <select aria-label={t("language")} value={lang} onChange={(e) => setLang(e.target.value as Lang)}
        className="absolute inset-0 cursor-pointer opacity-0">
        {LANGS.map((l) => <option key={l} value={l} lang={l}>{langName(l)}</option>)}
      </select>
    </label>
  );
}

/** The brand: a raspberry-to-lilac tile with a fingerprint (አሻራ) and the word Ashara. */
export function Brand({ sub }: { sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-[10px] bg-[linear-gradient(135deg,var(--brand),var(--lilac))] text-white shadow-lift">
        <Icon name="fingerprint" className="size-[19px]" stroke={1.9} />
      </span>
      <span className="text-[17px] font-semibold tracking-[-0.01em] text-ink">Ashara</span>
      {sub && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">{sub}</span>}
    </span>
  );
}

export function Header({ current, sub, nav = true, wide = false, home = "/" }:
  { current?: string; sub?: string; nav?: boolean; wide?: boolean; home?: string }) {
  const { t } = useT();
  return (
    <header className="glass sticky top-0 z-40 border-b border-line">
      <div className={`mx-auto flex h-15 items-center gap-2 ${wide ? "px-4 md:px-6" : "max-w-6xl px-4 md:px-6"}`}>
        <Link href={home} className="mr-auto no-underline"><Brand sub={sub} /></Link>
        {nav && (
          <nav aria-label="Ashara" className="mr-2 hidden items-center gap-0.5 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
                className="rounded-full px-3 py-1.5 text-[13.5px] font-semibold text-ink-2 no-underline transition-colors hover:bg-ink-soft hover:text-ink aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand">
                {t(n.key)}
              </Link>
            ))}
          </nav>
        )}
        {nav && <LangPicker />}
        <ThemeToggle />
        <QuickExit />
      </div>
    </header>
  );
}

export function TabBar({ current }: { current: string }) {
  const { t } = useT();
  const items = [{ href: "/", tab: "nav_home", icon: "home" as IconName }, ...NAV];
  return (
    <nav aria-label="Ashara" className="glass fixed inset-x-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-40 grid grid-cols-4 gap-1 rounded-[20px] border border-line p-1 shadow-bar md:hidden">
      {items.map((n) => (
        <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
          className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11.5px] font-semibold text-ink-3 no-underline aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand">
          <Icon name={n.icon} className="size-5" stroke={1.8} />{t(n.tab)}
        </Link>
      ))}
    </nav>
  );
}

export function Footer() {
  const { t } = useT();
  return (
    <footer className="mt-12 border-t border-line bg-paper pb-28 md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[1.4fr_1fr_1fr] md:px-6">
        <div>
          <Brand />
          <p className="mt-3 max-w-[38ch] text-[13.5px] text-ink-2">{t("shield_intro")}</p>
        </div>
        <ul className="space-y-2 text-[13.5px]">
          {NAV.map((n) => <li key={n.href}><Link href={n.href} className="font-semibold text-ink-2 no-underline hover:text-brand">{t(n.key)}</Link></li>)}
          <li><Link href="/shield/alerts" className="font-semibold text-ink-2 no-underline hover:text-brand">{t("alerts_title")}</Link></li>
          <li><Link href="/demo" className="inline-flex items-center gap-1.5 font-semibold text-ink-2 no-underline hover:text-brand"><Icon name="key" className="size-4" />Tester hub</Link></li>
        </ul>
        <div className="space-y-3 text-[13px] text-ink-2">
          <p className="flex items-start gap-2"><Icon name="lock" className="mt-0.5 size-4 text-brand" />{t("footer_exit")}</p>
          <p className="flex items-start gap-2"><Icon name="eye" className="mt-0.5 size-4 text-lilac" />{t("footer_demo")}</p>
        </div>
      </div>
    </footer>
  );
}

/** Light hero: page title, one line, up to two trust chips. */
function Hero({ title, intro, chips }: { title: string; intro?: string; chips?: string[] }) {
  return (
    <div className="hero relative overflow-hidden">
      <span aria-hidden="true" className="pointer-events-none absolute -top-8 -right-10 text-brand/[0.07] md:top-0 md:right-[6%]">
        <Icon name="fingerprint" className="size-44 md:size-72" stroke={1.1} />
      </span>
      <div className="relative mx-auto max-w-6xl px-5 pt-7 pb-14 md:px-6 md:pt-10 md:pb-20">
        <h1 className="max-w-[24ch] text-[24px] md:text-[32px]">{title}</h1>
        {intro && <p className="mt-2.5 max-w-[56ch] text-ink-2">{intro}</p>}
        {chips && chips.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/80 py-1 pr-3 pl-1.5 text-[12.5px] font-semibold text-ink-2">
                <span className="grid size-[18px] place-items-center rounded-full bg-leaf text-on-status"><Icon name="check" className="size-3" stroke={2.8} /></span>{c}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Reporter page frame: top bar, hero, a white sheet that rises over the hero, side cards, footer, tab bar. */
export function ReporterPage({ current, title, intro, chips, children, aside }:
  { current: string; title: string; intro?: string; chips?: string[]; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <>
      <Header current={current} />
      <Hero title={title} intro={intro} chips={chips} />
      <main className="mx-auto -mt-8 max-w-6xl md:-mt-12 md:px-6">
        <div className={aside ? "grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-6" : "mx-auto max-w-[42rem]"}>
          <section className="sheet animate-rise">{children}</section>
          {aside && <aside className="px-4 pt-5 md:sticky md:top-[84px] md:px-0 md:pt-0">{aside}</aside>}
        </div>
      </main>
      <Footer />
      <TabBar current={current} />
    </>
  );
}

export function Panel({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <section className="card mb-4 p-5">
      <h2 className="mb-2.5 flex items-center gap-2.5 text-[15px]"><span className="badge"><Icon name={icon} className="size-[18px]" /></span>{title}</h2>
      {children}
    </section>
  );
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-col items-center gap-2 rounded-tight border border-dashed border-line bg-wash px-4 py-5 text-center text-[13px] text-ink-2">
      <span className="grid size-11 place-items-center rounded-full bg-paper text-ink-3 shadow-card">
        <Icon name={icon} className="size-5" />
      </span>
      {children}
    </div>
  );
}

// ---------- staff desk: sidebar layout for the review, provider, bank and phone demo tools ----------

const DESK: { href: string; label: string; icon: IconName; note: string; short: string }[] = [
  { href: "/demo", label: "Tester hub", icon: "key", note: "Every page and key", short: "Hub" },
  { href: "/review", label: "Review queue", icon: "grid", note: "Ashara reviewers", short: "Review" },
  { href: "/provider", label: "Provider console", icon: "inbox", note: "Payment provider", short: "Provider" },
  { href: "/bank", label: "Bank app", icon: "bank", note: "Partner bank (demo)", short: "Bank" },
  { href: "/phone", label: "USSD phone", icon: "phone", note: "Feature phone (demo)", short: "USSD" },
];

export function DeskShell({ active, children }: { active: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="glass sticky top-0 z-40 flex items-center gap-2 border-b border-line px-4 py-2.5 lg:h-screen lg:flex-col lg:items-stretch lg:gap-0 lg:border-r lg:border-b-0 lg:px-4 lg:py-5">
        <Link href="/" className="mr-auto no-underline lg:mr-0 lg:mb-7 lg:px-2"><Brand /></Link>
        <p className="mb-2 hidden px-2 text-xs font-semibold text-ink-3 lg:block">Demo desk</p>
        <nav aria-label="Desk" className="hidden gap-1 md:flex lg:flex-col">
          {DESK.map((d) => (
            <Link key={d.href} href={d.href} aria-current={active === d.href ? "page" : undefined}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13.5px] font-semibold text-ink-2 no-underline transition-colors hover:bg-ink-soft hover:text-ink aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand">
              <Icon name={d.icon} className="size-[18px]" />
              <span className="hidden md:inline">{d.label}<small className="hidden text-xs font-normal text-ink-3 lg:block">{d.note}</small></span>
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 lg:mt-auto lg:flex-col lg:items-stretch">
          <Link href="/" className="btn btn-small hidden no-underline lg:flex"><Icon name="home" className="size-4" />Back to the app</Link>
          <ThemeToggle withLabel english />
          <QuickExit label="Leave this page" />
        </div>
      </aside>
      <div className="min-w-0 pb-24 md:pb-0">{children}</div>
      {/* phones (and the Telegram Mini App): the desk links as a bottom tab bar */}
      <nav aria-label="Desk" className="glass fixed inset-x-2 bottom-2 z-40 grid grid-cols-6 rounded-2xl border border-line p-1 shadow-bar md:hidden">
        {[{ href: "/", short: "App", icon: "home" as IconName }, ...DESK].map((d) => (
          <Link key={d.href} href={d.href} aria-current={active === d.href ? "page" : undefined}
            className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold text-ink-2 no-underline aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand">
            <Icon name={d.icon} className="size-5" />{d.short}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Top of a desk page: a brand gradient band with the title, a line of context, actions and stats. */
export function DeskHero({ eyebrow, title, sub, actions, children }:
  { eyebrow: string; title: string; sub?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="relative mb-6 overflow-hidden rounded-[24px] bg-[linear-gradient(135deg,var(--brand),var(--lilac))] px-5 pt-5 pb-5 text-white shadow-card md:px-7 md:pt-6">
      <span aria-hidden="true" className="absolute -top-20 -right-16 size-64 rounded-full bg-white/10" />
      <span aria-hidden="true" className="absolute -bottom-24 left-1/3 size-56 rounded-full bg-white/5" />
      <div className="relative flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="mr-auto min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] opacity-80">{eyebrow}</p>
          <h1 className="text-[24px] leading-tight md:text-[28px]">{title}</h1>
          {sub && <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] opacity-90">{sub}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">{children}</div>}
    </section>
  );
}

/** A number on the DeskHero band. Pass onClick to make it a filter. */
export function HeroStat({ n, label, dot, pressed, onClick }:
  { n: number; label: string; dot: string; pressed?: boolean; onClick?: () => void }) {
  const inner = (<>
    <span className="flex items-center gap-2 text-[12.5px] opacity-90"><span className={`size-2 rounded-full ${dot}`} />{label}</span>
    <span className="mt-1 block text-[26px] font-semibold leading-none tabular-nums">{n}</span>
  </>);
  const cls = "rounded-2xl bg-white/12 px-4 py-3 text-left ring-1 ring-white/20 backdrop-blur";
  return onClick
    ? <button type="button" aria-pressed={pressed} onClick={onClick} className={`${cls} cursor-pointer transition-colors hover:bg-white/20 aria-pressed:bg-white aria-pressed:text-ink aria-pressed:ring-white`}>{inner}</button>
    : <div className={cls}>{inner}</div>;
}
