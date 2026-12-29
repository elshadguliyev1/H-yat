// ScrollTide: ilk girişdə qısa kinematik qarşılama (qapı açılır, kamera otağa daxil olur).
// API: STIntro.maybePlay(roomEl, done, { name, user, force }) — istifadəçi başına bir dəfə.
// Yalnız transform/opacity (WAAPI). Tətbiqi heç vaxt bloklamır: istənilən xəta və ya gecikmədə done() çağırılır.
(function () {
  "use strict";
  const KEY = "musahibe-st-intro:", DUR = 4000;
  let playing = null;

  const CSS = `
#stin{position:fixed;inset:0;z-index:2147483000;overflow:hidden;cursor:pointer;font-family:inherit;contain:strict;
  --w:clamp(150px,min(56vw,31vh),300px);--h:calc(var(--w)*2.05);--ox:50%;--oy:47%}
#stin *{box-sizing:border-box;margin:0}
#stin .cam{position:absolute;left:var(--ox);top:var(--oy);width:0;height:0}
#stin .p{position:absolute}
/* divar: açırımın ətrafında 4 hissə, ortadan otaq görünür */
#stin .wall{background:linear-gradient(#141d33,#1f2c4c 70%,#19233d)}
#stin .wl,#stin .wr{top:-150vh;width:150vw;height:calc(150vh + var(--h)/2)}
#stin .wl{right:calc(var(--w)/2)}#stin .wr{left:calc(var(--w)/2)}
#stin .wt{left:calc(var(--w)/-2);width:var(--w);top:-150vh;height:calc(150vh - var(--h)/2);background:linear-gradient(#141d33 60%,#1b2645)}
#stin .dado{top:calc(var(--h)*.16);height:calc(var(--h)*.34);width:150vw;border-top:5px solid #c9a677;
  background:repeating-linear-gradient(90deg,transparent 0 58px,rgba(255,248,237,.07) 58px 60px,transparent 60px 72px),#172038}
#stin .floor{left:-150vw;width:300vw;top:calc(var(--h)/2);height:150vh;
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.22) 0 2px,transparent 2px 64px),linear-gradient(#4a2e1d,#6d442a 12%,#2e1c12 45%)}
#stin .base{top:calc(var(--h)/2 - 9px);height:9px;width:150vw;background:#c9a677}
/* açırımın içi: isti işıq və otaq silueti */
#stin .in{left:calc(var(--w)/-2);top:calc(var(--h)/-2);width:var(--w);height:var(--h);overflow:hidden}
#stin .in svg{display:block;width:100%;height:100%}
#stin .trim{left:calc(var(--w)/-2 - 13px);top:calc(var(--h)/-2 - 13px);width:calc(var(--w) + 26px);height:calc(var(--h) + 13px);
  border:13px solid #fff1dc;border-bottom:0;border-radius:5px 5px 0 0;box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 0 0 2px #c9a677}
#stin .frame{left:calc(var(--w)/-2);top:calc(var(--h)/-2);width:var(--w);height:var(--h);perspective:calc(var(--w)*4.2)}
#stin .door{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(100deg,#ea6112,#e35205 45%,#b84000);
  box-shadow:inset 0 0 0 2px rgba(0,0,0,.18)}
#stin .panel{position:absolute;left:14%;right:14%;border:2px solid rgba(90,28,0,.45);border-radius:4px;
  box-shadow:inset 0 0 0 5px rgba(255,248,237,.16),0 1px 0 rgba(255,248,237,.35)}
#stin .p1{top:8%;height:30%}#stin .p2{top:62%;height:29%}
#stin .plaque{position:absolute;left:11%;right:11%;top:43%;padding:calc(var(--w)*.04) 4px;text-align:center;background:#fff8ed;color:#1c2841;
  border-radius:4px;box-shadow:0 3px 8px rgba(60,20,0,.4),inset 0 0 0 1.5px #1c2841,inset 0 0 0 3.5px #fff8ed,inset 0 0 0 4.5px #c9a677;
  font:800 calc(var(--w)*.075)/1.25 system-ui,sans-serif;letter-spacing:.01em}
#stin .plaque small{display:block;font-size:.66em;letter-spacing:.3em;color:#c24400;margin-bottom:2px}
#stin .knob{position:absolute;right:6%;top:56%;width:13%;height:3.2%;transform-origin:85% 50%;border-radius:9px;
  background:linear-gradient(#ffe7ae,#b98a3c);box-shadow:0 3px 5px rgba(0,0,0,.4)}
#stin .lamp{left:calc(var(--w)*-.19);top:calc(var(--h)/-2 - 46px);width:calc(var(--w)*.38);height:16px;border-radius:40px 40px 3px 3px;background:#c9a677}
#stin .glow{left:calc(var(--w)*-.8);top:calc(var(--h)/-2 - 34px);width:calc(var(--w)*1.6);height:calc(var(--h)*.55);
  background:radial-gradient(50% 75% at 50% 0,rgba(255,214,150,.34),transparent 100%)}
#stin .spill{left:calc(var(--w)*-1.3);top:calc(var(--h)/2);width:calc(var(--w)*2.6);height:calc(var(--h)*.62);transform-origin:50% 0;
  clip-path:polygon(30.8% 0,69.2% 0,96% 100%,4% 100%);background:linear-gradient(rgba(255,205,130,.75),rgba(255,190,110,0) 92%)}
#stin .hi{position:absolute;left:50%;bottom:max(13vh,calc(72px + env(safe-area-inset-bottom)));transform:translateX(-50%);width:max-content;max-width:calc(100vw - 32px);
  padding:14px 26px 15px;border-radius:14px;background:#fff8ed;color:#1c2841;text-align:center;overflow-wrap:anywhere;
  font:750 clamp(19px,4.6vw,27px)/1.3 system-ui,sans-serif;box-shadow:0 14px 40px rgba(20,10,0,.4)}
#stin .hi::after{content:"";display:block;width:44px;height:4px;border-radius:4px;background:#e35205;margin:9px auto 0}
#stin .skip{position:absolute;right:max(16px,env(safe-area-inset-right));top:max(16px,env(safe-area-inset-top));min-width:76px;min-height:44px;padding:0 20px;
  border:1px solid rgba(255,248,237,.55);border-radius:99px;background:rgba(14,20,36,.78);color:#fff8ed;font:600 15px system-ui,sans-serif;cursor:pointer}
#stin .skip:focus-visible{outline:3px solid #ffb066;outline-offset:2px}`;

  // Açırımdan görünən otaq: krem divar, pəncərə, lampa, masa, kreslo, döşəmə
  const ROOM = `<svg viewBox="0 0 200 410" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="stin-w" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe9c4"/><stop offset="1" stop-color="#f4c98c"/></linearGradient>
<radialGradient id="stin-l"><stop stop-color="#fffbe8"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient></defs>
<path fill="url(#stin-w)" d="M0 0h200v300H0z"/><path fill="#a86b3c" d="M0 300h200v110H0z"/>
<path stroke="#85512c" stroke-width="1.5" d="M100 300v110M70 300 40 410M130 300l30 110M40 300-20 410M160 300l60 110"/>
<path fill="#c9a677" d="M0 297h200v5H0z"/>
<g fill="#fff6e2" stroke="#c08a55" stroke-width="4"><path d="M118 70h62v86h-62z"/><path d="M149 70v86M118 113h62" fill="none"/></g>
<circle cx="52" cy="128" r="62" fill="url(#stin-l)"/><path fill="#e35205" d="M36 126h32l-8-24H44z"/><path stroke="#1c2841" stroke-width="3" d="M52 0v102"/>
<g fill="#1c2841"><path d="M88 172q22-9 44 0 6 3 5 12l-4 56q-1 8-9 8h-28q-8 0-9-8l-4-56q-1-9 5-12z"/><path fill="none" stroke="#e35205" stroke-width="2" d="M94 190q16-5 32 0"/><path fill="none" stroke="#1c2841" stroke-width="7" stroke-linecap="round" d="M80 250v-20h13M140 250v-20h-13"/><path d="M50 250h122v13H50zM58 263h9v72h-9zM155 263h9v72h-9z"/><path fill="#2a3a60" d="M66 263h90v44H66z"/></g>
<path fill="#e35205" d="M128 232h9v18h-9z"/><path fill="#fff8ed" d="M139 236h9v14h-9z"/>
<path fill="#4d7c4a" d="M24 262q-22-28-8-44 14 16 10 34 8-30 26-30 0 26-22 42z"/><path fill="#b4561d" d="M12 262h30l-5 36H17z"/></svg>`;

  const el = (cls, html) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; return d; };

  function loginName() {
    try { return (window.me && window.me.username) || localStorage.getItem("musahibe_lastUser") || ""; } catch (e) { return ""; }
  }

  function play(opts, done) {
    const login = opts.user || loginName();
    const name = String(opts.name || (window.me && window.me.name) || login).trim();
    const nice = name ? name.charAt(0).toLocaleUpperCase("az") + name.slice(1) : "";

    if (!document.getElementById("stin-css")) { const s = document.createElement("style"); s.id = "stin-css"; s.textContent = CSS; document.head.appendChild(s); }
    const prevFocus = document.activeElement;
    const root = el(""); root.id = "stin";
    root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Qarşılama");
    const cam = el("cam");
    const add = c => cam.appendChild(el("p " + c));
    const inside = add("in"); inside.innerHTML = ROOM;
    add("wall wl"); add("wall wr"); add("wall wt");
    const floor = add("floor");
    const spill = add("spill");
    // döşəmə və plintus yan divarların üstündən gəlir
    ["l", "r"].forEach(side => ["dado", "base"].forEach(c => { add(c).style[side === "l" ? "right" : "left"] = "calc(var(--w)/2)"; }));
    add("glow"); add("trim"); add("lamp");
    const frame = add("frame");
    const door = frame.appendChild(el("door", '<i class="panel p1"></i><i class="panel p2"></i><div class="plaque"><small>POPEYES</small>İşə qəbul otağı</div><i class="knob"></i>'));
    const hi = el("hi"); hi.setAttribute("role", "status");
    const skip = document.createElement("button"); skip.type = "button"; skip.className = "skip"; skip.textContent = "Keç";
    skip.setAttribute("aria-label", "Girişi keç");
    root.append(cam, hi, skip);
    document.body.appendChild(root);

    const timers = [], callbacks = [done];
    let over = false;
    const later = (ms, fn) => timers.push(setTimeout(() => { try { fn(); } catch (e) {} }, ms));
    function finish(fade) {
      if (over) return; over = true; playing = null;
      timers.forEach(clearTimeout);
      removeEventListener("keydown", onKey, true);
      root.style.pointerEvents = "none";
      const kill = () => root.remove();
      if (fade && root.animate) { root.animate([{ opacity: getComputedStyle(root).opacity }, { opacity: 0 }], { duration: fade, fill: "forwards" }).onfinish = kill; setTimeout(kill, fade + 200); }
      else kill();
      if (root.contains(document.activeElement) && prevFocus && prevFocus.isConnected && prevFocus.focus) prevFocus.focus({ preventScroll: true });
      callbacks.forEach(f => { try { f && f(); } catch (e) { console.warn(e); } });
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); finish(200); } }
    addEventListener("keydown", onKey, true);
    root.addEventListener("click", () => finish(200));
    playing = { callbacks, finish };

    try {
      hi.textContent = nice ? "Xoş gəlmisiniz, " + nice : "Xoş gəlmisiniz";
      const a = (node, frames, o) => node.animate(frames, Object.assign({ fill: "both", easing: "ease-in-out" }, o));
      // açırım ekranı tam örtənə qədər böyüdülür
      const r = frame.getBoundingClientRect();
      const zoom = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.2;
      a(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      a(door.querySelector(".knob"), [{ transform: "rotate(0)" }, { transform: "rotate(32deg)", offset: .5 }, { transform: "rotate(0)" }], { delay: 420, duration: 520 });
      a(door, [{ transform: "rotateY(0)" }, { transform: "rotateY(82deg)" }], { delay: 700, duration: 1300, easing: "cubic-bezier(.55,.05,.25,1)" });
      a(spill, [{ opacity: 0, transform: "scaleX(.45)" }, { opacity: 1, transform: "scaleX(1)" }], { delay: 750, duration: 1250 });
      a(cam, [{ transform: "scale(1)" }, { transform: "scale(1.07)", offset: .28 }, { transform: "scale(" + zoom + ")" }], { delay: 500, duration: 3200, easing: "cubic-bezier(.6,0,.3,1)" });
      // rəsm otağı əriyir, arxadakı həqiqi otaq görünür
      a(inside, [{ opacity: 1 }, { opacity: 0 }], { delay: 2900, duration: 700 });
      a(frame, [{ opacity: 1 }, { opacity: 0 }], { delay: 2600, duration: 600 });
      a(hi, [{ opacity: 0, transform: "translate(-50%,16px)" }, { opacity: 1, transform: "translate(-50%,0)" }], { delay: 1500, duration: 500, easing: "ease-out" });
      a(root, [{ opacity: 1 }, { opacity: 0 }], { delay: DUR - 400, duration: 400, composite: "replace", fill: "forwards" });
      later(700, () => window.STSfx && window.STSfx.play("door"));
      later(2000, () => window.STHR && window.STHR.react && window.STHR.react("hello"));
      later(DUR, () => finish(0));
      skip.focus({ preventScroll: true });
    } catch (e) { console.warn("STIntro", e); finish(0); }
  }

  function maybePlay(roomEl, done, opts) {
    opts = opts || {};
    const end = () => { try { done && done(); } catch (e) { console.warn(e); } };
    try {
      if (playing) { playing.callbacks.push(done); return; }
      const key = KEY + (opts.user || loginName() || "_");
      let seen = false; try { seen = !!localStorage.getItem(key); } catch (e) {}
      if (!opts.force && (seen || document.hidden)) return end();
      try { localStorage.setItem(key, "1"); } catch (e) {}
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate) return end();
      play(opts, done);
    } catch (e) { console.warn("STIntro", e); if (playing) playing.finish(0); else end(); }
  }

  window.STIntro = { maybePlay, skip: () => playing && playing.finish(200) };
})();
