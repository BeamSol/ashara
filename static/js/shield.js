/* Shield page. Owner: E5.
   The photo is read into this page, turned into a 64-character code, and dropped.
   Only {owner_key, kind, code} is ever sent. Works offline up to the send step. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var pending = null;   // the body waiting to be sent if the phone is offline
  var sending = false;

  function err(key) { $("err").textContent = Gasha.t(key); $("err").dataset.t = key; $("err").hidden = false; }

  $("photo").addEventListener("change", async function () {
    var f = this.files[0];
    this.value = "";             // forget the file handle
    if (!f) return;
    $("err").hidden = true; $("result").hidden = true; $("retry").hidden = true;
    $("working").hidden = false;
    var code;
    try { code = await GashaFingerprint.fingerprintBlob(f); }
    catch (e) { $("working").hidden = true; err("err_photo"); return; }
    f = null;
    $("working").hidden = true;
    pending = { owner_key: Gasha.key("gasha_owner_key"), kind: "photo", code: code };
    await send();
  });

  async function send() {
    if (!pending || sending) return;
    var body = pending;
    showSent(body);
    sending = true;
    try {
      await Gasha.postJSON("/api/shield/fingerprint", body);
    } catch (e) {
      sending = false;
      if (e.status === 429) { err("err_limit"); pending = null; return; }
      showCode(body.code);
      err("err_offline"); $("retry").hidden = false; return;
    }
    pending = null; sending = false;
    $("retry").hidden = true; $("err").hidden = true;
    showCode(body.code);
    $("photo-bytes").textContent = Gasha.t("n_bytes", { n: 0 });
    $("code-bytes").textContent = Gasha.t("n_bytes", { n: body.code.length / 2 });
    $("done").hidden = false;
    $("result").hidden = false;
    loadMine();
  }

  function showCode(code) {
    var box = $("code"); box.innerHTML = "";
    for (var i = 0; i < code.length; i += 16) {
      var sp = document.createElement("span"); sp.textContent = Gasha.group(code.slice(i, i + 16), 4); box.appendChild(sp);
    }
    $("result").hidden = false;
    $("done").hidden = true;
    $("photo-bytes").textContent = Gasha.t("n_bytes", { n: 0 });
    $("code-bytes").textContent = "–";
  }

  function showSent(body) {
    $("sent").textContent = "POST /api/shield/fingerprint\nContent-Type: application/json\n\n" + JSON.stringify(body, null, 1);
    $("sent-panel").hidden = false;
  }

  $("retry").addEventListener("click", send);
  window.addEventListener("online", send);

  // ---------- phone number ----------
  $("add-number").addEventListener("click", async function () {
    var msg = $("num-msg"); msg.hidden = true;
    var a = GashaExtract.normaliseAccount($("phone").value);
    if (!a || a.type !== "mobile") { msg.className = "msg error"; msg.textContent = Gasha.t("err_bad_number"); msg.hidden = false; return; }
    var body = { owner_key: Gasha.key("gasha_owner_key"), kind: "phone", code: await Gasha.sha256Hex(a.value) };
    showSent(body);
    try {
      await Gasha.postJSON("/api/shield/fingerprint", body);
      $("phone").value = "";
      msg.className = "msg ok"; msg.textContent = Gasha.t("number_saved"); msg.hidden = false;
      loadMine();
    } catch (e) {
      msg.className = "msg error"; msg.textContent = Gasha.t(e.status === 429 ? "err_limit" : "err_network"); msg.hidden = false;
    }
  });

  // ---------- what this phone protects ----------
  async function loadMine() {
    var k = localStorage.getItem("gasha_owner_key"), rows = [];
    if (k) { try { rows = await (await fetch("/api/shield/mine?owner_key=" + encodeURIComponent(k))).json(); } catch (e) {} }
    var ul = $("mine"); ul.innerHTML = "";
    rows.forEach(function (r) {
      var li = document.createElement("li");
      li.innerHTML = '<span><span data-t="' + (r.kind === "photo" ? "item_photo" : "item_phone") + '"></span><br><small class="num"></small></span>' +
        '<button class="btn small" type="button" data-t="btn_withdraw"></button>';
      li.querySelector("small").textContent = new Date(r.created_at).toLocaleString();
      li.querySelector("button").addEventListener("click", async function () {
        try { await Gasha.postJSON("/api/shield/fingerprint/" + r.id + "/withdraw", { owner_key: k }); loadMine(); } catch (e) {}
      });
      Gasha.apply(li);
      ul.appendChild(li);
    });
    $("mine-empty").hidden = rows.length > 0;
  }

  document.addEventListener("gasha:ready", loadMine);
  document.addEventListener("gasha:lang", function () {
    if (!$("result").hidden && $("code-bytes").textContent !== "–") {
      $("photo-bytes").textContent = Gasha.t("n_bytes", { n: 0 });
      $("code-bytes").textContent = Gasha.t("n_bytes", { n: 32 });
    }
  });
})();
