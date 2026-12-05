"use client";
// Light or dark. Follows the phone's setting until the person picks one; the choice is kept in
// localStorage as "ashara_theme" (a display preference, like the language: nothing identifying).
import { useEffect, useState } from "react";

export const THEME_SCRIPT = `try{var t=localStorage.getItem("ashara_theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch(e){}`;

export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("ashara_theme", next ? "dark" : "light"); } catch {}
    setDark(next);
  }
  return { dark, toggle };
}
