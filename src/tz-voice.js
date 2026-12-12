/* Tanza voice notes for the customer chat and the help chat.
   One recording at a time. The sound is kept small (about 3 KB a second) and is saved inside the message itself.
   TzVoice.start(opts)  starts recording. opts: {max: seconds, tr: translate, onTick(sec), onAuto()}
   TzVoice.stop(send)   ends it. Resolves {d: data URL, t: type, dur: seconds} when send is true, else null.
   TzVoice.bar(host, tr, done)  shows the "Recording 0:12  Cancel  Send" strip inside host.
   TzVoice.html(v, tr)  the player for a message's voice note v = {d, t, dur}. */
(function () {
  if (window.TzVoice) return;
  var R = null, store = {}, nk = 0, playing = null;
  function T(tr, s) { try { return tr ? tr(s) : s; } catch (e) { return s; } }
  function mm(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function type() {
    var t = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
    for (var i = 0; i < t.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t[i])) return t[i];
    return "";
  }
  function css() {
    if (document.getElementById("tzv-css")) return;
    var st = document.createElement("style"); st.id = "tzv-css";
    st.textContent = ".tzv{display:flex;align-items:center;gap:8px;min-width:170px;max-width:240px;padding:2px 0 4px}" +
      ".tzv-p{flex:none;width:34px;height:34px;border-radius:50%;border:0;background:#1F4FD8;color:#fff;font-size:14px;line-height:34px;text-align:center;cursor:pointer;padding:0}" +
      ".tzv-p.on{background:#B42318}.tzv-tr{flex:1;height:5px;border-radius:5px;background:rgba(127,127,127,.3);overflow:hidden}.tzv-f{display:block;height:100%;width:0;background:currentColor;opacity:.75}" +
      ".tzv-t{font-size:12px;opacity:.8}.tzv-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;margin:6px 0;border-radius:12px;background:#FDECEC;color:#7A1A12;font-size:14px}" +
      ".tzv-bar .g{flex:1}.tzv-dot{width:10px;height:10px;border-radius:50%;background:#D92D20;animation:tzvb 1s infinite}@keyframes tzvb{50%{opacity:.25}}" +
      ".tzv-bar button{border:0;border-radius:10px;padding:7px 12px;font:inherit;font-weight:600;cursor:pointer;background:#fff;color:#14203a}.tzv-bar button.go{background:#1F4FD8;color:#fff}" +
      ".tzv-mic{flex:none}";
    document.head.appendChild(st);
  }
  async function start(o) {
    o = o || {};
    if (R) return false;
    if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error(T(o.tr, "Voice notes don't work on this device."));
    var st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { throw new Error(T(o.tr, "Allow the microphone to record voice notes.")); }
    var tp = type(), mr;
    try { mr = new MediaRecorder(st, tp ? { mimeType: tp, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }); } catch (e) { mr = new MediaRecorder(st); }
    var max = o.max || 60;
    R = { mr: mr, st: st, parts: [], t0: Date.now(), o: o };
    mr.ondataavailable = function (e) { if (e.data && e.data.size && R) R.parts.push(e.data); };
    mr.start(1000);
    R.timer = setInterval(function () {
      if (!R) return; var s = Math.floor((Date.now() - R.t0) / 1000);
      document.querySelectorAll(".tzv-bar [data-tzvt]").forEach(function (e) { e.textContent = mm(s); });
      if (o.onTick) try { o.onTick(s); } catch (e) {}
      if (s >= max && o.onAuto) { try { o.onAuto(); } catch (e) {} }
    }, 250);
    return true;
  }
  function stop(send) {
    var X = R; if (!X) return Promise.resolve(null); R = null; done = null; clearInterval(X.timer);
    document.querySelectorAll(".tzv-bar").forEach(function (b) { b.remove(); });
    var dur = Math.round((Date.now() - X.t0) / 1000);
    return new Promise(function (res, rej) {
      X.mr.onstop = function () {
        X.st.getTracks().forEach(function (t) { t.stop(); });
        if (!send || dur < 1) return res(null);
        var blob = new Blob(X.parts, { type: (X.mr.mimeType || "audio/webm").split(";")[0] });
        if (blob.size > 600 * 1024) return rej(new Error(T(X.o.tr, "The voice note is too long. Keep it under 1 minute.")));
        var rd = new FileReader();
        rd.onload = function () { res({ d: rd.result, t: blob.type, dur: dur }); };
        rd.onerror = function () { rej(new Error(T(X.o.tr, "The voice note was not sent. Try again."))); };
        rd.readAsDataURL(blob);
      };
      try { X.mr.stop(); } catch (e) { X.st.getTracks().forEach(function (t) { t.stop(); }); res(null); }
    });
  }
  var done = null;
  function barHTML(tr) {
    css(); if (!R) return "";
    var s = Math.floor((Date.now() - R.t0) / 1000);
    return '<div class="tzv-bar"><span class="tzv-dot"></span><b>' + T(tr, "Recording") + '</b> <span data-tzvt>' + mm(s) + '</span><span class="g"></span><button type="button" data-tzvb="0">' + T(tr, "Cancel") + '</button><button type="button" class="go" data-tzvb="1">' + T(tr, "Send") + '</button></div>';
  }
  /* host: the element the strip goes above; fin(send) is called when Cancel or Send is tapped */
  function bar(host, tr, fin) {
    if (fin) done = fin;
    if (!host || !host.parentNode || !R) return null;
    var w = document.createElement("div"); w.innerHTML = barHTML(tr); var b = w.firstChild;
    host.parentNode.insertBefore(b, host);
    return b;
  }
  document.addEventListener("click", function (e) {
    var x = e.target.closest && e.target.closest("[data-tzvb]"); if (!x) return;
    e.preventDefault(); e.stopPropagation();
    var f = done; done = null; if (f) f(x.getAttribute("data-tzvb") === "1"); else stop(false);
  }, true);
  function html(v, tr, key) {
    css(); if (!v || !v.d || !/^data:audio\//.test(v.d)) return "";
    var k = key ? "m" + String(key).replace(/[^A-Za-z0-9_-]/g, "") : "v" + (++nk); store[k] = v;
    var on = playing && playing.k === k;
    return '<div class="tzv"><button type="button" class="tzv-p' + (on ? " on" : "") + '" data-tzv="' + k + '" data-dur="' + (+v.dur || 0) + '" aria-label="' + T(tr, "Play") + '">' + (on ? "❚❚" : "▶") + '</button><span class="tzv-tr"><span class="tzv-f"></span></span><span class="tzv-t">' + mm(v.dur) + '</span></div>';
  }
  function paint(k, on, w) { document.querySelectorAll('[data-tzv="' + k + '"]').forEach(function (btn) { btn.classList.toggle("on", on); btn.textContent = on ? "❚❚" : "▶"; var f = btn.parentNode && btn.parentNode.querySelector(".tzv-f"); if (f && w != null) f.style.width = w; }); }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-tzv]"); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    var k = b.getAttribute("data-tzv"), v = store[k]; if (!v) return;
    if (playing && playing.k === k) { playing.a.pause(); paint(k, false, "0"); playing = null; return; }
    if (playing) { playing.a.pause(); paint(playing.k, false, "0"); playing = null; }
    var a = new Audio(v.d), d0 = +v.dur || 0; playing = { a: a, k: k };
    paint(k, true, "0");
    a.onended = function () { paint(k, false, "0"); if (playing && playing.a === a) playing = null; };
    a.ontimeupdate = function () { var du = (a.duration && isFinite(a.duration)) ? a.duration : d0; if (du && playing && playing.a === a) paint(k, true, Math.min(100, 100 * a.currentTime / du) + "%"); };
    a.play().catch(function () { paint(k, false, "0"); playing = null; });
  }, true);
  window.TzVoice = { start: start, stop: stop, bar: bar, barHTML: barHTML, onDone: function (f) { done = f; }, html: html, busy: function () { return !!R; }, css: css };
})();
