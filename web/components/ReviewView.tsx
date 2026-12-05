"use client";
// Reviewer dashboard: queue table and map. Owner: E3.
import { useCallback, useEffect, useRef, useState } from "react";
import { DeskShell } from "./Chrome";
import { DeskLogin } from "./DeskLogin";
import { Icon } from "./Icon";
import { fmtAccount } from "@/lib/ashara";

type Case = { case_id: number; account: string; type: string; provider: string | null; level: string; status: string;
  reports: number; reporters: number; channels: number; channel_names: string[]; sources: string[] };
type Queue = { cases: Case[]; chain: { ok: boolean; length: number; end?: string; broken_at?: number } };
type Graph = { nodes: any[]; edges: any[] };
// Shield codes a reviewer should look at. Counts only: no image, no code, no owner, no group names.
type Code = { id: number; kind: string; status: "on" | "paused"; removals: number; posters: number; groups: number; disputed_groups: number; checked: number };

const STATUS: Record<string, [string, string]> = {
  open: ["open", ""], ready: ["ready", "status-wait"], approved: ["approved", "status-wait"], sent: ["sent", "status-done"],
  confirmed: ["confirmed", "status-danger"], not_confirmed: ["not confirmed", ""], rejected: ["rejected", ""],
};

export default function ReviewView() {
  const [rk, setRk] = useState<string | null>(null);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [q, setQ] = useState<Queue | null>(null);
  const [codes, setCodes] = useState<Code[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const vis = useRef<{ net: any; nodes: any; edges: any } | null>(null);

  useEffect(() => { setRk(sessionStorage.getItem("ashara_reviewer_key")); }, []);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const r = await fetch(path, { ...init, headers: { "X-Reviewer-Key": rk ?? "" } });
    if (r.status === 401) { sessionStorage.removeItem("ashara_reviewer_key"); setRk(null); setLoginErr("That key was not accepted."); throw new Error("401"); }
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || String(r.status));
    return d;
  }, [rk]);

  const drawGraph = useCallback(async (g: Graph) => {
    const css = getComputedStyle(document.documentElement), C = (v: string) => css.getPropertyValue(v).trim();
    const colour = (s: string) => ({ ready: C("--saffron"), approved: C("--saffron"), sent: C("--leaf"), confirmed: C("--madder") } as Record<string, string>)[s] || C("--ink-2");
    if (!vis.current) {
      const { Network, DataSet } = await import("vis-network/standalone");
      const nodes = new DataSet<any>(), edges = new DataSet<any>();
      const net = new Network(mapEl.current!, { nodes, edges }, {
        physics: { stabilization: { iterations: 300 }, barnesHut: { springLength: 90, avoidOverlap: 0.4 } },
        interaction: { hover: true }, edges: { smooth: false },
      });
      net.once("stabilizationIterationsDone", () => { net.setOptions({ physics: false }); net.fit({ animation: false, maxZoomLevel: 1.3 }); });
      vis.current = { net, nodes, edges };
    }
    const { net, nodes, edges } = vis.current;
    const seen = new Set<string>(); let added = false;
    for (const n of g.nodes) {
      seen.add(n.id); if (!nodes.get(n.id)) added = true;
      if (n.kind === "channel") nodes.update({ id: n.id, label: n.label, shape: "box", margin: 6, borderWidth: 1.5,
        color: { background: C("--paper"), border: C("--lilac") }, font: { color: C("--ink"), size: 13, face: "system-ui" } });
      else nodes.update({ id: n.id, label: fmtAccount(n.label), shape: "dot", size: 8 + Math.min(22, n.reports * 3),
        color: { background: colour(n.status), border: colour(n.status) }, font: { color: C("--ink"), size: 12, face: "system-ui" },
        title: `${n.reports} reports, ${n.status}, level ${n.level}` });
    }
    nodes.getIds().forEach((id: string) => { if (!seen.has(id)) nodes.remove(id); });
    const es = new Set<string>();
    for (const e of g.edges) { const id = e.from + ">" + e.to; es.add(id); edges.update({ id, from: e.from, to: e.to, width: Math.min(5, e.reports), color: { color: C("--ink-3"), opacity: 0.45 } }); }
    edges.getIds().forEach((id: string) => { if (!es.has(id)) edges.remove(id); });
    if (added && vis.current) { net.setOptions({ physics: true }); net.stabilize(150); net.once("stabilized", () => net.setOptions({ physics: false })); }
  }, []);

  const refresh = useCallback(async () => {
    if (!rk) return;
    try {
      const [queue, graph, flagged] = await Promise.all([api("/api/queue"), api("/api/graph"), api("/api/shield/review")]);
      setCodes(flagged);
      setQ(queue); setErr(null); setUpdated(new Date().toLocaleTimeString()); drawGraph(graph);
    } catch (e: any) { if (e.message !== "401") setErr("Could not reach the service."); }
  }, [rk, api, drawGraph]);

  useEffect(() => { if (!rk) return; refresh(); const id = setInterval(refresh, 5000); return () => clearInterval(id); }, [rk, refresh]);

  async function setCode(id: number, what: "pause" | "resume") {
    setErr(null);
    try { await api(`/api/shield/code/${id}/${what}`, { method: "POST" }); } catch (e: any) { if (e.message !== "401") setErr(e.message); }
    refresh();
  }

  async function act(id: number, what: "approve" | "reject") {
    setErr(null);
    try { await api(`/api/case/${id}/${what}`, { method: "POST" }); } catch (e: any) { if (e.message !== "401") setErr(e.message); }
    refresh();
  }

  return (
    <DeskShell active="/review">
      {!rk ? (
        <DeskLogin who="reviewer" title="Reviewer sign-in" label="Reviewer key" button="Open the queue" error={loginErr}
          onKey={(k) => { sessionStorage.setItem("ashara_reviewer_key", k); setLoginErr(null); setRk(k); }} />
      ) : (
        <main className="px-4 pt-6 pb-10 md:px-8">
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="mr-2 text-[22px]">Queue</h1>
            {q && <span className={`status-label ${q.chain.ok ? "status-done" : "status-danger"}`} title={q.chain.end}>
              <Icon name={q.chain.ok ? "check" : "lock"} className="size-3.5" stroke={2.4} />
              {q.chain.ok ? `Chain intact: ${q.chain.length} reports, end ${q.chain.end!.slice(0, 8)}…${q.chain.end!.slice(-4)}` : `Chain broken at report ${q.chain.broken_at}`}</span>}
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-2"><Icon name="clock" className="size-4" />{updated && `Updated ${updated}`}</span>
          </div>
          {q && (
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["Ready for review", "ready", "bg-saffron"], ["Waiting for reporters", "open", "bg-ink-3"], ["Sent to provider", "sent", "bg-leaf"], ["Confirmed", "confirmed", "bg-madder"]] as const).map(([label, st, dot]) => (
                <button key={st} type="button" aria-pressed={filter === st} onClick={() => setFilter(filter === st ? null : st)}
                  className="card flex cursor-pointer items-center gap-3 px-4 py-3.5 text-left transition-colors hover:border-ink-3 aria-pressed:border-brand aria-pressed:ring-2 aria-pressed:ring-brand-soft">
                  <span className={`h-9 w-1.5 rounded-full ${dot}`} />
                  <span><span className="block text-[22px] font-semibold leading-none tabular-nums">{q.cases.filter((c) => c.status === st).length}</span>
                    <span className="text-[13px] text-ink-2">{label}</span></span>
                </button>
              ))}
            </div>
          )}
          {err && <p role="alert" className="msg-error">{err}</p>}
          {filter && <p className="mb-3 flex items-center gap-2 text-sm text-ink-2">Showing only <span className={`status-label ${STATUS[filter][1]}`}>{STATUS[filter][0]}</span>
            <button type="button" className="linkbtn !min-h-0 !py-0" onClick={() => setFilter(null)}>Show all</button></p>}
          {codes.length > 0 && (
            <section className="card mb-5 p-4 md:p-5">
              <h2 className="mb-1 flex items-center gap-2.5 text-base"><span className="badge bg-saffron-soft text-ink"><Icon name="fingerprint" className="size-[18px]" /></span>Photo codes to check</h2>
              <p className="mb-3 text-[13px] text-ink-2">Shield codes that spread widely or that group admins marked as a mistake. You see counts only: never the photo, the code, the owner or the groups. Pause a code if it looks like misuse.</p>
              <div className="overflow-auto">
                <table className="w-full border-collapse text-sm tabular-nums">
                  <thead><tr>{["Code", "Status", "Person check", "Removals", "Posters", "Groups", "Admin said mistake", ""].map((h) =>
                    <th key={h} className="h-9 whitespace-nowrap border-b border-line px-2 text-left text-[13px] font-semibold text-ink-3">{h}</th>)}</tr></thead>
                  <tbody>
                    {codes.map((c) => (
                      <tr key={c.id} className="[&>td]:h-11 [&>td]:border-b [&>td]:border-line [&>td]:px-2">
                        <td className="font-semibold">#{c.id} {c.kind}</td>
                        <td><span className={`status-label ${c.status === "paused" ? "status-danger" : "status-wait"}`}>{c.status === "paused" ? "paused" : "on, flagged"}</span></td>
                        <td>{c.checked ? "person found" : <span className="font-semibold text-madder">no person found</span>}</td>
                        <td>{c.removals}</td><td>{c.posters}</td><td>{c.groups}</td>
                        <td className={c.disputed_groups ? "font-semibold text-madder" : ""}>{c.disputed_groups} {c.disputed_groups === 1 ? "group" : "groups"}</td>
                        <td>{c.status === "paused"
                          ? <button type="button" className="btn-fill btn-small" onClick={() => setCode(c.id, "resume")}>Resume</button>
                          : <span className="flex gap-1.5">
                              <button type="button" className="btn-danger btn-small" onClick={() => setCode(c.id, "pause")}>Pause</button>
                              <button type="button" className="btn btn-small" onClick={() => setCode(c.id, "resume")}>Looks fine</button>
                            </span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <div className="grid grid-cols-1 gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_360px]">
            <div className="card max-h-[calc(100vh-290px)] min-h-[320px] overflow-auto">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead><tr>{["Account", "Goes to", "Level", "Status", "Reports", "Reporters", "Channels", "From", ""].map((h) =>
                  <th key={h} className="sticky top-0 z-[1] h-11 whitespace-nowrap border-b border-line bg-paper px-2 text-left text-[13px] font-semibold text-ink-3 first:pl-4">{h}</th>)}</tr></thead>
                <tbody>
                  {q && q.cases.filter((c) => !filter || c.status === filter).length === 0 && (
                    <tr><td colSpan={9} className="h-24 px-4 text-center text-ink-2">{filter ? "No cases with this status." : "No reports yet. Send one from /report or /phone."}</td></tr>)}
                  {q?.cases.filter((c) => !filter || c.status === filter).map((c) => (
                    <tr key={c.case_id} className="hover:bg-wash [&>td]:px-2 [&>td:first-child]:pl-4">
                      <td className="h-12 whitespace-nowrap border-b border-line font-semibold" title={`${c.provider ?? "unknown provider"}, ${c.type}`}>{fmtAccount(c.account)}</td>
                      <td className="whitespace-nowrap border-b border-line text-ink-2">{c.type === "bank" ? "Sample Bank" : "Demo mobile money"}</td>
                      <td className={`border-b border-line px-1.5 ${c.level === "high" || c.level === "confirmed" ? "font-semibold" : ""}`}
                        title={c.level === "low" ? "Needs 3 different reporters before it can be approved." : undefined}>{c.level}</td>
                      <td className="border-b border-line"><span className={`status-label ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span></td>
                      <td className="border-b border-line">{c.reports}</td>
                      <td className="border-b border-line">
                        {c.reporters >= 3 ? c.reporters : (
                          <span className="inline-flex items-center gap-2 whitespace-nowrap" title="A case needs 3 different reporters">
                            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-saffron" style={{ width: `${(c.reporters / 3) * 100}%` }} /></span>
                            <span className="text-ink-2">{c.reporters} of 3</span>
                          </span>)}
                      </td>
                      <td className="border-b border-line" title={c.channel_names.join(", ") || "no channel named"}>{c.channels}</td>
                      <td className="whitespace-nowrap border-b border-line text-ink-2">{c.sources.join(", ")}</td>
                      <td className="border-b border-line">
                        <span className="flex gap-1.5">
                          {c.status === "ready" && <button type="button" className="btn-fill btn-small" onClick={() => act(c.case_id, "approve")}>Approve</button>}
                          {(c.status === "ready" || c.status === "open") && <button type="button" className="btn-danger btn-small"
                            onClick={() => { if (confirm("Reject this case? It will not be sent.")) act(c.case_id, "reject"); }}>Reject</button>}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <div ref={mapEl} aria-label="Map of channels and accounts" className="card h-[520px] min-[1400px]:h-[calc(100vh-290px)] min-[1400px]:min-h-[320px]" />
              <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] text-ink-2">
                <span><span className="mr-1 inline-block size-2.5 rounded-[2px] border-[1.5px] border-lilac bg-paper" />Channel</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-ink-2" />Account, open</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-saffron" />Ready or waiting</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-leaf" />Sent</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-madder" />Confirmed</span>
              </div>
            </div>
          </div>
        </main>
      )}
    </DeskShell>
  );
}
