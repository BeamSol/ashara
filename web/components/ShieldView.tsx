"use client";
// Shield page. Owner: E5.
// The photo is read into this page, checked on this phone for a person, turned into a
// 64-character code, and dropped. Only {owner_key, kind, code, checked} is ever sent.
// Works offline up to the send step (the person check needs its model once).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Empty, Panel, ReporterPage } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";
import { GRID, readPhoto } from "@/lib/fingerprint";
import { hasPerson, isReady, warmUp } from "@/lib/personcheck";
import { normaliseAccount } from "@/lib/extract";
import { HttpError, key, postJSON, sha256Hex } from "@/lib/ashara";

type Body = { owner_key: string; kind: "photo" | "phone"; code: string; checked?: boolean };
type Stage = "reading" | "checking" | "making" | "done";
const STAGES = ["reading", "checking", "making"] as const;
const STAGE_TEXT = { reading: "step_reading", checking: "step_checking", making: "step_making" } as const;

/** The 17x16 grey grid, drawn big and blocky. This is everything the code is made from. */
function Grid({ grey }: { grey: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(GRID.W, GRID.H);
    grey.forEach((v, i) => { const g = Math.round(v); img.data.set([g, g, g, 255], i * 4); });
    ctx.putImageData(img, 0, 0);
  }, [grey]);
  return <canvas ref={ref} width={GRID.W} height={GRID.H} aria-hidden="true" className="h-[96px] w-[102px] flex-none rounded-lg ring-1 ring-line [image-rendering:pixelated]" />;
}
type Mine = { id: number; kind: string; created_at: string; expires_at: string; status: "on" | "paused" | "expired" };

export default function ShieldView() {
  const { t } = useT();
  const [stage, setStage] = useState<Stage | null>(null);
  const [slow, setSlow] = useState(false);
  const [grid, setGrid] = useState<number[] | null>(null);
  const [refused, setRefused] = useState<"no_person" | "check_unavailable" | null>(null);
  const held = useRef<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [lastBody, setLastBody] = useState<Body | null>(null);
  const pending = useRef<Body | null>(null);
  const sending = useRef(false);
  const [phone, setPhone] = useState("");
  const [numMsg, setNumMsg] = useState<{ key: string; ok: boolean } | null>(null);
  const [mine, setMine] = useState<Mine[]>([]);

  const loadMine = useCallback(async () => {
    const k = localStorage.getItem("ashara_owner_key");
    if (!k) { setMine([]); return; }
    try { setMine(await (await fetch("/api/shield/mine?owner_key=" + encodeURIComponent(k))).json()); } catch {}
  }, []);
  useEffect(() => { loadMine(); }, [loadMine]);
  useEffect(() => {
    // Fetch the person checker while online, so a photo can then be checked with the internet off.
    const saveData = (navigator as any).connection?.saveData;
    if (navigator.onLine && !saveData) { const id = setTimeout(warmUp, 800); return () => clearTimeout(id); }
  }, []);

  const send = useCallback(async () => {
    const body = pending.current;
    if (!body || sending.current) return;
    sending.current = true;
    setLastBody(body);
    try {
      await postJSON("/api/shield/fingerprint", body);
      pending.current = null; setSent(true); setErr(null); loadMine();
    } catch (e) {
      if (e instanceof HttpError && e.status === 429) { setErr("err_limit"); pending.current = null; }
      else setErr("err_offline");
    } finally { sending.current = false; }
  }, [loadMine]);

  useEffect(() => {
    window.addEventListener("online", send);
    return () => window.removeEventListener("online", send);
  }, [send]);

  async function protect(c: string, checked: boolean) {
    setStage("making"); setRefused(null); held.current = null;
    await new Promise((r) => setTimeout(r, 250)); // let the step be seen
    setCode(c); setStage("done");
    pending.current = { owner_key: key("ashara_owner_key"), kind: "photo", code: c, checked };
    await send();
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    let f = e.target.files?.[0] ?? null;
    e.target.value = ""; // forget the file handle
    if (!f) return;
    setErr(null); setSent(false); setCode(null); setGrid(null); setRefused(null); held.current = null;
    setStage("reading");
    let r: Awaited<ReturnType<typeof readPhoto>>;
    try { r = await readPhoto(f); } catch { setStage(null); setErr("err_photo"); return; }
    f = null;
    setGrid(r.grey); setStage("checking"); setSlow(!isReady());
    let found: boolean | null;
    try { found = (await hasPerson(r.small)).person; } catch { found = null; }
    r.small.width = r.small.height = 0; // drop the small copy
    setSlow(false);
    if (found) { await protect(r.code, true); return; }
    held.current = r.code; // kept only until she decides
    setRefused(found === null ? "check_unavailable" : "no_person");
  }

  async function addNumber() {
    setNumMsg(null);
    const a = normaliseAccount(phone);
    if (!a || a.type !== "mobile") { setNumMsg({ key: "err_bad_number", ok: false }); return; }
    const body: Body = { owner_key: key("ashara_owner_key"), kind: "phone", code: await sha256Hex(a.value) };
    setLastBody(body);
    try { await postJSON("/api/shield/fingerprint", body); setPhone(""); setNumMsg({ key: "number_saved", ok: true }); loadMine(); }
    catch (e) { setNumMsg({ key: e instanceof HttpError && e.status === 429 ? "err_limit" : "err_network", ok: false }); }
  }

  async function renew(id: number) {
    try { await postJSON(`/api/shield/fingerprint/${id}/renew`, { owner_key: localStorage.getItem("ashara_owner_key") }); loadMine(); } catch {}
  }

  async function withdraw(id: number) {
    try { await postJSON(`/api/shield/fingerprint/${id}/withdraw`, { owner_key: localStorage.getItem("ashara_owner_key") }); loadMine(); } catch {}
  }

  const aside = (
    <>
      <Panel icon="phone" title={t("shield_number_title")}>
        <p className="mb-3.5 text-sm text-ink-2">{t("shield_number_help")}</p>
        <label htmlFor="phone" className="label">{t("label_phone")}</label>
        <input id="phone" type="tel" inputMode="tel" autoComplete="off" placeholder="0900 000 001" value={phone}
          onChange={(e) => setPhone(e.target.value)} className="field-input mb-3 tabular-nums" />
        {numMsg && <p role="status" className={numMsg.ok ? "msg-ok" : "msg-error"}>{t(numMsg.key)}</p>}
        <button type="button" className="btn w-full" onClick={addNumber}>{t("btn_add_number")}</button>
      </Panel>
      <Panel icon="shield" title={t("protected_items")}>
        {mine.length === 0 ? <Empty icon="shield">{t("nothing_protected")}</Empty> : (
          <ul className="mb-3">
            {mine.map((m) => (
              <li key={m.id} className="border-b border-line py-3 last:border-b-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3">
                    <span className={`badge size-9 ${m.status === "on" ? "bg-leaf-soft text-leaf" : "bg-saffron-soft text-ink"}`}><Icon name={m.kind === "photo" ? "image" : "phone"} className="size-4" /></span>
                    <span>{t(m.kind === "photo" ? "item_photo" : "item_phone")}<br />
                      <small className="text-[12.5px] tabular-nums text-ink-2">{m.status === "on" ? t("protected_until", { date: new Date(m.expires_at).toLocaleDateString() }) : t(m.status === "paused" ? "code_paused" : "code_expired")}</small></span>
                  </span>
                  <button type="button" className="btn btn-small" onClick={() => withdraw(m.id)}>{t("btn_withdraw")}</button>
                </div>
                {m.status !== "paused" && <button type="button" className="linkbtn ml-12 !min-h-8 !py-0 text-[13px]" onClick={() => renew(m.id)}>{t("btn_renew")}</button>}
              </li>
            ))}
          </ul>
        )}
        <Link href="/shield/alerts" className="btn w-full"><Icon name="clock" className="size-5" />{t("alerts_title")}</Link>
      </Panel>
    </>
  );

  return (
    <ReporterPage current="/shield" aside={aside} title={t("shield_title")} intro={t("shield_intro")} chips={[t("help_screenshot_photo").replace(/[.።]$/, "")]}>

      <label className="drop min-h-[210px] flex-col justify-center px-5 py-8 text-center" onPointerDown={warmUp} onFocus={warmUp}>
        <span className="relative mb-2 grid size-20 place-items-center rounded-full bg-paper text-ink shadow-card">
          <span aria-hidden="true" className="absolute -inset-3 rounded-full border-2 border-brand/15" />
          <span aria-hidden="true" className="absolute -inset-6 rounded-full border-2 border-brand/8" />
          <Icon name="fingerprint" className="size-10 text-brand" stroke={1.4} />
        </span>
        <span className="text-lg">{t("shield_fp_button")}</span>
        <span className="max-w-[46ch] text-sm font-normal text-ink-2">{t("shield_fp_help")}</span>
        <span id="offline-tip" className="mt-1 inline-flex max-w-[46ch] items-start gap-1.5 rounded-xl bg-paper/70 px-3 py-2 text-left text-[12.5px] font-normal text-ink-2 ring-1 ring-line">
          <Icon name="shield" className="mt-0.5 size-4 flex-none text-leaf" />{t("shield_offline_tip")}
        </span>
        <input id="photo" type="file" accept="image/*" onChange={onPhoto} className="absolute size-px opacity-0" />
      </label>

      {stage && (
        <div className="mt-5 flex animate-rise items-start gap-4 rounded-stub bg-wash p-4 ring-1 ring-line">
          {grid ? <Grid grey={grid} /> : <span className="h-[96px] w-[102px] flex-none animate-pulse rounded-lg bg-ink-soft" />}
          <div className="min-w-0 flex-1">
            <ol id="steps" className="grid gap-1.5 text-sm">
              {STAGES.map((s, i) => {
                const at = stage === "done" ? 3 : STAGES.indexOf(stage as (typeof STAGES)[number]);
                const stop = refused && s !== "reading";
                const state = stop ? (s === "checking" ? "stop" : "todo") : i < at ? "done" : i === at ? "now" : "todo";
                return (
                  <li key={s} data-state={state} className={`flex items-center gap-2 ${state === "todo" ? "text-ink-3" : "font-semibold"}`}>
                    <span className={`grid size-5 flex-none place-items-center rounded-full ${state === "done" ? "bg-leaf text-on-status" : state === "now" ? "border-2 border-brand border-t-transparent animate-spin" : state === "stop" ? "bg-saffron text-on-status" : "border border-line"}`}>
                      {state === "done" && <Icon name="check" className="size-3" stroke={3} />}
                      {state === "stop" && <span className="text-[11px] font-bold leading-none">!</span>}
                    </span>
                    {t(STAGE_TEXT[s])}
                  </li>
                );
              })}
            </ol>
            {slow && <p className="mt-1.5 text-[12.5px] text-ink-2">{t("check_first_time")}</p>}
            {grid && <p className="mt-2 text-[12.5px] text-ink-2">{t("grid_caption")}</p>}
          </div>
        </div>
      )}

      {refused && (
        <div id="refused" className="msg-wait">
          <p className="font-semibold">{t(refused)}</p>
          <button type="button" id="shows-me" className="linkbtn" onClick={() => held.current && protect(held.current, false)}>{t("btn_shows_me")}</button>
          <p className="text-[12.5px] text-ink-2">{t("shows_me_note")}</p>
        </div>
      )}
      {err && <p role="alert" id="err" className="msg-error">{t(err)}</p>}

      {code && (
        <div role="status">
          <div className="mt-6 mb-4 grid animate-rise grid-cols-2 gap-3">
            <div className="rounded-stub bg-leaf-soft px-4 py-4 ring-1 ring-leaf/20">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-leaf"><Icon name="image" className="size-4" />{t("photo_sent")}</div>
              <div className="whitespace-nowrap text-[22px] font-semibold leading-tight tabular-nums text-leaf">{t("n_bytes", { n: 0 })}</div>
            </div>
            <div className="rounded-stub bg-lilac-soft px-4 py-4 ring-1 ring-lilac/20">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-lilac"><Icon name="fingerprint" className="size-4" />{t("code_sent")}</div>
              <div id="code-bytes" className="whitespace-nowrap text-[22px] font-semibold leading-tight tabular-nums">{sent ? t("n_bytes", { n: code.length / 2 }) : "–"}</div>
            </div>
          </div>
          <div id="code" className="mb-4 grid grid-cols-4 gap-1.5 text-[13px] font-semibold tracking-[0.04em] tabular-nums text-ink-2 sm:text-sm">
            {Array.from({ length: 16 }, (_, i) => <span key={i} className="rounded-lg bg-wash py-1.5 text-center ring-1 ring-line">{code.slice(i * 4, i * 4 + 4)}</span>)}
          </div>
          {sent && <p className="msg-ok flex items-start gap-2.5"><span className="mt-0.5 text-leaf"><Icon name="check" className="size-[18px]" stroke={2.4} /></span>{t("shield_done")}</p>}
        </div>
      )}
      {code && !sent && err === "err_offline" && <button type="button" id="retry" className="btn" onClick={send}>{t("btn_send_code")}</button>}

      {lastBody && (
        <details className="mt-4 rounded-2xl bg-wash px-4 ring-1 ring-line open:pb-4">
          <summary className="flex min-h-tap cursor-pointer items-center gap-2 font-semibold"><Icon name="eye" className="size-5" />{t("what_sent")}</summary>
          <pre className="m-0 whitespace-pre-wrap break-all rounded-tight bg-[#1E1624] p-3.5 text-[12px] text-[#EBDDF0]">
            {"POST /api/shield/fingerprint\nContent-Type: application/json\n\n" + JSON.stringify(lastBody, null, 1)}
          </pre>
        </details>
      )}
    </ReporterPage>
  );
}
