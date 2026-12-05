// Vault: screenshots encrypted on this phone. No server call, ever.
// PBKDF2 (200k, SHA-256) from the PIN -> AES-GCM 256. Stored in IndexedDB as
// {created_at, salt, iv, data, sha256, type}.
import { sha256Hex } from "./ashara";

const DB = "ashara", STORE = "vault";
export type VaultItem = { id: number; created_at: string; sha256: string };

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req.result);
    t.onerror = () => rej(t.error);
  });
}

async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt as BufferSource, iterations: 200_000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function lock(file: Blob, pin: string): Promise<void> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await deriveKey(pin, salt);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, bytes);
  const sha = await sha256Hex(bytes);
  bytes.fill(0);
  await tx("readwrite", (s) => s.add({ created_at: new Date().toISOString(), salt, iv, data, sha256: sha, type: file.type || "image/jpeg" }));
}

export async function list(): Promise<VaultItem[]> {
  const rows = await tx<any[]>("readonly", (s) => s.getAll());
  return rows.map((r) => ({ id: r.id, created_at: r.created_at, sha256: r.sha256 })).reverse();
}

export async function unlock(id: number, pin: string): Promise<Blob> {
  const row = await tx<any>("readonly", (s) => s.get(id));
  const k = await deriveKey(pin, row.salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv }, k, row.data); // throws on a wrong PIN
  return new Blob([plain], { type: row.type });
}

export async function clear(): Promise<void> {
  await tx("readwrite", (s) => s.clear());
}
