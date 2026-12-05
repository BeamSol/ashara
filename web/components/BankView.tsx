"use client";
// Mock third-party bank app. Owner: E3. Deliberately not in Ashara's style: its own grey-blue palette,
// a fictional name ("Sample Bank", never a real bank's name or look) and a visible demo tag.
// The app downloads the watchlist (account fingerprints only) and checks the payee on the phone.
import { useState } from "react";
import { normaliseAccount } from "@/lib/extract";
import { fmtAccount, quickExit, sha256Hex } from "@/lib/ashara";
import { Icon, type IconName } from "./Icon";

const RECENT = [ // synthetic, fake range only
  { who: "Salary", sub: "Incoming", amount: "+8,500.00", in: true },
  { who: "0900 000 077", sub: "Mobile wallet", amount: "-350.00", in: false },
  { who: "1000 0000 0000 64", sub: "Bank transfer", amount: "-1,200.00", in: false },
];
const ACTIONS: { icon: IconName; label: string; active?: boolean }[] = [
  { icon: "bank", label: "Transfer", active: true }, { icon: "phone", label: "Wallet" },
  { icon: "grid", label: "Bills" }, { icon: "inbox", label: "Statements" },
];

function Logo() {
  return (
    <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10h16M5 10v8m4.67-8v8m4.66-8v8M19 10v8M3 20h18M12 3 3 8h18z" />
      </svg>
    </span>
  );
}

export default function BankView() {
  const [to, setTo] = useState(""); const [amount, setAmount] = useState(""); const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function finish() {
    setWarn(null);
    setDone({ ok: true, text: `ETB ${Number(amount).toLocaleString("en", { minimumFractionDigits: 2 })} sent (demo, no money moved).` });
    setTo(""); setAmount(""); setRef("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null); setDone(null); setWarn(null);
    const a = normaliseAccount(to);
    if (!a) { setErr("Enter a valid account or phone number."); return; }
    if (!(parseFloat(amount) > 0)) { setErr("Enter an amount."); return; }
    setBusy(true);
    // The bank's backend downloads the watchlist (fingerprints only); this app checks locally.
    let list: { account_sha256: string }[] = [];
    try { list = await (await fetch("/demo-bank/watchlist")).json(); } catch {}
    const fp = await sha256Hex(a.value);
    setBusy(false);
    if (list.some((w) => w.account_sha256 === fp)) setWarn(fmtAccount(a.value)); else finish();
  }

  const field = "h-12 w-full rounded-xl border border-bank-line bg-white px-3.5 text-[16px] text-bank-text outline-none transition-colors placeholder:text-bank-muted/70 focus:border-bank-accent focus:ring-3 focus:ring-bank-accent/15";
  const label = "mb-1.5 mt-4 block text-[13px] font-semibold text-bank-muted";
  const pill = "block h-12 w-full cursor-pointer rounded-xl text-[15px] font-semibold transition-colors";

  return (
    <div className="min-h-screen bg-bank-bg font-[Segoe_UI,Roboto,Helvetica,Arial,sans-serif] text-[15px] text-bank-text sm:py-8">
      <div className="relative mx-auto min-h-screen max-w-[440px] overflow-hidden bg-bank-bg sm:min-h-0 sm:rounded-[28px] sm:shadow-[0_30px_80px_-20px_rgba(20,30,50,0.35)] sm:ring-1 sm:ring-bank-line">

        <header className="bg-[linear-gradient(160deg,#3E5270_0%,var(--color-bank-head)_55%,#5F7896_100%)] px-5 pt-5 pb-16 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Logo />
              <div className="leading-tight">
                <div className="text-[15px] font-semibold">Sample Bank</div>
                <div className="text-[11.5px] uppercase tracking-[0.08em] opacity-75">Demo app</div>
              </div>
            </div>
            <button type="button" onClick={quickExit} className="quick-exit min-h-9 cursor-pointer rounded-full border border-white/60 px-3.5 text-[13.5px] font-semibold hover:bg-white/10">Leave</button>
          </div>
          <div className="mt-6 text-[13px] opacity-80">Good afternoon</div>
          <div className="mt-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
            <div className="flex items-center justify-between text-[12.5px] opacity-85">
              <span>Savings account</span><span className="tabular-nums">•••• 0042</span>
            </div>
            <div className="mt-1.5 text-[12.5px] opacity-75">Available balance</div>
            <div className="text-[28px] font-semibold tabular-nums tracking-tight">ETB 12,480.00</div>
          </div>
        </header>

        <nav aria-label="Actions" className="relative mx-4 -mt-10 grid grid-cols-4 gap-1 rounded-2xl bg-white p-2.5 shadow-[0_8px_24px_-10px_rgba(20,30,50,0.25)]">
          {ACTIONS.map((a) => (
            <span key={a.label} className={`flex flex-col items-center gap-1.5 rounded-xl py-2 text-[12px] font-semibold ${a.active ? "bg-bank-accent/10 text-bank-accent" : "text-bank-muted"}`}>
              <Icon name={a.icon} className="size-5" />{a.label}
            </span>
          ))}
        </nav>

        <main className="px-4 pt-5 pb-6">
          <section className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(20,30,50,0.06)]">
            <h1 className="text-[18px] font-semibold">Send money</h1>
            <form onSubmit={submit} noValidate>
              <label htmlFor="from" className={label}>From</label>
              <select id="from" className={field}><option>Savings •••• 0042</option><option>Current •••• 0057</option></select>
              <label htmlFor="to" className={label}>To account or phone</label>
              <input id="to" inputMode="tel" autoComplete="off" placeholder="0900 000 001 or 1000 0000 0000 01" value={to} onChange={(e) => setTo(e.target.value)} className={`${field} tabular-nums`} />
              <div className="grid grid-cols-[1fr_1.2fr] gap-3">
                <div>
                  <label htmlFor="amount" className={label}>Amount (ETB)</label>
                  <input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} tabular-nums`} />
                </div>
                <div>
                  <label htmlFor="ref" className={label}>Reference</label>
                  <input id="ref" autoComplete="off" placeholder="Optional" value={ref} onChange={(e) => setRef(e.target.value)} className={field} />
                </div>
              </div>
              {err && <p role="alert" className="mt-3 rounded-lg bg-bank-warn-bg px-3 py-2 text-[13.5px] text-bank-warn">{err}</p>}
              <button type="submit" id="send" disabled={busy} className={`${pill} mt-5 bg-bank-accent text-white hover:brightness-95 disabled:opacity-60`}>{busy ? "Checking…" : "Continue"}</button>
            </form>
            {done && (
              <p id="done" role="status" className={`mt-4 flex items-start gap-2 rounded-xl px-3.5 py-3 text-[14px] font-semibold ${done.ok ? "bg-[#E6F4EC] text-bank-ok" : "bg-bank-bg text-bank-text"}`}>
                {done.ok && <Icon name="check" className="mt-0.5 size-4 flex-none" stroke={2.6} />}{done.text}
              </p>
            )}
          </section>

          <section className="mt-4 rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(20,30,50,0.06)]">
            <h2 className="mb-1 text-[15px] font-semibold">Recent activity</h2>
            <ul>
              {RECENT.map((r) => (
                <li key={r.who} className="flex items-center gap-3 border-b border-bank-line py-3 last:border-b-0">
                  <span className="grid size-9 flex-none place-items-center rounded-full bg-bank-bg text-bank-muted"><Icon name={r.in ? "inbox" : r.sub === "Mobile wallet" ? "phone" : "bank"} className="size-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold tabular-nums">{r.who}</span><span className="text-[12.5px] text-bank-muted">{r.sub}</span></span>
                  <span className={`font-semibold tabular-nums ${r.in ? "text-bank-ok" : ""}`}>{r.amount}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="mt-4 text-center text-[12px] text-bank-muted">Demo app for the Ashara prototype. Not a real bank. No money moves.</p>
        </main>

        {warn && (
          <div className="fixed inset-0 z-10 flex items-end justify-center bg-[rgba(20,30,50,0.45)] sm:absolute sm:items-end">
            <div id="warn" role="alertdialog" aria-labelledby="warn-title" className="w-full max-w-[440px] animate-rise rounded-t-[24px] bg-white px-5 pt-5 pb-6 shadow-[0_-10px_40px_rgba(20,30,50,0.25)]">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-bank-line" />
              <span className="mb-3 grid size-12 place-items-center rounded-full bg-bank-warn-bg text-bank-warn">
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>
              </span>
              <h2 id="warn-title" className="text-[19px] font-semibold">Check before you send</h2>
              <p className="mt-2 text-bank-text">The account <strong className="tabular-nums">{warn}</strong> has been reported for blackmail or for selling private images, and the payment provider has confirmed it.</p>
              <p className="mt-2 text-[13.5px] text-bank-muted">If someone is asking you to pay to see or to hide images, you do not have to pay. Do you still want to continue?</p>
              <button type="button" id="cancel" className={`${pill} mt-5 bg-bank-accent text-white hover:brightness-95`} onClick={() => { setWarn(null); setDone({ ok: false, text: "Transfer cancelled." }); }}>Cancel transfer</button>
              <button type="button" id="cont" className={`${pill} mt-2.5 border border-bank-line bg-white text-bank-text hover:bg-bank-bg`} onClick={finish}>Continue anyway</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
