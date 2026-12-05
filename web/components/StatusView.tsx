"use client";
import { useState } from "react";
import { ReporterPage } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";

// Steps of a report, in order. "closed" sits outside the line.
const TRACK = ["track_received", "track_review", "track_sent", "track_confirmed"];
const STEP: Record<string, number> = { "received": 0, "under review": 1, "sent to provider": 2, "confirmed": 3 };

function Tracker({ at }: { at: number }) {
  const { t } = useT();
  return (
    <ol className="my-6 grid grid-cols-4 gap-1">
      {TRACK.map((k, i) => {
        const done = i < at || at === 3, now = i === at && at !== 3;
        return (
          <li key={k} className="relative flex flex-col items-center gap-2 text-center" aria-current={now ? "step" : undefined}>
            {i > 0 && <span aria-hidden="true" className={`absolute top-[15px] right-1/2 h-[3px] w-full rounded-full ${i <= at ? (at === 3 ? "bg-madder" : "bg-leaf") : "bg-line"}`} />}
            <span className={`relative grid size-8 place-items-center rounded-full text-sm font-semibold ${
              done ? (at === 3 ? "bg-madder text-on-status" : "bg-leaf text-on-status") : now ? "bg-saffron text-ink ring-4 ring-saffron-soft" : "bg-paper text-ink-3 ring-2 ring-line"}`}>
              {done ? <Icon name="check" className="size-4" stroke={2.6} /> : i + 1}
            </span>
            <span className={`text-[12px] leading-tight ${now || done ? "font-semibold text-ink" : "text-ink-3"}`}>{t(k)}</span>
          </li>
        );
      })}
    </ol>
  );
}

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
    <ReporterPage current="/status" title={t("status_title")} intro={t("status_intro")}>
      <form onSubmit={submit} noValidate>
        <div className="mb-4.5">
          <label htmlFor="code" className="label">{t("label_code")}</label>
          <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters"
            spellCheck={false} maxLength={12} placeholder="XXXX-XXXX"
            className="field-input min-h-14 text-center text-[22px] font-semibold tracking-[0.12em] uppercase tabular-nums placeholder:text-line" />
        </div>
        {err && <p role="alert" className="msg-error">{t(err)}</p>}
        <button type="submit" className="btn-primary"><Icon name="search" />{t("btn_check_status")}</button>
      </form>
      {status && (
        <div className="mt-8 animate-rise rounded-stub bg-wash px-4 py-5 ring-1 ring-line md:px-6">
          {status in STEP && <Tracker at={STEP[status]} />}
          <p role="status" id="sentence" className={`${MAP[status][1]} !my-0`}>{t(MAP[status][0])}</p>
        </div>
      )}
    </ReporterPage>
  );
}
