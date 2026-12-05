"use client";
import { useState } from "react";
import { Icon } from "./Icon";
import { useDemoKeys } from "@/lib/demokeys";

/** Sign-in for desk tools. The key is kept in sessionStorage for this tab only, never localStorage. */
export function DeskLogin({ title, label, button, error, onKey, hint, who }:
  { title: string; label: string; button: string; error?: string | null; onKey: (k: string) => void; hint?: React.ReactNode; who: "reviewer" | "partner" }) {
  const [v, setV] = useState("");
  const demo = useDemoKeys();
  const choices = !demo ? [] : who === "reviewer" ? [{ name: "Reviewer", key: demo.reviewer, accounts: "" }] : demo.partners;
  return (
    <form className="card mx-4 my-10 animate-rise p-7 sm:mx-auto sm:max-w-[26rem] sm:p-8"
      onSubmit={(e) => { e.preventDefault(); onKey(v.trim()); setV(""); }}>
      <span className="badge mb-4 size-12 bg-saffron-soft"><Icon name="key" className="size-6" /></span>
      <h1 className="mb-5 text-xl">{title}</h1>
      <label htmlFor="deskkey" className="label">{label}</label>
      <input id="deskkey" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="field-input" />
      <p className="help mb-4">Printed by seed/reset. Kept only for this tab.</p>
      {hint}
      {choices.length > 0 && (
        <div id="demo-keys" className="mb-4 rounded-tight bg-saffron-soft p-3.5 ring-1 ring-saffron/40">
          <p className="mb-2 text-[13px] font-semibold">Demo keys (testing only)</p>
          <div className="grid gap-2">
            {choices.map((c) => (
              <button key={c.key} type="button" className="btn w-full justify-between" onClick={() => onKey(c.key)}>
                <span className="text-left">Sign in as {c.name}{c.accounts && <small className="block text-xs font-normal text-ink-2">{c.accounts}</small>}</span>
                <code className="text-xs text-ink-2">{c.key}</code>
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p role="alert" className="msg-error">{error}</p>}
      <button type="submit" className="btn-primary">{button}</button>
    </form>
  );
}
