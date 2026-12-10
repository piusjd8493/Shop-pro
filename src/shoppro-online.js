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

  /* ---------- saving files (backups, reports) ---------- */
  var dlApi = {
    save: function (o) {
      var name = o.filename || "shoppro.txt", data = o.data;
      var Cap = window.Capacitor;
      if (Cap && Cap.isNativePlatform && Cap.isNativePlatform() && Cap.Plugins && Cap.Plugins.Filesystem) {
        var toText = typeof data === "string" ? Promise.resolve({ data: data, enc: "utf8" })
          : blobToDataUrl(data instanceof Blob ? data : new Blob([data])).then(function (u) { return { data: u.split(",")[1], enc: null }; });
        return toText.then(function (x) {
          var args = { path: name, data: x.data, directory: "DOCUMENTS", recursive: true };
          if (x.enc) args.encoding = x.enc;
          return Cap.Plugins.Filesystem.writeFile(args);
        }).then(function (r) {
          if (Cap.Plugins.Share && r && r.uri) return Cap.Plugins.Share.share({ title: name, url: r.uri }).catch(function () {});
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
    "@media (max-width:820px){.sp-chip{display:none}}.sp-chip:hover{opacity:1}.sp-row{display:flex;gap:8px}.sp-lbl{display:block;font-size:13px;font-weight:600;margin:10px 0 4px;color:#4a5670}.sp-dl{display:block;text-align:center;margin-top:14px;color:#1E3FA8;font-weight:600;font-size:14px}.sp-row .sp-btn{flex:1}";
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
        try { await write(fs.doc("tenants/" + code).set({ created: Date.now(), v: 1 })); }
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
    if (!started) started = chooseShop().then(function () { return Promise.all([upTo(authReady, 5000), upTo(persistReady, 3000)]); }).then(function () { listenImages(); if (window.__spRender) window.__spRender(); });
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
