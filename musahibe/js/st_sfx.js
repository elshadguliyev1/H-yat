/* ScrollTide — zərif UI effektləri (window.STSfx). Faylsız: hər səs bir dəfə kodla hesablanıb AudioBuffer kimi saxlanır.
   API: play(name) → bool, enabled(), set(on), names, render(name) → Promise<AudioBuffer> (oflayn yoxlama).
   Standart SÖNÜK. Açar fx.js-in "Səs effektləri" düyməsi ilə ortaqdır (musahibe-sound), musiqidən (ambient) ayrıdır.
   Kontekst: window.Ambient.context()/ctx varsa o, yoxdursa ilk istifadəçi toxunuşundan sonra öz AudioContext-i. */
(function (W) {
  "use strict";
  if (W.STSfx) return;
  const KEY = "musahibe-sound", MAX = 4, TAU = Math.PI * 2;
  const AC = W.AudioContext || W.webkitAudioContext, OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext;

  // ── sintez alətləri (s: {d: Float32Array, sr, rnd}) ──
  const env = (t, a, tau) => t < 0 ? 0 : t < a ? .5 - .5 * Math.cos(Math.PI * t / a) : Math.exp(-(t - a) / tau);
  const bell = (u) => u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(Math.PI * u), 2);
  // süzülmüş küy: f sabit və ya funksiya (u: 0..1), amp(t) zərf
  function noise(s, at, dur, type, f, q, g, amp) {
    const sr = s.sr, i0 = Math.round(at * sr), n = Math.round(dur * sr);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2;
    for (let i = 0; i < n && i0 + i < s.d.length; i++) {
      if (!(i & 31)) {
        const w = TAU * (typeof f === "function" ? f(i / n) : f) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        if (type === "bp") { b0 = al; b1 = 0; b2 = -al; } else { b0 = b2 = (1 - c) / 2; b1 = 1 - c; }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
      }
      const x = s.rnd() * 2 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      s.d[i0 + i] += y * g * (amp ? amp(i / sr, i / n) : bell(i / n));
    }
  }
  // sinus: f0→f1 sürüşməsi, yumşaq hücum və eksponensial sönmə
  function tone(s, at, dur, f0, f1, g, a, tau) {
    const sr = s.sr, i0 = Math.round(at * sr), n = Math.round(dur * sr);
    let ph = 0;
    for (let i = 0; i < n && i0 + i < s.d.length; i++) {
      const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / (dur * .25));
      ph += TAU * f / sr;
      s.d[i0 + i] += Math.sin(ph) * g * env(t, a, tau) * Math.min(1, (n - i) / (sr * .01));
    }
  }
  const thud = (s, at, f, g, tau) => { tone(s, at, tau * 6, f * 1.6, f, g, .004, tau); noise(s, at, .05, "lp", 500, .7, g * .9, t => env(t, .003, .01)); };

  // ── səslər: [müddət (san), pik (xətti), minimum aralıq (ms), sintez] ──
  // Piklər ≤ 0.17: 4 səs üst-üstə düşsə də cəm -3 dBFS-dən aşağı qalır.
  const DEF = {
    folder: [.34, .14, 110, s => { // karton qovluq: açılış xışıltısı + yumşaq tappıltı
      noise(s, 0, .2, "bp", u => 700 + 1500 * u, .9, 1, (t, u) => bell(u) * (.7 + .3 * Math.sin(t * 190)));
      thud(s, .17, 150, .22, .022);
    }],
    paper: [.3, .11, 110, s => { // vərəq çevirmə
      noise(s, 0, .26, "bp", u => 2200 + 2600 * bell(u), .8, 1, (t, u) => bell(u) * (.6 + .4 * Math.abs(Math.sin(t * 95))));
      noise(s, .15, .12, "bp", 3600, 1.4, .5);
    }],
    drawer: [.55, .15, 250, s => { // taxta çəkməcə: sürüşmə + dayanacaq
      noise(s, 0, .38, "lp", u => 380 + 520 * u, 1.1, 1, (t, u) => bell(Math.pow(u, .8)) * (.75 + .25 * Math.sin(t * 240)));
      thud(s, .36, 105, .42, .03);
      tone(s, .362, .12, 620, 600, .04, .002, .02);
    }],
    door: [.75, .16, 400, s => { // cəftə + yumşaq hava axını
      tone(s, 0, .07, 1500, 1100, .12, .002, .01); tone(s, .07, .08, 1150, 850, .09, .002, .012);
      noise(s, .09, .55, "lp", u => 250 + 550 * bell(u), .8, .8);
      tone(s, .12, .4, 230, 290, .035, .12, .1);
      thud(s, .5, 90, .2, .035);
    }],
    chair: [.45, .12, 250, s => { // dəri kreslo: yastıq + yüngül cırıltı
      noise(s, 0, .3, "lp", 420, .8, 1, t => env(t, .03, .06));
      thud(s, .02, 95, .3, .035);
      tone(s, .14, .2, 310, 390, .05, .06, .05); tone(s, .15, .18, 465, 580, .022, .06, .04);
    }],
    radio_btn: [.16, .12, 60, s => { // mexaniki radio düyməsi: klik-klak
      noise(s, 0, .025, "bp", 2600, 2, 1, t => env(t, .002, .004));
      tone(s, 0, .06, 260, 190, .4, .002, .012);
      noise(s, .065, .025, "bp", 1900, 2, .55, t => env(t, .002, .004));
      tone(s, .065, .06, 210, 160, .2, .002, .012);
    }],
    success: [.95, .17, 500, s => { // C-E-G marimba-zəng
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const at = i * .09;
        tone(s, at, .7, f, f, .3, .008, .16); tone(s, at, .25, f * 2, f * 2, .06, .006, .05); tone(s, at, .12, f * 3.98, f * 3.98, .02, .003, .02);
      });
      tone(s, .27, .65, 1046.5, 1046.5, .12, .02, .17);
    }],
    nav: [.2, .1, 90, s => { // bölmə keçidi: qısa "vuş" + yumşaq nota
      noise(s, 0, .16, "bp", u => 600 + 1400 * u, 1.2, .45);
      tone(s, .015, .18, 500, 660, .2, .012, .04);
    }],
    "hover-tick": [.045, .04, 70, s => { // çox sakit toxunuş
      tone(s, 0, .045, 1900, 1500, .5, .003, .007);
    }],
  };
  const ALIAS = { "radio-btn": "radio_btn", hover_tick: "hover-tick", hover: "hover-tick" };
  const NAMES = Object.keys(DEF);
  const known = n => { n = ALIAS[n] || n; return Object.prototype.hasOwnProperty.call(DEF, n) ? n : null; };

  function synth(name, sr) {
    const [dur, peak, , fn] = DEF[name], n = Math.ceil(dur * sr), d = new Float32Array(n);
    let seed = 7 + NAMES.indexOf(name) * 977;
    fn({ d, sr, rnd: () => (seed = (seed * 48271) % 2147483647) / 2147483647 });
    // 45 Hz yuxarı süzgəc, kənar solmaları, DC sıfırlanması, pik normallaşdırması
    const R = 1 - TAU * 45 / sr, fin = Math.round(sr * .0015), fout = Math.round(sr * .012);
    let px = 0, py = 0;
    for (let i = 0; i < n; i++) { const x = d[i]; py = x - px + R * py; px = x; d[i] = py; }
    const win = i => Math.min(1, i / fin, (n - 1 - i) / fout);
    let sum = 0, ws = 0;
    for (let i = 0; i < n; i++) { d[i] *= win(i); sum += d[i]; ws += win(i); }
    const dc = sum / ws; let max = 0;
    for (let i = 0; i < n; i++) { d[i] -= dc * win(i); max = Math.max(max, Math.abs(d[i])); }
    const k = max ? peak / max : 0;
    for (let i = 0; i < n; i++) d[i] *= k;
    return d;
  }
  const cache = new Map();
  function buffer(c, name) {
    const id = name + "@" + c.sampleRate;
    let d = cache.get(id);
    if (!d) cache.set(id, d = synth(name, c.sampleRate));
    const b = c.createBuffer(1, d.length, c.sampleRate);
    b.getChannelData(0).set(d);
    return b;
  }

  // ── vəziyyət ──
  let mem = null, own = null, gesture = false, voices = [];
  const last = {};
  const enabled = () => { try { const v = localStorage.getItem(KEY); if (v !== null) return v === "1"; } catch (e) { } return mem === true; };

  const activated = () => gesture || !!(W.navigator && navigator.userActivation && navigator.userActivation.hasBeenActive);
  function shared() {
    const A = W.Ambient; if (!A) return null;
    try {
      const c = typeof A.context === "function" ? A.context() : (A.context || A.ctx);
      return c && c.state !== "closed" && c.createBufferSource ? c : null;
    } catch (e) { return null; }
  }
  function context() {
    const s = shared(); if (s) return s;
    if (!own && AC && activated()) { try { own = new AC({ latencyHint: "interactive" }); } catch (e) { try { own = new AC(); } catch (e2) { } } }
    return own;
  }

  function fadeStop(v) {
    try {
      const t = v.c.currentTime, g = v.g.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .012);
      v.src.stop(t + .016);
    } catch (e) { }
  }
  function start(c, name) {
    while (voices.length >= MAX) fadeStop(voices.shift());
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buffer(c, name);
    src.connect(g).connect(c.destination);
    const v = { c, src, g };
    src.onended = () => { voices = voices.filter(x => x !== v); try { g.disconnect(); } catch (e) { } };
    voices.push(v);
    src.start();
  }

  function play(name) {
    try {
      const n = known(name);
      if (!n || !enabled() || (W.document && document.hidden)) return false;
      const now = performance.now();
      if (now - (last[n] || -1e9) < DEF[n][2]) return false;
      const c = context(); if (!c) return false;
      last[n] = now;
      if (c.state === "running") start(c, n);
      else {
        // toxunuşsuz (hover) resume gecikə bilər: köhnəlmiş səs sonradan çalınmasın
        const p = c.resume(); if (p) p.then(() => { if (performance.now() - now < 200 && enabled()) start(c, n); }).catch(() => { });
      }
      return true;
    } catch (e) { return false; }
  }

  function set(on) {
    mem = !!on;
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { }
    if (!on) { voices.forEach(fadeStop); voices = []; }
    else if (activated()) { const c = context(); if (c && c.state === "suspended") c.resume().catch(() => { }); }
    return !!on;
  }

  function render(name, sr) {
    const n = known(name);
    if (!n || !OAC) return Promise.reject(new Error("render mümkün deyil: " + name));
    sr = sr || 48000;
    const c = new OAC(1, Math.ceil(DEF[n][0] * sr), sr), src = c.createBufferSource();
    src.buffer = buffer(c, n); src.connect(c.destination); src.start();
    return c.startRendering();
  }

  if (W.addEventListener) {
    const first = e => {
      if (!e.isTrusted) return;
      gesture = true;
      W.removeEventListener("pointerdown", first, true); W.removeEventListener("keydown", first, true);
    };
    W.addEventListener("pointerdown", first, true); W.addEventListener("keydown", first, true);
  }

  W.STSfx = { play, enabled, set, render, names: NAMES.slice() };
})(window);
