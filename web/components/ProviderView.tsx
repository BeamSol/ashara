"use client";
// Provider console. Owner: E3. Plays the payment provider's staff screen.
import { Fragment, useCallback, useEffect, useState } from "react";
import { DeskShell } from "./Chrome";
import { DeskLogin } from "./DeskLogin";
import { fmtAccount } from "@/lib/ashara";

type Alert = { case_id: number; account: string; kind: string; level: string; status: string; sent_at: string;
  counts: { reports: number; reporters: number; channels: number } };
const ST: Record<string, [string, string]> = { sent: ["sent", "status-done"], confirmed: ["confirmed", "status-danger"], not_confirmed: ["not confirmed", ""] };

export default function ProviderView() {
  const [pk, setPk] = useState<string | null>(null);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [partner, setPartner] = useState("");
  const [hook, setHook] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: number; sealed: number; ok: boolean; f: any } | null>(null);
  const [action, setAction] = useState("");
  const [note, setNote] = useState("");
  const [dmsg, setDmsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => { setPk(sessionStorage.getItem("ashara_partner_key")); }, []);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const r = await fetch(path, { ...init, headers: { "X-Api-Key": pk ?? "", "Content-Type": "application/json" } });
    if (r.status === 401) { sessionStorage.removeItem("ashara_partner_key"); setPk(null); setLoginErr("That key was not accepted."); throw new Error("401"); }
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || String(r.status));
    return d;
  }, [pk]);

  const refresh = useCallback(async () => {
    if (!pk) return;
    try {
      const [a, inbox] = await Promise.all([api("/partner/v1/alerts"), api("/demo-partner/inbox")]);
      setAlerts(a.alerts); setPartner(a.partner); setErr(null);
      setHook(inbox.length ? `Last webhook ${new Date(inbox[0].received_at).toLocaleTimeString()}${inbox[0].signature_ok ? ", signature verified" : ", SIGNATURE FAILED"}` : "No webhook received yet");
    } catch (e: any) { if (e.message !== "401") setErr("Could not reach the service."); }
  }, [pk, api]);

  useEffect(() => { if (!pk) return; refresh(); const id = setInterval(refresh, 5000); return () => clearInterval(id); }, [pk, refresh]);

  async function openCase(id: number) {
    setErr(null); setDmsg(null);
    try { const o = await api(`/demo-partner/open/${id}`); setOpen({ id, sealed: o.sealed_bytes, ok: o.sha256_ok, f: o.file }); refresh(); }
    catch (e: any) { if (e.message !== "401") setErr(e.message); }
  }

  async function decide(decision: string) {
    if (!open) return;
    try {
      const r = await api(`/partner/v1/cases/${open.id}/decision`, { method: "POST", body: JSON.stringify({ decision, action_taken: action, note }) });
      setDmsg({ text: `Decision sent. Case status: ${r.status.replace("_", " ")}.`, ok: true }); refresh();
    } catch (e: any) { setDmsg({ text: e.message, ok: false }); }
  }

  const f = open?.f;
  const facts: [string, string | number][] = f ? [
    ["Account", `${fmtAccount(f.account.value)} (${f.account.type}${f.account.provider ? ", " + f.account.provider : ""})`],
    ["Level", f.level], ["Reports", `${f.counts.reports} from ${f.counts.reporters} reporters`],
    ["Blackmail reports", f.counts.blackmail], ["Channels", f.channels.join(", ") || "none named"],
    ["Prices seen", f.prices_birr.length ? f.prices_birr.join(", ") + " birr" : "none"], ["Sources", f.sources.join(", ")],
    ["First and last", `${new Date(f.first_report).toLocaleString()} to ${new Date(f.last_report).toLocaleString()}`],
    ["Screenshot hashes", f.image_fingerprints.length], ["Chain end", f.chain.end],
  ] : [];

  return (
    <DeskShell active="/provider">
      {!pk ? (
        <DeskLogin who="partner" title="Partner sign-in" label="Partner API key" button="Open alerts" error={loginErr}
          hint={<p className="mb-4 rounded-tight bg-wash px-3.5 py-2.5 text-[13px] text-ink-2 ring-1 ring-line">
            Each case goes to the provider of its account. Phone and mobile money numbers (0900 …) go to
            <b> Demo mobile money</b>; bank accounts (1000 …) go to <b>Sample Bank</b>. Use that partner's key.</p>}
          onKey={(k) => { sessionStorage.setItem("ashara_partner_key", k); setLoginErr(null); setPk(k); }} />
      ) : (
        <main className="px-4 pt-6 pb-10 md:px-8">
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="mr-2 text-[22px]">{partner ? `Alerts for ${partner}` : "Alerts"}</h1>
            <button type="button" id="switch-partner" className="btn btn-small ml-auto" onClick={() => { sessionStorage.removeItem("ashara_partner_key"); setPk(null); setOpen(null); }}>Switch provider</button>
            {hook && <span className={`status-label ${hook.includes("verified") ? "status-done" : hook.includes("FAILED") ? "status-danger" : ""}`}>{hook}</span>}
          </div>
          {err && <p role="alert" className="msg-error">{err}</p>}
          <div className={`grid grid-cols-1 gap-6 ${open ? "min-[1440px]:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]" : ""}`}>
            <div className="card max-h-[70vh] self-start overflow-auto">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead><tr>{["Case", "Account", "Kind", "Level", "Reports", "Reporters", "Channels", "Sent", "Status", ""].map((h) =>
                  <th key={h} className="sticky top-0 h-11 whitespace-nowrap border-b border-line bg-paper px-2.5 text-left text-[13px] font-semibold text-ink-3 first:pl-4">{h}</th>)}</tr></thead>
                <tbody>
                  {alerts.length === 0 && <tr><td colSpan={10} className="h-24 px-4 text-center text-ink-2">
                    No alerts for {partner || "this provider"} yet. A case arrives here after a reviewer approves it on /review.<br />
                    {partner === "Sample Bank" ? "Phone and wallet numbers (0900 …) go to Demo mobile money." : "Bank accounts (1000 …) go to Sample Bank."} Use “Switch provider” to see them.</td></tr>}
                  {alerts.map((a) => (
                    <tr key={a.case_id} className={`hover:bg-wash [&>td:first-child]:pl-4 ${open?.id === a.case_id ? "bg-brand-soft/60" : ""}`}>
                      {[`#${a.case_id}`, fmtAccount(a.account), a.kind, a.level, a.counts.reports, a.counts.reporters, a.counts.channels,
                        new Date(a.sent_at).toLocaleTimeString()].map((v, i) => <td key={i} className="h-12 whitespace-nowrap border-b border-line px-2.5">{v}</td>)}
                      <td className="border-b border-line px-2.5"><span className={`status-label ${ST[a.status][1]}`}>{ST[a.status][0]}</span></td>
                      <td className="border-b border-line px-2.5"><button type="button" className="btn btn-small" onClick={() => openCase(a.case_id)}>Open case</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {f && open && (
              <section className="card animate-rise p-5 md:p-6">
                <h2 className="mb-1.5 text-lg">Case #{f.case_id}: {fmtAccount(f.account.value)}</h2>
                <p id="seal" className={`mb-4 ${open.ok ? "msg-ok" : "msg-error"} !my-3 text-sm`}>Sealed file of {open.sealed.toLocaleString()} bytes, opened with this partner&apos;s private key. Checksum {open.ok ? "matches." : "DOES NOT match."}</p>
                <dl className="mb-5 grid grid-cols-[9em_1fr] gap-x-3 gap-y-2 rounded-2xl bg-wash p-4 text-sm">
                  {facts.map(([k, v]) => <Fragment key={k}><dt className="text-ink-2">{k}</dt><dd className="m-0 break-all tabular-nums">{v}</dd></Fragment>)}
                </dl>
                <h3 className="mb-1.5">Payment lines</h3>
                <ul className="mb-4 list-disc pl-5">
                  {(f.payment_lines.length ? f.payment_lines : ["None written. Reports came by USSD with the account only."]).map((l: string, i: number) => <li key={i}>{l}</li>)}
                </ul>
                <h3 className="mb-1.5">Not included</h3>
                <p className="mb-4 text-sm text-ink-2">{f.not_included.join("; ")}.</p>
                <h3 className="mb-1.5">Requested action</h3>
                <p className="mb-4">{f.requested_action}</p>
                <hr className="my-4 border-line" />
                <label htmlFor="action" className="label">Action taken</label>
                <input id="action" value={action} onChange={(e) => setAction(e.target.value)} className="field-input mb-4" autoComplete="off" />
                <label htmlFor="note" className="label">Note to Ashara</label>
                <input id="note" value={note} onChange={(e) => setNote(e.target.value)} className="field-input mb-2" autoComplete="off" />
                {dmsg && <p className={dmsg.ok ? "msg-ok" : "msg-error"}>{dmsg.text}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn-fill" data-d="confirmed" onClick={() => decide("confirmed")}>Confirmed</button>
                  <button type="button" className="btn" onClick={() => decide("not_confirmed")}>Not confirmed</button>
                  <button type="button" className="btn" onClick={() => decide("need_more")}>Need more</button>
                </div>
              </section>
            )}
          </div>
        </main>
      )}
    </DeskShell>
  );
}
