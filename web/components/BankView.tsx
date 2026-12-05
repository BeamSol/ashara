"use client";
// Mock third-party bank app. Owner: E3. Deliberately not in Ashara's style: no band, its own palette.
import { useState } from "react";
import { normaliseAccount } from "@/lib/extract";
import { quickExit, sha256Hex } from "@/lib/ashara";

export default function BankView() {
  const [to, setTo] = useState(""); const [amount, setAmount] = useState(""); const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [warn, setWarn] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  function finish() { setWarn(false); setDone(`Transfer of ETB ${amount} sent (demo).`); setTo(""); setAmount(""); setRef(""); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null); setDone(null); setWarn(false);
    const a = normaliseAccount(to);
    if (!a) { setErr("Enter a valid account or phone number."); return; }
    if (!(parseFloat(amount) > 0)) { setErr("Enter an amount."); return; }
    // The bank's backend downloads the watchlist (fingerprints only); this app checks locally.
    let list: { account_sha256: string }[] = [];
    try { list = await (await fetch("/demo-bank/watchlist")).json(); } catch {}
    const fp = await sha256Hex(a.value);
    if (list.some((w) => w.account_sha256 === fp)) setWarn(true); else finish();
  }

  const input = "h-[46px] w-full border-0 border-b-2 border-bank-line bg-transparent px-0.5 text-bank-text outline-none focus:border-bank-accent";
  const pill = "mt-5 block h-12 w-full cursor-pointer rounded-full font-semibold";
  return (
    <div className="min-h-screen bg-bank-bg font-[Segoe_UI,Roboto,Helvetica,Arial,sans-serif] text-[16px] text-bank-text">
      <header className="bg-bank-head px-[18px] pt-[18px] pb-[54px] text-paper">
        <div className="flex items-center justify-between">
          <div className="text-[15px] opacity-90">Sample Bank</div>
          <button type="button" onClick={quickExit} className="quick-exit min-h-9 cursor-pointer rounded-full border border-current px-3 text-[14px]">Leave</button>
        </div>
        <div className="mt-3.5 text-[13px] opacity-80">Available balance</div>
        <div className="text-[26px] font-semibold">ETB 12,480.00</div>
      </header>
      <div className="mx-3.5 -mt-[38px] mb-3.5 max-w-[30rem] rounded-2xl bg-paper p-[18px] shadow-[0_2px_8px_rgba(20,30,50,0.08)] sm:mx-auto">
        <h1 className="mb-3.5 text-[18px] font-semibold">Send money</h1>
        <form onSubmit={submit} noValidate>
          <label htmlFor="from" className="mt-3 mb-1 block text-[13px] text-bank-muted">From</label>
          <select id="from" className={input}><option>Savings account</option><option>Current account</option></select>
          <label htmlFor="to" className="mt-3 mb-1 block text-[13px] text-bank-muted">To account or phone</label>
          <input id="to" inputMode="tel" autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)} className={input} />
          <label htmlFor="amount" className="mt-3 mb-1 block text-[13px] text-bank-muted">Amount (ETB)</label>
          <input id="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
          <label htmlFor="ref" className="mt-3 mb-1 block text-[13px] text-bank-muted">Reference</label>
          <input id="ref" autoComplete="off" value={ref} onChange={(e) => setRef(e.target.value)} className={input} />
          {err && <p className="mt-2 text-[14px] text-bank-warn">{err}</p>}
          <button type="submit" id="send" className={`${pill} bg-bank-accent text-paper`}>Send</button>
        </form>
        {warn && (
          <div id="warn" role="alert" className="mt-[18px] rounded-xl bg-bank-warn-bg p-3.5 text-bank-warn">
            <strong className="mb-1 block">Check before you send</strong>
            <span>This account has been reported for blackmail or selling private images. Do you still want to continue?</span>
            <button type="button" id="cancel" className={`${pill} bg-bank-accent text-paper`} onClick={() => { setWarn(false); setDone("Transfer cancelled."); }}>Cancel transfer</button>
            <button type="button" id="cont" className={`${pill} mt-2.5 border-2 border-bank-accent bg-transparent text-bank-accent`} onClick={finish}>Continue anyway</button>
          </div>
        )}
        {done && <p id="done" className="mt-[18px] font-semibold text-bank-ok">{done}</p>}
      </div>
      <p className="mx-3.5 mt-2 mb-6 text-center text-[12px] text-bank-muted">Demo app for the Ashara prototype. No money moves.</p>
    </div>
  );
}
