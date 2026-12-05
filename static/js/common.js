/* Shared by every Gasha page: texts, language, keys, quick exit. */
(function () {
  var LANGS = ["am", "om", "ti", "en"];
  var texts = {};
  var lang = localStorage.getItem("gasha_lang") || "am";
  if (LANGS.indexOf(lang) === -1) lang = "am";

  function t(key, fmt) {
    var e = texts[key] || {};
    var s = e[lang] || e.am || e.en || key;
    if (fmt) Object.keys(fmt).forEach(function (k) { s = s.split("{" + k + "}").join(fmt[k]); });
    return s;
  }

  function apply(root) {
    (root || document).querySelectorAll("[data-t]").forEach(function (el) { el.textContent = t(el.dataset.t); });
    (root || document).querySelectorAll("[data-t-ph]").forEach(function (el) { el.placeholder = t(el.dataset.tPh); });
    (root || document).querySelectorAll("[data-t-aria]").forEach(function (el) { el.setAttribute("aria-label", t(el.dataset.tAria)); });
    document.documentElement.lang = lang;
    var qe = document.querySelector(".quick-exit");
    if (qe) document.documentElement.style.setProperty("--exit-w", (qe.offsetWidth + 4) + "px");
  }

  function setLang(l) {
    lang = l;
    localStorage.setItem("gasha_lang", l);
    apply();
    document.dispatchEvent(new CustomEvent("gasha:lang"));
  }

  function randomKey() {
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }

  // Only these keys ever go in localStorage: reporter key, owner key, language.
  function key(name) {
    var k = localStorage.getItem(name);
    if (!k) { k = randomKey(); localStorage.setItem(name, k); }
    return k;
  }

  async function sha256Hex(data) {
    if (typeof data === "string") data = new TextEncoder().encode(data);
    var h = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(h), function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }

  function quickExit() {
    try { sessionStorage.clear(); } catch (e) {}
    document.querySelectorAll("input, textarea").forEach(function (el) { el.value = ""; });
    document.body.innerHTML = "";
    location.replace("https://www.google.com/search?q=weather");
  }

  async function postJSON(url, body, headers) {
    var r = await fetch(url, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, headers || {}),
      body: JSON.stringify(body)
    });
    var data = null;
    try { data = await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error((data && data.detail) || ("HTTP " + r.status)); err.status = r.status; throw err; }
    return data;
  }

  function group(s, n, sep) {
    var out = [];
    for (var i = 0; i < s.length; i += n) out.push(s.slice(i, i + n));
    return out.join(sep || " ");
  }

  function fmtAccount(v) {
    if (/^\+251\d{9}$/.test(v)) { var d = "0" + v.slice(4); return d.slice(0, 4) + " " + d.slice(4, 7) + " " + d.slice(7); }
    return group(v, 4);
  }

  async function init() {
    try { texts = await (await fetch("/static/texts.json")).json(); } catch (e) { texts = {}; }
    var sel = document.getElementById("lang");
    if (sel) {
      sel.innerHTML = "";
      LANGS.forEach(function (l) {
        var o = document.createElement("option");
        o.value = l; o.textContent = (texts.lang_name && texts.lang_name[l]) || l; o.lang = l;
        sel.appendChild(o);
      });
      sel.value = lang;
      sel.addEventListener("change", function () { setLang(sel.value); });
    }
    apply();
    document.dispatchEvent(new CustomEvent("gasha:ready"));
  }

  var escapes = 0;
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { escapes++; if (escapes >= 2) quickExit(); setTimeout(function () { escapes = 0; }, 800); }
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest(".quick-exit")) quickExit();
  });

  window.Gasha = { t: t, apply: apply, key: key, sha256Hex: sha256Hex, postJSON: postJSON,
    group: group, fmtAccount: fmtAccount, quickExit: quickExit, lang: function () { return lang; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
