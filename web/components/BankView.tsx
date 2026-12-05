"use client";
// Partner bank app (demo). Owner: E3. Shown inside the demo desk in Ashara's style (team decision,
// 2026-12-05). The bank is fictional ("Sample Bank"): never a real bank's name or look.
// The app downloads the watchlist (account fingerprints only) and checks the payee on the phone.
import { useState } from "react";
import { DeskShell } from "./Chrome";
import { Icon, type IconName } from "./Icon";
import { normaliseAccount } from "@/lib/extract";
import { fmtAccount, sha256Hex } from "@/lib/ashara";

const RECENT: { who: string; sub: string; amount: string; icon: IconName; in?: boolean }[] = [ // synthetic, fake range only
  { who: "Salary", sub: "Incoming", amount: "+8,500.00", icon: "inbox", in: true },
  { who: "0900 000 077", sub: "Mobile wallet", amount: "-350.00", icon: "phone" },
  { who: "1000 0000 0000 64", sub: "Bank transfer", amount: "-1,200.00", icon: "bank" },
];
const TRY: [string, string][] = [["0900 000 012", "the demo story's number"], ["0900 000 050", "not reported"], ["1000 0000 0000 01", "bank account in the seed data"]];

export default function BankView() {
  const [to, setTo] = useState(""); const [amount, setAmount] = useState(""); const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [listSize, setListSize] = useState<number | null>(null);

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
    setListSize(list.length);
    const fp = await sha256Hex(a.value);
    setBusy(false);
    if (list.some((w) => w.account_sha256 === fp)) setWarn(fmtAccount(a.value)); else finish();
  }

  return (
    <DeskShell active="/bank">
      <main className="mx-auto max-w-5xl px-4 pt-6 pb-10 md:px-8">
        <h1 className="text-[24px]">Partner bank app</h1>
        <p className="mt-1 max-w-[62ch] text-ink-2">How a bank or wallet would use Ashara: before money leaves, the app checks the payee against accounts the provider has confirmed. Sample Bank is made up; no money moves.</p>

        <div className="mt-6 grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
          {/* the bank app, as a phone screen */}
          <div className="overflow-hidden rounded-[28px] border border-line bg-paper shadow-card">
            <header className="relative overflow-hidden bg-[linear-gradient(150deg,var(--brand),var(--lilac))] px-5 pt-5 pb-14 text-white">
              <span aria-hidden="true" className="absolute -top-12 -right-12 size-40 rounded-full bg-white/10" />
              <div className="relative flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25"><Icon name="bank" className="size-5" /></span>
                <span className="leading-tight"><b className="block text-[15px]">Sample Bank</b><small className="text-[11.5px] uppercase tracking-[0.08em] opacity-80">Demo partner</small></span>
              </div>
              <div className="relative mt-5 rounded-2xl bg-white/12 p-4 ring-1 ring-white/15">
                <div className="flex justify-between text-[12.5px] opacity-85"><span>Savings account</span><span className="tabular-nums">•••• 0042</span></div>
                <div className="mt-1 text-[12.5px] opacity-75">Available balance</div>
                <div className="text-[26px] font-semibold tabular-nums tracking-tight">ETB 12,480.00</div>
              </div>
            </header>

            <form onSubmit={submit} noValidate className="relative mx-3 -mt-8 rounded-stub bg-paper p-5 shadow-card ring-1 ring-line">
              <h2 className="mb-1 text-[17px]">Send money</h2>
              <label htmlFor="from" className="label mt-3">From</label>
              <select id="from" className="field-input"><option>Savings •••• 0042</option><option>Current •••• 0057</option></select>
              <label htmlFor="to" className="label mt-3">To account or phone</label>
              <input id="to" inputMode="tel" autoComplete="off" placeholder="0900 000 001" value={to} onChange={(e) => setTo(e.target.value)} className="field-input tabular-nums" />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div><label htmlFor="amount" className="label">Amount (ETB)</label>
                  <input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className="field-input tabular-nums" /></div>
                <div><label htmlFor="ref" className="label">Reference</label>
                  <input id="ref" autoComplete="off" placeholder="Optional" value={ref} onChange={(e) => setRef(e.target.value)} className="field-input" /></div>
              </div>
              {err && <p role="alert" className="msg-error !mb-0">{err}</p>}
              <button type="submit" id="send" disabled={busy} className="btn-primary mt-5">{busy ? "Checking…" : "Continue"}</button>
              {done && (
                <p id="done" role="status" className={`${done.ok ? "msg-ok" : "msg"} !mb-0 flex items-start gap-2 font-semibold`}>
                  {done.ok && <Icon name="check" className="mt-0.5 size-4 flex-none text-leaf" stroke={2.6} />}{done.text}
                </p>
              )}
            </form>

            <section className="px-5 pt-4 pb-5">
              <h3 className="mb-1 text-[14px] text-ink-2">Recent activity</h3>
              <ul>
                {RECENT.map((r) => (
                  <li key={r.who} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                    <span className="grid size-8 flex-none place-items-center rounded-full bg-wash text-ink-3 ring-1 ring-line"><Icon name={r.icon} className="size-4" /></span>
                    <span className="min-w-0 flex-1"><b className="block truncate text-[13.5px] tabular-nums">{r.who}</b><small className="text-xs text-ink-2">{r.sub}</small></span>
                    <span className={`text-[13.5px] font-semibold tabular-nums ${r.in ? "text-leaf" : ""}`}>{r.amount}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* how it works, and quick fills */}
          <div className="grid min-w-0 gap-4">
            <section className="card p-5">
              <h2 className="mb-1 flex items-center gap-2.5 text-base"><span className="badge"><Icon name="check" className="size-[18px]" /></span>Try it</h2>
              <p className="mb-3 text-[13px] text-ink-2">Tap a number to fill the form, then press Continue.</p>
              <div className="flex flex-wrap gap-2">
                {TRY.map(([n, note]) => (
                  <button key={n} type="button" className="btn flex-col !items-start !gap-0 py-1.5" onClick={() => { setTo(n); setAmount("300"); setDone(null); setErr(null); }}>
                    <span className="tabular-nums">{n}</span><small className="text-xs font-normal text-ink-2">{note}</small>
                  </button>
                ))}
              </div>
              {listSize !== null && <p className="mt-3 text-[13px] text-ink-2">Watchlist on this phone: {listSize} confirmed {listSize === 1 ? "account" : "accounts"}.</p>}
            </section>
            <section className="card p-5">
              <h2 className="mb-3 flex items-center gap-2.5 text-base"><span className="badge bg-lilac-soft text-lilac"><Icon name="shield" className="size-[18px]" /></span>How the warning works</h2>
              <ol className="grid gap-3 text-[13.5px]">
                {[["The bank downloads a watchlist", "Only fingerprints (SHA-256) of accounts the payment provider has confirmed. Never the numbers, never reports."],
                  ["The check happens on the phone", "The app fingerprints the payee and compares. Ashara never learns who is sending money, or to whom."],
                  ["The person decides", "A warning, not a block: she can cancel or continue. The app never tells anyone to contact or pay a seller."]].map(([h, tx], i) => (
                  <li key={h} className="flex gap-3">
                    <span className="grid size-6 flex-none place-items-center rounded-full bg-brand text-[12px] font-semibold text-on-brand">{i + 1}</span>
                    <span><b>{h}</b><br /><span className="text-ink-2">{tx}</span></span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </main>

      {warn && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgb(20_10_25/0.5)] p-0 sm:items-center sm:p-6">
          <div id="warn" role="alertdialog" aria-labelledby="warn-title" className="w-full max-w-[440px] animate-rise rounded-t-[24px] bg-paper px-6 pt-6 pb-7 shadow-card sm:rounded-[24px]">
            <span className="mb-3 grid size-12 place-items-center rounded-full bg-madder-soft text-madder">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>
            </span>
            <h2 id="warn-title" className="text-[20px]">Check before you send</h2>
            <p className="mt-2">The account <b className="tabular-nums">{warn}</b> has been reported for blackmail or for selling private images, and the payment provider has confirmed it.</p>
            <p className="mt-2 text-[13.5px] text-ink-2">If someone is asking you to pay to see or to hide images, you do not have to pay. Do you still want to continue?</p>
            <button type="button" id="cancel" className="btn-primary mt-5" onClick={() => { setWarn(null); setDone({ ok: false, text: "Transfer cancelled." }); }}>Cancel transfer</button>
            <button type="button" id="cont" className="btn mt-2.5 w-full min-h-12 rounded-xl" onClick={finish}>Continue anyway</button>
          </div>
        </div>
      )}
    </DeskShell>
  );
}
