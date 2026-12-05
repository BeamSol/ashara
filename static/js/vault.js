/* Vault: screenshots encrypted on this phone. No server call, ever.
   PBKDF2 (200k, SHA-256) from the PIN -> AES-GCM 256. Stored in IndexedDB as
   {created_at, salt, iv, data, sha256, type}. */
(function (root) {
  var DB = "gasha", STORE = "vault";

  function open() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }

  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, mode), out = fn(t.objectStore(STORE));
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }

  async function deriveKey(pin, salt) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 200000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  async function lock(file, pin) {
    var bytes = new Uint8Array(await file.arrayBuffer());
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveKey(pin, salt);
    var data = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, bytes);
    var sha = await root.Gasha.sha256Hex(bytes);
    bytes.fill(0);
    return tx("readwrite", function (s) {
      return s.add({ created_at: new Date().toISOString(), salt: salt, iv: iv, data: data, sha256: sha, type: file.type || "image/jpeg" });
    });
  }

  function list() {
    return tx("readonly", function (s) { return s.getAll(); }).then(function (rows) {
      return rows.map(function (r) { return { id: r.id, created_at: r.created_at, sha256: r.sha256 }; }).reverse();
    });
  }

  async function unlock(id, pin) {
    var row = await tx("readonly", function (s) { return s.get(id); });
    var key = await deriveKey(pin, row.salt);
    var plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv }, key, row.data); // throws on a wrong PIN
    return new Blob([plain], { type: row.type });
  }

  function clear() { return tx("readwrite", function (s) { return s.clear(); }); }

  root.GashaVault = { lock: lock, list: list, unlock: unlock, clear: clear };
})(this);
