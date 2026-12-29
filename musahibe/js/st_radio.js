/* Popeyes HR — ScrollTide otağının radiosu: vintage radio obyekti + mini pleyer.
   Musiqi: js/ambient.js-in sintez stilləri (window.Ambient) və istifadəçinin cihazdan seçdiyi fayllar.
   Fayllar yalnız brauzerdə qalır (blob URL), heç yerə yüklənmir. Heç nə avtomatik çalmır. */
"use strict";
(() => {
  const W = window, D = document, H = D.documentElement;
  if (W.STRadio) return;
  const safe = fn => function () { try { return fn.apply(this, arguments); } catch (e) { W.console && console.warn("radio", e); } };
  const SK = "musahibe-sound"; // fx.js-in "Səs effektləri" ayarı ilə ortaq; standart sönülü
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  const A = () => W.Ambient;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const NAMES = { jazz: "Gecə caz", fusion: "Caz + muğam", mugham: "Muğam sakitliyi", ambient: "Sakit ambient", sea: "Dəniz dalğaları", wind: "Külək", rain: "Yağış", birds: "Quşlar", fire: "Ocaq" };
  const amb = ids => ids.map(id => ({ id, name: NAMES[id], amb: true }));
  const CATS = [
    { id: "pop", name: "Popeyes musiqisi", user: true, tracks: [], empty: "Hələ fayl yoxdur. Popeyes musiqisini cihazdan seçin." },
    { id: "office", name: "Ofis ab-havası", tracks: amb(["jazz", "fusion"]) },
    { id: "relax", name: "Relaks", tracks: amb(["ambient", "mugham", "sea", "rain", "wind", "birds", "fire"]) },
    { id: "energy", name: "Enerji", tracks: [], empty: "Enerjili musiqi hələ yoxdur. Daxili səslərin hamısı sakitdir." },
    { id: "mine", name: "Öz siyahım", user: true, tracks: [], empty: "Siyahı boşdur. Cihazdan audio fayl əlavə edin (yalnız bu sessiya üçün)." },
  ];
  const cat = id => CATS.find(c => c.id === id);

  let view = "office", curCat = "office", cur = cat("office").tracks[0];
  let shuffle = false, repeat = "all", vol = .6, muted = false, seq = 0, errMsg = "";
  let audio = null, radios = [], panel = null, opener = null, mini = false, volFixed = false;

  // ───────── Vəziyyət ─────────
  const ambOn = () => !!(A() && cur && cur.amb && A().state().playing);
  const fileOn = () => !!(audio && cur && !cur.amb && !audio.paused && !audio.ended);
  const isOn = () => ambOn() || fileOn();

  const ensureAudio = () => {
    if (audio) return audio;
    audio = new Audio(); audio.preload = "metadata";
    audio.volume = vol; audio.muted = muted;
    volFixed = Math.abs(audio.volume - vol) > .01; // iOS: səs yalnız cihaz düymələri ilə
    ["play", "pause", "loadedmetadata", "durationchange"].forEach(ev => audio.addEventListener(ev, safe(sync)));
    audio.addEventListener("timeupdate", safe(progress));
    audio.addEventListener("ended", safe(() => { if (repeat === "one") { audio.currentTime = 0; start(); } else step(1, true); }));
    audio.addEventListener("error", safe(() => { if (cur && !cur.amb) { errMsg = "Bu fayl səsləndirilə bilmədi"; sync(); } }));
    return audio;
  };
  const start = () => { const p = audio.play(); if (p) p.catch(e => { if (e && e.name === "AbortError") return; errMsg = "Bu fayl səsləndirilə bilmədi"; sync(); }); };

  const playTrack = safe((t, cid) => {
    if (!t) return;
    const same = cur === t;
    cur = t; curCat = cid || curCat; errMsg = "";
    if (t.amb) {
      if (audio) audio.pause();
      if (!A()) { errMsg = "Daxili səs mühərriki yüklənməyib"; return sync(); }
      A().setVol(vol); A().mute(muted); A().play(t.id);
    } else {
      if (A() && A().state().playing) A().stop(.25); // iki səs üst-üstə düşməsin
      ensureAudio();
      if (!same || audio.src !== t.url) audio.src = t.url;
      start();
    }
    sync();
  });
  const pauseAll = safe(() => { if (audio) audio.pause(); if (ambOn()) A().stop(1); sync(); });
  const toggle = safe(() => {
    if (isOn()) return pauseAll();
    playTrack(cur, curCat);
  });
  function step(d, auto) {
    const list = cat(curCat).tracks; if (!list.length) return;
    let i = list.indexOf(cur), j;
    if (shuffle && list.length > 1) { do j = Math.floor(Math.random() * list.length); while (j === i); }
    else {
      j = i + d;
      if (auto && repeat === "off" && j >= list.length) return sync();
      j = (j + list.length) % list.length;
    }
    playTrack(list[j], curCat);
  }
  const setVol = safe(v => { vol = Math.max(0, Math.min(1, v)); if (muted && vol > 0) setMute(false); if (audio) audio.volume = vol; if (ambOn()) A().setVol(vol); sync(); });
  const setMute = safe(m => { muted = m; if (audio) audio.muted = m; if (A()) A().mute(m); sync(); });

  const addFiles = safe((list, cid) => {
    const c = cat(cid), added = [];
    Array.from(list || []).forEach(f => {
      if (!(/^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i.test(f.name))) return;
      const t = { id: "f" + (++seq), name: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f) };
      c.tracks.push(t); added.push(t);
    });
    errMsg = added.length ? "" : "Audio fayl seçilmədi";
    if (added.length && !isOn()) { cur = added[0]; curCat = cid; ensureAudio().src = cur.url; } // seçmək çalmaq demək deyil
    renderList(); sync();
  });
  const removeFile = safe((cid, id) => {
    const c = cat(cid), i = c.tracks.findIndex(t => t.id === id); if (i < 0) return;
    const [t] = c.tracks.splice(i, 1);
    if (cur === t) { if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); } cur = cat("office").tracks[0]; curCat = "office"; }
    URL.revokeObjectURL(t.url); renderList(); sync();
  });

  // ───────── Qısa toxunuş səsi (musiqidən ayrı, standart sönülü) ─────────
  let uc = null;
  const tick = safe(() => {
    if (ls.get(SK) !== "1") return;
    const AC = W.AudioContext || W.webkitAudioContext; if (!AC) return;
    uc = uc || new AC(); if (uc.state === "suspended") uc.resume().catch(() => { });
    const t = uc.currentTime, o = uc.createOscillator(), g = uc.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(180, t + .035);
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
    o.connect(g).connect(uc.destination); o.start(t); o.stop(t + .06);
  });

  // ───────── Stil ─────────
  const css = () => {
    if (D.getElementById("str-css")) return;
    const s = D.createElement("style"); s.id = "str-css";
    s.textContent = `
.str-radio{display:block;width:100%;max-width:340px;margin:0 auto;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;border-radius:18px;font:inherit}
.str-radio svg{display:block;width:100%;height:auto;overflow:visible}
.str-radio .str-body{transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.str-radio:hover .str-body,.str-radio:focus-visible .str-body{transform:translateY(-5px)}
.str-radio:active .str-body{transform:translateY(-1px)}
.str-radio:focus-visible{outline:3px solid #E35205;outline-offset:6px}
.str-radio .str-cone,.str-radio .str-eq rect,.str-radio .str-note{transform-box:fill-box;transform-origin:center}
.str-radio .str-eq rect{transform-origin:bottom;transform:scaleY(.2)}
.str-radio .str-note{opacity:0}
.str-radio.on .str-cone{animation:strPump .86s ease-in-out infinite}
.str-radio.on .str-eq rect{animation:strEq .9s ease-in-out infinite alternate}
.str-radio.on .str-eq rect:nth-child(2n){animation-duration:.62s;animation-delay:-.3s}
.str-radio.on .str-eq rect:nth-child(3n){animation-duration:1.15s;animation-delay:-.6s}
.str-radio.on .str-note{animation:strNote 3.2s linear infinite}
.str-radio.on .str-note+.str-note{animation-delay:1.6s}
@keyframes strPump{0%,100%{transform:scale(1)}30%{transform:scale(1.07)}60%{transform:scale(.98)}}
@keyframes strEq{from{transform:scaleY(.18)}to{transform:scaleY(1)}}
@keyframes strNote{0%{opacity:0;transform:translate(0,8px)}20%{opacity:.95}100%{opacity:0;transform:translate(14px,-34px)}}

.str-pop{position:fixed;z-index:1000;right:20px;bottom:20px;width:352px;max-height:calc(100dvh - 40px);display:flex;flex-direction:column;background:#FFF8ED;color:#1C2841;border-radius:22px;box-shadow:0 30px 70px -20px rgba(16,22,40,.6),0 0 0 1px rgba(28,40,65,.12);overflow:hidden;font-size:14px;line-height:1.35;text-align:left;animation:strIn .24s cubic-bezier(.2,.8,.2,1)}
@keyframes strIn{from{opacity:0;transform:translateY(14px)}}
.str-pop *{box-sizing:border-box}
.str-pop button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0}
.str-pop svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.str-pop :is(button,input):focus-visible,.str-file:focus-within{outline:2px solid #E35205;outline-offset:2px}
.str-top{background:#1C2841;color:#FFF8ED;padding:10px 12px 12px;flex:none}
.str-top :focus-visible{outline-color:#FFB27F!important}
.str-hd{display:flex;align-items:center;gap:4px}
.str-hd b{flex:1;padding-left:4px;font-size:15px;letter-spacing:.02em}
.str-ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none}
.str-ic:hover{background:rgba(127,135,160,.16)}
.str-screen{margin-top:6px;padding:10px 14px;border-radius:14px;background:#0E1528;box-shadow:inset 0 2px 10px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.12)}
.str-name{display:block;font-size:17px;font-weight:750;color:#FFC58F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.str-state{display:block;font-size:12.5px;color:#AEB7CE;margin-top:2px;min-height:17px}
.str-state.err{color:#FFB4A8}
.str-prog{display:grid;grid-template-columns:40px 1fr 40px;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:#AEB7CE;font-variant-numeric:tabular-nums}
.str-prog span:last-child{text-align:right}
.str-pop input[type=range]{width:100%;min-width:0;height:28px;margin:0;accent-color:#E35205;background:transparent;cursor:pointer}
.str-tr{display:flex;align-items:center;justify-content:space-between;margin-top:6px}
.str-pop .str-play{width:58px;height:58px;border-radius:50%;background:#E35205;color:#fff;display:grid;place-items:center;flex:none;box-shadow:0 4px 0 #9E3903}
.str-pop .str-play:active{transform:translateY(3px);box-shadow:0 1px 0 #9E3903}
.str-pop .str-play svg{width:26px;height:26px;fill:currentColor}
.str-pop .str-tog{position:relative;color:#AEB7CE}
.str-pop .str-tog[aria-pressed="true"]{color:#FF8A4C;background:rgba(227,82,5,.18)}
.str-tog i{position:absolute;right:7px;bottom:6px;font:800 10px/1 system-ui;font-style:normal}
.str-vol{display:flex;align-items:center;gap:6px;margin-top:8px}
.str-scroll{overflow:auto;overscroll-behavior:contain;padding:10px 12px 12px;min-height:0;flex:1 1 auto}
.str-cats{display:flex;flex-wrap:wrap;gap:6px}
.str-pop .str-cat{min-height:44px;padding:0 13px;border-radius:999px;background:#F1E7D6;font-weight:650;font-size:13px}
.str-pop .str-cat[aria-pressed="true"]{background:#1C2841;color:#FFF8ED}
.str-list{list-style:none;margin:8px 0 0;padding:0}
.str-list li{display:flex;align-items:center;gap:4px}
.str-pop .str-tk{flex:1;min-width:0;min-height:44px;display:flex;align-items:center;gap:10px;padding:0 10px;border-radius:12px;text-align:left}
.str-pop .str-tk:hover{background:#F6EDDD}
.str-tk span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.str-pop .str-tk[aria-current="true"]{background:#FFE7D6;font-weight:750;box-shadow:inset 3px 0 0 #E35205}
.str-tk small{font-size:11.5px;color:#5B6478;font-weight:500}
.str-empty{margin:10px 4px;color:#5B6478}
.str-file{display:flex;align-items:center;justify-content:center;gap:8px;position:relative;min-height:46px;margin-top:8px;border-radius:12px;border:1.5px dashed #B8581F;color:#9A3C04;font-weight:700;cursor:pointer}
.str-file input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.str-note-p{margin:6px 4px 0;font-size:12px;color:#5B6478}
.str-pop .str-ui{display:flex;align-items:center;gap:10px;width:100%;min-height:46px;margin-top:10px;padding:0 4px;border-top:1px solid rgba(28,40,65,.12);font-weight:650}
.str-sw{margin-left:auto;width:38px;height:22px;border-radius:11px;background:#C9CDD8;position:relative;flex:none}
.str-sw::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}
.str-ui[aria-pressed="true"] .str-sw{background:#E35205}
.str-ui[aria-pressed="true"] .str-sw::after{transform:translateX(16px)}

.str-mb{display:none;gap:2px}
.str-pop.mini{width:320px;border-radius:18px}
.str-pop.mini :is(.str-scroll,.str-vol,.str-hd,.str-tog){display:none}
.str-pop.mini .str-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:10px}
.str-pop.mini .str-screen{margin:0;grid-area:1/1}
.str-pop.mini .str-mb{grid-area:1/2;flex-direction:column}
.str-pop.mini .str-prog{margin:0;grid-column:1/-1}
.str-pop.mini .str-tr{margin:0 0 4px;justify-content:center;gap:20px;grid-column:1/-1}
.str-pop.mini .str-play{width:46px;height:46px}
.str-pop.mini .str-mb{display:flex}

@media (max-width:767px){
.str-pop,.str-pop.mini{left:8px;right:8px;width:auto}
.str-pop{bottom:calc(8px + env(safe-area-inset-bottom));max-height:calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom))}
.str-pop.mini{bottom:calc(90px + env(safe-area-inset-bottom))}
}
@media (max-height:620px){.str-pop{overflow:auto}.str-scroll{overflow:visible;flex:none}}
@media (prefers-reduced-motion:reduce){.str-pop,.str-radio *{animation:none!important;transition:none!important}.str-radio.on .str-eq rect{transform:scaleY(.7)}}
`;
    D.head.appendChild(s);
  };

  // ───────── Radio obyekti (SVG) ─────────
  let uid = 0;
  const radioSVG = u => {
    const slats = Array.from({ length: 9 }, (_, i) => `<rect x="30" y="${63 + i * 9.6}" width="88" height="3" rx="1.5" fill="#C9B894" opacity=".55"/>`).join("");
    const eq = Array.from({ length: 9 }, (_, i) => `<rect x="${145 + i * 11}" y="89" width="7" height="19" rx="2" fill="#FF8A3D"/>`).join("");
    const knob = (x, a) => `<circle cx="${x}" cy="141" r="17" fill="#8F3303"/><circle cx="${x}" cy="138" r="17" fill="url(#${u}k)"/><path d="M${x} 138l${a}" stroke="#FFF8ED" stroke-width="3" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 280 196" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34456E"/><stop offset=".45" stop-color="#1C2841"/><stop offset="1" stop-color="#121A2E"/></linearGradient>
<linearGradient id="${u}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF8ED"/><stop offset="1" stop-color="#EBDCC0"/></linearGradient>
<radialGradient id="${u}k" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FF9A55"/><stop offset=".6" stop-color="#E35205"/><stop offset="1" stop-color="#B34104"/></radialGradient>
<radialGradient id="${u}s"><stop offset="0" stop-color="#1a0f05" stop-opacity=".45"/><stop offset="1" stop-color="#1a0f05" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="140" cy="186" rx="138" ry="11" fill="url(#${u}s)"/>
<g class="str-body">
<path d="M212 36L258 3" stroke="#9AA3B5" stroke-width="3" stroke-linecap="round"/><circle cx="258" cy="3" r="4.5" fill="#E35205"/>
<path d="M82 38C82 6 198 6 198 38" fill="none" stroke="#8A5A33" stroke-width="9" stroke-linecap="round"/>
<path d="M84 34C90 11 190 11 196 34" fill="none" stroke="#C08A55" stroke-width="2" stroke-linecap="round" opacity=".7"/>
<rect x="34" y="168" width="24" height="16" rx="5" fill="#6B4224"/><rect x="222" y="168" width="24" height="16" rx="5" fill="#6B4224"/>
<rect x="10" y="32" width="260" height="144" rx="30" fill="url(#${u}b)"/>
<rect x="13" y="35" width="254" height="138" rx="27" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
<rect x="21" y="46" width="238" height="118" rx="18" fill="url(#${u}f)"/>
<rect x="27" y="56" width="94" height="90" rx="14" fill="#1C2841"/>${slats}
<g class="str-cone"><circle cx="74" cy="101" r="31" fill="#2A3A61" stroke="#E35205" stroke-width="3"/><circle cx="74" cy="101" r="21" fill="#16203A"/><circle cx="74" cy="101" r="9" fill="#55658F"/><circle cx="71" cy="98" r="3" fill="#8D9BC0"/></g>
<rect x="133" y="54" width="118" height="60" rx="9" fill="#0E1528"/>
<text class="str-lcd" x="142" y="73" font-size="11.5" font-weight="700" fill="#FFC58F" font-family="system-ui,sans-serif">Popeyes FM</text>
<g class="str-eq">${eq}</g>
<g>${knob(153, "-9 -9")}${knob(231, "9 -9")}</g>
<rect x="175" y="128" width="34" height="8" rx="4" fill="#E35205"/><rect x="175" y="143" width="34" height="8" rx="4" fill="#1C2841"/>
<circle class="str-led" cx="192" cy="121" r="3.2" fill="#B9A887"/>
<text x="74" y="158" font-size="8.5" font-weight="800" letter-spacing="2" text-anchor="middle" fill="#8F3303" font-family="system-ui,sans-serif">POPEYES</text>
</g>
<g fill="#E35205" font-size="22" font-family="system-ui,sans-serif"><text class="str-note" x="16" y="40">♪</text><text class="str-note" x="44" y="24">♫</text></g>
</svg>`;
  };

  // ───────── Pleyer paneli ─────────
  const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const I = {
    play: ic('<path d="M8 5.5v13l10-6.5z"/>'), pause: ic('<path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z"/>'),
    prev: ic('<path d="M18 5.5L9 12l9 6.5zM6 5.5v13"/>'), next: ic('<path d="M6 5.5L15 12l-9 6.5zM18 5.5v13"/>'),
    shuf: ic('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
    rep: ic('<path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3"/>'),
    vol: ic('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
    mute: ic('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4zM16 9.5l5 5M21 9.5l-5 5"/>'),
    min: ic('<path d="M6 15h12"/>'), max: ic('<path d="M6 14l6-6 6 6"/>'), x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
    add: ic('<path d="M12 5v14M5 12h14"/>'), tap: ic('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11l5 1.2a2 2 0 0 1 1.5 2.3L17.5 20h-7L6 14.5a1.6 1.6 0 0 1 2.4-2z"/>'),
  };
  const q = s => panel && panel.querySelector(s);
  const fmt = s => isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "–:––";

  function progress() {
    if (!panel) return;
    const file = !!(cur && !cur.amb), r = q(".str-seek");
    q(".str-prog").style.display = file ? "" : "none";
    if (!file) return;
    const d = audio ? audio.duration : NaN, t = audio ? audio.currentTime : 0;
    r.disabled = !(d > 0 && isFinite(d)); r.value = r.disabled ? 0 : Math.round(t / d * 1000);
    r.setAttribute("aria-valuetext", fmt(t) + " / " + fmt(d));
    q(".str-t0").textContent = fmt(t); q(".str-t1").textContent = fmt(d);
  }
  const renderList = safe(() => {
    if (!panel) return;
    const c = cat(view);
    panel.querySelectorAll(".str-cat").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.c === view)));
    const list = c.tracks.map(t => `<li><button type="button" class="str-tk" data-t="${t.id}" aria-current="${t === cur}"><span>${esc(t.name)}</span>${t.amb ? "<small>canlı sintez</small>" : ""}</button>${t.amb ? "" : `<button type="button" class="str-ic" data-rm="${t.id}" aria-label="${esc(t.name)} — siyahıdan sil">${I.x}</button>`}</li>`).join("");
    q(".str-body-list").innerHTML = (list ? `<ul class="str-list">${list}</ul>` : `<p class="str-empty">${c.empty}</p>`) +
      (c.user ? `<label class="str-file">${I.add}<span>Cihazdan audio seç</span><input type="file" accept="audio/*" multiple></label><p class="str-note-p">Fayllar heç yerə yüklənmir; səhifə bağlananda siyahı silinir.</p>` : "");
  });
  function sync() {
    const on = isOn(), name = cur ? cur.name : "Popeyes FM";
    radios = radios.filter(r => r.isConnected);
    radios.forEach(r => {
      r.classList.toggle("on", on);
      r.querySelector(".str-lcd").textContent = !on ? "Popeyes FM" : name.length > 16 ? name.slice(0, 15) + "…" : name;
      r.querySelector(".str-led").setAttribute("fill", on ? "#2FA66A" : "#B9A887");
      r.setAttribute("aria-label", on ? `Radio, səslənir: ${name}. Pleyeri aç` : "Radio. Pleyeri aç");
    });
    if (!panel) return;
    const pb = q(".str-play");
    if (pb.dataset.on !== String(on)) { pb.dataset.on = String(on); pb.innerHTML = on ? I.pause : I.play; pb.setAttribute("aria-label", on ? "Dayandır" : "Səsləndir"); pb.title = on ? "Dayandır" : "Səsləndir"; }
    const nm = q(".str-name"); if (nm.textContent !== name) { nm.textContent = name; nm.title = name; }
    const st = q(".str-state"), txt = errMsg || (on ? "Səslənir · " : "Dayandırılıb · ") + cat(curCat).name;
    st.classList.toggle("err", !!errMsg); if (st.textContent !== txt) st.textContent = txt;
    const mb = q(".str-mute"), ms = muted || !vol; mb.innerHTML = ms ? I.mute : I.vol; mb.setAttribute("aria-pressed", String(muted));
    const vr = q(".str-volr"); vr.value = Math.round(vol * 100);
    vr.disabled = !!(volFixed && cur && !cur.amb);
    vr.title = vr.disabled ? "Bu cihazda səsi telefonun düymələri ilə tənzimləyin" : "";
    q(".str-shuf").setAttribute("aria-pressed", String(shuffle));
    const rb = q(".str-rep"), rl = "Təkrar: " + { off: "sönülü", all: "bütün siyahı", one: "bir mahnı" }[repeat];
    rb.setAttribute("aria-pressed", String(repeat !== "off")); rb.querySelector("i").textContent = repeat === "one" ? "1" : "";
    rb.setAttribute("aria-label", rl); rb.title = rl;
    q(".str-ui").setAttribute("aria-pressed", String(ls.get(SK) === "1"));
    panel.querySelectorAll(".str-tk").forEach(b => b.setAttribute("aria-current", String(!!cur && b.dataset.t === cur.id)));
    progress();
  }

  const shrink = () => { mini = true; panel.classList.add("mini"); panel.setAttribute("aria-label", "Radio — mini pleyer"); sync(); };
  const expand = () => { mini = false; view = curCat; panel.classList.remove("mini"); panel.setAttribute("aria-label", "Radio pleyeri"); renderList(); sync(); };
  const close = safe((refocus = true) => {
    if (!panel) return;
    panel.remove(); panel = null; D.removeEventListener("pointerdown", outside, true);
    radios.forEach(r => r.setAttribute("aria-expanded", "false"));
    if (refocus && opener && opener.isConnected) opener.focus({ preventScroll: true });
  });
  // Tam panel kənara toxunanda: çalırsa mini rejimə keçir, çalmırsa bağlanır
  const outside = safe(e => {
    if (!panel || mini || panel.contains(e.target) || (e.target.closest && e.target.closest(".str-radio"))) return;
    if (isOn()) shrink(); else close(false);
  });
  const open = safe(from => {
    css(); opener = from || radios[0] || null;
    if (panel) { if (mini) expand(); q(".str-play").focus({ preventScroll: true }); return; }
    mini = false; view = curCat; errMsg = "";
    panel = D.createElement("div"); panel.className = "str-pop"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Radio pleyeri");
    const b = (cls, label, icon) => `<button type="button" class="${cls}" aria-label="${label}" title="${label}">${icon}</button>`;
    panel.innerHTML = `<div class="str-top">
<div class="str-hd"><b>Popeyes FM</b>${b("str-ic str-min", "Mini rejim", I.min)}${b("str-ic str-close", "Pleyeri bağla", I.x)}</div>
<div class="str-screen" aria-live="polite"><span class="str-name"></span><span class="str-state"></span></div>
<div class="str-prog"><span class="str-t0">0:00</span><input type="range" class="str-seek" min="0" max="1000" value="0" aria-label="Mahnıda mövqe"><span class="str-t1">–:––</span></div>
<div class="str-tr">${b("str-ic str-tog str-shuf", "Qarışıq", I.shuf)}${b("str-ic str-prev", "Əvvəlki", I.prev)}${b("str-play", "Səsləndir", I.play)}${b("str-ic str-next", "Növbəti", I.next)}${b("str-ic str-tog str-rep", "Təkrar", I.rep + "<i></i>")}</div>
<div class="str-mb">${b("str-ic str-max", "Pleyeri böyüt", I.max)}${b("str-ic str-close", "Pleyeri bağla", I.x)}</div>
<div class="str-vol">${b("str-ic str-mute", "Səssiz", I.vol)}<input type="range" class="str-volr" min="0" max="100" aria-label="Musiqinin səsi"></div>
</div>
<div class="str-scroll">
<div class="str-cats" role="group" aria-label="Kateqoriya">${CATS.map(c => `<button type="button" class="str-cat" data-c="${c.id}">${c.name}</button>`).join("")}</div>
<div class="str-body-list"></div>
<button type="button" class="str-ui">${I.tap}<span>Düymə səsləri</span><span class="str-sw" aria-hidden="true"></span></button>
</div>`;
    D.body.appendChild(panel);
    panel.addEventListener("click", safe(e => {
      const t = e.target.closest("button"); if (!t) return;
      const is = c => t.classList.contains(c);
      if (is("str-ui")) { ls.set(SK, ls.get(SK) === "1" ? "0" : "1"); tick(); return sync(); }
      tick();
      if (is("str-close")) return close();
      if (is("str-min")) { shrink(); return q(".str-max").focus(); }
      if (is("str-max")) { expand(); return q(".str-min").focus(); }
      if (is("str-play")) return toggle();
      if (is("str-prev")) return audio && !cur.amb && audio.currentTime > 3 ? void (audio.currentTime = 0) : step(-1);
      if (is("str-next")) return step(1);
      if (is("str-mute")) return setMute(!muted);
      if (is("str-shuf")) shuffle = !shuffle;
      else if (is("str-rep")) repeat = { all: "one", one: "off", off: "all" }[repeat];
      else if (is("str-cat")) { view = t.dataset.c; return renderList(); }
      else if (t.dataset.t) return playTrack(cat(view).tracks.find(x => x.id === t.dataset.t), view);
      else if (t.dataset.rm) { removeFile(view, t.dataset.rm); const f = q(".str-file input"); return f && f.focus(); }
      sync();
    }));
    panel.addEventListener("input", safe(e => {
      if (e.target.classList.contains("str-volr")) setVol(e.target.value / 100);
      else if (e.target.classList.contains("str-seek") && audio && isFinite(audio.duration)) { audio.currentTime = e.target.value / 1000 * audio.duration; progress(); }
    }));
    panel.addEventListener("change", safe(e => { if (e.target.type === "file") { addFiles(e.target.files, view); const f = q(".str-file input"); f && f.focus(); } }));
    panel.addEventListener("keydown", safe(e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }));
    D.addEventListener("pointerdown", outside, true);
    radios.forEach(r => r.setAttribute("aria-expanded", "true"));
    renderList(); sync();
    q(".str-play").focus({ preventScroll: true });
  });

  // ───────── Qoşulma ─────────
  let linked = false;
  const link = safe(() => {
    if (linked || !A()) return; linked = true;
    vol = A().state().vol;
    // Topbar-dakı "Fon musiqisi" pəncərəsindən idarə ediləndə radio uyğunlaşır; fayl dayanır
    A().on(st => {
      if (st.playing) {
        if (audio && !audio.paused) audio.pause();
        const list = [...cat("office").tracks, ...cat("relax").tracks];
        const id = st.style !== "none" ? st.style : Object.keys(st.nat).find(k => st.nat[k] > 0);
        const t = list.find(x => x.id === id);
        if (t && t !== cur) { cur = t; curCat = cat("office").tracks.includes(t) ? "office" : "relax"; }
        vol = st.vol;
      }
      sync();
    });
  });
  // Otaqdan çıxanda (tema dəyişdi və ya hesabdan çıxıldı) radionun pəncərəsi qalmasın, fayl dayansın
  const leave = () => { if (audio) audio.pause(); close(false); sync(); };
  let theme0 = H.dataset.theme;
  new MutationObserver(safe(() => { const t = H.dataset.theme; if (theme0 === "scrolltide" && t !== "scrolltide") leave(); theme0 = t; })).observe(H, { attributes: true, attributeFilter: ["data-theme"] });
  let watched = false;
  const watchApp = safe(() => {
    const app = D.getElementById("app"); if (!app || watched) return; watched = true;
    new MutationObserver(safe(() => { if (app.classList.contains("hidden")) leave(); })).observe(app, { attributes: true, attributeFilter: ["class"] });
  });

  const mount = safe(el => {
    if (!el) return null;
    css(); link(); watchApp();
    let r = el.querySelector(":scope > .str-radio");
    if (!r) {
      r = D.createElement("button"); r.type = "button"; r.className = "str-radio";
      r.setAttribute("aria-haspopup", "dialog"); r.setAttribute("aria-expanded", String(!!panel));
      r.innerHTML = radioSVG("str" + (++uid));
      r.addEventListener("click", safe(() => { tick(); link(); open(r); }));
      el.appendChild(r); radios.push(r);
    }
    sync();
    return r;
  });
  if (D.readyState === "complete") link(); else { D.addEventListener("DOMContentLoaded", link); W.addEventListener("load", link); }

  W.STRadio = { mount, open: () => open(), close: () => close(), state: () => ({ playing: isOn(), track: cur && cur.id, name: cur && cur.name, category: curCat, shuffle, repeat, vol, muted, mini, open: !!panel }) };
})();
