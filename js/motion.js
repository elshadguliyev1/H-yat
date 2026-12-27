/* Motion — gameplay animation layer for "Həyat, sən nə qəribəsən…".
   Pure presentation: never touches game state and never calls the seeded R()/rnd/pick/chance (Math.random only).
   Everything runs on transform/opacity (WAAPI + CSS), reads layout at most once per gesture, and becomes instant
   under prefers-reduced-motion. Without a DOM (node test sandbox) every call is a safe no-op; callbacks still run. */
"use strict";
const Motion = (() => {
  const DOM = typeof window !== "undefined" && typeof document !== "undefined" && !!document.createElement;
  const reduced = () => !DOM || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const can = () => DOM && !reduced();
  const raf = cb => (DOM && window.requestAnimationFrame ? window.requestAnimationFrame(cb) : 0);
  const now = () => (DOM && window.performance ? performance.now() : 0);
  const wait = (ms, fn) => (DOM ? setTimeout(fn, ms) : fn());
  const $ = s => (DOM ? document.querySelector(s) : null);
  const $$ = (s, root) => (DOM ? [...(root || document).querySelectorAll(s)] : []);
  const g = name => { try { return typeof globalThis.heyatGet === "function" ? globalThis.heyatGet(name) : undefined; } catch (e) { return undefined; } }; // read-only access to page state (P, tab, …) without eval
  const anim = (el, frames, opts) => (el && el.animate ? el.animate(frames, Object.assign({ fill: "both", easing: "cubic-bezier(.2,.8,.2,1)" }, opts)) : null);
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  // ---------- 2. counters: old value → new value on rAF ----------
  const running = new WeakMap();
  function count(el, from, to, fmt = v => String(Math.round(v)), dur = 700, setter) {
    if (!el) return;
    const put = setter || (v => { el.textContent = v; });
    if (!can() || from === to || !isFinite(from) || !isFinite(to)) { put(fmt(to)); return; }
    const id = {}; running.set(el, id);
    const t0 = now();
    put(fmt(from));
    const step = t => {
      if (running.get(el) !== id) return; // a newer counter took over this element
      const k = Math.min(1, (t - t0) / dur), v = from + (to - from) * easeOut(k);
      put(fmt(k >= 1 ? to : v));
      if (k < 1) raf(step);
    };
    raf(step);
  }
  const firstText = el => { if (!el) return null; for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) return n; return null; };

  // ---------- render hook: counters, bars, tab direction, staggered lists ----------
  let snap = null, prev = null;
  function game() {
    if (!DOM) return;
    const P = g("P"); if (!P || !P.st) return;
    const keys = (g("STAT_KEYS") || Object.keys(P.st));
    const cur = { id: P.id, money: P.money, fame: P.fame, age: P.age, day: P.day, tab: g("tab"), st: {} };
    keys.forEach(k => { cur.st[k] = P.st[k]; });
    prev = snap; snap = cur;
    const gameEl = $("#game");
    const same = prev && prev.id === cur.id;
    if (!can()) return;
    document.documentElement.classList.add("mo-on");
    if (same && gameEl) gameEl.classList.add("mo-re"); // don't fade the whole screen again on every re-render
    // stat tiles
    $$(".stat[data-k]").forEach(tile => {
      const k = tile.dataset.k, nv = Math.round(k === "fame" ? cur.fame : cur.st[k]);
      const ov = same ? Math.round(k === "fame" ? prev.fame : prev.st[k]) : null;
      const bar = tile.querySelector(".bar i"), n = tile.querySelector(".n");
      if (!same) { if (bar) bar.classList.add("mo-grow"); return; }
      if (ov === nv || ov == null) return;
      count(n, ov, nv, v => String(Math.round(v)), 650);
      if (bar && nv > 0) anim(bar, [{ transform: `scaleX(${Math.max(0, Math.min(3, ov / nv))})` }, { transform: "scaleX(1)" }], { duration: 700, easing: "cubic-bezier(.22,.9,.3,1)" });
      else if (bar) anim(bar, [{ transform: "scaleX(1)", opacity: 1 }, { transform: "scaleX(1)", opacity: 0 }], { duration: 500 });
      if (Math.abs(nv - ov) >= 5) { tile.classList.add("mo-flash", nv > ov ? "mo-up" : "mo-dn"); wait(1300, () => tile.classList.remove("mo-flash", "mo-up", "mo-dn")); }
    });
    // money
    const fm = g("fmtMoney");
    if (same && fm && prev.money !== cur.money && (cur.age >= 10 || cur.money)) {
      const box = $(".wealth .val") || $(".mini .money"), tn = firstText(box);
      if (tn) {
        count(tn, prev.money, cur.money, v => fm(Math.abs(cur.money - prev.money) < 100 ? Math.round(v * 100) / 100 : Math.round(v)), 800, v => { tn.data = v; });
        if (Math.abs(cur.money - prev.money) >= Math.max(500, Math.abs(prev.money) * .2)) { box.classList.add("mo-flash", cur.money > prev.money ? "mo-up" : "mo-dn"); wait(1300, () => box.classList.remove("mo-flash", "mo-up", "mo-dn")); }
      }
    }
    // tab transition, direction follows the nav order
    const panel = $("#panel");
    if (panel && same && prev.tab !== cur.tab) {
      const order = $$("nav.bnav button").map(b => b.dataset.t), a = order.indexOf(prev.tab), b = order.indexOf(cur.tab);
      panel.classList.add(b >= a ? "mo-from-r" : "mo-from-l");
      const on = $(`nav.bnav button[data-t="${cur.tab}"] svg`);
      anim(on, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-3px) scale(1.15)" }, { transform: "translateY(0) scale(1)" }], { duration: 380, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "none" });
    } else if (panel && same) panel.classList.add("mo-still");
    // staggered entrance for list items that have no own delay
    if (panel) {
      let i = 0;
      $$(":scope > .card, :scope .pp, :scope .post, :scope .strip > button, :scope .feed-it", panel).forEach(el => {
        if (el.style.animationDelay) return;
        el.classList.add("mo-stg"); el.style.setProperty("--mo-i", Math.min(i++, 10));
      });
    }
  }

  // ---------- 1. +3 months: calendar page, season, birthday ----------
  const SEASONS = [["Qış", "❄️", "#79a8db"], ["Yaz", "🌱", "#79c48f"], ["Yay", "☀️", "#e3b24f"], ["Payız", "🍂", "#d9653b"]];
  const seasonOf = m => SEASONS[m === 12 || m <= 2 ? 0 : m <= 5 ? 1 : m <= 8 ? 2 : 3];
  let busyUntil = 0;
  function monthParts(day) {
    const Cal = g("Cal"); if (!Cal || day == null) return null;
    const x = Cal.toYMD(day), name = Cal.MONTHS[x.m - 1];
    return { m: x.m, y: x.y, name: name[0].toUpperCase() + name.slice(1) };
  }
  function quarter(r) {
    if (!can()) return;
    const P = g("P"); if (!P) return;
    const to = monthParts(P.day), from = monthParts(prev && prev.id === P.id ? prev.day : P.day - 91);
    if (!to) return;
    const [sn, si, sc] = seasonOf(to.m), bday = !!(r && r.birthday);
    const ov = document.createElement("div");
    ov.className = "mo-time" + (bday ? " mo-bd" : ""); ov.setAttribute("aria-hidden", "true");
    ov.style.setProperty("--season", sc);
    const page = p => `<div class="mo-pg"><small>${p.y}</small><b>${p.name}</b></div>`;
    const candles = bday ? Array.from({ length: Math.min(P.age, 9) }, (_, i) => `<i style="--i:${i}"></i>`).join("") : "";
    ov.innerHTML = `<div class="mo-cal"><div class="mo-rings"><i></i><i></i></div><div class="mo-stack">${page(to)}<div class="mo-flip">${page(from || to)}</div></div><div class="mo-season">${si} ${sn}</div></div>`
      + (bday ? `<div class="mo-cake"><div class="mo-candles">${candles}</div><div class="mo-cake-body"></div><div class="mo-cake-age">${P.age} yaş</div></div>` : "");
    document.body.append(ov);
    const total = bday ? 2300 : 1150;
    busyUntil = now() + total * .8;
    wait(total, () => ov.remove());
    if (bday) {
      const b = $(".age-big b");
      if (b) {
        const a = P.age;
        b.innerHTML = `<span class="mo-roll"><span><i>${a - 1}</i><i>${a}</i></span></span>`;
        const col = b.querySelector(".mo-roll > span");
        const an = anim(col, [{ transform: "translateY(0)" }, { transform: "translateY(0)", offset: .55 }, { transform: "translateY(-50%)" }], { duration: 1500, easing: "cubic-bezier(.34,1.56,.64,1)" });
        if (an) an.onfinish = () => { if (b.isConnected) b.textContent = a; };
      }
      if ([1, 7, 16, 18, 21, 25, 30, 40, 50, 60, 70, 80, 90, 100].includes(P.age)) wait(1300, () => confetti({ n: 110 }));
    }
  }

  // ---------- 3. event scene ----------
  const splitLines = t => {
    let parts = t.split(/(?<=[.!?…])\s+/).filter(Boolean);
    if (parts.length === 1 && t.length > 70) { const c = t.search(/,\s|\s—\s|:\s/g); if (c > 20 && c < t.length - 15) parts = [t.slice(0, c + 1), t.slice(c + 1).trim()]; }
    return parts;
  };
  function eventIn(sheet, tone) {
    if (!sheet) return;
    sheet.dataset.moTone = tone || "";
    if (!can()) return;
    const modal = sheet.parentNode, delay = Math.max(0, busyUntil - now());
    modal.classList.add("mo-cine"); sheet.classList.add("mo-ev");
    modal.style.setProperty("--mo-d0", Math.round(delay) + "ms");
    const q = sheet.querySelector(".q");
    let n = 0;
    if (q) {
      const lines = splitLines(q.textContent);
      q.textContent = "";
      lines.forEach((l, i) => { const s = document.createElement("span"); s.className = "mo-ln"; s.style.setProperty("--i", i); s.textContent = l + (i < lines.length - 1 ? " " : ""); q.append(s); });
      n = lines.length;
    }
    const intro = 420 + n * 240;
    sheet.style.setProperty("--mo-cd", intro + "ms");
    const ready = () => sheet.classList.add("mo-ready");
    const timer = setTimeout(ready, delay + intro + 200);
    sheet.addEventListener("pointerdown", () => { if (sheet.classList.contains("mo-ready")) return; clearTimeout(timer); sheet.classList.add("mo-skip"); ready(); }, { once: true });
    wait(delay + intro, () => {
      if (!sheet.isConnected || sheet.classList.contains("mo-turned")) return;
      if (tone === "dramatic") anim(sheet, [0, -7, 6, -4, 3, -1, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 420, easing: "ease-out", fill: "none" });
      if (tone === "joy") anim(sheet.querySelector(".big"), [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-14px) scale(1.08,.94)" }, { transform: "translateY(0) scale(.96,1.05)" }, { transform: "translateY(-5px)" }, { transform: "none" }], { duration: 620, easing: "ease-out", fill: "none" });
    });
  }
  // a choice was tapped: highlight it, dim the rest, turn the page, then show the result
  function select(btn, done) {
    if (!can() || !btn) { done(); return; }
    const box = btn.closest(".choices"), sheet = btn.closest(".sheet");
    if (box) { box.classList.add("mo-picked"); $$("button", box).forEach(b => { b.disabled = b !== btn; }); btn.style.pointerEvents = "none"; }
    btn.classList.add("mo-sel");
    wait(430, () => {
      if (sheet) sheet.style.transformOrigin = "left center";
      const a = anim(sheet, [{ transform: "perspective(1400px) rotateY(0)", opacity: 1 }, { transform: "perspective(1400px) rotateY(-28deg) translateX(-24px)", opacity: 0 }], { duration: 200, easing: "ease-in" });
      if (a) a.onfinish = () => done(); else done();
    });
  }
  function turn(sheet, res) {
    if (!sheet) return;
    sheet.classList.add("mo-turned");
    if (!can()) return;
    sheet.style.transformOrigin = "right center";
    sheet.getAnimations && sheet.getAnimations().forEach(a => a.cancel());
    anim(sheet, [{ transform: "perspective(1400px) rotateY(32deg) translateX(24px)", opacity: 0 }, { transform: "perspective(1400px) rotateY(0) translateX(0)", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "none" });
    $$(".fx span", sheet).forEach((s, i) => { s.style.animationDelay = (240 + i * 70) + "ms"; });
    if (res && worthCelebrating(res, sheet.dataset.moTone)) wait(320, () => confetti({ n: 90 }));
  }
  function worthCelebrating(res, tone) {
    const ch = res.changes || [], gain = ch.reduce((s, [k, d]) => s + (k === "money" || k === "followers" ? 0 : Math.max(0, d)), 0), loss = ch.some(([k, d]) => d < -4 && k !== "money");
    const t = res.text || "", MAJ = g("MAJOR_RX"), GOOD = g("GOOD_RX"), BAD = g("BAD_RX");
    if (loss || (BAD && BAD.test(t))) return false;
    return (tone === "rare" && gain >= 5) || gain >= 18 || !!(MAJ && GOOD && MAJ.test(t) && GOOD.test(t));
  }

  // ---------- 4. modal closing: a ghost copy slides away while the real modal is already gone ----------
  function close(modal) {
    if (!can() || !modal || !modal.isConnected) return;
    const sh = modal.firstElementChild, top = sh ? sh.scrollTop : 0;
    const ghost = modal.cloneNode(true);
    ghost.classList.remove("modal", "mo-cine"); ghost.classList.add("mo-ghost"); ghost.setAttribute("aria-hidden", "true");
    $$("[id]", ghost).forEach(e => e.removeAttribute("id"));
    document.body.append(ghost);
    const gs = ghost.firstElementChild;
    if (gs) { gs.scrollTop = top; gs.getAnimations && gs.getAnimations().forEach(a => a.cancel()); gs.style.animation = "none"; }
    anim(gs, [{ transform: "none", opacity: 1 }, { transform: "translateY(36px) scale(.97)", opacity: 0 }], { duration: 230, easing: "ease-in" });
    const a = anim(ghost, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in" });
    if (a) a.onfinish = () => ghost.remove(); else ghost.remove();
  }

  // button press feedback (ripple) — one layout read per tap
  function ripple(e) {
    if (!can()) return;
    const b = e.target && e.target.closest && e.target.closest("button, .btn");
    if (!b || b.disabled || b.matches(".stat, nav.bnav button, .help, .mo-ghost *")) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span"); s.className = "mo-ripple";
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.classList.add("mo-rh"); b.append(s);
    const a = anim(s, [{ transform: "scale(0)", opacity: .38 }, { transform: "scale(1)", opacity: 0 }], { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)" });
    if (a) a.onfinish = () => s.remove(); else wait(600, () => s.remove());
  }

  // ---------- 5. confetti (Math.random only) ----------
  function confetti(o = {}) {
    if (!can()) return;
    const c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.className = "mo-confetti"; c.width = W * dpr; c.height = H * dpr; c.setAttribute("aria-hidden", "true");
    document.body.append(c);
    const x = c.getContext("2d"); if (!x) { c.remove(); return; }
    x.scale(dpr, dpr);
    const cols = ["#e9a04b", "#e3b24f", "#79c48f", "#79a8db", "#dc8fb5", "#a48be0", "#f4ead8"];
    const ox = o.x != null ? o.x : W / 2, oy = o.y != null ? o.y : H * .42;
    const ps = Array.from({ length: o.n || 100 }, () => {
      const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.1, v = 6 + Math.random() * 9;
      return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 5 + Math.random() * 6, h: 3 + Math.random() * 5, r: Math.random() * 6.3, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * cols.length) | 0], s: Math.random() < .25 };
    });
    const t0 = now(), life = 2300;
    const step = t => {
      const k = (t - t0) / life;
      x.clearRect(0, 0, W, H);
      if (k >= 1 || !c.isConnected) { c.remove(); return; }
      x.globalAlpha = k > .7 ? (1 - k) / .3 : 1;
      for (const p of ps) {
        p.vy += .28; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c;
        if (p.s) { x.beginPath(); x.arc(0, 0, p.h / 1.4, 0, 6.3); x.fill(); } else x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.7)) + .6);
        x.restore();
      }
      raf(step);
    };
    raf(step);
  }

  // ---------- 5b. the end: slow fade from black, memories one by one ----------
  function end() {
    if (!can()) return;
    const sec = $("#app > section.end"); if (!sec) return;
    sec.classList.add("mo-end");
    let i = 0;
    [...sec.children].forEach(el => {
      el.classList.add("mo-mem"); el.style.setProperty("--i", i++);
      if (el.classList.contains("card")) $$(":scope > p", el).forEach((p, j) => { p.classList.add("mo-mem-line"); p.style.setProperty("--j", j); });
    });
    const veil = document.createElement("div"); veil.className = "mo-veil"; veil.setAttribute("aria-hidden", "true");
    document.body.append(veil);
    const a = anim(veil, [{ opacity: 1 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: 2600, easing: "ease-out" });
    if (a) a.onfinish = () => veil.remove(); else veil.remove();
    const skip = () => { sec.classList.add("mo-skip"); veil.remove(); };
    sec.addEventListener("pointerdown", skip, { once: true });
  }

  if (DOM) document.addEventListener("pointerdown", ripple, { passive: true, capture: true });

  return { reduced, count, game, quarter, eventIn, select, turn, close, confetti, end, _season: seasonOf, _split: splitLines };
})();
if (typeof globalThis !== "undefined") globalThis.Motion = Motion;
if (typeof module !== "undefined") module.exports = Motion;
