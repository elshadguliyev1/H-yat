/* Investigations: detective cases (police, private detective, journalist) and long research projects (scientist, doctor).
   - Cases come from hand-written templates (data/cases.json) + a generator bound to a seed: caseGen(tpl, seed) is a pure
     function, so the same seed always gives the same suspects, alibis, traces and the same culprit.
   - The player spends activities (P.acts) to inspect the scene, interrogate, order technical checks and canvass witnesses;
     comparing cards is free; the accusation decides. A wrong accusation can put an innocent in prison — and the truth
     surfaces years later (career, reputation, a memory that stays).
   - Research: hypothesis → design (sample, control group, blinding) → quarters of work → numbers to read → publication,
     grants, the temptation to "fix" the data, and discoveries that are recognised only years later.
   Everything lives in P.cases (created lazily, so old saves without it keep working). */
"use strict";

let CASES = null; // data/cases.json
function loadCases(json) { CASES = json; }
if (typeof window !== "undefined" && typeof fetch === "function") fetch("data/cases.json").then(r => r.json()).then(loadCases).catch(() => {});

// ---------- a local seeded generator (does not touch the life's RNG) ----------
function caseRng(seed) {
  let s = seed >>> 0;
  const f = () => { let t = (s = (s + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = a => a[Math.floor(f() * a.length)];
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  f.gauss = () => { const u = Math.max(1e-9, f()), v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return f;
}
const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const newSeed = () => (R() * 4294967296) >>> 0;

// ---------- state (lazy: an old save without P.cases simply starts empty) ----------
function caseState() {
  if (!P.cases || typeof P.cases !== "object") P.cases = {};
  const C = P.cases;
  C.active = C.active || []; C.done = C.done || []; C.rep = C.rep ?? 0; C.awards = C.awards || [];
  C.queue = C.queue || []; C.later = C.later || []; C.inbox = C.inbox || []; C.n = C.n || 0;
  C.lab = C.lab || {}; const L = C.lab; L.pubs = L.pubs || []; L.proj = L.proj || null; L.grant = L.grant || null; L.fund = L.fund || 0; L.count = L.count || 0; L.failed = L.failed || 0;
  return C;
}
function caseRole() {
  const j = P && P.job; if (!j || j.susp || inPrison() || (P.army && !P.army.done)) return null;
  return ["polis", "dedektiv", "jurnalist"].includes(j.id) ? j.id : null;
}
function labRole() {
  const j = P && P.job; if (!j || j.susp || inPrison() || (P.army && !P.army.done)) return null;
  return j.id === "alim" ? "alim" : j.id === "hekim" || j.id === "cerrah" ? "hekim" : null;
}
const caseTpl = id => CASES && CASES.detective.find(t => t.id === id);
const caseCard = (c, id) => c.cards.find(x => x.id === id);
const caseKnown = (c, id) => c.found.includes(id);
const caseSolvedCount = () => caseState().done.filter(d => d.outcome === "həll" || (d.outcome === "səhv" && !d.revealed)).length;

// ---------- the generator ----------
function caseGen(tplId, seed, opts = {}) {
  const T = caseTpl(tplId); if (!T) throw new Error("naməlum iş şablonu: " + tplId);
  const r = caseRng(seed), A = CASES.attrs[T.attr];
  const n = r.int(T.n[0], T.n[1]);
  const roles = r.shuffle(T.suspects).slice(0, n);
  const used = new Set();
  const person = g => { let nm, k = 0; do { nm = r.pick(NAMES[g]) + " " + surname(r.pick(SURN), g); } while (used.has(nm) && ++k < 50); used.add(nm); return nm; };
  const vg = r.pick(["k", "q"]), vname = person(vg), victim = r.pick(T.victims);
  const vals = A.vals ? r.shuffle(A.vals) : null, codes = new Set();
  const attrOf = i => { if (vals) return vals[i % vals.length]; let v; do { v = T.attr === "phone" ? "…" + String(r.int(10, 99)) : String(r.int(1000, 9999)); } while (codes.has(v)); codes.add(v); return v; };
  const t0 = r.int(T.hour[0], T.hour[1]) * 60 + r.pick([0, 10, 20, 30]), t1 = t0 + 40;
  const culprit = r.int(0, n - 1);
  const herring = r.pick([...Array(n).keys()].filter(i => i !== culprit));
  const alibi = r.shuffle(CASES.alibi), secret = r.pick(CASES.secrets);
  const suspects = roles.map((ro, i) => {
    const g = r.pick(["k", "q"]);
    return { name: person(g), g, age: r.int(24, 62) + (T.old ? 28 : 0), rel: ro.rel, motive: ro.motive, attr: attrOf(i), place: alibi[i % alibi.length].at, src: alibi[i % alibi.length].src,
      from: t0 - r.int(60, 120), to: t1 + r.int(50, 110) };
  });
  // who could physically do it (the means): the culprit and one or two others
  const others = r.shuffle([...Array(n).keys()].filter(i => i !== culprit));
  const holders = [culprit, ...others.slice(0, r.int(1, Math.min(2, others.length)))].sort((a, b) => a - b);
  const S = suspects, cards = [];
  cards.push({ id: "sc", k: "sc", t: `Hadisə saat ${hhmm(t0)} ilə ${hhmm(t1)} arası baş verib. ${T.means.clue}` });
  cards.push({ id: "mn", k: "mn", holders, t: `${T.means.list}: ${holders.map(i => S[i].name).join(", ")}.` });
  const trC = t0 + r.int(5, 35), trH = t0 + r.int(0, 40);
  S.forEach((s, i) => {
    cards.push({ id: "st" + i, k: "st", s: i, v: 1, t: `“${hhmm(s.from)} – ${hhmm(s.to)} arası ${s.place} idim. Nə olduğunu səhər eşitdim.”` });
    const v2 = i === culprit ? `İfadəsini dəyişdi: “Yaxşı… saat ${hhmm(trC - r.int(5, 15))} radələrində on-on beş dəqiqəlik çıxmışdım, siqaret almağa. Uzağa getməmişdim, and içirəm.”`
      : i === herring ? `Nəhayət danışdı: “Düzünü deyim: saat ${hhmm(trH - 10)} radələrində ${secret.near} idim. ${secret.why}”`
      : `“Sizə hər şeyi demişəm. ${hhmm(s.from)} – ${hhmm(s.to)} arası ${s.place} idim. Yüz dəfə soruşsanız da, cavab eynidir.”`;
    cards.push({ id: "sx" + i, k: "st", s: i, v: 2, t: v2 });
    if (i !== culprit && i !== herring) cards.push({ id: "cf" + i, k: "cf", s: i, t: `${s.src}: ${s.name} ${hhmm(s.from + 10)} – ${hhmm(s.to - 10)} arası həqiqətən ${s.place} olub.` });
  });
  const tr = (id, s, near, time, scene) => ({ id, k: "tr", attr: S[s].attr, near, time, scene, t: A.trace.replace("{attr}", S[s].attr).replace("{time}", hhmm(time)).replace("{near}", near) });
  cards.push(tr("trC", culprit, T.near, trC, true), tr("trH", herring, secret.near, trH, false));
  const scene = T.scene.replace("{victim}", victim).replace("{vname}", vname);
  return { tpl: T.id, seed, title: (opts.cold ? "Soyuq iş: " : "") + T.title, icon: T.icon, kind: T.kind, tier: T.tier, scene, victim: `${victim} ${vname}`,
    attr: T.attr, label: A.label, window: [t0, t1], suspects, culprit, herring, cards,
    q: { tech: r.shuffle(["trC", "trH"]), wit: r.shuffle(cards.filter(x => x.k === "cf").map(x => x.id)) } };
}

// ---------- opening, steps, comparing, accusing ----------
function caseTemplatesFor(role) {
  return CASES.detective.filter(t => !t.chain_only && t.for.includes(role) && (role !== "polis" || (P.job && P.job.lv >= (t.min_lv || 0))));
}
function caseOpen(tplId, opts = {}) {
  const C = caseState(), role = opts.role || caseRole(); if (!role) return null;
  const T = caseTpl(tplId), seed = opts.seed ?? newSeed();
  const g = caseGen(tplId, seed, opts);
  const span = opts.cold ? [T.span[0] + 4, T.span[1] + 4] : T.span;
  const quarters = caseRng(seed ^ 0x51ed).int(span[0], span[1]);
  const c = Object.assign(g, { id: "c" + (++C.n), role, start: P.day, until: Cal.addMonths(P.day, 3 * quarters), quarters, found: [], asked: {}, notes: [], facts: {}, cold: !!opts.cold, link: opts.link || null });
  C.active.push(c);
  log(`${c.icon} Yeni iş: “${c.title}” (${roleWord(role)}). Müddət: ${spanWord(quarters)}.`);
  return c;
}
const roleWord = r => ({ polis: "rəhbərlik tapşırdı", dedektiv: "müştəri müraciət etdi", jurnalist: "redaksiya tapşırığı" })[r] || "";
const spanWord = q => q < 4 ? `${q * 3} ay` : q % 4 ? `${Math.floor(q / 4)} il ${(q % 4) * 3} ay` : `${q / 4} il`;
// a new case on request (detective / journalist take one; police ask the chief)
function caseCanNew() { const r = caseRole(); return !!(r && CASES && !caseState().active.some(c => c.role === r) && caseTemplatesFor(r).length); }
function caseNew() { if (!caseCanNew()) return null; const r = caseRole(); return caseOpen(pick(caseTemplatesFor(r)).id); }

function caseReveal(c, id) { if (!caseKnown(c, id)) { c.found.push(id); return id; } return null; }
const CASE_STEPS = {
  scene: { icon: "🔍", t: "Cinayət yerini incələ" },
  tech: { icon: "📡", t: "Texniki ekspertiza: kameralar, zənglər, bank" },
  wit: { icon: "🚪", t: "Şahidləri dolaş, alibiləri yoxla" },
  ask: { icon: "🗣️", t: "Dindir" }
};
// which steps are still useful (UI shows only these, so no button is dead)
function caseSteps(c) {
  const out = [];
  if (!caseKnown(c, "sc")) out.push({ k: "scene" });
  if (c.q.tech.some(id => !caseKnown(c, id))) out.push({ k: "tech" });
  if (c.q.wit.some(id => !caseKnown(c, id))) out.push({ k: "wit" });
  c.suspects.forEach((s, i) => { const lv = c.asked[i] || 0; if (lv < 2) out.push({ k: "ask", i, t: lv ? `Sıxışdır: ${s.name}` : `Dindir: ${s.name}` }); });
  return out;
}
// one investigative step = one activity of the quarter
function caseDo(c, k, i) {
  if (P.acts <= 0) return { text: "Bu üç ayın vaxtı bitdi. +3 ay bas.", none: true };
  if (!c || !caseState().active.includes(c)) return { text: "Bu iş artıq bağlanıb.", none: true };
  const got = []; let text = "";
  if (k === "scene") { got.push(caseReveal(c, "sc"), caseReveal(c, "mn")); text = "Saatlarla cinayət yerində qaldın: hər qapı, hər kül qabı. Ekspertlərin rəyi və kimlərin içəri girə biləcəyi aydınlaşdı."; }
  else if (k === "tech") { const id = c.q.tech.find(x => !caseKnown(c, x)); if (id) got.push(caseReveal(c, id)); text = id ? "Operatorlardan, kameralardan və bankdan cavab gəldi. İzdə ad yoxdur — yalnız əlamət." : "Texniki ekspertiza deyəcəyini deyib."; }
  else if (k === "wit") { const id = c.q.wit.find(x => !caseKnown(c, x)); if (id) got.push(caseReveal(c, id)); text = id ? "Qapı-qapı gəzdin. Kimsə nəyisə gördü, kimsə kimisə tanıdı." : "Danışmaq istəyən şahid qalmayıb."; }
  else if (k === "ask") {
    const s = c.suspects[i]; if (!s) return { text: "Belə şübhəli yoxdur.", none: true };
    const lv = c.asked[i] || 0; if (lv >= 2) return { text: `${s.name} daha heç nə demir.`, none: true };
    c.asked[i] = lv + 1; got.push(caseReveal(c, (lv ? "sx" : "st") + i));
    if (!lv) text = `${s.name} (${s.rel}) danışdı. ${c.label}: ${s.attr}. Bildiyin motiv: ${s.motive}`;
    else { text = i === c.culprit || i === c.herring ? `${s.name} uzun müddət susdu, sonra ifadəsini dəyişdi.` : `${s.name} əsəbiləşdi: “Məni nəyə görə sıxışdırırsınız?”`;
      if (i !== c.culprit && i !== c.herring && P.job) { P.job.boss = clamp(P.job.boss - 3); text += " Vəkili rəhbərliyə şikayət yazdı."; } }
  }
  else return { text: "Naməlum addım.", none: true };
  spendTime(4);
  return { text, cards: got.filter(Boolean) };
}
const noteKey = (a, b) => [a, b].sort().join("|");
// comparing two known cards is free: it is thinking, not legwork
function caseCompare(c, a, b) {
  if (a === b || !caseKnown(c, a) || !caseKnown(c, b)) return { res: "none", text: "İki fərqli, artıq tapılmış kart seç." };
  const key = noteKey(a, b), had = c.notes.find(n => n.key === key); if (had) return { res: had.res, text: had.text, again: true };
  let A = caseCard(c, a), B = caseCard(c, b);
  const ord = { st: 0, cf: 1, tr: 2, sc: 3, mn: 4 }; if (ord[A.k] > ord[B.k]) [A, B] = [B, A];
  const S = c.suspects, F = i => (c.facts[i] = c.facts[i] || {});
  let res = "none", text = "Bu iki kart arasında əlaqə tapılmadı.";
  if (A.k === "st" && B.k === "tr") {
    const s = S[A.s];
    if (B.attr !== s.attr) text = `İzdəki əlamət (${B.attr}) ${gen(s.name)} ${c.label.toLowerCase()} ilə uyğun gəlmir.`;
    else if (A.v === 2 && A.s === c.herring && !B.scene) { res = "clear"; F(A.s).cleared = true; text = `Üst-üstə düşür: ${s.name} həmin vaxt cinayət yerində yox, ${B.near} olub. Yalan danışırdı, amma başqa səbəbdən.`; }
    else if (B.scene) { res = "contra"; F(A.s).scene = true; text = `ZİDDİYYƏT! ${s.name} saat ${hhmm(B.time)} radələrində ${B.near} olub. Halbuki “${s.place}” deyirdi.`; }
    else { res = "lie"; F(A.s).lie = true; text = `${s.name} yalan danışıb: həmin vaxt “${s.place}” yox, ${B.near} olub. Nəyisə gizlədir — amma cinayət yerindən uzaqda imiş.`; }
  } else if (A.k === "st" && B.k === "cf") {
    if (A.s === B.s) { res = "ok"; F(A.s).confirmed = true; text = `Alibi təsdiqlənir: ${S[A.s].name} doğru deyir.`; } else text = "Bu təsdiq başqa adama aiddir.";
  } else if (A.k === "st" && B.k === "st") {
    if (A.s !== B.s) text = "Fərqli adamların ifadələri bir-birinə toxunmur.";
    else if (A.s === c.culprit) { res = "contra"; F(A.s).changed = true; text = `ZİDDİYYƏT! ${S[A.s].name} əvvəl heç yerə çıxmadığını deyirdi, indi “bir az çıxmışdım” deyir.`; }
    else if (A.s === c.herring) { res = "lie"; F(A.s).lie = true; text = `${S[A.s].name} ilk ifadəsində yalan deyib — indi başqa yer deyir. Bunu iz ilə yoxla.`; }
    else { res = "ok"; text = `${gen(S[A.s].name)} hər iki ifadəsi eynidir: ardıcıldır.`; }
  } else if (A.k === "tr" && B.k === "sc") {
    const inW = A.time >= c.window[0] && A.time <= c.window[1];
    if (A.scene && inW) { res = "lead"; text = `Bu iz düz cinayət vaxtına və yerinə düşür. ${c.label} — ${A.attr}. Kimindir?`; }
    else if (inW) { res = "ok"; text = "İz cinayət vaxtına düşür, amma yeri başqadır."; }
  } else if (A.k === "st" && B.k === "mn") {
    res = "ok"; text = B.holders.includes(A.s) ? `${gen(S[A.s].name)} imkanı olub: siyahıdadır.` : `${S[A.s].name} siyahıda yoxdur: bunu edə bilməzdi.`;
  }
  c.notes.push({ key, a, b, res, text });
  if (res === "contra" && caseTpl(c.tpl).bribe && !c.bribe && A.s === c.culprit) c.bribe = { amount: [0, 15000, 30000, 60000][c.tier], open: true }; // the guilty party feels the net closing
  return { res, text };
}
// how strong an accusation of suspect i would be (shown to the player as weak / medium / strong)
function caseStrength(c, i) {
  const f = c.facts[i] || {}, mn = caseKnown(c, "mn") ? caseCard(c, "mn") : null;
  let s = 0;
  if (f.scene) s += 2; if (f.changed) s += 1; if (f.lie) s += 1;
  if (mn) s += mn.holders.includes(i) ? 1 : -2;
  if (f.confirmed) s -= 3; if (f.cleared) s -= 2;
  if (c.bribe && c.bribe.refused && i === c.culprit) s += 1;
  return s;
}
const strengthWord = s => s >= 3 ? "güclü" : s >= 1 ? "orta" : "zəif";
// the bribe (corruption cases): take it and bury the case, or refuse — and the attempt itself becomes evidence
function caseBribe(c, accept) {
  if (!c.bribe || !c.bribe.open) return null;
  c.bribe.open = false; const C = caseState();
  if (accept) {
    P.money += c.bribe.amount; c.bribe.taken = true;
    if (typeof traitHit === "function") traitHit("honesty", -10);
    if (typeof remember === "function") remember("rusvet_" + c.id, -3, `“${c.title}” işini pula basdırdın`);
    C.later.push({ k: "bribe", day: Cal.addMonths(P.day, rnd(12, 72)), cid: c.id, title: c.title, amount: c.bribe.amount });
    caseClose(c, "ört-basdır", { accused: null });
    log(`💵 “${c.title}”: zərf qəbul olundu, iş “sübut yoxdur” deyə bağlandı.`);
    return { text: `Zərfdə ${fmtMoney(c.bribe.amount)} var idi. İş “sübut yoxdur” qərarı ilə bağlandı. Gecə yuxun qaçdı.`, changes: [["money", c.bribe.amount]] };
  }
  c.bribe.refused = true; C.rep = clamp(C.rep + 3);
  if (typeof traitHit === "function") traitHit("honesty", 4);
  return { text: "Zərfi geri itələdin və protokola yazdın. Rüşvət cəhdi özü də sübutdur.", changes: [] };
}
// the accusation (for a journalist: publishing the investigation)
function caseAccuse(c, i) {
  const C = caseState(); if (!C.active.includes(c)) return null;
  const s = c.suspects[i], st = caseStrength(c, i), right = i === c.culprit, T = caseTpl(c.tpl), real = c.suspects[c.culprit];
  const changes = [];
  if (c.role === "jurnalist") {
    if (right && (st >= 2 || chance(0.25 + 0.15 * Math.max(0, st)))) return caseWin(c, i, `Araşdırman manşetə çıxdı. Bir həftə sonra ${s.name} saxlanıldı. Redaksiyada hamı ayağa qalxdı.`);
    if (right) { C.rep = clamp(C.rep - 3); jobHit(-6); caseClose(c, "bəraət", { accused: s.name }); return { text: `Material çıxdı, amma sübutlar zəif idi. ${s.name} vəkillərlə qayıtdı, iş məhkəməyə çatmadı.`, changes }; }
    const fine = rnd(3000, 9000) * c.tier; P.money -= fine; changes.push(["money", -fine]);
    C.rep = clamp(C.rep - 15); jobHit(-25); if (typeof traitHit === "function") traitHit("responsibility", -4);
    if (typeof remember === "function") remember("bohtan_" + c.id, -3, `Yazdığın material ${gen(s.name)} həyatını alt-üst etdi — o, günahsız idi`);
    caseClose(c, "böhtan", { accused: s.name, culprit: real.name });
    log(`⚖️ Böhtan iddiası: ${s.name} qəzeti məhkəməyə verdi, ${fmtMoney(fine)} təzminat.`);
    return { text: `${s.name} günahsız çıxdı. İşini itirdi, qapısına yazılar yazıldı. Məhkəmə səni ${fmtMoney(fine)} təzminata məhkum etdi.`, changes };
  }
  if (right) {
    if (st >= 2 || chance(0.25 + 0.15 * Math.max(0, st))) return caseWin(c, i, `Məhkəmə ${acc(s.name)} günahkar bildi. Hökm oxunanda ${gen(c.victim)} ailəsi sənə baxıb başını əydi.`);
    C.rep = clamp(C.rep - 3); jobHit(-6); caseClose(c, "bəraət", { accused: s.name });
    if (typeof remember === "function") remember("beraet_" + c.id, -2, `${s.name} sübut çatışmadığı üçün bəraət aldı`);
    coldLater(c, 0.6);
    return { text: `Məhkəmə sübutları yetərsiz saydı: ${s.name} bəraət aldı. Zaldan çıxanda gülümsədi. Sən bilirdin — amma sübut edə bilmədin.`, changes };
  }
  // the wrong person
  if (chance(clamp(0.25 + 0.15 * st, 0.05, 0.9))) {
    const years = rnd(3, 6) + c.tier * 2;
    C.later.push({ k: "truth", day: Cal.addMonths(P.day, rnd(18, 96)), cid: c.id, title: c.title, name: s.name, culprit: real.name, years });
    caseClose(c, "səhv", { accused: s.name, culprit: real.name, years, revealed: false });
    jobHit(4); C.rep = clamp(C.rep + 1);
    log(`⚖️ “${c.title}”: ${s.name} ${years} il həbsə məhkum edildi.`);
    return { text: `Məhkəmə ${acc(s.name)} ${years} il həbsə məhkum etdi. Konvoy aparanda dönüb sənə baxdı və pıçıldadı: “Mən etməmişəm.” İş bağlandı.`, changes };
  }
  C.rep = clamp(C.rep - 6); jobHit(-12);
  caseClose(c, "uğursuz", { accused: s.name });
  coldLater(c, 0.5);
  return { text: `Məhkəmədə ${gen(s.name)} alibisi ortaya çıxdı və ittiham çökdü. Rəhbər səni otağına çağırdı. Əsl günahkar isə hələ də azadlıqdadır.`, changes };
}
function jobHit(d) { if (P.job) { P.job.perf = clamp(P.job.perf + d); P.job.boss = clamp(P.job.boss + Math.round(d / 2)); } }
function coldLater(c, p) { if (!c.cold && chance(p)) caseState().queue.push({ tpl: c.tpl, seed: c.seed, cold: true, day: Cal.addMonths(P.day, rnd(30, 120)), until: Cal.addMonths(P.day, 200) }); }
function caseWin(c, i, text) {
  const C = caseState(), T = caseTpl(c.tpl), changes = [];
  C.rep = clamp(C.rep + 4 + c.tier * 3 + (c.cold ? 6 : 0)); jobHit(8 + c.tier * 4);
  if (c.role === "dedektiv") { const fee = Math.round([0, 900, 2200, 5000][c.tier] * (1 + C.rep / 100)); P.money += fee; changes.push(["money", fee]); text += ` Müştəri ${fmtMoney(fee)} qonorar ödədi.`; }
  if (c.role === "jurnalist") { P.fame = clamp(Math.round((P.fame || 0) + c.tier * 2)); text += " Adın şəhərdə tanınmağa başladı."; }
  if (c.role === "polis" && c.tier >= 2 && P.job && P.job.perf >= 70 && chance(0.25 + C.rep / 300) && promote()) text += ` Əmr oxundu: ${jobTitle()}!`;
  P.stats.casesSolved = (P.stats.casesSolved || 0) + 1;
  if (typeof remember === "function" && (c.tier >= 3 || c.cold)) remember("is_" + c.id, 3, `“${c.title}”: həqiqəti üzə çıxardın`);
  if (typeof traitHit === "function") traitHit("responsibility", 2);
  if (T.next) C.queue.push({ tpl: T.next, day: Cal.addMonths(P.day, rnd(6, 18)), link: c.id, until: Cal.addMonths(P.day, 60) });
  caseClose(c, "həll", { accused: c.suspects[i].name, culprit: c.suspects[i].name });
  caseAwards("detective");
  log(`${c.icon} “${c.title}” həll olundu.`);
  return { text, changes, win: true };
}
function caseClose(c, outcome, extra = {}) {
  const C = caseState(); C.active = C.active.filter(x => x !== c);
  C.done.push(Object.assign({ id: c.id, tpl: c.tpl, title: c.title, icon: c.icon, kind: c.kind, role: c.role, age: P.age, day: P.day, outcome, cold: c.cold }, extra));
}
function caseAwards(kind) {
  const C = caseState(), list = (CASES.awards || {})[kind] || [];
  const n = kind === "detective" ? caseSolvedCount() : C.lab.pubs.filter(p => !p.retracted).length;
  for (const [need, t] of list) if (n >= need && !C.awards.some(a => a.t === t)) {
    C.awards.push({ t, age: P.age, kind }); C.rep = clamp(C.rep + 5); P.fame = clamp(Math.round((P.fame || 0) + 2));
    log(`🏅 Mükafat: ${t}.`); C.inbox.push({ id: "aw" + C.awards.length, icon: "🏅", title: t, text: `${n} ${kind === "detective" ? "həll olunmuş iş" : "elmi nəşr"} — həmkarların bunu qeyd etdi. Zalda alqış, evdə isə soyumuş çay.` });
  }
}

// ---------- research ----------
const labSci = () => CASES && CASES.science;
// three hypotheses on the table: derived from the life's seed and the project count (opening the screen changes nothing)
function labOffers() {
  const role = labRole(); if (!role || !CASES) return [];
  const L = caseState().lab, r = caseRng(((P.seed || 1) ^ Math.imul(L.count + 1, 2654435761)) >>> 0);
  return r.shuffle(labSci()[role]).slice(0, 3).map(h => {
    const prior = 0.15 + r() * 0.7, seen = clamp(prior + (r() - 0.5) * 0.7 * (1 - P.st.smarts / 130), 0, 1);
    return { id: h.id, h, prior, hint: seen < 0.35 ? "zəif" : seen < 0.6 ? "orta" : "güclü", seed: (r() * 4294967296) >>> 0 };
  });
}
function labCost(d) { const S = labSci().samples.find(x => x.id === d.sample); return S.cost + (d.blind ? 500 : 0); }
function labStart(offerIdx, d) {
  const L = caseState().lab; if (L.proj && L.proj.stage !== "design") return { text: "Artıq bir layihə gedir.", none: true };
  if (P.acts <= 0) return { text: "Bu üç ayın vaxtı bitdi.", none: true };
  const S = labSci().samples.find(x => x.id === d.sample); if (!S) return { text: "Seçmə seçilməyib.", none: true };
  const cost = labCost(d), fromFund = Math.min(L.fund, cost), own = cost - fromFund;
  if (own > P.money) return { text: `Bu dizayn ${fmtMoney(cost)} tələb edir. Qrant al və ya daha kiçik seçmə seç.`, none: true };
  let p = L.proj;
  if (!p) { const o = labOffers()[offerIdx]; if (!o) return { text: "Hipotez seçilməyib.", none: true }; L.count++;
    const r = caseRng(o.seed); p = L.proj = { id: o.id, t: o.h.t, field: o.h.field, unit: o.h.unit, seed: o.seed, prior: o.prior, bold: o.prior < 0.4, truth: r() < o.prior, eff: o.h.eff * (0.7 + r() * 0.6), base: o.h.base, sd: o.h.sd, run: 0, since: P.day }; }
  L.fund -= fromFund; P.money -= own; spendTime(10);
  Object.assign(p, { stage: "run", runStart: P.day, design: { sample: d.sample, control: !!d.control, blind: !!d.blind }, until: Cal.addMonths(P.day, 3 * S.q), work: 0, res: null });
  log(`🔬 Eksperiment başladı: “${p.t}” (${S.t.toLowerCase()}, ${d.control ? "nəzarət qrupu ilə" : "nəzarət qrupu olmadan"}${d.blind ? ", kor üsulla" : ""}).`);
  return { text: `Laboratoriya işə düşdü. Nəticələr ~${S.q * 3} aya hazır olacaq.${cost ? ` Xərc: ${fmtMoney(cost)}${fromFund ? ` (${fmtMoney(fromFund)} qrantdan)` : ""}.` : ""}`, changes: own ? [["money", -own]] : [] };
}
function labWork() {
  const p = caseState().lab.proj; if (!p || p.stage !== "run" || p.work >= 3) return { text: "İndi laboratoriyada ediləcək iş yoxdur.", none: true };
  if (P.acts <= 0) return { text: "Bu üç ayın vaxtı bitdi.", none: true };
  spendTime(8); p.work++;
  return { text: pick(["Gecələr laboratoriyada qaldın: cihazları yenidən kalibrlədin, səhv ölçmələri təkrarladın.", "Hər nümunəni iki dəfə yoxladın. Assistentlər deyinsə də, rəqəmlər təmizləndi.", "Protokolu sətir-sətir yoxladın, iki kiçik xəta tapdın."]) + " (ölçmə xətası azaldı)" };
}
function labResults(p) {
  const S = labSci().samples.find(x => x.id === p.design.sample), r = caseRng((p.seed ^ Math.imul(p.run + 7, 40503)) >>> 0);
  let se = p.sd / Math.sqrt(S.n / 2) * (p.design.control ? 1 : 1.5) * Math.pow(0.85, p.work || 0);
  const bias = (p.design.control ? 0 : 0.45 * p.eff) + (p.design.blind ? 0 : 0.6 * se);
  const eff = p.truth ? p.eff : 0, rd = v => Math.round(v * 10) / 10;
  const mC = rd(p.base + r.gauss() * se), mT = rd(p.base + eff + bias + r.gauss() * se);
  const eC = rd(se * (0.9 + r() * 0.2)), eT = rd(se * (0.9 + r() * 0.2));
  return { mC, mT, eC: Math.max(0.1, eC), eT: Math.max(0.1, eT) };
}
// the reading rule shown to the player: difference above the sum of the error bars = real; below half of it = none
function labVerdict(res) { const d = res.mT - res.mC, e = res.eC + res.eT; return d > e ? "real" : d < e / 2 ? "none" : "unclear"; }
function labTier(d) { return clamp(["s", "m", "l"].indexOf(d.sample) + (d.control ? 1 : 0) + (d.blind ? 1 : 0) - 1, 0, 3); }
function labInterpret(v) {
  const C = caseState(), L = C.lab, p = L.proj; if (!p || p.stage !== "results") return null;
  const right = labVerdict(p.res);
  if (v !== right) { p.misread = (p.misread || 0) + 1; C.rep = clamp(C.rep - 2);
    return { text: v === "real" ? "Rəyçi yazdı: “Fərq xəta həddinin içindədir. Bu, effekt deyil, səs-küydür.” Məqalə geri qaytarıldı." : right === "real" ? "Həmkarın rəqəmlərə baxıb başını buladı: “Fərq xətaların cəmindən böyükdür. Sən kəşfi əlindən buraxırsan!”" : "Rəhbərin qeyd yazdı: “Rəqəmləri yenidən oxu: fərqi xətaların cəmi ilə müqayisə et.”", wrong: true }; }
  p.read = right;
  if (right === "real") return labPublish(false);
  p.stage = right === "none" ? "null" : "unclear";
  return { text: right === "none" ? "Effekt yoxdur. Hipotez təsdiqlənmədi. Bu da elmdir — amma qrant komissiyası belə düşünmür." : "Nəticə qeyri-müəyyəndir: fərq var, amma kifayət qədər inandırıcı deyil. Daha böyük seçmə lazımdır." };
}
function labPublish(fraud) {
  const C = caseState(), L = C.lab, p = L.proj, tier = fraud ? Math.max(2, labTier(p.design)) : labTier(p.design), J = labSci().journals[tier];
  const pub = { t: p.t, field: p.field, age: P.age, day: P.day, tier, truth: p.truth, fraud: !!fraud, bold: p.bold };
  L.pubs.push(pub); L.proj = null;
  C.rep = clamp(C.rep + 3 + tier * 3); jobHit(8 + tier * 3); P.fame = clamp(Math.round((P.fame || 0) + tier));
  if (fraud) { C.later.push({ k: "fraud", day: Cal.addYears(P.day, 1), pi: L.pubs.length - 1 }); if (typeof traitHit === "function") traitHit("honesty", -12); }
  else if (p.truth && p.bold) C.later.push({ k: "recog", day: Cal.addYears(P.day, rnd(5, 18)), pi: L.pubs.length - 1 });
  else if (p.truth) C.later.push({ k: "cite", day: Cal.addYears(P.day, rnd(2, 5)), pi: L.pubs.length - 1 });
  else C.later.push({ k: "replic", day: Cal.addYears(P.day, rnd(2, 6)), pi: L.pubs.length - 1 });
  caseAwards("science");
  log(`📄 Məqalə ${J} dərc olundu: “${pub.t}”.`);
  return { text: `${fraud ? "Bir neçə “kənar” ölçməni atdın. Cədvəl gözəl göründü. " : ""}Məqalə ${J} qəbul olundu!${p.bold && !fraud ? " Cəsarətli ideya idi — çoxları hələ inanmır." : ""}`, win: true };
}
function labNull(publish) {
  const C = caseState(), L = C.lab, p = L.proj; if (!p || !["null", "unclear"].includes(p.stage)) return null;
  L.proj = null;
  if (publish) { L.pubs.push({ t: "Təsdiqlənməyən hipotez: " + p.t, field: p.field, age: P.age, day: P.day, tier: 0, truth: !p.truth, neg: true }); C.rep = clamp(C.rep + 2); if (typeof traitHit === "function") traitHit("honesty", 3); log(`📄 Mənfi nəticə dərc olundu: “${p.t}”.`); return { text: "Mənfi nəticəni dürüstcə dərc etdin. Kiçik jurnal, az oxucu — amma başqaları eyni divara dəyməyəcək." }; }
  return { text: "Hipotezi bir kənara qoydun. Dəftərdə bir səhifə daha bağlandı." };
}
function labRepeat() { const p = caseState().lab.proj; if (!p || p.stage !== "unclear") return null; p.stage = "design"; p.run++; return { text: "Eyni hipotez, yeni dizayn. Bu dəfə daha diqqətli." }; }
function labGrant() {
  const C = caseState(), L = C.lab; if (L.grant) return { text: "Qrantın hələ davam edir.", none: true };
  if (P.acts <= 0) return { text: "Bu üç ayın vaxtı bitdi.", none: true };
  spendTime(4);
  const p = clamp(0.12 + C.rep / 120 + (P.st.smarts - 50) / 200 + L.pubs.filter(x => !x.retracted).length * 0.04 - L.failed * 0.05, 0.05, 0.8);
  if (!chance(p)) { C.rep = clamp(C.rep - 1); return { text: pick(["Komissiya yazdı: “Layihə maraqlıdır, amma prioritet deyil.”", "Rəylərdən biri: “Müəllifin nəşrləri azdır.” Bu il qrant yoxdur.", "Müraciətin son gün gecə yarısı göndərildi — və rədd edildi."]) }; }
  const amount = Math.round((4000 + C.rep * 300 + rnd(0, 6000)) / 500) * 500;
  L.fund += amount; L.grant = { amount, since: P.day, until: Cal.addMonths(P.day, 24) };
  log(`📑 Elmi qrant qazandı: ${fmtMoney(amount)} (2 il, hesabat məcburidir).`);
  return { text: `Qrant qəbul olundu: ${fmtMoney(amount)}. İki il ərzində nəticə dərc etməlisən — yoxsa hesabat “uğursuz” sayılacaq.` };
}

// ---------- the quarter: deadlines, new assignments, results, consequences that arrive years later ----------
function caseQuarter() {
  if (!P || !P.alive || !CASES) return;
  const C = caseState(), role = caseRole();
  if (P.flags && P.flags.ex_polis == null && (P.jobs || []).some(j => j.id === "polis")) P.flags.ex_polis = P.age;
  for (const c of C.active.slice()) {
    if (c.role !== role) { caseClose(c, "təhvil"); continue; } // left the job: the file goes to a colleague
    if (P.day >= c.until) { caseClose(c, "soyudu"); jobHit(-6); C.rep = clamp(C.rep - 2); coldLater(c, 0.5); log(`🗄️ “${c.title}” müddətində açılmadı, arxivə getdi.`); }
  }
  for (const q of C.queue.slice()) {
    if (q.day > P.day) continue;
    const T = caseTpl(q.tpl), ok = role && T && (T.chain_only ? ["polis", "jurnalist"].includes(role) : T.for.includes(role)) && !C.active.some(x => x.role === role);
    if (ok) { C.queue.splice(C.queue.indexOf(q), 1); const c = caseOpen(q.tpl, { seed: q.seed, cold: q.cold, link: q.link }); if (c) C.inbox.push({ id: "q" + c.id, icon: c.icon, title: c.title, text: q.cold ? "Arxivdən köhnə qovluq çıxdı: yeni ekspertiza üsulları köhnə dəlilləri danışdıra bilər. İş yenidən açıldı." : "Əvvəlki iş bitməyib: pulun izi daha yuxarıya gedir." }); }
    else if (P.day > q.until) C.queue.splice(C.queue.indexOf(q), 1);
  }
  if (role === "polis" && !C.active.some(x => x.role === "polis") && chance(0.4)) { const list = caseTemplatesFor("polis"); if (list.length) caseOpen(pick(list).id); }
  const L = C.lab, p = L.proj;
  if (p && p.stage === "run" && P.day >= p.until && labRole()) { p.res = labResults(p); p.stage = "results"; log(`🔬 Eksperimentin nəticələri hazırdır: “${p.t}”.`); }
  if (L.grant && P.day >= L.grant.until) {
    const okG = L.pubs.some(x => x.day >= L.grant.since);
    if (okG) { C.rep = clamp(C.rep + 3); log("📑 Qrant hesabatı qəbul olundu."); } else { C.rep = clamp(C.rep - 8); L.failed++; log("📑 Qrant hesabatı: nəticə yoxdur. Fond növbəti müraciətlərə şübhə ilə baxacaq."); }
    L.grant = null;
  }
  for (const x of C.later.slice()) if (x.day <= P.day) { C.later.splice(C.later.indexOf(x), 1); caseLater(x); }
}
function caseLater(x) {
  const C = caseState(), L = C.lab;
  if (x.k === "truth") {
    const d = C.done.find(o => o.id === x.cid); if (d) d.revealed = true;
    C.rep = clamp(C.rep - 20);
    let text = `Başqa bir işdə saxlanılan ${x.culprit} dindirmədə “${x.title}” işini də boynuna aldı. ${x.name} ${x.years} il günahsız yatıb — sənin ittihamınla. Bəraət aldı, dövlət təzminat ödəyəcək. Qəzetlər adını yazır.`;
    if (P.job && ["polis", "dedektiv", "jurnalist"].includes(P.job.id)) {
      jobHit(-30);
      const wrongs = C.done.filter(o => o.outcome === "səhv" && o.revealed).length;
      if (wrongs >= 2) { endJob("səhv ittihamlar"); text += " Bu ikinci səhvin idi: işdən çıxarıldın."; }
      else if (P.job.id === "polis" && P.job.lv > 0) { P.job.lv--; text += ` Rütbən aşağı salındı: ${jobTitle()}.`; }
    }
    if (typeof remember === "function") remember("gunahsiz_" + x.cid, -4, `${x.name} sənin ittihamınla ${x.years} il günahsız yatdı`);
    apply({ happy: -12 });
    log(`⚖️ “${x.title}”: ${x.name} günahsız çıxdı, əsl günahkar ${x.culprit} idi.`);
    C.inbox.push({ id: "t" + x.cid, icon: "⚖️", title: "Həqiqət üzə çıxdı", text, choices: [{ k: "uzr", t: `${acc(x.name)} tap və üzr istə` }, { k: "sus", t: "Sus: “Sübutlar o vaxt ona işarə edirdi”" }], name: x.name, cid: x.cid });
  } else if (x.k === "bribe") {
    if (chance(0.45)) {
      const lg = legal(); if (!lg.case) { lg.case = { type: "rusvet_alma", day: P.day, age: P.age }; endJobIfLaw(); if (P.job && P.job.id === "jurnalist") endJob("rüşvət qalmaqalı"); }
      C.rep = clamp(C.rep - 30);
      log(`🚨 “${x.title}” işindəki rüşvət üzə çıxdı. Cinayət işi açıldı.`);
      C.inbox.push({ id: "b" + x.cid, icon: "🚨", title: "Zərf unudulmayıb", text: `İllər əvvəl “${x.title}” işində aldığın ${fmtMoney(x.amount)} haqqında kimsə danışdı. İstintaq səni çağırır.` });
    }
  } else if (x.k === "recog") {
    const p = L.pubs[x.pi]; if (!p) return;
    p.recognised = P.age; C.rep = clamp(C.rep + 25); P.fame = clamp(Math.round((P.fame || 0) + 12)); P.money += 50000;
    const t = "Kəşfin tanınması: “Qızıl Spiral” mükafatı"; if (!C.awards.some(a => a.t === t)) C.awards.push({ t, age: P.age, kind: "science" });
    if (typeof remember === "function") remember("kesf_" + x.pi, 4, `İllər əvvəl kimsənin inanmadığı ideyan dünyada tanındı`);
    log(`🏆 ${P.age - p.age} il əvvəlki kəşfin tanındı: “${p.t}”. 50 000 ₼ mükafat.`);
    C.inbox.push({ id: "r" + x.pi, icon: "🏆", title: "İllər sonra", text: `${P.age - p.age} il əvvəl “${p.t}” yazanda çoxları gülmüşdü. Bu gün beynəlxalq komitə zəng etdi: kəşfin həmin sahənin dərsliklərinə düşür. Mükafat: 50 000 ₼.` });
  } else if (x.k === "cite") {
    const p = L.pubs[x.pi]; if (!p) return; p.cited = true; C.rep = clamp(C.rep + 4);
    log(`📈 “${p.t}” məqaləsi geniş istinad olunur.`);
  } else if (x.k === "replic") {
    const p = L.pubs[x.pi]; if (!p) return; p.retracted = true;
    C.rep = clamp(C.rep - (p.tier >= 2 ? 6 : 10)); jobHit(-8);
    log(`📉 “${p.t}”: başqa laboratoriyalar nəticəni təkrarlaya bilmədi.`);
    C.inbox.push({ id: "p" + x.pi, icon: "📉", title: "Təkrarlanmadı", text: `Üç laboratoriya “${p.t}” nəticəni təkrarlamağa çalışdı — alınmadı. Səhv yox, səs-küy imiş. Məqalənin altına “düzəliş” qeydi düşdü.` });
  } else if (x.k === "fraud") {
    const p = L.pubs[x.pi]; if (!p || p.exposed) return;
    if (chance(0.025 + 0.01 * p.tier)) { // most frauds hide for years; some never surface
      p.exposed = P.age; p.retracted = true; C.rep = clamp(C.rep - 50); P.flags.elmi_saxta = P.age;
      if (P.job && ["alim", "hekim", "cerrah"].includes(P.job.id)) endJob("elmi saxtakarlıq");
      if (typeof remember === "function") remember("saxta_" + x.pi, -5, "Saxta cədvəlin üzə çıxdı");
      apply({ happy: -15 });
      log(`🚫 Elmi saxtakarlıq üzə çıxdı: “${p.t}” geri çağırıldı.`);
      C.inbox.push({ id: "f" + x.pi, icon: "🚫", title: "Cədvəl yalan danışmır", text: `Bir aspirant xam məlumatları yenidən hesabladı. “${p.t}” məqaləsi geri çağırıldı, adın etika komissiyasının siyahısında. Bütün nəşrlərinə indi şübhə ilə baxırlar.` });
    } else if (P.alive) C.later.push({ k: "fraud", day: Cal.addYears(P.day, 1), pi: x.pi });
  }
}
function caseInboxChoose(id, k) {
  const C = caseState(), m = C.inbox.find(x => x.id === id); if (!m) return null;
  C.inbox.splice(C.inbox.indexOf(m), 1);
  if (!m.choices) return { text: "" };
  if (k === "uzr") { apply({ happy: -4 }); if (typeof traitHit === "function") { traitHit("empathy", 5); traitHit("honesty", 3); } if (typeof remember === "function") remember("uzr_" + m.cid, 1, `${m.name} ilə üz-üzə oturub üzr istədin`); return { text: `${m.name} uzun müddət susdu. Əlini sıxmadı, amma gedəndə dedi: “Heç olmasa gəldin.”` }; }
  apply({ happy: -2 }); if (typeof traitHit === "function") traitHit("honesty", -5);
  return { text: "Susdun. Qəzetlər bir həftə yazdı, sonra unutdu. Sən unutmadın." };
}

// ---------- what the player waits for (Həyat → Gözlənilənlər) ----------
function caseThreads() {
  if (!P || !P.cases) return [];
  const C = caseState(), m = d => Math.max(0, Math.round((d - P.day) / 30.44)), out = [];
  for (const c of C.active) out.push({ icon: c.icon, text: `İş: ${c.title} — son müddət`, months: m(c.until) });
  const p = C.lab.proj;
  if (p && p.stage === "run") out.push({ icon: "🔬", text: "Eksperimentin nəticələri", months: m(p.until) });
  if (p && p.stage === "results") out.push({ icon: "🔬", text: "Nəticələr şərhini gözləyir", months: 0 });
  if (C.lab.grant) out.push({ icon: "📑", text: "Qrant hesabatı", months: m(C.lab.grant.until) });
  return out;
}

// ---------- the life book: "Həll etdiyim işlər" ----------
const OUTCOME_WORD = { "həll": "həll olundu", "səhv": "günahsız adam həbs olundu", "bəraət": "günahkar bəraət aldı", "uğursuz": "ittiham çökdü", "soyudu": "arxivə getdi", "ört-basdır": "rüşvətlə basdırıldı", "böhtan": "böhtan çıxdı" };
function caseBook() {
  if (!P.cases) return null;
  const C = caseState();
  const cases = C.done.filter(d => d.outcome !== "təhvil").map(d => ({ age: d.age, icon: d.icon, title: d.title,
    t: d.outcome === "səhv" && !d.revealed ? `həll olundu — ${d.accused} məhkum edildi` : d.outcome === "səhv" ? `${d.accused} günahsız yatdı; əsl günahkar ${d.culprit} idi` : (OUTCOME_WORD[d.outcome] || d.outcome) + (d.accused && d.outcome === "həll" ? ` — ${d.accused}` : ""),
    bad: ["səhv", "ört-basdır", "böhtan"].includes(d.outcome) && (d.outcome !== "səhv" || d.revealed) }));
  const pubs = C.lab.pubs.map(p => ({ age: p.age, t: p.t, tier: p.tier, note: p.exposed ? "saxtakarlıq üzə çıxdı" : p.recognised ? `${p.recognised} yaşında dünyada tanındı` : p.retracted ? "təkrarlanmadı" : p.neg ? "mənfi nəticə" : p.cited ? "geniş istinad olunur" : "" }));
  const secret = C.lab.pubs.some(p => p.fraud && !p.exposed) || C.done.some(d => d.outcome === "ört-basdır");
  if (!cases.length && !pubs.length && !C.awards.length) return null;
  return { cases, pubs, awards: C.awards.slice(), rep: C.rep, solved: caseSolvedCount(), secret };
}

if (typeof module !== "undefined") module.exports = { caseGen, caseRng };
