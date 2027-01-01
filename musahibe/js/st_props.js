/* ScrollTide — canlı otaq detalları (window.STProps). Müstəqil modul: öz CSS-ini yeridir,
   yalnız bəzəkdir (klik tutmur), yalnız transform/opacity animasiya edir, görünməyəndə dayanır.

   STProps.mount(roomEl, opts) -> { els, setTime(date|null), destroy() }
     opts.layer   "back" | "desk" | "front"  (verilməsə hər üçü)
     opts.only    ["window","clock",...]     yalnız seçilmiş əşyalar
     opts.logo    çərçivədəki loqo yolu (standart "logo.png")
     opts.now     () => Date                 (sınaq üçün saat; standart: Bakı saatı)
   Gün çıxışı/batışı STWeather-dən gəlirsə səma ona görə, yoxdursa saata görə seçilir.
   Konteyner: roomEl içində [data-st-layer="back|desk|front"] varsa ora, yoxdursa modul öz qatını yaradır.
   Yerləşməni dəyişmək üçün: .stp-window{left:..;top:..;width:..} (standart qaydalar :where ilə, specificity 0).
*/
"use strict";
(() => {
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const LAYERS = { back: ["window", "poster", "clock", "frame", "plant"], desk: ["lamp", "tea"], front: ["dust"] };
  const Z = { back: 1, desk: 3, front: 5 };
  let uid = 0;

  const CSS = `
.stp-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.stpx{position:absolute;pointer-events:none;user-select:none}
.stpx svg{display:block;width:100%;height:100%;overflow:visible}
:where(.stp-window){left:6%;top:9%;width:30%;aspect-ratio:4/3}
:where(.stp-poster){left:41%;top:11%;width:12%;aspect-ratio:5/7}
:where(.stp-clock){left:58%;top:8%;width:9%;aspect-ratio:1}
:where(.stp-frame){left:57%;top:31%;width:12%;aspect-ratio:5/6}
:where(.stp-plant){right:3%;bottom:6%;width:15%;aspect-ratio:3/4}
:where(.stp-lamp){left:62%;bottom:20%;width:13%;aspect-ratio:1}
:where(.stp-tea){left:45%;bottom:17%;width:6.5%;aspect-ratio:2/3}
:where(.stp-dust){left:40%;top:30%;width:42%;height:55%}
:where(.stp-window,.stp-poster,.stp-clock,.stp-frame){filter:drop-shadow(0 6px 10px rgba(60,35,15,.22))}
@media (max-width:640px){
 :where(.stp-window){left:4%;width:52%}
 :where(.stp-poster){display:none}
 :where(.stp-clock){left:auto;right:8%;width:17%}
 :where(.stp-frame){left:auto;right:7%;top:24%;width:19%}
 :where(.stp-plant){right:1%;width:24%}
 :where(.stp-lamp){left:66%;width:24%}
 :where(.stp-tea){left:38%;width:11%}
}
.stp-sky{opacity:0;transition:opacity 2s}
.stp-window[data-phase=morning] .stp-sky.morning,.stp-window[data-phase=day] .stp-sky.day,
.stp-window[data-phase=evening] .stp-sky.evening,.stp-window[data-phase=night] .stp-sky.night{opacity:1}
.stp-night,.stp-orb{transition:opacity 2s}
.stp-night{opacity:0}
[data-phase=night] .stp-night{opacity:1}
[data-phase=evening] .stp-night.stp-lights{opacity:.75}
.stp-day-only{opacity:1;transition:opacity 2s}
[data-phase=night] .stp-day-only{opacity:0}
.stp-cloud{animation:stp-drift 60s linear infinite}
.stp-cloud+.stp-cloud{animation-duration:90s;animation-delay:-50s}
@keyframes stp-drift{from{transform:translateX(-90px)}to{transform:translateX(420px)}}
.stp-tw{animation:stp-twinkle 3s ease-in-out infinite}
@keyframes stp-twinkle{50%{opacity:.2}}
.stp-leaf{transform-box:view-box;transform-origin:75px 140px;animation:stp-sway 6s ease-in-out infinite alternate}
@keyframes stp-sway{from{transform:rotate(-1.6deg)}to{transform:rotate(2.2deg)}}
.stp-steam{opacity:0;transform-box:fill-box;transform-origin:50% 100%;animation:stp-steam 4.2s ease-out infinite}
@keyframes stp-steam{0%{opacity:0;transform:translateY(8px) scaleX(.7)}35%{opacity:.75}100%{opacity:0;transform:translate(5px,-16px) scaleX(1.5)}}
.stp-beam{position:absolute;left:-115%;top:-37%;width:262%;height:210%;mix-blend-mode:screen;opacity:var(--stp-glow,.5);transition:opacity 2s}
.stp-lamp>svg{position:relative}
.stp-beam svg{animation:stp-breathe 7s ease-in-out infinite}
@keyframes stp-breathe{50%{opacity:.86}}
.stp-mote{position:absolute;border-radius:50%;background:#FFE9BE;opacity:0;animation:stp-float linear infinite;box-shadow:0 0 4px 1px rgba(255,224,165,.7)}
@keyframes stp-float{0%{opacity:0;transform:translate(0,0)}25%{opacity:.8}70%{opacity:.45}100%{opacity:0;transform:translate(var(--dx),var(--dy))}}
.stp-paused,.stp-paused *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){
 .stpx *,.stpx{animation:none!important;transition:none!important}
 .stp-steam{opacity:.45}.stp-mote{display:none}
}`;

  function style() {
    if (document.getElementById("stp-css")) return;
    const s = document.createElement("style"); s.id = "stp-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  const phaseOf = h => h >= 6 && h < 11 ? "morning" : h >= 11 && h < 17 ? "day" : h >= 17 && h < 21 ? "evening" : "night";

  // cihazın saat qurşağından asılı olmayaraq Bakı divar saatı
  const bakuNow = () => { const d = new Date(); try { return new Date(d.toLocaleString("en-US", { timeZone: "Asia/Baku" })); } catch (e) { return d; } };
  // real gün çıxışı/batışı varsa faza ona bağlanır
  const sunNow = () => { try { return (window.STWeather && window.STWeather.sun()) || null; } catch (e) { return null; } };
  const sunPhase = (h, s) => h >= s.rise - .5 && h < s.rise + 2.5 ? "morning" : h >= s.rise + 2.5 && h < s.set - 1 ? "day" : h >= s.set - 1 && h < s.set + .6 ? "evening" : "night";

  // sabit "təsadüfi" ardıcıllıq — hər açılışda eyni şəhər
  const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const BUILD = {
    window(id) {
      const r = rnd(7);
      const skies = { morning: ["#8FBBDD", "#F7D9C0", "#FFE9C4"], day: ["#4F9BD6", "#9CCBEA", "#E2F1F6"], evening: ["#34406E", "#C4647A", "#FFA45C"], night: ["#0B1230", "#17224A", "#33406A"] };
      const defs = Object.entries(skies).map(([k, c]) => `<linearGradient id="${id}${k}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`).join("");
      let stars = "", lights = "", city = "", back = "";
      for (let i = 0; i < 22; i++) stars += `<circle class="stp-tw" style="animation-delay:-${(r() * 3).toFixed(1)}s" cx="${18 + r() * 284 | 0}" cy="${16 + r() * 90 | 0}" r="${(.5 + r()).toFixed(1)}" fill="#fff"/>`;
      for (let x = 14; x < 306;) { const w = 14 + r() * 18 | 0, h = 14 + r() * 26 | 0; back += `M${x} 190V${180 - h}h${w}V190z`; x += w; }
      for (let x = 14; x < 306;) {
        const w = Math.min(16 + r() * 16 | 0, 306 - x), h = x > 68 && x < 172 ? 8 + r() * 8 | 0 : 12 + r() * 24 | 0; city += `M${x} 196V${190 - h}h${w}V196z`;
        for (let yy = 194 - h; yy < 184; yy += 7) for (let xx = x + 3; xx < x + w - 3; xx += 6) if (r() < .28) lights += `M${xx} ${yy}h2.6v3h-2.6z`;
        x += w + 1;
      }
      // Alov qüllələri, Qız qalası, teleqüllə
      const flames = "M88 180C74 150 82 110 108 86C103 110 118 138 112 180zM118 180C109 132 116 84 138 54C150 92 150 140 143 180zM149 180C144 150 150 120 176 96C167 120 180 152 169 180z";
      const tower = "M262 180L266 72L268 72L272 180zM260 112h14v7h-14zM263 100h8v6h-8zM266.5 46h1v28h-1z";
      const maiden = "M196 184V132q0-4 5-4h20q4 0 4 4v4h7v48zM196 128v-4h5v3h4v-3h5v3h4v-3h5v3h4v-3h2v6z";
      return `<svg viewBox="0 0 320 240" aria-hidden="true"><defs>${defs}<clipPath id="${id}c"><rect x="14" y="12" width="292" height="208"/></clipPath></defs>
<rect x="2" y="0" width="316" height="232" rx="8" fill="#F4E6CF"/>
<g clip-path="url(#${id}c)">
${Object.keys(skies).map(k => `<rect class="stp-sky ${k}" x="14" y="12" width="292" height="208" fill="url(#${id}${k})"/>`).join("")}
<g class="stp-night">${stars}</g>
<g class="stp-orb-pos"><circle class="stp-halo" r="26" fill="#FFE7A8" opacity=".25"/><circle class="stp-orb" r="13" fill="#FFF1BE"/><circle class="stp-night" cx="6" cy="-4" r="11.5" fill="#17224A"/></g>
<g class="stp-day-only" fill="#fff" opacity=".8">
<g class="stp-cloud"><path d="M20 58q4-14 20-11q8-14 26-6q16-2 16 17z" opacity=".75"/></g>
<g class="stp-cloud"><path d="M0 100q3-9 14-7q8-10 20-2q11 0 11 9z" opacity=".55"/></g></g>
<path d="${back}" fill="#8792B4" opacity=".55"/>
<g fill="#4A5580"><path d="${flames}"/><path d="${tower}"/></g>
<path class="stp-day-only" d="M96 170C90 145 95 118 105 100M125 170C118 130 122 98 135 72M155 170C153 148 157 128 170 110" fill="none" stroke="#BFE0F5" stroke-width="3" opacity=".55" stroke-linecap="round"/>
<g class="stp-night stp-lights" fill="#FF8A2A"><path d="${flames}" opacity=".6"/><circle class="stp-tw" cx="267" cy="46" r="2.4" fill="#FF4D3A"/></g>
<path d="${maiden}" fill="#7A6A63"/><path d="M205 140v36M213 140v36" stroke="#000" opacity=".12" stroke-width="3"/>
<path d="${city}" fill="#2C3659"/>
<path class="stp-night stp-lights" d="${lights}" fill="#FFD27A"/>
<rect x="14" y="194" width="292" height="28" fill="#27547F"/>
<path d="M30 201h34M88 210h50M170 203h28M226 212h46M262 200h22M46 215h20" stroke="#fff" stroke-width="1.5" opacity=".28" stroke-linecap="round"/>
<path class="stp-night stp-lights" d="M118 198h8M122 205h5M266 198h4M210 199h12" stroke="#FFB45A" stroke-width="2" stroke-linecap="round"/>
<path d="M14 12H120L40 220H14z" fill="#fff" opacity=".07"/>
</g>
<g fill="none" stroke="#FFF8ED" stroke-width="7"><rect x="14" y="12" width="292" height="208"/><path d="M160 12V220M14 70H306" stroke-width="4"/></g>
<path d="M14 12h292v208H14z" fill="none" stroke="#C9AE87" stroke-width="1"/>
<rect x="-6" y="222" width="332" height="13" rx="4" fill="#FFF8ED"/><rect x="-2" y="234" width="324" height="5" rx="2" fill="#D9BF98"/></svg>`;
    },
    clock() {
      let t = "";
      for (let i = 0; i < 60; i++) t += `<path d="M50 13v${i % 5 ? 2 : 6}" stroke="#1C2841" stroke-width="${i % 5 ? .7 : 2}" transform="rotate(${i * 6} 50 50)"/>`;
      return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#1C2841"/><circle cx="50" cy="50" r="44" fill="#E35205"/><circle cx="50" cy="50" r="40.5" fill="#FFF8ED"/>${t}
<text x="50" y="69" text-anchor="middle" font-size="6.5" letter-spacing="1.5" fill="#C94600" font-family="system-ui,sans-serif" font-weight="700">BAKI</text>
<g class="stp-h"><path d="M50 56V29" stroke="#1C2841" stroke-width="4.5" stroke-linecap="round"/></g>
<g class="stp-m"><path d="M50 58V18" stroke="#1C2841" stroke-width="2.8" stroke-linecap="round"/></g>
<g class="stp-s"><path d="M50 62V16" stroke="#E35205" stroke-width="1.2"/></g>
<circle cx="50" cy="50" r="3.4" fill="#E35205" stroke="#1C2841"/><path d="M16 38A36 36 0 0 1 46 11" fill="none" stroke="#fff" stroke-width="4" opacity=".6" stroke-linecap="round"/></svg>`;
    },
    poster() {
      return `<svg viewBox="0 0 100 140" aria-hidden="true" style="overflow:hidden;border-radius:3px"><rect width="100" height="140" fill="#1C2841"/><svg x="5" y="5" width="90" height="130" viewBox="5 5 90 130" style="overflow:hidden"><rect x="5" y="5" width="90" height="130" fill="#E35205"/>
<g fill="#FFF8ED" opacity=".13">${[...Array(12)].map((_, i) => `<path d="M50 66L40-40h20z" transform="rotate(${i * 30} 50 66)"/>`).join("")}</g></svg>
<g font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle" fill="#FFF8ED"><text x="50" y="27" font-size="15" textLength="72" lengthAdjust="spacingAndGlyphs">POPEYES</text><text x="50" y="112" font-size="11" textLength="80" lengthAdjust="spacingAndGlyphs">KOMANDAYA</text><text x="50" y="126" font-size="11" fill="#1C2841">XOŞ GƏLDİN</text></g>
<circle cx="50" cy="65" r="29" fill="#FFF8ED"/>
<g fill="#E8A23A" stroke="#A85F14" stroke-width="1.2"><circle cx="39" cy="57" r="8"/><circle cx="61" cy="57" r="8"/><circle cx="50" cy="51" r="10"/></g>
<path d="M31 59h38l-6 28H37z" fill="#fff" stroke="#1C2841" stroke-width="1.6" stroke-linejoin="round"/><path d="M37 60l3 26h5l-1.5-26zM56.5 60l-1.5 26h5l3-26z" fill="#E35205"/></svg>`;
    },
    frame(id, o) {
      return `<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M50 1L34 13M50 1L66 13" stroke="#6B5236" stroke-width="1"/><circle cx="50" cy="2" r="2" fill="#6B5236"/>
<rect x="2" y="12" width="96" height="106" rx="3" fill="#8A5A32"/><rect x="6" y="16" width="88" height="98" fill="none" stroke="#D9A55F" stroke-width="2"/><rect x="10" y="20" width="80" height="90" fill="#FFF8ED"/>
<rect x="24" y="28" width="52" height="56" fill="#F6EBDA" stroke="#D9BF98" stroke-dasharray="3 2.5"/>
<image href="${o.logo}" x="31" y="37" width="38" height="38" opacity=".9"/>
<rect x="17" y="90" width="66" height="14" rx="2" fill="#1C2841"/><text x="50" y="99.5" text-anchor="middle" font-size="7.6" font-weight="700" font-family="system-ui,sans-serif" fill="#FFE2CF">AYIN İŞÇİSİ</text>
<path d="M10 20h34L14 110h-4z" fill="#fff" opacity=".18"/></svg>`;
    },
    plant() {
      const leaf = (x, y, a, s, c, d) => `<g class="stp-leaf" style="animation-delay:-${d}s;animation-duration:${5 + d % 3}s"><path d="M75 142Q${(75 + x) / 2} ${y + 20} ${x} ${y}" fill="none" stroke="#3E6B45" stroke-width="2"/><g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 8C-20-2-22-30 0-48C22-30 20-2 0 8z" fill="${c}"/><path d="M0 6V-40M0-8l-10-9M0-8l10-9M0-22l-8-8M0-22l8-8" fill="none" stroke="#fff" stroke-width=".9" opacity=".35"/></g></g>`;
      return `<svg viewBox="0 0 150 200" aria-hidden="true"><ellipse cx="75" cy="194" rx="46" ry="6" fill="#3a2410" opacity=".22"/>
${leaf(70, 46, -6, 1.15, "#3F7A4A", 1)}${leaf(36, 78, -48, 1, "#4F8F55", 2.4)}${leaf(114, 72, 46, 1.05, "#356B42", 3.6)}${leaf(28, 118, -78, .85, "#356B42", .5)}${leaf(122, 114, 76, .9, "#4F8F55", 4.3)}${leaf(92, 92, 22, .95, "#5C9E5E", 5.1)}${leaf(56, 108, -30, .9, "#438250", 3)}
<path d="M46 140h58l-9 52q-1 4-6 4H61q-5 0-6-4z" fill="#1C2841"/><path d="M49 156h52l-1.5 9h-49z" fill="#E35205"/><path d="M54 146l7 46" stroke="#fff" stroke-width="3" opacity=".12" stroke-linecap="round"/><rect x="42" y="136" width="66" height="9" rx="3" fill="#24335A"/></svg>`;
    },
    tea(id) {
      const glass = "M25 56C22 66 34 72 34 82S22 94 26 108q2 6 8 6h16q6 0 8-6c4-14-8-16-8-26s12-16 9-26z";
      return `<svg viewBox="0 0 84 126" aria-hidden="true"><defs><linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#8E2F0C"/><stop offset=".45" stop-color="#D2621B"/><stop offset="1" stop-color="#9C3A0E"/></linearGradient><clipPath id="${id}g"><path d="${glass}"/></clipPath></defs>
<g fill="none" stroke="#FFF6E8" stroke-width="3" stroke-linecap="round"><path class="stp-steam" d="M34 46c-7-8 7-13 0-23"/><path class="stp-steam" style="animation-delay:-1.4s" d="M45 44c7-9-6-14 1-26"/><path class="stp-steam" style="animation-delay:-2.8s" d="M52 46c-5-7 6-11 1-19"/></g>
<ellipse cx="42" cy="118" rx="42" ry="6" fill="#3a2410" opacity=".2"/><ellipse cx="42" cy="113" rx="38" ry="8" fill="#FFF8ED"/><ellipse cx="42" cy="112" rx="28" ry="5" fill="none" stroke="#E35205" stroke-width="1.6"/>
<path d="${glass}" fill="#fff" opacity=".35"/><rect x="18" y="63" width="48" height="52" fill="url(#${id}t)" clip-path="url(#${id}g)"/>
<path d="${glass}" fill="none" stroke="#fff" stroke-width="1.6" opacity=".85"/><ellipse cx="42" cy="56" rx="17" ry="3.4" fill="none" stroke="#E2B04A" stroke-width="1.8"/>
<path d="M30 61c-1 8 9 12 9 21s-9 13-8 24" fill="none" stroke="#fff" stroke-width="2.4" opacity=".55" stroke-linecap="round"/></svg>`;
    },
    lamp(id) {
      return `<div class="stp-beam"><svg viewBox="0 0 250 200" preserveAspectRatio="none"><defs><linearGradient id="${id}a" x1=".8" y1="0" x2=".3" y2="1"><stop stop-color="#FFE3A0" stop-opacity=".8"/><stop offset="1" stop-color="#FFC56A" stop-opacity="0"/></linearGradient><radialGradient id="${id}b"><stop stop-color="#FFD98A" stop-opacity=".75"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs><path d="M123 79L153 52L178 140Q102 164 26 140z" fill="url(#${id}a)"/><ellipse cx="102" cy="141" rx="88" ry="17" fill="url(#${id}b)"/></svg></div><svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="68" cy="95" rx="24" ry="4" fill="#3a2410" opacity=".22"/><path d="M48 95q0-8 20-8t20 8z" fill="#1C2841"/>
<path d="M68 89L82 52L48 20" fill="none" stroke="#24335A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="82" cy="52" r="4.5" fill="#E35205"/>
<ellipse cx="29" cy="36" rx="18" ry="7" transform="rotate(-32 29 36)" fill="#FFF0BF"/><path d="M12 45C8 24 27 9 45 13q6 3 3 12z" fill="#E35205"/><path d="M19 29q7-11 19-11" stroke="#fff" stroke-width="3" opacity=".4" fill="none" stroke-linecap="round"/><circle cx="48" cy="20" r="5" fill="#1C2841"/></svg>`;
    },
    dust() {
      const r = rnd(41); let h = "";
      for (let i = 0; i < 18; i++) {
        const s = (1.5 + r() * 2).toFixed(1), d = 9 + r() * 10;
        h += `<i class="stp-mote" style="left:${(r() * 100).toFixed(1)}%;top:${(r() * 100).toFixed(1)}%;width:${s}px;height:${s}px;--dx:${(r() * 60 - 30) | 0}px;--dy:${(r() * -60 + 14) | 0}px;animation-duration:${d.toFixed(1)}s;animation-delay:-${(r() * d).toFixed(1)}s"></i>`;
      }
      return h;
    }
  };

  function mount(roomEl, opts) {
    if (!roomEl) return null;
    style();
    const o = Object.assign({ logo: "logo.png", now: bakuNow }, opts);
    if (getComputedStyle(roomEl).position === "static") roomEl.style.position = "relative";
    const els = {}, roots = [], own = [];
    let fixed = null;

    for (const layer of (o.layer ? [o.layer] : Object.keys(LAYERS))) {
      if (!LAYERS[layer]) continue;
      let host = roomEl.querySelector(`[data-st-layer="${layer}"]`);
      if (!host) {
        host = document.createElement("div"); host.className = "stp-layer stp-layer-" + layer; host.style.zIndex = Z[layer];
        roomEl.appendChild(host); own.push(host);
      }
      for (const name of LAYERS[layer]) {
        if (o.only && !o.only.includes(name)) continue;
        const el = document.createElement("div");
        el.className = "stpx stp-" + name;
        el.innerHTML = BUILD[name]("stp" + (++uid), o);
        if (name !== "clock") el.setAttribute("aria-hidden", "true");
        else el.setAttribute("role", "img");
        host.appendChild(el); els[name] = el; roots.push(el);
      }
    }

    let timer = 0, visible = true, lastMin = -1;
    const turn = (sel, deg) => { const g = els.clock && els.clock.querySelector(sel); if (g) g.setAttribute("transform", `rotate(${deg} 50 50)`); };
    function tick() {
      const d = fixed || o.now(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
      turn(".stp-s", s * 6);
      if (h * 60 + m === lastMin) return;
      lastMin = h * 60 + m;
      turn(".stp-h", (h % 12) * 30 + m / 2); turn(".stp-m", m * 6);
      if (els.clock) els.clock.setAttribute("aria-label", `Saat ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
      const hf = h + m / 60, sun = sunNow(), phase = sun ? sunPhase(hf, sun) : phaseOf(h);
      if (els.window) {
        els.window.dataset.phase = phase;
        // günəş 6–21, ay 21–6: sol üfüqdən sağa qövs
        const rise = sun ? sun.rise - .5 : 6, set = sun ? sun.set + .6 : 21;
        const p = phase === "night" ? ((hf - set + 24) % 24) / (24 - set + rise) : (hf - rise) / (set - rise);
        els.window.querySelector(".stp-orb-pos").setAttribute("transform", `translate(${(36 + 248 * p).toFixed(1)} ${(phase === "night" ? 58 - Math.sin(p * Math.PI) * 24 : 130 - Math.sin(p * Math.PI) * 98).toFixed(1)})`);
      }
      const glow = { morning: .3, day: .22, evening: .65, night: .9 }[phase];
      if (els.lamp) els.lamp.style.setProperty("--stp-glow", glow);
      if (els.dust) els.dust.style.opacity = Math.min(1, glow + .35);
    }
    function run() {
      clearTimeout(timer);
      const on = visible && !document.hidden;
      roots.forEach(el => el.classList.toggle("stp-paused", !on));
      if (!on) return;
      if (els.clock) els.clock.querySelector(".stp-s").style.display = RM.matches ? "none" : "";
      tick();
      (function loop() { timer = setTimeout(() => { if (!roomEl.isConnected) return destroy(); tick(); loop(); }, RM.matches ? 15000 : 1000 - Date.now() % 1000); })();
    }
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; run(); }) : null;
    if (io) io.observe(roomEl);
    document.addEventListener("visibilitychange", run);
    if (RM.addEventListener) RM.addEventListener("change", run);
    const resky = () => { lastMin = -1; if (visible && !document.hidden) tick(); };
    roomEl.addEventListener("st-weather", resky);
    run();

    function destroy() {
      clearTimeout(timer);
      roomEl.removeEventListener("st-weather", resky);
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", run);
      if (RM.removeEventListener) RM.removeEventListener("change", run);
      roots.forEach(el => el.remove()); own.forEach(el => el.remove());
    }
    return { els, destroy, setTime(d) { fixed = d || null; lastMin = -1; run(); } };
  }

  window.STProps = { mount };
})();
