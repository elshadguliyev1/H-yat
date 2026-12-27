/* Səs və hiss: bütün səslər WebAudio ilə proqramla sintez olunur (heç bir səs faylı yoxdur, tam offline).
   - Sound.play(id, ctx)   qısa effekt (tap, action, quarter, bday, coin, spend, ev_*, good, bad, death, page);
                           ctx = hadisə kartı və ya fəaliyyət: tematik musiqi işarəsi və məkan buradan oxunur
   - Sound.result(changes) nəticənin işarəsinə görə good/bad; sonra jurnaldakı yeni sətir də "dinlənir"
   - Sound.stage(age)      hər render-də çağırılır: oyunun vəziyyətini müşahidə edir (js/sound_state.js) və
                           emosiya + hava + məkan + günün vaxtı → səhnə. Səhnə açarı dəyişməsə heç nə yenidən başlamır.
   - Sound.mood(id)        "start" (menyu), "end" (həyatın sonu) və köhnə mərhələ adları
   - Sound.settings()      ayarlar: ümumi səs, musiqi, ətraf mühit, hadisə effektləri, toxunuş səsləri, səssiz, səs açıq/bağlı
   - Sound.render(o)       OfflineAudioContext-də nümunə (test və demo üçün); Sound.wav(buffer) → WAV
   Arxitektura: bir AudioContext → kompressor; avtobuslar: musiqi (yataq + işarə, "duck"), ambiyans, effekt, toxunuş; bir ümumi reverb.
   Planlayıcı 250 ms-dən bir 1.5 s irəlini planlaşdırır (look-ahead); səs limiti (voice limiter) eyni anda çalan notları sərhədləyir.
   AudioContext yalnız ilk toxunuşdan sonra yaradılır; ekran gizlənəndə kontekst dayanır (yenidən başlamır, davam edir).
   Oyun təsadüfiliyinə toxunmur: yalnız Math.random (və render üçün toxumlu yerli RNG). Brauzer olmayan mühitdə heç nə etmir. */
"use strict";
var Sound = (function () {
  const KEY = "heyat-sound";
  // v1 açarları (sfx, music, vib, vol, mvol) olduğu kimi qalır; v2 yeni açarlar əlavə edir
  const DEF = { sfx: true, music: true, vib: true, vol: 0.8, mvol: 0.55, on: true, mute: false, master: 0.9, amb: true, avol: 0.55, ui: true, uvol: 0.6 };
  const hasWin = typeof window !== "undefined", hasDoc = typeof document !== "undefined";
  const AC = hasWin ? (window.AudioContext || window.webkitAudioContext) : null;
  const OAC = hasWin ? (window.OfflineAudioContext || window.webkitOfflineAudioContext) : null;
  const SS = () => typeof SoundState !== "undefined" ? SoundState : null;
  let S = load();
  let ctx = null, E = null, unlocked = false, timer = null, curBus = null;

  function load() {
    try {
      const raw = typeof localStorage !== "undefined" && localStorage.getItem(KEY), o = raw ? JSON.parse(raw) : {};
      return Object.assign({}, DEF, o && typeof o === "object" ? o : {}, { v: 2 });
    } catch (e) { return Object.assign({}, DEF, { v: 2 }); }
  }
  function persist() { try { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* yaddaş yoxdur */ } }

  // ---------- audio-only randomness ----------
  let rnd = Math.random;
  const rr = (a, b) => a + (b - a) * rnd(), ri = (a, b) => Math.floor(rr(a, b + 1)), pick = a => a[Math.floor(rnd() * a.length)], chance = p => rnd() < p;
  const wpick = (items, w) => { let s = 0; for (const x of w) s += x; let r = rnd() * s; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const cents = (root, c) => root * Math.pow(2, c / 1200);

  // ---------- modes ----------
  // muğam ladlarının sadələşdirilmiş səs düzümü (sentlə; 150 = "yarımtondan böyük, tamtondan kiçik" muğam intervalı)
  const MODES = { rast: [0, 200, 350, 500, 700, 900, 1050, 1200], shur: [0, 150, 300, 500, 700, 800, 1000, 1200], bayati: [0, 150, 300, 500, 650, 800, 1000, 1200], segah: [0, 150, 350, 500, 650, 850, 1000, 1200], cahargah: [0, 150, 400, 500, 700, 850, 1100, 1200] };
  // phrase modes: 7 steps + stable degrees (cadence targets). *12 = tempered variants for use over chords
  const PM = {
    rast: { c: [0, 200, 350, 500, 700, 900, 1050], st: [0, 2, 4] }, shur: { c: [0, 150, 300, 500, 700, 800, 1000], st: [0, 2, 3, 4] },
    bayati: { c: [0, 200, 300, 500, 700, 800, 1100], st: [0, 3, 4] }, segah: { c: [0, 135, 300, 500, 700, 835, 1000], st: [0, 2, 3, 4] },
    cahargah: { c: [0, 150, 400, 500, 700, 850, 1100], st: [0, 2, 4] }, rast12: { c: [0, 200, 400, 500, 700, 900, 1000], st: [0, 2, 4] },
    major: { c: [0, 200, 400, 500, 700, 900, 1100], st: [0, 2, 4] }, minor: { c: [0, 200, 300, 500, 700, 800, 1000], st: [0, 2, 4] }
  };
  const degF = (tonic, mode, d) => { const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7; return tonic * Math.pow(2, (mode.c[i] + 1200 * o) / 1200); };
  // legacy stage moods (the start/end screens, and when js/sound_state.js is missing)
  const MOODS = {
    start: { mode: "shur", root: 146.83, bed: "calm_youth" }, child: { mode: "rast", root: 196.0, bed: "calm_child" }, youth: { mode: "bayati", root: 164.81, bed: "calm_youth" },
    adult: { mode: "shur", root: 146.83, bed: "calm_adult" }, old: { mode: "segah", root: 130.81, bed: "nostalgia_old" }, end: { mode: "segah", root: 110.0, bed: "nostalgia_old" }
  };
  const stageMood = a => a < 13 ? "child" : a < 30 ? "youth" : a < 60 ? "adult" : "old";

  // ---------- node helpers ----------
  const gn = (c, v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const osc = (c, type, f, t) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; };
  const bq = (c, type, f, q = 0.7, g = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
  const pan = (c, p) => { if (!c.createStereoPanner) return gn(c, 1); const s = c.createStereoPanner(); s.pan.value = p; return s; };
  const src = (c, b, loop) => { const s = c.createBufferSource(); s.buffer = b; s.loop = !!loop; return s; };
  const env = (p, t, a, pk, tau, sus, rt, rtau) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(pk, t + a); p.setTargetAtTime(pk * sus, t + a, tau); if (rt != null) p.setTargetAtTime(0, Math.max(rt, t + a), rtau); };
  const lfo = (c, f, depth, target, t, type = "sine") => { const o = osc(c, type, f, t), g = gn(c, depth); o.connect(g); g.connect(target); o.start(t); return o; };
  const stopAll = (arr, t) => arr.forEach(x => { try { x.stop(t); } catch (e) { } });

  // ---------- generated buffers (once per context, small) ----------
  const RES = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  const res = c => { let r = RES.get(c); if (!r) RES.set(c, r = {}); return r; };
  const norm = (a, target) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; const k = target / (Math.sqrt(s / a.length) || 1); for (let i = 0; i < a.length; i++) a[i] *= k; };
  const loopArr = (n, gen) => { const F = Math.min(4096, n >> 3), t = new Float32Array(n + F); for (let i = 0; i < n + F; i++) t[i] = gen(i); const a = t.subarray(0, n); for (let i = 0; i < F; i++) { const k = i / F; a[i] = a[i] * k + t[n + i] * (1 - k); } return a; };
  const mkBuf = (c, key, ch, sec, fill) => {
    const r = res(c); if (r[key]) return r[key];
    const sr = c.sampleRate, n = Math.floor(sr * sec), b = c.createBuffer(ch, n, sr);
    for (let k = 0; k < ch; k++) { const a = fill(n, sr, k); if (b.copyToChannel) b.copyToChannel(a, k); else b.getChannelData(k).set(a); }
    return r[key] = b;
  };
  const white = c => mkBuf(c, "white", 2, 4, n => { const a = loopArr(n, () => Math.random() * 2 - 1); norm(a, 0.3); return a; });
  const pink = c => mkBuf(c, "pink", 2, 5, n => { let b0 = 0, b1 = 0, b2 = 0; const a = loopArr(n, () => { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; return b0 + b1 + b2 + w * 0.1848; }); norm(a, 0.3); return a; });
  const brown = c => mkBuf(c, "brown", 2, 5, n => { let l = 0; const a = loopArr(n, () => { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; return l; }); let m = 0; for (let i = 0; i < n; i++) m += a[i]; m /= n; for (let i = 0; i < n; i++) a[i] -= m; norm(a, 0.3); return a; });
  const impulse = (c, len = 2.2) => mkBuf(c, "ir" + len, 2, len, (n, sr) => { const a = new Float32Array(n), pre = Math.floor(sr * 0.014); let lp = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / sr, k = 0.55 - 0.45 * Math.min(1, t / 2.2); lp += (Math.random() * 2 - 1 - lp) * k; a[i] = lp * Math.exp(-t * 2.9) * (t < 0.02 ? t / 0.02 : 1); } return a; });
  const rainTex = c => mkBuf(c, "rain", 2, 6.4, (n, sr, ch) => {
    const a = new Float32Array(n), cnt = Math.floor(6.4 * 46);
    for (let d = 0; d < cnt; d++) {
      const t0 = Math.floor(Math.random() * n), big = Math.random() < 0.12, amp = (big ? 0.35 : 0.06) + Math.pow(Math.random(), 3) * (big ? 0.5 : 0.3);
      const pn = Math.random(), g = ch ? pn : 1 - pn, f = big ? 900 + Math.random() * 1400 : 2200 + Math.random() * 4200;
      const len = Math.floor(sr * (big ? 0.02 + Math.random() * 0.03 : 0.004 + Math.random() * 0.014)); let ph = 0;
      for (let j = 0; j < len; j++) { const k = j / len, e = Math.exp(-k * 5) * (j < 24 ? j / 24 : 1); ph += 2 * Math.PI * f * (1 + k * (big ? 0.9 : 0.4)) / sr; a[(t0 + j) % n] += amp * g * e * (Math.sin(ph) + (j < sr * 0.002 ? (Math.random() - 0.5) * 0.8 : 0)); }
    }
    norm(a, 0.12); for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] / 0.45) * 0.45; return a;
  });
  // vinyl/tape crackle for nostalgia (sparse clicks)
  const crackle = c => mkBuf(c, "crk", 2, 4, (n, sr) => { const a = new Float32Array(n); for (let i = 0; i < n; i += Math.floor(sr * (0.01 + Math.random() * 0.2))) { const amp = Math.pow(Math.random(), 3) * 0.8; for (let j = 0; j < 30 && i + j < n; j++) a[i + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / 6); } return a; });
  // a plucked string (Karplus–Strong), computed once per octave; pitch by playbackRate
  const KSF = [146.83, 293.66];
  const pluck = (c, i) => mkBuf(c, "ks" + i, 1, 3.2, (n, sr) => {
    const f = KSF[i], N = Math.max(2, Math.round(sr / f - 0.5)), line = new Float32Array(N), a = new Float32Array(n); let lp = 0; const ex = new Float32Array(N);
    for (let j = 0; j < N; j++) { lp += (Math.random() * 2 - 1 - lp) * 0.62; ex[j] = lp; }
    const pp = Math.max(1, Math.floor(N * 0.14)); let m = 0; for (let j = 0; j < N; j++) { line[j] = ex[j] - (j >= pp ? ex[j - pp] : 0) * 0.9; m += line[j]; }
    m /= N; for (let j = 0; j < N; j++) line[j] -= m;
    let idx = 0; for (let j = 0; j < n; j++) { const cur = line[idx], nx = line[(idx + 1) % N]; a[j] = cur; line[idx] = (cur * 0.52 + nx * 0.48) * 0.9968; idx = (idx + 1) % N; }
    const fo = Math.floor(sr * 0.25); for (let j = 0; j < fo; j++) a[n - 1 - j] *= j / fo;
    let pk = 0; for (let j = 0; j < n; j++) pk = Math.max(pk, Math.abs(a[j])); for (let j = 0; j < n; j++) a[j] *= 0.8 / (pk || 1);
    res(c)["ksf" + i] = sr / (N + 0.5); return a;
  });
  const hit = (c, buf, t, dur) => { const s = src(c, buf); s.start(t, Math.random() * Math.max(0.01, buf.duration - dur - 0.1), dur + 0.05); return s; };

  // ---------- instruments: every note asks the voice limiter first ----------
  const I = {
    ep(E, out, t, m, v, dur, det) {
      if (!E.can(t, dur + 1.2)) return; const c = E.ctx, f = mtof(m), car = osc(c, "sine", f, t), mod = osc(c, "sine", f, t), mg = gn(c), tine = osc(c, "sine", f * 7.02, t), tg = gn(c), a = gn(c);
      if (det) { car.detune.value = det; mod.detune.value = det; }
      mg.gain.setValueAtTime(f * (0.9 + v * 0.9), t); mg.gain.setTargetAtTime(f * 0.12, t, 0.35); mod.connect(mg); mg.connect(car.frequency);
      env(tg.gain, t, 0.002, 0.05 * v, 0.04, 0); tine.connect(tg); tg.connect(a); env(a.gain, t, 0.006, 0.2 * v, 1.1, 0.3, t + dur, 0.3); car.connect(a); a.connect(out);
      const end = t + dur + 1.6; [car, mod, tine].forEach(o => { o.start(t); o.stop(end); });
    },
    bass(E, out, t, m, v, dur) {
      if (!E.can(t, dur + 0.4)) return; const c = E.ctx, f = mtof(m), o1 = osc(c, "triangle", f, t), o2 = osc(c, "sine", f, t), lp = bq(c, "lowpass", 380 + v * 300, 0.6), a = gn(c);
      env(a.gain, t, 0.014, 0.09 * v, 0.45, 0.45, t + dur, 0.07); o1.connect(lp); o2.connect(lp); lp.connect(a); a.connect(out); const end = t + dur + 0.5; o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
    },
    ride(E, out, t, v) { if (!E.can(t, 0.4)) return; const c = E.ctx, s = hit(c, white(c), t, 0.5), f = bq(c, "bandpass", 8200, 0.8), a = gn(c); env(a.gain, t, 0.002, 0.05 * v, 0.12, 0); s.connect(f); f.connect(a); a.connect(out); },
    brush(E, out, t, v) { if (!E.can(t, 0.3)) return; const c = E.ctx, s = hit(c, pink(c), t, 0.4), f = bq(c, "bandpass", 2800, 0.5), a = gn(c); env(a.gain, t, 0.05, 0.06 * v, 0.09, 0); s.connect(f); f.connect(a); a.connect(out); },
    kick(E, out, t, v) { if (!E.can(t, 0.5)) return; const c = E.ctx, o = osc(c, "sine", 90, t), a = gn(c); o.frequency.exponentialRampToValueAtTime(48, t + 0.18); env(a.gain, t, 0.005, 0.1 * v, 0.12, 0); o.connect(a); a.connect(out); o.start(t); o.stop(t + 0.8); },
    vibes(E, out, t, m, v, dur) {
      if (!E.can(t, dur + 1.5)) return; const c = E.ctx, f = mtof(m), o1 = osc(c, "sine", f, t), o2 = osc(c, "sine", f * 4, t), g2 = gn(c), a = gn(c);
      env(g2.gain, t, 0.002, 0.25, 0.12, 0); o2.connect(g2); g2.connect(a); env(a.gain, t, 0.004, 0.11 * v, 1.3, 0.25, t + dur, 0.35); o1.connect(a); a.connect(out);
      const end = t + dur + 1.8; o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
    },
    // music box / celesta (children's stage, lullabies)
    box(E, out, t, f, v, dur) {
      if (!E.can(t, 1.6)) return; const c = E.ctx, o1 = osc(c, "sine", f * 2, t), o2 = osc(c, "sine", f * 8.03, t), g2 = gn(c), a = gn(c);
      env(g2.gain, t, 0.001, 0.18, 0.05, 0); o2.connect(g2); g2.connect(a); env(a.gain, t, 0.002, 0.08 * v, 0.6, 0); o1.connect(a); a.connect(out); o1.start(t); o2.start(t); o1.stop(t + 2.2); o2.stop(t + 0.4);
    },
    piano(E, out, t, f, v, dur) {
      if (!E.can(t, Math.min(dur, 4) + 1)) return; const c = E.ctx, a = gn(c), lp = bq(c, "lowpass", 900 + v * 3800 + f, 0.4), dec = Math.max(0.6, 2.8 - Math.log2(f / 110) * 0.6);
      [[1, 1, "triangle"], [2.003, 0.32, "sine"], [3.01, 0.12, "sine"]].forEach(([r, g, ty]) => { const o = osc(c, ty, f * r, t), og = gn(c, g); o.connect(og); og.connect(a); o.start(t); o.stop(t + Math.min(dur, dec * 3) + 0.6); });
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.11 * v, t + 0.004); a.gain.setTargetAtTime(0.11 * v * 0.25, t + 0.01, dec * 0.35); a.gain.setTargetAtTime(0, t + Math.min(dur, dec * 3), 0.2);
      a.connect(lp); lp.connect(out);
    },
    // strings-like pad: two detuned saws per note, slow attack and release
    pad(E, out, t, fs, dur, lvl, bright, att) {
      if (!E.can(t, dur + 3)) return; const c = E.ctx, lp = bq(c, "lowpass", 500 + (bright || 0.5) * 2200, 0.3), a = gn(c); lp.connect(a); a.connect(out); att = att || 2.2;
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(lvl, t + att); a.gain.setTargetAtTime(0, t + dur, 1.2);
      for (const f of fs) for (const d of [-7, 6]) { const o = osc(c, "sawtooth", f, t); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 6); }
    },
    tar(E, out, t, f, v, dur, fromF) {
      if (!E.can(t, dur + 0.5)) return; const c = E.ctx, k = f < 250 ? 0 : 1, b = pluck(c, k), base = res(c)["ksf" + k] || KSF[k], s = src(c, b), a = gn(c), r = f / base;
      if (fromF) { s.playbackRate.setValueAtTime(fromF / base, t); s.playbackRate.linearRampToValueAtTime(r, t + 0.09); } else s.playbackRate.setValueAtTime(r, t);
      a.gain.setValueAtTime(0.6 * v, t); a.gain.setTargetAtTime(0, t + dur, 0.12); s.connect(a); a.connect(out); s.start(t); s.stop(t + Math.min(dur + 0.7, b.duration / r));
    },
    daf(E, out, t, v, low) {
      if (!E.can(t, 0.4)) return; const c = E.ctx, a = gn(c, 1);
      if (low) { const o = osc(c, "sine", 110, t), tg = gn(c); o.frequency.exponentialRampToValueAtTime(62, t + 0.25); env(tg.gain, t, 0.006, 0.24 * v, 0.16, 0); o.connect(tg); tg.connect(a); o.start(t); o.stop(t + 0.9); }
      const s = hit(c, white(c), t, 0.3), bp = bq(c, "bandpass", low ? 900 : 2400, 1.1), j = bq(c, "highpass", 6500, 0.7), jg = gn(c), ng = gn(c);
      env(ng.gain, t, 0.002, (low ? 0.05 : 0.09) * v, 0.03, 0); env(jg.gain, t + 0.004, 0.006, 0.03 * v, 0.09, 0); s.connect(bp); bp.connect(ng); ng.connect(a); s.connect(j); j.connect(jg); jg.connect(a); a.connect(out);
    },
    bell(E, out, t, f, v, p) {
      if (!E.can(t, 3)) return; const c = E.ctx, car = osc(c, "sine", f, t), mod = osc(c, "sine", f * 3.5, t), mg = gn(c), a = gn(c), pn = pan(c, p || 0);
      mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(f * 0.05, t, 0.5); mod.connect(mg); mg.connect(car.frequency); env(a.gain, t, 0.004, 0.1 * v, 2.2, 0);
      car.connect(a); a.connect(pn); pn.connect(out); car.start(t); mod.start(t); car.stop(t + 9); mod.stop(t + 9);
    },
    bowl(E, out, t, f, v) {
      if (!E.can(t, 8)) return; const c = E.ctx, a = gn(c); env(a.gain, t, 0.9, 0.05 * v, 4.5, 0);
      [[1, 1], [1.004, 0.7], [2.71, 0.35], [5.15, 0.12]].forEach(([r, g]) => { const o = osc(c, "sine", f * r, t), og = gn(c, g); o.connect(og); og.connect(a); o.start(t); o.stop(t + 20); }); a.connect(out);
    },
    // soft heartbeat-like low thump (fear, crisis); never loud
    thump(E, out, t, v) { if (!E.can(t, 0.5)) return; const c = E.ctx, o = osc(c, "sine", 62, t), a = gn(c), lp = bq(c, "lowpass", 160, 0.5); o.frequency.exponentialRampToValueAtTime(40, t + 0.2); env(a.gain, t, 0.01, 0.16 * v, 0.09, 0); o.connect(lp); lp.connect(a); a.connect(out); o.start(t); o.stop(t + 0.6); },
    clink(E, out, t, v, p) { if (!E.can(t, 0.5)) return; const c = E.ctx, f = rr(2200, 4200), a = gn(c), pn = pan(c, p || 0); [[1, 1], [2.32, 0.5], [3.9, 0.3]].forEach(([r, g]) => { const o = osc(c, "sine", f * r, t), og = gn(c, g); o.connect(og); og.connect(a); o.start(t); o.stop(t + 0.5); }); env(a.gain, t, 0.001, 0.05 * v, 0.07, 0); a.connect(pn); pn.connect(out); },
    click(E, out, t, f, v, p) { if (!E.can(t, 0.05)) return; const c = E.ctx, s = hit(c, white(c), t, 0.03), b = bq(c, "bandpass", f, 4), a = gn(c), pn = pan(c, p || 0); env(a.gain, t, 0.001, v, 0.006, 0); s.connect(b); b.connect(a); a.connect(pn); pn.connect(out); },
    // a breath-like swell of filtered noise
    swell(E, out, t, f, dur, v, buf) { if (!E.can(t, dur)) return; const c = E.ctx, s = src(c, (buf || pink)(c), true), b = bq(c, "bandpass", f, 0.8), a = gn(c); s.connect(b); b.connect(a); a.connect(out); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + dur * 0.5); a.gain.linearRampToValueAtTime(0, t + dur); s.start(t, rr(0, 3)); s.stop(t + dur + 0.1); }
  };

  // free-rhythm mugham phrase: tar (plucked), piano/box (struck) or kamança/zurna/ney (one bowed/blown legato breath). Returns end time.
  function phrase(E, out, st, t, modeId, center, inst, o = {}) {
    const mode = PM[modeId] || PM.shur, tonic = o.tonic || 293.66, lo = o.lo ?? -3, hi = o.hi ?? 9, speed = o.speed || 1, vel = o.v || 1;
    const n = ri(3, 7), seq = []; let d = st.deg || 0;
    const motif = st.motif && chance(0.3) ? st.motif : null, shift = motif ? pick([-1, 1]) : 0;
    for (let k = 0; k < n; k++) {
      if (motif && k < motif.length) d = Math.max(lo, Math.min(hi, motif[k] + shift));
      else { let step = wpick([-1, 1, -2, 2, 0, -3, 3], [35, 35, 8, 8, 6, 4, 4]); if (d < center - 2 && step < 0 && chance(0.6)) step = -step; if (d > center + 2 && step > 0 && chance(0.6)) step = -step; d = Math.max(lo, Math.min(hi, d + step)); }
      seq.push(d);
    }
    const stable = mode.st.flatMap(s => [s, s + 7, s - 7]).filter(s => s >= lo && s <= hi), prevD = seq[n - 2], cost = s => Math.abs(s - center) + Math.abs(s - prevD) * 0.5;
    seq[n - 1] = o.forud ? 0 : stable.reduce((b, s) => cost(s) < cost(b) ? s : b, stable[0]);
    st.motif = seq.slice(0, Math.min(4, n - 1)); st.deg = seq[n - 1];
    const durs = seq.map((_, k) => k === n - 1 ? rr(1.6, 3.2) / Math.sqrt(speed) : pick([0.28, 0.34, 0.42, 0.55, 0.7, 0.95]) * (k > 0 && k < n - 2 ? 0.85 : 1.15) / speed);
    let tt = t;
    if (inst === "tar" || inst === "piano" || inst === "box") {
      seq.forEach((dg, k) => {
        const f = degF(tonic, mode, dg), dur = durs[k], v = rr(0.6, 0.9) * vel;
        if (inst !== "tar") { I[inst](E, out, tt, f, v, dur * 1.8 + 0.4); tt += dur; return; }
        if (k < n - 1 && chance(0.18)) { I.tar(E, out, tt, degF(tonic, mode, dg + 1), v * 0.55, 0.07); I.tar(E, out, tt + 0.07, f, v, dur - 0.07); }
        else if (k > 0 && chance(0.22)) I.tar(E, out, tt, f, v, dur, degF(tonic, mode, seq[k - 1]));
        else if (k === n - 1 && chance(0.5)) { const step = 0.085; let x = 0, i = 0; while (x < dur - 0.25) { I.tar(E, out, tt + x, f, (i % 2 ? 0.38 : 0.5) * (1 - 0.45 * x / dur) * vel, step + 0.05); x += step * rr(0.92, 1.08); i++; } I.tar(E, out, tt + x, f, 0.32 * vel, 0.6); }
        else I.tar(E, out, tt, f, v, dur);
        tt += dur;
      });
      return tt;
    }
    const total = durs.reduce((a, b) => a + b, 0);
    if (!E.can(t, total + 1)) return t + total;
    const c = E.ctx, zur = inst === "zurna", ney = inst === "ney", f0 = degF(tonic, mode, seq[0]);
    const o1 = osc(c, zur ? "square" : ney ? "triangle" : "sawtooth", f0, t), o2 = osc(c, zur ? "sawtooth" : ney ? "sine" : "sawtooth", f0 * 1.003, t);
    const lp = bq(c, "lowpass", zur ? 2600 : ney ? 2200 : 1700, 0.5), f1 = bq(c, "peaking", zur ? 1250 : 950, 1.2, zur ? 6 : 4), f2 = bq(c, "peaking", 2900, 1.5, 2.5), hp = bq(c, "highpass", zur ? 300 : 180, 0.6), a = gn(c);
    const vib = osc(c, "sine", zur ? 6.2 : 5.4, t), vg = gn(c); vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    o1.connect(lp); o2.connect(lp); lp.connect(f1); f1.connect(f2); f2.connect(hp); hp.connect(a); a.connect(out);
    if (ney) { const br = src(c, pink(c), true), bb = bq(c, "bandpass", f0 * 2, 2), bg = gn(c, 0.012 * vel); br.connect(bb); bb.connect(bg); bg.connect(a); br.start(t, rr(0, 3)); br.stop(t + total + 2); }
    const lvl = (zur ? 0.028 : ney ? 0.06 : 0.05) * vel;
    a.gain.setValueAtTime(0, t);
    seq.forEach((dg, k) => {
      const f = degF(tonic, mode, dg), dur = durs[k], v = rr(0.75, 1), sl = k && chance(0.35) ? 0.07 : 0.018;
      if (k) { o1.frequency.setTargetAtTime(f, tt, sl); o2.frequency.setTargetAtTime(f * 1.003, tt, sl); }
      a.gain.setTargetAtTime(lvl * v, tt, k ? 0.05 : 0.18);
      vg.gain.setTargetAtTime(dur > 0.8 ? f * 0.0065 : f * 0.002, tt + Math.min(0.35, dur * 0.5), 0.25);
      if (k < n - 1) a.gain.setTargetAtTime(lvl * 0.8 * v, tt + dur - 0.06, 0.03);
      tt += dur;
    });
    a.gain.setTargetAtTime(0, tt - 0.3, 0.35); [o1, o2, vib].forEach(x => { x.start(t); x.stop(tt + 2); });
    return tt + 0.3;
  }

  // jazz harmony (F-major centred) and a D-Şur fusion set, as in musahibe/js/ambient.js
  const Q = { m9: { v: [3, 7, 10, 14], sc: [0, 2, 3, 5, 7, 9, 10], ct: [0, 3, 7, 10] }, m11: { v: [3, 10, 14, 17], sc: [0, 2, 3, 5, 7, 9, 10], ct: [0, 3, 7, 10] }, d13: { v: [4, 10, 14, 21], sc: [0, 2, 4, 5, 7, 9, 10], ct: [0, 4, 7, 10] }, d7b9: { v: [4, 10, 13, 19], sc: [0, 1, 4, 5, 7, 8, 10], ct: [0, 4, 7, 10] }, M9: { v: [4, 7, 11, 14], sc: [0, 2, 4, 5, 7, 9, 11], ct: [0, 4, 7, 11] }, M7s11: { v: [4, 11, 14, 18], sc: [0, 2, 4, 6, 7, 9, 11], ct: [0, 4, 7, 11] }, h7: { v: [3, 6, 10, 14], sc: [0, 2, 3, 5, 6, 8, 10], ct: [0, 3, 6, 10] } };
  const JZ = [[[7, "m9"], [0, "d13"], [5, "M9"], [5, "M9"]], [[2, "m9"], [2, "m11"], [3, "M7s11"], [3, "M7s11"]], [[10, "M9"], [9, "d7b9"], [2, "m9"], [7, "d13"]], [[9, "m11"], [2, "d13"], [7, "m9"], [0, "d13"]]];
  const FU = [[[2, "m9"], [2, "m9"], [10, "M9"], [10, "M9"]], [[2, "m11"], [7, "m9"], [2, "m9"], [9, "m11"]], [[10, "M9"], [0, "d13"], [2, "m9"], [2, "m11"]]];
  const voicing = (root, q) => { const v = Q[q].v; let lo = 48 + root + v[0]; while (lo < 50) lo += 12; while (lo > 61) lo -= 12; const b = lo - v[0]; return v.map(i => b + i); };
  const bassNote = pc => 31 + ((pc - 7 + 12) % 12);
  // triads in a tempered mode: degree → frequencies
  const triad = (tonic, modeId, d, oct = 0) => [0, 2, 4].map(k => degF(tonic, PM[modeId], d + k) * Math.pow(2, oct));

  // ---------- music beds (endless, scheduled with look-ahead) ----------
  const BEDG = {
    // happiness: soft jazz (EP, bass, brushes) with a vibes / music-box / tar lead
    fusion(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, bar = beat * 4, sw = 0.667, lead = sp.box ? "box" : sp.stage === "old" ? "tar" : "vibes", drumsLvl = sp.stage === "old" ? 0.35 : 0.6;
      const epB = gn(c, 0.85), epLP = bq(c, "lowpass", 1800 + sp.bright * 1400, 0.5); epB.connect(epLP); epLP.connect(out);
      const bassB = gn(c, 0.9); bassB.connect(out); const drB = gn(c, drumsLvl), drP = pan(c, 0.25); drB.connect(drP); drP.connect(out);
      const leadB = gn(c, 0.8), leadP = pan(c, -0.18); leadB.connect(leadP); leadP.connect(out);
      const mst = { deg: 2 }; let next = E.t0 + 0.1, sect = [], barN = 0, last = 72, leadUntil = 0, drums = true;
      const hum = () => rr(-0.012, 0.012), slotT = (t, s) => t + Math.floor(s / 2) * beat + (s % 2 ? sw * beat : 0);
      return {
        tick(until) {
          while (next < until) {
            if (sect.length < 2) { sect = sect.concat([...pick(JZ), ...pick(JZ)].map(([r, q]) => ({ r, q }))); drums = chance(0.75); }
            const t = next, ch = sect.shift(), nx = sect[0], vs = voicing(ch.r, ch.q);
            pick([[[0, 3.6]], [[0, 1.4], [1.667, 2.1]], [[0.667, 3]]]).forEach(([b, d]) => { const v = rr(0.4, 0.65); vs.forEach((m, i) => I.ep(E, epB, t + b * beat + i * 0.017 + hum(), m, v, d * beat)); });
            const r = bassNote(ch.r); I.bass(E, bassB, t + hum(), r, 0.8, beat * 1.9); I.bass(E, bassB, t + 2 * beat + hum(), r + 7 > 45 ? r - 5 : r + 7, 0.65, beat * 1.4);
            if (drums) { [[0, 0.7], [1, 0.9], [1 + sw, 0.5], [2, 0.7], [3, 0.9], [3 + sw, 0.5]].forEach(([b, v]) => I.ride(E, drB, t + b * beat + hum(), v)); I.brush(E, drB, t + beat, 0.9); I.brush(E, drB, t + 3 * beat, 0.9); }
            if (lead === "tar") { if (t >= leadUntil && chance(0.5)) leadUntil = phrase(E, leadB, mst, t + beat, "rast12", pick([0, 2, 4]), "tar", { tonic: 349.23, lo: -2, hi: 8, speed: 0.9, v: 0.8 }) + rr(2, 5); }
            else if (barN % 2 === 0 && chance(0.6)) {
              let s = pick([1, 2, 3]); const n = ri(3, 6);
              for (let k = 0; k < n && s < 15; k++) {
                const chd = s >= 8 ? nx : ch, sc = Q[chd.q].sc.map(x => (x + chd.r) % 12), pool = []; for (let m = 62; m <= 81; m++) if (sc.includes(m % 12)) pool.push(m);
                let i = pool.reduce((b, m, j) => Math.abs(m - last) < Math.abs(pool[b] - last) ? j : b, 0); i = Math.max(0, Math.min(pool.length - 1, i + wpick([-2, -1, 1, 2, 0], [12, 34, 34, 12, 8])));
                const m = pool[i], len = k === n - 1 ? ri(3, 5) : wpick([1, 2, 3], [5, 4, 1]);
                if (lead === "box") I.box(E, leadB, slotT(t, s), mtof(m - 12), rr(0.6, 0.9), len * beat * 0.5); else I.vibes(E, leadB, slotT(t, s) + hum(), m, rr(0.55, 0.85), len * beat * 0.5);
                last = m; s += len;
              }
            }
            next += bar; barN++;
          }
        }, stop() { }
      };
    },
    // sadness / loneliness: sparse piano in Şur or Bayatı-Şiraz, a soft string pad (lonely: thin and high, long silences)
    piano(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, bar = beat * 4, lonely = sp.emoId === "lonely", root = sp.root, mode = PM[sp.mode] || PM.shur;
      const lp = bq(c, "lowpass", 1200 + sp.bright * 3000, 0.4); lp.connect(out);
      const st = { deg: 2 }; let next = E.t0 + 0.3, barN = 0, padT = E.t0 + 0.2, leadUntil = E.t0 + beat;
      const inst = sp.box ? "box" : "piano";
      return {
        tick(until) {
          while (next < until) {
            const t = next;
            if (barN % 2 === 0 && chance(lonely ? 0.45 : 0.85)) { I.piano(E, lp, t, root / 2, 0.45, bar * 1.8); if (chance(0.55)) I.piano(E, lp, t + beat * rr(0.9, 1.1), degF(root / 2, mode, 4), 0.3, bar * 1.4); }
            if (t >= leadUntil && chance(lonely ? 0.5 : 0.7)) leadUntil = phrase(E, lp, st, t + pick([0, beat, beat * 2]), sp.mode, pick([2, 4, 4, 7]), inst, { tonic: root * 2, lo: -1, hi: 9, speed: 0.5 * sp.bpm / 50, v: 0.75 }) + beat * ri(2, 6) * (lonely ? 1.8 : 1);
            if (t >= padT) { if (lonely) I.pad(E, lp, t, [root * 2, degF(root * 2, mode, 4)], bar * 3, 0.006, 0.3, 4); else I.pad(E, lp, t, [root / 2, degF(root / 2, mode, 4), root, degF(root, mode, 2)], bar * 2.2, 0.012, sp.bright, 3); padT = t + bar * (lonely ? 4 : 2); }
            next += bar; barN++;
          }
        }, stop() { }
      };
    },
    // fear: a low drone that breathes, far heartbeats, a distant kamança in Segah
    drone(E, out, sp) {
      const c = E.ctx, root = sp.root, live = [], lp = bq(c, "lowpass", 380, 0.5), dg = gn(c); lp.connect(dg); dg.connect(out); dg.gain.setValueAtTime(0, E.t0); dg.gain.linearRampToValueAtTime(0.2, E.t0 + 5);
      [[root / 2, "sawtooth", 0.06], [cents(root / 2, 150), "triangle", 0.12], [root * 0.75, "sine", 0.1]].forEach(([f, ty, g]) => { const o = osc(c, ty, f, E.t0), og = gn(c, g); o.connect(og); og.connect(lp); o.start(E.t0); live.push(o); });
      live.push(lfo(c, 0.05, 140, lp.frequency, E.t0));
      const st = { deg: 0 }; let beatT = E.t0 + rr(3, 6), kamT = E.t0 + rr(6, 12), swT = E.t0 + rr(4, 9);
      return {
        tick(until) {
          while (beatT < until) { I.thump(E, out, beatT, 0.5); I.thump(E, out, beatT + 0.32, 0.32); beatT += rr(6, 11); }
          while (kamT < until) { kamT = phrase(E, out, st, kamT, "segah", pick([0, 2]), "kam", { tonic: root, lo: -2, hi: 5, speed: 0.5, v: 0.5 }) + rr(9, 18); }
          while (swT < until) { I.swell(E, out, swT, rr(200, 500), rr(4, 7), 0.05); swT += rr(10, 18); }
        }, stop(t) { stopAll(live, t); }
      };
    },
    // stress: a restless soft ostinato in Çahargah, a pedal bass, short tar figures
    pulse(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, root = sp.root, lp = bq(c, "lowpass", 1300, 0.6); lp.connect(out);
      const st = { deg: 2 }; let next = E.t0 + 0.2, n = 0, leadUntil = E.t0 + 4;
      return {
        tick(until) {
          while (next < until) {
            const t = next, d = [0, 1, 0, 2][n % 4] + (Math.floor(n / 16) % 2 ? 1 : 0);
            I.piano(E, lp, t, degF(root * 2, PM.cahargah, d), n % 4 === 0 ? 0.32 : 0.2, beat * 0.45);
            if (n % 8 === 0) I.bass(E, out, t, 12 * Math.log2(root / 2 / 440) + 69, 0.6, beat * 3.5);
            if (n % 16 === 0 && t >= leadUntil && chance(0.4)) leadUntil = phrase(E, out, st, t + beat, "cahargah", pick([2, 4]), "tar", { tonic: root * 2, lo: -1, hi: 7, speed: 1.1, v: 0.55 }) + rr(4, 8);
            next += beat / 2; n++;
          }
        }, stop() { }
      };
    },
    // anger: low strings tremolo, low daf strokes, a dark kamança
    tremolo(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, bar = beat * 4, root = sp.root, live = [], lp = bq(c, "lowpass", 700, 0.5), am = gn(c, 0.5), lvl = gn(c); lp.connect(am); am.connect(lvl); lvl.connect(out);
      lvl.gain.setValueAtTime(0, E.t0); lvl.gain.linearRampToValueAtTime(0.06, E.t0 + 6);
      [[root / 2, -6], [root / 2, 7], [cents(root / 2, 150), 0], [root * 0.75, 4]].forEach(([f, d]) => { const o = osc(c, "sawtooth", f, E.t0); o.detune.value = d; o.connect(lp); o.start(E.t0); live.push(o); });
      live.push(lfo(c, 6.5, 0.45, am.gain, E.t0), lfo(c, 0.07, 250, lp.frequency, E.t0));
      const st = { deg: 0 }; let next = E.t0 + 0.5, barN = 0, leadUntil = E.t0 + 5;
      return {
        tick(until) {
          while (next < until) {
            const t = next; if (chance(0.4)) I.daf(E, out, t, 0.45, true);
            if (t >= leadUntil && chance(0.5)) leadUntil = phrase(E, out, st, t, "cahargah", pick([0, 2, 4]), "kam", { tonic: root, lo: -2, hi: 7, speed: 0.75, v: 0.6 }) + rr(4, 9);
            next += bar; barN++;
          }
        }, stop(t) { stopAll(live, t); }
      };
    },
    // hope: rising pad chords in a bright tempered Rast, gentle piano arpeggios, a bell now and then
    pad_piano(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, bar = beat * 4, tonic = sp.root, prog = [0, 4, 5, 3], lp = bq(c, "lowpass", 1500 + sp.bright * 2500, 0.4); lp.connect(out);
      let next = E.t0 + 0.2, k = 0;
      return {
        tick(until) {
          while (next < until) {
            const t = next, d = prog[Math.floor(k / 2) % prog.length], ch = triad(tonic, "major", d);
            if (k % 2 === 0) I.pad(E, lp, t, [ch[0] / 2, ...ch], bar * 2.1, 0.012, sp.bright, 2.5);
            if (chance(0.75)) { const up = [...ch, ch[0] * 2, ch[1] * 2]; const n = ri(3, 5); for (let i = 0; i < n; i++) (sp.box ? I.box : I.piano)(E, lp, t + i * beat / 2 + beat * pick([0, 1]), up[i] * (sp.box ? 1 : 2), rr(0.35, 0.55), beat * 2); }
            if (chance(0.2)) I.bell(E, lp, t + beat * 3, ch[2] * 4, 0.35, rr(-0.5, 0.5));
            next += bar; k++;
          }
        }, stop() { }
      };
    },
    // nostalgia: slow worn Rhodes chords on D-Şur, a tar in Segah remembering, faint tape crackle
    nostalgia(E, out, sp) {
      const c = E.ctx, beat = 60 / sp.bpm, bar = beat * 4, live = [], epB = gn(c, 0.8), lp = bq(c, "lowpass", 1700 + sp.bright * 1200, 0.5); epB.connect(lp); lp.connect(out);
      const cr = src(c, crackle(c), true), crh = bq(c, "highpass", 1800, 0.5), crg = gn(c, 0.03); cr.connect(crh); crh.connect(crg); crg.connect(out); cr.start(E.t0, rr(0, 3)); live.push(cr);
      const st = { deg: 0 }; let next = E.t0 + 0.2, sect = [], leadUntil = E.t0 + bar;
      return {
        tick(until) {
          while (next < until) {
            if (!sect.length) sect = pick(FU).map(([r, q]) => ({ r, q }));
            const t = next, ch = sect.shift(), vs = voicing(ch.r, ch.q), det = rr(-8, 8);
            vs.forEach((m, i) => I.ep(E, epB, t + i * 0.03, m, rr(0.35, 0.5), bar * 0.9, det));
            I.bass(E, out, t, bassNote(ch.r), 0.5, bar * 0.8);
            if (t >= leadUntil && chance(0.55)) leadUntil = phrase(E, out, st, t + beat, "segah", pick([0, 2, 4]), sp.stage === "child" ? "box" : "tar", { tonic: 293.66, lo: -2, hi: 8, speed: 0.7, v: 0.7 }) + rr(3, 7);
            next += bar;
          }
        }, stop(t) { stopAll(live, t); }
      };
    },
    // calm: breathing pads, bells and singing bowls over a faint Şur drone
    ambient(E, out, sp) {
      const c = E.ctx, live = [], lp = bq(c, "lowpass", 900 + sp.bright * 800, 0.2), br = gn(c, 0.8); lp.connect(br); br.connect(out); live.push(lfo(c, 0.023, 300, lp.frequency, E.t0));
      const dl = bq(c, "lowpass", 500, 0.4), dg = gn(c); dl.connect(dg); dg.connect(out); dg.gain.setValueAtTime(0, E.t0); dg.gain.linearRampToValueAtTime(0.05, E.t0 + 6);
      [[sp.root / 2, "triangle", 0.12], [sp.root * 0.75, "sine", 0.08]].forEach(([f, ty, g]) => { const o = osc(c, ty, f, E.t0), og = gn(c, g); o.connect(og); og.connect(dl); o.start(E.t0); live.push(o); });
      const CH = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 64], [43, 50, 54, 57, 61], [52, 55, 59, 62, 66], [45, 52, 59, 62, 66]], PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
      let ci = 0, nextChord = E.t0, nextBell = E.t0 + rr(2, 5), nextBowl = E.t0 + rr(12, 25);
      return {
        tick(until) {
          while (nextChord < until) { ci = (ci + pick([1, 2, 3, 4])) % CH.length; I.pad(E, lp, nextChord, CH[ci].map(mtof).slice(0, 4), 18, 0.01, 0.3, 5); nextChord += 20; }
          while (nextBell < until) { const n = ri(1, 3); let x = nextBell, i = ri(2, PENTA.length - 1); for (let k = 0; k < n; k++) { (sp.box ? (E2, o, t, f, v) => I.box(E2, o, t, f / 2, v, 1) : I.bell)(E, br, x, mtof(PENTA[i]), rr(0.45, 0.9), rr(-0.6, 0.6)); x += rr(0.5, 1.3); i = Math.max(0, i - ri(1, 2)); } nextBell = x + rr(4, 9); }
          while (nextBowl < until) { I.bowl(E, br, nextBowl, pick([146.83, 220, 293.66]), rr(0.5, 0.9)); nextBowl += rr(30, 60); }
        }, stop(t) { stopAll(live, t); }
      };
    }
  };

  // ---------- event cues: short compositions that then hand back to the bed ----------
  // a plan: [time, fn] steps executed by the look-ahead scheduler (no audio nodes exist before they are needed)
  function Plan(end) { const q = []; return { end, live: [], at(t, fn) { q.push([t, fn]); }, tick(until) { q.sort((a, b) => a[0] - b[0]); while (q.length && q[0][0] < until) { const [t, fn] = q.shift(); if (t < this.end + 0.5) fn(t); } }, stop(t) { q.length = 0; stopAll(this.live, t); } }; }
  const drone = (E, out, P, t, fs, lvl, end, f = 600) => { const c = E.ctx, lp = bq(c, "lowpass", f, 0.4), g = gn(c); lp.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 3); g.gain.setTargetAtTime(0, end - 4, 1.4); fs.forEach(([fr, ty, k]) => { const o = osc(c, ty, fr, t), og = gn(c, k); o.connect(og); og.connect(lp); o.start(t); o.stop(end + 2); P.live.push(o); }); };
  const CUEG = {
    // wedding / Novruz / bayram: 6/8 daf, a drone, a zurna or tar leading through a rising arc
    fest(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), e8 = o.e8 || 0.2, root = o.tonic || 293.66, st = { deg: 0 }, ARC = [0, 2, 4, 4, 7, 4, 2, 0];
      drone(E, out, P, t0, [[root / 4, "sawtooth", 0.05], [root / 2, "triangle", 0.12], [root * 0.75, "triangle", 0.06]], 0.14, P.end);
      for (let t = t0 + 1.2, b = 0; t < P.end - 3; t += e8 * 6, b++) { const k = Math.min(1, b / 3, (P.end - 3 - t) / 4) * (o.daf || 1); P.at(t, x => { I.daf(E, out, x, 0.75 * k, true); I.daf(E, out, x + 3 * e8, 0.5 * k, false); I.daf(E, out, x + 5 * e8, 0.35 * k, false); if (o.claps && b % 2) I.daf(E, out, x + 4 * e8, 0.22 * k, false); }); }
      let t = t0 + 2.4, i = 0; const lead = o.lead || "zurna";
      const step = x => { if (x > P.end - 6) return; const inst = lead === "mix" ? (i % 2 ? "tar" : "zurna") : lead; const end = phrase(E, out, st, x, "rast", ARC[i % ARC.length], inst, { tonic: root, lo: -2, hi: 9, speed: o.speed || 1.3, v: o.v || 0.9 }); i++; P.at(end + rr(0.3, 1.1), step); };
      P.at(t, step); return P;
    },
    // birth / birthday / new year: a music box, a soft pad; an original lullaby-like motif that repeats with variations
    lull(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), beat = o.beat || 0.62, tonic = o.tonic || 392, mode = PM[o.mode || "major"], prog = o.prog || [0, 3, 0, 4];
      const motif = [2, 4, 3, 2, 1, 2, 0], rh = [1, 1, 1, 1.5, 0.5, 1, 3];
      for (let bar = 0, t = t0 + 0.8; t < P.end - 4; bar++, t += beat * 6) {
        const d = prog[bar % prog.length], ch = triad(tonic / 2, o.mode || "major", d);
        P.at(t, x => I.pad(E, out, x, ch, beat * 6.2, 0.008, 0.45, 2));
        const shift = bar % 4 === 2 ? 2 : bar % 4 === 3 ? -1 : 0;
        P.at(t, x => { let y = x; motif.forEach((m, k) => { if (y < P.end - 3) (o.inst === "bell" ? (E2, ou, tt, f, v) => I.bell(E2, ou, tt, f * 2, v * 0.6, rr(-0.4, 0.4)) : I.box)(E, out, y, degF(tonic / 2, mode, m + shift), 0.7, beat); y += rh[k] * beat * 0.85; }); });
      }
      if (o.shaker) for (let t = t0 + 1; t < P.end - 4; t += beat) P.at(t, x => I.brush(E, out, x, 0.5));
      return P;
    },
    // funeral / end of life / old age: a low Segah drone, a slow kamança or ney lament, a distant toll
    lament(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), root = o.tonic || 220, st = { deg: 0 };
      drone(E, out, P, t0, [[root / 2, "triangle", 0.12], [root * 0.75, "sine", 0.08], [root / 2 * 1.002, "sine", 0.08]], 0.16, P.end, 520);
      (o.tolls || [2, 16, 31]).forEach(x => { if (t0 + x < P.end - 3) P.at(t0 + x, t => I.bell(E, out, t, root / 2, 0.55, 0)); });
      let i = 0; const step = x => { if (x > P.end - 9) return; const end = phrase(E, out, st, x, o.mode || "segah", [0, 2, 0, 3, 0][i++ % 5], o.inst || "kam", { tonic: root, lo: -2, hi: 6, speed: o.speed || 0.55, v: 0.85, forud: x > P.end - 18 }); P.at(end + rr(2, 4), step); };
      P.at(t0 + 3.5, step); return P;
    },
    // romance, reconciliation, graduation, hope, heartbreak, job loss: chords with a melody; the filter can open (warmth returning) or close
    chords(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), c = E.ctx, beat = o.beat || 0.9, bar = beat * 4, tonic = o.tonic || 220, lp = bq(c, "lowpass", o.f0 || 1600, 0.4); lp.connect(out);
      if (o.f1) { lp.frequency.setValueAtTime(o.f0, t0); lp.frequency.exponentialRampToValueAtTime(o.f1, t0 + sp.dur * 0.6); }
      const st = { deg: 2 }; let k = 0;
      for (let t = t0 + 0.3; t < P.end - 3; t += bar * 2, k++) { const ch = triad(tonic, o.mode, o.prog[k % o.prog.length]); P.at(t, x => I.pad(E, lp, x, [ch[0] / 2, ...ch], bar * 2.1, 0.013, 0.5, 2.4)); if (o.arp) P.at(t + beat, x => { for (let i = 0; i < 4; i++) I.piano(E, lp, x + i * beat / 2, ch[i % 3] * 2, 0.4, beat * 2); }); }
      if (o.bells) P.at(t0 + 0.5, x => [0, 2, 4, 7].forEach((d, i) => I.bell(E, lp, x + i * 0.22, degF(tonic * 2, PM[o.mode], d), 0.5, -0.3 + i * 0.2)));
      const step = x => { if (x > P.end - 6) return; const end = phrase(E, lp, st, x, o.melMode || o.mode, pick(o.centers || [2, 4, 4, 2]), o.inst || "piano", { tonic: tonic * 2, lo: -1, hi: 9, speed: o.speed || 0.7, v: 0.8 }); P.at(end + beat * ri(1, 3), step); };
      P.at(t0 + (o.leadAt || 2.5), step); return P;
    },
    // career / business / family: a short jazz turn-around, optional walking bass and brushes, a tar or vibes figure
    jazzy(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), beat = 60 / (o.bpm || 84), bar = beat * 4, prog = o.prog || [[2, "m9"], [7, "d13"], [0, "M9"], [0, "M9"]], st = { deg: 0 };
      let t = t0 + 0.2; for (let i = 0; t < P.end - 2.5; i++, t += bar) {
        const ch = prog[i % prog.length]; P.at(t, x => { voicing(ch[0], ch[1]).forEach((m, j) => I.ep(E, out, x + j * 0.02, m, 0.55, bar * 0.9)); I.bass(E, out, x, bassNote(ch[0]), 0.8, beat * 1.8); if (o.walk) I.bass(E, out, x + 2 * beat, bassNote(ch[0]) + 7 > 45 ? bassNote(ch[0]) - 5 : bassNote(ch[0]) + 7, 0.6, beat * 1.5); if (o.drums) { I.brush(E, out, x + beat, 0.8); I.brush(E, out, x + 3 * beat, 0.8); [0, 1, 2, 3].forEach(b => I.ride(E, out, x + b * beat, 0.6)); } });
      }
      P.at(t0 + bar * 0.5, x => { if (o.inst === "tar") phrase(E, out, st, x, "rast12", 4, "tar", { tonic: 349.23, lo: 0, hi: 8, speed: 1, v: 0.8 }); else [0, 2, 4, 7, 9].forEach((d, i) => I.vibes(E, out, x + i * beat * 0.5, 65 + [0, 4, 7, 12, 14][i], 0.7, beat)); });
      return P;
    },
    // argument / decision / crisis: a held low tone, slow far heartbeats, a dissonant shimmer that swells and recedes
    tension(E, out, t0, sp, o) {
      const P = Plan(t0 + sp.dur), root = o.tonic || 110;
      drone(E, out, P, t0, [[root / 2, "sawtooth", 0.05], [cents(root / 2, 150), "triangle", 0.12], [root * 0.708, "sine", 0.08]], o.lvl || 0.14, P.end, 420);
      P.at(t0 + 0.5, x => I.pad(E, out, x, [root * 4, cents(root * 4, 100), cents(root * 4, 600)], sp.dur * 0.6, 0.004, 0.25, sp.dur * 0.3));
      if (o.beats) for (let t = t0 + 1.5, n = 0; t < P.end - 2; t += o.beats, n++) P.at(t, x => { I.thump(E, out, x, 0.35 + Math.min(0.25, n * 0.02)); I.thump(E, out, x + 0.3, 0.22); });
      if (o.ticks) for (let t = t0 + 1; t < P.end - 2; t += 0.5) P.at(t, x => I.click(E, out, x, 2600, 0.03, 0));
      P.at(t0 + 2, x => I.swell(E, out, x, 300, sp.dur * 0.6, 0.06));
      return P;
    },
    // good news: a quick rising bell figure over a warm swell
    sting(E, out, t0, sp) { const P = Plan(t0 + sp.dur); P.at(t0, x => { I.pad(E, out, x, triad(293.66, "major", 0), 3.2, 0.02, 0.6, 0.8); [0, 2, 4, 7, 9, 11].forEach((d, i) => I.bell(E, out, x + 0.1 + i * 0.11, degF(587.33, PM.major, d), 0.55, -0.5 + i * 0.2)); }); return P; }
  };
  // which builder plays which cue (with its parameters)
  const CUEMAP = {
    wedding: ["fest", { lead: "zurna", claps: true, speed: 1.35 }], novruz: ["fest", { lead: "tar", e8: 0.21, daf: 0.85, speed: 1.2 }], bayram: ["fest", { lead: "tar", e8: 0.24, daf: 0.6, speed: 0.95, v: 0.8 }],
    birth: ["lull", { tonic: 392, beat: 0.66 }], birthday: ["lull", { tonic: 523.25, beat: 0.42, mode: "rast12", shaker: true }], newyear: ["lull", { tonic: 523.25, beat: 0.5, inst: "bell", prog: [0, 5, 3, 4], shaker: true }],
    funeral: ["lament", {}], end: ["lament", { tolls: [1, 20, 42], speed: 0.5 }], old_age: ["lament", { inst: "ney", mode: "segah", tolls: [], tonic: 293.66, speed: 0.7 }],
    proposal: ["chords", { mode: "minor", melMode: "bayati", prog: [0, 5, 3, 4], inst: "kam", tonic: 220, speed: 0.75 }], romance: ["chords", { mode: "minor", melMode: "bayati", prog: [0, 5, 3, 4], inst: "piano", tonic: 220, arp: true }],
    reconcile: ["chords", { mode: "major", prog: [0, 3, 0, 4], inst: "piano", tonic: 196, f0: 450, f1: 2600, speed: 0.6 }], hope_rise: ["chords", { mode: "major", prog: [0, 3, 4, 0], inst: "piano", tonic: 220, arp: true, f0: 800, f1: 2400 }],
    graduation: ["chords", { mode: "major", prog: [0, 4, 5, 3], inst: "tar", melMode: "rast12", tonic: 220, bells: true, speed: 1 }], family: ["jazzy", { inst: "tar", bpm: 72 }],
    divorce: ["chords", { mode: "minor", melMode: "shur", prog: [0, 5, 3, 0], inst: "piano", tonic: 196, f0: 1800, f1: 700, centers: [4, 2, 0], speed: 0.55 }],
    heartbreak: ["chords", { mode: "minor", melMode: "shur", prog: [0, 3, 0, 4], inst: "piano", tonic: 220, f0: 1600, f1: 800, centers: [4, 2, 0], speed: 0.6 }],
    job_loss: ["chords", { mode: "minor", melMode: "shur", prog: [0, 3, 5, 4], inst: "piano", tonic: 196, f0: 1500, f1: 650, centers: [4, 3, 2, 0], speed: 0.6 }],
    career: ["jazzy", {}], business: ["jazzy", { walk: true, drums: true, bpm: 92 }],
    argument: ["tension", { beats: 1.4, lvl: 0.1 }], decision: ["tension", { ticks: true, lvl: 0.08 }], crisis: ["tension", { beats: 1.1, tonic: 98 }], good_news: ["sting", {}]
  };

  // ---------- ambience layers ----------
  const AMBG = {};
  const bed = (E, out, buf, ft, f, q, g, mod) => { const c = E.ctx, s = src(c, buf(c), true), b = bq(c, ft, f, q), a = gn(c, g); s.connect(b); b.connect(a); a.connect(out); s.start(E.t0, rr(0, 3)); if (mod) mod(a, b); return s; };
  // a layer = continuous beds + sporadic one-shots; every one-shot passes the voice limiter
  function layer(E, out, beds, shots) {
    const live = beds.map(f => f(E, out)).filter(Boolean), nx = shots.map(s => E.t0 + rr(s.first ? s.first[0] : 0, s.first ? s.first[1] : s.every[1]));
    return { tick(until) { shots.forEach((s, i) => { while (nx[i] < until) { s.fn(E, out, nx[i]); nx[i] += rr(s.every[0], s.every[1]); } }); }, stop(t) { stopAll(live, t); } };
  }
  // slow random level / filter motion for continuous beds (wind gusts, crowd waves)
  function wander(E, out, buf, ft, f0, f1, q, g0, g1, every) {
    const c = E.ctx, s = src(c, buf(c), true), b = bq(c, ft, (f0 + f1) / 2, q), a = gn(c, (g0 + g1) / 2), p = pan(c, 0); s.connect(b); b.connect(a); a.connect(p); p.connect(out); s.start(E.t0, rr(0, 3));
    let n = E.t0; return { node: s, tick(until) { while (n < until) { b.frequency.setTargetAtTime(rr(f0, f1), n, rr(0.8, 2)); a.gain.setTargetAtTime(rr(g0, g1), n, rr(0.7, 1.8)); if (p.pan) p.pan.setTargetAtTime(rr(-0.5, 0.5), n, 3); n += rr(every[0], every[1]); } } };
  }
  function layerW(E, out, wanders, beds, shots) { const ws = wanders.map(w => wander(E, out, ...w)), L = layer(E, out, beds || [], shots || []); return { tick(u) { ws.forEach(w => w.tick(u)); L.tick(u); }, stop(t) { ws.forEach(w => { try { w.node.stop(t); } catch (e) { } }); L.stop(t); } }; }
  const drops = (E, out, rate, lp, g) => { const c = E.ctx, tx = rainTex(c), f = bq(c, "lowpass", lp, 0.5), a = gn(c, g); f.connect(a); a.connect(out); const s = src(c, tx, true); s.playbackRate.value = rate; s.connect(f); s.start(E.t0, rr(0, 6)); return s; };
  const thunderAt = (E, out, t, lvl) => { if (!E.can(t, 8)) return; const c = E.ctx, s = src(c, brown(c), true), l = bq(c, "lowpass", rr(110, 200), 0.7), a = gn(c); s.connect(l); l.connect(a); a.connect(out); s.start(t, rr(0, 3)); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(rr(0.5, 0.8) * lvl, t + rr(0.6, 1.4)); a.gain.setTargetAtTime(0.25 * lvl, t + 1.6, 0.8); a.gain.linearRampToValueAtTime(rr(0.4, 0.6) * lvl, t + 3); a.gain.setTargetAtTime(0, t + 3.2, 1.6); s.stop(t + 12); };
  const chirp = (E, out, t, f0, f1, d, g, p) => { if (!E.can(t, d)) return; const c = E.ctx, o = osc(c, "sine", f0, t), a = gn(c), pn = pan(c, p); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.7); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + d * 0.25); a.gain.linearRampToValueAtTime(0, t + d); o.connect(a); a.connect(pn); pn.connect(out); o.start(t); o.stop(t + d + 0.02); };
  const voiceLike = (E, out, t, f, dur, g, type, glide, form) => { if (!E.can(t, dur)) return; const c = E.ctx, o = osc(c, type || "sawtooth", f, t), b = bq(c, "bandpass", form || 800, 2), lp = bq(c, "lowpass", 1800, 0.5), a = gn(c), v = osc(c, "sine", 5.5, t), vg = gn(c, f * 0.02); v.connect(vg); vg.connect(o.frequency); if (glide) o.frequency.linearRampToValueAtTime(f * glide, t + dur); o.connect(b); b.connect(lp); lp.connect(a); a.connect(out); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + dur * 0.15); a.gain.setTargetAtTime(0, t + dur * 0.7, dur * 0.12); o.start(t); v.start(t); o.stop(t + dur + 0.3); v.stop(t + dur + 0.3); };
  Object.assign(AMBG, {
    rain: E => layer(E, E.L, [(E2, o) => bed(E2, o, pink, "bandpass", 2600, 0.4, 0.28), (E2, o) => drops(E2, o, 1, 7000, 0.8)], []),
    rain_heavy: E => layer(E, E.L, [(E2, o) => bed(E2, o, pink, "bandpass", 1800, 0.35, 0.5), (E2, o) => bed(E2, o, brown, "lowpass", 300, 0.5, 0.25), (E2, o) => drops(E2, o, 1, 7500, 0.9), (E2, o) => drops(E2, o, 0.83, 6000, 0.7)], []),
    // indoors: the rain is outside the glass (muffled), only the taps on the window are crisp
    rain_window: E => layer(E, E.L, [(E2, o) => bed(E2, o, pink, "lowpass", 1100, 0.4, 0.4), (E2, o) => drops(E2, o, 0.7, 2600, 0.6)], [{ every: [0.05, 0.5], fn: (E2, o, t) => I.click(E2, o, t, rr(2500, 5200), rr(0.03, 0.12), rr(-0.7, 0.7)) }]),
    drip: E => layer(E, E.L, [], [{ every: [0.7, 2.6], fn: (E2, o, t) => chirp(E2, o, t, rr(1400, 2600), rr(700, 1100), 0.07, 0.12, rr(-0.5, 0.5)) }]),
    thunder: E => layer(E, E.L, [], [{ first: [4, 14], every: [35, 110], fn: (E2, o, t) => thunderAt(E2, o, t, 1) }]),
    wind_breeze: E => layerW(E, E.L, [[pink, "bandpass", 260, 600, 0.9, 0.15, 0.45, [2, 5]]]),
    wind_strong: E => layerW(E, E.L, [[pink, "bandpass", 300, 1000, 0.9, 0.3, 1.0, [1.5, 4]], [white, "bandpass", 600, 1600, 9, 0, 0.09, [1.5, 3.5]]]),
    storm: E => layerW(E, E.L, [[pink, "bandpass", 350, 1300, 0.8, 0.5, 1.1, [1, 3]], [white, "bandpass", 700, 1900, 10, 0.02, 0.12, [1, 3]], [brown, "lowpass", 120, 260, 0.6, 0.3, 0.7, [2, 5]]]),
    trees: E => layerW(E, E.L, [[white, "highpass", 2200, 4200, 0.6, 0.01, 0.07, [1.5, 4]]]),
    wind_window: E => layerW(E, E.L, [[pink, "bandpass", 450, 900, 14, 0.05, 0.3, [2.5, 6]], [brown, "lowpass", 150, 250, 0.5, 0.1, 0.25, [3, 6]]]),
    winter_air: E => layerW(E, E.L, [[white, "highpass", 4500, 7000, 0.5, 0.004, 0.02, [3, 7]], [brown, "lowpass", 200, 400, 0.5, 0.06, 0.16, [3, 7]]]),
    birds: E => layer(E, E.L, [], [{ every: [1.5, 6], fn: (E2, o, t) => { const sp = pick([[rr(3200, 4200), 1.35, 0.07, 0.09, ri(3, 6)], [rr(4500, 5600), 0.7, 0.11, 0.16, ri(2, 4)], [rr(2400, 3000), 1.15, 0.22, 0.3, ri(1, 3)]]), p = rr(-0.8, 0.8), g = rr(0.06, 0.16); let x = t; for (let k = 0; k < sp[4]; k++) { chirp(E2, o, x, sp[0], sp[0] * sp[1], sp[2], g, p); x += sp[2] + sp[3]; } } }]),
    crickets: E => layer(E, E.L, [], [0, 1, 2].map(i => ({ every: [0.6, 1.4], fn: (E2, o, t) => { if (!E2.can(t, 0.3)) return; const c = E2.ctx, f = 4300 + i * 260, ob = osc(c, "sine", f, t), a = gn(c), pn = pan(c, -0.6 + i * 0.6); ob.connect(a); a.connect(pn); pn.connect(o); a.gain.setValueAtTime(0, t); for (let k = 0; k < 4; k++) { a.gain.setValueAtTime(0.05, t + k * 0.05); a.gain.setValueAtTime(0, t + k * 0.05 + 0.025); } ob.start(t); ob.stop(t + 0.25); } }))),
    cicadas: E => layerW(E, E.L, [[white, "bandpass", 5200, 6800, 3, 0.02, 0.09, [3, 7]]]),
    traffic: E => layerW(E, E.L, [[brown, "lowpass", 250, 500, 0.5, 0.35, 0.6, [3, 6]]], [], [{ every: [2.5, 7], fn: (E2, o, t) => { if (!E2.can(t, 5)) return; const c = E2.ctx, s = src(c, pink(c), true), b = bq(c, "bandpass", 500, 0.8), a = gn(c), p = pan(c, -0.9), d = rr(3, 5.5), dir = chance(0.5) ? 1 : -1; s.connect(b); b.connect(a); a.connect(p); p.connect(o); if (p.pan) { p.pan.setValueAtTime(-0.9 * dir, t); p.pan.linearRampToValueAtTime(0.9 * dir, t + d); } b.frequency.setValueAtTime(700, t); b.frequency.linearRampToValueAtTime(380, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(rr(0.15, 0.35), t + d * 0.5); a.gain.linearRampToValueAtTime(0, t + d); s.start(t, rr(0, 3)); s.stop(t + d + 0.1); } }, { every: [40, 90], fn: (E2, o, t) => { if (!E2.can(t, 0.6)) return; const c = E2.ctx, lp = bq(c, "lowpass", 1100, 0.5), a = gn(c); lp.connect(a); a.connect(o); [392, 415].forEach(f => { const x = osc(c, "square", f, t); x.connect(lp); x.start(t); x.stop(t + 0.35); }); env(a.gain, t, 0.02, 0.02, 0.15, 0.6, t + 0.3, 0.04); } }]),
    crowd: E => layerW(E, E.L, [[pink, "bandpass", 300, 600, 1.6, 0.08, 0.28, [0.15, 0.4]], [pink, "bandpass", 600, 1200, 1.8, 0.05, 0.22, [0.15, 0.35]], [pink, "bandpass", 1100, 2000, 2, 0.02, 0.1, [0.12, 0.3]]]),
    children: E => layerW(E, E.L, [[pink, "bandpass", 700, 1500, 2, 0.04, 0.2, [0.12, 0.3]], [pink, "bandpass", 1500, 2800, 2.2, 0.02, 0.1, [0.1, 0.25]]], [], [{ every: [3, 9], fn: (E2, o, t) => voiceLike(E2, o, t, rr(380, 560), rr(0.3, 0.6), 0.03, "triangle", rr(0.8, 1.3), 1500) }]),
    transport: E => layerW(E, E.L, [[brown, "lowpass", 90, 160, 0.6, 0.6, 0.9, [2, 4]]], [], [{ every: [1.2, 1.5], fn: (E2, o, t) => { I.thump(E2, o, t, 0.25); I.thump(E2, o, t + 0.16, 0.2); } }, { first: [10, 20], every: [30, 60], fn: (E2, o, t) => { [659, 523].forEach((f, i) => chirp(E2, o, t + i * 0.5, f, f, 0.45, 0.04, 0)); } }]),
    farm: E => layer(E, E.L, [], [{ first: [2, 6], every: [6, 16], fn: (E2, o, t) => {
      const k = pick(["sheep", "cow", "dog", "rooster", "hen"]), p = rr(-0.8, 0.8), out = gn(E2.ctx, 1), pn = pan(E2.ctx, p); out.connect(pn); pn.connect(o);
      if (k === "sheep") voiceLike(E2, out, t, rr(330, 420), 0.7, 0.05, "sawtooth", 0.95, 900);
      else if (k === "cow") voiceLike(E2, out, t, rr(105, 125), 1.6, 0.06, "sawtooth", 0.85, 450);
      else if (k === "dog") for (let i = 0; i < ri(2, 3); i++) voiceLike(E2, out, t + i * 0.32, rr(420, 520), 0.13, 0.05, "sawtooth", 0.7, 1100);
      else if (k === "rooster") voiceLike(E2, out, t, rr(560, 640), 1.2, 0.035, "sawtooth", 0.75, 1400);
      else for (let i = 0; i < ri(3, 6); i++) chirp(E2, out, t + i * 0.18, rr(900, 1300), rr(700, 900), 0.08, 0.04, p);
    } }]),
    field: E => layerW(E, E.L, [[pink, "bandpass", 300, 700, 0.8, 0.12, 0.35, [2.5, 6]], [white, "highpass", 3000, 5000, 0.6, 0.005, 0.03, [2, 5]]]),
    room: E => layer(E, E.L, [(E2, o) => bed(E2, o, brown, "lowpass", 170, 0.5, 0.22), (E2, o) => { const c = E2.ctx, x = osc(c, "sine", 100, E2.t0), g = gn(c, 0.004); x.connect(g); g.connect(o); x.start(E2.t0); return x; }], []),
    kitchen: E => layer(E, E.L, [], [{ every: [2.5, 8], fn: (E2, o, t) => { for (let i = 0, n = ri(1, 3); i < n; i++) I.clink(E2, o, t + i * rr(0.08, 0.25), rr(0.5, 1), rr(-0.4, 0.4)); } }, { first: [8, 20], every: [25, 60], fn: (E2, o, t) => I.swell(E2, o, t, 2600, rr(1.5, 3), 0.05, white) }]),
    tv: E => { const c = E.ctx, lp = bq(c, "lowpass", 1100, 0.5); lp.connect(E.L); return layerW(E, lp, [[pink, "bandpass", 350, 900, 2, 0.02, 0.28, [0.1, 0.28]]]); },
    clock: E => { let n = 0; return layer(E, E.L, [], [{ every: [1, 1], first: [0.2, 0.4], fn: (E2, o, t) => I.click(E2, o, t, n++ % 2 ? 3400 : 2700, 0.09, 0.2) }]); },
    office: E => layerW(E, E.L, [[pink, "lowpass", 250, 350, 0.5, 0.15, 0.2, [5, 9]]], [], [{ every: [3, 8], fn: (E2, o, t) => { let x = t; const p = rr(-0.6, 0.6); for (let i = 0, n = ri(6, 18); i < n; i++) { I.click(E2, o, x, rr(1800, 3000), rr(0.05, 0.1), p); x += rr(0.06, 0.18); } } }]),
    cutlery: E => layer(E, E.L, [], [{ every: [0.8, 3], fn: (E2, o, t) => I.clink(E2, o, t, rr(0.4, 0.9), rr(-0.8, 0.8)) }]),
    monitor: E => layer(E, E.L, [], [{ every: [0.95, 1.05], fn: (E2, o, t) => chirp(E2, o, t, 988, 988, 0.12, 0.025, 0.3) }]),
    prison: E => layer(E, E.L, [(E2, o) => bed(E2, o, brown, "lowpass", 140, 0.5, 0.25)], [{ first: [3, 8], every: [12, 30], fn: (E2, o, t) => { if (!E2.can(t, 3)) return; const c = E2.ctx, s = hit(c, white(c), t, 0.5), b = bq(c, "bandpass", rr(150, 260), 9), a = gn(c), w = gn(c, 0.9); s.connect(b); b.connect(a); a.connect(o); a.connect(w); w.connect(E2.verb); env(a.gain, t, 0.003, rr(0.25, 0.45), 0.25, 0); } }, { every: [6, 14], fn: (E2, o, t) => { for (let i = 0; i < ri(3, 6); i++) I.click(E2, o, t + i * 0.55, 600, 0.05, rr(-0.5, 0.5)); } }]),
    claps: E => layer(E, E.L, [], [{ every: [0.42, 0.42], fn: (E2, o, t) => { for (let i = 0; i < 2; i++) I.click(E2, o, t + rr(0, 0.03), rr(1200, 2000), 0.14, rr(-0.7, 0.7)); } }]),
    sea: E => {
      const c = E.ctx, live = [], L = [], out = E.L;
      [-0.55, 0.55].forEach(p => { const s = src(c, pink(c), true), lp = bq(c, "lowpass", 300, 0.5), g = gn(c, 0.12), pn = pan(c, p), fs = src(c, white(c), true), fh = bq(c, "highpass", 2600, 0.5), fg = gn(c); s.connect(lp); lp.connect(g); g.connect(pn); pn.connect(out); fs.connect(fh); fh.connect(fg); fg.connect(pn); s.start(E.t0, rr(0, 4)); fs.start(E.t0, rr(0, 3)); live.push(s, fs); L.push({ lp, g, fg, next: E.t0 + (p < 0 ? 0 : rr(3, 5)) }); });
      live.push(bed(E, out, brown, "lowpass", 260, 0.5, 0.25));
      return { tick(until) { L.forEach(l => { while (l.next < until) { const t = l.next, d = rr(7, 12), pk = rr(0.45, 0.9), up = d * rr(0.32, 0.45); l.lp.frequency.setTargetAtTime(rr(900, 1700), t, up / 2.5); l.lp.frequency.setTargetAtTime(280, t + up, (d - up) / 3); l.g.gain.setTargetAtTime(pk, t, up / 2.5); l.g.gain.setTargetAtTime(0.1, t + up, (d - up) / 3); l.fg.gain.setTargetAtTime(pk * 0.22, t + up * 0.8, 0.35); l.fg.gain.setTargetAtTime(0, t + up + 0.8, (d - up) / 4); l.next = t + d * rr(1.4, 1.8); } }); }, stop(t) { stopAll(live, t); } };
    },
    gulls: E => layer(E, E.L, [], [{ every: [6, 15], fn: (E2, o, t) => { const p = rr(-0.8, 0.8); for (let i = 0; i < ri(2, 4); i++) chirp(E2, o, t + i * 0.32, rr(1700, 2100), rr(1100, 1300), 0.25, 0.035, p); } }]),
    stadium: E => layerW(E, E.L, [[pink, "bandpass", 500, 900, 0.7, 0.25, 0.6, [2, 6]], [pink, "bandpass", 1200, 2000, 1, 0.05, 0.25, [1, 4]]], [], [{ every: [10, 22], fn: (E2, o, t) => I.swell(E2, o, t, 800, rr(3, 5), 0.35) }])
  });

  // ---------- the engine (one per AudioContext; also used offline for rendering samples) ----------
  function Engine(c, realtime, opts = {}) {
    const E = { ctx: c, realtime, vc: [], max: opts.maxVoices || 56, stats: { notes: 0, dropped: 0, peak: 0, beds: 0, cues: 0 }, bed: null, layers: {}, cue: null, maxLayers: opts.maxLayers || 9 };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.02; comp.release.value = 0.3;
    E.master = gn(c, 1); E.master.connect(comp); comp.connect(c.destination);
    E.music = gn(c, 0.6); E.music.connect(E.master); E.duck = gn(c, 1); E.duck.connect(E.music); E.cueBus = gn(c, 1); E.cueBus.connect(E.music);
    E.amb = gn(c, 0.55); E.amb.connect(E.master); E.ambDuck = gn(c, 1); E.ambDuck.connect(E.amb);
    E.sfx = gn(c, 0.8); E.sfx.connect(E.master); E.ui = gn(c, 0.6); E.ui.connect(E.master);
    E.verb = c.createConvolver(); E.verb.buffer = impulse(c, opts.irLen || 2.2); const wet = gn(c, 0.3); E.verb.connect(wet); wet.connect(E.master);
    const later = (t, fn) => { if (realtime) setTimeout(() => { try { fn(); } catch (e) { } }, Math.max(0, (t - c.currentTime) * 1000 + 200)); };
    // voice limiter: notes that would overlap more than `max` others are skipped (never cut off mid-way)
    E.can = (t, dur) => { const nowT = c.currentTime; if (E.vc.length > 24) E.vc = E.vc.filter(x => x > nowT); let n = 0; for (const x of E.vc) if (x > t) n++; if (n >= E.max) { E.stats.dropped++; return false; } E.vc.push(t + Math.max(0.05, dur)); E.stats.notes++; if (n + 1 > E.stats.peak) E.stats.peak = n + 1; return true; };
    E.holds = t => !!(E.cue && !E.cue.sting && t > E.cue.t0 + 1.5 && t < E.cue.end - 2.5);
    E.active = () => { const t = c.currentTime; return E.vc.filter(x => x > t).length; };
    const VAL = id => (SS() ? SS().VALENCE[String(id).split("_")[0]] : 0) || 0;
    E.setBed = (id, t, fade) => {
      if (E.bed && E.bed.id === id) return false;
      const old = E.bed, sp = id && SS() ? SS().bedSpec(id) : id ? { id, emoId: "calm", stage: "adult", style: "ambient", mode: "shur", root: 146.83, bpm: 50, bright: 0.5, vol: 0.8, tr: 5 } : null;
      fade = fade || (sp ? sp.tr : 4);
      if (old) { // the old bed recedes; if the new mood is darker its warmth drains first (filter closes)
        const g = old.bus.gain; g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t); g.linearRampToValueAtTime(0, t + fade);
        if (VAL(id) < VAL(old.id) - 0.2) { old.tone.frequency.cancelScheduledValues(t); old.tone.frequency.setTargetAtTime(500, t, fade / 3); }
        old.gen.stop(t + fade + 0.2); later(t + fade + 0.5, () => { old.bus.disconnect(); old.send.disconnect(); });
      }
      E.bed = null; if (!sp) return true;
      const bus = gn(c, 0), tone = bq(c, "lowpass", 1200 + sp.bright * 9000, 0.3), send = gn(c, sp.style === "ambient" || sp.style === "piano" ? 0.5 : 0.32);
      bus.connect(tone); tone.connect(E.duck); bus.connect(send); send.connect(E.verb);
      bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(sp.vol, t + fade);
      if (old && VAL(id) > VAL(old.id) + 0.2) { tone.frequency.setValueAtTime(700, t); tone.frequency.setTargetAtTime(1200 + sp.bright * 9000, t + 0.5, fade / 2); } // warmth returns
      // under a full cue the bed rests (its drones keep breathing, no new notes): fewer voices, less CPU, no clutter
      const gen = (BEDG[sp.style] || BEDG.ambient)(Object.assign(Object.create(E), { t0: t + 0.05, can: (t1, d) => E.holds(t1) ? false : E.can(t1, d) }), bus, sp);
      E.bed = { id, bus, tone, send, gen, sp }; E.stats.beds++; return true;
    };
    E.setAmb = (map, t) => {
      map = map || {}; const keys = Object.keys(map).filter(k => AMBG[k] && map[k] > 0).sort((a, b) => map[b] - map[a]).slice(0, E.maxLayers);
      const LIBA = SS() ? SS().LIB.amb : {};
      for (const k of keys) {
        let L = E.layers[k]; const meta = LIBA[k] || { vol: 0.5, tr: 4 }, lvl = map[k] * meta.vol;
        if (!L) { const bus = gn(c, 0); bus.connect(E.ambDuck); const gen = AMBG[k](Object.assign(Object.create(E), { t0: t + 0.02, L: bus })); L = E.layers[k] = { bus, gen }; }
        L.bus.gain.cancelScheduledValues(t); L.bus.gain.setTargetAtTime(lvl, t, (meta.tr || 4) / 3); L.lvl = lvl;
      }
      for (const k of Object.keys(E.layers)) if (!keys.includes(k)) { const L = E.layers[k]; delete E.layers[k]; L.bus.gain.cancelScheduledValues(t); L.bus.gain.setTargetAtTime(0, t, 1.2); L.gen.stop(t + 4.5); later(t + 4.8, () => L.bus.disconnect()); }
    };
    E.playCue = (id, t) => {
      const LIBC = SS() ? SS().LIB.cues : {}, sp = LIBC[id] || { dur: 20, vol: 0.8, pri: 1 }, M = CUEMAP[id]; if (!M) return false;
      if (E.cue && t < E.cue.end - 1 && E.cue.pri > sp.pri) return false; // a more important cue is playing
      if (E.cue) E.stopCue(t);
      const bus = gn(c, 0), send = gn(c, 0.4); bus.connect(E.cueBus); bus.connect(send); send.connect(E.verb);
      bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(sp.vol, t + 0.8); bus.gain.setTargetAtTime(0, t + sp.dur - 3, 1);
      const d = E.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(Math.max(0.0001, d.value), t); d.linearRampToValueAtTime(sp.cat === "stinger" ? 0.45 : 0.12, t + 1.6); d.setValueAtTime(sp.cat === "stinger" ? 0.45 : 0.12, t + sp.dur - 2.5); d.linearRampToValueAtTime(1, t + sp.dur + 3);
      const gen = CUEG[M[0]](Object.assign(Object.create(E), { t0: t }), bus, t + 0.05, sp, M[1]);
      E.cue = { id, t0: t, end: t + sp.dur, pri: sp.pri, gen, bus, amb: sp.amb, sting: sp.cat === "stinger" }; E.stats.cues++; return true;
    };
    E.stopCue = t => { const q = E.cue; if (!q) return; E.cue = null; q.bus.gain.cancelScheduledValues(t); q.bus.gain.setTargetAtTime(0, t, 0.4); q.gen.stop(t + 2); later(t + 2.5, () => q.bus.disconnect()); const d = E.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(Math.max(0.0001, d.value), t); d.linearRampToValueAtTime(1, t + 3); };
    E.tick = until => {
      if (E.bed) E.bed.gen.tick(until); for (const k in E.layers) E.layers[k].gen.tick(until);
      if (E.cue) { E.cue.gen.tick(until); if (realtime && c.currentTime > E.cue.end + 1) { const q = E.cue; E.cue = null; later(c.currentTime + 2, () => q.bus.disconnect()); if (E.onCueEnd) E.onCueEnd(q); } }
    };
    return E;
  }

  // ---------- live controller ----------
  const lowPower = () => { try { return (typeof navigator !== "undefined" && (navigator.hardwareConcurrency || 8) <= 4) || (hasWin && window.matchMedia && matchMedia("(pointer: coarse)").matches); } catch (e) { return false; } };
  const L = { mode: null, snap: null, emo: null, scene: null, bed: null, ambKey: "", amb: {}, act: null, actAt: 0, actUntil: 0, cd: {}, lastCue: 0, switches: 0, bedChanges: 0, cues: [], wantMood: null };
  const nowS = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
  function init() {
    if (ctx || !AC) return !!ctx;
    try {
      try { ctx = new AC({ latencyHint: "playback" }); } catch (e) { ctx = new AC(); }
      const lp = lowPower(); E = Engine(ctx, true, { maxVoices: lp ? 44 : 64, maxLayers: lp ? 6 : 9, irLen: lp ? 1.5 : 2.2 });
      E.onCueEnd = () => { if (L.cueAmb) { L.cueAmb = null; applyAmb(true); } };
      applyGains(true);
      timer = setInterval(() => { try { if (!E || ctx.state !== "running") return; E.tick(ctx.currentTime + 1.5); if (L.act && nowS() > L.actUntil) { L.act = null; observe(); } } catch (e) { } }, 250);
    } catch (e) { ctx = null; E = null; }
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
    if (unlocked || !S.on) return; unlocked = true;
    iosPlayback();
    if (!init()) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    reapply();
  }
  const T = () => ctx.currentTime + 0.05;
  function applyBed(id) {
    L.bed = id; if (!E) return;
    if (E.setBed(S.music ? id : null, T())) { if (S.music) L.bedChanges++; }
  }
  function applyAmb(force) {
    if (!E) return; const map = Object.assign({}, S.amb ? L.amb : {}, S.amb && L.cueAmb ? L.cueAmb : {}), key = JSON.stringify(map);
    if (!force && key === L.ambKey) return; L.ambKey = key; E.setAmb(map, T());
  }
  function reapply() { if (!E) return; const id = L.bed; if (id && (!E.bed || E.bed.id !== id)) applyBed(id); L.ambKey = ""; applyAmb(true); }
  function setScene(sc) {
    const changed = !L.scene || L.scene.key !== sc.key;
    if (changed) { L.switches++; L.scene = sc; }
    else L.scene = sc;
    if (sc.music !== L.bed || (E && !E.bed && S.music)) applyBed(sc.music);
    L.amb = sc.amb; applyAmb(false);
  }
  const MAJOR = new Set(["wedding", "birth", "funeral", "divorce", "crisis", "job_loss", "graduation", "hope_rise"]);
  function cue(id) {
    const SSx = SS(), meta = SSx && SSx.LIB.cues[id]; if (!meta || !CUEMAP[id]) return false;
    const t = nowS(); if (L.cd[id] && t < L.cd[id]) return false;
    if (t - L.lastCue < 6 && meta.pri < 6) return false; // no pile-ups of small cues
    L.cd[id] = t + meta.cd; L.lastCue = t; L.cues.push({ id, at: Math.round(t) }); if (L.cues.length > 30) L.cues.shift();
    if (!E || !S.music || !S.on) return true;
    const ok = E.playCue(id, T());
    if (ok && meta.amb && S.amb) { L.cueAmb = meta.amb; applyAmb(true); }
    return ok;
  }
  // the heart of the adaptive system: called on every render, cheap, idempotent
  function observe() {
    const SSx = SS(); if (!SSx || L.mode !== "game") return;
    let s; try { s = SSx.snapshot(); } catch (e) { s = null; } if (!s) return;
    const prev = L.snap; L.snap = s;
    if (prev && prev.age * 4 + prev.q !== s.age * 4 + s.q && nowS() - L.actAt > 2) L.act = null; // time moved on: back to everyday places
    const evs = prev ? SSx.diff(prev, s) : [];
    L.emo = SSx.nextEmotion(L.emo, s, evs.some(e => MAJOR.has(e.id)));
    const w = SSx.weather(s, SSx.hash(s.id + ":" + (s.age * 4 + s.q))), tod = SSx.timeOfDay(new Date().getHours());
    L.weather = w; L.tod = tod;
    setScene(SSx.scene(s, L.emo, w, tod, L.act && nowS() < L.actUntil ? L.act : null));
    logMark();
    const order = evs.map(e => e.id).sort((a, b) => ((SSx.LIB.cues[b] || {}).pri || 0) - ((SSx.LIB.cues[a] || {}).pri || 0));
    if (order.length) cue(order[0]);
  }
  function mood(id) {
    L.wantMood = id;
    if (id === "start") { L.mode = "start"; L.snap = null; L.amb = {}; L.scene = { key: "start", music: "calm_youth", amb: {} }; applyBed("calm_youth"); applyAmb(false); return; }
    if (id === "end") { L.mode = "end"; L.amb = { room: 0.4 }; applyBed("nostalgia_old"); applyAmb(false); cue("end"); return; }
    L.mode = "legacy"; applyBed((MOODS[id] || MOODS.adult).bed);
  }
  function stage(age) {
    if (SS() && typeof P !== "undefined" && P) { if (L.mode !== "game") { L.mode = "game"; L.snap = null; L.emo = null; } observe(); return; }
    mood(stageMood(age));
  }

  // ---------- effects ----------
  // one enveloped oscillator (legacy SFX)
  function tone(f, t0, dur, o = {}) {
    if (E && !E.can(t0, dur)) return;
    const osc1 = ctx.createOscillator(), g = ctx.createGain();
    osc1.type = o.type || "sine"; osc1.frequency.setValueAtTime(f, t0);
    if (o.to) osc1.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.glide || dur));
    if (o.detune) osc1.detune.value = o.detune;
    const a = o.a || 0.006, peak = o.g || 0.2;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
    osc1.connect(g); out.connect(o.bus || curBus); if (o.wet && E) out.connect(E.verb);
    osc1.start(t0); osc1.stop(t0 + dur + 0.05);
  }
  function bell(f, t0, dur, g = 0.12, bus, wet = true) { [[1, 1], [2.01, 0.45], [2.76, 0.3], [5.4, 0.12]].forEach(([m, k]) => tone(f * m, t0, dur / (m > 2 ? 2 : 1), { g: g * k, a: 0.004, bus, wet })); }
  function noise(t0, dur, o = {}) {
    if (E && !E.can(t0, dur)) return;
    const s = hit(ctx, white(ctx), t0, dur), f = ctx.createBiquadFilter(); f.type = o.ft || "bandpass"; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f || 1200, t0); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime((o.g || 0.15) * 2, t0 + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(o.bus || curBus); if (o.wet && E) g.connect(E.verb);
  }
  const R0 = 293.66; // D4, Şur tonikası
  const FX = {
    tap: t => tone(1250, t, 0.045, { to: 880, g: 0.05, type: "triangle" }),
    action: t => { tone(cents(R0 * 2, 0), t, 0.18, { g: 0.09, type: "triangle", lp: 3500 }); tone(cents(R0 * 2, 700), t + 0.06, 0.26, { g: 0.08, type: "triangle", lp: 3500, wet: true }); },
    quarter: t => { noise(t, 0.42, { f: 300, to: 2200, g: 0.05, q: 1.2 }); bell(cents(R0 * 2, 500), t + 0.18, 1.4, 0.05); },
    bday: t => { [0, 350, 700, 1200, 1550].forEach((c, i) => tone(cents(R0 * 2, c), t + i * 0.09, 0.6, { g: 0.08, type: "triangle", wet: true, lp: 5000 })); for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 2400, t + 0.45 + i * 0.07, 0.25, { g: 0.025, wet: true }); },
    coin: t => { tone(1318.5, t, 0.08, { g: 0.07, type: "square", lp: 4000 }); tone(1975.5, t + 0.07, 0.32, { g: 0.06, type: "square", lp: 4000, wet: true }); },
    spend: t => { tone(560, t, 0.16, { to: 360, g: 0.08, type: "triangle", lp: 2200 }); noise(t, 0.09, { f: 2600, g: 0.03, q: 2 }); },
    ev_everyday: t => { bell(cents(R0 * 2, 0), t, 1.1, 0.07); bell(cents(R0 * 2, 500), t + 0.14, 1.3, 0.06); },
    ev_dramatic: t => { tone(95, t, 1.2, { to: 48, glide: 0.9, g: 0.3, lp: 400 }); noise(t, 0.5, { f: 180, g: 0.1, ft: "lowpass" }); tone(cents(R0, 0), t + 0.12, 2.2, { g: 0.045, type: "sawtooth", lp: 900, a: 0.4, wet: true }); tone(cents(R0, 150), t + 0.12, 2.2, { g: 0.04, type: "sawtooth", lp: 900, a: 0.4, wet: true }); },
    ev_rare: t => { [0, 150, 350, 500, 850, 1200].forEach((c, i) => { tone(cents(R0 * 2, c), t + i * 0.11, 1.6, { g: 0.05, wet: true }); tone(cents(R0 * 2, c), t + i * 0.11, 1.6, { g: 0.03, detune: 9, wet: true }); }); noise(t, 1.6, { f: 6000, to: 9000, g: 0.015, q: 3, wet: true }); },
    ev_joy: t => { tone(300, t, 0.22, { to: 760, glide: 0.18, g: 0.09, type: "triangle" }); tone(990, t + 0.24, 0.08, { g: 0.07 }); tone(1320, t + 0.33, 0.12, { g: 0.07 }); },
    good: t => { tone(cents(R0 * 2, 350), t, 0.22, { g: 0.07, type: "triangle", wet: true }); tone(cents(R0 * 2, 700), t + 0.1, 0.4, { g: 0.07, type: "triangle", wet: true }); },
    bad: t => { tone(cents(R0, 500), t, 0.3, { g: 0.08, type: "triangle", lp: 1400 }); tone(cents(R0, 150), t + 0.16, 0.6, { g: 0.08, type: "triangle", lp: 1100, wet: true }); },
    death: t => { bell(110, t, 5.5, 0.18); bell(cents(110, 150) * 2, t + 1.6, 4.5, 0.06); tone(55, t, 6, { g: 0.08, a: 1.5, lp: 300, wet: true }); },
    page: t => { noise(t, 0.16, { f: 2500, to: 5200, g: 0.05, q: 0.6, ft: "highpass", a: 0.03 }); noise(t + 0.09, 0.12, { f: 1800, g: 0.025, q: 0.7 }); },
  };
  const UI_FX = new Set(["tap", "action", "page"]); // interaction sounds: their own channel and slider
  const VIB = { bday: [30, 60, 30, 60, 50], ev_dramatic: [70], ev_rare: [20, 40, 20, 40, 60], death: [220, 120, 320], bad: [35], good: [12], coin: [10] };
  const lastFx = {};
  function vibrate(id) {
    if (!S.vib || !unlocked || !VIB[id] || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    try { navigator.vibrate(VIB[id]); } catch (e) { /* dəstəklənmir */ }
  }
  // ctx: an event card ({id, icon, cat, tone, t}) or an action ({id}) — read for a theme cue and a short location change
  function play(id, info) {
    vibrate(id);
    if (info && SS()) try { hook(id, info); } catch (e) { }
    const ui = UI_FX.has(id);
    if (!S.on || !(ui ? S.ui : S.sfx) || !unlocked || !FX[id] || !init()) return;
    const t = Date.now(); if (lastFx[id] && t - lastFx[id] < 45) return; lastFx[id] = t; // a burst of taps is one sound
    try { if (ctx.state === "suspended") ctx.resume().catch(() => {}); curBus = ui ? E.ui : E.sfx; FX[id](ctx.currentTime + 0.01); } catch (e) { /* səs olmasa da oyun davam edir */ }
  }
  function hook(id, info) {
    const SSx = SS();
    if (/^ev_/.test(id)) { const l = SSx.actLocation("", info.cat); if (l) { L.act = l; L.actAt = nowS(); L.actUntil = L.actAt + 45; } const c = SSx.eventCue(info); if (c) cue(c); observe(); }
    else if (id === "action") { const l = SSx.actLocation(info.id); if (l) { L.act = l; L.actAt = nowS(); L.actUntil = L.actAt + 75; } later0(() => { scanLog(); observe(); }); }
  }
  const later0 = fn => { if (typeof setTimeout === "function") setTimeout(() => { try { fn(); } catch (e) { } }, 0); };
  // outcome texts are written to the life log right after a choice: read the newest line for a theme
  const logYear = () => typeof P !== "undefined" && P && P.log ? P.log.find(l => l.age === P.age) : null;
  function logMark() { const y = logYear(); L.logKey = P.id + ":" + P.age; L.logN = y ? y.items.length : 0; }
  function scanLog() {
    if (!SS()) return; const y = logYear(); if (!y) return;
    if (L.logKey === P.id + ":" + P.age) for (let i = L.logN || 0; i < y.items.length; i++) { const c = SS().textCue(y.items[i]); if (c) { cue(c); break; } }
    logMark();
  }
  function result(changes) {
    let s = 0; for (const [k, d] of changes || []) if (d) s += k === "money" ? Math.sign(d) * 2 : k === "followers" ? Math.sign(d) * 0.5 : d > 0 ? 1 : -1;
    if (s) play(s > 0 ? "good" : "bad");
    if (SS()) later0(() => { scanLog(); observe(); });
  }

  // ---------- settings ----------
  function applyGains(now) {
    if (!E) return; const t = ctx.currentTime, k = now ? 0.01 : 0.08;
    E.master.gain.setTargetAtTime(S.on && !S.mute ? S.master : 0, t, k);
    E.music.gain.setTargetAtTime(S.music ? S.mvol * 0.6 : 0, t, k * 2);
    E.amb.gain.setTargetAtTime(S.amb ? S.avol * 0.9 : 0, t, k * 2);
    E.sfx.gain.setTargetAtTime(S.sfx ? S.vol : 0, t, k);
    E.ui.gain.setTargetAtTime(S.ui ? S.uvol : 0, t, k);
  }
  function set(k, v) {
    if (!(k in DEF)) return; S[k] = typeof DEF[k] === "boolean" ? !!v : Math.max(0, Math.min(1, +v || 0)); persist(); applyGains();
    if (k === "music" && E) { if (S.music) { const id = L.bed; L.bed = null; applyBed(id); } else E.setBed(null, T(), 1.5); }
    if (k === "amb" && E) applyAmb(true);
    if (k === "on") { if (S.on) { if (!unlocked) unlock(); else if (ctx) ctx.resume().then(reapply).catch(() => {}); } else if (ctx) ctx.suspend().catch(() => {}); }
  }
  function iconFor() { return !S.on || S.mute || (!S.sfx && !S.music && !S.amb) ? "🔇" : "🔊"; }
  function button(label) { return `<button class="${label ? "btn ghost" : "help snd-ico"}" data-sound-settings aria-label="Səs ayarları">${iconFor()}${label ? " " + label : ""}</button>`; }
  const EMO_T = { happy: "Xoşbəxtlik", sad: "Kədər", lonely: "Tənhalıq", fear: "Qorxu", stress: "Gərginlik", anger: "Qəzəb", hope: "Ümid", nostalgia: "Nostalji", calm: "Rahatlıq" };
  const LOC_T = { home: "evdə", school: "məktəbdə", uni: "universitetdə", work: "işdə", restaurant: "restoranda", hospital: "xəstəxanada", park: "parkda", street: "küçədə", village: "kənd həyətində", beach: "dəniz kənarında", mall: "bazarda", stadium: "stadionda", wedding: "toyda", transport: "yolda", prison: "həbsxanada", barracks: "hərbi hissədə" };
  const WX_T = { clear: "açıq hava", windy: "külək", storm: "fırtına", rain: "yağış", heavy_rain: "güclü yağış", snow: "qar", snowstorm: "çovğun", hot: "isti" };
  function nowLine() { const sc = L.scene; if (!sc || !sc.emo) return "Musiqi oyunun vəziyyətinə görə dəyişir."; return `İndi: ${EMO_T[sc.emo] || sc.emo} · ${LOC_T[sc.loc] || sc.loc}, ${WX_T[sc.weather] || sc.weather}`; }
  function settings() {
    if (typeof sheet !== "function") return;
    const sw = (k, t, d) => `<label class="snd-row"><span><b>${t}</b>${d ? `<small>${d}</small>` : ""}</span><input type="checkbox" role="switch" class="snd-sw" data-k="${k}"${S[k] ? " checked" : ""}></label>`;
    const sl = (k, t) => `<label class="snd-row snd-sl"><span><b>${t}</b></span><input type="range" min="0" max="100" step="5" data-k="${k}" value="${Math.round(S[k] * 100)}" aria-label="${t}"></label>`;
    const canVib = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
    const s = sheet(`<h3 style="margin-bottom:4px">🔊 Səs və hiss</h3><p class="small muted snd-now" style="margin:0 0 12px">${nowLine()}<br>Bütün səslər cihazın özündə yaranır, internet tələb etmir.</p>
      <div class="snd-card">${sw("on", "Səs", "Bağlı olanda səs mühərriki tam dayanır")}${sw("mute", "Səssiz", "Hər şey işləyir, sadəcə eşidilmir")}${sl("master", "Ümumi səs")}</div>
      <div class="snd-card">${sw("music", "Fon musiqisi", "Emosiyaya, yaşa və hadisələrə görə: caz, muğam, ambient")}${sl("mvol", "Musiqinin səsi")}</div>
      <div class="snd-card">${sw("amb", "Ətraf mühit", "Hava və məkan: yağış, külək, şəhər, kənd, ev")}${sl("avol", "Ətraf mühitin səsi")}</div>
      <div class="snd-card">${sw("sfx", "Hadisə effektləri", "Hadisə, nəticə, ad günü, pul")}${sl("vol", "Effektlərin səsi")}</div>
      <div class="snd-card">${sw("ui", "Toxunuş səsləri", "Düymələr, fəaliyyət, həyat kitabının səhifələri")}${sl("uvol", "Toxunuşun səsi")}</div>
      <div class="snd-card">${sw("vib", "Vibrasiya", canVib ? "Mühüm anlarda yüngül titrəmə" : "Bu cihaz vibrasiyanı dəstəkləmir")}</div>
      <button class="btn close" style="width:100%;margin-top:6px">Hazırdır</button>`);
    s.el.querySelectorAll(".snd-sw").forEach(i => i.onchange = () => { set(i.dataset.k, i.checked); if (i.checked && i.dataset.k === "sfx") play("good"); if (i.checked && i.dataset.k === "ui") play("tap"); if (i.checked && i.dataset.k === "vib") vibrate("bad"); refreshIcons(); });
    s.el.querySelectorAll("input[type=range]").forEach(i => { i.oninput = () => set(i.dataset.k, i.value / 100); if (i.dataset.k === "vol") i.onchange = () => play("good"); if (i.dataset.k === "uvol") i.onchange = () => play("tap"); });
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

  // ---------- offline rendering (tests, demos): the same engine in an OfflineAudioContext ----------
  // o = {bed, amb:{layer:level}, cue, cueAt, seconds, seed, scene:{emo, age, loc, weather, tod, alone, city, month}}
  function render(o = {}) {
    if (!OAC) return Promise.reject(new Error("OfflineAudioContext yoxdur"));
    const sec = o.seconds || 20, sr = o.rate || 44100, oc = new OAC(2, Math.floor(sr * sec), sr), keep = rnd; rnd = SS() ? SS().mulberry(o.seed || 7) : Math.random;
    try {
      const X = Engine(oc, false, { maxVoices: 64, maxLayers: 9 });
      X.master.gain.value = 0.9; X.music.gain.value = 0.6 * (o.mvol ?? 0.6); X.amb.gain.value = 0.9 * (o.avol ?? 0.55);
      let bedId = o.bed, amb = o.amb;
      if (o.scene && SS()) {
        const q = o.scene, s = Object.assign({ id: "demo", age: 35, q: 0, day: 0, month: 7, year: 2020, happy: 70, health: 80, money: 1000, debt: 0, kind: "paytaxt", city: "Bakı", alone: false, deaths: [], rels: {}, kids: [] }, q.snap || {});
        const w = Object.assign(SS().weather(s, 1), q.w || {}), sc = SS().scene(s, { emo: q.emo || "calm" }, w, q.tod || "day", q.loc || null);
        bedId = bedId || sc.music; amb = amb || sc.amb;
      }
      if (bedId) X.setBed(bedId, 0.05, 2);
      if (amb) X.setAmb(amb, 0.02);
      if (o.cue) X.playCue(o.cue, o.cueAt || 0.1);
      for (let t = 1; t <= sec + 1; t += 1) X.tick(t);
      return oc.startRendering().then(b => { rnd = keep; b.__stats = X.stats; return b; });
    } catch (e) { rnd = keep; return Promise.reject(e); }
  }
  function wav(b) {
    const ch = b.numberOfChannels, n = b.length, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * ch * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(b.getChannelData(c)); let p = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const x = Math.max(-1, Math.min(1, data[c][i])); v.setInt16(p, x < 0 ? x * 0x8000 : x * 0x7fff, true); p += 2; }
    return buf;
  }
  function debug() {
    return { ctx: ctx ? ctx.state : "none", mode: L.mode, key: L.scene && L.scene.key, emo: L.emo && L.emo.emo, scores: L.emo && L.emo.scores, scene: L.scene, bed: E && E.bed ? E.bed.id : null,
      layers: E ? Object.keys(E.layers) : [], cue: E && E.cue ? E.cue.id : null, switches: L.switches, bedChanges: L.bedChanges, cues: L.cues.slice(), voices: E ? E.active() : 0, max: E ? E.max : 0, stats: E ? Object.assign({}, E.stats) : null };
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
    // hidden tab: the context sleeps and later continues where it was (nothing restarts)
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (S.on) ctx.resume().catch(() => {});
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
.snd-sl input{flex:1;max-width:58%;min-height:44px;accent-color:var(--accent)}
@media (prefers-reduced-motion: reduce){.snd-sw,.snd-sw::after{transition:none}}`;
    const st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).append(st);
  }

  return { play, result, mood, stage, stageMood, settings, set, get: k => S[k], button, book, vibrate, cue, observe, render, wav, debug, MODES, MOODS, FX: Object.keys(FX), CUES: Object.keys(CUEMAP), AMB: Object.keys(AMBG), BEDS: Object.keys(BEDG), get ready() { return !!ctx; } };
})();
