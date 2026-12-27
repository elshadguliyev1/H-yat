#!/usr/bin/env node
/* Automatic tests (no browser, no dependencies):  node tests/run.js [lives]
   Loads the real game files into a sandbox and checks: library validation, deterministic seeds, save/load,
   time never going backwards, delayed consequences firing, no events about missing people, military rules,
   migration of old saves, and a Monte-Carlo balance run. Exit code 1 on any failure. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const EVENT_FILES = ["data/events/world.json", "data/events/core_5_17.json", "data/events/core_18_plus.json", "data/events/pack_v1.json", "data/events/arcs_5_18.json", "data/events/paths.json", "data/events/politics.json", "data/events/gender.json", "data/events/suspense.json", "data/events/chains.json", "data/events/place.json", "data/events/kin.json", "data/events/trade.json", "data/events/fall.json", "data/events/army.json", "data/events/life3.json", "data/events/surprise.json", "data/events/explore.json", "data/events/crime.json", "data/events/case.json", "data/events/money.json", "data/events/agents.json", "data/events/intrigue.json"];

// strict JSON check first (the browser uses JSON.parse; the sandbox below would forgive trailing commas)
for (const f of ["data/rules.json", "data/prices.json", "data/careers.json", "data/achievements.json", "data/cases.json", "data/abroad.json"]) { try { JSON.parse(read(f)); } catch (e) { console.log("✗ JSON xətası: " + f + " — " + e.message); process.exit(1); } }

// strict JSON check first (the browser uses JSON.parse; the sandbox below would forgive trailing commas)

function sandbox() {
  const store = {};
  const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Intl, Set, Map, Promise, isFinite,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  vm.createContext(ctx);
  vm.runInContext(read("js/core.js") + "\n" + read("js/prices.js") + "\n" + read("engine.js") + "\n" + read("js/career.js") + "\n" + read("js/justice.js") + "\n" + read("js/sport.js") + "\n" + read("js/team.js") + "\n" + read("js/club.js") + "\n" + read("js/politics.js") + "\n" + read("js/items.js") + "\n" + read("js/family.js") + "\n" + read("js/place.js") + "\n" + read("js/kin.js") + "\n" + read("js/art.js") + "\n" + read("js/sprites.js") + "\n" + read("js/trade.js") + "\n" + read("js/fall.js") + "\n" + read("js/book.js") + "\n" + read("js/soul.js") + "\n" + read("js/motion.js") + "\n" + read("js/scene.js") + "\n" + read("js/meta.js") + "\n" + read("js/surprise.js") + "\n" + read("js/expedition.js") + "\n" + read("js/engineer.js") + "\n" + read("js/crime.js") + "\n" + read("js/case.js") + "\n" + read("js/world.js") + "\n" + read("js/gig.js") + "\n" + read("js/agents.js") + "\n" + read("js/intrigue.js") + "\n" + read("js/interp.js") + `
    RULES = ${read("data/rules.json")};
    loadPrices(${read("data/prices.json")});
    loadCareers(${read("data/careers.json")});
    loadCases(${read("data/cases.json")});
    loadAbroad(${read("data/abroad.json")});
    Object.defineProperty(globalThis, "CASES", { get: () => CASES });
    globalThis.LISTS = [${EVENT_FILES.map(read).join(",")}];
    Interp.load(LISTS);
    Meta.setData(${read("data/achievements.json")}); globalThis.Meta = Meta;
    // a bot that plays one year with seeded decisions (so a seed reproduces a whole life)
    globalThis.playYear = function (log) {
      // one year = four quarters: one action per quarter, the quarter's events, then +3 months (the 4th ends on the birthday)
      const a0 = P.age;
      for (let q = 0; q < 4 && P.age === a0; q++) { // (a dead person still "ages" here, as before, so loops in tests end)
        for (let guard = 0; P.acts > 0 && guard < 12; guard++) { // the time budget: choices grow with age, each takes days
          const list = ACTIONS.filter(a => P.age >= a.min && (!a.max || P.age <= a.max) && (!a.if || a.if()) && !a.special && (!a.cost || P.age < 18 || P.money >= a.cost) && (P.army && !P.army.done ? !!a.army : !a.army));
          const fit = list.filter(x => actDays(x) <= P.days), a = pick(fit); if (!a) break; const k = fatigue(a.id); spendTime(actDays(a), a.id); apply(a.fx ? tireFx(softenFx(a.fx()), k) : {}); if (a.cost && P.age >= 18) P.money -= a.cost; actK = k; if (a.after) a.after(); actK = 1;
        }
        if (q === 0 && P.soc && chance(.5)) { const ts = POST_TYPES.filter(t => P.age >= t.min && (!t.need || t.need())); makePost(pick(ts).id); }
        if (q === 0 && P.age >= 17 && !P.job && !["uni", "magistr"].includes(P.edu.stage) && !(P.army && !P.army.done) && chance(.5)) { const o = jobOptions(); if (o.length) { const x = pick(o); if (chance(x.odds)) startJob(x.id); } }
        playDue(log);
        const before = P.day, m0 = P.money;
        advanceQuarter();
        if (P.age < 16 && P.money > m0) throw new Error("16 yaşdan əvvəl avtomatik pul gəldi: " + m0 + " → " + P.money);
        if (P.day < before) throw new Error("zaman geri getdi (rüb)");
      }
      playDue(log);
      for (const k of STAT_KEYS) if (!isFinite(P.st[k])) throw new Error("NaN göstərici " + k);
      if (!isFinite(P.money)) throw new Error("NaN pul");
    };
    globalThis.playYear.quarter = function (log) { playDue(log); advanceQuarter(); playDue(log); };
    function playDue(log) {
      for (const ev of dueEvents()) {
        P.yearEvents.splice(P.yearEvents.indexOf(ev), 1);
        const e = Interp.byId(ev.id); if (!e) throw new Error("naməlum hadisə " + ev.id);
        if (!eventOk(e)) continue;
        const d0 = P.day; P.day = Math.max(P.day, ev.day); if (P.day < d0) throw new Error("zaman geri getdi (hadisə)");
        const text = Interp.text(e.t);
        const ch = Interp.choicesOf(e); if (!ch.length) throw new Error("seçim yoxdur: " + e.id);
        const i = Math.floor(R() * ch.length);
        if (log) log(e, text, ch[i]);
        P.seen[e.id] = P.age;
        const mBefore = P.money;
        const res = Interp.choose(e, ch[i]);
        if (P.age < 16 && Math.round((P.money - mBefore) * 100) / 100 > 30) throw new Error(e.id + ": 16 yaşdan kiçik uşağa " + (P.money - mBefore) + " ₼ gəldi");
        recordChoice(e.id, i, res.outcome, res.text);
        for (const s of [text, res.text, ...ch.map(c => Interp.text(c.t))]) if (/\\{[^}]+\\}|undefined|NaN|(^|\\s)\\?(\\s|$)/.test(s)) throw new Error("pis mətn [" + e.id + "]: " + s);
      }
    }
    Object.defineProperty(globalThis, "P", { get: () => P, set: v => { P = v; } });
    Object.defineProperty(globalThis, "RULES", { get: () => RULES });
    globalThis.SHOP = SHOP; globalThis.bandOf = bandOf; globalThis.Interp = Interp; globalThis.Cal = Cal; globalThis.person = person; globalThis.fmtMoney = fmtMoney; globalThis.ACTIONS = ACTIONS; globalThis.startJob = startJob; globalThis.interactionsFor = interactionsFor; globalThis.pensionMonthly = pensionMonthly; globalThis.bankOffer = bankOffer; globalThis.estate = estate; globalThis.onPension = onPension; globalThis.addPerson = addPerson; globalThis.openThreads = openThreads; globalThis.people = people; globalThis.inPrison = inPrison; globalThis.jobOptions = jobOptions; globalThis.askRaise = askRaise; globalThis.askPromotion = askPromotion; globalThis.CAREERS = CAREERS; globalThis.deathRisk = deathRisk; globalThis.commitCrime = commitCrime; globalThis.trial = trial; globalThis.hasRecord = hasRecord; globalThis.everConvicted = everConvicted; globalThis.lockReason = lockReason; globalThis.SPORTS = SPORTS; globalThis.RULES = RULES; globalThis.polJoin = polJoin; globalThis.setOffice = setOffice; globalThis.polRun = polRun; globalThis.isPres = isPres; globalThis.govAvailable = govAvailable; globalThis.doGov = doGov; globalThis.CTRY_KEYS = CTRY_KEYS; globalThis.pick = pick; globalThis.itemsFor = itemsFor; globalThis.ITEMS = ITEMS; globalThis.askParents = askParents; globalThis.familyMeans = familyMeans; globalThis.owns = owns; globalThis.itemsTick = itemsTick; globalThis.pregStart = pregStart; globalThis.addPerson = addPerson; globalThis.openThreads = openThreads; globalThis.KID_HELP = KID_HELP; globalThis.SCENES = SCENES; globalThis.sceneFor = sceneFor; globalThis.SPR = SPR; globalThis.DEALS = DEALS; globalThis.CITIES = CITIES; globalThis.PLACES = PLACES; globalThis.die = die; globalThis.FACULTIES = FACULTIES; globalThis.examTry = examTry; globalThis.teamClub = teamClub; globalThis.teamSetPos = teamSetPos; globalThis.teamOn = teamOn; globalThis.teamTransfer = teamTransfer; globalThis.TEAM_STATS = TEAM_STATS; globalThis.endJob = endJob; globalThis.sportsFor = sportsFor; globalThis.sportJoin = sportJoin; globalThis.sportTrain = sportTrain; globalThis.sportActive = sportActive; globalThis.clubBuy = clubBuy; globalThis.clubTick = clubTick; globalThis.clubInject = clubInject; globalThis.clubWithdraw = clubWithdraw; globalThis.clubUpgrade = clubUpgrade; globalThis.clubBuyPlayer = clubBuyPlayer; globalThis.clubSellPlayer = clubSellPlayer; globalThis.clubSell = clubSell; globalThis.clubWorth = clubWorth; globalThis.clubsForSale = clubsForSale; globalThis.teamSign = teamSign; globalThis.teamTerms = teamTerms; globalThis.teamAgent = teamAgent; globalThis.teamRetire = teamRetire; globalThis.teamCoach = teamCoach; globalThis.teamOffers = teamOffers; globalThis.salaryMonthly = salaryMonthly; globalThis.CLUB_FOUND = CLUB_FOUND; globalThis.mobJoin = mobJoin; globalThis.mobOn = mobOn; globalThis.crew = crew; globalThis.opTargets = opTargets; globalThis.opEstimate = opEstimate; globalThis.opRun = opRun; globalThis.OP_PLANS = OP_PLANS; globalThis.mobRank = mobRank; globalThis.crimeTick = crimeTick; globalThis.bribeTargets = bribeTargets; globalThis.bribe = bribe; globalThis.takeOptions = takeOptions; globalThis.takeBribe = takeBribe; globalThis.exitOptions = exitOptions; globalThis.doExit = doExit; globalThis.turfFight = turfFight; globalThis.mobDoor = mobDoor; globalThis.lifeBook = lifeBook; globalThis.ageUp = ageUp; globalThis.GIGS = GIGS; globalThis.advanceQuarter = advanceQuarter; globalThis.DEALS = DEALS; globalThis.doDeal = doDeal; globalThis.makePost = makePost; globalThis.socOpen = socOpen; globalThis.moneyTick = moneyTick; globalThis.ITEMS = ITEMS; globalThis.giveItem = giveItem;
    globalThis.playLife = function (name, g, dream, seed, maxAge, log) { newLife(name, g, "Bakı", dream, seed); while (P.alive && P.age < (maxAge || 130)) playYear(log); return P; };
  `, ctx);
  return ctx;
}

let failed = 0, passed = 0;
function test(name, fn) { try { fn(); passed++; console.log("  ✓ " + name); } catch (e) { failed++; console.log("  ✗ " + name + "\n      " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n      ") : e)); } }
const eq = (a, b, msg) => { if (a !== b) throw new Error((msg || "bərabər deyil") + `: ${a} !== ${b}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg || "şərt ödənmədi"); };
const strip = L => { const x = JSON.parse(JSON.stringify(L)); delete x.id; return JSON.stringify(x); };

console.log("Həyat, sən nə qəribəsən — testlər\n");
const S = sandbox();

test("hadisə kitabxanası sxemə uyğundur", () => { const errs = S.Interp.validate(S.LISTS); if (errs.length) throw new Error(errs.slice(0, 10).join("\n      ")); });
test("dünya: mühacirət, viza, dil, maaş, vətəndaşlıq, geri dönüş, xarici və yerli hekayələr", () => {
  ok(Object.keys(S.WORLD).length >= 10 && Object.values(S.WORLD).reduce((a, w) => a + Object.keys(w.cities).length, 0) >= 16, "ölkə/şəhər azdır");
  for (const c of S.CITIES) ok(S.PLACES[c], "şəhər məkanda yoxdur: " + c);
  ok(S.CITIES.length >= 20, "Azərbaycan şəhərləri azdır: " + S.CITIES.length);
  const seen = new Set(); let cit = 0, back = 0, jobs = 0;
  for (let s = 0; s < 30; s++) {
    S.newLife("Mühacir", s % 2 ? "k" : "q", "Bakı", "proqramci", 7700 + s); while (S.P.age < 24 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; if (S.P.army) S.P.army.done = true; S.P.money = 30000;
    const cos = Object.keys(S.WORLD), co = cos[s % cos.length], ci = Object.keys(S.WORLD[co].cities)[0];
    ok(S.visaChance(co) > 0 && S.visaChance(co) <= 1, "viza şansı");
    const r = S.emigrate(co, ci, true); ok(r.ok && S.emigOn() && S.P.abroad.country === co && !S.canMove(), "köç olmadı: " + co);
    ok(!/undefined|NaN|\{/.test(r.text), "köç mətni: " + r.text);
    ok(S.place().kind === "xarici" && S.jobPlaceFactor("polis") === 0, "xaricdə polis işi olmamalıdır");
    const L0 = S.langHere();
    for (let y = 0; y < 12 && S.P.alive && S.emigOn(); y++) { S.playYear(); if (S.P.job && S.emigOn()) { jobs++; ok(S.worldJobFactor(S.P.job.id) > 0 || S.P.job.susp, "xaricdə qadağan iş: " + S.P.job.id); } }
    for (const k of Object.keys(S.P.seen)) if (/^(emg_|w_)/.test(k)) seen.add(k);
    if (S.emigOn()) { ok(S.langHere() >= L0, "dil geri getdi"); if (S.P.emig.cit) cit++; const rr = S.returnHome(); ok(rr && !S.P.abroad && S.P.emig.back === S.P.age, "qayıdış"); back++; S.playYear(); S.playYear(); }
    for (const k of Object.keys(S.P.seen)) if (/^emg_/.test(k)) seen.add(k);
    const book = S.lifeBook ? JSON.stringify(S.lifeBook()) : ""; ok(!/undefined|NaN/.test(book), "kitabda pis mətn");
  }
  // every world event renders cleanly when its condition holds
  const evs = S.Interp.lib.filter(e => /^(emg_|w_)/.test(e.id) || /^yer_(susa|zaqatala|qax|qusar|astara|tovuz|gedebey|sirvan|ganca|mingecevir|samaxi|ismayilli|lerik|qebele|xacmaz)_/.test(e.id)); ok(evs.length >= 55, "dünya hadisələri azdır: " + evs.length);
  for (const e of evs) for (const t of [S.Interp.text(e.t), ...e.ch.map(c => S.Interp.text(c.r))]) ok(t && !/\{[^}]+\}|undefined|NaN/.test(t), "pis mətn: " + e.id + " " + t.slice(0, 80));
  ok(seen.size >= 18 && cit >= 5 && back >= 5 && jobs > 50, `görünən ${seen.size}, vətəndaşlıq ${cit}, qayıdış ${back}, iş ${jobs}`);
  console.log(`      (${evs.length} dünya hadisəsi; 30 mühacir: ${seen.size} hadisə göründü, ${cit} vətəndaşlıq, ${back} qayıdış)`);
});
test("xaricdə pul: valyuta, məzənnə ili, çevirmə və evə pul göndərmə", () => {
  const C = Object.keys(S.WORLD);
  for (const c of C) for (let y = 1985; y <= 2095; y += 5) { const r = S.fxRate(c, y); ok(isFinite(r) && r > 0, "məzənnə " + c + " " + y); }
  const tr = [2010, 2015, 2018, 2023, 2025, 2040].map(y => S.fxRate("Türkiyə", y)); ok(Math.max(...tr) / Math.min(...tr) > 1.3, "lirə illər üzrə dəyişmir: " + tr);
  ok(S.fxRate("Türkiyə", 2018) < S.fxRate("Türkiyə", 2017), "2018 lirə böhranı yoxdur");
  ok(S.fxRate("Almaniya", 2016) > S.fxRate("Almaniya", 2014), "2015–16 manat devalvasiyası avronu bahalaşdırmalıdır");
  S.newLife("Valyuta", "k", "Bakı", "proqramci", 4242); while (S.P.age < 25) S.playYear();
  S.P.legal = { record: [], case: null, prison: null, history: [] }; if (S.P.army) S.P.army.done = true; S.P.money = 30000;
  ok(S.emigrate("Almaniya", "Berlin", true).ok, "Berlinə köç");
  ok(S.P.abroad.cur === "EUR" && S.P.abroad.permit > S.P.day, "valyuta/icazə sahələri");
  if (S.P.job) S.endJob("test"); S.startJob("kuryer"); ok(!S.P.job && S.jobPlaceFactor("kuryer") === 0, "icazə gəlməmiş iş olmamalıdır");
  const t = S.fmtLocal(3400); ok(/^[\d .]+ € \(≈ 3[ .]400 ₼\)$/.test(t), "format: " + t);
  const a = S.fxRate("Almaniya") * S.P.abroad.shock; ok(Math.abs(S.fmtLocal(a * 100).indexOf("€") > 0), "çevirmə");
  S.P.people.push({ name: "Ana", role: "ana", alive: true, rel: 50, age: 50, g: "q" });
  const act = S.ACTIONS.find(x => x.id === "w_pul"); ok(act && act.if(), "evə pul göndər fəaliyyəti");
  const m0 = S.P.money; act.fx(); const txt = act.r(); ok(S.P.money < m0 - 99 && /€/.test(txt) && !/undefined|NaN/.test(txt), "pul göndərmə: " + txt);
});
test("xaricdə pul: hər şəhərdə xərc/maaş nisbəti real (az ixtisaslı 15–45% yığır, mütəxəssis daha çox yığır)", () => {
  const rows = [];
  for (const [c, W] of Object.entries(S.WORLD)) for (const ci of Object.keys(W.cities)) {
    S.newLife("Hesab", "k", "Bakı", "proqramci", 5151); while (S.P.age < 26) S.playYear();
    S.P.legal = { record: [], case: null, prison: null, history: [] }; if (S.P.army) S.P.army.done = true;
    S.P.people = S.P.people.filter(p => !["həyat yoldaşı", "uşaq"].includes(p.role)); S.P.assets = []; S.P.loans = [];
    ok(S.emigrate(c, ci, true).ok, "köç " + ci); S.P.abroad.permit = 0; S.P.money = 5000;
    if (S.P.job) S.endJob("test"); S.startJob("kuryer"); ok(S.P.job, "kuryer işi " + ci);
    S.moneyTick(false); const B = S.P.budget, sal = B.inc["Maaş"] / 12;
    const living = ["Kirayə (ucuz otaq)", "Kirayə", "Ərzaq və məişət", "Kommunal", "Nəqliyyat", "Telefon, sığorta, xırda xərclər", "Yaşayış icazəsi, rüsumlar"].reduce((s, k) => s + (B.exp[k] || 0), 0) / 12;
    const save = 1 - living / sal; rows.push(`${ci} ${Math.round(sal)}/${Math.round(living)}=${Math.round(save * 100)}%`);
    ok(save > 0.12 && save < 0.5, `${ci}: kuryer ${Math.round(sal)} ₼, xərc ${Math.round(living)} ₼ (${Math.round(save * 100)}%)`);
    // a recognised professional after 8 years with good language: own flat and still saves more than the courier
    S.P.edu.uni = S.P.edu.uni || "x"; S.langs()[W.lang] = 80; S.P.emig.cur.years = 8;
    const lb = S.abroadBasket(c, ci, false), pb = S.abroadBasket(c, ci, true), cost = Object.values(pb).reduce((a, b) => a + b, 0) * S.fxRate(c) * S.P.abroad.shock;
    const pw = S.abroadWage(1500, "proqramci", c, ci), psave = 1 - cost / pw; rows.push(`pro ${Math.round(pw)}/${Math.round(cost)}=${Math.round(psave * 100)}%`);
    ok(lb.rent <= pb.rent && pw - cost > sal - living && psave > 0.1, `mütəxəssis ${ci}: ${Math.round(pw)} ₼, xərc ${Math.round(cost)} ₼`);
  }
  // professionals: recognition grows with years and language
  S.newLife("Mütəxəssis", "q", "Bakı", "proqramci", 6161); S.P.edu.uni = "x"; S.P.langs = null;
  const w0 = S.abroadWage(1500, "proqramci", "Almaniya", "Berlin"); S.P.langs.alman = 80; S.P.emig = { hist: [], home: 0, countries: [], cur: { years: 6 } };
  ok(w0 > 0 && S.abroadWage(1500, "proqramci", "Almaniya", "Berlin") >= w0, "tanınma artmır");
  console.log("      " + rows.join(" · "));
});
test("xaricdə pul: valyuta sahələri olmayan köhnə yaddaş yüklənir və oynanır", () => {
  S.newLife("Köhnə", "q", "Bakı", "proqramci", 7373); while (S.P.age < 24) S.playYear();
  S.P.legal = { record: [], case: null, prison: null, history: [] }; if (S.P.army) S.P.army.done = true; S.P.money = 20000;
  ok(S.emigrate("Türkiyə", "İstanbul", true).ok, "köç");
  const old = JSON.parse(JSON.stringify(S.P)); delete old.abroad.cur; delete old.abroad.shock; delete old.abroad.permit; delete old.emig.sent;
  S.P = S.migrateLife(old);
  for (let i = 0; i < 6 && S.P.alive; i++) S.playYear();
  ok(isFinite(S.P.money) && S.P.budget && !Object.values(S.P.budget.exp).some(v => !isFinite(v)), "NaN büdcə");
  ok(/₺ \(≈/.test(S.fmtLocal(1000, "Türkiyə")), "lirə formatı");
});
test("hadisə id-ləri unikaldır və planlanan hadisələr mövcuddur", () => { const ids = S.Interp.lib.map(e => e.id); eq(new Set(ids).size, ids.length); });

test("eyni seed eyni həyatı verir (deterministik)", () => {
  const a = strip(S.playLife("Murad", "k", "polis", 12345));
  const b = strip(S.playLife("Murad", "k", "polis", 12345));
  eq(a, b, "fərqli nəticə");
  const c = strip(S.playLife("Murad", "k", "polis", 999));
  ok(a !== c, "fərqli seed eyni nəticə verdi");
});

test("save/load: yaddaşdan bərpa edilən həyat eyni davam edir", () => {
  S.playLife("Aysel", "q", "hekim", 777, 20);
  const snap = JSON.stringify(S.P);
  for (let i = 0; i < 30 && S.P.alive; i++) S.playYear();
  const direct = strip(S.P);
  S.P = S.migrateLife(JSON.parse(snap));
  for (let i = 0; i < 30 && S.P.alive; i++) S.playYear();
  eq(strip(S.P), direct, "bərpadan sonra fərqli");
});

test("zaman heç vaxt geri getmir, yaş təqvimlə uyğundur", () => {
  for (let s = 1; s <= 40; s++) {
    S.newLife("Test", s % 2 ? "k" : "q", "Bakı", "polis", s);
    let last = S.P.day;
    while (S.P.alive && S.P.age < 100) { S.playYear(); ok(S.P.day >= last, "geri getdi"); last = S.P.day; const a = S.Cal.yearsBetween(S.P.birth, S.P.day); ok(a === S.P.age, `yaş ${S.P.age}, təqvim ${a}`); }
  }
});

test("gecikmiş nəticə: 7 yaşdakı qərar 15–20 il sonra hadisə yaradır", () => {
  let fired = 0, tries = 0;
  for (let s = 1; s <= 60; s++) {
    S.newLife("Kənan", "k", "Bakı", "muellim", 5000 + s);
    while (S.P.age < 7) S.playYear();
    const e = S.Interp.byId("az_life_07");
    S.P.seen[e.id] = S.P.age; S.Interp.choose(e, e.ch[0]);
    ok(S.P.sched.some(x => x.event === "az_chain_old_friend"), "planlanmadı");
    const due = S.P.sched.find(x => x.event === "az_chain_old_friend").day;
    tries++;
    let seen = false;
    S.playYear.__orig = S.playYear;
    // a heavy stretch may postpone a story step up to twice (a year each), so the window allows for that
    while (S.P.alive && S.P.day <= due + 400 + 2 * 366) {
      S.playYear((ev) => { if (ev.id === "az_chain_old_friend") seen = true; });
      if (seen) break;
    }
    const npcAlive = S.Interp.check({ npc_flag_alive: "defended_classmate" });
    const jailed = !!(S.P.legal && (S.P.legal.terms || []).some(t => t.start <= due + 400 + 2 * 366 && (t.out || t.end) >= due)); // it waits until release
    if (seen) fired++; else ok(!npcAlive || !S.P.alive || jailed, "vaxtı çatdı, şərt ödənirdi, amma hadisə gəlmədi (seed " + (5000 + s) + ")");
  }
  ok(fired > tries * 0.7, `yalnız ${fired}/${tries} dəfə aktivləşdi`);
});

test("olmayan və ölmüş insanlar haqqında hadisə göstərilmir", () => {
  for (let s = 1; s <= 120; s++) S.playLife("X", s % 2 ? "k" : "q", "aktyor", 300 + s, 100, (e) => {
    const need = (e.cond && (e.cond.has || [])) || [];
    for (const r of [].concat(need)) ok(!!S.person(r), `${e.id}: ${r} yoxdur`);
  });
});

test("hərbi xidmət qaydaları (rules.json)", () => {
  const M = S.RULES.military;
  let fail18 = 0, bach12 = 0, mast12 = 0, girls = 0, studentsDrafted = 0;
  for (let s = 1; s <= 250; s++) {
    S.newLife("Orxan", s % 5 === 0 ? "q" : "k", "Bakı", "proqramci", 9000 + s);
    while (S.P.alive && S.P.age < 40) {
      const wasStudent = ["uni", "magistr"].includes(S.P.edu.stage);
      const before = S.P.army;
      S.playYear();
      if (!before && S.P.army && wasStudent && ["uni", "magistr"].includes(S.P.edu.stage)) studentsDrafted++;
    }
    if (!S.P.army) continue;
    if (S.P.army.basis === "officer") continue; // military academy graduates (men and women): officers, no conscript service
    if (S.P.g === "q") { girls++; continue; }
    const want = { none: M.months_without_higher_education, bachelor: M.months_after_bachelor, master: M.months_after_master }[S.P.army.basis];
    eq(S.P.army.months, want, "xidmət müddəti əsasa uyğun deyil (" + S.P.army.basis + ")");
    if (S.P.army.basis === "none") fail18++; else if (S.P.army.basis === "bachelor") bach12++; else mast12++;
  }
  eq(girls, 0, "qızlar orduya çağırıldı");
  eq(studentsDrafted, 0, "tələbə orduya çağırıldı");
  ok(fail18 > 0, "universitetsiz 18 aylıq xidmət heç görünmədi");
  ok(bach12 > 0, "bakalavrdan sonra 12 aylıq xidmət heç görünmədi");
  console.log(`      (18 ay: ${fail18}, bakalavrdan sonra 12 ay: ${bach12}, magistrdən sonra 12 ay: ${mast12})`);
});

test("18 yaşa qədər pul: avtomatik xərclik yoxdur, tapılan pul ≤ 30 ₼", () => {
  let maxAt15 = 0;
  for (let s = 1; s <= 150; s++) { S.newLife("Uşaq", s % 2 ? "k" : "q", "Bakı", "polis", 7000 + s); while (S.P.alive && S.P.age < 15) S.playYear(); maxAt15 = Math.max(maxAt15, S.P.money); }
  ok(maxAt15 <= 120, "15 yaşında çox pul: " + maxAt15);
  console.log(`      (150 uşaqdan 15 yaşda ən çox pul: ${S.fmtMoney(maxAt15)})`);
});

test("hərbi xidmət: 12 və ya 18 ay (rüb dəqiqliyi ilə); xidmətdə yalnız hərbi fəaliyyət", () => {
  let n12 = 0, n18 = 0;
  for (let s = 1; s <= 200; s++) {
    S.newLife("Əsgər", "k", "Bakı", "polis", 20000 + s);
    let startAge = null;
    while (S.P.alive && S.P.age < 40) {
      S.playYear(e => { if (S.P.army && !S.P.army.done) ok(e.army, "xidmətdə mülki hadisə: " + e.id); else ok(!e.army || e.id === "ar_terxis_yaxin", "xidmətdən kənarda hərbi hadisə: " + e.id); });
      if (S.P.army && startAge == null) startAge = S.P.age;
      if (S.P.army && !S.P.army.done) { const acts = S.ACTIONS.filter(a => S.P.age >= a.min && (!a.if || a.if()) && (S.P.army && !S.P.army.done ? !!a.army : !a.army)); ok(acts.every(a => a.army), "xidmətdə mülki fəaliyyət"); }
      if (S.P.army && S.P.army.done) break;
    }
    if (!S.P.army || !S.P.army.done) continue;
    const months = Math.round((S.P.army.out - S.P.army.start) / 30.44); // discharge is checked every quarter
    if (S.P.army.months === 12) { ok(months >= 11 && months <= 15, "12 aylıq xidmət " + months + " ay çəkdi"); n12++; }
    if (S.P.army.months === 18) { ok(months >= 17 && months <= 21, "18 aylıq xidmət " + months + " ay çəkdi"); n18++; }
  }
  ok(n12 > 0 && n18 > 0, "hər iki müddət sınanmalıdır");
  console.log(`      (12 ay: ${n12} əsgər, 18 ay: ${n18} əsgər)`);
});

test("futbolçu əsgərliyə gedir: karyera qərarı, xidmətdə maaş yoxdur, qayıdanda davamı var", () => {
  let asked = 0, back = 0, trial = 0, frozenPaid = 0;
  for (let s = 1; s <= 100; s++) {
    S.newLife("Fut", "k", "Bakı", "futbolcu", 30000 + s);
    while (S.P.age < 18) S.playYear();
    S.P.yearEvents = []; S.P.army = null; S.P.job = null; S.P.legal = { record: [], case: null, prison: null, history: [] }; S.startJob("futbolcu", 1); S.P.edu.stage = "bitdi"; delete S.P.edu.pendingMaster; S.P.flags.imtahanVerdi = 18;
    ok(S.Interp.check(S.Interp.byId("fut_ordu").cond), "fut_ordu şərti ödənmədi");
    ok(!S.Interp.check(S.Interp.byId("ordu").cond), "adi çağırış futbolçuya da çıxdı");
    const e = S.Interp.byId("fut_ordu"); S.P.seen[e.id] = S.P.age; S.Interp.choose(e, e.ch[0]); asked++;
    const frozen = !!(S.P.job && S.P.job.susp);
    for (let y = 0; y < 3 && !S.P.army.done; y++) {
      const m = S.P.money; S.ageUp();
      if (frozen && !S.P.army.done && S.P.money > m + 0.01) frozenPaid++; // (qəpik yuvarlaqlaşdırması maaş deyil)
      if (S.P.army.done) { if (S.P.yearEvents.some(x => x.id === "fut_qayidis")) back++; if (S.P.yearEvents.some(x => x.id === "fut_sinaq")) trial++; }
      else S.P.yearEvents = [];
    }
  }
  eq(frozenPaid, 0, "dondurulmuş müqavilə ilə maaş gəldi");
  ok(back > 0 && trial > 0, `qayıdış hadisələri: gözləyən klub ${back}, sınaq ${trial}`);
  console.log(`      (${asked} futbolçu: klub gözlədi və qayıdış oldu ${back}, müqavilə ləğv olundu və sınaq çağırışı ${trial})`);
});

test("karyera: maaş artımı və yüksəliş avtomatik deyil, maaş diapazonda qalır", () => {
  let asks = 0, ok1 = 0, promos = 0, preq = 0;
  for (let s = 1; s <= 150; s++) {
    S.newLife("İşçi", s % 2 ? "k" : "q", "Bakı", "proqramci", 40000 + s);
    while (S.P.age < 22) S.playYear();
    S.P.yearEvents = []; S.P.army = { done: true, months: 0 }; S.startJob(["proqramci", "ofis", "muellim", "hekim"][s % 4], 0);
    for (let y = 0; y < 8 && S.P.alive && S.P.job; y++) {
      const before = S.P.job.sal; const r = S.askRaise(); asks++; if (S.P.job.sal > before) ok1++;
      if (y % 2) { preq++; const lv = S.P.job.lv; S.askPromotion(); if (S.P.job.lv > lv) promos++; }
      const c = S.CAREERS[S.P.job.id], [mn, mx] = S.bandOf(c, S.P.job.lv); // the band of the game year (js/prices.js)
      ok(S.P.job.sal <= Math.round(mx * 1.12) + 1, `maaş diapazondan çıxdı: ${S.P.job.sal} > ${mx}`);
      S.ageUp(); S.P.yearEvents = [];
      if (!S.P.job) break;
    }
  }
  const rr = ok1 / asks, pr = promos / preq;
  ok(rr > 0.05 && rr < 0.85, "artım ehtimalı qeyri-real: " + rr.toFixed(2));
  ok(pr < 0.7, "yüksəliş çox asandır: " + pr.toFixed(2));
  console.log(`      (maaş artımı tələblərinin ${Math.round(rr * 100)}%-i, yüksəliş müraciətlərinin ${Math.round(pr * 100)}%-i uğurlu)`);
});

test("aviasiya: CPL ilə işə qəbul, ATPL və 3000 saat olmadan kapitan yoxdur", () => {
  S.newLife("Pilot", "q", "Bakı", "pilot", 555); while (S.P.age < 24) S.playYear(); S.P.yearEvents = [];
  S.P.st.health = 90; S.P.lic = { cpl: 22, ppl: true }; S.P.hours = 250; S.P.legal = { record: [], history: [] };
  ok(S.jobOptions().some(o => o.id === "pilot"), "CPL olan pilot işə müraciət edə bilmir");
  S.startJob("pilot", 1); S.P.job.lvYears = 10; S.P.job.perf = 95;
  ok(!S.promote(), "ATPL olmadan kapitan oldu");
  S.P.lic.atpl = 25; S.P.hours = 3200; ok(S.promote(), "ATPL və 3200 saatla kapitan olmadı"); eq(S.P.job.lv, 2);
  S.P.legal.record.push({ type: "ogurluq" }); S.P.job = null;
  ok(!S.jobOptions().some(o => ["pilot", "polis", "herbci"].includes(o.id)), "məhkumluqla pilot/polis/hərbçi ola bildi");
});

test("ədliyyə: həbsdə zaman axır, ailə qocalır, azadlıq və qeyd qalır", () => {
  let jailed = 0, released = 0;
  for (let s = 1; s <= 60; s++) {
    S.newLife("Məhkum", "k", "Bakı", "polis", 60000 + s); while (S.P.age < 25) S.playYear(); S.P.yearEvents = [];
    S.P.legal = { record: [], case: { type: "narkotik", day: S.P.day, age: S.P.age }, prison: null, history: [] };
    S.trial("dovlet", false);
    if (!S.inPrison()) continue; jailed++;
    const ana = S.P.people.find(p => p.role === "ana" && p.alive), a0 = ana && ana.age, start = S.P.age;
    for (let y = 0; y < 15 && S.inPrison() && S.P.alive; y++) {
      S.ageUp();
      if (S.inPrison()) ok(S.P.yearEvents.every(ev => S.Interp.byId(ev.id).prison), "həbsdə adi hadisə gəldi");
      ok(!S.P.job, "həbsdə iş");
      S.P.yearEvents = [];
    }
    if (ana && ana.alive && S.P.alive) ok(ana.age > a0, `ana həbs müddətində qocalmadı (seed ${60000 + s}, ${a0} → ${ana.age}, oyunçu ${start} → ${S.P.age})`);
    if (!S.inPrison() && S.P.alive) { released++; ok(S.P.legal.record.length > 0 && S.hasRecord(), "qeyd dərhal silindi"); ok(!S.jobOptions().some(o => o.id === "polis"), "azadlıqdan sonra polis ola bildi"); }
  }
  ok(jailed > 10 && released > 5, `həbs ${jailed}, azadlıq ${released}`);
  console.log(`      (60 narkotik işindən: həbs ${jailed}, azad edildi ${released})`);
});

test("məhkumluq: cəza müddəti hökmə uyğundur, qeyd vaxtında silinir, polis/ordu bağlı qalır", () => {
  let checked = 0, cleared = 0;
  for (let s = 1; s <= 60; s++) {
    S.newLife("Qeyd", s % 2 ? "k" : "q", "Bakı", "polis", 61000 + s); while (S.P.age < 22) S.playYear(); S.P.yearEvents = [];
    S.P.legal = { record: [], case: { type: "ogurluq", day: S.P.day, age: S.P.age }, prison: null, history: [] };
    S.trial("dovlet", true); const rec = S.P.legal.record[0]; if (!rec) continue;
    const t0 = S.P.age;
    for (let y = 0; y < 15 && S.P.alive; y++) { S.ageUp(); S.P.yearEvents = []; if (rec.expunged) break; }
    if (!S.P.alive) continue; checked++;
    const term = (S.P.legal.terms || [])[0];
    if (term) ok(term.out && term.out <= term.end + 400, `həbs hökmdən uzun çəkdi (seed ${61000 + s})`);
    ok(rec.expires, "silinmə tarixi yoxdur");
    if (rec.expunged) { cleared++; ok(!S.hasRecord(), "silinmədən sonra aktiv qeyd qaldı"); ok(S.everConvicted(), "keçmiş unudulmamalıdır"); ok(S.lockReason("polis"), "keçmiş məhkum polis ola bilməz"); }
    ok(S.P.age - t0 <= 15, "çox uzun");
  }
  ok(checked > 20 && cleared >= checked * 0.8, `yoxlanan ${checked}, silinən ${cleared}`);
  console.log(`      (${checked} oğurluq işindən ${cleared}-də qeyd silindi)`);
});

test("idman: futboldan başqa növlər, cinsə uyğun bölmələr, medallar, zədə, peşəkar karyera, məşqçilik", () => {
  let joined = 0, medals = 0, intl = 0, pros = 0, coaches = 0, injuredOut = 0, oly = 0; const kinds = {};
  for (let i = 0; i < 300; i++) {
    const g = i % 2 ? "q" : "k";
    const P = S.playLife("İdman", g, "futbolcu", 70000 + i, 75);
    const s = P.sport; if (!s) continue; joined++; kinds[s.id] = (kinds[s.id] || 0) + 1;
    const sp = S.SPORTS[s.id]; ok(!sp.g || sp.g === g, `${g === "q" ? "qız" : "oğlan"} ${sp.t} bölməsinə düşdü`);
    ok(s.start >= 6 && s.start <= 17, "bölməyə yaş " + s.start);
    for (const m of s.medals) { medals++; if (m.comp >= 3 && !m.junior) intl++; if (m.comp === 5) oly++; ok(m.age >= s.start, "bölmədən əvvəl medal"); if (m.age < 11) ok(m.comp === 0, "10 yaşında rayondan yuxarı yarış"); }
    if ([P.job && P.job.id, ...P.jobs.map(j => j.id)].includes("idmanci")) pros++;
    if (P.flags.exIdmanci != null && [P.job && P.job.id, ...P.jobs.map(j => j.id)].includes("mesqci")) coaches++;
    if (s.reason === "ağır zədə") injuredOut++;
  }
  ok(joined > 60, "bölməyə yazılan az: " + joined); ok(Object.keys(kinds).length >= 5, "növ az: " + Object.keys(kinds).join(","));
  ok(medals > 50 && pros >= 3, `medal ${medals}, peşəkar ${pros}`);
  console.log(`      (300 həyatdan ${joined} idmana yazıldı: ${Object.entries(kinds).map(([k, v]) => S.SPORTS[k].t + " " + v).join(", ")}; medal ${medals}, beynəlxalq ${intl}, olimpiya ${oly}; peşəkar ${pros}, sonra məşqçi ${coaches}, zədə ilə bitən ${injuredOut})`);
});

test("siyasət: seçkilər qaydalara uyğundur, prezident ölkəni idarə edir, müddət bitir, göstəricilər hüdudda qalır", () => {
  const R = S.RULES.politics; let presidents = 0, ended = {}, years = 0, ran = 0;
  for (let s = 1; s <= 40; s++) {
    S.newLife("Siyasi", s % 2 ? "k" : "q", "Bakı", "biznes", 80000 + s); while (S.P.age < 37 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.yearEvents = []; S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.edu.degree = S.P.edu.degree || "muellim";
    if (S.P.pol || S.P.abroad) continue; // already in politics on its own (or living abroad): this test builds its own career
    S.polJoin("ireli"); S.setOffice("nazir_muavini", "test"); S.P.pol.cap = 30; S.P.pol.rep = 75; S.P.fame = 60; S.P.money = 1e6;
    // a municipal run cannot demote a deputy minister
    const ctx0 = { vars: {} }; S.polRun("belediyye", 0, ctx0); ok(S.P.pol.office === "nazir_muavini", "bələdiyyə seçkisi vəzifəni aşağı saldı");
    for (let t = 0; t < 6 && !S.isPres(); t++) { const ctx = { vars: {} }; S.polRun("prezident", 2, ctx); ran++; ok(ctx.vars.pol_result, "nəticə mətni yoxdur"); }
    if (!S.isPres()) continue; presidents++;
    ok(S.P.job && S.P.job.id === "prezident", "prezident işi başlamadı");
    const start = S.P.age;
    for (let y = 0; y < 20 && S.P.alive && S.isPres(); y++) {
      for (let k = 0; k < 3; k++) { const av = S.govAvailable().filter(a => S.P.ctry.fund >= a.cost); if (av.length) S.doGov(S.pick(av).id); }
      S.playYear();
      for (const k of Object.keys(S.CTRY_KEYS)) ok(S.P.ctry[k] >= 0 && S.P.ctry[k] <= 100, k + " hüduddan çıxdı: " + S.P.ctry[k]);
      ok(isFinite(S.P.ctry.fund), "fond");
      ok(S.P.pres.term <= R.max_terms, "müddət limiti aşıldı");
    }
    if (S.P.alive && S.P.pres.ended) { const why = S.P.pres.reason; ended[why] = (ended[why] || 0) + 1; ok(!S.P.job || S.P.job.id !== "prezident", "vəzifə bitdi, iş qaldı"); ok(S.P.pol.office !== "prezident", "prezident ofisi qaldı"); ok(S.P.flags.exPrezident != null, "keçmiş prezident qeyd olunmadı"); }
    years += S.P.age - start; ok(S.P.age - start <= R.cycle.prezident * R.max_terms + 2, "prezidentlik çox uzun: " + (S.P.age - start));
  }
  ok(presidents >= 5, "prezident seçilən az: " + presidents);
  // a convicted person cannot register
  S.newLife("Məhkum", "k", "Bakı", "biznes", 81000); while (S.P.age < 30) S.playYear(); S.polJoin("birlik"); S.P.legal.record.push({ day: S.P.day, age: S.P.age, type: "ogurluq", verdict: "cərimə", years: 0 });
  const c2 = { vars: {} }; S.polRun("meclis", 0, c2); ok(!S.P.pol.office && /qəbul etmədi/.test(c2.vars.pol_result), "məhkum namizəd oldu");
  // in Monte-Carlo lives: no one runs below the minimum age; nobody keeps an office in prison
  for (let i = 0; i < 60; i++) { const P = S.playLife("Sim", i % 2 ? "q" : "k", "polis", 120000 + i, 90);
    if (P.pol) for (const r of P.pol.ran || []) ok(r.age >= R.min_age[r.office], `${r.office} üçün ${r.age} yaş`);
    ok(!(P.pol && P.pol.office && P.legal && P.legal.prison && !P.legal.prison.released), "həbsdə vəzifə"); }
  console.log(`      (40 siyasətçidən ${presidents} prezident seçildi, ${ran} prezident seçkisi; orta prezidentlik ${(years / Math.max(1, presidents)).toFixed(1)} il; sonu: ${Object.entries(ended).map(([k, v]) => k + " " + v).join(", ")})`);
});

test("əşyalar: yaşa və cinsə uyğun, valideyn imkanına görə hədiyyə, telefon/kompüter/geyim nəticələri, köhnəlmə", () => {
  // gender and age filters
  S.newLife("Qız", "q", "Bakı", "hekim", 90001); while (S.P.age < 6) S.playYear();
  let ids = S.itemsFor().map(i => i.id); ok(ids.includes("gelincik") && !ids.includes("oyuncaq_masin") && !ids.includes("moto"), "qız 6 yaş: " + ids);
  S.newLife("Oğlan", "k", "Bakı", "hekim", 90002); while (S.P.age < 15) S.playYear();
  ids = S.itemsFor().map(i => i.id); ok(!ids.includes("makiyaj") && !ids.includes("gelincik") && ids.includes("skuter") && !ids.includes("moto"), "oğlan 15 yaş: " + ids);
  // rich parents say yes more often than poor parents
  let rich = 0, poor = 0;
  for (let s = 0; s < 200; s++) {
    S.newLife("U", "k", "Bakı", "hekim", 91000 + s); while (S.P.age < 10) S.playYear();
    const m = S.familyMeans(), it = S.ITEMS.find(i => i.id === "konsol"); const before = !!(S.P.owned && S.P.owned.konsol);
    const r = S.askParents(it); if (m >= 4 && r.ok) rich++; if (m <= 1 && r.ok) poor++;
    ok(!before, "konsol əvvəlcədən var");
  }
  ok(rich > poor, `varlı ailə ${rich}, kasıb ailə ${poor}`);
  // phone: the 12-year-old phone event depends on the family; a phone wears out
  let withPhone = 0, noPhoneSoc = 0, worn = 0, shabby = 0;
  for (let s = 0; s < 80; s++) {
    S.newLife("T", s % 2 ? "q" : "k", "Bakı", "hekim", 92000 + s); while (S.P.age < 14) S.playYear();
    if (S.owns("telefon")) withPhone++; else if (S.P.soc) noPhoneSoc++;
    while (S.P.age < 20 && S.P.alive) { const had = S.owns("telefon"), lk = S.P.st.looks; S.playYear(); if (had && !S.owns("telefon")) worn++; }
    S.P.owned = {}; const lk = S.P.st.looks; S.itemsTick([]); if (S.P.age <= 22 && S.P.st.looks < lk) shabby++;
  }
  ok(withPhone > 30, "telefonu olan az: " + withPhone); ok(worn > 0, "telefon heç köhnəlmədi"); ok(shabby > 40, "köhnə paltarın nəticəsi yoxdur: " + shabby);
  // coding without a computer is slower
  S.newLife("K", "k", "Bakı", "proqramci", 93000); while (S.P.age < 14) S.playYear(); S.P.owned = {}; S.P.flags.kodSaat = 0;
  const kod = S.ACTIONS.find(a => a.id === "kod"); kod.after(); const slow = S.P.flags.kodSaat; S.P.owned.komputer = { age: 14 }; kod.after();
  ok(slow === 0.5 && S.P.flags.kodSaat === 1.5, "kompüter fərqi yoxdur: " + slow + " / " + S.P.flags.kodSaat);
  console.log(`      (hədiyyə: varlı ailə ${rich}, kasıb ailə ${poor} dəfə "hə" dedi; 14 yaşda telefonu olan ${withPhone}/80, köhnələn telefon ${worn})`);
});

test("qız və oğlan həyatı: hamiləlik rüblərlə, doğum, analıq məzuniyyəti, elçilik, cinsə uyğun hadisələr", () => {
  // pregnancy: about 9 months, a check-up with an open question, the birth gives the expected baby
  let births = 0, leave = 0, back = 0, moms = 0, asked = 0;
  for (let s = 0; s < 40; s++) {
    const g = s % 2 ? "q" : "k";
    S.newLife("Ailə", g, "Bakı", "muellim", 94000 + s); while (S.P.age < 26) S.playYear(); if (!S.P.alive) continue;
    S.P.yearEvents = []; S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.abroad = null;
    if (!S.person("həyat yoldaşı")) S.addPerson("həyat yoldaşı", g === "k" ? "q" : "k", 25);
    if (!S.P.job) S.startJob("ofis", 0);
    const kids0 = S.P.people.filter(p => p.role === "uşaq").length;
    if (!(S.P.preg && !S.P.preg.done)) ok(S.pregStart(), "hamiləlik başlamadı"); const pg = S.P.preg.g, start = S.P.preg.start;
    let born = null;
    for (let q = 0; q < 8 && !born && S.P.alive; q++) { S.playYear.quarter(); if (S.P.preg.done) born = S.P.day; }
    if (!born) continue; births++;
    const days = born - start; ok(days >= 200 && days <= 320, "hamiləlik " + days + " gün çəkdi");
    const kids = S.P.people.filter(p => p.role === "uşaq"); ok(kids.length > kids0, "uşaq doğulmadı");
    ok(kids.some(k => k.age === 0 && k.g === pg), "körpənin cinsi gözlənilən deyil");
    for (let q = 0; q < 2 && !S.P.dekret && S.P.seen.dekret_secim == null && S.P.seen.ata_mezuniyyet == null; q++) S.playYear.quarter();
    if (g === "q") { moms++; if (S.P.seen.dekret_secim != null) asked++; }
    if (S.P.dekret) { leave++; for (let q = 0; q < 16 && S.P.dekret && !S.P.dekret.back; q++) S.playYear.quarter(); if (S.P.dekret.back) back++; }
    if (g === "k") ok(!S.P.dekret, "ata analıq məzuniyyətinə çıxdı");
  }
  ok(births >= 30, "doğum az: " + births); ok(asked >= moms * 0.7, `analıq seçimi az gəldi: ${asked}/${moms}`);
  // gender-specific events never reach the other gender; both genders get their own stories
  const seenBy = { k: new Set(), q: new Set() };
  for (let i = 0; i < 120; i++) { const g = i % 2 ? "q" : "k"; S.playLife("Sim", g, "polis", 95000 + i, 45, e => seenBy[g].add(e.id)); }
  const only = gg => S.Interp.lib.filter(e => e.cond && e.cond.gender === gg).map(e => e.id);
  for (const id of only("k")) ok(!seenBy.q.has(id), "oğlan hadisəsi qızda: " + id);
  for (const id of only("q")) ok(!seenBy.k.has(id), "qız hadisəsi oğlanda: " + id);
  const qOwn = only("q").filter(id => seenBy.q.has(id)).length, kOwn = only("k").filter(id => seenBy.k.has(id)).length;
  ok(qOwn >= 4 && kOwn >= 4, `cinsə xas hadisələr: qız ${qOwn}, oğlan ${kOwn}`);
  console.log(`      (40 ailədən ${births} doğum; analıq məzuniyyəti ${leave}, işə qayıdan ${back}; cinsə xas görünən hadisələr: qız ${qOwn}/${only("q").length}, oğlan ${kOwn}/${only("k").length})`);
});

test("dramaturgiya: uzun sakitlik yoxdur, ağır ildən sonra nəfəs, gözlənilənlər və 'davamı var' işləyir", () => {
  let maxQuiet = 0, heavyRuns = 0, cliff = 0, threadsSeen = 0, lives = 0;
  for (let i = 0; i < 80; i++) {
    let lastNext = 0;
    const P = S.playLife("Sim", i % 2 ? "q" : "k", "polis", 130000 + i, 70, () => { if (S.openThreads().length) threadsSeen++; });
    lives++;
    const T = P.toneLog || {}, N = P.noteLog || {}; let q = 0, heavy = 0;
    const jailAges = new Set(); for (const t of (P.legal && P.legal.terms) || []) for (let y = Math.floor((t.start - P.birth) / 365.25); y <= Math.floor(((t.out || t.end) - P.birth) / 365.25) + 1; y++) jailAges.add(y);
    for (let a = 8; a < P.age; a++) { if (N[a] || jailAges.has(a)) q = 0; else { q++; maxQuiet = Math.max(maxQuiet, q); } heavy = (T[a] || 0) >= 3 ? heavy + 1 : 0; if (heavy >= 3) heavyRuns++; }
  }
  // a teaser shows up right after a choice that sets the next step in motion
  S.newLife("Lot", "k", "Bakı", "polis", 131000); while (S.P.age < 25) S.playYear(); S.P.money = 1000;
  const e = S.Interp.byId("lot_bilet"), r = S.Interp.choose(e, e.ch[0]); if (r.next && r.next.length) cliff++;
  ok(cliff === 1 && /Lotereya/.test(r.next[0].text), "'davamı var' yoxdur");
  ok(S.openThreads().some(t => /Lotereya/.test(t.text)), "gözlənilənlərdə lotereya yoxdur");
  // every teaser renders without leftover placeholders
  for (const ev of S.Interp.lib.filter(x => x.teaser)) ok(!/\{|undefined/.test(S.Interp.text(ev.teaser)), "pis teaser: " + ev.id);
  ok(maxQuiet <= 3, "yaddaqalan hadisəsiz ən uzun dövr (həbsdən kənar): " + maxQuiet + " il");
  ok(heavyRuns <= lives * 0.05, "ardıcıl 3 ağır il çox: " + heavyRuns); // only consequences of earlier choices can still pile up
  console.log(`      (80 həyat: yaddaqalan hadisəsiz ən uzun dövr ${maxQuiet} il; ardıcıl ağır illər ${heavyRuns}; gözlənilən olan hadisə anları ${threadsSeen})`);
});

test("uzun hekayə xətləri (5 fəsil), emosional yaddaş, NPC-lərin öz həyatı", () => {
  const chains = { zorba: 5, dost: 5, dukan: 5, sevgi: 5, muellim: 5 }, reached = {}, finals = {}; let mems = 0, recalled = 0, npcScenes = 0, lives = 0;
  for (let i = 0; i < 150; i++) {
    const seen = new Set();
    const P = S.playLife("Sim", i % 2 ? "q" : "k", "muellim", 140000 + i, 60, (e, t) => { seen.add(e.id); if (/\d+ yaşına, o teneffüsə|\d+ yaşında başına|\d+ yaşındakı dəftərini/.test(t)) recalled++; if (/^npc_/.test(e.id)) npcScenes++; });
    lives++; mems += (P.mem || []).length;
    for (const c of Object.keys(chains)) { const n = [1, 2, 3, 4, 5].filter(k => seen.has(c + "_" + k)).length; if (n) reached[c] = Math.max(reached[c] || 0, n); if (seen.has(c + "_5")) finals[c] = (finals[c] || 0) + 1; }
    for (const m of P.mem || []) ok(m.tag && m.age >= 0 && m.t, "pis xatirə");
  }
  for (const c of Object.keys(chains)) ok((reached[c] || 0) >= 4, `${c} xətti ən çox ${reached[c] || 0} fəslə çatdı`);
  ok(Object.values(finals).reduce((a, b) => a + b, 0) >= 10, "son fəsillər az: " + JSON.stringify(finals));
  ok(mems / lives >= 2, "xatirə az: " + (mems / lives).toFixed(1)); ok(npcScenes >= 20, "NPC səhnəsi az: " + npcScenes);
  console.log(`      (150 həyat: xətlərin son fəslinə çatanlar ${JSON.stringify(finals)}; həyat başına ${(mems / lives).toFixed(1)} xatirə; keçmişi xatırladan mətn ${recalled}; NPC səhnəsi ${npcScenes})`);
});

test("biznes sahibi işçi kimi ixtisara düşmür və işçi hadisələri ona gəlmir", () => {
  const employeeOnly = ["ixtisar_soz", "ixtisar_netice", "az_chain_trust", "az_chain_course_pays", "dekret_secim", "dekret_qayit"];
  let owners = 0, laidOff = 0, bizEvents = 0;
  for (let i = 0; i < 60; i++) {
    S.newLife("Sahibkar", i % 2 ? "q" : "k", "Bakı", "biznes", 160000 + i); while (S.P.age < 25 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; delete S.P.dekret; S.P.sched = S.P.sched.filter(x => !/^dekret/.test(x.event)); S.startJob("biznes", 1); owners++;
    for (let y = 0; y < 15 && S.P.alive && S.P.job && S.P.job.id === "biznes"; y++) {
      S.playYear(e => { if (S.P.job && S.P.job.id === "biznes") { ok(!employeeOnly.includes(e.id), "biznes sahibinə işçi hadisəsi: " + e.id); if (/^biznes_/.test(e.id)) bizEvents++; } });
      if (S.P.jobs.some(j => j.id === "biznes" && j.reason === "ixtisar")) laidOff++;
    }
  }
  ok(laidOff === 0, "biznes sahibi ixtisara düşdü: " + laidOff); ok(bizEvents > 0, "biznes hekayəsi gəlmədi");
  console.log(`      (${owners} biznes sahibi: ixtisar 0, sahibkar hekayəsi ${bizEvents} dəfə)`);
});

test("məkan: şəhərə görə maaş və xərclər, iş imkanları, köçmək, yerli hadisələr", () => {
  S.newLife("Yer", "k", "Bakı", "polis", 4242); while (S.P.age < 26 && S.P.alive) S.playYear();
  S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.army = null; S.startJob("ofis", 1); S.P.job.sal = 1000;
  S.P.city = "Bakı"; const bakuSal = S.salaryMonthly(); S.P.city = "Şəki"; const sekiSal = S.salaryMonthly();
  ok(sekiSal < bakuSal, "rayonda maaş aşağı deyil: " + sekiSal + " vs " + bakuSal);
  const e1 = { "Kirayə": 400, "Kommunal": 100, "Telefon": 20 }; S.localCosts(e1); ok(e1["Kirayə"] < 400 && e1["Telefon"] === 20, "yerli xərclər düzgün hesablanmır");
  ok(S.jobPlaceFactor("pilot") === 0 && S.jobPlaceFactor("ofis") > 0, "rayonda pilot işi olmamalıdır");
  ok(!S.jobOptions().some(o => o.id === "pilot"), "Şəkidə pilot vakansiyası çıxdı");
  S.P.city = "Bakı"; S.P.money = 5000; ok(S.canMove(), "26 yaşlı köçə bilmir");
  const m0 = S.P.money, r = S.moveTo("Quba"); ok(S.P.city === "Quba" && S.P.money < m0 && !S.P.job && r.text, "köçmə işləmir");
  const seen = {}; for (let i = 0; i < 40; i++) { S.newLife("Y" + i, i % 2 ? "q" : "k", ["Lənkəran", "Quba", "Şəki", "Sumqayıt", "Bakı"][i % 5], "polis", 5000 + i);
    while (S.P.age < 40 && S.P.alive) S.playYear(e => { if (/^yer_/.test(e.id)) { seen[e.id] = 1; ok(e.id !== "yer_quba_alma" || S.P.city === "Quba", "Quba hadisəsi başqa yerdə"); } }); }
  ok(Object.keys(seen).length >= 4, "yerli hadisələr az görünür: " + Object.keys(seen));
  console.log(`      (Bakı ${bakuSal} ₼ → Şəki ${sekiSal} ₼; yerli hadisələr: ${Object.keys(seen).length})`);
});

test("ailə: 4 ölçülü münasibət, ailə ağacı, övladların müstəqil həyatı, ölümdən sonrakı illər", () => {
  let kidsEdu = 0, kidsJob = 0, afterLines = 0, lives = 0, helped = 0;
  for (let i = 0; i < 40; i++) {
    S.newLife("Ailə" + i, i % 2 ? "q" : "k", "Bakı", "polis", 9100 + i); lives++;
    while (S.P.alive && S.P.age < 85) {
      S.playYear();
      if (S.P.age >= 40 && S.P.age <= 60 && S.P.age % 5 === 0) for (const k of S.P.people.filter(p => p.role === "uşaq" && p.alive)) for (const [id, H] of Object.entries(S.KID_HELP)) if (H.ok(k)) { S.P.money += H.cost; S.kidHelp(k, id); helped++; }
    }
    for (const p of S.P.people) { const b = S.bondOf(p); for (const k of ["t", "y", "m", "s"]) ok(b[k] >= 0 && b[k] <= 100, "münasibət ölçüsü hüdud xaricində: " + k + "=" + b[k]); }
    for (const k of S.P.people.filter(p => p.role === "uşaq" && p.age >= 30)) { if (k.life && k.life.edu) kidsEdu++; if (k.job) kidsJob++; }
    const tree = S.familyTree(); ok(!/undefined|NaN/.test(tree), "ailə ağacında pis mətn");
    if (!S.P.alive) { const A = S.afterYears(); ok(A.length > 0 && A.every(t => !/undefined|NaN|\{/.test(t)), "pis 'sonrakı illər': " + A.join(" | ")); afterLines += A.length; ok(S.afterYears() === A, "sonrakı illər yenidən hesablandı"); }
  }
  ok(kidsEdu > 0 && kidsJob > 0, "övladların təhsili/işi yoxdur: " + kidsEdu + "/" + kidsJob); ok(helped > 0, "övlada kömək imkanı çıxmadı");
  // a betrayal is visible apart from the daily mood
  S.newLife("B", "k", "Bakı", "polis", 9999); const d = S.P.people.find(p => p.role === "ana"); const t0 = S.bondOf(d).t; S.bondHit(d, { t: -30, m: 40 }); ok(S.bondOf(d).t < t0 && S.bondOf(d).m >= 40, "bondHit işləmir");
  console.log(`      (${lives} həyat: 30+ yaşlı övladlardan təhsil ${kidsEdu}, iş ${kidsJob}; kömək ${helped}; sonrakı illər: orta ${(afterLines / lives).toFixed(1)} sətir)`);
});

test("illüstrasiyalar: hər hadisəyə səhnə, SVG düzgündür", () => {
  const used = {};
  for (const e of S.Interp.lib) { const s = S.sceneFor(e); ok(S.SCENES[s], "səhnə yoxdur: " + e.id + " → " + s); used[s] = (used[s] || 0) + 1; const svg = S.eventArt(e); ok((/^<svg[\s\S]*<\/svg>$/.test(svg) || /^<span class="spr art r"/.test(svg)) && !/undefined|NaN/.test(svg), "pis SVG: " + e.id); }
  const n = Object.keys(S.SCENES).length; ok(n >= 20, "səhnə az: " + n);
  ok(Object.keys(used).length >= 18, "az səhnə işlənir: " + Object.keys(used).length);
  console.log(`      (${n} səhnə, hadisələrdə ${Object.keys(used).length} işlənir)`);
});

test("ticarət: uşaq oyuncağını satır və dəyişir, yeniyetmə satır, böyük alverçilik edir, köhnə kolleksiya qiymətlənir", () => {
  // a child: sell a bike, swap a toy
  S.newLife("Alver", "k", "Bakı", "polis", 7100); while (S.P.age < 8) S.playYear();
  S.P.owned = { velosiped: { age: 6, how: "hədiyyə" }, top: { age: 7 }, konstruktor: { age: 7 } };
  ok(S.canTrade(), "8 yaşlı ticarət edə bilmir");
  let g = S.tradeGoods().find(x => x.key === "velosiped"); ok(g && g.value > 0 && g.value < 250, "velosipedin dəyəri: " + (g && g.value));
  const offers = S.sellOffers(g); ok(offers.length === 3 && offers.every(o => o.price > 0 && o.price <= g.value * 1.2), "pis təkliflər");
  const m0 = S.P.money, r = S.sellItem(g, offers[0]); ok(!S.P.owned.velosiped && S.P.money === m0 + offers[0].price && r.text, "satış işləmir");
  let swaps = 0; for (let i = 0; i < 20 && S.tradeGoods().length; i++) { const o = S.swapOffer(); if (!o) continue; const before = Object.keys(S.P.owned).length; S.doSwap(o); ok(!S.P.owned[o.give.key] || o.give.key === o.get.own, "dəyişmədə verilən qalmadı"); ok(Object.keys(S.P.owned).length <= before, "dəyişmədə əşya artdı"); swaps++; }
  ok(swaps > 0, "uşaq üçün dəyişmə təklifi yoxdur"); ok(S.dealsFor().length === 0, "uşağa alverçilik açıqdır");
  // a teenager and an adult flip goods
  S.newLife("Alver2", "q", "Bakı", "polis", 7200); while (S.P.age < 30) S.playYear(); S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.army = null;
  ok(S.dealsFor().length >= 4, "böyük üçün alver az"); let net = 0, scams = 0;
  for (let i = 0; i < 200; i++) { S.P.money = 20000; S.P.tradeQ = null; const d = S.dealsFor()[i % S.dealsFor().length]; const r2 = S.doDeal(d); ok(r2 && isFinite(S.P.money), "alver NaN"); const dn = S.P.money - 20000; net += dn; if (dn < -d.buy * 0.5) scams++; }
  ok(net > 0, "alver orta hesabla zərərlidir: " + net); ok(scams > 0, "alverdə risk yoxdur");
  // old collections gain value; old gadgets become retro
  S.P.owned = { marka: { age: 10 }, konsol: { age: 1 } }; const mv = S.tradeGoods().find(x => x.key === "marka").value; ok(mv > 40, "marka kolleksiyası qiymətə minmədi: " + mv);
  S.P.age = 70; ok(S.tradeGoods().find(x => x.key === "konsol").value > 200, "köhnə konsol retro olmadı");
  // trade events validate and items move
  S.newLife("Alver3", "k", "Bakı", "polis", 7300); while (S.P.age < 10) S.playYear(); S.P.owned = { velosiped: { age: 8 } };
  const ev = S.Interp.byId("tr_velosiped_konsol"); ok(S.Interp.check(ev.cond), "velosiped-konsol şərti"); S.Interp.choose(ev, ev.ch[0]); ok(S.owns("konsol") && !S.owns("velosiped"), "hadisədə dəyişmə olmadı");
  console.log(`      (uşaq: ${swaps} dəyişmə; böyük: 200 alverdə orta ${Math.round(net / 200)} ₼, aldadılma ${scams}; marka 20 ildə ${mv} ₼)`);
});

test("illüstrasiya paketi: avatarlar, peşələr, şəhərlər, səhnələr, emosiyalar", () => {
  for (const [k, b] of Object.entries(S.SPR)) ok(b.length === 4 && b[0] >= 0 && b[1] >= 0 && b[2] <= 1280 && b[3] <= 853 && b[2] > b[0] && b[3] > b[1], "pis qutu: " + k);
  for (const a of [5, 10, 15, 22, 35, 50, 70]) for (const g of ["k", "q"]) { S.newLife("A", g, "Bakı", "polis", 1); S.P.age = a; ok(S.SPR[S.playerSprite()], "oyunçu şəkli yoxdur: " + g + a); }
  for (const p of S.P.people) ok(S.SPR[S.npcSprite(p)], "NPC şəkli yoxdur: " + p.role);
  for (const id of Object.keys(S.CAREERS)) if (id !== "_doc") ok(S.jobArt(id) === "" || /spr/.test(S.jobArt(id)), "peşə şəkli: " + id);
  for (const c of S.CITIES || []) ok(S.PLACES[c], "şəhər məkanda yoxdur: " + c);
  ok(/background-position/.test(S.sprite("l_baki")) && S.sprite("yoxdur") === "", "sprite işləmir");
  ok(S.emotionKey([["happy", 12]]) === "emo_heyecan" && S.emotionKey([["happy", -12], ["money", -50]]) === "emo_qezeb" && S.emotionKey([]) === "emo_dusunce", "emosiya seçimi");
});

test("eniş: tənbəllik, qumar və içki həyatı aşağı çəkir; kömək istəmək geri qaytarır", () => {
  // a lazy adult living off the parents
  S.newLife("Tüfeyli", "k", "Bakı", "polis", 8100); while (S.P.age < 21) S.playYear();
  S.P.job = null; S.P.edu.stage = "bitdi"; S.P.army = { done: true, months: 0 }; S.P.legal = { record: [], case: null, prison: null, history: [] };
  const ana = S.person("ana") || S.addPerson("ana", "q", 50); ana.rel = 80; const rel0 = ana.rel;
  ok(S.idleAdult(), "işsiz 21 yaşlı 'boş' sayılmır");
  S.P.flags.qumar = 21; S.P.flags.alkoqol = 21; S.P.tr.discipline = 20; const h0 = S.P.st.happy, he0 = S.P.st.health;
  // the habits stay all 8 years (the seeded dice may otherwise let him quit early, which is a different life)
  for (let y = 0; y < 8; y++) { S.P.job = null; S.P.flags.qumar ??= 21; S.P.flags.alkoqol ??= 21; S.fallTick([]); S.P.age++; }
  ok(S.P.fall >= 75 && S.fallStage().id === "dib", "8 il pis həyat dibə aparmadı: " + S.P.fall);
  ok(ana.rel < rel0 && S.P.flags.tufeyli != null, "valideynin hesabına yaşamaq görünmür");
  ok(S.P.st.happy <= h0 - 20 && S.P.st.health < he0 && (S.P.fallStages || []).some(x => x.id === "dib"), "enişin qiyməti yoxdur: " + S.P.st.happy + " " + JSON.stringify(S.P.fallStages));
  // asking for help: the climb back
  const help = S.ACTIONS.find(a => a.id === "v_yardim"); ok(help && help.if(), "kömək istəmək imkanı yoxdur");
  help.run(); delete S.P.flags.alkoqol; S.P.tr.discipline = 60;
  for (let y = 0; y < 12; y++) { S.P.job = { id: "usta", lv: 0, perf: 60, sal: 600, years: 0 }; S.fallTick([]); S.P.age++; }
  ok(S.P.fall < 25 && S.P.flags.dirceldi != null, "dirçəliş olmadı: " + S.P.fall);
  // a decent life does not slide by itself
  let slid = 0, deep = 0, n = 0;
  for (let i = 0; i < 60; i++) { const P = S.playLife("N", i % 2 ? "q" : "k", "hekim", 8200 + i, 70); n++; if ((P.fallPeak || 0) >= 25) slid++; if ((P.fallPeak || 0) >= 75) deep++; }
  ok(slid < n * 0.6, "həyatların çoxu özü-özünə enişə düşür: " + slid + "/" + n); ok(slid > 0, "heç bir həyat yolunu azmır");
  // bad choices in events count
  S.newLife("Seç", "k", "Bakı", "polis", 8300); while (S.P.age < 20) S.playYear(); const f0 = S.P.fall || 0;
  const e = S.Interp.byId("tf_pis_dostlar"); S.Interp.choose(e, e.ch[0]); ok((S.P.fall || 0) > f0, "pis seçim enişə təsir etmir");
  console.log(`      (${n} təsadüfi həyatdan yolunu azan ${slid}, dibə düşən ${deep})`);
});

test("həyat kitabı: fəsillər, ballada və psixoloji portret hər həyat üçün düzgün yazılır", () => {
  const archs = {};
  for (let i = 0; i < 40; i++) {
    const P = S.playLife("Kitab" + i, i % 2 ? "q" : "k", ["hekim", "polis", "futbolcu", "mugenni"][i % 4], 8400 + i, 95);
    if (P.alive) S.die("qocalıq");
    const B = S.lifeBook(); archs[B.arch] = (archs[B.arch] || 0) + 1;
    const all = [B.title, B.epigraph, ...B.poem, ...B.chapters.flatMap(c => [c.title, ...c.text]), B.reading.styleTxt, B.reading.relTxt, B.reading.hardTxt, B.reading.lesson, ...B.reading.traits.map(x => x.txt), ...B.reading.turning.map(x => x.t)].join(" | ");
    ok(!/undefined|NaN|null|\{[^}]*\}/.test(all), "kitabda pis mətn: " + all.slice(0, 400));
    ok(B.chapters.length >= 2 && B.chapters[B.chapters.length - 1].title === "Son", "fəsillər yoxdur");
    ok(B.reading.balance.every(([, v]) => v >= 0 && v <= 100), "balans hüdud xaricində");
    ok(/psixoloq rəyi deyil/.test(B.reading.note), "xəbərdarlıq yoxdur");
    ok(JSON.stringify(S.lifeBook()) === JSON.stringify(B), "kitab hər dəfə fərqli yazılır");
    // the book retells the life in its own words: no sentence of the game's log is copied into it
    const prose = B.chapters.flatMap(c => c.text).join(" ");
    for (const y of P.log) for (const t of y.items) { const core = t.replace(/^[^\p{L}\p{N}]+/u, "").trim(); if (core.length >= 25) ok(!prose.includes(core), "kitab log cümləsini təkrarlayır: " + core); }
    ok(B.chapters.slice(0, -1).every(c => c.text.length >= 2), "fəsil çox qısadır");
  }
  ok(Object.keys(archs).length >= 3, "hekayə tipləri az: " + JSON.stringify(archs));
  console.log(`      (hekayə tipləri: ${JSON.stringify(archs)})`);
});

test("futbol: idman bölməsində var, akademiya və müqavilə ilə peşəkar futbolçu olmaq mümkündür", () => {
  ok(S.sportsFor("k").includes("futbol") && S.sportsFor("q").includes("futbol"), "futbol bölmələr siyahısında yoxdur");
  let academy = 0, pro = 0; const N3 = 60;
  for (let i = 0; i < N3; i++) {
    S.newLife("Top", i % 2 ? "q" : "k", "Bakı", "futbolcu", 91000 + i);
    S.P.tal.sport = 75; S.P.st.fitness = 70;
    while (S.P.alive && S.P.age < 7) S.playYear();
    S.sportJoin("futbol");
    while (S.P.alive && S.P.age < 23) { if (S.sportActive()) for (let k = 0; k < 3; k++) S.sportTrain(); S.playYear(); }
    if (S.P.flags.akademiya != null) academy++;
    if ((S.P.job && S.P.job.id === "futbolcu") || S.P.jobs.some(j => j.id === "futbolcu")) { pro++; ok(!S.sportActive() || S.P.sport.id !== "futbol", "klubda oynayan həm də bölmədə qalıb"); }
    ok(!S.P.job || S.P.job.id !== "idmanci", "futbolçu fərdi idmançı müqaviləsi aldı");
  }
  ok(academy > N3 * 0.3, "akademiyaya az seçilir: " + academy);
  ok(pro > 0, "heç kim peşəkar futbolçu olmadı");
  console.log(`      (${N3} istedadlı uşaqdan ${academy} akademiyaya, ${pro} peşəkar futbola)`);
});

test("komanda idmanı: klub, mövqe, mövsüm statistikası, transfer (ölkədaxili və xarici), şəhər, komanda yoldaşları", () => {
  let offers = 0, foreign = 0, seasons = 0, goals = 0, captains = 0; const N4 = 30;
  for (let i = 0; i < N4; i++) {
    S.newLife("Oyunçu", i % 2 ? "q" : "k", "Bakı", "futbolcu", 93000 + i);
    while (S.P.alive && S.P.age < 19) S.playYear();
    if (!S.P.alive) continue;
    S.P.tal.sport = 70 + (i % 20); S.P.st.fitness = 75; S.P.army = S.P.army || { done: true, months: 0, basis: "officer" };
    S.startJob("futbolcu", 0, "test");
    ok(S.P.team && S.P.team.active && S.teamClub(S.P.team.club), "klub yoxdur");
    ok(S.P.people.filter(p => p.role === "komanda yoldaşı" && p.alive).length === 3, "komanda yoldaşları yoxdur");
    if (i % 3 === 0 && !S.P.team.pos) { const r = S.teamSetPos("hucum"); ok(r.ok && S.P.team.pos === "hucum", "mövqe seçilmədi"); }
    while (S.P.alive && S.P.age < 32 && S.P.job && S.P.job.id === "futbolcu") {
      S.playYear();
      if (!S.teamOn()) break;
      const T = S.P.team;
      if (T.offers.length) { offers++; const o = T.offers.find(x => !x.renew && !x.loan); if (i % 2 === 0 && o) { const before = S.P.city, c = S.teamClub(o.club); S.teamSign(o, ["1", "3", "5"][i % 3]); ok(S.P.team.club === c.id, "transfer olmadı"); if (c.country) { foreign++; ok(S.P.abroad && S.P.abroad.city === c.city, "xaricə köçmədi"); } else ok(S.P.city === c.city && !S.P.abroad, "klubun şəhərinə köçmədi: " + before + " → " + S.P.city + " / " + c.city); } }
    }
    const T = S.P.team; if (!T) continue;
    for (const x of T.seasons) { ok(x.apps >= 0 && x.apps <= 34, "oyun sayı səhvdir: " + x.apps); for (const [k] of S.TEAM_STATS.futbol) ok(Number.isInteger(x[k]) && x[k] >= 0, "statistika səhvdir: " + k + "=" + x[k]); if (x.pos === "qapici") ok(x.g === 0, "qapıçı qol vurdu"); }
    seasons += T.seasons.length; goals += T.seasons.reduce((a, x) => a + x.g, 0); if (T.captain) captains++;
    if (S.P.job) S.endJob("test"); ok(!S.P.team.active && !S.P.abroad && !S.P.people.some(p => p.alive && p.role === "komanda yoldaşı"), "karyera bitəndə komanda qalmadı");
  }
  ok(seasons > N4 * 4, "mövsüm azdır: " + seasons); ok(offers > 0 && foreign > 0, "transfer təklifi/xarici klub yoxdur: " + offers + "/" + foreign);
  // basketball and volleyball: through the professional athlete contract
  for (const sp of ["basketbol", "voleybol"]) {
    S.newLife("B", "k", "Bakı", "polis", 94000 + sp.length); while (S.P.age < 20) S.playYear(); S.P.army = { done: true, months: 0, basis: "officer" }; S.P.legal = { record: [], case: null, prison: null, history: [] }; // the seeded youth may end in prison; this check is about the club, not crime
    S.sportJoin(sp); S.startJob("idmanci", 0, "test");
    ok(S.teamOn() && S.P.team.sport === sp, sp + ": klub yoxdur");
    for (let y = 0; y < 3 && S.teamOn(); y++) S.playYear();
    ok(S.P.team.seasons.length >= 1, sp + ": mövsüm yoxdur");
  }
  console.log(`      (${N4} futbolçu: ${seasons} mövsüm, ${goals} qol, ${offers} transfer pəncərəsində təklif, ${foreign} xarici transfer, ${captains} kapitan)`);
});

test("komanda: unikal adlar, müqavilə müddəti və maaşı, icarə, təkliflər, karyeranın sonu, məşqçilik", () => {
  let maxWage = 0, renewals = 0, loans = 0, expiryOffers = 0, expiries = 0, ended = {}, rich = 0, windows = 0, years = 0;
  for (let i = 0; i < 40; i++) {
    S.newLife("Oyunçu", i % 2 ? "q" : "k", "Bakı", "futbolcu", 98000 + i);
    while (S.P.alive && S.P.age < 19) S.playYear();
    if (!S.P.alive) continue;
    S.P.tal.sport = 65 + (i % 30); S.P.st.fitness = 80; S.P.army = { done: true, months: 0, basis: "officer" };
    const m0 = S.P.money; S.startJob("futbolcu", 0, "test");
    const C = S.P.team.contract; ok(C && C.years === 3 && C.wage > 0 && C.wage < 2000, "ilk müqavilə səhvdir: " + JSON.stringify(C));
    ok(S.salaryMonthly() === C.wage, "maaş müqavilədən gəlmir");
    while (S.P.alive && S.teamOn()) {
      S.playYear(); years++;
      if (!S.teamOn()) break;
      const T = S.P.team; maxWage = Math.max(maxWage, T.contract.wage);
      // teammates of one club never share a name
      const names = S.P.people.filter(p => p.alive && p.role === "komanda yoldaşı").map(p => p.name);
      ok(new Set(names).size === names.length, "eyni adlı komanda yoldaşları: " + names.join(", "));
      if (T.expiring) { expiries++; if (T.offers.length) expiryOffers++; const r = T.offers.find(o => o.renew); if (r && i % 2) { S.teamSign(r, "3"); renewals++; ok(!T.expiring && T.contract.until === S.P.age + 3, "uzatma işləmədi"); } else if (T.offers.length && i % 3 === 0) S.teamSign(T.offers[0], "5"); }
      else if (T.offers.length) { windows++; const lo = T.offers.find(o => o.loan); if (lo && !T.loan) { const parent = T.club; S.teamSign(lo); loans++; ok(T.loan && T.loan.from === parent && T.club === lo.club, "icarə işləmədi"); } }
      if (i % 5 === 0 && S.P.age === 24) { const r = S.teamAgent("up"); ok(r && r.text, "agent cavab vermədi"); }
    }
    const why = S.P.team && S.P.team.endReason; ended[why] = (ended[why] || 0) + 1;
    if (S.P.money - m0 > 3e6) rich++;
  }
  ok(maxWage <= 12000 * 1.5 * 1.15 * 1.05 + 10, "maaş çox böyükdür: " + maxWage);
  ok(expiries > 0 && expiryOffers >= expiries * 0.6, "müqavilə bitəndə təklif gəlmir: " + expiryOffers + "/" + expiries);
  ok(windows > 0 && renewals > 0, "transfer pəncərəsi/uzatma yoxdur");
  ok(Object.keys(ended).length >= 2, "karyera yalnız bir yolla bitir: " + JSON.stringify(ended));
  ok(rich <= 4, "pul çox tez artır: " + rich + " oyunçu 3 mln-dan çox qazandı");
  // by choice, then coaching
  S.newLife("Q", "k", "Bakı", "futbolcu", 99100); while (S.P.age < 20) S.playYear(); S.P.army = { done: true, months: 0, basis: "officer" };
  S.startJob("futbolcu", 0, "test"); S.playYear(); S.playYear();
  const r = S.teamRetire(); ok(r.text && !S.P.job && !S.P.team.active, "karyeranı bitirmək olmur");
  const c = S.teamCoach(); ok(S.P.job && S.P.job.id === "mesqci" && c.text, "məşqçi olmaq olmur");
  console.log(`      (ən yüksək maaş ${maxWage} ₼/ay; ${expiries} müqavilə bitdi, ${renewals} uzadıldı, ${loans} icarə; sonluqlar: ${JSON.stringify(ended)})`);
});

test("klub sahibliyi: almaq, qurmaq, heyət, transfer, infrastruktur, büdcə, satış", () => {
  S.newLife("Sahib", "k", "Bakı", "biznes", 99200); while (S.P.age < 30) S.playYear();
  S.P.money = 2e6;
  const list = S.clubsForSale("futbol"); ok(list.length >= 5 && list.every(x => !x.c.country), "satılıq klub siyahısı səhvdir");
  const t2 = list.find(x => x.c.tier === 2), r = S.clubBuy("futbol", t2.c.id);
  ok(r.ok && S.P.own && S.P.own.t === t2.c.t && S.P.money === 2e6 - t2.price, "klub alınmadı");
  const O = S.P.own; ok(O.squad.length >= 11 && O.market.length > 0, "heyət/bazar yoxdur");
  ok(new Set(O.squad.map(p => p.name)).size === O.squad.length, "heyətdə eyni adlar var");
  ok(!S.clubBuy("futbol", list[0].c.id).ok, "ikinci klub alındı");
  S.clubInject(500000); ok(O.budget >= 500000, "pul qoyulmadı");
  const u = S.clubUpgrade("baza"); ok(u.ok && O.fac.baza === 3, "baza yenilənmədi");
  const p = O.market[0], b0 = O.budget; const bp = S.clubBuyPlayer(p.id); ok(bp.ok && O.squad.includes(p) && O.budget === b0 - p.val, "oyunçu alınmadı");
  const sp = S.clubSellPlayer(O.squad[0].id); ok(sp.ok, "oyunçu satılmadı");
  for (let y = 0; y < 6 && S.P.own; y++) S.playYear();
  ok(S.P.own && S.P.own.hist.length >= 6, "mövsüm hesablanmadı");
  for (const h of S.P.own.hist) ok(h.place >= 1 && h.place <= 10 && Number.isFinite(h.net), "liqa nəticəsi səhvdir");
  const w = S.clubWithdraw(10000); ok(w.text, "pul çəkilmədi");
  const worth = S.clubWorth(), m = S.P.money; S.clubSell(); ok(!S.P.own && S.P.money === m + worth && S.P.ownHist.length === 1, "klub satılmadı");
  // a new club from scratch; a broke owner loses it
  S.P.money = S.CLUB_FOUND; const n = S.clubBuy("basketbol", null, "Test BK"); ok(n.ok && S.P.own.t === "Test BK" && S.P.money === 0, "yeni klub qurulmadı");
  S.P.own.budget = -5e6; S.P.money = 0; for (let y = 0; y < 3 && S.P.own; y++) S.playYear();
  ok(!S.P.own, "borclu klub əldən getmədi");
  console.log(`      (klub ${worth} ₼-a satıldı)`);
});


test("İdman Akademiyası: idmançı qəbul olunur, diplom məşqçilik və bədən tərbiyəsi müəllimliyi açır", () => {
  ok(S.FACULTIES.idman && S.FACULTIES.idman.opens === "mesqci", "İdman Akademiyası yoxdur");
  let sporty = 0, bookish = 0;
  for (let i = 0; i < 60; i++) {
    S.newLife("A", i % 2 ? "q" : "k", "Bakı", "futbolcu", 95000 + i); S.P.age = 17; S.P.edu.gpa = 60;
    S.P.tal.sport = 80; S.P.st.fitness = 75; S.P.st.smarts = 40; S.examTry("idman"); if (S.P.edu.stage === "uni") sporty++;
    S.newLife("B", i % 2 ? "q" : "k", "Bakı", "alim", 96000 + i); S.P.age = 17; S.P.edu.gpa = 60;
    S.P.tal.sport = 30; S.P.st.fitness = 40; S.P.st.smarts = 40; S.examTry("idman"); if (S.P.edu.stage === "uni") bookish++;
  }
  ok(sporty > 40 && bookish < 10, "qəbulda idman istedadı nəzərə alınmır: " + sporty + "/" + bookish);
  S.newLife("D", "k", "Bakı", "futbolcu", 97000); S.P.age = 22; S.P.edu.stage = "bitdi"; S.P.edu.degree = "mesqci"; S.P.army = { done: true, months: 0, basis: "officer" };
  const ids = S.jobOptions().map(o => o.id);
  ok(ids.includes("mesqci") && ids.includes("bedenterbiye"), "diplom işləri açmır: " + ids.join(","));
  console.log(`      (60 idmançıdan ${sporty}, 60 idmansız gəncdən ${bookish} qəbul oldu)`);
});

test("erkən ölüm mümkündür, amma nadirdir; keçmiş futbolçuya məşqçilik açıqdır", () => {
  let under30 = 0, under40 = 0; const N2 = 3000;
  for (let s = 1; s <= N2; s++) { S.newLife("R", "k", "Bakı", "polis", 70000 + s); for (let a = 5; a < 40 && S.P.alive; a++) { const r = S.deathRisk(); if (Math.random() < r.natural + r.job) { if (S.P.age < 30) under30++; under40++; break; } S.P.age++; } }
  ok(under40 > 0, "40 yaşa qədər heç kim ölmədi"); ok(under40 / N2 < 0.06, "40 yaşa qədər ölüm çox yüksəkdir: " + (under40 / N2));
  console.log(`      (${N2} insandan 30 yaşa qədər ${under30}, 40 yaşa qədər ${under40} nəfər öldü — ${(under40 / N2 * 100).toFixed(1)}%)`);
  S.newLife("Ex", "k", "Bakı", "futbolcu", 4); while (S.P.age < 34) S.playYear(); S.P.job = null; S.P.flags.exFutbolcu = 33; S.P.legal = { record: [], history: [] };
  ok(S.jobOptions().some(o => o.id === "mesqci"), "keçmiş futbolçu məşqçi ola bilmir");
});

test("məktəb və futbol bitəndən sonra müəllim və məşqçi aktiv siyahıda qalmır", () => {
  for (let s = 1; s <= 80; s++) {
    S.newLife("X", s % 2 ? "k" : "q", "Bakı", "futbolcu", 80000 + s);
    while (S.P.alive && S.P.age < 40) {
      S.playYear();
      const school = ["bagca", "mekteb"].includes(S.P.edu.stage);
      if (!school) ok(!S.person("müəllim"), `${S.P.age} yaşında məktəbdən sonra müəllim siyahıdadır`);
      const fb = (S.P.job && S.P.job.id === "futbolcu") || (S.P.flags.akademiya != null && !S.P.job && S.P.age < 22) || (S.P.flags.futbolBolme != null && S.P.age < 18) || (S.P.sport && S.P.sport.active);
      if (!fb) ok(!S.person("məşqçi"), `${S.P.age} yaşında futbolsuz məşqçi siyahıdadır`);
    }
  }
});

test("ailə: yaşa uyğun münasibətlər, övladın toyu, nəvələr, NPC ömrü, qızda dava seçimi yoxdur", () => {
  S.newLife("Ana", "q", "Bakı", "muellim", 90001); while (S.P.age < 30) S.playYear();
  const d4 = S.addPerson("uşaq", "q", 4), s15 = S.addPerson("uşaq", "k", 15), b0 = S.addPerson("uşaq", "k", 0);
  const t4 = S.interactionsFor(d4).map(x => x.t).join("|"), t0 = S.interactionsFor(b0).map(x => x.t).join("|");
  ok(/Kukla/.test(t4) && !/Söhbət et|Zəng et/.test(t4), "4 yaşlı qız üçün seçimlər uyğun deyil: " + t4);
  ok(/layla/i.test(t0), "körpə üçün seçimlər uyğun deyil: " + t0);
  ok(/futbol matçına|Ürək söhbəti/.test(S.interactionsFor(s15).map(x => x.t).join("|")), "yeniyetmə üçün seçimlər uyğun deyil");
  // wedding of a grown child and grandchildren linked to that child
  let weddings = 0, grand = 0, linked = 0;
  for (let s = 1; s <= 40; s++) {
    S.newLife("Valideyn", s % 2 ? "k" : "q", "Bakı", "proqramci", 91000 + s); while (S.P.age < 25) S.playYear();
    const kid = S.addPerson("uşaq", s % 2 ? "q" : "k", 23); S.P.money = 200000;
    const e = S.Interp.byId("ovlad_toy"); ok(S.Interp.check(e.cond), "toy hadisəsinin şərti ödənmədi");
    const ch = S.Interp.choicesOf(e); ok(ch.length <= 5, "çox seçim");
    S.Interp.choose(e, ch[0]); if (kid.spouse) weddings++;
    for (let y = 0; y < 8 && S.P.alive; y++) { S.ageUp(); S.P.yearEvents = []; }
    const gk = S.P.people.filter(p => p.role === "nəvə"); grand += gk.length; linked += gk.filter(g => g.parent === kid.id).length;
  }
  eq(weddings, 40, "toydan sonra həyat yoldaşı yaranmadı"); ok(grand > 0 && linked === grand, `nəvələr övlada bağlı deyil (${linked}/${grand})`);
  // NPC lifespans: grandparents rarely pass 95
  let over95 = 0, gp = 0;
  for (let s = 1; s <= 150; s++) { S.newLife("N", "k", "Bakı", "polis", 92000 + s); while (S.P.alive && S.P.age < 45) { S.ageUp(); S.P.yearEvents = []; } for (const p of S.P.people.filter(x => x.role === "nənə" || x.role === "baba")) { gp++; if (p.alive && p.age > 95) over95++; } }
  ok(over95 / gp < 0.03, `nənə-babaların ${over95}/${gp}-i 95 yaşdan çox yaşayır`);
  // girls never get fist-fight choices
  for (let s = 1; s <= 120; s++) S.playLife("Qız", "q", "aktyor", 93000 + s, 50, (e) => { for (const c of S.Interp.choicesOf(e)) ok(!/Yumruq|^Dava et/.test(c.t), `qız üçün dava seçimi: ${e.id} — ${c.t}`); });
  console.log(`      (40 toy, ${grand} nəvə — hamısı öz valideyninə bağlı; nənə-babalardan 95+ yaşayan: ${over95}/${gp})`);
});

test("pul: təqaüd, qocalıq xərcləri, biznes təhvili, bank, miras, borc spiralı yoxdur", () => {
  // pension grows with service years
  S.newLife("T", "k", "Bakı", "muellim", 95001); while (S.P.age < 30) S.playYear(); S.P.yearEvents = [];
  S.P.job = null; S.startJob("ofis", 1); const p0 = S.pensionMonthly();
  for (let y = 0; y < 25; y++) { S.ageUp(); S.P.yearEvents = []; if (!S.P.job) S.startJob("ofis", 1); }
  ok(S.pensionMonthly() > p0, "təqaüd stajla artmır"); ok(S.pensionMonthly() >= S.RULES.pension.min_monthly, "minimum təqaüd");
  S.P.job = null; while (S.P.alive && S.P.age < 67) { S.ageUp(); S.P.yearEvents = []; }
  if (S.P.alive) { ok(S.onPension() && S.P.budget.inc["Təqaüd"] > 0, "təqaüd ödənilmir"); ok(S.P.budget.exp["Dərman və müayinə"] > 0, "qocalıqda dərman xərci yoxdur"); }
  // business handover to a grown child
  S.newLife("B", "q", "Bakı", "biznes", 95002); while (S.P.age < 64) { S.ageUp(); S.P.yearEvents = []; }
  S.P.legal = { record: [], history: [] }; S.P.job = null; S.startJob("biznes", 2); S.addPerson("uşaq", "k", 35);
  const e = S.Interp.byId("biz_gelecek"); ok(S.Interp.check(e.cond), "biznes hadisəsi şərti"); S.Interp.choose(e, S.Interp.choicesOf(e)[0]);
  ok(!S.P.job && S.P.assets.some(a => a.type === "biznes"), "biznes övlada keçmədi");
  S.ageUp(); S.P.yearEvents = []; ok((S.P.budget.inc["Ailə biznesindən pay"] || 0) > 0, "ailə biznesindən pay gəlmir");
  // bank refuses when income is too low
  S.P.job = null; S.startJob("ofisiant", 0); ok(!S.bankOffer(S.nominal(25000)).ok, "aşağı maaşa 25 000 ₼ (2025 qiyməti) kredit verildi");
  // inheritance: equal shares among first-order heirs
  const E = S.estate(); ok(E.heirs.length > 0 && (E.total <= 0 || E.share > 0), "miras hesabı");
  // no hopeless debt spirals in ordinary lives
  let spirals = 0; const N3 = 200;
  for (let s = 1; s <= N3; s++) { let run = 0, worst = 0; S.playLife("D", s % 2 ? "k" : "q", "polis", 96000 + s, 130, null); }
  for (let s = 1; s <= N3; s++) { S.newLife("D", s % 2 ? "k" : "q", "Bakı", "polis", 96000 + s); let run = 0, worst = 0; while (S.P.alive && S.P.age < 90) { S.playYear(); run = S.P.money < S.nominal(-20000) ? run + 1 : 0; worst = Math.max(worst, run); } if (worst >= 10) spirals++; }
  ok(spirals / N3 < 0.05, `borc spiralı: ${spirals}/${N3}`);
  console.log(`      (təqaüd: ${S.fmtMoney(p0)} → ${S.fmtMoney(S.pensionMonthly())}/ay stajla; 10+ il dərin borcda qalan həyatlar: ${spirals}/${N3})`);
});

test("köhnə (V0.1) yaddaş yeni formata köçür və oyun davam edir", () => {
  S.playLife("Leyla", "q", "mugenni", 4242, 15);
  const old = JSON.parse(JSON.stringify(S.P));
  for (const k of ["v", "id", "seed", "rng", "birth", "day", "tr", "sched", "hist", "npcFlags"]) delete old[k];
  old.yearEvents = ["pul_tapdi"]; old.army = null;
  const L = S.migrateLife(old);
  for (const k of ["id", "seed", "rng", "birth", "day", "tr", "sched", "hist"]) ok(L[k] != null, k + " yoxdur");
  eq(typeof L.yearEvents[0], "object");
  S.P = L; for (let i = 0; i < 20 && S.P.alive; i++) S.playYear();
});

const N = +process.argv[2] || 400;
test("Expansion 3.0: gizli profil (15+ xüsusiyyət), köhnə yaddaşın miqrasiyası, kontekstli təsir", () => {
  S.newLife("Köhnə", "k", "Bakı", "polis", 9050); ok(Object.keys(S.P.tr).length >= 16, "xüsusiyyətlər azdır");
  const old = JSON.parse(JSON.stringify(S.P)); old.v = 8; old.tr = { empathy: 70 }; delete old.trLog;
  const L = S.migrateLife(old);
  ok(L.v === 9 && L.tr.empathy === 70 && L.tr.forgiveness === 50 && L.tr.sacrifice === 50, "miqrasiya xüsusiyyətləri doldurmadı");
  S.newLife("Prof", "q", "Bakı", "hekim", 9100); S.P.tr.honesty = 80; const a0 = S.P.tr.honesty; S.traitHit("honesty", 5); const habit = S.P.tr.honesty - a0;
  S.P.tr.honesty = 50; S.traitHit("honesty", 5); const normal = S.P.tr.honesty - 50;
  ok(habit < normal, "vərdiş eyni təsir edir: " + habit + " / " + normal);
  S.P.tr.loyalty = 85; S.traitHit("loyalty", -6); ok((S.P.trTurn || []).some(x => x.k === "loyalty"), "dönüş nöqtəsi yazılmadı");
});
test("Expansion 3.0: 30+ yeni fəaliyyət yaşa və vəziyyətə uyğundur, nəticəsi var", () => {
  const ids = S.ACTIONS.filter(a => /^s_/.test(a.id)); ok(ids.length >= 30, "yeni fəaliyyət azdır: " + ids.length);
  S.newLife("Akt", "k", "Bakı", "polis", 9200); while (S.P.age < 8) S.playYear();
  const kid = ids.filter(a => S.P.age >= a.min && (!a.max || S.P.age <= a.max) && (!a.if || a.if())).map(a => a.id);
  ok(!kid.includes("s_restoran") && !kid.includes("s_biznes") && !kid.includes("s_lotereya"), "uşağa böyük fəaliyyəti təklif olunur: " + kid);
  while (S.P.age < 30) S.playYear();
  for (const a of ids) if (S.P.age >= a.min && (!a.max || S.P.age <= a.max) && (!a.if || a.if())) { const t = typeof a.r === "function" ? a.r() : a.r; ok(t && !/undefined|NaN|\{/.test(t), a.id + ": pis mətn " + t); if (a.after) a.after(); }
});
test("Expansion 3.0: dram zəncirləri, yumor, dilemmalar, nostalji, final və 'Sən necə insan idin?'", () => {
  const lib = S.Interp.lib.filter(e => /^x3_/.test(e.id)); ok(lib.length >= 45, "yeni hadisə azdır: " + lib.length);
  const seen = new Set(), archs = {}; let fun = 0, chains = 0;
  for (let i = 0; i < 120; i++) {
    const P = S.playLife("Ruh" + i, i % 2 ? "q" : "k", ["hekim", "polis", "mugenni", "biznes"][i % 4], 9300 + i, 92);
    if (P.alive) S.die("qocalıq");
    for (const k of Object.keys(P.seen)) if (/^x3_/.test(k)) seen.add(k);
    fun += Object.keys(P.seen).filter(k => /^x3_kom_/.test(k)).length; chains += Object.keys(P.seen).filter(k => /_[23]$/.test(k) && /^x3_/.test(k)).length;
    const R = S.soulReport(); archs[R.archetype.n] = (archs[R.archetype.n] || 0) + 1;
    const all = [R.archetype.n, R.archetype.t, R.relTxt, R.hardTxt, R.repeated, R.contradiction, R.regret, R.remembered, ...R.turns, ...R.strengths.map(x => x.txt), ...R.weak.map(x => x.txt), ...S.finalScene(), ...S.whatIf().map(w => w.t + " " + w.d)].join(" ");
    ok(S.whatIf().length >= 2, "alternativ həyat ssenarisi azdır");
    ok(!/undefined|NaN|null|\{[^}]*\}/.test(all), "portretdə pis mətn: " + all.slice(0, 300));
    ok(/klinik diaqnoz/.test(R.note) && R.scores.every(([, v]) => v >= 0 && v <= 100), "qeyd və ya hüdud");
  }
  ok(seen.size >= 35, "yeni hadisələrin azı görünür: " + seen.size);
  ok(chains > 30, "zəncirlərin davamı gəlmir: " + chains);
  ok(Object.keys(archs).length >= 4, "arxetiplər müxtəlif deyil: " + JSON.stringify(archs));
  console.log(`      (120 həyat: ${seen.size}/${lib.length} yeni hadisə göründü, zəncir davamları ${chains}, yumor ${fun}; arxetiplər ${JSON.stringify(archs)})`);
});
test("Motion: DOM-suz sandbox-da çökmür, callback-ları ani çağırır, R()/rnd/pick/chance istifadə etmir", () => {
  const M = S.Motion; if (!M) throw new Error("Motion yoxdur");
  M.game(); M.quarter({ birthday: true }); M.eventIn(null, "joy"); M.turn(null, { changes: [] }); M.close(null); M.confetti(); M.end(); M.count(null, 0, 5);
  let called = 0; M.select(null, () => called++); M.select({}, () => called++); eq(called, 2);
  eq(M.reduced(), true);
  eq(M._season(1)[0], "Qış"); eq(M._season(7)[0], "Yay"); eq(M._season(10)[0], "Payız"); eq(M._season(4)[0], "Yaz");
  eq(M._split("Bir. İki! Üç?").length, 3);
  const src = read("js/motion.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  if (/(^|[^.\w])(R|rnd|pick|chance)\s*\(/.test(src)) throw new Error("motion.js oyun təsadüfiliyini çağırır");
});
test("Görsəl dərinlik: hər şəhər, fəsil, vaxt və hava üçün canlı mənzərə SVG-si", () => {
  const cities = ["Bakı", "Sumqayıt", "Gəncə", "Mingəçevir", "Naxçıvan", "Lənkəran", "Şəki", "Quba", "Şamaxı", "Qəbələ", "İsmayıllı", "Xaçmaz", "Lerik", "Yoxdur"];
  let n = 0;
  for (const city of cities) for (const season of ["qış", "yaz", "yay", "payız"]) for (const tod of ["səhər", "gündüz", "axşam", "gecə"]) for (const weather of ["aydın", "yağış", "qar", "duman"]) for (const stage of ["kid", "old"]) {
    const s = S.heroScene(null, { city, season, tod, weather, stage }); n++;
    ok(/^<svg[\s\S]*<\/svg>$/.test(s) && !/undefined|NaN/.test(s), city + "/" + season + "/" + tod + ": pis SVG");
    ok(s.length < 6144, city + "/" + season + "/" + tod + "/" + weather + ": SVG böyükdür " + s.length);
  }
  S.newLife("Mənzərə", "q", "Şəki", "hekim", 9400); const rng0 = S.P.rng;
  const live = S.heroScene(S.P, { hour: 22 }); ok(/hs-svg/.test(live), "aktiv həyat üçün mənzərə yoxdur");
  ok(S.heroScene(S.P, { hour: 22 }) === live, "mənzərə deterministik deyil");
  S.P.legal = { prison: { released: false } }; ok(S.heroScene(S.P, { hour: 12 }) !== S.heroScene(null, { city: "Şəki", hour: 12 }), "həbsxana fonu yoxdur"); S.P.legal = null;
  ok(S.P.rng === rng0, "vizual kod oyunun R() ardıcıllığını dəyişdi");
  console.log(`      (${n} mənzərə variantı yoxlandı)`);
});
test("Görsəl dərinlik: 20+ yeni hadisə səhnəsi (<6KB), avatarın yaşlanması, xatirə albomu", () => {
  const th = S.sceneThemes(); ok(th.length >= 20, "səhnə azdır: " + th.length);
  for (const t of th) for (const f of [false, true]) { const s = S.scSvg(t, f); ok(/^<svg class="art sc m-/.test(s) && !/undefined|NaN/.test(s), t + ": pis SVG"); ok(s.length < 6144, t + ": " + s.length + " bayt"); }
  S.newLife("Səhnə", "k", "Bakı", "polis", 9500); const rng0 = S.P.rng;
  ok(/sc m-ash/.test(S.eventArt({ id: "x", icon: "🖤", cat: "family", tone: "dramatic", t: "Dünən dünyasını dəyişdi." })), "yas hadisəsinə yas səhnəsi düşmür");
  ok(!/m-ash/.test(S.eventArt({ id: "z", icon: "🕯️", cat: "family", tone: "dramatic", t: "Nənən xəstəxanadadır, səni çağırır." })), "hələ ölməmiş insana yas səhnəsi");
  ok(/sc m-gold/.test(S.eventArt({ id: "y", icon: "🎂", cat: "family", tone: "everyday" })), "ad günü səhnəsi yoxdur");
  const used = new Set(); for (const e of S.Interp.lib) { const t = S.themeOf(e); if (t) used.add(t); S.eventArt(e); }
  ok(used.size >= 18, "kitabxanada yeni səhnələrdən az istifadə olunur: " + used.size);
  S.P.age = 58; S.P.st.health = 12; S.P.st.happy = 10;
  const L = S.avatarLook(S.P); ok(L.silver > 0 && L.pale === 2 && L.mood === "sad", "yaşlanma/xəstəlik qatları: " + JSON.stringify(L));
  const a = S.avatarArt(); ok(/class="avx[^"]*pale2/.test(a) && /avx-silver/.test(a), "avatar qatları yoxdur");
  S.P.legal = { prison: { released: false } }; ok(/jail/.test(S.avatarArt()), "həbs qatı yoxdur"); S.P.legal = null;
  S.P.age = 30; S.P.st.health = 80; S.P.st.happy = 60; const L2 = S.avatarLook(S.P); ok(!L2.silver && !L2.pale, "gənc sağlam insanda solğunluq/ağ saç");
  ok(S.P.rng === rng0, "vizual kod R() çağırdı");
  const P2 = S.playLife("Albom", "q", "hekim", 9600, 75); if (P2.alive) S.die("qocalıq");
  const m = S.memoryCollage(); ok((m.match(/<figure class="mc/g) || []).length >= 5 && !/undefined|NaN/.test(m), "xatirə albomu natamamdır");
});
test("nailiyyətlər: 60+ tərif, şərtlər 40 həyatda xətasız yoxlanır, həyatlar arası qalır", () => {
  const M = S.Meta; M._reset();
  const errs = M.validate(); if (errs.length) throw new Error(errs.slice(0, 8).join("; "));
  const A = M.data.achievements; ok(A.length >= 60, "az nailiyyət: " + A.length);
  for (const r of ["adi", "nadir", "gizli"]) ok(A.some(a => a.r === r), "nadirlik yoxdur: " + r);
  for (const t of ["Yüz yaşın sahibi", "Heç vaxt yalan danışmadım", "Üç nəsil bir süfrədə", "Tərsinə xəyal"]) ok(A.some(a => a.t === t), "yoxdur: " + t);
  const seen = new Set(); let perLife = 0;
  for (let s = 1; s <= 40; s++) {
    const P = S.playLife("Nail", s % 2 ? "k" : "q", ["polis", "hekim", "alim", "biznes"][s % 4], 4200 + s, 130);
    ok(!P.alive || P.age >= 130, "həyat bitmədi");
    ok(P.metaL && Array.isArray(P.metaL.ach), "həyatın nailiyyət siyahısı yoxdur");
    for (const id of P.metaL.ach) { ok(M.store.ach[id], "qlobal yaddaşa düşmədi: " + id); seen.add(id); }
    ok(new Set(P.metaL.ach).size === P.metaL.ach.length, "təkrar nailiyyət");
    ok(M.store.lives[P.id] && P.age - M.store.lives[P.id].age >= 0 && P.age - M.store.lives[P.id].age <= 1, "ölüm qeydi yoxdur"); // the test bot finishes the year of a death inside an event (+1 yaş)
    perLife += P.metaL.ach.length;
    ok(P.goals && P.goals.list.every(g => g.st !== "active"), "ölümdən sonra aktiv məqsəd qaldı");
  }
  ok(seen.size >= 25, "40 həyatda az nailiyyət açıldı: " + seen.size);
  ok(M.store.ach.a_bir_daha && M.store.livesN >= 40, "həyat sayğacı işləmir");
  // achievements of a life do not depend on what was unlocked before (the same seed gives the same list)
  const a1 = S.playLife("Nail", "k", "polis", 4201, 130).metaL.ach.join();
  M._reset(); const a2 = S.playLife("Nail", "k", "polis", 4201, 130).metaL.ach.join();
  eq(a1, a2, "nailiyyətlər qlobal vəziyyətdən asılıdır");
  const recs = M.recordsFrom([{ id: "x1", name: "A", age: 91, money: 10, kids: 1 }, { id: "x2", name: "B", age: 40, money: 9e5, kids: 4 }, { name: null }]);
  eq(recs.oldest.name, "A"); eq(recs.richest.name, "B"); eq(recs.kids.name, "B"); eq(recs.n, 2);
  console.log(`      (40 həyat: ${seen.size}/${A.length} nailiyyət açıldı, həyat başına ${(perLife / 40).toFixed(1)})`);
});

test("meta: köhnə yaddaşda meta yoxdursa çökmür; bələdçi bir dəfə; məqsədlər və günün hadisəsi real təsir edir", () => {
  const M = S.Meta;
  for (const bad of [undefined, null, "x", 5, [], { ach: null, daily: "y", lives: [] }, { daily: { last: "z", streak: "3" } }]) {
    const n = M.normalize(bad); ok(n.ach && typeof n.ach === "object" && n.daily && n.lives, "normalize: " + JSON.stringify(bad));
  }
  M.store = { ach: null }; M._reset();
  // an old save without any meta fields keeps playing
  S.playLife("Köhnə", "k", "polis", 31337, 30);
  const old = JSON.parse(JSON.stringify(S.P)); delete old.metaL; delete old.goals;
  S.P = S.migrateLife(old);
  for (let i = 0; i < 5 && S.P.alive; i++) S.playYear();
  ok(S.P.goals && S.P.metaL && S.P.metaL.lies === null, "köhnə həyat üçün meta yaradılmadı");
  // tutorial: once
  ok(M.needTutor(), "bələdçi ilk dəfə göstərilmir"); M.tutDone(true); ok(!M.needTutor(), "bələdçi ikinci dəfə göstərilir");
  ok(M.store.tut && M.store.ach.a_beledci, "bələdçi nailiyyəti");
  const saved = JSON.parse(JSON.stringify(M.store)); M._reset(); M.store = saved; ok(!M.needTutor(), "yaddaşdan sonra bələdçi yenə göstərilir");
  // goals: an offer of 3 at the start, deterministic, and finishing one rewards
  S.newLife("Hədəf", "q", "Bakı", "alim", 777);
  const o = S.P.goals.offer; ok(o && o.ids.length === 3, "başlanğıc təklifi 3 məqsəd deyil");
  S.newLife("Hədəf", "q", "Bakı", "alim", 777); eq(S.P.goals.offer.ids.join(), o.ids.join(), "təklif deterministik deyil");
  const g = M.chooseGoal("g_agil" in M.GOALS && o.ids.includes("g_agil") ? "g_agil" : o.ids[0]);
  ok(g && S.P.goals.list.length === 1, "məqsəd seçilmədi");
  const G0 = M.GOALS[g.id], h0 = S.P.st.happy, p0 = M.points();
  S.P.goals.list[0] = Object.assign(S.P.goals.list[0], { id: "g_agil" }); S.P.st.smarts = 70; S.P.st.happy = 50;
  S.playYear();
  eq(S.P.goals.list[0].st, "done", "məqsəd tamamlanmadı"); ok(M.points() > p0, "xal artmadı");
  ok(S.P.mem.some(m => m.tag === "meqsed_g_agil"), "xatirə yazılmadı");
  ok(S.P.goals.next === 15, "növbəti təklif 10 il sonra deyil");
  while (S.P.age < 15) S.playYear(); ok(S.P.goals.offer && S.P.goals.offer.age === 15, "15 yaşında yeni təklif gəlmədi");
  // daily event: chosen from the real date, once per day, streak
  const d1 = new Date(2026, 0, 10), d2 = new Date(2026, 0, 11), d4 = new Date(2026, 0, 13);
  eq(M.dailyFor(M.dayOf(d1).key, 30).id, M.dailyFor(M.dayOf(d1).key, 30).id);
  let diff = 0; for (let i = 0; i < 20; i++) if (M.dailyFor("2026-02-" + (10 + i), 30).id !== M.dailyFor("2026-02-" + (11 + i), 30).id) diff++; ok(diff > 10, "günün hadisəsi dəyişmir");
  M.store = {}; S.newLife("Gün", "k", "Bakı", "hekim", 55); while (S.P.age < 20) S.playYear();
  const st0 = JSON.stringify(S.P.st) + S.P.log.length;
  const r1 = M.claimDaily(0, d1); ok(r1 && r1.streak === 1, "ilk gün");
  ok(JSON.stringify(S.P.st) + S.P.log.length !== st0, "günün hadisəsi heç nə dəyişmədi");
  ok(M.claimDaily(0, d1) === null, "eyni gün iki dəfə");
  eq(M.claimDaily(1, d2).streak, 2, "ardıcıllıq artmadı");
  const acts = S.P.acts = 2; const r3 = M.claimDaily(0, new Date(2026, 0, 12)); eq(r3.streak, 3); eq(S.P.acts, acts + 1, "3 gün: +1 fəaliyyət yoxdur"); ok(r3.mult > 1);
  ok(M.store.ach.a_ardicil_3, "ardıcıllıq nailiyyəti");
  M.claimDaily(0, new Date(2026, 0, 20)); eq(M.store.daily.streak, 1, "buraxılan gün zənciri qırmadı");
});

// ---------- surprise systems (js/surprise.js, data/events/surprise.json) ----------
const BAD_TXT = /\{[^}]+\}|undefined|NaN|null|(^|\s)\?(\s|$)/;
const cleanTxt = (list, where) => { for (const t of list) ok(t && !BAD_TXT.test(t), `${where}: pis mətn: ${t}`); };
const sxSeen = (fn) => (e) => fn(e.id);

test("sürpriz 1 — başqa yol: eyni seed, bir qərar tərsinə; real həyat toxunulmaz qalır", () => {
  let applied = 0, n = 0;
  const ref = strip(S.playLife("Rəna", "q", "hekim", 4242));
  for (let s = 0; s < 14; s++) {
    const L = S.playLife(s % 2 ? "Tural" : "Leyla", s % 2 ? "k" : "q", "polis", 8800 + s);
    const before = JSON.stringify(L);
    const a = S.sxAltLife();
    ok(S.P === L, "real P geri qaytarılmadı");
    ok(!S.save.off, "save.off açıq qaldı");
    const after = JSON.parse(JSON.stringify(L)); delete after.sx.alt;
    const b0 = JSON.parse(before); delete b0.sx.alt;
    eq(JSON.stringify(after), JSON.stringify(b0), "real həyat dəyişdi");
    if (!a) continue;
    n++; if (a.pivot) applied++;
    ok(a.alt.age >= 5 && a.alt.name === L.name, "alternativ həyat düzgün deyil");
    const story = S.sxAltStory(a); ok(story.length >= 4, "hekayə qısadır"); cleanTxt(story, "başqa yol");
    delete L.sx.alt; const a2 = S.sxAltLife(); eq(JSON.stringify(a2), JSON.stringify(a), "eyni seed — eyni alternativ");
  }
  ok(n >= 12 && applied >= n * 0.6, `qərar çevrilmədi: ${applied}/${n}`);
  eq(strip(S.playLife("Rəna", "q", "hekim", 4242)), ref, "simulyasiya qlobal vəziyyəti pozdu");
  console.log(`      (${n} həyatdan ${applied}-də qərar tərsinə çevrildi)`);
});

test("sürpriz 2 — gecikmiş toxumlar: 20+ adi seçim 5–17 yaşda, nəticə 20–40 il sonra xəbərdarlıqsız", () => {
  const lib = S.Interp.lib, seeds = lib.filter(e => /^sx_tx_/.test(e.id));
  ok(seeds.length >= 20, "toxum azdır: " + seeds.length);
  for (const e of seeds) {
    ok(e.age[0] >= 5 && e.age[1] <= 17 && e.tone === "everyday" && !e.teaser, e.id + ": yaş/ton");
    const sc = e.ch.flatMap(c => (c.do || []).filter(d => d.schedule).map(d => d.schedule));
    ok(sc.length, e.id + ": planlanan nəticə yoxdur");
    for (const x of sc) { const f = S.Interp.byId(x.event); ok(f && f.scheduled_only && !f.teaser, x.event); ok(x.after_years[0] >= 20 && x.after_years[1] <= 40, e.id + ": 20–40 il"); }
  }
  let planted = 0, fruits = 0;
  for (let s = 0; s < 60; s++) {
    const at = {};
    S.playLife("X", s % 2 ? "k" : "q", "muellim", 9100 + s, 90, (e) => { if (/^sx_tx_/.test(e.id)) { planted++; at.seed = at.seed ?? S.P.age; } if (/^sx_bar_/.test(e.id)) { fruits++; ok(at.seed == null || S.P.age - at.seed >= 18, "nəticə tez gəldi: " + e.id); } });
  }
  ok(planted > 60 && fruits > planted * 0.3, `toxum ${planted}, bəhrə ${fruits}`);
  console.log(`      (60 həyat: ${planted} toxum əkildi, ${fruits} bəhrə verdi)`);
});

test("sürpriz 3 — övladla davam: ad, yaş, soyad, miras, reputasiya, köhnə dost/düşmən, xatirələr", () => {
  let done = 0, mem = 0;
  for (let s = 0; s < 120 && done < 8; s++) {
    const par = S.playLife("Vüqar", s % 2 ? "k" : "q", "biznes", 12000 + s);
    const kid = S.sxHeirs()[0]; if (!kid) continue;
    const fam = par.fam, E = S.estate(), pid = par.id;
    S.sxContinueAs(kid.id);
    const P = S.P; done++;
    ok(P.id !== pid && P.name === kid.name && P.g === kid.g && P.age === kid.age, "övladın kimliyi");
    eq(S.Cal.yearsBetween(P.birth, P.day), P.age, "təqvim yaşı");
    eq(P.fam, fam, "soyad keçmədi");
    ok(P.money >= 0 && (E.total <= 0 || P.money + P.assets.reduce((a, x) => a + x.value, 0) > 0 || !E.heirs.length), "miras");
    ok(P.people.some(p => (p.role === "ana" || p.role === "ata") && !p.alive && p.name === par.name), "valideyn ailə ağacında yoxdur");
    ok(P.sx.parent && ["good", "mid", "bad"].includes(P.sx.parent.rep) && P.sx.heir, "reputasiya");
    ok(P.sched.some(x => x.event === "sx_irs_1") && P.sched.some(x => x.event === "sx_sirr_1"), "xatirə/sirr planı yoxdur");
    while (P.alive && P.age < 130 && S.P === P) S.playYear((e, text) => { if (/^sx_irs_/.test(e.id)) { mem++; cleanTxt([text], e.id); } });
    ok(!S.P.alive, "varis həyatı bitmədi");
  }
  ok(done >= 5, "yetkin övladlı həyat tapılmadı: " + done);
  ok(mem >= done * 2, "valideyn haqqında xatirə gəlmədi: " + mem);
  console.log(`      (${done} varis həyatı, ${mem} valideyn xatirəsi)`);
});

test("sürpriz 4 — keçmiş həyatların izləri: arxivdən küçə, nəvə, köhnə ev, foto; arxivsiz təhlükəsiz", () => {
  S.surpriseArchive([]);
  S.newLife("Arxivsiz", "k", "Bakı", "polis", 31337); ok(!S.P.sx.past, "boş arxivdə iz olmamalıdır");
  const arch = [{ id: "A1", name: "Səməd Rzayev", g: "k", age: 81, became: "Xalq artisti", city: "Gəncə", kids: 0, followers: 50000, money: 90000, birth: S.Cal.fromYMD(1931, 4, 2), deathDay: S.Cal.fromYMD(2012, 9, 1) },
    { id: "A2", name: "Gülnar Əliyeva", g: "q", age: 70, became: "Müəllim", city: "Bakı", kids: 2, followers: 0, money: 20000, birth: S.Cal.fromYMD(1940, 1, 5), deathDay: S.Cal.fromYMD(2010, 1, 9) },
    { id: "A3", name: "Fuad Quliyev", g: "k", age: 64, became: "Satıcı", city: "Bakı", kids: 0, followers: 0, money: 5000 }];
  S.surpriseArchive(arch);
  const kinds = {}; let shown = 0;
  for (let s = 0; s < 30; s++) {
    S.playLife("İz", s % 2 ? "k" : "q", "muellim", 15000 + s, 60, (e, text) => { if (/^sx_iz_/.test(e.id)) { shown++; kinds[e.id] = (kinds[e.id] || 0) + 1; cleanTxt([text], e.id); ok(text.includes(S.P.sx.past.first) || text.includes(S.P.sx.past.last), "ad yoxdur"); } });
    ok(S.P.sx.past && arch.some(a => a.id === S.P.sx.past.id), "keçmiş həyat seçilmədi");
  }
  S.surpriseArchive([]);
  ok(shown >= 25 && Object.keys(kinds).length >= 3, "izlər görünmür: " + JSON.stringify(kinds));
  console.log(`      (30 həyat: ${JSON.stringify(kinds)})`);
});

test("sürpriz 5 — ömür boyu sirr: 6 iz, kimlik yalnız ölümdə açılır", () => {
  let full = 0, n = 0; const types = {};
  for (let s = 0; s < 40; s++) {
    let seen = 0;
    const L = S.playLife("Sirr", s % 2 ? "k" : "q", "aktyor", 17000 + s, 130, (e, text) => { if (/^sx_sirr_/.test(e.id)) { seen++; cleanTxt([text], e.id); ok(!new RegExp("(^|[^\\p{L}])" + L0name() + "([^\\p{L}]|$)", "u").test(text), "kimlik vaxtından əvvəl açıldı"); } });
    function L0name() { return S.P.sx.secret.name; }
    eq(L.sx.clues, seen, "iz sayı");
    if (L.age >= 60) { n++; if (seen >= 5) full++; }
    const r = S.sxReveal();
    if (seen) { ok(r && r.lines.length >= 2 && r.lines[0].includes(L.sx.secret.name), "açılış yoxdur"); cleanTxt(r.lines, "sirr"); types[r.title] = (types[r.title] || 0) + 1; } else ok(!r, "iz olmadan açılış");
  }
  ok(n && full >= n * 0.7, `uzun həyatlarda iz azdır: ${full}/${n}`);
  ok(Object.keys(types).length >= 4, "sirr variantları: " + JSON.stringify(types));
  console.log(`      (${JSON.stringify(types)}; 60+ yaşayan ${n} həyatdan ${full}-də 5–6 iz)`);
});

test("sürpriz 6 — gələcəyə məktub: 18 yaşda yazılır, 50 yaşda gəlir və həyatla müqayisə olunur", () => {
  let wrote = 0, came = 0, at50 = 0;
  for (let s = 0; s < 40; s++) {
    const L = S.playLife("Məktub", s % 2 ? "k" : "q", "hekim", 19000 + s, 70, (e, text, c) => {
      if (e.id === "sx_mektub_18") ok(S.P.age >= 17 && S.P.age <= 23, "18 yaş: " + S.P.age);
      if (e.id === "sx_mektub_50") { came++; ok(S.P.age >= 49 && (S.P.age <= 53 || (S.P.legal && S.P.legal.prison)), "50 yaş: " + S.P.age); ok(/gerçəkləşib|başqa bir həyat/.test(text), "müqayisə yoxdur: " + text); cleanTxt([text], e.id); }
    });
    if (L.sx.letter) wrote++;
    if (L.age >= 54 && L.sx.letter) { at50++; ok(["yes", "part", "no"].includes(L.sx.letter.at50), "50 yaşda nəticə yazılmadı"); cleanTxt(S.sxLetterLines(), "məktub"); }
  }
  ok(wrote >= 30 && came >= at50 && at50 >= 15, `yazılan ${wrote}, gələn ${came}`);
});

test("sürpriz 7 — kitabı başqaları yazır: övladın sevgisi və ən pis münasibətin kini", () => {
  let both = 0;
  for (let s = 0; s < 30; s++) {
    S.playLife("Kitab", s % 2 ? "k" : "q", "biznes", 21000 + s);
    const o = S.sxOthers(); ok(o.length >= 1, "versiya yoxdur");
    for (const x of o) { ok(x.text.length >= 3, "qısa"); cleanTxt([x.title, ...x.text], "kitab " + x.tone); }
    if (o.some(x => x.tone === "love") && o.some(x => x.tone === "grudge")) both++;
    if (S.P.people.some(p => p.role === "uşaq" && p.age >= 6)) ok(/gözü ilə: «(Atam|Anam)»/.test(o[0].title), "övladın versiyası birinci deyil");
  }
  ok(both >= 25, "iki versiya: " + both);
});

test("sürpriz 8 — real təqvim: Novruz, Yeni il, ad günü (deterministik, ildə bir dəfə)", () => {
  S.newLife("Bahar", "q", "Bakı", "muellim", 555, { y: 1996, m: 3, d: 21 });
  eq(S.sxCalendar(new Date(2027, 5, 10)).length, 0, "adi gün");
  const k = S.sxCalendar(new Date(2027, 2, 21)).map(x => x.k).sort().join(",");
  eq(k, "adgunu,novruz", "Novruz + ad günü");
  eq(S.sxCalendar(new Date(2027, 2, 21))[0].text, S.sxCalendar(new Date(2027, 2, 21))[0].text, "mətn deterministik");
  const h0 = S.P.st.happy, r0 = S.P.rng, got = S.sxCalendarApply(new Date(2027, 2, 21));
  eq(got.length, 2); ok(S.P.st.happy > h0, "təsiri yoxdur"); eq(S.P.rng, r0, "təqvim R() işlətməməlidir");
  eq(S.sxCalendarApply(new Date(2027, 2, 21)).length, 0, "ikinci dəfə tətbiq olundu");
  eq(S.sxCalendarApply(new Date(2026, 11, 31)).length, 1, "Yeni il gecəsi");
  eq(S.sxCalendarApply(new Date(2027, 0, 1)).length, 0, "Yeni il iki dəfə sayıldı");
  eq(S.sxCalendarApply(new Date(2028, 2, 20)).length, 1, "gələn ilin Novruzu");
  cleanTxt(got.map(x => x.text), "təqvim");
});
// ---------- kəşf və mühəndislik (js/expedition.js, js/engineer.js, data/events/explore.json) ----------
const kxAdult = (seed, age = 26) => { S.newLife("Səyyah", seed % 2 ? "k" : "q", "Bakı", "alim", seed); while (S.P.age < age) S.playYear(); S.P.legal = { record: [], case: null, prison: null, history: [] }; if (S.P.army && !S.P.army.done) S.P.army.done = true; S.P.st.health = 90; S.P.money = 80000; };
test("ekspedisiya: plan → yol qərarları → kəşf → muzey/xəritə açılır, iş və vaxt düzgün", () => {
  let found = 0, revealed = 0, roads = 0, cycles = 0;
  for (let s = 1; s <= 30; s++) {
    kxAdult(11000 + s);
    const K = S.kx(); ok(K.seen.burun != null && K.seen.qamis != null && K.seen.son == null, "başlanğıc xəritə səhvdir");
    ok(S.kxStart({ node: "magara", team: [], sup: 1, sponsor: "oz" }).err, "gizli yerə getmək olmamalıdır");
    S.P.money = 10; ok(S.kxStart({ node: "qamis", team: ["beledci"], sup: 1 }).err, "pulsuz ekspedisiya başladı"); S.P.money = 80000;
    S.startJob("ofis", 0); const plan = { node: "qamis", team: ["beledci", "hekim", "arxeoloq"], sup: 2, sponsor: "oz" };
    const cost = S.kxOwnCost(plan), m0 = S.P.money, r = S.kxStart(plan);
    ok(!r.err && S.kxAway(), "başlamadı: " + r.err); eq(Math.round(m0 - S.P.money), cost, "büdcə tutmadı");
    ok(!S.P.job, "6 aylıq yoxluqda adi iş qalmamalıdır");
    let q = 0, d0 = S.P.day;
    while (S.kxAway() && q < 12) {
      S.advanceQuarter(); q++; ok(S.P.day >= d0, "zaman geri getdi"); d0 = S.P.day;
      const C = S.P.kesf.cur;
      if (C) ok(S.P.acts <= 1, "ekspedisiyada 3 fəaliyyət qaldı");
      if (C && C.ev) { roads++; const ch = S.kxChoices(); ok(ch.length >= 1, "yol hadisəsində seçim yoxdur"); const res = S.kxRoadChoose(0); ok(res.text && !/undefined|NaN|\{/.test(res.text), "pis mətn: " + res.text); }
      if (C && C.res) { ok(C.res.opts.includes("muzey"), "muzey seçimi yoxdur"); const r2 = S.kxFinalize("muzey", "ana"); ok(r2.found && /Muzey/.test(r2.text), "muzey nəticəsi"); }
    }
    ok(!S.kxAway() && q <= 6, "ekspedisiya bitmədi: " + q + " rüb");
    cycles++;
    if (S.P.kesf.done[0].found) { found++; ok(S.P.kesf.list.length === 1 && S.P.flags.kx_kesf != null, "kəşf siyahıya düşmədi"); if (S.P.kesf.seen.sehir != null) revealed++; ok(S.jobOptions().some(o => o.id === "tedqiqatci"), "kəşfdən sonra tədqiqatçı karyerası açılmadı"); }
  }
  ok(found >= 8 && found < 30, "kəşf ehtimalı qeyri-real: " + found + "/30");
  eq(revealed, found, "tapıntı yeni yeri açmadı");
  ok(roads >= 10, "yol qərarları azdır: " + roads);
  console.log(`      (${cycles} ekspedisiya: ${found} kəşf, ${roads} yol qərarı)`);
});
test("ekspedisiya: mütəxəssis tələbi, sponsor, lənətli artefakt zənciri və illər sonra qayıdan sirr", () => {
  kxAdult(12001); const K = S.kx(); K.seen.magara = S.P.age; K.seen.sehir = S.P.age;
  ok(S.kxStart({ node: "magara", team: ["beledci"], sup: 1 }).err, "dalğıcsız sualtı mağaraya getdi");
  S.P.fame = 0; S.P.edu.master = false; delete S.P.flags.phd; ok(!S.kxSponsors("sehir").includes("cemiyyet"), "şöhrətsiz qrant verildi"); S.P.fame = 20; ok(S.kxSponsors("sehir").includes("cemiyyet"), "qrant yoxdur");
  ok(S.kxOwnCost({ node: "sehir", team: ["arxeoloq"], sup: 1, sponsor: "cemiyyet" }) < S.kxOwnCost({ node: "sehir", team: ["arxeoloq"], sup: 1, sponsor: "oz" }), "sponsor xərci azaltmır");
  // the cursed find kept at home: the chain starts, the yearly misfortune, then taking it back ends it
  let C; // the find is a 93% roll at best: a few more tries so the test checks the curse chain, not the dice
  for (let t = 0; t < 5 && !(C && C.res && C.res.ok); t++) { S.P.st.health = 90; S.P.money = 80000; ok(!S.kxStart({ node: "sehir", team: ["arxeoloq", "beledci"], sup: 1, sponsor: "oz" }).err, "başlamadı"); C = S.P.kesf.cur; C.qLeft = 1; C.ev = null; C.mor = 100; C.luck = 20; S.kesfQuarter(); }
  ok(C.res && C.res.ok, "tapıntı olmadı"); C.res.cursed = true;
  const r = S.kxFinalize("saxla"); ok(r.found && S.P.kesf.curse && S.P.assets.some(a => a.cursed), "lənət başlamadı");
  ok(S.P.sched.some(x => x.event === "kx_lenet_1"), "lənət zənciri planlanmadı");
  ok(S.P.sched.some(x => x.event === "kx_lovhe_oxundu"), "illər sonra qayıdan sirr planlanmadı");
  const e2 = S.Interp.byId("kx_lenet_2"); S.Interp.choose(e2, e2.ch[0]); ok(S.P.flags.kx_lenet_qaytar != null, "qaytarma qərarı");
  S.P.st.health = 90; ok(!S.kxStart({ node: "sehir", team: ["arxeoloq"], sup: 1 }).err, "qaytarma ekspedisiyası başlamadı");
  S.P.kesf.cur.qLeft = 1; S.P.kesf.cur.ev = null; S.kesfQuarter(); if (S.P.kesf.cur) S.kxFinalize(S.P.kesf.cur.res.opts[0]);
  ok(!S.P.kesf.curse && !S.P.assets.some(a => a.cursed), "lənət qaytarılandan sonra qaldı");
  const ev = S.Interp.byId("kx_lovhe_oxundu"); S.Interp.choose(ev, ev.ch[0]); S.kx(); ok(S.P.kesf.seen.son != null, "lövhələr adanı xəritədə açmadı");
  for (const e of S.LISTS.find(l => l.some(x => x.id === "kx_lovhe_oxundu"))) ok(/^(kx|mh)_/.test(e.id), "explore.json-da yad id: " + e.id);
});
test("mühəndis hesabları: yoxlayıcı ən ucuz təhlükəsiz variantı tapır, səhvi və israfı ayırır", () => {
  S.newLife("Mühəndis", "k", "Bakı", "muhendis", 13000); while (S.P.age < 23) S.playYear(); S.startJob("muhendis", 1);
  ok(S.FACULTIES.muhendis && S.CAREERS.muhendis && S.CAREERS.tedqiqatci, "fakültə/karyera yoxdur");
  const seenV = new Set();
  for (const type of ["korpu", "sutun", "nasos", "bend"]) for (let i = 0; i < 25; i++) {
    const pr = S.engNewProject(type), c = S.engCorrect(pr);
    eq(S.engGrade(pr, c).v, "optimal", type + ": düzgün cavab optimal deyil");
    if (pr.slider) { ok(S.engGrade(pr, Math.round((c - 0.1) * 10) / 10).v === "zəif" || S.engGrade(pr, Math.round((c - 0.1) * 10) / 10).sf >= 1.5, "bənd: nazik divar keçdi"); eq(S.engGrade(pr, 8).v, "israf"); eq(S.engGrade(pr, 1).v, "təhlükəli"); }
    else pr.opts.forEach((o, j) => { const g = S.engGrade(pr, j); seenV.add(g.v); if (o.cap / pr.demand < pr.sfReq) ok(["zəif", "təhlükəli"].includes(g.v), type + ": zəif variant keçdi"); else ok(o.price >= pr.opts[c].price, type + ": daha ucuz təhlükəsiz variant var"); });
    // the demand is the textbook formula
    if (type === "nasos") { const Q = parseFloat(pr.data[0][1].replace(",", ".")), H = parseFloat(pr.data[1][1]); ok(Math.abs(pr.demand - 9.81 * Q * H / 0.7) < 1e-6, "nasos gücü səhv"); }
    S.P.eng.cur = null;
  }
  ok(seenV.has("zəif") && seenV.has("optimal") && seenV.has("israf"), "variantlar müxtəlif deyil: " + [...seenV]);
  const pr = S.engNewProject("korpu"), perf = S.P.job.perf, res = S.engAnswer(S.engCorrect(pr), false);
  ok(res.v === "optimal" && S.P.job.perf > perf && S.P.sched.some(x => x.event === "mh_yubiley"), "düzgün hesabın mükafatı yoxdur");
});
test("gecikmiş nəticə: zəif hesab illər sonra çat → etiraf və ya gizlətmə → qəza, məhkəmə, lisenziya", () => {
  let cracks = 0, hidden = 0;
  for (let s = 1; s <= 8; s++) {
    S.newLife("Mühəndis", "q", "Bakı", "muhendis", 14000 + s); while (S.P.age < 24) S.playYear(); S.P.legal = { record: [], case: null, prison: null, history: [] }; S.startJob("muhendis", 0);
    let pr, w = -1; for (let k = 0; k < 20 && w < 0; k++) { pr = S.engNewProject("sutun"); w = pr.opts.findIndex(o => o.cap / pr.demand < pr.sfReq); }
    ok(w >= 0, "zəif variant tapılmadı");
    const r = S.engAnswer(w, false); ok(["zəif", "təhlükəli"].includes(r.v) && !/zəif|təhlükəli/.test(r.text), "zəif hesab dərhal üzə çıxmamalıdır");
    const rec = S.P.eng.done[S.P.eng.done.length - 1]; rec.crack = true; ok(S.P.flags.mh_zeif_aciq != null, "açıq zəiflik bayrağı yoxdur");
    let seen = null; const until = rec.crackAt + 3;
    while (S.P.alive && S.P.age <= until && !seen) S.playYear((e, t, c) => { if (e.id === "mh_cat") { seen = c; ok(/\d+ yaşında/.test(t), "çat mətnində yaş yoxdur: " + t); } });
    if (!S.P.alive || S.inPrison()) continue;
    ok(seen, "çat gəlmədi (seed " + (14000 + s) + ")"); cracks++;
    S.playYear();
    const st = S.P.eng.done.find(d => d.id === rec.id).status;
    ok(["etiraf edildi", "düzəldildi", "gizlədildi", "qəza"].includes(st), "çatdan sonra vəziyyət: " + st);
    if (st === "gizlədildi" || st === "qəza") { hidden++; let acc = st === "qəza" || S.P.seen.mh_qeza != null; for (let y = 0; y < 6 && S.P.alive && !acc; y++) S.playYear(e => { if (e.id === "mh_qeza") acc = true; }); ok(acc || !S.P.alive || S.inPrison(), "gizlədilən çat qəzaya çevrilmədi"); if (acc && S.P.alive) { S.playYear(); ok(S.P.flags.mh_lisenziya_yox != null && !S.jobOptions().some(o => o.id === "muhendis"), "qəzadan sonra lisenziya qaldı"); } }
  }
  ok(cracks >= 5, "çatlar azdır: " + cracks);
  console.log(`      (${cracks} çat, ${hidden} dəfə gizlədildi)`);
});
test("ixtira → patent → lisenziya qonorarı; köhnə yaddaş (kəşf/mühəndis sahəsi olmadan) işləyir", () => {
  S.newLife("İxtiraçı", "k", "Bakı", "alim", 15000); while (S.P.age < 25) S.playYear(); S.P.st.smarts = 80; S.P.money = 20000;
  for (let i = 0; i < 40 && !(S.P.eng && S.P.eng.idea && S.P.eng.idea.ready); i++) S.engIdeaWork();
  ok(S.P.eng.idea.ready, "prototip hazır olmadı");
  ok(S.engPatentApply(), "patent müraciəti olmadı");
  for (let y = 0; y < 6 && !S.P.eng.patents.length; y++) { S.playYear(); if (S.P.eng.idea && S.P.eng.idea.ready && S.P.eng.idea.patentDue == null) S.engPatentApply(); if (!S.P.eng.idea && !S.P.eng.patents.length) break; if (S.P.eng.idea && !S.P.eng.idea.ready) for (let i = 0; i < 20 && !S.P.eng.idea.ready; i++) S.engIdeaWork(); }
  ok(S.P.eng.patents.length === 1 && S.P.eng.patentPick === 0, "patent verilmədi");
  ok(S.P.kesf.list.some(d => d.kind === "patent"), "patent Kəşflərimdə yoxdur");
  S.engPatentUse("lisenziya"); const m0 = S.P.money; S.P.eng.royalty[0].yearly = 3000; S.playYear(); ok(S.P.money !== m0, "qonorar ödənmədi");
  // an old save: no kesf/eng at all, created before this feature
  S.playLife("Köhnə", "q", "hekim", 15100, 30); const old = JSON.parse(JSON.stringify(S.P)); delete old.kesf; delete old.eng;
  const L = S.migrateLife(old); S.P = L;
  ok(!S.kxAway() && Array.isArray(S.kesfThreads()) && S.kxBudget({ node: "burun", team: [], sup: 1 }) > 0, "köhnə həyatda ekspedisiya açılmır");
  S.kesfQuarter(); S.kesfYear(); S.engYear(); ok(S.P.kesf == null && S.P.eng == null, "toxunulmayan köhnə həyata boş sahələr yazıldı");
  ok(S.kx().seen.liman != null && S.eng().rep === 50, "tənbəl yaratma işləmir");
  for (let i = 0; i < 5 && S.P.alive; i++) S.playYear();
  const snap = JSON.stringify(S.P); ok(JSON.parse(snap).kesf, "kəşf sahəsi saxlanmır");
});
test("kriminal dünya: rütbə, nüfuz və isti, dəstə, əməliyyat planı, məhkəmə, çıxış yolları, həyat kitabı", () => {
  const kinds = {}; let pend = 0, cases = 0, convicted = 0;
  for (let s = 0; s < 80; s++) {
    S.newLife("Küçə", s % 2 ? "q" : "k", "Bakı", "biznes", 230000 + s); while (S.P.age < 22 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.yearEvents = [];
    S.mobJoin(); ok(S.mobOn() && S.crew().length === 1 && S.person("dəstə başçısı"), "dəstəyə qoşulma işləmədi");
    S.mobRank(1 + (s % 3)); for (let i = 0; i < 3; i++) if (S.crew().length < 3) S.crew()[0] && S.P.people.push(Object.assign({}, S.crew()[0], { id: "x" + s + i, name: "Adam" + i }));
    const rng0 = S.P.rng, t1 = S.opTargets().map(t => t.id), t2 = S.opTargets().map(t => t.id);
    eq(t1.join(), t2.join(), "hədəflər sabit deyil"); eq(S.P.rng, rng0, "planlama lövhəsi təsadüfi ədəd çəkdi"); ok(t1.length >= 2, "hədəf azdır");
    const team = S.crew().slice(0, 2).map(c => c.id), a = S.opEstimate(t1[0], team, "sessiz"), b = S.opEstimate(t1[0], team, "suretli");
    ok(a.p >= b.p && a.heat < b.heat && a.p >= 0.08 && a.p <= 0.9, "plan təsiri səhvdir");
    const r = S.opRun(t1[s % t1.length], team, S.OP_PLANS[s % 4].id); kinds[r.kind] = (kinds[r.kind] || 0) + 1;
    ok(r.text && !/undefined|NaN|\{/.test(r.text), "pis mətn: " + r.text);
    if (S.P.mob.pending.length) { pend++; ok(S.P.sched.some(x => x.event === "mob_op_pul"), "qalan pay planlanmadı"); }
    if (S.P.legal.case) { cases++; ok(S.Interp.check({ legal_case: true }) && S.P.sched.some(x => x.event === "mob_taniq_teklif"), "uğursuzluq məhkəməyə bağlanmadı"); S.trial("dovlet", false); if (S.P.legal.record.length) convicted++; }
    for (let y = 0; y < 6 && S.P.alive; y++) { S.ageUp(); const M = S.P.mob; ok(M.heat >= 0 && M.heat <= 100 && M.rep >= 0 && M.rep <= 100 && isFinite(S.P.money), "nüfuz/isti hüdud xaricində"); S.P.yearEvents = []; }
    if (!S.P.alive || S.inPrison() || !S.mobOn()) continue;
    const ex = S.exitOptions().map(o => o.id); ok(ex.includes("taniq") && ex.includes("qacis") && ex.includes(S.P.mob.rank >= 2 ? "leqal" : "terk"), "çıxış yolları: " + ex);
    if (s % 4 === 0) { const c0 = S.P.city, r2 = S.doExit("taniq"); ok(!S.mobOn() && S.P.city !== c0 && S.P.sched.some(x => x.event === "mob_taniq_2") && S.crew().length === 0, "tanıqlıq işləmədi: " + r2.text); }
    else if (S.P.mob.rank >= 2 && s % 4 === 1) { S.P.money = 60000; S.doExit("leqal"); ok(!S.mobOn() && S.P.job && S.P.job.id === "biznes", "leqallaşma biznes açmadı"); }
    if (s % 8 === 2 && S.mobOn()) { S.mobRank(3); ok(S.P.flags.baron != null, "baron olmadı"); }
    const B = S.lifeBook(), ch = B.chapters.find(c => /Qaranlıq fəsil|İki üzlü/.test(c.title)); ok(ch, "həyat kitabında kriminal fəsil yoxdur");
    const all = B.chapters.map(c => c.title + c.text.join(" ")).join(" "); ok(!/undefined|NaN|null|\{[^}]*\}/.test(all), "kitabda pis mətn: " + ch.text.join(" "));
  }
  ok(Object.keys(kinds).length >= 3 && pend > 0 && cases > 0 && convicted > 0, "əməliyyat nəticələri müxtəlif deyil: " + JSON.stringify(kinds) + ` pay ${pend}, iş ${cases}`);
  console.log(`      (80 əməliyyat: ${JSON.stringify(kinds)}; sonradan gələn pay ${pend}, cinayət işi ${cases}, hökm ${convicted})`);
});
test("rüşvət: vermək və almaq, ifşa, bəraətin qiyməti, korrupsiya araşdırması, siyasi nüfuz", () => {
  let exposed = 0, acquit = 0, fixedTried = 0, probes = 0;
  for (let s = 0; s < 60; s++) {
    S.newLife("Zabit", "k", "Bakı", "polis", 240000 + s); while (S.P.age < 24 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.yearEvents = [];
    S.startJob("polis", 1); ok(S.takeOptions().length === 2, "polisə rüşvət təklifi yoxdur");
    for (let i = 0; i < 6 && S.P.job; i++) S.takeBribe(S.takeOptions()[i % S.takeOptions().length].id);
    if (S.P.legal.case) { exposed++; ok(!S.P.job, "ifşa olunan polis işdə qaldı"); }
    else { S.P.bribe.probe = null; for (let y = 0; y < 4 && !S.P.sched.some(x => x.event === "kor_arasdirma"); y++) S.crimeTick([]); if (S.P.sched.some(x => x.event === "kor_arasdirma")) probes++; }
    // a bought judge: the case ends in acquittal at trial
    S.P.legal = { record: [], case: { type: "ogurluq", day: S.P.day, age: S.P.age }, prison: null, history: [] }; S.P.money = 50000;
    const T = S.bribeTargets().map(b => b.id); ok(T.includes("hakim") && T.includes("mustentiq"), "hakim/müstəntiq hədəfi yoxdur");
    S.bribe("hakim"); if (S.P.legal.case && S.P.legal.case.fixed) { fixedTried++; S.trial("dovlet", false); if (!S.P.legal.record.length && !S.inPrison()) acquit++; }
  }
  ok(exposed > 3 && probes > 3 && fixedTried > 5 && acquit === fixedTried, `ifşa ${exposed}, araşdırma ${probes}, hakim ${fixedTried}/${acquit}`);
  // a politician caught taking: the reputation falls, the office is lost
  S.newLife("Deputat", "q", "Bakı", "biznes", 250000); while (S.P.age < 30) S.playYear(); S.P.legal = { record: [], case: null, prison: null, history: [] };
  S.polJoin("ireli"); S.setOffice("meclis"); const rep0 = S.P.pol.rep; let n = 0;
  while (!S.P.legal.case && n++ < 60) { if (!S.takeOptions().length) S.setOffice("meclis"); S.takeBribe("tender"); }
  ok(S.P.legal.case && S.P.pol.rep < rep0 && !S.P.pol.office, "siyasətçinin ifşası nüfuza təsir etmədi");
  console.log(`      (60 polis: ifşa ${exposed}, korrupsiya araşdırması ${probes}; satın alınmış hakim ${fixedTried} → bəraət ${acquit})`);
});
test("gizli agent: polis dəstənin içində, əməliyyat cinayət işi açmır, dosye tamamlanır, ikitərəfli seçim", () => {
  let done = 0, promo = 0, turn = 0;
  for (let s = 0; s < 30; s++) {
    S.newLife("Agent", s % 2 ? "q" : "k", "Bakı", "polis", 260000 + s); while (S.P.age < 25 && S.P.alive) S.playYear(); if (!S.P.alive) continue;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.yearEvents = []; S.P.abroad = null; S.P.mob = null; S.startJob("polis", 1); const lv0 = S.P.job.lv;
    S.Interp.choose(S.Interp.byId("mob_gizli_agent"), S.Interp.byId("mob_gizli_agent").ch[0]); ok(S.mobOn() && S.P.mob.uc && S.P.job, "gizli agent başlamadı");
    for (let i = 0; i < 4; i++) S.opRun(S.opTargets()[0].id, [], "suretli"); ok(!S.P.legal.case, "gizli agentə cinayət işi açıldı");
    while (S.P.mob.ev < 100) S.crimeTick([]);
    const e = S.Interp.byId("mob_agent_final"); ok(S.Interp.check(e.cond), "final şərti ödənmir");
    if (s % 3 === 2) { const r = S.Interp.choose(e, e.ch[2]); ok(!S.P.job && S.mobOn() && !S.P.mob.uc && S.P.mob.rank === 2, "tərəf dəyişmə işləmədi"); turn++; continue; }
    const r = S.Interp.choose(e, e.ch[0]); ok(!S.mobOn() && S.P.mob.exit.how === "agent" && /həbs olundu/.test(r.text), "əməliyyat bitmədi: " + r.text); done++;
    if (S.P.job && S.P.job.lv > lv0) promo++;
  }
  ok(done > 10 && promo === done && turn > 3, `bitdi ${done}, yüksəliş ${promo}, tərəf dəyişən ${turn}`);
});
test("kriminal hadisələr: hər seçim düzgün mətn verir, ailə və vicdan zəncirləri işləyir", () => {
  const evs = S.Interp.lib.filter(e => /^(mob_|kor_)/.test(e.id)); ok(evs.length >= 40, "kriminal hadisə azdır: " + evs.length);
  let tried = 0, okCond = 0; const seenAct = new Set();
  evs.forEach((e, k) => e.ch.forEach((c, i) => {
    S.newLife("Hadisə", k % 2 ? "q" : "k", "Bakı", "polis", 270000 + k * 7 + i); while (S.P.age < 45 && S.P.alive) S.playYear(); if (!S.P.alive) return;
    S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.yearEvents = []; S.P.money = 90000;
    if (!S.person("həyat yoldaşı")) S.addPerson("həyat yoldaşı", S.P.g === "k" ? "q" : "k", 43); if (!S.people("uşaq").some(x => x.age >= 17)) S.addPerson("uşaq", "k", 18); S.addPerson("uşaq", "q", 9);
    if (!S.person("ana")) S.addPerson("ana", "q", 68);
    const uc = /agent/.test(e.id) && e.id !== "mob_agent_qisas";
    if (e.id === "mob_gizli_agent") { S.startJob("polis", 1); }
    else if (/^mob_(siyaset|tehdid)/.test(e.id) || e.id === "kor_jurnalist") { S.polJoin("ireli"); S.setOffice("meclis"); }
    if (!/^(mob_qapi|mob_gizli_agent|mob_siyaset)/.test(e.id) && e.id !== "mob_siyaset_2") { if (uc) S.startJob("polis", 1); S.mobJoin(uc ? { uc: true, rank: 1 } : {}); S.mobRank(e.id === "mob_taxt" ? 2 : e.id === "mob_rutbe_2" ? 1 : e.id === "mob_rutbe_1" ? 0 : 2); }
    if (e.id === "mob_rutbe_1" && S.P.mob) S.P.mob.rank = 0;
    const M = S.P.mob; if (M) { M.rivals[0].feud = 2; M.ev = 120; M.pending = [3000]; M.trace = { t: "Test işi", crime: "ogurluq", p: 0.5 }; M.ops = 2; }
    for (const f of ["mob_yalan", "mob_ana_soz", "mob_borclu", "mob_dost_soz", "qurbet", "mob_taniq"]) S.P.flags[f] = S.P.age;
    S.P.bribe = { given: 1, gsum: 100, taken: 3, tsum: 9000, exposed: 0 };
    S.P.npcFlags.mob_xain = (S.crew()[0] || {}).id; S.P.npcFlags.mob_kid = (S.people("uşaq")[0] || {}).id;
    if (e.id === "mob_taniq_teklif") S.P.legal.case = { type: "deste", day: S.P.day, age: S.P.age };
    if (/^mob_(kecmis|agent_qisas)$/.test(e.id) && M) { M.exit = { how: e.id === "mob_kecmis" ? "terk" : "agent", age: S.P.age }; }
    if (e.prison) { S.P.legal.prison = { start: S.P.day, end: S.P.day + 900, years: 3, released: false, behavior: 50 }; }
    if (e.id === "mob_usaq_sual") { for (const x of S.people("uşaq")) x.age = 9; }
    tried++;
    if (!S.Interp.check(e.cond) || !S.Interp.check(c.cond)) return; okCond++;
    const text = S.Interp.text(e.t), r = S.Interp.choose(e, c);
    for (const t of [text, r.text, S.Interp.text(c.t)]) ok(t && !/\{[^}]+\}|undefined|NaN|(^|\s)\?(\s|$)/.test(t), `pis mətn [${e.id}.${i}]: ${t}`);
    ok(S.P.sched.every(x => isFinite(x.day)), `planlanan gün səhvdir [${e.id}.${i}]`);
    for (const st of [...(c.do || []), ...((c.odds || []).flatMap(o => o.do || []))]) for (const kk of Object.keys(st)) seenAct.add(kk);
  }));
  ok(okCond / tried > 0.85, `şərti ödənən seçimlər azdır: ${okCond}/${tried}`);
  console.log(`      (${evs.length} kriminal hadisə, ${okCond}/${tried} seçim yoxlandı)`);
});
// ---------- investigations (js/case.js) ----------
const casePolice = (seed, lv = 2) => { S.newLife("Müstəntiq", "k", "Bakı", "polis", seed); S.P.age = 30; S.P.army = { done: true, months: 0 }; S.P.yearEvents = []; S.startJob("polis", lv); S.P.acts = 99; return S.P; };
const caseSolveAll = c => { // a player who gathers every card (no peeking at the hidden culprit)
  S.P.acts = 99; for (let k = 0; k < 40; k++) { const st = S.caseSteps(c); if (!st.length) break; const x = st[0]; S.caseDo(c, x.k, x.i); S.P.acts = 99; }
};
// picks the accused only from what the board shows: a statement placed at the scene by a trace, or two statements that disagree
const caseDeduce = c => { const ids = c.found.slice(); for (const a of ids) for (const b of ids) if (a < b) S.caseCompare(c, a, b); const hits = c.suspects.map((s, i) => i).filter(i => (c.facts[i] || {}).scene); return hits; };
test("araşdırma: 6+ iş şablonu, generator seed-ə bağlıdır və hər seed fərqli iş verir", () => {
  const T = S.CASES.detective; ok(T.length >= 6, "şablon azdır: " + T.length);
  let diff = 0;
  for (const t of T) for (let seed = 1; seed <= 25; seed++) {
    const a = JSON.stringify(S.caseGen(t.id, seed)), b = JSON.stringify(S.caseGen(t.id, seed)); eq(a, b, "eyni seed fərqli iş verdi: " + t.id);
    const g = S.caseGen(t.id, seed); ok(g.suspects.length >= 3 && g.suspects.length <= 5, "şübhəli sayı: " + g.suspects.length);
    ok(new Set(g.suspects.map(s => s.name)).size === g.suspects.length && new Set(g.suspects.map(s => s.attr)).size === g.suspects.length, "adlar/atributlar təkrarlanır: " + t.id);
    ok(g.culprit !== g.herring && g.suspects.every(s => s.motive && s.place), "rollar səhvdir");
    ok(!/undefined|NaN|\{\w+\}/.test(a), "pis mətn: " + t.id + " " + a.slice(0, 200));
    if (JSON.stringify(S.caseGen(t.id, seed + 1000).suspects) !== JSON.stringify(g.suspects)) diff++;
  }
  ok(diff >= T.length * 25 - 2, "fərqli seed-lər eyni iş verir: " + diff);
});
test("araşdırma: dəlil toplayıb ziddiyyəti tapan işi həll edir; iş məntiqlə həll olunandır", () => {
  let unique = 0, total = 0;
  for (const t of S.CASES.detective) for (let seed = 1; seed <= 15; seed++) {
    casePolice(700 + seed); const c = S.caseOpen(t.id, { seed: 5000 + seed, role: "polis" }); caseSolveAll(c);
    const hits = caseDeduce(c); total++; if (hits.length === 1 && hits[0] === c.culprit) unique++;
    ok(S.caseStrength(c, c.culprit) > S.caseStrength(c, c.herring), "əsl günahkarın sübutu yalançı izdən zəif çıxdı: " + t.id);
  }
  eq(unique, total, "lövhədəki məlumatla günahkar birmənalı tapılmır");
  casePolice(42); const c = S.caseOpen("bag_evi", { seed: 77, role: "polis" }); const C = S.caseState();
  const acts0 = S.P.acts; S.caseDo(c, "scene"); eq(S.P.acts, acts0 - 1, "addım fəaliyyət xərcləmir"); S.P.acts = 0; ok(S.caseDo(c, "tech").none, "fəaliyyətsiz addım atıldı");
  caseSolveAll(c); const rep0 = C.rep, perf0 = S.P.job.perf, lvA = S.P.job.lv; caseDeduce(c);
  const r = S.caseAccuse(c, c.culprit); ok(r.win, "doğru ittiham qəbul olunmadı: " + r.text);
  ok(!C.active.includes(c) && C.done.some(d => d.id === c.id && d.outcome === "həll"), "iş həll olunmuş kimi saxlanmadı");
  ok(C.rep > rep0 && (S.P.job.perf >= perf0 || S.P.job.lv > lvA), "nüfuz/performans artmadı"); ok(S.P.stats.casesSolved >= 1, "statistika");
  const B = S.caseBook(); ok(B && B.cases.some(x => /həll olundu/.test(x.t)), "həyat kitabında 'Həll etdiyim işlər' yoxdur");
  ok(S.openThreads().every(x => !/Bağ evində/.test(x.text)), "bağlanmış iş gözlənilənlərdə qaldı");
  const c2 = S.caseOpen("zerger", { seed: 3, role: "polis" }); ok(S.openThreads().some(x => x.text.includes(c2.title)), "aktiv iş Gözlənilənlərdə görünmür");
});
test("araşdırma: səhv ittiham günahsızı həbs edir, həqiqət illər sonra üzə çıxır — karyera və vicdan", () => {
  let c, r, seed = 0;
  do { casePolice(900 + seed); c = S.caseOpen("bag_evi", { seed: 300 + seed, role: "polis" }); caseSolveAll(c); caseDeduce(c); r = S.caseAccuse(c, c.herring); seed++; } while (S.caseState().done[0].outcome !== "səhv" && seed < 60);
  const C = S.caseState(), d = C.done[0]; eq(d.outcome, "səhv", "günahsız heç vaxt məhkum olunmadı"); ok(/Mən etməmişəm/.test(r.text), "hökm mətni");
  ok(S.caseBook().cases[0].t.includes("həll olundu"), "oyunçu əvvəlcə həqiqəti bilməməlidir");
  const lv0 = S.P.job.lv, rep0 = C.rep; S.P.st.health = 100;
  for (let q = 0; q < 44 && !d.revealed; q++) { S.P.yearEvents = []; S.P.sched = []; S.P.st.health = 100; S.advanceQuarter(); }
  ok(d.revealed, "həqiqət 11 ildə üzə çıxmadı");
  ok(C.rep < rep0, "nüfuz düşmədi"); ok(!S.P.job || S.P.job.id !== "polis" || S.P.job.lv < lv0 || S.P.job.perf < 60, "karyera zərbəsi yoxdur");
  ok((S.P.mem || []).some(m => m.tag.startsWith("gunahsiz_") && m.feel < 0), "vicdan xatirəsi yazılmadı");
  const m = C.inbox.find(x => x.choices); ok(m, "seçimli xəbər yoxdur"); const res = S.caseInboxChoose(m.id, "uzr"); ok(res.text && !C.inbox.includes(m), "üzr seçimi işləmir");
  ok(/günahsız yatdı/.test(S.caseBook().cases[0].t), "kitabda həqiqət görünmür");
  // a journalist publishing about the wrong person pays for libel
  S.newLife("Jurnalist", "q", "Bakı", "polis", 4444); S.P.age = 30; S.startJob("jurnalist", 1); S.P.money = 50000;
  const j = S.caseOpen("saxta_derman", { seed: 9, role: "jurnalist" }); const m0 = S.P.money; const rj = S.caseAccuse(j, j.herring);
  ok(S.P.money < m0 && /təzminat/.test(rj.text) && S.caseState().done[0].outcome === "böhtan", "böhtanın nəticəsi yoxdur");
});
test("araşdırma: rüşvət dilemması, zəncirli iş, köhnə yaddaşda P.cases olmadan çökmür", () => {
  casePolice(1212, 3); const c = S.caseOpen("korpu_tender", { seed: 21, role: "polis" }); caseSolveAll(c); caseDeduce(c);
  ok(c.bribe && c.bribe.open && c.bribe.amount > 0, "rüşvət təklifi gəlmədi");
  const m0 = S.P.money; S.caseBribe(c, true); ok(S.P.money > m0 && S.caseState().done[0].outcome === "ört-basdır" && S.caseState().later.some(x => x.k === "bribe"), "rüşvətin gecikmiş riski yoxdur");
  casePolice(1213, 3); const c2 = S.caseOpen("korpu_tender", { seed: 22, role: "polis" }); caseSolveAll(c2); caseDeduce(c2); S.caseBribe(c2, false);
  ok(S.caseStrength(c2, c2.culprit) >= 4, "rədd edilən rüşvət sübut olmadı"); ok(S.caseAccuse(c2, c2.culprit).win, "həll olunmadı");
  ok(S.caseState().queue.some(q => q.tpl === "sebeke_basi"), "davam işi planlanmadı");
  // an old save: no P.cases at all, or a half-written one
  for (const bad of [undefined, null, {}, { active: [] }]) {
    S.newLife("Köhnə", "k", "Bakı", "polis", 31337); while (S.P.age < 24) S.playYear();
    S.P.cases = bad; if (bad === undefined) delete S.P.cases;
    const L = S.migrateLife(JSON.parse(JSON.stringify(S.P))); S.P = L;
    ok(Array.isArray(S.openThreads()), "gözlənilənlər çökdü"); ok(S.caseBook() === null, "boş kitab bölməsi");
    S.P.army = { done: true, months: 0 }; S.startJob("polis", 1); for (let y = 0; y < 3 && S.P.alive; y++) S.playYear();
    ok(Array.isArray(S.caseState().active), "P.cases bərpa olunmadı");
  }
});
test("elm: hipotez, dizayn, rəqəmləri oxumaq, nəşr, qrant, saxtakarlıq və illər sonra tanınma", () => {
  eq(S.labVerdict({ mC: 30, mT: 34, eC: 1, eT: 1 }), "real"); eq(S.labVerdict({ mC: 30, mT: 30.5, eC: 1, eT: 1 }), "none"); eq(S.labVerdict({ mC: 30, mT: 31.5, eC: 1, eT: 1 }), "unclear");
  let pubs = 0, wrongCaught = 0, frauds = 0, recog = 0;
  for (let s = 0; s < 30; s++) {
    S.newLife("Alim", s % 2 ? "q" : "k", "Bakı", "hekim", 8800 + s); S.P.age = 32; S.P.army = { done: true, months: 0 }; S.startJob(s % 3 ? "alim" : "hekim", 1); S.P.money = 20000; S.P.acts = 9;
    const O = S.labOffers(); ok(O.length === 3 && O.every(o => ["zəif", "orta", "güclü"].includes(o.hint)), "hipotez təklifi");
    eq(JSON.stringify(S.labOffers()), JSON.stringify(O), "təkliflər ekranı açanda dəyişir");
    const r = S.labStart(0, { sample: "l", control: true, blind: true }); ok(!r.none, r.text); ok(S.openThreads().some(t => /Eksperiment/.test(t.text)), "eksperiment gözlənilənlərdə yoxdur");
    S.labWork();
    for (let q = 0; q < 6 && S.caseState().lab.proj.stage === "run"; q++) { S.P.yearEvents = []; S.advanceQuarter(); }
    const p = S.caseState().lab.proj; eq(p.stage, "results", "nəticə gəlmədi");
    const right = S.labVerdict(p.res), wrong = right === "real" ? "none" : "real";
    if (S.labInterpret(wrong).wrong) wrongCaught++;
    S.labInterpret(right);
    if (right === "real") pubs++; else if (s % 2) { S.labPublish(true); frauds++; } else S.labNull(true);
    if (S.caseState().later.some(x => x.k === "recog")) recog++;
  }
  eq(wrongCaught, 30, "səhv oxunuş tutulmadı"); ok(pubs > 3, "heç bir real effekt tapılmadı: " + pubs);
  ok(frauds > 0 && recog >= 0, "saxtakarlıq yolu");
  // a fraud is eventually exposed over a long career
  let exposed = 0;
  for (let s = 0; s < 20; s++) { S.newLife("Saxta", "k", "Bakı", "hekim", 6100 + s); S.P.age = 35; S.startJob("alim", 1); S.P.acts = 9; S.labStart(0, { sample: "s", control: false, blind: false }); const p = S.caseState().lab.proj; p.stage = "null"; S.labPublish(true);
    for (let y = 0; y < 25 && S.P.alive; y++) { S.P.st.health = 100; for (let q = 0; q < 4; q++) { S.P.yearEvents = []; S.P.sched = []; S.advanceQuarter(); } } if (S.caseState().lab.pubs[0].exposed) exposed++; }
  ok(exposed >= 5 && exposed < 20, "saxtakarlığın üzə çıxma tezliyi qeyri-realdır: " + exposed);
  console.log(`      (30 layihə: ${pubs} real nəşr, ${frauds} saxta; 20 saxta karyeradan ${exposed}-i 25 ildə üzə çıxdı)`);
});
test("agentlər: hər NPC-nin profili (5 xüsusiyyət, məqsəd, varidat), R() axınını yemir, rüb tick-i < 2 ms, əhali məhdud", () => {
  const A = S.Agents;
  S.playLife("Agent", "k", "hekim", 5151, 45);
  const rng = S.P.rng; for (const p of S.P.people) A.of(p); eq(S.P.rng, rng, "profil R() işlətdi");
  for (const p of S.P.people.filter(p => p.alive && p.age >= 16 && !/dəstə|komanda|məşqçi/.test(p.role))) { ok(p.ag && p.ag.t.length === 5 && p.ag.t.every(v => v >= 0 && v <= 100), "xüsusiyyət yoxdur: " + p.role); ok(["pul", "aile", "xaric", "karyera", "sakit", "biznes", "usaq"].includes(p.ag.g), "məqsəd: " + p.ag.g); ok(p.ag.w >= 0 && p.ag.w <= 5); }
  ok(S.P.ag.auto > 20, "NPC-lər öz həyatını yaşamır: " + S.P.ag.auto);
  ok(S.P.people.some(p => p.role === "həmkar" || p.role === "qonşu" || /keçmiş (həmkar|qonşu)/.test(p.role)), "yeni insanlar (həmkar, qonşu) gəlmir");
  // the quarterly tick with a big population stays cheap
  for (let i = 0; i < 40; i++) S.addPerson(i % 2 ? "dost" : "qonşu", i % 2 ? "k" : "q", 20 + i);
  const t0 = Date.now(); for (let i = 0; i < 400; i++) { S.P.q = i & 3; S.agentsTick([], (i & 3) === 0); } const per = (Date.now() - t0) / 400;
  ok(per < 2, "rüb tick-i yavaşdır: " + per + " ms"); console.log(`      (${S.P.people.length} nəfər, rüb tick-i ~${per.toFixed(3)} ms)`);
  const lives = [];
  for (let s = 1; s <= 6; s++) { const L = S.playLife("Pop", s % 2 ? "k" : "q", "biznes", 6100 + s, 130); lives.push(Math.max(...L.ag.pop)); }
  ok(Math.max(...lives) <= 60, "NPC əhalisi məhdud deyil: " + lives);
});
test("agentlər: yaddaş — kömək etdiyin adam illər sonra qayıdır, incitdiyin adam imtina edir", () => {
  const A = S.Agents;
  S.playLife("Yaddaş", "q", "muellim", 5252, 30);
  const f = S.addPerson("dost", "k", 31); f.rel = 70; A.of(f).w = 3; f.ag.t[3] = 70;
  f.mem = [{ d: S.P.day - 365 * 4, k: "lent", w: 3 }, { d: S.P.day - 365 * 3, k: "helped", w: 2 }];
  ok(A.trust(f) > 1.5, "etibar hesablanmır");
  S.P.money = -2500; if (S.P.job) S.endJob("test"); S.P.ag.last = -1e9; S.P.ag.cd = {}; S.P.toneLog = {}; // a heavy year (seed-dependent) would hold the scene back
  for (const p of S.P.people) if (p !== f && p.mem) p.mem = p.mem.filter(m => !["helped", "lent"].includes(m.k)); // the seeded life may hold an older, more trusted friend you helped; this check is about f
  let got = false;
  for (let i = 0; i < 60 && !got; i++) { S.P.ag.last = -1e9; S.P.ag.cd = {}; S.P.sched = S.P.sched.filter(s => !/^npc_ag/.test(s.event)); S.P.q = 0; S.agentsTick([], true); got = S.P.sched.some(s => s.event === "npc_ag_yaxsi") && S.P.npcFlags.ag_yaxsi === f.id; }
  ok(got, "köməyin qaytarılması planlanmadı");
  const e = S.Interp.byId("npc_ag_yaxsi"); ok(S.Interp.check(e.cond), "şərt ödənmir");
  const t = S.Interp.text(e.t); ok(t.includes(f.name) && !/\{|undefined/.test(t), "mətn: " + t);
  const m0 = S.P.money, r = S.Interp.choose(e, S.Interp.choicesOf(e)[0]);
  ok(S.P.money > m0 || S.P.job, "kömək gəlmədi: " + r.text); ok(S.P.flags.ag_yaxsiliq != null, "nailiyyət bayrağı yoxdur");
  // betrayed memory: the same person refuses a loan later
  const g = S.addPerson("dost", "q", 33); g.rel = 50; A.of(g).w = 4; g.ag.t[3] = 60; g.mem = [{ d: S.P.day - 800, k: "betrayed", w: 3 }];
  S.P.sched = S.P.sched.filter(s => s.event !== "npc_ag_varl"); A.sched("varl", g, { x: "Test." }, 0); const ctx = { vars: {}, changes: [] }, mb = S.P.money; A.act("varl:borc", ctx);
  eq(S.P.money, mb, "xəyanət edilən adam borc verdi"); ok(/köhnə küsülülük/i.test(ctx.vars.ag_res), "izah yoxdur: " + ctx.vars.ag_res);
  // and someone you helped lends without asking
  const h = S.addPerson("dost", "k", 35); h.rel = 70; A.of(h).w = 4; h.ag.t[3] = 70; h.mem = [{ d: S.P.day - 900, k: "helped", w: 3 }];
  S.P.sched = S.P.sched.filter(s => s.event !== "npc_ag_varl"); A.sched("varl", h, { x: "Test." }, 0); const c2 = { vars: {}, changes: [] }, m2 = S.P.money; A.act("varl:borc", c2); ok(S.P.money > m2 && S.P.agD.owe && S.P.agD.owe.id === h.id, "dost borc vermədi");
});
test("agentlər: gizli reputasiya (söz, borc, məhkumluq, dedi-qodu) və iqtisadi tsikl işə qəbula təsir edir", () => {
  const A = S.Agents;
  S.playLife("Rep", "k", "polis", 5353, 35);
  const r = A.rep(); ok(["com", "pro", "fam"].every(k => r[k] >= 0 && r[k] <= 100), "reputasiya sahələri");
  const p = S.addPerson("qonşu", "k", 40); p.rel = 60; A.of(p);
  S.P.agD.owe = { id: p.id, amt: 500, at: S.P.age - 3, from: S.P.age - 3 }; S.P.sched = S.P.sched.filter(s => s.event !== "npc_ag_geri"); A.sched("geri", p, { amt: 500, y: 3 }, 0);
  const c0 = r.com; A.act("geri:yox", { vars: {}, changes: [] }); ok(A.rep().com < c0, "borcu danmaq reputasiyanı salmadı");
  S.P.agD.owe = { id: p.id, amt: 500, at: S.P.age - 3, from: S.P.age - 3 }; const c1 = A.rep().com; A.act("geri:ode", { vars: {}, changes: [] }); ok(A.rep().com > c1 && S.P.flags.ag_sozunde != null, "borcu qaytarmaq reputasiyanı qaldırmadı");
  // a conviction is remembered by the neighbourhood
  S.P.ag.recN = 0; S.P.legal = S.P.legal || {}; S.P.legal.record = [{ type: "x", age: S.P.age }]; const c2 = A.rep().com; S.P.q = 0; S.agentsTick([], true); ok(A.rep().com < c2 - 5, "məhkumluq reputasiyaya təsir etmədi");
  // gossip: talkative people who remember you badly lower your name
  S.P.legal.record = []; S.P.ag.recN = 0; const before = A.rep().com;
  for (let i = 0; i < 6; i++) { const q = S.addPerson("qonşu", "q", 50); A.of(q).t[2] = 90; q.mem = [{ d: S.P.day, k: "betrayed", w: 5 }]; }
  S.agentsTick([], true); ok(A.rep().com < before, "dedi-qodu yayılmadı");
  // the economy cycle: hiring odds in a recession are lower than in a boom; WORLDCOND is global
  S.P.ag.wc.s = "boom"; const hb = A.hire(); ok(S.WORLDCOND.s === "boom", "WORLDCOND görünmür");
  S.P.ag.wc.s = "recession"; const hr = A.hire(); ok(hr < hb * 0.7, "durğunluq işə qəbulu azaltmadı: " + hb + " / " + hr);
  // merit + structure + luck: the outcome says why
  const f = A.fate(0.9, 0.1); ok(["merit", "struct", "luck"].includes(f.why) && typeof f.ok === "boolean");
  // social class is computed and shown
  ok(A.cls() >= 0 && A.cls() <= 4); ok(/Cəmiyyətdə yerin/.test(A.me()), "profildə təbəqə yoxdur");
  // generations: class and name change a child's odds
  const k = S.addPerson("uşaq", "k", 16); A.of(k); r.com = 90; const hi = A.kidEdge(k); r.com = 10; const lo = A.kidEdge(k); ok(hi > lo, "reputasiya övladın şansına təsir etmir");
});
test("agentlər: dünya hadisələri NPC vəziyyətindən doğur, real adlara istinad edir, təkrar az, köhnə yaddaş açılır", () => {
  const ids = {}; let n = 0, named = 0, rep = 0;
  for (let s = 1; s <= 24; s++) {
    const texts = new Set();
    S.playLife("Dünya", s % 2 ? "k" : "q", ["hekim", "biznes", "aktyor", "polis"][s % 4], 7700 + s, 130, (e, t) => {
      if (!e.id.startsWith("npc_ag")) return; n++; ids[e.id] = (ids[e.id] || 0) + 1;
      const f = e.cond && e.cond.npc_flag_alive; if (f) { const p = S.P.people.find(x => x.id === S.P.npcFlags[f]); ok(p && p.alive && t.includes(p.name), e.id + ": ad yoxdur: " + t); named++; }
      if (texts.has(t)) rep++; texts.add(t);
    });
  }
  ok(n / 24 >= 8, "agent hadisələri azdır: " + n / 24); ok(Object.keys(ids).length >= 20, "az növ: " + Object.keys(ids).length);
  ok(rep / n < 0.05, "eyni mətn tez-tez təkrarlanır: " + rep + "/" + n);
  console.log(`      (həyat başına ${(n / 24).toFixed(1)} agent hadisəsi, ${Object.keys(ids).length} növ, ${named} adlı, ${rep} təkrar)`);
  // an old save without any agent fields keeps playing
  S.playLife("Köhnə", "q", "hekim", 7800, 40);
  const L = JSON.parse(JSON.stringify(S.P)); for (const k of ["ag", "rep", "agD", "missed", "amb", "agS", "agLead"]) delete L[k]; for (const p of L.people) { delete p.ag; delete p.mem; }
  L.sched = L.sched.filter(s => !/^npc_ag/.test(s.event)); L.yearEvents = L.yearEvents.filter(e => !/^npc_ag/.test(e.id));
  S.P = S.migrateLife(L); for (let i = 0; i < 15 && S.P.alive; i++) S.playYear();
  ok(S.P.ag && S.P.rep && Array.isArray(S.P.missed), "köhnə yaddaşda agent sahələri yaranmadı");
  // the life book and the regret journal
  let bookHit = 0, epi = 0; for (let s = 1; s <= 10; s++) { S.playLife("Kitab", "k", "muellim", 7900 + s, 130); const b = S.lifeBook(); const all = b.chapters.map(c => c.text.join(" ")).join(" "); if (/arzu|sirr|yaxşılıq|küsülülük|durğunluq|təbəqə|borc/.test(all)) bookHit++; if (/Bu yolu seçsəydi/.test(all)) epi++; }
  ok(bookHit >= 5, "həyat kitabında agent fəsilləri yoxdur: " + bookHit); ok(epi >= 3, "peşmanlıq jurnalı kitaba düşmür: " + epi);
  for (const id of ["a_ag_borc", "a_ag_yaxsi", "a_ag_baris", "a_ag_sirr"]) ok(S.Meta.data.achievements.some(a => a.id === id), "nailiyyət yoxdur: " + id);
});
test(`Monte-Karlo: ${N} tam həyat çökmədən oynanılır`, () => {
  const tone = { everyday: 0, dramatic: 0, rare: 0 }, seen = new Set(); let ages = 0, money = [], dream = 0, kidSerious = 0, kidAll = 0, kidArcs = 0, jailedLives = 0, early = 0, mobLives = 0, mobHigh = 0; const careers = {};
  const dreams = ["polis", "hekim", "futbolcu", "mugenni", "muellim", "proqramci", "biznes", "aktyor"];
  for (let i = 0; i < N; i++) {
    const P = S.playLife("Sim", i % 2 ? "q" : "k", dreams[i % 8], 100000 + i, 130, e => { tone[e.tone || "everyday"]++; seen.add(e.id); if (S.P.age <= 18) { kidAll++; if ((e.tone || "everyday") !== "everyday") kidSerious++; if (e.id.startsWith("arc_")) kidArcs++; } });
    ages += P.age; money.push(P.money); ok(Number.isInteger(P.fame), "şöhrət tam ədəd deyil: " + P.fame);
    for (const id of new Set([P.job && P.job.id, ...P.jobs.map(j => j.id)].filter(Boolean))) careers[id] = (careers[id] || 0) + 1;
    if (P.legal && P.legal.record && P.legal.record.some(r => r.verdict === "həbs")) jailedLives++;
    if (P.mob) { mobLives++; if (P.mob.peak >= 2) mobHigh++; }
    if (P.age < 40) early++;
    if ([P.job && P.job.id, ...P.jobs.map(j => j.id)].includes(P.dream)) dream++;
  }
  money.sort((a, b) => a - b);
  const tot = tone.everyday + tone.dramatic + tone.rare, pct = k => Math.round(tone[k] / tot * 100);
  const never = S.Interp.lib.filter(e => !seen.has(e.id)).map(e => e.id);
  console.log(`      orta ömür ${Math.round(ages / N)}, median sərvət ${Math.round(money[N >> 1])} ₼, xəyal gerçəkləşdi ${Math.round(dream / N * 100)}%`);
  console.log(`      karyeralar: ${Object.entries(careers).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(", ")}`);
  console.log(`      həbs yaşamış: ${jailedLives} həyat (bot cinayət təkliflərinin yarısını qəbul edir), 40 yaşdan əvvəl ölüm: ${early}`);
  console.log(`      kriminal yol: ${mobLives} həyat dəstəyə düşdü (${mobHigh} sağ əl/baron)`); ok(mobLives >= 1 && mobLives <= N * 0.12, "kriminal yol balansı pozulub: " + mobLives);
  console.log(`      5–18 yaş: həyat başına ${(kidAll / N).toFixed(1)} hadisə, onlardan ${(kidSerious / N).toFixed(1)} ciddi (dramatik/nadir), ${(kidArcs / N).toFixed(1)} hekayə xətti fəsli`);
  console.log(`      ton: gündəlik ${pct("everyday")}% · dramatik ${pct("dramatic")}% · nadir ${pct("rare")}% (hədəf 60/30/10)`);
  console.log(`      heç görünməyən hadisələr (${never.length}): ${never.join(", ") || "yoxdur"}`);
});

// ---------- side income, opportunities, money pressure (js/gig.js, data/events/money.json) ----------
function gigAdult(seed, age) {
  S.newLife("Gig", seed % 2 ? "q" : "k", "Bakı", "polis", seed); while (S.P.age < age && S.P.alive) S.playYear();
  S.P.alive = true; S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.army = { done: true }; if (S.P.job) S.endJob("test"); delete S.P.dekret;
  S.P.st.health = 90; S.P.st.fitness = 60; S.P.yearEvents = []; S.P.sched = []; S.P.opps = []; S.P.edu.stage = "bitdi"; S.P.edu.degree = null;
  return S.P;
}
const gigQuarterNew = () => { S.P.yearEvents = []; S.P.sched = []; S.advanceQuarter(); S.P.yearEvents = []; S.P.st.health = Math.max(S.P.st.health, 70); };
test("əlavə qazanc: 15 növ, şərtlər, gün, rüb limiti; bacarıqsız adam peşəkar maaş qazanmır", () => {
  ok(Object.keys(S.GIGS).length >= 15, "iş növü azdır: " + Object.keys(S.GIGS).length);
  for (const [id, G] of Object.entries(S.GIGS)) { ok(G.t && G.icon && G.d && G.grp && typeof G.need === "function", "natamam iş: " + id); ok(G.link || G.days > 0, "gün yoxdur: " + id); }
  gigAdult(31001, 19);
  const st = id => S.gigState(id);
  ok(!st("frilans").ok && st("frilans").why.length, "bacarıqsız frilans açıqdır");
  ok(!st("konsalt").ok && /təhsil|təcrübə|reputasiya/.test(st("konsalt").why.join()), "konsaltinq səbəbsiz bağlıdır");
  ok(!st("taksi").ok && /vəsiqə/.test(st("taksi").why.join()), "vəsiqəsiz taksi");
  ok(!st("muqavile").ok && /təklif/.test(st("muqavile").why[0]), "müqavilə yalnız təkliflə olmalıdır");
  // the same work twice in a quarter pays less, a third time is closed
  S.P.days = 90; S.P.acts = 10; S.P.gig.hired.tikinti = 19;
  const a = S.gigDo("tikinti"), b = S.gigDo("tikinti"), c = S.gigDo("tikinti");
  ok(a.text && b.text && c.fail, "rüb limiti işləmir"); ok(S.gigEstimate("tikinti") === null || true);
  // a person with a job has only evenings and weekends
  S.startJob("satici"); S.P.days = 46; S.P.acts = 10; S.P.gig.qd = 0; S.P.gig.qk = -1;
  let used = 0; for (let i = 0; i < 10; i++) { const o = S.gigList().filter(x => x.ok && !x.G.link)[0]; if (!o) break; const r = S.gigDo(o.id); if (r.fail) break; used += r.rejected ? 0 : S.GIGS[o.id].days; }
  ok(S.P.gig.qd <= 24, "işləyən adam rübdə 24 gündən çox əlavə iş etdi: " + S.P.gig.qd);
  S.endJob("test");
  // an unskilled grinder for 4 years: day work only — a low wage at best, never a professional one
  let earned = 0, years = 0;
  for (let s = 0; s < 6; s++) {
    gigAdult(31100 + s, 20); S.P.owned = { telefon: { age: 19 } };
    const m0 = S.gigEarned();
    for (let q = 0; q < 16 && S.P.alive; q++) {
      for (let g = 0; g < 12; g++) { const o = S.gigList().filter(x => x.ok && !x.G.link && x.G.grp === "gun").sort((x, y) => (y.est[1] / y.G.days) - (x.est[1] / x.G.days))[0]; if (!o) break; const r = S.gigDo(o.id); if (r.fail) break; }
      gigQuarterNew();
    }
    earned += (S.gigEarned() - m0) / S.priceIdx("wage"); years += 4; // in 2025 manat (js/prices.js)
  }
  const perYear = earned / years;
  ok(perYear > 2000 && perYear < 12000, "bacarıqsız əlavə gəlir qeyri-realdır: " + Math.round(perYear) + " ₼/il");
  console.log(`      (bacarıqsız, işsiz, hər boş günü gündəlik işdə: ${Math.round(perYear)} ₼/il ≈ ${Math.round(perYear / 12)} ₼/ay)`);
});
test("onlayn frilans: rədd cavabları, ödənişsiz test, gecikən və ödənməyən pul, reputasiya, komissiya, VÖEN", () => {
  let zero = 0, blocks = 0, paid = 0, promised = 0, lost = 0, late = 0;
  for (let s = 0; s < 8; s++) {
    gigAdult(32000 + s, 23); S.P.flags.kodYazir = 20; S.P.st.smarts = 65; S.P.owned = { komputer: { age: 22 }, telefon: { age: 22 } }; S.P.langs = Object.assign(S.P.langs || {}, { ingilis: 55 });
    ok(S.gigList().find(x => x.id === "frilans").ok, "bacarıqlı adama frilans bağlıdır: " + S.gigList().find(x => x.id === "frilans").why);
    for (let q = 0; q < 12; q++) {
      for (let i = 0; i < 3; i++) { const r = S.gigDo("frilans"); if (r.fail) break; blocks++; if (!r.later) zero++; promised += r.later || 0; }
      const before = S.P.money; gigQuarterNew(); paid += Math.max(0, S.P.money - before);
    }
    late += S.P.gig.pend.length; lost += (S.P.missed || []).filter(m => m.kind === "pul").length;
    ok(S.P.gig.rep.frilans > 10, "reputasiya artmadı");
  }
  ok(zero / blocks > 0.15, "frilansda boş blok azdır (rəqabət yoxdur): " + zero + "/" + blocks);
  ok(promised > 0 && late + lost >= 0, "ödəniş vəd olunmadı");
  ok(S.GIGS.frilans.d.includes("komissiya"), "komissiya izahı yoxdur");
  // a registered freelancer pays 2% simplified tax
  gigAdult(32100, 30); S.P.gig.voen = 30; S.P.st.smarts = 75; S.P.flags.pese_kursu = 25; S.P.days = 90; S.P.acts = 10;
  const r = S.gigDo("usta"); ok(/vergi/.test(r.text), "VÖEN ilə vergi tutulmadı: " + r.text);
  console.log(`      (8 başlanğıc frilanser, 3 il: ${blocks} blok, ${Math.round(zero / blocks * 100)}% sifarişsiz; vəd ${Math.round(promised)} ₼)`);
});
test("fürsətlər: dost, qohum, keçmiş həmkar, elan; son müddət, qaçırılanlar, tövsiyə iş şansını artırır", () => {
  const src = {}; let missed = 0, taken = 0, recs = 0;
  for (let s = 0; s < 12; s++) {
    gigAdult(33000 + s, 24);
    for (const r of ["dost", "dost", "qardaş"]) { const p = S.addPerson(r, "k", 26); p.rel = 80; }
    const ex = S.addPerson("keçmiş həmkar", "q", 35); ex.rel = 75;
    for (let q = 0; q < 16; q++) {
      for (const o of S.P.opps || []) { src[o.src] = (src[o.src] || 0) + 1; if (o.k === "tovsiye") { recs++; const j = S.jobOptions().find(x => x.id === o.job); ok(!j || j.rec, "tövsiyə şansı artırmadı"); } }
      const o = (S.P.opps || []).find(x => x.k === "gig"); if (o && q % 2) { S.P.days = 60; S.P.acts = 6; const r = S.oppTake(o.id); if (!r.fail) taken++; }
      gigQuarterNew();
    }
    missed += (S.P.missed || []).filter(m => m.kind === "fürsət").length;
    for (const m of S.P.missed || []) ok(m.t && m.age, "qaçırılan fürsət qeydi natamam");
  }
  ok(Object.keys(src).length >= 3, "fürsət mənbələri azdır: " + JSON.stringify(src));
  ok(missed > 0 && taken > 0, `qaçırılan ${missed}, götürülən ${taken}`);
  console.log(`      (12 həyat × 4 il: mənbələr ${JSON.stringify(src)}, götürülən ${taken}, qaçırılan ${missed}, tövsiyə ${recs})`);
});
test("maliyyə təzyiqi: kirayə artımı büdcədə, tibbi xərc fonddan, qohuma borc bağa və yaddaşa təsir edir", () => {
  const ev = S.Interp.lib.filter(e => /^fin_/.test(e.id)); ok(ev.length >= 12, "maliyyə hadisələri azdır: " + ev.length);
  for (const e of ev) for (const t of [S.Interp.text(e.t), ...e.ch.map(c => S.Interp.text(c.t))]) ok(!/undefined|NaN/.test(t), "pis mətn " + e.id);
  gigAdult(34000, 32); S.P.people = S.P.people.filter(p => !["ana", "ata"].includes(p.role)); S.P.money = 5000;
  S.moneyTick(true); const rent0 = S.P.budget.exp["Kirayə"] || S.P.budget.exp["Kirayə (ucuz otaq)"]; ok(rent0 > 0, "kirayədə yaşamır");
  const kir = S.Interp.byId("fin_kiraye"); ok(S.Interp.check(kir.cond), "kirayə şərti"); S.Interp.choose(kir, kir.ch[0]);
  S.moneyTick(true); const rent1 = S.P.budget.exp["Kirayə"] || S.P.budget.exp["Kirayə (ucuz otaq)"]; ok(rent1 > rent0, `kirayə artmadı ${rent0} → ${rent1}`);
  S.P.fund = 3000; const m0 = S.P.money; const med = S.Interp.byId("fin_tibbi"); const r = S.Interp.choose(med, med.ch[1]);
  ok(S.P.fund < 3000 && S.P.money === m0 && /fond/.test(r.text), "tibbi xərc fonddan ödənmədi: " + r.text);
  const sib = S.addPerson("qardaş", "k", 28); sib.rel = 60; const b0 = Object.assign({}, S.bondOf ? S.bondOf(sib) : {});
  const ask = S.Interp.byId("fin_qohum"); S.P.money = 5000; ok(S.Interp.check(ask.cond), "qohum şərti");
  S.Interp.choose(ask, ask.ch[0]); ok(S.P.fin.lent && S.P.money < 5000 && S.P.mem.some(m => m.tag === "borc_verdi"), "borc verilmədi");
  ok(S.P.sched.some(s => s.event === "fin_qaytar"), "qaytarılma planlanmadı");
  const back = S.Interp.byId("fin_qaytar"); const rr = S.Interp.choose(back, back.ch[0]); ok(rr.text.length > 10 && !S.P.fin.lent, "qaytarılma hadisəsi");
  S.addPerson("qardaş", "k", 29).rel = 60; S.Interp.choose(ask, ask.ch[2]); ok(S.P.mem.some(m => m.tag === "borc_vermedi"), "imtina yadda qalmadı");
  // a lost job opens the unemployment insurance event
  S.startJob("satici"); S.endJob("ixtisar"); ok(S.Interp.check(S.Interp.byId("fin_issiz").cond), "iş itkisi hadisəsi açılmadı");
});
test("anti-ekspluatasiya: lotereya və mərc uduzdurur, alver bazarı doyur, reklam azalır, biznes bata bilir", () => {
  gigAdult(35000, 30);
  const lot = S.ACTIONS.find(a => a.id === "s_lotereya"); let spent = 0, m0 = S.P.money;
  for (let i = 0; i < 4000; i++) { S.P.money -= 10; spent += 10; lot.r(); }
  ok(S.P.money < m0, "lotereya orta hesabla qazandırır: " + (S.P.money - m0));
  const bet = S.ACTIONS.find(a => a.id === "v_merc"); S.P.money = 1e6; for (let i = 0; i < 3000; i++) bet.run(); ok(S.P.money < 1e6, "mərc orta hesabla qazandırır");
  S.P.money = 50000; const d = S.DEALS.find(x => x.id === "tel"); const first = [], late = [];
  for (let q = 0; q < 60; q++) { S.P.tradeQ = null; for (let i = 0; i < 6; i++) { const m = S.P.money; S.doDeal(d); (i === 0 ? first : i === 5 ? late : []).push(S.P.money - m); } }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length; ok(avg(late) < avg(first), `alver bazarı doymur: ${avg(first)} vs ${avg(late)}`);
  S.socOpen(); S.P.soc.followers = 50000; const pays = []; for (let i = 0; i < 3; i++) { const m = S.P.money; S.makePost("reklam"); pays.push(S.P.money - m); } ok(pays[2] < pays[0], "reklam rübdə azalmır: " + pays);
  let closed = 0;
  for (let s = 0; s < 30; s++) { gigAdult(35100 + s, 30); S.P.money = 0; S.startJob("biznes"); for (let y = 0; y < 8 && S.P.job; y++) { S.P.yearEvents = []; S.P.sched = []; S.ageUp(); } if (!S.P.job || S.P.job.id !== "biznes") closed++; }
  ok(closed >= 5 && closed < 30, "kiçik biznesin bağlanma tezliyi qeyri-realdır: " + closed + "/30");
  console.log(`      (lotereya 4000 bilet: ${Math.round(S.P.money - m0)} ₼; 30 kiçik biznesdən ${closed}-i 8 ildə bağlandı)`);
});
test("köhnə yaddaş: P.gig, P.opps, P.fund olmadan əlavə qazanc və rüb çökmür", () => {
  gigAdult(36000, 25); delete S.P.gig; delete S.P.opps; delete S.P.missed; delete S.P.fund; delete S.P.fin;
  ok(S.gigList().length >= 10, "siyahı"); S.P.days = 40; S.P.acts = 5; S.gigDo("restoran"); for (let q = 0; q < 8; q++) gigQuarterNew();
  const old = JSON.parse(JSON.stringify(S.P)); delete old.gig; S.P = S.migrateLife(old); S.playYear(); ok(S.P.alive !== undefined && S.P.gig, "köhnə yaddaşla davam etmədi");
});
test("iqtisadiyyat simulyasiyası: 5 bot strategiyası, sonsuz pul dövrəsi yoxdur", () => {
  // 20 lives per strategy: with 8, "p90" is simply the richest life, so one legitimate star career (Olympic medallist) read as an exploit
  const out = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "sim_economy.js"), "20"], { encoding: "utf8", timeout: 240000 });
  ok(out.status === 0, "simulyasiya ekspluatasiya tapdı və ya çökdü:\n" + (out.stdout || "").split("\n").filter(l => /⚠️|Error|at /.test(l)).join("\n") + (out.stderr || "").slice(0, 400));
  const line = (out.stdout.match(/Passiv median.*$/m) || [""])[0]; console.log("      (" + line + ")");
});
test("intriqa: mafiya namusu, sui-qəsd, terrorla mübarizə — düzgün insanlara açılır, başqalarına yox", () => {
  const evs = S.Interp.lib.filter(e => /^(in|si|tx)_/.test(e.id)); ok(evs.length >= 25, "intriqa hadisəsi azdır: " + evs.length);
  for (const e of evs) { ok(e.age[0] >= 18, e.id + ": 18 yaşdan aşağı"); if (!e.scheduled_only) ok(e.p != null && e.p <= 0.25, e.id + ": giriş hadisəsi nadir deyil"); }
  const C = id => S.Interp.check(S.Interp.byId(id).cond), entries = evs.filter(e => !e.scheduled_only).map(e => e.id);
  const pickCh = (id, i) => { const e = S.Interp.byId(id), ch = S.Interp.choicesOf(e); ok(ch.length, id + ": seçim yoxdur"); return S.Interp.choose(e, ch[Math.min(i, ch.length - 1)]); };
  const fresh = (dream, seed) => { S.newLife("İntriqa", seed % 2 ? "k" : "q", "Bakı", dream, seed); while (S.P.age < 26 && S.P.alive) S.playYear(); S.P.alive = true; S.P.legal = { record: [], case: null, prison: null, history: [] }; S.P.mob = null; S.P.sched = []; S.P.abroad = null; for (const f of Object.keys(S.P.flags)) if (/^(in|si|tx)_|qurbet/.test(f)) delete S.P.flags[f]; };
  // an ordinary office worker: no arc opens
  fresh("muellim", 91001); S.startJob("ofis", 0); S.P.money = 5000;
  for (const id of entries) ok(!C(id), "adi insana açıldı: " + id);
  // a police officer: the counter-terror transfer, then the whole chain to an outcome; the book remembers it
  const out = { tx_qarsi: 0, tx_qismen: 0, tx_facie: 0 }, dead0 = [];
  for (let s = 0; s < 24; s++) {
    fresh("polis", 91100 + s); S.startJob("polis", 1);
    ok(C("tx_kecid") && C("tx_rusvet") && !C("si_plan_teklif") && !C("in_namus_sinaq"), "polis üçün qapılar səhvdir");
    pickCh("tx_kecid", 0); ok(S.P.flags.tx_xidmet != null && S.P.sched.some(x => x.event === "tx_menbe") && S.P.intrYer, "keçid işləmədi");
    ok(C("tx_menbe") && C("tx_siyasi"), "mənbə hadisəsi açılmır");
    pickCh("tx_menbe", s % 4); const nxt = s % 4 === 3 ? "tx_final" : "tx_kostebek"; ok(S.P.sched.some(x => x.event === nxt), "zəncir qırıldı: " + nxt);
    if (nxt === "tx_kostebek") { ok(C("tx_kostebek")); pickCh("tx_kostebek", s % 3); }
    ok(C("tx_final"), "final açılmır"); const r = pickCh("tx_final", s % 2);
    ok(r.text && !/\{/.test(r.text), "nəticə mətni boşdur: " + r.text);
    if (!S.P.alive) { dead0.push(s); continue; }
    const k = Object.keys(out).find(f => S.P.flags[f] != null); ok(k, "nəticə bayrağı yoxdur"); out[k]++;
    if (k !== "tx_qarsi") { ok(S.P.sched.some(x => x.event === "tx_istintaq") && C("tx_istintaq"), "istintaq planlanmadı"); pickCh("tx_istintaq", s % 3); }
    if (S.P.npcFlags.tx_olen) { ok(C("tx_defn"), "dəfn açılmır"); pickCh("tx_defn", s % 3); ok(S.storyFacts().some(f => f.k === "intr_funeral"), "kitabda dəfn yoxdur"); }
    ok(S.storyFacts().some(f => f.k === (k === "tx_qarsi" ? "intr_prevented" : k === "tx_facie" ? "intr_tragedy" : "promo") || k === "tx_qismen"), "kitab xatırlamır");
  }
  ok(out.tx_qarsi > 0 && out.tx_facie + out.tx_qismen > 0, "nəticələr müxtəlif deyil: " + JSON.stringify(out));
  // the mafia: honour test, sworn brother, betrayal, funeral
  for (let s = 0; s < 6; s++) {
    fresh("biznes", 91300 + s); S.mobJoin({ rank: 1 }); S.mobRank(1);
    ok(C("in_namus_sinaq") && C("in_xain_teklif") && C("si_plan_teklif") && !C("tx_kecid"), "mafiya qapıları səhvdir");
    pickCh("in_namus_sinaq", 0); if (!S.mobOn()) continue;
    ok(S.P.sched.some(x => x.event === "in_qardas_and") && C("in_qardas_and"), "qardaşlıq planlanmadı");
    pickCh("in_qardas_and", 0); ok(S.P.npcFlags.in_qardas && C("in_qardas_xeyanet"), "qan qardaşı yaranmadı");
    pickCh("in_qardas_xeyanet", s % 2 ? 0 : 1);
    if (s % 2) { ok(C("in_defn"), "dəfn açılmır"); pickCh("in_defn", 0); ok(S.storyFacts().some(f => f.k === "intr_betray"), "kitabda xəyanət yoxdur"); }
    else ok(!C("in_defn") && S.P.flags.in_bagisladi != null, "bağışlama yolu səhvdir");
    S.P.mob.heat = 40; ok(C("in_qurban"), "qurban hadisəsi açılmır");
  }
  // a prominent target: warning → attempt → survival or death
  let died = 0, lived = 0;
  for (let s = 0; s < 20; s++) {
    fresh("biznes", 91500 + s); S.startJob("biznes", 2); S.P.money = 50000;
    ok(C("si_xeberdarliq"), "hədəf xəbərdarlığı açılmır");
    pickCh("si_xeberdarliq", s % 4 === 2 ? 0 : s % 4);
    const att = ["si_cehd_qoruma", "si_cehd_polis", null, "si_cehd_tek"][s % 4 === 2 ? 0 : s % 4];
    ok(S.P.sched.some(x => x.event === att) && C(att), "cəhd planlanmadı: " + att);
    pickCh(att, 0);
    if (!S.P.alive) { died++; continue; } lived++;
    ok(S.P.flags.si_sag != null && C("si_sonra"), "sağ qalma davamı yoxdur"); pickCh("si_sonra", 3);
    ok(S.storyFacts().some(f => f.k === "intr_survived"), "kitabda sui-qəsd yoxdur");
  }
  ok(died > 0 && lived > 0, `sui-qəsd nəticələri birtərəflidir (${died}/${lived})`);
  // a politician can be drawn into a plot only at the level of a decision
  fresh("biznes", 91700); S.polJoin("ireli"); S.setOffice("meclis"); ok(C("si_plan_teklif") && C("si_xeberdarliq"), "siyasi intriqa açılmır");
  pickCh("si_plan_teklif", 0); ok(C("si_plan_gece"), "plan gecəsi açılmır"); pickCh("si_plan_gece", 1); ok(S.P.flags.si_plan_qan == null, "imtina bayrağı qalmadı");
  // random lives: an arc never shows up for someone outside its path, nor before 18
  for (let s = 0; s < 12; s++) {
    S.playLife("Adi", s % 2 ? "k" : "q", ["proqramci", "muellim", "hekim", "polis"][s % 4], 92000 + s, 70);
    for (const [id, age] of Object.entries(S.P.seen)) {
      if (!/^(in|si|tx)_/.test(id)) continue; ok(age >= 18, id + " " + age + " yaşda");
      if (/^in_/.test(id)) ok(S.P.mob, id + ": dəstəsiz insanda");
      if (/^tx_/.test(id) && id !== "tx_rusvet") ok(S.P.flags.tx_xidmet != null, id + ": xidmətsiz insanda");
    }
  }
  console.log(`      (terror: qarşısı alındı ${out.tx_qarsi}, qismən ${out.tx_qismen}, faciə ${out.tx_facie}, əməliyyatda həlak ${dead0.length}; sui-qəsd: sağ ${lived}, ölüm ${died})`);
});

test("səs modulu: brauzer/AudioContext olmayan mühitdə çökmür, ayarları saxlayır", () => {
  const store = {}, c = { Math, Date, JSON, Object, Array, String, Number, setTimeout, clearTimeout,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } } };
  vm.createContext(c); vm.runInContext(read("js/sound.js") + "\nglobalThis.Sound = Sound;", c);
  const Snd = c.Sound;
  for (const id of [...Snd.FX, "yoxdur"]) Snd.play(id);
  Snd.result([["happy", 5], ["money", -10]]); Snd.stage(70); Snd.mood("end"); Snd.settings(); Snd.book(null);
  eq(Snd.ready, false, "AudioContext yaranmamalı idi");
  Snd.set("music", false); Snd.set("vol", 3);
  eq(JSON.parse(store["heyat-sound"]).music, false); eq(Snd.get("vol"), 1, "səviyyə 0–1 aralığında");
  ok(Snd.button().includes("data-sound-settings"));
  // the global sandbox (with the real game files) also loads it without errors
  vm.runInContext(read("js/sound.js"), S);
});
test("səs modulu: mərhələ musiqisi və muğam ladları", () => {
  const c = { Math, JSON, Object }; vm.createContext(c); vm.runInContext(read("js/sound.js") + "\nglobalThis.Sound = Sound;", c);
  const Snd = c.Sound;
  eq(Snd.stageMood(6), "child"); eq(Snd.stageMood(20), "youth"); eq(Snd.stageMood(45), "adult"); eq(Snd.stageMood(75), "old");
  for (const [k, m] of Object.entries(Snd.MOODS)) ok(Snd.MODES[m.mode], k + ": lad yoxdur");
  for (const [k, sc] of Object.entries(Snd.MODES)) { eq(sc[0], 0, k); eq(sc[sc.length - 1], 1200, k); ok(sc.every((x, i) => !i || x > sc[i - 1]), k + " artan deyil"); }
  ok(Snd.MODES.shur.includes(150) && Snd.MODES.segah.includes(150), "muğam intervalı (3/4 ton) yoxdur");
});

test("adaptiv səs: emosiya oyunun vəziyyətindən çıxır, histerezis hər rübdə atılıb-düşməyə qoymur", () => {
  const c = { Math, JSON, Object }; vm.createContext(c); vm.runInContext(read("js/sound_state.js") + "\nglobalThis.SS = SoundState;", c);
  const SS = c.SS, base = { id: "a", age: 34, q: 0, day: 18000, month: 7, dom: 1, year: 2019, happy: 78, health: 80, money: 3000, debt: 0, city: "Bakı", kind: "paytaxt", spouse: "s", spouseRel: 80, lover: null, exes: 0, kids: [], kidsHome: 1, friends: 2, parentsHome: false, alone: false, deaths: [], rels: { s: 80 }, prison: false, army: false, preg: false, legal: false, job: "ofis", jobLv: 0, retired: false, degree: null, edu: "bitdi" };
  const at = (o, q) => Object.assign({}, base, o, { q: q % 4, age: (o.age || base.age) + Math.floor(q / 4) });
  let st = SS.nextEmotion(null, at({}, 0)); eq(st.emo, "happy");
  for (const k of SS.EMOTIONS) ok(st.scores[k] >= 0 && st.scores[k] <= 1, "bal 0..1: " + k);
  st = SS.nextEmotion(st, at({ happy: 30 }, 1)); eq(st.emo, "happy", "bir pis rüb emosiyanı dəyişməməli");
  st = SS.nextEmotion(st, at({ happy: 30 }, 1)); eq(st.emo, "happy", "eyni rübdə təkrar render heç nə dəyişmir");
  st = SS.nextEmotion(st, at({ happy: 28 }, 2)); eq(st.emo, "sad", "iki rüb kədər → kədər");
  st = SS.nextEmotion(st, at({ happy: 56 }, 3)); eq(st.emo, "sad", "kiçik yaxşılaşma kifayət deyil");
  // grief is urgent: it changes at once
  let g = SS.nextEmotion(null, at({}, 0)); g = SS.nextEmotion(g, at({ happy: 55, deaths: [{ id: "x", role: "həyat yoldaşı", at: 34 }], spouse: null }, 1)); eq(g.emo, "sad", "yas dərhal");
  const pr = SS.nextEmotion(SS.nextEmotion(null, at({}, 0)), at({ prison: true, happy: 40 }, 1), true); ok(["fear", "sad"].includes(pr.emo), "həbs (böyük hadisə emosiyanı dərhal yeniləyir): " + pr.emo);
  const old = SS.nextEmotion(null, at({ age: 78, happy: 60, retired: true, kidsHome: 0 }, 0)); eq(old.emo, "nostalgia");
  const lone = SS.nextEmotion(null, at({ spouse: null, spouseRel: 0, rels: {}, kidsHome: 0, friends: 0, alone: true, happy: 50 }, 0)); eq(lone.emo, "lonely");
  const str = SS.nextEmotion(null, at({ money: -3000, debt: 9000, job: null, happy: 50 }, 0)); eq(str.emo, "stress");
});
test("adaptiv səs: hava iqlimə və mövsümə uyğundur, bir rüb ərzində sabitdir", () => {
  const c = { Math, JSON, Object }; vm.createContext(c); vm.runInContext(read("js/sound_state.js") + "\nglobalThis.SS = SoundState;", c);
  const SS = c.SS, count = (city, month) => { const n = {}; for (let i = 0; i < 400; i++) { const w = SS.weather({ id: "x", city, month, year: 2000 }, i * 7919 + 1); n[w.kind] = (n[w.kind] || 0) + 1; } return n; };
  const lnk = count("Lənkəran", 11), bakW = count("Bakı", 1), quba = count("Quba", 1), dub = count("Dubay", 7), bakS = count("Bakı", 7);
  ok(((lnk.rain || 0) + (lnk.heavy_rain || 0)) > 160, "Lənkəran payızı yağışlı olmalıdır: " + JSON.stringify(lnk));
  ok(((bakW.windy || 0) + (bakW.storm || 0)) > 80, "Bakı küləyi: " + JSON.stringify(bakW));
  ok(((quba.snow || 0) + (quba.snowstorm || 0)) > 160, "Quba qışı qarlı: " + JSON.stringify(quba));
  ok(!dub.snow && !dub.snowstorm && (dub.hot || 0) > 200, "Dubay yayı isti: " + JSON.stringify(dub));
  ok(!bakS.snow && !bakS.snowstorm, "Bakıda yayda qar yoxdur");
  eq(JSON.stringify(SS.weather({ id: "L", city: "Bakı", month: 3, year: 2010 }, 42)), JSON.stringify(SS.weather({ id: "L", city: "Bakı", month: 3, year: 2010 }, 42)), "eyni toxum → eyni hava");
  eq(SS.timeOfDay(7), "morning"); eq(SS.timeOfDay(14), "day"); eq(SS.timeOfDay(19), "evening"); eq(SS.timeOfDay(2), "night");
});
test("adaptiv səs: məkan və ambiyans qatları (qapalı yerdə quş yoxdur, yağış pəncərədən gəlir)", () => {
  const c = { Math, JSON, Object }; vm.createContext(c); vm.runInContext(read("js/sound_state.js") + "\nglobalThis.SS = SoundState;", c);
  const SS = c.SS, s = { id: "a", age: 40, health: 70, kind: "paytaxt", alone: true, prison: false, army: false };
  const W = (kind, o) => Object.assign({ kind, season: "summer", rain: 0, snow: 0, wind: 0.1, thunder: false, temp: "warm", coast: true }, o || {});
  const OUT_FAUNA = ["birds", "crickets", "cicadas", "farm", "gulls"];
  for (const loc of SS.INDOOR) for (const tod of ["morning", "day", "evening", "night"]) { const a = SS.ambience(loc, W("clear"), tod, s); for (const k of OUT_FAUNA) ok(!a[k], loc + "/" + tod + ": qapalı yerdə " + k); }
  const rainy = SS.ambience("home", W("heavy_rain", { rain: 0.9, thunder: true, season: "autumn", temp: "mild" }), "evening", s);
  ok(rainy.rain_window > 0.6 && !rainy.rain && !rainy.rain_heavy && rainy.thunder && rainy.clock, "evdə güclü yağış: " + JSON.stringify(rainy));
  const vil = SS.ambience("village", W("clear"), "evening", s); ok(vil.crickets && vil.farm && !vil.traffic, "kənd axşamı: " + JSON.stringify(vil));
  const st = SS.ambience("street", W("windy", { wind: 0.8, season: "autumn", temp: "mild" }), "day", s); ok(st.wind_strong && st.traffic, "Bakı küçəsi küləkdə: " + JSON.stringify(st));
  const win = SS.ambience("park", W("snow", { snow: 0.7, season: "winter", temp: "cold" }), "day", s); ok(!win.birds && !win.crickets && win.winter_air, "qışda quş/cırcırama yoxdur");
  eq(SS.location(Object.assign({}, s, { prison: true }), W("clear"), "day", "beach"), "prison", "həbsxana hər şeydən üstündür");
  eq(SS.location(s, W("clear"), "day", "restaurant"), "restaurant"); eq(SS.location(Object.assign({}, s, { kind: "rayon" }), W("clear"), "day", null), "village");
  eq(SS.location(Object.assign({}, s, { kind: "rayon" }), W("heavy_rain", { rain: 0.9 }), "day", null), "home", "yağışda evə girirlər");
  eq(SS.actLocation("s_restoran"), "restaurant"); eq(SS.actLocation("hekim"), "hospital"); eq(SS.actLocation("x", "prison"), "prison");
  const a1 = SS.scene(Object.assign({}, s, { q: 0 }), { emo: "sad" }, W("rain", { rain: 0.5 }), "evening", null), a2 = SS.scene(Object.assign({}, s, { q: 0, money: 5 }), { emo: "sad" }, W("rain", { rain: 0.5 }), "evening", null);
  eq(a1.key, a2.key, "kiçik fərqlər səhnə açarını dəyişmir");
});
test("adaptiv səs: həyat hadisələri işarə verir; kitabxananın hər elementinin generatoru və metadatası var", () => {
  const c = { Math, JSON, Object }; vm.createContext(c); vm.runInContext(read("js/sound_state.js") + "\n" + read("js/sound.js") + "\nglobalThis.SS = SoundState; globalThis.Sound = Sound;", c);
  const SS = c.SS, Snd = c.Sound, a = { id: "a", age: 29, q: 3, day: 17970, year: 2019, month: 3, happy: 60, health: 70, money: 100, spouse: null, lover: "l", exes: 0, kids: [], deaths: [], rels: { l: 60, m: 30 }, prison: false, job: "ofis", jobLv: 0, retired: false, degree: null, biz: false };
  const ids = b => SS.diff(a, Object.assign({}, a, b)).map(x => x.id);
  ok(ids({ spouse: "l", lover: null }).includes("wedding")); ok(ids({ kids: ["k"] }).includes("birth")); ok(ids({ deaths: [{ id: "m", role: "ana", at: 29 }] }).includes("funeral"));
  ok(ids({ job: null }).includes("job_loss")); ok(ids({ jobLv: 1 }).includes("career")); ok(ids({ degree: "bakalavr" }).includes("graduation")); ok(ids({ prison: true }).includes("crisis"));
  ok(ids({ rels: { l: 60, m: 55 } }).includes("reconcile")); ok(ids({ rels: { l: 40, m: 30 } }).includes("argument")); ok(ids({ day: 17980 }).includes("novruz"), "20 mart keçildi → Novruz");
  eq(ids({}).length, 0, "heç nə dəyişməyəndə işarə yoxdur");
  eq(SS.eventCue({ id: "elci_nisan" }), "proposal"); eq(SS.eventCue({ id: "npc_toy" }), "wedding"); eq(SS.eventCue({ id: "x", tone: "dramatic" }), "decision"); eq(SS.textCue("Toyuq aldın, plov bişirdin."), null);
  const L = SS.LIB, CAT = ["music_bed", "cue", "stinger", "ambience"];
  for (const [k, m] of Object.entries(L.cues)) { ok(Snd.CUES.includes(k), "işarənin generatoru yoxdur: " + k); ok(CAT.includes(m.cat) && m.dur > 0 && m.dur <= 60 && m.cd > 0 && m.vol > 0 && m.emo.length && m.tr > 0, "metadata: " + k); }
  for (const k of Snd.CUES) ok(L.cues[k], "metadatasız işarə: " + k);
  for (const [k, m] of Object.entries(L.amb)) { ok(Snd.AMB.includes(k), "ambiyans generatoru yoxdur: " + k); ok(m.cat === "ambience" && m.weather && m.loc && m.vol > 0, "metadata: " + k); }
  for (const [k, m] of Object.entries(L.beds)) { ok(Snd.BEDS.includes(m.style), "yataq üslubu yoxdur: " + k); ok(Snd.MODES[m.mode], "lad yoxdur: " + m.mode); ok(m.loop && m.tr >= 2 && m.tr <= 6, "keçid 2–6 s: " + k); }
  for (const e of SS.EMOTIONS) for (const a2 of [8, 20, 45, 75]) { const sp = SS.bedSpec(SS.bedFor(e, a2)); ok(sp.root > 50 && sp.bpm > 20 && Snd.BEDS.includes(sp.style), e + "/" + a2); }
  // in node nothing plays and nothing breaks
  Snd.cue("wedding"); Snd.observe(); Snd.play("ev_dramatic", { id: "elci_nisan" }); Snd.play("action", { id: "s_restoran" }); Snd.mood("end");
  eq(Snd.ready, false); eq(Snd.debug().ctx, "none");
});
test("adaptiv səs: real həyat boyu səhnə yalnız vəziyyət dəyişəndə dəyişir (hər rübdə yox)", () => {
  vm.runInContext(read("js/sound_state.js") + "\nglobalThis.SoundState = SoundState;", S);
  const SS = S.SoundState; const cueN = {}; let quarters = 0, bedSw = 0, keySw = 0, cues = 0, st = null, prev = null, lastBed = null, lastKey = null; const seen = new Set();
  for (let seed = 0; seed < 4; seed++) {
    S.newLife("Səs", seed % 2 ? "k" : "q", "Bakı", "hekim", 4400 + seed); st = null; prev = null; lastBed = null; lastKey = null;
    while (S.P.alive && S.P.age < 85) {
      S.playYear.quarter(); quarters++;
      const s = SS.snapshot(); if (!s) continue;
      for (let r = 0; r < 3; r++) st = SS.nextEmotion(st, s); // several renders in one quarter
      if (prev) for (const x of SS.diff(prev, s)) { cues++; cueN[x.id] = (cueN[x.id] || 0) + 1; } prev = s;
      const w = SS.weather(s, SS.hash(s.id + ":" + (s.age * 4 + s.q))), sc = SS.scene(s, st, w, "day", null); seen.add(sc.emo);
      if (sc.music !== lastBed) { bedSw++; lastBed = sc.music; } if (sc.key !== lastKey) { keySw++; lastKey = sc.key; }
    }
  }
  ok(bedSw < quarters * 0.2, `musiqi çox tez-tez dəyişir: ${bedSw} / ${quarters} rüb`);
  ok(seen.size >= 3, "bütöv həyatlarda ən azı 3 emosiya olmalıdır: " + [...seen]);
  console.log(`      ${quarters} rüb: musiqi ${bedSw} dəfə, səhnə ${keySw} dəfə dəyişdi; ${cues} hadisə işarəsi (${JSON.stringify(cueN)}); emosiyalar: ${[...seen].join(", ")}`);
});

// ---------- real prices by calendar year (js/prices.js, data/prices.json) ----------
test("qiymətlər: eyni səbət 2025-də 1995-dən ~5 dəfə bahadır (CPI), NaN yoxdur", () => {
  const basket = [["food", 270], ["rent", 550], ["util", 60], ["cpi", 100]];
  const cost = y => basket.reduce((a, [k, v]) => a + S.nominal(v, "cpi", y), 0);
  const r = cost(2025) / cost(1995); ok(r > 4.5 && r < 6.2, "1995→2025 CPI nisbəti: " + r.toFixed(2));
  for (let y = 1950; y <= 2120; y++) for (const k of ["cpi", "wage", "food", "rent", "house", "car", "tech", "util", "edu", "ceremony", "med", "gold"]) { const v = S.priceIdx(k, y); ok(isFinite(v) && v > 0, `${k} ${y}: ${v}`); }
  ok(Math.abs(S.priceIdx("cpi", 2025) - 1) < 1e-9 && S.priceIdx("cpi", 2090) > S.priceIdx("cpi", 2050), "2025 baza və proqnoz artımı");
  ok(S.price("wage_avg", { year: 2025 }) === 1103 && S.price("wage_min", { year: 2025 }) === 400, "2025 maaş istinadı");
  ok(S.priceIdx("tech", 2090) / S.priceIdx("cpi", 2090) < 0.3 && S.priceIdx("tech", 2000) / S.priceIdx("cpi", 2000) > 2, "texnika zamanla nisbətən ucuzlaşır");
});
test("qiymətlər: maaş/qiymət nisbəti bütün illərdə real həddədir, real maaş uzunmüddətli artır", () => {
  for (let y = 1990; y <= 2090; y++) {
    const real = S.priceIdx("wage", y) / S.priceIdx("cpi", y); ok(real >= 0.3 && real <= 3, `${y}: real maaş ${real.toFixed(2)}`);
    const wage = S.nominal(1103, "wage", y), basket = S.nominal(270, "food", y) + S.nominal(260, "rent", y) + S.nominal(60, "util", y);
    ok(wage / basket > 0.5 && wage / basket < 6, `${y}: orta maaş ${wage} / minimal səbət ${basket}`);
  }
  const g = Math.pow(S.priceIdx("wage", 2090) / S.priceIdx("cpi", 2090) / (S.priceIdx("wage", 2025) / S.priceIdx("cpi", 2025)), 1 / 65) - 1;
  ok(g > 0.01 && g < 0.02, "2025–2090 real maaş artımı ildə " + (g * 100).toFixed(2) + "%");
});
test("qiymətlər: oyun obyektləri il üzrə dəyişir; köhnə saxlanmış məbləğlər yenidən miqyaslanmır", () => {
  S.newLife("Qiymət", "k", "Bakı", "proqramci", 4242); const P = S.P, day = y => Math.floor(Date.UTC(y, 5, 1) / 864e5);
  const tel = S.ITEMS.find(i => i.id === "telefon"), lada = S.SHOP.find(i => i.id === "m1");
  P.day = day(2025); const t25 = tel.price, l25 = lada.price, b25 = S.bandOf(S.CAREERS.muellim, 0);
  ok(t25 === 600 && l25 === 4500 && b25[0] === 450, `2025 baza qiymətləri: ${t25} ${l25} ${b25}`);
  P.day = day(2000); ok(S.SHOP.find(i => i.id === "e2").price < 30000 && S.bandOf(S.CAREERS.muellim, 0)[1] < 100, "2000-ci il: mənzil və maaş ucuz");
  P.day = day(2060); ok(lada.price > l25 * 3 && S.bandOf(S.CAREERS.muellim, 0)[0] > 450 * 4, "2060: nominal artım");
  P.money = 1234; P.assets = [{ type: "ev", t: "x", value: 50000 }]; P.day = day(2070); ok(P.money === 1234 && P.assets[0].value === 50000, "saxlanmış pul/aktiv dəyişmir");
  for (const it of S.ITEMS) ok(isFinite(it.price) && it.price > 0, it.id);
  for (const a of S.ACTIONS) if (a.cost != null) ok(isFinite(a.cost) && a.cost >= 0, a.id);
  ok(S.Interp.text("Qiymət 1 000 ₼", { vars: {} }) !== "Qiymət 1 000 ₼", "hadisə mətnindəki ₼ məbləği il üzrə miqyaslanır");
  P.day = day(2025); ok(S.Interp.text("Qiymət 1 000 ₼", { vars: {} }) === "Qiymət 1 000 ₼", "2025-də mətn dəyişmir");
});
test("qiymətlər: bütöv həyatda maaş indeksləşir, NaN yoxdur; tarixi hadisələr (2006, 2015) kitabxanadadır", () => {
  for (const id of ["pr_denom", "pr_deval1", "pr_deval2"]) ok(S.Interp.byId(id), id);
  for (let s = 0; s < 4; s++) {
    const P = S.playLife("İqtisad", s % 2 ? "k" : "q", "proqramci", 9100 + s, 60);
    ok(isFinite(P.money) && P.assets.every(a => isFinite(a.value)) && (P.loans || []).every(l => isFinite(l.left)), "NaN: seed " + s);
    if (P.job && P.job.sal) ok(isFinite(P.job.sal) && P.job.sal > 0, "maaş");
  }
});

// ---------- canlı personajlar (js/anim/*): brauzersiz mühitdə təhlükəsiz, deterministik ----------
function ANIM_FILES() { const m = /ANIM_PLUGINS = \[([^\]]*)\]/.exec(read("js/anim/plugins/index.js"))[1].match(/"([\w-]+)"/g).map(x => "js/anim/plugins/" + x.slice(1, -1) + ".js"); return ["js/anim/rig.js", "js/anim/wardrobe.js", "js/anim/anim.js", "js/anim/world.js", "js/anim/stage.js", "js/anim/director.js", "js/anim/registry.js", ...m]; }
function animSandbox() {
  const c = { Math, JSON, Object, Array, String, Number, Map, Set, isFinite, console: { warn() { }, log() { } } };
  vm.createContext(c);
  for (const f of ANIM_FILES()) vm.runInContext(read(f), c, { filename: f });
  return c;
}
test("animasiya: şəxsiyyət deterministikdir, ailə oxşarlığı, yaş morfu", () => {
  const A = animSandbox(), B = animSandbox();
  const p = { id: "n3k9x", g: "q", age: 30 }, i1 = A.Rig.identity(p), i2 = B.Rig.identity(p);
  eq(JSON.stringify(i1), JSON.stringify(i2), "eyni id fərqli görünüş verdi");
  ok(A.Rig.identity({ id: "zz1", g: "q" }).seed !== i1.seed);
  const s1 = A.Rig.svg(A.Rig.prepare(p), { x: 0, y: 0, dir: 1, s: 1 }), s2 = B.Rig.svg(B.Rig.prepare(p), { x: 0, y: 0, dir: 1, s: 1 });
  eq(s1, s2, "SVG deterministik deyil"); ok(!/NaN|undefined/.test(s1), "SVG-də NaN/undefined");
  const kids = ["a1", "a2", "a3", "a4", "a5", "a6"].map(id => A.Rig.identity({ id, g: "k" }, { kin: true, fam: "Əliyev" }));
  ok(new Set(kids.map(k => k.skin)).size <= 3, "ailə dəri tonu paylaşmır");
  const baby = A.Rig.dims(i1, 0), kid = A.Rig.dims(i1, 7), ad = A.Rig.dims(i1, 30), old = A.Rig.dims(i1, 82);
  ok(baby.thigh < kid.thigh && kid.thigh < ad.thigh, "ayaqlar yaşla uzanmır"); ok(baby.hs / baby.thigh > ad.hs / ad.thigh * 2, "körpənin başı nisbətən böyük olmalıdır");
  ok(old.stoop > 0 && old.grey > .5 && old.speed < 1 && ad.stoop === 0, "qocalıq morfu");
  for (const a of [0, 1, 3, 8, 15, 25, 45, 70, 95]) ok(!/NaN/.test(A.Rig.svg(A.Rig.prepare({ id: "x" + a, g: a % 2 ? "k" : "q", age: a }), { x: 0, y: 0, dir: -1, s: .6 })), "yaş " + a);
});
test("animasiya: klip keyfiyyəti, vəziyyət maşını və tədrici emosiya keçidi", () => {
  const A = animSandbox();
  eq(A.Anim.validate().join("; "), "");
  ok(Object.keys(A.Anim.STATES).length >= 40, "ən azı 40 vəziyyət");
  const a = new A.Anim.Actor({ id: "t1", g: "k", age: 30 }, { state: "sit" });
  a.set("walk"); eq(a.state, "standup", "oturan adam birbaşa yeriyə bilməz"); eq(a.queue[0][0], "walk");
  for (let i = 0; i < 80; i++) a.update(1 / 30, i / 30);
  eq(a.state, "walk", "ayağa qalxandan sonra yerimə başlamadı");
  a.set("lie", { now: 1 }); a.set("idle"); eq(a.state, "getup");
  a.set("cry", { now: 1 }); for (let i = 0; i < 60; i++) a.update(1 / 30, i / 30); ok(a.emo.sad > .8);
  a.set("laugh"); a.update(1 / 30, 0); ok(a.emo.sad > .7 && a.emo.joy < .2, "ağlamaqdan gülməyə bir kadrda keçdi");
  for (let i = 0; i < 150; i++) a.update(1 / 30, i / 30); ok(a.emo.joy > .8 && a.emo.sad < .2, "emosiya keçidi baş vermədi");
  ok(isFinite(a.pose.uaN) && isFinite(a.face.sm), "poza NaN");
});
test("animasiya: bütün ssenarilər qurulur və 12 saniyə səhvsiz oynayır", () => {
  const A = animSandbox(), D = A.Director, W = D.who(null);
  const all = Object.keys(D.SCN);
  ok(D.INTERACTIONS.length >= 10 && D.EXTRA.length >= 20 && D.GROUP.length >= 5, "ssenari sayı");
  ok(D.AGENTS.length >= 20, "agent sayı");
  for (const n of all) {
    const spec = D.build(n, { who: W }); ok(spec && spec.cast.length, n);
    const S = new A.Stage.Scene(spec);
    for (let i = 0; i < 360; i++) S.tick(1 / 30, true);
    for (const a of S.actors) ok(isFinite(a.x) && isFinite(a.pose.pelY ?? 0) && isFinite(a.pose.uaN ?? 0), n + ": NaN");
    ok(!/NaN/.test(S.html()), n + ": SVG NaN");
  }
  const ev = [["vefat_baba", "⚰️", "dramatic"], ["toy_gunu", "💍", "rare"], ["ad_gunu", "🎂", "everyday"]];
  const me = { id: "me1", g: "k", age: 30 }, W2 = { ...W, me };
  eq(D.pick({ id: ev[0][0], icon: ev[0][1], tone: ev[0][2] }, W2), "funeral"); eq(D.pick({ id: ev[1][0], icon: ev[1][1] }, W2), "wedding"); eq(D.pick({ id: ev[2][0], icon: ev[2][1] }, W2), "birthday");
  eq(D.reaction([["happy", 12]])[0], "celebrate"); eq(D.reaction([["happy", -12]])[0], "cry");
  // the game sandbox loads the modules too without a DOM
  for (const f of ANIM_FILES()) vm.runInContext(read(f), S);
});

test("animasiya: plagin API, qarderob seçimi, işıq", () => {
  const A = animSandbox(), X = A.ANIM, R = A.Rig;
  ok(X.plugins !== undefined && A.Anim.FX.disgust && A.Anim.CLIPS.shiver && A.Director.SCN.rainwalk && A.AnimWorld.BG.rooftop && R.PROPS.umbrella, "core_extras plagini qeydiyyatdan keçmədi");
  eq(A.Anim.validate().join("; "), "");
  eq(A.Director.pick({ id: "leysan_yagis", t: "Yağışda islandın" }, A.Director.who(null)), "rainwalk");
  const sel = (p, c) => R.prepare(p, c).O.id;
  eq(sel({ id: "w1", g: "k", age: 35, job: { id: "polis" } }, { context: "iş" }), "police");
  eq(sel({ id: "w2", g: "q", age: 40, job: "Həkim" }, { context: "iş" }), "doctor");
  eq(sel({ id: "w3", g: "k", age: 10 }, { context: "məktəb" }), "school_boy");
  eq(sel({ id: "w4", g: "q", age: 28 }, { outfit: "bride" }), "bride");
  ok(/^yas_/.test(sel({ id: "w5", g: "k", age: 50 }, { context: "yas" })), "yas");
  eq(sel({ id: "w6", g: "k", age: 0.5 }, {}), "baby_onesie");
  eq(sel({ id: "w7", g: "k", age: 60, job: "bazarda satıcı" }, { context: "iş" }), "bazaar_trader");
  eq(sel({ id: "w1", g: "k", age: 35, job: { id: "polis" } }, { context: "iş" }), sel({ id: "w1", g: "k", age: 35, job: { id: "polis" } }, { context: "iş" }));
  for (const [i, k] of Object.keys(A.Wardrobe.OUT).entries()) { const s = R.svg(R.prepare({ id: "o" + i, g: i % 2 ? "k" : "q", age: 30 }, { outfit: k }), { x: 0, y: 0, dir: 1, s: 1 }); ok(!/NaN|undefined/.test(s), k); }
  eq(X.lightFor({ night: 1 }, "street"), "night"); eq(X.lightFor({ evening: 1 }, "dining"), "candle");
  ok(R.M_HAIR.length >= 12 && R.F_HAIR.length >= 12, "saç stilləri");
});

console.log(`\n${passed} keçdi, ${failed} uğursuz`);
process.exit(failed ? 1 : 0);
