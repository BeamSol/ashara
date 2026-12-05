// Small helpers shared by every Ashara page.

// Only these keys ever go in localStorage: reporter key, owner key, language, light/dark choice.
export type StoredKey = "ashara_reporter_key" | "ashara_owner_key";

export function randomKey(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function key(name: StoredKey): string {
  let k = localStorage.getItem(name);
  if (!k) { k = randomKey(); localStorage.setItem(name, k); }
  return k;
}

export async function sha256Hex(data: string | Uint8Array | ArrayBuffer): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const h = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, "0")).join("");
}

export class HttpError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function postJSON<T = unknown>(url: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  let data: any = null;
  try { data = await r.json(); } catch {}
  if (!r.ok) throw new HttpError((data && data.detail) || "HTTP " + r.status, r.status);
  return data as T;
}

export function group(s: string, n: number, sep = " "): string {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n));
  return out.join(sep);
}

export function fmtAccount(v: string): string {
  if (/^\+251\d{9}$/.test(v)) {
    const d = "0" + v.slice(4);
    return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  }
  return group(v, 4);
}

export function quickExit(): void {
  try { sessionStorage.clear(); } catch {}
  document.querySelectorAll("input, textarea").forEach((el) => { (el as HTMLInputElement).value = ""; });
  document.body.innerHTML = "";
  location.replace("https://www.google.com/search?q=weather");
}
