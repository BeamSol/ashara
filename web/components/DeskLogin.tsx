"use client";
import { useState } from "react";
import { Icon, type IconName } from "./Icon";
import { useDemoKeys } from "@/lib/demokeys";

const ABOUT: Record<"reviewer" | "partner", { eyebrow: string; heading: string; points: [IconName, string, string][] }> = {
  reviewer: {
    eyebrow: "Ashara reviewers",
    heading: "Review queue",
    points: [
      ["grid", "The queue", "Accounts reported by 3 or more different people, with their channels and level."],
      ["globe", "The map", "Which channels post which payment accounts. Bigger circles mean more reports."],
      ["check", "Your decision", "Approve to send a sealed case to the provider, or reject. One report alone never reaches you."],
    ],
  },
  partner: {
    eyebrow: "Payment provider",
    heading: "Provider console",
    points: [
      ["inbox", "Signed alerts", "Approved cases for your accounts, signed by Ashara so you know where they came from."],
      ["lock", "Sealed case file", "Only your key opens it: counts, channels and payment lines. No names, no images."],
      ["check", "Your answer", "Confirm, not confirmed or need more. Only confirmed accounts trigger bank warnings."],
    ],
  },
};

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
        <section className="relative overflow-hidden bg-[linear-gradient(150deg,var(--brand),var(--lilac))] p-7 text-white md:p-10">
          <span aria-hidden="true" className="absolute -top-16 -right-16 size-56 rounded-full bg-white/10" />
          <span aria-hidden="true" className="absolute -bottom-20 -left-10 size-48 rounded-full bg-white/5" />
          <p className="relative text-[12.5px] font-semibold uppercase tracking-[0.08em] opacity-80">{about.eyebrow}</p>
          <h1 className="relative mt-1.5 text-[26px] leading-tight md:text-[30px]">{about.heading}</h1>
          <ul className="relative mt-6 grid gap-4">
            {about.points.map(([icon, head, text]) => (
              <li key={head} className="flex items-start gap-3">
                <span className="grid size-9 flex-none place-items-center rounded-xl bg-white/15 ring-1 ring-white/20"><Icon name={icon} className="size-[18px]" /></span>
                <span><b className="block text-[14.5px]">{head}</b><span className="text-[13.5px] opacity-85">{text}</span></span>
              </li>
            ))}
          </ul>
          <p className="relative mt-7 flex items-center gap-2 rounded-xl bg-white/12 px-3.5 py-2.5 text-[12.5px] ring-1 ring-white/15">
            <Icon name="shield" className="size-4 flex-none" />Nobody here sees a reporter&apos;s name, phone or photo.
          </p>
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
