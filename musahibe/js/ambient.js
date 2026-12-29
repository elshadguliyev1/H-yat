/* Popeyes HR — sakitləşdirici fon musiqisi və təbiət səsləri (WebAudio ilə yaradılır, fayl yoxdur). Standart olaraq sönülüdür. */
"use strict";
(() => {
  const D = document, H = D.documentElement, W = window;
  const ERR = [];
  const safe = fn => function () { try { return fn.apply(this, arguments); } catch (e) { if (ERR.length < 20) ERR.push(String(e && e.stack || e)); } };
  const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => Array.from(r.querySelectorAll(s));
  const AC = W.AudioContext || W.webkitAudioContext;
  if (!AC || W.__ambLoaded) return; W.__ambLoaded = true;
  const LK = "musahibe-amb";
  const MOB = matchMedia("(max-width: 767px)"), RM = matchMedia("(prefers-reduced-motion: reduce)");
  const theme = () => H.dataset.theme || "popeyes";

  // ═════════════ Təsadüf (oflayn render üçün toxumlu) ═════════════
  let rnd = Math.random;
  const mulberry = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  const ri = (a, b) => Math.floor(rr(a, b + 1));
  const pick = a => a[Math.floor(rnd() * a.length)];
  const chance = p => rnd() < p;
  const wpick = (items, w) => { let s = 0; for (const x of w) s += x; let r = rnd() * s; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  // ═════════════ Səs mənbələri (bir dəfə yaradılır, keşlənir) ═════════════
  const RES = new WeakMap();
  const res = ctx => { let r = RES.get(ctx); if (!r) RES.set(ctx, r = {}); return r; };
  const norm = (a, target) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; const k = target / (Math.sqrt(s / a.length) || 1); for (let i = 0; i < a.length; i++) a[i] *= k; };
  const soft = (a, L) => { for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] / L) * L; };
  // Döngü üçün sərhədsiz (klik olmadan) massiv: əlavə F nümunə yaradılır və başa qarışdırılır
  const loopArr = (n, gen) => { const F = Math.min(4096, n >> 3), t = new Float32Array(n + F); for (let i = 0; i < n + F; i++) t[i] = gen(i); const a = t.subarray(0, n); for (let i = 0; i < F; i++) { const k = i / F; a[i] = a[i] * k + t[n + i] * (1 - k); } return a; };
  const mkBuf = (ctx, key, ch, sec, fill) => {
    const r = res(ctx); if (r[key]) return r[key];
    const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) { const a = fill(n, sr, c); if (b.copyToChannel) b.copyToChannel(a, c); else b.getChannelData(c).set(a); }
    return r[key] = b;
  };
  const white = ctx => mkBuf(ctx, "white", 2, 5, n => { const a = loopArr(n, () => Math.random() * 2 - 1); norm(a, .3); return a; });
  const pink = ctx => mkBuf(ctx, "pink", 2, 6, n => {
    let b0 = 0, b1 = 0, b2 = 0;
    const a = loopArr(n, () => { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; return b0 + b1 + b2 + w * .1848; });
    norm(a, .3); return a;
  });
  const brown = ctx => mkBuf(ctx, "brown", 2, 6, n => { let l = 0; const a = loopArr(n, () => { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; return l; }); let m = 0; for (let i = 0; i < n; i++) m += a[i]; m /= n; for (let i = 0; i < n; i++) a[i] -= m; norm(a, .3); return a; });
  // Süni məkan (reverb) impuls cavabı: sönən, getdikcə tündləşən səs-küy
  const impulse = ctx => mkBuf(ctx, "ir", 2, 2.6, (n, sr) => {
    const a = new Float32Array(n), pre = Math.floor(sr * .014); let lp = 0;
    for (let i = pre; i < n; i++) { const t = (i - pre) / sr, k = .55 - .45 * Math.min(1, t / 2.2); lp += (Math.random() * 2 - 1 - lp) * k; a[i] = lp * Math.exp(-t * 2.9) * (t < .02 ? t / .02 : 1); }
    return a;
  });
  // Tar kimi dartılan sim — Karplus–Strong (bir dəfə hesablanır, səs hündürlüyü playbackRate ilə)
  const KSF = [146.83, 293.66];
  const pluck = (ctx, i) => mkBuf(ctx, "ks" + i, 1, 3.2, (n, sr) => {
    const f = KSF[i], N = Math.max(2, Math.round(sr / f - .5)), line = new Float32Array(N), a = new Float32Array(n);
    let lp = 0; const ex = new Float32Array(N);
    for (let j = 0; j < N; j++) { lp += (Math.random() * 2 - 1 - lp) * .62; ex[j] = lp; }
    const pp = Math.max(1, Math.floor(N * .14)); let m = 0;
    for (let j = 0; j < N; j++) { line[j] = ex[j] - (j >= pp ? ex[j - pp] : 0) * .9; m += line[j]; }
    m /= N; for (let j = 0; j < N; j++) line[j] -= m;
    let idx = 0; const dec = .9968;
    for (let j = 0; j < n; j++) { const c = line[idx], nx = line[(idx + 1) % N]; a[j] = c; line[idx] = (c * .52 + nx * .48) * dec; idx = (idx + 1) % N; }
    const fo = Math.floor(sr * .25); for (let j = 0; j < fo; j++) a[n - 1 - j] *= j / fo;
    let pk = 0; for (let j = 0; j < n; j++) pk = Math.max(pk, Math.abs(a[j])); for (let j = 0; j < n; j++) a[j] *= .8 / (pk || 1);
    res(ctx)["ksf" + i] = sr / (N + .5);
    return a;
  });
  // Yağış damcıları (stereo faktura, döngülənir)
  const rainTex = ctx => mkBuf(ctx, "rain", 2, 6.4, (n, sr, c) => {
    const a = new Float32Array(n), cnt = Math.floor(6.4 * 46);
    for (let d = 0; d < cnt; d++) {
      const t0 = Math.floor(Math.random() * n), big = Math.random() < .12, amp = (big ? .35 : .06) + Math.pow(Math.random(), 3) * (big ? .5 : .3);
      const pan = Math.random(), g = c ? pan : 1 - pan, f = big ? 900 + Math.random() * 1400 : 2200 + Math.random() * 4200;
      const len = Math.floor(sr * (big ? .02 + Math.random() * .03 : .004 + Math.random() * .014)); let ph = 0;
      for (let j = 0; j < len; j++) { const k = j / len, e = Math.exp(-k * 5) * (j < 24 ? j / 24 : 1); ph += 2 * Math.PI * f * (1 + k * (big ? .9 : .4)) / sr; a[(t0 + j) % n] += amp * g * e * (Math.sin(ph) + (j < sr * .002 ? (Math.random() - .5) * .8 : 0)); }
    }
    norm(a, .12); soft(a, .45); return a;
  });
  // Ocaq çırtıltıları
  const fireTex = ctx => mkBuf(ctx, "fire", 2, 7, (n, sr, c) => {
    const a = new Float32Array(n); let t = 0;
    while (t < n) {
      t += Math.floor(sr * (-Math.log(1 - Math.random()) / 7));
      const burst = 1 + Math.floor(Math.random() * 5);
      for (let b = 0; b < burst; b++) {
        const t0 = t + Math.floor(Math.random() * sr * .03), amp = Math.pow(Math.random(), 2) * .9 * (Math.random() < .5 === !!c ? 1 : .6);
        const len = Math.floor(sr * (.0006 + Math.random() * .003)); let prev = 0;
        for (let j = 0; j < len; j++) { const w = Math.random() * 2 - 1, v = (w - prev) * amp * Math.exp(-j / (len * .3)); prev = w; a[(t0 + j) % n] += v; }
      }
      if (Math.random() < .05) { // iri "pop"
        const f = 250 + Math.random() * 600, len = Math.floor(sr * .03), amp = .5 + Math.random() * .4;
        for (let j = 0; j < len; j++) a[(t + j) % n] += amp * Math.sin(2 * Math.PI * f * j / sr) * Math.exp(-j / (len * .2));
      }
    }
    norm(a, .1); soft(a, .35); return a;
  });

  // ═════════════ Kiçik qovşaq köməkçiləri ═════════════
  const gn = (ctx, v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (ctx, type, f, t) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; };
  const bq = (ctx, type, f, q = .7, g = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
  const pan = (ctx, p) => { if (!ctx.createStereoPanner) return gn(ctx, 1); const s = ctx.createStereoPanner(); s.pan.value = p; return s; };
  const src = (ctx, buffer, loop) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = !!loop; return s; };
  // Zərf: sıfırdan yumşaq hücum, eksponensial sönmə, buraxma
  const env = (p, t, a, pk, tau, sus, rt, rtau) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(pk, t + a); p.setTargetAtTime(pk * sus, t + a, tau); if (rt != null) p.setTargetAtTime(0, Math.max(rt, t + a), rtau); };
  const lfo = (ctx, f, depth, target, t, type = "sine") => { const o = osc(ctx, type, f, t), g = gn(ctx, depth); o.connect(g).connect(target); o.start(t); return o; };
  const noiseHit = (ctx, buf, t, dur) => { const s = src(ctx, buf); s.start(t, Math.random() * (buf.duration - dur - .1), dur + .05); return s; };

  // ═════════════ Alətlər ═════════════
  const I = {
    // Rhodes tipli elektro-piano (FM)
    ep(E, out, t, m, v, dur) {
      const c = E.ctx, f = mtof(m), car = osc(c, "sine", f, t), mod = osc(c, "sine", f, t), mg = gn(c, 0), tine = osc(c, "sine", f * 7.02, t), tg = gn(c, 0), a = gn(c, 0);
      mg.gain.setValueAtTime(f * (.9 + v * .9), t); mg.gain.setTargetAtTime(f * .12, t, .35);
      mod.connect(mg).connect(car.frequency);
      env(tg.gain, t, .002, .05 * v, .04, 0); tine.connect(tg).connect(a);
      env(a.gain, t, .006, .2 * v, 1.1, .3, t + dur, .3);
      car.connect(a).connect(out);
      const end = t + dur + 1.6; [car, mod, tine].forEach(o => { o.start(t); o.stop(end); });
      E.log && E.log.push(["ep", t, f]);
    },
    // Kontrabas
    bass(E, out, t, m, v, dur) {
      const c = E.ctx, f = mtof(m), o1 = osc(c, "triangle", f, t), o2 = osc(c, "sine", f, t), lp = bq(c, "lowpass", 380 + v * 300, .6), a = gn(c, 0);
      env(a.gain, t, .014, .09 * v, .45, .45, t + dur, .07);
      o1.connect(lp); o2.connect(lp); lp.connect(a).connect(out);
      const end = t + dur + .5; o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
      E.log && E.log.push(["bass", t, f]);
    },
    ride(E, out, t, v) {
      const c = E.ctx, s = noiseHit(c, white(c), t, .5), hp = bq(c, "bandpass", 8200, .8), a = gn(c, 0);
      env(a.gain, t, .002, .05 * v, .12, 0); s.connect(hp).connect(a).connect(out);
      E.log && E.log.push(["ride", t, 0]);
    },
    brush(E, out, t, v) {
      const c = E.ctx, s = noiseHit(c, pink(c), t, .4), bp = bq(c, "bandpass", 2800, .5), a = gn(c, 0);
      env(a.gain, t, .05, .06 * v, .09, 0); s.connect(bp).connect(a).connect(out);
    },
    kick(E, out, t, v) {
      const c = E.ctx, o = osc(c, "sine", 90, t), a = gn(c, 0);
      o.frequency.exponentialRampToValueAtTime(48, t + .18); env(a.gain, t, .005, .1 * v, .12, 0);
      o.connect(a).connect(out); o.start(t); o.stop(t + .8);
    },
    // Vibrafon tipli melodiya
    vibes(E, out, t, m, v, dur) {
      const c = E.ctx, f = mtof(m), o1 = osc(c, "sine", f, t), o2 = osc(c, "sine", f * 4, t), g2 = gn(c, 0), a = gn(c, 0);
      env(g2.gain, t, .002, .25, .12, 0); o2.connect(g2).connect(a);
      env(a.gain, t, .004, .11 * v, 1.3, .25, t + dur, .35); o1.connect(a).connect(out);
      const end = t + dur + 1.8; o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
      E.log && E.log.push(["vibes", t, f]);
    },
    // Tar: dartılan sim, istəyə görə sürüşmə (glissando)
    tar(E, out, t, f, v, dur, fromF) {
      const c = E.ctx, k = f < 250 ? 0 : 1, b = pluck(c, k), base = res(c)["ksf" + k] || KSF[k], s = src(c, b), a = gn(c, 0);
      const r = f / base; if (fromF) { s.playbackRate.setValueAtTime(fromF / base, t); s.playbackRate.linearRampToValueAtTime(r, t + .09); } else s.playbackRate.setValueAtTime(r, t);
      a.gain.setValueAtTime(.6 * v, t); a.gain.setTargetAtTime(0, t + dur, .12);
      s.connect(a).connect(out); s.start(t); s.stop(t + Math.min(dur + .7, b.duration / r));
      E.log && E.log.push(["tar", t, f]);
    },
    // Daf (çərçivəli nağara)
    daf(E, out, t, v, low) {
      const c = E.ctx, a = gn(c, 1);
      if (low) { const o = osc(c, "sine", 110, t), tg = gn(c, 0); o.frequency.exponentialRampToValueAtTime(62, t + .25); env(tg.gain, t, .006, .24 * v, .16, 0); o.connect(tg).connect(a); o.start(t); o.stop(t + .9); }
      const s = noiseHit(c, white(c), t, .3), bp = bq(c, "bandpass", low ? 900 : 2400, 1.1), j = bq(c, "highpass", 6500, .7), jg = gn(c, 0), ng = gn(c, 0);
      env(ng.gain, t, .002, (low ? .05 : .09) * v, .03, 0); env(jg.gain, t + .004, .006, .03 * v, .09, 0);
      s.connect(bp).connect(ng).connect(a); s.connect(j).connect(jg).connect(a);
      a.connect(out);
      E.log && E.log.push(["daf", t, low ? 1 : 0]);
    },
    bell(E, out, t, f, v, p) {
      const c = E.ctx, car = osc(c, "sine", f, t), mod = osc(c, "sine", f * 3.5, t), mg = gn(c, 0), a = gn(c, 0), pn = pan(c, p);
      mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(f * .05, t, .5);
      mod.connect(mg).connect(car.frequency); env(a.gain, t, .004, .1 * v, 2.2, 0);
      car.connect(a).connect(pn).connect(out); const end = t + 9; car.start(t); mod.start(t); car.stop(end); mod.stop(end);
      E.log && E.log.push(["bell", t, f]);
    },
    bowl(E, out, t, f, v) {
      const c = E.ctx, a = gn(c, 0); env(a.gain, t, .9, .05 * v, 4.5, 0);
      [[1, 1], [1.004, .7], [2.71, .35], [5.15, .12]].forEach(([r, g]) => { const o = osc(c, "sine", f * r, t), og = gn(c, g); o.connect(og).connect(a); o.start(t); o.stop(t + 22); });
      a.connect(out); E.log && E.log.push(["bowl", t, f]);
    },
  };

  // ═════════════ Muğam lad-ları (sentlərlə, maye/tonika = 0) ═════════════
  // Ü. Hacıbəyovun tetraxord prinsipi əsasında; ifaçılıqdakı neytral (təxminən 3/4 ton) çalarlar seçilmiş pillələrdə.
  const MODES = {
    segah: { n: "Segah", c: [0, 135, 300, 500, 700, 835, 1000], st: [0, 2, 3, 4] },          // yarımton~neytral – ton – ton
    shur: { n: "Şur", c: [0, 165, 300, 500, 700, 800, 1000], st: [0, 2, 3, 4] },             // ton(neytral) – yarımton – ton
    bayati: { n: "Bayatı-Şiraz", c: [0, 200, 300, 500, 700, 800, 1100], st: [0, 3, 4, 6] },  // artırılmış sekunda VI–VII
  };
  const SHUR12 = { n: "Şur (12 pərdə)", c: [0, 200, 300, 500, 700, 800, 1000], st: [0, 2, 4] };
  const degF = (tonic, mode, d) => { const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7; return tonic * Math.pow(2, (mode.c[i] + 1200 * o) / 1200); };

  // Sərbəst ritmli muğam frazası (tar və ya kamança). Bitmə vaxtını qaytarır.
  function mughamPhrase(E, out, st, t, mode, center, inst, opts = {}) {
    const tonic = opts.tonic || 293.66, lo = opts.lo ?? -3, hi = opts.hi ?? 9, speed = opts.speed || 1;
    const n = ri(3, 8), seq = [];
    let d = st.deg;
    const motif = st.motif && chance(.3) ? st.motif : null, shift = motif ? pick([-1, 1]) : 0;
    for (let k = 0; k < n; k++) {
      if (motif && k < motif.length) d = Math.max(lo, Math.min(hi, motif[k] + shift));
      else {
        let step = wpick([-1, 1, -2, 2, 0, -3, 3], [35, 35, 8, 8, 6, 4, 4]);
        if (d < center - 2 && step < 0 && chance(.6)) step = -step;
        if (d > center + 2 && step > 0 && chance(.6)) step = -step;
        d = Math.max(lo, Math.min(hi, d + step));
      }
      seq.push(d);
    }
    // Kadans: dayaqlı pilləyə (maye, terts, kvarta, kvinta) enmə
    const stable = mode.st.flatMap(s => [s, s + 7, s - 7]).filter(s => s >= lo && s <= hi);
    const prevD = seq[n - 2], cost = s => Math.abs(s - center) + Math.abs(s - prevD) * .5;
    seq[n - 1] = stable.reduce((b, s) => cost(s) < cost(b) ? s : b, stable[0]);
    if (opts.forud) seq[n - 1] = 0;
    st.motif = seq.slice(0, Math.min(4, n - 1)); st.deg = seq[n - 1];
    const durs = seq.map((_, k) => k === n - 1 ? rr(1.6, 3.4) : pick([.28, .34, .42, .55, .7, .95]) * (k > 0 && k < n - 2 ? .85 : 1.15) / speed);
    let tt = t;
    if (inst === "tar") {
      seq.forEach((dg, k) => {
        const f = degF(tonic, mode, dg), dur = durs[k], v = rr(.6, .9) * (k === 0 ? 1 : .9);
        if (k < n - 1 && chance(.18)) { I.tar(E, out, tt, degF(tonic, mode, dg + 1), v * .55, .07); I.tar(E, out, tt + .07, f, v, dur - .07); } // mordent
        else if (k > 0 && chance(.22)) I.tar(E, out, tt, f, v, dur, degF(tonic, mode, seq[k - 1])); // sürüşmə
        else if (k === n - 1 && chance(.5)) { // riz (tremolo)
          const step = .085; let x = 0, i = 0;
          while (x < dur - .25) { I.tar(E, out, tt + x, f, (i % 2 ? .38 : .5) * (1 - .45 * x / dur), step + .05); x += step * rr(.92, 1.08); i++; }
          I.tar(E, out, tt + x, f, .32, .6);
        } else I.tar(E, out, tt, f, v, dur);
        tt += dur;
      });
    } else {
      // Kamança: bir nəfəsli legato, yumşaq vibrato və sürüşmələrlə
      const c = E.ctx, f0 = degF(tonic, mode, seq[0]), o1 = osc(c, "sawtooth", f0, t), o2 = osc(c, "sawtooth", f0 * 1.003, t);
      const lp = bq(c, "lowpass", 1700, .5), f1 = bq(c, "peaking", 950, 1.2, 4), f2 = bq(c, "peaking", 2900, 1.5, 2.5), hp = bq(c, "highpass", 180, .6), a = gn(c, 0);
      const vib = osc(c, "sine", 5.4, t), vg = gn(c, 0); vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
      o1.connect(lp); o2.connect(lp); lp.connect(f1).connect(f2).connect(hp).connect(a).connect(out);
      a.gain.setValueAtTime(0, t);
      seq.forEach((dg, k) => {
        const f = degF(tonic, mode, dg), dur = durs[k], v = rr(.75, 1), sl = k && chance(.35) ? .07 : .018;
        if (k) { o1.frequency.setTargetAtTime(f, tt, sl); o2.frequency.setTargetAtTime(f * 1.003, tt, sl); }
        a.gain.setTargetAtTime(.05 * v, tt, k ? .05 : .18);
        if (k && chance(.15)) { const g = degF(tonic, mode, dg + 1); o1.frequency.setTargetAtTime(g, tt, .01); o1.frequency.setTargetAtTime(f, tt + .07, .015); o2.frequency.setTargetAtTime(g * 1.003, tt, .01); o2.frequency.setTargetAtTime(f * 1.003, tt + .07, .015); }
        vg.gain.setTargetAtTime(dur > .8 ? f * .0065 : f * .002, tt + Math.min(.35, dur * .5), .25);
        if (k < n - 1) a.gain.setTargetAtTime(.04 * v, tt + dur - .06, .03); // yay dəyişməsi
        E.log && E.log.push(["kam", tt, f]);
        tt += dur;
      });
      a.gain.setTargetAtTime(0, tt - .3, .35);
      const end = tt + 2;[o1, o2, vib].forEach(o => { o.start(t); o.stop(end); });
      tt += .3;
    }
    return tt;
  }

  // ═════════════ Stansiyalar ═════════════
  const Q = {
    m9: { v: [3, 7, 10, 14], sc: [0, 2, 3, 5, 7, 9, 10], ct: [0, 3, 7, 10] },
    m11: { v: [3, 10, 14, 17], sc: [0, 2, 3, 5, 7, 9, 10], ct: [0, 3, 7, 10] },
    d13: { v: [4, 10, 14, 21], sc: [0, 2, 4, 5, 7, 9, 10], ct: [0, 4, 7, 10] },
    d13s: { v: [5, 10, 14, 21], sc: [0, 2, 4, 5, 7, 9, 10], ct: [0, 5, 7, 10] },
    d7b9: { v: [4, 10, 13, 19], sc: [0, 1, 4, 5, 7, 8, 10], ct: [0, 4, 7, 10] },
    M9: { v: [4, 7, 11, 14], sc: [0, 2, 4, 5, 7, 9, 11], ct: [0, 4, 7, 11] },
    M7s11: { v: [4, 11, 14, 18], sc: [0, 2, 4, 6, 7, 9, 11], ct: [0, 4, 7, 11] },
    h7: { v: [3, 6, 10, 14], sc: [0, 2, 3, 5, 6, 8, 10], ct: [0, 3, 6, 10] },
  };
  // F major mərkəzli caz frazaları (ii–V–I, modal, iii–VI–ii–V)
  const JZ = [
    [[7, "m9"], [0, "d13"], [5, "M9"], [5, "M9"]],
    [[4, "h7"], [9, "d7b9"], [2, "m9"], [2, "m9"]],
    [[2, "m9"], [2, "m11"], [3, "M7s11"], [3, "M7s11"]],
    [[10, "M9"], [9, "d7b9"], [2, "m9"], [7, "d13"]],
    [[5, "M9"], [2, "d7b9"], [7, "m9"], [0, "d13s"]],
    [[9, "m11"], [2, "d13"], [7, "m9"], [0, "d13"]],
  ];
  // Re-Şur üzərində sakit caz harmoniyası (füzyon)
  const FU = [
    [[2, "m9"], [2, "m9"], [10, "M9"], [10, "M9"]],
    [[2, "m11"], [7, "m9"], [2, "m9"], [9, "m11"]],
    [[10, "M9"], [0, "d13s"], [2, "m9"], [2, "m11"]],
  ];
  const voicing = (root, q) => { const v = Q[q].v; let lo = 48 + root + v[0]; while (lo < 50) lo += 12; while (lo > 61) lo -= 12; const b = lo - v[0]; return v.map(i => b + i); };
  const bassNote = pc => 31 + ((pc - 7 + 12) % 12);

  function jazzStation(E, o) {
    const c = E.ctx, out = E.bus, beat = 60 / o.bpm, bar = beat * 4, sw = .667;
    const epLP = bq(c, "lowpass", 2600, .5), epP = pan(c, 0), epB = gn(c, .9); epB.connect(epLP).connect(epP).connect(out);
    const live = [];
    if (epP.pan) live.push(lfo(c, .19, .32, epP.pan, E.t0));
    const bassB = gn(c, .95); bassB.connect(bq(c, "lowpass", 900, .5)).connect(out);
    const drB = gn(c, o.drums), drP = pan(c, .25); drB.connect(drP).connect(out);
    const leadB = gn(c, .85), leadP = pan(c, -.18); leadB.connect(bq(c, "lowpass", 3800, .5)).connect(leadP).connect(out);
    if (o.lead === "vibes") live.push(lfo(c, 4.6, .15, leadB.gain, E.t0));
    const mst = { deg: 0, motif: null };
    let drone = null;
    if (o.drone) { // füzyonda yumşaq Re burdonu
      drone = gn(c, 0); drone.gain.setTargetAtTime(.12, E.t0, 2); const dl = bq(c, "lowpass", 420, .3); dl.connect(drone).connect(out);
      [[73.42, "triangle", .1], [146.83, "triangle", .06], [110, "sine", .05]].forEach(([f, ty, g]) => { const x = osc(c, ty, f, E.t0), xg = gn(c, g); x.connect(xg).connect(dl); x.start(E.t0); live.push(x); });
    }
    let nextBar = E.t0 + .1, sect = [], drums = true, barN = 0, lastLead = 72, leadUntil = 0;
    const hum = () => rr(-.012, .012);
    const newSect = () => { const P = o.prog; sect = [...pick(P), ...pick(P)].map(([r, q]) => ({ r, q })); drums = o.drums > 0 && chance(.78); };
    const slotT = (t, s) => t + Math.floor(s / 2) * beat + (s % 2 ? sw * beat : 0);
    function playBar(t, ch, nx) {
      const vs = voicing(ch.r, ch.q);
      const pat = pick([[[0, 3.6]], [[0, 1.4], [1.667, 2.1]], [[0, 2.2], [2.667, 1.2]], [[.667, 3]], [[0, 3.6]]]);
      pat.forEach(([b, d]) => { const v = rr(.45, .72); vs.forEach((m, i) => I.ep(E, epB, t + b * beat + i * .017 + hum(), m, v * (i === vs.length - 1 ? 1.05 : .9), d * beat)); });
      const r = bassNote(ch.r), nr = bassNote(nx.r), five = r + 7 > 45 ? r - 5 : r + 7;
      if (chance(o.walk)) {
        const sc = Q[ch.q].sc, ct = Q[ch.q].ct;
        const n2 = r + pick(ct.slice(1)), n3 = r + pick(sc.slice(1)), ap = nr + (chance(.5) ? 1 : -1);
        [r, n2 > 46 ? n2 - 12 : n2, n3 > 46 ? n3 - 12 : n3, ap].forEach((m, i) => I.bass(E, bassB, t + i * beat + hum(), m, i ? .7 : .85, beat * .9));
      } else {
        I.bass(E, bassB, t + hum(), r, .85, beat * 1.9); I.bass(E, bassB, t + 2 * beat + hum(), five, .7, beat * (chance(.3) ? .55 : 1.4));
        if (chance(.3)) I.bass(E, bassB, t + (3 + sw) * beat + hum(), nr + (chance(.5) ? 1 : -1), .6, beat * .3);
      }
      if (drums) {
        [[0, .7], [1, .9], [1 + sw, .5], [2, .7], [3, .9], [3 + sw, .5]].forEach(([b, v]) => I.ride(E, drB, t + b * beat + hum(), v * rr(.8, 1.1)));
        I.brush(E, drB, t + beat, .9); I.brush(E, drB, t + 3 * beat, .9);
        if (chance(.35)) I.kick(E, drB, t, .6);
      }
      // Melodiya
      if (o.lead === "vibes") {
        if (barN % 2 === 0 && chance(o.mel)) {
          let s = pick([1, 2, 3, 4]); const n = ri(3, 7);
          for (let k = 0; k < n && s < 15; k++) {
            const chd = s >= 8 ? nx : ch, sc = Q[chd.q].sc.map(x => (x + chd.r) % 12), ct = Q[chd.q].ct.map(x => (x + chd.r) % 12);
            const pool = []; for (let m = 62; m <= 81; m++) if (sc.includes(m % 12)) pool.push(m);
            let i = pool.reduce((b, m, j) => Math.abs(m - lastLead) < Math.abs(pool[b] - lastLead) ? j : b, 0);
            i = Math.max(0, Math.min(pool.length - 1, i + wpick([-2, -1, 1, 2, 0], [12, 34, 34, 12, 8])));
            let m = pool[i];
            if ((s % 2 === 0 || k === n - 1) && !ct.includes(m % 12) && chance(.65)) { const sn = pool.reduce((b, x) => ct.includes(x % 12) && Math.abs(x - m) < Math.abs(b - m) ? x : b, 999); if (sn < 999) m = sn; }
            const len = k === n - 1 ? ri(3, 5) : wpick([1, 2, 3], [5, 4, 1]);
            I.vibes(E, leadB, slotT(t, s) + hum(), m, rr(.55, .85), len * beat * .5);
            lastLead = m; s += len;
          }
        }
      } else if (t >= leadUntil && chance(o.mel)) {
        const mode = SHUR12, center = pick([0, 2, 4, 4, 7]);
        leadUntil = mughamPhrase(E, leadB, mst, t + pick([0, .667, 1]) * beat, mode, center, chance(.65) ? "tar" : "kam", { tonic: 293.66, lo: -2, hi: 9, speed: .9 }) + rr(1.5, 4);
      }
      barN++;
    }
    return {
      tick(until) { while (nextBar < until) { if (sect.length < 2) { const keep = sect; newSect(); sect = keep.concat(sect); } const ch = sect.shift(); playBar(nextBar, ch, sect[0]); nextBar += bar; } },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); },
      info: () => "Caz",
    };
  }

  function mughamStation(E) {
    const c = E.ctx, out = E.bus, live = [];
    // Burdon: maye (Re) + kvinta, açıq tar simləri kimi
    const dl = bq(c, "lowpass", 620, .4), dg = gn(c, 0); dl.connect(dg).connect(out);
    dg.gain.setValueAtTime(0, E.t0); dg.gain.linearRampToValueAtTime(.14, E.t0 + 4);
    [[73.42, "sawtooth", .03], [146.83, "triangle", .12], [146.83 * 1.0017, "triangle", .1], [220.0, "triangle", .07], [220 * .9983, "sine", .05]].forEach(([f, ty, g]) => { const x = osc(c, ty, f, E.t0), xg = gn(c, g); x.connect(xg).connect(dl); x.start(E.t0); live.push(x); });
    live.push(lfo(c, .06, 160, dl.frequency, E.t0)); live.push(lfo(c, .11, .08, dg.gain, E.t0));
    const melB = gn(c, 1), melP = pan(c, -.1); melB.connect(bq(c, "lowpass", 3600, .5)).connect(melP).connect(out);
    const dafB = gn(c, .8), dafP = pan(c, .3); dafB.connect(dafP).connect(out);
    const st = { deg: 0, motif: null };
    const ARC = [0, 0, 2, 3, 4, 4, 7, 7, 4, 2, 0];
    let mode = null, lastMode = "", arcI = 0, perArc = 2, nextT = E.t0 + 3, daf = null, dafT = 0;
    const newMode = () => { const ks = Object.keys(MODES).filter(k => k !== lastMode); lastMode = pick(ks); mode = MODES[lastMode]; arcI = 0; daf = chance(.4) ? { from: nextT + rr(8, 20), to: 0 } : null; if (daf) { daf.to = daf.from + rr(30, 55); dafT = daf.from; } };
    newMode();
    return {
      tick(until) {
        while (nextT < until) {
          const idx = Math.floor(arcI / perArc), center = ARC[Math.min(idx, ARC.length - 1)], last = idx >= ARC.length - 1;
          const inst = chance(.6) ? "tar" : "kam";
          const end = mughamPhrase(E, melB, st, nextT, mode, center, inst, { forud: last, lo: -3, hi: 9 });
          arcI++; nextT = end + rr(1.3, 3.4);
          if (last) { nextT += rr(2, 4); newMode(); }
        }
        if (daf) {
          const e8 = .42;
          while (dafT < until && dafT < daf.to) {
            const k = Math.min(1, (dafT - daf.from) / 6, (daf.to - dafT) / 6);
            I.daf(E, dafB, dafT, .7 * k, true); I.daf(E, dafB, dafT + 3 * e8, .45 * k, false); if (chance(.6)) I.daf(E, dafB, dafT + 5 * e8, .3 * k, false);
            dafT += 6 * e8;
          }
        }
      },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); },
      info: () => mode ? mode.n : "",
    };
  }

  function ambientStation(E) {
    const c = E.ctx, out = E.bus, live = [], CYC = 10;
    const lp = bq(c, "lowpass", 1000, .2), br = gn(c, .6); lp.connect(br).connect(out);
    live.push(lfo(c, .023, 380, lp.frequency, E.t0));
    // "Nəfəs" səs-küyü: nəfəs alanda yüksələn, verəndə enən yumşaq hava səsi
    const air = src(c, pink(c), true), abp = bq(c, "bandpass", 700, .7), ag = gn(c, 0); air.connect(abp).connect(ag).connect(out); air.start(E.t0); live.push(air);
    const bellB = gn(c, 1);  bellB.connect(out);
    const CH = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 64], [43, 50, 54, 57, 61], [52, 55, 59, 62, 66], [45, 52, 59, 62, 66]];
    const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81];
    const cyc0 = Math.max(0, Math.ceil((E.t0 - E.anchor) / CYC));
    let cyc = cyc0, chordI = 0, nextBell = E.t0 + rr(2, 4), nextBowl = E.t0 + rr(12, 25), voices = [];
    const playChord = (t, len) => {
      voices.forEach(v => { v.g.gain.setTargetAtTime(0, t, 2.2); v.o.forEach(x => x.stop(t + 14)); });
      voices = [];
      chordI = (chordI + pick([1, 2, 3, 4])) % CH.length;
      const notes = CH[chordI].concat([CH[chordI][0] - 12]);
      notes.forEach((m, i) => {
        const f = mtof(m), g = gn(c, 0), o1 = osc(c, "sine", f, t), o2 = osc(c, "triangle", f * 1.0023, t), lvl = i === notes.length - 1 ? .025 : .045;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 5.5);
        o1.connect(g); o2.connect(g); g.connect(lp); o1.start(t); o2.start(t); o1.stop(t + len + 16); o2.stop(t + len + 16);
        voices.push({ g, o: [o1, o2] }); E.log && E.log.push(["pad", t, f]);
      });
    };
    let nextChord = E.t0;
    return {
      tick(until) {
        while (E.anchor + cyc * CYC < until) {
          const t = Math.max(E.anchor + cyc * CYC, E.t0);
          if (cyc === cyc0) { br.gain.setValueAtTime(.6, t); ag.gain.setValueAtTime(0, t); }
          br.gain.linearRampToValueAtTime(1, E.anchor + cyc * CYC + 4); br.gain.linearRampToValueAtTime(.6, E.anchor + cyc * CYC + CYC);
          ag.gain.linearRampToValueAtTime(.05, E.anchor + cyc * CYC + 3.6); ag.gain.linearRampToValueAtTime(.008, E.anchor + cyc * CYC + CYC);
          abp.frequency.setTargetAtTime(900, E.anchor + cyc * CYC, 1.5); abp.frequency.setTargetAtTime(500, E.anchor + cyc * CYC + 4, 2);
          E.log && E.log.push(["breath", E.anchor + cyc * CYC, 0]);
          cyc++;
        }
        while (nextChord < until) { playChord(nextChord, CYC * 2); nextChord += CYC * 2; }
        while (nextBell < until) {
          const n = ri(1, 3); let x = nextBell, i = ri(2, PENTA.length - 1);
          for (let k = 0; k < n; k++) { I.bell(E, bellB, x, mtof(PENTA[i]), rr(.5, 1), rr(-.6, .6)); x += rr(.5, 1.3); i = Math.max(0, i - ri(1, 2)); }
          nextBell = x + rr(3, 8);
        }
        while (nextBowl < until) { I.bowl(E, bellB, nextBowl, pick([146.83, 220, 293.66]), rr(.6, 1)); nextBowl += rr(30, 60); }
      },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); voices.forEach(v => v.o.forEach(x => { try { x.stop(t); } catch (e) { } })); },
      info: () => "Ambient",
    };
  }

  const STATIONS = {
    jazz: { lvl: 1.15, rev: .28, make: E => jazzStation(E, { bpm: 70, prog: JZ, drums: .8, walk: .3, mel: .55, lead: "vibes" }) },
    mugham: { lvl: 2.3, rev: .5, make: E => mughamStation(E) },
    ambient: { lvl: 1.1, rev: .75, make: E => ambientStation(E) },
    fusion: { lvl: 1.2, rev: .38, make: E => jazzStation(E, { bpm: 62, prog: FU, drums: .55, walk: .15, mel: .5, lead: "mugham", drone: true }) },
  };

  // ═════════════ Təbiət səsləri ═════════════
  function seaN(E, out) {
    const c = E.ctx, live = [], L = [];
    [-.55, .55].forEach(p => {
      const s = src(c, pink(c), true), lp = bq(c, "lowpass", 300, .5), g = gn(c, .12), pn = pan(c, p);
      const fs = src(c, white(c), true), fh = bq(c, "highpass", 2600, .5), fg = gn(c, 0);
      s.connect(lp).connect(g).connect(pn).connect(out); fs.connect(fh).connect(fg).connect(pn);
      const off = rr(0, 4); s.start(E.t0, off); fs.start(E.t0, rr(0, 4)); live.push(s, fs); L.push({ lp, g, fg, next: E.t0 + (p < 0 ? 0 : rr(3, 5)) });
    });
    const bed = src(c, brown(c), true), bg = gn(c, .25), bl = bq(c, "lowpass", 260, .5); bed.connect(bl).connect(bg).connect(out); bed.start(E.t0); live.push(bed);
    return {
      tick(until) {
        L.forEach(l => {
          while (l.next < until) {
            const t = l.next, d = rr(7, 12), pk = rr(.45, .9), up = d * rr(.32, .45), F = rr(900, 1700);
            l.lp.frequency.setTargetAtTime(F, t, up / 2.5); l.lp.frequency.setTargetAtTime(280, t + up, (d - up) / 3);
            l.g.gain.setTargetAtTime(pk, t, up / 2.5); l.g.gain.setTargetAtTime(.1, t + up, (d - up) / 3);
            l.fg.gain.setTargetAtTime(pk * .22, t + up * .8, .35); l.fg.gain.setTargetAtTime(0, t + up + .8, (d - up) / 4);
            l.next = t + d * rr(1.4, 1.8);
            E.log && E.log.push(["wave", t, d]);
          }
        });
      },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); },
    };
  }
  function windN(E, out) {
    const c = E.ctx, s = src(c, pink(c), true), b1 = bq(c, "bandpass", 450, .9), g1 = gn(c, .5), p = pan(c, 0);
    const s2 = src(c, white(c), true), b2 = bq(c, "bandpass", 900, 9), g2 = gn(c, .04);
    s.connect(b1).connect(g1).connect(p).connect(out); s2.connect(b2).connect(g2).connect(p);
    s.start(E.t0, rr(0, 5)); s2.start(E.t0, rr(0, 4));
    let next = E.t0;
    return {
      tick(until) {
        while (next < until) {
          const t = next, gust = chance(.3);
          b1.frequency.setTargetAtTime(gust ? rr(650, 1000) : rr(260, 620), t, rr(1, 2.2));
          g1.gain.setTargetAtTime(gust ? rr(.8, 1.1) : rr(.25, .6), t, rr(.9, 2));
          b2.frequency.setTargetAtTime(rr(600, 1500), t, 1.5); g2.gain.setTargetAtTime(gust ? rr(.04, .09) : rr(0, .03), t, 1.2);
          if (p.pan) p.pan.setTargetAtTime(rr(-.5, .5), t, 3);
          next = t + rr(2, 5);
        }
      },
      stop(t) { [s, s2].forEach(x => { try { x.stop(t); } catch (e) { } }); },
    };
  }
  function rainN(E, out) {
    const c = E.ctx, live = [];
    const bed = src(c, pink(c), true), hp = bq(c, "highpass", 500, .5), lp = bq(c, "lowpass", 6500, .5), bg = gn(c, .32);
    bed.connect(hp).connect(lp).connect(bg).connect(out); bed.start(E.t0, rr(0, 5)); live.push(bed);
    const tx = rainTex(c), sl = bq(c, "lowpass", 7000, .5); sl.connect(out);
    [[1, .9], [.87, .6]].forEach(([r, g]) => { const s = src(c, tx, true), sg = gn(c, g); s.playbackRate.value = r; s.connect(sg).connect(sl); s.start(E.t0, rr(0, 6)); live.push(s); });
    const thB = gn(c, 1); thB.connect(out);
    let nextTh = E.t0 + rr(50, 140), nextMod = E.t0;
    return {
      tick(until) {
        while (nextMod < until) { bg.gain.setTargetAtTime(rr(.24, .4), nextMod, 3); nextMod += rr(4, 9); }
        while (nextTh < until) { // uzaqdan, çox sakit göy gurultusu
          const t = nextTh, s = src(c, brown(c), true), l = bq(c, "lowpass", rr(120, 220), .7), a = gn(c, 0);
          s.connect(l).connect(a).connect(thB); s.start(t, rr(0, 3));
          a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(rr(.35, .6), t + rr(.6, 1.4)); a.gain.setTargetAtTime(.2, t + 1.6, .8);
          a.gain.linearRampToValueAtTime(rr(.3, .5), t + 3); a.gain.setTargetAtTime(0, t + 3.2, 1.6); s.stop(t + 13);
          E.log && E.log.push(["thunder", t, 0]);
          nextTh = t + rr(70, 200);
        }
      },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); },
    };
  }
  function birdsN(E, out) {
    const c = E.ctx; let next = E.t0 + rr(.3, 1);
    const SP = [ // [başlanğıc Hz, son Hz, müddət, fasilə, sayı]
      () => { const f = rr(3200, 4200); return { f0: f, f1: f * 1.35, d: .07, gap: .09, n: ri(3, 6) }; },
      () => { const f = rr(4500, 5600); return { f0: f, f1: f * .7, d: .11, gap: .16, n: ri(2, 4) }; },
      () => { const f = rr(2400, 3000); return { f0: f, f1: f * 1.15, d: .22, gap: .3, n: ri(1, 3) }; },
    ];
    return {
      tick(until) {
        while (next < until) {
          const sp = pick(SP)(), p = pan(c, rr(-.8, .8)), g = gn(c, rr(.4, 1)); p.connect(g).connect(out); let t = next;
          for (let k = 0; k < sp.n; k++) {
            const o = osc(c, "sine", sp.f0, t), a = gn(c, 0), d = sp.d * rr(.85, 1.15);
            o.frequency.exponentialRampToValueAtTime(sp.f1, t + d * .7); o.frequency.exponentialRampToValueAtTime(sp.f0 * 1.05, t + d);
            a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.42, t + d * .25); a.gain.linearRampToValueAtTime(0, t + d);
            o.connect(a).connect(p); o.start(t); o.stop(t + d + .02); t += d + sp.gap * rr(.8, 1.3);
          }
          E.log && E.log.push(["bird", next, sp.f0]);
          next = t + rr(2, 6.5);
        }
      },
      stop() { },
    };
  }
  function fireN(E, out) {
    const c = E.ctx, live = [];
    const bed = src(c, brown(c), true), bl = bq(c, "lowpass", 380, .5), bg = gn(c, .45); bed.connect(bl).connect(bg).connect(out); bed.start(E.t0, rr(0, 5)); live.push(bed);
    const hs = src(c, pink(c), true), hh = bq(c, "highpass", 3000, .5), hg = gn(c, .03); hs.connect(hh).connect(hg).connect(out); hs.start(E.t0, rr(0, 5)); live.push(hs);
    const tx = fireTex(c), cl = bq(c, "lowpass", 5500, .5), cg = gn(c, 1); cl.connect(cg).connect(out);
    [[1, 1], [.83, .55]].forEach(([r, g]) => { const s = src(c, tx, true), sg = gn(c, g); s.playbackRate.value = r; s.connect(sg).connect(cl); s.start(E.t0, rr(0, 6)); live.push(s); });
    let next = E.t0;
    return {
      tick(until) { while (next < until) { bg.gain.setTargetAtTime(rr(.3, .55), next, 1.5); cg.gain.setTargetAtTime(rr(.6, 1.1), next, .8); next += rr(1.5, 4); } },
      stop(t) { live.forEach(x => { try { x.stop(t); } catch (e) { } }); },
    };
  }
  const NATURE = { sea: { lvl: .9, make: seaN }, wind: { lvl: 1.5, make: windN }, rain: { lvl: .85, make: rainN }, birds: { lvl: .7, rev: .25, make: birdsN }, fire: { lvl: .8, make: fireN } };

  // ═════════════ Mühərrik ═════════════
  const MASTER_MAX = .25;
  const masterFor = v => MASTER_MAX * Math.pow(Math.max(0, Math.min(1, v)), 1.5);
  function Engine(ctx, realtime) {
    const E = { ctx, realtime, log: null, anchor: ctx.currentTime + .05, station: null, stationId: "none", nat: {} };
    const pre = gn(ctx, 1), comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = .03; comp.release.value = .35;
    E.fade = gn(ctx, 0); E.master = gn(ctx, masterFor(.6));
    pre.connect(comp).connect(E.fade).connect(E.master);
    E.an = ctx.createAnalyser(); E.an.fftSize = 2048; E.master.connect(E.an); E.master.connect(ctx.destination);
    E.verb = ctx.createConvolver(); E.verb.buffer = impulse(ctx); E.verb.connect(pre);
    E.pre = pre;
    const later = (t, fn) => { if (realtime) setTimeout(safe(fn), Math.max(0, (t - ctx.currentTime) * 1000 + 300)); };
    E.setStation = (id, t) => {
      if (id === E.stationId && E.station) return;
      const old = E.station;
      if (old) { old.bus.gain.cancelScheduledValues(t); old.bus.gain.setTargetAtTime(0, t, .7); old.obj.stop(t + 3.5); later(t + 3.6, () => { old.bus.disconnect(); old.send.disconnect(); }); }
      E.station = null; E.stationId = id;
      const S = STATIONS[id]; if (!S) return;
      const bus = gn(ctx, 0), send = gn(ctx, S.rev); bus.connect(pre); bus.connect(send).connect(E.verb);
      bus.gain.setValueAtTime(0, t); bus.gain.setTargetAtTime(S.lvl, t, old ? .7 : .05);
      const obj = S.make(Object.assign(Object.create(E), { bus, t0: t }));
      E.station = { bus, send, obj };
    };
    E.setNature = (id, v, t) => {
      const N = NATURE[id]; if (!N) return;
      let n = E.nat[id];
      if (v > 0 && !n) {
        const bus = gn(ctx, 0); bus.connect(pre); let send = null; if (N.rev) { send = gn(ctx, N.rev); bus.connect(send).connect(E.verb); }
        n = E.nat[id] = { bus, send, obj: N.make(Object.assign(Object.create(E), { t0: t }), bus) };
      }
      if (!n) return;
      n.bus.gain.cancelScheduledValues(t); n.bus.gain.setTargetAtTime(N.lvl * v * v, t, .4);
      if (v <= 0) { delete E.nat[id]; n.obj.stop(t + 2.5); later(t + 2.6, () => { n.bus.disconnect(); n.send && n.send.disconnect(); }); }
    };
    E.tick = until => { if (E.station) E.station.obj.tick(until); for (const k in E.nat) E.nat[k].obj.tick(until); };
    return E;
  }

  // ═════════════ Vəziyyət və idarəetmə ═════════════
  const DEF = { st: "jazz", vol: .6, nat: { sea: 0, wind: 0, rain: 0, birds: 0, fire: 0 }, timer: 0, on: false };
  const load = () => { try { const o = JSON.parse(localStorage.getItem(LK) || "null"); if (o && typeof o === "object") return Object.assign({}, DEF, o, { nat: Object.assign({}, DEF.nat, o.nat || {}) }); } catch (e) { } return JSON.parse(JSON.stringify(DEF)); };
  const S = load();
  if (!STATIONS[S.st] && S.st !== "none") S.st = "jazz";
  const resumable = S.on; // əvvəlki sessiyada səslənirdi → "Davam et", amma avtomatik başlamır
  S.on = false;
  const save = () => { try { localStorage.setItem(LK, JSON.stringify(Object.assign({}, S, { on: playing || (resumable && !started) }))); } catch (e) { } };
  let ctx = null, E = null, iv = null, playing = false, started = false, endAt = 0, pauseTO = 0, timerUnit = 60000, msg = "", muted = false;
  const subs = new Set();

  const ensure = () => {
    if (!ctx) { try { ctx = new AC({ latencyHint: "playback" }); } catch (e) { ctx = new AC(); } E = Engine(ctx, true); }
    return ctx;
  };
  const loop = safe(() => {
    if (!E || !playing && !pauseTO) return;
    E.tick(ctx.currentTime + (D.hidden ? 3 : .45));
    if (playing && endAt && Date.now() >= endAt) { S.timer = 0; endAt = 0; msg = "Taymer bitdi — musiqi dayandırıldı"; pause(3); }
  });
  const play = safe(() => {
    ensure(); started = true;
    if (pauseTO) { clearTimeout(pauseTO); pauseTO = 0; }
    if (ctx.state !== "running") ctx.resume().catch(() => { });
    const t = ctx.currentTime + .05;
    E.master.gain.setTargetAtTime(masterFor(muted ? 0 : S.vol), t, .05);
    E.setStation(S.st, t);
    Object.keys(S.nat).forEach(k => E.setNature(k, S.nat[k], t));
    const g = E.fade.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1, t + 2.5);
    playing = true; msg = "";
    if (S.timer) endAt = Date.now() + S.timer * timerUnit;
    if (!iv) iv = setInterval(loop, 100);
    loop(); save(); ui();
  });
  const pause = safe((fade = 2) => {
    if (!playing) return; playing = false; endAt = 0;
    if (E) { const t = ctx.currentTime, g = E.fade.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); }
    if (pauseTO) clearTimeout(pauseTO);
    pauseTO = setTimeout(safe(() => { pauseTO = 0; if (playing) return; if (iv) { clearInterval(iv); iv = null; } if (ctx && ctx.state === "running") ctx.suspend().catch(() => { }); ui(); }), fade * 1000 + 150);
    save(); ui();
  });
  const setStation = safe(id => { S.st = id; if (playing) E.setStation(id, ctx.currentTime + .05); save(); ui(); });
  const setNat = safe((k, v) => { S.nat[k] = v; if (playing) E.setNature(k, v, ctx.currentTime + .02); save(); emit(); });
  const setVol = safe(v => { S.vol = v; if (E) E.master.gain.setTargetAtTime(masterFor(muted ? 0 : v), ctx.currentTime, .08); save(); emit(); });
  const setTimer = safe(m => { S.timer = m; endAt = playing && m ? Date.now() + m * timerUnit : 0; msg = ""; save(); ui(); });

  // ═════════════ Görünüş (UI) ═════════════
  const SV = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const ICO = {
    note: SV('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    jazz: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v8M12 5v8M16 5v8M8 13v6M12 13v6M16 13v6"/>'),
    mugham: SV('<path d="M14.5 3.5l6 6M17.5 6.5l-7.6 7.6"/><path d="M9.9 14.1a4.6 4.6 0 1 1-4.3-1.9 3.6 3.6 0 0 1 4.3 1.9z"/><circle cx="7.5" cy="16.5" r="1.1"/>'),
    ambient: SV('<path d="M12 3v3M12 18v3M4.6 6.6l2.1 2.1M17.3 15.3l2.1 2.1M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.2"/>'),
    fusion: SV('<path d="M6 17V6l7-1.5v11"/><circle cx="4.5" cy="17" r="2"/><circle cx="11.5" cy="15.5" r="2"/><path d="M16 9c2.5 1.5 4 3.5 4 6.5M16 13c1.4.9 2 1.8 2 3"/>'),
    none: SV('<path d="M5 19c0-8 6-13 14-14-1 8-6 14-14 14z"/><path d="M5 19l7-7"/>'),
    sea: SV('<path d="M2 15c2 0 2-1.6 4-1.6S8 15 10 15s2-1.6 4-1.6S16 15 18 15s2-1.6 4-1.6M2 19c2 0 2-1.6 4-1.6S8 19 10 19s2-1.6 4-1.6S16 19 18 19s2-1.6 4-1.6"/><path d="M5 11c1-4 5-6 9-5-2 1-3 3-2 5"/>'),
    wind: SV('<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7"/>'),
    rain: SV('<path d="M7 14a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 18 7a3.5 3.5 0 0 1 0 7z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>'),
    birds: SV('<path d="M3 9c2-2 4-2 6 0 2-2 4-2 6 0"/><path d="M11 16c1.5-1.5 3-1.5 4.5 0 1.5-1.5 3-1.5 4.5 0"/>'),
    fire: SV('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.7 3.3-5.6 3.9-9.9 2.6 1.6 3.6 3.8 3.5 6.1 1-.8 1.6-2 1.7-3.3 2.4 1.9 3.9 4.4 3.9 7.1 0 3.5-2.6 6.1-6.5 6.1z"/>'),
    play: SV('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>'),
    pause: SV('<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>'),
    breath: SV('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>'),
  };
  const STL = [
    ["jazz", "Gecə caz", "Yumşaq piano, kontrabas, fırça"],
    ["mugham", "Muğam sakitliyi", "Tar, kamança, burdon"],
    ["ambient", "Sakit ambient", "Nəfəs ritmində yumşaq səs"],
    ["fusion", "Caz + muğam", "Caz akkordları üzərində tar"],
    ["none", "Musiqisiz", "Yalnız təbiət səsləri"],
  ];
  const NTL = [["sea", "Dəniz dalğaları"], ["wind", "Külək"], ["rain", "Yağış"], ["birds", "Quşlar"], ["fire", "Ocaq"]];
  const stName = id => (STL.find(x => x[0] === id) || [, ""])[1];

  safe(() => {
    if ($("#amb-core")) return;
    const st = D.createElement("style"); st.id = "amb-core";
    const T = 'html[data-theme="executive"]';
    st.textContent = `
.amb-btn svg,.amb-menu svg,.amb-pop svg,.amb-breath svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.amb-btn{position:relative}
.amb-btn.amb-on::after{content:"";position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:#E35205;box-shadow:0 0 0 2px rgba(255,255,255,.85)}
${T} .amb-btn.amb-on::after{background:#C9A55B;box-shadow:0 0 0 2px #151D31}
.amb-btn.amb-float{position:fixed;z-index:70;bottom:calc(18px + env(safe-area-inset-bottom));right:72px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.92);color:#1C2841;box-shadow:0 4px 14px rgba(28,40,65,.16);cursor:pointer;border:0}
.amb-btn:focus-visible,.amb-menu:focus-visible{outline:2px solid #E35205;outline-offset:2px}
@media(max-width:767px){.tb-actions>.amb-btn,.amb-btn.amb-float{display:none}.pop .amb-menu{min-height:44px}}
.amb-pop,.amb-breath{--amb-bg:#fff;--amb-fg:#1C2841;--amb-mut:rgba(28,40,65,.68);--amb-line:rgba(28,40,65,.1);--amb-soft:rgba(28,40,65,.05);--amb-sel:rgba(227,82,5,.07);--amb-ac:#E35205;--amb-btn:#1C2841;--amb-ink:#fff;--amb-r:16px;--amb-r2:12px;--amb-sh:0 18px 50px rgba(28,40,65,.22),0 0 0 1px rgba(28,40,65,.06)}
html[data-theme="popeyes"] :is(.amb-pop,.amb-breath){--amb-r:20px;--amb-sel:#FFF1E8;--amb-sh:0 30px 60px -20px rgba(28,40,65,.4),0 0 0 1px rgba(28,40,65,.07)}
${T} :is(.amb-pop,.amb-breath){--amb-bg:#151D31;--amb-fg:#E9ECF4;--amb-mut:#A7B0C4;--amb-line:rgba(233,236,244,.1);--amb-soft:rgba(233,236,244,.06);--amb-sel:rgba(201,165,91,.12);--amb-ac:#C9A55B;--amb-btn:#C9A55B;--amb-ink:#1B1406;--amb-sh:0 30px 70px -20px rgba(0,0,0,.85),0 0 0 1px rgba(201,165,91,.25)}
html[data-theme="playful"] :is(.amb-pop,.amb-breath){--amb-r:26px;--amb-r2:18px;--amb-btn:#FFC23C;--amb-ink:#1C2841;--amb-sel:#FFF1E8}
html[data-theme="minimal"] :is(.amb-pop,.amb-breath){--amb-fg:#161B26;--amb-mut:rgba(22,27,38,.66);--amb-r:12px;--amb-r2:8px;--amb-ac:#161B26;--amb-btn:#161B26;--amb-sel:#F4F5F7;--amb-sh:0 12px 40px rgba(20,24,32,.10),0 0 0 1px #E4E6EA}
.amb-pop{position:fixed;z-index:1000;width:min(372px,calc(100vw - 16px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;background:var(--amb-bg);color:var(--amb-fg);border-radius:var(--amb-r);box-shadow:var(--amb-sh);padding:12px;font-size:14px;line-height:1.35;text-align:left}
.amb-pop.amb-sheet{left:8px!important;right:8px;top:auto!important;bottom:calc(8px + env(safe-area-inset-bottom));width:auto;border-radius:20px;max-height:calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
.amb-pop button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.amb-pop :is(button,input):focus-visible,.amb-breath button:focus-visible{outline:2px solid var(--amb-ac);outline-offset:2px}
.amb-hd{display:flex;align-items:center;gap:10px;padding:0 0 4px 4px}
.amb-hd b{display:block;font-size:16px;font-weight:750}.amb-hd small{display:block;font-size:12.5px;color:var(--amb-mut);margin-top:1px}
.amb-x{margin-left:auto;width:44px;height:44px;border-radius:var(--amb-r2);display:grid;place-items:center;flex:none}
.amb-x:hover,.amb-st:hover,.amb-seg button:hover,.amb-tg:hover{background:var(--amb-soft)}
.amb-h{font-size:12px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:var(--amb-mut);margin:12px 4px 6px}
.amb-sts{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.amb-st{display:flex;align-items:center;gap:10px;min-height:58px;padding:8px 10px;border-radius:var(--amb-r2);background:var(--amb-soft)!important;text-align:left;min-width:0}
.amb-st>span{min-width:0}
.amb-st b{display:block;font-size:13.5px;font-weight:700;line-height:1.2}.amb-st small{display:block;font-size:12px;color:var(--amb-mut);line-height:1.25;margin-top:2px}
.amb-st[data-st="none"]{grid-column:1/-1;min-height:44px}
.amb-st[aria-pressed="true"]{background:var(--amb-sel)!important;box-shadow:inset 0 0 0 2px var(--amb-ac)}
.amb-st svg{width:22px;height:22px;color:var(--amb-ac)}
.amb-ctl{display:flex;align-items:center;gap:12px;margin-top:10px;flex-wrap:wrap}
.amb-play{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;min-width:128px;padding:0 18px;border-radius:var(--amb-r2);background:var(--amb-btn)!important;color:var(--amb-ink)!important;font-weight:700!important;flex:none}
html[data-theme="playful"] .amb-play{border-radius:999px;box-shadow:0 3px 0 #C98F00}
.amb-vol{flex:1;min-width:140px;display:flex;align-items:center;gap:8px;min-height:44px;color:var(--amb-mut)}
.amb-pop input[type=range]{width:100%;min-width:0;height:32px;margin:0;accent-color:var(--amb-ac);cursor:pointer;background:transparent}
.amb-row{display:grid;grid-template-columns:20px minmax(0,1fr) minmax(0,1.25fr) 46px;align-items:center;gap:8px;min-height:44px;padding:0 4px}
.amb-row svg{color:var(--amb-mut)}
.amb-row .amb-v{font-size:12.5px;color:var(--amb-mut);text-align:right;font-variant-numeric:tabular-nums}
.amb-seg{display:flex;gap:6px}
.amb-seg button{flex:1;min-height:44px;border-radius:var(--amb-r2);background:var(--amb-soft)!important;font-weight:650;font-size:13.5px}
.amb-seg button[aria-pressed="true"]{background:var(--amb-btn)!important;color:var(--amb-ink)!important}
.amb-tg{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;margin-top:10px;padding:8px 10px;border-radius:var(--amb-r2);border-top:1px solid var(--amb-line)!important;font-weight:650;text-align:left}
.amb-tg small{display:block;font-weight:500;font-size:12px;color:var(--amb-mut)}
.amb-tg .amb-sw{margin-left:auto;width:38px;height:22px;border-radius:11px;background:#CDD1DA;position:relative;flex:none;transition:background .2s}
${T} .amb-tg .amb-sw{background:#3B4766}
.amb-tg .amb-sw::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}
.amb-tg[aria-pressed="true"] .amb-sw{background:var(--amb-ac)}
.amb-tg[aria-pressed="true"] .amb-sw::after{transform:translateX(16px)}
.amb-status{font-size:12.5px;color:var(--amb-mut);margin:8px 4px 0;min-height:17px}
.amb-breath{position:fixed;z-index:65;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:6px 6px 6px 8px;border-radius:999px;background:var(--amb-bg);color:var(--amb-fg);box-shadow:var(--amb-sh);max-width:calc(100vw - 24px)}
@media(max-width:767px){.amb-breath{bottom:calc(96px + env(safe-area-inset-bottom))}}
.amb-bc{width:56px;height:56px;position:relative;flex:none}
.amb-bc i{position:absolute;inset:0;border-radius:50%;background:var(--amb-ac);opacity:.2;transform:scale(.5);will-change:transform}
.amb-bc i+i{inset:18px;opacity:.85;transform:none}
.amb-bt{min-width:118px}.amb-bt b{display:block;font-size:15px;font-weight:750}.amb-bt small{display:block;font-size:12.5px;color:var(--amb-mut);font-variant-numeric:tabular-nums}
.amb-breath button{width:44px;height:44px;border-radius:50%;border:0;background:var(--amb-soft);color:inherit;font-size:22px;line-height:1;cursor:pointer;flex:none}
html:not([data-theme="classic"]) .amb-pop{animation:ambIn .2s cubic-bezier(.2,.8,.2,1)}
html:not([data-theme="classic"]) .amb-pop.amb-sheet{animation:ambSheet .28s cubic-bezier(.2,.8,.2,1)}
@keyframes ambIn{from{opacity:0;transform:translateY(-6px) scale(.98)}}
@keyframes ambSheet{from{opacity:0;transform:translateY(24px)}}
@media (prefers-reduced-motion:reduce){.amb-pop{animation:none!important}.amb-tg .amb-sw,.amb-tg .amb-sw::after{transition:none}}
`;
    D.head.appendChild(st);
  })();

  const btn = D.createElement("button");
  btn.type = "button"; btn.className = "icon-btn amb-btn"; btn.title = "Fon musiqisi";
  btn.setAttribute("aria-label", "Fon musiqisi"); btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = ICO.note;
  let pop = null, opener = null, offOut = null, breathEl = null, breathRaf = 0, breathIv = 0;

  const placeBtn = safe(() => {
    const app = $("#app"), shown = app && !app.classList.contains("hidden"), acts = $(".tb-actions");
    if (!shown) { if (btn.isConnected) btn.remove(); if (pop) closePop(false); return; }
    const p0 = btn.parentNode;
    if (acts && theme() !== "classic") {
      const fxb = acts.querySelector(":scope > .fx-theme-btn");
      if (btn.parentNode !== acts || (fxb && btn.nextElementSibling !== fxb)) fxb ? acts.insertBefore(btn, fxb) : acts.appendChild(btn);
      btn.classList.remove("amb-float");
    } else { if (btn.parentNode !== D.body) D.body.appendChild(btn); btn.classList.add("amb-float"); }
    if (pop && btn.parentNode !== p0 && opener === btn) closePop(false);
  });

  const fmtLeft = () => { if (!endAt) return ""; const m = Math.max(0, Math.ceil((endAt - Date.now()) / timerUnit)); return `Taymer: ${m} dəq qalıb`; };
  const ui = safe(() => {
    btn.classList.toggle("amb-on", playing);
    btn.title = playing ? "Fon musiqisi — səslənir" : "Fon musiqisi";
    emit();
    if (!pop) return;
    $$(".amb-st", pop).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.st === S.st)));
    $$(".amb-seg button", pop).forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.m === S.timer)));
    const pb = $(".amb-play", pop);
    const lbl = playing ? "Dayandır" : (started || resumable) ? "Davam et" : "Başlat";
    pb.innerHTML = (playing ? ICO.pause : ICO.play) + `<span>${lbl}</span>`; pb.setAttribute("aria-pressed", String(playing));
    const any = S.st !== "none" || Object.values(S.nat).some(v => v > 0);
    const s = $(".amb-status", pop), txt = msg || (playing ? (S.st !== "none" ? `Səslənir: ${stName(S.st)}` : "Səslənir: təbiət səsləri") + (endAt ? " · " + fmtLeft() : "") : any ? "Dayandırılıb" + (S.timer ? ` · taymer ${S.timer} dəq` : "") : "Musiqi və ya təbiət səsi seçin");
    if (s.textContent !== txt) s.textContent = txt;
    const tg = $(".amb-tg", pop); tg.setAttribute("aria-pressed", String(!!breathEl));
  });

  const placePop = safe(anchor => {
    if (!pop) return;
    if (MOB.matches || !anchor || !anchor.isConnected || !anchor.getClientRects().length) { pop.classList.add("amb-sheet"); return; }
    pop.classList.remove("amb-sheet");
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const below = innerHeight - r.bottom - 8 >= h || r.top < h + 16, x = r.left + r.width / 2 > innerWidth / 2 ? r.right - w : r.left;
    pop.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + "px";
    pop.style.top = Math.max(8, below ? r.bottom + 8 : r.top - h - 8) + "px";
  });
  const closePop = safe((refocus = true) => {
    if (!pop) return; pop.remove(); pop = null; btn.setAttribute("aria-expanded", "false");
    if (offOut) { offOut(); offOut = null; }
    const o = opener; opener = null;
    if (refocus) { if (o && o.isConnected && o.getClientRects().length) o.focus({ preventScroll: true }); else if (btn.isConnected && btn.getClientRects().length) btn.focus({ preventScroll: true }); }
  });
  const openPop = safe(anchor => {
    if (pop) return closePop();
    opener = anchor || btn;
    pop = D.createElement("div"); pop.className = "amb-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Fon musiqisi");
    pop.innerHTML = `<div class="amb-hd">${ICO.note}<div><b>Fon musiqisi</b><small>Sakitləşdirici musiqi və təbiət səsləri</small></div><button type="button" class="amb-x" aria-label="Bağla"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
<div class="amb-h" id="amb-h1">Musiqi</div>
<div class="amb-sts" role="group" aria-labelledby="amb-h1">${STL.map(([k, l, d]) => `<button type="button" class="amb-st" data-st="${k}" aria-pressed="false">${ICO[k]}<span><b>${l}</b>${k === "none" ? "" : `<small>${d}</small>`}</span></button>`).join("")}</div>
<div class="amb-ctl"><button type="button" class="amb-play" aria-pressed="false"></button><label class="amb-vol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/></svg><span class="fx-sr amb-sr">Səs səviyyəsi</span><input type="range" class="amb-volr" min="0" max="100" step="5" value="${Math.round(S.vol * 100)}" aria-label="Səs səviyyəsi"></label></div>
<div class="amb-status" role="status" aria-live="polite"></div>
<div class="amb-h" id="amb-h2">Təbiət səsləri</div>
<div role="group" aria-labelledby="amb-h2">${NTL.map(([k, l]) => `<div class="amb-row">${ICO[k]}<label for="amb-n-${k}">${l}</label><input type="range" id="amb-n-${k}" data-n="${k}" min="0" max="100" step="5" value="${Math.round(S.nat[k] * 100)}"><span class="amb-v" aria-hidden="true"></span></div>`).join("")}</div>
<div class="amb-h" id="amb-h3">Dayandırma taymeri</div>
<div class="amb-seg" role="group" aria-labelledby="amb-h3">${[[0, "Yox"], [15, "15 dəq"], [30, "30 dəq"], [60, "60 dəq"]].map(([m, l]) => `<button type="button" data-m="${m}" aria-pressed="false"${m ? ` aria-label="${m} dəqiqədən sonra dayandır"` : ` aria-label="Taymer yoxdur"`}>${l}</button>`).join("")}</div>
<button type="button" class="amb-tg" aria-pressed="false">${ICO.breath}<span>Nəfəs məşqi<small>4 saniyə al · 6 saniyə ver</small></span><span class="amb-sw" aria-hidden="true"></span></button>`;
    // .amb-sr: ekran oxuyucu üçün gizli mətn (fx.js-in .fx-sr sinfi olmasa da işləsin)
    const sr = $(".amb-sr", pop); sr.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap";
    D.body.appendChild(pop);
    const vals = () => $$("input[data-n]", pop).forEach(i => { const v = +i.value; i.nextElementSibling.textContent = v ? v + "%" : "Sönük"; i.setAttribute("aria-valuetext", v ? v + " faiz" : "Sönük"); });
    vals(); ui(); placePop(opener);
    btn.setAttribute("aria-expanded", "true"); if (opener !== btn && opener.setAttribute) opener.setAttribute("aria-expanded", "true");
    pop.addEventListener("click", safe(e => {
      const t = e.target.closest("button"); if (!t || !pop.contains(t)) return;
      if (t.classList.contains("amb-x")) return closePop();
      if (t.classList.contains("amb-st")) return setStation(t.dataset.st);
      if (t.classList.contains("amb-play")) { playing ? pause() : play(); return; }
      if (t.dataset.m != null && t.closest(".amb-seg")) return setTimer(+t.dataset.m);
      if (t.classList.contains("amb-tg")) { toggleBreath(); ui(); }
    }));
    pop.addEventListener("input", safe(e => {
      const i = e.target; if (i.classList.contains("amb-volr")) return setVol(+i.value / 100);
      if (i.dataset.n) { setNat(i.dataset.n, +i.value / 100); vals(); }
    }));
    pop.addEventListener("keydown", safe(e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); return; }
      const a = D.activeElement; if (!a || a.tagName !== "BUTTON") return;
      const k = e.key, grid = a.classList.contains("amb-st") || a.closest(".amb-seg");
      if (k === "ArrowDown" || k === "ArrowUp" || (grid && (k === "ArrowLeft" || k === "ArrowRight"))) {
        const list = grid ? $$("button", a.parentNode) : $$("button", pop), i = list.indexOf(a); if (i < 0) return;
        e.preventDefault(); const fwd = k === "ArrowDown" || k === "ArrowRight"; list[(i + (fwd ? 1 : list.length - 1)) % list.length].focus();
      }
    }));
    pop.addEventListener("focusout", safe(e => { if (pop && e.relatedTarget && !pop.contains(e.relatedTarget) && e.relatedTarget !== opener && !(breathEl && breathEl.contains(e.relatedTarget))) closePop(false); }));
    const down = safe(e => { if (pop && !pop.contains(e.target) && !(opener === btn && btn.contains(e.target))) closePop(false); });
    const rs = safe(() => placePop(opener));
    setTimeout(() => { D.addEventListener("pointerdown", down, true); addEventListener("resize", rs, { passive: true }); }, 0);
    offOut = () => { D.removeEventListener("pointerdown", down, true); removeEventListener("resize", rs); };
    let ti = setInterval(safe(() => { if (!pop) return clearInterval(ti); ui(); }), 1000);
    ($(".amb-play", pop)).focus({ preventScroll: true });
  });
  btn.addEventListener("click", safe(e => { e.stopPropagation(); openPop(btn); }));

  // ───────── Nəfəs məşqi (4 s al · 6 s ver) ─────────
  const clk0 = performance.now();
  const breathPhase = () => { const t = ctx && E && ctx.state === "running" ? ctx.currentTime - E.anchor : (performance.now() - clk0) / 1000; return ((t % 10) + 10) % 10; };
  const toggleBreath = safe(() => {
    if (breathEl) { cancelAnimationFrame(breathRaf); clearInterval(breathIv); breathEl.remove(); breathEl = null; return; }
    breathEl = D.createElement("div"); breathEl.className = "amb-breath"; breathEl.setAttribute("role", "region"); breathEl.setAttribute("aria-label", "Nəfəs məşqi");
    breathEl.innerHTML = `<div class="amb-bc" aria-hidden="true"><i></i><i></i></div><div class="amb-bt"><b>Nəfəs al</b><small>1</small></div><button type="button" aria-label="Nəfəs məşqini bağla">×</button>`;
    D.body.appendChild(breathEl);
    const ring = $(".amb-bc i", breathEl), bt = $(".amb-bt b", breathEl), bs = $(".amb-bt small", breathEl);
    $("button", breathEl).addEventListener("click", safe(() => { const f = pop && pop.contains(D.activeElement); toggleBreath(); ui(); if (!f && btn.isConnected && btn.getClientRects().length) btn.focus({ preventScroll: true }); }));
    const txt = safe(() => { const p = breathPhase(), inh = p < 4, n = inh ? Math.floor(p) + 1 : Math.floor(p - 4) + 1, w = inh ? "Nəfəs al" : "Nəfəs ver"; if (bt.textContent !== w) bt.textContent = w; const s = `${n} / ${inh ? 4 : 6}`; if (bs.textContent !== s) bs.textContent = s; });
    const frame = safe(() => {
      if (!breathEl) return;
      if (!RM.matches) { const p = breathPhase(), k = p < 4 ? .5 - .5 * Math.cos(Math.PI * p / 4) : .5 + .5 * Math.cos(Math.PI * (p - 4) / 6); ring.style.transform = `scale(${(.5 + .5 * k).toFixed(4)})`; }
      else ring.style.transform = "scale(.75)";
      breathRaf = requestAnimationFrame(frame);
    });
    txt(); breathIv = setInterval(txt, 200); frame();
  });

  // ───────── Menyu bəndi ─────────
  const decorateMenu = safe(p => {
    if (p.querySelector(".amb-menu") || !p.querySelector('[data-m="out"]')) return;
    const b = D.createElement("button"); b.type = "button"; b.className = "amb-menu"; b.setAttribute("aria-haspopup", "dialog");
    b.innerHTML = ICO.note + "Fon musiqisi";
    const ref = p.querySelector('[data-m="pw"]'); ref ? p.insertBefore(b, ref) : p.appendChild(b);
    b.addEventListener("click", safe(e => {
      e.stopPropagation(); const anchor = MOB.matches ? $("#bMenu") : $("#meBtn"); p.remove();
      openPop(anchor && anchor.getClientRects().length ? anchor : btn);
    }));
  });

  const mo = new MutationObserver(safe(list => {
    let place = false;
    for (const r of list) {
      if (r.type === "attributes") { place = true; continue; }
      r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains("pop")) decorateMenu(n); });
    }
    if (place) placeBtn();
  }));
  safe(() => {
    mo.observe(D.body, { childList: true });
    mo.observe(H, { attributes: true, attributeFilter: ["data-theme"] });
    const app = $("#app"); if (app) mo.observe(app, { attributes: true, attributeFilter: ["class"] });
    const ta = $(".tb-actions"); if (ta) mo.observe(ta, { childList: true });
    placeBtn();
  })();
  D.addEventListener("keydown", safe(e => { if (pop && e.key === "Escape") { e.preventDefault(); closePop(); } }));
  MOB.addEventListener && MOB.addEventListener("change", safe(() => { if (pop) placePop(opener); }));
  // tb-actions dəyişəndə (fx.js düyməsini əlavə edəndə) sıranı qoru
  const reorder = new MutationObserver(safe(() => { if (btn.parentNode && btn.parentNode.classList && btn.parentNode.classList.contains("tb-actions")) { const f = btn.parentNode.querySelector(":scope > .fx-theme-btn"); if (f && btn.nextElementSibling !== f) placeBtn(); } }));
  safe(() => { const ta = $(".tb-actions"); if (ta) reorder.observe(ta, { childList: true }); })();

  // ═════════════ Xarici idarəetmə (radio) — eyni mühərrik, ikinci səs mənbəyi yaranmır ═════════════
  const snapshot = () => ({ playing, style: S.st, nat: Object.assign({}, S.nat), vol: S.vol, muted, timer: S.timer });
  function emit() { subs.forEach(cb => safe(cb)(snapshot())); }
  W.Ambient = {
    styles: () => Object.keys(STATIONS),
    nature: () => Object.keys(NATURE),
    // id: musiqi stili və ya təbiət səsi (seçilən tək səslənir); boşdursa — cari qarışıq davam edir
    play: safe(id => {
      if (STATIONS[id] || NATURE[id]) {
        const st = STATIONS[id] ? id : "none";
        Object.keys(NATURE).forEach(k => { const v = k === id ? .7 : 0; if (S.nat[k] !== v) setNat(k, v); });
        setStation(st);
      }
      if (!playing) play();
    }),
    stop: safe((fade = 1) => { pause(fade); }),
    next: safe(() => { const a = Object.keys(STATIONS); W.Ambient.play(a[(a.indexOf(S.st) + 1) % a.length]); }),
    setVol: safe(v => { setVol(Math.max(0, Math.min(1, +v || 0))); }),
    mute: safe(b => { muted = !!b; if (E) E.master.gain.setTargetAtTime(masterFor(muted ? 0 : S.vol), ctx.currentTime, .05); emit(); }),
    state: snapshot,
    // Ortaq AudioContext (UI səsləri üçün). İlk istifadəçi səsləndirməsinə qədər null; burada yaradılmır.
    // Pauzada kontekst dayandırılır (suspended) — istifadə edən tərəf jestdə resume() çağırmalıdır.
    context: () => ctx,
    on: cb => { subs.add(cb); return () => subs.delete(cb); },
  };

  // ═════════════ Sınaq üçün kiçik qarmaq ═════════════
  const wav = (b, normTo) => {
    const ch = b.numberOfChannels, n = b.length, sr = b.sampleRate, data = []; let pk = 0;
    for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); data.push(d); for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); }
    const k = normTo ? normTo / (pk || 1) : 1, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, "RIFF"); v.setUint32(4, 36 + n * ch * 2, true); ws(8, "WAVE"); ws(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); ws(36, "data"); v.setUint32(40, n * ch * 2, true);
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i] * k)); v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true); o += 2; }
    const u = new Uint8Array(buf); let str = ""; for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(str);
  };
  W.__amb = {
    errors: () => ERR.slice(),
    state: () => ({ ctx: ctx ? ctx.state : "none", playing, station: S.st, stationNow: E ? E.stationId : null, nat: Object.assign({}, S.nat), timer: S.timer, endAt, resumable, started, master: E ? E.master.gain.value : 0, nodes: E ? Object.keys(E.nat) : [] }),
    level: () => { if (!E) return { rms: 0, peak: 0 }; const a = new Float32Array(E.an.fftSize); E.an.getFloatTimeDomainData(a); let s = 0, p = 0; for (const x of a) { s += x * x; p = Math.max(p, Math.abs(x)); } return { rms: Math.sqrt(s / a.length), peak: p }; },
    setTimerUnit: ms => { timerUnit = Math.max(10, +ms || 60000); },
    breathPhase,
    render: async (o = {}) => {
      const sec = o.sec || 8, sr = o.sr || 44100, OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext;
      const oc = new OAC(2, Math.floor(sec * sr), sr), prev = rnd; let e;
      rnd = mulberry(o.seed || 7);
      try {
        e = Engine(oc, false); e.log = []; e.master.gain.value = masterFor(o.vol == null ? 1 : o.vol);
        e.fade.gain.setValueAtTime(0, 0); e.fade.gain.linearRampToValueAtTime(1, 1.5);
        e.setStation(o.st || "none", .02); Object.entries(o.nat || {}).forEach(([k, v]) => e.setNature(k, v, .02));
        e.tick(sec);
      } finally { rnd = prev; }
      const b = await oc.startRendering(), from = Math.floor(sr * Math.min(2, sec / 4));
      let s = 0, p = 0, cnt = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > p) p = x; if (i >= from) { s += x * x; cnt++; } } }
      return { rms: Math.sqrt(s / (cnt || 1)), peak: p, log: o.log ? e.log : e.log.length, wav: o.wav ? wav(b, o.norm || 0) : null };
    },
  };
})();
