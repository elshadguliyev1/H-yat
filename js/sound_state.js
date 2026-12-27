/* Adaptiv səs: oyun vəziyyətindən səs səhnəsini çıxaran saf (pure) funksiyalar + səs kitabxanasının metadata reyestri.
   Burada heç bir səs çalınmır: js/sound.js bu nəticələri dinləyir. Node-da test olunur (tests/run.js).
   - snapshot()          oyunun hazırkı vəziyyətindən yığcam "səs faktları" (P-yə yazmır)
   - emotionScores(s)    9 emosiya: happy, sad, lonely, fear, stress, anger, hope, nostalgia, calm (0..1)
   - nextEmotion(st, s)  histerezis: emosiya hər rübdə atılıb-düşmür
   - weather(s, seed)    mövsüm + şəhər iqlimi + toxumlu variasiya (oyun RNG-sinə toxunmur)
   - location(s, act)    ev, məktəb, iş, xəstəxana, kənd, küçə, həbsxana, toy... (fəaliyyət müvəqqəti üstələyir)
   - ambience(loc, w, tod, s)  qatlar və səviyyələri (qapalı yerdə quş/cırcırama YOXDUR, yağış pəncərədən gəlir)
   - scene(...)          {music, amb, key}: açar dəyişməyəndə musiqi yenidən başlamır
   - diff(prev, cur)     iki vəziyyət arasındakı həyat hadisələri → kiçik musiqi işarələri (toy, doğum, yas, ...)
   - eventCue(e)         hadisə kartının id/ikon/mətnindən tematik işarə
   - LIB                 hər yataq/işarə/ambiyans üçün metadata: kateqoriya, emosiya, hava, məkan, müddət, loop, səviyyə, keçid, fasilə */
"use strict";
var SoundState = (function () {
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const CLOSE = ["ana", "ata", "həyat yoldaşı", "uşaq", "qardaş", "bacı", "nənə", "baba"];
  const CORE = ["ana", "ata", "həyat yoldaşı", "uşaq"];

  // ---------- 1. snapshot: the game → plain facts ----------
  function snapshot(G) {
    G = G || (typeof P !== "undefined" ? P : null);
    if (!G || !G.st) return null;
    const ppl = G.people || [], alive = ppl.filter(p => p.alive);
    const has = r => alive.some(p => p.role === r);
    const ymd = G.day != null && typeof Cal !== "undefined" ? Cal.toYMD(G.day) : { y: 2000, m: 6, d: 15 };
    const spouse = alive.find(p => p.role === "həyat yoldaşı"), lover = alive.find(p => p.role === "sevgili");
    const friends = alive.filter(p => p.role === "dost" && p.rel >= 50).length;
    const kidsHome = alive.filter(p => p.role === "uşaq" && p.age < 18).length;
    const parentsHome = G.age < 24 && (has("ana") || has("ata"));
    const deaths = ppl.filter(p => !p.alive && CLOSE.includes(p.role) && p.died != null).map(p => ({ id: p.id, role: p.role, at: p.died }));
    let prison = false; try { prison = typeof inPrison === "function" ? !!inPrison() : !!(G.legal && G.legal.prison && !G.legal.prison.released); } catch (e) { prison = false; }
    let preg = false; try { preg = typeof pregnant === "function" ? !!pregnant() : !!(G.preg && !G.preg.done); } catch (e) { preg = false; }
    let kind = "paytaxt"; try { kind = typeof place === "function" ? place().kind : "paytaxt"; } catch (e) { kind = "paytaxt"; }
    const debt = (G.loans || []).reduce((x, l) => x + (l.left || 0), 0);
    const rels = {}; for (const p of alive) if (CLOSE.includes(p.role) || p.role === "sevgili") rels[p.id] = Math.round(p.rel || 0);
    return {
      id: G.id || "x", age: G.age || 0, q: G.q || 0, day: G.day || 0, month: ymd.m, dom: ymd.d, year: ymd.y, alive: G.alive !== false,
      happy: G.st.happy, health: G.st.health, money: G.money || 0, debt,
      city: G.abroad ? G.abroad.city : G.city, abroad: !!G.abroad, kind, homesick: G.emig ? G.emig.home || 0 : 0,
      spouse: spouse ? spouse.id : null, spouseRel: spouse ? spouse.rel : 0, lover: lover ? lover.id : null,
      exes: ppl.filter(p => /^keçmiş (həyat yoldaşı|sevgili)/.test(p.role)).length,
      kids: ppl.filter(p => p.role === "uşaq").map(p => p.id), kidsHome, friends, parentsHome,
      alone: !spouse && !kidsHome && !parentsHome && (G.age || 0) >= 18,
      deaths, rels, prison, army: !!(G.army && !G.army.done), preg, legal: !!(G.legal && G.legal.case),
      job: G.job && !G.job.susp ? G.job.id : null, jobLv: G.job ? G.job.lv || 0 : 0, biz: !!(G.job && G.job.id === "biznes"),
      retired: !!(G.flags && G.flags.teqaud != null), degree: G.edu ? G.edu.degree || null : null, edu: G.edu ? G.edu.stage : null,
      fame: G.fame || 0
    };
  }

  // ---------- 2. emotions ----------
  const EMOTIONS = ["happy", "sad", "lonely", "fear", "stress", "anger", "hope", "nostalgia", "calm"];
  const VALENCE = { happy: 1, hope: 0.7, calm: 0.5, nostalgia: 0.1, lonely: -0.5, sad: -0.8, stress: -0.5, anger: -0.7, fear: -0.9 };
  function grief(s) { let g = 0; for (const d of s.deaths || []) { const yrs = s.age - d.at; if (yrs < 0 || yrs > 2) continue; const w = CORE.includes(d.role) ? 1 : 0.6; g = Math.max(g, w * (yrs <= 0 ? 1 : yrs === 1 ? 0.65 : 0.3)); } return g; }
  function emotionScores(s, prev) {
    const h = s.happy, hp = s.health, adult = s.age >= 18;
    const g = grief(s), broke = adult && s.money < 0 ? clamp01(-s.money / 4000 + 0.3) : 0;
    const debtP = adult && s.debt > 0 ? clamp01(s.debt / Math.max(6000, (s.money > 0 ? s.money : 0) * 3)) * 0.5 : 0;
    const jobless = adult && s.age < 60 && !s.job && !s.retired && s.edu !== "uni" && s.edu !== "magistr" && !s.army && !s.prison ? 0.25 : 0;
    const coldRel = Object.values(s.rels || {}).filter(r => r < 20).length;
    const rise = prev ? h - prev.happy : 0;
    const sc = {
      happy: clamp01((h - 52) / 40) * 0.8 + (s.spouse && s.spouseRel >= 70 ? 0.1 : 0) + (s.lover ? 0.08 : 0) - g * 0.6,
      sad: clamp01((50 - h) / 35) * 0.7 + g * 0.9,
      lonely: adult ? clamp01((s.alone ? 0.35 : 0) + (s.friends === 0 ? 0.15 : 0) + (s.abroad ? clamp01(s.homesick / 100) * 0.35 : 0) + (s.age >= 65 && !s.spouse ? 0.2 : 0) - (s.lover ? 0.2 : 0)) * (h < 70 ? 1 : 0.5) : 0,
      fear: (s.prison ? 0.55 : 0) + (hp < 25 ? clamp01((25 - hp) / 15) * 0.7 + 0.2 : 0) + (s.legal ? 0.25 : 0) + (s.army ? 0.12 : 0),
      stress: broke * 0.7 + debtP + jobless + (hp >= 25 && hp < 45 ? 0.2 : 0) + (s.kidsHome >= 3 ? 0.1 : 0),
      anger: clamp01(coldRel * 0.22) * (h < 60 ? 1 : 0.4),
      hope: (s.preg ? 0.45 : 0) + (rise >= 12 && h >= 45 ? 0.45 : 0) + (prev && prev.prison && !s.prison ? 0.5 : 0) + (prev && !prev.job && s.job ? 0.35 : 0),
      nostalgia: s.age >= 58 ? 0.3 + clamp01((s.age - 58) / 30) * 0.45 + (s.retired ? 0.08 : 0) : s.abroad ? clamp01(s.homesick / 100) * 0.4 : 0,
      calm: 0.32 + (h >= 60 && hp >= 55 && !broke ? 0.15 : 0) + (s.retired ? 0.1 : 0)
    };
    for (const k of EMOTIONS) sc[k] = Math.round(clamp01(sc[k]) * 1000) / 1000;
    return sc;
  }
  const top = sc => EMOTIONS.reduce((b, k) => sc[k] > sc[b] ? k : b, "calm");
  // st = {emo, pend, n, qk, prev}; returns a new state. Evaluated once per game quarter (or when forced by a major event)
  const MARGIN = 0.12, URGENT = 0.8, CONFIRM = 2;
  function nextEmotion(st, s, force) {
    st = st || {}; const qk = s.id + ":" + (s.age * 4 + s.q);
    if (st.qk === qk && !force) return st;
    const sc = emotionScores(s, st.prev), best = top(sc);
    const out = { emo: st.emo, pend: st.pend, n: st.n || 0, qk, prev: s, scores: sc, changed: false };
    if (!st.emo || st.id !== s.id) { out.emo = best; out.pend = null; out.n = 0; out.changed = true; }
    else if (best === st.emo) { out.pend = null; out.n = 0; }
    else if (sc[best] >= URGENT && sc[best] > sc[st.emo] + 0.05) { out.emo = best; out.pend = null; out.n = 0; out.changed = true; }
    else if (sc[best] > sc[st.emo] + MARGIN) {
      out.n = st.pend === best ? (st.n || 0) + 1 : 1; out.pend = best;
      if (out.n >= CONFIRM || force) { out.emo = best; out.pend = null; out.n = 0; out.changed = true; }
    } else { out.pend = null; out.n = 0; }
    out.id = s.id;
    return out;
  }

  // ---------- 3. weather ----------
  // seasonal odds [winter, spring, summer, autumn]: r rain, s snow, w wind, h heat; "storm" = chance a rain is heavy
  const CLIMATES = {
    absheron: { d: "Bakı küləyi: xəzri və gilavar", r: [.32, .22, .05, .3], s: [.08, 0, 0, 0], w: [.55, .5, .4, .5], h: [0, .1, .7, .1], storm: .3 },
    subtropic: { d: "Lənkəran: yağışlı, rütubətli", r: [.55, .5, .2, .6], s: [.03, 0, 0, 0], w: [.2, .15, .1, .2], h: [0, .05, .45, .05], storm: .45 },
    mountain: { d: "Dağ: qarlı qış, sərin yay", r: [.15, .45, .25, .38], s: [.6, .1, 0, .08], w: [.35, .3, .15, .3], h: [0, 0, .15, 0], storm: .35 },
    continental: { d: "Aran: isti yay, soyuq qış", r: [.25, .35, .1, .3], s: [.25, .02, 0, .02], w: [.3, .3, .2, .3], h: [0, .1, .75, .08], storm: .3 },
    oceanic: { d: "Yağışlı dəniz iqlimi", r: [.62, .52, .38, .62], s: [.06, 0, 0, 0], w: [.4, .32, .2, .4], h: [0, 0, .08, 0], storm: .25 },
    cold: { d: "Sərt qış", r: [.06, .35, .35, .45], s: [.75, .2, 0, .2], w: [.35, .3, .15, .3], h: [0, 0, .15, 0], storm: .3 },
    desert: { d: "Səhra: 45 dərəcə yay", r: [.06, .03, 0, .02], s: [0, 0, 0, 0], w: [.3, .3, .3, .25], h: [.2, .6, 1, .6], storm: .5 },
    humid: { d: "Rütubətli: yağışlı yay, tayfunlar", r: [.2, .4, .55, .45], s: [.08, 0, 0, 0], w: [.25, .25, .25, .35], h: [0, .1, .7, .15], storm: .45 },
    mediterranean: { d: "Aralıq dənizi: yağışlı qış, quru yay", r: [.45, .3, .04, .35], s: [.03, 0, 0, 0], w: [.35, .25, .2, .3], h: [0, .1, .65, .1], storm: .3 }
  };
  const CITY_CLIMATE = {
    "Bakı": "absheron", "Sumqayıt": "absheron", "Xaçmaz": "continental", "Lənkəran": "subtropic", "Astara": "subtropic", "Lerik": "mountain",
    "Quba": "mountain", "Qusar": "mountain", "Qəbələ": "mountain", "Şəki": "mountain", "Zaqatala": "mountain", "Qax": "mountain", "İsmayıllı": "mountain",
    "Gədəbəy": "mountain", "Şuşa": "mountain", "Şamaxı": "mountain", "Tovuz": "continental", "Gəncə": "continental", "Mingəçevir": "continental",
    "Şirvan": "continental", "Naxçıvan": "continental",
    "London": "oceanic", "Batumi": "subtropic", "Moskva": "cold", "Sankt-Peterburq": "cold", "Toronto": "cold", "Dubay": "desert", "Tokio": "humid",
    "Hyuston": "humid", "Nyu-York": "continental", "Berlin": "oceanic", "Münhen": "continental", "Paris": "oceanic", "İstanbul": "mediterranean",
    "İzmir": "mediterranean", "Ankara": "continental", "Tbilisi": "continental"
  };
  const COAST = new Set(["Bakı", "Sumqayıt", "Lənkəran", "Astara", "Xaçmaz", "Batumi", "İstanbul", "İzmir", "Dubay", "Nyu-York", "Tokio", "Sankt-Peterburq", "Hyuston", "Toronto"]);
  const season = m => m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
  const SI = { winter: 0, spring: 1, summer: 2, autumn: 3 };
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // stable within one game quarter (same seed → same weather); audio-only randomness, never the game's RNG
  function weather(s, seed) {
    const ss = season(s.month), i = SI[ss], C = CLIMATES[CITY_CLIMATE[s.city] || "continental"];
    const r = mulberry(seed != null ? seed : hash(s.id + ":" + s.year + ":" + s.month)), x = r(), y = r(), z = r();
    let kind = "clear", rain = 0, snow = 0, wind = 0, thunder = false;
    if (x < C.s[i]) { snow = 0.4 + y * 0.6; kind = snow > 0.75 && z < 0.6 ? "snowstorm" : "snow"; wind = kind === "snowstorm" ? 0.85 : 0.15; }
    else if (x < C.s[i] + C.r[i]) { rain = y < C.storm ? 0.75 + z * 0.25 : 0.3 + z * 0.35; kind = rain >= 0.7 ? "heavy_rain" : "rain"; thunder = kind === "heavy_rain" && ss !== "winter"; wind = rain * 0.4; }
    else if (y < C.w[i]) { wind = 0.45 + z * 0.5; kind = wind > 0.75 ? "storm" : "windy"; }
    else if (z < C.h[i]) { kind = "hot"; wind = 0.1; }
    else wind = 0.1 + z * 0.2;
    const temp = kind === "hot" ? "hot" : ss === "winter" ? "cold" : ss === "summer" ? "warm" : "mild";
    return { kind, season: ss, rain: +rain.toFixed(2), snow: +snow.toFixed(2), wind: +wind.toFixed(2), thunder, temp, coast: COAST.has(s.city), climate: CITY_CLIMATE[s.city] || "continental" };
  }
  const timeOfDay = hour => hour < 5 || hour >= 22 ? "night" : hour < 11 ? "morning" : hour < 17 ? "day" : "evening";

  // ---------- 4. location ----------
  const INDOOR = new Set(["home", "school", "uni", "work", "restaurant", "hospital", "mall", "prison", "wedding", "transport", "barracks"]);
  // what an action or an event category takes you to (for ~a minute of ambience)
  const ACT_LOC = [
    [/restoran|karaoke|kafe|s_yemek|kohne_dost/, "restaurant"], [/hekim|muayine|kurort|xeste|hospital/, "hospital"], [/deniz|beach|cimer/, "beach"],
    [/futbol|sport|yaris|stadion|konsert|q_zal/, "stadium"], [/toy|adgunu/, "wedding"], [/seyahet|w_gez|metro|avtobus/, "transport"],
    [/piknik|nerd|park|s_agac|gezinti|baby_walk|dag/, "park"], [/^is$|^is_|ofis|kod|biznes|work/, "work"], [/al_kicik|^al$|shop|bazar|wish/, "mall"],
    [/oxu|ders|dil|kurs/, "home"], [/aile|qonaq|qohum|baby_hold|post|meditasiya/, "home"]
  ];
  const CAT_LOC = { school: "school", education: "school", career: "work", work: "work", prison: "prison", military: "barracks", health: "hospital" };
  function actLocation(id, cat) {
    if (cat && CAT_LOC[cat]) return CAT_LOC[cat];
    for (const [rx, l] of ACT_LOC) if (rx.test(id || "")) return l;
    return null;
  }
  function location(s, w, tod, act) {
    if (s.prison) return "prison";
    if (s.army) return "barracks";
    if (s.health < 22) return "hospital";
    if (act) return act;
    // a house in a district town: in kind weather life happens in the yard
    if (s.kind === "rayon" && !s.abroad && w && ["clear", "hot", "windy"].includes(w.kind) && tod !== "night" && w.season !== "winter") return "village";
    return "home";
  }

  // ---------- 5. ambience mix ----------
  function ambience(loc, w, tod, s) {
    const L = {}, add = (k, v) => { if (v > 0.01) L[k] = Math.round(Math.min(1, (L[k] || 0) + v) * 100) / 100; };
    const indoor = INDOOR.has(loc), warm = w.season === "summer" || (w.season === "spring" && w.temp !== "cold") || w.season === "autumn" && w.temp === "warm";
    const night = tod === "night", eve = tod === "evening";
    if (indoor) {
      if (w.rain) add("rain_window", 0.35 + w.rain * 0.6);
      if (w.rain >= 0.7) add("drip", 0.35);
      if (w.thunder) add("thunder", 0.45);
      if (w.wind >= 0.45 || w.kind === "snowstorm") add("wind_window", w.wind * 0.8);
      ({
        home: () => { add("room", 0.55); if (s && s.alone && !night) add("clock", 0.45); if (!s || !s.alone) { add("kitchen", tod === "morning" || eve ? 0.35 : tod === "day" ? 0.22 : 0); if (eve) add("tv", 0.3); } if (night) add("clock", 0.3); },
        school: () => { add("room", 0.4); add("children", 0.55); }, uni: () => { add("room", 0.4); add("crowd", 0.35); },
        work: () => { add("room", 0.45); add("office", 0.55); }, restaurant: () => { add("crowd", 0.55); add("cutlery", 0.5); add("room", 0.3); },
        hospital: () => { add("room", 0.5); add("monitor", 0.45); add("crowd", 0.12); }, mall: () => { add("crowd", 0.6); add("room", 0.25); },
        prison: () => { add("room", 0.6); add("prison", 0.6); }, wedding: () => { add("crowd", 0.7); add("claps", 0.35); },
        transport: () => { add("transport", 0.7); add("crowd", 0.18); }, barracks: () => { add("room", 0.4); add("wind_breeze", 0.25); add("crowd", 0.15); }
      })[loc]();
      return L;
    }
    // outdoors: weather is heard directly
    if (w.rain) add(w.rain >= 0.7 ? "rain_heavy" : "rain", 0.4 + w.rain * 0.6);
    if (w.thunder) add("thunder", 0.7);
    if (w.kind === "snowstorm") add("storm", 0.85);
    else if (w.kind === "storm") add("storm", 0.6 + w.wind * 0.3);
    else if (w.wind >= 0.45) add("wind_strong", w.wind);
    else if (w.wind > 0.05) add("wind_breeze", 0.3 + w.wind);
    if (w.season === "winter" || w.snow) add("winter_air", w.snow ? 0.6 : 0.35);
    const fauna = !w.rain && w.kind !== "snowstorm" && w.kind !== "storm";
    const birds = fauna && !night && w.season !== "winter" ? (tod === "morning" ? 0.7 : eve ? 0.3 : 0.45) : 0;
    const crickets = fauna && warm && (night || eve) ? (night ? 0.7 : 0.55) : 0;
    const cicadas = fauna && w.season === "summer" && (tod === "day") && w.temp === "hot" ? 0.5 : fauna && w.season === "summer" && tod === "day" ? 0.25 : 0;
    const OUT = {
      street: () => { add("traffic", night ? 0.35 : 0.65); add("crowd", night ? 0 : 0.2); add("birds", birds * 0.3); if (w.coast && w.wind >= 0.45) add("sea", 0.15); },
      village: () => { add("field", 0.4); add("birds", birds); add("crickets", crickets); add("cicadas", cicadas); add("farm", night ? 0.15 : 0.45); },
      park: () => { add("birds", birds * 0.9); add("trees", 0.35 + w.wind * 0.4); add("children", night ? 0 : 0.2); add("crickets", crickets * 0.7); add("traffic", 0.12); },
      beach: () => { add("sea", 0.8); add("gulls", night ? 0 : 0.35); add("crowd", tod === "day" && w.season === "summer" ? 0.2 : 0); },
      stadium: () => { add("stadium", 0.75); add("crowd", 0.3); }
    };
    (OUT[loc] || OUT.street)();
    if (loc === "village" || loc === "park") { if (w.wind >= 0.3) add("trees", w.wind * 0.5); }
    return L;
  }

  // ---------- 6. music bed for an emotion and a life stage ----------
  const stageOf = a => a < 13 ? "child" : a < 30 ? "youth" : a < 60 ? "adult" : "old";
  function bedFor(emo, age) { return emo + "_" + stageOf(age); }
  function scene(s, emoSt, w, tod, act) {
    const emo = emoSt && emoSt.emo || "calm", loc = location(s, w, tod, act);
    const amb = ambience(loc, w, tod, s), music = bedFor(emo, s.age);
    // the key ignores level fractions so tiny score drifts never restart anything
    return { music, emo, loc, weather: w.kind, season: w.season, tod, amb, key: music + "|" + loc + "|" + w.kind + "|" + tod };
  }

  // ---------- 7. life events between two snapshots ----------
  const crossed = (a, b, m, d) => { if (!a || !b || b.day <= a.day) return false; for (let y = a.year; y <= b.year; y++) { const t = Date.UTC(y, m - 1, d) / 864e5; if (t > a.day && t <= b.day) return true; } return false; };
  function diff(a, b) {
    const out = [];
    if (!a || !b || a.id !== b.id) return out;
    const add = (id, why) => { if (!out.some(x => x.id === id)) out.push({ id, why }); };
    if (b.spouse && b.spouse !== a.spouse) add("wedding", "yeni həyat yoldaşı");
    else if (b.lover && b.lover !== a.lover) add("romance", "yeni sevgili");
    if (b.exes > a.exes && a.spouse && !b.spouse) add("divorce", "ayrılıq");
    else if (b.exes > a.exes) add("heartbreak", "ayrılıq");
    if (b.kids.length > a.kids.length) add("birth", "yeni körpə");
    const newDeaths = b.deaths.filter(d => !a.deaths.some(x => x.id === d.id));
    if (newDeaths.length) add("funeral", newDeaths[0].role);
    for (const [id, r] of Object.entries(b.rels)) { const r0 = a.rels[id]; if (r0 == null) continue; if (r0 < 35 && r >= r0 + 18) add("reconcile", id); else if (r <= r0 - 15 && r < 45) add("argument", id); }
    if (!a.prison && b.prison) add("crisis", "həbs");
    else if (a.prison && !b.prison) add("hope_rise", "azadlıq");
    if (a.health >= 25 && b.health < 25) add("crisis", "ağır xəstəlik");
    if (a.job && !b.job && !b.retired && b.age < 62) add("job_loss", a.job);
    else if (b.job && b.job === a.job && b.jobLv > a.jobLv) add(b.biz ? "business" : "career", "irəliləyiş");
    else if (b.job && !a.job && a.age >= 17) add("career", "yeni iş");
    if (b.degree && b.degree !== a.degree) add("graduation", b.degree);
    if (!a.retired && b.retired) add("old_age", "təqaüd");
    if (b.age > a.age && b.age >= 60 && b.age % 10 === 0) add("old_age", "yubiley");
    if (b.age > a.age && [10, 18, 30, 40, 50].includes(b.age)) add("birthday", b.age);
    const dm = b.money - a.money;
    if (b.biz && dm >= Math.max(5000, Math.abs(a.money) * 0.5)) add("business", dm);
    else if (dm >= Math.max(2500, Math.abs(a.money) * 0.6) && b.age >= 16) add("good_news", dm);
    if (a.money >= 0 && b.money < -1500) add("crisis", "borc");
    if (crossed(a, b, 3, 20)) add("novruz", "Novruz");
    if (crossed(a, b, 12, 31)) add("newyear", "Yeni il");
    return out;
  }
  // an event card: theme from its id, icon, category and text
  // Azerbaijani letters are not "word" characters for \b: whole words are matched with explicit letter classes (no lookbehind, for old Safari)
  const LT = "a-zA-ZçəğıöşüÇƏĞIİÖŞÜ", wd = (w, f) => new RegExp("(^|[^" + LT + "])(" + w + ")", f || "i");
  const EV_RX = [
    [/nisan|nişan|elci|elçi|evlilik_teklif|üzük|💍/i, "proposal"], [/toy(?!uq)|💒|👰|🤵/i, "wedding"], [/novruz|səməni|semeni|tonqal/i, "novruz"],
    [/yeni_il|yeni il|🎄|🎆|şaxta baba/i, "newyear"], [/bayram|ramazan|qurban|🕌/i, "bayram"], [/dogum|doğum|doğuldu|körpə|👶|🍼/i, "birth"],
    [wd("yası?(?![" + LT + "])|vefat|vəfat|dəfn|rəhmət|dünyasını dəyiş|🕯️|⚰️"), "funeral"], [/bosan|boşan|💔/i, "heartbreak"], [/barışd|barışı|barış[ ._]|baris/i, "reconcile"],
    [wd("mübahisə|mubahise|dava(?!m)|küsdü|küsül|kus_|qalmaqal"), "argument"], [/diplom|məzun|mezun|buraxılış|🎓/i, "graduation"], [/sevgi|romant|💕|💘/i, "romance"],
    [/ad ?günü|adgunu|🎂/i, "birthday"], [/çempion|qalib gəl|medal|🏆|🥇/i, "career"]
  ];
  function eventCue(e) {
    if (!e) return null;
    const str = [e.id, e.icon, e.cat, typeof e.t === "string" ? e.t : Array.isArray(e.t) ? e.t[0] : ""].join(" ");
    for (const [rx, id] of EV_RX) if (rx.test(str)) return id;
    if (e.tone === "dramatic") return "decision";
    return null;
  }
  // a log line (outcome text) → theme; used for results written after a choice
  function textCue(t) { for (const [rx, id] of EV_RX) if (rx.test(t || "")) return id; return null; }

  // ---------- 8. library: metadata for every bed, cue and ambience layer ----------
  // cat: music_bed | cue | stinger | ambience; tr: crossfade seconds; cd: cooldown seconds; vol: base level; loop; dur: seconds (beds: endless)
  const B = (emo, style, mode, extra) => Object.assign({ cat: "music_bed", emo: [emo], style, mode, loop: true, dur: 0, vol: 0.8, tr: 5, weather: "any", loc: "any" }, extra || {});
  const BEDS = {
    happy: B("happy", "fusion", "rast", { root: 146.83, bpm: 76, bright: 0.85 }), sad: B("sad", "piano", "shur", { root: 146.83, bpm: 52, bright: 0.45 }),
    lonely: B("lonely", "piano", "bayati", { root: 164.81, bpm: 46, bright: 0.35, sparse: 0.55 }), fear: B("fear", "drone", "segah", { root: 110, bpm: 40, bright: 0.25, vol: 0.6 }),
    stress: B("stress", "pulse", "cahargah", { root: 130.81, bpm: 84, bright: 0.45, vol: 0.6 }), anger: B("anger", "tremolo", "cahargah", { root: 110, bpm: 64, bright: 0.35, vol: 0.6 }),
    hope: B("hope", "pad_piano", "rast", { root: 164.81, bpm: 60, bright: 0.7 }), nostalgia: B("nostalgia", "nostalgia", "segah", { root: 130.81, bpm: 54, bright: 0.5 }),
    calm: B("calm", "ambient", "shur", { root: 146.83, bpm: 50, bright: 0.55 })
  };
  const STAGE_ADJ = { child: { oct: 1, tempo: 1.12, bright: 0.12, box: true }, youth: { oct: 0, tempo: 1.05, bright: 0.05 }, adult: { oct: 0, tempo: 1, bright: 0 }, old: { oct: -0.5, tempo: 0.88, bright: -0.1 } };
  function bedSpec(id) { const [emo, stg] = String(id).split("_"); const b = BEDS[emo] || BEDS.calm, a = STAGE_ADJ[stg] || STAGE_ADJ.adult; return Object.assign({}, b, { id, emoId: emo, stage: stg || "adult", root: b.root * Math.pow(2, a.oct), bpm: b.bpm * a.tempo, bright: clamp01(b.bright + a.bright), box: !!a.box }); }
  const C = (emo, dur, cd, pri, extra) => Object.assign({ cat: "cue", emo, dur, cd, pri, loop: false, vol: 0.85, tr: 3, weather: "any", loc: "any" }, extra || {});
  const CUES = {
    proposal: C(["romance", "hope"], 30, 240, 6, { mode: "bayati", d: "Elçilik / nişan: isti, romantik" }), romance: C(["romance"], 24, 300, 4, { mode: "bayati" }),
    wedding: C(["happy", "celebration"], 50, 300, 8, { mode: "rast", amb: { crowd: 0.7, claps: 0.5 } }), birth: C(["tender", "hope"], 34, 300, 8, { mode: "rast" }),
    funeral: C(["grief"], 48, 400, 9, { mode: "segah" }), divorce: C(["sad"], 30, 300, 7, { mode: "shur" }), heartbreak: C(["sad"], 24, 300, 6, { mode: "shur" }),
    reconcile: C(["warm", "hope"], 24, 200, 5, { mode: "rast" }), argument: C(["tension"], 18, 150, 4, { mode: "cahargah", vol: 0.6 }),
    graduation: C(["pride", "hope"], 26, 300, 6, { mode: "rast" }), career: C(["pride"], 16, 240, 5, { mode: "rast" }), business: C(["pride", "happy"], 20, 300, 5, { mode: "rast" }),
    job_loss: C(["sad", "stress"], 22, 300, 6, { mode: "shur" }), crisis: C(["fear", "tension"], 26, 240, 8, { mode: "segah", vol: 0.7 }),
    good_news: C(["happy"], 7, 120, 3, { cat: "stinger", mode: "rast" }), decision: C(["tension"], 10, 90, 2, { cat: "stinger", mode: "segah", vol: 0.55 }),
    hope_rise: C(["hope"], 20, 300, 6, { mode: "rast" }), birthday: C(["happy"], 14, 300, 3, { mode: "rast" }), old_age: C(["nostalgia"], 40, 600, 6, { mode: "segah" }),
    novruz: C(["celebration"], 40, 600, 5, { mode: "rast", amb: { crowd: 0.35 } }), newyear: C(["celebration"], 30, 600, 5, { mode: "shur" }),
    bayram: C(["celebration", "warm"], 32, 600, 5, { mode: "rast", amb: { crowd: 0.3 } }), family: C(["warm", "happy"], 24, 300, 4, { mode: "rast" }),
    end: C(["nostalgia", "grief"], 60, 900, 9, { mode: "segah" })
  };
  const A = (d, weather, loc, extra) => Object.assign({ cat: "ambience", d, weather, loc, loop: true, dur: 0, vol: 0.6, tr: 4, cd: 0 }, extra || {});
  const AMB = {
    rain: A("Yumşaq yağış", "rain", "outdoor"), rain_heavy: A("Güclü yağış", "heavy_rain", "outdoor", { vol: 0.75 }), rain_window: A("Pəncərəyə dəyən yağış", "rain", "indoor", { vol: 0.55 }),
    drip: A("Damcılar", "heavy_rain", "any", { vol: 0.4 }), thunder: A("Uzaq göy gurultusu", "heavy_rain", "any", { vol: 0.6, loop: false }),
    wind_breeze: A("Meh", "clear", "outdoor", { vol: 0.4 }), wind_strong: A("Güclü külək (xəzri)", "windy", "outdoor", { vol: 0.65 }), storm: A("Fırtına / çovğun", "storm", "outdoor", { vol: 0.7 }),
    trees: A("Ağaclarda külək", "windy", "outdoor", { vol: 0.4 }), wind_window: A("Pəncərədə vıyıltı", "windy", "indoor", { vol: 0.4 }),
    winter_air: A("Soyuq qış havası, qarın sükutu", "snow", "outdoor", { vol: 0.35 }), birds: A("Quşlar", "clear", "outdoor", { vol: 0.4 }),
    crickets: A("Cırcıramalar", "clear", "outdoor", { vol: 0.4 }), cicadas: A("Yay həşəratları (ziyilti)", "hot", "outdoor", { vol: 0.3 }),
    traffic: A("Uzaq nəqliyyat", "any", "street", { vol: 0.5 }), crowd: A("Camaat uğultusu", "any", "any", { vol: 0.45 }), transport: A("Avtobus / metro", "any", "transport", { vol: 0.55 }),
    farm: A("Kənd: xoruz, qoyun, it", "clear", "village", { vol: 0.4 }), field: A("Tarlada külək", "any", "village", { vol: 0.35 }),
    room: A("Otaq səsi", "any", "indoor", { vol: 0.3 }), kitchen: A("Mətbəx", "any", "home", { vol: 0.35 }), tv: A("Qonşu otaqda televizor", "any", "home", { vol: 0.25 }),
    clock: A("Divar saatı", "any", "home", { vol: 0.25 }), children: A("Uşaq səsləri", "any", "school", { vol: 0.35 }), office: A("Ofis: klaviatura, kondisioner", "any", "work", { vol: 0.35 }),
    cutlery: A("Qab-qacaq, çəngəl-bıçaq", "any", "restaurant", { vol: 0.35 }), monitor: A("Xəstəxana monitoru", "any", "hospital", { vol: 0.25 }),
    prison: A("Həbsxana: uzaq qapılar, əks-səda", "any", "prison", { vol: 0.4 }), claps: A("Əl çalma", "any", "wedding", { vol: 0.4 }),
    sea: A("Dəniz dalğaları", "any", "beach", { vol: 0.55 }), gulls: A("Qağayılar", "clear", "beach", { vol: 0.3 }), stadium: A("Stadion", "any", "stadium", { vol: 0.55 })
  };
  const LIB = { beds: BEDS, cues: CUES, amb: AMB, stage: STAGE_ADJ };

  return { snapshot, emotionScores, nextEmotion, EMOTIONS, VALENCE, grief, weather, CLIMATES, CITY_CLIMATE, season, timeOfDay, hash, mulberry,
    location, actLocation, INDOOR, ambience, scene, bedFor, bedSpec, stageOf, diff, eventCue, textCue, LIB };
})();
if (typeof module !== "undefined") module.exports = SoundState;
