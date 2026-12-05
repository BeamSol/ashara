"use client";
// Reviewer dashboard: queue table and map. Owner: E3.
import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "./Chrome";
import { DeskLogin } from "./DeskLogin";
import { fmtAccount } from "@/lib/gasha";

type Case = { case_id: number; account: string; type: string; provider: string | null; level: string; status: string;
  reports: number; reporters: number; channels: number; channel_names: string[]; sources: string[] };
type Queue = { cases: Case[]; chain: { ok: boolean; length: number; end?: string; broken_at?: number } };
type Graph = { nodes: any[]; edges: any[] };

const STATUS: Record<string, [string, string]> = {
  open: ["open", ""], ready: ["ready", "status-wait"], approved: ["approved", "status-wait"], sent: ["sent", "status-done"],
  confirmed: ["confirmed", "status-danger"], not_confirmed: ["not confirmed", ""], rejected: ["rejected", ""],
};

export default function ReviewView() {
  const [rk, setRk] = useState<string | null>(null);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [q, setQ] = useState<Queue | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState("");
  const mapEl = useRef<HTMLDivElement>(null);
  const vis = useRef<{ net: any; nodes: any; edges: any } | null>(null);

  useEffect(() => { setRk(sessionStorage.getItem("gasha_reviewer_key")); }, []);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const r = await fetch(path, { ...init, headers: { "X-Reviewer-Key": rk ?? "" } });
    if (r.status === 401) { sessionStorage.removeItem("gasha_reviewer_key"); setRk(null); setLoginErr("That key was not accepted."); throw new Error("401"); }
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || String(r.status));
    return d;
  }, [rk]);

  const drawGraph = useCallback(async (g: Graph) => {
    const css = getComputedStyle(document.documentElement), C = (v: string) => css.getPropertyValue(v).trim();
    const colour = (s: string) => ({ ready: C("--color-saffron"), approved: C("--color-saffron"), sent: C("--color-leaf"), confirmed: C("--color-madder") } as Record<string, string>)[s] || C("--color-ink-2");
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
        color: { background: C("--color-paper"), border: C("--color-ink") }, font: { color: C("--color-ink"), size: 16, face: "system-ui" } });
      else nodes.update({ id: n.id, label: fmtAccount(n.label), shape: "dot", size: 8 + Math.min(22, n.reports * 3),
        color: { background: colour(n.status), border: colour(n.status) }, font: { color: C("--color-ink"), size: 15, face: "system-ui" },
        title: `${n.reports} reports, ${n.status}, level ${n.level}` });
    }
    nodes.getIds().forEach((id: string) => { if (!seen.has(id)) nodes.remove(id); });
    const es = new Set<string>();
    for (const e of g.edges) { const id = e.from + ">" + e.to; es.add(id); edges.update({ id, from: e.from, to: e.to, width: Math.min(5, e.reports), color: { color: C("--color-line") } }); }
    edges.getIds().forEach((id: string) => { if (!es.has(id)) edges.remove(id); });
    if (added && vis.current) { net.setOptions({ physics: true }); net.stabilize(150); net.once("stabilized", () => net.setOptions({ physics: false })); }
  }, []);

  const refresh = useCallback(async () => {
    if (!rk) return;
    try {
      const [queue, graph] = await Promise.all([api("/api/queue"), api("/api/graph")]);
      setQ(queue); setErr(null); setUpdated(new Date().toLocaleTimeString()); drawGraph(graph);
    } catch (e: any) { if (e.message !== "401") setErr("Could not reach the service."); }
  }, [rk, api, drawGraph]);

  useEffect(() => { if (!rk) return; refresh(); const id = setInterval(refresh, 5000); return () => clearInterval(id); }, [rk, refresh]);

  async function act(id: number, what: "approve" | "reject") {
    setErr(null);
    try { await api(`/api/case/${id}/${what}`, { method: "POST" }); } catch (e: any) { if (e.message !== "401") setErr(e.message); }
    refresh();
  }

  return (
    <>
      <Header nav={false} wide sub="Review" home="/review" />
      {!rk ? (
        <DeskLogin title="Reviewer sign-in" label="Reviewer key" button="Open the queue" error={loginErr}
          onKey={(k) => { sessionStorage.setItem("gasha_reviewer_key", k); setLoginErr(null); setRk(k); }} />
      ) : (
        <main className="px-4 pt-5 pb-8 md:px-6">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h1 className="text-lg">Queue</h1>
            {q && <span className="text-sm text-ink-2">{q.chain.ok ? `Chain intact: ${q.chain.length} reports, end ${q.chain.end!.slice(0, 8)}…${q.chain.end!.slice(-4)}` : `Chain broken at report ${q.chain.broken_at}`}</span>}
            <span className="text-sm text-ink-2">{updated && `Updated ${updated}`}</span>
          </div>
          {err && <p role="alert" className="msg-error">{err}</p>}
          <div className="grid grid-cols-1 gap-6 min-[1100px]:grid-cols-[minmax(0,1fr)_340px]">
            <div className="max-h-[calc(100vh-210px)] overflow-auto rounded-tight border border-line bg-paper">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead><tr>{["Account", "Level", "Status", "Reports", "Reporters", "Channels", "From", ""].map((h) =>
                  <th key={h} className="sticky top-0 z-[1] h-10 whitespace-nowrap border-b border-line bg-paper px-1.5 text-left font-semibold text-ink-2">{h}</th>)}</tr></thead>
                <tbody>
                  {q?.cases.map((c) => (
                    <tr key={c.case_id} className="even:bg-wash">
                      <td className="h-10 whitespace-nowrap border-b border-line px-1.5" title={`${c.provider ?? "unknown provider"}, ${c.type}`}>{fmtAccount(c.account)}</td>
                      <td className={`border-b border-line px-1.5 ${c.level === "high" || c.level === "confirmed" ? "font-semibold" : ""}`}
                        title={c.level === "low" ? "Needs 3 different reporters before it can be approved." : undefined}>{c.level}</td>
                      <td className="border-b border-line px-1.5"><span className={`status-label ${STATUS[c.status][1]}`}>{STATUS[c.status][0]}</span></td>
                      <td className="border-b border-line px-1.5">{c.reports}</td>
                      <td className="border-b border-line px-1.5">{c.reporters}</td>
                      <td className="border-b border-line px-1.5" title={c.channel_names.join(", ") || "no channel named"}>{c.channels}</td>
                      <td className="whitespace-nowrap border-b border-line px-1.5 text-ink-2">{c.sources.join(", ")}</td>
                      <td className="border-b border-line px-1.5">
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
              <div ref={mapEl} aria-label="Map of channels and accounts" className="h-[520px] rounded-tight border border-line bg-paper min-[1100px]:h-[calc(100vh-210px)]" />
              <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] text-ink-2">
                <span><span className="mr-1 inline-block size-2.5 rounded-[2px] border-[1.5px] border-ink bg-paper" />Channel</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-ink-2" />Account, open</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-saffron" />Ready or waiting</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-leaf" />Sent</span>
                <span><span className="mr-1 inline-block size-2.5 rounded-full bg-madder" />Confirmed</span>
              </div>
            </div>
          </div>
        </main>
      )}
    </>
  );
}
