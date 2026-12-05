"use client";
// Feature-phone prop for the USSD menu. Owner: E2. It may be a little playful: it is a prop.
import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "./Chrome";

const KEYS: [string, string][] = [["1", ""], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"],
  ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", ""], ["0", "space"], ["#", ""]];
type S = { mode: "idle" | "session" | "ended"; path: string[]; typed: string; session: string | null; shown: string };
const IDLE: S = { mode: "idle", path: [], typed: "", session: null, shown: "" };

export default function PhoneView() {
  const [sim, setSim] = useState("+251900000090");
  const [s, setS] = useState<S>(IDLE);
  const ref = useRef(s);
  // Update the ref at once so fast key presses never read a stale state.
  const put = useCallback((n: S) => { ref.current = n; setS(n); }, []);
  const screen = useRef<HTMLDivElement>(null);
  useEffect(() => { screen.current?.scrollTo(0, 1e6); }, [s]);

  const ussd = useCallback(async (st: S) => {
    put({ ...st, shown: "…" });
    const form = new URLSearchParams({ sessionId: st.session!, phoneNumber: sim, serviceCode: "*888#", text: st.path.join("*") });
    try {
      const txt = await (await fetch("/ussd", { method: "POST", body: form })).text();
      put({ ...st, mode: txt.startsWith("END") ? "ended" : "session", shown: txt.replace(/^(CON|END) /, "") });
    } catch { put({ ...st, mode: "ended", shown: "Network error." }); }
  }, [sim, put]);

  const press = useCallback((k: string) => {
    const cur = ref.current.mode === "ended" ? IDLE : ref.current;
    put({ ...cur, typed: cur.typed + k });
  }, [put]);

  const send = useCallback(() => {
    const cur = ref.current;
    if (cur.mode === "ended") { put(IDLE); return; }
    if (cur.mode === "idle") {
      if (cur.typed !== "*888#") { put({ ...IDLE, mode: "ended", shown: "Unknown code. Dial *888#" }); return; }
      ussd({ mode: "session", path: [], typed: "", session: "demo-" + Math.random().toString(36).slice(2), shown: "" });
      return;
    }
    ussd({ ...cur, path: [...cur.path, cur.typed.trim()], typed: "" });
  }, [ussd, put]);

  const back = useCallback(() => {
    const cur = ref.current;
    if (cur.typed) put({ ...cur, typed: cur.typed.slice(0, -1) }); else put(IDLE);
  }, [put]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "SELECT") return;
      if (e.key === "Enter") { e.preventDefault(); send(); }
      else if (e.key === "Backspace") { e.preventDefault(); back(); }
      else if (e.key.length === 1) press(e.key);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [send, back, press]);

  return (
    <>
      <Header nav={false} />
      <main className="px-4 pt-6 pb-10">
        <div className="mx-auto mb-2 max-w-[264px]">
          <label htmlFor="sim" className="label">Demo SIM</label>
          <select id="sim" value={sim} onChange={(e) => setSim(e.target.value)} className="field-input">
            {["090", "091", "092"].map((n) => <option key={n} value={"+251900000" + n}>0900 000 {n}</option>)}
          </select>
        </div>
        <div aria-label="Feature phone" className="mx-auto mt-2 w-[264px] rounded-t-[36px] rounded-b-[44px] bg-phone-body px-[18px] pt-[22px] pb-6">
          <div className="mx-auto mb-3.5 h-1.5 w-14 rounded-full bg-ink-2" />
          <div id="screen" ref={screen} aria-live="polite"
            className="h-[212px] overflow-y-auto whitespace-pre-wrap break-words rounded-stub bg-phone-screen px-3 py-2.5 font-mono text-[14px] leading-[1.45] text-phone-text">
            <div>{s.mode === "idle" ? "" : s.shown}</div>
            {s.mode !== "ended" && <div className="mt-1.5 min-h-[22px] border-t border-dashed border-phone-text pt-1 after:animate-pulse after:content-['_']">{s.typed}</div>}
          </div>
          <div className="mt-4 mb-3 grid grid-cols-2 gap-2.5">
            <button type="button" id="call" onClick={send} className="h-10 cursor-pointer rounded-full bg-leaf font-semibold text-paper active:translate-y-px">Send</button>
            <button type="button" id="end" onClick={back} className="h-10 cursor-pointer rounded-full bg-madder font-semibold text-paper active:translate-y-px">End</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {KEYS.map(([k, sub]) => (
              <button key={k} type="button" aria-label={k} onClick={() => press(k)}
                className="h-11 cursor-pointer rounded-[14px] bg-ink-2 text-xl font-semibold leading-none text-paper active:translate-y-px">
                {k}<small className="block text-[10px] font-normal text-line">{sub || " "}</small>
              </button>
            ))}
          </div>
        </div>
        <p className="mx-auto mt-3 max-w-[264px] text-center text-sm text-ink-2">Dial *888# and press Send. Type on the pad or the keyboard.</p>
      </main>
    </>
  );
}
