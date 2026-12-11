/*
  ShopPro online bridge.

  ShopPro was first built to run inside Claude, where it asks for its storage
  with window.claude.use("db"), use("user") and use("assets").
  This file gives the app the same calls, backed by Firebase:
    - Cloud Firestore keeps the shop data, shared live by every phone and computer of the shop.
    - Firestore's offline cache keeps working without internet and sends changes when the connection returns.
    - Anonymous sign-in gives each device an id. The shop's own usernames and passwords stay inside the app.

  Every shop (business) has its own "shop code". All its data lives under tenants/<code>/ in Firestore.
  The owner creates the shop on the first open and shares the code (or the join link) with workers.
*/
(function () {
  "use strict";
  var CFG = window.SHOPPRO_FIREBASE || {};
  var K_TENANT = "sp-tenant", K_ROLE = "sp-role";
  var ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function cleanCode(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function prettyCode(c) { return c.replace(/(.{4})(?=.)/g, "$1-"); }
  function newCode() {
    var a = new Uint32Array(12), s = "";
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += ALPHABET[a[i] % ALPHABET.length];
    return s;
  }
  function newId() {
    var a = new Uint8Array(12), s = "";
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += ("0" + a[i].toString(16)).slice(-2);
    return "a" + s;
  }

  /* Not set up yet: leave window.claude alone, so the app saves on this device only. */
  if (!CFG.apiKey || !CFG.projectId || typeof firebase === "undefined") {
    console.info("ShopPro: Firebase is not set up, saving on this device only.");
    return;
  }

  firebase.initializeApp(CFG);
  var auth = firebase.auth();
  var fs = firebase.firestore();
  if (CFG.emulatorHost) { auth.useEmulator("http://" + CFG.emulatorHost + ":9099"); fs.useEmulator(CFG.emulatorHost, 8081); }
  try { fs.settings({ ignoreUndefinedProperties: true, experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) {}
  var persistReady = fs.enablePersistence({ synchronizeTabs: true }).catch(function () {});
  var authReady = new Promise(function (resolve) {
    var done = false;
    auth.onAuthStateChanged(function (u) {
      if (u) { if (!done) { done = true; resolve(u); } return; }
      auth.signInAnonymously().catch(function () {
        /* offline on the very first open: keep going, the cache works and sign-in retries later */
        if (!done) { done = true; resolve(null); }
      });
    });
  });

  /* ---------- error codes: Firebase -> the codes the app expects ---------- */
  function mapErr(e) {
    var c = (e && e.code) || "unknown";
    var m = {
      "permission-denied": "revoked",
      "unauthenticated": "unavailable",
      "resource-exhausted": "quota_exceeded",
      "not-found": "invalid_argument",
      "invalid-argument": "invalid_argument",
      "unavailable": "unavailable",
      "deadline-exceeded": "unavailable"
    };
    if (c === "permission-denied" && window.__spLicCheck) setTimeout(window.__spLicCheck, 0);
    var out = new Error((e && e.message) || c);
    out.code = m[c] || String(c).replace(/-/g, "_");
    return out;
  }

  /*
    A write is saved in the offline cache at once, but its promise waits for the server.
    Offline, that could take hours and the app would wait. So we wait a short time only:
    Firestore keeps the write and sends it when the internet returns.
  */
  function write(p) {
    var wait = navigator.onLine === false ? 300 : 4000;
    return Promise.race([
      p.catch(function (e) { throw mapErr(e); }),
      new Promise(function (r) { setTimeout(r, wait); })
    ]);
  }

  var T = null;
  function P(path) { return "tenants/" + T + "/" + String(path).replace(/^\/+/, ""); }

  function wrapDoc(ref) {
    return {
      id: ref.id,
      get: function () { return ref.get().catch(function (e) { throw mapErr(e); }); },
      set: function (body) { return write(ref.set(body)); },
      update: function (body) {
        /* The app's update merges one level deep, and a null value removes an entry.
           A merge-set does exactly that, and also works offline and on a new document. */
        var del = firebase.firestore.FieldValue.delete(), out = {};
        Object.keys(body || {}).forEach(function (k) {
          var v = body[k];
          if (v && typeof v === "object" && !Array.isArray(v)) {
            var o = {}; Object.keys(v).forEach(function (sk) { o[sk] = v[sk] === null ? del : v[sk]; }); out[k] = o;
          } else out[k] = v === null ? del : v;
        });
        if (!Object.keys(out).length) return Promise.resolve();
        return write(ref.set(out, { merge: true }));
      },
      delete: function () { return write(ref.delete()); },
      onSnapshot: function (cb, err) {
        return ref.onSnapshot(function (s) { cb(s); }, function (e) { if (err) err(mapErr(e)); });
      }
    };
  }
  function wrapQuery(q) {
    return {
      orderBy: function (f, dir) { return wrapQuery(q.orderBy(f, dir)); },
      limit: function (n) { return wrapQuery(q.limit(n)); },
      where: function (a, b, c) { return wrapQuery(q.where(a, b, c)); },
      get: function () { return q.get().catch(function (e) { throw mapErr(e); }); },
      onSnapshot: function (cb, err) {
        return q.onSnapshot(function (s) { cb(s); }, function (e) { if (err) err(mapErr(e)); });
      }
    };
  }
  var dbApi = {
    doc: function (path) { return wrapDoc(fs.doc(P(path))); },
    collection: function (path) { return wrapQuery(fs.collection(P(path))); }
  };

  /* ---------- user ---------- */
  var userApi = {
    id: function () { return authReady.then(function (u) { return u ? u.uid : (lsGet("sp-device") || (lsSet("sp-device", newId()), lsGet("sp-device"))); }); },
    isOwner: function () { return Promise.resolve(lsGet(K_ROLE) === "owner"); },
    can: function () { return Promise.resolve(true); },
    profiles: function () { return Promise.resolve({}); }
  };

  /* ---------- pictures: kept small and stored in Firestore (free plan, works offline) ---------- */
  var imgs = {};
  window.__spImg = function (id) { return imgs[id] || ""; };
  function listenImages() {
    fs.collection(P("assets")).onSnapshot(function (snap) {
      var changed = false;
      snap.docChanges().forEach(function (ch) {
        if (ch.type === "removed") { delete imgs[ch.doc.id]; changed = true; return; }
        var d = ch.doc.data(); if (d && d.d && imgs[ch.doc.id] !== d.d) { imgs[ch.doc.id] = d.d; changed = true; }
      });
      if (changed && window.__spRender) window.__spRender();
    }, function () {});
  }
  function blobToDataUrl(b) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
      r.readAsDataURL(b);
    });
  }
  var assetsApi = {
    upload: function (blob) {
      var t = (blob && blob.type) || "";
      if (t && !/^image\/(png|jpe?g|webp|gif)$/.test(t)) { var e0 = new Error("type"); e0.code = "unsupported_type"; return Promise.reject(e0); }
      return blobToDataUrl(blob).then(function (url) {
        if (url.length > 900000) { var e = new Error("big"); e.code = "too_large"; throw e; }
        var id = newId();
        imgs[id] = url;
        return write(fs.doc(P("assets/" + id)).set({ d: url, at: Date.now() })).then(function () { return { id: id }; });
      });
    },
    delete: function (id) { delete imgs[id]; return write(fs.doc(P("assets/" + id)).delete()); }
  };

  function phoneToast(t) { var d = document.createElement("div"); d.textContent = t; d.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:30000;background:#14203a;color:#fff;padding:10px 14px;border-radius:12px;font:14px system-ui,sans-serif;max-width:90vw;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.3)"; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4500); }
  /* ---------- saving files (backups, reports) ---------- */
  var dlApi = {
    save: function (o) {
      var name = o.filename || "shoppro.txt", data = o.data;
      var Cap = window.Capacitor;
      if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.Filesystem) {
        var toText = typeof data === "string" ? Promise.resolve({ data: data, enc: "utf8" })
          : blobToDataUrl(data instanceof Blob ? data : new Blob([data])).then(function (u) { return { data: u.split(",")[1], enc: null }; });
        var FSP = Cap.Plugins.Filesystem, path = "Tanza/" + String(name).replace(/[\\/:*?"<>|]+/g, "_");
        return toText.then(function (x) {
          /* phone storage: Documents › Tanza. Older phones ask for storage permission first. */
          var args = { path: path, data: x.data, directory: "DOCUMENTS", recursive: true };
          if (x.enc) args.encoding = x.enc;
          var ask = FSP.requestPermissions ? FSP.requestPermissions().catch(function () {}) : Promise.resolve();
          return ask.then(function () { return FSP.writeFile(args); }).then(function (r) { phoneToast("Saved on this phone: Documents › Tanza › " + name); return r; })
            .catch(function () { var a2 = { path: name, data: x.data, directory: "CACHE", recursive: true }; if (x.enc) a2.encoding = x.enc; return FSP.writeFile(a2); });
        }).then(function (r) {
          if (Cap.Plugins.Share && r && r.uri) return Cap.Plugins.Share.share({ title: name, url: r.uri, dialogTitle: "Open or send " + name }).catch(function () {});
        });
      }
      var blob = data instanceof Blob ? data : new Blob([data], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return Promise.resolve();
    }
  };

  function clearLocalShopCache() {
    try {
      var ks = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf("duka-") === 0) ks.push(k); }
      ks.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  var CSS = ".sp-ov{position:fixed;inset:0;z-index:99999;background:#0F2466;display:flex;align-items:center;justify-content:center;padding:18px;font-family:'IBM Plex Sans',system-ui,sans-serif}" +
    ".sp-card{background:#fff;color:#14203a;border-radius:18px;max-width:420px;width:100%;padding:26px 22px;box-shadow:0 20px 60px rgba(0,0,0,.35)}" +
    ".sp-card h1{font-size:22px;margin:10px 0 4px}.sp-card p{margin:6px 0 14px;color:#4a5670;font-size:15px;line-height:1.45}" +
    ".sp-btn{display:block;width:100%;border:0;border-radius:12px;padding:14px;font-size:16px;font-weight:600;margin:10px 0;cursor:pointer}" +
    ".sp-pri{background:#F26A0F;color:#fff}.sp-sec{background:#eef2fb;color:#14307F}" +
    ".sp-in{width:100%;box-sizing:border-box;font-size:20px;letter-spacing:2px;text-transform:uppercase;padding:12px;border:2px solid #c9d3ea;border-radius:12px;text-align:center}" +
    ".sp-err{color:#c0262d;font-size:14px;min-height:18px}.sp-logo{width:56px;height:56px}" +
    ".sp-code{font-size:26px;font-weight:700;letter-spacing:2px;text-align:center;background:#eef2fb;border-radius:12px;padding:12px;margin:8px 0;color:#14307F;user-select:all}" +
    ".sp-chip{position:fixed;right:12px;bottom:12px;z-index:9000;border:0;border-radius:20px;background:#14307F;color:#fff;font-size:12px;padding:6px 10px;opacity:.75;cursor:pointer}" +
    "@media (max-width:820px){.sp-chip{display:none}}.sp-chip:hover{opacity:1}.sp-row{display:flex;gap:8px}.sp-seller{margin-top:12px;padding:12px;border-radius:12px;background:#EEF2FB;font-size:14px;line-height:1.5}.sp-seller a{color:#1E3FA8;font-weight:600}.sp-lic-bar{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9000;background:#FFF4E5;color:#6B3A00;border:1px solid #F4C07A;border-radius:999px;padding:6px 8px 6px 14px;display:flex;gap:8px;align-items:center;font:14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.12);max-width:calc(100% - 16px)}.sp-lic-bar button{border:0;border-radius:999px;padding:5px 12px;font-weight:700;cursor:pointer;background:#F26B1D;color:#fff}.sp-lic-bar button[data-a=x]{background:none;color:#6B3A00;padding:2px 6px;font-size:18px}.sp-lbl{display:block;font-size:13px;font-weight:600;margin:10px 0 4px;color:#4a5670}.sp-dl{display:block;text-align:center;margin-top:14px;color:#1E3FA8;font-weight:600;font-size:14px}.sp-row .sp-btn{flex:1}" + ".sp-sup{max-width:480px;max-height:94vh;overflow:auto;padding:20px 18px}.sp-sup-h{display:flex;gap:12px;align-items:center}.sp-sup-h .sp-logo{width:44px;height:44px}.sp-sup-h h1{font-size:19px;margin:0}.sp-sup-st{font-size:13px;color:#4a5670}" + ".sp-sup-who{display:flex;gap:10px;align-items:center;margin-top:12px;padding:10px;border-radius:12px;background:#F7F8FB}.sp-sup-who img{width:42px;height:42px;border-radius:50%;object-fit:cover}.sp-sup-who b{display:block;font-size:15px}.sp-sup-who small{display:block;color:#4a5670;font-size:12.5px}.sp-sup-c{display:flex;gap:8px;margin:12px 0 4px}.sp-sup-b{flex:1;text-align:center;padding:10px 6px;border-radius:12px;background:#EEF2FB;color:#14307F;font-weight:700;text-decoration:none;font-size:14px}" + ".sp-tabs{display:flex;gap:6px;margin:12px 0 8px;background:#EEF2FB;border-radius:12px;padding:4px}.sp-tabs button{flex:1;border:0;background:none;padding:9px;border-radius:9px;font-weight:700;color:#4a5670;cursor:pointer;font-size:15px}.sp-tabs button.on{background:#fff;color:#14307F;box-shadow:0 1px 4px rgba(0,0,0,.1)}" + ".sp-msgs{max-height:42vh;min-height:120px;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:6px 2px}.sp-m{max-width:84%;padding:8px 11px;border-radius:14px;font-size:14px;line-height:1.4;background:#EEF2FB;align-self:flex-start}.sp-m.me{background:#1E3FA8;color:#fff;align-self:flex-end}.sp-m small{display:block;opacity:.7;font-size:11px;margin-top:3px}.sp-empty{font-size:14px;color:#4a5670;text-align:center}" + ".sp-send{display:flex;gap:8px;align-items:flex-end}.sp-send textarea{flex:1;font:inherit;font-size:15px;padding:10px;border:2px solid #c9d3ea;border-radius:12px;resize:none}.sp-send .sp-btn{width:auto;margin:0;padding:12px 16px}" + ".sp-sel,.sp-in2{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px;border:2px solid #c9d3ea;border-radius:12px;background:#fff}";
  function addCss() { if (document.getElementById("sp-css")) return; var s = document.createElement("style"); s.id = "sp-css"; s.textContent = CSS; document.head.appendChild(s); }
  var LOGO = '<img class="sp-logo" src="logo.svg" alt="">';

  function isWeb() { return /^https?:/.test(location.protocol) && !window.Capacitor && !/Electron/i.test(navigator.userAgent); }
  function showSetup(fromLink, done) {
    addCss();
    var ov = document.createElement("div"); ov.className = "sp-ov"; document.body.appendChild(ov);
    function screenStart() {
      ov.innerHTML = '<div class="sp-card">' + LOGO + '<h1>Welcome to ShopPro</h1><p>Karibu! Log in if you already have a username and password, or sign up to create a new shop.</p>' +
        '<button class="sp-btn sp-pri" data-a="login">Log in<br><small style="font-weight:400">Ingia kwa jina na nenosiri</small></button>' +
        '<button class="sp-btn sp-sec" data-a="new">Sign up: create a new shop<br><small style="font-weight:400">Jisajili: fungua duka jipya</small></button>' +
        '<button class="sp-btn sp-sec" data-a="join" style="font-size:14px;padding:11px">Join a shop with its code<br><small style="font-weight:400">Ingia kwenye duka kwa namba yake</small></button>' +
        (isWeb() ? '<a class="sp-dl" href="download.html">Download the app for phone or computer · Pakua programu</a>' : "") + '</div>';
    }
    function screenJoin(err, code) {
      ov.innerHTML = '<div class="sp-card">' + LOGO + '<h1>Join a shop</h1><p>Type the shop code. The owner sees it in ShopPro under the "Shop code" button.</p>' +
        '<input class="sp-in" id="sp-code" placeholder="XXXX-XXXX-XXXX" autocomplete="off" value="' + (code ? prettyCode(code) : "") + '">' +
        '<p style="margin:14px 0 4px">Who are you?</p>' +
        '<div class="sp-row"><button class="sp-btn sp-sec" data-a="join-worker">Worker<br><small style="font-weight:400">Mfanyakazi</small></button>' +
        '<button class="sp-btn sp-sec" data-a="join-owner">Owner<br><small style="font-weight:400">Mmiliki</small></button></div>' +
        '<div class="sp-err" id="sp-err">' + (err || "") + '</div><button class="sp-btn" style="background:none;color:#4a5670" data-a="back">Back</button></div>';
    }
    function screenLogin(err, user) {
      ov.innerHTML = '<div class="sp-card">' + LOGO + '<h1>Log in</h1><p>Use the username and password you use in ShopPro. Works on any phone or computer.<br><small>Ingia kwa jina la mtumiaji na nenosiri lako.</small></p>' +
        '<form id="sp-login" autocomplete="on"><label class="sp-lbl" for="sp-user">Username · Jina la mtumiaji</label><input class="sp-in" id="sp-user" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + (user || "").replace(/"/g, "") + '">' +
        '<label class="sp-lbl" for="sp-pw">Password · Nenosiri</label><input class="sp-in" id="sp-pw" type="password" autocomplete="current-password">' +
        '<div class="sp-err" id="sp-err">' + (err || "") + '</div><button class="sp-btn sp-pri" type="submit">Log in · Ingia</button></form>' +
        '<p style="font-size:13px;margin:6px 0 0">Forgot your password? Workers ask the owner. First time on the new version? Use <b>Join a shop with its code</b> once.</p>' +
        '<button class="sp-btn" style="background:none;color:#4a5670" data-a="back">Back</button></div>';
      setTimeout(function () { var u = document.getElementById(user ? "sp-pw" : "sp-user"); if (u) u.focus(); }, 50);
    }
    async function doLogin() {
      var u = String((document.getElementById("sp-user") || {}).value || "").trim().toLowerCase(), pw = String((document.getElementById("sp-pw") || {}).value || "");
      var er = document.getElementById("sp-err");
      if (!u || !pw) { er.textContent = "Type your username and password."; return; }
      busy(true); er.style.color = "#4a5670"; er.textContent = "Checking…";
      await upTo(authReady, 8000);
      try {
        var snap = await fs.doc("tenants/" + await loginId(u, pw)).get();
        var d = snap.exists ? snap.data() : null;
        if (!d || !d.t) {
          busy(false); er.style.color = ""; er.textContent = snap.metadata && snap.metadata.fromCache ? "No internet. Connect to log in." : "Wrong username or password. If this account was made before this update, use Join a shop with its code once.";
          return;
        }
        try { sessionStorage.setItem("sp-auto", JSON.stringify({ u: u, pw: pw })); } catch (e) {}
        finish(d.t, d.r === "worker" ? "worker" : "owner");
      } catch (e) { busy(false); er.style.color = ""; er.textContent = navigator.onLine === false ? "No internet. Connect to log in." : "Could not check. Try again."; }
    }
    function screenCreated(code) {
      ov.innerHTML = '<div class="sp-card">' + LOGO + '<h1>Your shop is ready</h1><p>This is your shop code. Workers type it when they open ShopPro on their own phone or computer. You can see it again any time from the "Shop code" button.</p>' +
        '<div class="sp-code">' + prettyCode(code) + '</div><button class="sp-btn sp-pri" data-a="go">Continue</button><button class="sp-btn" style="background:none;color:#4a5670" data-a="back">Back</button></div>';
    }
    function busy(on) { ov.querySelectorAll("button").forEach(function (b) { b.disabled = on; b.style.opacity = on ? ".6" : ""; }); }
    async function join(role) {
      var code = cleanCode((document.getElementById("sp-code") || {}).value);
      if (code.length < 8) { document.getElementById("sp-err").textContent = "Type the full shop code."; return; }
      busy(true);
      await upTo(authReady, 8000);
      try {
        var snap = await fs.doc("tenants/" + code).get();
        if (!snap.exists) {
          var hint = snap.metadata && snap.metadata.fromCache ? "No internet. Connect once to join the shop." : "No shop has this code. Check it and try again.";
          busy(false); document.getElementById("sp-err").textContent = hint; return;
        }
      } catch (e) {
        busy(false); document.getElementById("sp-err").textContent = navigator.onLine === false ? "No internet. Connect once to join the shop." : "Could not check the code. Try again."; return;
      }
      finish(code, role);
    }
    function finish(code, role) {
      if (cleanCode(lsGet(K_TENANT)) !== code) clearLocalShopCache();
      lsSet(K_TENANT, code); lsSet(K_ROLE, role);
      if (fromLink && history.replaceState) history.replaceState(null, "", location.pathname + location.hash);
      ov.remove(); done(code, role);
    }
    var created = null;
    ov.addEventListener("click", async function (ev) {
      var b = ev.target.closest("button[data-a]"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "new") {
        busy(true);
        await upTo(authReady, 8000);
        var code = newCode();
        try { await write(fs.doc("tenants/" + code).set({ created: firebase.firestore.FieldValue.serverTimestamp(), v: 1 })); }
        catch (e) { busy(false); alertText("Could not create the shop. Check the internet and try again."); return; }
        created = code; screenCreated(code);
      }
      else if (a === "join") screenJoin("", fromLink);
      else if (a === "login") screenLogin("");
      else if (a === "join-worker") join("worker");
      else if (a === "join-owner") join("owner");
      else if (a === "back") screenStart();
      else if (a === "go" && created) finish(created, "owner");
    });
    ov.addEventListener("submit", function (ev) { if (ev.target.id === "sp-login") { ev.preventDefault(); doLogin(); } });
    function alertText(t) { var c = ov.querySelector(".sp-card p"); if (c) { c.textContent = t; c.style.color = "#c0262d"; } }
    if (fromLink) screenJoin("", fromLink); else screenStart();
  }

  /* A small "Shop code" button, so the owner can share the code and anyone can switch shop. */
  function addChip() {
    addCss();
    var b = document.createElement("button"); b.className = "sp-chip"; b.textContent = "Shop code";
    b.addEventListener("click", showCode);
    document.body.appendChild(b);
  }
  function showCode() {
    addCss();
    {
      var link = location.protocol.indexOf("http") === 0 && !/localhost/.test(location.host) ? location.origin + location.pathname + "?shop=" + T : "";
      var ov = document.createElement("div"); ov.className = "sp-ov"; ov.style.background = "rgba(15,36,102,.85)";
      ov.innerHTML = '<div class="sp-card"><h1>Shop code</h1><p>Workers type this code when they first open ShopPro. ' + (link ? "Or send them the link below." : "") + '</p>' +
        '<div class="sp-code">' + prettyCode(T) + '</div>' + (link ? '<p style="word-break:break-all;font-size:13px">' + link + '</p>' : "") +
        '<button class="sp-btn sp-pri" data-a="copy">Copy ' + (link ? "link" : "code") + '</button>' +
        '<button class="sp-btn sp-sec" data-a="close">Close</button>' +
        '<button class="sp-btn" style="background:none;color:#c0262d;font-size:14px" data-a="leave">Use a different shop on this device</button></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", function (ev) {
        var x = ev.target.closest("button[data-a]"); if (!x) { if (ev.target === ov) ov.remove(); return; }
        var a = x.getAttribute("data-a");
        if (a === "close") ov.remove();
        if (a === "copy") { var txt = link || prettyCode(T); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { x.textContent = "Copied"; }, function () { x.textContent = txt; }); }
        if (a === "leave" && confirm("Leave this shop on this device? The shop's data stays safe online. You can join again with the code.")) {
          lsSet(K_TENANT, null); lsSet(K_ROLE, null); clearLocalShopCache(); location.reload();
        }
      });
    }
  }
  window.__spShowCode = function () { if (T) showCode(); };
  /* ---------- subscription: free trial, activation codes, lock when it ends ---------- */
  var DAY = 86400000, lic = null, licBusy = false;
  function fmtDay(ms) { try { return new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return new Date(ms).toDateString(); } }
  async function serverNow() {
    try {
      var ref = fs.doc("tenants/" + T);
      await Promise.race([ref.update({ ping: firebase.firestore.FieldValue.serverTimestamp() }), new Promise(function (r, j) { setTimeout(function () { j(new Error("slow")); }, 6000); })]);
      var d = await ref.get({ source: "server" });
      var p = d.data().ping; if (p && p.toMillis) return p.toMillis();
    } catch (e) {}
    return null;
  }
  async function licStatus() {
    if (!T) return null;
    await upTo(authReady, 6000);
    var now = await serverNow(), online = now != null; now = now || Date.now();
    var L = null, t = null;
    try { L = await fs.doc("licenses/" + T).get(); } catch (e) {}
    try { t = await fs.doc("tenants/" + T).get(); } catch (e) {}
    var st = { now: now, online: online };
    try { var cf = await fs.doc("config/seller").get(); if (cf.exists) st.seller = cf.data(); } catch (e) {}
    var trialDays = st.seller && typeof st.seller.trialDays === "number" ? st.seller.trialDays : 14;
    if (L && L.exists && L.data().until) { st.kind = L.data().free ? "free" : "paid"; st.end = L.data().until.toMillis(); }
    else {
      var c = t && t.exists ? t.data().created : null;
      if (c && c.toMillis) { st.kind = "trial"; st.end = c.toMillis() + trialDays * DAY; }
      else { st.kind = "legacy"; st.end = Date.UTC(2027, 1, 1); }
    }
    st.left = Math.ceil((st.end - now) / DAY);
    st.over = now >= st.end;
    lic = st; lsSet("sp-lic", JSON.stringify(st));
    return st;
  }
  async function redeem(raw) {
    var code = cleanCode(raw);
    if (code.length < 8) throw new Error("Type the full activation code.");
    await upTo(authReady, 8000);
    var cd;
    try { cd = await fs.doc("codes/" + code).get({ source: "server" }); } catch (e) { throw new Error(navigator.onLine === false ? "No internet. Connect to activate." : "Could not check the code. Try again."); }
    if (!cd.exists) throw new Error("This code is not correct. Check it and try again.");
    var c = cd.data();
    if (c.used) throw new Error("This code was already used.");
    var now = await serverNow(); if (now == null) throw new Error("No internet. Connect to activate.");
    var cur = null; try { var L = await fs.doc("licenses/" + T).get({ source: "server" }); if (L.exists && L.data().until) cur = L.data().until.toMillis(); } catch (e) {}
    var base = cur && cur > now ? cur : now, until = base + c.days * DAY;
    var b = fs.batch();
    b.update(fs.doc("codes/" + code), { used: T, usedAt: firebase.firestore.FieldValue.serverTimestamp() });
    b.set(fs.doc("licenses/" + T), { until: firebase.firestore.Timestamp.fromMillis(until), code: code, at: firebase.firestore.FieldValue.serverTimestamp(), plan: String(c.label || (c.days + " days")) });
    try { await b.commit(); } catch (e) { throw new Error("The code could not be used. Try again, or ask the seller."); }
    return until;
  }
  function sellerHTML(st) {
    var sl = (st && st.seller) || {};
    return (sl.name || sl.phone || sl.note) ? '<div class="sp-seller"><b>' + esc(sl.name || "ShopPro") + '</b>' + (sl.phone ? '<br><a href="tel:' + esc(sl.phone) + '">' + esc(sl.phone) + '</a>' + (sl.whatsapp !== false ? ' · <a href="https://wa.me/' + esc(String(sl.phone).replace(/[^0-9]/g, "")) + '" target="_blank" rel="noopener">WhatsApp</a>' : "") : "") + (sl.note ? '<br><small>' + esc(sl.note) + '</small>' : "") + '</div>' : "";
  }
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function statusLine(st) {
    if (!st) return "";
    var what = st.kind === "trial" ? "Free trial" : st.kind === "legacy" || st.kind === "free" ? "Free period" : "Subscription";
    return st.over ? '<b style="color:#c0262d">' + what + ' ended on ' + fmtDay(st.end) + '</b>'
      : '<b>' + what + ' active until ' + fmtDay(st.end) + '</b> · ' + st.left + (st.left === 1 ? " day" : " days") + ' left';
  }
  function subDialog(locked) {
    addCss();
    var old = document.querySelector(".sp-lic-ov"); if (old) old.remove();
    var ov = document.createElement("div"); ov.className = "sp-ov sp-lic-ov"; if (!locked) ov.style.background = "rgba(15,36,102,.85)";
    var st = lic;
    ov.innerHTML = '<div class="sp-card"><img class="sp-logo" src="logo.svg" alt=""><h1>' + (locked ? "Your ShopPro time has ended" : "Subscription") + '</h1>' +
      '<p>' + (locked ? "To keep using ShopPro, enter an activation code from the seller. Your data is safe and comes back as soon as you activate.<br><small>Muda wa kutumia ShopPro umekwisha. Weka namba ya uanzishaji kutoka kwa muuzaji. Taarifa zako ziko salama.</small>" : statusLine(st)) + '</p>' +
      '<label class="sp-lbl" for="sp-act">Activation code · Namba ya uanzishaji</label><input class="sp-in" id="sp-act" placeholder="XXXX-XXXX-XXXX" autocomplete="off">' +
      '<div class="sp-err" id="sp-act-err"></div><button class="sp-btn sp-pri" data-a="act">Activate · Anzisha</button>' +
      '<p style="font-size:13px;margin:8px 0 0">Your shop code: <b>' + prettyCode(T || "") + '</b>. Give it to the seller when you buy a code.</p>' + sellerHTML(st) +
      '<div class="sp-row"><button class="sp-btn sp-pri" data-a="pay">💳 ' + tr("Pay") + '</button><button class="sp-btn sp-sec" data-a="msg">💬 ' + tr("Message Tanza") + '</button></div>' +
      (locked ? '<button class="sp-btn" style="background:none;color:#4a5670" data-a="recheck">I already paid: check again</button><button class="sp-btn" style="background:none;color:#4a5670;font-size:14px" data-a="leave">Use a different shop on this device</button>' : '<button class="sp-btn sp-sec" data-a="close">Close</button>') + '</div>';
    if (!locked) ov.classList.add("sp-lic-open"); else { watchLicence(); supListen(); }
    document.body.appendChild(ov);
    ov.addEventListener("click", async function (ev) {
      var x = ev.target.closest("button[data-a]"); if (!x) { if (!locked && ev.target === ov) ov.remove(); return; }
      var a = x.getAttribute("data-a"), er = ov.querySelector("#sp-act-err");
      if (a === "close") ov.remove();
      if (a === "pay") supDialog("pay", locked);
      if (a === "msg") supDialog("chat", locked);
      if (a === "leave") { lsSet(K_TENANT, null); lsSet(K_ROLE, null); clearLocalShopCache(); location.href = location.pathname; }
      if (a === "recheck") { x.disabled = true; var s2 = await licStatus(); x.disabled = false; if (s2 && !s2.over) location.reload(); else er.textContent = "Still not active. Enter a code, or ask the seller."; }
      if (a === "act") {
        x.disabled = true; er.style.color = "#4a5670"; er.textContent = "Checking…";
        try { var until = await redeem(ov.querySelector("#sp-act").value); er.style.color = "#157a3d"; er.textContent = "Activated until " + fmtDay(until) + ". Thank you!"; await licStatus(); setTimeout(function () { if (locked) location.reload(); else { ov.remove(); paintBanner(); } }, 1500); }
        catch (e) { er.style.color = ""; er.textContent = e.message; x.disabled = false; }
      }
    });
  }
  function paintBanner() {
    var b = document.getElementById("sp-lic-bar"); if (b) b.remove();
    if (!lic || lic.over || lic.left > 7 || lsGet(K_ROLE) !== "owner") return;
    if (lsGet("sp-lic-hide") === String(lic.end) + "|" + lic.left) return;
    addCss();
    b = document.createElement("div"); b.id = "sp-lic-bar"; b.className = "sp-lic-bar";
    b.innerHTML = '<span>' + (lic.kind === "trial" ? "Free trial" : "Subscription") + ': <b>' + Math.max(0, lic.left) + (lic.left === 1 ? " day" : " days") + ' left</b></span><button data-a="renew">Renew</button><button data-a="x" aria-label="Hide">×</button>';
    b.addEventListener("click", function (ev) { var a = ev.target.getAttribute("data-a"); if (a === "renew") subDialog(false); if (a === "x") { lsSet("sp-lic-hide", String(lic.end) + "|" + lic.left); b.remove(); } });
    document.body.appendChild(b);
  }
  async function licCheck() {
    if (licBusy || !T) return; licBusy = true;
    try { var st = await licStatus(); if (st && st.over && (st.online || navigator.onLine === false)) subDialog(true); else { var lo = document.querySelector(".sp-lic-ov"); if (lo && !lo.querySelector('[data-a="close"]')) lo.remove(); paintBanner(); } }
    finally { licBusy = false; }
  }
  window.__spLicCheck = licCheck;
  window.__spSubscription = function () { if (!T) return; licStatus().then(function () { subDialog(!!(lic && lic.over)); }); };
  window.__spLicInfo = function () { return lic; };

  /* ---------- alerts with sound on phone and PC, also while the app is in the background ---------- */
  function plug(n) { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins ? C.Plugins[n] : null; }
  function tr(s) { try { return typeof window.T === "function" ? window.T(s) : s; } catch (e) { return s; } }
  var IS_PC = /Electron/i.test(navigator.userAgent), alertNo = 1, alertReady = null;
  function alertsSetup(ask) {
    var LN = plug("LocalNotifications");
    if (!LN) return Promise.resolve(false);
    if (alertReady && !ask) return alertReady;
    alertReady = (async function () {
      try {
        var p = await LN.checkPermissions();
        if (p.display !== "granted" && ask !== false) p = await LN.requestPermissions();
        if (p.display !== "granted") return false;
        try { await LN.createChannel({ id: "tanza-alerts", name: "Tanza alerts", description: "Sales, chat, calls and subscription", importance: 5, visibility: 1, vibration: true, lights: true }); } catch (e) {}
        var FS = plug("ForegroundService");
        if (FS) {
          try { await FS.createNotificationChannel({ id: "tanza-run", name: "Tanza running", description: "Keeps Tanza ready to alert you", importance: 2 }); } catch (e) {}
          try { await FS.startForegroundService({ id: 4242, title: "Tanza", body: tr("Tanza is on. You get alerts for sales, chat and calls."), smallIcon: "ic_stat_tanza", silent: true, notificationChannelId: "tanza-run" }); } catch (e) {}
        }
        return true;
      } catch (e) { return false; }
    })();
    return alertReady;
  }
  window.__spAlertsSetup = alertsSetup;
  window.__spAlertsNative = function () { return !!plug("LocalNotifications"); };
  function away() { return document.hidden || (IS_PC && !document.hasFocus()); }
  /* returns true when the phone or PC app showed it, so the page doesn't show it again */
  window.__spNotify = function (title, body, always) {
    if (!always && !away()) return !!plug("LocalNotifications") || IS_PC;
    var LN = plug("LocalNotifications");
    if (LN) {
      alertsSetup(false).then(function (ok) {
        if (!ok) return;
        LN.schedule({ notifications: [{ id: (alertNo++ % 100000) + 1, title: String(title || "Tanza"), body: String(body || ""), channelId: "tanza-alerts", smallIcon: "ic_stat_tanza", iconColor: "#F26B1D", autoCancel: true }] }).catch(function () {});
      });
      return true;
    }
    if (IS_PC && "Notification" in window) {
      try { var n = new Notification(String(title || "Tanza"), { body: String(body || ""), icon: "icon-192.png" }); n.onclick = function () { try { if (window.tanzaPC) window.tanzaPC.show(); window.focus(); } catch (e) {} }; } catch (e) {}
      return true;
    }
    return false;
  };

  /* ---------- talk to Tanza (the developer) and pay for the subscription ---------- */
  var SUP = { list: [], unsub: null, seen: +(lsGet("sp-sup-seen") || 0), panel: null, nShops: +(lsGet("sp-nshops") || 1) || 1 };
  function supAt(m) { return m.at && m.at.toMillis ? m.at.toMillis() : (m.t || Date.now()); }
  function money(n, cur) { return (cur || "TSh") + " " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function price(sl, months, n) {
    var p1 = +sl.price1 || 0, px = sl.priceX === "" || sl.priceX == null ? p1 : +sl.priceX || 0;
    var per = p1 + Math.max(0, n - 1) * px, tot = per * months;
    if (months >= 12 && +sl.disc12) tot = tot * (1 - (+sl.disc12) / 100);
    else if (months >= 6 && +sl.disc6) tot = tot * (1 - (+sl.disc6) / 100);
    return Math.round(tot);
  }
  function supListen() {
    if (SUP.unsub || !T) return;
    try {
      SUP.unsub = fs.collection("tenants/" + T + "/support").orderBy("at").limitToLast(80).onSnapshot(function (s) {
        var first = !SUP.loaded; SUP.loaded = true;
        SUP.list = s.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
        var fresh = SUP.list.filter(function (m) { return m.from === "dev" && supAt(m) > SUP.seen; });
        if (fresh.length && !first) {
          var m = fresh[fresh.length - 1];
          window.__spNotify("Tanza", m.text || tr("New message from Tanza"), true);
          try { if (window.__spBeep) window.__spBeep(); } catch (e) {}
          if (m.kind === "ok") licCheck();
          if (!SUP.panel) phoneToast("Tanza: " + (m.text || ""));
        }
        if (fresh.some(function (m) { return m.kind === "ok"; })) licCheck();
        paintSupBadge(); if (SUP.panel) SUP.panel.paint();
      }, function () {});
    } catch (e) {}
  }
  function supUnread() { return SUP.list.filter(function (m) { return m.from === "dev" && supAt(m) > SUP.seen; }).length; }
  window.__spSupUnread = supUnread;
  function paintSupBadge() { try { if (window.__spRender && supUnread() !== SUP.lastBadge) { SUP.lastBadge = supUnread(); window.__spRender(); } } catch (e) {} }
  function supMarkSeen() { var last = 0; SUP.list.forEach(function (m) { if (m.from === "dev") last = Math.max(last, supAt(m)); }); if (last > SUP.seen) { SUP.seen = last; lsSet("sp-sup-seen", String(last)); paintSupBadge(); } }
  async function supSend(body) {
    var who = lsGet(K_ROLE) === "worker" ? "worker" : "owner";
    var nm = SUP.shopName || lsGet("sp-myname") || "";
    var doc = Object.assign({ at: firebase.firestore.FieldValue.serverTimestamp(), t: Date.now(), from: "shop", who: who, name: nm }, body);
    var ref = fs.collection("tenants/" + T + "/support").doc();
    var w1 = ref.set(doc);
    var w2 = fs.doc("tenants/" + T).set({ sup: { at: firebase.firestore.FieldValue.serverTimestamp(), last: String(body.text || "").slice(0, 140), unread: true, pay: body.kind === "pay" ? true : (SUP.list.some(function (m) { return m.kind === "pay" && m.status === "pending"; })) }, nm: nm || null }, { merge: true });
    await Promise.race([Promise.all([w1, w2]), new Promise(function (r) { setTimeout(r, 4000); })]);
    return ref.id;
  }
  async function countShops() {
    try {
      var s = await fs.collection("tenants/" + T + "/shops").get(), n = 0, names = [];
      s.docs.forEach(function (d) { var x = d.data() || {}; if (x.deleted) return; n++; var st = x.settings || {}; if (st.shopName) names.push(st.shopName); });
      if (n) { SUP.nShops = n; lsSet("sp-nshops", String(n)); SUP.shopName = names.join(" · "); lsSet("sp-shopname", SUP.shopName); }
      var t = await fs.doc("tenants/" + T).get(); var td = t.exists ? t.data() : {};
      if (n && (td.n !== n || td.nm !== SUP.shopName)) fs.doc("tenants/" + T).set({ n: n, nm: SUP.shopName }, { merge: true }).catch(function () {});
    } catch (e) {}
  }
  SUP.shopName = lsGet("sp-shopname") || "";
  function supDialog(tab, locked) {
    addCss(); supListen();
    var old = document.querySelector(".sp-sup-ov"); if (old) old.remove();
    var ov = document.createElement("div"); ov.className = "sp-ov sp-sup-ov"; ov.style.background = "rgba(15,36,102,.88)"; ov.style.zIndex = "100000";
    var sl = (lic && lic.seller) || {}, phone = String(sl.phone || "").trim(), digits = phone.replace(/[^0-9]/g, "");
    var mode = tab || "chat";
    ov.innerHTML = '<div class="sp-card sp-sup"><div class="sp-sup-h">' + LOGO + '<div><h1>' + tr("Tanza help and payments") + '</h1><div class="sp-sup-st">' + statusLine(lic) + '</div></div></div>' +
      (sl.name || sl.photo ? '<div class="sp-sup-who">' + (sl.photo ? '<img src="' + esc(sl.photo) + '" alt="">' : "") + '<div><b>' + esc(sl.name || "Tanza") + '</b>' + (sl.place || sl.email ? '<small>' + esc([sl.place, sl.email].filter(Boolean).join(" · ")) + '</small>' : "") + (sl.note ? '<small>' + esc(sl.note) + '</small>' : "") + '</div></div>' : "") +
      (phone ? '<div class="sp-sup-c"><a class="sp-sup-b" href="tel:' + esc(phone) + '">📞 ' + tr("Call") + '</a><a class="sp-sup-b" href="https://wa.me/' + esc(digits) + '" target="_blank" rel="noopener">💬 WhatsApp</a><a class="sp-sup-b" href="sms:' + esc(phone) + '">✉️ SMS</a></div>' : "") +
      '<div class="sp-tabs"><button data-s="chat" class="' + (mode === "chat" ? "on" : "") + '">' + tr("Messages") + '</button><button data-s="pay" class="' + (mode === "pay" ? "on" : "") + '">' + tr("Pay") + '</button></div>' +
      '<div id="sp-sup-body"></div><button class="sp-btn sp-sec" data-s="close">' + tr("Close") + '</button></div>';
    document.body.appendChild(ov);
    var body = ov.querySelector("#sp-sup-body");
    function paint() {
      ov.querySelectorAll(".sp-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-s") === mode); });
      if (mode === "chat") {
        var keep = body.querySelector("#sp-sup-in"), val = keep ? keep.value : "";
        body.innerHTML = '<div class="sp-msgs" id="sp-msgs">' + (SUP.list.length ? SUP.list.map(function (m) {
          var mine = m.from !== "dev", tx = m.kind === "pay" ? "💳 " + (m.text || "") + '<br><small>' + (m.status === "ok" ? "✅ " + tr("Approved") : m.status === "no" ? "❌ " + tr("Not accepted") : "⏳ " + tr("Waiting for Tanza to confirm")) + '</small>' : esc(m.text || "");
          return '<div class="sp-m ' + (mine ? "me" : "dev") + '"><div>' + (m.kind === "pay" ? tx : tx.replace(/\n/g, "<br>")) + '</div><small>' + new Date(supAt(m)).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + '</small></div>';
        }).join("") : '<p class="sp-empty">' + tr("Write to Tanza about your subscription or any problem. You get the answer here.") + '</p>') + '</div>' +
          '<div class="sp-send"><textarea id="sp-sup-in" rows="2" placeholder="' + esc(tr("Type a message…")) + '"></textarea><button class="sp-btn sp-pri" data-s="send">' + tr("Send") + '</button></div>';
        var inp = body.querySelector("#sp-sup-in"); inp.value = val;
        var box = body.querySelector("#sp-msgs"); box.scrollTop = box.scrollHeight; supMarkSeen();
      } else {
        var n = SUP.nShops || 1, cur = sl.cur || "TSh", has = +sl.price1 > 0;
        var opts = [[1, tr("1 month")], [3, tr("3 months")], [6, tr("6 months")], [12, tr("1 year")]];
        var pend = SUP.list.filter(function (m) { return m.kind === "pay" && m.status === "pending"; }).pop();
        body.innerHTML = (pend ? '<div class="sp-seller">⏳ ' + tr("Your payment is waiting for Tanza to confirm. The app opens by itself when it is confirmed.") + '<br><small>' + esc(pend.text || "") + '</small></div>' : "") +
          '<p style="margin:8px 0 4px">' + (n > 1 ? tr("Your account has $1 shops.").replace("$1", n) : tr("Your account has 1 shop.")) + '</p>' +
          '<label class="sp-lbl" for="sp-pm">' + tr("How long") + '</label><select class="sp-sel" id="sp-pm">' + opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + (has ? " · " + money(price(sl, o[0], n), cur) : "") + '</option>'; }).join("") + '</select>' +
          (sl.pay ? '<div class="sp-seller"><b>' + tr("How to pay") + '</b><br>' + esc(sl.pay).replace(/\n/g, "<br>") + '</div>' : (phone ? '<div class="sp-seller"><b>' + tr("How to pay") + '</b><br>' + tr("Send the money to") + ' ' + esc(phone) + (sl.name ? " (" + esc(sl.name) + ")" : "") + '</div>' : "")) +
          (SUP.shopName ? "" : '<label class="sp-lbl" for="sp-pname">' + tr("Your name and shop name") + '</label><input class="sp-in2" id="sp-pname" placeholder="e.g. Mama Neema, Duka la Neema" value="' + esc(lsGet("sp-myname") || "") + '">') +
          '<label class="sp-lbl" for="sp-pref">' + tr("Payment code from the SMS") + '</label><input class="sp-in2" id="sp-pref" placeholder="e.g. QK12AB34CD" autocomplete="off">' +
          '<label class="sp-lbl" for="sp-pph">' + tr("Phone number you paid from") + '</label><input class="sp-in2" id="sp-pph" type="tel" placeholder="07xx xxx xxx">' +
          '<div class="sp-err" id="sp-perr"></div><button class="sp-btn sp-pri" data-s="paid">' + tr("I have paid: send to Tanza") + '</button>' +
          '<details style="margin-top:6px"><summary style="cursor:pointer;color:#4a5670;font-size:14px">' + tr("I have an activation code") + '</summary><input class="sp-in" id="sp-act2" placeholder="XXXX-XXXX-XXXX" autocomplete="off" style="margin-top:8px"><div class="sp-err" id="sp-aerr"></div><button class="sp-btn sp-sec" data-s="act">' + tr("Activate") + '</button></details>';
      }
    }
    SUP.panel = { paint: function () { if (mode === "chat") paint(); else { var pe = SUP.list.some(function (m) { return m.kind === "pay" && m.status === "pending"; }); if (pe !== SUP.lastPend) { SUP.lastPend = pe; paint(); } } } };
    paint(); countShops().then(function () { if (mode === "pay" && document.body.contains(ov)) paint(); });
    ov.addEventListener("click", async function (ev) {
      var b = ev.target.closest("[data-s]"); if (!b) return; var s = b.getAttribute("data-s");
      if (s === "close") { ov.remove(); SUP.panel = null; return; }
      if (s === "chat" || s === "pay") { mode = s; paint(); return; }
      if (s === "send") {
        var inp = ov.querySelector("#sp-sup-in"), t = inp.value.trim(); if (!t) return;
        b.disabled = true; inp.value = ""; try { await supSend({ text: t }); } catch (e) { inp.value = t; phoneToast(tr("Not sent. Check the internet and try again.")); } b.disabled = false;
      }
      if (s === "paid") {
        var ref = ov.querySelector("#sp-pref").value.trim(), ph = ov.querySelector("#sp-pph").value.trim(), er = ov.querySelector("#sp-perr");
        var pn = ov.querySelector("#sp-pname"); if (pn && pn.value.trim()) { lsSet("sp-myname", pn.value.trim()); }
        var months = +ov.querySelector("#sp-pm").value, n = SUP.nShops || 1, amt = price(sl, months, n);
        if (ref.length < 4) { er.textContent = tr("Type the payment code from the SMS."); return; }
        b.disabled = true; er.textContent = "";
        var lbl = months === 12 ? "1 year" : months + (months === 1 ? " month" : " months");
        var text = lbl + (amt ? " · " + money(amt, sl.cur) : "") + " · " + n + (n === 1 ? " shop" : " shops") + " · code " + ref + (ph ? " · " + ph : "");
        try { await supSend({ kind: "pay", text: text, months: months, days: months === 12 ? 365 : months * 30, amount: amt, ref: ref, phone: ph, n: n, status: "pending" }); mode = "chat"; paint(); phoneToast(tr("Sent. Tanza will confirm your payment.")); }
        catch (e) { er.textContent = tr("Not sent. Check the internet and try again."); }
        b.disabled = false;
      }
      if (s === "act") {
        var ae = ov.querySelector("#sp-aerr"); b.disabled = true; ae.style.color = "#4a5670"; ae.textContent = tr("Checking…");
        try { var until = await redeem(ov.querySelector("#sp-act2").value); ae.style.color = "#157a3d"; ae.textContent = tr("Activated until") + " " + fmtDay(until); await licStatus(); setTimeout(function () { location.reload(); }, 1400); }
        catch (e) { ae.style.color = ""; ae.textContent = e.message; b.disabled = false; }
      }
    });
    ov.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && !ev.shiftKey && ev.target.id === "sp-sup-in") { ev.preventDefault(); var sb = ov.querySelector('[data-s="send"]'); if (sb) sb.click(); } });
  }
  window.__spSupport = function (tab) { if (!T) return; (lic ? Promise.resolve() : licStatus()).then(function () { supDialog(tab); }); };
  /* while locked: open the shop by itself as soon as Tanza adds time */
  var licWatch = null;
  function watchLicence() {
    if (licWatch || !T) return;
    try { licWatch = fs.doc("licenses/" + T).onSnapshot(function (d) { var u = d.exists && d.data().until; if (u && u.toMillis && u.toMillis() > Date.now() && document.querySelector(".sp-lic-ov:not(.sp-lic-open)")) { phoneToast(tr("Payment confirmed. Opening your shop…")); setTimeout(function () { location.reload(); }, 1200); } }, function () {}); } catch (e) {}
  }

  /* username + password -> which shop. The key is a hash of both, so the shop code can't be found from a username alone. */
  async function loginId(user, pw) {
    var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("shoppro-login|" + String(user).trim().toLowerCase() + "|" + pw));
    return "LOGIN-" + Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  window.__spLink = function (user, pw, role) {
    if (!T || !user || !pw) return Promise.resolve();
    return loginId(user, pw).then(function (id) { return write(fs.doc("tenants/" + id).set({ t: T, r: role === "worker" ? "worker" : "owner", at: Date.now() })); }).catch(function () {});
  };
  window.__spUnlink = function (user, pw) {
    if (!user || !pw) return Promise.resolve();
    return loginId(user, pw).then(function (id) { return write(fs.doc("tenants/" + id).set({ t: "", r: "", at: Date.now() })); }).catch(function () {});
  };
  /* back to the very first screen (owner or worker); the shop's data stays safe online */
  window.__spRestart = function () { lsSet(K_TENANT, null); lsSet(K_ROLE, null); clearLocalShopCache(); location.href = location.pathname; };

  /* ---------- choosing the shop (first open on each device) ---------- */
  function chooseShop() { return new Promise(function (resolve) {
    var fromLink = cleanCode(new URLSearchParams(location.search).get("shop") || "");
    var saved = cleanCode(lsGet(K_TENANT));
    if (saved && (!fromLink || fromLink === saved)) { T = saved; resolve(); return; }
    function begin() { showSetup(fromLink, function (code, role) { T = code; resolve(); }); }
    if (document.body) begin(); else document.addEventListener("DOMContentLoaded", begin);
  }); }


  /* never wait forever: the app opens from the saved copy and connects in the background */
  function upTo(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]); }
  var started = null;
  function start() {
    if (!started) started = chooseShop().then(function () { return Promise.all([upTo(authReady, 5000), upTo(persistReady, 3000)]); }).then(function () { listenImages(); if (window.__spRender) window.__spRender(); try { var c0 = JSON.parse(lsGet("sp-lic") || "null"); if (c0 && c0.end && Date.now() >= c0.end && navigator.onLine === false) { lic = c0; subDialog(true); } } catch (e) {} licCheck(); setInterval(licCheck, 30 * 60000); supListen(); setTimeout(countShops, 8000); if (lsGet("sp-alerts-off") !== "1") alertsSetup(true); });
    return started;
  }

  window.claude = {
    standalone: true,
    use: function (name) {
      return start().then(function () {
        if (name === "db") return dbApi;
        if (name === "user") return userApi;
        if (name === "assets") return assetsApi;
        if (name === "downloads") return dlApi;
        return null;
      });
    }
  };
})();
