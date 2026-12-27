/* Event interpreter: JSON events → typed conditions, effects, delayed consequences.
   Event format (data/events/*.json, see docs/HADISE_FORMATI.md):
     { id, cat, tone: "everyday"|"dramatic"|"rare", age:[min,max], icon, visual, t, w, priority, force,
       once (default true) | cool (years between repeats), scheduled_only, cond:{…}, ch:[choice…] | choices_gen }
     choice: { t, cond, fx:{stat deltas…}, do:[actions…], r, odds:[{p, fx, do, r}…] }
   Everything is validated by Interp.validate(); unknown condition keys, actions or text variables are errors. */
"use strict";

const Interp = (() => {
  const num = v => typeof v === "number" && isFinite(v);
  const parentAlive = () => ["ana", "ata"].map(r => person(r)).filter(Boolean);

  // ---------------- conditions ----------------
  // event amounts are written at 2025 prices: scale {money:x}, money conditions and "N ₼" in texts to the game year (js/prices.js)
  const $N = v => typeof nominal === "function" ? nominal(v) : v;
  const $FX = fx => fx && fx.money && typeof nominal === "function" ? Object.assign({}, fx, { money: nominal(fx.money) }) : fx;
  const $T = s => typeof priceText === "function" ? priceText(s) : s;
  const C = {
    gender: v => P.g === v,
    stage: v => [].concat(v).includes(P.edu.stage),
    stage_not: v => ![].concat(v).includes(P.edu.stage),
    // a frozen (suspended) job counts as "no active job"
    job: v => { const j = P.job && !P.job.susp ? P.job : null; return v === true ? !!j : v === false ? !j : !!j && [].concat(v).includes(j.id); },
    job_not: v => !P.job || P.job.susp || ![].concat(v).includes(P.job.id),
    job_susp: v => !!P.job && !!P.job.susp && [].concat(v).includes(P.job.id),
    job_lv_gte: v => !!P.job && !P.job.susp && P.job.lv >= v,
    job_lv_lt: v => !!P.job && !P.job.susp && P.job.lv < v,
    job_perf_gt: v => !!P.job && !P.job.susp && P.job.perf > v,
    stat_gt: o => Object.entries(o).every(([k, v]) => P.st[k] > v),
    stat_lt: o => Object.entries(o).every(([k, v]) => P.st[k] < v),
    tal_gt: o => Object.entries(o).every(([k, v]) => P.tal[k] > v),
    trait_gt: o => Object.entries(o).every(([k, v]) => (P.tr[k] || 0) > v),
    trait_lt: o => Object.entries(o).every(([k, v]) => (P.tr[k] || 0) < v),
    money_gt: v => P.money > $N(v),
    money_gte: v => P.money >= $N(v),
    money_lt: v => P.money < $N(v),
    fame_gt: v => P.fame > v,
    followers_gte: v => !!P.soc && P.soc.followers >= v,
    social: v => !!P.soc === v,
    flag: v => [].concat(v).every(f => P.flags[f] != null),
    no_flag: v => [].concat(v).every(f => P.flags[f] == null),
    flag_since_gte: o => Object.entries(o).every(([f, y]) => P.flags[f] != null && P.age - P.flags[f] >= y),
    has: v => [].concat(v).every(r => !!person(r)),
    has_any: v => [].concat(v).some(r => !!person(r)),
    has_not: v => [].concat(v).every(r => !person(r)),
    rel_gt: o => Object.entries(o).every(([r, v]) => !!person(r) && person(r).rel > v),
    count_lt: o => Object.entries(o).every(([r, v]) => people(r).length < v),
    kid_age_eq: v => people("uşaq").some(k => k.age === v),
    kid_age_gte: v => people("uşaq").some(k => k.age >= v),
    parent_age_gt: v => parentAlive().some(p => p.age > v),
    parent_died_last_year: v => P.people.some(p => ["ana", "ata"].includes(p.role) && !p.alive && p.died === P.age - 1) === v,
    faculty: v => P.edu.fac === v && ["uni", "magistr"].includes(P.edu.stage),
    legal_case: v => !!(P.legal && P.legal.case) === v,
    in_prison: v => inPrison() === v,
    record: v => hasRecord() === v,
    track: v => !!P.job && !P.job.susp && [].concat(v).includes(CAREERS[P.job.id].track),
    lic: v => !!(P.lic && P.lic[v]),
    no_lic: v => !(P.lic && P.lic[v]),
    hours_gte: v => (P.hours || 0) >= v,
    medical: v => medicalOk() === v,
    asset_type: v => P.assets.some(a => a.type === v),
    kid_unmarried: v => !!kidToMarry(v),
    adult_kid: v => P.people.some(p => p.role === "uşaq" && p.alive && p.age >= 22) === v,
    loans: v => ((P.loans || []).length > 0) === v,
    kid_m_g: v => (kidToMarry(22) || {}).g === v,
    npc_job: o => Object.entries(o).every(([r, j]) => !!person(r) && person(r).job === j),
    asset: v => P.assets.some(a => a.type === v),
    army: v => v === "none" ? !P.army : v === "active" ? !!P.army && !P.army.done : !!P.army && P.army.done,
    army_due: v => armyDue() === v,
    npc_flag_alive: f => { const id = P.npcFlags && P.npcFlags[f]; const p = id && P.people.find(x => x.id === id); return !!p && p.alive; },
    sport: v => v === true ? sportActive() : v === false ? !sportActive() : sportActive() && [].concat(v).includes(P.sport.id),
    sport_best_gte: v => !!P.sport && P.sport.best >= v,
    sport_level_gte: v => sportActive() && sportLevel() >= v,
    sport_ever: v => !!P.sport === v,
    pol: v => !!P.pol === v,
    pol_party: v => !!P.pol && [].concat(v).includes(P.pol.party),
    pol_office: v => !!P.pol && (v === true ? !!P.pol.office : v === false ? !P.pol.office : [].concat(v).includes(P.pol.office)),
    pol_rep_gte: v => !!P.pol && P.pol.rep >= v,
    ruling: v => !!P.pol && (P.pol.party === rulingParty()) === v,
    pres: v => isPres() === v,
    ex_pres: v => (P.flags.exPrezident != null) === v,
    ctry_gt: o => isPres() && Object.entries(o).every(([k, v]) => P.ctry[k] > v),
    ctry_lt: o => isPres() && Object.entries(o).every(([k, v]) => P.ctry[k] < v),
    place: v => !P.abroad && [].concat(v).some(x => x === P.city || x === place().kind),
    owns: v => owns(v),
    fall_gte: v => (P.fall || 0) >= v,
    fall_lt: v => (P.fall || 0) < v,
    idle: v => idleAdult() === v,
    means_gte: v => familyMeans() >= v,
    means_lt: v => familyMeans() < v,
    owns_not: v => !owns(v),
    preg: v => pregnant() === v,
    preg_self: v => pregnant() && P.preg.self === v,
    preg_known: v => pregnant() && P.preg.known === v,
    dekret: v => (!!P.dekret && !P.dekret.back) === v,
    dekret_long: v => !!P.dekret && (P.dekret.months > 12) === v,
    mem: v => [].concat(v).some(t => (P.mem || []).some(m => m.tag === t)),
    mem_not: v => ![].concat(v).some(t => (P.mem || []).some(m => m.tag === t)),
    npc_flag_unset: v => !(P.npcFlags && P.npcFlags[v]),
    any: list => list.some(c => check(c)),
    not: c => !check(c)
  };
  function check(cond) {
    if (!cond) return true;
    for (const [k, v] of Object.entries(cond)) { const f = C[k]; if (!f) throw new Error("naməlum şərt: " + k); if (!f(v)) return false; }
    return true;
  }
  // military rules (data/rules.json): who must serve now, and for how long
  function armyDue() {
    const M = RULES.military;
    if (P.g !== M.applies_to_gender || P.army || P.age < M.call_age) return false;
    if (M.call_age_max && P.age > M.call_age_max) return false; // past the upper call-up age
    if (inPrison()) return false;
    if (M.deferment_while_studying && ["uni", "magistr", "mekteb", "mezun"].includes(P.edu.stage)) return false;
    if (P.edu.stage === "bitdi" && P.edu.pendingMaster) return false;
    return true;
  }
  function armyMonths() { const M = RULES.military; return P.edu.master ? M.months_after_master : P.edu.degree ? M.months_after_bachelor : M.months_without_higher_education; }

  // ---------------- actions ----------------
  const A = {
    add_person(o, ctx) {
      if (o.unless_has && person(o.role)) { ctx.vars.new = person(o.role).name; return; }
      const g = o.g === "same" ? P.g : o.g === "other" ? (P.g === "k" ? "q" : "k") : o.g === "any" || !o.g ? pick(["k", "q"]) : o.g;
      const age = o.age_abs ? rnd(o.age_abs[0], o.age_abs[1]) : o.age === "self" ? P.age : Array.isArray(o.age) ? Math.max(0, P.age + rnd(o.age[0], o.age[1])) : num(o.age) ? o.age : P.age;
      const p = addPerson(o.role, g, Math.max(0, age), o.last ? { last: surname(P.fam, g) } : {});
      if (o.npc_flag) { P.npcFlags = P.npcFlags || {}; P.npcFlags[o.npc_flag] = p.id; }
      ctx.vars.new = p.name; ctx.vars.new_g = g;
      if (o.role === "uşaq") { P.stats.kids++; ctx.vars.child = g === "k" ? "Oğlunuz" : "Qızınız"; P.pendingName = p.id; } // the player names the baby
    },
    remove_role(o) { removeRole(o.role, o.note); },
    remove_if_low(o) { const p = person(o.role); if (p && p.rel < o.below) removeRole(o.role, o.note); },
    promote_role(o, ctx) { const p = person(o.from); if (!p) return; p.role = o.to; p.rel = clamp(p.rel + (o.rel || 0)); ctx.vars.new = p.name; },
    start_job(o) { startJob(o.id, o.lv || 0, o.note); },
    sport_join(id) { sportJoin(id); },
    team_transfer(kind) { if (!teamOn()) return; const T = P.team, cur = teamClub(T.club); const c = TEAM_CLUBS[T.sport].filter(x => x.id !== T.club && (kind === "foreign" ? !!x.country : !x.country) && x.tier <= Math.max(cur.tier + 1, 3)); if (c.length) teamTransfer(pick(c).id); },
    sx(v, ctx) { if (typeof sxAction === "function") sxAction(v, ctx); }, // surprise systems (js/surprise.js)
    remember(o) { (P.mem = P.mem || []).push({ tag: o.tag, age: P.age, day: P.day, feel: o.feel || 0, t: o.t || "" }); },
    // the hidden sides of a relationship: {"uşaq": {"t": -10, "m": 20}} (t etibar, y yaxınlıq, m münaqişə, s bağlılıq)
    bond(o) { for (const [r, d] of Object.entries(o)) for (const p of people(r)) bondHit(p, d); },
    // belongings through events: a swap in the yard, an old thing found in the attic
    // the slide and the way back (js/fall.js)
    fall(d) { fallAdd(d, P.curEvent || "hadisə"); },
    recover() { P.flags.dirceli_s = P.age; delete P.flags.qumar; fallAdd(-10, "kömək istədi"); },
    item_give(id, ctx) { const it = ITEMS.find(x => x.id === id); if (it && it.own && !owns(it.own)) { const ch = giveItem(it, "hadisə"); ctx.changes.push(...ch); } },
    item_take(id) { const it = ITEMS.find(x => x.id === id); if (it && it.own && P.owned) delete P.owned[it.own]; },
    npc_rel(o) { for (const [f, d] of Object.entries(o)) { const id = P.npcFlags && P.npcFlags[f]; const p = id && P.people.find(x => x.id === id); if (p) p.rel = clamp(p.rel + d); } },
    npc_flag_die(f) { const id = P.npcFlags && P.npcFlags[f]; const p = id && P.people.find(x => x.id === id && x.alive); if (p) { p.alive = false; p.died = P.age; log(`🕯️ ${p.name} dünyasını dəyişdi.`); } },
    npc_role(o) { const id = P.npcFlags && P.npcFlags[o.flag]; const p = id && P.people.find(x => x.id === id); if (p) p.role = o.role; },
    preg_reveal(v, ctx) { if (P.preg) { P.preg.known = true; ctx.vars.baby_reveal = P.preg.twins ? "“İki ürək döyüntüsü eşidirəm… Əkizlərdir!” Otaqda bir anlıq sükut, sonra gülüş." : P.preg.g === "k" ? "“Oğlandır!” Atası artıq futbol formasından danışır." : "“Qızdır!” Nənə dərhal qızıl sırğa üçün pul yığmağa başladı."; } },
    preg_early(v) { if (pregnant()) { P.preg.due = Math.min(P.preg.due, P.day + 20); P.preg.early = true; for (const s of P.sched) if (s.event === "dogum") s.day = P.preg.due; } },
    preg_start(v, ctx) { ctx.vars.preg_ok = pregStart() ? "1" : ""; },
    birth(v, ctx) { ctx.vars.birth_result = giveBirth(); },
    dekret(m) { dekretStart(m); },
    dekret_end() { dekretEnd(); },
    own(k) { (P.owned = P.owned || {})[k] = { age: P.age, day: P.day }; },
    pol_join(party) { polJoin(party); },
    pol_run(o, ctx) { polRun(o.office, o.spend || 0, ctx); },
    pol_office(o) { setOffice(o, "təyinat"); },
    pol_leave(reason) { leaveOffice(reason); },
    pol_rep(n) { if (P.pol) P.pol.rep = clamp(P.pol.rep + n); },
    pol_cap(n) { if (P.pol) P.pol.cap += n; },
    ctry(o) { if (isPres()) ctryApply(o); },
    pres_end(reason) { presEnd(reason); },
    sport_end(reason) { sportEnd(reason); },
    sport_skill(n) { if (P.sport) P.sport.skill = clamp(P.sport.skill + n); },
    end_job(o) { endJob(typeof o === "string" ? o : o.reason || "bitdi"); },
    promote() { promote(); },
    // service is counted from the start of the current year of age, so 12 months = exactly one "+1 yaş"
    army_start(o, ctx) { const m = armyMonths(); const start = P.day; P.army = { start, end: Cal.addMonths(start, m), months: m, basis: P.edu.master ? "master" : P.edu.degree ? "bachelor" : "none", done: false }; if (P.job && !P.job.susp) endJob("hərbi xidmət"); ctx.vars.months = m; },
    // a better-paid offer: the salary really grows by this factor (and the offer text shows the exact figures)
    raise(o, ctx) { if (!P.job) return; const before = salaryMonthly(); P.job.bonus = Math.round((P.job.bonus || 1) * o.factor * 100) / 100; ctx.vars.sal_new = fmtMoney(salaryMonthly()); log(`💰 Maaş: ${fmtMoney(before)} → ${fmtMoney(salaryMonthly())}.`); },
    job_suspend() { if (P.job) { P.job.susp = true; log(`⏸️ ${jobTitle()}: müqavilə donduruldu.`); } },
    job_resume(o) { if (!P.job) return; P.job.susp = false; if (o && o.lv_delta) P.job.lv = Math.max(0, P.job.lv + o.lv_delta); P.job.perf = (o && o.perf) || 50; log(`▶️ İşə qayıtdı: ${jobTitle()}.`); },
    open_social() { socOpen(); },
    social_quiet() { socOpen(); P.soc.followers = 3; },
    dream_set(id) { P.dream = id; },
    money_rand(r, ctx) { const m = $N(rnd(r[0], r[1])); P.money = Math.round((P.money + m) * 100) / 100; ctx.vars.amount = fmtMoney(m); ctx.changes.push(["money", m]); },
    // money in qəpik (e.g. coins found on the street)
    money_rand_q(r, ctx) { const q = rnd(r[0], r[1]); const m = $N(q / 100); P.money = Math.round((P.money + m) * 100) / 100; ctx.vars.amount = fmtMoney(m); ctx.changes.push(["money", m]); },
    // a grown child's wedding: what the parents give depends on the choice (dowry for a daughter, home/car for a son)
    kid_wedding(help, ctx) {
      const k = kidToMarry(22); if (!k) return;
      const W = WEDDING[k.g][help]; P.money -= W.cost;
      const sp = addPerson(k.g === "k" ? "gəlin" : "kürəkən", k.g === "k" ? "q" : "k", k.age + rnd(-4, 2), { fam: pick(SURN), of: k.id });
      sp.name = partnerName(k); k.spouse = sp.id; k.married = P.age; k.rel = clamp(k.rel + W.rel);
      ctx.vars.kid_m = k.name; ctx.vars.kid_m_gen = gen(k.name); ctx.vars.kid_m_dat = dat(k.name); ctx.vars.kid_partner = sp.name; ctx.changes.push(["money", -W.cost]);
      log(`💍 ${k.g === "k" ? "Oğlu" : "Qızı"} ${k.name} ${sp.name} ilə evləndi.`);
    },
    biz_handover(o, ctx) { const k = P.people.find(p => p.role === "uşaq" && p.alive && p.age >= 22); if (!k || !P.job) return; const v = BIZ_VALUE[P.job.lv]; endJob("övlada təhvil verdi"); P.assets.push({ type: "biznes", t: `Ailə biznesi (${k.name} idarə edir)`, value: v, heir: k.id }); k.job = "Ailə biznesinin rəhbəri"; k.rel = clamp(k.rel + 12); P.flags.teqaud = P.age; ctx.vars.kid_b = k.name; log(`🤝 Biznesini ${dat(k.name)} təhvil verdi.`); },
    biz_sell(o, ctx) { if (!P.job) return; const v = Math.round(BIZ_VALUE[P.job.lv] * (0.7 + R() * 0.5)); P.money += v; endJob("biznesi satdı"); P.flags.teqaud = P.age; ctx.vars.amount = fmtMoney(v); ctx.changes.push(["money", v]); log(`💼 Biznesini ${fmtMoney(v)}-a satdı.`); },
    restructure() { restructure(); },
    npc_die(o, ctx) { const p = person(o.role); if (!p) return; p.alive = false; p.died = P.age; ctx.vars.dead = p.name; if (o.log !== false) log(`🕯️ ${o.role[0].toUpperCase() + o.role.slice(1)} ${p.name} ${p.age} yaşında dünyasını dəyişdi.`); },
    npc_note(o) { const p = person(o.role); if (p) p.note = o.note || undefined; },
    npc_job(o) { const p = person(o.role); if (p) p.job = o.job; },
    money_mul(f) { P.money = Math.round(P.money * f); },
    followers_rand(r, ctx) { if (!P.soc) return; const n = rnd(r[0], r[1]); P.soc.followers += n; P.stats.maxFollowers = Math.max(P.stats.maxFollowers, P.soc.followers); ctx.changes.push(["followers", n]); },
    add_asset(o) { P.assets.push({ type: o.type, t: o.t, value: o.value, since: P.age }); },
    sell_asset(type, ctx) { const i = P.assets.findIndex(a => a.type === type); if (i < 0) return; const a = P.assets.splice(i, 1)[0]; P.money += a.value; ctx.vars.asset = a.t; ctx.changes.push(["money", a.value]); },
    flag_inc(k) { P.flags[k] = (P.flags[k] || 0) + 1; },
    count(k) { P.stats[k] = (P.stats[k] || 0) + 1; },
    learn_code(n) { P.flags.kodSaat = (P.flags.kodSaat || 0) + n; if (P.flags.kodSaat >= 4 && P.st.smarts > 55) P.flags.kodYazir = P.age; },
    exam(fid, ctx) { ctx.vars.exam = examTry(fid); },
    skip_university() { P.flags.imtahanVerdi = P.age; P.edu.stage = "bitdi"; },
    master_start() { P.edu.stage = "magistr"; P.edu.uniYear = 0; delete P.edu.pendingMaster; },
    master_skip() { delete P.edu.pendingMaster; },
    // schedule a follow-up event N years later (delayed consequence); it fires only if its own conditions still hold then
    schedule(o) { const yrs = Array.isArray(o.after_years) ? rnd(o.after_years[0], o.after_years[1]) : (o.after_years || 0); const mos = Array.isArray(o.after_months) ? rnd(o.after_months[0], o.after_months[1]) : (o.after_months || 0); const day = Cal.addMonths(Cal.addYears(P.day, yrs), mos); P.sched.push({ event: o.event, day, from: P.curEvent || null, set: P.day }); P.sched.sort((a, b) => a.day - b.day); },
    move_city(v, ctx) { const to = v === "random" ? pick(CITIES.filter(c => c !== P.city)) : v; ctx.vars.city_from = P.city; P.city = to; ctx.vars.city = to; log(`🚚 ${to} şəhərinə köçdü.`); },
    allow_retake() { delete P.flags.imtahanVerdi; P.edu.stage = "mezun"; },
    crime(type, ctx) { if (typeof fallAdd === "function") fallAdd(10, "cinayət"); const r = commitCrime(type); ctx.vars.crime = r.title; ctx.vars.caught = r.caught ? "Polis artıq məsələni araşdırır." : "Hələlik heç kim bilmir…"; if (!r.caught) P.flags["got_away_" + type] = P.age; },
    trial(o, ctx) { ctx.vars.verdict = trial(o.lawyer, !!o.plea); },
    set_lic(k) { P.lic = P.lic || {}; P.lic[k] = P.age; },
    phd_start() { P.flags.phd_basladi = P.age; },
    flight_school() { P.flags.flight_school = P.age; },
    military_retire(o) { endJob("hərbi təqaüd"); P.flags.military_pension = P.age; P.flags.ex_herbci = P.age; },
    asset_mul(o) { for (const a of P.assets) if (a.type === o.type) a.value = Math.round(a.value * o.f); },
    // a rare fatal outcome inside a dangerous situation (kept small on purpose)
    die_chance(o) { if (chance(o.p)) die(o.cause); },
    trait(o) { for (const [k, v] of Object.entries(o)) if (typeof traitHit === "function") traitHit(k, v); else P.tr[k] = clamp((P.tr[k] || 50) + v); }
  };
  function run(list, ctx) { for (const step of list || []) for (const [k, v] of Object.entries(step)) { const f = A[k]; if (!f) throw new Error("naməlum əməliyyat: " + k); f(v, ctx); } }

  // ---------------- text ----------------
  const COUNTRIES = ["Türkiyənin", "Rusiyanın", "Portuqaliyanın", "Belçikanın", "Almaniyanın", "İngiltərənin"];
  const TV = {
    sick_parent: () => person("ata") && person("ata").age > 62 ? "Atan" : "Anan",
    party: () => P.pol ? PARTIES[P.pol.party].t : "partiya",
    office: () => P.pol && P.pol.office ? OFFICES[P.pol.office].t : "",
    ruling_party: () => PARTIES[rulingParty()].t,
    camp_b1: () => fmtMoney(RULES.politics.campaign.belediyye[1]), camp_b2: () => fmtMoney(RULES.politics.campaign.belediyye[2]),
    camp_m1: () => fmtMoney(RULES.politics.campaign.meclis[1]), camp_m2: () => fmtMoney(RULES.politics.campaign.meclis[2]),
    camp_p1: () => fmtMoney(RULES.politics.campaign.prezident[1]), camp_p2: () => fmtMoney(RULES.politics.campaign.prezident[2]),
    pres_term: () => P.pres ? String(P.pres.term) : "1",
    approval: () => P.ctry ? P.ctry.approval + "%" : "",
    preg_month: () => String(pregMonth()),
    baby_word: () => babyWord(),
    dekret_months: () => P.dekret ? String(P.dekret.months) : "",
    elci_trait: () => pick(["Gülərüzlüdür, zarafatları da yerindədir. Söhbət özü axıb gedir.", "Çox ciddidir. Bütün söhbət boyu işindən danışdı. Bəlkə də sadəcə həyəcanlıdır?", "Nəzakətlidir, amma bir sözü yadında qaldı: “Evlənəndən sonra işləməyə ehtiyac olmayacaq.”"]),
    npc_moved: () => npcMovedTo(),
    sport: () => sportName(),
    sport_l: () => sportName().toLowerCase(),
    sport_icon: () => P.sport ? SPORTS[P.sport.id].icon : "🏅",
    kid6: () => (people("uşaq").find(k => k.age === 6) || {}).name || "Övladın",
    fac: () => P.edu.fac ? FACULTIES[P.edu.fac].t : "Universitet",
    gpa: () => (2 + P.edu.gpa / 33.4).toFixed(1),
    country: () => pick(COUNTRIES),
    debt: () => fmtMoney(-P.money),
    job_now: () => jobTitle() || "işsizsən",
    became: () => (P.jobs.concat(P.job ? [{ title: jobTitle() }] : []).filter(j => j.title).pop() || { title: "başqa yollara" }).title.toLowerCase(),
    dream_twist: () => P.dream !== "futbolcu" ? ` Halbuki xəyalın ${dreamName()} idi… Həyat, sən nə qəribəsən!` : "",
    singer_twist: () => P.dream !== "mugenni" ? `Xəyalın ${dreamName()} idi, amma indi müğənnisən. Həyat, sən nə qəribəsən!` : "Xəyalın gerçəkləşdi!",
    sib: () => { const s = P.people.find(p => p.alive && (p.role === "qardaş" || p.role === "bacı")); return s ? s.name : "?"; },
    sib_word: () => { const s = P.people.find(p => p.alive && (p.role === "qardaş" || p.role === "bacı")); return s ? (s.role === "qardaş" ? "qardaşın" : "bacın") : "?"; },
    case_title: () => P.legal && P.legal.case ? RULES.justice.crimes[P.legal.case.type].t.toLowerCase() : "iş",
    lawyer_cost: () => P.legal && P.legal.case ? fmtMoney(RULES.justice.crimes[P.legal.case.type].lawyer_cost) : "",
    lawyer_cost3: () => P.legal && P.legal.case ? fmtMoney(RULES.justice.crimes[P.legal.case.type].lawyer_cost * 3) : "",
    prison_left: () => P.legal && P.legal.prison ? Math.max(0, Math.ceil((P.legal.prison.end - P.day) / 365)) + " il" : "",
    kid_m: () => (kidToMarry(22) || {}).name || "Övladın",
    kid_b: () => { const k = P.people.find(p => p.role === "uşaq" && p.alive && p.age >= 22); return k ? k.name : "övladın"; },
    biz_value: () => fmtMoney(P.job && P.job.id === "biznes" ? BIZ_VALUE[P.job.lv] : 0),
    kid_m_gen: () => gen((kidToMarry(22) || {}).name || "Övladın"),
    kid_m_dat: () => dat((kidToMarry(22) || {}).name || "Övlad"),
    yoldas_dat: () => person("həyat yoldaşı") ? dat(person("həyat yoldaşı").name) : "həyat yoldaşına",
    kid_m_word: () => (kidToMarry(22) || {}).g === "q" ? "Qızın" : "Oğlun",
    kid_partner: () => { const k = kidToMarry(22); return k ? partnerName(k) : "?"; },
    granny_word: () => P.g === "q" ? "nənə" : "baba",
    grand_name: () => (P.lastGrand || {}).name || "?",
    grand_word: () => (P.lastGrand || {}).g === "q" ? "qızı" : "oğlu",
    grand_parent: () => (P.lastGrand || {}).name ? `${P.lastGrand.parentG === "q" ? "Qızın" : "Oğlun"} ${P.lastGrand.parent}` : "Övladın",
    sal_now: () => fmtMoney(salaryMonthly()),
    offer_city: () => fmtMoney(Math.round(salaryMonthly() * 1.6)),
    offer_remote: () => fmtMoney(Math.round(salaryMonthly() * 2.5)),
    army_months: () => armyMonths(),
    army_job_note: () => P.job && !P.job.susp ? ` ${jobTitle()} işindən ayrılmalı olacaqsan; qayıdanda yenidən iş axtarmalısan.` : "",
    handle: () => P.soc ? P.soc.handle : "",
    npc_old_friend: () => { const id = P.npcFlags && P.npcFlags.defended_classmate; const p = id && P.people.find(x => x.id === id); return p ? p.name : "köhnə sinif yoldaşın"; }
  };
  // {npc_<flag>}: the name of a story NPC; {mem_age_<tag>}: how old you were when that memory was made
  function dynVar(k) {
    if (k.startsWith("npc_")) { // {npc_flag}, or with a case ending: {npc_flag_acc} (Əlini), {npc_flag_gen} (Əlinin), {npc_flag_dat} (Əliyə)
      const cs = /_(acc|gen|dat)$/.exec(k), f = cs ? k.slice(4, -4) : k.slice(4);
      const id = P.npcFlags && P.npcFlags[f]; const p = id && P.people.find(x => x.id === id);
      if (!p) return cs ? { acc: "onu", gen: "onun", dat: "ona" }[cs[1]] : "o";
      return cs ? { acc, gen, dat }[cs[1]](p.name) : p.name;
    }
    if (k.startsWith("sx_") && typeof sxVar === "function") return sxVar(k); // surprise systems (js/surprise.js)
    if (k.startsWith("mem_age_")) { const t = k.slice(8), m = (P.mem || []).find(x => x.tag === t || x.tag.startsWith(t + "_")); return m ? String(m.age) : "uşaq"; }
    return null;
  }
  function text(t, ctx) {
    let s = $T(String(t ?? "")).replace(/\{(\w+)\}/g, (m, k) => ctx && ctx.vars && ctx.vars[k] != null ? ctx.vars[k] : TV[k] ? TV[k]() : dynVar(k) ?? m);
    return fill(s);
  }
  const KNOWN_PLACEHOLDERS = new Set(["ad", "ana", "ata", "dost", "sevgili", "yoldaş", "şəhər", "müəllim", "məşqçi", "müdir", "rəqib", "xəyal", "iş", "new", "child", "pol_result", "baby_reveal", "birth_result", "amount", "asset", "months", "exam", "city", "city_from", "dead", "nene", "baba", "sal_new", "kid_m", "kid_b", "biz_value", "kid_m_gen", "kid_m_dat", "yoldas_dat", "kid_m_word", "kid_partner", "grand_name", "grand_word", "grand_parent", "granny_word", "wcost_full", "wcost_part", "wcost_toy", "crime", "caught", "verdict", ...Object.keys(TV)]);

  // ---------------- dynamic choice lists ----------------
  const GEN = {
    dream_change: () => [{ t: `Yenə də ${dreamName()}!`, fx: { happy: 2 }, r: "Xəyalın dəyişməyib. Müəllim gülümsədi." },
      ...DREAMS.filter(d => d.id !== P.dream).sort(() => R() - .5).slice(0, 3).map(d => ({ t: `İndi ${d.t.toLowerCase()} olmaq istəyirəm`, r: `Artıq yeni xəyalın var: ${d.t.toLowerCase()}.`, do: [{ dream_set: d.id }] }))],
    faculties: () => [...Object.entries(FACULTIES).map(([id, f]) => ({ t: `${f.t}${f.opens === P.dream || (f.sport && ["futbolcu"].includes(P.dream)) ? " ⭐" : ""}`, r: "{exam}", do: [{ exam: id }] })),
      { t: "Universitetə getmirəm, işləyəcəyəm", r: "Oxumaq əvəzinə iş həyatına başladın. (Fəaliyyət → İş axtar)", do: [{ skip_university: true }] }]
  };

  // ---------------- event selection ----------------
  let LIB = [], BY_ID = {};
  let HOOKS = new Set(); // events that start a story with a visible continuation (a scheduled step with a teaser)
  function load(lists) {
    LIB = [].concat(...lists).map(normalize); BY_ID = Object.fromEntries(LIB.map(e => [e.id, e]));
    const steps = c => [...(c.do || []), ...(c.odds || []).flatMap(o => o.do || [])];
    HOOKS = new Set(LIB.filter(e => (e.ch || []).some(c => steps(c).some(s => s.schedule && BY_ID[s.schedule.event] && BY_ID[s.schedule.event].teaser))).map(e => e.id));
    return LIB;
  }
  function normalize(e) { const x = Object.assign({}, e); if (!x.age && x.age_min != null) x.age = [x.age_min, x.age_max]; if (x.repeatable === true) x.once = false; return x; }
  // where the person is decides which stories can happen: prison and army service shut out civilian life
  function placeOk(e) { return !!e.prison === inPrison() && (!(P.army && !P.army.done) || !!e.army); }
  function ok(e) {
    if (!placeOk(e)) return false; // in prison only prison events, in the army only army events
    if (e.age && (P.age < e.age[0] || P.age > e.age[1])) return false;
    if (e.once !== false && P.seen[e.id] != null) return false;
    if (e.cool && P.seen[e.id] != null && P.age - P.seen[e.id] < e.cool) return false;
    try { return check(e.cond); } catch (err) { return false; }
  }
  // re-check right before showing (an earlier event this year may have changed things)
  function stillOk(e) {
    if (!placeOk(e)) { // went to prison / the army earlier this year: a story step waits until they are back
      if ((e.scheduled_only || /^npc_/.test(e.id)) && !P.sched.some(s => s.event === e.id)) { P.sched.push({ event: e.id, day: Cal.addMonths(P.day, 3) }); P.sched.sort((a, b) => a.day - b.day); }
      return false;
    }
    try { return check(e.cond); } catch (err) { return false; }
  }
  // delayed consequences that fall due during the coming quarter (between birthdays)
  // a heavy stretch (3+ serious events this or last year): story steps that are not urgent wait half a year
  const heavyNow = () => { const T = P.toneLog || {}; return (T[P.age] || 0) >= 3 || (T[P.age - 1] || 0) >= 3; };
  const canWait = (e, s) => (!e.force || /^npc_/.test(e.id)) && e.tone && e.tone !== "everyday" && !(s.waited >= 3);
  function takeScheduled(until) {
    const out = [], keep = [];
    for (const s of P.sched) {
      const e = BY_ID[s.event];
      if (s.day >= until || !e) { keep.push(s); continue; }
      if (!placeOk(e)) { keep.push(s); continue; }
      if (heavyNow() && canWait(e, s)) { s.day = Cal.addMonths(P.day, 6); s.waited = (s.waited || 0) + 1; keep.push(s); continue; }
      if (check(e.cond) && (!e.age || (P.age >= e.age[0] && P.age <= e.age[1] + 3))) out.push({ id: e.id, day: Math.max(P.day, s.day) });
    }
    P.sched = keep;
    return out;
  }
  function pickYear(n) {
    const out = [];
    // 1) delayed consequences that are due now (they ignore age windows only if the event itself allows it)
    const later = [];
    while (P.sched.length && P.sched[0].day <= P.day) {
      const s = P.sched.shift(); const e = BY_ID[s.event];
      if (e && !placeOk(e)) { later.push(s); continue; } // waits until the person is out (or in)
      if (e && heavyNow() && canWait(e, s)) { s.waited = (s.waited || 0) + 1; later.push(s); continue; }
      if (e && check(e.cond) && (!e.age || (P.age >= e.age[0] && P.age <= e.age[1] + 3))) out.push(e.id);
    }
    for (const s of later) { s.day = Cal.addYears(P.day, 1); P.sched.push(s); }
    P.sched.sort((a, b) => a.day - b.day);
    const pool = LIB.filter(e => !e.scheduled_only && ok(e) && (e.p == null || R() < e.p)); // p: chance per year for rare offers
    // 2) forced milestones, 3) weighted random by priority
    for (const e of pool) if (e.force && !out.includes(e.id)) out.push(e.id);
    let rest = pool.filter(e => !e.force && !out.includes(e.id));
    const serious = rest.filter(e => e.tone && e.tone !== "everyday");
    // narrative director: after two quiet years something must happen; after a heavy year, a breather
    // "quiet" = nothing notable (serious, or a story with a continuation) for two years; "heavy" = 3+ serious ones last year
    const T = P.toneLog || {}, N = P.noteLog || {}, quiet = !N[P.age - 1] && !N[P.age - 2] && P.age > 7, heavy = (T[P.age - 1] || 0) >= 3;
    const seriousChance = quiet ? 1 : heavy ? 0 : 0.3;
    if (quiet && !serious.length) { const hooks = rest.filter(e => HOOKS.has(e.id)); if (hooks.length) serious.push(...hooks); }
    if (!out.some(id => (BY_ID[id].tone || "everyday") !== "everyday") && serious.length && R() < seriousChance) {
      const tot = serious.reduce((a, e) => a + (e.w || 1) * (1 + (e.priority || 0)), 0); let r = R() * tot, pickE = serious[0];
      for (const x of serious) { r -= (x.w || 1) * (1 + (x.priority || 0)); if (r <= 0) { pickE = x; break; } }
      out.push(pickE.id); rest = rest.filter(x => x !== pickE);
    }
    // the remaining slots are everyday life; serious stories come only through the director above
    // (a second one is rare, and never right after a heavy year)
    const everyday = rest.filter(e => !e.tone || e.tone === "everyday");
    const outSerious = out.filter(id => (BY_ID[id].tone || "everyday") !== "everyday").length;
    if (everyday.length && (outSerious >= 2 || !(R() < (heavy ? 0 : 0.12)))) rest = everyday;
    else if (everyday.length) { const extra = rest.filter(e => e.tone && e.tone !== "everyday"); rest = extra.length ? [...everyday, extra[Math.floor(R() * extra.length)]] : everyday; } // at most one more serious one
    while (out.length < n && rest.length) {
      const tot = rest.reduce((a, e) => a + (e.w || 1) * (1 + (e.priority || 0)), 0);
      let r = R() * tot, e = rest[0];
      for (const x of rest) { r -= (x.w || 1) * (1 + (x.priority || 0)); if (r <= 0) { e = x; break; } }
      out.push(e.id); rest = rest.filter(x => x !== e);
    }
    return out;
  }
  function choicesOf(e) { const list = e.choices_gen ? GEN[e.choices_gen]() : e.ch || [{ t: "Davam" }]; return list.filter(c => { try { return check(c.cond); } catch (err) { return false; } }); }
  function prob(p) {
    if (num(p)) return p;
    if (p && p.of === "job.lv") return (P.job ? P.job.lv : 0) / (p.div || 1) + (p.add || 0);
    if (p && p.of) { const [grp, key] = p.of.split("."); const base = grp === "st" ? P.st[key] : grp === "tal" ? P.tal[key] : grp === "tr" ? (P.tr[key] || 50) : grp === "ctry" ? (P.ctry ? P.ctry[key] : 0) : grp === "pol" ? (P.pol ? P.pol[key] : 0) : 0; return base / (p.div || 100) + (p.add || 0); }
    return 0.5;
  }
  // apply a choice: returns {text, changes}
  function choose(e, c) {
    const ctx = { vars: {}, changes: [] };
    P.curEvent = e.id;
    const schedBefore = new Set(P.sched);
    if ((e.tone || "everyday") !== "everyday") { P.toneLog = P.toneLog || {}; P.toneLog[P.age] = (P.toneLog[P.age] || 0) + 1; }
    if ((e.tone || "everyday") !== "everyday" || HOOKS.has(e.id) || e.teaser) { P.noteLog = P.noteLog || {}; P.noteLog[P.age] = (P.noteLog[P.age] || 0) + 1; } // something worth remembering
    let o = c;
    if (c.odds) {
      const ps = c.odds.map(x => Math.max(0, prob(x.p))); let roll = R();
      if (ps.length === 2) o = roll < clamp(ps[0], 0.03, 0.97) ? c.odds[0] : c.odds[1];
      else { const s = ps.reduce((a, b) => a + b, 0); for (let i = 0; i < ps.length; i++) { roll -= ps[i] / s; if (roll <= 0 || i === ps.length - 1) { o = c.odds[i]; break; } } }
    }
    if (o !== c) { ctx.changes.push(...apply($FX(c.fx))); run(c.do, ctx); }
    ctx.changes.push(...apply($FX(o.fx)));
    run(o.do, ctx);
    if (o.trait || c.trait) { const tr = Object.assign({}, c.trait || {}, o.trait || {}); A.trait(tr); if (typeof fallFromChoice === "function") fallFromChoice(tr); }
    P.curEvent = null;
    if (typeof contextTick === "function") contextTick(); // e.g. leaving football mid-year
    const parts = [o.r, o !== c ? c.r : null].filter(Boolean);
    // cliffhanger: what this choice set in motion (shown under the result: "to be continued…")
    const next = P.sched.filter(s => !schedBefore.has(s) && BY_ID[s.event] && BY_ID[s.event].teaser).map(s => ({ text: text(BY_ID[s.event].teaser, ctx), months: Math.max(0, Math.round((s.day - P.day) / 30.44)) }));
    return { text: parts.map(t => text(t, ctx)).join(" "), changes: ctx.changes, outcome: c.odds ? c.odds.indexOf(o) : -1, next };
  }

  // ---------------- validation ----------------
  const EVENT_KEYS = new Set(["prison", "army", "p", "teaser", "id", "cat", "tone", "age", "age_min", "age_max", "icon", "visual", "t", "title", "description", "location", "w", "weight", "priority", "force", "once", "repeatable", "cool", "scheduled_only", "cond", "conditions", "ch", "choices", "choices_gen", "g", "note"]);
  const CHOICE_KEYS = new Set(["t", "cond", "fx", "do", "r", "odds", "trait", "id", "text", "result_text", "effects"]);
  const FX_KEYS = new Set([...STAT_KEYS, "money", "fame", "followers", "rel", "tal", "flag", "unflag", "perf"]);
  function validate(lists) {
    const errs = [], ids = new Set(), all = [].concat(...lists).map(normalize);
    const known = new Set(all.map(e => e.id));
    const placeholders = t => [...String(t || "").matchAll(/\{(\w+)\}/g)].map(m => m[1]).filter(k => !k.startsWith("npc_") && !k.startsWith("sx_") && !k.startsWith("mem_age_") && !KNOWN_PLACEHOLDERS.has(k) && !["qardas", "baci", "usaq"].includes(k));
    const vCond = (c, where) => { if (!c) return; for (const [k, v] of Object.entries(c)) { if (!C[k]) errs.push(`${where}: naməlum şərt "${k}"`); if (k === "any") v.forEach((x, i) => vCond(x, where + ".any" + i)); if (k === "not") vCond(v, where + ".not"); } };
    const vFx = (fx, where) => { if (!fx) return; for (const k of Object.keys(fx)) if (!FX_KEYS.has(k)) errs.push(`${where}: naməlum effekt "${k}"`); };
    const vDo = (list, where) => { for (const step of list || []) for (const [k, v] of Object.entries(step)) { if (!A[k]) errs.push(`${where}: naməlum əməliyyat "${k}"`); if (k === "schedule" && !known.has(v.event)) errs.push(`${where}: planlanan hadisə tapılmadı "${v.event}"`); if (k === "start_job" && !CAREERS[v.id]) errs.push(`${where}: naməlum peşə "${v.id}"`); } };
    // a text that names a person ({dost}, {müəllim}…) must be guarded by a "has" condition for that role
    const ROLE_PH = { "{nene}": "nənə", "{baba}": "baba", "{dost}": "dost", "{sevgili}": "sevgili", "{yoldaş}": "həyat yoldaşı", "{müəllim}": "müəllim", "{məşqçi}": "məşqçi", "{ana}": "ana", "{ata}": "ata" };
    const guarded = (cond, role) => !!cond && ([].concat(cond.has || []).includes(role) || (cond.rel_gt && cond.rel_gt[role] != null));
    const sibGuard = conds => conds.some(c => c && [].concat(c.has_any || [], c.has || []).some(r => r === "qardaş" || r === "bacı"));
    const vRoles = (t, conds, where) => { if (/\{sib(_word)?\}/.test(String(t || "")) && !sibGuard(conds)) errs.push(`${where}: "{sib}" işlənir, amma qardaş/bacı şərti yoxdur`); for (const [ph, role] of Object.entries(ROLE_PH)) if (String(t || "").includes(ph) && !conds.some(c => guarded(c, role))) errs.push(`${where}: "${ph}" işlənir, amma şərtdə "has":["${role}"] yoxdur`); };
    for (const e of all) {
      const w = e.id || "(id yoxdur)";
      vRoles(e.t, [e.cond], w);
      (e.ch || []).forEach((c, i) => { vRoles(c.t, [e.cond, c.cond], `${w}.ch${i}`); vRoles(c.r, [e.cond, c.cond], `${w}.ch${i}`); (c.odds || []).forEach((o, j) => vRoles(o.r, [e.cond, c.cond], `${w}.ch${i}.odds${j}`)); });
      if (!e.id) errs.push("id olmayan hadisə");
      if (ids.has(e.id)) errs.push(`${w}: təkrar id`); ids.add(e.id);
      for (const k of Object.keys(e)) if (!EVENT_KEYS.has(k)) errs.push(`${w}: naməlum sahə "${k}"`);
      if (!e.age || e.age[0] > e.age[1]) errs.push(`${w}: yaş aralığı səhvdir`);
      if (!e.t) errs.push(`${w}: mətn yoxdur`);
      if (placeholders(e.t).length) errs.push(`${w}: naməlum dəyişən ${placeholders(e.t)}`);
      if (e.tone && !["everyday", "dramatic", "rare"].includes(e.tone)) errs.push(`${w}: ton səhvdir`);
      vCond(e.cond, w);
      if (e.choices_gen) { if (!GEN[e.choices_gen]) errs.push(`${w}: naməlum choices_gen`); continue; }
      // at most 5 choices visible at once; variants that are exclusive by gender (player's or the child's) count separately
      const vis = ["k", "q"].map(g => (e.ch || []).filter(c => !c.cond || ((c.cond.gender || g) === g && (c.cond.kid_m_g || g) === g)).length);
      if (!Array.isArray(e.ch) || e.ch.length < 1 || Math.max(...vis) > 5) errs.push(`${w}: görünən seçim sayı 1–5 olmalıdır`);
      (e.ch || []).forEach((c, i) => {
        const cw = `${w}.ch${i}`;
        for (const k of Object.keys(c)) if (!CHOICE_KEYS.has(k)) errs.push(`${cw}: naməlum sahə "${k}"`);
        if (!c.t) errs.push(`${cw}: seçim mətni yoxdur`);
        if (!c.r && !c.odds && !(c.do || []).length) errs.push(`${cw}: nəticə mətni yoxdur`);
        [c.t, c.r].forEach(t => { if (placeholders(t).length) errs.push(`${cw}: naməlum dəyişən ${placeholders(t)}`); });
        vCond(c.cond, cw); vFx(c.fx, cw); vDo(c.do, cw);
        (c.odds || []).forEach((o, j) => { vFx(o.fx, cw + ".odds" + j); vDo(o.do, cw + ".odds" + j); if (!o.r && !(o.do || []).length) errs.push(`${cw}.odds${j}: nəticə mətni yoxdur`); if (placeholders(o.r).length) errs.push(`${cw}.odds${j}: naməlum dəyişən ${placeholders(o.r)}`); if (o.p == null) errs.push(`${cw}.odds${j}: ehtimal yoxdur`); });
      });
    }
    return errs;
  }

  // other modules (js/crime.js …) register their own conditions, actions and text variables: globalThis.INTERP_EXT = [{cond, act, text}]
  for (const x of (typeof INTERP_EXT !== "undefined" ? INTERP_EXT : [])) { Object.assign(C, x.cond || {}); Object.assign(A, x.act || {}); Object.assign(TV, x.text || {}); for (const k of Object.keys(x.text || {})) KNOWN_PLACEHOLDERS.add(k); }

  return { load, check, run, text, pickYear, takeScheduled, choicesOf, choose, stillOk, validate, armyDue, armyMonths, get lib() { return LIB; }, byId: id => BY_ID[id] };
})();
