// Demo desk keys for testers. The server answers only while ASHARA_DEMO_KEYS=1 (see server/.env.example).
import { useEffect, useState } from "react";

export type DemoKeys = { reviewer: string; partners: { name: string; key: string; accounts: string }[] };

let cached: Promise<DemoKeys | null> | null = null;
export function loadDemoKeys(): Promise<DemoKeys | null> {
  if (!cached) cached = fetch("/api/demo/keys").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return cached;
}

export function useDemoKeys(): DemoKeys | null {
  const [k, setK] = useState<DemoKeys | null>(null);
  useEffect(() => { loadDemoKeys().then(setK); }, []);
  return k;
}
