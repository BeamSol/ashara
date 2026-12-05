"use client";
// Light or dark. Follows the phone's setting until the person picks one; the choice is kept in
// localStorage as "ashara_theme" (a display preference, like the language: nothing identifying).
import { useEffect, useState } from "react";

// Runs in <head> before the first paint:
// 1. Telegram Mini App: Telegram puts launch data in the URL hash (it includes the person's Telegram
//    identity). Read only the theme colour, note that this is Telegram, and remove the hash at once.
//    The identity is never read, stored or sent.
// 2. Light or dark: the saved choice, else Telegram's theme, else the phone's setting.
export const THEME_SCRIPT = `(function(){try{
var h=location.hash,tgDark=null;
if(h.indexOf("tgWebApp")>-1){
  sessionStorage.setItem("ashara_tg","1");
  try{var p=new URLSearchParams(h.slice(1)).get("tgWebAppThemeParams");var bg=p&&JSON.parse(p).bg_color;
    if(bg&&/^#[0-9a-f]{6}$/i.test(bg)){var n=parseInt(bg.slice(1),16);tgDark=(0.299*(n>>16)+0.587*((n>>8)&255)+0.114*(n&255))<128;}}catch(e){}
  history.replaceState(null,"",location.pathname+location.search);
  var post=function(t){var w=window;if(w.TelegramWebviewProxy)w.TelegramWebviewProxy.postEvent(t,"{}");else if(w.parent!==w)w.parent.postMessage(JSON.stringify({eventType:t,eventData:{}}),"*");};
  post("web_app_ready");post("web_app_expand");
}
var t=localStorage.getItem("ashara_theme");
var d=t?t==="dark":(tgDark!==null?tgDark:matchMedia("(prefers-color-scheme: dark)").matches);
if(d)document.documentElement.classList.add("dark");
}catch(e){}})()`;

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
