"use client";
import { useState } from "react";

/** Sign-in for desk tools. The key is kept in sessionStorage for this tab only, never localStorage. */
export function DeskLogin({ title, label, button, error, onKey }:
  { title: string; label: string; button: string; error?: string | null; onKey: (k: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form className="mx-auto my-8 max-w-[26rem] rounded-stub border border-line bg-paper p-7"
      onSubmit={(e) => { e.preventDefault(); onKey(v.trim()); setV(""); }}>
      <h1 className="mb-4 text-xl">{title}</h1>
      <label htmlFor="deskkey" className="label">{label}</label>
      <input id="deskkey" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} className="field-input" />
      <p className="help mb-4">Printed by seed/reset. Kept only for this tab.</p>
      {error && <p role="alert" className="msg-error">{error}</p>}
      <button type="submit" className="btn-primary">{button}</button>
    </form>
  );
}
