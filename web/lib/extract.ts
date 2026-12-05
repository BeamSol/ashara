// Payment-line extraction. Owner: E3. Mirrors app/extract.py rule for rule.
export type Account = { type: "mobile" | "bank"; value: string; provider?: string | null };
export type Found = { accounts: Account[]; prices: number[]; provider: string | null };

const SEP = /(?<=\d)[   .\-]+(?=\d)/g;
const PROVIDERS: Record<string, string[]> = {
  telebirr: ["telebirr", "tele birr", "ቴሌብር"],
  "m-pesa": ["m-pesa", "mpesa", "ኤምፔሳ", "ምፔሳ"],
  cbe: ["cbe", "commercial bank", "ንግድ ባንክ"],
  awash: ["awash", "አዋሽ"],
  dashen: ["dashen", "ዳሸን"],
  abyssinia: ["abyssinia", "boa", "አቢሲኒያ"],
};

export function squash(t: string): string {
  return String(t ?? "").replace(SEP, "");
}

export function findProvider(t: string): string | null {
  const low = String(t ?? "").toLowerCase();
  let best: [number, string] | null = null;
  for (const [name, words] of Object.entries(PROVIDERS)) {
    for (const w of words) {
      const i = low.indexOf(w);
      if (i !== -1 && (best === null || i < best[0])) best = [i, name];
    }
  }
  return best ? best[1] : null;
}

export function normaliseAccount(raw: string): Account | null {
  const s = squash(raw).trim();
  const m = /^(?:\+?251|0)?([79]\d{8})$/.exec(s);
  if (m) return { type: "mobile", value: "+251" + m[1] };
  if (/^\d{10,16}$/.test(s)) return { type: "bank", value: s };
  return null;
}

export function extract(text: string): Found {
  const s = squash(text);
  const provider = findProvider(s);
  const accounts: Account[] = [];
  const seen = new Set<string>();
  const spans: [number, number][] = [];
  for (const m of s.matchAll(/(?<!\d)(?:\+?251|0)?([79]\d{8})(?!\d)/g)) {
    spans.push([m.index!, m.index! + m[0].length]);
    const v = "+251" + m[1];
    if (!seen.has(v)) { seen.add(v); accounts.push({ type: "mobile", value: v, provider }); }
  }
  for (const m of s.matchAll(/(?<!\d)\d{10,16}(?!\d)/g)) {
    const start = m.index!;
    if (spans.some(([a, b]) => a <= start && start < b)) continue;
    if (!seen.has(m[0])) { seen.add(m[0]); accounts.push({ type: "bank", value: m[0], provider }); }
  }
  const prices: number[] = [];
  for (const m of s.matchAll(/(\d[\d,]*)\s*(?:birr|br|etb|ብር)(?![a-z])/gi)) {
    const n = parseInt(m[1].replace(/,/g, ""), 10);
    if (!prices.includes(n)) prices.push(n);
  }
  return { accounts, prices, provider };
}
