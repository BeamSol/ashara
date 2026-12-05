/* Payment-line extraction. Owner: E3. Mirrors app/extract.py rule for rule. */
(function (root) {
  var SEP = /(?<=\d)[   .\-]+(?=\d)/g;
  var MOBILE = /(?<!\d)(?:\+?251|0)?([79]\d{8})(?!\d)/g;
  var LONG = /(?<!\d)\d{10,16}(?!\d)/g;
  var PRICE = /(\d[\d,]*)\s*(?:birr|br|etb|ብር)(?![a-z])/gi;
  var PROVIDERS = {
    "telebirr": ["telebirr", "tele birr", "ቴሌብር"],
    "m-pesa": ["m-pesa", "mpesa", "ኤምፔሳ", "ምፔሳ"],
    "cbe": ["cbe", "commercial bank", "ንግድ ባንክ"],
    "awash": ["awash", "አዋሽ"],
    "dashen": ["dashen", "ዳሸን"],
    "abyssinia": ["abyssinia", "boa", "አቢሲኒያ"]
  };

  function squash(t) { return String(t || "").replace(SEP, ""); }

  function findProvider(t) {
    var low = String(t || "").toLowerCase(), best = null;
    Object.keys(PROVIDERS).forEach(function (name) {
      PROVIDERS[name].forEach(function (w) {
        var i = low.indexOf(w);
        if (i !== -1 && (best === null || i < best[0])) best = [i, name];
      });
    });
    return best ? best[1] : null;
  }

  function normaliseAccount(raw) {
    var s = squash(raw).trim(), m;
    m = /^(?:\+?251|0)?([79]\d{8})$/.exec(s);
    if (m) return { type: "mobile", value: "+251" + m[1] };
    if (/^\d{10,16}$/.test(s)) return { type: "bank", value: s };
    return null;
  }

  function extract(text) {
    var s = squash(text), provider = findProvider(s);
    var accounts = [], seen = {}, spans = [], prices = [], m;
    MOBILE.lastIndex = 0;
    while ((m = MOBILE.exec(s))) {
      spans.push([m.index, m.index + m[0].length]);
      var v = "+251" + m[1];
      if (!seen[v]) { seen[v] = 1; accounts.push({ type: "mobile", value: v, provider: provider }); }
    }
    LONG.lastIndex = 0;
    while ((m = LONG.exec(s))) {
      var start = m.index;
      if (spans.some(function (sp) { return sp[0] <= start && start < sp[1]; })) continue;
      if (!seen[m[0]]) { seen[m[0]] = 1; accounts.push({ type: "bank", value: m[0], provider: provider }); }
    }
    PRICE.lastIndex = 0;
    while ((m = PRICE.exec(s))) {
      var n = parseInt(m[1].replace(/,/g, ""), 10);
      if (prices.indexOf(n) === -1) prices.push(n);
    }
    return { accounts: accounts, prices: prices, provider: provider };
  }

  var api = { extract: extract, normaliseAccount: normaliseAccount, squash: squash };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GashaExtract = api;
})(this);
