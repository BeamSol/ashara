"use client";
// Header (indigo bar with the tibeb band as its hem), tab bar, quick exit, language picker.
import Link from "next/link";
import { Icon, type IconName } from "./Icon";
import { LANGS, langName, useT, type Lang } from "@/lib/i18n";
import { quickExit } from "@/lib/gasha";

const NAV: { href: string; key: string; tab: string; icon: IconName }[] = [
  { href: "/", key: "nav_report", tab: "tab_report", icon: "flag" },
  { href: "/status", key: "nav_status", tab: "tab_check", icon: "search" },
  { href: "/shield", key: "nav_shield", tab: "tab_protect", icon: "shield" },
];

export function QuickExit() {
  const { t } = useT();
  return (
    <button type="button" onClick={quickExit}
      className="quick-exit h-10 flex-none cursor-pointer whitespace-nowrap rounded-tight border-[1.5px] border-madder bg-paper px-3 text-sm font-semibold text-madder">
      {t("quick_exit")}
    </button>
  );
}

function LangPicker() {
  const { lang, setLang, t } = useT();
  return (
    <label className="relative inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-tight border border-ink-2 px-2.5 text-sm font-semibold text-paper focus-within:outline-2 focus-within:outline-saffron">
      <Icon name="globe" className="size-5" />
      <span className="hidden min-[440px]:inline">{langName(lang)}</span>
      <select aria-label={t("language")} value={lang} onChange={(e) => setLang(e.target.value as Lang)}
        className="absolute inset-0 cursor-pointer opacity-0">
        {LANGS.map((l) => <option key={l} value={l} lang={l}>{langName(l)}</option>)}
      </select>
    </label>
  );
}

export function Header({ current, sub, nav = true, wide = false, home = "/" }:
  { current?: string; sub?: string; nav?: boolean; wide?: boolean; home?: string }) {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-40 bg-ink text-paper">
      <div className={`mx-auto flex min-h-[60px] items-center gap-2.5 py-2.5 ${wide ? "px-6" : "max-w-6xl px-4"}`}>
        <Link href={home} className="mr-auto inline-flex items-center gap-2 text-lg font-semibold text-paper no-underline">
          <Icon name="shield" className="size-[26px]" stroke={1.75} />Gasha
          {sub && <span className="text-sm font-normal text-line">{sub}</span>}
        </Link>
        {nav && (
          <nav aria-label="Gasha" className="mr-2 hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
                className="rounded-tight px-3 py-2 text-sm font-semibold text-line no-underline hover:text-paper aria-[current=page]:bg-ink-2 aria-[current=page]:text-paper">
                {t(n.key)}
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
    <nav aria-label="Gasha" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={current === n.href ? "page" : undefined}
          className="flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[13px] font-semibold text-ink-2 no-underline aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_3px_0_var(--color-saffron)]">
          <Icon name={n.icon} />{t(n.tab)}
        </Link>
      ))}
    </nav>
  );
}

/** Reporter page frame: header, a white sheet, optional side column, tab bar. */
export function ReporterPage({ current, children, aside }: { current: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <>
      <Header current={current} />
      <main className="mx-auto max-w-6xl pb-24 md:px-6 md:py-8">
        <div className={aside ? "grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-8" : "mx-auto max-w-[40rem]"}>
          <section className="sheet">{children}</section>
          {aside && <aside className="px-4 pt-7 pb-2 md:sticky md:top-[104px] md:px-0 md:pt-2">{aside}</aside>}
        </div>
      </main>
      <TabBar current={current} />
    </>
  );
}

export function Panel({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-7 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <h2 className="mb-3 flex items-center gap-2 text-base"><Icon name={icon} />{title}</h2>
      {children}
    </section>
  );
}

export function Empty({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2.5 rounded-tight border border-dashed border-line p-3.5 text-sm text-ink-2">
      <Icon name={icon} />{children}
    </p>
  );
}
