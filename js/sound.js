/* Səs və hiss: bütün səslər WebAudio ilə proqramla sintez olunur (heç bir səs faylı yoxdur, tam offline).
   - Sound.play(id)       qısa effekt (tap, action, quarter, bday, coin, spend, ev_everyday/ev_dramatic/ev_rare/ev_joy, good, bad, death, page)
   - Sound.result(changes) nəticənin işarəsinə görə good/bad
   - Sound.stage(age) / Sound.mood(id)  fon musiqisi: həyat mərhələsinə görə generativ ambient, muğam ladlarından (Rast, Şur, Bayatı-Şiraz, Segah) ilhamlı
   - Sound.settings()     ayarlar pəncərəsi; [data-sound-settings] düyməsi də onu açır
   AudioContext yalnız ilk toxunuşdan sonra yaradılır; ekran gizlənəndə musiqi dayanır.
   Oyun təsadüfiliyinə toxunmur: yalnız Math.random. Brauzer olmayan mühitdə (node) heç nə etmir, çökmür. */
"use strict";
var Sound = (function () {
  const KEY = "heyat-sound";
  const DEF = { sfx: true, music: true, vib: true, vol: 0.8, mvol: 0.55 };
  const hasWin = typeof window !== "undefined", hasDoc = typeof document !== "undefined";
  const AC = hasWin ? (window.AudioContext || window.webkitAudioContext) : null;
  let S = load();
  let ctx = null, master = null, sfxBus = null, musBus = null, verb = null, unlocked = false;
  let wantMood = null, cur = null, timer = null;

  function load() {
    try { const raw = typeof localStorage !== "undefined" && localStorage.getItem(KEY); return Object.assign({}, DEF, raw ? JSON.parse(raw) : {}); } catch (e) { return Object.assign({}, DEF); }
  }
  function persist() { try { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* yaddaş yoxdur */ } }

  // ---------- audio graph ----------
  function init() {
    if (ctx || !AC) return !!ctx;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      master = ctx.createGain(); master.gain.value = 1; master.connect(comp); comp.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = S.sfx ? S.vol : 0; sfxBus.connect(master);
      musBus = ctx.createGain(); musBus.gain.value = S.music ? S.mvol * 0.6 : 0; musBus.connect(master);
      // a soft generated hall: noise impulse with an exponential tail
      verb = ctx.createConvolver(); const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.32; verb.connect(wet); wet.connect(master);
    } catch (e) { ctx = null; }
    return !!ctx;
  }
  // iPhone: səssiz rejim açarı WebAudio-nu susdurur — səsi "media" kimi işarələyirik ki, musiqi kimi çalsın
  function iosPlayback() {
    try {
      if (navigator.audioSession) { navigator.audioSession.type = "playback"; return; }
      if (!/iP(hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform))) return;
      const n = 4410, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
      w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
      const el = document.createElement("audio"); el.src = URL.createObjectURL(new Blob([buf], { type: "audio/wav" })); el.loop = true; el.setAttribute("playsinline", "");
      const p = el.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) { /* köhnə brauzer — səs yenə də işləyir, sadəcə səssiz rejimdə eşidilmir */ }
  }
  function unlock() {
    if (unlocked) return; unlocked = true;
    iosPlayback();
    if (!init()) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    if (wantMood) startMood(wantMood);
  }
  const now = () => ctx.currentTime;
  const cents = (root, c) => root * Math.pow(2, c / 1200);

  // one enveloped oscillator
  function tone(f, t0, dur, o = {}) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || "sine"; osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.glide || dur));
    if (o.detune) osc.detune.value = o.detune;
    const a = o.a || 0.006, peak = o.g || 0.2;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
    osc.connect(g); out.connect(o.bus || sfxBus); if (o.wet && verb) out.connect(verb);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    return osc;
  }
  // bell: inharmonic partials, long decay
  function bell(f, t0, dur, g = 0.12, bus, wet = true) {
    [[1, 1], [2.01, .45], [2.76, .3], [5.4, .12]].forEach(([m, k]) => tone(f * m, t0, dur / (m > 2 ? 2 : 1), { g: g * k, a: 0.004, bus, wet }));
  }
  function noise(t0, dur, o = {}) {
    const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = b;
    const f = ctx.createBiquadFilter(); f.type = o.ft || "bandpass"; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f || 1200, t0); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.g || 0.15, t0 + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus); if (o.wet && verb) g.connect(verb);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ---------- effects ----------
  const R0 = 293.66; // D4, Şur tonikası
  const FX = {
    tap: t => tone(1250, t, 0.045, { to: 880, g: 0.05, type: "triangle" }),
    action: t => { tone(cents(R0 * 2, 0), t, 0.18, { g: 0.09, type: "triangle", lp: 3500 }); tone(cents(R0 * 2, 700), t + 0.06, 0.26, { g: 0.08, type: "triangle", lp: 3500, wet: true }); },
    quarter: t => { noise(t, 0.42, { f: 300, to: 2200, g: 0.06, q: 1.2 }); bell(cents(R0 * 2, 500), t + 0.18, 1.4, 0.06); },
    bday: t => { [0, 350, 700, 1200, 1550].forEach((c, i) => tone(cents(R0 * 2, c), t + i * 0.09, 0.6, { g: 0.08, type: "triangle", wet: true, lp: 5000 }));
      for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 2400, t + 0.45 + i * 0.07, 0.25, { g: 0.025, wet: true }); },
    coin: t => { tone(1318.5, t, 0.08, { g: 0.07, type: "square", lp: 4000 }); tone(1975.5, t + 0.07, 0.32, { g: 0.06, type: "square", lp: 4000, wet: true }); },
    spend: t => { tone(560, t, 0.16, { to: 360, g: 0.08, type: "triangle", lp: 2200 }); noise(t, 0.09, { f: 2600, g: 0.03, q: 2 }); },
    ev_everyday: t => { bell(cents(R0 * 2, 0), t, 1.1, 0.07); bell(cents(R0 * 2, 500), t + 0.14, 1.3, 0.06); },
    ev_dramatic: t => { tone(95, t, 1.2, { to: 48, glide: 0.9, g: 0.35, lp: 400 }); noise(t, 0.5, { f: 180, g: 0.12, ft: "lowpass" });
      tone(cents(R0, 0), t + 0.12, 2.2, { g: 0.05, type: "sawtooth", lp: 900, a: 0.4, wet: true }); tone(cents(R0, 150), t + 0.12, 2.2, { g: 0.045, type: "sawtooth", lp: 900, a: 0.4, wet: true }); },
    ev_rare: t => { [0, 150, 350, 500, 850, 1200].forEach((c, i) => { tone(cents(R0 * 2, c), t + i * 0.11, 1.6, { g: 0.05, wet: true }); tone(cents(R0 * 2, c), t + i * 0.11, 1.6, { g: 0.03, detune: 9, wet: true }); });
      noise(t, 1.6, { f: 6000, to: 9000, g: 0.015, q: 3, wet: true }); },
    ev_joy: t => { tone(300, t, 0.22, { to: 760, glide: 0.18, g: 0.09, type: "triangle" }); tone(990, t + 0.24, 0.08, { g: 0.07 }); tone(1320, t + 0.33, 0.12, { g: 0.07 }); },
    good: t => { tone(cents(R0 * 2, 350), t, 0.22, { g: 0.07, type: "triangle", wet: true }); tone(cents(R0 * 2, 700), t + 0.1, 0.4, { g: 0.07, type: "triangle", wet: true }); },
    bad: t => { tone(cents(R0, 500), t, 0.3, { g: 0.08, type: "triangle", lp: 1400 }); tone(cents(R0, 150), t + 0.16, 0.6, { g: 0.08, type: "triangle", lp: 1100, wet: true }); },
    death: t => { bell(110, t, 5.5, 0.18); bell(cents(110, 150) * 2, t + 1.6, 4.5, 0.06); tone(55, t, 6, { g: 0.08, a: 1.5, lp: 300, wet: true }); },
    page: t => { noise(t, 0.16, { f: 2500, to: 5200, g: 0.05, q: 0.6, ft: "highpass", a: 0.03 }); noise(t + 0.09, 0.12, { f: 1800, g: 0.025, q: 0.7 }); },
  };
  const VIB = { bday: [30, 60, 30, 60, 50], ev_dramatic: [70], ev_rare: [20, 40, 20, 40, 60], death: [220, 120, 320], bad: [35], good: [12], coin: [10] };

  function vibrate(id) {
    if (!S.vib || !unlocked || !VIB[id] || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    try { navigator.vibrate(VIB[id]); } catch (e) { /* dəstəklənmir */ }
  }
  function play(id) {
    vibrate(id);
    if (!S.sfx || !unlocked || !FX[id] || !init()) return;
    try { if (ctx.state === "suspended") ctx.resume().catch(() => {}); FX[id](now() + 0.01); } catch (e) { /* səs olmasa da oyun davam edir */ }
  }
  function result(changes) {
    let s = 0; for (const [k, d] of changes || []) if (d) s += k === "money" ? Math.sign(d) * 2 : k === "followers" ? Math.sign(d) * 0.5 : d > 0 ? 1 : -1;
    if (s) play(s > 0 ? "good" : "bad");
  }

  // ---------- generative music ----------
  // muğam ladlarının sadələşdirilmiş səs düzümü (sentlə; 150 = "yarımtondan böyük, tamtondan kiçik" muğam intervalı)
  const MODES = { rast: [0, 200, 350, 500, 700, 900, 1050, 1200], shur: [0, 150, 300, 500, 700, 800, 1000, 1200], bayati: [0, 150, 300, 500, 650, 800, 1000, 1200], segah: [0, 150, 350, 500, 650, 850, 1000, 1200] };
  const MOODS = {
    start: { mode: "shur", root: 146.83, beat: 0.8, dens: 0.55, wave: "sine", lp: 1800, oct: 2, drone: 0.05 },
    child: { mode: "rast", root: 196.0, beat: 0.42, dens: 0.75, wave: "triangle", lp: 2800, oct: 2, drone: 0.03 },
    youth: { mode: "bayati", root: 164.81, beat: 0.55, dens: 0.65, wave: "triangle", lp: 2200, oct: 2, drone: 0.04 },
    adult: { mode: "shur", root: 146.83, beat: 0.7, dens: 0.55, wave: "sine", lp: 1800, oct: 2, drone: 0.05 },
    old: { mode: "segah", root: 130.81, beat: 1.0, dens: 0.42, wave: "sine", lp: 1300, oct: 2, drone: 0.06 },
    end: { mode: "segah", root: 110.0, beat: 1.25, dens: 0.3, wave: "sine", lp: 1000, oct: 2, drone: 0.06 },
  };
  const stageMood = a => a < 13 ? "child" : a < 30 ? "youth" : a < 60 ? "adult" : "old";

  function startMood(id) {
    if (!ctx || !S.music || (hasDoc && document.hidden)) return;
    if (cur && cur.id === id) return;
    const m = MOODS[id]; if (!m) return;
    const t = now(), fade = 3.5;
    if (cur) stopVoice(cur, fade);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + fade); g.connect(musBus); g.connect(verb);
    const v = { id, m, g, drones: [], next: t + 0.4, deg: 2 + Math.floor(Math.random() * 3), phrase: [] };
    // drone: tonic and fifth, a slow breathing filter
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; lp.connect(g);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t);
    for (const [mul, k] of [[0.5, 1], [0.75, 0.6], [0.5005, 0.5]]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = mul === 0.5005 ? "triangle" : "sine"; o.frequency.value = m.root * mul;
      og.gain.value = m.drone * k; o.connect(og); og.connect(lp); o.start(t); v.drones.push(o);
    }
    v.drones.push(lfo);
    cur = v; loop();
  }
  function stopVoice(v, fade = 1.5) {
    const t = now(); try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value), t); v.g.gain.exponentialRampToValueAtTime(0.0001, t + fade); } catch (e) { }
    v.drones.forEach(o => { try { o.stop(t + fade + 0.1); } catch (e) { } });
    setTimeout(() => { try { v.g.disconnect(); } catch (e) { } }, (fade + 0.5) * 1000);
  }
  function stopMusic(fade) { if (cur) { stopVoice(cur, fade); cur = null; } clearTimeout(timer); timer = null; }
  // a short melodic phrase: stepwise around the scale, ornaments from above, it settles on the tonic or the fourth
  function makePhrase(v) {
    const sc = MODES[v.m.mode], n = 3 + Math.floor(Math.random() * 5), out = [];
    let d = v.deg;
    for (let i = 0; i < n; i++) {
      const r = Math.random(); d += r < 0.4 ? -1 : r < 0.75 ? 1 : r < 0.87 ? -2 : r < 0.95 ? 2 : 0;
      d = Math.max(0, Math.min(sc.length - 1, d));
      out.push({ deg: d, len: [1, 1, 1, 2, 0.5][Math.floor(Math.random() * 5)], orn: Math.random() < 0.28 });
    }
    const last = Math.random() < 0.65 ? 0 : 3; out.push({ deg: last, len: 3, orn: Math.random() < 0.4 });
    v.deg = last + (Math.random() < 0.5 ? 1 : 2);
    return out;
  }
  function loop() {
    clearTimeout(timer); if (!cur || !ctx) return;
    const v = cur, m = v.m, sc = MODES[m.mode], base = m.root * m.oct;
    if (v.next < now() + 0.05) v.next = now() + 0.1; // the tab slept: never schedule in the past
    while (v.next < now() + 1.2) {
      if (!v.phrase.length) {
        if (v.rest == null) { v.phrase = Math.random() < m.dens ? makePhrase(v) : []; v.rest = 2 + Math.floor(Math.random() * 5); }
        if (!v.phrase.length) { v.next += v.rest * m.beat; v.rest = null; continue; }
      }
      const nt = v.phrase.shift(), f = cents(base, sc[nt.deg]), dur = nt.len * m.beat;
      if (nt.orn && nt.deg + 1 < sc.length) tone(cents(base, sc[nt.deg + 1]), v.next - 0.07, 0.12, { g: 0.03, type: m.wave, lp: m.lp, bus: v.g });
      tone(f, v.next, dur * 1.6 + 0.3, { g: 0.06, a: 0.03, type: m.wave, lp: m.lp, bus: v.g });
      if (Math.random() < 0.18) tone(f / 2, v.next, dur * 2 + 0.5, { g: 0.03, a: 0.2, lp: 700, bus: v.g }); // occasional low answer
      v.next += dur;
      if (!v.phrase.length) { v.next += v.rest * m.beat; v.rest = null; }
    }
    timer = setTimeout(loop, 300);
  }
  function mood(id) {
    wantMood = id;
    if (unlocked && ctx) startMood(id);
  }

  // ---------- settings ----------
  function applyGains() {
    if (!ctx) return; const t = now();
    sfxBus.gain.setTargetAtTime(S.sfx ? S.vol : 0, t, 0.05);
    musBus.gain.setTargetAtTime(S.music ? S.mvol * 0.6 : 0, t, 0.2);
  }
  function set(k, v) {
    if (!(k in DEF)) return; S[k] = typeof DEF[k] === "boolean" ? !!v : Math.max(0, Math.min(1, +v || 0)); persist(); applyGains();
    if (k === "music") { if (S.music) { if (wantMood) startMood(wantMood); } else stopMusic(1); }
  }
  function iconFor() { return !S.sfx && !S.music ? "🔇" : "🔊"; }
  function button(label) { return `<button class="${label ? "btn ghost" : "help snd-ico"}" data-sound-settings aria-label="Səs ayarları">${iconFor()}${label ? " " + label : ""}</button>`; }
  function settings() {
    if (typeof sheet !== "function") return;
    const sw = (k, t, d) => `<label class="snd-row"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" class="snd-sw" data-k="${k}"${S[k] ? " checked" : ""}></label>`;
    const sl = (k, t) => `<label class="snd-row snd-sl"><span><b>${t}</b></span><input type="range" min="0" max="100" step="5" data-k="${k}" value="${Math.round(S[k] * 100)}" aria-label="${t}"></label>`;
    const canVib = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
    const s = sheet(`<h3 style="margin-bottom:4px">🔊 Səs və hiss</h3><p class="small muted" style="margin:0 0 12px">Bütün səslər cihazın özündə yaranır, internet tələb etmir.</p>
      <div class="snd-card">${sw("sfx", "Səs effektləri", "Toxunuş, hadisə, nəticə, ad günü")}${sl("vol", "Effektlərin səsi")}</div>
      <div class="snd-card">${sw("music", "Fon musiqisi", "Həyat mərhələsinə görə dəyişir: muğam ladları")}${sl("mvol", "Musiqinin səsi")}</div>
      <div class="snd-card">${sw("vib", "Vibrasiya", canVib ? "Mühüm anlarda yüngül titrəmə" : "Bu cihaz vibrasiyanı dəstəkləmir")}</div>
      <button class="btn close" style="width:100%;margin-top:6px">Hazırdır</button>`);
    s.el.querySelectorAll(".snd-sw").forEach(i => i.onchange = () => { set(i.dataset.k, i.checked); if (i.checked && i.dataset.k === "sfx") play("good"); if (i.checked && i.dataset.k === "vib") vibrate("bad"); refreshIcons(); });
    s.el.querySelectorAll("input[type=range]").forEach(i => { i.oninput = () => set(i.dataset.k, i.value / 100); if (i.dataset.k === "vol") i.onchange = () => play("tap"); });
    s.el.querySelector(".close").onclick = s.close;
  }
  function refreshIcons() { if (hasDoc) document.querySelectorAll(".snd-ico[data-sound-settings]").forEach(b => b.textContent = iconFor()); }
  // the life book: a soft page sound as each chapter scrolls into view
  function book(el) {
    play("page");
    if (!el || typeof IntersectionObserver === "undefined") return;
    let last = 0; const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && Date.now() - last > 450) { last = Date.now(); play("page"); } }, { root: el, threshold: 0.35 });
    el.querySelectorAll(".book > section").forEach(s => io.observe(s));
  }

  // ---------- wiring (browser only) ----------
  if (hasDoc && hasWin) {
    const first = () => { unlock(); };
    ["pointerdown", "keydown", "touchend"].forEach(ev => window.addEventListener(ev, first, { capture: true, passive: true }));
    document.addEventListener("click", e => {
      const b = e.target && e.target.closest && e.target.closest("button, [role=tab], input[type=checkbox]");
      if (!b) return;
      if (b.matches("[data-sound-settings]")) { settings(); return; }
      if (!b.disabled && b.id !== "ageBtn" && !b.closest(".choices")) play("tap");
    });
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) { stopMusic(0.2); ctx.suspend().catch(() => {}); }
      else ctx.resume().then(() => { if (wantMood) startMood(wantMood); }).catch(() => {});
    });
    const css = `#start{position:relative}.snd-ico{position:absolute;top:calc(14px + env(safe-area-inset-top));right:14px;z-index:2;font-size:15px}
.snd-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-md);padding:4px 14px;margin-bottom:10px}
.snd-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:6px 0}
.snd-row+.snd-row{border-top:1px solid var(--line)}
.snd-row span{display:grid;gap:2px;text-align:left}.snd-row small{color:var(--mut);font-size:12.5px}
.snd-sw{appearance:none;-webkit-appearance:none;flex:none;width:48px;height:28px;border-radius:99px;background:var(--surface-3);border:1px solid var(--line-2);position:relative;transition:background var(--d1,.15s) var(--ease,ease);cursor:pointer}
.snd-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:var(--fg-2,#ccc);transition:transform var(--d1,.15s) var(--ease,ease)}
.snd-sw:checked{background:var(--accent);border-color:var(--accent)}.snd-sw:checked::after{transform:translateX(20px);background:var(--accent-ink)}
.snd-sw:focus-visible,.snd-sl input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.snd-sl input{flex:1;max-width:58%;accent-color:var(--accent)}
@media (prefers-reduced-motion: reduce){.snd-sw,.snd-sw::after{transition:none}}`;
    const st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).append(st);
  }

  return { play, result, mood, stage: a => mood(stageMood(a)), stageMood, settings, set, get: k => S[k], button, book, vibrate, MODES, MOODS, FX: Object.keys(FX), get ready() { return !!ctx; } };
})();
