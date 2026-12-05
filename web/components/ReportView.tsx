"use client";
// Report page: check, correct, send, receipt; screenshot fingerprint, vault, optional crop. Owner: E1.
// The screenshot never leaves the page. Only its SHA-256 is sent, and a small crop
// only if the crop switch is on.
import { useCallback, useEffect, useRef, useState } from "react";
import { ReporterPage, Panel, Empty } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";
import { extract, normaliseAccount } from "@/lib/extract";
import { fmtAccount, group, HttpError, key, postJSON, sha256Hex } from "@/lib/ashara";
import * as vault from "@/lib/vault";
import Link from "next/link";

const CROP_MAX = 58_000; // service limit is 60 000 bytes
type Row = { account: string; provider: string };
type Msg = { key?: string; text?: string; kind: "error" | "ok" } | null;
type Rect = { x: number; y: number; w: number; h: number };

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="relative mb-8 pl-12">
      <span aria-hidden="true" className="absolute top-[-4px] left-0 grid size-8 place-items-center rounded-full bg-brand text-[13.5px] font-semibold text-white shadow-lift">{n}</span>
      {n < 3 && <span aria-hidden="true" className="absolute top-8 bottom-[-28px] left-[15px] w-0.5 rounded-full bg-line" />}
      {children}
    </div>
  );
}

function Message({ m }: { m: Msg }) {
  const { t } = useT();
  if (!m) return null;
  return <p role="alert" className={m.kind === "error" ? "msg-error" : "msg-ok"}>{m.key ? t(m.key) : m.text}</p>;
}

type ChState = "idle" | "checking" | "found" | "not_found" | "bad" | "unchecked";
type Ch = { state: ChState; kind?: string; username?: string };

/** '@Name', 't.me/Name' or a full t.me link -> '@name' (same rule as the server's tgcheck.py). */
function normaliseUsername(raw: string): string | null {
  let s = raw.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/(?:s\/)?([^/?#]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, "").toLowerCase();
  return /^[a-z][a-z0-9_]{3,31}$/.test(s) ? "@" + s : null;
}

/** Ask our server whether the username exists on Telegram (the server reads t.me, not this phone). */
async function checkChannel(raw: string): Promise<Ch> {
  const u = normaliseUsername(raw);
  if (!u) return { state: "bad" };
  try {
    const r = await (await fetch("/api/channel/check?u=" + encodeURIComponent(u))).json();
    if (r.exists === true) return { state: "found", kind: r.kind, username: u };
    if (r.exists === false) return { state: "not_found", username: u };
  } catch {}
  return { state: "unchecked", username: u };
}

const CH_MSG: Record<string, string> = { checking: "ch_checking", not_found: "ch_not_found", bad: "ch_bad_format", unchecked: "ch_unchecked" };

export default function ReportView() {
  const { t } = useT();
  const [text, setText] = useState("");
  const [kind, setKind] = useState<"sale" | "blackmail" | null>(null);
  const [channel, setChannel] = useState("");
  const [ch, setCh] = useState<Ch>({ state: "idle" });
  const chFor = useRef("");
  async function verifyChannel(v: string): Promise<Ch> {
    if (!v.trim()) { setCh({ state: "idle" }); return { state: "idle" }; }
    chFor.current = v; setCh({ state: "checking" });
    const r = await checkChannel(v);
    if (chFor.current === v) setCh(r); // ignore an answer for text that has since changed
    return r;
  }
  const [rows, setRows] = useState<Row[] | null>(null);
  const [price, setPrice] = useState("");
  const [formErr, setFormErr] = useState<Msg>(null);
  const [sendErr, setSendErr] = useState<Msg>(null);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState<{ code: string; kind: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // screenshot
  const [file, setFile] = useState<File | null>(null);
  const [sha, setSha] = useState<string | null>(null);
  const [keepOpen, setKeepOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [keepMsg, setKeepMsg] = useState<Msg>(null);
  const [cropOn, setCropOn] = useState(false);
  const [crop, setCrop] = useState<string | null>(null);
  const bmp = useRef<ImageBitmap | null>(null);
  const rect = useRef<Rect | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const foundRef = useRef<HTMLElement>(null);

  // vault list
  const [items, setItems] = useState<vault.VaultItem[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [vaultPin, setVaultPin] = useState("");
  const [vaultMsg, setVaultMsg] = useState<Msg>(null);
  const [viewer, setViewer] = useState<string | null>(null);

  const loadVault = useCallback(async () => { try { setItems(await vault.list()); } catch { setItems([]); } }, []);
  useEffect(() => { loadVault(); }, [loadVault]);

  function forgetScreenshot() {
    setFile(null); setSha(null); setCrop(null); setCropOn(false); setKeepOpen(false); setKeepMsg(null);
    rect.current = null; bmp.current?.close(); bmp.current = null;
  }

  async function onShot(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    forgetScreenshot();
    setFile(f);
    setSha(await sha256Hex(new Uint8Array(await f.arrayBuffer())));
  }

  function check() {
    setFormErr(null);
    if (!text.trim() && !file) { setFormErr({ key: "err_no_text", kind: "error" }); return; }
    const found = extract(text);
    setRows(found.accounts.length ? found.accounts.map((a) => ({ account: fmtAccount(a.value), provider: a.provider ?? "" }))
                                  : [{ account: "", provider: found.provider ?? "" }]);
    setSendErr(found.accounts.length ? null : { key: !text.trim() && file ? "err_no_text_shot" : "err_no_account", kind: "error" });
    setPrice(found.prices.length ? String(found.prices[0]) : "");
    setTimeout(() => foundRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function send() {
    setSendErr(null);
    if (!kind) { setSendErr({ key: "err_no_kind", kind: "error" }); return; }
    const accounts = (rows ?? []).map((r) => normaliseAccount(r.account)).filter(Boolean).map((a) => a!.value);
    if (!accounts.length) { setSendErr({ key: "err_no_account", kind: "error" }); return; }
    let chan = "";
    if (channel.trim()) {
      const c = await verifyChannel(channel);
      if (c.state === "bad" || c.state === "not_found") {
        setSendErr({ key: CH_MSG[c.state], kind: "error" });
        document.getElementById("channel")?.focus();
        return;
      }
      chan = c.username ?? "";
    }
    const p = parseInt(price.replace(/[^\d]/g, ""), 10);
    setSending(true);
    try {
      const out = await postJSON<{ receipt_code: string }>("/api/report", {
        source: "web", kind, channel: chan, text: text.trim(), accounts,
        prices: isNaN(p) ? [] : [p], image_sha256: sha, crop: cropOn && crop ? crop : null,
        reporter_key: key("ashara_reporter_key"),
      });
      forgetScreenshot();
      setReceipt({ code: out.receipt_code, kind });
      window.scrollTo(0, 0);
    } catch (e) {
      setSendErr(e instanceof HttpError && e.status === 413 ? { text: e.message, kind: "error" } : { key: "err_network", kind: "error" });
    } finally { setSending(false); }
  }

  async function lockShot() {
    if (!/^\d{4,12}$/.test(pin)) { setKeepMsg({ key: "err_pin", kind: "error" }); return; }
    await vault.lock(file!, pin);
    setPin(""); setKeepMsg({ key: "vault_saved", kind: "ok" });
    loadVault();
  }

  async function openItem(id: number) {
    try {
      const blob = await vault.unlock(id, vaultPin);
      setVaultPin(""); setOpenId(null); setVaultMsg(null);
      setViewer(URL.createObjectURL(blob));
    } catch { setVaultPin(""); setVaultMsg({ key: "vault_wrong_pin", kind: "error" }); }
  }

  async function clearVault() {
    if (!confirm(t("vault_delete_confirm"))) return;
    await vault.clear(); setVaultMsg({ key: "vault_deleted", kind: "ok" }); loadVault();
  }

  // ---------- crop ----------
  const paint = useCallback(() => {
    const c = canvas.current, b = bmp.current;
    if (!c || !b) return;
    const ctx = c.getContext("2d")!, r = rect.current;
    ctx.drawImage(b, 0, 0, c.width, c.height);
    if (!r) return;
    const css = getComputedStyle(document.documentElement);
    ctx.save();
    ctx.globalAlpha = 0.55; ctx.fillStyle = css.getPropertyValue("--paper");
    ctx.beginPath(); ctx.rect(0, 0, c.width, c.height); ctx.rect(r.x, r.y, r.w, r.h); ctx.fill("evenodd");
    ctx.globalAlpha = 1; ctx.strokeStyle = css.getPropertyValue("--ink"); ctx.lineWidth = 3;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  }, []);

  useEffect(() => {
    if (!cropOn || !file) return;
    (async () => {
      if (!bmp.current) bmp.current = await createImageBitmap(file, { imageOrientation: "from-image" });
      const c = canvas.current!, b = bmp.current, k = Math.min(1, 1080 / b.width);
      c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
      paint();
    })();
  }, [cropOn, file, paint]);

  const start = useRef<{ x: number; y: number } | null>(null);
  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvas.current!, b = c.getBoundingClientRect();
    return { x: (e.clientX - b.left) * c.width / b.width, y: (e.clientY - b.top) * c.height / b.height };
  }
  function exportCrop() {
    const c = canvas.current!, r = rect.current!, b = bmp.current!, k = b.width / c.width;
    const sw = r.w * k, sh = r.h * k, scale = Math.min(1, 800 / sw);
    let out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(sw * scale)); out.height = Math.max(1, Math.round(sh * scale));
    out.getContext("2d")!.drawImage(b, r.x * k, r.y * k, sw, sh, 0, 0, out.width, out.height);
    let q = 0.75, url = out.toDataURL("image/jpeg", q);
    while (url.length * 0.75 > CROP_MAX && q > 0.2) { q -= 0.1; url = out.toDataURL("image/jpeg", q); }
    while (url.length * 0.75 > CROP_MAX) {
      const s = document.createElement("canvas"); s.width = Math.round(out.width * 0.7); s.height = Math.round(out.height * 0.7);
      s.getContext("2d")!.drawImage(out, 0, 0, s.width, s.height); out = s; url = out.toDataURL("image/jpeg", q);
    }
    setCrop(url);
  }

  async function copyCode() {
    const code = receipt?.code ?? "";
    try { await navigator.clipboard.writeText(code); }
    catch {
      // older phones, or a page not on https: select the code and use the old copy command
      const el = document.getElementById("receipt-code");
      if (el) { const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel?.removeAllRanges(); sel?.addRange(r); }
      try { document.execCommand("copy"); } catch {}
    }
    setCopied(true); setTimeout(() => setCopied(false), 2500);
  }

  // ---------- receipt ----------
  if (receipt) {
    return (
      <ReporterPage current="/report" aside={null} title={t("receipt_title")} chips={[t("trust_anonymous"), t("trust_private")]}>
        <div role="status" className="relative mb-6 animate-rise overflow-hidden rounded-stub bg-paper shadow-card ring-1 ring-line">
          <div className="flex items-center gap-3 bg-leaf px-5 py-3.5 text-on-status">
            <span className="grid size-9 place-items-center rounded-full bg-paper text-leaf"><Icon name="check" className="size-5" stroke={2.4} /></span>
            <span className="font-semibold">{t("track_received")}</span>
          </div>
          <div className="px-5 pt-5 pb-6 text-center">
            <span className="text-sm text-ink-2">{t("label_code")}</span>
            <p id="receipt-code" className="mt-1 select-all text-[30px] font-semibold leading-tight tracking-[0.08em] tabular-nums">{receipt.code}</p>
            <button type="button" id="copy-code" onClick={copyCode}
              className={`btn btn-small mt-3 ${copied ? "!border-leaf/40 !bg-leaf-soft !text-leaf" : ""}`}>
              <Icon name={copied ? "check" : "copy"} className="size-4" stroke={copied ? 2.6 : 1.6} />{t(copied ? "code_copied" : "btn_copy_code")}
            </button>
          </div>
          <div aria-hidden="true" className="relative">
            <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-wash ring-1 ring-line" />
            <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-wash ring-1 ring-line" />
            <hr className="mx-5 border-0 border-t-2 border-dashed border-line" />
          </div>
          <div className="px-5 pt-5 pb-5">
            <p className="mb-3">{t("report_received", { code: receipt.code })}</p>
            <p className="flex items-start gap-2 text-sm text-ink-2"><Icon name="key" className="mt-0.5 size-[18px]" />{t("receipt_keep")}</p>
          </div>
        </div>
        {receipt.kind === "blackmail" && <p className="msg-error">{t("blackmail_first_aid")}</p>}
        <button type="button" className="linkbtn" onClick={() => location.reload()}>{t("btn_new_report")}</button>
      </ReporterPage>
    );
  }

  const aside = (
    <>
      <Panel icon="lock" title={t("vault_title")}>
        <p className="mb-3.5 text-sm text-ink-2">{t("vault_help")}</p>
        {items.length === 0 ? <Empty icon="image">{t("vault_empty")}</Empty> : (
          <ul className="mb-4">
            {items.map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
                <span className="flex items-center gap-3 text-sm tabular-nums"><span className="badge size-9 bg-wash"><Icon name="lock" className="size-4" /></span><span>{new Date(it.created_at).toLocaleString()}<br />
                  <small className="text-ink-2">{group(it.sha256.slice(0, 16), 4)}</small></span></span>
                {openId === it.id ? (
                  <span className="flex gap-2">
                    <input aria-label={t("vault_pin_label")} type="password" inputMode="numeric" maxLength={12} autoFocus
                      value={vaultPin} onChange={(e) => setVaultPin(e.target.value)} className="field-input !min-h-9 w-[7em] !py-1" />
                    <button type="button" className="btn btn-small" onClick={() => openItem(it.id)}>{t("btn_open")}</button>
                  </span>
                ) : (
                  <button type="button" className="btn btn-small" onClick={() => { setOpenId(it.id); setVaultPin(""); }}>{t("btn_open")}</button>
                )}
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && <button type="button" className="btn-danger btn-small" onClick={clearVault}>{t("btn_delete_all")}</button>}
        <Message m={vaultMsg} />
      </Panel>
      <Panel icon="shield" title={t("nav_shield")}>
        <p className="mb-2.5 text-sm text-ink-2">{t("shield_intro")}</p>
        <Link href="/shield" className="btn w-full"><Icon name="fingerprint" className="size-5" />{t("btn_choose_photo")}</Link>
      </Panel>
    </>
  );

  return (
    <ReporterPage current="/report" aside={aside} title={t("report_title")} intro={t("report_intro")} chips={[t("trust_anonymous"), t("trust_private")]}>

      <Step n={1}>
        <label htmlFor="text" className="label">{t("label_text")}</label>
        <textarea id="text" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false}
          className="field-input min-h-[132px] resize-y" />
      </Step>

      <Step n={2}>
        <fieldset>
          <legend className="label">{t("label_kind")}</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([["sale", "image", "kind_sale"], ["blackmail", "phone", "kind_blackmail"]] as const).map(([v, icon, k]) => (
              <label key={v} className="group relative flex min-h-[64px] cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-line bg-paper px-3.5 py-3 text-sm font-semibold transition-colors hover:border-ink-3 has-checked:border-brand has-checked:bg-brand-soft/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                <input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} className="peer absolute size-px opacity-0" />
                <span className={`grid size-10 flex-none place-items-center rounded-xl ${v === "sale" ? "bg-brand-soft text-brand" : "bg-lilac-soft text-lilac"}`}>
                  <Icon name={icon} className="size-6" />
                </span>
                <span className="flex-1 leading-snug">{t(k)}</span>
                <span className="grid size-6 flex-none place-items-center rounded-full border-2 border-line text-transparent group-has-checked:border-brand group-has-checked:bg-brand group-has-checked:text-white">
                  <Icon name="check" className="size-3.5" stroke={3} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Step>

      <Step n={3}>
        <div className="mb-4.5">
          <label htmlFor="channel" className="label">{t("label_channel")}</label>
          <input id="channel" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="@channel_name" value={channel}
            onChange={(e) => { setChannel(e.target.value); chFor.current = ""; setCh({ state: "idle" }); }}
            onBlur={() => verifyChannel(channel)} autoComplete="off" aria-describedby="channel-check"
            className={`field-input ${ch.state === "not_found" || ch.state === "bad" ? "!border-madder" : ch.state === "found" ? "!border-leaf" : ""}`} />
          <p id="channel-check" role="status" data-state={ch.state}
            className={`mt-1.5 flex items-start gap-1.5 text-[13px] ${ch.state === "found" ? "font-semibold text-leaf" : ch.state === "not_found" || ch.state === "bad" ? "font-semibold text-madder" : "text-ink-2"}`}>
            {ch.state === "found" && <Icon name="check" className="mt-0.5 size-4 flex-none" stroke={2.6} />}
            {ch.state === "idle" ? t("help_channel") : ch.state === "found" ? <span>{t("ch_found_" + ch.kind)} <span className="tabular-nums">{ch.username}</span></span> : t(CH_MSG[ch.state])}
          </p>
        </div>
        <span className="label">{t("label_screenshot")}</span>
        <label className="drop">
          <span className="grid size-12 flex-none place-items-center rounded-2xl bg-paper text-ink shadow-card"><Icon name="image" className="size-6" /></span>
          <span className="flex-1">{t("btn_choose_screenshot")}{file && <small className="mt-0.5 block truncate text-sm font-normal text-ink-2">{file.name}</small>}</span>
          <input id="shot" type="file" accept="image/*" onChange={onShot} className="absolute size-px opacity-0" />
        </label>
        <p className="mt-3 flex items-start gap-2.5 rounded-tight bg-leaf-soft px-3.5 py-2.5 text-sm text-ink"><span className="mt-0.5 text-leaf"><Icon name="lock" className="size-[18px]" /></span>{t("help_screenshot")}</p>

        {file && (
          <div className="mt-4 rounded-2xl bg-wash px-4 py-3">
            <p className="mt-2.5 mb-1 text-sm tabular-nums text-ink-2">SHA-256 {sha ? group(sha.slice(0, 16), 4) + " …" : "…"}</p>
            {!keepOpen ? (
              <button type="button" id="keep-btn" className="linkbtn" onClick={() => setKeepOpen(true)}>{t("btn_keep_safe")}</button>
            ) : (
              <div className="my-2">
                <label htmlFor="pin" className="label">{t("vault_pin_label")}</label>
                <input id="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={pin}
                  onChange={(e) => setPin(e.target.value)} className="field-input max-w-[12em]" />
                <p className="help">{t("vault_pin_help")} {t("vault_pin_warning")}</p>
                <button type="button" id="lock-btn" className="btn mt-2.5" onClick={lockShot}><Icon name="lock" />{t("btn_lock")}</button>
                <Message m={keepMsg} />
              </div>
            )}
            <label className="flex min-h-tap items-center gap-3">
              <input id="crop-on" type="checkbox" checked={cropOn} onChange={(e) => setCropOn(e.target.checked)} className="size-[22px] flex-none accent-[var(--brand)]" />
              {t("crop_switch")}
            </label>
            {cropOn && (
              <div>
                <p className="help">{t("crop_help")}</p>
                <canvas ref={canvas} id="crop-canvas" className="my-3 block h-auto w-full touch-none rounded-tight border border-line"
                  onPointerDown={(e) => { start.current = pos(e); e.currentTarget.setPointerCapture(e.pointerId); }}
                  onPointerMove={(e) => {
                    if (!start.current) return;
                    const p = pos(e), s = start.current;
                    rect.current = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
                    paint();
                  }}
                  onPointerUp={() => { start.current = null; if (rect.current && rect.current.w > 8 && rect.current.h > 8) exportCrop(); }} />
                {crop && <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={crop} alt="" className="my-2 block max-w-full rounded-tight border border-line" />
                  <p id="crop-meta" className="text-sm tabular-nums text-ink-2">{t("n_bytes", { n: Math.round(crop.length * 0.75).toLocaleString() })}</p>
                  <button type="button" className="linkbtn" onClick={() => { rect.current = null; setCrop(null); paint(); }}>{t("btn_clear_crop")}</button>
                </>}
              </div>
            )}
          </div>
        )}
      </Step>

      <Message m={formErr} />
      <button type="button" id="check-btn" className={rows ? "linkbtn" : "btn-primary"} onClick={check}>{t("btn_check")}</button>

      {rows && (
        <section ref={foundRef} className="mt-8 animate-rise rounded-stub bg-wash px-4 py-5 ring-1 ring-line md:p-6">
          <h2 className="mb-1 flex items-center gap-3 text-lg"><span className="badge bg-paper"><Icon name="search" className="size-5" /></span>{t("found_title")}</h2>
          <p className="mb-4 text-sm text-ink-2">{t("found_help")}</p>
          {rows.map((r, i) => (
            <div key={i} className="mb-3 grid gap-3 rounded-2xl bg-paper p-4 shadow-card sm:grid-cols-[3fr_2fr]">
              <div>
                <label htmlFor={`acct${i}`} className="mb-1 block text-sm font-semibold">{t("label_account")}</label>
                <input id={`acct${i}`} className="acct field-input text-lg font-semibold tracking-[0.02em] tabular-nums" type="text" inputMode="tel" autoComplete="off"
                  value={r.account} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, account: e.target.value } : x))} />
              </div>
              <div>
                <label htmlFor={`prov${i}`} className="mb-1 block text-sm font-semibold">{t("label_provider")}</label>
                <input id={`prov${i}`} className="field-input" type="text" autoComplete="off"
                  value={r.provider} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, provider: e.target.value } : x))} />
              </div>
            </div>
          ))}
          <button type="button" className="linkbtn" onClick={() => setRows([...rows, { account: "", provider: "" }])}>{t("btn_add_account")}</button>
          <div className="mt-3 mb-4 max-w-[14em]">
            <label htmlFor="price" className="label">{t("label_price")}</label>
            <input id="price" type="text" inputMode="numeric" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} className="field-input tabular-nums" />
          </div>
          <Message m={sendErr} />
          <button type="button" id="send-btn" className="btn-primary" disabled={sending} onClick={send}>{sending ? t("sending") : t("btn_send")}</button>
        </section>
      )}

      {viewer && (
        <div className="fixed inset-0 z-[60] overflow-auto bg-paper p-4">
          <button type="button" className="btn btn-small" onClick={() => { URL.revokeObjectURL(viewer); setViewer(null); }}>{t("btn_close")}</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img id="viewer-img" src={viewer} alt="" className="my-3 block max-w-full" />
        </div>
      )}
    </ReporterPage>
  );
}
