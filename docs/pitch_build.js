// Ashara pitch deck. Run from a folder with pptxgenjs, react-icons, react, react-dom, sharp installed:
//   NODE_PATH=./node_modules node pitch_build.js Ashara_pitch.pptx
const pptxgen = require("pptxgenjs");
const React = require("react");
const RDS = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa6");
const { applyTheme } = require("/home/hiyab/.claude/skills/synced/7e2a511e-2476-420f-be65-f864aa1bfddb_adb935e8-c7d3-44c6-9203-5c55135d3aba/pptx/scripts/apply_theme.js");

const IMG = "/home/hiyab/projects/gasha/web/public/img/";
const OUT = process.argv[2] || "Ashara_pitch.pptx";

const HEX = {
  plum: "4A1D3F",      // text
  plum2: "7A4E6E",     // secondary text
  blush: "FFF4F8",     // content background
  pink: "C2185B",      // primary
  rose: "F06292",      // bright accent
  roseSoft: "FCE4EC",
  lilac: "8E6FD8",
  lilacSoft: "F1EBFD",
  peach: "F59E7B",
  peachSoft: "FDEEE7",
  white: "FFFFFF",
  grey: "D8C3D2",
};
const THEME = {
  name: "Ashara Pink", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: {
    dk1: HEX.plum, lt1: HEX.white, dk2: HEX.plum2, lt2: HEX.blush,
    accent1: HEX.pink, accent2: HEX.lilac, accent3: HEX.rose, accent4: HEX.peach,
    accent5: "AD1457", accent6: HEX.grey, hlink: HEX.pink, folHlink: HEX.lilac,
  },
};
const ETH = "Nyala";

async function icon(Comp, color) {
  const svg = RDS.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: 256 }));
  const buf = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}
async function gradient(stops) {
  const st = stops.map(([o, c]) => `<stop offset="${o}" stop-color="#${c}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">${st}</linearGradient></defs><rect width="1920" height="1080" fill="url(#g)"/></svg>`;
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_16x9"; // 10 x 5.625
  pres.title = "Ashara pitch";
  pres.author = "Team Ashara";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  const softBg = await gradient([[0, "FFE3EF"], [0.55, "FFF4F8"], [1, "EDE4FF"]]);
  const pinkBg = await gradient([[0, "D81B60"], [1, "8E44AD"]]);

  const TITLE = (color) => ({ placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.55, w: 9, h: 0.65, fontSize: 30, bold: true, color, valign: "top", align: "left", margin: 0 }, text: "" } });
  const KICKER = (color) => ({ placeholder: { options: { name: "kicker", type: "body", x: 0.5, y: 0.25, w: 9, h: 0.3, fontSize: 12, bold: true, color, charSpacing: 2, align: "left", valign: "top", margin: 0 }, text: "" } });

  pres.defineSlideMaster({
    title: "Content", background: { color: HEX.blush },
    objects: [KICKER(C.accent1), TITLE(C.text1),
      { text: { text: "Ashara · አሻራ", options: { x: 0.5, y: 5.2, w: 3, h: 0.3, fontSize: 10, color: C.text2, margin: 0 } } }],
    slideNumber: { x: 9.0, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, align: "right" },
  });
  pres.defineSlideMaster({
    title: "Soft", background: { data: softBg },
    objects: [KICKER(C.accent1), TITLE(C.text1)],
    slideNumber: { x: 9.0, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, align: "right" },
  });
  pres.defineSlideMaster({
    title: "Pink", background: { data: pinkBg },
    objects: [KICKER(C.background1), TITLE(C.background1)],
    slideNumber: { x: 9.0, y: 5.2, w: 0.5, h: 0.3, fontSize: 10, color: C.background1, align: "right" },
  });

  const W = HEX.white;
  const I = {
    phone: await icon(fa.FaMobileScreen, W), code: await icon(fa.FaFingerprint, W),
    robot: await icon(fa.FaRobot, W), bell: await icon(fa.FaBellSlash, W),
    flag: await icon(fa.FaFlag, W), users: await icon(fa.FaUsers, W),
    check: await icon(fa.FaUserCheck, W), lock: await icon(fa.FaFileShield, W),
    bank: await icon(fa.FaBuildingColumns, W), shield: await icon(fa.FaShieldHeart, W),
    route: await icon(fa.FaMoneyBillTrendUp, W), link: await icon(fa.FaLink, W),
    img: await icon(fa.FaImage, W), mask: await icon(fa.FaUserSecret, W),
    eye: await icon(fa.FaEyeSlash, W), list: await icon(fa.FaListCheck, W),
    hand: await icon(fa.FaHandshake, W), door: await icon(fa.FaDoorOpen, W),
    heart: await icon(fa.FaHeart, W), copy: await icon(fa.FaClone, W),
    money: await icon(fa.FaSackDollar, W), ussd: await icon(fa.FaPhone, W),
    fpBig: await icon(fa.FaFingerprint, "F8BBD0"),
  };

  const circleIcon = (s, img, x, y, d, fill, name) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: name + " circle" });
    const p = d * 0.25;
    s.addImage({ data: img, x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, altText: name, objectName: name + " icon" });
  };
  const card = (s, x, y, w, h, fill, name) =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
      x, y, w, h, rectRadius: 0.15, fill: { color: fill }, line: { color: fill }, objectName: name,
      shadow: { type: "outer", color: "C2185B", opacity: 0.12, blur: 8, offset: 2, angle: 90 },
    });
  const T = (s, text, o) => s.addText(text, Object.assign({ margin: 0, isTextBox: true }, o));
  const head = (s, kicker, title) => { s.addText(kicker.toUpperCase(), { placeholder: "kicker" }); s.addText(title, { placeholder: "title" }); };

  // ---------- 1. Title ----------
  pres.addSection({ title: "Opening" });
  let s = pres.addSlide({ masterName: "Soft", sectionTitle: "Opening" });
  s.addImage({ data: I.fpBig, x: 6.0, y: 0.9, w: 3.8, h: 3.8, altText: "Fingerprint", objectName: "Fingerprint motif" });
  T(s, [
    { text: "Ashara ", options: { fontFace: "Cambria", color: C.text1 } },
    { text: "አሻራ", options: { fontFace: ETH, color: C.accent1 } },
  ], { x: 0.5, y: 1.1, w: 6, h: 1.0, fontSize: 54, bold: true, objectName: "Deck title" });
  T(s, "“Fingerprint” in Amharic", { x: 0.5, y: 2.1, w: 5, h: 0.35, fontSize: 16, italic: true, color: C.accent1 });
  T(s, "Stop her private photo from spreading.\nFollow the money behind it.", { x: 0.5, y: 2.7, w: 5.5, h: 0.9, fontSize: 20, color: C.text1, objectName: "Tagline" });
  T(s, "Ariyam Yilma · Beamlak Kagnew · Beamlak Solomon · Eleni Andualem · Arsema Haileyesus",
    { x: 0.5, y: 4.65, w: 9, h: 0.35, fontSize: 12, color: C.text2, objectName: "Team names" });
  s.addNotes("Ashara means fingerprint. We protect women in Ethiopia from a private photo being spread and from paying for it.");

  // ---------- 2. Problem statement ----------
  pres.addSection({ title: "Problem" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Problem" });
  head(s, "Problem statement", "Her photo is leaked, sold and used against her");
  s.addImage({ path: IMG + "scene-2.jpg", x: 0.5, y: 1.45, w: 4.0, h: 2.67, sizing: { type: "cover", w: 4.0, h: 2.67 }, altText: "A woman reading a blackmail message", objectName: "Problem photo" });
  T(s, "In Ethiopia, a woman’s private photo can be posted in Telegram groups, sold with “pay to see more” and used to blackmail her. She cannot stop the copies, and nobody follows the account she is told to pay.",
    { x: 0.5, y: 4.25, w: 4.0, h: 0.85, fontSize: 12, italic: true, color: C.text2, valign: "top" });
  const probs = [
    [I.copy, C.accent1, "It spreads", "Every repost is a new wound. She has no way to stop the next copy."],
    [I.money, C.accent3, "It pays", "Channels and blackmailers print a mobile money or bank account."],
    [I.eye, C.accent2, "Nobody acts", "Reports go nowhere. The next payer gets no warning."],
  ];
  probs.forEach(([ic, col, h, b], i) => {
    const y = 1.45 + i * 1.2;
    card(s, 4.9, y, 4.6, 1.0, HEX.white, h + " card");
    circleIcon(s, ic, 5.1, y + 0.2, 0.6, col, h);
    T(s, h, { x: 5.9, y: y + 0.13, w: 3.4, h: 0.35, fontSize: 18, bold: true, color: C.text1 });
    T(s, b, { x: 5.9, y: y + 0.48, w: 3.45, h: 0.45, fontSize: 12, color: C.text2, valign: "top" });
  });
  s.addNotes("The harm repeats, it makes money, and nobody follows that money. The payment account is printed in plain sight. That is the weak point we target.");

  // ---------- 3. Solutions we built ----------
  pres.addSection({ title: "Solution" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Solution" });
  head(s, "Solutions we built", "Two tools, one service, built and working today");
  const sol = [
    [I.shield, C.accent1, HEX.roseSoft, "Shield", "Stops the photo", "Her photo becomes a code on her phone. Our Telegram bot deletes any copy posted in a protected group."],
    [I.link, C.accent3, HEX.peachSoft, "The link", "Turns posts into evidence", "When the bot deletes a post with a “pay here” line, that account goes straight to Trace."],
    [I.route, C.accent2, HEX.lilacSoft, "Trace", "Stops the payment", "Anyone reports the account anonymously. Once checked and confirmed, the bank warns before people pay."],
  ];
  sol.forEach(([ic, col, fill, h, sub, b], i) => {
    const x = 0.5 + i * 3.05;
    card(s, x, 1.5, 2.85, 3.4, fill, h + " card");
    circleIcon(s, ic, x + 0.25, 1.75, 0.8, col, h);
    T(s, h, { x: x + 0.25, y: 2.7, w: 2.4, h: 0.45, fontSize: 22, bold: true, color: col, fontFace: "Cambria" });
    T(s, sub, { x: x + 0.25, y: 3.15, w: 2.4, h: 0.3, fontSize: 13, bold: true, color: C.text1 });
    T(s, b, { x: x + 0.25, y: 3.5, w: 2.4, h: 1.3, fontSize: 12, color: C.text2, valign: "top" });
  });
  s.addNotes("Shield works on the image, Trace works on the money, and the link connects them automatically.");

  // ---------- 4. Shield ----------
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Solution" });
  head(s, "Solution 1 · Shield", "Her photo never leaves her phone");
  const steps = [
    [I.phone, "Pick a photo", "On her phone, in the browser"],
    [I.code, "Make a code", "A fingerprint is made on the phone. Only the code is sent"],
    [I.robot, "Bot checks", "Every photo in a protected group is checked in memory"],
    [I.bell, "Delete and tell", "A match is deleted and she gets an alert"],
  ];
  steps.forEach(([ic, h, b], i) => {
    const x = 0.5 + i * 2.3;
    circleIcon(s, ic, x + 0.62, 1.45, 0.75, i % 2 ? C.accent3 : C.accent1, h);
    T(s, `${i + 1}. ${h}`, { x, y: 2.3, w: 2.0, h: 0.35, fontSize: 15, bold: true, color: C.text1, align: "center" });
    T(s, b, { x, y: 2.65, w: 2.0, h: 0.6, fontSize: 12, color: C.text2, align: "center", valign: "top" });
  });
  const stat = (x, big, small, col, fill) => {
    card(s, x, 3.6, 2.85, 1.3, fill, small);
    T(s, big, { x: x + 0.2, y: 3.68, w: 2.45, h: 0.7, fontSize: 36, bold: true, color: col, fontFace: "Cambria" });
    T(s, small, { x: x + 0.2, y: 4.38, w: 2.45, h: 0.45, fontSize: 12, color: C.text2 });
  };
  stat(0.5, "0 bytes", "of her photo sent to us", C.accent1, HEX.white);
  stat(3.575, "32 bytes", "the code: all that is sent", C.accent3, HEX.white);
  stat(6.65, "Offline", "works in airplane mode", C.accent2, HEX.white);
  s.addNotes("The photo never leaves the browser; the page shows the exact request. An on-phone check confirms the photo shows a person. Misuse limits: codes lapse after 90 days, admins can mark a mistake, wide spread goes to a reviewer who sees counts only.");

  // ---------- 5. Trace ----------
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Solution" });
  head(s, "Solution 2 · Trace", "One report does nothing. Five checks stop it");
  const flow = [
    [I.flag, C.accent3, "Report", "Web, USSD *888# or the bot. No name needed"],
    [I.users, C.accent3, "3 reporters", "Three different people before a case opens"],
    [I.check, C.accent2, "Human review", "A reviewer approves or rejects"],
    [I.lock, C.accent2, "Provider confirms", "Gets a sealed case file and a signed alert"],
    [I.bank, C.accent1, "Bank warns", "Before money is sent to that account"],
  ];
  flow.forEach(([ic, col, h, b], i) => {
    const x = 0.5 + i * 1.86;
    card(s, x, 1.5, 1.66, 2.8, HEX.white, h + " card");
    circleIcon(s, ic, x + 0.5, 1.7, 0.66, col, h);
    T(s, h, { x: x + 0.08, y: 2.5, w: 1.5, h: 0.5, fontSize: 14, bold: true, color: C.text1, align: "center", valign: "middle" });
    T(s, b, { x: x + 0.12, y: 3.05, w: 1.42, h: 1.1, fontSize: 12, color: C.text2, align: "center", valign: "top" });
    if (i < flow.length - 1) T(s, "›", { x: x + 1.64, y: 2.7, w: 0.24, h: 0.4, fontSize: 22, bold: true, color: C.accent1, align: "center" });
  });
  T(s, "Reports are hash-chained, so the case file is tamper-evident. Nothing is ever published.", { x: 0.5, y: 4.5, w: 9, h: 0.35, fontSize: 12, italic: true, color: C.text2 });
  s.addNotes("Under 3 reporters a case is never sent. A warning appears only after the provider confirms. The bank downloads hashes of confirmed accounts and checks on its own side.");

  // ---------- 6. Demo ----------
  pres.addSection({ title: "Demo" });
  s = pres.addSlide({ masterName: "Pink", sectionTitle: "Demo" });
  head(s, "Live demo", "Hana’s story, end to end on real phones");
  const story = [
    "Hana makes a code from her photo", "Her ex posts it: “pay to see more”",
    "The bot deletes it and tells her", "The pay line appears on the Trace map",
    "Two more reports: web and USSD", "A reviewer approves the case",
    "The provider confirms the account", "The bank warns before anyone pays",
  ];
  story.forEach((t, i) => {
    const x = 0.5 + (i % 2) * 4.6, y = 1.5 + Math.floor(i / 2) * 0.88;
    s.addShape(pres.shapes.OVAL, { x, y, w: 0.58, h: 0.58, fill: { color: C.background1 }, line: { color: C.background1 }, objectName: `Step ${i + 1} dot` });
    T(s, String(i + 1), { x, y, w: 0.58, h: 0.58, fontSize: 18, bold: true, color: C.accent1, align: "center", valign: "middle" });
    T(s, t, { x: x + 0.78, y, w: 3.6, h: 0.58, fontSize: 15, color: C.background1, valign: "middle" });
  });
  s.addNotes("Live: /shield, post in the test group, /shield/alerts, /review, /report and /phone (*888#), approve, /provider confirm, /bank warning. All numbers are synthetic demo numbers.");

  // ---------- 7. Safety ----------
  pres.addSection({ title: "Safety" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Safety" });
  head(s, "Safe by design", "What Ashara never does");
  const rules = [
    [I.img, "Never sees her photo", "Only the code leaves her phone"],
    [I.eye, "Nobody views an image", "Groups see one line of text"],
    [I.mask, "Never names a reporter", "No accounts, no names, no IPs"],
    [I.list, "Never acts on one report", "3 people, a reviewer and the provider"],
    [I.lock, "Never publishes a list", "No public list of accounts or people"],
    [I.door, "Always a quick exit", "On every page, with a neutral tab title"],
  ];
  rules.forEach(([ic, h, b], i) => {
    const c = i % 3, r = Math.floor(i / 3);
    const x = 0.5 + c * 3.05, y = 1.5 + r * 1.75;
    card(s, x, y, 2.85, 1.5, HEX.white, h + " card");
    circleIcon(s, ic, x + 0.2, y + 0.25, 0.6, i % 2 ? C.accent2 : C.accent1, h);
    T(s, h, { x: x + 0.95, y: y + 0.22, w: 1.75, h: 0.66, fontSize: 14, bold: true, color: C.text1, valign: "middle" });
    T(s, b, { x: x + 0.2, y: y + 0.98, w: 2.5, h: 0.4, fontSize: 12, color: C.text2, valign: "top" });
  });
  s.addNotes("These are hard rules in our brief, not settings. Trace also never tells anyone to contact or pay a seller. All demo data is synthetic.");

  // ---------- 8. Evidence ----------
  pres.addSection({ title: "Evidence" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Evidence" });
  head(s, "Results", "Measured today, not promised");
  card(s, 0.5, 1.45, 5.6, 3.5, HEX.white, "Chart card");
  const labels = ["Brighter", "Telegram-like q80", "Resized 50%", "JPEG q60", "Crop 2.5%", "JPEG q50", "Crop 5%"];
  const vals = [11, 17, 21, 31, 37, 49, 52];
  s.addChart(pres.charts.BAR, [
    { name: "Caught", labels, values: vals.map((v) => (v < 45 ? v : 0)) },
    { name: "Missed", labels, values: vals.map((v) => (v >= 45 ? v : 0)) },
  ], {
    x: 0.6, y: 1.5, w: 5.4, h: 3.4, barDir: "bar", barGrouping: "stacked",
    chartColors: [HEX.pink, HEX.grey],
    showTitle: true, title: "Edited copies: bits from the original (match under 45)", titleFontSize: 12, titleColor: HEX.plum, titleFontFace: "+mn-lt",
    showValue: true, dataLabelPosition: "inEnd", dataLabelColor: HEX.white, dataLabelFontSize: 10, dataLabelFormatCode: "0;;;", dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: HEX.plum2, valAxisLabelColor: HEX.plum2, catAxisLabelFontSize: 10, valAxisLabelFontSize: 10,
    catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisOrientation: "maxMin",
    valAxisMaxVal: 60, valAxisMinVal: 0, valGridLine: { color: "F3E1EB", size: 0.5 }, catGridLine: { style: "none" },
    showLegend: true, legendPos: "b", legendFontSize: 10, legendColor: HEX.plum2, legendFontFace: "+mn-lt",
    objectName: "Fingerprint distance chart", altText: "Bar chart of fingerprint distance for edited copies",
  });
  [["155+", "bits apart for unrelated photos", C.accent1], ["18 / 18", "payment lines read correctly", C.accent2], ["0.2 s", "for the bot to decide on a photo", C.accent3]]
    .forEach(([b, l, col], i) => {
      const y = 1.45 + i * 1.2;
      T(s, b, { x: 6.5, y, w: 3.0, h: 0.6, fontSize: 34, bold: true, color: col, fontFace: "Cambria" });
      T(s, l, { x: 6.5, y: y + 0.6, w: 3.0, h: 0.4, fontSize: 13, color: C.text2, valign: "top" });
    });
  s.addNotes("Copies after Telegram-style compression, resizing and small crops still match. Heavy compression and crops of 5% or more are missed today; PDQ is the next step.");

  // ---------- 9. Status ----------
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Evidence" });
  head(s, "Where we are", "Built, mocked, next");
  const cols = [
    ["Built", C.accent1, ["Photo code and person check on the phone", "Telegram bot and Shield service", "Report page, USSD menu, private vault", "Review queue, map, sealed case files"]],
    ["Mocked", C.accent3, ["Payment provider console", "Partner bank app", "USSD phone (a web prop)"]],
    ["Next", C.accent2, ["Pilot with a provider and a bank", "Stronger fingerprint for crops", "Native speakers check Amharic, Afaan Oromoo, Tigrinya"]],
  ];
  cols.forEach(([h, col, items], i) => {
    const x = 0.5 + i * 3.05;
    card(s, x, 1.5, 2.85, 3.4, HEX.white, h + " column");
    T(s, h, { x: x + 0.25, y: 1.7, w: 2.35, h: 0.45, fontSize: 22, bold: true, color: col, fontFace: "Cambria" });
    s.addText(items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })),
      { x: x + 0.25, y: 2.3, w: 2.4, h: 2.45, fontSize: 13, color: C.text1, margin: 0, paraSpaceAfter: 8, valign: "top", isTextBox: true });
  });
  s.addNotes("Honest limits: no provider or bank has agreed yet; both are mocked inside our service. Translations were drafted and need native speakers.");

  // ---------- 10. Ask ----------
  pres.addSection({ title: "Close" });
  s = pres.addSlide({ masterName: "Soft", sectionTitle: "Close" });
  head(s, "Our ask", "Stop the next copy and the next payment");
  [[I.hand, "Payment providers and banks", "pilot the confirm-and-warn step"],
   [I.heart, "Women’s organisations", "bring the bot into the groups where leaks spread"],
   [I.check, "Native speakers", "check every word in our three languages"]].forEach(([ic, h, b], i) => {
    const y = 1.55 + i * 1.0;
    circleIcon(s, ic, 0.5, y, 0.65, i === 1 ? C.accent3 : C.accent1, h);
    T(s, [{ text: h, options: { bold: true, breakLine: true } }, { text: b, options: { color: C.text2 } }],
      { x: 1.35, y: y - 0.05, w: 4.2, h: 0.75, fontSize: 15, color: C.text1, valign: "middle" });
  });
  card(s, 6.0, 1.5, 3.5, 3.3, HEX.white, "Team card");
  T(s, "Team Ashara", { x: 6.3, y: 1.7, w: 3.0, h: 0.45, fontSize: 22, bold: true, color: C.accent1, fontFace: "Cambria" });
  const team = ["Ariyam Yilma", "Beamlak Kagnew", "Beamlak Solomon", "Eleni Andualem", "Arsema Haileyesus"];
  s.addText(team.map((t, j) => ({ text: t, options: { breakLine: j < team.length - 1 } })),
    { x: 6.3, y: 2.3, w: 3.0, h: 2.3, fontSize: 15, color: C.text1, margin: 0, paraSpaceAfter: 8, valign: "top", isTextBox: true });
  s.addNotes("Our ask: partners for the provider and bank step, organisations to bring the bot into groups, and native speakers. Thank you.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
