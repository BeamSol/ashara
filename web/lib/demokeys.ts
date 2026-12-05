// Demo desk keys for testers. The server answers only while ASHARA_DEMO_KEYS=1 (see server/.env.example).
import { useEffect, useState } from "react";

export type DemoKeys = { reviewer: string; partners: { name: string; key: string; accounts: string }[] };

/** Always fresh: a reset makes new keys, and an old key would be refused. */
export function loadDemoKeys(): Promise<DemoKeys | null> {
  return fetch("/api/demo/keys", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export function useDemoKeys(): DemoKeys | null {
  const [k, setK] = useState<DemoKeys | null>(null);
  useEffect(() => { loadDemoKeys().then(setK); }, []);
  return k;
}
