"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Empty, ReporterPage } from "./Chrome";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";

export default function AlertsView() {
  const { t } = useT();
  const [rows, setRows] = useState<{ at: string; group: string }[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    async function load() {
      // Only the owner key kept on this phone can read these alerts.
      const k = localStorage.getItem("ashara_owner_key");
      if (!k) { setRows([]); return; }
      try { setRows(await (await fetch("/api/shield/alerts?owner_key=" + encodeURIComponent(k))).json()); setErr(false); }
      catch { setErr(true); }
    }
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <ReporterPage current="/shield" title={t("alerts_title")}>
      {rows && rows.length === 0 && <div id="summary"><Empty icon="shield">{t("alerts_empty")}</Empty></div>}
      {rows && rows.length > 0 && <>
        <p id="summary" className="msg-ok !mt-0 flex items-start gap-2.5"><span className="mt-0.5 text-leaf"><Icon name="shield" className="size-5" /></span>
          {rows.length === 1 ? t("owner_alert") : t("owner_alert_n", { n: rows.length })}</p>
        <ul id="list" className="mb-5 tabular-nums">
          {rows.map((r, i) => (
            <li key={i} className="mb-2 flex items-center gap-3 rounded-2xl bg-wash px-4 py-3 ring-1 ring-line">
              <span className="badge size-10 bg-paper text-leaf"><Icon name="check" className="size-5" stroke={2.4} /></span>
              <span className="flex-1"><strong className="block">{r.group}</strong><span className="text-sm text-ink-2">{new Date(r.at).toLocaleString()}</span></span>
            </li>
          ))}
        </ul>
      </>}
      {err && <p role="alert" className="msg-error">{t("err_network")}</p>}
      <Link href="/shield" className="btn w-full"><Icon name="fingerprint" className="size-5" />{t("nav_shield")}</Link>
    </ReporterPage>
  );
}
