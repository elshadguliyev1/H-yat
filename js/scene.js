// ---------- visual depth: the living hero landscape, the ageing avatar, lamp-lit event scenes, the memory collage ----------
// Pure drawing: every variation comes from a hash of the life id, the day or the event id (never from R(), so the game's
// seeded randomness is untouched). Results are cached by key; each SVG stays small.
"use strict";

const scH = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const scCache = new Map();
const scMemo = (k, f) => { if (scCache.has(k)) return scCache.get(k); const v = f(); if (scCache.size > 80) scCache.clear(); scCache.set(k, v); return v; };
const SC = { ink: "#140e0a", deep: "#241912", wood: "#4a3424", bronze: "#b98a57", amber: "#e9a04b", gold: "#f3c770", ember: "#d9653b", ivory: "#f3e9da", smoke: "#5a4a3e", cold: "#7fa6d6", rose: "#d98a9a", leaf: "#5d7a45" };

// ================= 1. the hero landscape =================
const SEASON_OF = m => m === 12 || m <= 2 ? "qış" : m <= 5 ? "yaz" : m <= 8 ? "yay" : "payız";
const TOD_OF = h => h < 6 || h >= 21 ? "gecə" : h < 9 ? "səhər" : h < 18 ? "gündüz" : "axşam";
// what each town looks like: sea / river, mountain height (0–3), forest, and its landmark
const CITY_SC = {
  "Bakı": { sea: 1, mtn: 0, lm: "baku" }, "Sumqayıt": { sea: 1, mtn: 0, lm: "industry" }, "Gəncə": { mtn: 1, lm: "ganja" },
  "Mingəçevir": { river: 1, mtn: 1, lm: "dam" }, "Naxçıvan": { mtn: 2, arid: 1, lm: "tomb" }, "Lənkəran": { sea: 1, mtn: 1, lm: "tea" },
  "Şəki": { mtn: 2, forest: 1, lm: "palace" }, "Quba": { mtn: 2, lm: "orchard" }, "Şamaxı": { mtn: 1, lm: "vine" },
  "Qəbələ": { mtn: 3, forest: 1, lm: "cable" }, "İsmayıllı": { mtn: 2, forest: 1, lm: "falls" }, "Xaçmaz": { sea: 1, forest: 1, mtn: 1, lm: "orchard" },
  "Lerik": { mtn: 3, lm: "village" }, "_abroad": { river: 1, mtn: 0, lm: "abroad" }, "_prison": { mtn: 1, lm: "prison" }
};
const SC_SKY = { // top, horizon, sun colour (muted so ivory text stays readable)
  "səhər": ["#3c4660", "#c98d6a", "#f6c890"], "gündüz": ["#4d6a86", "#b9a98e", "#fff0c8"], "axşam": ["#3a2a44", "#d0784a", "#ffb35c"], "gecə": ["#0c1020", "#2a2740", "#f1e7c8"]
};
const SC_TINT = { baby: ["#ffe2b0", .12], kid: ["#ffd9a0", .1], teen: ["#a8c4ff", .06], young: ["#ffb060", .05], adult: ["#e9a04b", .1], old: ["#7a5230", .26] };
// weather of this quarter: depends on the season, the town and the day (deterministic)
function sceneWeather(season, city, day, id) {
  const h = scH(id + "|" + day) % 100, c = CITY_SC[city] || {};
  const wet = c.sea || city === "Lənkəran" ? 12 : c.arid ? -15 : 0, foggy = (c.mtn || 0) * 6;
  if (season === "qış") return h < 32 ? "qar" : h < 44 + foggy ? "duman" : h < 54 + wet ? "yağış" : "aydın";
  if (season === "yaz") return h < 26 + wet ? "yağış" : h < 34 + foggy ? "duman" : "aydın";
  if (season === "payız") return h < 30 + wet ? "yağış" : h < 46 + foggy ? "duman" : "aydın";
  return h < 8 + wet / 2 ? "yağış" : "aydın";
}
// a mountain ridge from a seed (no randomness: a sine sum)
function scRidge(y0, amp, seed, col, n = 9) {
  let d = `M0 ${y0}`;
  for (let i = 0; i <= n; i++) { const x = i * 360 / n, k = scH(seed + i) % 100 / 100; d += `L${x.toFixed(0)} ${(y0 - amp * (.35 + .65 * k) * (i % 2 ? 1 : .55)).toFixed(0)}`; }
  return `<path d="${d}L360 ${y0}V220H0z" fill="${col}"/>`;
}
const scCaps = (y0, amp, seed, n = 9) => Array.from({ length: n + 1 }, (_, i) => i).filter(i => i % 2).map(i => { const x = i * 360 / n, y = y0 - amp * (.35 + .65 * (scH(seed + i) % 100 / 100)); return `<path d="M${(x - 9).toFixed(0)} ${(y + 8).toFixed(0)}L${x.toFixed(0)} ${y.toFixed(0)}L${(x + 9).toFixed(0)} ${(y + 8).toFixed(0)}l-4 -2-5 3-4-3z" fill="#e9e3da" opacity=".8"/>`; }).join("");
// a tree in its season
function scTree(x, y, s, season, kind = 0) {
  const crown = { yaz: ["#c98f9a", "#e7c1c6"], yay: ["#3f5a30", "#56763e"], "payız": ["#a85a2a", "#d08a38"], "qış": null }[season];
  const t = `<rect x="-2" y="-16" width="4" height="16" fill="#2a1d15"/>`;
  if (!crown) return `<g transform="translate(${x} ${y}) scale(${s})">${t}<path d="M0-14l-8-12M0-18l7-11M-5-22l-4-3M4-24l5-3" stroke="#2a1d15" stroke-width="1.6" fill="none"/><path d="M-9-27h5M3-30h6" stroke="#eee" stroke-width="1.4" opacity=".7"/></g>`;
  if (kind) return `<g transform="translate(${x} ${y}) scale(${s})">${t}<path d="M0-48L-9-12h18z" fill="${crown[0]}"/></g>`; // cypress / poplar
  return `<g transform="translate(${x} ${y}) scale(${s})">${t}<circle cy="-22" r="11" fill="${crown[0]}"/><circle cx="-6" cy="-17" r="7" fill="${crown[1]}" opacity=".85"/><circle cx="6" cy="-26" r="6" fill="${crown[1]}" opacity=".7"/></g>`;
}
const winLights = (x, y, w, h, night, seed) => night ? Array.from({ length: Math.floor(w / 7) * Math.floor(h / 9) }, (_, i) => { const c = i % Math.floor(w / 7), r = Math.floor(i / Math.floor(w / 7)); return scH(seed + i) % 3 ? "" : `<rect x="${x + 2 + c * 7}" y="${y + 3 + r * 9}" width="3" height="4" fill="#ffd27a" opacity=".85"/>`; }).join("") : "";
// landmarks, drawn on the ground line (y≈160) in a dark silhouette with lit details at night
function scLandmark(lm, night, season, col) {
  const lit = night ? "#ffcf7a" : "#d8b27a";
  switch (lm) {
    case "baku": return `<path d="M60 160v-46a10 10 0 0 1 20 0v46z" fill="${col}"/><path d="M58 116h24" stroke="${lit}" stroke-width="1" opacity=".5"/>` +
      `<path d="M240 160c-2-40 6-72 18-92 6 26 8 60 4 92z" fill="${col}"/><path d="M262 160c-2-34 6-60 16-78 6 22 7 52 3 78z" fill="${col}"/><path d="M283 160c-2-28 4-50 13-64 5 18 6 44 2 64z" fill="${col}"/>` +
      (night ? `<path d="M244 150c0-30 6-56 14-76M266 150c0-26 5-46 12-62M287 152c0-22 4-38 9-50" stroke="#ff9a3c" stroke-width="2.4" fill="none" opacity=".75"/>` : "") +
      `<rect x="100" y="136" width="30" height="24" fill="${col}"/><rect x="134" y="128" width="22" height="32" fill="${col}"/><rect x="160" y="140" width="40" height="20" fill="${col}"/>${winLights(100, 136, 30, 24, night, "b1")}${winLights(134, 128, 22, 32, night, "b2")}${winLights(160, 140, 40, 20, night, "b3")}`;
    case "industry": return `<rect x="70" y="120" width="8" height="40" fill="${col}"/><rect x="90" y="108" width="8" height="52" fill="${col}"/><rect x="60" y="138" width="80" height="22" fill="${col}"/><g fill="#9a8a7a" opacity=".35"><circle cx="76" cy="112" r="7"/><circle cx="84" cy="100" r="9"/><circle cx="96" cy="96" r="8"/><circle cx="106" cy="84" r="10"/></g>${winLights(60, 140, 80, 18, night, "in")}<rect x="200" y="132" width="60" height="28" fill="${col}"/>${winLights(200, 132, 60, 28, night, "in2")}`;
    case "ganja": return `<path d="M150 160v-22a24 24 0 0 1 48 0v22z" fill="${col}"/><rect x="138" y="96" width="6" height="64" fill="${col}"/><rect x="204" y="96" width="6" height="64" fill="${col}"/><path d="M138 96l3-10 3 10zM204 96l3-10 3 10z" fill="${col}"/><circle cx="174" cy="113" r="3" fill="${lit}" opacity=".6"/>${scTree(70, 160, 1.6, season)}${scTree(270, 160, 1.4, season)}`;
    case "dam": return `<path d="M40 150h280v10H40z" fill="${col}"/><path d="M60 150v-16h240v16" fill="none" stroke="${col}" stroke-width="5"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${70 + i * 30}" y="134" width="4" height="16" fill="${col}"/>`).join("")}${night ? `<path d="M60 134h240" stroke="#ffcf7a" stroke-width="1" stroke-dasharray="2 10"/>` : ""}`;
    case "tomb": return `<path d="M170 160V96l12-12 12 12v64z" fill="${col}"/><path d="M174 150v-44M182 150v-50M190 150v-44" stroke="${lit}" stroke-width=".8" opacity=".35"/><path d="M168 96l14-18 14 18z" fill="${col}"/><rect x="60" y="148" width="50" height="12" fill="${col}"/><rect x="240" y="146" width="60" height="14" fill="${col}"/>`;
    case "tea": return `${[0, 1, 2, 3].map(i => `<path d="M0 ${160 - i * 9}q90 -${8 + i * 3} 180 -${4 + i * 2}" stroke="#3f5a30" stroke-width="5" fill="none" opacity="${.9 - i * .15}"/>`).join("")}<rect x="292" y="112" width="8" height="40" fill="${col}"/><path d="M290 112h12l-6-8z" fill="${col}"/>${night ? `<path d="M296 108L360 96v24z" fill="#ffd98a" opacity=".2"/>` : ""}`;
    case "palace": return `<rect x="130" y="124" width="90" height="36" fill="${col}"/><path d="M126 124h98l-6-8h-86z" fill="${col}"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${138 + i * 16} 152v-16a5 5 0 0 1 10 0v16z" fill="${night ? "#d9783a" : "#8a5a3a"}" opacity=".8"/>`).join("")}${scTree(100, 160, 1.4, season, 1)}${scTree(250, 160, 1.3, season, 1)}`;
    case "orchard": return Array.from({ length: 6 }, (_, i) => scTree(30 + i * 58, 162 - (i % 2) * 4, 1, season) + (season === "yay" || season === "payız" ? `<circle cx="${27 + i * 58}" cy="${142 - (i % 2) * 4}" r="1.6" fill="#d9453b"/><circle cx="${34 + i * 58}" cy="${138 - (i % 2) * 4}" r="1.6" fill="#d9453b"/>` : "")).join("");
    case "vine": return `${Array.from({ length: 5 }, (_, r) => `<path d="M0 ${156 - r * 7}q180 -${10 + r * 2} 360 0" stroke="${season === "qış" ? "#4a3a2e" : season === "payız" ? "#9a5a2a" : "#3f5a30"}" stroke-width="2.4" stroke-dasharray="3 5" fill="none"/>`).join("")}<path d="M250 132a16 16 0 0 1 32 0z" fill="#c9c0b4" opacity=".85"/><rect x="250" y="132" width="32" height="14" fill="${col}"/>`;
    case "cable": return `<path d="M0 70L360 132" stroke="#1d1611" stroke-width="1"/><g transform="translate(150 96)"><path d="M0 0v6" stroke="#1d1611"/><rect x="-7" y="6" width="14" height="10" rx="2" fill="${night ? "#d9783a" : "#c4583f"}"/></g><rect x="40" y="140" width="40" height="20" fill="${col}"/>${winLights(40, 140, 40, 20, night, "cb")}`;
    case "falls": return `<path d="M200 160V100h40v60z" fill="${col}"/><path d="M214 100c4 20 0 40 4 60h8c-4-20 0-40-2-60z" fill="#e8eef0" opacity=".75"/>${scTree(60, 160, 1.4, season, 1)}${scTree(90, 160, 1.1, season)}${scTree(290, 160, 1.3, season, 1)}`;
    case "village": return [[60, 150], [92, 140], [124, 130], [156, 142], [220, 136]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="26" height="16" fill="${col}"/><rect x="${x - 2}" y="${y - 3}" width="30" height="3" fill="#2a1d15"/>${night && i % 2 === 0 ? `<rect x="${x + 9}" y="${y + 5}" width="5" height="5" fill="#ffd27a"/>` : ""}`).join("");
    case "abroad": return `<rect x="60" y="120" width="26" height="40" fill="${col}"/><path d="M110 160v-30a14 14 0 0 1 28 0v30z" fill="${col}"/><path d="M124 116v-10" stroke="${col}" stroke-width="2"/><path d="M200 160V60l4-8 4 8v100z" fill="${col}"/><rect x="230" y="128" width="50" height="32" fill="${col}"/>${winLights(60, 120, 26, 40, night, "ab")}${winLights(230, 128, 50, 32, night, "ab2")}<path d="M0 166q90-20 180 0t180 0" stroke="${col}" stroke-width="3" fill="none"/>`;
    case "prison": return `<rect x="0" y="118" width="360" height="42" fill="#3a332e"/>${Array.from({ length: 18 }, (_, i) => `<path d="M${i * 20} 118v-6" stroke="#8a8078" stroke-width="1"/>`).join("")}<path d="M0 112h360" stroke="#8a8078" stroke-width=".8" stroke-dasharray="3 3"/><rect x="290" y="70" width="18" height="48" fill="#2a2420"/><path d="M286 70h26l-13-10z" fill="#2a2420"/>${night ? `<path d="M299 72L200 160h50z" fill="#fff6c8" opacity=".12"/>` : ""}`;
  }
  return "";
}
// the weather layer: rain / snow / fog / falling leaves and petals (animated in CSS, static with reduced motion)
function scWeather(w, season) {
  if (w === "yağış") return `<defs><pattern id="hs-rain" width="26" height="44" patternUnits="userSpaceOnUse"><path d="M5 0l-3 12M18 22l-3 12" stroke="#c9d8e8" stroke-width=".8" opacity=".32"/></pattern></defs><rect class="hs-fall" x="0" y="-44" width="360" height="264" fill="url(#hs-rain)"/><rect width="360" height="220" fill="#28323e" opacity=".22"/>`;
  if (w === "qar") return `<defs><pattern id="hs-snow" width="40" height="44" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.5" fill="#fff"/><circle cx="26" cy="20" r="1.1" fill="#fff"/><circle cx="14" cy="34" r="1.8" fill="#fff"/></pattern></defs><rect class="hs-fall slow" x="0" y="-44" width="360" height="264" fill="url(#hs-snow)" opacity=".8"/>`;
  if (w === "duman") return `<g class="hs-drift" fill="#cfc6bb"><ellipse cx="80" cy="140" rx="140" ry="16" opacity=".22"/><ellipse cx="280" cy="124" rx="150" ry="14" opacity=".18"/><ellipse cx="180" cy="164" rx="200" ry="12" opacity=".2"/></g>`;
  if (season === "payız") return `<defs><pattern id="hs-leaf" width="90" height="70" patternUnits="userSpaceOnUse"><path d="M10 10q5-5 8 0q-3 5-8 0z" fill="#d08a38"/><path d="M60 40q5-5 8 0q-3 5-8 0z" fill="#a85a2a"/></pattern></defs><rect class="hs-fall leaf" x="0" y="-70" width="360" height="290" fill="url(#hs-leaf)" opacity=".8"/>`;
  if (season === "yaz") return `<defs><pattern id="hs-pet" width="80" height="60" patternUnits="userSpaceOnUse"><ellipse cx="10" cy="10" rx="2" ry="1.2" fill="#f2c9cf"/><ellipse cx="50" cy="36" rx="2" ry="1.2" fill="#fbe3e6"/></pattern></defs><rect class="hs-fall leaf" x="0" y="-60" width="360" height="280" fill="url(#hs-pet)" opacity=".7"/>`;
  return "";
}
// opts: { city, season, tod, weather, stage, prison, abroad, hour } — anything left out comes from P and the clock
function heroScene(p = (typeof P !== "undefined" ? P : null), o = {}) {
  if (!p && !o.city) return "";
  const pr = o.prison ?? (p && typeof inPrison === "function" && p === P ? inPrison() : false);
  const city = pr ? "_prison" : (o.abroad ?? (p && p.abroad)) ? "_abroad" : (o.city || p.city);
  const m = o.month || (p && typeof Cal !== "undefined" ? Cal.toYMD(p.day).m : 6);
  const season = o.season || SEASON_OF(m);
  const tod = o.tod || TOD_OF(o.hour ?? new Date().getHours());
  const weather = o.weather || sceneWeather(season, city, p ? p.day : 0, p ? p.id : "x");
  const age = p ? p.age : 30, stage = o.stage || (typeof stageOf === "function" ? stageOf(age) : "adult");
  const key = [city, season, tod, weather, stage].join("|");
  return scMemo("hero|" + key, () => {
    const c = CITY_SC[city] || { mtn: 1, lm: "village" }, night = tod === "gecə", [top, hor, sun] = SC_SKY[tod];
    const snowy = season === "qış" && weather !== "yağış";
    const far = c.arid ? "#7a5a44" : night ? "#1e2232" : "#4a5466", mid = c.arid ? "#5a3f2e" : night ? "#151824" : "#2f3a3a", near = night ? "#120f12" : "#1f2620";
    const gr = snowy ? (night ? "#4a4c58" : "#cfcac2") : season === "payız" ? "#3a2a1a" : season === "qış" ? "#2c2a26" : night ? "#141a14" : "#26331f";
    const sunY = tod === "axşam" ? 112 : tod === "səhər" ? 104 : 44, sunX = tod === "səhər" ? 70 : 290;
    const sky = `<defs><linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".72" stop-color="${hor}"/></linearGradient><radialGradient id="hs-sun"><stop offset="0" stop-color="${sun}" stop-opacity=".9"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient></defs><rect width="360" height="220" fill="url(#hs-sky)"/>` +
      (night ? `${Array.from({ length: 16 }, (_, i) => `<circle cx="${scH("s" + i) % 360}" cy="${scH("t" + i) % 110}" r="${i % 4 ? .7 : 1.2}" fill="#fff" opacity="${.4 + (i % 3) * .2}"/>`).join("")}<circle cx="300" cy="40" r="9" fill="${sun}"/><circle cx="304" cy="37" r="8" fill="${top}"/>`
        : `<circle cx="${sunX}" cy="${sunY}" r="44" fill="url(#hs-sun)" opacity="${weather === "aydın" ? 1 : .45}"/><circle cx="${sunX}" cy="${sunY}" r="11" fill="${sun}" opacity="${weather === "aydın" ? .95 : .35}"/>`);
    const clouds = weather === "aydın" && !night ? "" : `<g class="hs-cloud" fill="${night ? "#2a2a3a" : "#8c8a90"}" opacity="${weather === "aydın" ? .3 : .55}"><ellipse cx="60" cy="40" rx="50" ry="12"/><ellipse cx="90" cy="32" rx="30" ry="12"/><ellipse cx="240" cy="56" rx="60" ry="12"/><ellipse cx="270" cy="48" rx="30" ry="11"/></g>`;
    const farL = c.mtn ? scRidge(132, 26 + c.mtn * 18, city + "f", far) + (c.mtn >= 2 || snowy ? scCaps(132, 26 + c.mtn * 18, city + "f") : "") : scRidge(150, 14, city + "f", far, 6);
    const midL = scRidge(152, 10 + (c.mtn || 0) * 6, city + "m", mid, 12) + scLandmark(c.lm, night, season, night ? "#0d0b10" : "#1b1714");
    const water = c.sea ? `<rect y="160" width="360" height="60" fill="${night ? "#0e1626" : "#2c4656"}"/><path d="M${sunX - 14} 166h28M${sunX - 8} 174h16M${sunX - 18} 182h36" stroke="${sun}" stroke-width="1.4" opacity=".45"/><path d="M0 168h360M0 178h360" stroke="#fff" stroke-width=".5" opacity=".08"/>`
      : c.river ? `<path d="M0 176q120-10 220 4t140-2v12q-80 8-160-4T0 192z" fill="${night ? "#121a2a" : "#3a5868"}"/>` : "";
    const ground = `<path d="M0 160q90-6 180 0t180 0V220H0z" fill="${gr}"/>${water}`;
    const nearL = `<g>${c.sea ? scTree(20, 166, 1.3, season) + scTree(338, 168, 1.1, season) : scTree(26, 172, 1.6, season, c.forest ? 1 : 0) + scTree(334, 176, 1.4, season) + (c.forest ? scTree(306, 178, 1.2, season, 1) : "")}</g>` +
      (snowy ? `<path d="M0 196q90-8 180 0t180 0V220H0z" fill="#e8e4de" opacity="${night ? .25 : .6}"/>` : "");
    const [tc, to] = SC_TINT[stage] || SC_TINT.adult;
    return `<svg class="hs-svg" viewBox="0 0 360 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${sky}<g class="hs-l hs-cl">${clouds}</g><g class="hs-l hs-far">${farL}</g><g class="hs-l hs-mid">${midL}</g><g class="hs-l hs-near">${ground}${nearL}</g>${scWeather(weather, season)}<rect width="360" height="220" fill="${tc}" opacity="${to}"/></svg>`;
  });
}
// the hero's backdrop with a caption for screen readers (season, weather) and the scroll parallax hook
function heroBackdrop(p = P) {
  const svg = heroScene(p); if (!svg) return "";
  return `<div class="hero-scene" aria-hidden="true">${svg}</div>`;
}
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  let raf = 0;
  window.addEventListener("scroll", () => {
    if (mq.matches || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; const el = document.querySelector(".hero-scene"); if (el) el.style.setProperty("--py", Math.min(window.scrollY, 300) + "px"); });
  }, { passive: true });
}

// ================= 2. the ageing avatar =================
// where the eyes are in each of the player's sprites (percent of the box), measured from the pack
const SC_EYES = { age_1: [56, 57, 83, 53], age_2: [57, 57, 85, 55], age_3: [54, 59, 81, 57], age_4: [54, 57, 82, 54], age_5: [54, 55, 83, 51], age_6: [59, 53, 87, 49], baci: [58, 63, 85, 59], p_q: [47, 58, 74, 57], sevgi: [61, 65, 86, 62], ana: [58, 63, 87, 59], nene: [58, 62, 88, 58] };
const SC_SILVER = { age_4: 1, age_5: 1, sevgi: 1, ana: 1 };
// the player's look right now: which layers apply (exported for tests)
function avatarLook(p = P) {
  const k = playerSprite(p), h = scH(p.id || p.name), a = p.age, st = p.st || {};
  const gAge = 9 + h % 47; // the age this person's eyes begin to tire
  const glasses = !!SC_EYES[k] && a >= 8 && ((h % 5 < 2 && a >= gAge) || (a >= 52 && h % 4 !== 0) || ((st.smarts || 0) >= 88 && a >= 14 && h % 3 === 0));
  const silver = SC_SILVER[k] ? Math.max(0, Math.min(.85, (a - 40 - h % 6) / 18)) : 0;
  const pale = p.alive !== false && (st.health ?? 100) < 35 ? ((st.health ?? 100) < 18 ? 2 : 1) : 0;
  const jail = p === (typeof P !== "undefined" ? P : null) && typeof inPrison === "function" && inPrison();
  const mood = (st.happy ?? 50) < 20 ? "sad" : (st.happy ?? 50) > 85 ? "glow" : "";
  return { k, glasses, silver: +silver.toFixed(2), pale, jail, mood };
}
function avatarFx(p, k, cls = "") {
  if (typeof P === "undefined" || p !== P || !p.st) return sprite(k, "ava-spr " + cls);
  const L = avatarLook(p);
  if (!L.glasses && !L.silver && !L.pale && !L.jail && !L.mood) return sprite(k, "ava-spr " + cls);
  const e = SC_EYES[k], o = [];
  if (L.pale >= 2 && e) o.push(`<ellipse cx="${e[0]}" cy="${e[1] + 7}" rx="6" ry="2.4" fill="#6a5a7a" opacity=".35"/><ellipse cx="${e[2]}" cy="${e[3] + 7}" rx="5" ry="2.2" fill="#6a5a7a" opacity=".35"/>`);
  if (L.glasses && e) { const [x1, y1, x2, y2] = e; o.push(`<g fill="rgba(255,255,255,.14)" stroke="#2b1c12" stroke-width="2.2"><circle cx="${x1}" cy="${y1}" r="8.5"/><circle cx="${x2}" cy="${y2}" r="7.5"/><path d="M${x1 + 8.5} ${y1 - 1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 5} ${x2 - 7.5} ${y2 - 1}M${x1 - 8.5} ${y1}L${x1 - 22} ${y1 - 3}" fill="none"/></g><path d="M${x1 - 4} ${y1 - 4}l3 -2" stroke="#fff" stroke-width="1.2" opacity=".7"/>`); }
  if (L.jail) o.push(`<g fill="#2a2420">${[14, 34, 54, 74, 94].map(x => `<rect x="${x - 3}" y="0" width="6" height="100"/><rect x="${x - 2}" y="0" width="1.2" height="100" fill="#8a8078"/>`).join("")}<rect x="0" y="70" width="100" height="5"/></g>`);
  const svg = o.length ? `<svg class="avx-o" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${o.join("")}</svg>` : "";
  const c = ["avx", cls.trim(), L.pale ? "pale" + (L.pale > 1 ? " pale2" : "") : "", L.jail ? "jail" : "", L.mood].filter(Boolean).join(" ");
  return `<span class="${c}"${L.silver ? ` style="--silver:${L.silver}"` : ""} aria-hidden="true">${sprite(k, "ava-spr")}${L.silver ? sprite(k, "ava-spr avx-silver") : ""}${svg}</span>`;
}

// ================= 3. lamp-lit event scenes =================
// a common hand: dark warm ground, one or two lights, bronze silhouettes with an amber rim
const scSf = (x, y, s = 1, c = "#3a2a20", rim = SC.amber) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-31" r="6.5" fill="${c}"/><path d="M-8-22q8-4 16 0l3 22h-22z" fill="${c}"/><path d="M-6.5-33a6.5 6.5 0 0 1 9-3M-8-22q8-4 16 0" stroke="${rim}" stroke-width="1.2" fill="none" opacity=".75"/></g>`;
const scKid = (x, y, s = 1, c = "#3a2a20", rim = SC.amber) => scSf(x, y, s * .62, c, rim); // a child
const scGw = (x, y, r, cold) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#sc-${cold ? "gc" : "gw"})"/>`;
const scBg = (a, b) => `<rect width="320" height="140" fill="${a}"/><rect y="104" width="320" height="36" fill="${b}"/>`;
const SC_DEFS = `<defs><radialGradient id="sc-gw"><stop offset="0" stop-color="#ffc56a" stop-opacity=".75"/><stop offset="1" stop-color="#ffc56a" stop-opacity="0"/></radialGradient><radialGradient id="sc-gc"><stop offset="0" stop-color="#9ec3ff" stop-opacity=".55"/><stop offset="1" stop-color="#9ec3ff" stop-opacity="0"/></radialGradient><radialGradient id="sc-vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>`;
const scRainWin = (x, y, w, h, night = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${night ? "#1a2436" : "#3a5262"}" stroke="#5a412c" stroke-width="4"/><path d="M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}" stroke="#5a412c" stroke-width="2.5"/>${Array.from({ length: 7 }, (_, i) => `<path d="M${x + 6 + i * (w - 10) / 7} ${y + 5 + (i * 7) % (h - 14)}l-1 7" stroke="#a9c2dc" stroke-width="1" opacity=".6"/>`).join("")}`;
const scLamp = (x, y) => `${scGw(x, y + 10, 46)}<path d="M${x} 0v${y - 6}" stroke="#2a1d15"/><path d="M${x - 10} ${y + 4}l4-10h12l4 10z" fill="#7a4a24"/><circle cx="${x}" cy="${y + 6}" r="3" fill="#ffe2a0"/>`;
const scTable = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="6" rx="2" fill="#5a3b24"/><rect x="${x + 6}" y="${y + 6}" width="4" height="${134 - y}" fill="#3e2918"/><rect x="${x + w - 10}" y="${y + 6}" width="4" height="${134 - y}" fill="#3e2918"/>`;
const scTea = (x, y) => `<path d="M${x - 4} ${y - 12}q-2 6 1 12h6q3-6 1-12z" fill="#b5542a" stroke="#f3c770" stroke-width=".8" opacity=".95"/><ellipse cx="${x}" cy="${y}" rx="6" ry="1.6" fill="#c9a06a"/>`;
const scStars = n => Array.from({ length: n }, (_, i) => `<circle cx="${scH("x" + i) % 320}" cy="${scH("y" + i) % 70}" r="${i % 3 ? .7 : 1.2}" fill="#fff" opacity=".7"/>`).join("");
const SC_TH = {
  funeral: ["ash", () => `${scBg("#2b2f36", "#23221f")}<path d="M0 104q160-10 320 0" stroke="#3a3a36" stroke-width="2"/>${[40, 70, 270].map((x, i) => `<path d="M${x} 104l-9 0 6-60 3-10 3 10 6 60z" fill="#1d2420" opacity="${.9 - i * .1}"/>`).join("")}<rect x="150" y="76" width="22" height="28" rx="10" fill="#6a6560"/><path d="M161 82v14M155 88h12" stroke="#2b2f36" stroke-width="2"/>${[110, 196, 222].map((x, i) => scSf(x, 116, .95 - i * .05, "#191a1d", "#9aa4b0") + `<path d="M${x - 14} ${84 - i}q14-14 28 0z" fill="#121315"/>`).join("")}<g stroke="#a9b6c6" stroke-width=".8" opacity=".4">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 21 + 6} ${(i * 13) % 60}l-3 12"/>`).join("")}</g>${scGw(161, 70, 26)}<circle cx="161" cy="70" r="2.4" fill="#ffe2a0"/>`],
  wedding: ["gold", () => `${scBg("#2a1a14", "#3a2418")}<path d="M0 22q80 22 160 6t160 10" stroke="#5a412c" fill="none"/>${Array.from({ length: 11 }, (_, i) => scGw(i * 32 + 8, 26 + (i % 2) * 6, 12) + `<circle cx="${i * 32 + 8}" cy="${26 + (i % 2) * 6}" r="2.4" fill="#ffd98a"/>`).join("")}${scTable(20, 98, 80)}${scTable(220, 98, 80)}<path d="M40 98v-10h8v10M260 98v-10h8v10" fill="#d9c9a8"/>${scSf(146, 124, 1.15, "#4a3428", SC.gold)}<path d="M164 124l6-46 6 4 10 42z" fill="#efe3cf"/><circle cx="170" cy="76" r="6.5" fill="#efe3cf"/><path d="M162 72q10-12 20 4l-4 30" fill="#fff" opacity=".35"/>${scGw(160, 90, 60)}`],
  feast: ["gold", () => `${scBg("#2a1a14", "#3a2418")}${scLamp(160, 26)}${scTable(40, 92, 240)}${[70, 110, 150, 190, 230].map(x => `<ellipse cx="${x}" cy="90" rx="12" ry="3" fill="#d9c09a"/>`).join("")}${[60, 100, 140, 180, 220, 260].map((x, i) => scSf(x, 132 - (i % 2) * 4, .9, "#2c1f17")).join("")}<path d="M150 72l6 4-4 6zM190 64l5 2-2 5z" fill="#f3c770"/>`],
  hospital: ["cold", () => `${scBg("#1c2a30", "#202a2a")}${scRainWin(212, 18, 70, 52)}<circle cx="262" cy="34" r="6" fill="#f1e7c8" opacity=".8"/>${scGw(247, 44, 50, 1)}<rect x="40" y="86" width="140" height="14" rx="4" fill="#d8d4cc"/><rect x="40" y="100" width="6" height="30" fill="#6a7476"/><rect x="174" y="100" width="6" height="30" fill="#6a7476"/><rect x="40" y="70" width="10" height="30" rx="3" fill="#9aa4a6"/><circle cx="68" cy="80" r="8" fill="#e9c9a8"/><path d="M76 82q50-8 100 2v4H76z" fill="#b8c6d0"/><path d="M196 24v100M188 24h16" stroke="#8a9496" stroke-width="2"/><rect x="190" y="26" width="12" height="18" rx="3" fill="#cfe3ee" opacity=".8"/><path d="M196 44q-10 20-120 36" stroke="#cfe3ee" stroke-width=".8" fill="none" opacity=".6"/><rect x="110" y="20" width="60" height="34" rx="3" fill="#0f1a1c" stroke="#55666a"/><path d="M114 40h12l4-12 6 22 5-10h25" stroke="#7fe0a8" stroke-width="1.6" fill="none"/>`],
  court: ["ash", () => `${scBg("#241a14", "#2e2118")}<rect x="80" y="40" width="160" height="50" fill="#4a3020"/><rect x="74" y="34" width="172" height="8" fill="#5a3b24"/><circle cx="160" cy="20" r="11" fill="none" stroke="#c9a06a" stroke-width="2"/><path d="M160 9v22M148 20h24M150 22l-4 8h8zM170 22l-4 8h8z" stroke="#c9a06a" stroke-width="1.4" fill="none"/>${scSf(160, 40, 1, "#120c08", "#c9a06a")}${scGw(160, 18, 40)}<path d="M196 40l12-6M204 34l4 6" stroke="#c9a06a" stroke-width="3"/>${[20, 44, 268, 292].map(x => `<rect x="${x}" y="20" width="10" height="84" fill="#3a2718"/>`).join("")}${scSf(110, 132, 1, "#1a120c")}<rect x="96" y="104" width="30" height="8" fill="#5a3b24"/>${scSf(216, 132, .95, "#1a120c", "#9aa4b0")}`],
  police: ["cold", () => `${scBg("#14161a", "#1a1b1e")}<path d="M160 0v30" stroke="#333"/><path d="M146 30h28l-6-8h-16z" fill="#3a3a3a"/>${scGw(160, 60, 70)}<path d="M146 30L90 130h140L174 30z" fill="#fff2c0" opacity=".1"/>${scTable(100, 96, 120)}${scSf(126, 96, 1, "#1d1a18")}${scSf(196, 96, 1, "#12161d", "#7fa6d6")}<rect x="150" y="88" width="22" height="8" fill="#d9d1c2"/><path d="M14 20h40v30H14z" fill="#0c0d10" stroke="#3a3d44"/><path d="M14 35h40" stroke="#c4583f" opacity=".6"/><circle cx="290" cy="30" r="6" fill="#4a78d8" opacity=".5"/><circle cx="304" cy="30" r="6" fill="#d9453b" opacity=".5"/>`],
  cell: ["ash", () => `${scBg("#22201e", "#1c1a18")}<rect x="130" y="20" width="60" height="44" fill="#6a7a8a"/>${[142, 154, 166, 178].map(x => `<rect x="${x}" y="20" width="4" height="44" fill="#1c1a18"/>`).join("")}<path d="M130 64L80 130h150L190 64z" fill="#f3e9c8" opacity=".1"/><rect x="200" y="96" width="100" height="10" fill="#4a423c"/>${scSf(150, 132, 1, "#141210", "#bfb6aa")}<g stroke="#8a8078" stroke-width="1.2" opacity=".6"><path d="M30 30v14M34 30v14M38 30v14M42 30v14M27 37h18"/><path d="M60 40v14M64 40v14M68 40v14"/></g>`],
  train: ["warm", () => `${scBg("#2a1e16", "#2a1e16")}<rect x="30" y="16" width="260" height="70" rx="10" fill="#3a5262"/><path d="M30 70l40-22 30 14 44-26 50 24 40-16 56 20v22H30z" fill="#2b3a3e"/><g class="sc-run"><rect x="30" y="60" width="260" height="26" fill="#3e4a32" opacity=".9"/>${[60, 120, 200, 250].map(x => `<rect x="${x}" y="58" width="3" height="20" fill="#2a2a24"/>`).join("")}</g><rect x="30" y="16" width="260" height="70" rx="10" fill="none" stroke="#5a412c" stroke-width="8"/>${scTable(40, 98, 240)}${scTea(120, 98)}<rect x="210" y="82" width="34" height="16" rx="3" fill="#8a5a3a"/><path d="M220 82v-4h14v4" stroke="#5a3b24" fill="none" stroke-width="2"/>${scGw(80, 50, 40)}`],
  plane: ["warm", () => `${scBg("#1e1c22", "#26222a")}<rect x="110" y="14" width="100" height="84" rx="40" fill="#e9c9a0"/><rect x="118" y="22" width="84" height="68" rx="34" fill="#c98d6a"/><path d="M118 72q40-14 84 0v4a34 34 0 0 1-84 0z" fill="#f3e9da" opacity=".85"/><path d="M132 52q20-6 30 0t26-2" stroke="#fff" stroke-width="3" opacity=".6" fill="none"/><circle cx="180" cy="40" r="7" fill="#fff0c8"/><rect x="110" y="14" width="100" height="84" rx="40" fill="none" stroke="#4a4048" stroke-width="5"/>${scSf(60, 134, 1, "#1a1618")}${scSf(260, 134, 1, "#1a1618")}${scGw(160, 56, 70)}`],
  ferry: ["warm", () => `<rect width="320" height="140" fill="#2a3440"/><circle cx="250" cy="70" r="16" fill="#ffb35c" opacity=".8"/>${scGw(250, 70, 60)}<rect y="84" width="320" height="56" fill="#1e2a36"/><path d="M220 92h60M232 100h36" stroke="#ffb35c" opacity=".5"/><path d="M0 110h320l-10 30H10z" fill="#3a2e26"/><path d="M0 104h320" stroke="#8a6a4a" stroke-width="3"/>${[20, 60, 100, 140].map(x => `<path d="M${x} 104v-14" stroke="#8a6a4a" stroke-width="2"/>`).join("")}${scSf(80, 104, 1, "#1d1611")}${scSf(110, 104, .9, "#1d1611", SC.rose)}<path d="M180 30q6-6 12 0q6-6 12 0M210 44q4-4 8 0q4-4 8 0" stroke="#f3e9da" fill="none" stroke-width="1.4"/>`],
  road: ["warm", () => `<rect width="320" height="140" fill="#141824"/>${scStars(14)}${scRidge(90, 24, "rd", "#1c1f2a")}<path d="M130 90h60l130 50H0z" fill="#26262a"/><path d="M160 92v8M160 106v12M160 124v16" stroke="#e9d9a0" stroke-width="2"/><path d="M110 132l-60-34h50z M210 132l60-34h-50z" fill="#fff2c0" opacity=".12"/><rect x="104" y="112" width="112" height="22" rx="8" fill="#3a2a20"/><circle cx="118" cy="124" r="6" fill="#ffe8a8"/><circle cx="202" cy="124" r="6" fill="#ffe8a8"/>${scGw(118, 124, 22)}${scGw(202, 124, 22)}`],
  office: ["warm", () => `${scBg("#1a1c22", "#22201e")}${scRainWin(196, 12, 110, 66)}${Array.from({ length: 6 }, (_, i) => `<rect x="${206 + i * 16}" y="${40 - (i % 3) * 8}" width="10" height="${38 + (i % 3) * 8}" fill="#0f1218"/>`).join("")}${scTable(20, 90, 200)}<path d="M60 90l10-24 6 2-6 22" fill="#3a3a3a"/><path d="M66 66l-12 4" stroke="#3a3a3a" stroke-width="3"/><circle cx="52" cy="72" r="4" fill="#ffe2a0"/>${scGw(56, 80, 50)}<rect x="110" y="64" width="54" height="26" rx="2" fill="#2a2e36"/><rect x="113" y="67" width="48" height="20" fill="#8fb2d0" opacity=".6"/>${[0, 1, 2, 3].map(i => `<rect x="${176 + (i % 2) * 2}" y="${84 - i * 5}" width="26" height="5" fill="${i % 2 ? "#e9dcc4" : "#cbb894"}"/>`).join("")}${scSf(136, 132, 1.05, "#1d1915")}`],
  lab: ["cold", () => `${scBg("#18222a", "#1e2428")}<rect x="20" y="20" width="110" height="60" fill="#22303a"/>${[0, 1, 2].map(r => `<path d="M24 ${38 + r * 18}h102" stroke="#3a4a54" stroke-width="2"/>`).join("")}${[30, 46, 66, 90, 110].map((x, i) => `<rect x="${x}" y="${26 + (i % 3) * 18}" width="8" height="12" rx="2" fill="${["#7fe0a8", "#e9a04b", "#9ec3ff"][i % 3]}" opacity=".7"/>`).join("")}${scTable(150, 92, 150)}<path d="M180 92v-20h8v20M176 70h16l-8-16z" fill="#6a7a84"/><path d="M220 92l10-34 10 34z" fill="#9ec3ff" opacity=".45" stroke="#cfe3ee"/><path d="M224 82h12l3 10h-18z" fill="#7fe0a8" opacity=".8"/>${scGw(230, 76, 40, 1)}<circle cx="260" cy="84" r="3" fill="#e9a04b"/>${scSf(270, 134, 1, "#141a1e", "#9ec3ff")}`],
  courtyard: ["warm", () => `<rect width="320" height="140" fill="#3a3a44"/><circle cx="270" cy="30" r="14" fill="#ffcf8a"/>${scGw(270, 30, 60)}<rect x="0" y="30" width="110" height="80" fill="#4a3a30"/>${[0, 1].map(r => [0, 1, 2].map(c => `<rect x="${12 + c * 32}" y="${42 + r * 30}" width="18" height="18" fill="#ffd27a" opacity="${(r + c) % 2 ? .25 : .7}"/>`).join("")).join("")}<path d="M110 40q60 10 120 2" stroke="#2a2018" fill="none"/>${[130, 150, 178, 206].map((x, i) => `<rect x="${x}" y="${42 + (i % 2)}" width="14" height="${14 + (i % 2) * 6}" fill="${["#e9c9a0", "#c4583f", "#6f8fb8", "#f3e9da"][i]}" opacity=".8"/>`).join("")}${scTree(270, 116, 2.2, "yay")}<rect y="108" width="320" height="32" fill="#4a3e34"/>${scKid(140, 122, 1, "#2a1e16")}${scKid(196, 124, 1, "#2a1e16", SC.rose)}<circle cx="168" cy="118" r="5" fill="#e9a04b"/>`],
  cradle: ["rose", () => `${scBg("#2a1e22", "#33262a")}<rect x="220" y="16" width="60" height="50" fill="#1a2030" stroke="#5a412c" stroke-width="4"/><circle cx="250" cy="34" r="6" fill="#f1e7c8"/>${scStars(4).replace(/cx="(\d+)"/g, (m, x) => `cx="${224 + x % 52}"`).replace(/cy="(\d+)"/g, (m, y) => `cy="${20 + y % 40}"`)}<path d="M90 112q50 20 100 0" stroke="#7a4a24" stroke-width="5" fill="none"/><path d="M96 80h88v20q-44 16-88 0z" fill="#8a5a3a"/><path d="M100 82q40-10 80 0" fill="#f3dccd"/><circle cx="118" cy="80" r="7" fill="#f2c9a8"/><path d="M140 20v24" stroke="#5a412c"/><path d="M124 44h32" stroke="#5a412c"/>${[124, 140, 156].map((x, i) => `<path d="M${x} 44v${6 + i * 3}" stroke="#5a412c" stroke-width=".8"/><circle cx="${x}" cy="${52 + i * 3}" r="3" fill="${["#e9a04b", "#d98a9a", "#9ec3ff"][i]}"/>`).join("")}${scGw(140, 80, 60)}`],
  photos: ["warm", () => `${scBg("#241a14", "#3a2618")}${scLamp(250, 20)}${scTable(0, 96, 320)}${[[60, 70, -8, "#c9a06a"], [110, 66, 6, "#b89070"], [160, 72, -3, "#d4b088"]].map(([x, y, r, c]) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 20}" y="${y - 16}" width="40" height="32" fill="#efe3cf"/><rect x="${x - 16}" y="${y - 12}" width="32" height="20" fill="${c}"/>${scSf(x, y + 8, .38, "#5a3b24", "#efe3cf")}</g>`).join("")}${scTea(236, 96)}<rect x="196" y="80" width="26" height="16" fill="#7a3a24"/><path d="M196 88h26" stroke="#e9c48a"/>`],
  letter: ["warm", () => `${scBg("#22180f", "#2e2014")}${scLamp(70, 16)}${scTable(0, 92, 320)}<g transform="rotate(-6 170 70)"><rect x="120" y="48" width="100" height="62" fill="#efe3cf"/><path d="M120 48l50 34 50-34" stroke="#b98a57" fill="none" stroke-width="1.4"/><circle cx="196" cy="94" r="7" fill="#a8322a"/></g><path d="M240 92l40-30 3 3-38 30z" fill="#3a2a1a"/><path d="M280 62l4-2-1 4z" fill="#c9a06a"/>`],
  call: ["cold", () => `<rect width="320" height="140" fill="#0f1420"/>${scRainWin(30, 14, 120, 80)}<rect y="104" width="320" height="36" fill="#15161c"/>${scSf(220, 120, 1.2, "#232a3a", "#9ec3ff")}<rect x="226" y="72" width="8" height="13" rx="1.5" fill="#bfe0ff"/>${scGw(230, 78, 40, 1)}<path d="M196 104h90v6h-90z" fill="#2a2420"/>`],
  birthday: ["gold", () => `${scBg("#2a1a18", "#3a2418")}${scTable(60, 100, 200)}<rect x="110" y="70" width="100" height="30" rx="4" fill="#d9c9a8"/><rect x="118" y="52" width="84" height="20" rx="4" fill="#e9b4a0"/><path d="M110 82q12 8 25 0t25 0 25 0 25 0" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>${[132, 148, 164, 180, 196].map(x => `<rect x="${x - 1.5}" y="40" width="3" height="12" fill="#f3e9da"/><path d="M${x} 32q4 4 0 8q-4-4 0-8z" fill="#ffcf5a"/>${scGw(x, 36, 14)}`).join("")}${scGw(160, 60, 70)}${[[30, 20, "#d98a9a"], [80, 34, "#e9a04b"], [250, 26, "#9ec3ff"], [290, 40, "#7fe0a8"]].map(([x, y, c]) => `<path d="M${x} ${y}l5 3-3 5z" fill="${c}"/>`).join("")}`],
  graduation: ["gold", () => `<rect width="320" height="140" fill="#2a2a3a"/>${scGw(160, 30, 80)}<rect y="100" width="320" height="40" fill="#2a2420"/>${[[90, 40, -20], [160, 22, 10], [230, 46, -8]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x - 16} ${y}l16-7 16 7-16 7z" fill="#141418"/><path d="M${x - 8} ${y + 3}v6q8 4 16 0v-6" fill="#141418"/><path d="M${x + 12} ${y + 2}v10" stroke="#e9b44a" stroke-width="1.4"/></g>`).join("")}${[70, 120, 200, 250].map((x, i) => scSf(x, 134, 1, "#141418", i % 2 ? SC.gold : SC.amber)).join("")}`],
  stage: ["gold", () => `<rect width="320" height="140" fill="#140e14"/><path d="M0 0h50q-10 60 0 104H0zM320 0h-50q10 60 0 104h50z" fill="#5a1a1e"/><path d="M120 0L100 120h120L200 0z" fill="#fff2c0" opacity=".12"/>${scGw(160, 100, 70)}<rect y="104" width="320" height="36" fill="#2a1a14"/>${scSf(160, 108, 1.2, "#1a1014", SC.gold)}<path d="M176 76v32" stroke="#666" stroke-width="2"/><circle cx="176" cy="74" r="3" fill="#888"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${30 + i * 33}" cy="${134 - (i % 2) * 3}" r="8" fill="#0c080a"/>`).join("")}`],
  bazaar: ["warm", () => `<rect width="320" height="140" fill="#3a2a20"/><path d="M0 30h320v14H0z" fill="#a8322a"/>${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 32} 44q16 12 32 0" fill="${i % 2 ? "#f3e9da" : "#a8322a"}"/>`).join("")}${scGw(80, 70, 50)}${scGw(240, 70, 50)}<rect x="20" y="80" width="280" height="24" fill="#5a3b24"/>${Array.from({ length: 16 }, (_, i) => `<circle cx="${30 + i * 17}" cy="${78 - (i % 3) * 2}" r="6" fill="${["#d9453b", "#e9a04b", "#7aa04a", "#f3c770"][i % 4]}"/>`).join("")}<rect y="104" width="320" height="36" fill="#2a1e16"/>${scSf(120, 134, 1, "#1d1611")}${scSf(210, 134, .95, "#1d1611", SC.rose)}`],
  oldbench: ["warm", () => `<rect width="320" height="140" fill="#3a2a2a"/><circle cx="250" cy="70" r="20" fill="#ffb35c" opacity=".7"/>${scGw(250, 70, 80)}<rect y="104" width="320" height="36" fill="#2a2218"/>${scTree(60, 108, 2.4, "payız")}<rect x="120" y="92" width="100" height="5" fill="#5a3b24"/><rect x="120" y="80" width="100" height="4" fill="#5a3b24"/><rect x="126" y="97" width="4" height="12" fill="#3a2718"/><rect x="210" y="97" width="4" height="12" fill="#3a2718"/>${scSf(150, 98, .95, "#1e1612")}${scSf(186, 98, .92, "#1e1612", SC.rose)}<path d="M136 98l-6 14" stroke="#3a2718" stroke-width="2"/>${[[250, 118], [266, 122], [280, 116]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="#6a6470"/><circle cx="${x + 4}" cy="${y - 3}" r="2" fill="#6a6470"/>`).join("")}`],
  moving: ["warm", () => `${scBg("#2a2420", "#3a3028")}<rect x="200" y="16" width="80" height="60" fill="#3a5262" stroke="#5a412c" stroke-width="4"/>${scGw(240, 46, 60)}${[[40, 76, 60, 30], [60, 50, 40, 26], [110, 84, 52, 22], [250, 86, 40, 20]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#b98a57"/><path d="M${x} ${y + 6}h${w}M${x + w / 2} ${y}v${h}" stroke="#8a6238" stroke-width="1.6"/>`).join("")}${scSf(190, 120, 1, "#1d1611")}<path d="M206 98l14-6" stroke="#c9a06a" stroke-width="2"/>`],
  love: ["rose", () => `<rect width="320" height="140" fill="#141528"/>${scStars(26)}<circle cx="80" cy="34" r="13" fill="#f1e7c8"/>${scGw(80, 34, 50)}${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 36}" y="${70 + (i % 3) * 8}" width="30" height="${70 - (i % 3) * 8}" fill="#0c0d1a"/>`).join("")}${Array.from({ length: 16 }, (_, i) => `<rect x="${8 + (i * 19) % 300}" y="${84 + (i * 7) % 40}" width="3" height="4" fill="#ffd27a" opacity=".7"/>`).join("")}<rect y="112" width="320" height="28" fill="#1e1a22"/>${scSf(150, 112, 1, "#0e0c12", SC.rose)}${scSf(168, 112, .94, "#0e0c12", SC.rose)}<path d="M159 66c-3-5-10-2-6 3l6 5 6-5c4-5-3-8-6-3z" fill="#d98a9a"/>`],
  heartbreak: ["cold", () => `<rect width="320" height="140" fill="#12151f"/>${scStars(12)}${scRainWin(180, 18, 100, 70)}<rect y="104" width="320" height="36" fill="#17171d"/>${scTable(40, 96, 90)}<path d="M70 96v-14h10v14" fill="#7a3a3a"/>${scSf(150, 132, 1.05, "#0c0d12", "#7fa6d6")}<path d="M80 60c-4-6-12-2-8 4l8 7 3-7-3-4 5-3c2-3-2-6-5-2" fill="#7a4a5a" opacity=".8"/>`],
  rain: ["cold", () => `<rect width="320" height="140" fill="#1a222c"/>${scRainWin(110, 10, 100, 80, 0)}<rect y="104" width="320" height="36" fill="#1c1c20"/>${scSf(160, 104, 1.1, "#0e0f12", "#9ec3ff")}${scTea(210, 104)}<g stroke="#a9c2dc" opacity=".35">${Array.from({ length: 20 }, (_, i) => `<path d="M${i * 16 + 4} ${(i * 11) % 100}l-2 10"/>`).join("")}</g>`],
  humor: ["gold", () => `${scBg("#2e2218", "#3e2c1c")}<rect x="40" y="40" width="80" height="6" fill="#5a3b24"/><path d="M96 40l4-14h14l4 14z" fill="#b5542a" class="sc-wob"/><path d="M104 26q4-12 10-6q6-10 8 2" fill="#5d7a45"/>${scKid(240, 122, 1.4, "#2a1e16")}<path d="M188 70q10-8 20 0l-4 6h-12z" fill="#c4583f" transform="rotate(-28 198 72)"/><path d="M60 40q-8-10 4-14q4-8 12-2q8-4 8 6v10z" fill="#2a2a2a"/><circle cx="64" cy="28" r="1.2" fill="#e9c94a"/><circle cx="72" cy="28" r="1.2" fill="#e9c94a"/><path d="M84 40q14-4 12-16" stroke="#2a2a2a" stroke-width="3" fill="none"/><path d="M140 18l6 6M150 12l2 8M130 24l8 2" stroke="#f3c770" stroke-width="2"/>${scGw(160, 60, 60)}`],
  kitchen: ["warm", () => `${scBg("#2a1c14", "#3a2618")}${scLamp(160, 18)}${scTable(30, 94, 260)}<path d="M146 94v-24q14-10 28 0v24z" fill="#b98a57"/><path d="M152 70v-8h16v8M160 62v-6" stroke="#8a6238" stroke-width="3" fill="none"/>${[70, 110, 210, 250].map(x => scTea(x, 94)).join("")}${[50, 90, 230, 270].map((x, i) => scSf(x, 136 - (i % 2) * 3, .9, "#2a1e16", i % 2 ? SC.rose : SC.amber)).join("")}<path d="M160 50q-6-8 0-14M166 52q6-10 0-16" stroke="#e9dcc4" fill="none" opacity=".4"/>`]
};
// which scene an event wants: its icon first, then words in its id; age shades a few
const SC_TH_ICON = { "⚰️": "funeral", "🖤": "funeral", "💍": "wedding", "💐": "wedding", "💃": "feast", "🎉": "feast", "🍷": "feast", "🏥": "hospital", "🩺": "hospital", "🤒": "hospital", "🩹": "hospital", "💉": "hospital", "💊": "hospital", "🚑": "hospital", "🫀": "hospital", "🦠": "hospital", "🩼": "hospital", "⚖️": "court", "🚓": "police", "🚨": "police", "🔪": "police", "🤫": "police", "🚉": "train", "🧳": "train", "🚌": "train", "✈️": "plane", "🛫": "plane", "🛩️": "plane", "🛂": "plane", "🚗": "road", "🚘": "road", "🚕": "road", "🚦": "road", "⚠️": "road", "💼": "office", "🏢": "office", "📈": "office", "📉": "office", "🗂️": "office", "📋": "office", "🧑‍💼": "office", "📊": "office", "📑": "office", "🧪": "lab", "🔭": "lab", "💡": "lab", "🚀": "lab", "🧒": "courtyard", "🧸": "courtyard", "🎒": "courtyard", "🍬": "courtyard", "🚲": "courtyard", "🧃": "courtyard", "👶": "cradle", "🍼": "cradle", "📷": "photos", "📖": "photos", "📻": "photos", "✉️": "letter", "💌": "letter", "📮": "letter", "📩": "letter", "📭": "letter", "✍️": "letter", "📞": "call", "☎️": "call", "📲": "call", "🎂": "birthday", "🎁": "birthday", "🎓": "graduation", "🧑‍🎓": "graduation", "🎤": "stage", "🎙️": "stage", "🎸": "stage", "🎹": "stage", "🎻": "stage", "🎭": "stage", "🎬": "stage", "🛒": "bazaar", "🏪": "bazaar", "🍅": "bazaar", "🍎": "bazaar", "🍋": "bazaar", "👵": "oldbench", "👴": "oldbench", "⌛": "oldbench", "🏚️": "photos", "🌹": "love", "💔": "heartbreak", "🌧️": "rain", "🌫️": "rain", "🐈": "humor", "🐱": "humor", "🐾": "humor", "🐕": "humor", "🫖": "kitchen", "🍲": "kitchen", "🍽️": "kitchen", "🥟": "kitchen", "☕": "kitchen" };
// words in the event's own text, for icons that could mean several things
const SC_TH_TEXT = [[/dəfn|dünyasını dəyiş|vəfat et|rəhmətə get|yas mərasim/, "funeral"], [/xəstəxana|reanimasiya/, "hospital"], [/fotoalbom|köhnə şəkil/, "photos"], [/evi boşalt|boşaldın|köçürük|yük maşını/, "moving"], [/bərə|gəmi|sahildə/, "ferry"], [/qatar|vağzal/, "train"]];
const SC_TH_ID = [[/vefat|olum|dafn|yas_|matem|rehmet/, "funeral"], [/toy|nisan|elci/, "wedding"], [/mehkem|dava|trial|hakim/, "court"], [/istintaq|crime|ogru|cinayet|polis_/, "police"], [/^pr_|hebs/, "cell"], [/qeza|taksi|yol_/, "road"], [/nost|xatire|album/, "photos"], [/kom_|gulmeli|zarafat|_it_/, "humor"], [/kocur|koc_|tasin/, "moving"], [/teqaud/, "oldbench"], [/sefer|seyahet|turist/, "train"]];
// scenes the painted pack (js/sprites.js) also covers: these alternate with it, the rest always use the drawn scene
const SC_TH_SHARED = { hospital: 1, office: 1, lab: 1, police: 1, bazaar: 1 };
function themeOf(e) {
  const txt = typeof e.t === "string" ? e.t : "";
  let t = SC_TH_ICON[e.icon] || (SC_TH_ID.find(([re]) => re.test(e.id)) || [])[1] || (SC_TH_TEXT.find(([re]) => re.test(txt)) || [])[1] || null;
  if (!t) return null;
  if (t === "call" && e.tone !== "dramatic") t = e.cat === "love" ? "love" : "kitchen";
  if (t === "kitchen" && e.cat !== "family" && e.cat !== "life" && e.cat !== "friends") return null;
  if (t === "courtyard" && typeof P !== "undefined" && P && P.age >= 18) t = "photos"; // grown-ups remember the yard
  return t;
}
function themeArt(e) {
  const t = themeOf(e); if (!t) return "";
  const pid = typeof P !== "undefined" && P ? P.id : "", h = scH(e.id + "|" + pid);
  if (SC_TH_SHARED[t] && typeof rasterScene === "function" && rasterScene(e) && h % 2) return ""; // let the painted pack have its turn
  return scSvg(t, h % 3 === 0);
}
function scSvg(t, flip = false) {
  const [mood, f] = SC_TH[t];
  return scMemo("th|" + t + flip, () => `<svg class="art sc m-${mood}" viewBox="0 0 320 140" role="img" aria-label="" preserveAspectRatio="xMidYMid slice">${SC_DEFS}<g${flip ? ' transform="matrix(-1 0 0 1 320 0)"' : ""}>${f()}</g><rect width="320" height="140" fill="url(#sc-vig)"/></svg>`);
}
function sceneThemes() { return Object.keys(SC_TH); }

// ================= 4. the memory collage on the last page =================
const MC_MAJOR = /evlən|toy|doğuldu|dünyaya gəl|vəfat|rəhmət|diplom|qəbul olun|məzun|həbs|azadlığa|çempion|medal|boşan|nişan|işə qəbul|vəzifə|təqaüdə|prezident|seçildi|köç|ilk |💍|👶|🎓|🏆|🚚/i;
function memoryCollage(p = P) {
  if (!p || !p.log) return "";
  const bins = [[0, 12, 9], [13, 17, 15], [18, 29, 24], [30, 59, 45], [60, 200, 70]], ph = [];
  for (const [a, b, mid] of bins) {
    if (p.age < a) break;
    const ys = p.log.filter(y => y.age >= a && y.age <= b); if (!ys.length) continue;
    let pickY = null, pickT = "";
    for (const y of ys) { const t = y.items.find(x => MC_MAJOR.test(x)); if (t) { pickY = y; pickT = t; break; } }
    if (!pickY) { pickY = ys[scH(p.id + a) % ys.length]; pickT = pickY.items[0] || ""; }
    const age = Math.min(Math.max(pickY.age, a), b), k = playerSprite({ g: p.g, age: Math.max(age, a === 0 ? 6 : age) });
    ph.push({ age: pickY.age, t: pickT.replace(/^[^\p{L}\d]+/u, "").slice(0, 70) + (pickT.length > 70 ? "…" : ""), pic: sprite(k, "mc-spr") });
  }
  const born = (p.moves && p.moves[0] && p.moves[0].from) || p.city;
  const city = heroScene(null, { city: born, season: "yay", tod: "axşam", weather: "aydın", stage: "kid" });
  const tilt = i => ((scH(p.id + "r" + i) % 9) - 4) * 1.1;
  const frame = `<svg class="mc-fr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h14L0 14zM100 0H86l14 14zM0 100h14L0 86zM100 100H86l14-14z" fill="#3a2a1e" opacity=".55"/></svg>`;
  const tape = i => `<svg class="mc-tape" viewBox="0 0 40 12" aria-hidden="true" style="transform:rotate(${tilt(i + 7) * 2}deg)"><path d="M1 1h38l-2 5 2 5H1l2-5z" fill="#e9dcc0" opacity=".75"/></svg>`;
  const card = (pic, cap, i, wide) => `<figure class="mc${wide ? " wide" : ""}" style="--r:${tilt(i).toFixed(1)}deg">${tape(i)}<span class="mc-pic">${pic}${frame}</span><figcaption>${cap}</figcaption></figure>`;
  const esc2 = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return `<div class="mcol" aria-label="Xatirə albomu"><p class="sec-h" style="text-align:center">Xatirə albomu</p><div class="mc-grid">${card(city, `<b>${esc2(born)}</b> · doğulduğu yer`, 0, true)}${ph.map((x, i) => card(x.pic, `<b>${x.age} yaş</b> · ${esc2(x.t)}`, i + 1)).join("")}</div></div>`;
}
