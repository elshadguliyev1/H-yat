/* ScrollTide — Bakının real hava proqnozu (window.STWeather). Müstəqil modul: öz CSS-ini yeridir.
   Mənbə: Open-Meteo (açarsız), istifadəçinin brauzerindən. Yalnız şəhərin koordinatı göndərilir — istifadəçi haqqında heç nə.
   30 dəqiqə localStorage keşi; oflayn/xəta olanda heç nə göstərilmir.

   STWeather.mount(roomEl)  pəncərənin yanında termometr + pəncərədə hava effekti (roomEl içində .st-back və .stp-window)
   STWeather.ready()        göstəriləcək məlumat varmı
   STWeather.sun()          {rise, set} Bakı saatı ilə (saat.kəsr) və ya null — pəncərənin gündüz/gecəsi üçün
   STWeather.summary()      qısa mətn
   STWeather.open()/close() proqnoz kartı
   Məlumat dəyişəndə roomEl üzərində "st-weather" hadisəsi göndərilir. */
"use strict";
(() => {
  const D = document, H = D.documentElement;
  const API = "https://api.open-meteo.com/v1/forecast?latitude=40.41&longitude=49.87&current=temperature_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=Asia/Baku&forecast_days=3";
  const KEY = "st-weather", TTL = 30 * 60e3, RETRY = 5 * 60e3;
  const WEEK = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"];
  const TEXT = { clear: "Aydın", partly: "Az buludlu", cloudy: "Buludlu", fog: "Dumanlı", drizzle: "Çiskin", rain: "Yağışlı", snow: "Qarlı", storm: "Tufanlı" };
  let room = null, data = null, thermo = null, pane = null, fx = null, card = null, timer = 0, busy = false, failedAt = 0, opener = null;

  const kind = c => c === 0 ? "clear" : c <= 2 ? "partly" : c === 3 ? "cloudy" : c === 45 || c === 48 ? "fog" : c >= 51 && c <= 57 ? "drizzle" :
    (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow" : c >= 95 ? "storm" : (c >= 61 && c <= 67) || (c >= 80 && c <= 82) ? "rain" : "cloudy";

  // ───────── İkonlar ─────────
  const SUN = (x, y, r) => `<g stroke="#FFB02E" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M${x} ${y - r - 4}v-5" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g><circle cx="${x}" cy="${y}" r="${r}" fill="#FFC445"/>`;
  const MOON = (x, y, r) => `<path d="M${x + r * .2} ${y - r}a${r} ${r} 0 1 0 ${r * .8} ${r * 1.5}a${r * .85} ${r * .85} 0 0 1 ${-r * .8} ${-r * 1.5}z" fill="#FFE9A8"/>`;
  const CLOUD = (dy, c) => `<path transform="translate(0 ${dy})" d="M14 40a9 9 0 0 1 1-18a13 13 0 0 1 24-4a11 11 0 0 1 3 22z" fill="${c}"/>`;
  function icon(k, night) {
    const orb = night ? MOON : SUN;
    const body = {
      clear: orb(24, 24, 11),
      partly: orb(31, 17, 8) + CLOUD(2, "#F4F6FB"),
      cloudy: `<g transform="translate(9 -6) scale(.8)">${CLOUD(0, "#9AA6C0")}</g>` + CLOUD(2, "#F4F6FB"),
      fog: CLOUD(-7, "#D5DBE8") + `<path d="M8 37h30M13 43h27" stroke="#D5DBE8" stroke-width="3" stroke-linecap="round"/>`,
      drizzle: CLOUD(-6, "#E3E8F2") + `<path d="M17 38v3M27 40v3M36 38v3" stroke="#7CC4FF" stroke-width="3" stroke-linecap="round"/>`,
      rain: CLOUD(-6, "#C3CBDD") + `<path d="M18 37l-3 8M28 37l-3 8M38 37l-3 8" stroke="#64B5FF" stroke-width="3" stroke-linecap="round"/>`,
      snow: CLOUD(-6, "#E3E8F2") + `<g fill="#fff"><circle cx="16" cy="39" r="2.4"/><circle cx="27" cy="44" r="2.4"/><circle cx="37" cy="39" r="2.4"/></g>`,
      storm: CLOUD(-7, "#9AA6C0") + `<path d="M27 30l-8 10h6l-3 8l11-12h-7l4-6z" fill="#FFC445"/>`
    }[k];
    return `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
  }

  // ───────── Məlumat ─────────
  const num = v => typeof v === "number" && isFinite(v);
  const hours = s => { const m = /T(\d\d):(\d\d)/.exec(s || ""); return m ? +m[1] + m[2] / 60 : null; };
  function parse(j) {
    try {
      const c = j.current, d = j.daily;
      if (![c.temperature_2m, c.weather_code, c.wind_speed_10m].every(num)) return null;
      const days = d.time.slice(0, 3).map((t, i) => ({ date: String(t), code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i] }));
      if (!days.length || !days.every(x => /^\d{4}-\d\d-\d\d$/.test(x.date) && num(x.code) && num(x.max) && num(x.min))) return null;
      const rise = hours(d.sunrise && d.sunrise[0]), set = hours(d.sunset && d.sunset[0]);
      return { temp: c.temperature_2m, code: c.weather_code, wind: c.wind_speed_10m, night: c.is_day === 0, sun: rise !== null && set !== null && set > rise ? { rise, set } : null, days };
    } catch (e) { return null; }
  }
  const cached = () => { try { const c = JSON.parse(localStorage.getItem(KEY)); const age = Date.now() - c.t; return age >= 0 && age < TTL && parse(c.j) ? c : null; } catch (e) { return null; } };
  const fresh = () => !!data && Date.now() - data.t < TTL;
  const set = c => { data = c ? Object.assign(parse(c.j), { t: c.t }) : null; render(); };

  async function load() {
    clearTimeout(timer);
    if (!room || busy) return;
    const c = cached();
    if (c) { if (!data || data.t !== c.t) set(c); }
    else if (navigator.onLine === false || Date.now() - failedAt < RETRY) { if (data && !fresh()) set(null); }
    else {
      busy = true;
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 8000);
      try {
        const r = await fetch(API, { signal: ac.signal, credentials: "omit", referrerPolicy: "no-referrer" });
        const j = r.ok ? await r.json() : null;
        if (!j || !parse(j)) throw 0;
        const n = { t: Date.now(), j };
        try { localStorage.setItem(KEY, JSON.stringify(n)); } catch (e) { }
        failedAt = 0; set(n);
      } catch (e) { failedAt = Date.now(); if (data) set(null); }
      clearTimeout(to); busy = false;
    }
    schedule();
  }
  // otaq görünməyəndə sorğu yoxdur
  const active = () => room && room.isConnected && !D.hidden && H.classList.contains("st-room-on");
  function schedule() {
    clearTimeout(timer);
    const wait = data ? data.t + TTL - Date.now() + 500 : failedAt + RETRY - Date.now() + 500;
    timer = setTimeout(() => { if (active()) load(); }, Math.max(30e3, wait));
  }

  // ───────── Mətnlər ─────────
  const deg = v => `${Math.round(v) || 0}°`;
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
  function dayName(date) {
    const n = Math.round((Date.parse(date) - Date.parse(today())) / 864e5);
    return n === 0 ? "Bu gün" : n === 1 ? "Sabah" : WEEK[new Date(date + "T12:00:00Z").getUTCDay()];
  }
  const clock = h => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  const summary = () => data ? `Bakı ${deg(data.temp)}, ${TEXT[kind(data.code)].toLowerCase()} · külək ${Math.round(data.wind)} km/saat` : "Bakı — hava proqnozu";

  // ───────── Termometr (şkala −15…45 °C) ─────────
  const Y = t => 112 - (Math.min(45, Math.max(-15, t)) + 15) * 1.4;
  function thermoSvg(t) {
    let ticks = "";
    for (let v = -10; v <= 40; v += 10) ticks += `<path d="M31 ${Y(v)}h${v % 20 ? 4 : 7}"/>`;
    return `<svg viewBox="0 0 46 170" aria-hidden="true">
<rect x="1" y="1" width="44" height="168" rx="22" fill="#FFF8ED" stroke="#C9A15B" stroke-width="2"/>
<circle cx="23" cy="5.5" r="2" fill="#8A5A32"/>
<rect x="17" y="22" width="12" height="102" rx="6" fill="#fff" stroke="#1C2841" stroke-width="1.6"/>
<circle cx="23" cy="126" r="12" fill="#E35205" stroke="#1C2841" stroke-width="1.6"/>
<rect x="20" y="${Y(t).toFixed(1)}" width="6" height="${(120 - Y(t)).toFixed(1)}" rx="3" fill="#E35205"/>
<g stroke="#1C2841" stroke-width="1.2" opacity=".6">${ticks}</g>
<circle cx="19" cy="122" r="3" fill="#fff" opacity=".55"/>
<rect x="5" y="141" width="36" height="21" rx="10" fill="#1C2841"/>
<text x="23" y="156.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="900" fill="#FFF8ED">${deg(t)}</text></svg>`;
  }

  function render() {
    const has = !!data;
    if (thermo) {
      thermo.hidden = pane.hidden = !has;
      if (has) {
        thermo.innerHTML = thermoSvg(data.temp);
        const label = `Hava: ${summary()}. Proqnozu aç`;
        thermo.setAttribute("aria-label", label); thermo.title = `${deg(data.temp)} · ${TEXT[kind(data.code)]}`;
      }
    }
    scene();
    if (card) has ? fillCard() : close();
    if (room) room.dispatchEvent(new CustomEvent("st-weather"));
  }

  // ───────── Pəncərə (səma fazasını st_props.js Bakı saatı ilə çəkir; burada yalnız hava üstünə gəlir) ─────────
  const tile = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 150 105' preserveAspectRatio='none'>${body}</svg>`).replace(/'/g, "%27")}")`;
  const pts = [[9, 12], [41, 66], [63, 24], [88, 88], [104, 45], [131, 9], [142, 70], [27, 93], [74, 56], [118, 97], [52, 4], [18, 44]];
  const RAIN = n => tile(`<g stroke='#E4F1FF' stroke-width='2.2' stroke-linecap='round' opacity='.9'>${pts.slice(0, n).map(([x, y]) => `<path d='M${x} ${y % 88}l-5 19'/>`).join("")}</g>`);
  const SNOW = (n, r) => tile(`<g fill='#fff'>${pts.slice(0, n).map(([x, y], i) => `<circle cx='${x + 3}' cy='${y + 4}' r='${r * (i % 3 ? 1 : .65)}'/>`).join("")}</g>`);
  const PUFF = `<svg viewBox="0 0 120 50"><path d="M14 46a14 14 0 0 1 4-27a22 22 0 0 1 39-7a18 18 0 0 1 30 10a12 12 0 0 1 17 24z"/></svg>`;

  function scene() {
    const win = room && room.querySelector(".stp-window");
    if (fx && (!data || fx.parentNode !== win)) { fx.remove(); fx = null; }
    if (!win || !data) return;
    if (!fx) { fx = D.createElement("div"); fx.setAttribute("aria-hidden", "true"); win.appendChild(fx); }
    const k = kind(data.code), wet = k === "rain" || k === "storm" || k === "drizzle";
    fx.className = `stw-fx stw-${k}`;
    let h = "";
    if (k !== "clear") h += `<i class="stw-veil"></i>`;
    if (k !== "clear" && k !== "fog") h += `<i class="stw-cloud c1">${PUFF}</i><i class="stw-cloud c2">${PUFF}</i>` + (k === "partly" ? "" : `<i class="stw-cloud c3">${PUFF}</i>`);
    if (wet) h += `<i class="stw-drop d1" style='background-image:${RAIN(k === "drizzle" ? 6 : 10)}'></i><i class="stw-drop d2" style='background-image:${RAIN(k === "drizzle" ? 5 : 8)}'></i>`;
    if (k === "snow") h += `<i class="stw-flake s1" style='background-image:${SNOW(10, 2.4)}'></i><i class="stw-flake s2" style='background-image:${SNOW(12, 1.3)}'></i><i class="stw-sill"></i>`;
    if (k === "fog") h += `<i class="stw-mist m1"></i><i class="stw-mist m2"></i>`;
    if (k === "storm") h += `<i class="stw-flash"><svg viewBox="0 0 320 240" preserveAspectRatio="none"><path d="M238 18l-22 48h15l-19 52 45-66h-17l18-34z" fill="#fff"/></svg></i>`;
    // çərçivə yenidən üstdən çəkilir: hava şüşənin arxasında qalır
    fx.innerHTML = `<span class="stw-glass">${h}</span><svg class="stw-mull" viewBox="0 0 320 240"><g fill="none" stroke="#FFF8ED"><rect x="14" y="12" width="292" height="208" stroke-width="7"/><path d="M160 12V220M14 70H306" stroke-width="4"/></g></svg>`;
  }

  // ───────── Proqnoz kartı ─────────
  function fillCard() {
    const k = kind(data.code), t = data.days[0];
    card.querySelector(".stw-body").innerHTML = `
<div class="stw-big">${icon(k, data.night)}<strong>${deg(data.temp)}</strong><span><b>${TEXT[k]}</b>Külək ${Math.round(data.wind)} km/saat<br>Gündüz ${deg(t.max)} · gecə ${deg(t.min)}</span></div>
${data.sun ? `<div class="stw-sun"><span>Gün çıxır <b>${clock(data.sun.rise)}</b></span><span>Gün batır <b>${clock(data.sun.set)}</b></span></div>` : ""}
<ul>${data.days.map(d => `<li><b>${dayName(d.date)}</b>${icon(kind(d.code))}<span>${TEXT[kind(d.code)]}</span><em>${deg(d.max)}<small>${deg(d.min)}</small></em></li>`).join("")}</ul>
<p>Yenilənib ${new Date(data.t).toLocaleTimeString("en-GB", { timeZone: "Asia/Baku", hour: "2-digit", minute: "2-digit" })} · Mənbə: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></p>`;
  }
  function open() {
    if (!data || card) return;
    opener = D.activeElement;
    card = D.createElement("div"); card.className = "stw-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "Bakıda hava");
    card.innerHTML = `<header><b>Bakıda hava</b><button type="button" aria-label="Bağla">×</button></header><div class="stw-body"></div>`;
    fillCard(); D.body.appendChild(card);
    card.querySelector("button").addEventListener("click", close);
    card.querySelector("button").focus({ preventScroll: true });
    D.addEventListener("keydown", onKey); D.addEventListener("pointerdown", onOutside, true);
  }
  function close() {
    if (!card) return;
    const had = card.contains(D.activeElement); card.remove(); card = null;
    D.removeEventListener("keydown", onKey); D.removeEventListener("pointerdown", onOutside, true);
    if (had && opener && opener.isConnected) opener.focus({ preventScroll: true });
  }
  const onKey = e => { if (e.key === "Escape") close(); };
  const onOutside = e => { if (card && !card.contains(e.target)) close(); };

  const CSS = `
.st-room .stw-thermo{left:497px;top:88px;width:46px;height:170px;border-radius:23px;transform-style:flat;filter:drop-shadow(0 7px 8px rgba(60,35,15,.3));pointer-events:auto}
.stw-thermo svg{display:block;width:100%;height:100%}
.stw-thermo.st-hot{translate:0 -4px 6px}
.st-room .stw-pane{left:546px;top:74px;width:326px;height:244px;transform-style:flat;pointer-events:auto}

.stw-fx{position:absolute;inset:0;pointer-events:none}
.stw-fx i{position:absolute;display:block}
.stw-glass{position:absolute;left:4.4%;top:5%;width:91.2%;height:86.6%;overflow:hidden}
.stw-mull{position:absolute;inset:0;width:100%;height:100%}
/* örtük şəffafdır — altdakı səhər/gündüz/axşam/gecə səması görünür */
.stw-veil{inset:0;background:linear-gradient(#8C9AB4,#B9C3D4);opacity:.3}
.stw-partly .stw-veil{opacity:0}
.stw-drizzle .stw-veil,.stw-rain .stw-veil{background:linear-gradient(#3F4D6B,#76849F);opacity:.45}
.stw-storm .stw-veil{background:linear-gradient(#171E33,#3E4966);opacity:.66}
.stw-snow .stw-veil{background:linear-gradient(#8896B4,#D5DEEC);opacity:.4}
.stw-fog .stw-veil{background:#D9DFE8;opacity:.42}
[data-phase=night] .stw-veil{filter:brightness(.4)}
.stw-cloud{width:52%;left:6%;top:2%;fill:#F3F5FA;opacity:.85;animation:stw-drift 70s linear infinite}
.stw-cloud svg{width:100%;display:block}
.stw-cloud.c2{width:40%;left:45%;top:20%;opacity:.65;animation-duration:100s;animation-delay:-70s}
.stw-cloud.c3{width:62%;left:18%;top:-6%;animation-duration:85s;animation-delay:-45s}
.stw-cloudy .stw-cloud,.stw-snow .stw-cloud{fill:#DDE2EC}
.stw-drizzle .stw-cloud,.stw-rain .stw-cloud{fill:#9AA6BD}
.stw-storm .stw-cloud{fill:#59627C}
[data-phase=night] .stw-cloud{opacity:.28}
@keyframes stw-drift{from{transform:translateX(-160%)}to{transform:translateX(260%)}}
.stw-drop,.stw-flake{left:0;top:-100%;width:100%;height:200%;background-size:50% 25%;animation:stw-fall .75s linear infinite}
.stw-drop.d2{left:-3%;width:106%;background-size:35.34% 16.66%;opacity:.5;animation-duration:1.15s}
.stw-storm .stw-drop.d1{animation-duration:.55s}
.stw-drizzle .stw-drop{opacity:.6;animation-duration:1.5s}
.stw-flake{animation-duration:7s}
.stw-flake.s2{left:-9%;width:118%;opacity:.75;animation-duration:11s;animation-delay:-4s}
@keyframes stw-fall{from{transform:translateY(0)}to{transform:translateY(50%)}}
.stw-sill{left:0;right:0;bottom:0;height:5%;border-radius:50% 50% 0 0/100% 100% 0 0;background:#F7FAFF}
.stw-mist{left:-30%;width:160%;height:34%;background:radial-gradient(closest-side,rgba(236,240,246,.95),rgba(236,240,246,0));animation:stw-mist 22s ease-in-out infinite alternate}
.stw-mist.m1{top:42%}.stw-mist.m2{top:66%;height:42%;animation-duration:31s;animation-direction:alternate-reverse}
[data-phase=night] .stw-mist{opacity:.35}
@keyframes stw-mist{from{transform:translateX(-14%)}to{transform:translateX(14%)}}
.stw-flash{inset:0;background:rgba(225,235,255,.5);opacity:0;animation:stw-flash 13s linear infinite}
.stw-flash svg{position:absolute;inset:0;width:100%;height:100%}
@keyframes stw-flash{0%,90%,94%,100%{opacity:0}90.6%{opacity:.85}91.4%{opacity:.15}92.2%{opacity:.6}}

.stw-card{position:fixed;left:50%;top:50%;translate:-50% -50%;z-index:1500;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;box-sizing:border-box;border-radius:20px;background:#FFF8ED;color:#1C2841;font:14px/1.4 system-ui,sans-serif;box-shadow:0 30px 70px -20px rgba(0,0,0,.65),0 0 0 100vmax rgba(16,20,34,.28);animation:stw-in .22s ease-out}
@keyframes stw-in{from{opacity:0;transform:translateY(10px)}}
.stw-card header{display:flex;align-items:center;justify-content:space-between;padding:12px 12px 12px 18px;background:#1C2841;color:#FFF8ED;border-bottom:3px solid #E35205;font-size:16px}
.stw-card header button{width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:inherit;font:24px/1 system-ui;cursor:pointer}
.stw-card header button:focus-visible{outline:3px solid #E35205}
.stw-body{padding:14px 18px 12px}
.stw-big{display:flex;align-items:center;gap:12px}
.stw-big svg{width:66px;height:66px;flex:none;border-radius:16px;background:#2C3E68}
.stw-big strong{font-size:44px;line-height:1}
.stw-big span{margin-left:auto;font-size:12.5px;color:#4A5468}
.stw-big span b{display:block;font-size:14.5px;color:#C94600}
.stw-sun{display:flex;justify-content:space-between;margin-top:12px;padding:7px 12px;border-radius:10px;background:#F6EBDA;font-size:12.5px}
.stw-card ul{list-style:none;margin:12px 0 8px;padding:0}
.stw-card li{display:grid;grid-template-columns:1fr 32px 82px 58px;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #EBD9BC}
.stw-card li svg{width:32px;height:32px;border-radius:9px;background:#2C3E68}
.stw-card li span{font-size:12.5px;color:#4A5468}
.stw-card em{font-style:normal;font-weight:800;text-align:right;white-space:nowrap}
.stw-card small{margin-left:3px;font-weight:500;opacity:.65}
.stw-card p{margin:0;font-size:11.5px;color:#6B7285}
.stw-card a{color:#C94600}
.st-room.st-moving .stw-fx *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.stw-fx *,.stw-card{animation:none!important}.stw-flash{display:none}}`;

  function assets() {
    if (D.getElementById("stw-css")) return;
    const s = D.createElement("style"); s.id = "stw-css"; s.textContent = CSS; D.head.appendChild(s);
    // otağın indeksi üçün "cloud" ikonu mövcud sprite-a əlavə olunur
    const any = D.getElementById("i-users");
    if (any && !D.getElementById("i-cloud")) any.parentNode.insertAdjacentHTML("beforeend", `<symbol id="i-cloud" viewBox="0 0 24 24"><path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5z"/></symbol>`);
  }

  function mount(roomEl) {
    if (!roomEl || room === roomEl) return;
    room = roomEl; assets();
    const wall = room.querySelector(".st-back");
    if (wall) {
      const make = cls => { const b = D.createElement("button"); b.type = "button"; b.className = "st-obj " + cls; b.dataset.st = "weather"; b.hidden = true; wall.appendChild(b); return b; };
      thermo = make("stw-thermo"); pane = make("stw-pane");
      // pəncərə siçan/toxunuş üçün ikinci hədəfdir; klaviatura və ekran oxuyucu termometrdən istifadə edir
      pane.tabIndex = -1; pane.setAttribute("aria-hidden", "true");
    }
    const wake = () => { if (active()) load(); else if (!H.classList.contains("st-room-on")) close(); };
    new MutationObserver(wake).observe(H, { attributes: true, attributeFilter: ["class"] });
    D.addEventListener("visibilitychange", wake);
    addEventListener("online", () => { failedAt = 0; wake(); });
    // mount anında keş varsa dərhal; sorğu yalnız otaq görünəndə
    const c = cached(); if (c) set(c);
    wake();
  }

  window.STWeather = { mount, open, close, ready: () => !!data, sun: () => data && data.sun, summary };
})();
