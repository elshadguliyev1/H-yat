#!/usr/bin/env node
/* Economy check (no browser):  node tests/sim_economy.js [lives per strategy=60] [--root=DIR] [--out=FILE]
   Loads the real game files into a sandbox (as tests/run.js does) and plays whole lives with bot strategies:
     passive      — random everyday actions, takes a job now and then
     hard         — always looks for the best job, works hard, asks for raises, one side job a quarter
     greedy       — fills every free day with the best-paying money actions (side jobs, flips, lottery, bets, ads)
     educated     — university (IT / economics), professional job, online freelancing, bank deposits
     risk         — own business early, stocks, lottery and bets, says yes to risky offers
   Reports net worth by age (median, p90, max), income sources, and flags loops that make money too easily.
   --root lets the same script measure an older copy of the game (before/after).
   Debug: DBG=1 (age at death per life), TOP=greedy,risk AGE=30 (richest lives and their sources), EVM=1 (events that pay most). */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const args = process.argv.slice(2);
const opt = k => (args.find(a => a.startsWith("--" + k + "=")) || "").split("=")[1];
const ROOT = opt("root") || path.join(__dirname, "..");
const PER = +(args.find(a => /^\d+$/.test(a)) || 60);
const OUT = opt("out");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const has = f => fs.existsSync(path.join(ROOT, f));

function sandbox() {
  const runSrc = read("tests/run.js");
  const EVENT_FILES = JSON.parse(runSrc.match(/const EVENT_FILES = (\[[^\]]*\])/)[1]);
  const js = ["js/core.js", ...(has("js/prices.js") ? ["js/prices.js"] : []), "engine.js", "js/career.js", "js/justice.js", "js/sport.js", "js/team.js", "js/club.js", "js/politics.js", "js/items.js", "js/family.js", "js/place.js", "js/kin.js", "js/art.js", "js/sprites.js", "js/trade.js", "js/fall.js", "js/book.js", "js/soul.js", "js/motion.js", "js/scene.js", "js/meta.js", "js/surprise.js", "js/expedition.js", "js/engineer.js", "js/crime.js", "js/case.js", "js/world.js", "js/gig.js", "js/agents.js", "js/intrigue.js", "js/interp.js"].filter(has);
  const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Intl, Set, Map, Promise, isFinite, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.createContext(ctx);
  vm.runInContext(js.map(read).join("\n") + `
    RULES = ${read("data/rules.json")};
    ${has("data/prices.json") ? `loadPrices(${read("data/prices.json")});` : ""}
    loadCareers(${read("data/careers.json")});
    ${has("data/cases.json") ? `loadCases(${read("data/cases.json")});` : ""}
    Interp.load([${EVENT_FILES.map(read).join(",")}]);
    Meta.setData(${read("data/achievements.json")});
    save.off = true;
    globalThis.G = { get P() { return P; }, set P(v) { P = v; } };
    for (const k of ["newLife","advanceQuarter","dueEvents","Interp","eventOk","ACTIONS","actDays","spendTime","timeOk","fatigue","apply","tireFx","softenFx","jobOptions","startJob","endJob","CAREERS","salaryMonthly","askRaise","askPromotion","invest","INVEST","takeCashLoan","pick","chance","rnd","R","clamp","dealsFor","doDeal","makePost","POST_TYPES","owns","giveItem","ITEMS","inPrison","bankOffer","recordChoice","wageFactor"]) { try { globalThis[k] = eval(k); } catch (e) {} }
    globalThis.setActK = v => { actK = v; };
    globalThis.SIDE = typeof SIDE_JOBS !== "undefined" ? SIDE_JOBS : null;
    for (const k of ["gigList","gigDo","gigState","oppTake","gigEarned","GIGS"]) { try { globalThis[k] = eval(k); } catch (e) {} }
  `, ctx);
  return ctx;
}
const S = sandbox();
const NEW = typeof S.gigDo === "function";

// ---------- money accounting ----------
let SRC = {}; const EVM = {}, GS = {};
function gigStat(id, r) { if (!r || r.fail) return; const x = GS[id] = GS[id] || { n: 0, sum: 0, zero: 0, rej: 0, days: 0 }; x.n++; const v = (r.net || 0) + (r.later || 0); x.sum += v; if (v <= 0) x.zero++; if (r.rejected) x.rej++; else x.days += (S.GIGS[id].days || 0); }
const book = (k, v) => { if (v) SRC[k] = (SRC[k] || 0) + v; };
const P = () => S.G.P;
const worth = () => { const p = P(); return Math.round(p.money + p.assets.reduce((a, x) => a + (x.value || 0), 0) - (p.loans || []).reduce((a, l) => a + l.left, 0)); };
function track(k, fn) { const m0 = P().money; const r = fn(); book(k, P().money - m0); return r; }

// ---------- what a bot can do ----------
const free = () => P().acts > 0 && P().days >= 2;
const armyNow = () => P().army && !P().army.done;
function plainActions() { const p = P(); return S.ACTIONS.filter(a => p.age >= a.min && (!a.max || p.age <= a.max) && (!a.if || a.if()) && !a.special && (!a.cost || p.age < 18 || p.money >= a.cost) && (armyNow() ? !!a.army : !a.army) && S.actDays(a) <= p.days); }
function doAction(a) {
  const k = S.fatigue(a.id); S.spendTime(S.actDays(a), a.id);
  track(/lotereya/.test(a.id) ? "lotereya" : "fəaliyyət", () => { S.apply(a.fx ? S.tireFx(S.softenFx(a.fx()), k) : {}); if (a.cost && P().age >= 18) P().money -= a.cost; if (typeof a.r === "function") a.r(); S.setActK(k); if (a.after) a.after(); S.setActK(1); });
}
const actById = id => S.ACTIONS.find(a => a.id === id);
function tryAct(id) { const a = actById(id); if (!a) return false; const ok = plainActions().includes(a) || (a.special === "vice" && P().age >= a.min && (!a.if || a.if()) && P().money >= (a.cost || 0)); if (!ok) return false; if (a.special === "vice") { S.spendTime(S.actDays(a), a.id); track("mərc", () => a.run()); return true; } doAction(a); return true; }
// side jobs: new system (js/gig.js) or the old SIDE_JOBS list
function sideOpts() {
  const p = P(); if (p.age < 16 || S.inPrison() || armyNow()) return [];
  if (NEW) return S.gigList().filter(s => s.ok && !s.G.link && s.est).map(s => ({ id: s.id, v: (s.est[0] + s.est[1]) / 2 / s.G.days, run: () => { const r = track("əlavə iş", () => S.gigDo(s.id)); gigStat(s.id, r); } }));
  if (!S.SIDE) return [];
  return S.SIDE.filter(j => j.if()).map(j => ({ id: j.id, v: (j.money[0] + j.money[1]) / 2 / 5, run: () => { if (!S.timeOk(4)) return; S.spendTime(4, j.id); track("əlavə iş", () => { P().money += S.rnd(j.money[0], j.money[1]); S.apply(j.fx); }); } }));
}
function opps() { if (!NEW) return; for (const o of (P().opps || []).slice()) { if (!free()) return; if (o.k === "gig" || (o.k === "ortaq" && P().money > o.amt * 2)) track(o.k === "ortaq" ? "ortaqlıq" : "əlavə iş", () => S.oppTake(o.id)); } }
function bestJob() {
  const p = P(); if (p.age < 17 || ["uni", "magistr"].includes(p.edu.stage) || armyNow() || S.inPrison()) return;
  const o = S.jobOptions().filter(x => x.id !== "biznes").map(x => ({ x, sal: S.CAREERS[x.id].sal[Math.min(x.lv, S.CAREERS[x.id].sal.length - 1)][1] }));
  if (!o.length) return; o.sort((a, b) => b.sal - a.sal);
  const cur = p.job ? S.salaryMonthly() : 0, top = o[0];
  if (top.sal > cur * 1.2 && S.chance(top.x.odds)) S.startJob(top.x.id);
}
function workHard() { if (P().job && !P().job.susp && S.timeOk(5)) tryAct("isde"); }
function raise() { const j = P().job; if (j && !j.susp && S.CAREERS[j.id].track !== "business" && S.timeOk(3)) { S.spendTime(3, "raise"); S.askRaise(); } }
function flips(n) { if (!S.dealsFor) return; for (let i = 0; i < n && free() && S.timeOk(4); i++) { const d = S.dealsFor().filter(x => P().money >= x.buy * 1.5).sort((a, b) => (b.sell[0] + b.sell[1]) / 2 - b.buy - ((a.sell[0] + a.sell[1]) / 2 - a.buy))[0]; if (!d) return; S.spendTime(4); track("al-sat", () => S.doDeal(d)); } }
function gigs(n, filter) { for (let i = 0; i < n && free(); i++) { const o = sideOpts().filter(filter || (() => true)).sort((a, b) => b.v - a.v)[0]; if (!o) return; const d0 = P().days; o.run(); if (P().days === d0) return; } }
function fill() { for (let g = 0; g < 14 && free(); g++) { const L = plainActions().filter(a => !/lotereya/.test(a.id)); if (!L.length) return; doAction(S.pick(L)); } }

const STRATS = {
  passive() { if (S.chance(0.12)) bestJob(); fill(); },
  hard() { bestJob(); workHard(); if (P().q === 0) raise(); opps(); gigs(1); fill(); },
  greedy() {
    bestJob(); opps(); gigs(12); flips(4);
    for (let i = 0; i < 3 && free(); i++) if (!tryAct("s_lotereya")) break;
    if (P().soc && P().soc.followers >= 10000 && free() && S.timeOk(2)) { S.spendTime(2); track("reklam", () => S.makePost("reklam")); }
    if (P().age >= 22 && !P().assets.some(a => a.type === "biznes") && P().money > 12000) tryAct("s_biznes");
    fill();
  },
  educated() {
    bestJob(); workHard(); if (P().q === 0) raise(); opps();
    gigs(2, o => ["frilans", "repetitor", "konsalt", "s_freel", "s_repet"].includes(o.id));
    if (P().q === 1 && P().age >= 25 && P().money > 8000 && free()) { S.spendTime(4); track("investisiya qoyuluşu", () => S.invest("depozit", Math.round(P().money * 0.4))); }
    if (!P().owned || !P().owned.komputer) { if (P().age >= 17 && P().money > 2500) { P().money -= 1500; S.giveItem(S.ITEMS.find(i => i.id === "komputer"), "aldı"); book("alış", -1500); } }
    if (P().age >= 11 && P().age <= 30 && free()) tryAct("kod");
    if (P().age >= 12 && P().age <= 40 && free()) tryAct("s_dil");
    fill();
  },
  risk() {
    const p = P();
    if (!p.job && p.age >= 21 && p.money >= 5000 && !armyNow() && !S.inPrison() && !["uni", "magistr"].includes(p.edu.stage) && S.timeOk(20)) { S.spendTime(20); p.money -= 5000; book("biznes qoyuluşu", -5000); S.startJob("biznes", 0, "Öz biznesini qurdu"); }
    if (!p.job) bestJob();
    if (p.job && p.job.id === "biznes") workHard();
    opps(); gigs(3);
    if (p.q === 2 && p.age >= 20 && p.money > 3000 && free()) { S.spendTime(4); track("investisiya qoyuluşu", () => S.invest("sehm", Math.round(p.money * 0.3))); }
    for (let i = 0; i < 2 && free(); i++) tryAct("s_lotereya");
    if (free()) tryAct("v_merc");
    flips(1); fill();
  }
};

// events: greedy takes the choice that pays most now; educated picks a profession at the exam; others random
function playDue(strat) {
  for (const ev of S.dueEvents()) {
    const p = P(); p.yearEvents.splice(p.yearEvents.indexOf(ev), 1);
    const e = S.Interp.byId(ev.id); if (!e || !S.eventOk(e)) continue;
    p.day = Math.max(p.day, ev.day);
    const ch = S.Interp.choicesOf(e); if (!ch.length) continue;
    let i = Math.floor(S.R() * ch.length);
    const val = c => ((c.fx && c.fx.money) || 0) + (c.do || []).reduce((a, s) => a + (s.money_rand ? (s.money_rand[0] + s.money_rand[1]) / 2 : 0), 0);
    if (strat === "greedy") { let b = -Infinity; ch.forEach((c, j) => { const v = val(c); if (v > b) { b = v; i = j; } }); if (b <= 0) i = Math.floor(S.R() * ch.length); }
    if (strat === "educated" && e.choices_gen === "faculties") { const j = ch.findIndex(c => /İnformatika|İqtisad/.test(S.Interp.text(c.t))); if (j >= 0) i = j; }
    p.seen[e.id] = p.age;
    const m0 = P().money; track("hadisələr", () => S.Interp.choose(e, ch[i])); EVM[e.id] = (EVM[e.id] || 0) + P().money - m0;
  }
}
const AGES = [20, 25, 30, 40, 50, 65];
function playLife(strat, seed) {
  SRC = {};
  S.newLife("Sim", seed % 2 ? "q" : "k", "Bakı", ["proqramci", "biznes", "hekim", "muellim", "polis"][seed % 5], seed);
  const out = { w: {}, gigY30: 0, sal30: 0, inc: {} };
  let lastAge = P().age, gig0 = 0, guard = 0;
  while (P().alive && P().age < 70 && guard++ < 400) {
    // every bot looks after its health first (a real player would): doctor, rest, check-ups
    if (P().st.health < 60 && !S.inPrison() && !armyNow()) { for (const id of ["hekim", "q_muayine", "meditasiya", "q_kurort"]) if (P().st.health < 70 && free()) tryAct(id); }
    if (P().age >= 16 && !S.inPrison()) STRATS[strat](); else fill();
    playDue(strat);
    const b = P().budget, before = P().money, ageBefore = P().age;
    S.advanceQuarter();
    if (b && b.inc) for (const [k, v] of Object.entries(b.inc)) out.inc[k] = (out.inc[k] || 0) + v / 4;
    if (b && b.exp) out.exp = (out.exp || 0) + Object.values(b.exp).reduce((x, y) => x + y, 0) / 4;
    playDue(strat);
    if (P().age !== lastAge) {
      lastAge = P().age;
      if (AGES.includes(P().age)) out.w[P().age] = worth();
      if (P().age === 30) { const g = NEW ? S.gigEarned() : (SRC["əlavə iş"] || 0); out.gigY30 = g - gig0; out.sal30 = P().job ? S.salaryMonthly() : 0; out.deg = !!P().edu.degree; out.job30 = P().job ? P().job.id : null; }
      if (P().age === 29) gig0 = NEW ? S.gigEarned() : (SRC["əlavə iş"] || 0);
    }
  }
  out.src = Object.assign({}, SRC); out.alive = P().alive; out.age = P().age;
  out.biz = P().job && P().job.id === "biznes" ? P().job.lv : P().jobs.some(j => j.id === "biznes") ? -1 : null;
  return out;
}

// ---------- run ----------
const t0 = Date.now(), R = {};
for (const st of Object.keys(STRATS)) { R[st] = []; for (let i = 0; i < PER; i++) R[st].push(playLife(st, 50000 + i * 7 + st.length * 1000)); }
const q = (a, p) => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
const fm = v => v == null ? "—" : (v < 0 ? "−" : "") + Math.abs(Math.round(v)).toLocaleString("en").replace(/,/g, " ");
const lines = [];
const L = s => { lines.push(s); console.log(s); };
L(`# İqtisadiyyat simulyasiyası — ${NEW ? "yeni sistem (js/gig.js)" : "köhnə sistem (SIDE_JOBS)"}`);
L(`\n${Object.keys(STRATS).length * PER} həyat (${PER} hər strategiya), 16–70 yaş, ${((Date.now() - t0) / 1000).toFixed(0)} san. Kök: ${ROOT === path.join(__dirname, "..") ? "bu repo" : ROOT}\n`);
L(`## Xalis sərvət yaşa görə (pul + əmlak − kredit), ₼\n`);
L(`| strategiya | ${AGES.map(a => a + " median / p90 / max").join(" | ")} |`);
L(`|---|${AGES.map(() => "---").join("|")}|`);
for (const [st, rs] of Object.entries(R)) L(`| ${st} | ${AGES.map(a => { const v = rs.map(r => r.w[a]); return `${fm(q(v, 0.5))} / ${fm(q(v, 0.9))} / ${fm(Math.max(...v.filter(x => x != null)))}`; }).join(" | ")} |`);
L(`\n## Gəlir mənbələri (həyat boyu, strategiya üzrə cəmi payı)\n`);
const allSrc = {};
for (const [st, rs] of Object.entries(R)) {
  const tot = {}; for (const r of rs) { for (const [k, v] of Object.entries(r.inc)) tot[k] = (tot[k] || 0) + v; for (const [k, v] of Object.entries(r.src)) if (v > 0) tot[k] = (tot[k] || 0) + v; }
  const sum = Object.values(tot).reduce((a, b) => a + b, 0) || 1; allSrc[st] = { tot, sum };
  L(`- **${st}**: ` + Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${Math.round(v / sum * 100)}%`).join(", "));
}
L(`\n## Əlavə işdən illik gəlir 29–30 yaşda (₼/il)\n`);
for (const [st, rs] of Object.entries(R)) { const g = rs.map(r => r.gigY30), sal = rs.map(r => r.sal30 * 12).filter(x => x > 0); L(`- ${st}: median ${fm(q(g, 0.5))}, p90 ${fm(q(g, 0.9))}, max ${fm(Math.max(...g))}; median illik maaş ${fm(q(sal, 0.5))}`); }
if (NEW) { L(`\n## Əlavə iş növləri: bir blokun nəticəsi (bütün botlar)\n`); L(`| iş | blok | orta xalis ₼/blok | ₼/gün | gəlirsiz blok % | rədd % |`); L(`|---|---|---|---|---|---|`); for (const [id, x] of Object.entries(GS).sort((a, b) => b[1].n - a[1].n)) L(`| ${S.GIGS[id].t} | ${x.n} | ${fm(x.sum / x.n)} | ${x.days ? (x.sum / x.days).toFixed(1) : "—"} | ${Math.round(x.zero / x.n * 100)} | ${Math.round(x.rej / x.n * 100)} |`); }
const biz = Object.values(R).flat().filter(r => r.biz != null);
L(`\nBiznes karyerası: ${biz.length} həyat, səviyyələr: ${[0, 1, 2, 3, 4].map(l => `lv${l} ${biz.filter(r => r.biz === l).length}`).join(", ")}, bağlanıb ${biz.filter(r => r.biz === -1).length}`);
// exploit flags
L(`\n## Ekspluatasiya yoxlaması\n`);
const flags = [];
const med30 = q(Object.values(R).flat().map(r => r.w[30]), 0.5) || 1;
const pas30 = q(R.passive.map(r => r.w[30]), 0.5);
for (const [st, rs] of Object.entries(R)) {
  const m = q(rs.map(r => r.w[30]), 0.5), p9 = q(rs.map(r => r.w[30]), 0.9);
  if (m > Math.max(4 * Math.abs(med30), 40000)) flags.push(`${st}: 30 yaşda median sərvət ${fm(m)} ₼ — ümumi medianın (${fm(med30)}) 4 qatından çox`);
  if (p9 > Math.max(8 * Math.abs(med30), 120000)) flags.push(`${st}: 30 yaşda p90 ${fm(p9)} ₼ — qeyri-real sürətli varlanma`);
  const g = q(rs.map(r => r.gigY30), 0.5), sal = q(rs.map(r => r.sal30 * 12).filter(x => x > 0), 0.5) || 9000;
  if (g > 0.6 * sal) flags.push(`${st}: əlavə işdən median illik gəlir ${fm(g)} ₼ maaşın (${fm(sal)}) 60%-dən çoxdur`);
  const noDeg = rs.filter(r => !r.deg).map(r => r.gigY30); const nd = q(noDeg, 0.9);
  if (nd != null && nd > 12000) flags.push(`${st}: diplomsuz/bacarıqsız p90 əlavə gəlir ${fm(nd)} ₼/il — peşəkar maaş səviyyəsində`);
  const share = (allSrc[st].tot["əlavə iş"] || 0) / allSrc[st].sum; if (share > 0.4) flags.push(`${st}: həyat boyu gəlirin ${Math.round(share * 100)}%-i əlavə işdəndir`);
  for (const k of ["al-sat", "lotereya", "mərc", "reklam", "hadisələr"]) { const sh = (allSrc[st].tot[k] || 0) / allSrc[st].sum; if (sh > 0.15) flags.push(`${st}: "${k}" gəlirin ${Math.round(sh * 100)}%-i — sonsuz pul dövrəsi ola bilər`); }
}
L(flags.length ? flags.map(f => "- ⚠️ " + f).join("\n") : "- ✓ Heç bir strategiya qeyri-real pul dövrəsi tapmadı.");
L(`\nPassiv median (30 yaş): ${fm(pas30)} ₼; bütün strategiyalar üzrə median: ${fm(med30)} ₼.`);
if (OUT) fs.writeFileSync(OUT, lines.join("\n") + "\n");
process.exitCode = flags.length ? 2 : 0;
if (process.env.DBG) for (const [st, rs] of Object.entries(R)) console.log(st, rs.map(r => r.age + (r.alive ? "" : "†")).join(" "));
if (process.env.TOP) for (const st of process.env.TOP.split(",")) { const rs = R[st].slice().sort((a, b) => (b.w[+process.env.AGE || 30] || 0) - (a.w[+process.env.AGE || 30] || 0)).slice(0, 3); for (const r of rs) console.log(st, JSON.stringify({ w: r.w, job30: r.job30, biz: r.biz, src: Object.fromEntries(Object.entries(r.src).map(([k, v]) => [k, Math.round(v)])), inc: Object.fromEntries(Object.entries(r.inc).map(([k, v]) => [k, Math.round(v)])) })); }
if (process.env.EVM) console.log(Object.entries(EVM).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + " " + Math.round(v)).join("\n"));
