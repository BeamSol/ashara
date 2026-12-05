"use client";
import { useState } from "react";
import { Icon } from "./Icon";
import { useDemoKeys } from "@/lib/demokeys";

const ABOUT: Record<"reviewer" | "partner", { eyebrow: string; heading: string; line: string; chips: string[] }> = {
  reviewer: { eyebrow: "Ashara reviewers", heading: "Review queue", line: "Decide which reported accounts go to the payment provider.",
    chips: ["3+ reporters", "A person decides", "No names"] },
  partner: { eyebrow: "Payment provider", heading: "Provider console", line: "Open sealed cases for your accounts and confirm them.",
    chips: ["Signed alerts", "Sealed files", "No names"] },
};

/** Ashara's emblem, drawn large: the fingerprint inside a shield, with soft rings. */
function Emblem() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="h-auto w-24 md:w-[min(62%,220px)] drop-shadow-[0_18px_30px_rgb(0_0_0/0.18)]">
      <circle cx="100" cy="100" r="96" fill="none" stroke="white" strokeOpacity=".12" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="white" strokeOpacity=".18" strokeWidth="1.5" strokeDasharray="3 7" />
      <circle cx="172" cy="62" r="4" fill="white" fillOpacity=".7" />
      <circle cx="30" cy="132" r="3" fill="white" fillOpacity=".5" />
      <path d="M100 38l46 19v31c0 29-19.5 53-46 64-26.5-11-46-35-46-64V57z" fill="white" fillOpacity=".16" stroke="white" strokeWidth="3" strokeLinejoin="round" />
      <g transform="translate(70 66) scale(2.5)" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round">
        <path d="M7.5 4.8A8.5 8.5 0 0120.5 12v1.5" /><path d="M4.2 8.8A8.5 8.5 0 003.5 12" /><path d="M8 12a4 4 0 018 0v2c0 2.2-.5 4.2-1.6 6" />
        <path d="M12 12v2.5c0 2.6-.9 4.8-2.5 6.5" /><path d="M8 15.5c0 1.6-.5 3.1-1.4 4.3" /><path d="M19.8 17c-.3 1.2-.7 2.3-1.2 3.3" />
      </g>
    </svg>
  );
}

/** Sign-in for desk tools. The key is kept in sessionStorage for this tab only, never localStorage. */
export function DeskLogin({ title, label, button, error, onKey, hint, who }:
  { title: string; label: string; button: string; error?: string | null; onKey: (k: string) => void; hint?: React.ReactNode; who: "reviewer" | "partner" }) {
  const [v, setV] = useState("");
  const demo = useDemoKeys();
  const choices = !demo ? [] : who === "reviewer" ? [{ name: "Reviewer", key: demo.reviewer, accounts: "Opens the review queue" }] : demo.partners;
  const about = ABOUT[who];

  return (
    <div className="flex min-h-[calc(100vh-60px)] items-center px-4 py-8 lg:min-h-screen lg:px-10">
      <div className="mx-auto grid w-full max-w-5xl animate-rise overflow-hidden rounded-[28px] border border-line bg-paper shadow-card md:grid-cols-[1fr_1.05fr]">
        <section className="relative flex flex-col items-center justify-center gap-3 overflow-hidden bg-[linear-gradient(150deg,var(--brand),var(--lilac))] p-6 text-center md:gap-5 text-white md:p-10">
          <span aria-hidden="true" className="absolute -top-16 -right-16 size-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="absolute -bottom-20 -left-10 size-48 rounded-full bg-white/5" />
          <Emblem />
          <div className="relative">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] opacity-80">{about.eyebrow}</p>
            <h1 className="mt-1 text-[26px] leading-tight md:text-[30px]">{about.heading}</h1>
            <p className="mx-auto mt-2 max-w-[30ch] text-[14px] opacity-85">{about.line}</p>
          </div>
          <ul className="relative flex flex-wrap justify-center gap-2">
            {about.chips.map((c) => <li key={c} className="rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-semibold ring-1 ring-white/20">{c}</li>)}
          </ul>
        </section>

        <form className="p-7 md:p-10" onSubmit={(e) => { e.preventDefault(); onKey(v.trim()); setV(""); }}>
          <span className="badge mb-4 size-11 bg-saffron-soft text-ink"><Icon name="key" className="size-5" /></span>
          <h2 className="mb-5 text-xl">{title}</h2>
          <label htmlFor="deskkey" className="label">{label}</label>
          <input id="deskkey" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="field-input" />
          <p className="help mb-4">Printed by seed/reset. Kept only for this tab.</p>
          {error && <p role="alert" className="msg-error">{error}</p>}
          <button type="submit" className="btn-primary">{button}</button>

          {choices.length > 0 && (
            <div id="demo-keys" className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold text-ink-2">
                <span className="h-px flex-1 bg-line" />Or use a demo key (testing only)<span className="h-px flex-1 bg-line" />
              </p>
              <div className="grid gap-2">
                {choices.map((c) => (
                  <button key={c.key} type="button" onClick={() => onKey(c.key)}
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-tight border border-line bg-wash px-3.5 py-2.5 text-left transition-colors hover:border-brand hover:bg-brand-soft">
                    <span className="grid size-8 flex-none place-items-center rounded-full bg-paper text-brand ring-1 ring-line"><Icon name={who === "reviewer" ? "grid" : c.name.includes("Bank") ? "bank" : "phone"} className="size-4" /></span>
                    <span className="min-w-0 flex-1"><b className="block text-[14px]">{c.name}</b><small className="text-xs text-ink-2">{c.accounts}</small></span>
                    <code className="hidden whitespace-nowrap text-xs text-ink-3 sm:inline">{c.key}</code>
                    <span className="text-[13px] font-semibold text-brand">Sign in</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {hint && <div className="mt-5">{hint}</div>}
        </form>
      </div>
    </div>
  );
}
