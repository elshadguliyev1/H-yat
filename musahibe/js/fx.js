/* Popeyes HR — hərəkət, səs və görünüş dəyişdirici. Mövcud məntiqə toxunmur: yalnız DOM-u izləyir və bəzəyir. */
"use strict";
(() => {
  // Hər funksiya qorunur: fx-də xəta tətbiqi heç vaxt sındırmamalıdır
  const safe = fn => function () { try { return fn.apply(this, arguments); } catch (e) { /* fx xətası səssizcə ötürülür */ } };
  const H = document.documentElement, D = document;
  const $ = s => D.querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  const TK = "musahibe-theme", SK = "musahibe-sound", WK = "musahibe-fx-welcome";
  const THEMES = [
    ["popeyes", "Popeyes Original", "İmza narıncısı, tünd göy və krem — standart görünüş"],
    ["executive", "Executive", "Tünd, sakit və təmkinli — rəhbərlər üçün"],
    ["playful", "Playful", "Daha canlı hərəkət və enerjili detallar"],
    ["minimal", "Ultra Minimal", "Maksimum sadəlik, minimum hərəkət"],
    ["scrolltide", "ScrollTide", "3D işə qəbul otağı — interaktiv ofis"],
    ["classic", "Classic HR", "Əvvəlki görünüş — dəyişiklik olmadan"],
  ];
  const IDS = THEMES.map(t => t[0]);
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const MOB = matchMedia("(max-width: 767px)");
  const theme = () => IDS.includes(H.dataset.theme) ? H.dataset.theme : "popeyes";
  const motion = () => theme() !== "classic" && !RM.matches && !D.hidden;
  const level = () => ({ playful: 1.4, executive: .7, minimal: 0 }[theme()] ?? 1); // 0 = yalnız minimum hərəkət
  const now = () => performance.now();
  if (!IDS.includes(H.dataset.theme)) H.dataset.theme = IDS.includes(ls.get(TK)) ? ls.get(TK) : "popeyes";

  // ───────── Funksional bazis üslubları (görünüşü neytral; rəngləri themes.css verir) ─────────
  safe(() => {
    if ($("#fx-core")) return;
    const st = D.createElement("style"); st.id = "fx-core";
    const NC = 'html:not([data-theme="classic"])';
    st.textContent = `
:where(.fx-sr){position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:where(.fx-theme-btn) svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fx-theme-btn.fx-float{position:fixed;z-index:70;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.92);color:#1C2841;box-shadow:0 4px 14px rgba(28,40,65,.16);cursor:pointer}
:where(.fx-theme-btn):focus-visible,:where(.fx-theme-opt,.fx-sound-btn,.fx-menu-theme,.fx-welcome button):focus-visible{outline:2px solid #E35205;outline-offset:2px}
@media(max-width:767px){.tb-actions>.fx-theme-btn{display:none}}
.fx-theme-btn.fx-float.fx-float-app{top:auto;bottom:calc(18px + env(safe-area-inset-bottom));right:18px}
@media(max-width:767px){.fx-theme-btn.fx-float.fx-float-app{display:none}}
:where(.fx-theme-pop){position:fixed;z-index:1000;width:min(320px,calc(100vw - 16px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;background:#fff;color:#1C2841;border-radius:16px;box-shadow:0 18px 50px rgba(28,40,65,.22),0 0 0 1px rgba(28,40,65,.06);padding:8px;font-size:14px}
:where(.fx-theme-pop.fx-sheet){left:8px!important;right:8px;top:auto!important;bottom:calc(8px + env(safe-area-inset-bottom));width:auto;border-radius:20px;padding:10px}
:where(.fx-theme-pop) .fx-ph{padding:8px 10px 6px;font-weight:750;font-size:13px;letter-spacing:.02em;text-transform:uppercase;opacity:.6}
:where(.fx-theme-opt){display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:8px 10px;border-radius:12px;text-align:left;color:inherit;background:none;border:0;cursor:pointer;font:inherit}
:where(.fx-theme-opt):hover{background:rgba(28,40,65,.05)}
:where(.fx-theme-opt.on){background:rgba(227,82,5,.08);box-shadow:inset 0 0 0 1.5px #E35205}
:where(.fx-theme-opt) b{display:block;font-weight:700;font-size:14px}
:where(.fx-theme-opt) small{display:block;font-size:12.5px;opacity:.68;line-height:1.3;margin-top:1px}
:where(.fx-theme-opt) .fx-ck{margin-left:auto;width:18px;height:18px;flex:none;opacity:0;stroke:#E35205;fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
:where(.fx-theme-opt.on) .fx-ck{opacity:1}
:where(.fx-sw){width:34px;height:34px;flex:none;border-radius:10px;position:relative;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(28,40,65,.12)}
:where(.fx-sw) i{position:absolute;display:block}
:where(.fx-sw) i:nth-child(1){inset:0}:where(.fx-sw) i:nth-child(2){left:0;right:0;bottom:0;height:42%}:where(.fx-sw) i:nth-child(3){right:5px;top:5px;width:10px;height:10px;border-radius:50%}
:where([data-theme-opt="popeyes"]) .fx-sw i:nth-child(1){background:#FFF8ED}:where([data-theme-opt="popeyes"]) .fx-sw i:nth-child(2){background:#1C2841}:where([data-theme-opt="popeyes"]) .fx-sw i:nth-child(3){background:#E35205}
:where([data-theme-opt="executive"]) .fx-sw i:nth-child(1){background:#121A2E}:where([data-theme-opt="executive"]) .fx-sw i:nth-child(2){background:#24335A}:where([data-theme-opt="executive"]) .fx-sw i:nth-child(3){background:#E8A272}
:where([data-theme-opt="playful"]) .fx-sw i:nth-child(1){background:#FFE2CF}:where([data-theme-opt="playful"]) .fx-sw i:nth-child(2){background:#E35205}:where([data-theme-opt="playful"]) .fx-sw i:nth-child(3){background:#1C2841}
:where([data-theme-opt="minimal"]) .fx-sw i:nth-child(1){background:#FFFFFF}:where([data-theme-opt="minimal"]) .fx-sw i:nth-child(2){background:#F2F2F2}:where([data-theme-opt="minimal"]) .fx-sw i:nth-child(3){background:#1C2841}
:where([data-theme-opt="scrolltide"]) .fx-sw i:nth-child(1){background:linear-gradient(#F4E6CF 58%,#9A6438 58%)}:where([data-theme-opt="scrolltide"]) .fx-sw i:nth-child(2){left:7px;right:7px;bottom:9px;height:7px;background:#1C2841;border-radius:2px}:where([data-theme-opt="scrolltide"]) .fx-sw i:nth-child(3){background:#E35205;box-shadow:0 0 8px #FFB27A}
:where([data-theme-opt="classic"]) .fx-sw i:nth-child(1){background:#F7F7F8}:where([data-theme-opt="classic"]) .fx-sw i:nth-child(2){background:#fff;border-top:1px solid #E3E5EA}:where([data-theme-opt="classic"]) .fx-sw i:nth-child(3){background:#3FA9A1}
:where(.fx-sound-btn){display:flex;align-items:center;gap:12px;width:100%;min-height:48px;margin-top:6px;padding:8px 10px;border-radius:12px;border:0;border-top:1px solid rgba(28,40,65,.08);background:none;color:inherit;font:inherit;font-weight:650;text-align:left;cursor:pointer}
:where(.fx-sound-btn) svg{width:20px;height:20px;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
:where(.fx-sound-btn) .fx-tg{margin-left:auto;width:38px;height:22px;border-radius:11px;background:#CDD1DA;position:relative;flex:none;transition:background .2s}
:where(.fx-sound-btn) .fx-tg::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}
:where(.fx-sound-btn[aria-pressed="true"]) .fx-tg{background:#E35205}
:where(.fx-sound-btn[aria-pressed="true"]) .fx-tg::after{transform:translateX(16px)}
:where(.fx-menu-theme) svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
:where(.fx-theme-fade){position:fixed;inset:0;z-index:2147483000;pointer-events:none;transition:opacity .36s ease}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
${NC} :where(.fx-theme-pop){animation:fxPopIn .2s cubic-bezier(.2,.8,.2,1)}
${NC} :where(.fx-theme-pop.fx-sheet){animation:fxSheetIn .28s cubic-bezier(.2,.8,.2,1)}
@keyframes fxPopIn{from{opacity:0;transform:translateY(-6px) scale(.98)}}
@keyframes fxSheetIn{from{opacity:0;transform:translateY(24px)}}
${NC} .fx-view-in{animation:fxView .42s cubic-bezier(.2,.8,.2,1) both}
@keyframes fxView{from{opacity:0;transform:translateY(10px)}}
${NC} .fx-stag{animation:fxRise .46s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--fx-i,0) * 34ms)}
@keyframes fxRise{from{opacity:0;transform:translateY(12px)}}
${NC} .fx-counting{font-variant-numeric:tabular-nums}
${NC} .fx-grow{transform-origin:left center;animation:fxGrow .8s cubic-bezier(.2,.8,.2,1) both}
@keyframes fxGrow{from{transform:scaleX(0)}}
${NC} .fx-pop{animation:fxPop .5s cubic-bezier(.3,1.6,.5,1)}
@keyframes fxPop{0%{transform:scale(.7);opacity:.4}60%{transform:scale(1.1)}100%{transform:none;opacity:1}}
${NC} .fx-press{transform:scale(.965)!important;transition:transform .08s ease!important}
${NC} .fx-rip-host{position:relative}
.fx-ripw{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;contain:strict}
.fx-rip{position:absolute;border-radius:50%;pointer-events:none;background:currentColor;opacity:.22;transform:scale(0);animation:fxRip .55s ease-out forwards}
@keyframes fxRip{to{transform:scale(1);opacity:0}}
${NC} .toast.fx-toast{animation:fxToast .44s cubic-bezier(.25,1.4,.5,1)}
${NC} .toast.fx-toast.out{animation:tOut .2s ease forwards}
@keyframes fxToast{from{opacity:0;transform:translateY(18px) scale(.94)}}
${NC} .fx-ring svg{animation:fxRing .9s cubic-bezier(.3,1.4,.5,1);transform-origin:50% 15%}
@keyframes fxRing{0%,100%{transform:none}15%{transform:rotate(16deg)}35%{transform:rotate(-13deg)}55%{transform:rotate(8deg)}75%{transform:rotate(-4deg)}}
.fx-burst{position:fixed;left:0;top:0;width:0;height:0;z-index:2147482000;pointer-events:none}
.fx-burst i{position:absolute;left:-4px;top:-4px;width:8px;height:8px;border-radius:2px;will-change:transform,opacity}
.fx-welcome{position:fixed;z-index:90;left:50%;top:calc(76px + env(safe-area-inset-top));transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);display:flex;align-items:center;gap:14px;padding:12px 10px 12px 18px;border-radius:16px;background:#1C2841;color:#fff;box-shadow:0 18px 50px rgba(28,40,65,.28);pointer-events:none}
.fx-welcome b{display:block;font-size:15px;font-weight:750}.fx-welcome small{display:block;font-size:13px;opacity:.78;margin-top:2px}
.fx-welcome .fx-wi{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:#E35205;flex:none;font-size:18px}
.fx-welcome button{pointer-events:auto;width:36px;height:36px;border-radius:10px;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:20px;line-height:1;cursor:pointer;flex:none}
@media(max-width:767px){.fx-welcome{top:calc(66px + env(safe-area-inset-top))}}
${NC} .fx-welcome{animation:fxWel .6s cubic-bezier(.2,.9,.25,1.15) both}
${NC} .fx-welcome.fx-out{animation:fxWelOut .3s ease forwards}
@keyframes fxWel{from{opacity:0;transform:translate(-50%,-14px) scale(.96)}}
@keyframes fxWelOut{to{opacity:0;transform:translate(-50%,-10px)}}
@media (prefers-reduced-motion:reduce){.fx-theme-pop,.fx-welcome,.fx-stag,.fx-view-in,.fx-pop,.fx-toast{animation:none!important}}
`;
    D.head.appendChild(st);
  })();

  // ───────── Səs (WebAudio sintez, faylsız) ─────────
  let ac = null;
  const soundOn = () => ls.get(SK) === "1";
  const actx = safe(() => {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === "suspended") ac.resume().catch(() => { });
    return ac;
  });
  const tone = safe((f, t0, dur, type = "sine", g = .05, f2) => {
    const c = actx(); if (!c) return;
    const t = c.currentTime + t0, o = c.createOscillator(), a = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(Math.min(g, .08), t + .012); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(c.destination); o.start(t); o.stop(t + dur + .03);
  });
  const SND = {
    click: () => tone(1100, 0, .05, "triangle", .035, 700),
    ok: () => { tone(660, 0, .12, "sine", .05); tone(990, .07, .18, "sine", .045); },
    err: () => { tone(330, 0, .14, "triangle", .04); tone(262, .1, .2, "triangle", .035); },
    bell: () => { tone(1318, 0, .35, "sine", .04); tone(1760, .05, .4, "sine", .025); },
    hired: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * .085, .42, "sine", .06)); tone(2093, .34, .5, "sine", .02); },
  };
  const play = safe(k => { if (soundOn() && !D.hidden && SND[k]) SND[k](); });

  // ───────── İkonlar ─────────
  const ICO = {
    pal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.2"/><circle cx="10.5" cy="7.5" r="1.2"/><circle cx="15.5" cy="7.8" r="1.2"/></svg>',
    ck: '<svg class="fx-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    snd: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  };

  // ───────── Görünüş dəyişdirici ─────────
  const meta = $('meta[name="theme-color"]'), META0 = meta ? meta.getAttribute("content") : "#1C2841";
  const META = { popeyes: "#1C2841", executive: "#121A2E", playful: "#1C2841", minimal: "#FFFFFF", scrolltide: "#1C2841", classic: META0 };
  const updMeta = safe(() => {
    if (!meta) return; const t = theme(); if (t === "classic") return meta.setAttribute("content", META0);
    const app = $("#app"), el = app && !app.classList.contains("hidden") ? $(".topbar") : $("#v-login");
    let c = el ? getComputedStyle(el).backgroundColor : "";
    const m = /rgba?\(([^)]+)\)/.exec(c || ""), p = m ? m[1].split(/[\s,\/]+/).filter(Boolean).map(Number) : null;
    c = !p || p.length < 3 || (p.length > 3 && p[3] < .6) ? META[t] : `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
    meta.setAttribute("content", c);
  });
  const btn = D.createElement("button");
  btn.type = "button"; btn.className = "icon-btn fx-theme-btn"; btn.title = "Görünüş"; btn.setAttribute("aria-label", "Görünüş");
  btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false"); btn.innerHTML = ICO.pal;
  let pop = null, opener = null, offOutside = null;

  const syncPop = safe(() => {
    if (!pop) return; const t = theme();
    $$(".fx-theme-opt", pop).forEach(o => { const on = o.dataset.themeOpt === t; o.classList.toggle("on", on); o.setAttribute("aria-pressed", on); });
    const s = pop.querySelector(".fx-sound-btn"); if (s) s.setAttribute("aria-pressed", soundOn());
  });
  const placePop = safe(anchor => {
    if (!pop) return;
    if (MOB.matches || !anchor || !anchor.isConnected || !anchor.getClientRects().length) { pop.classList.add("fx-sheet"); return; }
    pop.classList.remove("fx-sheet");
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const below = innerHeight - r.bottom - 8 >= h || r.top < h + 16, x = r.left + r.width / 2 > innerWidth / 2 ? r.right - w : r.left;
    pop.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + "px";
    pop.style.top = Math.max(8, below ? r.bottom + 8 : r.top - h - 8) + "px";
  });
  const closePop = safe((refocus = true) => {
    if (!pop) return; pop.remove(); pop = null; btn.setAttribute("aria-expanded", "false");
    if (offOutside) { offOutside(); offOutside = null; }
    if (refocus && opener && opener.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
    else if (refocus && btn.isConnected && btn.getClientRects().length) btn.focus({ preventScroll: true });
    opener = null;
  });
  const openPop = safe(anchor => {
    if (pop) return closePop();
    opener = anchor || btn;
    pop = D.createElement("div"); pop.className = "fx-theme-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Görünüş və təcrübə");
    pop.innerHTML = `<div class="fx-ph" aria-hidden="true">Görünüş</div><div role="group" aria-label="Görünüş rejimi">` +
      THEMES.map(([k, l, d]) => `<button type="button" class="fx-theme-opt" data-theme-opt="${k}" aria-pressed="false"><span class="fx-sw" aria-hidden="true"><i></i><i></i><i></i></span><span><b>${l}</b><small>${k === "classic" ? "Əvvəlki görünüş" : d}</small></span>${ICO.ck}</button>`).join("") +
      `</div><button type="button" class="fx-sound-btn" aria-pressed="false">${ICO.snd}<span>Səs effektləri</span><span class="fx-tg" aria-hidden="true"></span></button>`;
    D.body.appendChild(pop); syncPop(); placePop(opener);
    btn.setAttribute("aria-expanded", "true"); if (opener !== btn) opener.setAttribute && opener.setAttribute("aria-expanded", "true");
    pop.addEventListener("click", safe(e => {
      const o = e.target.closest(".fx-theme-opt"); if (o) { setTheme(o.dataset.themeOpt, o); return; }
      const s = e.target.closest(".fx-sound-btn"); if (s) { const on = !soundOn(); ls.set(SK, on ? "1" : "0"); syncPop(); if (on) { actx(); play("ok"); } }
    }));
    pop.addEventListener("keydown", safe(e => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { const b = $$("button", pop), i = b.indexOf(D.activeElement); if (i < 0) return; e.preventDefault(); b[(i + (e.key === "ArrowDown" ? 1 : b.length - 1)) % b.length].focus(); }
    }));
    pop.addEventListener("focusout", safe(e => { if (pop && e.relatedTarget && !pop.contains(e.relatedTarget) && e.relatedTarget !== opener) closePop(false); }));
    const down = safe(e => { if (pop && !pop.contains(e.target) && !(opener === btn && btn.contains(e.target))) closePop(false); });
    const rs = safe(() => placePop(opener));
    setTimeout(() => { D.addEventListener("pointerdown", down, true); addEventListener("resize", rs, { passive: true }); }, 0);
    offOutside = () => { D.removeEventListener("pointerdown", down, true); removeEventListener("resize", rs); };
    const f = pop.querySelector(".fx-theme-opt.on") || pop.querySelector("button"); f && f.focus({ preventScroll: true });
  });
  btn.addEventListener("click", safe(() => openPop(btn)));
  D.addEventListener("keydown", safe(e => { if (pop && e.key === "Escape") { e.preventDefault(); closePop(); } }));

  const applyTheme = t => { H.dataset.theme = t; ls.set(TK, t); syncPop(); updMeta(); setTimeout(() => typeof placeBtn === "function" && placeBtn(), 0); };
  const setTheme = safe((t, src) => {
    if (!IDS.includes(t)) return; if (t === theme()) { ls.set(TK, t); syncPop(); return; }
    play("click");
    const x0 = scrollX, y0 = scrollY, from = theme();
    const reduce = RM.matches || D.hidden;
    if (!reduce && D.startViewTransition) {
      const r = src && src.getBoundingClientRect ? src.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
      let vt; try { vt = D.startViewTransition(() => applyTheme(t)); } catch (e) { applyTheme(t); return; }
      vt.ready.then(() => {
        H.animate({ clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${rad}px at ${cx}px ${cy}px)`] },
          { duration: t === "classic" || from === "classic" ? 420 : 560, easing: "cubic-bezier(.2,.8,.2,1)", pseudoElement: "::view-transition-new(root)" });
      }).catch(() => { });
      vt.finished.then(() => { if (scrollY !== y0) scrollTo(x0, y0); }).catch(() => { });
      return;
    }
    if (!reduce) {
      const bg = getComputedStyle(D.body).backgroundColor || "#fff", ov = D.createElement("div");
      ov.className = "fx-theme-fade"; ov.setAttribute("aria-hidden", "true"); ov.style.background = bg; D.body.appendChild(ov);
      applyTheme(t); requestAnimationFrame(() => requestAnimationFrame(() => { ov.style.opacity = "0"; setTimeout(() => ov.remove(), 420); }));
    } else applyTheme(t);
    if (scrollY !== y0) scrollTo(x0, y0);
  });

  // Düymənin yeri: tətbiqdə topbar, giriş ekranında künc
  const placeBtn = safe(() => {
    const app = $("#app"), shown = app && !app.classList.contains("hidden"), acts = $(".tb-actions");
    // Classic HR: the original topbar stays untouched — the button floats in the lower corner instead (hidden on phones: the Menyu item is there)
    const inBar = shown && acts && theme() !== "classic", p0 = btn.parentNode;
    if (inBar) { if (btn.parentNode !== acts) { acts.appendChild(btn); } btn.classList.remove("fx-float", "fx-float-app"); }
    else { if (btn.parentNode !== D.body) D.body.appendChild(btn); btn.classList.add("fx-float"); btn.classList.toggle("fx-float-app", !!(shown && acts)); }
    if (pop && btn.parentNode !== p0) closePop(false);
  });

  // Menyu (mobil "Menyu" və sidebar "me" menyusu) — "Görünüş və səs" bəndi əlavə olunur
  const decorateMenu = safe(p => {
    if (p.querySelector(".fx-menu-theme") || !p.querySelector('[data-m="out"]')) return;
    const b = D.createElement("button"); b.type = "button"; b.className = "fx-menu-theme"; b.setAttribute("aria-haspopup", "dialog");
    b.innerHTML = ICO.pal + "Görünüş və səs";
    const ref = p.querySelector('[data-m="pw"]'); ref ? p.insertBefore(b, ref) : p.appendChild(b);
    b.addEventListener("click", safe(e => {
      e.stopPropagation(); const anchor = MOB.matches ? $("#bMenu") : $("#meBtn"); p.remove();
      openPop(anchor && anchor.getClientRects().length ? anchor : btn);
    }));
  });

  // ───────── Hərəkət: sayğaclar ─────────
  const prevNum = new Map();
  const NUMS = [["#stats", ".v"], ["#mStats", ".v"], ["#fnSide", "b"], ["#funnel", ".fn-bar b"]];
  const ease = x => 1 - Math.pow(1 - x, 3);
  const countUp = safe((el, from, to) => {
    const dur = Math.min(900, 380 + Math.abs(to - from) * 18) * (theme() === "playful" ? 1.15 : 1), t0 = now(), txt = el.textContent;
    el.classList.add("fx-counting");
    const step = () => {
      if (!el.isConnected) return;
      if (!motion()) { el.textContent = txt; el.classList.remove("fx-counting"); return; }
      const k = Math.min(1, (now() - t0) / dur);
      el.textContent = k >= 1 ? txt : String(Math.round(from + (to - from) * ease(k)));
      if (k < 1) requestAnimationFrame(step); else el.classList.remove("fx-counting");
    };
    el.textContent = String(from); requestAnimationFrame(step);
  });
  const doCounters = safe(root => {
    const def = NUMS.find(n => root.matches(n[0])); if (!def) return;
    $$(def[1], root).forEach((el, i) => {
      if (el.closest(".skel")) return; const txt = el.textContent.trim(); if (!/^\d{1,6}$/.test(txt)) return;
      const key = def[0] + ":" + (el.closest("[data-go],[data-mt],[data-st]")?.dataset.go ?? el.closest("[data-mt]")?.dataset.mt ?? "") + ":" + i, to = +txt;
      const from = prevNum.has(key) ? prevNum.get(key) : 0; prevNum.set(key, to);
      if (from !== to && motion()) countUp(el, from, to);
    });
  });

  // ───────── Hərəkət: siyahı girişi, status chip-ləri ─────────
  const LISTS = { "#fnSide": ".mini", "#ctBody": "tr", "#ccards": ".cc", "#todayList": ":scope>*", "#attnList": ":scope>*", "#mList": ".mrow", "#ulist": ":scope>*", "#stats": ".stat", "#mStats": ".stat", "#nlist": ".nitem", "#restTbl": "tbody tr", "#funnel": ".fn-row" };
  let lastView = 0;
  const chipState = new Map();
  const stagger = safe((root, sel) => {
    if (level() === 0 || !motion()) return;
    const items = $$(sel, root).filter(e => !e.querySelector(".skel") && !e.classList.contains("skel")).slice(0, 12);
    items.forEach((e, i) => { e.style.setProperty("--fx-i", i); e.classList.add("fx-stag");
      const done = () => { e.classList.remove("fx-stag"); e.style.removeProperty("--fx-i"); if (!e.getAttribute("style")) e.removeAttribute("style"); };
      e.addEventListener("animationend", done, { once: true }); setTimeout(done, 1400); });
    if (root.id === "funnel") $$(".fn-bar i", root).forEach(b => { b.classList.add("fx-grow"); b.addEventListener("animationend", () => b.classList.remove("fx-grow"), { once: true }); });
  });
  const chips = safe(() => {
    const seen = new Set();
    $$("#ctBody [data-rid], #ccards [data-rid]").forEach(row => {
      const id = row.dataset.rid, c = row.querySelector(".chip"); if (!c) return;
      const key = (row.closest("#ccards") ? "c:" : "t:") + id, cls = c.className + "|" + $$(".dk.on", row).length; seen.add(key);
      const old = chipState.get(key); chipState.set(key, cls);
      if (old !== undefined && old !== cls && motion()) {
        const tgt = old.split("|")[0] !== cls.split("|")[0] ? [c] : $$(".dk.on", row);
        tgt.forEach(t => { t.classList.add("fx-pop"); t.addEventListener("animationend", () => t.classList.remove("fx-pop"), { once: true }); });
      }
    });
    if (chipState.size > 3000) [...chipState.keys()].forEach(k => seen.has(k) || chipState.delete(k));
  });
  const onList = safe((root, rec) => {
    const sel = LISTS["#" + root.id]; if (!sel) return;
    const removed = rec ? rec.removed : [];
    const fromSkel = removed.some(n => n.nodeType === 1 && (n.classList.contains("skel") || n.querySelector && n.querySelector(".skel")));
    const first = !rec || rec.firstFill;
    const ae = D.activeElement, typing = ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName);
    if (!typing && (now() - lastView < 700 || fromSkel || first || (root.id === "nlist") || (rec && rec.tabClick))) stagger(root, sel);
  });

  // ───────── Hərəkət: düymə toxunuşu (press + ripple) ─────────
  const PRESS = ".btn,.icon-btn,.dk,.bnav button,.nav a,.stat[data-go],.stat[data-mt],.fx-theme-opt,.tgl,.nitem";
  const RIP = ".btn-pri,.btn-ok,.q-ok,.fab,.fx-theme-opt";
  let pressed = null, lastPrimary = null;
  D.addEventListener("pointerdown", safe(e => {
    if (e.button > 0) return;
    const b = e.target.closest && e.target.closest(PRESS); if (!b || b.disabled) return;
    if (b.matches(RIP)) lastPrimary = { el: b, t: now(), x: e.clientX, y: e.clientY };
    if (!motion() || level() === 0) return;
    if (!b.style.transform) { pressed = b; b.classList.add("fx-press"); }
    if (b.matches(RIP)) {
      // Ripple ayrıca mütləq qutuda kəsilir: düymənin ölçüsünə/axınına təsir etmir (layout shift yoxdur)
      const r = b.getBoundingClientRect(), s = Math.hypot(r.width, r.height) * 2, wr = D.createElement("span"), sp = D.createElement("span");
      wr.className = "fx-ripw"; wr.setAttribute("aria-hidden", "true"); sp.className = "fx-rip";
      sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      const host = getComputedStyle(b).position === "static"; if (host) b.classList.add("fx-rip-host");
      wr.appendChild(sp); b.appendChild(wr);
      setTimeout(() => { wr.remove(); if (host && !b.querySelector(".fx-ripw")) b.classList.remove("fx-rip-host"); }, 600);
    }
  }), { passive: true, capture: true });
  const unpress = safe(() => { if (pressed) { const p = pressed; pressed = null; setTimeout(() => p.classList.remove("fx-press"), 60); } });
  ["pointerup", "pointercancel", "pointerleave", "dragstart"].forEach(t => D.addEventListener(t, unpress, { passive: true, capture: true }));
  // Səs: əsas düymələr (klaviatura ilə də)
  D.addEventListener("click", safe(e => {
    const b = e.target.closest && e.target.closest(".btn-pri,.btn-ok,.q-ok,.fab,#lbtn"); if (b && !b.disabled) play("click");
  }), { passive: true, capture: true });

  // ───────── Uğur partlayışı ─────────
  const COLORS = ["#E35205", "#FF8A4C", "#1C2841", "#FFF8ED", "#F2B705"];
  const burst = safe((x, y, big) => {
    if (!motion() || level() === 0) return;
    const n = Math.round((big ? 26 : 14) * level()), w = D.createElement("div");
    w.className = "fx-burst"; w.setAttribute("aria-hidden", "true"); w.style.transform = `translate(${x}px,${y}px)`;
    let fin = 0;
    for (let i = 0; i < n; i++) {
      const p = D.createElement("i"), a = (Math.PI * 2 * i) / n + Math.random() * .5, d = (big ? 70 : 46) + Math.random() * (big ? 70 : 40) * level();
      p.style.background = COLORS[i % COLORS.length]; if (i % 3 === 0) p.style.borderRadius = "50%";
      if (COLORS[i % COLORS.length] === "#FFF8ED") p.style.boxShadow = "0 0 0 1px rgba(28,40,65,.15)";
      w.appendChild(p);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 20, rot = (Math.random() * 2 - 1) * 260;
      const an = p.animate([{ transform: "translate(0,0) scale(.6) rotate(0)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(1) rotate(${rot / 2}deg)`, opacity: 1, offset: .6 },
        { transform: `translate(${dx * 1.15}px,${dy + 34}px) scale(.8) rotate(${rot}deg)`, opacity: 0 }], { duration: 760 + Math.random() * 300, easing: "cubic-bezier(.15,.75,.3,1)", fill: "forwards" });
      an.onfinish = () => { if (++fin >= n) w.remove(); };
    }
    D.body.appendChild(w); setTimeout(() => w.remove(), 1600);
  });

  // ───────── Bildirişlər (toast) ─────────
  const HIRED = /qeydiyyata alındı\s*$/i;
  const IMPORTANT = /(yadda saxlanıldı|saxlanıldı$|müsahibəyə çağırıldı|sənədləri təhvil verdi|tibbi müayinədən keçdi|attestasiyadan keçdi|qaytarıldı|yeni işçi əlavə olundu|yaradıldı|əlavə olundu)/i;
  const onToast = safe(el => {
    if (el.dataset.fx) return; el.dataset.fx = "1";
    const err = el.classList.contains("err"), txt = (el.textContent || "").replace(/Geri al\s*$/, "").trim();
    if (motion()) el.classList.add("fx-toast");
    if (err) return play("err");
    const hired = HIRED.test(txt), imp = hired || IMPORTANT.test(txt);
    play(hired ? "hired" : "ok");
    if (imp && motion()) {
      requestAnimationFrame(() => {
        const lp = lastPrimary && now() - lastPrimary.t < 4000 && lastPrimary.el.isConnected && lastPrimary.el.getClientRects().length ? lastPrimary : null;
        const r = lp ? lp.el.getBoundingClientRect() : el.getBoundingClientRect();
        if (r.width) burst(r.left + r.width / 2, r.top + (lp ? r.height / 2 : 0), hired);
        if (hired && lp) { const r2 = el.getBoundingClientRect(); if (r2.width) setTimeout(() => burst(r2.left + r2.width / 2, r2.top, false), 180); }
      });
    }
  });

  // ───────── Zəng sayğacı ─────────
  let bellPrev = null, appShownAt = 0;
  const bellNum = s => { s = String(s || "").trim(); return s === "99+" ? 100 : /^\d+$/.test(s) ? +s : 0; };
  const onBell = safe(() => {
    const nb = $("#nb"); if (!nb) return; const n = nb.classList.contains("on") ? bellNum(nb.textContent) : 0;
    if (bellPrev !== null && n > bellPrev && now() - appShownAt > 2500) {
      play("bell");
      if (motion()) [$("#bellBtn"), $('.bnav button[data-view="notif"]'), $('.nav a[data-view="notif"]')].forEach(b => { if (!b) return; b.classList.remove("fx-ring"); void b.offsetWidth; b.classList.add("fx-ring"); setTimeout(() => b.classList.remove("fx-ring"), 1000); });
    }
    bellPrev = n;
  });

  // ───────── Şəxsi qarşılama ─────────
  let welTimer = 0;
  const welcome = safe((tries = 0) => {
    clearTimeout(welTimer);
    if (theme() === "classic") return;
    const app = $("#app"); if (!app || app.classList.contains("hidden")) return;
    const name = ($("#meName") && $("#meName").textContent.trim()) || "";
    if (!name || name === "—") { if (tries < 20) welTimer = setTimeout(() => welcome(tries + 1), 500); return; }
    const d = new Date(), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, key = day + "|" + name;
    if (ls.get(WK) === key) return;
    if (D.querySelector("dialog[open]") || D.hidden) { if (tries < 60) welTimer = setTimeout(() => welcome(tries + 1), 1000); return; }
    ls.set(WK, key);
    const h = d.getHours(), hi = h < 12 ? "Sabahınız xeyir" : h < 18 ? "Günortanız xeyir" : "Axşamınız xeyir";
    const nt = $("#navToday"), n = nt ? bellNum(nt.textContent) : 0;
    const sub = n ? `Bu gün ${n} müsahibə planlaşdırılıb` : "Bu gün üçün planlaşdırılmış müsahibə yoxdur";
    const w = D.createElement("div"); w.className = "fx-welcome"; w.setAttribute("role", "status");
    w.innerHTML = `<span class="fx-wi" aria-hidden="true">${h < 12 ? "☀" : h < 18 ? "✦" : "☾"}</span><span><b></b><small></small></span><button type="button" aria-label="Bağla" title="Bağla">×</button>`;
    w.querySelector("b").textContent = `${hi}, ${name}!`; w.querySelector("small").textContent = sub;
    const kill = () => { if (!w.isConnected) return; if (motion()) { w.classList.add("fx-out"); setTimeout(() => w.remove(), 320); } else w.remove(); };
    w.querySelector("button").addEventListener("click", kill);
    D.body.appendChild(w); setTimeout(kill, 5600);
  });

  // ───────── Bölmə keçidi ─────────
  const viewIn = safe(sec => {
    lastView = now();
    if (!motion()) return;
    sec.classList.remove("fx-view-in"); void sec.offsetWidth; sec.classList.add("fx-view-in");
    sec.addEventListener("animationend", function f(e) { if (e.target === sec) { sec.classList.remove("fx-view-in"); sec.removeEventListener("animationend", f); } });
  });

  // ───────── Tək MutationObserver, toplu emal ─────────
  let q = [], sched = false, lastMTab = 0;
  D.addEventListener("click", safe(e => { if (e.target.closest && e.target.closest("[data-mt],.stages button")) lastMTab = now(); }), { passive: true, capture: true });
  const flush = safe(() => {
    sched = false; const recs = q; q = [];
    const lists = new Map(); let bell = false, place = false, wel = false;
    for (const r of recs) {
      const t = r.target;
      if (r.type === "attributes") {
        if (t.id === "app") { place = true; if (!t.classList.contains("hidden") && (r.oldValue || "").includes("hidden")) { appShownAt = now(); bellPrev = null; wel = true; $$(".content>section:not(.hidden)").forEach(viewIn); } }
        else if (t.id === "v-login") place = true;
        else if (t.tagName === "SECTION" && /^v-/.test(t.id) && !t.classList.contains("hidden") && (r.oldValue || "").includes("hidden") && t.id !== "v-login") viewIn(t);
        else if (t.id === "nb") bell = true;
        continue;
      }
      // childList
      if (t.id === "toasts") { r.addedNodes.forEach(n => n.nodeType === 1 && n.classList.contains("toast") && onToast(n)); continue; }
      if (t.id === "nb") { bell = true; continue; }
      if (t === D.body) { r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains("pop")) decorateMenu(n); }); continue; }
      if (t.id && LISTS["#" + t.id]) {
        const o = lists.get(t) || { removed: [], firstFill: false, tabClick: now() - lastMTab < 600 };
        r.removedNodes.forEach(n => o.removed.push(n));
        if (!r.removedNodes.length && r.addedNodes.length) o.firstFill = true;
        lists.set(t, o);
      }
    }
    lists.forEach((o, t) => { doCounters(t); onList(t, o); if (t.id === "ctBody" || t.id === "ccards") chips(); });
    if (bell) onBell();
    if (place) { placeBtn(); updMeta(); }
    if (wel) welcome();
  });
  const mo = new MutationObserver(safe(list => {
    for (const r of list) q.push(r);
    if (!sched) { sched = true; D.hidden ? setTimeout(flush, 50) : requestAnimationFrame(flush); }
  }));
  safe(() => {
    mo.observe(D.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    placeBtn(); updMeta(); onBell();
    // Artıq göstərilmiş məzmun üçün başlanğıc vəziyyət (animasiyasız)
    NUMS.forEach(([s, c]) => { const r = $(s); if (r) $$(c, r).forEach((el, i) => { const t = el.textContent.trim(); if (/^\d+$/.test(t)) prevNum.set(s + ":" + (el.closest("[data-go],[data-mt],[data-st]")?.dataset.go ?? el.closest("[data-mt]")?.dataset.mt ?? "") + ":" + i, +t); }); });
    chips();
    if ($("#app") && !$("#app").classList.contains("hidden")) { appShownAt = now(); welcome(); }
  })();
  // Tema başqa tabda dəyişərsə
  addEventListener("storage", safe(e => { if (e.key === TK && IDS.includes(e.newValue)) { H.dataset.theme = e.newValue; syncPop(); updMeta(); } if (e.key === SK) syncPop(); }));
  MOB.addEventListener && MOB.addEventListener("change", safe(() => { if (pop) closePop(false); }));
})();
