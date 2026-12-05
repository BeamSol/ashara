"use client";
import { useState } from "react";
import { Icon } from "./Icon";

/** Sign-in for desk tools. The key is kept in sessionStorage for this tab only, never localStorage. */
export function DeskLogin({ title, label, button, error, onKey, hint }:
  { title: string; label: string; button: string; error?: string | null; onKey: (k: string) => void; hint?: React.ReactNode }) {
  const [v, setV] = useState("");
  return (
    <form className="card mx-4 my-10 animate-rise p-7 sm:mx-auto sm:max-w-[26rem] sm:p-8"
      onSubmit={(e) => { e.preventDefault(); onKey(v.trim()); setV(""); }}>
      <span className="badge mb-4 size-12 bg-saffron-soft"><Icon name="key" className="size-6" /></span>
      <h1 className="mb-5 text-xl">{title}</h1>
      <label htmlFor="deskkey" className="label">{label}</label>
      <input id="deskkey" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="field-input" />
      <p className="help mb-4">Printed by seed/reset. Kept only for this tab.</p>
      {hint}
      {error && <p role="alert" className="msg-error">{error}</p>}
      <button type="submit" className="btn-primary">{button}</button>
    </form>
  );
}
