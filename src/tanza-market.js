
/* tap a profile picture to see it big, like WhatsApp */
(function () {
  if (window.__tzZoomOn) return; window.__tzZoomOn = 1;
  document.addEventListener("click", function (ev) {
    var t = ev.target; if (!t.closest) return;
    var w = t.closest(".avatar.pic, .tzm-av, .sp-sup-who, .tz-av, [data-zoom]"); if (!w) return;
    var b = w.closest("button, a"); if (b && !w.hasAttribute("data-zoom") && b !== w) return;
    var im = w.tagName === "IMG" ? w : w.querySelector("img"); if (!im || !im.src || im.classList.contains("none")) return;
    ev.preventDefault(); ev.stopPropagation();
    var ov = document.createElement("div"); ov.className = "tz-lb";
    ov.style.cssText = "position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out";
    ov.innerHTML = '<img src="' + im.src.replace(/"/g, "&quot;") + '" style="width:min(92vw,520px);height:min(92vw,520px);object-fit:cover;border-radius:12px" alt=""><button type="button" style="position:absolute;top:14px;right:14px;border:0;background:rgba(255,255,255,.15);color:#fff;font-size:22px;width:42px;height:42px;border-radius:50%;cursor:pointer" aria-label="Close">✕</button>';
    ov.addEventListener("click", function () { ov.remove(); });
    document.body.appendChild(ov);
  }, true);
})();
/* Reply to one message, like WhatsApp: swipe a message to the right (or long-press / right-click, or the ↩ button on a computer). */
(function () {
  if (window.TzReply) return;
  function e(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function short(t) { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > 90 ? t.slice(0, 90) + "…" : t; }
  var CSS = ".tzr-q{display:block;border-left:3px solid #F26A0F;background:rgba(20,48,127,.07);border-radius:8px;padding:4px 8px;margin:0 0 5px;font-size:12.5px;line-height:1.3;cursor:pointer;text-align:start;overflow:hidden;white-space:normal}.me .tzr-q,.me>.chat-b .tzr-q{background:rgba(255,255,255,.2)}.tzr-q b{display:block;font-size:12px;color:#F26A0F}.me .tzr-q b{color:#FFD2B0}.tzr-q span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.85}" +
    ".tzr-bar{display:flex;align-items:center;gap:8px;border-left:4px solid #F26A0F;background:#F2F5FB;color:#14203a;border-radius:10px;padding:6px 4px 6px 10px;margin:6px 10px 0;font-size:13px;box-sizing:border-box;min-width:0}.tzm-send{flex-wrap:wrap}.tzm-send .tzr-bar{flex:1 0 100%;margin:0 0 4px}.tzm-send .tzv-bar{flex:1 0 100%;margin:0 0 4px}.tzm-send .tzv-mic{padding:8px 11px;flex:none}.tzm-typing.rec{color:#B42318}.tzm-m .tzv{min-width:190px}.tzr-bar div{flex:1;min-width:0}.tzr-bar b{display:block;color:#F26A0F;font-size:12.5px}.tzr-bar span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tzr-bar button{border:0;background:none;font-size:18px;cursor:pointer;color:#4a5670;padding:4px 10px;flex:none}" +
    "[data-rid]{touch-action:pan-y;position:relative;transition:transform .18s}[data-rid].tzr-drag{transition:none}[data-rid].tzr-drag:before{content:'↩';position:absolute;left:-30px;top:50%;margin-top:-12px;width:24px;height:24px;border-radius:50%;background:#EEF2FB;color:#14307F;display:flex;align-items:center;justify-content:center;font-size:14px}" +
    ".tzr-btn{display:none;position:absolute;top:-8px;right:-8px;border:0;border-radius:50%;width:26px;height:26px;background:#fff;color:#14307F;box-shadow:0 1px 4px rgba(0,0,0,.25);cursor:pointer;font-size:14px;line-height:26px;padding:0;z-index:2}@media (hover:hover){[data-rid]:hover>.tzr-btn{display:block}}" +
    ".tzr-flash{animation:tzrf 1.4s}@keyframes tzrf{0%,60%{box-shadow:0 0 0 4px rgba(242,106,15,.55)}100%{box-shadow:0 0 0 0 transparent}}";
  function css() { if (document.getElementById("tzr-css")) return; var s = document.createElement("style"); s.id = "tzr-css"; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  var H = {}, S = null, noClick = 0;
  function rootOf(el) { var r = el && el.closest && el.closest("[data-tzr]"); return r && H[r.getAttribute("data-tzr")] ? r : null; }
  function fire(el) {
    var r = rootOf(el); if (!r) return;
    var rp = { id: el.getAttribute("data-rid"), w: el.getAttribute("data-rw") || "", t: el.getAttribute("data-rt") || "" };
    try { if (navigator.vibrate) navigator.vibrate(15); } catch (x) {}
    H[r.getAttribute("data-tzr")].pick(rp, el);
  }
  function jump(q) {
    var r = q.closest("[data-tzr]"), id = q.getAttribute("data-tzrq"); if (!r || !id) return;
    var t = r.querySelector('[data-rid="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (!t) return;
    try { t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (x) { t.scrollIntoView(); }
    t.classList.remove("tzr-flash"); void t.offsetWidth; t.classList.add("tzr-flash"); setTimeout(function () { t.classList.remove("tzr-flash"); }, 1500);
  }
  function listen() {
    document.addEventListener("pointerdown", function (ev) {
      if (ev.button > 0) return; var el = ev.target.closest && ev.target.closest("[data-rid]");
      if (!el || !rootOf(el) || ev.target.closest("audio,video,input,textarea,select,.tzr-btn")) { S = null; return; }
      S = { el: el, x: ev.clientX, y: ev.clientY, dx: 0, on: false, id: ev.pointerId };
    }, true);
    document.addEventListener("pointermove", function (ev) {
      if (!S || ev.pointerId !== S.id) return;
      var dx = ev.clientX - S.x, dy = ev.clientY - S.y;
      if (!S.on) {
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { S = null; return; }
        if (dx > 12 && dx > Math.abs(dy) * 1.4) { S.on = true; S.el.classList.add("tzr-drag"); try { window.getSelection().removeAllRanges(); } catch (x) {} } else return;
      }
      S.dx = Math.max(0, Math.min(80, dx)); S.el.style.transform = "translateX(" + S.dx + "px)";
    }, true);
    function end() {
      if (!S) return; var s = S; S = null; if (!s.on) return;
      s.el.classList.remove("tzr-drag"); s.el.style.transform = ""; noClick = Date.now();
      if (s.dx >= 50) fire(s.el);
    }
    document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true);
    document.addEventListener("click", function (ev) {
      var t = ev.target; if (!t.closest) return;
      if (Date.now() - noClick < 350 && t.closest("[data-rid]")) { ev.preventDefault(); ev.stopPropagation(); return; }
      var b = t.closest(".tzr-btn"); if (b && rootOf(b)) { ev.preventDefault(); ev.stopPropagation(); fire(b.closest("[data-rid]")); return; }
      var q = t.closest("[data-tzrq]"); if (q && rootOf(q)) { ev.preventDefault(); ev.stopPropagation(); jump(q); return; }
      var x = t.closest("[data-tzrx]"); if (x) { var r = rootOf(x); ev.preventDefault(); ev.stopPropagation(); var bar = x.closest(".tzr-bar"); if (bar) bar.remove(); if (r) H[r.getAttribute("data-tzr")].cancel(); }
    }, true);
    document.addEventListener("contextmenu", function (ev) {
      var el = ev.target.closest && ev.target.closest("[data-rid]"); if (!el || !rootOf(el) || ev.target.closest("img,a,audio,video")) return;
      ev.preventDefault(); fire(el);
    }, true);
  }
  var started = false;
  window.TzReply = {
    /* name: the data-tzr value on the chat's outer box. pick(rp) runs when a message is chosen; cancel() when the ✕ is tapped. */
    on: function (name, pick, cancel) { css(); H[name] = { pick: pick, cancel: cancel || function () {} }; if (!started) { started = true; listen(); } },
    attrs: function (id, who, text) { return id ? ' data-rid="' + e(id) + '" data-rw="' + e(who) + '" data-rt="' + e(short(text)) + '"' : ""; },
    btn: function (label) { return '<button type="button" class="tzr-btn" aria-label="' + e(label || "Reply") + '" title="' + e(label || "Reply") + '">↩</button>'; },
    quote: function (rp) { return rp && rp.id ? '<div class="tzr-q" data-tzrq="' + e(rp.id) + '"><b>' + e(rp.w) + '</b><span>' + e(rp.t) + '</span></div>' : ""; },
    bar: function (rp, cancelLabel) { return rp && rp.id ? '<div class="tzr-bar"><div><b>↩ ' + e(rp.w) + '</b><span>' + e(rp.t) + '</span></div><button type="button" data-tzrx aria-label="' + e(cancelLabel || "Cancel") + '">✕</button></div>' : ""; },
    /* put the "replying to" bar right before el (the box you type in) */
    show: function (el, rp, cancelLabel) { if (!el || !el.parentNode) return; var r = el.closest("[data-tzr]") || el.parentNode; r.querySelectorAll(".tzr-bar").forEach(function (b) { b.remove(); }); if (!rp) return; var d = document.createElement("div"); d.innerHTML = this.bar(rp, cancelLabel); el.parentNode.insertBefore(d.firstChild, el); },
    clean: function (rp) { return rp && rp.id ? { id: String(rp.id).slice(0, 80), w: String(rp.w || "").slice(0, 60), t: String(rp.t || "").slice(0, 100) } : null; }
  };
})();

/*
  Tanza Market: buyers and online orders.

  Public data lives under market/<customer code>, apart from the private shop data (tenants/<shop code>):
    market/<pub>                 the business's public page (name, type, contacts, photos, listed in the market or not)
    market/<pub>/items/<id>      products and services with their selling price only (never the buy price or profit)
    market/<pub>/img/<id>        pictures for that page
    market/<pub>/staff/<uid>     devices of the business (owner and workers), proven with the private shop code
    market/<pub>/orders/<id>     orders from buyers
    market/<pub>/chats/<buyer>   chat between one buyer and the business, messages in /msgs
    buyers/<uid>                 the buyer's own name, phone, address, businesses and orders
*/
(function () {
  "use strict";
  var FB = window.__spFB;
  if (!FB) return;
  var fs = FB.fs, auth = FB.auth, FV = FB.firebase.firestore.FieldValue;

  function tr(s) { try { return typeof window.T === "function" ? window.T(s) : s; } catch (e) { return s; } }
  function tf(s) { var a = arguments; return tr(s).replace(/\{(\d)\}/g, function (m, i) { var v = a[+i + 1]; return v == null ? "" : v; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function uid() { return auth.currentUser ? auth.currentUser.uid : ""; }
  function rid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); }
  function cleanPub(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function prettyPub(c) { c = cleanPub(c); return c.replace(/(.{4})(?=.)/g, "$1-"); }
  function newPub() { var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint32Array(8), s = ""; crypto.getRandomValues(a); for (var i = 0; i < 8; i++) s += A[a[i] % A.length]; return s; }
  function money(n, d) { d = d || {}; var dec = +d.dec || 0; return (d.cur ? d.cur + " " : "") + (+n || 0).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function cleanPhone(p) { return String(p || "").replace(/[^\d+]/g, ""); }
  function waLink(p, text) { var n = cleanPhone(p).replace(/^\+/, ""); if (/^0\d{9}$/.test(n)) n = "255" + n.slice(1); return "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : ""); }
  function notify(title, body) { try { if (typeof window.beep === "function") window.beep(false); } catch (e) {} try { if (!document.hidden && B && B.el) toast(title + ": " + body); } catch (e) {} try { if (window.__spNotify && window.__spNotify(title, body)) return; } catch (e) {} }
  function when(iso) { var d = new Date(iso); if (isNaN(d)) return ""; var t = new Date(); var same = d.toDateString() === t.toDateString(); return same ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
  var STATUS = { "new": "Waiting for the business", accepted: "Accepted", ready: "Ready to collect", delivering: "On the way", done: "Completed", cancelled: "Cancelled" };
  var STEPS = ["new", "accepted", "ready", "done"];
  function statusText(o) { if (o.status === "ready" && o.deliver) return tr("On the way"); return tr(STATUS[o.status] || o.status); }

  /* ---------- pictures ---------- */
  var IMG = {};
  function img(pub, id) {
    if (!id) return Promise.resolve("");
    var k = pub + "/" + id; if (IMG[k]) return IMG[k];
    IMG[k] = fs.doc("market/" + pub + "/img/" + id).get().then(function (s) { return s.exists ? (s.data().d || "") : ""; }).catch(function () { delete IMG[k]; return ""; });
    return IMG[k];
  }
  function fillImgs(root) {
    (root || document).querySelectorAll("img[data-mimg]:not([src])").forEach(function (el) {
      var p = el.getAttribute("data-mimg").split("/");
      img(p[0], p[1]).then(function (u) { if (u) el.src = u; else el.classList.add("none"); });
    });
  }

  /* =====================================================================
     Business side: used by the Tanza app of the owner and the workers
     ===================================================================== */
  var SHOP = { pub: "", sid: "", unsub: [], orders: [], chats: [], onChange: null, seenAt: Date.now(), staffOk: {}, prev: {}, ty: {}, rc: {} };
  /* "typing…": a time stamp on the chat, sent at most every 3 seconds while someone types */
  var tyAt = {};
  function sendTyping(pub, buyer, side, name) {
    var k = pub + "|" + buyer + "|" + side, n = Date.now(); if (n - (tyAt[k] || 0) < 3000) return; tyAt[k] = n;
    var o = {}; o[side === "b" ? "tyB" : "tyS"] = n; if (side !== "b") o.tySn = name || "";
    fs.doc("market/" + pub + "/chats/" + buyer).set(o, { merge: true }).catch(function () {});
  }
  function stopTyping(pub, buyer, side) {
    var k = pub + "|" + buyer + "|" + side; if (!tyAt[k]) return; tyAt[k] = 0;
    var o = {}; o[side === "b" ? "tyB" : "tyS"] = 0; fs.doc("market/" + pub + "/chats/" + buyer).set(o, { merge: true }).catch(function () {});
  }
  /* "recording a voice note…": same idea, a time stamp sent every 3 seconds while the microphone is on */
  function sendRec(pub, buyer, side, name, on) {
    var o = {}; o[side === "b" ? "rcB" : "rcS"] = on ? Date.now() : 0; if (side !== "b" && on) o.tySn = name || "";
    fs.doc("market/" + pub + "/chats/" + buyer).set(o, { merge: true }).catch(function () {});
  }
  function ensureStaff(pub, sid, name) {
    var k = pub + "|" + uid(); if (!uid() || SHOP.staffOk[k]) return SHOP.staffOk[k] || Promise.resolve();
    var t = FB.tenant(); if (!t) return Promise.resolve();
    SHOP.staffOk[k] = fs.doc("market/" + pub + "/staff/" + uid()).set({ t: t, sid: sid, name: name || "", at: Date.now() }).catch(function (e) { delete SHOP.staffOk[k]; throw e; });
    return SHOP.staffOk[k];
  }
  function hashOf(o) { var s = JSON.stringify(o), h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); }
  var pubBusy = null, pubAgain = null;
  /* writes the public page: only what changed since the last time */
  function publish(pub, sid, name, data) {
    if (pubBusy) { pubAgain = [pub, sid, name, data]; return pubBusy; }
    var hk = "tzm-h-" + pub, H = {}; try { H = JSON.parse(lsGet(hk) || "{}") || {}; } catch (e) {}
    pubBusy = FB.authReady.then(function () { return ensureStaff(pub, sid, name); }).then(function () {
      var jobs = [], NH = {};
      var dh = hashOf(Object.assign({}, data.doc, { upd: 0 })); NH.doc = dh; if (H.doc !== dh) jobs.push(fs.doc("market/" + pub).set(data.doc));
      data.items.forEach(function (it) { var h = hashOf(it); NH["i:" + it.id] = h; if (H["i:" + it.id] !== h) jobs.push(fs.doc("market/" + pub + "/items/" + it.id).set(it)); });
      Object.keys(H).forEach(function (k) { if (k.indexOf("i:") === 0 && !NH[k]) jobs.push(fs.doc("market/" + pub + "/items/" + k.slice(2)).delete()); });
      Object.keys(data.imgs).forEach(function (id) { var u = data.imgs[id]; if (!u) return; NH["g:" + id] = 1; if (!H["g:" + id]) jobs.push(fs.doc("market/" + pub + "/img/" + id).set({ d: u })); });
      return Promise.all(jobs.map(function (j) { return j.catch(function (e) { NH.err = 1; }); })).then(function () { if (!NH.err) lsSet(hk, JSON.stringify(NH)); return jobs.length; });
    }).catch(function () { return -1; }).then(function (n) {
      pubBusy = null; if (pubAgain) { var a = pubAgain; pubAgain = null; publish(a[0], a[1], a[2], a[3]); } return n;
    });
    return pubBusy;
  }
  function unpublish(pub) { return fs.doc("market/" + pub).set({ open: false, listed: false, upd: Date.now() }, { merge: true }).catch(function () {}); }
  function stopShop() { SHOP.unsub.forEach(function (u) { try { u(); } catch (e) {} }); SHOP.unsub = []; SHOP.pub = ""; SHOP.orders = []; SHOP.chats = []; }
  /* the business listens to its orders and chats; new ones make an alert */
  function listenShop(pub, sid, name, onChange) {
    if (SHOP.pub === pub && SHOP.unsub.length) { SHOP.onChange = onChange; return; }
    stopShop(); SHOP.pub = pub; SHOP.sid = sid; SHOP.onChange = onChange; SHOP.seenAt = Date.now();
    var first = { o: true, c: true };
    FB.authReady.then(function () { return ensureStaff(pub, sid, name); }).then(function () {
      if (SHOP.pub !== pub) return;
      SHOP.unsub.push(fs.collection("market/" + pub + "/orders").orderBy("at", "desc").limit(150).onSnapshot(function (snap) {
        SHOP.orders = snap.docs.map(function (d) { var o = d.data(); o.id = d.id; return o; });
        if (!first.o) snap.docChanges().forEach(function (ch) {
          var o = ch.doc.data();
          if (ch.type === "added" && o.status === "new") notify(tr("New order"), tf("{0} ordered {1} item(s)", o.bname || tr("A buyer"), (o.items || []).length) + " · " + money(o.total, o));
          if (ch.type === "modified" && o.bpaid && o.bpaid.at && o.bpaid.at > SHOP.seenAt && !o.paid && ch.doc.metadata.hasPendingWrites === false && o.bpaidSeen !== o.bpaid.at) notify(tr("Buyer says they paid"), (o.bname || "") + " · " + money(o.total, o) + (o.bpaid.ref ? " · " + o.bpaid.ref : ""));
          if (ch.type === "modified" && o.status === "cancelled" && o.cancelBy === "b") notify(tr("Order cancelled by the buyer"), o.bname || "");
        });
        first.o = false; if (SHOP.onChange) SHOP.onChange();
      }, function () {}));
      SHOP.unsub.push(fs.collection("market/" + pub + "/chats").orderBy("at", "desc").limit(150).onSnapshot(function (snap) {
        SHOP.chats = snap.docs.map(function (d) { var c = d.data(); c.id = d.id; return c; });
        if (!first.c) snap.docChanges().forEach(function (ch) { var c = ch.doc.data(), id = ch.doc.id, was = SHOP.prev[id] || {};
          if (ch.type !== "removed" && c.lastFrom === "b" && !ch.doc.metadata.hasPendingWrites && was.at !== c.at) notify(tf("Message from {0}", c.bname || tr("a buyer")), c.last || "");
          if ((c.tyB || 0) !== (was.tyB || 0)) { if (c.tyB) SHOP.ty[id] = Date.now() + 6000; else delete SHOP.ty[id]; }
          if ((c.rcB || 0) !== (was.rcB || 0)) { if (c.rcB) SHOP.rc[id] = Date.now() + 6000; else delete SHOP.rc[id]; }
          if (was.at !== c.at && c.lastFrom === "b") { delete SHOP.ty[id]; delete SHOP.rc[id]; } });
        snap.docs.forEach(function (d) { var c = d.data(); SHOP.prev[d.id] = { at: c.at, tyB: c.tyB || 0, rcB: c.rcB || 0 }; });
        first.c = false; if (SHOP.onChange) SHOP.onChange();
      }, function () {}));
    }).catch(function () {});
  }
  function pushEv(e, path, extra) { try { if (window.__tzPushEv) window.__tzPushEv(e, path, extra); } catch (er) {} }
  function updateOrder(pub, id, patch) { patch.upd = Date.now(); var side = lsGet("tz-buyer") === "1" ? "order" : "ostat"; return fs.doc("market/" + pub + "/orders/" + id).update(patch).then(function (r) { if (side === "order" ? (patch.bpaid || patch.status === "cancelled") : (patch.status || patch.paid)) pushEv(side, "market/" + pub + "/orders/" + id, patch.paid ? { paid: 1 } : null); return r; }); }
  function sendMsg(pub, buyer, from, who, text, extra) {
    var m = { from: from, who: who || "", text: String(text || "").slice(0, 2000), at: new Date().toISOString() };
    if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
    var chat = { at: m.at, last: m.text.slice(0, 140) || (m.vn ? "🎤 " + tr("Voice note") : ""), lastFrom: from };
    if (from === "b") { chat.unreadShop = FV.increment(1); } else { chat.unreadBuyer = FV.increment(1); }
    if (extra && extra.bname) { chat.bname = extra.bname; chat.bphone = extra.bphone || ""; }
    var mid = rid();
    return Promise.all([fs.collection("market/" + pub + "/chats/" + buyer + "/msgs").doc(mid).set(m), fs.doc("market/" + pub + "/chats/" + buyer).set(chat, { merge: true })]).then(function (r) { pushEv("mchat", "market/" + pub + "/chats/" + buyer + "/msgs/" + mid); return r; });
  }
  function listenMsgs(pub, buyer, cb) {
    return fs.collection("market/" + pub + "/chats/" + buyer + "/msgs").orderBy("at").limitToLast(300).onSnapshot(function (s) { cb(s.docs.map(function (d) { var m = d.data(); m.id = d.id; return m; })); }, function () { cb(null); });
  }
  function readChat(pub, buyer, side) { var o = {}; o[side === "b" ? "unreadBuyer" : "unreadShop"] = 0; return fs.doc("market/" + pub + "/chats/" + buyer).set(o, { merge: true }).catch(function () {}); }

  window.TZM = {
    newPub: newPub, prettyPub: prettyPub, publish: publish, unpublish: unpublish, listenShop: listenShop, stopShop: stopShop,
    orders: function () { return SHOP.orders; }, chats: function () { return SHOP.chats; },
    sendTyping: sendTyping, stopTyping: stopTyping, typing: function (buyer) { return (SHOP.ty[buyer] || 0) > Date.now(); },
    sendRec: sendRec, recording: function (buyer) { return (SHOP.rc[buyer] || 0) > Date.now(); },
    updateOrder: updateOrder, sendMsg: sendMsg, listenMsgs: listenMsgs, readChat: readChat, img: img, fillImgs: fillImgs, money: money, waLink: waLink,
    mapEmbed: mapEmbed, dirLink: dirLink, myLoc: myLoc,
    statusText: statusText, link: function (pub) { return "https://piusjd8493.github.io/Tanza/?buy=" + cleanPub(pub); }
  };

  /* =====================================================================
     Buyer side: a full-screen shop window for customers
     ===================================================================== */
  var CSS = ".tzm{position:fixed;inset:0;z-index:99990;background:#F3F5F9;color:#14203a;font-family:'IBM Plex Sans',system-ui,sans-serif;display:flex;flex-direction:column;color-scheme:light}" +
    ".tzm *{box-sizing:border-box}.tzm button{font:inherit;cursor:pointer}.tzm input,.tzm textarea,.tzm select{font:inherit;background:#fff;color:#14203a;-webkit-text-fill-color:#14203a;border:1.5px solid #D5DCEA;border-radius:12px;padding:11px 12px;width:100%}" +
    ".tzm-top{background:linear-gradient(135deg,#14307F,#1E4FC4);color:#fff;padding:12px 14px 14px;padding-top:max(12px,env(safe-area-inset-top))}" +
    ".tzm-row{display:flex;align-items:center;gap:10px}.tzm-grow{flex:1;min-width:0}.tzm-top h1{font-size:18px;margin:0}.tzm-top small{opacity:.8}" +
    ".tzm-ib{border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:12px;min-width:40px;height:40px;font-size:18px;display:inline-flex;align-items:center;justify-content:center;position:relative}" +
    ".tzm-ib i{position:absolute;top:-4px;right:-4px;background:#F26A0F;color:#fff;font-style:normal;font-size:11px;font-weight:700;border-radius:10px;min-width:18px;height:18px;line-height:18px;padding:0 4px}" +
    ".tzm-search{margin-top:10px;position:relative}.tzm-search input{border:0;padding-left:38px;height:44px}.tzm-search span{position:absolute;left:12px;top:11px;opacity:.55}" +
    ".tzm-body{flex:1;overflow:auto;padding:14px;padding-bottom:110px;-webkit-overflow-scrolling:touch}.tzm-body h2{font-size:16px;margin:18px 0 8px}" +
    ".tzm-card{background:#fff;border-radius:16px;padding:14px;box-shadow:0 1px 3px rgba(20,32,58,.08);margin-bottom:10px}" +
    ".tzm-biz{display:flex;gap:12px;align-items:center;background:#fff;border-radius:16px;padding:10px;box-shadow:0 1px 3px rgba(20,32,58,.08);margin-bottom:10px;width:100%;border:0;text-align:left;color:inherit}" +
    ".tzm-biz .ph{width:64px;height:64px;border-radius:12px;background:#E7ECF7;flex:none;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:28px}.tzm-biz .ph img{width:100%;height:100%;object-fit:cover}" +
    ".tzm-biz b{display:block;font-size:15px}.tzm-biz small{color:#5d6980;display:block;margin-top:2px}.tzm-pill{display:inline-block;font-size:11.5px;font-weight:600;border-radius:20px;padding:2px 8px;background:#E7ECF7;color:#14307F;margin:4px 4px 0 0}" +
    ".tzm-pill.ok{background:#DFF3EA;color:#0E7C5A}.tzm-pill.low{background:#FFF0DB;color:#A65C00}.tzm-pill.out{background:#FDE2E2;color:#B42318}" +
    ".tzm-code{display:flex;gap:8px}.tzm-code input{text-transform:uppercase;letter-spacing:2px;text-align:center;font-weight:700}" +
    ".tzm-pays{margin-top:10px;padding:10px 12px;border-radius:12px;background:#F2F7FF;border:1px solid #D9E6FB}.tzm-pays .tzm-line{padding:5px 0}" +
    ".tzm-map{border-radius:12px;overflow:hidden;border:1px solid #E3E8F2;margin-top:6px;background:#EEF2F7}.tzm-map iframe{width:100%;height:100%;border:0;display:block}.tzm-locok .tzm-btn{padding:8px 12px}" +
    ".tzm-btn{border:0;border-radius:12px;padding:12px 16px;font-weight:600;background:#EEF2FB;color:#14307F;white-space:nowrap}.tzm-btn.pri{background:#F26A0F;color:#fff}.tzm-btn.go{background:#0E7C5A;color:#fff}.tzm-btn.full{width:100%;display:block;margin-top:10px;padding:14px}.tzm-btn.sm{padding:8px 12px;font-size:13px}" +
    ".tzm-gal{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;margin:-14px -14px 12px;padding:0}.tzm-gal img{height:200px;min-width:86%;object-fit:cover;scroll-snap-align:start;background:#dde3ef}.tzm-gal.one img{min-width:100%}" +
    ".tzm-contact{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}.tzm-contact a,.tzm-contact button{display:flex;flex-direction:column;align-items:center;gap:3px;border:0;border-radius:12px;background:#EEF2FB;color:#14307F;padding:9px 4px;font-size:12px;font-weight:600;text-decoration:none}.tzm-contact span{font-size:19px}" +
    ".tzm-chips{display:flex;gap:6px;overflow-x:auto;margin:12px 0 6px;padding-bottom:4px}.tzm-chips button{border:1.5px solid #D5DCEA;background:#fff;border-radius:20px;padding:6px 12px;white-space:nowrap;font-size:13px;color:#14203a}.tzm-chips button.on{background:#14307F;border-color:#14307F;color:#fff}" +
    ".tzm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}" +
    ".tzm-p{background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 1px 3px rgba(20,32,58,.08);display:flex;flex-direction:column}.tzm-p .im{aspect-ratio:4/3;background:#E7ECF7;display:flex;align-items:center;justify-content:center;font-size:30px;overflow:hidden}.tzm-p .im img{width:100%;height:100%;object-fit:cover}.tzm-p .im img.none{display:none}" +
    ".tzm-p .tx{padding:8px 10px 10px;display:flex;flex-direction:column;gap:2px;flex:1}.tzm-p b{font-size:14px;line-height:1.25}.tzm-p .pr{color:#0E7C5A;font-weight:700;font-size:15px}.tzm-p .ad{margin-top:auto;padding-top:6px}" +
    ".tzm-step{display:inline-flex;align-items:center;border:1.5px solid #D5DCEA;border-radius:12px;overflow:hidden;background:#fff}.tzm-step button{border:0;background:#fff;width:34px;height:34px;font-size:18px;color:#14307F}.tzm-step span{min-width:30px;text-align:center;font-weight:700}" +
    ".tzm-bar{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:99991}.tzm-bar button{width:100%;border:0;border-radius:16px;background:#F26A0F;color:#fff;padding:15px 18px;font-size:16px;font-weight:700;display:flex;justify-content:space-between;box-shadow:0 8px 24px rgba(242,106,15,.35)}" +
    ".tzm-line{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #EEF1F6}.tzm-line:last-child{border:0}.tzm-tot{display:flex;justify-content:space-between;font-size:17px;font-weight:700;padding-top:10px}" +
    ".tzm-lbl{display:block;font-size:13px;font-weight:600;color:#4a5670;margin:10px 0 4px}.tzm-err{color:#B42318;font-size:14px;min-height:18px;margin-top:6px}" +
    ".tzm-seg{display:flex;gap:8px}.tzm-seg label{flex:1}.tzm-seg input{position:absolute;opacity:0;width:auto}.tzm-seg span{display:block;text-align:center;border:1.5px solid #D5DCEA;border-radius:12px;padding:10px;font-weight:600;background:#fff}.tzm-seg input:checked+span{border-color:#14307F;background:#E7ECF7;color:#14307F}" +
    ".tzm-tl{display:flex;justify-content:space-between;margin:12px 0 4px;position:relative}.tzm-tl:before{content:'';position:absolute;left:12px;right:12px;top:11px;height:3px;background:#E1E6F0}.tzm-tl div{position:relative;text-align:center;font-size:11px;color:#8a94a8;flex:1}.tzm-tl div i{display:block;width:24px;height:24px;border-radius:50%;background:#E1E6F0;margin:0 auto 4px;font-style:normal;line-height:24px;color:#fff;font-size:13px}.tzm-tl div.on{color:#0E7C5A;font-weight:600}.tzm-tl div.on i{background:#0E7C5A}" +
    ".tzm-chat{display:flex;flex-direction:column;gap:6px}.tzm-m{max-width:80%;padding:8px 12px;border-radius:14px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.06);font-size:14.5px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}.tzm-m.me{align-self:flex-end;background:#DCF3E8}.tzm-mr{display:flex;gap:6px;align-items:flex-end;align-self:flex-start;max-width:86%}.tzm-mr .tzm-m{max-width:100%}.tzm-av{flex:none;width:30px;height:30px;border-radius:50%;overflow:hidden;background:#EEF2FB;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:zoom-in}.tzm-av img{width:100%;height:100%;object-fit:cover}.tzm-typing{font-size:13px;color:#0E7C5A;font-style:italic;padding:2px 4px}.tzm-m small{display:block;font-size:11px;color:#7a8499;margin-top:2px}" +
    ".tzm-send{position:fixed;left:0;right:0;bottom:0;background:#fff;padding:10px;padding-bottom:max(10px,env(safe-area-inset-bottom));display:flex;gap:8px;box-shadow:0 -2px 10px rgba(0,0,0,.06);z-index:99991}" +
    ".tzm-nav{position:fixed;left:0;right:0;bottom:0;background:#fff;display:flex;box-shadow:0 -2px 12px rgba(20,32,58,.08);padding-bottom:env(safe-area-inset-bottom);z-index:99990}.tzm-nav button{flex:1;border:0;background:none;padding:8px 0 10px;font-size:11.5px;color:#5d6980;display:flex;flex-direction:column;align-items:center;gap:2px;position:relative}.tzm-nav button span{font-size:20px}.tzm-nav button.on{color:#14307F;font-weight:700}.tzm-nav i{position:absolute;top:4px;left:55%;background:#F26A0F;color:#fff;font-style:normal;font-size:10px;font-weight:700;border-radius:9px;min-width:16px;height:16px;line-height:16px;padding:0 3px}" +
    ".tzm-empty{text-align:center;color:#6b7690;padding:26px 10px}.tzm-empty span{font-size:40px;display:block;margin-bottom:6px}.tzm-muted{color:#6b7690;font-size:13.5px}.tzm-toast{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);background:#14203a;color:#fff;padding:10px 16px;border-radius:12px;z-index:99999;font-size:14px;max-width:90%}" +
    ".tzm-opt{display:flex;align-items:center;gap:6px;border-top:1px dashed #e3e8f0;padding:6px 0}.tzm-opt small{display:block;color:#5d6980}.tzm-opt .pr{display:block;margin:0}.tzm-opt.pk small{color:#b45309;font-weight:600}" +
    ".tzm-hrs{margin-top:10px;border-top:1px solid #eef1f6;padding-top:8px}.tzm-hrs summary{cursor:pointer;font-weight:600;font-size:14px}.tzm-hrs .tzm-line.on b,.tzm-hrs .tzm-line.on span{color:#F26A0F;font-weight:700}" +
    ".tzm-warn{background:#fff4e5;color:#8a4b00;border-radius:10px;padding:8px 10px;margin:10px 0 0;font-size:13.5px}.tzm-lpic{width:84px;height:84px;object-fit:cover;border-radius:10px;cursor:zoom-in}" +
    ".tzm-pick{position:fixed;inset:0;z-index:99996;background:#fff;display:flex;flex-direction:column}.tzm-pick-h{padding:12px 14px;padding-top:max(12px,env(safe-area-inset-top));border-bottom:1px solid #eef1f6}.tzm-pmap{flex:1;position:relative}.tzm-pin{position:absolute;left:50%;top:50%;transform:translate(-50%,-100%);font-size:40px;z-index:99997;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))}.tzm-pick-f{display:flex;gap:8px;align-items:center;padding:10px 12px;padding-bottom:max(10px,env(safe-area-inset-bottom));border-top:1px solid #eef1f6}" +
    ".tzm-meav{width:64px;height:64px;border-radius:50%;background:#F26A0F;color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;overflow:hidden;flex:none}.tzm-meav img{width:100%;height:100%;object-fit:cover}.tzm-mehead{align-items:center;gap:12px}" +
    ".tzm-sec summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px}.tzm-sec summary::-webkit-details-marker{display:none}.tzm-sec summary small{margin-left:auto;color:#6b7690}.tzm-sec summary::after{content:'›';font-size:20px;color:#6b7690;transition:transform .2s}.tzm-sec[open] summary::after{transform:rotate(90deg)}" +
    ".tzm-hit{display:block;width:100%;text-align:left;border:0;background:#fff;border-radius:12px;padding:10px 12px;margin-bottom:6px;box-shadow:0 1px 2px rgba(0,0,0,.05);color:inherit}.tzm-hit b{font-size:14px}.tzm-hit small{display:block;color:#5d6980}";
  var B = { ty: {}, tyN: {}, rc: {}, el: null, view: "home", pub: "", shop: null, items: [], cat: "", q: "", cart: {}, listed: [], prof: null, orders: {}, ounsub: {}, chats: {}, cunsub: {}, msgs: null, munsub: null, chatPub: "", hist: [] };
  function cartKey() { return "tzm-cart"; }
  function loadCart() { try { B.cart = JSON.parse(lsGet(cartKey()) || "{}") || {}; } catch (e) { B.cart = {}; } }
  function saveCart() { lsSet(cartKey(), JSON.stringify(B.cart)); }
  function cartOf(pub) { return B.cart[pub] || (B.cart[pub] = {}); }
  function cartCount(pub) { var c = B.cart[pub] || {}, n = 0; Object.keys(c).forEach(function (k) { n += c[k].q; }); return n; }
  function cartTotal(pub) { var c = B.cart[pub] || {}, t = 0; Object.keys(c).forEach(function (k) { t += c[k].q * c[k].price; }); return t; }
  function toast(t) { var d = document.createElement("div"); d.className = "tzm-toast"; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function profKey() { return "buyers/" + uid(); }
  function saveProf(p) { B.prof = Object.assign(B.prof || {}, p); lsSet("tzm-prof", JSON.stringify(B.prof)); return fs.doc(profKey()).set(p, { merge: true }).catch(function () {}); }
  function bizEmoji(d) { var m = { shop: "🏪", supermarket: "🛒", wholesale: "📦", kiosk: "🏬", salon: "💇", barber: "💈", beauty: "💅", tailor: "🧵", restaurant: "🍲", fastfood: "🍟", cafe: "☕", bakery: "🥐", juice: "🥤", bar: "🍺", butchery: "🥩", fish: "🐟", greengrocer: "🥬", farm: "🌾", livestock: "🐄", agrovet: "🌱", pharmacy: "💊", clinic: "🩺", cosmetics: "💄", fashion: "👗", mitumba: "👕", electronics: "📱", repairs: "🔧", hardware: "🔨", garage: "🚗", spares: "⚙️", fuel: "⛽", stationery: "📚", mobile: "💸", transport: "🚚", carwash: "🧽", school: "🎓", lodge: "🛏️", events: "🎉", photo: "📷", gym: "🏋️", crafts: "🧺", furniture: "🪑", water: "💧", online: "🌐", rental: "👗", hire: "🚜" }; return m[d && d.biz] || "🛍️"; }

  function shell(title, sub, back, extra) {
    return '<div class="tzm-top"><div class="tzm-row">' + (back ? '<button class="tzm-ib" data-b="back" aria-label="' + esc(tr("Back")) + '">‹</button>' : '<button class="tzm-ib" data-b="menu" aria-label="' + esc(tr("More")) + '">☰</button>') +
      '<div class="tzm-grow"><h1>' + esc(title) + '</h1>' + (sub ? '<small>' + esc(sub) + '</small>' : "") + '</div>' + (extra || "") + '</div>' + (back ? "" : '<div class="tzm-search"><span>🔍</span><input data-bq placeholder="' + esc(tr("Search businesses or products")) + '" value="' + esc(B.q) + '"></div>') + '</div>';
  }
  function nav() {
    var unreadO = Object.keys(B.orders).filter(function (k) { var o = B.orders[k]; return o && o.upd > (+(lsGet("tzm-oseen-" + k) || 0)); }).length;
    var unreadC = Object.keys(B.chats).reduce(function (n, k) { return n + ((B.chats[k] && B.chats[k].unreadBuyer) || 0); }, 0);
    var it = [["home", "🏠", "Market"], ["orders", "🧾", "My orders", unreadO], ["chats", "💬", "Messages", unreadC], ["me", "👤", "Me"]];
    return '<div class="tzm-nav">' + it.map(function (x) { return '<button class="' + (B.view === x[0] ? "on" : "") + '" data-b="go" data-v="' + x[0] + '"><span>' + x[1] + '</span>' + tr(x[2]) + (x[3] ? '<i>' + x[3] + '</i>' : "") + '</button>'; }).join("") + '</div>';
  }
  function render() {
    if (!B.el) return;
    var h = "";
    if (B.view === "home") h = vHome(); else if (B.view === "shop") h = vShop(); else if (B.view === "cart") h = vCart(); else if (B.view === "orders") h = vOrders(); else if (B.view === "order") h = vOrder(); else if (B.view === "chats") h = vChats(); else if (B.view === "chat") h = vChat(); else if (B.view === "me") h = vMe();
    var sc = B.el.querySelector(".tzm-body"), keep = sc && B.lastView === B.view ? sc.scrollTop : 0, focus = document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute("data-bq");
    B.el.innerHTML = h; B.lastView = B.view;
    var nb = B.el.querySelector(".tzm-body"); if (nb) nb.scrollTop = B.view === "chat" ? nb.scrollHeight : keep;
    if (focus) { var q = B.el.querySelector("[data-bq]"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    fillImgs(B.el);
  }
  function go(v, push) { if (push !== false && B.view !== v) B.hist.push(B.view); B.view = v; render(); }
  function back() { var v = B.hist.pop() || "home"; if (B.munsub && v !== "chat") { B.munsub(); B.munsub = null; } B.view = v; render(); }

  /* ----- market home ----- */
  function loadListed() {
    return fs.collection("market").where("listed", "==", true).limit(300).get().then(function (s) {
      B.listed = s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).filter(function (x) { return x.open !== false; });
      B.listed.sort(function (a, b) { return (b.upd || 0) - (a.upd || 0); }); render();
    }).catch(function () { B.listedErr = 1; render(); });
  }
  function bizCard(d, extra) {
    var ph = d.photos && d.photos[0] ? '<img data-mimg="' + d.id + '/' + esc(d.photos[0]) + '" alt="">' : (d.logo ? '<img data-mimg="' + d.id + '/' + esc(d.logo) + '" alt="">' : bizEmoji(d));
    return '<button class="tzm-biz" data-b="open" data-v="' + d.id + '"><span class="ph">' + ph + '</span><span class="tzm-grow"><b>' + esc(d.name || "") + '</b><small>' + esc([tr(d.bizName || ""), d.city].filter(Boolean).join(" · ")) + '</small>' + (extra || (d.n ? '<span class="tzm-pill">' + tf("{0} products", d.n) + '</span>' : "")) + (d.deliver ? '<span class="tzm-pill ok">🚚 ' + tr("Delivery") + '</span>' : "") + openPill(d) + (d.geo && myPlace() ? '<span class="tzm-pill">📏 ' + kmTxt(km(myPlace(), d.geo)) + '</span>' : "") + '</span><span>›</span></button>';
  }
  function vHome() {
    var q = norm(B.q), mine = (B.prof && B.prof.shops) || [];
    var h = shell(tr("Tanza Market"), tr("Find businesses, see their products and order"), false, '<button class="tzm-ib" data-b="first" aria-label="' + esc(tr("First screen")) + '" title="' + esc(tr("Back to the first screen (buyer, worker or owner)")) + '">↩️</button><button class="tzm-ib" data-b="go" data-v="cart" aria-label="' + esc(tr("Basket")) + '">🧺' + (allCartCount() ? '<i>' + allCartCount() + '</i>' : "") + '</button>');
    h += '<div class="tzm-body">';
    if (q) {
      var biz = B.listed.filter(function (d) { return norm([d.name, d.bizName, d.city, d.location].join(" ")).indexOf(q) >= 0; });
      var prods = []; B.listed.forEach(function (d) { (d.kw || []).forEach(function (k) { if (norm(k).indexOf(q) >= 0) prods.push([d, k]); }); });
      h += '<h2>' + tr("Businesses") + '</h2>' + (biz.length ? biz.slice(0, 30).map(function (d) { return bizCard(d); }).join("") : '<p class="tzm-muted">' + tr("No business matches.") + '</p>');
      h += '<h2>' + tr("Products") + '</h2>' + (prods.length ? prods.slice(0, 40).map(function (x) { return '<button class="tzm-hit" data-b="open" data-v="' + x[0].id + '" data-q="' + esc(x[1]) + '"><b>' + esc(x[1]) + '</b><small>' + esc(x[0].name) + (x[0].city ? " · " + esc(x[0].city) : "") + '</small></button>'; }).join("") : '<p class="tzm-muted">' + tr("No product matches.") + '</p>');
    } else {
      h += '<div class="tzm-card"><b>' + tr("Have a customer code?") + '</b><p class="tzm-muted" style="margin:4px 0 10px">' + tr("Businesses give their customer code or link. Type it to open their shop.") + '</p><div class="tzm-code"><input data-bcode placeholder="XXXX-XXXX" autocomplete="off"><button class="tzm-btn pri" data-b="code">' + tr("Open") + '</button></div><div class="tzm-err" id="tzm-cerr"></div></div>';
      if (mine.length) h += '<h2>' + tr("Your businesses") + '</h2>' + mine.slice(0, 12).map(function (m) { return bizCard({ id: m.pub, name: m.name, bizName: m.bizName, city: m.city, photos: m.photo ? [m.photo] : [] }, " "); }).join("");
      h += '<h2>' + tr("Discover businesses") + '</h2>' + (B.listed.length ? B.listed.slice(0, 60).map(function (d) { return bizCard(d); }).join("") : '<div class="tzm-empty"><span>🏪</span>' + (B.listedErr ? tr("Could not load businesses. Check the internet.") : tr("Loading…")) + '</div>');
    }
    return h + '</div>' + nav();
  }
  function allCartCount() { var n = 0; Object.keys(B.cart).forEach(function (p) { n += cartCount(p); }); return n; }

  /* ----- one business ----- */
  function openShop(pub, q) {
    pub = cleanPub(pub); if (!pub) return Promise.resolve(false);
    B.pub = pub; B.shop = null; B.items = []; B.cat = ""; B.iq = q || "";
    if (B.view !== "shop") go("shop");
    return fs.doc("market/" + pub).get().then(function (s) {
      if (!s.exists || s.data().open === false) { B.shop = { missing: true }; render(); return false; }
      B.shop = s.data(); B.shop.id = pub; render();
      var mine = ((B.prof && B.prof.shops) || []).filter(function (m) { return m.pub !== pub; });
      mine.unshift({ pub: pub, name: B.shop.name || "", bizName: B.shop.bizName || "", city: B.shop.city || "", photo: (B.shop.photos || [])[0] || "" });
      saveProf({ shops: mine.slice(0, 30) });
      listenChat(pub);
      return fs.collection("market/" + pub + "/items").get().then(function (s2) {
        B.items = s2.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
        render(); return true;
      });
    }).catch(function () { B.shop = { missing: true, err: true }; render(); return false; });
  }
  var WDN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function hm(x) { var q = String(x || "").split(":"); return (+q[0] || 0) * 60 + (+q[1] || 0); }
  /* is the business open now? uses the owner's week hours in the business's own time zone */
  function openInfo(d) {
    if (!d) return null;
    if (d.shut) return { open: false, t: tr("Closed for now") };
    var wk = d.wk; if (!wk || wk.length !== 7) return null;
    var off = d.tzo != null ? +d.tzo : -new Date().getTimezoneOffset(), n = new Date(Date.now() + off * 60000);
    var day = n.getUTCDay(), mins = n.getUTCHours() * 60 + n.getUTCMinutes(), w = wk[day], y = wk[(day + 6) % 7];
    if (y && y.o && hm(y.t) <= hm(y.f) && mins < hm(y.t)) return { open: true, t: tf("Open now · closes {0}", y.t) };
    if (w && w.o) { var f = hm(w.f), t = hm(w.t); if (t <= f) t += 1440; if (mins >= f && mins < t) return { open: true, t: tf("Open now · closes {0}", w.t) }; if (mins < f) return { open: false, t: tf("Closed now · opens today at {0}", w.f) }; }
    for (var i = 1; i <= 7; i++) { var x = wk[(day + i) % 7]; if (x && x.o) return { open: false, t: i === 1 ? tf("Closed now · opens tomorrow at {0}", x.f) : tf("Closed now · opens {0} at {1}", tr(WDN[(day + i) % 7]), x.f) }; }
    return { open: false, t: tr("Closed") };
  }
  function openPill(d) { var o = openInfo(d); return o ? '<span class="tzm-pill ' + (o.open ? "ok" : "out") + '">' + (o.open ? "🟢 " : "🔴 ") + esc(o.t) + '</span>' : (d && d.hours ? '<span class="tzm-pill">🕘 ' + esc(d.hours) + '</span>' : ""); }
  function hoursTable(d) {
    if (!d || !d.wk || d.wk.length !== 7) return "";
    var off = d.tzo != null ? +d.tzo : -new Date().getTimezoneOffset(), today = new Date(Date.now() + off * 60000).getUTCDay();
    return '<details class="tzm-hrs"><summary>🕘 ' + tr("Opening hours") + '</summary>' + [1, 2, 3, 4, 5, 6, 0].map(function (i) { var w = d.wk[i] || {}; return '<div class="tzm-line' + (i === today ? " on" : "") + '"><span class="tzm-grow">' + tr(WDN[i]) + '</span><b>' + (w.o ? esc(w.f + " – " + w.t) : tr("Closed")) + '</b></div>'; }).join("") + (d.hours ? '<div class="tzm-muted">' + esc(d.hours) + '</div>' : "") + '</details>';
  }
  /* distance between two places in km */
  function km(a, b) {
    if (!a || !b) return null; var R = 6371, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dg = (b.lng - a.lng) * r;
    var x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dg / 2) * Math.sin(dg / 2);
    var v = 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)); return isFinite(v) ? v : null;
  }
  function kmTxt(v) { return v == null ? "" : v < 1 ? Math.round(v * 1000) + " m" : (v < 10 ? v.toFixed(1) : Math.round(v)) + " km"; }
  function myPlace() { return B.loc || (B.prof && B.prof.loc) || null; }
  /* make a picture small enough to send */
  function shrink(file, max, q) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || "image/")) return rej(new Error("not image"));
      var fr = new FileReader(); fr.onerror = rej; fr.onload = function () {
        var im = new Image(); im.onerror = rej; im.onload = function () {
          var sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", q || 0.7));
        }; im.src = fr.result;
      }; fr.readAsDataURL(file);
    });
  }
  function picOk(u) { return typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(u) ? u : ""; }
  function stockPill(it, d) {
    if (it.kind === "rent") return '<span class="tzm-pill ' + (it.av > 0 || it.av == null ? "ok" : "out") + '">🔁 ' + (it.av == null ? tr("For rent") : it.av > 0 ? tf("For rent · {0} available", it.av) : tr("All rented out now")) + '</span>';
    if (it.st === "svc") return '<span class="tzm-pill">' + tr("Service") + '</span>';
    if (it.st === "out") return '<span class="tzm-pill out">' + tr("Out of stock") + '</span>';
    if (it.st === "low") return '<span class="tzm-pill low">' + (d.showQty && it.qty != null ? tf("Only {0} left", it.qty) : tr("Few left")) + '</span>';
    return '<span class="tzm-pill ok">' + (d.showQty && it.qty != null ? tf("{0} in stock", it.qty) : tr("Available")) + '</span>';
  }
  function vShop() {
    var d = B.shop;
    if (!d) return shell(tr("Loading…"), "", true) + '<div class="tzm-body"><div class="tzm-empty"><span>⏳</span>' + tr("Loading…") + '</div></div>';
    if (d.missing) return shell(tr("Not found"), "", true) + '<div class="tzm-body"><div class="tzm-empty"><span>🔎</span>' + (d.err ? tr("Could not open. Check the internet and try again.") : tr("No business has this customer code, or it is closed now.")) + '</div></div>';
    var pub = d.id, c = cartOf(pub), cats = [], q = norm(B.iq);
    B.items.forEach(function (it) { if (it.cat && cats.indexOf(it.cat) < 0) cats.push(it.cat); });
    var list = B.items.filter(function (it) { return (!B.cat || it.cat === B.cat) && (!q || norm(it.name + " " + it.cat).indexOf(q) >= 0); });
    var gal = (d.photos || []).filter(Boolean);
    var h = shell(d.name || "", [tr(d.bizName || ""), d.city].filter(Boolean).join(" · "), true, '<button class="tzm-ib" data-b="go" data-v="home" aria-label="' + esc(tr("All businesses")) + '" title="' + esc(tr("All businesses")) + '">🏠</button><button class="tzm-ib" data-b="go" data-v="cart" aria-label="' + esc(tr("Basket")) + '">🧺' + (cartCount(pub) ? '<i>' + cartCount(pub) + '</i>' : "") + '</button>');
    h += '<div class="tzm-body"><div class="tzm-card">' + (gal.length ? '<div class="tzm-gal' + (gal.length === 1 ? " one" : "") + '">' + gal.map(function (g) { return '<img data-mimg="' + pub + '/' + esc(g) + '" alt="">'; }).join("") + '</div>' : "") +
      '<div class="tzm-row"><span style="font-size:30px">' + bizEmoji(d) + '</span><div class="tzm-grow"><b style="font-size:17px">' + esc(d.name) + '</b><div class="tzm-muted">' + esc([d.location, d.city].filter(Boolean).join(", ")) + '</div></div></div>' +
      (d.about ? '<p style="margin:10px 0 0;white-space:pre-wrap">' + esc(d.about) + '</p>' : "") +
      '<div style="margin-top:6px">' + (d.deliver ? '<span class="tzm-pill ok">🚚 ' + tr("Delivery") + (d.delNote ? " · " + esc(d.delNote) : "") + '</span>' : '<span class="tzm-pill">🏬 ' + tr("Pick up at the business") + '</span>') + openPill(d) + (d.geo && myPlace() ? '<span class="tzm-pill">📏 ' + tf("{0} from you", kmTxt(km(myPlace(), d.geo))) + '</span>' : "") + (d.pay ? '<span class="tzm-pill">💳 ' + esc(d.pay) + '</span>' : "") + '</div>' +
      '<div class="tzm-contact">' + (d.phone ? '<a href="tel:' + esc(cleanPhone(d.phone)) + '"><span>📞</span>' + tr("Call") + '</a><a href="' + esc(waLink(d.phone, tf("Hello {0}, I saw your shop on Tanza.", d.name))) + '" target="_blank" rel="noopener"><span>🟢</span>WhatsApp</a>' : "") +
        '<button data-b="chat" data-v="' + pub + '"><span>💬</span>' + tr("Chat") + '</button>' + (d.map || d.geo ? '<a href="' + esc(d.map || ("https://www.google.com/maps?q=" + d.geo.lat + "," + d.geo.lng)) + '" target="_blank" rel="noopener"><span>📍</span>' + tr("Map") + '</a>' : "") + '</div>' +
      (d.phone || d.owner ? '<p class="tzm-muted" style="margin:10px 0 0">' + esc([d.owner, d.phone].filter(Boolean).join(" · ")) + '</p>' : "") +
      hoursTable(d) + payBox(d.pays, d.payName) +
      (d.geo ? '<div style="margin-top:10px"><b style="font-size:14px">📍 ' + tr("Where we are") + '</b>' + mapEmbed(d.geo.lat, d.geo.lng, 190) + '<a class="tzm-btn full" style="margin-top:6px;text-align:center;text-decoration:none;display:block" href="' + esc(dirLink(d.geo.lat, d.geo.lng)) + '" target="_blank" rel="noopener">🧭 ' + tr("Directions") + '</a></div>' : "") + '</div>';
    h += '<input data-iq placeholder="🔍 ' + esc(tr("Search products")) + '" value="' + esc(B.iq) + '" style="margin-top:4px">';
    if (cats.length > 1) h += '<div class="tzm-chips"><button class="' + (B.cat ? "" : "on") + '" data-b="cat" data-v="">' + tr("All") + '</button>' + cats.map(function (k) { return '<button class="' + (B.cat === k ? "on" : "") + '" data-b="cat" data-v="' + esc(k) + '">' + esc(tr(k)) + '</button>'; }).join("") + '</div>';
    h += list.length ? '<div class="tzm-grid" style="margin-top:10px">' + list.map(function (it) {
      var out = it.st === "out" || (it.kind === "rent" && it.av === 0), rent = it.kind === "rent";
      function ctl(k, lab) { var n = c[k] ? c[k].q : 0; return out ? "" : n ? '<span class="tzm-step"><button data-b="dec" data-v="' + esc(k) + '">−</button><span>' + (rent ? tf("{0} days", n) : n) + '</span><button data-b="inc" data-v="' + esc(k) + '">+</button></span>' : '<button class="tzm-btn sm go" data-b="inc" data-v="' + esc(k) + '">+ ' + (lab || tr("Add")) + '</button>'; }
      var pk = it.pk && it.pk.n > 1 && it.pk.price > 0 ? it.pk : null;
      return '<div class="tzm-p"><div class="im">' + (it.photo ? '<img data-mimg="' + pub + '/' + esc(it.photo) + '" alt="">' : rent ? "🔁" : "🛍️") + '</div><div class="tx"><b>' + esc(it.name) + '</b>' +
        (pk ? '<div class="tzm-opt"><span class="tzm-grow"><small>' + tr("Single") + (it.unit ? " · " + esc(it.unit) : "") + '</small><span class="pr">' + money(it.price, d) + '</span></span>' + ctl(it.id) + '</div><div class="tzm-opt pk"><span class="tzm-grow"><small>📦 ' + esc(tf("{0} of {1}", it.pk.u, it.pk.n)) + '</small><span class="pr">' + money(pk.price, d) + '</span></span>' + ctl(it.id + "|pk") + '</div>' + stockPill(it, d)
          : '<span class="pr">' + money(it.price, d) + (rent ? '<small style="color:#5d6980;font-weight:400"> / ' + tr("day") + '</small>' : it.unit ? '<small style="color:#5d6980;font-weight:400"> / ' + esc(it.unit) + '</small>' : "") + '</span>' + stockPill(it, d) + '<div class="ad">' + ctl(it.id, rent ? tr("Rent") : "") + '</div>') + '</div></div>';
    }).join("") + '</div>' : '<div class="tzm-empty"><span>📦</span>' + (B.items.length ? tr("No product matches.") : tr("This business has not added products yet.")) + '</div>';
    h += '</div>';
    if (cartCount(pub)) h += '<div class="tzm-bar"><button data-b="go" data-v="cart"><span>🧺 ' + tf("{0} in basket", cartCount(pub)) + '</span><span>' + money(cartTotal(pub), d) + ' ›</span></button></div>';
    return h;
  }

  /* ----- basket and order ----- */
  var shopCache = {};
  function vCart() {
    var pubs = Object.keys(B.cart).filter(function (p) { return cartCount(p); });
    var h = shell(tr("Basket"), "", true) + '<div class="tzm-body">';
    if (!pubs.length) return h + '<div class="tzm-empty"><span>🧺</span>' + tr("Your basket is empty. Open a business and add products.") + '</div></div>';
    var p = pubs.indexOf(B.pub) >= 0 ? B.pub : pubs[0], d = (B.shop && B.shop.id === p) ? B.shop : (shopCache[p] || {}), c = cartOf(p), prof = B.prof || {};
    if (pubs.length > 1) h += '<div class="tzm-chips">' + pubs.map(function (x) { var dx = (B.shop && B.shop.id === x) ? B.shop : (shopCache[x] || {}); return '<button class="' + (x === p ? "on" : "") + '" data-b="cartp" data-v="' + x + '">' + esc(dx.name || prettyPub(x)) + ' (' + cartCount(x) + ')</button>'; }).join("") + '</div>';
    h += '<div class="tzm-card"><b>' + esc(d.name || prettyPub(p)) + '</b>' + Object.keys(c).map(function (id) { var l = c[id]; return '<div class="tzm-line"><div class="tzm-grow"><b style="font-size:14px">' + esc(l.name) + '</b><div class="tzm-muted">' + money(l.price, d) + '</div></div><span class="tzm-step"><button data-b="dec" data-v="' + id + '" data-p="' + p + '">−</button><span>' + l.q + '</span><button data-b="inc" data-v="' + id + '" data-p="' + p + '">+</button></span></div>'; }).join("") +
      '<div class="tzm-tot"><span>' + tr("Total") + '</span><span>' + money(cartTotal(p), d) + '</span></div></div>';
    h += '<div class="tzm-card"><b>' + tr("Your details") + '</b><p class="tzm-muted" style="margin:2px 0 0">' + tr("The business sees your name and phone so they can reach you.") + '</p>' +
      '<label class="tzm-lbl">' + tr("Your name") + '</label><input data-f="name" value="' + esc(prof.name || "") + '" autocomplete="name">' +
      '<label class="tzm-lbl">' + tr("Phone number") + '</label><input data-f="phone" value="' + esc(prof.phone || "") + '" inputmode="tel" autocomplete="tel">' +
      '<label class="tzm-lbl">' + tr("How do you want it?") + '</label><div class="tzm-seg"><label><input type="radio" name="tzm-how" value="pick"' + (B.how !== "del" ? " checked" : "") + '><span>🏬 ' + tr("I will pick it up") + '</span></label>' + (d.deliver ? '<label><input type="radio" name="tzm-how" value="del"' + (B.how === "del" ? " checked" : "") + '><span>🚚 ' + tr("Deliver to me") + '</span></label>' : "") + '</div>' +
      '<label class="tzm-lbl">' + tr("Address or place (for delivery)") + '</label><input data-f="addr" value="' + esc(prof.addr || "") + '" placeholder="' + esc(tr("e.g. Sinza, near the market")) + '">' +
      (d.deliver ? '<div id="tzm-loc" style="margin-top:8px">' + locBox(d) + '</div>' : "") +
      '<label class="tzm-lbl">' + tr("Note for the business (optional)") + '</label><textarea data-f="note" rows="2"></textarea>' +
      (function () { var oi = openInfo(d); return oi && !oi.open ? '<p class="tzm-warn">🔴 ' + esc(oi.t) + '. ' + tr("You can still send your order. The business sees it when they open.") + '</p>' : ""; })() +
      '<div class="tzm-err" id="tzm-oerr"></div><button class="tzm-btn pri full" data-b="place" data-v="' + p + '">' + tr("Send order") + ' · ' + money(cartTotal(p), d) + '</button>' +
      '<p class="tzm-muted" style="margin:8px 0 0">' + tr("You pay the business when you get your order, or as you agree in the chat.") + '</p></div>';
    return h + '</div>';
  }
  /* ---------- maps (free OpenStreetMap, shown inside the app) ---------- */
  /* maps with every layer to choose: street, satellite, satellite with names, terrain, physical, roads, humanitarian, light, dark */
  function mapEmbed(lat, lng, h) {
    lat = +lat; lng = +lng; if (!isFinite(lat) || !isFinite(lng)) return "";
    setTimeout(initMaps, 30);
    return '<div class="tzm-map tz-lmap" data-lat="' + lat.toFixed(6) + '" data-lng="' + lng.toFixed(6) + '" style="height:' + (h || 180) + 'px"></div>';
  }
  var lfLoad = null;
  function leaflet() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (lfLoad) return lfLoad;
    lfLoad = new Promise(function (res, rej) {
      var c = document.createElement("link"); c.rel = "stylesheet"; c.href = "vendor/leaflet/leaflet.css"; document.head.appendChild(c);
      var st = document.createElement("style"); st.textContent = ".tz-lmap{position:relative;z-index:0}.tz-lmap .leaflet-control-layers-expanded{font-size:14px;padding:8px 12px;max-height:260px;overflow:auto}.tz-lmap .leaflet-control-layers label{display:flex!important;align-items:center;gap:6px;margin:3px 0}"; document.head.appendChild(st);
      var sc = document.createElement("script"); sc.src = "vendor/leaflet/leaflet.js"; sc.onload = function () { window.L ? res(window.L) : rej(); }; sc.onerror = function () { lfLoad = null; rej(); }; document.head.appendChild(sc);
    });
    return lfLoad;
  }
  function baseLayers(L) {
    var ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/", EA = "Tiles &copy; Esri", OA = "&copy; OpenStreetMap", CA = "&copy; OpenStreetMap &copy; CARTO";
    function lab() { return L.layerGroup([L.tileLayer(ESRI + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }), L.tileLayer(ESRI + "Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 })]); }
    var o = {};
    o["🗺️ " + tr("Street")] = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: OA });
    o["🛰️ " + tr("Satellite")] = L.tileLayer(ESRI + "World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: EA });
    o["🛰️ " + tr("Satellite with names")] = L.layerGroup([L.tileLayer(ESRI + "World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: EA }), lab()]);
    o["⛰️ " + tr("Terrain")] = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, subdomains: "abc", attribution: OA + ", SRTM &copy; OpenTopoMap" });
    o["🌍 " + tr("Physical")] = L.tileLayer(ESRI + "World_Topo_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: EA });
    o["🛣️ " + tr("Roads")] = L.tileLayer(ESRI + "World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: EA });
    o["🤝 " + tr("Humanitarian")] = L.tileLayer("https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", { maxZoom: 19, subdomains: "abc", attribution: OA });
    o["☀️ " + tr("Light")] = L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, subdomains: "abcd", attribution: CA });
    o["🌙 " + tr("Dark")] = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, subdomains: "abcd", attribution: CA });
    return o;
  }
  function initMaps() {
    var els = document.querySelectorAll(".tz-lmap:not(.on)"); if (!els.length) return;
    leaflet().then(function (L) {
      document.querySelectorAll(".tz-lmap:not(.on)").forEach(function (el) {
        el.classList.add("on");
        var lat = +el.getAttribute("data-lat"), lng = +el.getAttribute("data-lng");
        var m = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView([lat, lng], 16), base = baseLayers(L), keys = Object.keys(base);
        var pick = 0; try { pick = +(localStorage.getItem("tz-map-li") || 0); } catch (e) {}
        (base[keys[pick]] || base[keys[0]]).addTo(m);
        L.control.layers(base, null, { collapsed: true, position: "topright" }).addTo(m);
        m.on("baselayerchange", function (e) { try { localStorage.setItem("tz-map-li", String(Math.max(0, keys.indexOf(e.name)))); } catch (er) {} });
        L.circleMarker([lat, lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#F26A0F", fillOpacity: 1 }).addTo(m);
        el._lmap = m; setTimeout(function () { m.invalidateSize(); }, 200);
      });
    }).catch(function () {
      document.querySelectorAll(".tz-lmap:not(.on)").forEach(function (el) {
        el.classList.add("on"); var lat = +el.getAttribute("data-lat"), lng = +el.getAttribute("data-lng"), dx = 0.006;
        var bb = [lng - dx, lat - dx * 0.7, lng + dx, lat + dx * 0.7].map(function (v) { return v.toFixed(5); }).join(",");
        el.innerHTML = '<iframe loading="lazy" title="Map" src="https://www.openstreetmap.org/export/embed.html?bbox=' + bb + '&amp;layer=mapnik&amp;marker=' + lat.toFixed(6) + ',' + lng.toFixed(6) + '"></iframe>';
      });
    });
  }
  try { new MutationObserver(function () { if (document.querySelector(".tz-lmap:not(.on)")) setTimeout(initMaps, 30); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  document.addEventListener("toggle", function (e) { var d = e.target; if (d && d.querySelectorAll) setTimeout(function () { d.querySelectorAll(".tz-lmap.on").forEach(function (el) { if (el._lmap) el._lmap.invalidateSize(); }); }, 60); }, true);
  function dirLink(lat, lng) { return "https://www.google.com/maps/dir/?api=1&destination=" + (+lat).toFixed(6) + "," + (+lng).toFixed(6); }
  function myLoc() {
    function one(hi, ms) { return new Promise(function (res, rej) { if (!navigator.geolocation) return rej(new Error("no")); var done = false, t = setTimeout(function () { if (!done) { done = true; rej(new Error("timeout")); } }, ms + 500);
      navigator.geolocation.getCurrentPosition(function (p) { if (done) return; done = true; clearTimeout(t); res({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0) }); }, function (e) { if (done) return; done = true; clearTimeout(t); rej(e); }, { enableHighAccuracy: hi, timeout: ms, maximumAge: 120000 }); }); }
    return one(false, 8000).catch(function (e) { if (e && e.code === 1) throw e; return one(true, 12000); });
  }
  function locBox(d) {
    var l = myPlace(), sg = d && d.geo, dist = l && sg ? km(l, sg) : null, pic = picOk(B.locPic);
    var picH = '<div class="tzm-row" style="margin-top:8px;flex-wrap:wrap">' + (pic ? '<img class="tzm-lpic" src="' + pic + '" alt="" data-zoom><button class="tzm-btn" data-b="locpicx">' + tr("Remove photo") + '</button>' : '<label class="tzm-btn">📷 ' + tr("Add a photo of the place") + '<input type="file" accept="image/*" data-locpic hidden></label>') + '</div><p class="tzm-muted" style="margin:4px 0 0">' + tr("A photo of the gate, building or a sign helps the delivery person find you.") + '</p>';
    return (l ? '<div class="tzm-locok">' + mapEmbed(l.lat, l.lng, 170) + '<p class="tzm-muted" style="margin:6px 0 0">📍 ' + (l.pin ? tr("You chose this place on the map") : tr("Your location now")) + (l.acc ? " (±" + l.acc + " m)" : "") + (dist != null ? ' · 📏 <b>' + tf("{0} from the business", kmTxt(dist)) + '</b>' : "") + '</p></div>' : '<p class="tzm-muted" style="margin:0 0 6px">' + tr("Show the business where to bring your order.") + '</p>') +
      '<div class="tzm-row" style="flex-wrap:wrap;margin-top:6px"><button class="tzm-btn" data-b="myloc">📍 ' + tr(l ? "Use where I am now" : "Share my location for delivery") + '</button><button class="tzm-btn" data-b="pickmap">📌 ' + tr("Choose on the map") + '</button>' + (l ? '<button class="tzm-btn" data-b="locx">' + tr("Remove") + '</button>' : "") + '</div>' + picH;
  }
  /* full screen map: move the map under the pin, then tap Use this place */
  function pickMap() {
    var start = myPlace() || (B.shop && B.shop.geo) || { lat: -6.7924, lng: 39.2083 };
    var ov = document.createElement("div"); ov.className = "tzm-pick";
    ov.innerHTML = '<div class="tzm-pick-h"><b>📌 ' + tr("Move the map so the pin is on your place") + '</b></div><div class="tzm-pmap"></div><div class="tzm-pin">📍</div><div class="tzm-pick-f"><button class="tzm-btn" data-x="me">🎯 ' + tr("Where I am") + '</button><span class="tzm-grow"></span><button class="tzm-btn" data-x="no">' + tr("Cancel") + '</button><button class="tzm-btn pri" data-x="ok">' + tr("Use this place") + '</button></div>';
    document.body.appendChild(ov);
    var map = null;
    leaflet().then(function (L) {
      var el = ov.querySelector(".tzm-pmap"), base = baseLayers(L), keys = Object.keys(base), pick = 0; try { pick = +(localStorage.getItem("tz-map-li") || 0); } catch (e) {}
      map = L.map(el, { zoomControl: true }).setView([start.lat, start.lng], myPlace() ? 17 : 14);
      (base[keys[pick]] || base[keys[0]]).addTo(map); L.control.layers(base, null, { collapsed: true, position: "topright" }).addTo(map);
      map.on("baselayerchange", function (e) { try { localStorage.setItem("tz-map-li", String(Math.max(0, keys.indexOf(e.name)))); } catch (er) {} });
      if (B.shop && B.shop.geo) L.circleMarker([B.shop.geo.lat, B.shop.geo.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#F26A0F", fillOpacity: 1 }).addTo(map).bindTooltip(B.shop.name || tr("The business"));
      setTimeout(function () { map.invalidateSize(); }, 150);
    }).catch(function () { ov.querySelector(".tzm-pmap").innerHTML = '<p class="tzm-muted" style="padding:20px">' + tr("Could not load the map. Check the internet.") + '</p>'; });
    ov.addEventListener("click", function (e) {
      var b = e.target.closest("[data-x]"); if (!b) return; var x = b.getAttribute("data-x");
      if (x === "no") { ov.remove(); return; }
      if (x === "me") { myLoc().then(function (l) { if (map) map.setView([l.lat, l.lng], 17); }, function () { toast(tr("Could not get your location. Turn on location for Tanza, then try again.")); }); return; }
      if (x === "ok" && map) { var c = map.getCenter(), l = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), acc: 0, pin: 1 }; B.loc = l; var pr = B.prof || {}; pr.loc = l; B.prof = pr; ov.remove(); var bx = B.el.querySelector("#tzm-loc"); if (bx) bx.innerHTML = locBox(curShop()); if (B.view === "me") saveProf({ loc: l }); }
    });
  }
  function curShop() { return B.view === "cart" ? ((B.shop && B.shop.id === B.pub) ? B.shop : (shopCache[B.pub] || B.shop || {})) : (B.view === "me" ? null : B.shop); }
  function placeOrder(p) {
    var f = function (k) { var e = B.el.querySelector('[data-f="' + k + '"]'); return e ? e.value.trim() : ""; };
    var name = f("name"), phone = f("phone"), addr = f("addr"), note = f("note"), how = (B.el.querySelector("input[name=tzm-how]:checked") || {}).value || "pick", er = B.el.querySelector("#tzm-oerr");
    if (!name) { er.textContent = tr("Type your name."); return; }
    if (cleanPhone(phone).replace(/\D/g, "").length < 9) { er.textContent = tr("Type a phone number the business can call."); return; }
    if (how === "del" && !addr) { er.textContent = tr("Type where to deliver."); return; }
    var c = cartOf(p), d = (B.shop && B.shop.id === p) ? B.shop : (shopCache[p] || {});
    var items = Object.keys(c).map(function (id) { var l = c[id], x = { pid: l.pid || id.split("|")[0], name: l.name, qty: l.q, price: l.price }; if (l.pk) { x.pk = l.pk; x.pu = l.pu; } if (l.rent) x.rent = 1; return x; });
    var total = items.reduce(function (a, x) { return a + x.qty * x.price; }, 0);
    var id = rid(), now = Date.now();
    var o = { buyer: uid(), bname: name, bphone: phone, baddr: addr, note: note, deliver: how === "del", items: items, total: total, cur: d.cur || "", dec: +d.dec || 0, status: "new", paid: false, at: new Date().toISOString(), upd: now, shopName: d.name || "" };
    if (d.pays && d.pays.length) { o.pays = d.pays; if (d.payName) o.payName = d.payName; }
    var bl = B.loc || (B.prof && B.prof.loc); if (how === "del" && bl) { o.bloc = { lat: bl.lat, lng: bl.lng, acc: bl.acc || 0 }; if (bl.pin) o.bloc.pin = 1; if (d.geo) o.km = Math.round(km(bl, d.geo) * 10) / 10; }
    if (how === "del" && picOk(B.locPic)) o.bpic = B.locPic;
    if (picOk(B.prof && B.prof.pic)) o.bav = B.prof.pic;
    var btn = B.el.querySelector('[data-b="place"]'); if (btn) { btn.disabled = true; btn.style.opacity = ".6"; }
    saveProf({ name: name, phone: phone, addr: addr, loc: bl || null });
    fs.doc("market/" + p + "/orders/" + id).set(o).then(function () {
      pushEv("order", "market/" + p + "/orders/" + id);
      var ol = ((B.prof && B.prof.orders) || []).filter(function (x) { return x.oid !== id; }); ol.unshift({ pub: p, oid: id, at: o.at, name: d.name || "" });
      saveProf({ orders: ol.slice(0, 40) });
      delete B.cart[p]; saveCart(); watchOrder(p, id); B.oid = id; B.opub = p; B.hist = ["home", "orders"]; B.view = "order"; render();
      toast(tr("Order sent. The business will answer soon."));
    }).catch(function () { if (btn) { btn.disabled = false; btn.style.opacity = ""; } er.textContent = tr("Order not sent. Check the internet and try again."); });
  }
  function watchOrder(pub, oid) {
    var k = pub + "/" + oid; if (B.ounsub[k]) return;
    var first = true;
    B.ounsub[k] = fs.doc("market/" + pub + "/orders/" + oid).onSnapshot(function (s) {
      if (!s.exists) { delete B.orders[k]; render(); return; }
      var o = s.data(), old = B.orders[k]; o.id = oid; o.pub = pub; B.orders[k] = o;
      if (!first && old && !s.metadata.hasPendingWrites) {
        if (old.status !== o.status) notify(o.shopName || "Tanza", tf("Your order is now: {0}", statusText(o)));
        if (!old.paid && o.paid) notify(o.shopName || "Tanza", tr("Payment received. Thank you!"));
      }
      first = false; if (B.view === "orders" || B.view === "order" || B.view === "home" || B.view === "me") render(); else updNav();
    }, function () {});
  }
  function updNav() { var n = B.el && B.el.querySelector(".tzm-nav"); if (n) { var t = document.createElement("div"); t.innerHTML = nav(); n.replaceWith(t.firstChild); } }
  function orderList() { return Object.keys(B.orders).map(function (k) { return B.orders[k]; }).filter(Boolean).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); }
  function vOrders() {
    var l = orderList(), h = shell(tr("My orders"), "", false) + '<div class="tzm-body">';
    if (!l.length) return h + '<div class="tzm-empty"><span>🧾</span>' + tr("No orders yet. Open a business, add products to the basket and send your order.") + '</div></div>' + nav();
    h += l.map(function (o) { var k = o.pub + "/" + o.id, nw = o.upd > (+(lsGet("tzm-oseen-" + k) || 0)); return '<button class="tzm-biz" data-b="order" data-v="' + k + '"><span class="ph">🧾</span><span class="tzm-grow"><b>' + esc(o.shopName || prettyPub(o.pub)) + (nw ? ' <span class="tzm-pill low">' + tr("New") + '</span>' : "") + '</b><small>' + when(o.at) + ' · ' + (o.items || []).length + ' · ' + money(o.total, o) + '</small><span class="tzm-pill ' + (o.status === "done" ? "ok" : o.status === "cancelled" ? "out" : "low") + '">' + statusText(o) + (o.paid ? " · " + tr("Paid") : "") + '</span></span><span>›</span></button>'; }).join("");
    return h + '</div>' + nav();
  }
  function vOrder() {
    var k = B.opub + "/" + B.oid, o = B.orders[k];
    var h = shell(tr("Order"), o ? o.shopName : "", true) + '<div class="tzm-body">';
    if (!o) return h + '<div class="tzm-empty"><span>⏳</span>' + tr("Loading…") + '</div></div>';
    lsSet("tzm-oseen-" + k, String(o.upd || Date.now()));
    var si = o.status === "delivering" ? 2 : STEPS.indexOf(o.status);
    h += '<div class="tzm-card"><div class="tzm-row"><b class="tzm-grow" style="font-size:16px">' + statusText(o) + '</b>' + (o.paid ? '<span class="tzm-pill ok">✓ ' + tr("Paid") + '</span>' : "") + '</div>' +
      (o.status === "cancelled" ? '<p class="tzm-muted">' + (o.cancelBy === "b" ? tr("You cancelled this order.") : tr("The business cancelled this order.")) + (o.reason ? " " + esc(o.reason) : "") + '</p>' :
      '<div class="tzm-tl">' + STEPS.map(function (s, i) { var lab = s === "ready" ? (o.deliver ? "On the way" : "Ready to collect") : s === "new" ? "Sent" : s === "done" ? "Completed" : STATUS[s]; return '<div class="' + (i <= si ? "on" : "") + '"><i>' + (i <= si ? "✓" : i + 1) + '</i>' + tr(lab) + '</div>'; }).join("") + '</div>') +
      (o.eta ? '<p class="tzm-muted">🕘 ' + esc(o.eta) + '</p>' : "") + (o.shopNote ? '<p style="margin:6px 0 0">💬 ' + esc(o.shopNote) + '</p>' : "") + '</div>';
    h += '<div class="tzm-card">' + (o.items || []).map(function (i) { return '<div class="tzm-line"><div class="tzm-grow">' + esc(i.name) + ' <span class="tzm-muted">× ' + i.qty + '</span></div><b>' + money(i.qty * i.price, o) + '</b></div>'; }).join("") + '<div class="tzm-tot"><span>' + tr("Total") + '</span><span>' + money(o.total, o) + '</span></div>' +
      '<p class="tzm-muted" style="margin:8px 0 0">' + (o.deliver ? "🚚 " + tr("Deliver to") + ": " + esc(o.baddr) : "🏬 " + tr("I will pick it up")) + (o.note ? "<br>📝 " + esc(o.note) : "") + '<br>' + when(o.at) + '</p></div>';
    h += '<button class="tzm-btn full" data-b="chat" data-v="' + o.pub + '">💬 ' + tr("Chat with the business") + '</button>';
    if (!o.paid && o.status !== "cancelled" && o.pays) h += '<div class="tzm-card">' + payBox(o.pays, o.payName) + '</div>';
    if (!o.paid && o.status !== "cancelled") h += o.bpaid ? '<p class="tzm-muted" style="text-align:center">' + tr("You told the business you paid. They will confirm.") + '</p>' : '<button class="tzm-btn go full" data-b="ipaid">' + tr("I have paid (mobile money or bank)") + '</button>';
    if (o.status === "new") h += '<button class="tzm-btn full" data-b="cancel" style="color:#B42318">' + tr("Cancel order") + '</button>';
    h += '<button class="tzm-btn full" data-b="open" data-v="' + o.pub + '">🏪 ' + tr("Open the business again") + '</button>';
    return h + '</div>';
  }

  /* ----- chat ----- */
  function listenChat(pub) {
    if (B.cunsub[pub] || !uid()) return;
    var first = true;
    B.cunsub[pub] = fs.doc("market/" + pub + "/chats/" + uid()).onSnapshot(function (s) {
      var c = s.exists ? s.data() : null, old = B.chats[pub]; B.chats[pub] = c;
      if (c && (c.tyS || 0) !== ((old && old.tyS) || 0)) { if (c.tyS) { B.ty[pub] = Date.now() + 6000; B.tyN[pub] = c.tySn || ""; } else delete B.ty[pub]; paintTy(); }
      if (c && (c.rcS || 0) !== ((old && old.rcS) || 0)) { if (c.rcS) { B.rc[pub] = Date.now() + 6000; B.tyN[pub] = c.tySn || B.tyN[pub] || ""; } else delete B.rc[pub]; paintTy(); }
      if (c && old && c.at !== old.at && c.lastFrom === "s") { delete B.ty[pub]; delete B.rc[pub]; paintTy(); }
      if (!first && c && c.lastFrom === "s" && (!old || old.at !== c.at) && !(B.view === "chat" && B.chatPub === pub)) notify(c.shopName || tr("Message from the business"), c.last || "");
      first = false; if (B.view === "chats") render(); else updNav();
    }, function () {});
  }
  function vChats() {
    var mine = (B.prof && B.prof.shops) || [];
    var withChat = mine.filter(function (m) { return B.chats[m.pub]; });
    var h = shell(tr("Messages"), "", false) + '<div class="tzm-body">';
    if (!withChat.length) return h + '<div class="tzm-empty"><span>💬</span>' + tr("No messages yet. Open a business and tap Chat to ask about a product.") + '</div></div>' + nav();
    h += withChat.map(function (m) { var c = B.chats[m.pub]; return '<button class="tzm-biz" data-b="chat" data-v="' + m.pub + '"><span class="ph">💬</span><span class="tzm-grow"><b>' + esc(m.name) + (c.unreadBuyer ? ' <span class="tzm-pill low">' + c.unreadBuyer + '</span>' : "") + '</b><small>' + esc(c.last || "") + '</small></span><span class="tzm-muted">' + when(c.at) + '</span></button>'; }).join("");
    return h + '</div>' + nav();
  }
  function openChat(pub) {
    B.chatPub = pub; B.msgs = null; go("chat");
    if (!shopCache[pub] && !(B.shop && B.shop.id === pub)) fs.doc("market/" + pub).get().then(function (s) { if (s.exists) { shopCache[pub] = s.data(); shopCache[pub].id = pub; render(); } }).catch(function () {});
    if (B.munsub) B.munsub();
    listenChat(pub);
    B.munsub = listenMsgs(pub, uid(), function (l) { B.msgs = l || []; if (B.view === "chat") render(); readChat(pub, uid(), "b"); });
  }
  function paintTy() {
    var el = B.el && B.el.querySelector(".tzm-typing"); if (!el) return;
    if (!B.rc) B.rc = {};
    var rc = (B.rc[B.chatPub] || 0) > Date.now(), on = rc || (B.ty[B.chatPub] || 0) > Date.now(), d = (B.shop && B.shop.id === B.chatPub) ? B.shop : (shopCache[B.chatPub] || {});
    el.textContent = on ? "" + (rc ? "🎤 " : "") + (B.tyN[B.chatPub] || d.name || tr("The business")) + " " + tr(rc ? "is recording a voice note…" : "is typing…") : ""; el.hidden = !on; el.classList.toggle("rec", rc);
  }
  setInterval(paintTy, 1500);
  function shopAv(pub, d) { return '<span class="tzm-av">' + (d.logo ? '<img data-mimg="' + pub + '/' + esc(d.logo) + '" alt="">' : bizEmoji(d)) + '</span>'; }
  function vChat() {
    var pub = B.chatPub, d = (B.shop && B.shop.id === pub) ? B.shop : (shopCache[pub] || {});
    var h = shell(d.name || tr("Chat"), d.phone ? d.phone : "", true, d.phone ? '<a class="tzm-ib" href="tel:' + esc(cleanPhone(d.phone)) + '" style="text-decoration:none">📞</a>' : "") + '<div class="tzm-body" style="padding-bottom:90px">';
    if (!B.prof || !B.prof.name || !B.prof.phone) h += '<div class="tzm-card"><b>' + tr("Your details") + '</b><p class="tzm-muted" style="margin:2px 0 0">' + tr("The business sees your name and phone so they can reach you.") + '</p><label class="tzm-lbl">' + tr("Your name") + '</label><input data-f="name" value="' + esc((B.prof || {}).name || "") + '"><label class="tzm-lbl">' + tr("Phone number") + '</label><input data-f="phone" inputmode="tel" value="' + esc((B.prof || {}).phone || "") + '"></div>';
    h += '<div class="tzm-chat">' + (B.msgs == null ? '<p class="tzm-muted">' + tr("Loading…") + '</p>' : B.msgs.length ? B.msgs.map(function (m) { var me = m.from === "b"; return (me ? "" : '<div class="tzm-mr">' + shopAv(pub, d)) + '<div class="tzm-m' + (me ? " me" : "") + '"' + TzReply.attrs(m.id, me ? ((B.prof || {}).name || m.who || tr("You")) : (m.who || d.name || ""), m.text || (m.vn ? "🎤 " + tr("Voice note") : "")) + '>' + TzReply.btn(tr("Reply")) + TzReply.quote(m.rp) + (m.vn && window.TzVoice ? TzVoice.html(m.vn, tr, m.id) : "") + esc(m.text) + '<small>' + (me ? "" : esc(m.who || d.name || "") + " · ") + when(m.at) + '</small></div>' + (me ? "" : '</div>'); }).join("") : '<p class="tzm-muted" style="text-align:center">' + tr("Ask about a product, the price or delivery. The owner and the workers answer here.") + '</p>') + '<div class="tzm-typing" hidden></div></div></div>';
    h += '<form class="tzm-send" data-b="sendf">' + (window.TzVoice && TzVoice.busy() && B.vrec === pub ? TzVoice.barHTML(tr) : "") + (B.rp && B.rp.pub === pub ? TzReply.bar(B.rp, tr("Cancel")) : "") + '<button class="tzm-btn tzv-mic" type="button" data-b="vrec" aria-label="' + esc(tr("Voice note")) + '">🎤</button><input data-msg placeholder="' + esc(tr("Type a message")) + '" autocomplete="off"><button class="tzm-btn pri" type="submit">' + tr("Send") + '</button></form>';
    return h;
  }
  function sendBuyerMsg() {
    var inp = B.el.querySelector("[data-msg]"), t = inp && inp.value.trim(); if (!t) return;
    var nf = B.el.querySelector('[data-f="name"]'), pf = B.el.querySelector('[data-f="phone"]');
    if (nf || pf) { var nm = nf ? nf.value.trim() : "", ph = pf ? pf.value.trim() : ""; if (!nm || cleanPhone(ph).replace(/\D/g, "").length < 9) { toast(tr("Type your name and phone first.")); return; } saveProf({ name: nm, phone: ph }); }
    inp.value = "";
    var d = (B.shop && B.shop.id === B.chatPub) ? B.shop : (shopCache[B.chatPub] || {});
    var ex = { bname: B.prof.name, bphone: B.prof.phone, shopName: d.name || "" }; if (B.rp && B.rp.pub === B.chatPub) ex.rp = TzReply.clean(B.rp); B.rp = null; B.el.querySelectorAll(".tzr-bar").forEach(function (b) { b.remove(); });
    stopTyping(B.chatPub, uid(), "b");
    sendMsg(B.chatPub, uid(), "b", B.prof.name, t, ex).catch(function () { toast(tr("Message not sent. Check the internet and try again.")); });
    fs.doc("market/" + B.chatPub + "/chats/" + uid()).set({ shopName: d.name || "", buyer: uid(), bpic: picOk(B.prof && B.prof.pic) }, { merge: true }).catch(function () {});
  }

  /* voice notes in the buyer chat: tap 🎤, then Send or Cancel. The business sees "recording a voice note…" meanwhile */
  function buyerVoice() {
    if (!window.TzVoice || TzVoice.busy()) return;
    var pub = B.chatPub, me = uid(); if (!pub || !me) return;
    if (!B.prof || !B.prof.name || !B.prof.phone) { var nf = B.el.querySelector('[data-f="name"]'), pf = B.el.querySelector('[data-f="phone"]'); var nm = nf ? nf.value.trim() : "", ph = pf ? pf.value.trim() : ""; if (!nm || cleanPhone(ph).replace(/\D/g, "").length < 9) { toast(tr("Type your name and phone first.")); return; } saveProf({ name: nm, phone: ph }); }
    var last = 0;
    function fin(send) {
      B.vrec = ""; sendRec(pub, me, "b", "", false);
      TzVoice.stop(send).then(function (v) {
        render(); if (!v) return;
        var d = (B.shop && B.shop.id === pub) ? B.shop : (shopCache[pub] || {});
        var ex = { bname: B.prof.name, bphone: B.prof.phone, shopName: d.name || "", vn: v };
        sendMsg(pub, me, "b", B.prof.name, "", ex).catch(function () { toast(tr("The voice note was not sent. Try again.")); });
        fs.doc("market/" + pub + "/chats/" + me).set({ shopName: d.name || "", buyer: me, bpic: picOk(B.prof && B.prof.pic) }, { merge: true }).catch(function () {});
      }, function (e) { render(); toast(e.message); });
    }
    TzVoice.start({ max: 60, tr: tr, onTick: function (sec) { if (sec - last >= 3) { last = sec; sendRec(pub, me, "b", "", true); } }, onAuto: function () { fin(true); } }).then(function (ok) {
      if (!ok) return; B.vrec = pub; TzVoice.onDone(fin); sendRec(pub, me, "b", "", true); render();
    }, function (e) { toast(e.message); });
  }

  /* ----- me ----- */
  function vMe() {
    var p = B.prof || {}, pic = picOk(p.pic);
    var h = shell(tr("Me"), "", false) + '<div class="tzm-body"><div class="tzm-card"><div class="tzm-row tzm-mehead"><span class="tzm-meav"' + (pic ? ' data-zoom' : "") + '>' + (pic ? '<img src="' + pic + '" alt="">' : esc(((p.name || "?").trim()[0] || "?").toUpperCase())) + '</span><div class="tzm-grow"><b style="font-size:17px">' + esc(p.name || tr("Your details")) + '</b><div class="tzm-muted">' + esc(p.phone || "") + '</div><div class="tzm-row" style="margin-top:6px;flex-wrap:wrap"><label class="tzm-btn sm">📷 ' + tr(pic ? "Change picture" : "Add a profile picture") + '<input type="file" accept="image/*" data-mepic hidden></label>' + (pic ? '<button class="tzm-btn sm" data-b="mepicx">' + tr("Remove") + '</button>' : "") + '</div></div></div>' +
      '<p class="tzm-muted" style="margin:8px 0 0">' + tr("Saved on this phone and shared only with businesses you order from or chat with.") + '</p>' +
      '<label class="tzm-lbl">' + tr("Your name") + '</label><input data-f="name" value="' + esc(p.name || "") + '" autocomplete="name"><label class="tzm-lbl">' + tr("Phone number") + '</label><input data-f="phone" inputmode="tel" autocomplete="tel" value="' + esc(p.phone || "") + '" placeholder="' + esc(tr("e.g. 0712 345 678")) + '"><label class="tzm-lbl">' + tr("Address or place (for delivery)") + '</label><input data-f="addr" value="' + esc(p.addr || "") + '" placeholder="' + esc(tr("e.g. Sinza, near the market")) + '"><button class="tzm-btn pri full" data-b="saveme">' + tr("Save") + '</button></div>' +
      '<details class="tzm-card tzm-sec"><summary><b>📍 ' + tr("My delivery place") + '</b><small>' + tr(myPlace() ? "Saved on the map" : "Not set yet") + '</small></summary><div id="tzm-loc" style="margin-top:8px">' + locBox(null) + '</div></details>' +
      '<details class="tzm-card tzm-sec"><summary><b>🌐 ' + tr("Language") + '</b></summary><select data-blang style="margin-top:8px">' + [["en", "English"], ["sw", "Kiswahili"], ["fr", "Français"], ["pt", "Português"], ["es", "Español"], ["ar", "العربية"], ["zh", "中文"], ["hi", "हिन्दी"], ["de", "Deutsch"], ["rw", "Kinyarwanda"]].map(function (l) { var cur = ""; try { cur = (JSON.parse(lsGet("duka-prefs") || "{}") || {}).lang || "en"; } catch (e) {} return '<option value="' + l[0] + '"' + (l[0] === cur ? " selected" : "") + '>' + l[1] + '</option>'; }).join("") + '</select></details>' +
      '<div class="tzm-card"><button class="tzm-btn full" data-b="go" data-v="home">🏪 ' + tr("Back to all businesses") + '</button><button class="tzm-btn full" data-b="start" style="margin-top:8px">↩️ ' + tr("Back to the first screen (buyer, worker or owner)") + '</button></div>' +
      '<div class="tzm-card"><b>' + tr("Do you own or work in a business?") + '</b><p class="tzm-muted" style="margin:2px 0 10px">' + tr("Open Tanza for your business to sell, manage stock and answer orders.") + '</p><button class="tzm-btn full" data-b="seller">🏪 ' + tr("Open Tanza for my business") + '</button></div></div>';
    return h + nav();
  }

  /* ----- events ----- */
  function onClick(e) {
    var t = e.target.closest("[data-b]"); if (!t || !B.el.contains(t)) return;
    var a = t.getAttribute("data-b"), v = t.getAttribute("data-v");
    if (a === "sendf") return;
    if (a === "vrec") return buyerVoice();
    if (a === "back") return back();
    if (a === "go") { if (v === "cart" && B.view !== "cart") { Object.keys(B.cart).forEach(function (p) { if (!shopCache[p] && !(B.shop && B.shop.id === p)) fs.doc("market/" + p).get().then(function (s) { if (s.exists) { shopCache[p] = s.data(); render(); } }).catch(function () {}); }); } if (["home", "orders", "chats", "me"].indexOf(v) >= 0) B.hist = []; return go(v); }
    if (a === "menu") { B.hist = []; return go("me"); }
    if (a === "first") { if (!confirm(tr("Go back to the first screen to choose: buyer, worker or business owner?"))) return; lsSet("tz-buyer", null); location.href = location.pathname; return; }
    if (a === "open") { B.hist.push(B.view); B.view = "shop"; return openShop(v, t.getAttribute("data-q") || ""); }
    if (a === "code") { var c = cleanPub((B.el.querySelector("[data-bcode]") || {}).value); if (c.length < 6) { B.el.querySelector("#tzm-cerr").textContent = tr("Type the full customer code."); return; } B.hist.push(B.view); B.view = "shop"; return openShop(c); }
    if (a === "cat") { B.cat = v; return render(); }
    if (a === "inc" || a === "dec") {
      var pub = t.getAttribute("data-p") || B.pub, c2 = cartOf(pub), base = String(v).split("|")[0], isPk = /\|pk$/.test(v), it = B.items.filter(function (x) { return x.id === base; })[0];
      if (a === "inc") {
        if (!c2[v]) { if (!it) return; c2[v] = isPk && it.pk ? { name: it.name + " (" + it.pk.u + " " + it.pk.n + ")", price: it.pk.price, q: 0, pid: base, pk: it.pk.n, pu: it.pk.u } : { name: it.name + (it.kind === "rent" ? " (" + tr("rent per day") + ")" : ""), price: it.price, q: 0 }; if (it.kind === "rent") c2[v].rent = 1; }
        c2[v].q += 1;
        if (it && it.kind === "rent") { if (c2[v].q === 1) toast(tr("For rent: use + and − to choose how many days.")); }
        else if (it && it.st !== "svc" && it.kind !== "rent" && it.qty != null && it.qty > 0) { var units = 0; Object.keys(c2).forEach(function (k) { if (k.split("|")[0] === base) units += c2[k].q * (c2[k].pk || 1); }); if (units > it.qty) toast(tf("Only {0} left", it.qty)); }
      }
      else if (c2[v]) { c2[v].q -= 1; if (c2[v].q <= 0) delete c2[v]; }
      if (B.shop && B.shop.id === pub) shopCache[pub] = B.shop;
      saveCart(); return render();
    }
    if (a === "cartp") { B.pub = v; return render(); }
    if (a === "place") return placeOrder(v);
    if (a === "order") { var p2 = v.split("/"); B.opub = p2[0]; B.oid = p2[1]; return go("order"); }
    if (a === "chat") return openChat(v);
    if (a === "ipaid") {
      var ref = window.prompt ? null : null;
      var k = B.opub + "/" + B.oid; showPaid(k); return;
    }
    if (a === "cancel") { if (!confirm(tr("Cancel this order?"))) return; updateOrder(B.opub, B.oid, { status: "cancelled", cancelBy: "b" }).catch(function () { toast(tr("Not saved. Check the internet and try again.")); }); return; }
    if (a === "myloc") { var lb = B.el.querySelector("#tzm-loc"); if (lb) lb.innerHTML = '<p class="tzm-muted">📍 ' + tr("Finding your location…") + '</p>'; myLoc().then(function (l) { B.loc = l; var pr = B.prof || {}; pr.loc = l; B.prof = pr; var x = B.el.querySelector("#tzm-loc"); if (x) x.innerHTML = locBox(curShop()); if (B.view === "me") saveProf({ loc: l }); }, function () { var x = B.el.querySelector("#tzm-loc"); if (x) x.innerHTML = locBox(curShop()) + '<p class="tzm-err">' + tr("Could not get your location. Turn on location for Tanza, then try again.") + '</p>'; }); return; }
    if (a === "locx") { B.loc = null; if (B.prof) B.prof.loc = null; if (B.view === "me") saveProf({ loc: null }); var x2 = B.el.querySelector("#tzm-loc"); if (x2) x2.innerHTML = locBox(curShop()); return; }
    if (a === "pickmap") return pickMap();
    if (a === "locpicx") { B.locPic = ""; var x3 = B.el.querySelector("#tzm-loc"); if (x3) x3.innerHTML = locBox(curShop()); return; }
    if (a === "mepicx") { saveProf({ pic: "" }); render(); return; }
    if (a === "start") { if (!confirm(tr("Go back to the first screen to choose: buyer, worker or business owner?"))) return; lsSet("tz-buyer", null); location.href = location.pathname; return; }
    if (a === "saveme") { var g = function (k2) { var el = B.el.querySelector('[data-f="' + k2 + '"]'); return el ? el.value.trim() : ""; }; if (!g("name")) { toast(tr("Type your name.")); return; } if (g("phone") && cleanPhone(g("phone")).replace(/\D/g, "").length < 9) { toast(tr("Type a phone number the business can call.")); return; } saveProf({ name: g("name"), phone: g("phone"), addr: g("addr"), loc: myPlace() }); toast(tr("Saved")); return; }
    if (a === "seller") { lsSet("tz-buyer", null); location.href = location.pathname; return; }
    if (a === "paidok") { var k3 = t.getAttribute("data-k").split("/"), how = (B.el.querySelector("[data-pm]") || {}).value || "", rf = ((B.el.querySelector("[data-pref]") || {}).value || "").trim(); updateOrder(k3[0], k3[1], { bpaid: { method: how, ref: rf, at: Date.now() } }).then(function () { toast(tr("Sent. The business will confirm your payment.")); }).catch(function () { toast(tr("Not saved. Check the internet and try again.")); }); var m = B.el.querySelector(".tzm-pay"); if (m) m.remove(); return; }
    if (a === "paidx") { var m2 = B.el.querySelector(".tzm-pay"); if (m2) m2.remove(); return; }
  }
  function payBox(pays, name) {
    pays = (pays || []).filter(function (x) { return x && x.v; });
    if (!pays.length) return "";
    var L = { mobile: ["📱", "Mobile money"], merchant: ["🏪", "Merchant (Lipa) number"], bank: ["🏦", "Bank"] };
    return '<div class="tzm-pays"><b style="font-size:14px">💳 ' + tr("How to pay") + '</b>' + pays.map(function (x) { var l = L[x.k] || ["💳", x.k]; return '<div class="tzm-line"><span class="tzm-grow">' + l[0] + ' ' + tr(l[1]) + '</span><b data-nt style="user-select:all">' + esc(x.v) + '</b></div>'; }).join("") + (name ? '<div class="tzm-muted">' + tr("Name") + ': ' + esc(name) + '</div>' : "") + '</div>';
  }
  function showPaid(k) {
    var d = document.createElement("div"); d.className = "tzm-pay"; d.style.cssText = "position:fixed;inset:0;background:rgba(10,20,40,.5);z-index:99995;display:flex;align-items:flex-end;justify-content:center";
    d.innerHTML = '<div class="tzm-card" style="width:100%;max-width:480px;border-radius:18px 18px 0 0;margin:0;padding:18px"><b style="font-size:16px">' + tr("I have paid") + '</b><label class="tzm-lbl">' + tr("How did you pay?") + '</label><select data-pm><option>' + tr("Mobile money") + '</option><option>' + tr("Merchant (Lipa) number") + '</option><option>' + tr("Bank") + '</option><option>' + tr("Cash") + '</option></select><label class="tzm-lbl">' + tr("Payment code from the SMS (optional)") + '</label><input data-pref autocomplete="off"><button class="tzm-btn go full" data-b="paidok" data-k="' + esc(k) + '">' + tr("Send to the business") + '</button><button class="tzm-btn full" data-b="paidx">' + tr("Cancel") + '</button></div>';
    B.el.appendChild(d);
  }
  function onInput(e) {
    var t = e.target;
    if (t.hasAttribute("data-msg")) { if (B.chats[B.chatPub] && t.value.trim()) sendTyping(B.chatPub, uid(), "b"); return; }
    if (t.hasAttribute("data-bq")) { B.q = t.value; render(); return; }
    if (t.hasAttribute("data-iq")) { B.iq = t.value; var pos = t.selectionStart; render(); var n = B.el.querySelector("[data-iq]"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } return; }
    if (t.name === "tzm-how") { B.how = t.value === "del" ? "del" : "pick"; return; }
  }
  function onChange(e) {
    var t = e.target;
    if (t.hasAttribute("data-locpic") && t.files && t.files[0]) { shrink(t.files[0], 900, 0.6).then(function (u) { B.locPic = u; var x = B.el.querySelector("#tzm-loc"); if (x) x.innerHTML = locBox(curShop()); }, function () { toast(tr("Could not use this picture. Try another one.")); }); return; }
    if (t.hasAttribute("data-mepic") && t.files && t.files[0]) { shrink(t.files[0], 240, 0.75).then(function (u) { saveProf({ pic: u }); render(); toast(tr("Profile picture saved")); }, function () { toast(tr("Could not use this picture. Try another one.")); }); return; }
    if (t.hasAttribute("data-blang")) { try { var p = JSON.parse(lsGet("duka-prefs") || "{}") || {}; p.lang = t.value; lsSet("duka-prefs", JSON.stringify(p)); } catch (er) {} location.reload(); }
    if (t.name === "tzm-how") B.how = t.value === "del" ? "del" : "pick";
  }

  /* phone Back button: go back one screen in the buyer app. Returns true when it did something. */
  window.__tzmBack = function () {
    if (!B.el || !document.body.contains(B.el)) return false;
    var pay = B.el.querySelector(".tzm-pay"); if (pay) { pay.remove(); return true; }
    if (B.view !== "home") { back(); return true; }
    return false;
  };
  /* what the background check looks at for a buyer: recent orders and the businesses they chat with */
  window.__tzmBg = function () { var pr = B.prof || {}; return { o: (pr.orders || []).slice(0, 8).map(function (x) { return { p: x.pub, o: x.oid }; }), s: (pr.shops || []).slice(0, 8).map(function (m) { return m.pub; }) }; };
  window.__tzBuyer = function (pubLink) {
    if (B.el) return;
    lsSet("tz-buyer", "1");
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    B.el = document.createElement("div"); B.el.className = "tzm"; document.body.appendChild(B.el); B.el.setAttribute("data-tzr", "buyer");
    TzReply.on("buyer", function (rp) { B.rp = Object.assign({ pub: B.chatPub }, rp); var i = B.el.querySelector("[data-msg]"); TzReply.show(i, rp, tr("Cancel")); if (i) i.focus(); }, function () { B.rp = null; });
    try { B.prof = JSON.parse(lsGet("tzm-prof") || "null"); } catch (e) {}
    loadCart(); render();
    B.el.addEventListener("click", onClick);
    B.el.addEventListener("input", onInput);
    B.el.addEventListener("change", onChange);
    B.el.addEventListener("submit", function (e) { e.preventDefault(); if (e.target.matches("[data-b=sendf]")) sendBuyerMsg(); });
    window.addEventListener("popstate", function () { if (B.view !== "home") { back(); try { history.pushState({ tzm: 1 }, ""); } catch (e) {} } });
    try { history.pushState({ tzm: 1 }, ""); } catch (e) {}
    FB.authReady.then(function () {
      return fs.doc(profKey()).get().then(function (s) { if (s.exists) { B.prof = Object.assign({}, B.prof || {}, s.data()); lsSet("tzm-prof", JSON.stringify(B.prof)); } }).catch(function () {});
    }).then(function () {
      ((B.prof && B.prof.orders) || []).slice(0, 25).forEach(function (o) { watchOrder(o.pub, o.oid); });
      ((B.prof && B.prof.shops) || []).slice(0, 15).forEach(function (m) { listenChat(m.pub); });
      loadListed();
      if (pubLink) { B.hist = ["home"]; B.view = "shop"; openShop(pubLink); } else render();
      try { if (window.__spAlertsSetup) window.__spAlertsSetup(false); } catch (e) {}
      try { if (window.__tzPushTok) window.__tzPushTok(function (t) { if (lsGet("tzm-push") === uid() + t) return; fs.doc(profKey()).set({ push: FV.arrayUnion(t) }, { merge: true }).then(function () { lsSet("tzm-push", uid() + t); }).catch(function () {}); }); } catch (e) {}
    });
  };
})();
