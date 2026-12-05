"use client";
import { useState } from "react";
import { ReporterPage } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";

const MAP: Record<string, [string, string]> = {
  "received": ["status_received", "msg-wait"], "under review": ["status_under_review", "msg-wait"],
  "sent to provider": ["status_sent", "msg-ok"], "confirmed": ["status_confirmed", "msg-error"],
  "closed": ["status_closed", "msg"],
};

export default function StatusView() {
  const { t } = useT();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null); setStatus(null);
    const c = code.replace(/\s/g, "").toUpperCase();
    if (!c) { setErr("err_no_code"); return; }
    try {
      const r = await fetch("/api/status/" + encodeURIComponent(c));
      if (r.status === 404) { setErr("err_code_unknown"); return; }
      if (!r.ok) throw new Error();
      setStatus((await r.json()).status);
    } catch { setErr("err_network"); }
  }

  return (
    <ReporterPage current="/status">
      <h1 className="mb-3 text-xl">{t("status_title")}</h1>
      <p className="mb-7 text-ink-2">{t("status_intro")}</p>
      <form onSubmit={submit} noValidate>
        <div className="mb-4.5">
          <label htmlFor="code" className="label">{t("label_code")}</label>
          <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters"
            spellCheck={false} maxLength={12} placeholder="XXXX-XXXX"
            className="field-input max-w-[14em] text-[24px] font-semibold tracking-[0.08em] uppercase tabular-nums" />
        </div>
        {err && <p role="alert" className="msg-error">{t(err)}</p>}
        <button type="submit" className="btn-primary"><Icon name="search" />{t("btn_check_status")}</button>
      </form>
      {status && <p role="status" id="sentence" className={MAP[status][1]}>{t(MAP[status][0])}</p>}
    </ReporterPage>
  );
}
