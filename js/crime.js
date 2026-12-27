/* The criminal world ("Qaranlıq dünya"): street hustler → gang member → right hand → baron.
   Reputation (nüfuz), heat (polis diqqəti), a crew of NPCs with loyalty, districts, a rival gang and its feud,
   betrayal, a family that knows or does not, and the ways out: a legal business, the witness stand, flight,
   prison, death. Bribery both ways (giving to police, investigators, judges, customs, officials; taking as a
   police officer, doctor, teacher or politician) and the other side: an undercover officer inside the gang.
   Everything is a game abstraction: operations are only names, choices and odds, never real methods.
   Game randomness only through R()/rnd/pick/chance. The UI part at the bottom draws no random numbers. */
"use strict";

const MOB_RANKS = [
  { t: "Küçə xırdalığı", icon: "🧢", cut: [300, 900], crew: 1 },
  { t: "Dəstə üzvü", icon: "🕶️", cut: [2000, 5000], crew: 2 },
  { t: "Sağ əl", icon: "🗝️", cut: [7000, 14000], crew: 4 },
  { t: "Baron", icon: "♛", cut: [18000, 40000], crew: 6 }
];
const MOB_GANGS = ["Liman dəstəsi", "Köhnə bazar uşaqları", "Dəmir körpü", "Yeddi qapı", "Gecə fənəri", "Şimal yolu qardaşları"];
const MOB_DISTRICTS = ["Liman", "Köhnə bazar", "Vağzal ətrafı", "Sənaye zonası", "Dəniz kənarı", "Yeni massiv", "Dəmir yolu", "Mərkəzi bazar"];
const MOB_NICK = ["Qara", "Boz", "Dəli", "Kar", "Sarı", "Usta", "Professor", "Kirpi", "Tülkü", "Saat", "Şair", "Kölgə"];
const MOB_EXITS = { terk: "Dəstədən çəkildi", leqal: "Pulunu leqallaşdırıb qanuni biznesə keçdi", taniq: "Prokurorluğun tanığı oldu", qacis: "Ölkədən qaçdı", hebs: "Həbsxanada dəstə ilə yollarını ayırdı", olum: "Dəstə hesablaşmasında həyatını itirdi", aile: "Ailəsi üçün dəstədən çıxdı", agent: "Gizli əməliyyatı başa vurdu", agent_abort: "Gizli əməliyyat yarımçıq dayandırıldı", donek: "Polis formasını atıb dəstəyə keçdi" };

const mobOn = () => !!(P.mob && !P.mob.exit);
const crew = () => people("dəstə yoldaşı");
const crimeFree = () => P.alive && !inPrison() && !(P.army && !P.army.done);
const mobGangName = () => P.mob ? P.mob.gang : MOB_GANGS[(P.seed >>> 0) % MOB_GANGS.length];
const mobRival = () => P.mob && P.mob.rivals[0];
const mobFeud = () => P.mob ? Math.max(0, ...P.mob.rivals.map(r => r.feud)) : 0;
function mobHist(t) { if (P.mob) P.mob.hist.push({ age: P.age, t }); }
function mobRep(d) { if (P.mob) P.mob.rep = clamp(Math.round(P.mob.rep + d)); }
function mobHeat(d) { if (P.mob) P.mob.heat = clamp(Math.round(P.mob.heat + d)); }
function crSched(ev, m0, m1) {
  if (P.sched.some(s => s.event === ev)) return false;
  P.sched.push({ event: ev, day: Cal.addMonths(P.day, rnd(m0, m1 == null ? m0 : m1)), from: "crime", set: P.day });
  P.sched.sort((a, b) => a.day - b.day); return true;
}
// who would open the door to the dark side (the card is not shown to everyone)
function mobDoor() {
  if (P.age < 16) return false;
  const M = P.mob;
  if (M && M.exit) return !["taniq", "agent", "agent_abort", "olum"].includes(M.exit.how);
  if (P.job && !P.job.susp && CAREERS[P.job.id].track === "law") return false;
  return P.flags.pis_dost != null || (P.fall || 0) >= 25 || hasRecord() || Object.keys(P.flags).some(k => k.startsWith("got_away_")) || P.seen.mob_qapi != null
    || (P.age >= 18 && !P.job && P.money < 300 && !["uni", "magistr"].includes(P.edu.stage));
}

// ---------- joining, rank, crew, leaving ----------
function crewAdd() {
  const p = addPerson("dəstə yoldaşı", chance(0.8) ? "k" : "q", clamp(P.age + rnd(-4, 8), 16, 70), { loyal: rnd(40, 75), skill: rnd(25, 85), note: `ləqəbi “${pick(MOB_NICK)}”` });
  P.npcFlags = P.npcFlags || {};
  const cur = P.npcFlags.mob_dost && P.people.find(x => x.id === P.npcFlags.mob_dost && x.alive && x.role === "dəstə yoldaşı");
  if (!cur) P.npcFlags.mob_dost = p.id;
  return p;
}
function mobJoin(o = {}) {
  if (mobOn()) return P.mob;
  const prev = P.mob, gang = mobGangName();
  P.mob = { gang, rank: o.rank || 0, rep: Math.max(o.rep || 10, prev ? Math.round(prev.rep / 2) : 0), heat: 5, turf: [], rivals: [{ n: pick(MOB_GANGS.filter(g => g !== gang)), power: rnd(40, 70), feud: 0 }],
    joined: P.age, uc: !!o.uc, ev: 0, ops: 0, earned: prev ? prev.earned : 0, spouse: false, payroll: 0, customs: false, pending: [], hist: prev ? prev.hist : [], peak: Math.max(o.rank || 0, prev ? prev.peak : 0), returns: prev ? (prev.returns || 0) + 1 : 0, first: prev ? prev.first : P.age };
  P.npcFlags = P.npcFlags || {};
  const bossAlive = P.npcFlags.mob_boss && P.people.find(x => x.id === P.npcFlags.mob_boss && x.alive);
  if (bossAlive) bossAlive.role = "dəstə başçısı";
  else P.npcFlags.mob_boss = addPerson("dəstə başçısı", chance(0.85) ? "k" : "q", rnd(42, 60), { note: gang }).id;
  crewAdd();
  mobHist(o.uc ? `Gizli agent kimi “${gang}” dəstəsinə daxil oldu` : prev ? `Köhnə yollara qayıtdı: “${gang}”` : `“${gang}” dəstəsinə qoşuldu`);
  log(o.uc ? `🕵️ Gizli əməliyyat başladı: “${gang}” dəstəsinin içində.` : `🕶️ “${gang}” dəstəsinə qoşuldu: ${MOB_RANKS[P.mob.rank].t.toLowerCase()}.`);
  return P.mob;
}
function mobRank(n) {
  const M = P.mob; if (!mobOn() || n <= M.rank) return;
  M.rank = Math.min(3, n); M.peak = Math.max(M.peak, M.rank);
  if (crew().length < MOB_RANKS[M.rank].crew - 1) crewAdd();
  if (M.rank === 3) { const b = person("dəstə başçısı"); if (b) { b.role = "keçmiş dəstə başçısı"; b.note = "taxtı sənə qaldı"; } P.flags.baron = P.age; }
  mobHist(`${MOB_RANKS[M.rank].t} oldu`); log(`${MOB_RANKS[M.rank].icon} “${M.gang}”: ${MOB_RANKS[M.rank].t.toLowerCase()} oldu.`);
}
function mobExit(how) {
  const M = P.mob; if (!M || M.exit) return;
  M.exit = { how, age: P.age, day: P.day };
  mobHist(MOB_EXITS[how]); log(`🚪 ${MOB_EXITS[how]}.`);
  const jailed = ["taniq", "agent"].includes(how);
  for (const c of crew()) { c.role = "keçmiş dəstə yoldaşı"; if (jailed) c.note = "həbs olundu"; }
  const b = person("dəstə başçısı"); if (b) { b.role = "keçmiş dəstə başçısı"; if (jailed) b.note = "həbs olundu"; }
  if (["terk", "leqal", "aile", "qacis"].includes(how)) crSched("mob_kecmis", 36, 96);
  P.flags.mob_cixdi = P.age;
}
// opening a criminal case with a chance that depends on the plan (failure goes to court: js/justice.js)
function crimeCase(type, p) {
  const C = RULES.justice.crimes[type]; if (!C) throw new Error("naməlum cinayət: " + type);
  const L = legal(); P.stats.crimes = (P.stats.crimes || 0) + 1;
  if (P.mob && P.mob.uc && !P.mob.exit && type !== "rusvet_alma") { L.history.push({ day: P.day, age: P.age, type, caught: false, uc: true }); return false; } // a sanctioned operation
  const caught = !L.case && chance(clamp(p + (L.record.length ? 0.08 : 0), 0.02, 0.97));
  L.history.push({ day: P.day, age: P.age, type, caught });
  if (typeof fallAdd === "function") fallAdd(5, "cinayət");
  if (caught) {
    L.case = { type, day: P.day, age: P.age }; endJobIfLaw(); log(`🚨 Cinayət işi açıldı: ${C.t}.`);
    if (P.pol) { P.pol.rep = clamp(P.pol.rep - 20); P.pol.hist.push({ age: P.age, t: "Cinayət işi: " + C.t.toLowerCase() }); }
    if (mobOn() && !P.mob.uc) crSched("mob_taniq_teklif", 1, 2);
  }
  return caught;
}
// crimes from older event files also count for the gang (a case → the prosecutor's offer)
const _commitCrimeBase = commitCrime;
commitCrime = function (type) { const r = _commitCrimeBase(type); if (r.caught && mobOn() && !P.mob.uc) crSched("mob_taniq_teklif", 1, 2); if (mobOn()) mobHeat(6); return r; };
// a bought judge, a failed bribe: the court sees both (the verdict itself stays in js/justice.js)
const _trialBase = trial;
trial = function (lawyer, plea) {
  const L = legal(), cs = L.case;
  if (cs && cs.fixed) {
    L.case = null; log("⚖️ Məhkəmə “sübut çatışmazlığı” ilə bəraət verdi.");
    if (P.mob) mobRep(5);
    return "Hakim sənədləri vərəqləyib başını qaldırmadan oxudu: “Sübutlar yetərli deyil.” Bəraət. Zalda kimsə təəccüblə pıçıldadı. Sən isə bilirsən: bu bəraətin qiyməti var idi.";
  }
  const bf = cs && cs.bribeFail;
  let r = _trialBase(lawyer, plea);
  if (bf) {
    const f = rnd(1000, 4000); P.money -= f;
    L.record.push({ day: P.day, age: P.age, type: "rusvet_verme", verdict: "cərimə", years: 0, expires: Cal.addMonths(P.day, 12 * RULES.justice.expunge.fine) });
    log(`⚖️ Rüşvət cəhdinə görə əlavə cərimə: ${fmtMoney(f)}.`);
    r += ` Üstəlik rüşvət cəhdinə görə ayrıca ${fmtMoney(f)} cərimə.`;
  }
  if (inPrison() && mobOn()) { mobHist("Həbs olundu"); mobHeat(-40); if (P.mob.rank >= 2 && chance(0.4)) { P.mob.rank--; mobHist("Yeri başqasına verildi"); } }
  return r;
};
// leaving the country: the case stays open, the family stays behind
function fleeAbroad() {
  const cost = 8000; P.money -= cost;
  const L = legal(); const wanted = !!L.case || (mobOn() && P.mob.heat >= 40);
  if (L.case) L.case = null;
  if (wanted) P.flags.axtarista = P.age;
  if (P.job) endJob("ölkədən getdi");
  if (mobOn()) mobExit("qacis");
  P.flags.qurbet = P.age;
  relAdd("ana", -10); relAdd("ata", -10); relAdd("həyat yoldaşı", -12); relAdd("uşaq", -10);
  crSched("mob_qurbet", 18, 42);
  log("✈️ Gecə reysi ilə ölkədən çıxdı. Geri qayıtmaq bəlli deyil.");
  return `Hava limanında pasportuna möhür vuruldu və ürəyin bir anlıq dayandı. Təyyarə qalxanda şəhərin işıqları kiçilib yox oldu. ${fmtMoney(cost)} getdi${wanted ? ", arxanda isə açıq bir iş və axtarış qaldı" : ""}. Qarşıda dilini bilmədiyin bir şəhər var.`;
}
function mobWitness() {
  const M = P.mob; const L = legal();
  if (L.case) { L.case = null; log("📁 İfadə müqabilində cinayət işi bağlandı."); }
  mobExit("taniq"); P.flags.mob_taniq = P.age;
  traitHit("loyalty", -8); traitHit("honesty", 3);
  const to = pick(CITIES.filter(c => c !== P.city && (typeof PLACES === "undefined" || PLACES[c])));
  const r = typeof moveTo === "function" ? moveTo(to) : null; if (r) { const c = r.changes.find(x => x[0] === "money"); if (c) { P.money -= c[1]; } } // the witness programme pays the move
  if (!r) P.city = to;
  crSched("mob_taniq_2", 24, 72);
  return `Üç gün ifadə verdin: adlar, ünvanlar, illər. “${M.gang}” şəbəkəsi bir səhərdə həbs olundu. Səni isə gecə ${dat(to)} apardılar: yeni ünvan, yeni telefon, köhnə qorxu.`;
}
function mobUcFinish(o = {}) {
  const M = P.mob; if (!mobOn() || !M.uc) return "";
  const spare = o.spare && P.npcFlags && P.people.find(x => x.id === P.npcFlags.mob_dost && x.alive);
  const n = crew().length + 3;
  mobExit("agent");
  if (spare) { spare.role = "keçmiş dəstə yoldaşı"; spare.note = "son anda qaçdı"; }
  if (P.job && P.job.id === "polis") { promote(true); promote(); P.job.perf = clamp(P.job.perf + 20); }
  apply({ fame: 6, happy: 6 }); P.flags.qehreman_agent = P.age;
  crSched("mob_agent_qisas", 12, 40);
  return `Səhər beşdə qapılar eyni anda açıldı. “${M.gang}” şəbəkəsinin ${n}-dən çox adamı həbs olundu. Rəis əlini sıxdı, qəzetlər “adı açıqlanmayan əməkdaş” haqqında yazdı.${spare ? ` ${spare.name} isə son anda yoxa çıxdı: verdiyin sözü tutdun, qanunu isə yox.` : ""} Gecə evdə isə uzun müddət yata bilmədin.`;
}

// ---------- operations: the planning mini-game ----------
const OP_TARGETS = [
  { id: "himaye", t: "Bazar köşklərindən “himayə haqqı”", icon: "🏪", rank: 0, base: 0.74, reward: [1500, 3500], heat: 8, crime: "reket", people: true, d: "Asan pul. Amma pulu verənlər sənin kimi adi insanlardır." },
  { id: "kassa", t: "Qeydiyyatsız kazinonun kassası", icon: "🎲", rank: 0, base: 0.6, reward: [3000, 7000], heat: 12, crime: "ogurluq", d: "Sahibi polisə gedə bilməz. Amma onun da öz adamları var." },
  { id: "konteyner", t: "Gömrükdən keçməmiş konteyner", icon: "📦", rank: 1, base: 0.52, reward: [9000, 20000], heat: 14, crime: "qacaqmal", customs: true, d: "Sənədlər, növbə, bir imza. Gömrükdə “öz adamın” varsa, iş yarı yoldadır." },
  { id: "anbar", t: "Rəqib dəstənin anbarı", icon: "🏚️", rank: 1, base: 0.5, reward: [8000, 18000], heat: 10, crime: "ogurluq", feud: true, d: "Polisə yox, rəqibə toxunursan. Rəqib isə unutmur." },
  { id: "xalca", t: "Kolleksiyaçının qədim xalçaları", icon: "🧶", rank: 1, base: 0.44, reward: [15000, 35000], heat: 22, crime: "soygun", hot: true, d: "Böyük qazanc, böyük səs-küy. Mal “soyumalıdır”: pulun çoxu aylar sonra gələcək." },
  { id: "tender", t: "Saxta fakturalı tikinti tenderi", icon: "🏗️", rank: 2, base: 0.56, reward: [30000, 70000], heat: 10, crime: "deleduz", official: true, d: "Silah yox, səs yox: kağız, möhür və bir məmurun susması." }
];
const OP_PLANS = [
  { id: "sessiz", t: "Səssiz və yavaş", icon: "🌒", p: 0.1, reward: 0.85, heat: 0.6, slow: true, d: "Həftələrlə izləmə. Risk azdır, pul hissə-hissə gələcək." },
  { id: "suretli", t: "Sürətli və səs-küylü", icon: "⚡", p: -0.08, reward: 1.25, heat: 1.6, d: "Bir gecədə hər şey. Ya hamısı, ya heç nə." },
  { id: "daxili", t: "İçəridə adam tap", icon: "🤝", p: 0.15, reward: 0.9, heat: 0.9, cost: 0.15, leak: 0.1, d: "Qapını içəridən açarlar. Amma o adam sənin sirrini də biləcək." },
  { id: "rusvet", t: "Rüşvətlə yol aç", icon: "✉️", p: 0.08, reward: 1, heat: 0.5, cost: 0.3, bribe: true, d: "Bir zərf, bir göz yummaq. Zərfin izi isə qalır." }
];
// three targets for this quarter: fixed by the life's seed and the date (opening the planner changes nothing)
function opTargets() {
  if (!mobOn()) return [];
  return OP_TARGETS.filter(t => t.rank <= P.mob.rank).map(t => [bookHash(P.seed + ":" + P.age + ":" + (P.q || 0) + ":" + t.id), t]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]);
}
function opEstimate(tid, team, plan) {
  const M = P.mob, T = OP_TARGETS.find(t => t.id === tid), PL = OP_PLANS.find(x => x.id === plan);
  if (!T || !PL) return null;
  const cr = (team || []).map(id => P.people.find(p => p.id === id)).filter(p => p && p.alive && p.role === "dəstə yoldaşı").slice(0, 3);
  let p = T.base + PL.p + M.rank * 0.03 + (P.st.smarts - 50) / 400 - M.heat / 400 + ((P.tr.discipline || 50) - 50) / 500;
  p += cr.reduce((a, c) => a + 0.03 + (c.skill - 50) / 500, 0);
  if (!cr.length && T.rank >= 1) p -= 0.08;
  if (T.customs && M.customs) p += 0.12;
  if (T.official && M.payroll) p += 0.1;
  const leak = cr.filter(c => c.loyal < 35).length * 0.12 + (PL.leak || 0) + (PL.bribe ? 0.05 : 0);
  const k = PL.reward * (1 + M.rank * 0.1);
  return { p: clamp(p, 0.08, 0.9), leak, cost: Math.round(PL.cost ? T.reward[0] * PL.cost : 0), reward: [Math.round(T.reward[0] * k), Math.round(T.reward[1] * k)], share: cr.length * 0.1, heat: Math.round(T.heat * PL.heat), T, PL, cr };
}
function opRun(tid, team, plan) {
  const M = P.mob, E = opEstimate(tid, team, plan); if (!E || !mobOn()) return null;
  const { T, PL, cr } = E, changes = [], next = [];
  if (E.cost) { P.money -= E.cost; changes.push(["money", -E.cost]); }
  M.ops++; if (PL.bribe) bribeLog("give", E.cost);
  traitHit("honesty", -3); traitHit("risk", 3); traitHit("courage", 2); if (T.people) traitHit("empathy", -4);
  if (typeof fallAdd === "function") fallAdd(M.uc ? 1 : 3, "cinayət");
  let kind, text;
  if (R() < E.p) {
    const mine = Math.round(rnd(E.reward[0], E.reward[1]) * (1 - E.share));
    const now = PL.slow || T.hot ? Math.round(mine * (PL.slow ? 0.5 : 0.3)) : mine, later = mine - now;
    P.money += now; changes.push(["money", now]); M.earned += mine;
    if (later > 0) { M.pending.push(later); crSched("mob_op_pul", PL.slow ? 3 : 6, PL.slow ? 6 : 12); next.push(`Qalan ${fmtMoney(later)} sonra gələcək.`); }
    for (const c of cr) c.loyal = clamp(c.loyal + rnd(3, 7));
    mobRep(5 + T.rank * 3); mobHeat(E.heat);
    if (T.feud) M.rivals[0].feud++, M.rivals[0].power = clamp(M.rivals[0].power - 6);
    if (M.uc) M.ev = clamp(M.ev + 12, 0, 200);
    const trace = !M.uc && chance(clamp(E.leak + E.heat / 120, 0, 0.8));
    if (trace) { M.trace = { t: T.t, crime: T.crime, p: clamp(0.35 + E.leak, 0, 0.9) }; crSched("mob_op_iz", 3, 9); next.push("Amma arxada iz qaldı…"); }
    kind = trace ? "trace" : "clean";
    text = pick(kind === "clean" ? [`${T.t}: iş təmiz keçdi. Heç kim heç nə görmədi.`, `${T.t}: plan saat kimi işlədi. Səhər şəhər heç nə bilmirdi.`] : [`${T.t}: pul əlində, amma bir kamera, bir şahid… nəsə səhv getdi.`, `${T.t}: iş alındı, amma kimsə maşının nömrəsini yadda saxladı.`])
      + ` Payın: ${fmtMoney(mine)}${cr.length ? ` (komandaya ${Math.round(E.share * 100)}% verildi)` : ""}.${T.feud ? ` ${M.rivals[0].n} bunu unutmayacaq.` : ""}${T.people ? " Pulu uzadan əllərin titrəməsi isə yadından çıxmır." : ""}`;
    if (M.ops === 1) mobHist("İlk böyük işini planladı");
  } else {
    mobHeat(E.heat + 8); mobRep(-4);
    for (const c of cr) c.loyal = clamp(c.loyal - rnd(2, 8));
    const caught = crimeCase(T.crime, clamp(0.45 + E.leak, 0, 0.95));
    let extra = "";
    if (!caught && cr.length && chance(0.4)) {
      const c = pick(cr); c.role = "keçmiş dəstə yoldaşı"; c.note = "həbs olundu";
      if (c.loyal < 40 && !M.uc) { M.trace = { t: T.t, crime: T.crime, p: 0.7 }; crSched("mob_op_iz", 2, 5); mobHeat(10); extra = ` ${c.name} tutuldu və dindirmədə danışmağa başladı.`; next.push("Müstəntiq artıq adını bilir…"); }
      else extra = ` ${c.name} tutuldu, amma susur. Sənin adını çəkmədi.`;
    }
    kind = caught ? "caught" : "fail";
    text = (caught ? `${T.t}: hər şey ilk dəqiqədən pozuldu. Sirenlər, işıqlar, yerə uzanmış əllər. Bu dəfə qaça bilmədin: məhkəməni gözlə.` : `${T.t}: plan alınmadı. Əliboş qaçdınız, nəfəsiniz kəsilənə qədər.`) + extra;
  }
  M.lastOp = { age: P.age, t: T.t, kind };
  log(`${T.icon} ${kind === "caught" ? "Əməliyyat uğursuz oldu, cinayət işi açıldı" : kind === "fail" ? "Əməliyyat alınmadı" : "Qaranlıq bir iş"}: ${T.t.toLowerCase()}.`);
  return { kind, text, changes, next };
}
// the other things a gang member does with a quarter
function turfFight() {
  const M = P.mob, rv = M.rivals[0], free = MOB_DISTRICTS.filter(d => !M.turf.includes(d));
  if (!free.length) return { text: "Şəhərdə tutulacaq küçə qalmayıb. Hər yer ya sənindir, ya da sənə baş əyib.", changes: [] };
  const d = free[bookHash(P.seed + ":t" + M.turf.length) % free.length];
  const p = clamp(0.42 + crew().length * 0.05 + M.rank * 0.05 - rv.power / 300 - M.heat / 400, 0.1, 0.85);
  traitHit("confront", 3); traitHit("risk", 2); traitHit("empathy", -2); rv.feud++;
  if (chance(p)) {
    M.turf.push(d); rv.power = clamp(rv.power - 8); mobRep(8); mobHeat(8); mobHist(`${d} ərazisini ələ keçirdi`);
    return { text: `${d} artıq sənindir. Köşklər, gecə klubları, dayanacaqlar: hamı yeni “sahibin” adını öyrəndi. ${rv.n} isə dişini qıcayır.`, changes: [] };
  }
  mobRep(-5); mobHeat(5); for (const c of crew()) c.loyal = clamp(c.loyal - rnd(1, 5));
  return { text: `${rv.n} hazır idi. ${d} uğrunda gecə sənin xeyrinə bitmədi: geri çəkildiniz, adamların yaralı, sən də.`, changes: apply({ health: -rnd(6, 16), happy: -4 }) };
}
function crewCap() { return P.mob ? MOB_RANKS[P.mob.rank].crew : 0; }
function crewRecruit() { const p = crewAdd(); mobRep(1); return { text: `${p.name} (${p.note}) dəstəyə qoşuldu. Bacarığı ${p.skill >= 65 ? "yüksəkdir" : p.skill >= 45 ? "orta səviyyədədir" : "hələ zəifdir"}, sədaqəti isə zamanla bəlli olacaq.`, changes: [] }; }
function crewPayCost() { return 800 * crew().length * (P.mob.rank + 1); }
function crewPay() {
  const cost = crewPayCost(); P.money -= cost;
  for (const c of crew()) c.loyal = clamp(c.loyal + rnd(8, 15));
  mobRep(2); traitHit("loyalty", 2);
  return { text: `Hər kəs payını aldı. Bu dünyada sədaqət sözlə yox, zərflə ölçülür. Bu gecə ən azı hamı sənin sağlığına içdi.`, changes: [["money", -cost]] };
}
function layLow() {
  mobHeat(-rnd(12, 20)); mobRep(-2);
  relAdd("ana", 3); relAdd("həyat yoldaşı", 4); relAdd("uşaq", 4);
  return { text: pick(["Üç ay telefonu söndürdün, evdə oturdun, uşaqlarla həyətdə top oynadın. Polis maşınları da məhəllədən çəkildi.", "Bir müddət heç nə etmədin. Səhərlər çörək almağa gedən adi bir qonşu oldun. Bu sakitlik qorxulu dərəcədə xoş idi."]), changes: apply({ happy: 2 }) };
}
function payrollAdd() {
  const cost = 6000; P.money -= cost; P.mob.payroll++; mobHeat(-10); bribeLog("give", cost);
  traitHit("honesty", -3);
  return { text: `Bir məmur artıq “sənin adamındır”: ildə bir neçə zərf, qarşılığında vaxtında gələn xəbərlər. Maaş siyahında indi ${P.mob.payroll} vəzifəli şəxs var.`, changes: [["money", -cost]] };
}
function mobConfess() {
  const sp = person("həyat yoldaşı"), M = P.mob; if (!sp || !M) return { text: "", changes: [] };
  M.spouse = true; traitHit("honesty", 5);
  const b = bondOf(sp), stay = sp.rel + b.t * 0.4 + R() * 30 > 85;
  if (stay) { sp.rel = clamp(sp.rel - 6); bondHit(sp, { t: -4, m: 10 }); return { text: `${sp.name} uzun müddət susdu. Sonra dedi: “Mən səninləyəm. Amma uşaqlarımızı bu işə qatsan, məni itirəcəksən.” İndi bu sirri ikiniz daşıyırsınız.`, changes: [] }; }
  sp.rel = clamp(sp.rel - 15); bondHit(sp, { t: -12, m: 25 }); crSched("mob_ultimatum", 2, 6);
  return { text: `${sp.name} heç nə demədi. Gecəni başqa otaqda keçirdi. Səhər gözləri qızarmışdı: “Mənə vaxt lazımdır.”`, changes: [] };
}
function streetJob() {
  traitHit("honesty", -3); traitHit("risk", 2); if (typeof fallAdd === "function") fallAdd(4, "küçə işləri");
  if (chance(0.7)) { const m = rnd(300, 900); P.money += m; return { text: pick([`Bir bağlamanı bir ünvandan o birinə apardın. Heç nə soruşmadın. ${fmtMoney(m)} cibində, ürəyində isə ağır bir şey.`, `Gecə bir maşının sükanı arxasında üç saat gözlədin. Nə üçün, soruşmadın. Səhər ${fmtMoney(m)} verdilər.`]), changes: [["money", m]] }; }
  const caught = crimeCase("ogurluq", 0.5);
  return { text: caught ? "Bağlamanı təhvil verəndə hər tərəfdən fənərlər yandı. İndi sənin də cinayət işin var." : "Polis maşını yanında yavaşladı. Bağlamanı kolluğa atıb qaçdın. Pul yox, qorxu var.", changes: [] };
}
// ways out (the UI lists those that are open now)
function exitOptions() {
  const M = P.mob; if (!mobOn()) return [];
  if (M.uc) return [{ id: "agent_abort", icon: "🛑", t: "Əməliyyatı dayandır, geri çağırılmaq istə", d: "Dosye yarımçıq qalır. Rəis sevinməyəcək, amma sən sağ qalırsan.", cost: 0 }];
  const o = [];
  if (M.rank <= 1) o.push({ id: "terk", icon: "🚶", t: "Sakitcə çəkil", d: M.rank ? `“Çıxış haqqı”: ${fmtMoney(5000)}. Dəstə səni buraxır, amma unutmur.` : "Küçə işlərini burax. Arxanca gələn olmayacaq.", cost: M.rank ? 5000 : 0 });
  else o.push({ id: "leqal", icon: "🏢", t: "Leqallaş: qanuni biznes", d: `Vəkillər, mühasiblər, təmiz şirkət: ${fmtMoney(25000)}. Keçmiş isə kağızlarda yox, adamlarda qalır.`, cost: 25000 });
  o.push({ id: "taniq", icon: "📁", t: "Prokurorluğa get: tanıq ol", d: "Dəstə həbs olunur, sən yeni şəhərdə yeni həyata başlayırsan. Amma onlar heç vaxt unutmur.", cost: 0 });
  o.push({ id: "qacis", icon: "✈️", t: "Ölkədən qaç", d: `${fmtMoney(8000)}. Hər şeyi və hər kəsi arxada qoyursan.`, cost: 8000 });
  return o;
}
function doExit(id) {
  const M = P.mob, changes = [];
  if (id === "terk") { if (M.rank) { P.money -= 5000; changes.push(["money", -5000]); } mobExit("terk"); traitHit("responsibility", 4); if (typeof fallAdd === "function") fallAdd(-6); return { text: `Son dəfə çayxanaya getdin, stəkanı tərsinə qoydun. ${M.rank ? "Zərfi masaya buraxdın. " : ""}Heç kim heç nə demədi. Küçəyə çıxanda hava başqa cür idi.`, changes }; }
  if (id === "leqal") { P.money -= 25000; changes.push(["money", -25000]); mobExit("leqal"); startJob("biznes", 1, "Qanuni şirkət açdı"); traitHit("responsibility", 4); return { text: `İndi sənin adın möhürlü kağızlardadır: tikinti şirkəti, ofis, mühasib. Səhərlər qalstuk taxırsan. Köhnə adamlar isə hələ də gecə zəng edir.`, changes }; }
  if (id === "taniq") return { text: mobWitness(), changes };
  if (id === "qacis") return { text: fleeAbroad(), changes: [["money", -8000]] };
  if (id === "agent_abort") { mobExit("agent_abort"); if (P.job && P.job.id === "polis") P.job.perf = clamp(P.job.perf - 15); return { text: "Kurator səni gecə şəhərdən çıxartdı. Dosye arxivə getdi, “sonra davam edərik” dedilər. Sən isə ilk dəfə öz adınla yuxuya getdin.", changes }; }
  return { text: "", changes };
}

// ---------- bribes ----------
function bribeState() { return (P.bribe = P.bribe || { given: 0, gsum: 0, taken: 0, tsum: 0, exposed: 0 }); }
function bribeLog(kind, amt) { const B = bribeState(); if (kind === "give") { B.given++; B.gsum += amt || 0; } else { B.taken++; B.tsum += amt || 0; } }
function bribeTargets() {
  const out = [], L = P.legal, cs = L && L.case, M = mobOn() ? P.mob : null, rk = M ? M.rank : 0;
  if (cs && !cs.fixed && !cs.bribeFail) {
    const base = RULES.justice.crimes[cs.type].lawyer_cost;
    out.push({ id: "mustentiq", icon: "🗂️", t: "Müstəntiqə: “qovluq itsin”", cost: base * 2, p: 0.4 + rk * 0.08, risk: 0.4, d: "İş məhkəməyə çatmadan bağlana bilər." });
    out.push({ id: "hakim", icon: "⚖️", t: "Hakimə: “sübutlar zəifdir”", cost: base * 4, p: 0.5 + rk * 0.07, risk: 0.35, d: "Məhkəmədə bəraət. Ən baha, ən təhlükəli yol." });
  }
  if (M && !M.uc && M.heat >= 15) out.push({ id: "polis", icon: "👮", t: "Sahə polisinə: “bizi görmə”", cost: 1500 * (rk + 1), p: 0.72, risk: 0.15, d: "Polisin diqqəti bir müddət azalır." });
  if (M && !M.uc && rk >= 1 && !M.customs) out.push({ id: "gomruk", icon: "🛃", t: "Gömrükçüyə: “konteyner yoxlanmasın”", cost: 4000, p: 0.66, risk: 0.2, d: "Qaçaqmal işlərində böyük üstünlük." });
  if (P.job && P.job.id === "biznes" && !P.job.susp) out.push({ id: "memur", icon: "🏛️", t: "Məmura: icazə və tender üçün", cost: 3000 * (P.job.lv + 1), p: 0.6, risk: 0.2, d: "Sənədlər tez çıxır, tender sənə gəlir. Ya da gəlmir." });
  return out.filter(b => P.age >= 18 || b.id !== "memur");
}
function bribe(id) {
  const B = bribeTargets().find(x => x.id === id); if (!B) return null;
  const changes = [["money", -B.cost]]; P.money -= B.cost; bribeLog("give", B.cost);
  traitHit("honesty", -4); traitHit("risk", 2); if (typeof fallAdd === "function") fallAdd(2, "rüşvət");
  const ok = R() < clamp(B.p, 0.05, 0.92), L = P.legal, M = P.mob;
  if (ok) {
    if (id === "mustentiq") { L.case = null; log("📁 Cinayət işi “sübut çatışmazlığı” ilə xitam olundu."); return { ok, text: "Bir həftə sonra vəkilin zəng etdi: “İş bağlanıb.” Qovluq, deyəsən, arxivin ən dərin rəfində itib. Sən isə bilirsən ki, o qovluq yox, sənin bir parçan itdi.", changes }; }
    if (id === "hakim") { L.case.fixed = true; return { ok, text: "Zərfi vasitəçi apardı. Cavab bir söz oldu: “Narahat olmayın.” Məhkəmə günü gələndə görəcəksən, bu söz nə qədər dəyərlidir.", changes }; }
    if (id === "polis") { mobHeat(-20); return { ok, text: "Sahə polisi zərfi cibinə qoyub üzünü yana çevirdi. Bir müddət sənin küçənə patrul maşınları az gələcək.", changes }; }
    if (id === "gomruk") { M.customs = true; mobHeat(-5); return { ok, text: "Limanda artıq “öz adamın” var. Konteynerlər yoxlamadan keçəcək, ta ki o adam yerində oturduqca.", changes }; }
    if (id === "memur") { const m = rnd(2000, 8000) * (P.job.lv + 1); P.money += m; changes.push(["money", m]); P.job.perf = clamp(P.job.perf + 12); return { ok, text: `İcazə iki günə çıxdı, tender də sənin şirkətinə verildi. Gəlir: ${fmtMoney(m)}. Rəqiblərin isə “bu necə oldu?” deyə pıçıldaşır.`, changes }; }
  }
  const exposed = chance(B.risk / Math.max(0.1, 1 - B.p) * 0.6);
  if (!exposed) return { ok, text: "Zərfi götürdülər, amma heç nə etmədilər. Pul getdi, iş yerində qaldı. Şikayət etmək isə mümkün deyil.", changes };
  bribeState().exposed++;
  if (L && L.case) { L.case.bribeFail = true; log("🚨 Rüşvət cəhdi qeydə alındı."); return { ok, text: "Zərf işarələnmiş çıxdı. Rüşvət cəhdi qovluğa əlavə olundu: məhkəmədə bu da qarşına çıxacaq.", changes }; }
  const caught = crimeCase("rusvet_verme", 0.85); if (M) mobHeat(12);
  return { ok, text: caught ? "Zərfi uzatdığın an qapı açıldı: “Əllər görünsün!” Gizli kamera hər şeyi yazmışdı. İndi rüşvət verməkdə ittiham olunursan." : "Zərf geri qaytarıldı, sənin adın isə hansısa dəftərə yazıldı. Bu dəfə yaxa qurtardın.", changes };
}
// taking: who can, how much, and the price
function takeOptions() {
  const j = P.job; if (!j || j.susp) return [];
  const id = j.id, tr = CAREERS[id].track;
  if (tr === "law") return [{ id: "kicik", t: "Protokol əvəzinə zərfi götür", amt: [200, 800], risk: 0.06 }, ...(j.lv >= 1 ? [{ id: "aylig", t: "Dəstənin “aylığını” qəbul et", amt: [3000, 8000], risk: 0.1, mob: true }] : [])];
  if (id === "siyasetci" && P.pol && P.pol.office) return [{ id: "tender", t: "Tender üçün “təşəkkür” qəbul et", amt: [15000, 50000], risk: 0.12 }];
  if (tr === "medicine") return [{ id: "zerf", t: "Növbəsiz əməliyyat üçün zərfi götür", amt: [300, 1500], risk: 0.05 }];
  if (tr === "education") return [{ id: "qiymet", t: "Qiymət üçün “hədiyyə” qəbul et", amt: [200, 800], risk: 0.05 }];
  if (id === "herbci" && j.lv >= 3) return [{ id: "teminat", t: "Təchizat müqaviləsindən pay götür", amt: [4000, 12000], risk: 0.1 }];
  return [];
}
function takeLabel() { const o = takeOptions()[0]; return o ? (CAREERS[P.job.id].track === "law" ? "Rüşvət təklifi: zərf" : "“Hədiyyə” zərfi") : "Rüşvət"; }
function takeBribe(oid) {
  const o = takeOptions().find(x => x.id === oid); if (!o) return null;
  const m = rnd(o.amt[0], o.amt[1]); P.money += m; bribeLog("take", m);
  const B = bribeState(); traitHit("honesty", -5); traitHit("material", 3); if (typeof fallAdd === "function") fallAdd(3, "rüşvət");
  if (o.mob) P.flags.mob_polis = P.age;
  if (P.pol) P.pol.rep = clamp(P.pol.rep - 1);
  const changes = [["money", m]];
  if (chance(o.risk + B.taken * 0.02)) { B.exposed++; const caught = crimeCase("rusvet_alma", 0.9); return { text: `${fmtMoney(m)} cibinə girmişdi ki, telefon zəng çaldı: daxili təhlükəsizlik. Zərfdəki əskinaslar nişanlanmış imiş.${caught ? " Cinayət işi açıldı." : ""}`, changes }; }
  return { text: pick([`Zərf masanın siyirtməsinə sürüşdü: ${fmtMoney(m)}. Heç kim görmədi. Sən isə gördün.`, `${fmtMoney(m)}. İlk dəfə əlin titrəyirdi. ${B.taken > 2 ? "İndi titrəmir. Bu daha qorxuludur." : ""}`]).trim(), changes };
}

// ---------- the year ----------
function bribeTick(msgs) {
  const B = P.bribe; if (!B || !P.alive || inPrison()) return;
  if (B.taken >= 2 && (B.probe == null || P.age - B.probe >= 4) && chance(Math.min(0.45, 0.07 * B.taken))) { if (crSched("kor_arasdirma", 1, 9)) B.probe = P.age; }
  if (P.pol && B.taken >= 3) P.pol.rep = clamp(P.pol.rep - 1);
}
function crimeTick(msgs) {
  bribeTick(msgs);
  const M = P.mob; if (!M || M.exit || !P.alive) return;
  if (inPrison()) { mobRep(2); mobHeat(-10); return; }
  const RK = MOB_RANKS[M.rank];
  const cut = Math.round(rnd(RK.cut[0], RK.cut[1]) * (1 + M.turf.length * 0.15));
  P.money += cut; M.earned += cut;
  if (chance(0.5)) msgs.push(`🕶️ “${M.gang}”: bu il payına ${fmtMoney(cut)} düşdü.`);
  const pay = M.payroll ? M.payroll * rnd(3000, 6000) : 0; if (pay) { P.money -= pay; bribeLog("give", pay); }
  mobHeat(M.rank * 3 + M.turf.length * 2 - 10 - M.payroll * 5 + rnd(-3, 3) - (M.uc ? 5 : 0));
  mobRep(rnd(1, 4) + M.turf.length);
  for (const c of crew()) c.loyal = clamp(c.loyal + rnd(-6, 3));
  for (const r of M.rivals) r.power = clamp(r.power + rnd(-2, 4));
  if (M.payroll && chance(0.05 * M.payroll)) { M.payroll--; const c = crimeCase("rusvet_verme", 0.5); msgs.push(`🏛️ Maaş siyahındakı məmurlardan biri tutuldu.${c ? " Sənin də adını çəkdi." : ""}`); }
  const weak = crew().filter(c => c.loyal < 30);
  if (weak.length && chance(0.35)) { P.npcFlags.mob_xain = weak[0].id; crSched("mob_xeyanet", 1, 8); }
  if (!M.uc && M.heat >= 60 && chance((M.heat - 45) / 110)) crSched("mob_basqin", 1, 7);
  if (M.rank === 0 && M.rep >= 30) crSched("mob_rutbe_1", 1, 8);
  if (M.rank === 1 && M.rep >= 60 && P.age >= 20) crSched("mob_rutbe_2", 1, 8);
  if (M.rank === 2 && M.rep >= 80 && P.age >= 25 && !M.uc) crSched("mob_taxt", 1, 9);
  if (M.rank >= 1 && chance(0.2 + M.turf.length * 0.05)) crSched("mob_reqib_basqin", 1, 10);
  if (person("həyat yoldaşı") && !M.spouse && chance(0.3)) crSched("mob_yoldas_bilir", 1, 10);
  if (M.uc) { M.ev = clamp(M.ev + rnd(6, 14), 0, 200); if (M.ev >= 100) crSched("mob_agent_final", 1, 5); else if (chance(0.35)) crSched("mob_agent_dilemma", 1, 9); if (chance(0.06)) crSched("mob_agent_ifsa", 1, 9); }
  if (P.age >= 52 && M.rank >= 2 && chance(0.25)) crSched("mob_qoca", 1, 9);
}
// a life that dies while still in the gang
const _dieBase = die;
die = function (cause) { if (mobOn() && /dəstə|hesablaşma|gizli əməliyyat/.test(cause || "")) mobExit("olum"); return _dieBase(cause); };

// ---------- the event language: conditions, actions, text (registered with js/interp.js) ----------
(globalThis.INTERP_EXT = globalThis.INTERP_EXT || []).push({
  cond: {
    mob: v => mobOn() === v,
    mob_ever: v => !!P.mob === v,
    mob_rank_gte: v => mobOn() && P.mob.rank >= v,
    mob_rank_lt: v => mobOn() && P.mob.rank < v,
    mob_rep_gte: v => mobOn() && P.mob.rep >= v,
    mob_heat_gte: v => mobOn() && P.mob.heat >= v,
    mob_uc: v => mobOn() && !!P.mob.uc === v,
    mob_feud_gte: v => mobOn() && mobFeud() >= v,
    mob_ops_gte: v => !!P.mob && P.mob.ops >= v,
    mob_ev_gte: v => mobOn() && P.mob.ev >= v,
    mob_spouse_knows: v => mobOn() && !!P.mob.spouse === v,
    mob_exit: v => !!(P.mob && P.mob.exit) && [].concat(v).includes(P.mob.exit.how),
    mob_door: v => mobDoor() === v,
    bribe_taken_gte: v => ((P.bribe && P.bribe.taken) || 0) >= v
  },
  act: {
    mob_join(o) { mobJoin(o || {}); },
    mob_rank(n) { mobRank(n); },
    mob_rep(n) { mobRep(n); },
    mob_heat(n) { mobHeat(n); },
    mob_feud(n) { if (P.mob) { const r = P.mob.rivals[0]; r.feud = Math.max(0, r.feud + n); } },
    mob_crew_add(n) { for (let i = 0; i < n; i++) if (mobOn()) crewAdd(); },
    mob_crew_loyal(n) { for (const c of crew()) c.loyal = clamp(c.loyal + n); },
    mob_spouse(v) { if (P.mob) P.mob.spouse = !!v; },
    mob_spouse_react(v, ctx) { ctx.vars.mob_react = mobConfess().text; },
    mob_exit(how, ctx) {
      if (!mobOn()) return;
      if (how === "taniq") { ctx.vars.mob_exit_note = mobWitness(); return; }
      if (how === "leqal") { ctx.vars.mob_exit_note = doExit("leqal").text; return; }
      if (how === "aile" && P.mob.rank >= 2) { const f = Math.round(Math.max(5000, P.money * 0.25)); P.money -= f; ctx.changes.push(["money", -f]); mobExit("aile"); P.mob.rivals[0].feud++; ctx.vars.mob_exit_note = `Çıxmaq girməkdən baha oldu: ${fmtMoney(f)}, bir neçə köhnə dostluq və gecələr pəncərədən küçəyə baxmaq vərdişi. Amma səhər övladlarını məktəbə özün apardın.`; return; }
      mobExit(how); ctx.vars.mob_exit_note = how === "aile" ? "Telefonu dənizə atdın. Bir neçə həftə küçədə tanış maşınlar gördün, sonra onlar da yox oldu. Evdə ilk dəfə rahat yuxu." : "Yollarınız ayrıldı.";
    },
    mob_case(o, ctx) { const c = crimeCase(o.type, o.p == null ? 0.5 : o.p); ctx.vars.caught = c ? "Cinayət işi açıldı: məhkəmə gözləyir." : "Bu dəfə yaxa qurtardın."; },
    mob_payout(o, ctx) { const M = P.mob; if (!M) return; let m = M.pending.reduce((a, b) => a + b, 0); M.pending = []; if (o && o.share) { const s = Math.round(m * o.share); m -= s; for (const c of crew()) c.loyal = clamp(c.loyal + 8); } P.money += m; ctx.vars.amount = fmtMoney(m); ctx.changes.push(["money", m]); },
    mob_rival_crush(v) { const M = P.mob; if (!M) return; const r = M.rivals[0]; const d = MOB_DISTRICTS.filter(x => !M.turf.includes(x)).slice(0, 2); M.turf.push(...d); mobHist(`${r.n} dəstəsini sıradan çıxardı`); r.n = pick(MOB_GANGS.filter(g => g !== M.gang && g !== r.n)); r.power = rnd(25, 45); r.feud = 0; mobRep(15); mobHeat(15); },
    mob_xain_out(v) { const id = P.npcFlags && P.npcFlags.mob_xain, p = id && P.people.find(x => x.id === id); if (p && p.role === "dəstə yoldaşı") { p.role = "keçmiş dəstə yoldaşı"; p.note = "dəstədən qovuldu"; } },
    mob_xain_loyal(n) { const id = P.npcFlags && P.npcFlags.mob_xain, p = id && P.people.find(x => x.id === id); if (p) p.loyal = clamp((p.loyal || 50) + n); },
    mob_payroll(n) { if (P.mob) { P.mob.payroll = Math.max(0, P.mob.payroll + n); if (n > 0) bribeLog("give", 1500); } },
    mob_customs() { if (P.mob) { P.mob.customs = true; bribeLog("give", 4000); } },
    mob_flee(v, ctx) { ctx.vars.mob_flee = fleeAbroad(); ctx.changes.push(["money", -8000]); },
    mob_return(v, ctx) {
      delete P.flags.qurbet; relAdd("ana", 12); relAdd("ata", 10);
      if (P.flags.axtarista != null) { delete P.flags.axtarista; const c = crimeCase(P.mob && P.mob.exit ? "deste" : "rusvet_alma", 0.6); ctx.vars.mob_return = c ? "Pasport nəzarətində zabit ekrana uzun baxdı, sonra telefonu götürdü. Evə yox, istintaq təcridxanasına apardılar. Köhnə iş yenidən açıldı." : "Pasport nəzarətindən keçdin. Köhnə iş, deyəsən, unudulub. Ananın qucağı isə unudulmamışdı."; }
      else ctx.vars.mob_return = "Hava limanında anan gözləyirdi. Xeyli böyümüşdün, o isə xeyli qocalmışdı.";
      log("🛬 Vətənə qayıtdı.");
    },
    mob_ev(n) { if (P.mob) P.mob.ev = clamp(P.mob.ev + n, 0, 200); },
    mob_uc_finish(o, ctx) { ctx.vars.mob_exit_note = mobUcFinish(o || {}); },
    mob_uc_abort(v, ctx) { if (mobOn() && P.mob.uc) { ctx.vars.mob_exit_note = doExit("agent_abort").text; } },
    mob_turncoat(v, ctx) {
      if (!mobOn()) return; const M = P.mob;
      if (P.job) endJob("polisdən qaçdı"); M.uc = false; mobRank(2); mobHist(MOB_EXITS.donek); traitHit("loyalty", -10); traitHit("honesty", -10);
      ctx.vars.mob_exit_note = `Dosyeni yandırdın. Səhər rəisə bir söz yazdın: “Bacarmadım.” Bundan sonra sən polisin yox, “${M.gang}” dəstəsinin adamısan. Hər iki tərəf səni xain sayır.`;
    },
    mob_trace_wait(v, ctx) { const T = P.mob && P.mob.trace; if (!T) { ctx.vars.caught = "Hər şey sakitləşdi."; return; } delete P.mob.trace; const c = crimeCase(T.crime, T.p * 0.7); ctx.vars.caught = c ? "Altı ay sonra qapı döyüldü. Cinayət işi açıldı." : "Aylar keçdi. Müstəntiq başqa işə keçdi. Qovluq tozlanır."; },
    mob_trace_clear() { if (P.mob) delete P.mob.trace; },
    mob_kid_join() { const k = P.people.filter(p => p.role === "uşaq" && p.alive && p.age >= 16).sort((a, b) => b.age - a.age)[0]; if (k) { k.note = "dəstədə"; P.npcFlags.mob_kid = k.id; } },
    bribe_taken(o) { bribeLog("take", (o && o.amt) || 0); },
    bribe_give_log(o) { bribeLog("give", (o && o.amt) || 0); },
    bribe_confess(v, ctx) { const B = bribeState(), back = Math.min(Math.max(0, P.money), B.tsum); P.money -= back; ctx.changes.push(["money", -back]); B.taken = 0; B.tsum = 0; const c = crimeCase("rusvet_alma", 0.55); ctx.vars.caught = c ? "Etirafına baxmayaraq cinayət işi açıldı. Hakim bunu nəzərə alacaq." : "Pulu qaytardığın və etiraf etdiyin üçün iş inzibati tənbehlə bitdi."; if (P.job) endJob("korrupsiya etirafı"); },
    bribe_clear() { const B = bribeState(); B.taken = Math.max(0, B.taken - 2); },
    bribe_witness(v, ctx) { const B = bribeState(); B.taken = 0; B.tsum = 0; if (P.job) endJob("tanıqlıq, istefa"); traitHit("loyalty", -6); ctx.vars.mob_exit_note = "İfadən üç nəfəri vəzifədən etdi. Səni isə “könüllü istefa” ilə yola saldılar. Köhnə həmkarların indi səninlə salamlaşmır."; },
    bribe_resign(v, ctx) { const B = bribeState(); B.taken = 0; B.tsum = 0; if (P.job) endJob("korrupsiya qalmaqalı, istefa"); if (P.pol) P.pol.rep = clamp(P.pol.rep - 10); traitHit("honesty", 6); }
  },
  text: {
    gang: () => mobGangName(),
    rival: () => (mobRival() || { n: "Rəqib dəstə" }).n,
    mob_rank_t: () => P.mob ? MOB_RANKS[P.mob.rank].t.toLowerCase() : "küçə xırdalığı",
    mob_target_t: () => P.mob && P.mob.rank >= 3 ? "bütün şəbəkə" : P.npcFlags && P.npcFlags.mob_boss && (P.people.find(x => x.id === P.npcFlags.mob_boss) || {}).name || "başçınız",
    mob_trace_t: () => (P.mob && P.mob.trace ? P.mob.trace.t : "köhnə gecə").toLowerCase(),
    mob_exit_note: () => "", mob_react: () => "", mob_flee: () => "", mob_return: () => ""
  }
});

// ---------- the life book: a dark chapter ----------
if (typeof BEAT !== "undefined") {
  BEAT.mob_join = d => d.uc ? [`Sonra onu bir gün rəisin kabinetinə çağırdılar və o, başqa adam oldu: “${d.g}” dəstəsinin içində gizli bir göz.`] : [`Bir axşam məhəllə çayxanasının arxa otağında bir əl sıxdı və həyatı iki yerə bölündü: əvvəl və sonra. “${d.g}” onu öz adamı saydı.`, `Qaranlıq dünyaya ilk addım səssiz oldu: bir bağlama, bir zərf, bir “heç nə soruşma”. Sonra “${d.g}” onun ikinci ailəsinə çevrildi.`];
  BEAT.mob_baron = d => [`Və bir gecə taxt boşaldı. ${d.g} onu baron elan etdi: şəhərin gecə xəritəsi artıq onun əlində idi. Gündüzlər isə qonşular onu nəzakətli, sakit bir adam kimi tanıyırdı.`];
  BEAT.mob_exit = d => [{ terk: "Bir gün o, sadəcə çəkildi. Çayxanada stəkanı tərsinə qoydu və bir daha o qapıdan girmədi.", leqal: "Sonra pullar möhürlü kağızlara köçdü: şirkət, ofis, qalstuk. Keçmiş isə kağızda yox, gecə zənglərində yaşadı.", taniq: "Sonda o, susmadı. İfadəsi bütün bir şəbəkəni dağıtdı, onu isə başqa şəhərə, başqa həyata apardı. Qorxu çamadanında getdi.", qacis: "Bir gecə o, hər şeyi arxada qoyub ölkədən qaçdı. Qürbət onu nə cəzalandırdı, nə bağışladı.", hebs: "Dəmir qapılar onu dəstədən ayırdı. Həbsxanada o, “qardaşlarına” son məktubu yazdı.", olum: "Qaranlıq dünya öz borcunu tez yığır. O da bu borcu ödədi.", aile: "Ailəsi onu geri çağırdı. O, telefonu dənizə atıb evə qayıtdı.", agent: "Səhər beşdə qapılar eyni anda açıldı. Onun illərlə yazdığı dosye bir şəhərin qaranlıq tərəfini işığa çıxardı.", agent_abort: "Gizli əməliyyat yarımçıq qaldı. O, öz adına qayıtdı, amma yuxuları hələ də başqa adla görürdü.", donek: "Bir gün o, polis formasını şkafda qoyub o biri tərəfə keçdi. Hər iki dünya onu xain adlandırdı." }[d.how] || ""];
  BEAT.bribe = d => [`${d.n > 1 ? `Onun həyatında zərflər az olmadı: ${d.n} dəfə` : "Bir dəfə"} vicdanı ilə qiymət arasında seçim edib qiyməti götürdü.${d.exp ? " Bu, gec-tez üzə çıxdı." : ""}`];
  TURN.mob_join = "Qaranlıq dünyaya ilk addım"; TURN.mob_baron = "Baron oldu"; TURN.mob_exit = "Qaranlıq dünyadan çıxış"; TURN.bribe = "İlk zərf";
  BAD.mob_join = 1.5; BAD.mob_baron = 1; BAD.bribe = 0.5; GOOD.mob_exit = 1;
}
if (typeof storyFacts === "function") {
  const _storyFactsBase = storyFacts;
  storyFacts = function () {
    const F = _storyFactsBase(), M = P.mob, add = (age, k, d = {}) => F.push({ age, k, d });
    if (M) {
      add(M.first || M.joined, "mob_join", { g: M.gang, uc: M.uc || (M.exit && /agent/.test(M.exit.how)) });
      if (P.flags.baron != null) add(P.flags.baron, "mob_baron", { g: M.gang });
      if (M.exit) add(M.exit.age, "mob_exit", { how: M.exit.how });
    }
    const B = P.bribe; if (B && B.taken + B.given > 0) add(Math.max(18, Math.min(P.age, 30)), "bribe", { n: B.taken + B.given, exp: B.exposed > 0 });
    return F;
  };
}
function mobChapter() {
  const M = P.mob; if (!M) return null;
  const to = M.exit ? M.exit.age : P.age, h = M.hist.map(x => `${x.age} yaşında: ${x.t.charAt(0).toLowerCase() + x.t.slice(1)}.`);
  const crewNames = P.people.filter(p => /dəstə yoldaşı/.test(p.role)).map(p => p.name);
  const paras = [
    M.uc ? `Bu fəsli o, heç kimə danışa bilmədi. ${M.joined} yaşında “${M.gang}” dəstəsinə gizli əməkdaş kimi girdi və illərlə iki adı, iki üzü daşıdı.` : `Bu fəsil kitabın kənarında, qırmızı mürəkkəblə yazılıb. ${M.first || M.joined} yaşında “${M.gang}” dəstəsinə qoşuldu və ${MOB_RANKS[M.peak].t.toLowerCase()} rütbəsinə qədər yüksəldi.`,
    h.slice(-6).join(" "),
    `${crewNames.length ? `Yanında olanlar: ${andList(crewNames.slice(0, 4))}. ` : ""}${M.turf.length ? `Bir zamanlar ${andList(M.turf)} onun sözü ilə yaşayırdı. ` : ""}${M.earned ? `Qaranlıq illərin gətirdiyi pul: təxminən ${fmtMoney(Math.round(M.earned / 1000) * 1000)}. ` : ""}${M.spouse ? "Həyat yoldaşı hər şeyi bilirdi və bu sirri onunla birlikdə daşıdı." : person("həyat yoldaşı") || P.people.some(p => /həyat yoldaşı/.test(p.role)) ? "Evdə isə çox şeyi bilmədilər. Ya da bilməmək istədilər." : ""}`.trim()
  ].filter(Boolean);
  return { n: "✦", title: M.uc ? "İki üzlü illər" : "Qaranlıq fəsil", ages: `${M.first || M.joined}–${to} yaş`, mood: "dark", text: paras };
}
if (typeof lifeBook === "function") {
  const _lifeBookBase = lifeBook;
  lifeBook = function () { const b = _lifeBookBase(), ch = mobChapter(); if (ch) b.chapters.splice(Math.max(0, b.chapters.length - 1), 0, ch); return b; };
}

// ---------- activity cards ----------
const CRIME_ACTIONS = [
  { id: "k_dunya", t: () => mobOn() ? (P.mob.uc ? "Gizli əməliyyat" : "Qaranlıq dünya") : "Qaranlıq tanışlar", icon: "🕶️", min: 16, special: "crime", if: () => crimeFree() && (mobOn() || mobDoor()) },
  { id: "k_rusvet", t: "Rüşvət ver", icon: "✉️", min: 16, special: "crime", if: () => crimeFree() && bribeTargets().length > 0 },
  { id: "k_rusvet_al", t: () => takeLabel(), icon: "💼", min: 18, special: "crime", if: () => crimeFree() && takeOptions().length > 0 }
];
for (const a of CRIME_ACTIONS) if (!ACTIONS.some(x => x.id === a.id)) ACTIONS.push(a);

// ---------- UI (browser only; no game randomness here) ----------
function crimeAction(a) {
  if (a.id === "k_rusvet") return bribeSheet();
  if (a.id === "k_rusvet_al") return takeSheet();
  return mobOn() ? mobHub() : doorSheet();
}
function crResult(icon, r, back) {
  log(`${icon} ${r.text}`); save();
  const s = sheet(`<div class="big">${icon}</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes || [])}</div>${(r.next || []).length ? `<div class="cr-next">${r.next.map(t => `<p>⏳ ${esc(t)}</p>`).join("")}</div>` : ""}${P.mob ? crMeters(true) : ""}<button class="btn close">Yaxşı</button>`, "t-dramatic");
  s.el.querySelector(".close").onclick = () => { s.close(); if (back && mobOn() && P.alive) back(); else renderGame(); };
}
function crMeter(t, v, cls) { return `<div class="cr-m ${cls || ""}"><span>${t}</span><i><b style="width:${clamp(v)}%"></b></i><em class="num">${Math.round(v)}</em></div>`; }
function crMeters(small) {
  const M = P.mob; if (!M) return "";
  return `<div class="cr-meters${small ? " sm" : ""}">${crMeter("Nüfuz", M.rep, "rep")}${crMeter("İsti", M.heat, "heat")}${M.uc ? crMeter("Dosye", Math.min(100, M.ev), "ev") : ""}</div>`;
}
function doorSheet() {
  const s = sheet(`<div class="big">🕶️</div><p class="q">Məhəllə çayxanasının arxa otağında həmişə işıq yanır. Orada “iş” olur. Sənə də göz qoyublar.</p>
    <div class="choices"><button data-k="job">🎒 Kiçik bir iş götür <span class="muted small">· tez pul, böyük risk</span></button><button data-k="join">🤝 “${esc(mobGangName())}” dəstəsinə qoşul</button></div>
    <p class="small muted cr-warn">Bu yol oyunda real nəticələr doğurur: polis, məhkəmə, ailə, vicdan.</p><button class="btn ghost close">Uzaq dur</button>`, "t-dramatic");
  s.el.querySelector(".close").onclick = s.close;
  s.el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
    if (!useAct(6)) return; s.close();
    if (b.dataset.k === "job") return crResult("🎒", streetJob());
    mobJoin(); traitHit("honesty", -4); traitHit("risk", 4);
    crResult("🤝", { text: `Əlini sıxdılar. Bu gündən sən “${P.mob.gang}” adamısan: hələlik küçədə, kiçik işlərdə. Yanında ${who("dəstə yoldaşı")} olacaq; səni o gətirdi.`, changes: [] }, mobHub);
  });
}
function mobHub() {
  const M = P.mob, R0 = MOB_RANKS[M.rank], rv = mobRival(), cr = crew(), sp = person("həyat yoldaşı");
  const acts = [
    ["op", "🎯", "Əməliyyat planla", "hədəf, komanda, plan"],
    M.rank >= 1 && ["turf", "🗺️", "Ərazi uğrunda", `${rv.n} ilə`],
    cr.length < crewCap() && ["rec", "👥", "Adam topla", `${cr.length}/${crewCap()}`],
    cr.length && ["pay", "💵", "Dəstəyə pay payla", fmtMoney(crewPayCost())],
    ["low", "🤫", "Başını aşağı sal", "isti azalır"],
    M.rank >= 2 && !M.uc && M.payroll < 3 && ["roll", "🏛️", "Məmuru maaşa bağla", fmtMoney(6000)],
    sp && !M.spouse && ["tell", "💬", `${sp.name}: həqiqəti danış`, "geri dönüşü yoxdur"],
    ["exit", "🚪", "Çıxış yolu", M.uc ? "əməliyyatı bitir" : "hər qapının qiyməti var"]
  ].filter(Boolean);
  const s = sheet(`<div class="cr-head"><span class="cr-badge" aria-hidden="true">${R0.icon}</span><div><small>${M.uc ? "Gizli əməliyyat · " : ""}${esc(M.gang)}</small><b>${esc(R0.t)}</b></div></div>
    ${crMeters()}
    <div class="cr-facts"><span>🗺️ ${M.turf.length ? esc(M.turf.join(", ")) : "ərazi yoxdur"}</span><span>⚔️ ${esc(rv.n)} · güc ${rv.power}${rv.feud ? ` · qan davası ${"🩸".repeat(Math.min(3, rv.feud))}` : ""}</span>${sp ? `<span>💍 ${esc(sp.name)} ${M.spouse ? "hər şeyi bilir" : "heç nə bilmir"}</span>` : ""}${M.payroll ? `<span>🏛️ maaş siyahısı: ${M.payroll}</span>` : ""}${M.customs ? "<span>🛃 gömrükdə adamın var</span>" : ""}</div>
    ${cr.length ? `<p class="sec-h">Dəstə</p><div class="cr-crew">${cr.map(c => `<div><b>${esc(c.name)}</b><small>${esc(c.note || "")}</small>${crMeter("Bacarıq", c.skill, "sk")}${crMeter("Sədaqət", c.loyal, c.loyal < 35 ? "low" : "loy")}</div>`).join("")}</div>` : ""}
    <p class="sec-h">${P.acts > 0 ? `Bu rüb ${P.acts} addım` : "Bu rübün vaxtı bitdi"}</p>
    <div class="choices">${acts.map(([k, i, t, d]) => `<button data-k="${k}" ${P.acts <= 0 && k !== "exit" && k !== "op" ? "disabled" : ""}>${i} ${esc(t)} <span class="muted small">· ${esc(d)}</span></button>`).join("")}</div>
    ${M.hist.length ? `<details class="cr-hist"><summary class="small muted">Qaranlıq salnamə</summary>${M.hist.slice(-8).reverse().map(h => `<p class="small"><b>${h.age}</b> ${esc(h.t)}</p>`).join("")}</details>` : ""}
    <button class="btn ghost close">Bağla</button>`, "t-dramatic cr-sheet");
  s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
  s.el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === "op") { s.close(); return opWizard(); }
    if (k === "exit") { s.close(); return exitSheet(); }
    if (k === "roll" && P.money < 6000) return toast("Pul çatmır");
    if (k === "pay" && P.money < crewPayCost()) return toast("Pul çatmır");
    if (!useAct(6)) return; s.close();
    const r = k === "turf" ? turfFight() : k === "rec" ? crewRecruit() : k === "pay" ? crewPay() : k === "low" ? layLow() : k === "roll" ? payrollAdd() : mobConfess();
    crResult({ turf: "🗺️", rec: "👥", pay: "💵", low: "🤫", roll: "🏛️", tell: "💬" }[k], r, mobHub);
  });
}
function opWizard() {
  const st = { tid: null, team: [], plan: null }, targets = opTargets(), cr = crew();
  const s = sheet(`<div class="cr-head"><span class="cr-badge" aria-hidden="true">🎯</span><div><small>Planlama lövhəsi</small><b>Əməliyyat</b></div></div><div id="crw"></div><button class="btn ghost close">Bağla</button>`, "t-dramatic cr-sheet");
  s.el.querySelector(".close").onclick = () => { s.close(); mobHub(); };
  const pct = v => `${Math.max(5, Math.round(v * 20) * 5 - 5)}–${Math.min(95, Math.round(v * 20) * 5 + 5)}%`;
  const draw = () => {
    const E = st.tid && st.plan ? opEstimate(st.tid, st.team, st.plan) : null;
    s.el.querySelector("#crw").innerHTML = `<p class="cr-step"><i>1</i> Hədəf</p><div class="cr-cards">${targets.map(t => `<button class="cr-card" data-t="${t.id}" aria-pressed="${st.tid === t.id}"><span class="ic" aria-hidden="true">${t.icon}</span><b>${esc(t.t)}</b><small>${esc(t.d)}</small><em>${fmtMoney(t.reward[0])}–${fmtMoney(t.reward[1])}</em></button>`).join("")}</div>
      <p class="cr-step"><i>2</i> Komanda <span class="muted small">(ən çox 3)</span></p>${cr.length ? `<div class="cr-team">${cr.map(c => `<button data-c="${c.id}" aria-pressed="${st.team.includes(c.id)}"><b>${esc(c.name)}</b><small>bacarıq ${c.skill} · sədaqət ${c.loyal}${c.loyal < 35 ? " ⚠️" : ""}</small></button>`).join("")}</div>` : `<p class="small muted">Dəstən yoxdur: tək gedəcəksən.</p>`}
      <p class="cr-step"><i>3</i> Plan</p><div class="cr-plans">${OP_PLANS.map(p => `<button data-p="${p.id}" aria-pressed="${st.plan === p.id}"><span aria-hidden="true">${p.icon}</span><b>${esc(p.t)}</b><small>${esc(p.d)}</small></button>`).join("")}</div>
      ${E ? `<div class="cr-sum"><div><small>Uğur şansı</small><b class="num">~${pct(E.p)}</b></div><div><small>Payın</small><b class="num">${fmtMoney(Math.round(E.reward[0] * (1 - E.share)))}+</b></div><div><small>İsti</small><b class="num">+${E.heat}</b></div>${E.cost ? `<div><small>Əvvəlcədən</small><b class="num">${fmtMoney(E.cost)}</b></div>` : ""}</div>${E.leak >= 0.12 ? `<p class="small cr-warn">⚠️ Komandada etibarsız adam var: sızma riski yüksəkdir.</p>` : ""}<p class="small muted">Uğursuzluq məhkəmə ilə bitə bilər. Bəzi nəticələr bir neçə rüb sonra gələcək.</p>` : `<p class="small muted">Hədəf və plan seç.</p>`}
      <button class="btn" id="crGo" ${E && P.acts > 0 && P.money >= (E ? E.cost : 0) ? "" : "disabled"} style="width:100%;margin-top:10px">${P.acts > 0 ? "Əməliyyatı başlat" : "Bu rübün vaxtı bitib"}</button>`;
    s.el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { st.tid = b.dataset.t; draw(); });
    s.el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { const id = b.dataset.c; st.team = st.team.includes(id) ? st.team.filter(x => x !== id) : st.team.length < 3 ? [...st.team, id] : st.team; draw(); });
    s.el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { st.plan = b.dataset.p; draw(); });
    const go = s.el.querySelector("#crGo"); if (go) go.onclick = () => {
      if (!useAct(6)) return;
      const r = opRun(st.tid, st.team, st.plan); save();
      const T = OP_TARGETS.find(t => t.id === st.tid);
      s.el.innerHTML = `<div class="cr-night" aria-live="polite"><p>Gecə. Hər kəs yerindədir.</p><p>Saat ikini göstərir.</p><p>İndi.</p></div>`;
      const show = () => { s.close(); crResult(r.kind === "caught" ? "🚨" : r.kind === "fail" ? "💨" : T.icon, r, mobHub); };
      const quick = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(show, quick ? 0 : 1700);
    };
  };
  draw();
}
function exitSheet() {
  const o = exitOptions();
  const s = sheet(`<div class="big">🚪</div><p class="q">Bu dünyadan çıxış var. Amma heç biri pulsuz deyil.</p><div class="choices">${o.map(x => `<button data-x="${x.id}" ${x.cost && P.money < x.cost ? "disabled" : ""}>${x.icon} ${esc(x.t)}<br><span class="muted small">${esc(x.d)}</span></button>`).join("")}</div><button class="btn ghost close">Geri</button>`, "t-dramatic");
  s.el.querySelector(".close").onclick = () => { s.close(); mobHub(); };
  s.el.querySelectorAll("[data-x]").forEach(b => b.onclick = () => {
    const x = o.find(y => y.id === b.dataset.x);
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.innerHTML = `${x.icon} Əminsən? Bir daha bas.`; return; }
    if (!useAct(6)) return; s.close(); crResult(x.icon, doExit(x.id));
  });
}
function bribeSheet() {
  const T = bribeTargets(), word = p => p >= 0.65 ? "nisbətən etibarlı" : p >= 0.5 ? "riskli" : "çox riskli";
  const s = sheet(`<div class="big">✉️</div><p class="q">Zərf hazırdır. Kimə?</p><div class="choices">${T.map(b => `<button data-b="${b.id}" ${P.money < b.cost ? "disabled" : ""}>${b.icon} ${esc(b.t)} · <span class="cr-nw">${fmtMoney(b.cost)}</span><br><span class="muted small">${esc(b.d)} · ${word(b.p)}</span></button>`).join("")}</div><p class="small muted cr-warn">Rüşvət cinayətdir: ifşa olunsa, ayrıca iş açılır.</p><button class="btn ghost close">Fikrimdən daşındım</button>`, "t-dramatic");
  s.el.querySelector(".close").onclick = s.close;
  s.el.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { if (!useAct(6)) return; s.close(); const r = bribe(b.dataset.b); crResult(r.ok ? "🤝" : "✉️", r); });
}
function takeSheet() {
  const o = takeOptions(), j = P.job;
  const intro = CAREERS[j.id].track === "law" ? "Maşının pəncərəsindən bir zərf uzanır. “Protokol lazım deyil, rəis. Hamı belə edir.”" : P.pol && P.pol.office ? "Kabinetə bir podratçı girir, masaya qalın bir qovluq qoyur. Qovluğun içində sənəd yoxdur." : "Biri sənə zərf uzadır: “Bu, sadəcə təşəkkürdür. Hamı belə edir.”";
  const s = sheet(`<div class="big">💼</div><p class="q">${esc(intro)}</p><div class="choices">${o.map(x => `<button data-o="${x.id}">💰 ${esc(x.t)} <span class="muted small cr-nw">· ${fmtMoney(x.amt[0])}–${fmtMoney(x.amt[1])}</span></button>`).join("")}<button data-o="no">🙅 Zərfi geri itələ</button></div><button class="btn ghost close">Bağla</button>`, "t-dramatic");
  s.el.querySelector(".close").onclick = s.close;
  s.el.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
    if (!useAct(6)) return; s.close();
    if (b.dataset.o === "no") { traitHit("honesty", 4); traitHit("courage", 2); return crResult("🙅", { text: pick(["Zərfi geri itələdin. Adam çiyinlərini çəkdi: “Sən bilərsən.” Axşam evə boş cibli, amma yüngül qayıtdın.", "“Mən belə işləmirəm.” Sözün ağır çıxdı. Bir həmkarın sonra qulağına pıçıldadı: “Burada uzun qalmazsan.”"]), changes: apply({ happy: 2 }) }); }
    crResult("💼", takeBribe(b.dataset.o));
  });
}
