"use client";
// Feature-phone prop for the USSD menu. Owner: E2. It may be a little playful: it is a prop.
// The guide beside it suggests the next thing to type; each suggestion types it and presses Send.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DeskShell } from "./Chrome";
import { Icon } from "./Icon";

const KEYS: [string, string][] = [["1", ""], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"],
  ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", ""], ["0", "space"], ["#", ""]];
type S = { mode: "idle" | "session" | "ended"; path: string[]; typed: string; session: string | null; shown: string };
const IDLE: S = { mode: "idle", path: [], typed: "", session: null, shown: "" };

export default function PhoneView() {
  const [sim, setSim] = useState("+251900000090");
  const [s, setS] = useState<S>(IDLE);
  const [receipt, setReceipt] = useState<string | null>(null);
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
      const code = st.path[0] === "1" && txt.startsWith("END") && txt.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/);
      if (code) setReceipt(code[0]);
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

  /** Type a whole answer and press Send (the guide's buttons). */
  const enter = useCallback((v: string) => {
    const cur = ref.current.mode === "ended" ? IDLE : ref.current;
    put({ ...cur, typed: v });
    send();
  }, [put, send]);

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

  // what to suggest next, from where the person is in the menu
  const p = s.path;
  const sugg: [string, string][] =
    s.mode === "idle" ? [["*888#", "Dial *888#"]]
    : s.mode === "ended" ? [["*888#", "Dial again"]]
    : p.length === 0 ? [["1", "1 · Report an account"], ["2", "2 · Check a report"], ["3", "3 · Blackmail help"], ["9", "9 · Language"]]
    : p[0] === "9" && p.length === 1 ? [["4", "4 · English"], ["1", "1 · Amharic"], ["2", "2 · Afaan Oromoo"], ["3", "3 · Tigrinya"]]
    : (p[0] === "9" ? p.slice(2) : p).length === 0 ? [["1", "1 · Report an account"], ["2", "2 · Check a report"]]
    : null as any;
  const q = p[0] === "9" ? p.slice(2) : p;
  const next: [string, string][] = sugg ?? (
    q[0] === "1" && q.length === 1 ? [["1", "1 · Selling private images"], ["2", "2 · Someone asks me for money"]]
    : q[0] === "1" && q.length === 2 ? [["0900000012", "0900 000 012"], ["0900000013", "0900 000 013"], ["10000000000005", "1000 0000 0000 05"]]
    : q[0] === "1" && q.length === 3 ? [["0", "0 · Skip"], ["@ashara_demo_a", "@ashara_demo_a"]]
    : q[0] === "2" && q.length === 1 && receipt ? [[receipt, receipt]]
    : []);

  return (
    <DeskShell active="/phone">
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-10 md:px-8">
        <h1 className="text-[24px]">USSD phone</h1>
        <p className="mt-1 max-w-[62ch] text-ink-2">For women with a basic phone and no internet. The phone network sends each answer to Ashara&apos;s <code>/ussd</code>; this page plays the phone and the network.</p>
        <div className="mt-6 grid grid-cols-1 items-start gap-6 md:grid-cols-[300px_minmax(0,1fr)]">

          <div className="min-w-0">
            <div aria-label="Feature phone" className="mx-auto w-[280px] rounded-t-[40px] rounded-b-[48px] bg-phone-body px-5 pt-6 pb-7 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6),inset_0_2px_0_rgb(255_255_255/0.08)] ring-1 ring-white/10">
              <div className="mx-auto mb-3.5 h-1.5 w-14 rounded-full bg-white/20" />
              <div id="screen" ref={screen} aria-live="polite"
                className="h-[220px] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-phone-screen shadow-[inset_0_2px_10px_rgb(0_0_0/0.6)] px-3 py-2.5 font-mono text-[14px] leading-[1.45] text-phone-text">
                <div>{s.mode === "idle" ? (s.typed ? "" : "Dial *888#\nthen press Send") : s.shown}</div>
                {s.mode !== "ended" && <div className="mt-1.5 min-h-[22px] border-t border-dashed border-phone-text pt-1 after:animate-pulse after:content-['_']">{s.typed}</div>}
              </div>
              <div className="mt-4 mb-3 grid grid-cols-2 gap-2.5">
                <button type="button" id="call" onClick={send} className="h-10 cursor-pointer rounded-full bg-[#1E7A50] font-semibold text-white active:translate-y-px">Send</button>
                <button type="button" id="end" onClick={back} className="h-10 cursor-pointer rounded-full bg-[#C2352B] font-semibold text-white active:translate-y-px">{s.typed ? "Delete" : "End"}</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {KEYS.map(([k, sub]) => (
                  <button key={k} type="button" aria-label={k} onClick={() => press(k)}
                    className="h-11 cursor-pointer rounded-[14px] bg-[#4A4052] text-xl font-semibold leading-none text-white active:translate-y-px">
                    {k}<small className="block text-[10px] font-normal text-white/60">{sub || " "}</small>
                  </button>
                ))}
              </div>
            </div>
            <p className="mx-auto mt-4 max-w-[280px] text-center text-[13px] text-ink-2">Type on the pad or the keyboard. Enter sends, Backspace deletes.</p>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
            <section className="card p-5">
              <h2 className="mb-1 flex items-center gap-2.5 text-base"><span className="badge"><Icon name="check" className="size-[18px]" /></span>Next step</h2>
              <p className="mb-3 text-[13px] text-ink-2">Tap one to type it and press Send for you.</p>
              <div id="suggest" className="flex flex-wrap gap-2">
                {next.length ? next.map(([v, label]) => (
                  <button key={v + label} type="button" className="btn" onClick={() => enter(v)}>{label}</button>
                )) : <span className="text-sm text-ink-2">Type your answer on the phone and press Send.</span>}
              </div>
              {receipt && (
                <p className="msg-ok !mb-0 flex flex-wrap items-center gap-x-2">Last receipt: <b className="tabular-nums">{receipt}</b>
                  <Link href="/review" className="font-semibold text-brand">See it in the review queue</Link></p>)}
            </section>

            <section className="card p-5">
              <label htmlFor="sim" className="label">Which phone is calling</label>
              <select id="sim" value={sim} onChange={(e) => { setSim(e.target.value); put(IDLE); }} className="field-input">
                {["090", "091", "092"].map((n) => <option key={n} value={"+251900000" + n}>Demo SIM 0900 000 {n}</option>)}
              </select>
              <p className="help">Each SIM counts as a different reporter. Report the same account from three SIMs to reach the 3-reporter rule. The number is turned into a secret code at once and never stored.</p>
            </section>

            <section className="card p-5">
              <h2 className="mb-2 text-base">The menu</h2>
              <pre className="m-0 overflow-x-auto rounded-tight bg-wash p-3.5 text-[12.5px] leading-relaxed text-ink-2 ring-1 ring-line">{`*888#
├─ 1 Report an account
│   ├─ 1 Selling private images / 2 Asking me for money
│   ├─ account or phone number
│   └─ channel name (0 = skip)  →  receipt code
├─ 2 Check a report  →  receipt code  →  status
├─ 3 Help with blackmail  →  advice
└─ 9 Language  →  1 Amharic  2 Oromo  3 Tigrinya  4 English`}</pre>
            </section>
          </div>
        </div>
      </main>
    </DeskShell>
  );
}
