"use client";
// Shield page. Owner: E5.
// The photo is read into this page, turned into a 64-character code, and dropped.
// Only {owner_key, kind, code} is ever sent. Works offline up to the send step.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Empty, Panel, ReporterPage } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";
import { fingerprintBlob } from "@/lib/fingerprint";
import { normaliseAccount } from "@/lib/extract";
import { HttpError, key, postJSON, sha256Hex } from "@/lib/ashara";

type Body = { owner_key: string; kind: "photo" | "phone"; code: string };
type Mine = { id: number; kind: string; created_at: string; expires_at: string; status: "on" | "paused" | "expired" };

export default function ShieldView() {
  const { t } = useT();
  const [working, setWorking] = useState(false);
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

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    let f = e.target.files?.[0] ?? null;
    e.target.value = ""; // forget the file handle
    if (!f) return;
    setErr(null); setSent(false); setCode(null); setWorking(true);
    let c: string;
    try { c = await fingerprintBlob(f); } catch { setWorking(false); setErr("err_photo"); return; }
    f = null;
    setWorking(false); setCode(c);
    pending.current = { owner_key: key("ashara_owner_key"), kind: "photo", code: c };
    await send();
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

      <label className="drop min-h-[210px] flex-col justify-center px-5 py-8 text-center">
        <span className="relative mb-2 grid size-20 place-items-center rounded-full bg-paper text-ink shadow-card">
          <span aria-hidden="true" className="absolute -inset-3 rounded-full border-2 border-brand/15" />
          <span aria-hidden="true" className="absolute -inset-6 rounded-full border-2 border-brand/8" />
          <Icon name="fingerprint" className="size-10 text-brand" stroke={1.4} />
        </span>
        <span className="text-lg">{t("btn_choose_photo")}</span>
        <span className="text-sm font-normal text-ink-2">{t("help_screenshot_photo")}</span>
        <input id="photo" type="file" accept="image/*" onChange={onPhoto} className="absolute size-px opacity-0" />
      </label>

      {working && <p className="msg">{t("shield_working")}</p>}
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
