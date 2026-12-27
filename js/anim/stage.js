// ================= Canlı personajlar · 3. SƏHNƏ (one loop, visibility, pooling, timelines) =================
//  · Scene composition agent — places actors (depth rows, facing, z-order by depth), foreground props (tables) over them.
//  · Crowd agent — cheap background people: lower update rate, no saccades, small scale, muted colours.
//  · NPC autonomy agent — in group scenes, flagged NPCs act on their own every few seconds: approach, wave/call,
//    comfort whoever is crying, step away from anger, leave the frame.
//  · Audio sync agent — timeline cues become DOM CustomEvents "anim:cue" {type} (js/sound.js may listen; nothing required).
//  · Performance — ONE requestAnimationFrame loop for every scene; only scenes on screen animate (IntersectionObserver),
//    nothing runs while the tab is hidden; at most MAX_LIVE characters animate at full rate, the rest tick at ~12 fps;
//    portraits are cached as strings (pool); prefers-reduced-motion → still poses that change only at story beats, with a fade.
"use strict";
const Stage = (() => {
  const HAS_DOM = typeof document !== "undefined" && typeof window !== "undefined";
  const MAX_LIVE = 8, scenes = new Set(), specs = new Map();
  let raf = 0, last = 0, seq = 0, frame = 0;
  const reduced = () => HAS_DOM && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cue = (type, d = {}) => { if (HAS_DOM) try { document.dispatchEvent(new CustomEvent("anim:cue", { detail: { type, ...d } })); } catch (e) { } };
  const stats = { frames: 0, ms: 0, live: 0 };

  class Scene {
    constructor(spec) {
      this.spec = spec; this.t = 0; this.si = 0; this.vis = !HAS_DOM; this.el = null; this.R = [];
      this.steps = (spec.tl || []).slice().sort((a, b) => a[0] - b[0]);
      this.actors = (spec.cast || []).map((c, i) => { const a = new Anim.Actor(c.person, c); a.i = i; a.auto = !!c.auto; a.hidden = !!c.hidden; if (c.e) a.feel(c.e); if (c.look != null) a._look0 = c.look; return a; });
      this.actors.forEach(a => { if (a._look0 != null) a.lookAt(this.actors[a._look0]); });
      this.api = makeApi(this);
      this.prio = spec.prio || 1; this.done = false; this.autoT = 2.5;
      this._run(0); for (const a of this.actors) { a.update(0, 0); for (const k in a.emoT) a.emo[k] = a.emoT[k]; a.update(.001, 0); }
    }
    _run(t) { while (this.si < this.steps.length && this.steps[this.si][0] <= t) { try { this.steps[this.si][1](this.api); } catch (e) { if (typeof console !== "undefined") console.warn("anim step", e); } this.si++; } }
    html() {
      const s = this.spec, vb = s.viewBox || "0 0 320 140";
      const order = this.order();
      const body = order.map(a => `<g class="an-a${a.cheap ? " crowd" : ""}" data-u="${a.uid}"${a.hidden ? ' style="display:none"' : ""}>${Rig.svg(a.C, a.pose, a.face)}</g>`).join("");
      // static background and foreground live in their own SVG layers: a frame repaints only the people
      const L = (cls, inner) => `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
      const lt = typeof ANIM !== "undefined" && s.light ? ANIM.lightLayer(s.light) : "";
      return `${L("an-bgl", s.bgSvg || "")}<svg class="an-svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${(s.label || "").replace(/"/g, "")}"><g class="an-cast">${body}</g><g class="an-fx"></g></svg>${s.fgSvg || s.overlay ? L("an-fgl", (s.fgSvg || "") + (s.overlay || "")) : ""}${lt}`;
    }
    order() { return this.actors.slice().sort((a, b) => (a.z - b.z) || (a.y - b.y) || (a.i - b.i)); }
    bind(root) {
      this.el = root; this.svg = root.querySelector("svg.an-svg"); this.fx = this.svg.querySelector(".an-fx"); this.cast = this.svg.querySelector(".an-cast");
      for (const a of this.actors) { a.g = this.svg.querySelector(`[data-u="${a.uid}"]`); a.R = Rig.bind(a.g.firstChild); }
      this.zkey = this.order().map(a => a.uid).join();
      if (this.pendingFx) { this.fx.innerHTML = this.pendingFx.join(""); this.pendingFx = null; }
    }
    tick(dt, full) {
      this.t += dt; this._run(this.t);
      if (this.spec.loop && this.si >= this.steps.length && this.t > (this.spec.dur || 0)) this.restart();
      this.autonomy(dt);
      if (this.spec.onTick) try { this.spec.onTick(this, this.t); } catch (e) { }
      for (const a of this.actors) {
        if (a.cheap && !full && (frame + a.uid) % 4) { a._acc = (a._acc || 0) + dt; continue; }
        a.update(dt + (a._acc || 0), this.t); a._acc = 0;
        if (a.R) { Rig.apply(a.R, a.C, a.pose, a.face, this.t); if (a.g && (a.hidden ? "none" : "") !== a.g.style.display) a.g.style.display = a.hidden ? "none" : ""; }
      }
      const zk = this.order().map(a => a.uid).join();
      if (this.cast && zk !== this.zkey) { this.zkey = zk; for (const a of this.order()) this.cast.appendChild(a.g); }
    }
    restart() {
      const s = this.spec; this.t = 0; this.si = 0;
      this.actors.forEach((a, i) => { const c = s.cast[i]; a.x = c.x || 0; a.y = c.y || 0; a.dir = c.dir || 1; a.s = c.s || 1; a.z = c.z || 0; a.target = null; a.look = null; a.attach = null; a.hidden = !!c.hidden; a.set(c.state || "idle", { now: 1 }); a.feel(c.e || {}); if (a.R && a.R.f.cap) a.R.f.cap.style.display = ""; a.prop = { N: "", F: "" }; });
      this.actors.forEach(a => { if (a._look0 != null) a.lookAt(this.actors[a._look0]); });
      if (this.el) this.el.classList.remove("an-blown", "an-shake");
      if (this.fx) this.fx.innerHTML = ""; this._run(0);
    }
    // NPC autonomy agent
    autonomy(dt) {
      const auto = this.actors.filter(a => a.auto && !a.target && !a.attach); if (!auto.length) return;
      this.autoT -= dt; if (this.autoT > 0) return;
      const r = Rig.rng(Math.floor(this.t * 10) + 7); this.autoT = 2.2 + r() * 2.5;
      const a = auto[Math.floor(r() * auto.length)], others = this.actors.filter(b => b !== a && !b.hidden);
      if (typeof ANIM !== "undefined") { if (ANIM.runCrowd(a, this, r)) return; const gs = ANIM.gestureFor(a, r); if (gs && r() < .5) { a.set(gs); return; } }
      const crying = others.find(b => b.emo.sad > .6), angry = others.find(b => b.emo.anger > .6 && Math.abs(b.x - a.x) < 40);
      if (crying && a.pers.warm > .4) { a.lookAt(crying); a.moveTo(crying.x - 16 * Math.sign(crying.x - a.x || 1), { then: "hug" }); cue("comfort"); }
      else if (angry) { a.moveTo(cl(a.x + Math.sign(a.x - angry.x || 1) * 30, 8, 312), { then: "armscross" }); }
      else { const pick = r(); const b = others[Math.floor(r() * others.length)];
        if (pick < .35 && b) { a.lookAt(b); a.moveTo(cl(b.x - 22 * Math.sign(b.x - a.x || 1), 10, 310), { then: r() < .5 ? "talk" : "laugh" }); }
        else if (pick < .55 && b) { a.lookAt(b); a.set("wave"); }
        else if (pick < .75) a.set(["lookaround", "clap", "laugh", "drink"][Math.floor(r() * 4)]);
        else if (b) { a.lookAt(b); a.set(["listen", "talk", "smile"][Math.floor(r() * 3)]); } }
    }
  }
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  // the timeline vocabulary scenarios use
  function makeApi(S) {
    const A = i => S.actors[i];
    return {
      A, S, cue,
      set: (i, st, o) => A(i) && A(i).set(st, o), feel: (i, e, hold) => A(i) && A(i).feel(e, hold),
      move: (i, x, o) => A(i) && A(i).moveTo(x, o), look: (i, j) => A(i) && A(i).lookAt(j == null ? null : A(j)),
      face: (i, d) => { if (A(i)) { A(i).dir = d; A(i).look = null; } }, show: (i, v = 1) => { if (A(i)) A(i).hidden = !v; },
      attach: (i, j, bone, dx, dy, dir) => { if (A(i)) A(i).attach = j == null ? null : { actor: A(j), bone, dx, dy, dir }; },
      at: (i, x, y) => { if (A(i)) { if (x != null) A(i).x = x; if (y != null) A(i).y = y; } }, z: (i, z) => { if (A(i)) A(i).z = z; },
      fx: html => { if (reduced()) return; if (S.fx) S.fx.insertAdjacentHTML("beforeend", html); else (S.pendingFx = S.pendingFx || []).push(html); }, clearFx: () => { if (S.fx) S.fx.innerHTML = ""; },
      prop: (i, p, far) => { if (A(i)) A(i).prop[far ? "F" : "N"] = p || ""; }
    };
  }

  // ---------- the loop ----------
  function loop(now) {
    raf = 0; if (HAS_DOM && document.hidden) return;
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; frame++;
    const t0 = performance.now();
    const vis = [...scenes].filter(s => s.vis && s.el && s.el.isConnected).sort((a, b) => b.prio - a.prio);
    let live = 0;
    for (const s of vis) {
      const n = s.actors.filter(a => !a.cheap && !a.hidden).length, full = live + n <= MAX_LIVE || s === vis[0];
      if (!full && frame % 5) continue; // over budget: this scene ticks at ~12 fps
      s.tick(full ? dt : dt * 5, full); live += n;
    }
    for (const s of [...scenes]) if (s.el && !s.el.isConnected) unmount(s);
    stats.frames++; stats.ms += performance.now() - t0; stats.live = live;
    if (vis.length) raf = requestAnimationFrame(loop); else last = 0;
  }
  const kick = () => { if (HAS_DOM && !raf && !document.hidden && !reduced()) { last = 0; raf = requestAnimationFrame(loop); } };
  let io = null;
  function observe(s) {
    if (!HAS_DOM) return;
    if (!io && "IntersectionObserver" in window) io = new IntersectionObserver(es => { for (const e of es) { const sc = e.target.__scene; if (sc) sc.vis = e.isIntersecting; } kick(); }, { rootMargin: "40px" });
    if (io) io.observe(s.el); else s.vis = true;
  }
  function unmount(s) { scenes.delete(s); if (io && s.el) io.unobserve(s.el); if (s.el) s.el.__scene = null; }

  // reduced motion: story beats as still poses (simulate silently to each beat, then show it with a soft fade)
  function stillBeats(s) {
    const beats = s.steps.map(x => x[0]).filter((t, i, a) => a.indexOf(t) === i);
    let bi = 0; const show = () => {
      if (!s.el || !s.el.isConnected) return;
      const next = beats[bi + 1] ?? (s.t + 1.2), end = Math.max(next - .05, s.t + .8);
      while (s.t < end) s.tick(.05, true);
      s.svg.classList.remove("an-fade"); void s.svg.getBoundingClientRect(); s.svg.classList.add("an-fade");
      bi++; if (bi < beats.length) setTimeout(show, 1500);
    };
    show();
  }

  // ---------- public: build, then mount ----------
  function create(spec) {
    const id = "an" + (++seq); const S = new Scene(spec); specs.set(id, S); if (specs.size > 40) specs.delete(specs.keys().next().value);
    const L = typeof ANIM !== "undefined" && spec.light && ANIM.LIGHTS[spec.light]; return { id, scene: S, html: `<div class="anim-stage ${spec.cls || ""}${L && L.rim ? " an-rim" : ""}${spec.light ? " an-l-" + spec.light : ""}" data-anim="${id}"${L && L.rim ? ` style="--an-rim:${L.rim}"` : ""}>${S.html()}</div>` };
  }
  function mount(el) {
    const S = specs.get(el.getAttribute("data-anim")); if (!S || el.__scene) return S;
    specs.delete(el.getAttribute("data-anim"));
    el.__scene = S; S.bind(el); scenes.add(S); observe(S);
    if (reduced()) stillBeats(S); else kick();
    return S;
  }
  function mountAll(root = HAS_DOM ? document : null) { if (!root) return; root.querySelectorAll(".anim-stage[data-anim]").forEach(el => { if (!el.__scene) mount(el); }); }
  function into(container, spec) { const c = create(spec); container.innerHTML = c.html; return mount(container.firstElementChild); }
  if (HAS_DOM) {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
    const mo = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.(".anim-stage[data-anim]") || n.querySelector?.(".anim-stage[data-anim]"))) return mountAll(); });
    const start = () => mo.observe(document.body, { childList: true, subtree: true });
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  }
  return { create, mount, mountAll, into, Scene, cue, stats, reduced, scenes, MAX_LIVE };
})();
if (typeof globalThis !== "undefined") globalThis.Stage = Stage;
