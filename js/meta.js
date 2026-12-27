/* Meta layer: first experience and coming back.
   - Achievements (data/achievements.json): checked on birthdays, choices and death; kept across lives (DB meta "meta",
     mirrored to localStorage). Points from achievements and goals unlock a family heritage ("İrs") for new lives.
   - Personal goals: 3 offers at the start of a life and every 10 years; finishing one gives happiness, a memory and points.
   - "Günün hadisəsi": one special event per real day (chosen from the real date, the same for everybody), with a streak
     that strengthens its effect and gives an extra action this quarter.
   - Tutorial (spotlight, shown once), achievements collection and all-lives records screens.
   Game logic here never calls R(): goal offers use a local hash of the life's seed, so the seeded game is untouched. */
"use strict";

const Meta = (() => {
  let D = { rarity: {}, cats: {}, achievements: [], daily: [] }, byId = {};
  const KEY = "meta", LS = "heyat-meta";
  const blank = () => ({ v: 1, ach: {}, tut: false, livesN: 0, gpts: 0, daily: { last: null, streak: 0, best: 0, total: 0 }, lives: {} });
  let M = blank(), saveTimer = null;

  // ---------- storage ----------
  function normalize(x) {
    const b = blank();
    if (!x || typeof x !== "object" || Array.isArray(x)) return b;
    const o = Object.assign(b, x);
    if (!o.ach || typeof o.ach !== "object" || Array.isArray(o.ach)) o.ach = {};
    if (!o.lives || typeof o.lives !== "object" || Array.isArray(o.lives)) o.lives = {};
    const d = o.daily && typeof o.daily === "object" ? o.daily : {};
    o.daily = { last: Number.isFinite(d.last) ? d.last : null, streak: +d.streak || 0, best: +d.best || 0, total: +d.total || 0 };
    o.livesN = +o.livesN || 0; o.gpts = +o.gpts || 0; o.tut = !!o.tut;
    return o;
  }
  function persist(now) {
    if (typeof clearTimeout !== "undefined") clearTimeout(saveTimer);
    const run = () => {
      try { localStorage.setItem(LS, JSON.stringify(M)); } catch (e) {}
      if (typeof DB !== "undefined" && DB.setMeta) try { DB.setMeta(KEY, JSON.parse(JSON.stringify(M))).catch(() => {}); } catch (e) {}
    };
    if (typeof setTimeout === "undefined") return; // headless (tests): memory only
    if (now) run(); else saveTimer = setTimeout(run, 200);
  }
  function setData(d) {
    D = Object.assign({ rarity: {}, cats: {}, achievements: [], daily: [] }, d || {});
    byId = Object.fromEntries(D.achievements.map(a => [a.id, a]));
  }
  async function load() {
    try { const r = await fetch("data/achievements.json"); if (r.ok) setData(await r.json()); } catch (e) { console.warn("nailiyyətlər yüklənmədi", e); }
    let x = null;
    try { if (typeof DB !== "undefined") x = await DB.getMeta(KEY); } catch (e) {}
    if (!x) try { x = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) {}
    M = normalize(x);
    try { // older saves: count lives that existed before this layer
      if (typeof DB !== "undefined") { const n = (await DB.listLives()).length + (await DB.listArchive()).length; if (n > M.livesN) M.livesN = n; }
    } catch (e) {}
    checkAll(); persist(true);
    return M;
  }

  // ---------- helpers ----------
  const hash = s => { let h = 2166136261 >>> 0; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const lrng = seed => { let t = seed >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
  const cl = v => Math.max(0, Math.min(100, v));
  const debt = () => (P.loans || []).reduce((a, l) => a + (l.left || 0), 0);
  const worth = () => Math.round(P.money + (P.assets || []).reduce((a, x) => a + (x.value || 0), 0) - debt());
  const jobsAll = () => [P.job && P.job.id, ...(P.jobs || []).map(j => j.id)].filter(Boolean);
  const alive = r => P.people.filter(p => p.role === r && p.alive);
  const convicted = () => typeof everConvicted === "function" && everConvicted();
  const tr = k => (P.tr && P.tr[k] != null ? P.tr[k] : 50);
  const all = (o, f) => Object.entries(o).every(([k, v]) => f(k, v));
  const kidsN = () => P.people.filter(p => p.role === "uşaq").length;
  const grandN = () => P.people.filter(p => p.role === "nəvə").length;
  const married = () => !!alive("həyat yoldaşı").length;

  // ---------- achievement conditions (all keys AND; "any": OR of sub-conditions) ----------
  const FN = {
    tersine: () => ["polis", "herbci", "xilasedici"].includes(P.dream) && convicted()
  };
  const COND = {
    dead: v => !P.alive === !!v,
    age_gte: n => P.age >= n, age_lt: n => P.age < n,
    stat_gte: o => all(o, (k, v) => (P.st[k] || 0) >= v),
    trait_gte: o => all(o, (k, v) => tr(k) >= v),
    gpa_gte: n => (P.edu.gpa || 0) >= n && ["mekteb", "bitdi", "uni", "magistr"].includes(P.edu.stage) && P.edu.grade > 0,
    money_gte: n => worth() >= n, money_lte: n => worth() <= n, debt_gte: n => debt() >= n,
    fame_gte: n => (P.fame || 0) >= n,
    followers_gte: n => !!P.soc && Math.max(P.soc.followers, P.stats.maxFollowers || 0) >= n,
    verified: v => !!(P.soc && P.soc.verified) === v,
    flag: f => [].concat(f).every(x => P.flags[x] != null),
    has: r => [].concat(r).every(x => alive(x).length > 0),
    has_any: r => [].concat(r).some(x => alive(x).length > 0),
    rel_gte: o => all(o, (r, v) => alive(r).some(p => p.rel >= v)),
    kids_gte: n => kidsN() >= n, kids_lte: n => kidsN() <= n, grand_gte: n => grandN() >= n,
    married_years_gte: n => P.flags.evli != null && married() && P.age - P.flags.evli >= n,
    never_married: v => (P.flags.evli == null && !P.people.some(p => /həyat yoldaşı/.test(p.role))) === v,
    working: v => !!P.job === v,
    had_job: ids => [].concat(ids).some(id => jobsAll().includes(id)),
    jobs_gte: n => new Set(jobsAll()).size >= n,
    job_lv_gte: n => !!P.job && (P.job.lv || 0) >= n,
    dream_job: v => jobsAll().includes(P.dream) === v,
    edu: k => k === "uni" ? ["uni", "magistr"].includes(P.edu.stage) || !!P.edu.degree : k === "degree" ? !!P.edu.degree : k === "master" ? !!P.edu.master : false,
    office: v => !!(P.pol && (P.pol.office || (P.pol.ran || []).some(x => x.win))) === v,
    army_done: v => !!(P.army && P.army.done) === v,
    asset: t => (P.assets || []).some(a => a.type === t),
    club: v => !!P.own === v,
    medals_gte: n => !!P.sport && (P.sport.medals || []).length >= n,
    gold_gte: n => !!P.sport && (P.sport.medals || []).filter(m => m.place === 0).length >= n,
    countries_gte: n => (P.stats.countries || 0) >= n, countries_lte: n => (P.stats.countries || 0) <= n,
    posts_gte: n => (P.stats.posts || 0) >= n,
    crimes_gte: n => (P.stats.crimes || 0) >= n,
    clean: v => (!(P.stats.crimes) && !convicted()) === v,
    convicted: v => convicted() === v,
    prison: v => !!(P.legal && ((P.legal.terms || []).length || P.legal.prison)) === v,
    mem: tag => (P.mem || []).some(m => m.tag === tag || String(m.tag).startsWith(tag + "_")),
    mem_gte: n => (P.mem || []).length >= n,
    honest: v => (P.metaL && P.metaL.lies === 0) === v,
    goals_done_gte: n => !!P.goals && P.goals.list.filter(g => g.st === "done").length >= n,
    abroad: v => !!P.abroad === v,
    fn: name => !!FN[name](),
    any: arr => arr.some(c => test(c)),
    // meta (no life needed)
    lives_gte: n => M.livesN >= n, streak_gte: n => Math.max(M.daily.best, M.daily.streak) >= n,
    ach_gte: n => Object.keys(M.ach).length >= n, tut: v => M.tut === v
  };
  const META_KEYS = new Set(["lives_gte", "streak_gte", "ach_gte", "tut"]);
  const metaOf = new WeakMap();
  const isMeta = a => { let m = metaOf.get(a); if (m == null) { m = Object.keys(a.c).every(k => META_KEYS.has(k)); metaOf.set(a, m); } return m; };
  function test(c) { for (const [k, v] of Object.entries(c)) { const f = COND[k]; if (!f) throw new Error("naməlum nailiyyət şərti: " + k); if (!f(v)) return false; } return true; }
  const pts = a => (D.rarity[a.r] || {}).pts || 5;

  let queue = [];
  function unlock(a) {
    if (M.ach[a.id]) return false;
    M.ach[a.id] = { when: Date.now(), life: P ? P.name : null, age: P ? P.age : null };
    queue.push(a); pump(); persist();
    return true;
  }
  // checks every achievement; life achievements are also recorded in the life itself (independent of global state)
  function checkAll() {
    const fresh = [], has = new Set(P && P.metaL ? P.metaL.ach : []);
    for (const a of D.achievements) {
      const meta = isMeta(a);
      if (!meta && (!P || !P.people)) continue;
      if (!meta && a.c.dead && P.alive) continue;
      if (!meta && has.has(a.id)) { if (!M.ach[a.id] && unlock(a)) fresh.push(a); continue; }
      if (meta && M.ach[a.id]) continue;
      if (!test(a.c)) continue;
      if (!meta && P.metaL) P.metaL.ach.push(a.id);
      if (unlock(a)) fresh.push(a);
    }
    // meta achievements can depend on the count just reached
    if (fresh.length) for (const a of D.achievements) if (isMeta(a) && !M.ach[a.id] && test(a.c)) { unlock(a); fresh.push(a); }
    return fresh;
  }

  // ---------- life hooks (engine) ----------
  function ensure() {
    if (!P) return;
    if (!P.metaL) P.metaL = { lies: P.age <= 5 ? 0 : null, hon: tr("honesty"), ach: [] }; // an old save: honesty history unknown
    if (!P.goals) P.goals = { next: P.age, offer: null, list: [], perk: null };
  }
  function trackHonesty() { const h = tr("honesty"); if (h < P.metaL.hon && P.metaL.lies != null) P.metaL.lies++; P.metaL.hon = h; }
  function onNewLife() {
    P.metaL = { lies: 0, hon: tr("honesty"), ach: [] };
    P.goals = { next: P.age + 10, offer: makeOffer(), list: [], perk: null };
    M.livesN++; checkAll(); persist();
  }
  function onYear() {
    if (!P) return; ensure(); trackHonesty();
    goalsTick();
    if (P.alive && P.goals.perk === "p_emanet" && P.age === 18 && !P.goals.perkPaid) { P.goals.perkPaid = 1; P.money += 3000; log("🗝️ Ailə əmanəti: 18 yaşında adına açılmış hesabdan 3 000 ₼ sənə keçdi."); }
    if (P.alive && P.age >= P.goals.next && P.age < 96) { P.goals.offer = makeOffer(); P.goals.next = P.age + 10; }
    checkAll();
  }
  function onChoice() { if (!P) return; ensure(); trackHonesty(); }
  function onDeath() {
    ensure(); trackHonesty();
    for (const g of P.goals.list) if (g.st === "active") { const G = GOALS[g.id]; if (G && G.hold && G.ok(g)) done(g); else g.st = "open"; }
    P.goals.offer = null;
    checkAll();
    const loved = P.people.filter(p => p.alive && !p.role.startsWith("keçmiş") && p.rel >= 70).length;
    M.lives[P.id] = { name: P.name, age: P.age, loved, dream: jobsAll().includes(P.dream), ach: P.metaL.ach.length, goals: P.goals.list.filter(g => g.st === "done").length };
    const keys = Object.keys(M.lives); if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete M.lives[k];
    persist(true);
  }

  // ---------- personal goals ----------
  const dreamT = () => ((typeof DREAMS !== "undefined" && DREAMS.find(d => d.id === P.dream)) || {}).t || "xəyalındakı peşə";
  const G = (id, icon, band, t, ok, o = {}) => [id, Object.assign({ id, icon, band, t, ok, dur: 10, rw: { happy: 8, pts: 10 } }, o)];
  const GOALS = Object.fromEntries([
    G("g_elaci", "📚", [5, 14], () => "Məktəbi əla oxu: orta bal 85+", () => P.edu.stage === "mekteb" && P.edu.gpa >= 85, { need: () => P.edu.gpa < 85 && ["bagca", "mekteb"].includes(P.edu.stage), p: () => [Math.round(P.edu.gpa), 85] }),
    G("g_agil", "🧠", [5, 16], () => "Ağlını 65-ə çatdır", () => P.st.smarts >= 65, { need: () => P.st.smarts < 58, p: () => [P.st.smarts, 65] }),
    G("g_idman", "💪", [5, 30], () => "İdman göstəricini 60-a çatdır", () => P.st.fitness >= 60, { need: () => P.st.fitness < 52, p: () => [P.st.fitness, 60] }),
    G("g_dost", "🤝", [5, 20], () => "Bir dostunla münasibəti 85-ə çatdır", () => alive("dost").some(p => p.rel >= 85), { need: () => !alive("dost").some(p => p.rel >= 85) }),
    G("g_bolme", "🏅", [5, 13], () => "İdman bölməsinə yazıl", () => !!P.sport || P.flags.futbolBolme != null, { need: () => !P.sport }),
    G("g_valideyn", "🏠", [5, 14], () => "On il boyu valideynlərinlə arada isti münasibət saxla (75+)", g => ["ana", "ata"].every(r => !alive(r).length || alive(r).every(p => p.rel >= 75)), { hold: true }),
    G("g_uni", "🎓", [12, 22], () => "Universitetə qəbul ol", () => ["uni", "magistr"].includes(P.edu.stage) || !!P.edu.degree, { need: () => !P.edu.degree && !["uni", "magistr"].includes(P.edu.stage), rw: { happy: 10, pts: 15 } }),
    G("g_diplom", "📜", [17, 30], () => "Diplomunu al", () => !!P.edu.degree, { need: () => P.edu.stage === "uni" && !P.edu.degree }),
    G("g_is", "💼", [14, 35], () => "İlk işini tap", () => !!P.job, { need: () => !P.job && !P.jobs.length }),
    G("g_vesiqe", "🚗", [15, 45], () => "Sürücülük vəsiqəsi al", () => !!(P.lic && P.lic.surucu) || P.flags.vesiqe != null, { need: () => !(P.lic && P.lic.surucu) && P.flags.vesiqe == null, rw: { happy: 6, pts: 8 } }),
    G("g_sevgi", "💕", [14, 45], () => "Sevgini tap", () => alive("sevgili").length > 0 || married(), { need: () => !alive("sevgili").length && !married() }),
    G("g_izleyici", "👥", [12, 45], () => "1 000 izləyici topla", () => !!P.soc && P.soc.followers >= 1000, { need: () => !P.soc || P.soc.followers < 600, p: () => [P.soc ? P.soc.followers : 0, 1000] }),
    G("g_yigim", "🐷", [15, 35], () => "5 000 ₼ yığ", () => P.money >= 5000, { need: () => P.money < 3000, p: () => [Math.round(P.money), 5000] }),
    G("g_xeyal", "🌟", [15, 45], () => `${dreamT()} ol`, () => jobsAll().includes(P.dream), { need: () => !jobsAll().includes(P.dream), rw: { happy: 15, pts: 25 }, dur: 15 }),
    G("g_toy", "💍", [20, 50], () => "Ailə qur", () => P.flags.evli != null && married(), { need: () => !married() }),
    G("g_ovlad", "👶", [20, 45], () => "Övlad sahibi ol", g => kidsN() > g.base, { base: () => kidsN(), need: () => P.age < 45, rw: { happy: 12, pts: 15 } }),
    G("g_ev", "🔑", [22, 65], () => "Öz evini al", () => (P.assets || []).some(a => a.type === "ev"), { need: () => !(P.assets || []).some(a => a.type === "ev"), rw: { happy: 12, pts: 15 } }),
    G("g_vezife", "📈", [20, 60], () => "İşdə bir pillə yuxarı qalx", g => !!P.job && P.job.lv > g.base, { base: () => P.job ? P.job.lv : 0, need: () => !!P.job }),
    G("g_servet", "💰", [25, 75], () => "Sərvətini 100 000 ₼-a çatdır", () => worth() >= 100000, { need: () => worth() < 60000, p: () => [worth(), 100000], rw: { happy: 10, pts: 15 } }),
    G("g_seyahet", "🧳", [18, 80], () => "3 dəfə səyahətə çıx", g => (P.stats.countries || 0) >= g.base + 3, { base: () => P.stats.countries || 0, p: g => [(P.stats.countries || 0) - g.base, 3] }),
    G("g_borcsuz", "🧾", [20, 85], () => "Bütün kreditlərindən qurtul", () => debt() <= 0, { need: () => debt() > 0 }),
    G("g_saglam", "❤️", [30, 95], () => "On il sağlamlığını 70-dən yuxarı saxla", () => P.st.health >= 70, { hold: true, need: () => P.st.health >= 60 }),
    G("g_form", "🏃", [25, 60], () => "On il formada qal: idman 55+", () => P.st.fitness >= 55, { hold: true }),
    G("g_dostluq", "☕", [25, 95], () => "Dostluğu qoru: on ildən sonra bir dostunla münasibət 75+", () => alive("dost").some(p => p.rel >= 75), { hold: true, need: () => alive("dost").length > 0 }),
    G("g_neve", "🧸", [45, 85], () => "Nəvəni qucağına al", () => grandN() > 0, { need: () => kidsN() > 0 && !grandN(), rw: { happy: 12, pts: 15 } }),
    G("g_ehtiyat", "🏦", [50, 75], () => "Qocalıq üçün 20 000 ₼ ehtiyat yığ", () => worth() >= 20000, { need: () => worth() < 15000 }),
    G("g_xatire", "📔", [58, 95], () => "Xatirələrini yaz", () => P.flags.memoir != null, { need: () => P.flags.memoir == null }),
    G("g_barisiq", "🕊️", [40, 100], () => "Ailədə hamı ilə arada isti münasibət olsun (70+)", () => ["ana", "ata", "həyat yoldaşı", "uşaq", "qardaş", "bacı"].every(r => alive(r).every(p => p.rel >= 70)), { hold: true }),
    G("g_xosbext", "🌞", [60, 100], () => "Xoşbəxt qocalıq: xoşbəxtlik 75+", () => P.st.happy >= 75, { hold: true }),
    G("g_yuz", "💯", [80, 99], () => "100 yaşına çat", () => P.age >= 100, { until: () => 100, rw: { happy: 15, pts: 30 } })
  ]);
  function makeOffer() {
    const age = P.age, r = lrng(hash(P.seed + ":" + age + ":" + P.dream));
    const pool = Object.values(GOALS).filter(g => age >= g.band[0] && age <= g.band[1] && !P.goals?.list.some(x => x.id === g.id && x.st === "active") && (!g.need || g.need()));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (age >= 15 && age <= 40 && GOALS.g_xeyal.need() && !pool.slice(0, 3).includes(GOALS.g_xeyal) && pool.includes(GOALS.g_xeyal)) pool.splice(2, 0, GOALS.g_xeyal); // the dream is always on the table when it is still open
    const ids = pool.slice(0, 3).map(g => g.id);
    return ids.length ? { age, ids } : null;
  }
  function untilOf(G0) { return G0.until ? G0.until() : P.age + G0.dur; }
  function chooseGoal(id, perk) {
    ensure();
    const o = P.goals.offer; if (!o) return null;
    if (perk && o.age <= 6 && !P.goals.perk) applyPerk(perk);
    P.goals.offer = null;
    if (!id || !o.ids.includes(id)) return null;
    const G0 = GOALS[id];
    const g = { id, t: G0.t(), icon: G0.icon, age: P.age, until: untilOf(G0), base: G0.base ? G0.base() : 0, st: "active" };
    P.goals.list.push(g);
    log(`🎯 Yeni məqsəd: ${g.t} (${g.until} yaşına qədər).`);
    if (typeof save === "function") save();
    return g;
  }
  function done(g) {
    const G0 = GOALS[g.id]; g.st = "done"; g.doneAge = P.age;
    apply({ happy: G0.rw.happy });
    (P.mem = P.mem || []).push({ tag: "meqsed_" + g.id, age: P.age, day: P.day, feel: 3, t: "Məqsədə çatdı: " + g.t });
    M.gpts += G0.rw.pts; persist();
    log(`🎯 Məqsəd tamamlandı: ${g.t}! (+${G0.rw.happy} xoşbəxtlik, +${G0.rw.pts} xal)`);
    queue.push({ goal: true, icon: g.icon, t: g.t, pts: G0.rw.pts }); pump();
  }
  function goalsTick() {
    for (const g of P.goals.list) {
      if (g.st !== "active") continue;
      const G0 = GOALS[g.id]; if (!G0) { g.st = "open"; continue; }
      if (!G0.hold && G0.ok(g)) { done(g); continue; }
      if (P.age >= g.until) {
        if (G0.hold && G0.ok(g)) done(g);
        else { g.st = "fail"; g.failAge = P.age; apply({ happy: -4 }); log(`🎯 Məqsədə çatmadı: ${g.t}. Bəzən yol başqa yerə aparır.`); }
      }
    }
  }
  function goalProgress(g) { const G0 = GOALS[g.id]; return G0 && G0.p ? G0.p(g) : null; }

  // ---------- heritage (points → a head start for a new life) ----------
  const PERKS = [
    { id: "p_kitab", need: 40, icon: "📚", t: "Kitablı ev", d: "+6 ağıl", fx: { smarts: 6 } },
    { id: "p_sen", need: 100, icon: "🌞", t: "Şən uşaqlıq", d: "+8 xoşbəxtlik, +4 sağlamlıq", fx: { happy: 8, health: 4 } },
    { id: "p_idman", need: 180, icon: "🏃", t: "İdmançı gen", d: "+6 idman, idman istedadı +8", fx: { fitness: 6 }, tal: { sport: 8 } },
    { id: "p_musiqi", need: 280, icon: "🎶", t: "Musiqili ailə", d: "musiqi və aktyorluq istedadı +10", tal: { music: 10, acting: 10 } },
    { id: "p_emanet", need: 400, icon: "🗝️", t: "Ailə əmanəti", d: "18 yaşında 3 000 ₼" }
  ];
  const points = () => Object.keys(M.ach).reduce((a, id) => a + (byId[id] ? pts(byId[id]) : 0), 0) + M.gpts;
  const perksOpen = () => PERKS.filter(p => points() >= p.need);
  function applyPerk(id) {
    const p = perksOpen().find(x => x.id === id); if (!p) return;
    P.goals.perk = id;
    for (const [k, v] of Object.entries(p.fx || {})) P.st[k] = cl(P.st[k] + v);
    for (const [k, v] of Object.entries(p.tal || {})) P.tal[k] = cl(P.tal[k] + v);
    log(`${p.icon} Ailə irsi: ${p.t} (${p.d}).`);
  }

  // ---------- "Günün hadisəsi" (real date, deterministic) ----------
  const dayOf = (d = new Date()) => ({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, n: Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) });
  function dailyFor(key, age) {
    const list = D.daily.filter(e => age >= (e.min || 0) && age <= (e.max || 200));
    return list.length ? list[hash("gun:" + key) % list.length] : null;
  }
  function streakNow(n) { const d = M.daily; return d.last === n || d.last === n - 1 ? d.streak : 0; }
  function dailyState(date) {
    const { key, n } = dayOf(date);
    return { key, n, ev: P ? dailyFor(key, P.age) : null, claimed: M.daily.last === n, streak: streakNow(n) };
  }
  const MULT = s => s >= 7 ? 1.5 : s >= 3 ? 1.25 : 1;
  function claimDaily(i, date) {
    const S0 = dailyState(date);
    if (!P || !P.alive || !S0.ev || S0.claimed) return null;
    const c = S0.ev.ch[i]; if (!c) return null;
    ensure();
    const streak = M.daily.last === S0.n - 1 ? M.daily.streak + 1 : 1, mult = MULT(streak);
    M.daily = { last: S0.n, streak, best: Math.max(M.daily.best, streak), total: M.daily.total + 1 };
    const fx = {};
    for (const [k, v] of Object.entries(c.fx || {})) fx[k] = k === "rel" ? Object.fromEntries(Object.entries(v).map(([r, d]) => [r, Math.round(d * mult)])) : typeof v === "number" && k !== "money" ? Math.round(v * mult) : v;
    if (fx.money && P.money + fx.money < 0) delete fx.money;
    const changes = apply(fx);
    for (const [k, v] of Object.entries(c.tr || {})) P.tr[k] = cl(tr(k) + v);
    trackHonesty();
    const extra = [];
    if (streak >= 3 && P.acts < actsCap() + 1) { P.acts++; if (P.days != null) P.days += 5; extra.push("⚡ Ardıcıllıq bonusu: bu rübə +1 fəaliyyət"); }
    if (streak % 7 === 0) { (P.mem = P.mem || []).push({ tag: "gun_ardicil_" + streak, age: P.age, day: P.day, feel: 2, t: `${streak} gün ardıcıl həyatı müşahidə etdi` }); extra.push("📔 Xatirə: həftəlik vərdiş"); }
    const text = typeof fill === "function" ? fill(c.r) : c.r;
    log(`${S0.ev.icon} Günün hadisəsi: ${text}`);
    checkAll(); persist(true);
    if (typeof save === "function") save();
    return { text, changes, streak, mult, extra };
  }

  // ---------- tutorial ----------
  const TUT = [
    { sel: ".vitals", t: "Göstəricilərin", d: "Sağlamlıq, xoşbəxtlik, ağıl, idman, görünüş, şöhrət. Hər seçim bunları dəyişir. 25-dən aşağı düşən göstərici qırmızı yanır." },
    { sel: 'nav.bnav [data-t="act"]', t: "Fəaliyyətlər", d: "Hər 3 ayda 3 fəaliyyət haqqın var: oxu, idman et, dostlarla gəz, işlə. Aşağıdakı nöqtələr nə qədər qaldığını göstərir." },
    { sel: "#ageBtn", t: "+3 ay", d: "Zamanı irəli apar. Dördüncü basış ad gününə çatdırır və yeni bir yaş başlayır." },
    { sel: "#panel", t: "Hadisə və seçim", d: "Hadisə gələndə qarşına bir neçə yol çıxır. Düz cavab yoxdur: bəzi seçimlər illər sonra geri qayıdır. Hamısı bu jurnala yazılır." },
    { sel: 'nav.bnav [data-t="ppl"]', t: "İnsanlar", d: "Ailə, dostlar, sevgili. Halqa boşalırsa, münasibət soyuyur: onlara vaxt ayır." },
    { sel: 'nav.bnav [data-t="me"]', t: "Mən və Həyat kitabı", d: "Profil, məqsədlər, nailiyyətlər. Ömür bitəndə seçimlərindən Həyat kitabı yazılır. Bu bələdçini də buradan yenidən aça bilərsən." }
  ];
  let tutOn = false, tutAsked = false;
  const needTutor = () => !M.tut && !tutAsked;
  function tutDone(finished) {
    tutAsked = true; tutOn = false; M.tut = true; persist(true);
    if (finished) checkAll();
  }
  function startTut() {
    if (typeof document === "undefined" || tutOn) return;
    tutOn = true; tutAsked = true;
    if (typeof tab !== "undefined" && tab !== "life") { tab = "life"; renderGame(); }
    const ov = document.createElement("div"); ov.className = "tut"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Bələdçi");
    ov.innerHTML = `<div class="tut-hole"></div><div class="tut-card"><div class="tut-step"></div><h3></h3><p></p><div class="tut-dots">${TUT.map(() => "<i></i>").join("")}</div><div class="tut-btns"><button class="btn ghost" data-a="skip">Keç</button><button class="btn" data-a="next">Növbəti</button></div></div>`;
    document.body.append(ov);
    let i = 0;
    const hole = ov.querySelector(".tut-hole"), card = ov.querySelector(".tut-card");
    const place = () => {
      const s = TUT[i], el = document.querySelector(s.sel);
      const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      const pad = 6, top = Math.max(4, r.top - pad), h = Math.min(r.height + pad * 2, innerHeight - top - 4);
      Object.assign(hole.style, { left: Math.max(4, r.left - pad) + "px", top: top + "px", width: Math.min(innerWidth - 8, r.width + pad * 2) + "px", height: Math.max(0, h) + "px" });
      const below = top + h + 12, cardH = card.offsetHeight || 190;
      card.style.top = (below + cardH < innerHeight - 8 ? below : Math.max(8, top - cardH - 12)) + "px";
    };
    const show = () => {
      const s = TUT[i], el = document.querySelector(s.sel);
      if (el && el.scrollIntoView && s.sel === ".vitals") el.scrollIntoView({ block: "center", behavior: "instant" });
      card.querySelector(".tut-step").textContent = `Bələdçi · ${i + 1}/${TUT.length}`;
      card.querySelector("h3").textContent = s.t; card.querySelector("p").textContent = s.d;
      card.querySelectorAll(".tut-dots i").forEach((d, k) => d.classList.toggle("on", k <= i));
      card.querySelector('[data-a="next"]').textContent = i === TUT.length - 1 ? "Başlayaq 🌱" : "Növbəti →";
      place(); card.querySelector('[data-a="next"]').focus();
    };
    const end = finished => { ov.remove(); removeEventListener("resize", place); removeEventListener("keydown", key); tutDone(finished); renderGame(); };
    const key = e => { if (e.key === "Escape") end(false); };
    ov.querySelector('[data-a="skip"]').onclick = () => end(false);
    ov.querySelector('[data-a="next"]').onclick = () => { if (i < TUT.length - 1) { i++; show(); } else end(true); };
    addEventListener("resize", place); addEventListener("keydown", key);
    show();
  }

  // ---------- UI ----------
  const H = s => (typeof esc === "function" ? esc(s) : String(s));
  const rar = a => (D.rarity[a.r] || { t: a.r }).t;
  let pumping = false;
  function pump() {
    if (typeof document === "undefined" || pumping || !queue.length) return;
    pumping = true;
    const el = document.createElement("div"); el.setAttribute("role", "status");
    if (queue.length >= 3) { // many at once (a long stretch of life): one summary card instead of a long queue
      const L = queue.splice(0), sum = L.reduce((x, a) => x + (a.goal ? a.pts : pts(a)), 0), top = L.find(a => a.r === "efsane") || L.find(a => a.r === "gizli") || L.find(a => a.r === "nadir") || L[0];
      el.className = "ach-pop r-" + (top.goal ? "goal" : top.r);
      el.innerHTML = `<span class="ic" aria-hidden="true">${top.icon}</span><div><small>${L.length} yeni nailiyyət və məqsəd</small><b>${L.slice(0, 6).map(a => a.icon).join(" ")}${L.length > 6 ? " …" : ""}</b></div><em>+${sum}</em>`;
    } else {
      const a = queue.shift();
      el.className = "ach-pop r-" + (a.goal ? "goal" : a.r);
      el.innerHTML = `<span class="ic" aria-hidden="true">${a.icon}</span><div><small>${a.goal ? "Məqsəd tamamlandı" : "Nailiyyət açıldı · " + H(rar(a))}</small><b>${H(a.t)}</b></div><em>+${a.goal ? a.pts : pts(a)}</em>`;
    }
    document.body.append(el);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => { el.remove(); pumping = false; pump(); }, 350); }, 2400);
  }
  function progressRing(p) { return `<div class="m-ring" style="--p:${p}"><b>${p}%</b></div>`; }
  function stats() { const n = D.achievements.length, k = D.achievements.filter(a => M.ach[a.id]).length; return { n, k, pct: n ? Math.round(k / n * 100) : 0, pts: points() }; }

  function achHtml(cat) {
    const S = stats(), next = PERKS.find(p => p.need > S.pts);
    const cats = Object.entries(D.cats);
    const list = D.achievements.filter(a => !cat || a.cat === cat);
    return `<div class="m-head">${progressRing(S.pct)}<div><h2>Nailiyyətlər</h2><p class="muted small">${S.k}/${S.n} açılıb · <b class="acc">${S.pts} xal</b></p>
      <p class="small muted" style="margin:4px 0 0">${next ? `Növbəti irs: ${next.icon} ${H(next.t)} — ${next.need} xal` : "Bütün irslər açıqdır"}</p></div></div>
      <div class="m-perks">${PERKS.map(p => `<span class="chip${S.pts >= p.need ? " acc" : ""}" title="${H(p.d)}">${p.icon} ${H(p.t)} · ${p.need}</span>`).join("")}</div>
      <div class="m-cats" role="tablist"><button data-cat="" aria-selected="${!cat}">Hamısı</button>${cats.map(([k, t]) => { const n = D.achievements.filter(a => a.cat === k), u = n.filter(a => M.ach[a.id]).length; return `<button data-cat="${k}" aria-selected="${cat === k}">${H(t)} <small>${u}/${n.length}</small></button>`; }).join("")}</div>
      <div class="m-grid">${list.map(a => { const u = M.ach[a.id], hide = !u && a.r === "gizli"; return `<div class="m-ach r-${a.r}${u ? " on" : ""}"><span class="ic" aria-hidden="true">${hide ? "❔" : a.icon}</span><div><b>${hide ? "???" : H(a.t)}</b><small>${hide ? "Gizli nailiyyət. Açılana qədər sirr olaraq qalır." : H(a.d)}</small><em>${H(rar(a))} · ${pts(a)} xal${u && u.life ? ` · ${H(u.life)}, ${u.age} yaş` : ""}</em></div></div>`; }).join("")}</div>`;
  }
  function bindAch(root, rerender) { root.querySelectorAll(".m-cats button").forEach(b => b.onclick = () => rerender(b.dataset.cat || null)); }
  function openAch(page) {
    if (page) {
      const draw = cat => { app.innerHTML = `<section class="wrap m-page"><button class="btn ghost m-back">← Geri</button>${achHtml(cat)}</section>`; app.querySelector(".m-back").onclick = renderStart; bindAch(app, draw); };
      draw(null); window.scrollTo({ top: 0 }); return;
    }
    const s = sheet(`<div class="m-sheet"></div><button class="btn close">Bağla</button>`);
    const draw = cat => { const r = s.el.querySelector(".m-sheet"); r.innerHTML = achHtml(cat); bindAch(r, draw); };
    draw(null); s.el.querySelector(".close").onclick = s.close;
  }
  // records over all finished lives (DB.listArchive) + extras saved at death
  function recordsFrom(arch) {
    const A = arch.filter(x => x && x.name), best = (f, key) => A.reduce((b, x) => (f(x) > (b ? f(b) : -Infinity) ? x : b), null);
    const loved = x => (M.lives[x.id] || {}).loved ?? -1;
    const n = A.length;
    return {
      n, avgAge: n ? Math.round(A.reduce((a, x) => a + (x.age || 0), 0) / n) : 0,
      dreams: A.filter(x => { const e = M.lives[x.id]; return e && e.dream != null ? e.dream : !!x.dream && x.dream === x.became; }).length,
      oldest: best(x => x.age || 0), richest: best(x => x.money || 0), kids: best(x => x.kids || 0), followers: best(x => x.followers || 0),
      loved: A.some(x => loved(x) >= 0) ? best(loved) : null, lovedN: x => loved(x),
      ach: best(x => (M.lives[x.id] || {}).ach || 0)
    };
  }
  async function openRecords(page) {
    let arch = []; try { arch = await DB.listArchive(); } catch (e) {}
    const R0 = recordsFrom(arch);
    const row = (icon, t, x, v, n = 1) => x && n > 0 ? `<div class="m-rec"><span class="ic" aria-hidden="true">${icon}</span><div><small>${t}</small><b>${H(x.name)}</b></div><em>${v}</em></div>` : "";
    const html = `<div class="m-head"><div class="m-ring" style="--p:100"><b>${R0.n}</b></div><div><h2>Rekordlar</h2><p class="muted small">${R0.n ? `${R0.n} tamamlanmış həyat · orta ömür ${R0.avgAge} il` : "Hələ tamamlanmış həyat yoxdur."}</p></div></div>
      ${R0.n ? `<div class="m-recs">${row("🕰️", "Ən uzun ömür", R0.oldest, R0.oldest && R0.oldest.age + " yaş")}${row("💰", "Ən varlı", R0.richest, R0.richest && fmtMoney(R0.richest.money || 0))}${row("👨‍👩‍👧‍👦", "Ən çox uşaq", R0.kids, R0.kids && (R0.kids.kids || 0) + " uşaq", R0.kids && R0.kids.kids)}${R0.loved ? row("❤️", "Ən sevilən", R0.loved, R0.lovedN(R0.loved) + " yaxın insan", R0.lovedN(R0.loved)) : ""}${row("📣", "Ən çox izləyici", R0.followers, R0.followers && fmtNum(R0.followers.followers || 0), R0.followers && R0.followers.followers)}${R0.ach && (M.lives[R0.ach.id] || {}).ach ? row("🏆", "Ən çox nailiyyət", R0.ach, M.lives[R0.ach.id].ach) : ""}</div>
      <div class="m-tot"><div><small>Xəyalını yaşayan</small><b>${R0.dreams}/${R0.n}</b></div><div><small>Başlanan həyat</small><b>${M.livesN}</b></div><div><small>Ən uzun ardıcıllıq</small><b>🔥 ${M.daily.best}</b></div></div>` : `<p class="muted">Bir ömrü sona çatdır: rekordlar burada yazılacaq.</p>`}`;
    if (page) { app.innerHTML = `<section class="wrap m-page"><button class="btn ghost m-back">← Geri</button>${html}</section>`; app.querySelector(".m-back").onclick = renderStart; window.scrollTo({ top: 0 }); return; }
    const s = sheet(`${html}<button class="btn close">Bağla</button>`); s.el.querySelector(".close").onclick = s.close;
  }
  function startHtml() {
    const S = stats(), st = streakNow(dayOf().n);
    return `<div class="m-start"><button class="btn ghost" id="mAch">🏆 Nailiyyətlər <small>${S.pct}% · ${S.pts} xal</small></button><button class="btn ghost" id="mRec">📊 Rekordlar</button>${st ? `<p class="small muted">🔥 Ardıcıllıq: ${st} gün${M.daily.last === dayOf().n ? " · bu günün hadisəsi açılıb" : " · bu gün hadisəni aç, zəncir qırılmasın"}</p>` : ""}</div>`;
  }
  function bindStart() { const a = document.getElementById("mAch"), r = document.getElementById("mRec"); if (a) a.onclick = () => openAch(true); if (r) r.onclick = () => openRecords(true); }

  function goalRow(g) {
    const p = g.st === "active" ? goalProgress(g) : null;
    const st = { active: `${g.until} yaşına qədər`, done: `✔︎ ${g.doneAge} yaşında`, fail: `✗ alınmadı`, open: "yarımçıq qaldı" }[g.st];
    return `<div class="m-goal s-${g.st}"><span class="ic" aria-hidden="true">${g.icon}</span><div><b>${H(g.t)}</b><small>${st}</small>${p ? `<i class="m-bar"><b style="width:${Math.max(0, Math.min(100, p[0] / p[1] * 100))}%"></b></i>` : ""}</div></div>`;
  }
  function dailyCard() {
    const S0 = dailyState();
    if (!S0.ev) return "";
    if (S0.claimed) return `<div class="card m-daily done"><span class="ic" aria-hidden="true">🌙</span><div><b>Günün hadisəsi yaşandı</b><small>Sabah yenisi. 🔥 Ardıcıllıq: ${S0.streak} gün</small></div></div>`;
    const nx = S0.streak + 1;
    return `<button class="card m-daily" id="mDaily"><span class="ic" aria-hidden="true">${S0.ev.icon}</span><div><b>Günün hadisəsi</b><small>${S0.streak ? `🔥 ${S0.streak} gün ardıcıl · bu gün: ${nx >= 7 ? "təsir ×1,5" : nx >= 3 ? "təsir ×1,25" : "zənciri davam et"}${nx >= 3 ? ", +1 fəaliyyət" : ""}` : "Hər gün bir yeni an. 3 gün ardıcıl: +1 fəaliyyət"}</small></div><span class="arr" aria-hidden="true">→</span></button>`;
  }
  function openDaily() {
    const S0 = dailyState(); if (!S0.ev || S0.claimed) return;
    const t = typeof fill === "function" ? fill(S0.ev.t) : S0.ev.t;
    const s = sheet(`<div class="ribbon"><span>Günün hadisəsi · ${S0.key.split("-").reverse().join(".")}</span></div><div class="big" aria-hidden="true">${S0.ev.icon}</div><p class="q">${H(t)}</p><div class="choices">${S0.ev.ch.map((c, i) => `<button data-i="${i}">${H(c.t)}</button>`).join("")}</div>`, "t-joy");
    s.el.querySelectorAll(".choices button").forEach(b => b.onclick = () => {
      const r = claimDaily(+b.dataset.i); if (!r) { s.close(); return renderGame(); }
      s.el.innerHTML = `<div class="big" aria-hidden="true">🔥</div><p class="q">${H(r.text)}</p><div class="fx">${typeof fxChips === "function" ? fxChips(r.changes) : ""}</div><p class="next">🔥 <b>Ardıcıllıq: ${r.streak} gün</b>${r.mult > 1 ? ` · təsir ×${String(r.mult).replace(".", ",")}` : ""}</p>${r.extra.map(x => `<p class="next">${H(x)}</p>`).join("")}<button class="btn close">Davam</button>`;
      s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
    });
  }
  function goalSheet() {
    const o = P.goals.offer; if (!o) return;
    const first = o.age <= 6, perks = first && !P.goals.perk ? perksOpen() : [];
    let perk = perks.length ? perks[perks.length - 1].id : null;
    const s = sheet(`<div class="ribbon"><span>${first ? "Həyatın əvvəli" : `${o.age} yaş · yeni onillik`}</span></div><div class="big" aria-hidden="true">🎯</div>
      <p class="q">${first ? "Bu həyatda ilk nəyə can atırsan?" : "Növbəti illər üçün özünə bir məqsəd seç"}</p>
      ${perks.length ? `<p class="sec-h" style="margin-top:0">Ailə irsi (${points()} xal)</p><div class="m-perkpick">${perks.map(p => `<button data-p="${p.id}" aria-pressed="${p.id === perk}">${p.icon} <b>${H(p.t)}</b><small>${H(p.d)}</small></button>`).join("")}</div>` : ""}
      <div class="choices m-goalpick">${o.ids.map(id => { const G0 = GOALS[id]; return `<button data-g="${id}"><span>${G0.icon} ${H(G0.t())}</span><small>${untilOf(G0)} yaşına qədər · 😊 +${G0.rw.happy} · 🏆 +${G0.rw.pts} xal</small></button>`; }).join("")}</div>
      <button class="btn ghost close" id="gNone">Məqsədsiz yaşa</button>`);
    s.el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { perk = b.dataset.p; s.el.querySelectorAll("[data-p]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    const fin = id => { const g = chooseGoal(id, perk); s.close(); renderGame(); if (g) toast(`🎯 ${g.t}`); };
    s.el.querySelectorAll("[data-g]").forEach(b => b.onclick = () => fin(b.dataset.g));
    s.el.querySelector("#gNone").onclick = () => fin(null);
  }
  function afterRender() {
    if (typeof document === "undefined" || !P || !P.alive) return;
    ensure();
    const panel = document.getElementById("panel");
    if (panel && tab === "life") {
      const act = P.goals.list.filter(g => g.st === "active");
      panel.insertAdjacentHTML("afterbegin", dailyCard() + (act.length ? `<div class="card m-goals"><h3>🎯 Məqsədlərim</h3>${act.map(goalRow).join("")}</div>` : ""));
      const d = document.getElementById("mDaily"); if (d) d.onclick = openDaily;
    }
    if (panel && tab === "me") {
      const L = P.goals.list;
      panel.insertAdjacentHTML("afterbegin", `<p class="sec-h" style="margin-top:8px">Məqsədlərim</p><div class="card m-goals">${L.length ? L.slice().reverse().map(goalRow).join("") : `<p class="muted small" style="margin:0">Hələ məqsəd seçilməyib. Növbəti təklif ${P.goals.next} yaşında.</p>`}</div>
        <div class="m-mebtns"><button class="btn ghost" id="mAch2">🏆 Nailiyyətlər <small>${stats().pct}%</small></button><button class="btn ghost" id="mRec2">📊 Rekordlar</button><button class="btn ghost" id="mTut">🧭 Bələdçi</button></div>`);
      document.getElementById("mAch2").onclick = () => openAch(false);
      document.getElementById("mRec2").onclick = () => openRecords(false);
      document.getElementById("mTut").onclick = () => { tutAsked = false; startTut(); };
    }
    if (document.querySelector(".modal, .tut")) return;
    if (needTutor() && tab === "life") { setTimeout(() => { if (!document.querySelector(".modal, .tut") && needTutor()) startTut(); }, 350); return; }
    if (P.goals.offer && !tutOn) goalSheet();
  }
  function endHtml() {
    if (!P || !P.metaL) return "";
    const A = P.metaL.ach.map(id => byId[id]).filter(Boolean), Gs = (P.goals || { list: [] }).list;
    if (!A.length && !Gs.length) return "";
    return `<div class="card" style="text-align:left;margin-bottom:12px"><h3 style="font-size:18px;margin-bottom:8px">Bu ömrün izləri</h3>
      ${A.length ? `<div class="m-endach">${A.map(a => `<span class="chip r-${a.r}" title="${H(a.d)}">${a.icon} ${H(a.t)}</span>`).join("")}</div>` : ""}
      ${Gs.length ? `<p class="small muted" style="margin:10px 0 4px">Məqsədlər: ${Gs.filter(g => g.st === "done").length}/${Gs.length} tamamlandı</p>${Gs.map(goalRow).join("")}` : ""}</div>`;
  }
  function bookHtml() {
    const Gs = (P && P.goals || { list: [] }).list; if (!Gs.length) return "";
    const n = Gs.filter(g => g.st === "done").length;
    return `<section class="bk-an"><h3>Məqsədlərim</h3><p>${n === Gs.length ? "Qarşısına qoyduğu hər məqsədə çatdı." : n ? `Qarşısına ${Gs.length} məqsəd qoydu, ${n}-nə çatdı.` : "Qarşısına məqsədlər qoydu, amma həyat başqa yollar göstərdi."}</p><ul>${Gs.map(g => `<li><b>${g.age} yaş</b> · ${g.icon} ${H(g.t)} — ${{ done: `çatdı (${g.doneAge} yaşında)`, fail: "alınmadı", open: "yarımçıq qaldı", active: "davam edir" }[g.st]}</li>`).join("")}</ul></section>`;
  }

  // ---------- validation (tests) ----------
  function validate() {
    const errs = [], ids = new Set();
    for (const a of D.achievements) {
      if (ids.has(a.id)) errs.push("təkrar id " + a.id); ids.add(a.id);
      if (!D.cats[a.cat]) errs.push(a.id + ": kateqoriya " + a.cat);
      if (!D.rarity[a.r]) errs.push(a.id + ": nadirlik " + a.r);
      if (!a.t || !a.d || !a.icon) errs.push(a.id + ": mətn yoxdur");
      const walk = c => { for (const [k, v] of Object.entries(c || {})) { if (!COND[k]) errs.push(a.id + ": naməlum şərt " + k); if (k === "any") v.forEach(walk); if (k === "fn" && !FN[v]) errs.push(a.id + ": fn " + v); } };
      walk(a.c);
    }
    const FX = new Set(["health", "happy", "smarts", "fitness", "looks", "money", "fame", "followers", "rel"]);
    for (const e of D.daily) {
      if (!e.id || !e.t || !(e.ch || []).length) errs.push("gündəlik hadisə: " + e.id);
      for (const c of e.ch || []) { for (const k of Object.keys(c.fx || {})) if (!FX.has(k)) errs.push(e.id + ": fx " + k); for (const k of Object.keys(c.tr || {})) if (typeof TRAITS !== "undefined" && !TRAITS[k]) errs.push(e.id + ": trait " + k); if (!c.r || !c.t) errs.push(e.id + ": seçim mətni"); }
    }
    return errs;
  }

  return {
    load, setData, normalize, validate, ensure, onNewLife, onYear, onChoice, onDeath, checkAll,
    chooseGoal, goalProgress, makeOffer, GOALS, PERKS, points, perksOpen,
    dailyFor, dailyState, claimDaily, dayOf, needTutor, tutDone, startTut, recordsFrom,
    afterRender, startHtml, bindStart, endHtml, bookHtml, openAch, openRecords,
    get data() { return D; }, get store() { return M; }, set store(x) { M = normalize(x); },
    _reset() { M = blank(); tutAsked = false; tutOn = false; queue = []; }
  };
})();
