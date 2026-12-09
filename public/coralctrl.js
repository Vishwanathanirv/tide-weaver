/*
 * coralctrl shell: the opening, the feedback button, full-screen, and anonymous play counts.
 * Loaded before the game. Nothing here touches the game's code. No cookies, no names, no IP addresses are kept.
 */
(function () {
  "use strict";
  var G = document.documentElement.getAttribute("data-game") || "driftlight";
  var API = "https://coralctrl-stats.coralctrl.workers.dev";
  var THEME = G === "wind" ? { bg: "#1a0f0c", fg: "#ffe2c8", coral: "#ff8a5c", glow: "rgba(255,138,92,0.35)" } : { bg: "#0b0f14", fg: "#f3ecdc", coral: "#ff6f61", glow: "rgba(255,111,97,0.35)" };
  var sid = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
  var params = new URLSearchParams(location.search);
  // Cloudflare Web Analytics: add each site's token here once it is created in the dashboard.
  var CF = { driftlight: "06c3438401fa47faabb136dbc2920458", wind: "ce9eaa2e3e9f4090a98b0b84ea35bd29" };
  if (CF[G] && !(navigator.doNotTrack === "1")) {
    var cfs = document.createElement("script");
    cfs.defer = true;
    cfs.src = "https://static.cloudflareinsights.com/beacon.min.js";
    cfs.setAttribute("data-cf-beacon", JSON.stringify({ token: CF[G] }));
    document.head.appendChild(cfs);
  }

  var css = document.createElement("style");
  css.textContent =
    "#cc-splash{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:" + THEME.bg + ";color:" + THEME.fg + ";transition:opacity .7s ease;cursor:pointer}" +
    "#cc-splash.out{opacity:0;pointer-events:none}" +
    "#cc-splash .box{display:grid;justify-items:center;gap:22px;transform:translateY(-2vh)}" +
    "#cc-splash svg{width:min(34vw,150px);height:auto;overflow:visible;filter:drop-shadow(0 0 22px " + THEME.glow + ")}" +
    "#cc-splash path{fill:none;stroke:" + THEME.coral + ";stroke-width:3.2;stroke-linecap:round;stroke-dasharray:140;stroke-dashoffset:140;animation:ccdraw 1.4s cubic-bezier(.3,.7,.2,1) forwards}" +
    "#cc-splash path:nth-child(2){animation-delay:.12s}#cc-splash path:nth-child(3){animation-delay:.24s}#cc-splash path:nth-child(4){animation-delay:.36s}#cc-splash path:nth-child(5){animation-delay:.48s}" +
    "#cc-splash .w{font:800 clamp(22px,5.4vw,40px)/1 system-ui,'Segoe UI',sans-serif;letter-spacing:.42em;text-indent:.42em;text-transform:lowercase;opacity:0;animation:ccfade 1s .55s ease forwards}" +
    "#cc-splash .t{font:600 11px/1 system-ui,'Segoe UI',sans-serif;letter-spacing:.38em;text-indent:.38em;text-transform:uppercase;opacity:0;color:" + THEME.coral + ";animation:ccfade 1s 1s ease forwards}" +
    "@keyframes ccdraw{to{stroke-dashoffset:0}}@keyframes ccfade{to{opacity:.95}}" +
    "#cc-dock{position:fixed;left:8px;top:calc(50% - 21px);z-index:9000;display:grid;gap:8px}" +
    "#cc-dock #cc-fs{position:fixed;right:max(14px,env(safe-area-inset-right));top:max(14px,env(safe-area-inset-top));opacity:.8}" +
    "html[data-game=wind] #cc-dock #cc-fs{width:44px;height:44px;border-color:rgba(255,226,200,.28);background:rgba(26,15,12,.55);backdrop-filter:blur(10px)}html[data-game=wind] .controls{right:max(66px,calc(env(safe-area-inset-right) + 52px))!important}" +
    "html[data-game=driftlight] .tools{right:60px!important}@media (max-width:700px),(pointer:coarse){html[data-game=driftlight] #cc-dock #cc-fs{right:10px;top:10px;width:40px;height:40px}html[data-game=driftlight] .tools{right:58px!important}}" +
    "#cc-dock button{width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(255,255,255,.4);background:rgba(255,255,255,.07);color:rgba(255,255,255,.9);padding:0;display:grid;place-items:center;cursor:pointer;opacity:.55;transition:opacity .2s;-webkit-tap-highlight-color:transparent}" +
    "#cc-dock button:hover,#cc-dock button:active,#cc-dock button:focus-visible{opacity:1}#cc-dock svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    "#cc-fb{position:fixed;inset:0;z-index:99998;display:none;place-items:center;background:rgba(5,8,14,.72);padding:16px}#cc-fb.on{display:grid}" +
    "#cc-fb .card{width:min(460px,100%);background:#10161e;color:#f3ecdc;border:1px solid #27303c;border-radius:10px;padding:20px;font:15px/1.5 system-ui,'Segoe UI',sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)}" +
    "#cc-fb h3{margin:0 0 4px;font:800 13px/1 system-ui;letter-spacing:.26em;text-transform:uppercase}#cc-fb p{margin:0 0 12px;color:#aeb6c2;font-size:13px}" +
    "#cc-fb .chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}#cc-fb .chips button{border:1px solid #394555;background:transparent;color:#cfd6e0;border-radius:16px;padding:6px 12px;font:600 12px system-ui;cursor:pointer}" +
    "#cc-fb .chips button.on{background:" + THEME.coral + ";border-color:" + THEME.coral + ";color:#1a0c0a}" +
    "#cc-fb textarea{width:100%;height:110px;resize:vertical;background:#0b0f14;color:#f3ecdc;border:1px solid #394555;border-radius:8px;padding:10px;font:15px/1.4 system-ui;box-sizing:border-box;-webkit-user-select:text;user-select:text}" +
    "#cc-fb .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;align-items:center}#cc-fb .msg{margin-right:auto;font-size:13px;color:#8affc8}" +
    "#cc-fb .go,#cc-fb .no{border-radius:20px;padding:9px 18px;font:700 12px system-ui;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;border:1px solid #394555;background:transparent;color:#f3ecdc}#cc-fb .go{background:" + THEME.coral + ";border-color:" + THEME.coral + ";color:#1a0c0a}";
  document.head.appendChild(css);

  // ---- the opening
  var splash = document.createElement("div");
  splash.id = "cc-splash";
  splash.innerHTML =
    '<div class="box"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 112 C60 80 60 60 60 30"/><path d="M60 88 C44 80 34 66 30 44"/><path d="M60 70 C78 62 88 50 92 30"/><path d="M60 52 C52 46 48 38 46 24"/><path d="M60 40 C68 34 72 26 74 14"/></svg><div class="w">coralctrl</div><div class="t">a coralctrl game</div></div>';
  var closed = false;
  function closeSplash() {
    if (closed) return;
    closed = true;
    splash.classList.add("out");
    setTimeout(function () {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
    }, 800);
  }
  if (params.has("nosplash")) closed = true;
  else {
    document.body ? document.body.appendChild(splash) : document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(splash); });
    setTimeout(closeSplash, 900);
    splash.addEventListener("pointerdown", closeSplash);
    window.addEventListener("keydown", function k(e) { if (!closed) { closeSplash(); e.stopImmediatePropagation(); } window.removeEventListener("keydown", k, true); }, true);
  }

  // ---- dock: feedback and full screen
  var dock = document.createElement("div");
  dock.id = "cc-dock";
  dock.innerHTML =
    '<button id="cc-fbb" aria-label="Send feedback" title="Feedback"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg></button><button id="cc-fs" aria-label="Full screen" title="Full screen"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
  var fb = document.createElement("div");
  fb.id = "cc-fb";
  fb.innerHTML =
    '<div class="card" role="dialog" aria-label="Feedback"><h3>Tell us</h3><p>What should change? What should we add? Please do not include personal details.</p><div class="chips"><button data-k="change" class="on">Change</button><button data-k="add">Add</button><button data-k="bug">Bug</button><button data-k="love">Love</button></div><textarea maxlength="900" placeholder="Your idea, in your words"></textarea><div class="row"><span class="msg"></span><button class="no">Close</button><button class="go">Send</button></div></div>';
  function mount() {
    document.body.appendChild(dock);
    document.body.appendChild(fb);
  }
  document.body ? mount() : document.addEventListener("DOMContentLoaded", mount);

  var kind = "change";
  var ta, msg;
  function open() {
    ta = ta || fb.querySelector("textarea");
    msg = msg || fb.querySelector(".msg");
    msg.textContent = "";
    fb.classList.add("on");
    setTimeout(function () { ta.focus(); }, 30);
  }
  function close() { fb.classList.remove("on"); }
  dock.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.id === "cc-fbb") open();
    if (b.id === "cc-fs") toggleFull();
  });
  fb.addEventListener("click", function (e) {
    if (e.target === fb) close();
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) {
      kind = b.dataset.k;
      [].forEach.call(fb.querySelectorAll(".chips button"), function (x) { x.classList.toggle("on", x === b); });
    } else if (b.classList.contains("no")) close();
    else if (b.classList.contains("go")) send();
  });
  // Keys typed in the box must not steer the game.
  ["keydown", "keyup"].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (fb.classList.contains("on")) {
        if (e.key === "Escape" && t === "keydown") close();
        e.stopImmediatePropagation();
      }
    }, true);
  });
  function send() {
    var text = ta.value.trim();
    if (text.length < 3) { msg.style.color = "#ffb4a8"; msg.textContent = "Write a little more."; return; }
    msg.style.color = "#8affc8";
    msg.textContent = "Sending...";
    fetch(API + "/f", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ g: G, s: sid, kind: kind, text: text }), keepalive: true })
      .then(function (r) {
        if (!r.ok) throw new Error("x");
        msg.textContent = "Thank you. It was sent.";
        ta.value = "";
        setTimeout(close, 1400);
      })
      .catch(function () { msg.style.color = "#ffb4a8"; msg.textContent = "Could not send. Try again later."; });
  }

  // ---- full screen: a tap on a phone starts the big picture, landscape if the device allows it
  var noteEl = null, noteT = 0;
  function note(t) {
    if (!noteEl) { noteEl = document.createElement("div"); noteEl.style.cssText = "position:fixed;right:14px;top:66px;z-index:9001;max-width:240px;padding:10px 14px;border-radius:12px;background:rgba(10,10,14,.86);color:#f3ecdc;font:13px/1.4 system-ui,sans-serif;pointer-events:none;transition:opacity .4s;opacity:0"; document.body.appendChild(noteEl); }
    noteEl.textContent = t; noteEl.style.opacity = "1"; clearTimeout(noteT); noteT = setTimeout(function () { noteEl.style.opacity = "0"; }, 3200);
  }
  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFull() {
    if (!canFull) { note("For full screen: Share, then Add to Home Screen"); return; }
    try {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else enterFull();
    } catch (e) { /* not allowed */ }
  }
  function enterFull() {
    var el = document.documentElement;
    var f = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!f) return;
    try {
      var p = f.call(el);
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* not allowed */ }
  }
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* not supported */ }
  // In-app browsers report the new size late after a turn: ask the game to measure again.
  function remeasure() { [60, 250, 600, 1200].forEach(function (d) { setTimeout(function () { window.dispatchEvent(new Event("resize")); }, d); }); }
  window.addEventListener("orientationchange", remeasure);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener("change", remeasure);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", function () { window.dispatchEvent(new Event("resize")); });
  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  if (coarse) {
    var once = function () { window.removeEventListener("pointerup", once, true); if (!isFull()) enterFull(); };
    window.addEventListener("pointerup", once, true);
  }
  var FS_IN = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', FS_OUT = '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  function fsIcon() { var b = dock.querySelector("#cc-fs"); if (b) { b.innerHTML = isFull() ? FS_OUT : FS_IN; b.title = isFull() ? "Exit full screen" : "Full screen"; } }
  document.addEventListener("fullscreenchange", fsIcon); document.addEventListener("webkitfullscreenchange", fsIcon);
  var canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

  // ---- anonymous play counts: one start per visit, then active seconds
  var dnt = navigator.doNotTrack === "1" || window.doNotTrack === "1";
  var started = false, active = 0, lastAct = 0;
  function post(t, extra) {
    if (dnt || location.hostname === "127.0.0.1" || location.hostname === "localhost") return;
    var body = JSON.stringify(Object.assign({ g: G, s: sid, t: t }, extra || {}));
    try {
      fetch(API + "/e", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* offline */ }
  }
  function touch() {
    lastAct = Date.now();
    if (!started) { started = true; post("start"); }
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (t) { window.addEventListener(t, touch, { passive: true, capture: true }); });
  setInterval(function () {
    if (document.hidden || !started) return;
    if (Date.now() - lastAct < 45000) active += 1;
  }, 1000);
  setInterval(function () {
    if (!started || active < 1) return;
    var sec = Math.min(40, active);
    active = 0;
    post("beat", { sec: sec });
  }, 30000);
  window.addEventListener("pagehide", function () {
    if (started && active >= 3) post("beat", { sec: Math.min(40, active) });
  });
})();

/*
 * Calm: a warm breathing light and a soft hum that sit on top of the game. Nothing in the game is removed.
 * Always on. The hum follows the game's own mute.
 */
(function () {
  "use strict";
  var on = true;
  var muted = false;
  var states = [];
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- sound: every context the game opens gets a soft top end and a slow hum underneath
  var AC = window.AudioContext || window.webkitAudioContext;
  function descriptor(proto, name) {
    while (proto) { var d = Object.getOwnPropertyDescriptor(proto, name); if (d) return d; proto = Object.getPrototypeOf(proto); }
    return null;
  }
  var CHORDS = [
    [73.42, 110, 146.83, 185, 220, 329.63],
    [98, 146.83, 196, 246.94, 293.66, 392],
    [87.31, 130.81, 174.61, 220, 261.63, 349.23],
    [73.42, 110, 146.83, 164.81, 220, 293.66]
  ];
  function level() { return on && !muted ? 1 : 0; }
  function apply() {
    states.forEach(function (s) {
      var t = s.ctx.currentTime;
      s.lp.frequency.setTargetAtTime(on ? 5600 : 22000, t, 0.3);
      s.pad.gain.setTargetAtTime(level() * 0.9, t, 1.2);
    });
  }
  if (AC && !window.__ccCalmAudio) {
    window.__ccCalmAudio = true;
    var real = descriptor(AC.prototype, "destination").get;
    var Patched = function (opts) {
      var ctx = opts === undefined ? new AC() : new AC(opts);
      try {
        var inlet = ctx.createGain();
        var lp = ctx.createBiquadFilter();
        lp.type = "lowpass"; lp.frequency.value = on ? 5600 : 22000; lp.Q.value = 0.4;
        var dest = real.call(ctx);
        inlet.connect(lp); lp.connect(dest);
        Object.defineProperty(ctx, "destination", { get: function () { return inlet; }, configurable: true });
        // the hum: six sines, a low-pass, a ten second swell
        var pad = ctx.createGain(); pad.gain.value = 0;
        var swell = ctx.createGain(); swell.gain.value = 0.5;
        var warm = ctx.createBiquadFilter(); warm.type = "lowpass"; warm.frequency.value = 820; warm.Q.value = 0.3;
        var lfo = ctx.createOscillator(); lfo.frequency.value = 0.1;
        var depth = ctx.createGain(); depth.gain.value = 0.4;
        lfo.connect(depth); depth.connect(swell.gain); lfo.start();
        var oscs = CHORDS[0].map(function (f, i) {
          var o = ctx.createOscillator(); o.type = i % 3 === 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = (i - 2.5) * 3;
          var g = ctx.createGain(); g.gain.value = 0.014 * (i < 2 ? 1.4 : 0.9);
          o.connect(g); g.connect(warm); o.start();
          return o;
        });
        warm.connect(swell); swell.connect(pad); pad.connect(dest);
        var st = { ctx: ctx, lp: lp, pad: pad };
        states.push(st);
        var n = 0;
        var timer = setInterval(function () {
          if (ctx.state === "closed") { clearInterval(timer); return; }
          n = (n + 1) % CHORDS.length;
          oscs.forEach(function (o, i) { o.frequency.setTargetAtTime(CHORDS[n][i], ctx.currentTime, 4); });
        }, 22000);
        apply();
      } catch (e) { /* keep the game's own sound untouched */ }
      return ctx;
    };
    Patched.prototype = AC.prototype;
    // Browsers only start sound after a gesture: wake every context on the first touch or click.
    var wake = function () {
      states.forEach(function (s) { if (s.ctx.state === "suspended") s.ctx.resume(); });
    };
    ["pointerdown", "touchstart", "keydown"].forEach(function (n) { window.addEventListener(n, wake, { passive: true, capture: true }); });
    window.AudioContext = Patched;
    if (window.webkitAudioContext) window.webkitAudioContext = Patched;
  }

  // ---- light: a warm glow that rises and falls about six times a minute
  var css = document.createElement("style");
  css.textContent =
    "#cc-calm{position:fixed;inset:0;z-index:8000;pointer-events:none;opacity:0;transition:opacity 1.6s ease;" +
    "background:linear-gradient(rgba(255,230,204,.055),rgba(255,230,204,.055)),radial-gradient(ellipse 80% 60% at 50% 38%,rgba(255,206,150,.10),rgba(255,206,150,0) 70%),radial-gradient(ellipse 120% 100% at 50% 50%,rgba(0,0,0,0) 55%,rgba(24,10,8,.34) 100%);mix-blend-mode:normal}" +
    "#cc-calm.on{opacity:1}#cc-calm i{position:absolute;inset:0;will-change:opacity;background:radial-gradient(ellipse 70% 55% at 50% 42%,rgba(255,222,176,.07),rgba(255,222,176,0) 72%);animation:ccbreathe 10s ease-in-out infinite}" +
    "@keyframes ccbreathe{0%,100%{opacity:.15}45%{opacity:1}}" +
    "@media (prefers-reduced-motion:reduce){#cc-calm i{animation:none;opacity:.5}}" +
    "";
  document.head.appendChild(css);
  var veil = document.createElement("div");
  veil.id = "cc-calm"; veil.setAttribute("aria-hidden", "true"); veil.innerHTML = "<i></i>";
  function paint() { veil.classList.toggle("on", on); }
  function mount() {
    document.body.appendChild(veil);
    paint();
  }
  document.body ? mount() : document.addEventListener("DOMContentLoaded", mount);
  window.ccCalm = { get on() { return on; }, mute: function (m) { muted = !!m; apply(); } };
})();

/* Quiet: hides scores, combos, goals and counters so you can just ride. The game itself keeps running and saving. */
(function () {
  "use strict";
  var KEY = "cc-quiet";
  var on = false;
  try { on = localStorage.getItem(KEY) === "1"; } catch (e) { /* private mode */ }
  var css = document.createElement("style");
  css.textContent =
    "html[data-quiet] .hud .flow,html[data-quiet] .hud .mult,html[data-quiet] .hud .chain,html[data-quiet] .hud .best,html[data-quiet] .hud .ghostbar,html[data-quiet] .hud .goalbar,html[data-quiet] .hud .voyage," +
    "html[data-quiet] .coins,html[data-quiet] .combo,html[data-quiet] .quests,html[data-quiet] .gigs,html[data-quiet] .wanted,html[data-quiet] .obj{opacity:0!important;pointer-events:none!important;transition:opacity .8s ease}" +
    "#cc-dock #cc-qb.on{opacity:1;border-color:rgba(190,225,255,.85);color:#cfe8ff}";
  document.head.appendChild(css);
  var btn = document.createElement("button");
  btn.id = "cc-qb"; btn.setAttribute("aria-label", "Quiet screen"); btn.title = "Quiet: hide scores and counters";
  btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 12s3.6-6 9-6 9 6 9 6-3.6 6-9 6-9-6-9-6z"/><path d="M4 4l16 16"/></svg>';
  function paint() {
    if (on) document.documentElement.setAttribute("data-quiet", ""); else document.documentElement.removeAttribute("data-quiet");
    btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  btn.addEventListener("click", function () {
    on = !on;
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { /* ignore */ }
    paint();
  });
  function mount() {
    var dock = document.getElementById("cc-dock");
    if (dock) dock.insertBefore(btn, dock.firstChild);
    paint();
  }
  document.body ? mount() : document.addEventListener("DOMContentLoaded", mount);
})();
