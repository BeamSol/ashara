"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ReporterPage } from "./Chrome";
import { useT } from "@/lib/i18n";

export default function AlertsView() {
  const { t } = useT();
  const [rows, setRows] = useState<{ at: string; group: string }[] | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    async function load() {
      // Only the owner key kept on this phone can read these alerts.
      const k = localStorage.getItem("gasha_owner_key");
      if (!k) { setRows([]); return; }
      try { setRows(await (await fetch("/api/shield/alerts?owner_key=" + encodeURIComponent(k))).json()); setErr(false); }
      catch { setErr(true); }
    }
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <ReporterPage current="/shield">
      <h1 className="mb-3 text-xl">{t("alerts_title")}</h1>
      {rows && <p id="summary" className="mb-6 text-ink-2">
        {rows.length === 0 ? t("alerts_empty") : rows.length === 1 ? t("owner_alert") : t("owner_alert_n", { n: rows.length })}
      </p>}
      {rows && rows.length > 0 && (
        <ul id="list" className="mb-4 border-t border-line tabular-nums">
          {rows.map((r, i) => (
            <li key={i} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <strong>{r.group}</strong><span className="text-sm text-ink-2">{new Date(r.at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
      {err && <p role="alert" className="msg-error">{t("err_network")}</p>}
      <Link href="/shield" className="font-semibold">{t("nav_shield")}</Link>
    </ReporterPage>
  );
}
