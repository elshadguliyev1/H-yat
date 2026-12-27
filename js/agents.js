/* Avtonom NPC agentləri — insanlar oyunçunu gözləmədən öz həyatlarını yaşayır (data/events/agents.json ilə birlikdə).
   Hər NPC-yə tənbəl (lazy) bir profil verilir: p.ag = { t:[o,c,e,a,n] beş xüsusiyyət, g məqsəd, w varidat pilləsi 0–5,
   ill/biz/debt/feud vəziyyətləri, kids, met }. Profil seed+id hash-indən çıxır (R() axınını yemir, köhnə yaddaşlarda da eyni olur).
   p.mem = kiçik halqa yaddaş [{d gün, k növ, w çəki}] — kim nə vaxt kömək etdi, küsdü, borc aldı… İllər sonra geri qayıdır.
   Rüb tick-i (agentsTick): hər NPC ildə bir dəfə (hash ilə rüblərə paylanmış) "yaşayır": iş tapır/itirir, biznes açır, borca düşür,
   varlanır, xəstələnir, evlənir, uşağı olur, köçür, qohumlarla küsür/barışır. Yaxın olanların həyatı səhnəyə çevrilir (P.sched),
   uzaqdakılar həyat jurnalında bir sətir olur. Yanında: dünya vəziyyəti (WORLDCOND: canlanma/normal/durğunluq), gizli reputasiya
   (P.rep.com/pro/fam), sosial təbəqə, yaşla dəyişən ambisiyalar, ailə sirləri, qaçırılmış fürsətlər (P.missed), nəsillərarası təsir.
   Oyun təsadüfiliyi yalnız R()/rnd/chance/pick; hash yalnız profil üçündür. Bütün sahələr lazy init — köhnə yaddaşlar açılır. */
"use strict";

const agHash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const agH = k => agHash((P.seed >>> 0) + ":ag:" + k);
const agCap = s => s ? s.charAt(0).toLocaleUpperCase("az") + s.slice(1) : s;
const agById = id => id && P.people.find(x => x.id === id);

// ---------------- dünya vəziyyəti (iqtisadi tsikl) ----------------
const AG_WC = {
  boom: { t: "iqtisadi canlanma", hire: 1.2, loss: 0.6, promo: 1.15, co: 3, biz: 1.3, bizRes: 0.1 },
  normal: { t: "sabit iqtisadiyyat", hire: 1, loss: 1, promo: 1, co: 0, biz: 1, bizRes: 0 },
  recession: { t: "iqtisadi durğunluq", hire: 0.65, loss: 1.8, promo: 0.7, co: -5, biz: 0.6, bizRes: -0.12 }
};
function worldCond() { const s = (typeof P !== "undefined" && P && P.ag && P.ag.wc && P.ag.wc.s) || "normal"; return Object.assign({ s }, AG_WC[s] || AG_WC.normal); }
try { Object.defineProperty(globalThis, "WORLDCOND", { get: () => worldCond(), configurable: true }); } catch (e) { /* köhnə mühit */ }
function agWorldYear() {
  const W = P.ag.wc; W.n++;
  const r = R();
  if (W.s === "normal") W.s = r < 0.13 ? "recession" : r < 0.27 ? "boom" : "normal";
  else if (W.s === "recession") W.s = r < 0.22 + W.n * 0.1 ? "normal" : "recession";
  else W.s = r < 0.2 + W.n * 0.1 ? (R() < 0.35 ? "recession" : "normal") : "boom";
  if (W.h.length && W.h[W.h.length - 1][1] === W.s) return;
  W.n = 0; W.h.push([P.age, W.s]); if (W.h.length > 40) W.h.shift();
  if (P.age >= 16) log(W.s === "recession" ? "📉 Ölkədə iqtisadi durğunluq başladı: şirkətlər işçi götürmür, qiymətlər artır." : W.s === "boom" ? "📈 İqtisadiyyat canlanır: yeni şirkətlər açılır, iş elanları çoxalıb." : "🏦 İqtisadiyyat sakitləşdi, hər şey öz axarına qayıtdı.");
}
// career.js reads these (hiring, promotions, company health); reputation and class open doors too
function agHireMul() { if (!P || !P.ag) return 1; const r = agRep(); return worldCond().hire * (0.88 + r.pro / 420) * (1 + (agClassNow() - 2) * 0.03) * (P.agLead && P.agLead.until > P.day ? P.agLead.mul : 1); }
function agPromoMul() { return P && P.ag ? worldCond().promo * (0.9 + agRep().pro / 500) : 1; }
function agCoDrift() { return P && P.ag ? worldCond().co : 0; }

// ---------------- init ----------------
function agInit() {
  if (!P.ag) P.ag = { v: 1, wc: { s: "normal", n: 0, h: [] }, last: -1e9, cd: {}, kinds: {}, n: 0, auto: 0, pop: [], cls: [], seen: {} };
  P.agD = P.agD || {}; P.missed = P.missed || []; P.amb = P.amb || [];
  agRep();
  if (!P.agS) { const h = agH("secret") % 100; P.agS = { k: h < 30 ? "borc" : h < 60 ? "miras" : h < 80 ? "ovlad" : "xala", rev: false }; }
  return P.ag;
}
function agRep() {
  if (!P.rep) {
    const crimes = (P.stats && P.stats.crimes) || 0, rec = P.legal && P.legal.record ? P.legal.record.length : 0;
    P.rep = { com: clamp(55 - crimes * 3 - rec * 10 - (P.fall || 0) / 5), pro: clamp(50 - rec * 8), fam: 55 };
  }
  return P.rep;
}
function repAdd(k, d) { const r = agRep(); r[k] = clamp(Math.round((r[k] + d) * 10) / 10); }

// ---------------- agent profiles ----------------
const AG_SKIP = /dəstə|komanda yoldaşı|məşqçi/;
const agRole = p => !AG_SKIP.test(p.role);
const AG_GOALS = { pul: "pul qazanmaq", aile: "ailə qurmaq", xaric: "xaricə getmək", karyera: "karyera qurmaq", sakit: "sakit həyat", biznes: "öz işini qurmaq", usaq: "uşaqlarını böyütmək" };
const AG_TRW = [["maraqlı, yeniliyə açıq", "ehtiyatlı, köhnə qaydaya bağlı"], ["intizamlı", "dağınıq"], ["ünsiyyətcil", "qapalı"], ["mehriban", "sərt"], ["həssas, tez narahat olan", "soyuqqanlı"]];
function agOf(p) {
  if (p.ag) return p.ag;
  const h = i => agH(p.id + ":" + i) % 101;
  let t = [h(0), h(1), h(2), h(3), h(4)].map(v => Math.round(15 + v * 0.7));
  if (p.role === "uşaq" || p.role === "nəvə") { // the child takes something from the parent
    const tr = k => (P.tr && P.tr[k] != null ? P.tr[k] : 50);
    const fromP = [tr("independence"), tr("discipline"), tr("social"), tr("empathy"), 100 - tr("patience")];
    t = t.map((v, i) => Math.round(v * 0.5 + fromP[i] * 0.5));
  }
  const means = JOB_MEANS[p.job];
  const w = ["ana", "ata"].includes(p.role) ? clamp((means ?? 1) + 1, 0, 5) : ["nənə", "baba"].includes(p.role) ? 1 + (h(5) % 2)
    : ["qardaş", "bacı"].includes(p.role) ? clamp(Math.round(familyMeans() / 2) + 1, 0, 5) : ["uşaq", "nəvə"].includes(p.role) ? clamp(agClassNow(), 0, 5)
    : p.role === "həyat yoldaşı" ? clamp(agClassNow() + (h(5) % 3) - 1, 0, 5) : [0, 1, 1, 2, 2, 2, 3, 3, 4][h(5) % 9];
  p.ag = { t, w, met: P.age, kids: 0 };
  p.ag.g = agGoalPick(p, p.ag);
  return p.ag;
}
function agGoalPick(p, A) {
  const [o, c, , a, n] = A.t;
  if (p.age >= 60) return "sakit";
  if (p.age < 16) return o > 60 ? "xaric" : c > 60 ? "karyera" : "pul";
  const W = { pul: 18 + (A.w <= 1 ? 25 : 0), aile: p.married || p.role === "həyat yoldaşı" ? 0 : (12 + a / 4) * (p.age < 22 ? 0.4 : 1), xaric: o / 3 + (A.w <= 2 ? 8 : 0) - (p.age > 45 ? 15 : 0),
    karyera: c / 3, sakit: n / 4 + (p.age > 45 ? 15 : 0), biznes: (o + c) / 8, usaq: (p.married || p.role === "həyat yoldaşı") && p.age < 50 ? a / 4 : 0 };
  const list = Object.entries(W).filter(([, v]) => v > 0), tot = list.reduce((s, [, v]) => s + v, 0);
  let r = agH(p.id + ":g" + Math.floor(P.age / 10)) % 1000 / 1000 * tot;
  for (const [k, v] of list) { r -= v; if (r <= 0) return k; }
  return list[0][0];
}
// npcLifeTick (js/family.js) asks: how much more likely is this person to marry / move away, given who they are?
function agMul(p, what) {
  if (!P || !P.ag) return 1; const A = agOf(p);
  if (what === "marry") return A.g === "aile" ? 1.8 : A.g === "xaric" || A.g === "karyera" ? 0.7 : 1;
  if (what === "move") return A.g === "xaric" ? 3 : A.g === "sakit" ? 0.4 : 1;
  return 1;
}
const AG_RW = { ana: "anan", ata: "atan", "nənə": "nənən", baba: "baban", "qardaş": "qardaşın", "bacı": "bacın", "həyat yoldaşı": "həyat yoldaşın", dost: "dostun", "rəqib": "köhnə rəqibin",
  "həmkar": "iş yoldaşın", "qonşu": "qonşun", "keçmiş sevgili": "keçmiş sevgilin", "keçmiş həyat yoldaşı": "keçmiş həyat yoldaşın", "keçmiş dost": "köhnə dostun", "keçmiş həmkar": "keçmiş iş yoldaşın",
  "keçmiş qonşu": "köhnə qonşun", sevgili: "sevgilin", "gəlin": "gəlinin", "kürəkən": "kürəkənin", "tanış": "tanışın", "ilk sevgi": "ilk sevgin", "müəllim": "müəllimin", "keçmiş müəllim": "köhnə müəllimin", "nəvə": "nəvən", xala: "xalan", "ögey ana": "ögey anan" };
function agRw(p) { if (p.role === "uşaq") return p.g === "k" ? "oğlun" : "qızın"; return AG_RW[p.role] || "tanışın"; }
const AG_FAM = ["ana", "ata", "nənə", "baba", "qardaş", "bacı", "həyat yoldaşı", "uşaq", "gəlin", "kürəkən", "nəvə", "xala"];
const agFamily = p => AG_FAM.includes(p.role) || /^ögey /.test(p.role);
const agLocal = p => !p.moved && !(p.life && p.life.moved);
const agClose = p => p.alive && !p.role.startsWith("keçmiş") && (p.rel >= 45 || (agFamily(p) && p.rel >= 30));

// ---------------- memory ----------------
const AG_MEMV = { helped: 2, lent: 2, visited: 0.5, warm: 1, reconciled: 2, repaid: 1.5, helped_by: 0.5, argued: -1.5, betrayed: -4, forgot: -0.7, left: -3, refused: -1, unpaid: -0.5 };
const AG_MEMT = { helped: "kömək etdin", lent: "borc verdin", visited: "yanına getdin", warm: "yaxşılıq gördü", reconciled: "barışdınız", repaid: "borcunu qaytardın", helped_by: "sənə kömək etdi",
  argued: "mübahisə etdiniz", betrayed: "onu incitdin", forgot: "unutdun", left: "onu tərk etdin", refused: "imtina etdin", unpaid: "borcunu qaytarmadı" };
function agMem(p, k, w = 1) {
  if (!p || !AG_MEMV.hasOwnProperty(k)) return;
  const M = p.mem = p.mem || [], last = M[M.length - 1];
  if (last && last.k === k && P.day - last.d < 400) { last.w = Math.min(9, last.w + w); last.d = P.day; return; }
  M.push({ d: P.day, k, w }); if (M.length > 8) M.shift();
}
// how much this person trusts the player because of what happened (older memories weigh less)
function agTrust(p) { return (p.mem || []).reduce((s, m) => s + AG_MEMV[m.k] * m.w / (1 + (P.day - m.d) / 5500), 0); }
const agMemOf = (p, kinds, minYears = 0) => (p.mem || []).filter(m => [].concat(kinds).includes(m.k) && (P.day - m.d) / 365.25 >= minYears);
// hooks from engine.js / index.html / kin.js: the player's own deeds become memories
function agOnInteract(p, it) {
  if (!P.ag) agInit();
  const k = /help|support|doc|hw|house/.test(it.id) ? "helped" : /call|visit|tea|lunch|dinner|talk|memo|play|walk|park/.test(it.id) ? "visited" : "warm";
  agMem(p, k, it.cost >= 200 ? 2 : 1);
  if (k === "helped") repAdd(agFamily(p) ? "fam" : "com", 0.4);
}
function agOnSheet(p, id) {
  if (!P.ag) agInit();
  if (id === "breakup" || id === "divorce") { agMem(p, "left", 2); repAdd("fam", id === "divorce" ? -3 : 0); }
  if (id.startsWith("h:")) repAdd("fam", 2); // the memory itself is written in kidHelp (js/kin.js)
}
function agRelHook(role, d) {
  if (!P || !P.ag || Math.abs(d) < 8) return;
  for (const p of P.people) if (p.alive && p.role === role) agMem(p, d <= -20 ? "betrayed" : d < 0 ? "argued" : "warm", Math.min(3, Math.round(Math.abs(d) / 8)));
  if (d <= -12 && AG_FAM.includes(role)) repAdd("fam", -1);
}

// ---------------- social class ----------------
const AG_CLS = ["yoxsul təbəqə", "zəhmətkeş təbəqə", "orta təbəqə", "varlı təbəqə", "elit"];
function agWorth() { return Math.round(P.money + (P.assets || []).reduce((a, x) => a + (x.value || 0), 0) - (P.loans || []).reduce((a, l) => a + (l.left || 0), 0)); }
function agClassNow() {
  if (!P) return 2;
  if (P.age < 18) { const m = familyMeans(); return m <= 0 ? 0 : m <= 2 ? 1 : m <= 4 ? 2 : m === 5 ? 3 : 4; }
  const inc = (P.job && !P.job.susp ? salaryMonthly() : 0) + (typeof onPension === "function" && onPension() ? pensionMonthly() : 0);
  const worth = agWorth(), edu = P.edu.master ? 2 : P.edu.degree ? 1 : 0;
  const conn = P.people.filter(p => p.alive && p.ag && p.ag.w >= 3 && p.rel >= 50).length;
  const r = P.rep ? P.rep.com : 50;
  const s = Math.min(9, inc / 320) + edu * 1.5 + Math.max(0, Math.min(5, Math.log10(Math.max(1, worth)) - 3)) * 1.6 + Math.min(conn, 4) * 0.5 + (r - 50) / 30 - (worth < -5000 ? 2 : 0);
  return s < 2.5 ? 0 : s < 5 ? 1 : s < 8.5 ? 2 : s < 12.5 ? 3 : 4;
}
function agClassYear() {
  const c = agClassNow(), H = P.ag.cls;
  if (P.ag.cls0 == null && P.age >= 17) P.ag.cls0 = H.length ? H[0][1] : c;
  if (!H.length || H[H.length - 1][1] !== c) { H.push([P.age, c]); if (H.length > 30) H.shift(); }
  if (P.ag.cls0 != null && c - P.ag.cls0 >= 2 && P.flags.ag_mobil == null) P.flags.ag_mobil = P.age;
}

// ---------------- reputation (hidden) ----------------
function agRepYear() {
  const r = agRep(), A = P.ag;
  if (P.job && !P.job.susp && P.age >= 18) r.pro = clamp(Math.round(r.pro + (P.job.perf - r.pro) * 0.12));
  const jn = (P.jobs || []).length; if (jn > (A.jobsN ?? jn)) { const j = P.jobs[jn - 1]; if (/çıxarıl|intizam/.test(j.reason || "")) r.pro = clamp(r.pro - 8); } A.jobsN = jn;
  const rec = P.legal && P.legal.record ? P.legal.record.length : 0; if (rec > (A.recN ?? rec)) { r.com = clamp(r.com - 12); r.pro = clamp(r.pro - 8); r.fam = clamp(r.fam - 6); } A.recN = rec;
  const cr = (P.stats && P.stats.crimes) || 0; if (cr > (A.crN ?? cr)) r.com = clamp(r.com - 2 * (cr - A.crN)); A.crN = cr;
  if ((P.fall || 0) >= 50) r.com = clamp(r.com - 2);
  if ((P.loans || []).length && P.money < 0) r.com = clamp(r.com - 1); else if ((P.credit || 0) >= 75) r.pro = clamp(r.pro + 0.5);
  // gossip: talkative people spread what they remember about you
  let g = 0; for (const p of P.people) if (p.alive && p.ag && p.ag.t[2] >= 60 && agLocal(p) && p.mem) g += Math.max(-2, Math.min(2, agTrust(p))) * 0.25;
  r.com = clamp(Math.round((r.com + Math.max(-2, Math.min(2, g)) + (50 - r.com) * 0.07) * 10) / 10);
  r.pro = clamp(Math.round((r.pro + (50 - r.pro) * 0.03) * 10) / 10);
  const fam = P.people.filter(p => p.alive && agFamily(p));
  if (fam.length) r.fam = clamp(Math.round(r.fam + (fam.reduce((s, p) => s + p.rel, 0) / fam.length * 0.85 - r.fam) * 0.12));
  if (P.age >= 60 && r.com >= 80 && P.flags.ag_hormet == null) P.flags.ag_hormet = P.age;
}
const agRepWord = v => v >= 80 ? "çox hörmətli" : v >= 62 ? "hörmətli" : v >= 42 ? "adi" : v >= 25 ? "pis danışırlar" : "adı ləkələnib";

// ---------------- population: people enter and leave ----------------
function agPopulate() {
  if (P.age < 18 || inPrison() || (P.army && !P.army.done)) return;
  const live = P.people.filter(p => p.alive && !p.role.startsWith("keçmiş")).length, r = agRep();
  const emp = P.job && !P.job.susp ? P.job.employer : null;
  for (const p of P.people) if (p.alive && p.role === "həmkar" && (!emp || p.ag && p.ag.emp !== emp)) { p.role = "keçmiş həmkar"; p.note = p.ag && p.ag.emp ? p.ag.emp : p.note; }
  const here = P.abroad ? P.abroad.city : P.city;
  for (const p of P.people) if (p.alive && p.role === "qonşu" && p.ag && p.ag.city !== here) { p.role = "keçmiş qonşu"; p.note = p.ag.city; }
  if (live > 44) return;
  if (emp && P.job.id !== "biznes" && people("həmkar").length < 2 && chance(0.55)) {
    const c = addPerson("həmkar", pick(["k", "q"]), clamp(P.age + rnd(-8, 12), 19, 64), { rel: clamp(Math.round(38 + (r.pro - 50) / 3 + rnd(0, 15))) });
    agOf(c).emp = emp; c.job = jobTitle() && chance(0.6) ? jobTitle() : agJobFor(c); c.note = emp; P.ag.auto++;
    if (people("həmkar").length === 1) log(`👔 İşdə yeni bir adamla yaxınlaşdın: ${c.name}.`);
  }
  if (!people("qonşu").length && chance(0.5)) {
    const n = addPerson("qonşu", pick(["k", "q"]), clamp(P.age + rnd(-15, 25), 20, 85), { rel: clamp(Math.round(40 + (r.com - 50) / 3 + rnd(0, 12))) });
    agOf(n).city = here; P.ag.auto++;
  }
}
function agJobFor(p) { const w = agOf(p).w; return pick(KID_JOBS[w >= 3 ? "ali" : w === 2 ? (chance(0.5) ? "ali" : "peşə") : chance(0.5) ? "peşə" : "orta"]); }

// ---------------- the yearly step of one NPC ----------------
const AG_MANAGED = ["dost", "qardaş", "bacı", "keçmiş sevgili"]; // marriage and moves live in npcLifeTick (js/family.js)
const AG_ELDER = ["ana", "ata", "nənə", "baba"];
let AG_WANT = [];
const agWant = (F, p, data, pri = 1) => AG_WANT.push({ F, p, data: data || {}, pri });
function agLine(p, text) { P.ag.auto++; if (agClose(p) || (agFamily(p) && p.rel >= 20)) log(text); }
function agStep(p, A) {
  if (p.age < 16) return;
  const WC = worldCond(), [o, c, e, a, n] = A.t, r = p.role, kid = r === "uşaq", elder = AG_ELDER.includes(r), N = p.name;
  if (p.age >= 60 && A.g !== "sakit") A.g = "sakit";
  if (A.g === "aile" && (p.married || r === "həyat yoldaşı")) A.g = agGoalPick(p, A);
  if (p.moved && A.movedAt == null) A.movedAt = P.age;
  if (!p.moved && A.movedAt != null && !A.back) A.movedAt = null;
  // feuds between NPCs cool down — or are made up
  if (A.feud) {
    const q = agById(A.feud.id);
    if (!q || !q.alive) delete A.feud;
    else if (P.age - A.feud.since >= 1 && chance(0.15 + a / 300 + (q.ag ? q.ag.t[3] / 400 : 0))) { delete A.feud; if (q.ag) delete q.ag.feud; agLine(p, `🤝 ${N} və ${q.name} illərin küsülülüyündən sonra barışdılar.`); }
  }
  // health
  if (p.age >= 45 && !A.ill && chance(0.01 * (p.age / 50) * (1 + n / 200))) {
    A.ill = P.age;
    if ((elder || r === "həyat yoldaşı") && P.age >= 18 && p.rel >= 25) agWant("xeste", p, { amt: rnd(25, 90) * 100 }, 3);
    else if (!AG_MANAGED.includes(r)) agLine(p, `🏥 ${N} ağır xəstəlik keçirir.`);
    return;
  } else if (A.ill && P.age - A.ill >= 1 && chance(0.55)) delete A.ill;
  // work
  if (!kid && !elder && p.age >= 19 && p.age < 63) {
    if (!p.job) {
      if (chance(0.35 * WC.hire * (0.6 + c / 100))) { p.job = agJobFor(p); if (A.lost != null) agLine(p, `💼 ${N} yenidən işə düzəldi: ${p.job.toLowerCase()}.`); delete A.lost; P.ag.auto++; }
    } else if (!/^Öz biznesi/.test(p.job) && chance(0.022 * WC.loss * (1.5 - c / 100))) {
      A.lost = P.age; A.was = p.job; p.job = null; P.ag.auto++;
      if (r === "həmkar") { p.role = "keçmiş həmkar"; agLine(p, `📭 İş yoldaşın ${N} ixtisara düşdü.`); return; }
      if (agClose(p) && P.age >= 18 && ["dost", "qardaş", "bacı", "həyat yoldaşı", "həmkar", "qonşu"].includes(r)) agWant("issiz", p, { x: `${agCap(A.was.toLowerCase())} işindən çıxıb. ` + (WC.s === "recession" ? pick(["Şirkət ixtisara gedib. Bu il iqtisadiyyat durğundur, çoxları küçədə qaldı; onun günahı deyildi.", "Durğunluq ilidir: əvvəl bonuslar kəsildi, sonra adamlar."]) : c < 40 ? "Müdirlə yola getmədi, işə gecikmələri də yada salındı." : pick(["Şirkət sahibini dəyişdi, yeni rəhbər öz adamlarını gətirdi.", "Onun yerinə iki dəfə ucuz işləyən bir gənci götürdülər."])) });
      else agLine(p, `📭 ${N} işini itirdi.`);
      return;
    } else if (A.g === "karyera" && A.w < 5 && chance(0.05 * WC.promo * (0.5 + c / 100))) { A.w++; P.ag.auto++; agLine(p, `📈 ${N} işində yüksəldi.`); }
  }
  if (p.age >= 22 && !kid) {
    // business: started by the bold, decided by discipline, the market and luck
    if (!A.biz && !elder && p.age <= 56 && A.w >= 1 && (A.g === "biznes" || o > 68) && chance(0.035 * WC.biz)) {
      A.biz = { since: P.age, t: pick(BIZ_IDEAS) }; P.ag.auto++;
      if (agClose(p) && P.age >= 20 && P.money >= 1500 && !inPrison() && !(P.agD.biz && P.agD.biz.inv != null && !P.agD.biz.done)) agWant("biz", p, { amt: Math.max(1000, Math.round(Math.min(P.money * 0.6, 3000 + A.w * 3000) / 500) * 500), x: A.biz.t });
      else agLine(p, `🏪 ${N} öz işini açdı: ${A.biz.t}.`);
      return;
    }
    if (A.biz && A.biz.res == null && P.age - A.biz.since >= 2 && chance(0.6)) {
      const f = agFate(c / 100, 0.5 + WC.bizRes * 2.5, 0.02);
      A.biz.res = f.ok ? "ok" : "fail"; A.biz.why = f.why; P.ag.auto++;
      if (f.ok) { A.w = Math.min(5, A.w + 2); p.job = "Öz biznesi: " + A.biz.t; if (A.w >= 4 && agClose(p) && P.age >= 18) agWant("varl", p, { x: (f.why === "luck" ? `Açdığı ${A.biz.t} əvvəl heç kimin inanmadığı bir işdi; sonra birdən tutdu.` : `Açdığı ${A.biz.t} iki ildə ayağa qalxdı: səhərdən gecəyə qədər işləyirdi.`) + " " + agRichLine(p) }); else agLine(p, `🏪 ${gen(N)} ${A.biz.t} işi yaxşı gedir.`); }
      else { A.w = Math.max(0, A.w - 1); A.debt = A.debt || rnd(20, 80) * 100; agLine(p, `📉 ${gen(N)} ${A.biz.t} işi bağlandı${WC.s === "recession" ? ": bazar durğun idi" : ""}.`); }
      if (P.agD.biz && P.agD.biz.id === p.id && P.agD.biz.inv != null && !P.agD.biz.done) { P.agD.biz.res = A.biz.res; P.agD.biz.why = A.biz.why; agWant("bizr", p, { x: f.ok ? `İş tutdu: müştəri var, hesab müsbətdir. ${N} gülə-gülə hesabatı qarşına qoydu.` : `İş batdı. Kassada pul yox, anbarda borc. ${N} gözlərini yerdən qaldırmır.` }, 3); }
      return;
    }
    if ((A.g === "pul" || o > 60) && A.w < 5 && chance(0.012)) { A.w++; P.ag.auto++; if (A.w >= 4 && agClose(p) && P.age >= 18) agWant("varl", p, { x: pick(["Vaxtında aldığı torpağın qiyməti birdən bir neçə dəfə artdı.", "Xaricdə illərlə yığdığı pulla qayıdıb tikinti işinə girdi.", "Kiçik bir sexdən başlayıb indi bütün rayonu təmin edir."]) + " " + agRichLine(p) }); return; }
    if (A.w <= 2 && !A.debt && chance(0.028 + n / 2500 + (WC.s === "recession" ? 0.03 : 0) - c / 4000)) {
      A.debt = rnd(3, 25) * 100; P.ag.auto++;
      const why = !p.job ? "İşini itirəndən bəri evə çörək aparmağa pul tapmır." : A.ill ? "Müalicəyə pul lazımdır, dərmanlar bahadır." : pick(["Kirayəni üç aydır ödəyə bilmir.", "Bankdan götürdüyü kredit boğazına çıxıb.", "Uşağının əməliyyatı var, növbə gözləməyə vaxt yoxdur."]);
      if (["qonşu", "dost", "qardaş", "bacı", "həmkar", "keçmiş dost", "kürəkən", "gəlin"].includes(r) && P.age >= 20 && P.money >= A.debt && p.rel >= 40 && chance(0.6) && agRep().com >= 30 && !inPrison() && !(P.agD.loan && !P.agD.loan.done)) agWant("borc", p, { amt: A.debt, x: why });
      return;
    }
    if (A.debt && chance(0.25 + c / 400)) { delete A.debt; if (A.w < 1) A.w = 1; }
  }
  // family life of people the other ticks don't cover
  if (!AG_MANAGED.includes(r) && !kid && !elder && r !== "həyat yoldaşı" && !p.married && p.age >= 21 && p.age <= 45 && chance(0.05 * agMul(p, "marry"))) {
    p.married = P.age; P.ag.auto++;
    if (/keçmiş (sevgili|həyat yoldaşı)/.test(r) || r === "ilk sevgi") agWant("ex", p, { x: agExLine() }); else agLine(p, `💍 ${N} evləndi.`);
    return;
  }
  if (/keçmiş sevgili/.test(r) && p.married === P.age - 1 && !A.exSeen) { A.exSeen = true; agWant("ex", p, { x: agExLine() }); }
  if ((p.married || r === "həyat yoldaşı") && !kid && r !== "həyat yoldaşı" && p.age <= 42 && A.kids < 3 && chance(A.kids ? 0.08 : 0.15)) { A.kids++; P.ag.auto++; agLine(p, `👶 ${gen(N)} ${chance(0.5) ? "oğlu" : "qızı"} oldu.`); return; }
  // people leave: neighbours and colleagues move on
  if ((r === "qonşu" || r === "həmkar") && chance(0.035 * (A.g === "xaric" ? 2.2 : 1))) { const to = A.g === "xaric" ? pick(KID_CITIES.slice(3)) : pick(KID_CITIES); p.role = "keçmiş " + r; p.note = to.replace(/(y?a|y?ə)$/, "") + " köçüb"; P.ag.auto++; agLine(p, `🧳 ${N} ${to} köçdü.`); return; }
  // emigrants come back
  if (p.moved && A.movedAt != null && !A.back && /Almaniya|Kanada|Dubay|Moskva|İstanbul/.test(p.moved) && P.age - A.movedAt >= 4 && chance(0.06 + (A.w <= 1 ? 0.04 : 0))) {
    A.back = P.age; const yrs = P.age - A.movedAt, from = p.moved; p.moved = null; P.ag.auto++;
    const good = A.w >= 3 || chance(0.4); if (good) A.w = Math.min(5, A.w + 1);
    if (agClose(p) || agFamily(p)) agWant("qayid", p, { y: yrs, x: good ? `Qürbət illəri ona yaraşıb: danışığında yad sözlər, əlində hədiyyələr.` : `Çamadanı yüngül, gözləri yorğun. Deyir ki, orada da həyat asan deyilmiş.` });
    else agLine(p, `🛬 ${N} ${yrs} ildən sonra vətənə qayıtdı.`);
    return;
  }
  // arguments inside the family: inheritance, words at a wedding, a mother-in-law and a daughter-in-law…
  if (!A.feud && (agFamily(p) || r === "dost") && p.age >= 18 && chance(0.012 + n / 3000 - a / 5000)) {
    const others = P.people.filter(q => q !== p && q.alive && q.age >= 18 && agFamily(q) && !(q.ag && q.ag.feud) && agLocal(q));
    if (others.length) {
      const q = pick(others), B = agOf(q);
      A.feud = { id: q.id, since: P.age }; B.feud = { id: p.id, since: P.age }; P.ag.auto++;
      const pair = [r, q.role].sort().join("+");
      const why = pair === "ana+ata" ? "Atanla anan arasında soyuqluq düşüb: pul söhbəti, köhnə incikliklər, iyirmi ilin yorğunluğu." : (r === "gəlin" || q.role === "gəlin") && (AG_ELDER.includes(r) || AG_ELDER.includes(q.role)) ? "Gəlinlə qayınana arasında mətbəx söhbəti böyüyüb küsülülüyə çevrilib." : elder || AG_ELDER.includes(q.role) ? "Köhnə ev, miras söhbəti: kim nəyi haqq edir, kim nə vaxt kömək edib." : pick(["Toyda deyilmiş bir söz unudulmayıb.", "Borc məsələsi: biri verib, o biri «hədiyyə idi» deyir.", "Uşaqların tərbiyəsi üstündə başlayan söhbət qışqırıqla bitib."]);
      if (p.rel >= 35 && q.rel >= 35 && P.age >= 16) agWant("dava", p, { q: q.id, y: q.name, x: why });
      else agLine(p, `⚡ ${N} və ${q.name} küsüblər.`);
    }
  }
}

const agRichLine = p => agFamily(p) ? "Ailə məclislərində indi hamı onun sözünə qulaq asır, qohumlar məsləhəti ondan soruşur." : "Bir vaxtlar səninlə eyni yerdən başlayan adam yeni maşınından düşüb sənə əl edir.";
const agExLine = () => person("həyat yoldaşı") ? "Sən də öz evindəsən, öz həyatındasan. Amma ürəyində nəsə yerindən tərpəndi." : "Sən isə hələ də təksən. Bir anlıq köhnə küçələr, köhnə mahnılar yadına düşdü.";
// ---------------- merit + structure + hidden luck ----------------
// returns which of the three decided it, so the game can explain the outcome afterwards
function agFate(merit, struct, base = 0) {
  const luck = R(), s = base + 0.5 * merit + 0.3 * struct + 0.2 * luck, ok = s >= 0.5;
  const parts = [["merit", (merit - 0.5) * 0.5], ["struct", (struct - 0.5) * 0.3], ["luck", (luck - 0.5) * 0.2 + (ok !== (luck >= 0.5) ? -1 : 0)]];
  parts.sort((x, y) => ok ? y[1] - x[1] : x[1] - y[1]);
  return { ok, why: parts[0][0], luck };
}
const AG_WHY = {
  biz: { ok: { merit: "Səbəb sadə idi: o, intizamla işləyirdi, hesabı hər gün özü yoxlayırdı.", struct: "Bazar da kömək etdi: iqtisadiyyat canlanırdı, insanlar pul xərcləyirdi.", luck: "Düzünü desək, şans gətirdi: tam lazım olan vaxt yanlarında yeni bir yol çəkildi, müştəri axdı." },
    fail: { merit: "Səbəb içəridə idi: hesab-kitab dağınıq idi, xərclər gəliri yeyirdi.", struct: "Səbəb bazar idi: durğunluq ilində heç kim artıq pul xərcləmirdi. Yaxşı fikir pis vaxta düşdü.", luck: "Bəzən heç kim günahkar deyil: qonşu küçədə daha böyük bir şəbəkə açıldı və müştərilər ora axdı." } }
};

// ---------------- the player's own world: scenes that come from the state of life ----------------
const AG_COOL = { varl: 8, biz: 6, bizr: 0, borc: 7, borcq: 0, borcu: 0, issiz: 7, xeste: 3, qayid: 4, qdost: 12, ex: 10, sirket: 8, sirket2: 0, haqsiz: 7, mezun: 99, tenha: 15, sans: 12, yaxsi: 7, xeyanet: 12, kin: 8, dava: 10, usaq: 0, tanis: 5, geri: 0, amb: 0, xat: 6, pesman: 8, sirr: 99 };
const AG_EVENT = F => F === "amb" ? "npc_ag_amb" + P.agD.amb.m : F === "sirr" ? "npc_ag_sirr_" + P.agS.k : "npc_ag_" + F;
function agSched(F, p, data, months) {
  if (F === "amb") P.agD.amb = data;
  const ev = AG_EVENT(F);
  if (P.sched.some(s => s.event === ev)) return false;
  if (typeof Interp !== "undefined" && !Interp.byId(ev)) return false;
  P.npcFlags = P.npcFlags || {};
  if (p) P.npcFlags["ag_" + F] = p.id;
  if (F !== "amb") P.agD[F] = Object.assign({ id: p ? p.id : null, day: P.day }, data || {});
  P.sched.push({ event: ev, day: Cal.addMonths(P.day, months ?? rnd(1, 7)), from: "ag" }); P.sched.sort((a, b) => a.day - b.day);
  const A = P.ag; A.cd[F] = P.age; A.n++; A.kinds[F] = (A.kinds[F] || 0) + 1;
  if (!["amb", "sirr", "bizr", "borcq", "borcu", "geri", "sirket2"].includes(F)) A.last = P.day;
  return true;
}
const AG_HEAVY = new Set(["biz", "xeste", "sirket", "haqsiz", "mezun", "xeyanet", "sirr"]);
const agCooled = F => P.ag.cd[F] == null || P.age - P.ag.cd[F] >= AG_COOL[F];
function agScenes(yearly) {
  const A = P.ag, adult = P.age >= 18, free = !inPrison() && !(P.army && !P.army.done);
  let want = AG_WANT; AG_WANT = [];
  if (yearly && free) agWorldScenes(want, adult);
  if (!free) return;
  for (const w of want) w.pri = w.pri || 1;
  // a heavy stretch: only what cannot wait, and nothing dramatic on top of two heavy years in a row
  const T = P.toneLog || {}, heavy = (T[P.age] || 0) >= 1 || (T[P.age - 1] || 0) >= 2, worn = (T[P.age - 1] || 0) >= 2 && (T[P.age - 2] || 0) >= 2;
  if (heavy) want = want.filter(w => w.pri >= 3 && !(worn && AG_HEAVY.has(w.F)));
  const ok = want.filter(w => agCooled(w.F) && (!w.p || w.p.alive) && (w.pri >= 3 || P.day - A.last >= 300));
  if (!ok.length) return;
  // the most important first; among equals, the seeded dice
  const top = Math.max(...ok.map(w => w.pri)), best = ok.filter(w => w.pri === top), w = best[Math.floor(R() * best.length)];
  agSched(w.F, w.p, w.data);
}
function agWorldScenes(want, adult) {
  const A = P.ag, WC = worldCond(), live = P.people.filter(p => p.alive);
  // ambitions re-form at 15, 25, 40, 60
  for (const m of [15, 25, 40, 60]) if (P.age === m && !P.amb.some(x => x.m === m)) want.push({ F: "amb", data: agAmbVerdict(m), pri: 4 });
  if (P.age === 75 && P.amb.length && !P.amb[P.amb.length - 1].res) { const a = P.amb[P.amb.length - 1]; agAmbVerdict(75); log(a.res === "no" ? `🍂 ${a.m} yaşında ${AG_AMB[a.k].t} istəyirdin. Bu arzu yarımçıq qaldı.` : `🌅 ${a.m} yaşındakı arzun — ${AG_AMB[a.k].t} — gerçəkləşdi.`); }
  // a family secret, revealed at a meaningful moment
  const S = P.agS; if (!S.rev && adult) { const s = agSecretMoment(); if (s) want.push({ F: "sirr", p: s.p, data: s.data, pri: 4 }); }
  // delayed consequences of the player's own decisions
  const L = P.agD.loan; if (L && L.lent && !L.done && P.age - L.at >= L.wait) { const p = agById(L.id); if (p && p.alive) { L.done = true; const f = agFate(((p.ag.t[1] + p.ag.t[3]) / 200 + Math.max(-0.3, Math.min(0.3, agTrust(p) / 10))) * (p.ag.w >= 2 ? 1 : 0.7), agRep().com / 100); L.paid = f.ok; want.push({ F: f.ok ? "borcq" : "borcu", p, data: { amt: L.lent, y: P.age - L.at }, pri: 3 }); } else if (!p || !p.alive) L.done = true; }
  const O = P.agD.owe; if (O && !O.done && P.age - O.at >= 2) { const p = agById(O.id); if (p && p.alive && chance(0.5)) want.push({ F: "geri", p, data: { amt: O.amt, y: P.age - O.from, x: O.asked ? "Bu, ikinci dəfədir soruşur; səsində artıq səbr qalmayıb." : "" }, pri: 3 }); else if (!p || !p.alive) O.done = true; }
  const B = P.agD.biz; if (B && B.inv == null && !B.done && !B.missed) { const p = agById(B.id); if (p && p.ag && p.ag.biz && p.ag.biz.res === "ok") { B.missed = true; P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${gen(p.name)} ${p.ag.biz.t} işinə ortaq olmadın. O iş indi böyüyüb.`, src: "ag" }); } }
  if (!adult) {
    for (const p of live) if (p.ag && p.ag.feud && P.age >= 14 && agFamily(p) && p.rel >= 45 && chance(0.1)) { const q = agById(p.ag.feud.id); if (q && q.alive) want.push({ F: "dava", p, data: { q: q.id, y: q.name, x: "Böyüklər küsüb, sən isə arada qalmısan." } }); break; }
    return;
  }
  const job = P.job && !P.job.susp ? P.job : null, plainTrack = job && !["military", "law", "rescue", "business", "politics", "sport"].includes(CAREERS[job.id].track) && !teamOn();
  // the employer is in trouble: a colleague whispers first
  if (plainTrack && job.company < 30 && (WC.s === "recession" || job.company < 18) && chance(0.35)) { const c = people("həmkar")[0]; want.push({ F: "sirket", p: c || null, data: { x: pick(["Deyirlər, sahiblər şirkəti satmaq istəyir.", "Mühasibatlıqdan eşitdim: bankla problem var, hesablar dondurulub.", "İki şöbəni artıq bağladılar. Növbə bizimkidir."]) }, pri: 2 }); }
  // hard work overlooked: a favourite gets the post
  if (plainTrack && job.perf >= 68 && (job.lvYears || 0) >= 2 && job.lv < CAREERS[job.id].lv.length - 1 && chance(0.18)) { const c = people("həmkar").sort((a, b) => a.rel - b.rel)[0]; if (c) want.push({ F: "haqsiz", p: c, data: { x: pick(["Sonradan öyrəndin: o, müdirin bacısı oğludur.", "Müdirlə hər həftəsonu balığa gedirlər. Qərar orada, qayığın içində verilib.", "Hesabatları sən yazırdın, təqdimatı isə o edirdi. Yuxarıda yalnız onun üzünü görürdülər."]) }, pri: 2 }); }
  // a graduate in a bad year
  if (P.edu.degree && !job && P.age <= 27 && WC.s === "recession" && !P.flags.ag_mezun) want.push({ F: "mezun", data: { x: "Bu il iqtisadiyyat durğundur: şirkətlər işçi götürmür, əksinə, ixtisar edir. Kursundan iyirmi nəfərdən cəmi üçü iş tapıb, onların da ikisi tanışlıqla." }, pri: 2 });
  // rich but lonely / poor but someone believes in you
  const cls = agClassNow(), closeN = live.filter(p => p.rel >= 60 && !p.role.startsWith("keçmiş")).length;
  if (cls >= 3 && P.age >= 38 && closeN <= 1 && chance(0.3)) want.push({ F: "tenha", data: { x: (closeN ? "Bir nəfərdən başqa heç kim zəng etmir." : "Axırıncı dəfə kiminsə sənə «necəsən?» dediyini xatırlamırsan.") + " " + ["Ad günün də sakit keçdi: bankdan bir təbrik mesajı, vəssalam.", "Bayram süfrəsini yenə tək açdın.", "Qonşu evdən gələn gülüş səsləri divardan keçib sənə çatır."][agH("tenha" + P.age) % 3] } });
  if (cls <= 1 && P.age <= 45 && chance(0.12)) { const b = live.filter(p => p.ag && p.ag.w >= 3 && agTrust(p) >= 0 && p.rel >= 40 && !agFamily(p)).sort((a, b) => agTrust(b) - agTrust(a))[0] || live.find(p => p.role === "keçmiş müəllim" && p.age < 80); if (b && agRep().com >= 45) want.push({ F: "sans", p: b, data: {} }); }
  // a kindness returns when you are down
  const down = P.money < 0 || (!job && P.age < 60 && !["uni", "magistr"].includes(P.edu.stage)) || P.st.health < 35;
  if (down) { const h = live.filter(p => p.ag && !agFamily(p) && agMemOf(p, ["helped", "lent"], 2).reduce((s, m) => s + m.w, 0) >= 2 && agTrust(p) > 1.5).sort((a, b) => agTrust(b) - agTrust(a))[0]; if (h && chance(0.5)) { const m = agMemOf(h, ["helped", "lent"], 2)[0]; want.push({ F: "yaxsi", p: h, data: { y: Math.max(2, Math.round((P.day - m.d) / 365.25)), x: m.k === "lent" ? `çətin günündə ${dat(h.name)} borc vermişdin` : `${dat(h.name)} ən lazım olan vaxt kömək etmişdin`, k: P.money < 0 ? "pul" : !job ? "is" : "saglam" }, pri: 2 }); } }
  // a trusted friend betrays
  const trait = (P.tr && P.tr.loyalty) || 50;
  for (const p of live) if ((p.role === "dost" || p.role === "həmkar") && p.ag && p.ag.t[3] < 38 && p.rel >= 55 && (job || P.money > 3000) && chance(0.04 * (trait > 60 ? 1 : 0.8))) { want.push({ F: "xeyanet", p, data: { x: job && job.id === "biznes" ? `${p.name} sənin ən böyük müştərini öz yeni şirkətinə apardı. Müqaviləni sənin ofisində, sənin çayını içə-içə hazırlayıbmış.` : job ? `${p.name} sənin hazırladığın layihəni müdirə öz adı ilə təqdim edib. İclasda hamı onu təbrik edirdi.` : `${p.name} sənin ona etibar etdiyin sirri bir məclisdə hamıya danışıb. Gülüşmələr indi də qulağındadır.` } }); break; }
  // an old argument resurfaces
  for (const p of live) { const m = agMemOf(p, ["argued", "betrayed", "left", "refused"], 5); if (m.length && p.rel < 55 && !p.role.startsWith("keçmiş həmkar") && chance(0.08)) { want.push({ F: "kin", p, data: { y: Math.round((P.day - m[m.length - 1].d) / 365.25), x: pick(["Bir toy məclisində", "Bayram süfrəsində", "Bir yas mərasimindən sonra çay süfrəsində"]), k: m[m.length - 1].k } }); break; } }
  // a childhood friend comes back
  if (P.age >= 28) { const f = live.find(p => ["dost", "keçmiş dost"].includes(p.role) && p.ag && p.ag.met <= 14 && !p.ag.qd && (p.rel < 45 || p.role === "keçmiş dost")); if (f && chance(0.07)) { f.ag.qd = true; want.push({ F: "qdost", p: f, data: { y: f.ag.met, x: agLifeOf(f) } }); } }
  // a child chooses a different road
  for (const k of live.filter(p => p.role === "uşaq" && p.age >= 15 && p.age <= 17 && !(p.ag && p.ag.amb))) { const K = agOf(k); const g = agKidAmb(k); K.amb = g.k; if (g.diff) { want.push({ F: "usaq", p: k, data: { x: g.say, k: g.k }, pri: 2 }); break; } }
  // single and someone introduces you
  if (P.age >= 20 && P.age <= 45 && !person("həyat yoldaşı") && !person("sevgili") && chance(0.12)) { const m = live.filter(p => ["dost", "həmkar", "qonşu", "ana", "bacı", "xala"].includes(p.role) && p.rel >= 50).sort((a, b) => b.rel - a.rel)[0]; if (m) want.push({ F: "tanis", p: m, data: { x: NAMES[P.g === "k" ? "q" : "k"][agH("tanis" + P.age) % NAMES[P.g === "k" ? "q" : "k"].length] } }); }
  // old age: memories and the roads not taken
  if (P.age >= 66 && chance(0.4)) { const x = agNostalgia(); if (x) want.push({ F: "xat", data: { x } }); }
  if (P.age >= 62 && P.missed.some(agMissBig) && chance(0.35)) { const m = P.missed.filter(agMissBig)[0]; want.push({ F: "pesman", data: { x: m.t, i: P.missed.indexOf(m) } }); }
}
// a short "what became of them" line for a person (job, family, city)
function agLifeOf(p) {
  const A = agOf(p), bits = [];
  bits.push(p.job ? `İndi ${p.job.toLowerCase().replace(/^öz biznesi: /, "öz işi var: ")}` : "İşi yoxdur");
  if (p.married) bits.push(A.kids ? `evlidir, ${A.kids} uşağı var` : "evlidir"); else bits.push("hələ subaydır");
  if (A.back != null) bits.push("xaricdən qayıdıb");
  return bits.join(", ") + ".";
}
// a teenager's own dream — sometimes not the one the parent had in mind
function agKidAmb(k) {
  const A = agOf(k), [o, c] = A.t, pj = P.job ? CAREERS[P.job.id] : null, h = agH(k.id + ":amb") % 6;
  const opts = [
    { k: "usta", say: "Mən universitetə getmək istəmirəm. Usta olmaq istəyirəm: öz əlimlə iş görmək, öz pulumu qazanmaq.", w: c < 50 ? 2 : 1 },
    { k: "xaric", say: "Mən xaricə oxumağa gedəcəyəm. Burada mənim üçün gələcək görmürəm.", w: o > 60 ? 3 : 1 },
    { k: "sənət", say: "Mən aktyor olmaq istəyirəm. Bilirəm, deyəcəksiniz ki, bu iş deyil. Amma mən başqa heç nə istəmirəm.", w: o > 70 ? 2 : 0.6 },
    { k: "biznes", say: "Oxumaq vaxt itkisidir. Mən indidən ticarətə başlayacağam, otuz yaşında öz şirkətim olacaq.", w: c > 55 && o > 50 ? 2 : 0.7 },
    { k: "ali", say: pj && pj.track !== "business" ? `Mən də sənin kimi ${CAREERS[P.job.id].lv[0].toLowerCase()} olmaq istəyirəm.` : "Mən həkim olmaq istəyirəm. Universitetə hazırlaşacağam.", w: c > 60 ? 3 : 1.5 },
    { k: "sakit", say: "Bilmirəm kim olmaq istəyirəm. Hamı soruşur, mən isə bilmirəm. Bu pisdir?", w: 1 }
  ];
  const tot = opts.reduce((s, x) => s + x.w, 0); let r = (agH(k.id + ":ambr") % 1000) / 1000 * tot, pickO = opts[h];
  for (const x of opts) { r -= x.w; if (r <= 0) { pickO = x; break; } }
  const diff = pickO.k !== "ali" || !pj; // a different road from the parent's
  return Object.assign({ diff: pickO.k === "ali" ? false : diff }, pickO);
}
// kin.js asks: how the family's class, name and the child's own dream change a child's odds
function agKidEdge(k, what) {
  if (!P || !P.ag) return what === "job" ? 1 : 0;
  const cls = agClassNow(), r = agRep(), A = agOf(k), amb = A.amb, sup = A.sup;
  if (what === "job") return clamp((0.85 + cls * 0.06 + (r.com - 50) / 300 + (r.pro - 50) / 400) * worldCond().hire * (sup ? 1.1 : 1), 0.4, 1.6);
  if (what === "peşə") return amb === "usta" ? 0.25 : 0;
  let e = (cls - 2) * 0.06 + (r.com - 50) / 600 + (agWorth() < -5000 ? -0.08 : 0);
  if (amb === "usta" || amb === "biznes") e -= sup ? 0.3 : 0.1; if (amb === "ali") e += 0.1; if (A.forced) e += 0.05;
  return e;
}

// ---------------- ambitions by age ----------------
const AG_AMB = {
  uni: { t: "yaxşı universitetə girmək", ok: () => !!P.edu.degree || ["uni", "magistr"].includes(P.edu.stage) },
  pul: { t: "tez pul qazanmaq", ok: () => agWorth() >= 30000 + P.age * 500 },
  sohret: { t: "məşhur olmaq", ok: () => P.fame >= 25 || (P.stats && P.stats.maxFollowers >= 10000) },
  xaric: { t: "xaricdə yaşamaq", ok: () => !!P.abroad || !!P.emig || (P.stats && P.stats.countries > 0) },
  karyera: { t: "karyerada yüksəlmək", ok: () => (P.job && P.job.lv >= 2) || (P.careerHist || []).filter(h => h.kind === "promo").length >= 2 },
  aile: { t: "ailə qurmaq", ok: () => P.flags.evli != null && P.people.some(p => p.role === "uşaq") },
  biznes: { t: "öz işini qurmaq", ok: () => (P.job && P.job.id === "biznes") || (P.jobs || []).some(j => j.id === "biznes") || (P.assets || []).some(a => a.type === "biznes" || a.type === "mağaza") },
  ev: { t: "öz evinə sahib olmaq", ok: () => (P.assets || []).some(a => a.type === "ev" || a.type === "menzil" || a.home) },
  usaqlar: { t: "övladlarını ayağa qaldırmaq", ok: () => { const k = P.people.filter(p => p.role === "uşaq" && p.alive && p.age >= 20); return k.length > 0 && k.every(x => x.job || (x.life && x.life.edu === "ali")); } },
  sakit: { t: "sakit, borcsuz həyat", ok: () => P.st.happy >= 60 && !(P.loans || []).length && P.money >= 0 },
  neve: { t: "nəvələri qucağına almaq", ok: () => P.people.some(p => p.role === "nəvə") },
  baris: { t: "küsülü olduqlarınla barışmaq", ok: () => !P.people.some(p => p.alive && agMemOf(p, ["argued", "betrayed", "left"]).length && p.rel < 35) },
  saglam: { t: "sağlam qocalmaq", ok: () => P.st.health >= 55 },
  miras: { t: "övladlara bir şey qoyub getmək", ok: () => agWorth() > 20000 && P.people.some(p => p.role === "uşaq" && p.alive) }
};
function agAmbVerdict(m) {
  const prev = P.amb[P.amb.length - 1];
  let ver = "";
  if (prev && !prev.res) {
    const D = AG_AMB[prev.k], done = D && D.ok();
    prev.res = done ? (P.st.happy < 45 ? "bos" : "ok") : "no";
    ver = prev.res === "ok" ? `${prev.m} yaşında ${D.t} istəyirdin. Bacardın. Bu, kiçik iş deyildi.` : prev.res === "bos" ? `${prev.m} yaşında ${D.t} istəyirdin və buna çatdın. Amma nədənsə sevinc gözlədiyin kimi gəlmədi: zirvədə bir boşluq var.` : `${prev.m} yaşında ${D.t} istəyirdin. Alınmadı. Hərdən gecələr bu barədə düşünürsən.`;
    if (prev.res === "no") P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${prev.m} yaşında ${D.t} istəyirdin, amma həyat başqa yola apardı.`, src: "amb" });
  }
  return { m, ver: ver || (m === 15 ? "On beş yaş: dünyanın sənə nə qədər böyük göründüyü yaş." : "Arxada qalan illərə baxıb irəliyə nə istədiyini düşünürsən.") };
}

// ---------------- family secrets ----------------
function agSecretMoment() {
  const S = P.agS, pa = person("ata"), ma = person("ana");
  const lostParent = P.people.some(p => ["ana", "ata", "baba", "nənə"].includes(p.role) && !p.alive && p.died != null && P.age - p.died <= 1 && p.died > 18);
  if (S.k === "borc" && P.age >= 25 && (lostParent || (P.age >= 38 && chance(0.12)))) return { data: { amt: rnd(8, 30) * 500 } };
  if (S.k === "miras" && P.age >= 32 && P.age <= 62 && chance(lostParent ? 0.5 : 0.07)) return { data: { amt: rnd(12, 40) * 1000, x: pick(["Quba", "Şəki", "Lənkəran", "Qəbələ", "Şamaxı", "İsmayıllı"]) } };
  if (S.k === "ovlad") { const old = [pa, ma].filter(p => p && p.age >= 66)[0]; if (old && chance(0.2)) return { p: old, data: {} }; if (!pa && !ma && P.age >= 45) { S.k = "miras"; } }
  if (S.k === "xala" && P.age >= 28 && P.age <= 58 && ma && chance(0.1)) { const x = addPerson("xala", "q", clamp(ma.age + rnd(-6, 6), 30, 95), { rel: 30 }); agOf(x).t[3] = 70; return { p: x, data: { y: ma.name } }; }
  return null;
}

// ---------------- old age: memories come back ----------------
function agNostalgia() {
  const used = P.ag.xat = P.ag.xat || [], opts = [], low = t => t.replace(/^\p{Lu}/u, c => c.toLocaleLowerCase("az"));
  const good = (P.mem || []).filter(m => m.feel > 0 && m.t && !used.includes("m:" + m.t));
  const lost = P.people.filter(p => !p.alive && ["ana", "ata", "nənə", "baba", "dost", "həyat yoldaşı", "qardaş", "bacı"].includes(p.role) && p.died > 0 && !used.includes("p:" + p.id));
  const fr = P.people.filter(p => /dost/.test(p.role) && p.ag && p.ag.met <= 14 && !used.includes("f:" + p.id));
  const v = k => agH(k + P.age);
  if (good.length) { const m = good[v("g") % good.length]; opts.push(["m:" + m.t, [`Köhnə bir qutuda bir şəkil tapdın və birdən yadına düşdü: ${m.age} yaşında ${low(m.t)}. Elə bil dünən idi.`, `Nəvənin telefonunda köhnə bir şəkil gördün. ${m.age} yaşın idi: ${low(m.t)}. O günün qoxusu da, səsi də birdən qayıtdı.`, `Bazarda bir qoxu səni ${m.age} yaşına apardı: ${low(m.t)}. Bir anlıq dayandın, gülümsədin.`][v("gt") % 3]]); }
  if (lost.length) { const p = lost[v("l") % lost.length]; const line = p.role === "ana" ? "Anan bu mahnını mətbəxdə zümzümə edərdi." : p.role === "ata" ? "Atan bu mahnını maşında həmişə səsini açıb dinləyərdi." : p.role === "həyat yoldaşı" ? "Toyunuzda bu mahnı çalınmışdı." : p.role === "nənə" || p.role === "baba" ? "Yay tətillərində o həyətdə bu mahnı radiodan gəlirdi." : "Bu mahnı sizin gəncliyinizin mahnısı idi.";
    opts.push(["p:" + p.id, [`Radioda köhnə bir mahnı çalındı və ${p.name} gözlərinin önünə gəldi. ${line}`, `Yuxunda ${acc(p.name)} gördün: cavan idi, gülürdü, nəsə deyirdi. Oyananda sözləri xatırlamadın, amma səsi qulağında qaldı.`, `Şkafı yığışdıranda ${gen(p.name)} köhnə bir əşyası əlinə keçdi. Uzun müddət onu ovcunda saxladın.`][v("lt") % 3]]); }
  if (fr.length) { const f = fr[v("f") % fr.length]; opts.push(["f:" + f.id, `Pəncərədən həyətdə top qovan uşaqlara baxdın. Bir anlıq onların arasında özünü və ${acc(f.name)} gördün: dizləri cızıq, ciblərində qoz.`]); }
  if (!opts.length) return null;
  const o = opts[v("o") % opts.length]; used.push(o[0]); return o[1];
}

// ---------------- the quarterly tick ----------------
function agentsTick(msgs, yearly) {
  if (!P || !P.alive) return;
  agInit(); AG_WANT = [];
  if (yearly) { agWorldYear(); agRepYear(); agClassYear(); agPopulate(); }
  const q = P.q || 0;
  for (const p of P.people) {
    if (!p.alive || !agRole(p)) continue;
    const A = agOf(p);
    if ((agHash(p.id) & 3) !== q) continue; // each person lives one step a year, spread over the quarters
    agStep(p, A);
  }
  agScenes(yearly);
  if (yearly) { P.ag.pop.push(P.people.filter(p => p.alive && !p.role.startsWith("keçmiş")).length); if (P.ag.pop.length > 140) P.ag.pop.shift(); }
}

// ---------------- event conditions, actions and text (data/events/agents.json) ----------------
const AG_FLAGS = ["varl", "biz", "bizr", "borc", "borcq", "borcu", "issiz", "xeste", "qayid", "qdost", "ex", "sirket", "sirket2", "haqsiz", "mezun", "tenha", "sans", "yaxsi", "xeyanet", "kin", "dava", "usaq", "tanis", "geri", "amb", "xat", "pesman", "sirr"];
const agD = F => (P.agD || {})[F] || null;
const agP = F => { const d = agD(F); return d && agById(d.id); };
function agVar(F, f) {
  const d = agD(F) || {}, p = agP(F);
  switch (f) {
    case "rw": return p ? agRw(p) : "tanışın";
    case "Rw": return agCap(p ? agRw(p) : "tanışın");
    case "amt": return fmtMoney(d.amt || 0);
    case "half": return fmtMoney(Math.round((d.amt || 0) / 2 / 50) * 50);
    case "x": return d.x || "";
    case "y": return String(d.y ?? "bir neçə");
    case "ver": return d.ver || "";
    case "yg": return d.y ? gen(String(d.y)) : "o birinin";
    default: return "";
  }
}
function agCond(v) {
  if (!P || !P.agD) return false;
  const [F, k] = String(v).split(":"), d = agD(F), p = agP(F);
  if (!d) return false;
  if (F === "amb") return !k || +k === d.m;
  if (F === "sirr" && (!k || ["borc", "miras", "ovlad", "xala"].includes(k))) return !!P.agS && !P.agS.rev && (!k || P.agS.k === k) && (!p || p.alive);
  if (!k) return !p || p.alive;
  switch (k) {
    case "can": return P.money >= (d.amt || 0);
    case "half": return P.money >= Math.round((d.amt || 0) / 2);
    case "ok": return d.res === "ok" || (F === "bizr" && P.agD.biz && P.agD.biz.res === "ok");
    case "fail": return d.res === "fail" || (F === "bizr" && P.agD.biz && P.agD.biz.res === "fail");
    case "sib": return P.people.some(q => q.alive && (q.role === "qardaş" || q.role === "bacı") && q.age >= 18 && q !== p);
    case "fam": return !!p && agFamily(p);
    case "notfam": return !!p && !agFamily(p);
    case "spouse": return !!p && p.role === "həyat yoldaşı";
    case "job": return !!P.job && !P.job.susp;
    case "kid": return !!person("nəvə");
    case "kids": return P.people.some(q => q.role === "uşaq" && q.alive);
    case "pul": case "is": case "saglam": return d.k === k;
    case "rich": return !!p && p.ag && p.ag.w >= 3;
    case "single": return !person("həyat yoldaşı") && !person("sevgili");
    case "old": return !!p && p.age >= 60;
    case "owe": return !!(P.agD.owe && !P.agD.owe.done);
    default: return false;
  }
}
function agAct(v, ctx) {
  agInit();
  const [F, op] = String(v).split(":"), d = agD(F) || {}, p = agP(F), A = p && agOf(p);
  const say = t => { ctx.vars.ag_res = t; }, money = m => { if (!m) return; P.money = Math.round((P.money + m) * 100) / 100; ctx.changes.push(["money", m]); }, fx = o => ctx.changes.push(...apply(o));
  const rel = (q, dlt) => { if (q) q.rel = clamp(q.rel + dlt); };
  const N = p ? p.name : "";
  switch (F + ":" + op) {
    // ---- a friend got rich ----
    case "varl:tebrik": rel(p, 6); agMem(p, "warm", 2); say(`${N} gülümsədi: “Bilirdim ki, sən paxıllıq etməyəcəksən. Belə adamlar az qalıb.”`); break;
    case "varl:is": {
      const f = agFate(clamp(p.rel / 100 + agTrust(p) / 10, 0, 1), agRep().pro / 100);
      if (f.ok) { P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.6 }; agMem(p, "helped_by", 2); repAdd("pro", 3);
        const o = !P.job ? jobOptions().sort((a, b) => b.odds - a.odds)[0] : null;
        if (o) { startJob(o.id, null, "Tanış vasitəsilə işə düzəldi"); say(`${N} bir zəng etdi, sonra ikinci zəng. Bir həftə sonra artıq yeni işdə idin: ${jobTitle()}. Burada tanışlıq diplomdan tez işləyir; bu dəfə sənin xeyrinə işlədi.`); }
        else say(`${N}: “Sənin adını lazım olan yerdə çəkəcəyəm.” Və çəkdi: bu il qarşına çıxan qapılar daha asan açılacaq.`); }
      else { rel(p, -2); say(f.why === "struct" ? `${N} çiynini çəkdi: “İndi heç kim adam götürmür, özüm də işçi azaldıram.” Yalan demirdi: bazar həqiqətən durğun idi.` : `${N} mövzunu dəyişdi. Sonra başa düşdün: varlanan adamın ətrafında xahiş edənlər çox olur, o da hamıya “yox” deməyi öyrənib.`); }
      break; }
    case "varl:borc": {
      const amt = Math.round(Math.min(20000, 2000 + A.w * 2000) / 500) * 500;
      if (agTrust(p) >= -0.5 && A.t[3] >= 40) { money(amt); P.agD.owe = { id: p.id, amt, at: P.age, from: P.age }; agMem(p, "helped_by", 2); say(`${N} heç soruşmadan ${fmtMoney(amt)} köçürdü. “Nə vaxt olsa qaytararsan.” Amma bu söz də bir sözdür: yadında saxla.`); }
      else { rel(p, -4); agMem(p, "refused", 1); say(`${N} gözlərini qaçırdı: “İndi bütün pul işin içindədir.” ${agMemOf(p, ["argued", "betrayed", "left"]).length ? "Köhnə küsülülük hələ də aranızda dayanırdı." : "Bəlkə də həqiqətən belə idi."}`); }
      break; }
    case "varl:paxil": rel(p, -5); fx({ happy: -3 }); say(`Evə qayıdanda uzun müddət tavana baxdın. Sən ondan az çalışmamışdın. Sadəcə o, doğru vaxtda doğru yerdə idi. Həyat ədalətli olmağa söz verməyib.`); break;
    // ---- a business partner ----
    case "biz:full": case "biz:half": {
      const inv = op === "full" ? d.amt : Math.round(d.amt / 2 / 50) * 50; money(-inv); d.inv = inv; P.agD.biz = d; agMem(p, "lent", 2); rel(p, 6);
      say(`${N} əlini sıxdı: “Ortağıq!” ${fmtMoney(inv)} artıq ${A.biz ? A.biz.t : "işin"} içindədir. İki ilə bəlli olacaq: ya böyüyəcək, ya batacaq.`); break; }
    case "biz:no": P.agD.biz = d; agMem(p, "refused", 1); say(`${N}: “Anlayıram, risk etmək hər adamın işi deyil.” Səsi inciməmişdi. Görəsən, düz edirsən?`); break;
    case "biz:warn": P.agD.biz = d; rel(p, -4); agMem(p, "argued", 1); say(`Ona dedin ki, bu fikir batacaq. ${N} susdu, sonra soyuq bir “sağ ol” deyib getdi.`); break;
    case "bizr:take": { const B = P.agD.biz; const back = Math.round(B.inv * (1.6 + R() * 1.4)); money(back); B.done = true; repAdd("com", 2); agMem(p, "warm", 2); say(`${N} payını gətirdi: ${fmtMoney(back)}. ${AG_WHY.biz.ok[B.why || "merit"]}`); break; }
    case "bizr:keep": { const B = P.agD.biz; B.done = true; const f = agFate(A.t[1] / 100, 0.5 + worldCond().bizRes * 2); const back = f.ok ? Math.round(B.inv * (2.5 + R() * 2)) : Math.round(B.inv * 0.4); money(back); say(f.ok ? `Pulu işdə saxladın və bu, düz qərar oldu: bir il sonra payın ${fmtMoney(back)} oldu.` : `Pulu işdə saxladın. Sonra bazar dəyişdi və payının yalnız bir hissəsini (${fmtMoney(back)}) xilas edə bildin. ${AG_WHY.biz.fail[f.why]}`); break; }
    case "bizr:forgive": { const B = P.agD.biz; B.done = true; rel(p, 10); agMem(p, "helped", 3); repAdd("com", 4); say(`“Pul getdi, dostluq qalsın,” dedin. ${N} ağladı. ${AG_WHY.biz.fail[B.why || "struct"]} Bu sözü o, ömrü boyu unutmayacaq.`); break; }
    case "bizr:demand": { const B = P.agD.biz; B.done = true; const back = A.t[1] >= 55 ? Math.round(B.inv * 0.5) : 0; money(back); rel(p, -15); agMem(p, "argued", 2); say(back ? `${N} borc alıb ${fmtMoney(back)} qaytardı. “Qalanını da qaytaracağam,” dedi, amma aranızda artıq bir şey qırılmışdı.` : `${N}: “Haradan verim? Hamısı batdı!” Pul da getdi, dost da. ${AG_WHY.biz.fail[B.why || "struct"]}`); break; }
    // ---- someone asks to borrow ----
    case "borc:full": case "borc:half": { const amt = op === "full" ? d.amt : Math.round(d.amt / 2 / 50) * 50; money(-amt); P.agD.loan = { id: p.id, lent: amt, at: P.age, wait: rnd(1, 4) }; agMem(p, "lent", amt >= 1000 ? 3 : 2); rel(p, 8); repAdd("com", 1.5);
      say(`${N} pulu iki əli ilə götürdü: “Allah səndən razı olsun. Unutmayacağam.” ${op === "half" ? "Hamısını verə bilmədin, amma o, yenə də minnətdar idi." : ""}`.trim()); break; }
    case "borc:soft": rel(p, -3); agMem(p, "refused", 1); say(`“İndi özüm də çətindəyəm,” dedin. ${N} başını tərpətdi: “Başa düşürəm.” Qapıdan çıxanda addımları ağır idi.`); break;
    case "borc:hard": rel(p, -12); agMem(p, "argued", 2); repAdd("com", -2); say(`“Sən kimdən borc istəyirsən?” Sözlər ağızdan çıxdı, geri qayıtmadı. ${N} heç nə demədi. Bu söhbəti məhəllədə də eşitdilər.`); break;
    case "borcq:take": money(d.amt); P.flags.ag_borc_qaytdi = P.age; agMem(p, "repaid", 2); rel(p, 6); repAdd("com", 1); say(`${N} zərfi stolun üstünə qoydu: ${fmtMoney(d.amt)}, bir qəpik də əskik deyil. “O vaxt sən olmasaydın, bilmirəm nə edərdim.” Köhnə borc qayıtdı — pul kimi yox, söz kimi.`); break;
    case "borcq:gift": P.flags.ag_borc_qaytdi = P.age; agMem(p, "helped", 4); rel(p, 12); repAdd("com", 4); say(`“Saxla, uşaqlarına bir şey al,” dedin. ${N} uzun müddət danışa bilmədi. Bu hekayəni sonra bütün məhəllə danışdı.`); break;
    case "borcu:remind": { const f = agFate(A.t[1] / 100, A.w / 5); if (f.ok) { const back = Math.round(d.amt * 0.5); money(back); rel(p, -3); say(`Yumşaq-yumşaq xatırlatdın. ${N} qızardı, ertəsi gün ${fmtMoney(back)} gətirdi: “Qalanı da olacaq.”`); } else { rel(p, -8); agMem(p, "argued", 1); say(`${N} əsəbiləşdi: “Pulun üçün mənim abrımı aparırsan?” Borc qaytarılmadı, dostluq da soyudu.`); } break; }
    case "borcu:halal": rel(p, 6); agMem(p, "helped", 3); repAdd("com", 3); fx({ happy: 2 }); say(`“Halal olsun,” dedin və bu sözlə çiynindən bir yük düşdü. ${N} bunu heç vaxt unutmayacaq — bir gün bu, başqa şəkildə qayıdacaq.`); break;
    case "borcu:public": rel(p, -20); agMem(p, "betrayed", 2); repAdd("com", -3); say(`Məhəllədə hamıya danışdın ki, ${N} borcunu qaytarmır. ${N} utandı, amma pul yenə gəlmədi. İnsanlar isə səni də pıçıltı ilə anmağa başladı.`); break;
    // ---- a friend lost a job ----
    case "issiz:soz": {
      const f = agFate(agRep().pro / 100, worldCond().hire / 1.3, (P.job.boss - 50) / 200);
      if (f.ok) { p.job = P.job.employer ? `${agJobFor(p)} (${P.job.employer})` : agJobFor(p); delete A.lost; agMem(p, "helped", 3); rel(p, 10); repAdd("pro", -1); repAdd("com", 2); say(`Müdirə ${gen(N)} adını çəkdin. Bir ay sonra o, sizin işdə idi. ${N} hər səhər qapıda səni gözləyir, birlikdə çay içirsiniz.`); }
      else { agMem(p, "helped", 1); rel(p, 3); say(f.why === "struct" ? `Müdir başını buladı: “İndi özümüz də ixtisar edirik.” Söz danışdın, amma bu ilin bazarında söz kifayət etmədi.` : `Müdir “baxarıq” dedi və heç vaxt baxmadı. Sənin sözünün çəkisi düşündüyün qədər deyilmiş.`); }
      break; }
    case "issiz:pul": money(-300); agMem(p, "helped", 2); rel(p, 7); say(`${N} pulu götürəndə gözlərini qaldırmadı. “Bu ay kirayəni ödəyəcəyəm. Sağ ol.”`); break;
    case "issiz:zeng": agMem(p, "visited", 1); rel(p, 4); say(`Bir saat danışdınız. İş tapmadın, pul vermədin — sadəcə dinlədin. ${N} sonda dedi: “Bu da azdır elə bilirsən?”`); break;
    case "issiz:ozu": rel(p, -5); if (p.role === "həyat yoldaşı") bondHit(p, { m: 10, t: -5 }); agMem(p, "refused", 1); say(`“Hər kəs öz yükünü daşıyır,” dedin. ${N} başını tərpətdi. Yadında qalacaq.`); break;
    // ---- serious illness in the family ----
    case "xeste:pay": case "xeste:dovlet": case "xeste:leave": case "xeste:share": {
      let cost = d.amt || 4000, care = 0.55;
      if (op === "dovlet") { cost = Math.round(cost * 0.15); care = 0.35; }
      if (op === "leave") { cost = Math.round(cost * 0.6); care = 0.65; if (P.job && !P.job.susp) { P.job.perf = clamp(P.job.perf - 12); P.job.boss = clamp((P.job.boss || 50) - 5); } repAdd("fam", 6); }
      let note = "";
      if (op === "share") {
        const sib = P.people.filter(q => q.alive && (q.role === "qardaş" || q.role === "bacı") && q.age >= 18 && q !== p);
        const giv = sib.filter(q => { const B = agOf(q); return B.t[3] >= 45 && B.w >= 1 && !B.feud && q.rel >= 30; });
        cost = Math.round(cost / (giv.length + 1)); const no = sib.filter(q => !giv.includes(q));
        for (const q of giv) { rel(q, 5); agMem(q, "warm", 1); } for (const q of no) { rel(q, -10); bondHit(q, { m: 15, t: -10 }); }
        note = giv.length && !no.length ? ` Xərci ${giv.map(q => q.name).join(" və ")} ilə böldünüz: hərə öz payını gətirdi.` : giv.length ? ` ${giv.map(q => q.name).join(", ")} payını verdi; ${no.map(q => q.name).join(", ")} isə “mənim də ailəm var” dedi. Bu söz sizin aranızda uzun qalacaq.` : ` ${no.map(q => q.name).join(", ")} payını vermədi: “Mənim də ailəm var.” Bütün yük sənin üstündə qaldı.`;
        if (!giv.length) cost = d.amt || 4000;
      }
      money(-cost); agMem(p, "helped", 3); rel(p, 10); repAdd("fam", 3);
      const f = agFate(care, clamp(1 - (p.age - 40) / 60, 0, 1));
      if (f.ok) { delete A.ill; say(`${N} sağaldı.${note} ${op === "dovlet" ? "Dövlət xəstəxanasında növbə uzun idi, amma bir həkim işini vicdanla gördü." : f.why === "luck" ? "Həkimlər özləri də təəccübləndi: belə hallarda hər şey bu qədər yaxşı bitmir." : "Vaxtında başlanan müalicə öz işini gördü."}`); }
      else if (p.age >= 70 && chance(0.45)) { p.alive = false; p.died = P.age; log(`🕯️ ${N} dünyasını dəyişdi.`); fx({ happy: -12 }); say(`Hər şeyi etdin, amma ${N} sağalmadı.${note} ${op === "pay" ? "Ən yaxşı klinika da, ən bahalı dərman da bəzən gücsüzdür. Bu sənin günahın deyildi." : "Bəlkə başqa cür olsaydı… Bu sual səninlə qalacaq."}`); if (op === "dovlet") P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${gen(N)} müalicəsinə qənaət etdin.`, src: "ag" }); }
      else { A.ill = P.age; p.rel = clamp(p.rel + 2); say(`${N} evə qayıtdı, amma əvvəlki kimi deyil: xəstəlik tam getmədi.${note} İndi ona hər gün baxmaq lazımdır.`); }
      break; }
    // ---- back from abroad ----
    case "qayid:qonaq": money(-150); agMem(p, "visited", 2); rel(p, 9); fx({ happy: 4 }); say(`Hava limanında ${acc(N)} qucaqladın. Axşam süfrə açıldı, gecəyə qədər oturdunuz: ${N} oranı danışdı, sən buranı.`); break;
    case "qayid:kom": money(-500); agMem(p, "helped", 3); rel(p, 12); A.w = Math.max(A.w, 1); say(`${dat(N)} ayağa qalxana qədər kömək etdin: kirayə, ilk ay. “Hamı “uğursuz qayıtdı” deyir. Sən isə heç nə soruşmadın.”`); break;
    case "qayid:sual": rel(p, -6); agMem(p, "argued", 1); say(`“Bizi niyə atıb getmişdin?” Sual yerə düşdü. ${N} cavab vermədi. Bəzi suallar illərlə gözləyir və gec gəlir.`); break;
    // ---- a childhood friend returns ----
    case "qdost:cay": if (p.role === "keçmiş dost") p.role = "dost"; rel(p, 18); agMem(p, "reconciled", 2); fx({ happy: 6 });
      if (A.w >= 3 && !P.job && P.age < 60) { P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.5 }; say(`Üç saat oturdunuz. Həyətdəki tut ağacını, sınan pəncərəni, ilk siqareti xatırladınız. Ayrılanda ${N} dedi: “İşsizsən? Mənə zəng et, bir yer tanıyıram.”`); }
      else say(`Üç saat oturdunuz. Həyətdəki tut ağacını, sınan pəncərəni, qaçdığınız dərsləri xatırladınız. Elə bil heç ayrılmamışdınız.`); break;
    case "qdost:sonra": { const f = agFate((P.tr && P.tr.social || 50) / 100, 0.4); if (f.ok) { rel(p, 8); agMem(p, "visited", 1); say(`Nömrəni yazdın və bu dəfə, doğrudan da, zəng etdin. Həftəsonu görüşdünüz.`); } else { P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `Uşaqlıq dostun ${N} illər sonra qarşına çıxdı. “Zəng edərəm” dedin və etmədin.`, src: "ag" }); say(`Nömrəni yazdın. “Zəng edərəm.” Günlər keçdi, sonra aylar. Telefonda o nömrə hələ də durur.`); } break; }
    case "qdost:tez": P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${N} illər sonra küçədə adını çağırdı. Sən tələsirdin.`, src: "ag" }); rel(p, -4); say(`“Tələsirəm, sonra görüşərik.” ${N} gülümsəyib əl elədi. Sonra çox fikirləşdin: hara tələsirdin?`); break;
    // ---- an ex got married ----
    case "ex:tebrik": agMem(p, "reconciled", 1); fx({ happy: 1 }); say(`Qısa bir təbrik yazdın. Cavab gəldi: “Sağ ol. Sənə də xoşbəxtlik.” Köhnə bir qapı səssizcə örtüldü.`); break;
    case "ex:bax": fx({ happy: -4 }); say(`Şəkilə uzun-uzun baxdın, sonra telefonu üzü üstə qoydun. Keçmiş keçmişdə qalmalıdır, amma bu gecə yuxu gec gəldi.`); break;
    case "ex:yazis": { fx({ happy: -2 }); const sp = person("həyat yoldaşı"); if (sp) { bondHit(sp, { t: -8, m: 10 }); agMem(sp, "argued", 1); say(`Köhnə yazışmaları açdın. ${sp.name} çiynin üstündən baxdı və heç nə demədi. Bu sükut bir neçə gün evdə qaldı.`); } else say(`Köhnə yazışmaları açdın, bir-bir oxudun. Sonra hamısını sildin.`); break; }
    case "ex:blok": say(`Səhifəni blokladın. Bəzən özünü qorumaq da bir cəsarətdir.`); break;
    // ---- the company is going under ----
    case "sirket:axtar": P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.5 }; P.agD.sirket.plan = "axtar"; agSched("sirket2", null, Object.assign({}, P.agD.sirket, { plan: "axtar" }), rnd(3, 8)); say(`Gecələr CV-ni yenilədin, köhnə tanışlara yazdın. Kimsə “bir şey olsa, xəbər edərəm” dedi.`); break;
    case "sirket:qal": P.job.boss = clamp((P.job.boss || 50) + 8); agSched("sirket2", null, Object.assign({}, P.agD.sirket, { plan: "qal" }), rnd(3, 8)); say(`Sona qədər qalmağa qərar verdin. Müdir bunu gördü: “Sənin kimilər az qalıb.”`); break;
    case "sirket:danis": { const f = agFate((P.job.boss || 50) / 100, 0.4); if (f.ok) { P.job.boss = clamp((P.job.boss || 50) + 5); say(`Müdir açıq danışdı: “Vəziyyət pisdir, amma səni axıra qədər saxlayacağam.” Ən azı indi nə baş verdiyini bilirsən.`); } else { P.job.boss = clamp((P.job.boss || 50) - 6); say(`Müdir əsəbiləşdi: “Şayiələrə inanma, işinlə məşğul ol.” Bir həftə sonra iki nəfəri də çıxardılar.`); } agSched("sirket2", null, Object.assign({}, P.agD.sirket, { plan: "danis" }), rnd(3, 8)); break; }
    case "sirket2:son": {
      const D = agD("sirket2") || {}, j = P.job; if (!j) { say("Şirkət bağlandı, amma sən artıq orada deyildin."); break; }
      const closes = j.company < 25 || chance(0.5), t = jobTitle(), emp = j.employer;
      if (closes) { endJob("şirkət bağlandı"); fx({ happy: -10 }); for (const c of people("həmkar")) c.role = "keçmiş həmkar";
        const o = D.plan === "axtar" ? jobOptions().sort((a, b) => b.odds - a.odds)[0] : null;
        if (o && chance(Math.min(0.9, o.odds * 1.4))) { startJob(o.id, null, "Şirkət bağlananda yeni işə keçdi"); say(`${emp} bağlandı. Amma sən əvvəlcədən hazırlaşmışdın: iki həftə sonra yeni işdə idin (${jobTitle()}). Başqaları hələ də elanlara baxır.`); }
        else say(`${emp} bağlandı. ${t} vəzifəsi, illərin stajı, söz verilmiş artım — hamısı bir kağız parçası ilə bitdi. ${D.plan === "qal" ? "Sadiqliyin heç kimin yadında qalmadı: bazar sadiqliyi saymır." : "İndi yenidən başlamaq lazımdır."}`); }
      else { j.company = clamp(j.company + 25); if (D.plan === "qal") { j.boss = clamp(j.boss + 10); say(`Şirkəti yeni investor aldı və ayaqda qaldı. Sona qədər qalanları unutmadılar: müdir səni yeni rəhbərliyə ilk sıradakı adam kimi təqdim etdi.`); } else say(`Şirkət çətinliklə də olsa ayaqda qaldı. Şayiələr şişirdilmişmiş. Hələlik.`); }
      break; }
    // ---- hard work overlooked ----
    case "haqsiz:sus": fx({ happy: -6 }); P.job.boss = clamp(P.job.boss + 3); P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `Vəzifə sənin idi, amma ${acc(N)} təyin etdilər. Sən susdun.`, src: "ag" }); say(`Susdun. Axşam evdə heç kim nə olduğunu soruşmadı, sən də demədin. Yaxşı işləmək zəruridir, amma kifayət etmir: bunu bu gün öyrəndin.`); break;
    case "haqsiz:sikayet": { const f = agFate((P.job.boss || 50) / 100, agRep().pro / 100, -0.05); if (f.ok) { P.job.lvYears = (P.job.lvYears || 0) + 2; P.job.boss = clamp(P.job.boss + 4); say(`Müdir uzun-uzun dinlədi, sonra dedi: “Haqlısan. Növbəti dəfə sənsən, söz verirəm.” Görək, sözünün üstündə duracaqmı.`); } else { P.job.boss = clamp(P.job.boss - 12); repAdd("pro", -2); say(`Müdir soyuq baxdı: “Qərar verilib. Narazısansa, qapı açıqdır.” Bu söhbətdən sonra iş yerində havanın necə dəyişdiyini hiss etdin.`); } break; }
    case "haqsiz:get": P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.4 }; repAdd("pro", 1); say(`Bu axşam üç yerə CV göndərdin. Qalmaq sənin seçimin deyil, getmək isə sənin əlindədir.`); break;
    case "haqsiz:yuxari": { const f = agFate(P.job.perf / 100, agRep().pro / 100, -0.1); if (f.ok && promote(true)) { repAdd("pro", 4); say(`Rəqəmləri, hesabatları, tarixləri bir qovluğa yığıb yuxarıya göndərdin. Bir ay sonra qərar dəyişdi: vəzifə sənindir (${jobTitle()}). Amma ${N} ilə aranız artıq əvvəlki kimi deyil.`); rel(p, -15); } else { P.job.boss = clamp(P.job.boss - 15); P.job.perf = clamp(P.job.perf - 8); say(`Qovluq yuxarı getdi və... geri qayıtdı, üstündə müdirinin imzası ilə: “Baxıldı.” Müdir artıq salamını da almır.`); } break; }
    // ---- a graduate in a bad year ----
    case "mezun:asagi": { P.flags.ag_mezun = P.age; const o = jobOptions().filter(x => CAREERS[x.id].plain).sort((a, b) => b.odds - a.odds)[0]; if (o) { startJob(o.id, null, "Diplomla, amma ixtisasdan kənar işə girdi"); say(`Diplomu çekmecəyə qoyub ${jobTitle().toLowerCase()} işinə girdin. Maaş azdır, amma kirayə gözləmir. Bəlkə də hamı belə başlayır.`); } else say(`Ixtisasdan kənar iş də tapılmadı. Bu il hamı eyni yerdə növbədədir.`); break; }
    case "mezun:konullu": P.flags.ag_mezun = P.age; repAdd("pro", 7); P.agLead = { until: Cal.addMonths(P.day, 15), mul: 1.6 }; fx({ smarts: 2, happy: -2 }); say(`Altı ay pulsuz təcrübə keçdin. Yorucu və ədalətsiz idi. Amma CV-də artıq “təcrübə” sözü var və bir nəfər sənin adını yadda saxladı.`); break;
    case "mezun:tanis": { P.flags.ag_mezun = P.age; const c = P.people.filter(q => q.alive && q.ag && q.ag.w >= 3 && q.rel >= 50).sort((a, b) => b.rel - a.rel)[0]; const o = jobOptions().sort((a, b) => b.odds - a.odds)[0]; if (c && o) { startJob(o.id, null, `${gen(c.name)} köməyi ilə işə düzəldi`); agMem(c, "helped_by", 2); say(`${c.name} bir zəng etdi. Ertəsi gün müsahibədə idin, bir həftə sonra işdə (${jobTitle()}). Kursunun ən yaxşı tələbəsi isə hələ də iş axtarır. Həyat ədalətli deyil, sən də bunu bilirsən.`); } else say(`Tanışlara zəng etdin. Hamı “bir şey olsa, deyərəm” dedi. Heç kim demədi. Sənin ailənin belə tanışları yox idi.`); break; }
    case "mezun:gozle": P.flags.ag_mezun = P.age; fx({ happy: -4 }); say(`Gözləməyə qərar verdin: bazar düzələndə öz ixtisasında başlayacaqsan. Amma hər ay boş keçəndə CV bir az da köhnəlir.`); break;
    // ---- rich but lonely ----
    case "tenha:zeng": { const q = P.people.filter(x => x.alive && /dost/.test(x.role)).sort((a, b) => b.rel - a.rel)[0]; if (q) { if (q.role === "keçmiş dost") q.role = "dost"; rel(q, 15); agMem(q, "reconciled", 2); fx({ happy: 6 }); say(`${q.name} telefonu üçüncü zəngdə götürdü. “Sən? Bu qədər ildən sonra?” Bir saat danışdınız. Sabah görüşürsünüz.`); } else { fx({ happy: -2 }); say(`Nömrələri bir-bir keçdin. Zəng edə biləcəyin bir ad tapmadın. Pul çox şey alır, amma köhnə dost almır.`); } break; }
    case "tenha:sufre": { money(-600); for (const q of P.people.filter(x => x.alive && agFamily(x))) { rel(q, 6); agMem(q, "visited", 1); } repAdd("fam", 4); fx({ happy: 7 }); say(`Böyük bir süfrə açdın və hamını çağırdın. Əvvəl hamı ehtiyatlı idi, sonra gülüş səsi evi doldurdu. Bu ev çoxdandır belə səs eşitməmişdi.`); break; }
    case "tenha:is": fx({ happy: -4 }); P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: "Pul qazandın, amma yanında qalanlar azaldı.", src: "ag" }); say(`İşə qayıtdın. İş sakitləşdirir, sual vermir. Amma gecə ev yenə səssiz olacaq.`); break;
    // ---- a poor person gets a chance ----
    case "sans:qebul": { const o = jobOptions().sort((a, b) => b.odds - a.odds)[0]; agMem(p, "helped_by", 3); rel(p, 10); P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.8 };
      if (o && (!P.job || o.odds > 0.3)) { startJob(o.id, null, `${gen(N)} tövsiyəsi ilə işə başladı`); say(`${N} təkcə qapını göstərmədi, səni içəri də apardı. İndi ${jobTitle().toLowerCase()} kimi işləyirsən. Belə şanslar hamıya düşmür; bu dəfə sənə düşdü.`); }
      else { money(800); say(`${N} sənə bir kurs üçün pul verdi: “Sənə borc deyil, sərmayədir.” Qapı açıldı, keçmək sənin işindir.`); } break; }
    case "sans:utan": P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${N} sənə şans təklif etdi. Utandın və imtina etdin.`, src: "ag" }); rel(p, -3); say(`“Mən bacarmaram,” dedin. ${N} təəccüblə baxdı: “Mən elə bilirdim, sən bacararsan.” Bu cümlə illərlə qulağında qalacaq.`); break;
    case "sans:niye": { if (A.t[3] >= 45) { rel(p, 4); say(`${N} güldü: “Heç nə. Vaxtilə biri də mənə belə əl uzatmışdı. İndi növbə məndədir.” Sonra əlavə etdi: “Bir gün sən də kiməsə uzadarsan.”`); P.agLead = { until: Cal.addMonths(P.day, 12), mul: 1.5 }; } else { rel(p, -6); say(`${N} bir az durdu, sonra dedi: “Bir gün mənə lazım olanda “yox” deməyəcəksən.” Bu, kömək deyildi, alış-veriş idi. Yaxşı ki, soruşdun.`); } break; }
    // ---- kindness returns ----
    case "yaxsi:qebul": { P.flags.ag_yaxsiliq = P.age; agMem(p, "helped_by", 3); rel(p, 8);
      if (d.k === "is") { const o = jobOptions().sort((a, b) => b.odds - a.odds)[0]; if (o) { startJob(o.id, null, `${gen(N)} köməyi ilə işə düzəldi`); say(`${N} səni öz tanışının yanına apardı və sənin üçün zəmanət verdi. İndi ${jobTitle().toLowerCase()} kimi işləyirsən. Yaxşılıq itmir: yerini dəyişir, vaxtını gözləyir.`); break; } }
      if (d.k === "saglam") { fx({ health: 6 }); money(-200); say(`${N} səni özü tanıdığı həkimə apardı, növbəsiz. Müalicə vaxtında başladı. “O vaxt sən mənə çatdın, indi mən sənə,” dedi.`); break; }
      const m = Math.round(Math.max(800, Math.min(6000, (p.ag.w + 1) * 900)) / 100) * 100; money(m); say(`${N} əlinə bir zərf qoydu: ${fmtMoney(m)}. “Borc deyil. O vaxt sən soruşmamışdın, mən də soruşmuram.” Yaxşılıq itmir.`); break; }
    case "yaxsi:qurur": rel(p, 3); fx({ happy: -2 }); say(`“Lazım deyil, özüm bacararam,” dedin. ${N} başını buladı, amma israr etmədi. Gedəndə qapının ağzında dayandı: “Fikrini dəyişsən, mən buradayam.”`); break;
    // ---- betrayal ----
    case "xeyanet:uz": { const f = agFate(A.t[3] / 100, 0.4); if (f.ok) { rel(p, -10); agMem(p, "reconciled", 1); say(`Üzünə dedin. ${N} əvvəl inkar etdi, sonra başını aşağı saldı: “Bilmirəm niyə etdim. Bağışla.” Bağışladın, amma unutmadın.`); } else { if (p.role === "dost") p.role = "keçmiş dost"; rel(p, -30); say(`Üzünə dedin. ${N} çiynini çəkdi: “Biznes biznesdir.” Bu sözlə on illik dostluq bitdi.`); } fx({ happy: -5 }); break; }
    case "xeyanet:kes": if (p.role === "dost") p.role = "keçmiş dost"; rel(p, -35); fx({ happy: -6 }); say(`Nömrəsini sildin, salamını almadın. ${N} bir neçə dəfə zəng etdi, sonra o da susdu. Ən yaxın adamın səni ən dərindən yaralaya bilər: həyat bunu öyrədir.`); break;
    case "xeyanet:bagisla": rel(p, -8); agMem(p, "reconciled", 2); fx({ happy: -2 }); if (typeof traitHit === "function") traitHit("forgiveness", 3); say(`Heç nə demədin. Bağışladın. ${N} bunu bilir və bəlkə də buna görə səndən utanır. Bəzən bağışlamaq qisasdan ağırdır.`); break;
    case "xeyanet:qisas": rel(p, -40); if (p.role === "dost") p.role = "keçmiş dost"; repAdd("com", -4); if (typeof traitHit === "function") traitHit("forgiveness", -3); say(`Sən də onun haqqında bildiklərini danışdın. Bir həftə hamı ikinizdən danışdı. Sonra insanlar hər ikinizdən uzaqlaşdı.`); break;
    // ---- an old argument resurfaces ----
    case "kin:uzr": { const f = agFate(A.t[3] / 100, clamp(0.5 + agTrust(p) / 10, 0, 1)); if (f.ok) { rel(p, 20); agMem(p, "reconciled", 3); P.flags.ag_barisdi = P.age; repAdd("fam", agFamily(p) ? 4 : 0); fx({ happy: 6 }); say(`“Mən o vaxt səhv etmişdim,” dedin. ${N} uzun müddət susdu, sonra əlini çiyninə qoydu. ${d.y} ilin buzu bir axşamda əridi.`); } else { rel(p, -4); fx({ happy: -3 }); say(`Üzr istədin. ${N} soyuq dedi: “İndi? ${d.y} il sonra?” Bəzi yaralar sözlə sağalmır. Amma sən öz payını etdin.`); } break; }
    case "kin:mudafie": rel(p, -10); agMem(p, "argued", 2); fx({ happy: -4 }); say(`Sən də öz həqiqətini dedin. Səslər yüksəldi, süfrədəkilər susdu. Köhnə yara təzələndi.`); break;
    case "kin:ged": rel(p, -3); say(`Bir söz demədən qalxıb getdin. Bəlkə də düz etdin. Bəlkə də bu söhbət bir gün yenə qarşına çıxacaq.`); break;
    // ---- a feud inside the family ----
    case "dava:barisdir": { const q = agById(d.q); const f = agFate((A.t[3] + (q && q.ag ? q.ag.t[3] : 50)) / 200, clamp(agRep().fam / 100, 0, 1)); if (f.ok && q) { delete A.feud; if (q.ag) delete q.ag.feud; rel(p, 6); rel(q, 6); agMem(p, "warm", 1); agMem(q, "warm", 1); repAdd("fam", 5); say(`İkisini də bir süfrəyə çağırdın. Əvvəl heç kim danışmadı. Sonra ${N} ilk sözü dedi, ${q.name} gülümsədi. Ailədə hamı bunu sənə borcludur.`); } else { rel(p, -3); if (q) rel(q, -3); say(`Barışdırmaq istədin, amma hər ikisi səni o birinin tərəfində olmaqda günahlandırdı. Bəzən arada dayanan da yara alır.`); } break; }
    case "dava:bu": { const q = agById(d.q); rel(p, 8); agMem(p, "warm", 1); if (q) { rel(q, -12); agMem(q, "argued", 2); } say(`${gen(N)} tərəfini tutdun. ${N} bunu unutmayacaq. ${q ? q.name + " də unutmayacaq." : ""}`.trim()); break; }
    case "dava:o": { const q = agById(d.q); rel(p, -12); agMem(p, "argued", 2); if (q) { rel(q, 8); agMem(q, "warm", 1); } say(`${q ? gen(q.name) : "O birinin"} tərəfini tutdun. ${N} sənə “sən də onlardansan” dedi və qapını çırpdı.`); break; }
    case "dava:qarisma": say(`“Bu, sizin aranızdadır,” dedin. Heç kim incimədi, heç kim də sevinmədi. Küsülülük öz-özünə qaldı.`); break;
    // ---- a child chooses a different road ----
    case "usaq:destek": A.sup = true; rel(p, 12); bondHit(p, { t: 10, s: 8 }); agMem(p, "helped", 2); say(`“Sənin həyatındır,” dedin. ${N} əvvəl inanmadı, sonra boynuna sarıldı. Nə olacağını heç kim bilmir. Amma o, artıq tək deyil.`); break;
    case "usaq:israr": A.forced = true; A.amb = "ali"; rel(p, -12); bondHit(p, { m: 20, t: -10 }); agMem(p, "argued", 2); P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${N} başqa yol istəyirdi, sən isə öz yolunu dedin.`, src: "ag" }); say(`“Mən sənin yaxşılığını istəyirəm,” dedin. ${N} susdu, otağına getdi. Qapı yavaşca örtüldü. Bəlkə bir gün sənə təşəkkür edəcək. Bəlkə də yox.`); break;
    case "usaq:orta": rel(p, 4); bondHit(p, { t: 4 }); say(`“Əvvəl diplom, sonra istədiyin,” dedin. ${N} razılaşdı, amma gözlərində bir şey söndü. Kompromis həmişə yarım sevinc gətirir.`); break;
    // ---- someone introduces you ----
    case "tanis:gorus": { const g = P.g === "k" ? "q" : "k", nm = d.x; const f = agFate(P.st.looks / 120 + P.st.happy / 300, 0.5); if (f.ok) { const s = addPerson("sevgili", g, clamp(P.age + rnd(-5, 3), 18, 70), { rel: 60 }); if (nm) s.name = nm; agMem(p, "warm", 1); rel(p, 4); say(`${nm} ilə ilk görüş bir saat çəkməli idi, dörd saat çəkdi. ${N} ertəsi gün zəng edib soruşdu: “Hə? Necə idi?” Sən gülürdün.`); } else say(`${nm} ilə görüşdünüz. Nəzakətli, maraqlı söhbət... amma qığılcım yox idi. ${N} yenə də ümidini itirmir.`); break; }
    case "tanis:yox": P.missed.push({ day: P.day, age: P.age, kind: "yol", shown: null, t: `${N} səni ${d.x} ilə tanış etmək istəyirdi. “Hazır deyiləm” dedin.`, src: "ag" }); say(`“Hələ hazır deyiləm,” dedin. ${N} köks ötürdü: “Hazır olmağı gözləsən, ömür keçər.”`); break;
    // ---- a debt of your own ----
    case "geri:ode": { const O = P.agD.owe; money(-O.amt); O.done = true; agMem(p, "repaid", 3); rel(p, 8); repAdd("com", 3); repAdd("pro", 1); P.flags.ag_sozunde = P.age; say(`Pulu sayıb ${dat(N)} verdin. “Sən sözünün adamısan,” dedi. Bu söz məhəllədə də yayıldı.`); break; }
    case "geri:mohlet": { const O = P.agD.owe; O.at = P.age; O.asked = true; rel(p, -4); say(`Bir az möhlət istədin. ${N} razılaşdı, amma səsindəki istilik bir az soyudu.`); break; }
    case "geri:yox": { const O = P.agD.owe; O.done = true; agMem(p, "betrayed", 3); rel(p, -30); repAdd("com", -8); repAdd("pro", -4); say(`“Hansı borc? O, hədiyyə idi.” ${N} bir söz demədən getdi. Amma o gündən sonra məhəllədə bir neçə qapı sənin üzünə bir az gec açılır.`); break; }
    // ---- secrets ----
    case "sirr:borc_ode": { const D = agD("sirr"); money(-D.amt); P.agS.rev = true; repAdd("com", 8); P.flags.ag_sirr = P.age; say(`Babanın imzası olan köhnə qəbzə baxdın və ödədin. Kişi ağladı: “Atam bu pulu ömrü boyu gözlədi.” Sənin soyadın bu evdə indi təmizdir.`); break; }
    case "sirr:borc_yari": { const D = agD("sirr"); money(-Math.round(D.amt / 2)); P.agS.rev = true; repAdd("com", 3); P.flags.ag_sirr = P.age; say(`Yarısını ödədin: “Bu, sizin aranızda idi, mən də öz payımı edirəm.” Kişi razılaşdı, amma tam razı getmədi.`); break; }
    case "sirr:borc_yox": P.agS.rev = true; repAdd("com", -6); P.flags.ag_sirr = P.age; say(`“Mən heç nə bilmirəm, qəbz də saxta ola bilər.” Kişi qəbzi qatlayıb getdi. Bir həftə sonra bütün qohumlar bu söhbəti bilirdi.`); break;
    case "sirr:ovlad_dinle": P.agS.rev = true; P.flags.ag_sirr = P.age; if (p) { rel(p, 12); agMem(p, "warm", 2); } fx({ happy: -2 }); say(`Axşama qədər danışdınız. ${N} həyatı boyu bu sirri daşıyıbmış. Sonda dedi: “Ailə qandan deyil, kimin süfrəsində böyüdüyündəndir.” Sən də ilk dəfə onu belə yaxından tanıdın.`); break;
    case "sirr:ovlad_axtar": { P.agS.rev = true; P.flags.ag_sirr = P.age; const f = agFate(0.5, 0.4); if (f.ok) { const q = addPerson("tanış", pick(["k", "q"]), clamp(P.age + rnd(-10, 20), 25, 90), { rel: 45, note: "qan qohumu" }); say(`Aylarla arxivləri, köhnə ünvanları gəzdin. Sonda bir kənddə ${q.name} adlı birini tapdın: ${gen(N)} qan qohumu. Qapını açanda üzündə ${gen(N)} gözlərini gördün.`); } else say(`Arxivlər yanıb, ünvanlar dəyişib. İz itdi. Amma axtardığın üçün ${N} sənə minnətdardır.`); if (p) rel(p, 6); break; }
    case "sirr:ovlad_sus": P.agS.rev = true; P.flags.ag_sirr = P.age; if (p) rel(p, -2); say(`“Bu söhbəti heç vaxt etməmişik,” dedin. ${N} başını tərpətdi. Sirr yenə evin bir küncünə qayıtdı, amma artıq ikiniz bilirsiniz.`); break;
    case "sirr:miras_al": { const D = agD("sirr"); P.agS.rev = true; P.flags.ag_sirr = P.age; P.assets.push({ type: "torpaq", t: `${D.x} rayonunda bağ evi (miras)`, value: D.amt, since: P.age }); for (const q of P.people.filter(x => x.alive && (x.role === "qardaş" || x.role === "bacı"))) { rel(q, -10); agMem(q, "argued", 1); } repAdd("fam", -3); say(`Uzaq qohum, heç tanımadığın bir nənə, ${D.x} rayonundakı bağ evini sənə vəsiyyət edibmiş. Sənədləri öz adına keçirdin. Qohumlar arasında isə pıçıltı başladı: “Niyə ona?”`); break; }
    case "sirr:miras_bol": { const D = agD("sirr"); P.agS.rev = true; P.flags.ag_sirr = P.age; const sib = P.people.filter(x => x.alive && (x.role === "qardaş" || x.role === "bacı")); const share = Math.round(D.amt / (sib.length + 1)); money(share); for (const q of sib) { rel(q, 10); agMem(q, "helped", 2); } repAdd("fam", 6); say(`${D.x} rayonundakı bağ evini satıb pulu ${sib.length ? "qardaş-bacı arasında bərabər böldün" : "özünlə uzaq qohumların arasında böldün"}. Sənin payın: ${fmtMoney(share)}. Ailədə bu söhbət illərlə hörmətlə xatırlanacaq.`); break; }
    case "sirr:miras_xeyriyye": { const D = agD("sirr"); P.agS.rev = true; P.flags.ag_sirr = P.age; repAdd("com", 10); fx({ happy: 5 }); say(`Bağ evini kənd məktəbinə bağışladın. Rayonda indi o evin qapısında bir lövhə var: nənənin adı və sənin soyadın.`); break; }
    case "sirr:xala_gorus": { P.agS.rev = true; P.flags.ag_sirr = P.age; const ma = person("ana"); const f = agFate(((ma && ma.ag ? ma.ag.t[3] : 50) + 50) / 200, agRep().fam / 100); if (p) { rel(p, 20); agMem(p, "warm", 2); } if (f.ok && ma) { rel(ma, 6); P.flags.ag_barisdi = P.age; say(`${acc(N)} ananın yanına apardın. Otuz illik küsülülük bir qucaqlaşma ilə bitdi. İki bacı səhərə qədər oturdu; sən isə qapıdan baxıb ağlayırdın.`); } else { if (ma) rel(ma, -8); say(`${N} ilə görüşdün, amma anan “onun adını bu evdə çəkmə” dedi. İndi iki qadının arasında sən dayanırsan.`); } break; }
    case "sirr:xala_sus": P.agS.rev = true; P.flags.ag_sirr = P.age; if (p) rel(p, -10); say(`Ananın sirrinə qarışmamağa qərar verdin. ${N} bir də zəng etmədi. Bəzən susmaq da bir cavabdır.`); break;
    // ---- old age ----
    case "xat:neve": { const g = P.people.filter(x => x.alive && x.role === "nəvə"); for (const x of g) rel(x, 6); fx({ happy: 5 }); say(`Nəvələri başına yığıb bu hekayəni danışdın. Ən balacası soruşdu: “Sonra nə oldu?” Sən də gülümsədin: sonra bütün həyat oldu.`); break; }
    case "xat:zeng": { const q = P.people.filter(x => x.alive && /dost|qardaş|bacı/.test(x.role)).sort((a, b) => b.rel - a.rel)[0]; if (q) { rel(q, 10); agMem(q, "visited", 1); fx({ happy: 6 }); say(`${dat(q.name)} zəng etdin. “Yadındadır?” deyə başladın və bir saat sonra ikiniz də gülürdünüz. Yaddaş ortaq olanda yüngülləşir.`); } else { fx({ happy: 2 }); say(`Zəng edəcək kimsə qalmayıb. Xatirəni özün üçün saxladın, pəncərənin önündə.`); } break; }
    case "xat:sus": fx({ happy: 3 }); say(`Heç kimə demədin. Çayın soyuyana qədər pəncərədən baxdın. Bəzi xatirələr tək yaşanmaq üçündür.`); break;
    case "pesman:baris": { const D = agD("pesman"); agMissShown(D); fx({ happy: 3 }); say(`Bu yolu seçsəydin, başqa bir insan olardın. Amma bu yolda da sevdiyin üzlər, keçdiyin körpülər var idi. Özünü bağışladın.`); break; }
    case "pesman:danis": { const D = agD("pesman"); agMissShown(D); for (const k of P.people.filter(x => x.alive && (x.role === "uşaq" || x.role === "nəvə"))) rel(k, 5); fx({ happy: 2 }); say(`Övladlarına danışdın: “Mənim etmədiyimi siz edin.” Biri qeyd etdi, biri güldü. Amma hər ikisi yadda saxladı.`); break; }
    case "pesman:yaz": { const D = agD("pesman"); agMissShown(D); (P.mem = P.mem || []).push({ tag: "ag_pesman", age: P.age, day: P.day, feel: -1, t: "qaçırılmış bir yol haqqında yazdı" }); say(`Dəftərə yazdın: “Bu yolu seçsəydim...” Cümləni bitirmədin. Bəlkə də bitirmək lazım deyil.`); break; }
  }
}
// ambition choices: {"ag": "amb=karyera"}
function agAmbSet(k, ctx) { const D = agD("amb"); if (!D || !AG_AMB[k]) return; if (P.amb.some(x => x.m === D.m)) return; P.amb.push({ m: D.m, k, age: P.age }); ctx.vars.ag_res = `Yeni arzu: ${AG_AMB[k].t}. Görək həyat nə deyəcək.`; }

(globalThis.INTERP_EXT = globalThis.INTERP_EXT || []).push({
  cond: { ag: v => agCond(v) },
  act: { ag: (v, ctx) => { const s = String(v); if (s.startsWith("amb=")) agAmbSet(s.slice(4), ctx); else agAct(s, ctx); } },
  text: Object.assign({ ag_res: () => "" }, ...AG_FLAGS.map(F => Object.fromEntries(["rw", "Rw", "amt", "half", "x", "y", "ver", "yg"].map(f => ["ag_" + F + "_" + f, () => agVar(F, f)]))))
});

// ---------------- UI (index.html): a person's life, the player's place in society ----------------
const agEsc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
function agPersonHtml(p) {
  if (!P || !p || !p.alive || !agRole(p) || p.age < 12) return "";
  agInit(); const A = agOf(p), bits = [];
  bits.push("🎯 " + AG_GOALS[A.g]);
  const tw = A.t.map((v, i) => v >= 68 ? AG_TRW[i][0] : v <= 30 ? AG_TRW[i][1] : "").filter(Boolean).slice(0, 2);
  if (tw.length) bits.push("🧠 " + tw.join(", "));
  if (A.ill) bits.push("🏥 xəstədir"); if (A.debt) bits.push("💸 borcu var"); if (A.biz && A.biz.res == null) bits.push("🏪 yeni iş açıb");
  if (A.feud) { const q = agById(A.feud.id); if (q) bits.push(`⚡ ${q.name} ilə küsülüdür`); }
  const mem = (p.mem || []).slice(-3).map(m => AG_MEMT[m.k]).filter(Boolean);
  return `<br><span class="small muted">${bits.map(agEsc).join(" · ")}</span>${mem.length ? `<br><span class="small muted">📝 Yadında qalan: ${agEsc([...new Set(mem)].join(", "))}</span>` : ""}`;
}
function agMeHtml() {
  if (!P || P.age < 12) return "";
  agInit(); const c = agClassNow(), c0 = P.ag.cls0, r = agRep(), WC = worldCond(), amb = P.amb[P.amb.length - 1];
  const mob = c0 == null || c0 === c ? "" : c > c0 ? ` <small>(ailən ${AG_CLS[c0]} idi — yuxarı qalxmısan)</small>` : ` <small>(ailən ${AG_CLS[c0]} idi)</small>`;
  return `<dt>Cəmiyyətdə yerin</dt><dd>${AG_CLS[c]}${mob}</dd>${P.age >= 16 ? `<dt>Adın</dt><dd>Məhəllədə: ${agRepWord(r.com)}${P.job || P.jobs.length ? ` · işdə: ${agRepWord(r.pro)}` : ""}</dd><dt>Ölkədə</dt><dd>${WC.t}</dd>` : ""}${amb && !amb.res ? `<dt>İndiki arzun</dt><dd>${agEsc(AG_AMB[amb.k].t)}</dd>` : ""}`;
}

// ---------------- life book (js/book.js), the years after (js/kin.js) ----------------
function agBookFacts() {
  if (!P.ag) return [];
  const F = [], add = (age, k, d = {}) => F.push({ age, k, d });
  for (const a of P.amb || []) if (a.res) add(Math.min(P.age, a.m + (a.m === 60 ? 10 : a.m === 40 ? 20 : 10)), "ag_amb", { t: AG_AMB[a.k].t, m: a.m, res: a.res });
  if (P.agS && P.agS.rev && P.flags.ag_sirr != null) add(P.flags.ag_sirr, "ag_sirr", { k: P.agS.k });
  if (P.flags.ag_yaxsiliq != null) add(P.flags.ag_yaxsiliq, "ag_yaxsi");
  if (P.flags.ag_barisdi != null) add(P.flags.ag_barisdi, "ag_baris");
  if (P.flags.ag_borc_qaytdi != null) add(P.flags.ag_borc_qaytdi, "ag_borc");
  const H = P.ag.cls || []; if (P.ag.cls0 != null && H.length) { const top = H.reduce((m, x) => x[1] > m[1] ? x : m, H[0]); if (top[1] - P.ag.cls0 >= 2) add(top[0], "ag_up", { from: AG_CLS[P.ag.cls0], to: AG_CLS[top[1]] }); }
  const rec = (P.ag.wc.h || []).find(x => x[1] === "recession" && x[0] >= 18); if (rec) add(rec[0], "ag_crisis");
  return F;
}
const AG_BEAT = {
  ag_amb: d => d.res === "ok" ? [`${cap(numWord(d.m))} yaşında qarşısına bir arzu qoymuşdu: ${d.t}. Və illər sonra arxaya baxanda gördü ki, bacarıb.`] : d.res === "bos" ? [`${cap(numWord(d.m))} yaşında istədiyi şeyə — ${d.t} — çatdı. Amma zirvədə gözlədiyi sevinc yox idi; yalnız külək və bir az da boşluq.`] : [`${cap(numWord(d.m))} yaşında ${d.t} arzulayırdı. Həyat başqa yola apardı və bu arzu bir küncdə, köhnə məktublar kimi qaldı.`],
  ag_sirr: d => [({ borc: "O illərdə ailənin köhnə bir sirri üzə çıxdı: babadan qalma, heç kimin danışmadığı bir borc.", miras: "Heç gözləmədiyi bir vaxtda uzaq bir qohumun vəsiyyəti açıldı: rayonda köhnə bir bağ evi onun adına yazılmışdı.", ovlad: "Bir axşam ailənin ən dərin sirri danışıldı: qan bağı ilə süfrə bağı eyni şey deyilmiş.", xala: "Anasının illərlə adını çəkmədiyi bacısı bir gün qapını döydü. Ailənin sükutla örtülmüş bir otağı açıldı." })[d.k] || "Ailənin köhnə bir sirri açıldı."],
  ag_yaxsi: () => [`Ən çətin günündə qapını döyən, illər əvvəl kömək etdiyi bir insan oldu. O gün anladı ki, yaxşılıq itmir: sadəcə vaxtını gözləyir.`],
  ag_baris: () => [`İllərin küsülülüyü bir axşam bitdi. Bir “bağışla” sözü, bir əl çiyində — və köhnə buz əridi.`],
  ag_borc: () => [`Vaxtilə verdiyi borc illər sonra qayıtdı. Pul az idi, amma qaytarılan söz böyük idi.`],
  ag_up: d => [`Uşaqlığı ${d.from} ailəsində keçmişdi. İllərin zəhməti, bir az da şans onu ${d.to} sırasına çıxardı. Köhnə məhəlləsindən keçəndə hələ də maşını yavaşladırdı.`],
  ag_crisis: () => [`O illərdə ölkədə iqtisadi durğunluq başladı: iş elanları azaldı, qiymətlər artdı. Hamı kimi o da kəmərini bir deşik sıxdı.`]
};
if (typeof BEAT !== "undefined") Object.assign(BEAT, AG_BEAT);
if (typeof GOOD !== "undefined") Object.assign(GOOD, { ag_yaxsi: 1.5, ag_baris: 1.5, ag_up: 1.5, ag_borc: 0.5 });
if (typeof BAD !== "undefined") Object.assign(BAD, { ag_crisis: 0.5 });
// P.missed is shared with js/gig.js (which trims it, so the index can move): mark by text
// small misses from js/gig.js (an expired offer, an unpaid invoice) are not the roads of a life
const AG_MISS_SMALL = new Set(["fürsət", "pul"]), agMissBig = m => m && !m.shown && !AG_MISS_SMALL.has(m.kind);
function agMissShown(D) { for (const m of P.missed) if (m.t === D.x) m.shown = P.age; } // the same road, missed twice, is one regret
// "Bu yolu seçsəydin…": one regret in the epilogue
function agEpilogue() {
  const M = (P.missed || []).filter(m => m && m.t && !AG_MISS_SMALL.has(m.kind));
  if (!M.length) return [];
  const m = M[agH("ep") % M.length];
  return [`Son illərində tez-tez bir yolu xatırlayırdı. «${String(m.t).replace(/[.!]+$/, "")}.» Bu yolu seçsəydi, başqa bir hekayə yazılardı. Amma bu kitab da onun idi, hər səhifəsi ilə.`];
}
function agAfter() {
  if (!P.ag) return [];
  const r = agRep(), rows = [], kids = P.people.filter(p => p.role === "uşaq" && p.alive);
  if (kids.length && r.com >= 72) rows.push({ y: rnd(2, 9), t: `🤝 ${kids[0].name} iş axtaranda müsahibədə soyadını eşidən adam ayağa qalxdı: «${P.name}? Allah rəhmət eləsin, çox yaxşı insan idi.»` });
  if (kids.length && r.com <= 30) rows.push({ y: rnd(2, 9), t: `🌫️ ${kids[0].name} uzun illər ${gen(P.name)} adının arxasında qalan söz-söhbətlə yaşadı.` });
  if (agWorth() < -5000 && kids.length) rows.push({ y: rnd(1, 3), t: `📜 Borclar övladların çiyninə düşdü: ${kids[0].name} onları illərlə ödədi.` });
  return rows;
}

// ---------------- tests / debugging ----------------
globalThis.Agents = { tick: agentsTick, of: agOf, mem: agMem, trust: agTrust, rep: agRep, repAdd, cls: agClassNow, world: worldCond, fate: agFate, sched: agSched, act: agAct, cond: agCond, init: agInit, want: () => AG_WANT, hire: agHireMul, kidEdge: agKidEdge, book: agBookFacts, epi: agEpilogue, person: agPersonHtml, me: agMeHtml, AMB: AG_AMB, FLAGS: AG_FLAGS };
