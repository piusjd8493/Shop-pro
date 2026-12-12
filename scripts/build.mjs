// Builds the ready-to-use app into www/ (used by the website, the Android app and the Windows app).
// Run: npm run build
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const out = join(root, "www");
const require = createRequire(import.meta.url);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let html = readFileSync(join(src, "ShopPro.html"), "utf8");

function patch(find, replace, label) {
  if (!html.includes(find)) throw new Error("Build patch not found: " + label);
  html = html.replace(find, replace);
}

// 1. Drop the Claude-only manifest.
html = html.replace(/<script type="application\/json" id="claude-artifacts-manifest">[\s\S]*?<\/script>\s*/, "");

// 2. Pictures: show the ones kept in Firestore, and redraw when they arrive.
patch(
  'function imgUrl(id){ return goodId(id) ? "/_blob/" + id : ""; }',
  'function imgUrl(id){ if (window.__spImg) return window.__spImg(id); return goodId(id) ? "/_blob/" + id : ""; }\n' +
    "window.__spRender = function(){ try { scheduleRender(); } catch(e){} };",
  "imgUrl"
);

// 3. Texts that pointed at claude.ai.
const texts = [
  ["Open the app on claude.ai while signed in.", "Connect to the internet and try again."],
  ["This language needs Claude to translate it the first time. Open the app on claude.ai.", "This language is not ready yet in this version. Use English or Kiswahili."],
  ["Only the Claude account that owns this app can create the owner sign-in. Open it while signed in to Claude as the owner.", "Only the owner can create the owner sign-in."],
  ["This copy of the app can't save. Open ShopPro from its claude.ai link, not a downloaded file.", "This device can't save to the shop. Check the internet and the shop code."],
  ["Claude's storage didn't answer. Wait a moment and try again.", "The shop's online storage didn't answer. Wait a moment and try again."],
  ["on your Claude account", "on a device that joined your shop as owner"],
];
for (const [a, b] of texts) html = html.split(a).join(b);

// 3b. Languages: only the ones whose translation ships with the app (src/i18n/<code>.json) are offered.
patch(
  "var DICT = {sw:SW}, RXS = {sw:SW_RX}, i18nBusy = {}, sampleApi = null, sampleImg = false;",
  "var DICT = {sw:SW}, RXS = {sw:SW_RX}, i18nBusy = {}, sampleApi = null, sampleImg = false;\n" +
    "(function(){ var B = window.SHOPPRO_I18N || {}; LANGS = LANGS.filter(function(x){ return x[0] === \"en\" || x[0] === \"sw\" || B[x[0]]; }); Object.keys(B).forEach(function(L){ var d = B[L]; DICT[L] = d.d; RXS[L] = SW_RX.map(function(r, i){ return [r[0], (d.rx && d.rx[i]) || null]; }); }); })();",
  "languages"
);

// 4. Web app manifest, icon and colours.
patch(
  "<title>ShopPro</title>",
  '<title>ShopPro</title>\n<link rel="icon" href="logo.svg" type="image/svg+xml">\n<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#14307F">',
  "title"
);

// 5. Firebase + the online bridge, loaded before the app.
patch(
  '<script id="app-script">',
  '<script src="vendor/firebase-app-compat.js"></script>\n' +
    '<script src="vendor/firebase-auth-compat.js"></script>\n' +
    '<script src="vendor/firebase-firestore-compat.js"></script>\n' +
    '<script src="firebase-config.js"></script>\n' +
    '<script src="i18n.js"></script>\n' +
    '<script src="tz-voice.js"></script>\n' +
    '<script src="shoppro-online.js"></script>\n' +
    '<script src="tanza-market.js"></script>\n' +
    '<script>if ("serviceWorker" in navigator && location.protocol === "https:" && !window.Capacitor) navigator.serviceWorker.register("sw.js").catch(function(){});</script>\n' +
    '<script id="app-script">',
  "app-script"
);

// New version number on every build, so phones and browsers never keep an old copy.
const V = Date.now().toString(36);
html = html.replace(/<script src="((?:vendor\/)?[a-z0-9-]+\.js)"><\/script>/g, (m, f) => '<script src="' + f + "?v=" + V + '"></script>');
html = html.replace('register("sw.js")', 'register("sw.js?v=' + V + '")');
writeFileSync(join(out, "index.html"), html);

for (const f of ["firebase-config.js", "shoppro-online.js", "tanza-market.js", "tz-voice.js", "logo.svg", "manifest.webmanifest", "sw.js", "download.html", "admin.html"]) {
  copyFileSync(join(src, f), join(out, f));
}
for (const f of ["icon-192.png", "icon-512.png"]) {
  if (existsSync(join(src, f))) copyFileSync(join(src, f), join(out, f));
}

// Translations bundled into one file.
const i18nDir = join(src, "i18n"), bundle = {};
if (existsSync(i18nDir)) for (const f of readdirSync(i18nDir)) {
  const m = f.match(/^([a-z]{2})\.json$/); if (!m) continue;
  const d = JSON.parse(readFileSync(join(i18nDir, f), "utf8"));
  if (d && d.d) bundle[m[1]] = { d: d.d, rx: d.rx || [] };
}
writeFileSync(join(out, "i18n.js"), "window.SHOPPRO_I18N = " + JSON.stringify(bundle) + ";\n");
console.log("Languages bundled:", ["en", "sw", ...Object.keys(bundle)].join(", "));

// Firebase files are copied from node_modules so the app also opens with no internet.
mkdirSync(join(out, "runners"), { recursive: true });
copyFileSync(join(src, "runners", "check.js"), join(out, "runners", "check.js"));
mkdirSync(join(out, "vendor"), { recursive: true });
const fbDir = dirname(require.resolve("firebase/package.json"));
for (const f of ["firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js"]) {
  copyFileSync(join(fbDir, f), join(out, "vendor", f));
}

// Map library for the admin app's shop map.
const lfDir = join(dirname(require.resolve("leaflet/package.json")), "dist");
mkdirSync(join(out, "vendor", "leaflet", "images"), { recursive: true });
for (const f of ["leaflet.js", "leaflet.css"]) copyFileSync(join(lfDir, f), join(out, "vendor", "leaflet", f));
for (const f of readdirSync(join(lfDir, "images"))) copyFileSync(join(lfDir, "images", f), join(out, "vendor", "leaflet", "images", f));

// Let GitHub Pages serve files as they are.
writeFileSync(join(out, ".nojekyll"), "");

// Brand: the app is called Tanza. Done on the built files so every screen and translation changes together.
const BRAND = "Tanza";
for (const f of readdirSync(out)) {
  if (!/\.(html|js|json|webmanifest)$/.test(f) || f === "firebase-config.js") continue;
  const fp = join(out, f), t = readFileSync(fp, "utf8");
  const n = t.replace(/Shop<em>Pro<\/em>/g, "Tan<em>za</em>").replace(/ShopPro/g, BRAND);
  if (n !== t) writeFileSync(fp, n);
}
console.log("Built www/ ✔");
