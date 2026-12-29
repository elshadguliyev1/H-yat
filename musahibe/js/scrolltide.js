/* ScrollTide — "İşə qəbul otağına daxil ol". Panel bölməsinin yerində interaktiv 3D ofis (CSS 3D, WebGL yoxdur).
   Mövcud məntiqə toxunmur: obyektlər window.STBridge (index.html-də yalnız-oxuma körpü) və ya naviqasiya düymələri ilə
   MÖVCUD bölmələri açır. Opsional modullar: STHR (personaj), STRadio, STProps, STSfx, STIntro — yoxdursa otaq yenə işləyir. */
"use strict";
(() => {
  const D = document, H = D.documentElement, W = window;
  const $ = (s, r) => (r || D).querySelector(s), $$ = (s, r) => [...(r || D).querySelectorAll(s)];
  const safe = fn => function () { try { return fn.apply(this, arguments); } catch (e) { /* otaq xətası tətbiqi sındırmamalıdır */ } };
  const RM = matchMedia("(prefers-reduced-motion: reduce)"), MOB = matchMedia("(max-width: 767px)"), COARSE = matchMedia("(pointer: coarse)");
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { } } };
  const on = () => H.dataset.theme === "scrolltide";
  const sfx = n => { try { W.STSfx && W.STSfx.play(n); } catch (e) { } };
  const hr = (m, ...a) => { try { W.STHR && typeof W.STHR[m] === "function" && W.STHR[m](...a); } catch (e) { } };
  const B = () => W.STBridge || null;
  const ico = n => `<svg class="st-i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ───────── Popeyes skin-i ScrollTide üçün də işləsin (themes.css-in popeyes qaydaları runtime-da köçürülür, tək mənbə) ─────────
  safe(() => {
    const link = $('link[href$="css/themes.css"]'); if (!link) return;
    const build = () => {
      if ($("#st-skin")) return; let sh = link.sheet, out = [];
      try { for (const r of sh.cssRules) if (r.cssText.includes('data-theme="popeyes"')) out.push(r.cssText.split('data-theme="popeyes"').join('data-theme="scrolltide"')); } catch (e) { return; }
      const st = D.createElement("style"); st.id = "st-skin"; st.textContent = out.join("\n"); link.after(st);
    };
    if (link.sheet) build(); else link.addEventListener("load", build, { once: true });
  })();

  // ───────── Naviqasiya: körpü varsa birbaşa, yoxdursa mövcud düymələr ─────────
  const navClick = v => { const a = $(`.nav a[data-view="${v}"]`) || $(`.bnav button[data-view="${v}"]`); a && a.click(); };
  const nav = {
    go: v => { const b = B(); if (b) b.go(v); else navClick(v); },
    stage: s => {
      const b = B(); if (b) return b.stage(s);
      navClick("cand"); const x = $(`#stages button[data-s="${s}"]`); x && x.click();
    },
    count: k => { const b = B(); return b ? b.count(k) : null; },
    admin: () => { const b = B(); return b ? b.admin() : D.body.classList.contains("is-admin"); },
    med: () => { const b = B(); if (b) return b.med(); const m = $(".med-only"); return !!m && !m.classList.contains("hidden"); },
    view: () => { const b = B(); if (b) return b.view(); const v = $("#v-dash"); return v && !v.classList.contains("hidden") ? "dash" : "other"; },
  };
  const numOf = sel => { const e = $(sel); if (!e || e.classList.contains("hidden")) return 0; const n = parseInt(e.textContent, 10); return isNaN(n) ? 0 : n; };

  // ───────── Obyektlər: hər biri MÖVCUD bölməyə bağlıdır ─────────
  // kind → STHR.focus jesti; sfx → STSfx adı
  const OBJ = {
    "f-cand": { name: "Namizədlər", desc: "Bütün namizədlər — axtarış və süzgəc", kind: "folder", sfx: "folder", icon: "users", act: () => nav.stage("all"), cnt: () => nav.count("all") ?? numOf("#navCnt") },
    "f-today": { name: "Bu günün müsahibələri", short: "Bu gün", desc: "Bu gün müsahibəyə çağırılanlar", kind: "folder", sfx: "folder", icon: "cal", act: () => nav.go("today"), cnt: () => numOf("#navToday") },
    "f-notif": { name: "Bildirişlər", short: "Bildiriş", desc: "Yeni bildirişlər və xatırlatmalar", kind: "folder", sfx: "paper", icon: "bell", act: () => nav.go("notif"), cnt: () => numOf("#navBell") },
    "f-att": { name: "Attestasiya", desc: "Attestasiya qeydləri", kind: "folder", sfx: "folder", icon: "award", need: "med", act: () => nav.go("att") },
    "f-users": { name: "İstifadəçilər", short: "Hesablar", desc: "Filial girişlərinin idarəsi", kind: "folder", sfx: "folder", icon: "key", need: "admin", act: () => nav.go("users") },
    "f-dash": { name: "Panel statistikası", short: "Statistika", desc: "Klassik panel: rəqəmlər, axın, restoranlar", kind: "folder", sfx: "paper", icon: "dash", act: () => setRoom(false, true) },
    "chair": { name: "Namizəd kreslosu", desc: "Müsahibə prosesi — bugünkü və gözləyən namizədlər", kind: "chair", sfx: "chair", icon: "user", act: () => nav.stage((nav.count("today") ?? numOf("#navToday")) > 0 ? "today" : "wait"), cnt: () => { const t = nav.count("today") ?? numOf("#navToday"); return t || nav.count("wait"); } },
    "med": { name: "Tibbi göndəriş", desc: "Tibbi müayinə, 50% ödəniş və göndərişlər", kind: "med", sfx: "paper", icon: "med", need: "med", act: () => nav.go("med"), cnt: () => numOf("#navMed") },
    "dr-done": { name: "Sənəd təhvil verənlər", short: "Tamamlanıb", desc: "Sənədlərini təhvil vermiş namizədlər", kind: "cabinet", sfx: "drawer", icon: "flag", act: () => nav.stage("done"), cnt: () => nav.count("done") },
    "dr-med": { name: "Tibbdə olanlar", short: "Tibbdə", desc: "Tibbi müayinə mərhələsindəkilər", kind: "cabinet", sfx: "drawer", icon: "doc", act: () => nav.stage("med"), cnt: () => nav.count("med") },
    "dr-reg": { name: "Qeydiyyatda", short: "Qeydiyyat", desc: "Qeydiyyata alınıb, sənəd gözlənilir", kind: "cabinet", sfx: "drawer", icon: "clip", act: () => nav.stage("reg"), cnt: () => nav.count("reg") },
    "board": { name: "Elan lövhəsi — keçməyənlər", short: "Keçməyənlər", desc: "Müsahibədən keçməyən namizədlər", kind: "door", sfx: "paper", icon: "note", act: () => nav.stage("failed"), cnt: () => nav.count("failed") },
    "door": { name: "Qapı — gəlməyənlər", short: "Gəlməyənlər", desc: "Müsahibəyə gəlməyən namizədlər", kind: "door", sfx: "door", icon: "out", act: () => nav.stage("noshow"), cnt: () => nav.count("noshow") },
    "lamp": { name: "Lampa", desc: "Otağın işığını aç / söndür", kind: "folder", sfx: "nav", icon: "eye", act: () => toggleLamp(), stay: true },
    "radio": { name: "Radio", desc: "Ofis musiqisi — standart olaraq sönülü", kind: "radio", sfx: "radio_btn", icon: "note", stay: true },
    // hava (st_weather.js yoxdursa obyekt ümumiyyətlə yaranmır)
    ...(W.STWeather ? { "weather": { name: "Hava", get desc() { try { return W.STWeather.summary(); } catch (e) { return "Bakı — hava proqnozu"; } }, kind: "door", sfx: "paper", icon: "cloud", act: () => W.STWeather.open(), stay: true } } : {}),
  };
  const wxOk = () => { try { return !!W.STWeather && W.STWeather.ready(); } catch (e) { return false; } };
  const allowed = id => { const n = OBJ[id] && OBJ[id].need; return !n || (n === "admin" ? nav.admin() : nav.med()); };

  // ───────── Səhnə qurulması ─────────
  // 3D qutu: mərkəzi (x,y,z); f=ön, t=üst, l/r=yanlar
  const box = (cls, w, h, d, x, y, z, faces = "ftlr", inner = {}) => `<div class="st-box ${cls}" aria-hidden="true" style="--w:${w}px;--h:${h}px;--d:${d}px;transform:translate3d(${x}px,${y}px,${z}px)">${[...faces].map(f => `<i class="st-${f}">${inner[f] || ""}</i>`).join("")}</div>`;
  const at = (x, y, z, r = "") => `transform:translate3d(${x}px,${y}px,${z}px)${r}`;
  const btn = (id, cls, style, inner) => `<button type="button" class="st-obj ${cls}" data-st="${id}" style="${style}" aria-label="${esc(OBJ[id].name)} — ${esc(OBJ[id].desc)}">${inner}</button>`;
  const FOLD = [["f-cand", -322], ["f-today", -232], ["f-notif", -142], ["f-att", 142], ["f-users", 232], ["f-dash", 322]];
  const folder = ([id, x]) => { const o = OBJ[id]; return btn(id, "st-folder st-" + id, at(x, 110, -18), `<span class="st-fb"><i class="st-tab">${esc(o.short || o.name)}</i></span><span class="st-paper"></span><span class="st-paper st-p2"></span><span class="st-ff">${ico(o.icon)}<b>${esc(o.short || o.name)}</b><em class="st-cnt" data-cnt="${id}"></em></span><span class="st-lock">${ico("key")}</span>`); };
  const drawer = (id, i) => btn(id, "st-drawer", `top:${18 + i * 92}px`, `<span class="st-dcard"><b>${esc(OBJ[id].short)}</b><em class="st-cnt" data-cnt="${id}"></em></span><span class="st-handle"></span>`);

  const html = () => `
<div class="st-track"><div class="st-stage">
 <div class="st-cam"><div class="st-world">
  <div class="st-ceil" aria-hidden="true"></div>
  <div class="st-floor" aria-hidden="true"><i class="st-rug"></i><i class="st-floorglow"></i></div>
  <div class="st-wall st-back"><div class="st-wains"></div><i class="st-sunlight" aria-hidden="true"></i><i class="st-wallglow" aria-hidden="true"></i><div class="st-layer st-layer-back" data-st-layer="back"></div>
   <div class="st-doorway" style="left:40px">${btn("door", "st-door", "", `<span class="st-dleaf"><i class="st-glass"></i><i class="st-knob"></i><span class="st-sign"><b>Gəlməyənlər</b><em class="st-cnt" data-cnt="door"></em></span></span>`)}<i class="st-dlight"></i></div>
   ${btn("board", "st-board", "left:260px;top:130px", `<span class="st-cork"><span class="st-bhead">Keçməyənlər</span><span class="st-notes" data-board></span></span>`)}
  </div>
  <div class="st-wall st-left"><div class="st-wains"></div></div>
  <div class="st-wall st-right"><div class="st-wains"></div></div>
  <div class="st-shadow" style="${at(0, 259, -40)} rotateX(90deg);width:820px;height:360px;margin:-180px 0 0 -410px" aria-hidden="true"></div>
  <div class="st-shadow" style="${at(540, 259, -380)} rotateX(90deg);width:260px;height:200px;margin:-100px 0 0 -130px" aria-hidden="true"></div>
  ${box("st-hrchair", 230, 270, 40, 0, 40, -235, "f")}
  <div class="st-char-wrap" style="${at(0, -170, -175)}"><div id="st-char" class="st-char"></div></div>
  ${box("st-desk", 740, 150, 240, 0, 185, -40, "ftlr", { f: `<span class="st-deskfront"><span class="st-deskband"></span><img class="st-desklogo" src="logo.png" alt=""></span>` })}
  <div class="st-cone" style="${at(0, 110, -45)}" aria-hidden="true"></div>
  <div class="st-dlamp" style="${at(118, 110, -62)}" aria-hidden="true"><i class="st-dhalo"></i><svg viewBox="0 0 80 190"><ellipse cx="44" cy="186" rx="22" ry="4" fill="#1C2841"/><path d="M46 184C54 130 58 60 40 30Q34 20 26 26" fill="none" stroke="#24335A" stroke-width="5" stroke-linecap="round"/><path d="M2 50Q4 20 28 18Q52 20 54 50z" fill="#E35205"/><path d="M10 42q2-14 14-18" fill="none" stroke="#fff" stroke-width="3" opacity=".4" stroke-linecap="round"/><ellipse class="st-dbulb" cx="28" cy="50" rx="25" ry="5"/></svg></div>
  <div class="st-layer st-layer-desk" data-st-layer="desk" style="${at(-320, -10, -70)}"></div>
  ${FOLD.map(folder).join("")}
  ${box("st-cab", 200, 400, 160, 540, 60, -390, "ftlr", { f: `<span class="st-cabfront">${["dr-done", "dr-med", "dr-reg"].map(drawer).join("")}</span>` })}
  <div class="st-radio-wrap" style="${at(540, -140, -390)}"><div id="st-radio" class="st-radio" data-st-hover="radio"></div></div>
  ${box("st-side", 190, 112, 150, 530, 204, -10, "ftlr")}
  ${btn("med", "st-med", at(530, 148, -30), `<span class="st-tray"></span><span class="st-clip"><i class="st-clipm"></i><span class="st-sheet"><span class="st-cross"></span><b>Tibbi göndəriş</b><i></i><i></i><i></i><em class="st-cnt" data-cnt="med"></em></span></span><span class="st-lock">${ico("key")}</span>`)}
  ${btn("chair", "st-chair", at(0, 260, 200), `<span class="st-cback"></span><span class="st-cseat"></span><span class="st-cleg l"></span><span class="st-cleg r"></span><em class="st-cnt" data-cnt="chair"></em>`)}
  <div class="st-plantspot" style="${at(-625, 260, -250)}" aria-hidden="true"></div>
  ${btn("lamp", "st-lamp", at(0, -420, -40), `<span class="st-cord"></span><span class="st-shade"></span><span class="st-bulb"></span>`)}
 </div></div>
 <div class="st-light" aria-hidden="true"></div>
 <div class="st-layer st-layer-front" data-st-layer="front" aria-hidden="true"></div>
 <div class="st-hud">
  <div class="st-hello" role="button" tabindex="0" aria-expanded="true"><small>ScrollTide · İşə qəbul otağı</small><b data-hello>Xoş gəlmisiniz</b><span data-hellosub></span><em class="st-pill"><i aria-hidden="true"></i><span data-pill>Xoş gəlmisiniz</span></em></div>
  <div class="st-tools">
   <button type="button" class="st-tool" data-tool="flat" aria-pressed="false">${ico("menu")}<span>Sadə görünüş</span></button>
   <button type="button" class="st-tool" data-tool="theme">${ico("eye")}<span>Görünüş</span></button>
  </div>
  <div class="st-chip" role="status" aria-live="polite"><b></b><span></span><button type="button" class="st-chip-go">Aç ${ico("chev")}</button></div>
  <div class="st-hint" aria-hidden="true"><span class="st-hinttext">Sürüşdürün — kamera otaqda gəzir</span><i class="st-dots"></i></div>
 </div>
 <nav class="st-index" id="st-index" aria-label="Otaq obyektləri — sürətli keçid"><button type="button" class="st-ix-toggle" aria-expanded="true" aria-controls="st-index">${ico("menu")}<span>Keçidlər</span></button>${Object.keys(OBJ).filter(k => k !== "radio" && k !== "lamp").map(k => `<button type="button" class="st-ix" data-ix="${k}">${ico(OBJ[k].icon)}<span>${esc(OBJ[k].short || OBJ[k].name)}<small>${esc(OBJ[k].desc)}</small></span><em class="st-cnt" data-cnt="${k}"></em></button>`).join("")}</nav>
</div></div>`;

  // ───────── Kamera: scroll dayanacaqları (desktop və mobil ayrıca kompozisiya) ─────────
  const STOPS_D = [
    { x: 0, y: 0, z: 0, ry: 0, rx: 0 },
    { x: 0, y: -40, z: 330, ry: 0, rx: 2, f: "f-cand" },
    { x: -380, y: -60, z: 300, ry: -9, rx: 0, f: "med" },
    { x: -470, y: 40, z: 240, ry: -12, rx: 0, f: "dr-done" },
    { x: 0, y: 40, z: 160, ry: 0, rx: -2, f: "chair" },
    { x: 180, y: -90, z: 340, ry: 4, rx: 0, f: "weather" },
    { x: 400, y: 70, z: 230, ry: 12, rx: 0, f: "board" },
    { x: 0, y: 0, z: 0, ry: 0, rx: 0 },
  ];
  const STOPS_M = [
    { x: 0, y: 30, z: 90, ry: 0, rx: 0 },
    { x: 230, y: 30, z: 200, ry: 6, rx: 0, f: "f-cand" },
    { x: -230, y: 30, z: 200, ry: -6, rx: 0, f: "f-users" },
    { x: 0, y: 125, z: 60, ry: 0, rx: 0, f: "chair" },
    { x: -470, y: 10, z: 200, ry: -10, rx: 0, f: "med" },
    { x: -500, y: 0, z: 170, ry: -12, rx: 0, f: "dr-done" },
    { x: 20, y: -90, z: 130, ry: 0, rx: 0, f: "weather" },
    { x: 400, y: -70, z: 150, ry: 10, rx: 0, f: "board" },
    { x: 440, y: 50, z: 130, ry: 6, rx: 0, f: "door" },
  ];
  let root = null, stage = null, world = null, chip = null, cur = { x: 0, y: 0, z: 0, ry: 0, rx: 0 }, goal = { ...cur }, mouse = [0, 0], mGoal = [0, 0];
  let raf = 0, visible = false, scale = 1, stops = STOPS_D, autoF = null, hoverEl = null, sel = null, lastPT = "mouse", built = false, introDone = false;
  let dotI = -1, scrollDirty = false;
  const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const roomOn = () => ss.get("st-room") !== "0";
  const flat = () => H.classList.contains("st-flat");

  const layout = safe(() => {
    if (!stage) return; const r = stage.getBoundingClientRect(), m = MOB.matches;
    stops = (m ? STOPS_M : STOPS_D).filter(s => s.f !== "weather" || wxOk()); // məlumat yoxdursa dayanacaq da yoxdur
    scale = m ? Math.min(r.height / 860, r.width / 470) : r.width < r.height ? Math.min(r.width / 960, r.height / 900) : Math.min(r.width / 1260, r.height / 760); // portret planşet: yaxın kadr, kamera dayanacaqları kənarları göstərir
    scale = Math.max(.3, scale);
    root.style.setProperty("--st-s", scale.toFixed(4));
    const dots = $(".st-dots", root); if (dots.children.length !== stops.length) { dots.innerHTML = "<i></i>".repeat(stops.length); dotI = -1; }
    root.querySelector(".st-track").style.height = flat() ? "" : `calc(var(--st-h) + ${(stops.length - 1) * (m ? 46 : 38)}vh)`;
    measure(); onScroll();
  });
  // scroll hadisəsində layout oxumamaq üçün trekin mövqeyi layout()-da keşlənir (kadrda məcburi reflow yoxdur)
  let trk = null;
  const measure = () => { const t = root.querySelector(".st-track"), r = t.getBoundingClientRect(); trk = { top: r.top + scrollY, span: r.height - stage.offsetHeight }; };
  const progress = () => { if (!trk) measure(); return trk.span > 0 ? Math.min(1, Math.max(0, (scrollY - trk.top) / trk.span)) * (stops.length - 1) : 0; };
  const onScroll = safe(() => {
    if (!visible || flat()) return; const p = progress(), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i, k = ease(Math.min(1, Math.max(0, (f - .15) / .7)));
    const a = stops[i], b = stops[i + 1]; for (const n of ["x", "y", "z", "ry", "rx"]) goal[n] = lerp(a[n], b[n], k);
    const near = f < .5 ? a : b, nf = near.f && allowed(near.f) ? near.f : null;
    const di = Math.round(p); if (di !== dotI) { dotI = di; $$(".st-dots i", root).forEach((d, j) => d.classList.toggle("on", j === di)); }
    if (root.dataset.near !== (nf || "")) root.dataset.near = nf || "";
    if (nf !== autoF) { autoF = nf; if (!hoverEl && !sel) { if (nf) focusObj(objEl(nf), false); else blurObj(); } }
    tick();
  });
  const objEl = id => root && root.querySelector(`.st-world [data-st="${id}"]`);
  const apply = () => {
    const mx = RM.matches ? 0 : mouse[0], my = RM.matches ? 0 : mouse[1];
    world.style.transform = `scale3d(${scale},${scale},${scale}) translate3d(${cur.x.toFixed(1)}px,${(-cur.y).toFixed(1)}px,${cur.z.toFixed(1)}px) rotateX(${(cur.rx - 3 + my * 2.2).toFixed(2)}deg) rotateY(${(cur.ry + mx * 3.2).toFixed(2)}deg)`;
  };
  const tick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
  const frame = () => {
    raf = 0; if (!visible || D.hidden) return;
    if (scrollDirty) { scrollDirty = false; onScroll(); }
    const k = RM.matches ? 1 : .085; let moving = false;
    for (const n of ["x", "y", "z", "ry", "rx"]) { const d = goal[n] - cur[n]; if (Math.abs(d) > .02) { cur[n] += d * k; moving = true; } else cur[n] = goal[n]; }
    for (let j = 0; j < 2; j++) { const d = mGoal[j] - mouse[j]; if (Math.abs(d) > .001) { mouse[j] += d * .07; moving = true; } else mouse[j] = mGoal[j]; }
    apply(); if (chipFor) placeChip(); if (moving) tick();
    // kamera hərəkətdə olanda dekorativ animasiyalar (toz, buxar, yarpaq) dayanır — hər kadr stil hesablaması azalır
    if (moving !== root.classList.contains("st-moving")) root.classList.toggle("st-moving", moving);
  };

  // ───────── Fokus, çip, klik ─────────
  let chipFor = null;
  const placeChip = () => {
    if (!chipFor || !chip) return; const r = chipFor.getBoundingClientRect(), s = stage.getBoundingClientRect();
    if (MOB.matches) { chip.style.transform = ""; return; }
    // obyektin üstündə yer yoxdursa (lövhə, poster) çip obyektin altına düşür — obyekti örtməsin
    const cw = chip.offsetWidth || 220, ch = chip.offsetHeight || 60, x = Math.min(s.width - cw - 12, Math.max(12, r.left - s.left + r.width / 2 - cw / 2));
    let y = r.top - s.top - ch - 14; if (y < 78) y = Math.min(s.height - ch - 130, r.bottom - s.top + 14);
    chip.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  };
  const focusObj = (el, user = true) => {
    if (!el) return; const id = el.dataset.st || "radio", o = OBJ[id]; if (!o) return;
    $$(".st-obj.st-hot", root).forEach(e => e !== el && e.classList.remove("st-hot")); el.classList.add("st-hot");
    hr("focus", el, o.kind);
    const lock = !allowed(id), c = o.cnt ? o.cnt() : null;
    chip.querySelector("b").textContent = o.name + (c ? ` · ${c}` : "");
    chip.querySelector("span").textContent = lock ? "Bu bölmə üçün icazəniz yoxdur" : o.desc;
    chip.querySelector(".st-chip-go").hidden = lock || id === "radio" || !(COARSE.matches || MOB.matches);
    chip.dataset.for = id; chipFor = el; chip.classList.add("on"); placeChip();
    if (user && !COARSE.matches) sfx("hover-tick");
  };
  const blurObj = () => { $$(".st-obj.st-hot", root).forEach(e => e.classList.remove("st-hot")); chipFor = null; chip && chip.classList.remove("on"); hr("clear"); };
  const activate = safe(id => {
    const o = OBJ[id]; if (!o || !o.act) return;
    if (!allowed(id)) { sfx("nav"); const el = objEl(id); el && (el.classList.remove("st-deny"), void el.offsetWidth, el.classList.add("st-deny")); focusObj(el || chipFor, false); return; }
    sfx(o.sfx); hr("react", "open"); const el = objEl(id); el && el.classList.add("st-press");
    ss.set("st-last", id);
    setTimeout(safe(() => { el && el.classList.remove("st-press"); sel = null; o.act(); if (!o.stay) blurObj(); }), RM.matches || o.stay ? 0 : 260);
  });

  // İşıqlar pəncərənin vaxt fazasına bağlıdır (axşam/gecə yanır, səhər/gündüz sönür). Lampa düyməsi ilə
  // əl ilə dəyişmək olar — seçim növbəti faza dəyişənə qədər yadda qalır.
  const phaseNow = () => { const w = root && $(".stp-window", root); return (w && w.dataset.phase) || ""; };
  const light = safe(() => {
    const ph = phaseNow(), dusk = ph === "evening" || ph === "night";
    let o = null; try { o = JSON.parse(ls.get("st-light")); } catch (e) { }
    if (o && ph && (o.p !== ph || Date.now() - o.t > 12 * 36e5)) { o = null; ls.set("st-light", "null"); }
    const lit = o ? !!o.on : ph ? dusk : true;
    H.classList.toggle("st-dusk", dusk); H.classList.toggle("st-lamp-off", !lit);
    const b = root && objEl("lamp"); b && b.setAttribute("aria-pressed", lit);
  });
  const toggleLamp = () => { ls.set("st-light", JSON.stringify({ p: phaseNow(), on: H.classList.contains("st-lamp-off"), t: Date.now() })); light(); hr("react", "ok"); };

  // ───────── Məlumat: sayğaclar, elan lövhəsi, salam ─────────
  const refresh = safe(() => {
    if (!root) return;
    $$("[data-cnt]", root).forEach(e => { const o = OBJ[e.dataset.cnt], c = o && o.cnt && allowed(e.dataset.cnt) ? o.cnt() : 0; e.textContent = c ? (c > 99 ? "99+" : c) : ""; e.hidden = !c; });
    for (const id in OBJ) { const ok = allowed(id), need = OBJ[id].need; $$(`[data-st="${id}"],[data-ix="${id}"]`, root).forEach(e => { e.classList.toggle("st-locked", !ok); e.setAttribute("aria-disabled", !ok); e.hidden = (need === "admin" && !ok) || (id === "weather" && !wxOk()); }); }
    const b = B(), notes = b ? b.board() : [], box_ = $("[data-board]", root);
    if (box_) box_.innerHTML = notes.length ? notes.map((n, i) => `<span class="st-note" style="--r:${[-4, 3, -2, 5, -5, 2][i]}deg"><i></i><b>${esc(n.ini)}</b><small>${esc(n.date)}</small></span>`).join("") : `<span class="st-empty">Hələ qeyd yoxdur</span>`;
    const h = $("#hello"), hs = $("#helloSub"); if (h) { $("[data-hello]", root).textContent = h.textContent; $("[data-pill]", root).textContent = h.textContent.split(",")[0]; } if (hs) $("[data-hellosub]", root).textContent = hs.textContent;
    if (chipFor) focusObj(chipFor, false);
  });
  let refQ = 0; const queueRefresh = () => { if (!refQ) refQ = requestAnimationFrame(() => { refQ = 0; refresh(); }); };

  // ───────── Ekranda az yazı: salam kartı yığılır, ipucu ilk sürüşdürmədən sonra gedir, keçid paneli yığıla bilir ─────────
  let helloT = 0;
  const hello = (open, anim) => {
    const h = root && $(".st-hello", root); if (!h) return;
    clearTimeout(helloT);
    const a = h.getBoundingClientRect();
    h.classList.toggle("st-mini", !open); h.setAttribute("aria-expanded", open);
    h.setAttribute("aria-label", open ? "Salam kartını yığ" : `${$("[data-pill]", h).textContent} — salam kartını aç`);
    const b = h.getBoundingClientRect();
    if (anim && !RM.matches && h.animate && a.width && b.width) h.animate([{ transformOrigin: "0 0", transform: `scale(${a.width / b.width},${a.height / b.height})`, opacity: .5 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  };
  const helloEnter = () => { hello(true); helloT = setTimeout(() => hello(false, true), 4000); };
  const setIndex = (open, user) => {
    const t = $(".st-ix-toggle", root); if (!t) return;
    $(".st-index", root).classList.toggle("st-min", !open); t.setAttribute("aria-expanded", open);
    t.setAttribute("aria-label", open ? "Keçid panelini yığ" : "Keçid panelini aç");
    if (user) { ls.set("st-ix-min", open ? "0" : "1"); sfx("nav"); }
  };

  // ───────── Qurulma ─────────
  const build = safe(() => {
    if (built) return; const dash = $("#v-dash"); if (!dash) return; built = true;
    root = D.createElement("section"); root.id = "st-room"; root.className = "st-room"; root.setAttribute("aria-label", "ScrollTide — işə qəbul otağı. Obyektlər mövcud bölmələri açır.");
    root.innerHTML = html(); dash.prepend(root);
    stage = $(".st-stage", root); world = $(".st-world", root); chip = $(".st-chip", root);
    $(".st-dots", root).innerHTML = "<i></i>".repeat(STOPS_D.length);
    const lowEnd = !(W.CSS && CSS.supports("transform-style", "preserve-3d")) || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
    const fl = ls.get("st-flat"); setFlat(fl ? fl === "1" : !!lowEnd, false);
    // modullar
    try { W.STHR && W.STHR.mount($("#st-char", root)); } catch (e) { }
    try { W.STRadio && W.STRadio.mount($("#st-radio", root)); } catch (e) { }
    if (!W.STRadio) $("#st-radio", root).innerHTML = `<span class="st-radio-ph" aria-hidden="true"><i></i><b></b></span>`;
    if (!W.STHR) $("#st-char", root).innerHTML = `<span class="st-char-ph" aria-hidden="true"><i class="h"></i><i class="b"></i></span>`;
    try { if (W.STProps) for (const layer of ["back", "desk", "front"]) W.STProps.mount(root, { layer, el: $(`[data-st-layer="${layer}"]`, root) }); } catch (e) { }
    try { if (W.STWeather) { root.addEventListener("st-weather", () => { queueRefresh(); if (visible) layout(); }); W.STWeather.mount(root); } } catch (e) { }
    { const w = $(".stp-window", root); w && new MutationObserver(light).observe(w, { attributes: true, attributeFilter: ["data-phase"] }); light(); }
    // bitki divar müstəvisində masanın arxasında itirdi — döşəməyə, sol küncə köçür
    { const pl = $(".stp-plant", root), spot = $(".st-plantspot", root); pl && spot && spot.appendChild(pl); }
    // hadisələr
    root.addEventListener("pointerdown", e => { lastPT = e.pointerType || "mouse"; }, { passive: true });
    setIndex(ls.get("st-ix-min") !== "1");
    if (ls.get("st-hint") === "0") root.classList.add("st-hint-off");
    const helloToggle = () => hello($(".st-hello", root).classList.contains("st-mini"), true);
    $(".st-hello", root).addEventListener("click", safe(helloToggle));
    $(".st-hello", root).addEventListener("keydown", safe(e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); helloToggle(); } }));
    $(".st-ix-toggle", root).addEventListener("click", safe(() => setIndex($(".st-index", root).classList.contains("st-min"), true)));
    root.addEventListener("click", safe(e => {
      const t = e.target.closest("[data-st],[data-ix],[data-tool],.st-chip-go"); if (!t || !root.contains(t)) return;
      if (t.matches(".st-chip-go")) return activate(chip.dataset.for);
      if (t.dataset.tool === "flat") return setFlat(!flat(), true);
      if (t.dataset.tool === "theme") { const b = $(".fx-theme-btn"); b && b.click(); return; }
      if (t.dataset.ix) return activate(t.dataset.ix);
      const id = t.dataset.st; if (id === "radio") return;
      // toxunma: birinci toxunuş seçir (personaj göstərir), ikinci açır; klaviatura və siçan birbaşa açır
      if ((lastPT === "touch" || lastPT === "pen") && sel !== id && OBJ[id].act && !OBJ[id].stay) { sel = id; focusObj(t, false); hr("react", "ok"); sfx("hover-tick"); return; }
      activate(id);
    }));
    root.addEventListener("pointerover", safe(e => { if (e.pointerType === "touch") return; const t = e.target.closest(".st-world .st-obj,#st-radio,.st-ix"); if (!t || t === hoverEl) return; hoverEl = t; focusObj(t.dataset.ix ? objEl(t.dataset.ix) || t : t.id === "st-radio" ? t : t); }));
    root.addEventListener("pointerout", safe(e => { if (!hoverEl || (e.relatedTarget && hoverEl.contains(e.relatedTarget))) return; hoverEl = null; if (sel) return; if (autoF) focusObj(objEl(autoF), false); else blurObj(); }));
    root.addEventListener("focusin", safe(e => { const t = e.target.closest(".st-world .st-obj,.st-ix"); if (t) focusObj(t.dataset.ix ? objEl(t.dataset.ix) || t : t, false); }));
    root.addEventListener("focusout", safe(e => { if (!root.contains(e.relatedTarget)) blurObj(); }));
    root.addEventListener("keydown", safe(e => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) || !e.target.closest(".st-world")) return;
      // ox düymələri ekrandakı yerə görə gəzir: sol↔sağ (eyni sütunda yuxarıdan aşağı)
      const cx = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const list = $$(".st-world .st-obj", root).filter(b => !b.hidden && b.tabIndex >= 0).map(el => [el, cx(el)]).sort((a, b) => Math.abs(a[1][0] - b[1][0]) < 24 ? a[1][1] - b[1][1] : a[1][0] - b[1][0]).map(x => x[0]);
      const i = list.indexOf(e.target.closest(".st-obj")), d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
      e.preventDefault(); list[(i + d + list.length) % list.length].focus({ preventScroll: true });
    }));
    $("#st-radio", root).addEventListener("click", () => { sfx("radio_btn"); hr("react", "radio"); });
    let pm = 0; stage.addEventListener("pointermove", e => {
      if (pm) return; pm = requestAnimationFrame(() => { pm = 0; });
      const r = stage.getBoundingClientRect(); mGoal = [(e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5]; tick();
      hr("lookAt", e.clientX, e.clientY);
    }, { passive: true });
    stage.addEventListener("pointerleave", () => { mGoal = [0, 0]; tick(); });
    // məlumat dəyişəndə yenilə
    const mo = new MutationObserver(queueRefresh);
    ["#stats", "#navCnt", "#navToday", "#navBell", "#navMed", "#hello"].forEach(s => { const e = $(s); e && mo.observe(e, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class"] }); });
    const io = new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v !== visible) { visible = v; if (v) { layout(); tick(); } } });
    io.observe(stage);
  });

  const setFlat = (f, user) => {
    H.classList.toggle("st-flat", f); if (user) ls.set("st-flat", f ? "1" : "0");
    const b = root && $('[data-tool="flat"]', root); if (b) { b.setAttribute("aria-pressed", f); b.querySelector("span").textContent = f ? "3D otaq" : "Sadə görünüş"; }
    if (f) { goal = { x: 0, y: 0, z: 0, ry: 0, rx: 0 }; blurObj(); }
    layout();
  };

  // ───────── Otaq nə vaxt görünür: tema + Panel bölməsi + istifadəçi otağı bağlamayıb ─────────
  let back = null;
  const setRoom = (v, user) => { ss.set("st-room", v ? "1" : "0"); if (user) sfx("nav"); sync(); if (v && user && nav.view() !== "dash") nav.go("dash"); if (!v && user) scrollTo({ top: 0 }); };
  const sync = safe(() => {
    const app = $("#app"), appOn = app && !app.classList.contains("hidden"), dash = $("#v-dash"), dashOn = dash && !dash.classList.contains("hidden");
    if (on() && appOn) build();
    const show = on() && appOn && dashOn && roomOn();
    const was = H.classList.contains("st-room-on"); H.classList.toggle("st-room-on", show);
    if (show && !was) {
      refresh(); autoF = null; sel = null; requestAnimationFrame(layout); helloEnter();
      if (!introDone) { introDone = true; const done = () => { hr("react", "hello"); helloEnter(); }; try { if (W.STIntro) W.STIntro.maybePlay(root, done); else setTimeout(done, 500); } catch (e) { done(); } }
    }
    if (!show && was) blurObj();
    // "Otağa qayıt" — ScrollTide aktivdirsə, istənilən bölmədən
    const needBack = on() && appOn && !show;
    if (needBack && !back) {
      back = D.createElement("button"); back.type = "button"; back.className = "st-back-btn";
      back.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg><span>Otağa qayıt</span>`;
      back.addEventListener("click", () => setRoom(true, true)); D.body.appendChild(back);
    }
    back && (back.hidden = !needBack);
  });

  const init = safe(() => {
    sync();
    new MutationObserver(sync).observe(H, { attributes: true, attributeFilter: ["data-theme"] });
    ["#app", "#v-dash"].forEach(s => { const e = $(s); e && new MutationObserver(sync).observe(e, { attributes: true, attributeFilter: ["class"] }); });
    // scroll hadisəsində heç nə ölçülmür (scrollY oxumaq belə stil/layout-u məcbur edir) — iş növbəti kadra köçür
    addEventListener("scroll", () => { if (visible) { scrollDirty = true; tick(); if (root && !root.classList.contains("st-hint-off")) { root.classList.add("st-hint-off"); ls.set("st-hint", "0"); } } }, { passive: true });
    addEventListener("resize", () => { if (visible) layout(); placeChip(); }, { passive: true });
    D.addEventListener("visibilitychange", () => { if (!D.hidden) tick(); });
    (RM.addEventListener ? RM.addEventListener("change", layout) : 0);
  });
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
