/* Tanza background check. Android wakes this about every 15 minutes, even when the app is closed.
   It looks in Firestore for new orders, messages and calls since the last check, and rings the phone.
   The app gives it what it needs with the "sync" event (saved in CapacitorKV). */
function kvGet(k) { try { var r = CapacitorKV.get(k); return r && r.value != null ? r.value : ""; } catch (e) { return ""; } }
function kvSet(k, v) { try { CapacitorKV.set(k, String(v)); } catch (e) {} }

addEventListener("sync", function (resolve, reject, args) {
  try {
    if (args && args.c) kvSet("c", args.c);
    if (args && args.t) { var l = +kvGet("last") || 0; if (+args.t > l) kvSet("last", args.t); }
    resolve();
  } catch (e) { reject(e); }
});
addEventListener("off", function (resolve) { kvSet("c", ""); resolve(); });

function val(f) {
  if (!f) return null;
  if ("stringValue" in f) return f.stringValue;
  if ("integerValue" in f) return +f.integerValue;
  if ("doubleValue" in f) return f.doubleValue;
  if ("booleanValue" in f) return f.booleanValue;
  if ("timestampValue" in f) return Date.parse(f.timestampValue);
  if ("nullValue" in f) return null;
  if ("mapValue" in f) { var o = {}, m = f.mapValue.fields || {}; Object.keys(m).forEach(function (k) { o[k] = val(m[k]); }); return o; }
  if ("arrayValue" in f) return (f.arrayValue.values || []).map(val);
  return null;
}
function obj(doc) { var o = {}, m = (doc && doc.fields) || {}; Object.keys(m).forEach(function (k) { o[k] = val(m[k]); }); return o; }

addEventListener("check", async function (resolve, reject) {
  try {
    var raw = kvGet("c"); if (!raw) return resolve();
    var C = JSON.parse(raw), L = C.L || {}, since = +kvGet("last") || (Date.now() - 20 * 60000), now = Date.now();
    if (now - since > 2 * 86400000) since = now - 2 * 86400000;
    var tr = function (k, d) { return L[k] || d; };
    /* fresh sign-in token from the saved refresh token */
    var tk = await fetch("https://securetoken.googleapis.com/v1/token?key=" + C.k, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(C.rt) });
    if (!tk.ok) return resolve();
    var tj = await tk.json(); if (tj.refresh_token && tj.refresh_token !== C.rt) { C.rt = tj.refresh_token; kvSet("c", JSON.stringify(C)); }
    var H = { "Authorization": "Bearer " + tj.id_token, "Content-Type": "application/json" };
    var BASE = "https://firestore.googleapis.com/v1/projects/" + C.p + "/databases/(default)/documents/";
    async function query(parent, coll, field, op, value, limit) {
      var w = {}; w[typeof value === "number" ? "integerValue" : value instanceof Date ? "timestampValue" : "stringValue"] = value instanceof Date ? value.toISOString() : value;
      var r = await fetch(BASE + parent + ":runQuery", { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: field }, op: op, value: w } }, limit: limit || 20 } }) });
      if (!r.ok) return [];
      var j = await r.json(); return (j || []).filter(function (x) { return x.document; }).map(function (x) { var o = obj(x.document); o._id = x.document.name.split("/").pop(); return o; });
    }
    async function get(path) { var r = await fetch(BASE + path, { headers: H }); if (!r.ok) return null; return obj(await r.json()); }
    var out = [], iso = new Date(since).toISOString();
    function add(t, b) { out.push({ t: String(t || "Tanza").slice(0, 80), b: String(b || "").slice(0, 180) }); }

    if (C.buyer) {
      /* buyer: answers from businesses and order news */
      for (var i = 0; i < (C.bo && C.bo.o || []).length; i++) {
        var x = C.bo.o[i], o = await get("market/" + x.p + "/orders/" + x.o);
        if (o && +o.upd > since) add(o.shopName || "Tanza", tr("st_" + o.status, tr("Your order was updated", "Your order was updated")));
      }
      for (var j = 0; j < (C.bo && C.bo.s || []).length; j++) {
        var pub = C.bo.s[j], c = await get("market/" + pub + "/chats/" + C.buyer);
        if (c && c.lastFrom === "s" && c.at > iso) add((c.shopName || "Tanza"), c.last || tr("New message", "New message"));
      }
    } else if (C.T) {
      if (C.pub) {
        var ords = await query("market/" + C.pub, "orders", "upd", "GREATER_THAN", since, 20);
        ords.forEach(function (o) {
          if (o.status === "new" && Date.parse(o.at) > since) add("🛍️ " + tr("New order", "New order") + " · " + (o.bname || ""), (o.items || []).length + " · " + (o.cur || "") + " " + Math.round(o.total || 0));
          else if (o.bpaid && +o.bpaid.at > since && !o.paid) add("💳 " + (o.bname || ""), tr("Customer says they paid", "Customer says they paid"));
          else if (o.status === "cancelled" && o.cancelBy === "b") add("❌ " + (o.bname || ""), tr("The customer cancelled.", "The customer cancelled."));
        });
        var chats = await query("market/" + C.pub, "chats", "at", "GREATER_THAN", iso, 20);
        chats.forEach(function (c) { if (c.lastFrom === "b") add("💬 " + (c.bname || tr("Customer", "Customer")), c.last || ""); });
      }
      if (C.sid) {
        var team = await query("tenants/" + C.T + "/shops/" + C.sid, "chat", "at", "GREATER_THAN", iso, 30);
        team.forEach(function (m) { if (m.f === C.who) return; if (m.c && m.c !== "all" && String(m.c).split("~").indexOf(C.who) < 0) return; add("💬 " + (m.fn || ""), m.text || (m.img ? "📷" : m.stk ? "🙂" : "")); });
        var calls = await query("tenants/" + C.T + "/shops/" + C.sid, "calls", "at", "GREATER_THAN", iso, 10);
        calls.forEach(function (c) { if (c.to === C.who && c.from !== C.who) add("📞 " + (c.fn || ""), tr("Missed call", "Missed call")); });
        if (C.who === "owner") {
          var d = new Date(), day = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
          var lg = await get("tenants/" + C.T + "/shops/" + C.sid + "/log/" + day);
          if (lg) { var ev = Object.keys(lg).map(function (k) { return lg[k]; }).filter(function (e) { return e && e.who && e.at > iso; }); if (ev.length) { var e = ev[ev.length - 1]; add("🔔 " + (e.wn || ""), e.text + (ev.length > 1 ? " (+" + (ev.length - 1) + ")" : "")); } }
        }
      }
      if (C.who === "owner") {
        var sup = await query("tenants/" + C.T, "support", "at", "GREATER_THAN", new Date(since), 10);
        sup.forEach(function (m) { if (m.from === "dev") add("Tanza", m.text || tr("New message from Tanza", "New message from Tanza")); });
      }
    }
    kvSet("last", now);
    if (out.length) {
      var list = out.length > 4 ? out.slice(-3).concat([{ t: "Tanza", b: "+" + (out.length - 3) + " " + tr("more", "more") }]) : out;
      CapacitorNotifications.schedule(list.map(function (n, k) { return { id: (now % 100000) * 10 + k + 1, title: n.t, body: n.b, channelId: "tanza-sound", smallIcon: "ic_stat_tanza", autoCancel: true }; }));
    }
    resolve();
  } catch (err) { console.error("Tanza check: " + err); resolve(); }
});
