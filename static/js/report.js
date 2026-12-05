/* Report page: check, correct, send, receipt; screenshot fingerprint, vault, optional crop. Owner: E1.
   The screenshot never leaves the page. Only its SHA-256 is sent, and a small crop
   only if the crop switch is on. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CROP_MAX = 58000;   // service limit is 60 000 bytes
  var state = { file: null, sha: null, bmp: null, rect: null, crop: null };

  function show(el, on) { el.hidden = !on; }
  function say(el, key, fmt) { el.textContent = Gasha.t(key, fmt); el.dataset.t = key; show(el, true); }
  function hide(el) { show(el, false); delete el.dataset.t; }
  function kind() { var k = document.querySelector("input[name=kind]:checked"); return k ? k.value : null; }

  // ---------- check details ----------
  function acctRow(value, provider) {
    var n = document.querySelectorAll(".acct-row").length + 1;
    var row = document.createElement("div");
    row.className = "acct-row";
    row.innerHTML =
      '<div><label for="acct' + n + '" data-t="label_account"></label>' +
      '<input id="acct' + n + '" class="acct num" type="text" inputmode="tel" autocomplete="off"></div>' +
      '<div><label for="prov' + n + '" data-t="label_provider"></label>' +
      '<input id="prov' + n + '" class="prov" type="text" autocomplete="off"></div>';
    row.querySelector(".acct").value = value ? Gasha.fmtAccount(value) : "";
    row.querySelector(".prov").value = provider || "";
    $("acct-list").appendChild(row);
    Gasha.apply(row);
    return row;
  }

  $("check-btn").addEventListener("click", function () {
    hide($("form-error"));
    var text = $("text").value.trim();
    if (!text && !state.file) { say($("form-error"), "err_no_text"); $("text").focus(); return; }
    var found = GashaExtract.extract(text);
    $("acct-list").innerHTML = "";
    found.accounts.forEach(function (a) { acctRow(a.value, a.provider); });
    if (!found.accounts.length) { acctRow("", found.provider); say($("send-error"), "err_no_account"); }
    else hide($("send-error"));
    $("price").value = found.prices.length ? found.prices[0] : "";
    show($("found"), true);
    $("check-btn").className = "linkbtn";
    $("found").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("add-acct").addEventListener("click", function () { acctRow("", "").querySelector("input").focus(); });

  // ---------- send ----------
  $("send-btn").addEventListener("click", async function () {
    hide($("send-error"));
    var k = kind();
    if (!k) { say($("send-error"), "err_no_kind"); return; }
    var accounts = [];
    document.querySelectorAll(".acct").forEach(function (i) {
      var a = GashaExtract.normaliseAccount(i.value);
      if (a) accounts.push(a.value);
    });
    if (!accounts.length) { say($("send-error"), "err_no_account"); return; }
    var price = parseInt(String($("price").value).replace(/[^\d]/g, ""), 10);
    var body = {
      source: "web", kind: k, channel: $("channel").value.trim(), text: $("text").value.trim(),
      accounts: accounts, prices: isNaN(price) ? [] : [price], image_sha256: state.sha,
      crop: $("crop-on").checked && state.crop ? state.crop : null,
      reporter_key: Gasha.key("gasha_reporter_key")
    };
    var btn = $("send-btn"); btn.disabled = true; btn.textContent = Gasha.t("sending");
    try {
      var out = await Gasha.postJSON("/api/report", body);
      showReceipt(out.receipt_code, k);
    } catch (e) {
      if (e.status === 413) $("send-error").textContent = e.message, show($("send-error"), true);
      else say($("send-error"), "err_network");
    } finally {
      btn.disabled = false; btn.textContent = Gasha.t("btn_send");
    }
  });

  function showReceipt(code, k) {
    forgetScreenshot();
    $("receipt-code").textContent = code;
    $("receipt-text").dataset.code = code;
    $("receipt-text").textContent = Gasha.t("report_received", { code: code });
    show($("first-aid"), k === "blackmail");
    show($("form-view"), false);
    show($("receipt"), true);
    window.scrollTo(0, 0);
  }
  document.addEventListener("gasha:lang", function () {
    var c = $("receipt-text").dataset.code;
    if (c) $("receipt-text").textContent = Gasha.t("report_received", { code: c });
  });

  $("again").addEventListener("click", function () { location.reload(); });

  // ---------- screenshot: fingerprint only ----------
  $("shot").addEventListener("change", async function () {
    var f = this.files[0];
    this.value = "";
    if (!f) return;
    forgetScreenshot();
    state.file = f;
    state.sha = await Gasha.sha256Hex(new Uint8Array(await f.arrayBuffer()));
    $("shot-meta").textContent = "SHA-256 " + Gasha.group(state.sha.slice(0, 16), 4) + " …";
    show($("shot-tools"), true);
    if ($("crop-on").checked) drawCrop();
  });

  function forgetScreenshot() {
    state.file = null; state.sha = null; state.rect = null; state.crop = null;
    if (state.bmp && state.bmp.close) state.bmp.close();
    state.bmp = null;
    var c = $("crop-canvas"); c.width = c.height = 0;
    $("crop-preview").removeAttribute("src"); show($("crop-preview"), false);
    $("crop-meta").textContent = "";
    show($("shot-tools"), false);
    $("crop-on").checked = false; show($("crop-panel"), false);
    show($("keep-panel"), false); hide($("keep-msg"));
  }

  // ---------- vault ----------
  $("keep-btn").addEventListener("click", function () { show($("keep-panel"), true); $("pin").focus(); });
  $("lock-btn").addEventListener("click", async function () {
    var pin = $("pin").value;
    if (!/^\d{4,12}$/.test(pin)) { $("keep-msg").className = "msg error"; say($("keep-msg"), "err_pin"); return; }
    await GashaVault.lock(state.file, pin);
    $("pin").value = "";
    $("keep-msg").className = "msg ok"; say($("keep-msg"), "vault_saved");
    renderVault();
  });

  async function renderVault() {
    var items = [];
    try { items = await GashaVault.list(); } catch (e) {}
    var ul = $("vault-list"); ul.innerHTML = "";
    items.forEach(function (it) {
      var li = document.createElement("li");
      li.innerHTML = '<span class="num"><span class="d"></span><br><small class="f"></small></span>' +
        '<span class="vault-pin" hidden><input type="password" inputmode="numeric" maxlength="12" aria-label="PIN">' +
        '<button class="btn small go" type="button" data-t="btn_open"></button></span>' +
        '<button class="btn small open" type="button" data-t="btn_open"></button>';
      li.querySelector(".d").textContent = new Date(it.created_at).toLocaleString();
      li.querySelector(".f").textContent = Gasha.group(it.sha256.slice(0, 16), 4);
      li.querySelector(".open").addEventListener("click", function () {
        this.hidden = true; li.querySelector(".vault-pin").hidden = false; li.querySelector("input").focus();
      });
      li.querySelector(".go").addEventListener("click", async function () {
        var input = li.querySelector("input");
        try {
          var blob = await GashaVault.unlock(it.id, input.value);
          input.value = "";
          var url = URL.createObjectURL(blob);
          $("viewer-img").src = url; show($("viewer"), true);
        } catch (e) {
          input.value = ""; $("vault-msg").className = "msg error"; say($("vault-msg"), "vault_wrong_pin");
        }
      });
      Gasha.apply(li);
      ul.appendChild(li);
    });
    show($("vault-empty"), !items.length);
    show($("vault-clear"), items.length > 0);
  }

  $("viewer-close").addEventListener("click", function () {
    URL.revokeObjectURL($("viewer-img").src); $("viewer-img").removeAttribute("src"); show($("viewer"), false);
  });
  $("vault-clear").addEventListener("click", async function () {
    if (!confirm(Gasha.t("vault_delete_confirm"))) return;
    await GashaVault.clear();
    $("vault-msg").className = "msg ok"; say($("vault-msg"), "vault_deleted");
    renderVault();
  });

  // ---------- optional crop: off by default ----------
  $("crop-on").addEventListener("change", function () {
    show($("crop-panel"), this.checked);
    if (this.checked) drawCrop();
  });

  async function drawCrop() {
    if (!state.file) return;
    if (!state.bmp) state.bmp = await createImageBitmap(state.file, { imageOrientation: "from-image" });
    var c = $("crop-canvas"), b = state.bmp, k = Math.min(1, 1080 / b.width);
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    paint();
  }

  function paint() {
    var c = $("crop-canvas"), ctx = c.getContext("2d"), r = state.rect;
    ctx.drawImage(state.bmp, 0, 0, c.width, c.height);
    if (!r) return;
    var css = getComputedStyle(document.documentElement);
    ctx.save();
    ctx.globalAlpha = 0.55; ctx.fillStyle = css.getPropertyValue("--paper");
    ctx.beginPath(); ctx.rect(0, 0, c.width, c.height); ctx.rect(r.x, r.y, r.w, r.h); ctx.fill("evenodd");
    ctx.globalAlpha = 1; ctx.strokeStyle = css.getPropertyValue("--ink"); ctx.lineWidth = 3;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  (function cropPointer() {
    var c = $("crop-canvas"), start = null;
    function pos(e) {
      var b = c.getBoundingClientRect();
      return { x: (e.clientX - b.left) * c.width / b.width, y: (e.clientY - b.top) * c.height / b.height };
    }
    c.addEventListener("pointerdown", function (e) { start = pos(e); c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", function (e) {
      if (!start) return;
      var p = pos(e);
      state.rect = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
      paint();
    });
    c.addEventListener("pointerup", function () { start = null; if (state.rect && state.rect.w > 8 && state.rect.h > 8) exportCrop(); });
  })();

  function exportCrop() {
    var c = $("crop-canvas"), r = state.rect, b = state.bmp, k = b.width / c.width;
    var sw = r.w * k, sh = r.h * k, scale = Math.min(1, 800 / sw);
    var out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(sw * scale)); out.height = Math.max(1, Math.round(sh * scale));
    out.getContext("2d").drawImage(b, r.x * k, r.y * k, sw, sh, 0, 0, out.width, out.height);
    var q = 0.75, url = out.toDataURL("image/jpeg", q);
    while (url.length * 0.75 > CROP_MAX && q > 0.2) { q -= 0.1; url = out.toDataURL("image/jpeg", q); }
    while (url.length * 0.75 > CROP_MAX) {   // still too big: shrink
      var s = document.createElement("canvas"); s.width = Math.round(out.width * 0.7); s.height = Math.round(out.height * 0.7);
      s.getContext("2d").drawImage(out, 0, 0, s.width, s.height); out = s; url = out.toDataURL("image/jpeg", q);
    }
    state.crop = url;
    $("crop-preview").src = url; show($("crop-preview"), true);
    $("crop-meta").textContent = Gasha.t("n_bytes", { n: Math.round(url.length * 0.75).toLocaleString() });
  }

  $("crop-clear").addEventListener("click", function () {
    state.rect = null; state.crop = null; paint();
    $("crop-preview").removeAttribute("src"); show($("crop-preview"), false); $("crop-meta").textContent = "";
  });

  document.addEventListener("gasha:ready", renderVault);
})();
