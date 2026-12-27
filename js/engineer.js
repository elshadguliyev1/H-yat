/* Engineering: the engineer's career (Texniki Universitet → data/careers.json "muhendis"), design calculations as
   small puzzles (bridge beam, column, pump motor, dam wall with a slider), consequences that come years later
   (a crack, an accident, a court, an earthquake that tests your buildings), inventions, patents and a startup.
   State: P.eng = { rep, done:[projects], cur, idea, patents, royalty:[…], startup, lastQ }. Created lazily.
   The numbers are simplified textbook formulas (game configuration), not a design guide. */
"use strict";

FACULTIES.muhendis = { t: "Texniki Universitet (mühəndislik)", need: 58, opens: "muhendis", years: 4 };
if (!DREAMS.some(d => d.id === "muhendis")) DREAMS.push({ id: "muhendis", t: "Mühəndis", icon: "🏗️" });

function eng() { if (!P.eng) P.eng = { rep: 50, done: [], cur: null, idea: null, patents: [], royalty: [], startup: null, lastQ: null }; return P.eng; }
function isEngineer() { return !!P.job && !P.job.susp && P.job.id === "muhendis"; }
const nf = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace(".", ",");
const qKey = () => P.age * 4 + (P.q || 0);

// ---------- the project types ----------
const ENG_BEAMS = [["I-20", 55, 21], ["I-24", 80, 27], ["I-27", 105, 32], ["I-30", 140, 37], ["I-33", 180, 43], ["I-36", 230, 49], ["I-40", 300, 57], ["I-45", 390, 66], ["I-50", 500, 78], ["I-55", 640, 92], ["I-60", 800, 108]]; // ad, buraxılan moment kNm, kq/m
const ENG_COLS = [30, 35, 40, 45, 50, 55, 60, 70, 80]; // sütun tərəfi, sm
const ENG_MOTORS = [2.2, 3, 4, 5.5, 7.5, 11, 15, 18.5, 22, 30, 37, 45, 55]; // kVt
// pick around the right answer: two too weak (if they exist), the right one, one far too strong
function engAround(list, c) { const ix = [c - 2, c - 1, c, c + 3].map(i => i < 0 ? null : Math.min(i, list.length - 1)).filter(i => i != null); while (ix.length < 4 && ix[ix.length - 1] < list.length - 1) ix.push(ix[ix.length - 1] + 1); return [...new Set(ix)].sort((a, b) => a - b); }
const ENG_TYPES = {
  korpu: { t: "Piyada körpüsü", icon: "🌉", sfReq: 1.5,
    make() {
      const L = pick([10, 12, 15, 18]), b = pick([2, 2.5, 3]), q = 5, g = 2.5, w = (q + g) * b, M = w * L * L / 8, need = M / 2 * 1.5;
      const c = Math.max(0, ENG_BEAMS.findIndex(x => x[1] >= need));
      return { place: pick(["Çayın üstündən", "Dəmiryolunun üstündən", "Parkda gölün üstündən", "Magistral yolun üstündən"]), demand: M / 2, unit: "kNm",
        data: [["Aşırım (L)", L + " m"], ["En (b)", nf(b) + " m"], ["İzdiham yükü (q)", q + " kN/m²"], ["Öz çəkisi (g)", nf(g) + " kN/m²"], ["Tirlərin sayı", "2 (hər biri yarısını daşıyır)"]],
        formula: "w = (q + g) · b;  M = w · L² / 8;  bir tir üçün M/2. Tələb: tirin buraxılan momenti ≥ 1,5 × M/2",
        opts: engAround(ENG_BEAMS, c).map(i => ({ t: `${ENG_BEAMS[i][0]} polad tir · ${ENG_BEAMS[i][1]} kNm`, cap: ENG_BEAMS[i][1], price: Math.round(ENG_BEAMS[i][2] * 2.2 * L * 2) })),
        hint: `Hesabla: w = ${nf(w)} kN/m, M = ${nf(M)} kNm, bir tirə ${nf(M / 2)} kNm düşür.` };
    } },
  sutun: { t: "Yaşayış binasının sütunu", icon: "🏢", sfReq: 1.4,
    make() {
      const n = pick([7, 9, 12, 14, 16]), A = pick([16, 20, 24, 30]), p = 11, N = n * A * p, Rb = 14.5;
      const caps = ENG_COLS.map(a => Rb * a * a * 100 / 1000), c = Math.max(0, caps.findIndex(x => x >= N * 1.4));
      return { place: `${n} mərtəbəli bina`, demand: N, unit: "kN",
        data: [["Mərtəbə sayı (n)", String(n)], ["Sütunun yük sahəsi (A)", A + " m²"], ["Bir mərtəbənin yükü (p)", p + " kN/m²"], ["Betonun hesabi müqaviməti (Rb)", nf(Rb) + " N/mm²"]],
        formula: "N = n · A · p;  sütunun daşıması = Rb · a² (a mm ilə) / 1000 kN. Tələb: daşıma ≥ 1,4 × N",
        opts: engAround(ENG_COLS, c).map(i => ({ t: `${ENG_COLS[i]}×${ENG_COLS[i]} sm · ${Math.round(caps[i])} kN`, cap: caps[i], price: Math.round(ENG_COLS[i] * ENG_COLS[i] * 0.33 * n) })),
        hint: `Hesabla: N = ${n} · ${A} · ${p} = ${N} kN. 1,4 × N = ${Math.round(N * 1.4)} kN.` };
    } },
  nasos: { t: "Kənd üçün su nasosu", icon: "⚙️", sfReq: 1.15,
    make() {
      const Q = pick([0.01, 0.015, 0.02, 0.025, 0.03]), H = pick([25, 30, 40, 50, 60]), eta = 0.7, Pw = 9.81 * Q * H / eta;
      const c = Math.max(0, ENG_MOTORS.findIndex(x => x >= Pw * 1.15));
      return { place: pick(["Dağ kəndi üçün", "Bağ sahəsi üçün", "Məktəbin su çəni üçün"]), demand: Pw, unit: "kVt",
        data: [["Su sərfi (Q)", nf(Q, 3) + " m³/s"], ["Qaldırma hündürlüyü (H)", H + " m"], ["Nasosun FİƏ (η)", nf(eta, 2)], ["ρ·g", "9,81 kN/m³"]],
        formula: "N = ρ·g · Q · H / η (kVt). Tələb: mühərrik gücü ≥ 1,15 × N (ehtiyat)",
        opts: engAround(ENG_MOTORS, c).map(i => ({ t: `${nf(ENG_MOTORS[i])} kVt mühərrik`, cap: ENG_MOTORS[i], price: Math.round(180 + ENG_MOTORS[i] * 95) })),
        hint: `Hesabla: N = 9,81 · ${nf(Q, 3)} · ${H} / ${nf(eta, 2)} = ${nf(Pw)} kVt.` };
    } },
  bend: { t: "Kiçik su bəndinin divarı", icon: "🧱", sfReq: 1.5, slider: true,
    make() {
      const H = pick([6, 8, 10, 12]);
      return { place: pick(["Dağ çayının üstündə", "Suvarma kanalının başında", "Kəndin yuxarısında"]), H, demand: 1, unit: "",
        data: [["Suyun dərinliyi (H)", H + " m"], ["Betonun xüsusi çəkisi", "24 kN/m³"], ["Suyun xüsusi çəkisi", "9,81 kN/m³"], ["Divarın uzunluğu", "40 m"], ["1 m³ beton", "95 ₼"]],
        formula: "Aşmaya qarşı ehtiyat əmsalı: K = 72 · t² / (9,81 · H²). Tələb: K ≥ 1,5, amma artıq beton büdcəni yeyir",
        min: 1, max: 8, step: 0.1, start: Math.round(H * 0.3 * 10) / 10,
        hint: `İpucu: K = 1,5 üçün t² = 1,5 · 9,81 · ${H}² / 72.` };
    } }
};
const engSliderSf = (pr, t) => 72 * t * t / (9.81 * pr.H * pr.H);
const engSliderCost = (pr, t) => Math.round(t * pr.H * 40 * 95);
function engNewProject(type) {
  const E = eng(), types = Object.keys(ENG_TYPES), id = type || types[(E.done.length + (P.job ? P.job.lv : 0) + rnd(0, 3)) % types.length], T = ENG_TYPES[id];
  const pr = Object.assign({ id: "pr" + E.done.length + "_" + P.age, type: id, t: T.t, icon: T.icon, sfReq: T.sfReq, slider: !!T.slider, age: P.age }, T.make());
  if (P.job && P.job.lv >= 1 && chance(0.22)) pr.bribe = rnd(2, 6) * 1000; // a contractor's "offer": cheaper material
  pr.title = `${pr.place} ${pr.t.toLowerCase()}`.replace(/^./, c => c.toUpperCase());
  E.cur = pr; return pr;
}
// the right answer (option index, or the cheapest thickness that is safe)
function engCorrect(pr) {
  if (pr.slider) { const t = Math.sqrt(pr.sfReq * 9.81 * pr.H * pr.H / 72); return Math.ceil(t * 10 - 1e-9) / 10; }
  let best = -1; pr.opts.forEach((o, i) => { if (o.cap / pr.demand >= pr.sfReq && (best < 0 || o.price < pr.opts[best].price)) best = i; }); return best;
}
function engSf(pr, a) { return pr.slider ? engSliderSf(pr, a) : pr.opts[a].cap / pr.demand; }
// grade: optimal / ehtiyatlı (safe, costlier) / israf (wasteful) / zəif (below the code) / təhlükəli (below 1)
function engGrade(pr, a) {
  const sf = engSf(pr, a);
  if (sf < 1) return { sf, v: "təhlükəli" };
  if (sf < pr.sfReq - 1e-9) return { sf, v: "zəif" };
  const opt = pr.slider ? sf <= pr.sfReq + 0.3 : a === engCorrect(pr);
  return { sf, v: opt ? "optimal" : sf <= 2.5 ? "ehtiyatlı" : "israf" };
}
const ENG_VERDICT = { optimal: "dəqiq hesablanıb", "ehtiyatlı": "etibarlı, amma bahalı", israf: "büdcə israfı", "zəif": "?", "təhlükəli": "?" };
// the engineer signs the calculation; bribe = take the contractor's money for cheaper material
function engAnswer(a, bribe) {
  const E = eng(), pr = E.cur; if (!pr) return null;
  const g = engGrade(pr, a); let sf = g.sf, v = g.v; const ch = [];
  if (bribe && pr.bribe) { sf *= 0.7; v = sf < 1 ? "təhlükəli" : sf < pr.sfReq ? "zəif" : v; ch.push(...apply({ money: pr.bribe })); P.flags.mh_rusvet = P.age; nudge({ honesty: -6, material: 3 }); soonYears("mh_rusvet_yoxlama", 1, 4); }
  const j = P.job, sal = salaryMonthly(), rec = { id: pr.id, type: pr.type, t: pr.title, icon: pr.icon, age: P.age, sf: Math.round(sf * 100) / 100, v, bribe: !!(bribe && pr.bribe), status: "dayanır" };
  let text;
  if (v === "optimal") {
    ch.push(...apply({ money: Math.round(sal * 0.6), happy: 6 })); if (j) { j.perf = clamp(j.perf + 12); j.boss = clamp(j.boss + 5); } E.rep = clamp(E.rep + 6); nudge({ responsibility: 1, discipline: 1 });
    text = `Hesab dəqiqdir: ehtiyat əmsalı ${nf(sf, 2)}, artıq bir qəpik də yoxdur. Ekspertiza bir dəfəyə təsdiqlədi, rəhbər mükafat yazdı.`;
    P.flags.mh_ok = P.flags.mh_ok ?? P.age; if (!(P.mem || []).some(m => m.tag === "mh_ok")) remember("mh_ok", 3, `${pr.title}: hesabın dəqiq çıxdı`);
    E.ok = (E.ok || 0) + 1; if ((j && j.lv >= 2) || E.ok % 3 === 0) discoveryAdd({ kind: "mühəndislik", icon: pr.icon, t: pr.title, where: `ehtiyat əmsalı ${nf(sf, 2)}`, fate: "etibarlı" });
    soonYears("mh_yubiley", 15, 25);
  } else if (v === "ehtiyatlı") { if (j) j.perf = clamp(j.perf + 4); E.rep = clamp(E.rep + 2); ch.push(...apply({ happy: 2 })); text = `Tikili möhkəm olacaq (ehtiyat əmsalı ${nf(sf, 2)}), amma daha ucuz variant da kifayət edərdi. Ekspertiza təsdiqlədi, smetaçı isə ah çəkdi.`; }
  else if (v === "israf") { if (j) { j.perf = clamp(j.perf - 6); j.boss = clamp(j.boss - 6); j.company = clamp(j.company - 3); } E.rep = clamp(E.rep - 3); ch.push(...apply({ happy: -3 })); text = `Ehtiyat əmsalı ${nf(sf, 2)}: bu, qala divarıdır, körpü yox. Büdcə aşdı, rəhbər səni iclasda adla çəkdi.`; }
  else { // below the code: nobody notices now; the material will
    if (j) { j.perf = clamp(j.perf + 6); j.boss = clamp(j.boss + 4); } ch.push(...apply({ happy: 3 }));
    rec.crackAt = P.age + (v === "təhlükəli" ? rnd(2, 6) : rnd(4, 12)); rec.crack = chance(v === "təhlükəli" ? 0.9 : 0.55);
    remember("mh_zeif_" + pr.type, 0, `${pr.title} layihəsini imzaladın`);
    text = "Layihə ucuz çıxdı, rəhbər qənaətdən razıdır. Ekspertiza tələsirdi, rəqəmlərə baxmadan möhür vurdu. Gecə yatanda isə rəqəmlər bir də gözünün önündən keçdi…";
  }
  E.done.push(rec); E.cur = null; E.lastQ = qKey();
  engOpenFlag();
  if (E.done.length === 3) { soonYears("mh_zelzele_yaxsi", 8, 20); const s = P.sched.find(x => x.event === "mh_zelzele_yaxsi"); if (s && Interp.byId("mh_zelzele_pis") && !P.sched.some(x => x.event === "mh_zelzele_pis")) { P.sched.push({ event: "mh_zelzele_pis", day: s.day, from: "eng" }); P.sched.sort((x, y) => x.day - y.day); } }
  log(`${pr.icon} ${pr.title}: ${v === "zəif" || v === "təhlükəli" ? "layihə təsdiqləndi" : ENG_VERDICT[v]}.`);
  return { text, changes: ch, v, sf };
}
// a hidden weakness keeps this flag on (explore.json: the earthquake asks it)
function engOpenFlag() { const E = eng(); if (E.done.some(d => ["zəif", "təhlükəli"].includes(d.v) && ["dayanır", "çat", "gizlədildi"].includes(d.status))) P.flags.mh_zeif_aciq = P.flags.mh_zeif_aciq ?? P.age; else delete P.flags.mh_zeif_aciq; }
// a colleague checks the numbers: the demand is revealed, the boss notices you asked
function engHint() { const pr = eng().cur; if (!pr || pr.hinted) return null; pr.hinted = true; if (P.job) P.job.boss = clamp(P.job.boss - 3); return pr.hint; }

// ---------- inventions, patents, a startup ----------
const ENG_IDEAS = [
  { id: "panel", t: "Qum fırtınasında özünü təmizləyən günəş paneli", icon: "☀️", q: 1 },
  { id: "samovar", t: "Dəmi özü tənzimləyən ağıllı samovar", icon: "🫖", q: 0.7 },
  { id: "sungur", t: "Dənizdə neft ləkəsini yığan maqnit süngər", icon: "🧽", q: 1.2 },
  { id: "kulek", t: "Kəndlər üçün küləklə işləyən su nasosu", icon: "🌬️", q: 0.9 },
  { id: "isiq", t: "Bakteriya işığı ilə yanan küçə lampası", icon: "💡", q: 1.7, unlock: true }
];
function engIdeaWork() {
  const E = eng();
  if (!E.idea) {
    const open = ENG_IDEAS.filter(x => (!x.unlock || (E.ideaUnlock && E.ideaUnlock[x.id] != null)) && !E.patents.some(p => p.id === x.id));
    const pref = open.filter(x => x.unlock); const it = pref.length ? pref[0] : open.length ? pick(open) : pick(ENG_IDEAS);
    E.idea = { id: it.id, t: it.t, icon: it.icon, q: it.q, prog: 0, since: P.age };
    return { text: `${it.icon} Fikir gecə, çay içəndə gəldi: ${it.t.toLowerCase()}. Səhər ilk eskizləri çəkdin.`, changes: apply({ happy: 4 }) };
  }
  const I = E.idea; if (I.ready) return { text: "Prototip hazırdır. İndi patent üçün müraciət etmək lazımdır." };
  if (chance(0.12)) { I.prog = Math.max(0, I.prog - 10); const ch = apply({ money: -Math.min(200, Math.max(0, P.money)), happy: -4 }); return { text: "Prototip qısaqapanmadan yandı. Otağı tüstü bürüdü, qonşu qapını döydü. Bir addım geri.", changes: ch }; }
  const d = Math.round(rnd(6, 14) + P.st.smarts / 12 + P.tal.science / 15 + (isEngineer() ? 6 : 0));
  I.prog = Math.min(100, I.prog + d); if (I.prog >= 100) I.ready = true;
  return { text: I.ready ? `${I.icon} İşləyir! Prototip ilk dəfə sınaqdan keçdi. Əllərin titrəyirdi.` : pick(["Yeni çertyoj, yeni hesab. Hər şey bir az daha aydındır.", "Bütün həftəsonu qarajda keçdi. Prototip artıq nəsə edir.", "Səhv tapdın: iki həftəlik iş boşa getmişdi. Amma indi səbəbini bilirsən."]) + ` (${I.prog}%)`, changes: apply({ smarts: 1, happy: 1 }) };
}
const ENG_PATENT_FEE = 800;
function engPatentApply() { const I = eng().idea; if (!I || !I.ready || I.patentDue != null || P.money < ENG_PATENT_FEE) return null; P.money -= ENG_PATENT_FEE; I.patentDue = P.age + 1; log(`📜 Patent üçün müraciət etdi: ${I.t}.`); return { text: "Sənədlər patent idarəsinə getdi. Ekspertiza təxminən bir il çəkəcək.", changes: [["money", -ENG_PATENT_FEE]] }; }
// what to do with a granted patent: license (royalty), sell outright, or build a company
function engPatentUse(how) {
  const E = eng(), p = E.patents[E.patentPick]; if (!p) return null;
  let text; const ch = [];
  if (how === "lisenziya") { const y = Math.round(rnd(1500, 4000) * p.q); E.royalty.push({ t: p.t, yearly: y, left: rnd(8, 12) }); p.fate = "lisenziya"; text = `Bir zavod lisenziyanı aldı: hər il ${fmtMoney(y)} qonorar.`; }
  if (how === "sat") { const m = Math.round(rnd(8000, 20000) * p.q); ch.push(...apply({ money: m })); p.fate = "satıldı"; text = `Patenti böyük şirkət birdəfəlik aldı: ${fmtMoney(m)}. Adın isə sənədlərdə qaldı.`; }
  if (how === "startap") { if (P.money < 5000) return { err: "Startap üçün ən azı 5 000 ₼ lazımdır." }; ch.push(...apply({ money: -5000 })); E.startup = { t: p.t, icon: p.icon, val: Math.round(25000 * p.q), share: 1, age: P.age, peak: 0 }; p.fate = "startap"; text = `Öz şirkətini qurdun: kirayə otaq, iki kompüter, bir böyük xəyal.`; log(`🚀 Startap qurdu: ${p.t}.`); }
  delete E.patentPick;
  const d = (P.kesf && P.kesf.list || []).find(x => x.kind === "patent" && x.t === p.t); if (d) d.fate = p.fate;
  return { text, changes: ch };
}
function engInvestor() { const S = eng().startup; if (!S || S.share <= 0.25) return null; const m = Math.round(S.val * 0.2); S.share = Math.round((S.share - 0.2) * 100) / 100; S.val = Math.round(S.val * 1.15); const ch = apply({ money: m }); return { text: `İnvestor şirkətin 20%-ni ${fmtMoney(m)}-a aldı. İndi səhmlərin ${Math.round(S.share * 100)}%-dir.`, changes: ch }; }
function engSellStartup() { const E = eng(), S = E.startup; if (!S) return null; const m = Math.round(S.val * S.share); const ch = apply({ money: m, happy: 10 }); E.startup = null; log(`💼 Startapı satdı: ${fmtMoney(m)}.`); discoveryAdd({ kind: "patent", icon: "🚀", t: `${S.t} — şirkət`, where: "satıldı", fate: fmtMoney(m) }); return { text: `Şirkətini satdın: ${fmtMoney(m)}. Açarları təhvil verəndə ofisin divarına son dəfə baxdın.`, changes: ch }; }

// ---------- once a year: delayed consequences, the patent office, royalties, the startup ----------
function engYear() {
  if (!P.eng) return;
  const E = eng();
  // story flags set by explore.json choices close the open crack
  const open = E.done.find(d => d.id === E.crackOpen);
  if (open) {
    if (P.flags.mh_etiraf != null) { open.status = "etiraf edildi"; E.crackOpen = null; delete P.flags.mh_etiraf; }
    else if (P.flags.mh_duzeltdi != null) { open.status = "düzəldildi"; E.crackOpen = null; delete P.flags.mh_duzeltdi; }
    else if (P.flags.mh_gizletdi != null && open.status !== "gizlədildi") { open.status = "gizlədildi"; soonYears("mh_qeza", 1, 3); } // mh_qeza clears the flag itself
    else if (P.flags.mh_qeza != null && open.status === "gizlədildi") { open.status = "qəza"; E.crackOpen = null; delete P.flags.mh_qeza; }
  }
  // a weak design shows itself
  if (!E.crackOpen) {
    const d = E.done.find(x => ["zəif", "təhlükəli"].includes(x.v) && x.status === "dayanır" && x.crackAt <= P.age);
    if (d && !d.crack) { d.status = "dözdü"; d.crackAt = null; }
    else if (d && Interp.byId("mh_cat")) {
      d.status = "çat"; E.crackOpen = d.id; P.flags.mh_zeif = P.age;
      P.mem = (P.mem || []).filter(m => m.tag !== "mh_catnow"); P.mem.push({ tag: "mh_catnow", age: d.age, day: P.day, feel: -2, t: `${d.t}: illər sonra çat tapıldı` });
      if (!P.sched.some(s => s.event === "mh_cat")) { P.sched.push({ event: "mh_cat", day: Cal.addMonths(P.day, rnd(1, 9)), from: "eng" }); P.sched.sort((a, b) => a.day - b.day); }
    }
  }
  engOpenFlag();
  if (P.flags.mh_lisenziya_yox != null && isEngineer()) endJob("lisenziyası ləğv edildi");
  // the patent office
  const I = E.idea;
  if (I && I.patentDue != null && P.age >= I.patentDue) {
    if (chance(0.7 + P.st.smarts / 400)) { const p = { id: I.id, t: I.t, icon: I.icon, q: I.q, age: P.age }; E.patents.push(p); E.idea = null; E.patentPick = E.patents.length - 1; P.flags.mh_patent = P.flags.mh_patent ?? P.age; discoveryAdd({ kind: "patent", icon: I.icon, t: I.t, where: "patent", fate: "" }); remember("mh_patent", 4, `Patent: ${I.t}`); log(`📜 Patent verildi: ${I.t}!`); soonYears("mh_patent_mubahise", 2, 6); }
    else { I.patentDue = null; I.ready = false; I.prog = 60; log("📜 Patent rədd edildi: oxşar ixtira artıq qeydiyyatdadır. Fərqləndirmək lazımdır."); }
  }
  for (const r of E.royalty) if (r.left > 0) { r.left--; P.money += r.yearly; log(`💡 Lisenziya qonorarı: ${fmtMoney(r.yearly)} (${r.t}).`); }
  E.royalty = E.royalty.filter(r => r.left > 0);
  const S = E.startup;
  if (S) {
    const g = 0.6 + R() * 1.0 + (P.st.smarts - 50) / 250 + Math.min(4, P.age - S.age) * 0.03;
    S.val = Math.round(S.val * g); S.peak = Math.max(S.peak, S.val);
    if (S.val < 4000) { E.startup = null; apply({ happy: -12 }); log(`📉 Startap bağlandı: ${S.t}. Pul getdi, təcrübə qaldı.`); }
    else log(`🚀 Startap: dəyəri ${fmtMoney(S.val)} (${g >= 1 ? "böyüyür" : "çətin il"}).`);
  }
}
// a lost licence closes the engineering job market (data/careers.json → jobOptions)
if (typeof jobOptions === "function") { const jo0 = jobOptions; jobOptions = function () { const o = jo0(); return P.flags.mh_lisenziya_yox != null ? o.filter(x => x.id !== "muhendis") : o; }; }

// ---------- UI (browser only; no R() here) ----------
function engStatusWord(d) { return d.status === "dayanır" ? (["zəif", "təhlükəli"].includes(d.v) ? "dayanır" : "dayanır ✔︎") : d.status; }
function engOpen() {
  const E = eng(), I = E.idea, S = E.startup, canProj = isEngineer() && E.lastQ !== qKey();
  const s = sheet(`<div class="ribbon"><span>Mühəndislik masası</span></div><div class="big" aria-hidden="true">📐</div>
    ${isEngineer() ? `<div class="card eng-rep"><div><span>Peşə nüfuzu</span><b>${E.rep}/100</b></div><div class="meter" aria-hidden="true"><i style="width:${E.rep}%"></i></div></div>
      <div class="kx-btns"><button class="btn" id="engProj" ${!canProj || P.acts <= 0 ? "disabled" : ""}>${E.cur ? "Yarımçıq layihəyə qayıt" : "Yeni layihə götür"} · 1 fəaliyyət</button></div>${!canProj ? '<p class="small muted" style="text-align:center">Bu rübün layihəsi artıq təhvil verilib.</p>' : ""}` : ""}
    <p class="sec-h">İxtira</p><div class="card">${I ? `<b>${I.icon} ${esc(I.t)}</b><div class="meter" aria-label="Prototip ${I.prog}%"><i style="width:${I.prog}%"></i></div><small class="muted">${I.patentDue != null ? "Patent ekspertizadadır" : I.ready ? "Prototip hazırdır" : "Prototip: " + I.prog + "%"}</small>` : '<span class="muted small">Hələ fikir yoxdur. Bəlkə də ən yaxşı fikir masa arxasında yox, yolda gəlir.</span>'}
      <div class="kx-btns">${!I || (!I.ready && I.patentDue == null) ? `<button class="btn ghost" id="engIdea" ${P.acts <= 0 ? "disabled" : ""}>💡 ${I ? "Prototip üzərində işlə" : "İxtira fikri axtar"} · 1 fəaliyyət</button>` : ""}${I && I.ready && I.patentDue == null ? `<button class="btn" id="engPat" ${P.money < ENG_PATENT_FEE || P.acts <= 0 ? "disabled" : ""}>📜 Patent üçün müraciət et (${fmtMoney(ENG_PATENT_FEE)})</button>` : ""}</div></div>
    ${S ? `<p class="sec-h">Startap</p><div class="card"><b>${S.icon} ${esc(S.t)}</b><div class="small muted">Dəyəri ${fmtMoney(S.val)} · sənin payın ${Math.round(S.share * 100)}% (${fmtMoney(Math.round(S.val * S.share))})</div>
      <div class="kx-btns"><button class="btn ghost" id="engInv" ${S.share <= 0.25 || P.acts <= 0 ? "disabled" : ""}>🤝 İnvestor cəlb et (20%) · 1 fəaliyyət</button><button class="btn ghost" id="engSell" ${P.acts <= 0 ? "disabled" : ""}>💼 Şirkəti sat · 1 fəaliyyət</button></div></div>` : ""}
    ${E.royalty.length ? `<p class="sec-h">Lisenziyalar</p><div class="card small">${E.royalty.map(r => `<div>💡 ${esc(r.t)} — ildə ${fmtMoney(r.yearly)}, ${r.left} il qalıb</div>`).join("")}</div>` : ""}
    ${E.done.length ? `<p class="sec-h">İmzaladığın layihələr</p><div class="kx-list">${E.done.slice(-8).reverse().map(d => `<div><span class="i" aria-hidden="true">${d.icon}</span><span><b>${esc(d.t)}</b><small>${d.age} yaş · ${esc(ENG_VERDICT[d.v] === "?" ? "təsdiqlənib" : ENG_VERDICT[d.v])} · ${esc(engStatusWord(d))}</small></span></div>`).join("")}</div>` : ""}
    <button class="btn ghost close" style="width:100%;margin-top:14px">Bağla</button>`, "kx-sheet");
  const done = r => { save(); s.el.innerHTML = `<div class="big" aria-hidden="true">📐</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes || [])}</div><button class="btn close">Yaxşı</button>`; s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; };
  s.el.querySelector(".close").onclick = s.close;
  const b = id => s.el.querySelector(id);
  if (b("#engProj")) b("#engProj").onclick = () => { if (!E.cur) { if (!useAct(10)) return; engNewProject(); save(); } s.close(); engProjectSheet(); };
  if (b("#engIdea")) b("#engIdea").onclick = () => { if (!useAct(10)) return; done(engIdeaWork()); };
  if (b("#engPat")) b("#engPat").onclick = () => { if (!useAct(10)) return; done(engPatentApply()); };
  if (b("#engInv")) b("#engInv").onclick = () => { if (!useAct(10)) return; done(engInvestor()); };
  if (b("#engSell")) b("#engSell").onclick = () => { if (!confirm("Şirkəti indi satırsan?")) return; if (!useAct(10)) return; done(engSellStartup()); };
}
function engProjectSheet() {
  const pr = eng().cur; if (!pr) return;
  let sel = pr.slider ? pr.start : null, bribe = false, hint = pr.hinted ? pr.hint : "";
  const s = sheet(`<div class="eng"></div>`, "kx-sheet");
  const draw = () => {
    s.el.querySelector(".eng").innerHTML = `<div class="ribbon"><span>Layihə hesabı</span></div><div class="big" aria-hidden="true">${pr.icon}</div><p class="q" style="margin-bottom:12px">${esc(pr.title)}</p>
      <div class="card eng-data"><dl>${pr.data.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl><p class="eng-f">${esc(pr.formula)}</p></div>
      ${pr.slider ? `<p class="sec-h">Divarın qalınlığı</p><div class="card eng-slide"><label for="engT"><b id="engTv">${nf(sel)} m</b><span class="muted small">Beton: ${fmtMoney(engSliderCost(pr, sel))}</span></label><input type="range" id="engT" min="${pr.min}" max="${pr.max}" step="${pr.step}" value="${sel}" aria-valuetext="${nf(sel)} metr"></div>`
        : `<p class="sec-h">Hansı variantı imzalayırsan?</p><div class="choices eng-opts">${pr.opts.map((o, i) => `<button data-o="${i}" aria-pressed="${sel === i}">${esc(o.t)} <span class="muted small">· ${fmtMoney(o.price)}</span></button>`).join("")}</div>`}
      ${pr.bribe ? `<div class="card eng-bribe"><p class="small">🤝 Podratçı qulağına pıçıldadı: “Sənəddə sənin dediyin yazılacaq, amma materialı ucuzundan qoyaq. Fərqi ${fmtMoney(pr.bribe)} — sənə.”</p><div class="kx-seg"><button data-b="0" aria-pressed="${!bribe}">Rədd et</button><button data-b="1" aria-pressed="${bribe}">Razılaş</button></div></div>` : ""}
      ${hint ? `<p class="small eng-hint">🧮 ${esc(hint)}</p>` : `<button class="btn ghost" id="engHint" style="width:100%;margin-top:10px">🧮 Həmkarına yoxlat (rəhbər bunu görəcək)</button>`}
      <div class="kx-btns"><button class="btn" id="engSign" ${sel == null ? "disabled" : ""}>✍️ Hesabı imzala</button><button class="btn ghost close">Sonra</button></div>`;
    const el = s.el;
    el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
    el.querySelectorAll("[data-o]").forEach(x => x.onclick = () => { sel = +x.dataset.o; draw(); });
    el.querySelectorAll("[data-b]").forEach(x => x.onclick = () => { bribe = x.dataset.b === "1"; draw(); });
    const r = el.querySelector("#engT"); if (r) r.oninput = () => { sel = +r.value; el.querySelector("#engTv").textContent = nf(sel) + " m"; r.nextElementSibling; r.setAttribute("aria-valuetext", nf(sel) + " metr"); el.querySelector(".eng-slide .muted").textContent = "Beton: " + fmtMoney(engSliderCost(pr, sel)); };
    if (el.querySelector("#engHint")) el.querySelector("#engHint").onclick = () => { hint = engHint() || hint; save(); draw(); };
    el.querySelector("#engSign").onclick = () => { const res = engAnswer(sel, bribe); save(); el.innerHTML = `<div class="big" aria-hidden="true">${res.v === "optimal" ? "🏅" : res.v === "israf" ? "💸" : pr.icon}</div><p class="q">${esc(res.text)}</p><div class="fx">${fxChips(res.changes)}</div><button class="btn close">Yaxşı</button>`; el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; };
  };
  draw();
}
// a granted patent waits for a decision
function engPending() {
  const E = P.eng; if (!E || E.patentPick == null) return false;
  const p = E.patents[E.patentPick];
  const s = sheet(`<div class="ribbon"><span>Patent verildi</span></div><div class="big kx-glow" aria-hidden="true">${p.icon}</div><p class="q">“${esc(p.t)}” rəsmən sənin adına qeydiyyata alındı. İndi onunla nə edirsən?</p>
    <div class="choices"><button data-u="lisenziya">💡 Lisenziya sat: hər il qonorar</button><button data-u="sat">💰 Patenti birdəfəlik sat</button><button data-u="startap" ${P.money < 5000 ? "disabled" : ""}>🚀 Öz startapını qur (5 000 ₼)</button></div>`, "t-rare kx-sheet");
  s.el.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { const r = engPatentUse(b.dataset.u); if (r.err) return toast(r.err); save(); s.el.innerHTML = `<div class="big" aria-hidden="true">${p.icon}</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes)}</div><button class="btn close">Yaxşı</button>`; s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; });
  return true;
}

// ---------- the activities (Fəaliyyət) ----------
const KESF_ACTIONS = [
  { id: "kx_ekspedisiya", t: () => kxAway() ? "Ekspedisiya: vəziyyət və xəritə" : "Ekspedisiya planla", icon: "🧭", min: 18, max: 72, special: "kesf", if: () => kxAway() || (freeNow() && !isPres()), open: () => kxOpen() },
  { id: "mh_masa", t: () => isEngineer() ? "Mühəndislik masası: layihə, ixtira" : "İxtira, patent və startap", icon: "📐", min: 16, special: "kesf", open: () => engOpen(),
    if: () => freeNow() && (isEngineer() || P.st.smarts >= 55 || !!(P.eng && (P.eng.idea || P.eng.startup || P.eng.patents.length))) }
];
for (const a of KESF_ACTIONS) if (!ACTIONS.some(x => x.id === a.id)) ACTIONS.splice(ACTIONS.length - 1, 0, a); // keep "Dincəl" last
