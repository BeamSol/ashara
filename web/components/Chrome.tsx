"use client";
// Shared chrome: top bar with the tibeb hem, hero, floating tab bar, quick exit, language picker, cards.
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LANGS, langName, useT, type Lang } from "@/lib/i18n";
import { quickExit } from "@/lib/ashara";

const NAV: { href: string; key: string; tab: string; icon: IconName }[] = [
  { href: "/", key: "nav_report", tab: "tab_report", icon: "flag" },
  { href: "/status", key: "nav_status", tab: "tab_check", icon: "search" },
  { href: "/shield", key: "nav_shield", tab: "tab_protect", icon: "shield" },
];

export function QuickExit() {
  const { t } = useT();
  return (
    <button type="button" onClick={quickExit}
      className="quick-exit h-10 flex-none cursor-pointer whitespace-nowrap rounded-full bg-paper px-4 text-sm font-semibold text-madder shadow-[0_2px_10px_-2px_rgb(0_0_0/0.35)] hover:bg-madder-soft">
      {t("quick_exit")}
    </button>
  );
}

function LangPicker() {
  const { lang, setLang, t } = useT();
  return (
    <label className="relative inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-paper/10 px-3 text-sm font-semibold text-paper ring-1 ring-paper/20 hover:bg-paper/15 focus-within:outline-2 focus-within:outline-saffron">
      <Icon name="globe" className="size-[18px]" />
      <span className="hidden min-[440px]:inline">{langName(lang)}</span>
      <select aria-label={t("language")} value={lang} onChange={(e) => setLang(e.target.value as Lang)}
        className="absolute inset-0 cursor-pointer opacity-0">
        {LANGS.map((l) => <option key={l} value={l} lang={l}>{langName(l)}</option>)}
      </select>
    </label>
  );
}

/** The brand: a saffron tile with a fingerprint (አሻራ) and the word Ashara. */
export function Brand({ sub }: { sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-[11px] bg-saffron text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]">
        <Icon name="fingerprint" className="size-[22px]" stroke={1.8} />
      </span>
      <span className="text-lg font-semibold tracking-[0.01em]">Ashara</span>
      {sub && <span className="rounded-full bg-paper/12 px-2.5 py-0.5 text-[13px] font-semibold text-paper/90 ring-1 ring-paper/20">{sub}</span>}
    </span>
  );
}

export function Header({ current, sub, nav = true, wide = false, home = "/" }:
  { current?: string; sub?: string; nav?: boolean; wide?: boolean; home?: string }) {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-40 bg-ink text-paper">
      <div className={`mx-auto flex min-h-16 items-center gap-2.5 py-2.5 ${wide ? "px-4 md:px-6" : "max-w-6xl px-4 md:px-6"}`}>
        <Link href={home} className="mr-auto text-paper no-underline"><Brand sub={sub} /></Link>
        {nav && (
          <nav aria-label="Ashara" className="mr-2 hidden gap-1 rounded-full bg-paper/8 p-1 ring-1 ring-paper/12 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold text-paper/75 no-underline hover:text-paper aria-[current=page]:bg-paper aria-[current=page]:text-ink">
                <Icon name={n.icon} className="size-4" />{t(n.key)}
              </Link>
            ))}
          </nav>
        )}
        {nav && <LangPicker />}
        <QuickExit />
      </div>
      <div className="tibeb" aria-hidden="true" />
    </header>
  );
}

export function TabBar({ current }: { current: string }) {
  const { t } = useT();
  return (
    <nav aria-label="Ashara" className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 grid grid-cols-3 gap-1 rounded-[22px] bg-paper p-1.5 shadow-bar ring-1 ring-line md:hidden">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
          className="group flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[12.5px] font-semibold text-ink-3 no-underline aria-[current=page]:bg-ink-soft aria-[current=page]:text-ink">
          <Icon name={n.icon} className="size-[22px]" stroke={1.7} />{t(n.tab)}
        </Link>
      ))}
    </nav>
  );
}

/** Indigo hero under the top bar: the page title, one line, and optional trust chips. */
function Hero({ title, intro, chips }: { title: string; intro?: string; chips?: string[] }) {
  return (
    <div className="hero relative overflow-hidden text-paper">
      <span aria-hidden="true" className="pointer-events-none absolute -top-6 -right-10 text-paper/[0.06] md:top-2 md:right-[8%]">
        <Icon name="fingerprint" className="size-48 md:size-80" stroke={1.1} />
      </span>
      <div className="relative mx-auto max-w-6xl px-5 pt-7 pb-14 md:px-6 md:pt-10 md:pb-24">
        <h1 className="max-w-[22ch] text-[30px] leading-[1.15] md:text-[40px]">{title}</h1>
        {intro && <p className="mt-3 max-w-[52ch] text-paper/80">{intro}</p>}
        {chips && chips.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c} className="inline-flex items-center gap-1.5 rounded-full bg-paper/10 py-1 pr-3 pl-1.5 text-sm font-semibold ring-1 ring-paper/15">
                <span className="grid size-5 place-items-center rounded-full bg-saffron text-ink"><Icon name="check" className="size-3.5" stroke={2.4} /></span>{c}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Reporter page frame: top bar, hero, a white sheet that rises over the hero, optional side cards, tab bar. */
export function ReporterPage({ current, title, intro, chips, children, aside }:
  { current: string; title: string; intro?: string; chips?: string[]; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <>
      <Header current={current} />
      <Hero title={title} intro={intro} chips={chips} />
      <main className="mx-auto -mt-8 max-w-6xl pb-28 md:-mt-16 md:px-6 md:pb-12">
        <div className={aside ? "grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-6" : "mx-auto max-w-[44rem]"}>
          <section className="sheet animate-rise">{children}</section>
          {aside && <aside className="px-4 pt-5 md:sticky md:top-[96px] md:px-0 md:pt-0">{aside}</aside>}
        </div>
      </main>
      <TabBar current={current} />
    </>
  );
}

export function Panel({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <section className="card mb-4 p-5">
      <h2 className="mb-3 flex items-center gap-3 text-base"><span className="badge"><Icon name={icon} className="size-5" /></span>{title}</h2>
      {children}
    </section>
  );
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-col items-center gap-2.5 rounded-tight bg-wash px-4 py-6 text-center text-sm text-ink-2">
      <span className="relative grid size-14 place-items-center rounded-full bg-paper text-ink-3 shadow-card">
        <Icon name={icon} className="size-6" />
      </span>
      {children}
    </div>
  );
}
