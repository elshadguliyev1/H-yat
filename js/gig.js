/* Əlavə qazanc: side income that behaves like the real thing.
   - 15 kinds of work in three groups: occasional day work (kuryer, taksi, restoran, tikinti…), professional work that
     lives on skill and reputation (repetitor, usta, onlayn frilans, konsaltinq) and something of your own (evdə biznes,
     kontent). The full business is still the career "biznes" (İş → Öz biznesini qur); selling old things is trade.js.
   - Every kind has who-can-do-it rules, a day cost taken from the quarter's free days, real costs (fuel, commission,
     tools, internet, tax), risks (injury, fines, unpaid work, disputes) and a demand limit per quarter: the second shift
     in the same quarter pays less, and there is no third.
   - Freelance clients pay late (in a later quarter), some never. Beginners mostly get rejections.
   - Opportunities (P.opps) are not all visible: friends, relatives, former colleagues, ads, followers and reputation
     bring them; they expire (P.missed keeps what was let go).
   - Financial pressure: rent rises, medical bills, job loss, relatives asking for money — events in data/events/money.json
     use the conditions and actions registered at the end of this file.
   Wages are game configuration calibrated to the career bands (data/careers.json): side income is normally a
   fraction of a salary. Numbers are rough proportions for Azerbaijan (₼), not statistics. */
"use strict";

// ---------- state (lazy: old saves have none of this) ----------
function gst() {
  const g = P.gig = P.gig || {};
  g.qn = g.qn || {}; g.xp = g.xp || {}; g.rep = g.rep || {}; g.hired = g.hired || {}; g.pend = g.pend || [];
  g.yr = g.yr || {}; g.tot = g.tot || {}; g.fl = g.fl || { port: 0, done: 0, cli: 0, bad: 0 };
  if (g.qd == null) g.qd = 0; if (g.yd == null) g.yd = 0;
  return g;
}
const gigQKey = () => P.age * 4 + (P.q || 0);
function gigQ() { const g = gst(), k = gigQKey(); if (g.qk !== k) { g.qk = k; g.qn = {}; g.qd = 0; } return g; }
const gigMonth = () => Cal.toYMD(P.day).m;
const gigSeason = () => { const m = gigMonth(); return m >= 3 && m <= 5 ? "yaz" : m >= 6 && m <= 8 ? "yay" : m >= 9 && m <= 11 ? "payız" : "qış"; };
const gigArmy = () => !!(P.army && !P.army.done);
const gigWage = () => (typeof place === "function" ? place().wage : 1);
const gigKind = () => (typeof place === "function" ? place().kind : "paytaxt");
const gigLang = () => (typeof emigOn === "function" && emigOn() ? langHere() : 100);
const gigEng = () => (typeof langs === "function" ? langs().ingilis || 0 : 30);
const gigCar = () => P.assets.some(a => a.type === "maşın");
const gigLic = () => !!(P.lic && P.lic.surucu);
const gigRepPro = () => (P.rep && P.rep.pro != null ? P.rep.pro : 50); // hidden reputation (js/agents.js), if present
const gigRepCom = () => (P.rep && P.rep.com != null ? P.rep.com : 50);
const gigOwns = k => typeof owns === "function" && owns(k);
const gigDegree = () => !!(P.edu && P.edu.degree);
const gigWorkYears = () => (P.work && P.work.years) || 0;
const gigTrade = () => !!(P.flags.pese_kursu != null || P.flags.pese_mekteb != null || (P.job && P.job.id === "usta"));
// pay a sum (rounded to the qəpik) and return the change chip
function gigPay(m) { P.money = Math.round((P.money + m) * 100) / 100; return ["money", Math.round(m * 100) / 100]; }
const gigName = p => (p && p.name) || "Bir tanış";

// ---------- skills ----------
// online work: code or translation, whichever is stronger
function gigCodeSkill() {
  let s = 0;
  if (P.flags.kodYazir != null) s += 30;
  if (P.edu.degree === "proqramci") s += 25;
  if (P.job && P.job.id === "proqramci") s += 10 + P.job.lv * 8;
  else if ((P.jobs || []).some(j => j.id === "proqramci")) s += 15;
  if (s === 0) return 0;
  return clamp(Math.round(s + (P.st.smarts - 50) / 2 + Math.min(20, gst().fl.done * 1.2)));
}
function gigTransSkill() { const e = gigEng(); if (e < 60) return 0; return clamp(Math.round((e - 45) * 0.9 + (P.st.smarts - 50) / 4 + Math.min(15, gst().fl.done))); }
const gigFlSkill = () => Math.max(gigCodeSkill(), gigTransSkill());
const gigRep = id => { const g = gst(); return g.rep[id] ?? (g.rep[id] = 10); };
function gigRepAdd(id, d) { const g = gst(); g.rep[id] = clamp(Math.round(gigRep(id) + (d > 0 ? d * (1 - gigRep(id) / 120) : d))); }

// ---------- the work ----------
// rate: ₼ per day in Baku before costs; days: one "block" of work inside the quarter; cap: blocks per quarter
// need(): list of reasons it is closed (empty = open); hire(): chance an ad-based employer takes you the first time
const GIGS = {
  kuryer: { t: "Kuryer (Wolt, Bolt Food)", icon: "🛵", grp: "gun", min: 18, max: 60, days: 8, cap: 2, phys: true,
    d: "Axşamlar və həftəsonu sifariş daşımaq. Qazanc nəqliyyatdan asılıdır, yağışda sifariş çox, yol təhlükəli.",
    need: () => [!gigOwns("telefon") && "smartfon lazımdır"].filter(Boolean),
    hire: () => 0.85 },
  taksi: { t: "Taksi (Bolt, Uber)", icon: "🚕", grp: "gun", min: 20, max: 70, days: 8, cap: 2,
    d: "Platforma komissiyası ~20%, benzin, maşının köhnəlməsi. Maşının yoxdursa, gündəlik kirayə.",
    need: () => [!gigLic() && "sürücülük vəsiqəsi lazımdır", !gigOwns("telefon") && "smartfon lazımdır"].filter(Boolean),
    hire: () => 0.9 },
  satis: { t: "Mağazada yarımştat satıcı", icon: "🛒", grp: "gun", min: 16, max: 65, days: 10, cap: 1,
    d: "Həftəsonu və axşam növbələri. Az, amma vaxtında ödənir.", need: () => [], hire: () => clamp(0.45 + P.tal.social / 300 + P.st.looks / 400, 0, 0.85) },
  restoran: { t: "Restoranda növbə (ofisiant, mətbəx)", icon: "🍽️", grp: "gun", min: 16, max: 55, days: 8, cap: 2, phys: true,
    d: "Gecə növbələri, ayaq üstə saatlar. Çayvoy ünsiyyətdən asılıdır.", need: () => [], hire: () => clamp(0.5 + P.st.looks / 400 + P.tal.social / 400, 0, 0.85) },
  hefte: { t: "Həftəsonu: toy və tədbir xidməti", icon: "🎉", grp: "gun", min: 16, max: 50, days: 4, cap: 2,
    d: "Toylarda ofisiant, tədbirlərdə köməkçi, promo. Yay-payız toy mövsümüdür.", need: () => [], hire: () => 0.75 },
  kend: { t: "Mövsümi iş: meyvə, çay, pambıq yığımı", icon: "🍎", grp: "gun", min: 16, max: 62, days: 15, cap: 1, phys: true,
    d: "Yalnız yay və payızda. Rayonda yaxındadır, şəhərdən getmək yol xərci deməkdir.",
    need: () => [!["yay", "payız"].includes(gigSeason()) && "mövsüm deyil (yay və payızda olur)"].filter(Boolean), hire: () => 0.95 },
  tikinti: { t: "Tikintidə köməkçi (fəhlə)", icon: "🧱", grp: "gun", min: 18, max: 55, days: 10, cap: 2, phys: true,
    d: "Gündəlik pul, ağır iş. Xəsarət riski və “usta pulu vermədi” hekayələri var.",
    need: () => [P.st.fitness < 35 && "fiziki hazırlıq zəifdir (idman ≥ 35)"].filter(Boolean), hire: () => 0.9 },
  repetitor: { t: "Repetitorluq", icon: "📚", grp: "pro", min: 17, max: 80, days: 10, cap: 2,
    d: "Şagirdlər tövsiyə ilə gəlir: əvvəl bir-iki nəfər. İmtahan dövründə tələbat artır, yayda azalır.",
    need: () => [!(P.st.smarts >= 62 || gigDegree()) && "ağıl ≥ 62 və ya ali təhsil diplomu lazımdır", gigLang() < 60 && "yerli dili yaxşı bilmək lazımdır"].filter(Boolean) },
  usta: { t: "Təmir xidməti (elektrik, santexnika)", icon: "🔧", grp: "pro", min: 18, max: 70, days: 10, cap: 2, phys: true,
    d: "Sifarişlər qonşulardan və tanışlardan gəlir. İlk dəfə alətlərə pul lazımdır.",
    need: () => [!gigTrade() && "peşə kursu, peşə məktəbi və ya usta təcrübəsi lazımdır"].filter(Boolean) },
  frilans: { t: "Onlayn frilans (proqram, tərcümə)", icon: "💻", grp: "pro", min: 18, max: 75, days: 10, cap: 3,
    d: "Platformada rəqabət böyükdür: əvvəl müraciətlərin çoxu cavabsız qalır. Ödəniş gec gəlir, komissiya 10–20%.",
    need: () => [!gigOwns("komputer") && "noutbuk lazımdır", gigEng() < 40 && "ingilis dili ≥ 40 lazımdır", gigFlSkill() < 25 && "satıla bilən bacarıq yoxdur (proqramlaşdırma və ya güclü ingilis dili)"].filter(Boolean) },
  konsalt: { t: "Peşəkar konsaltinq", icon: "🧑‍💼", grp: "pro", min: 28, max: 75, days: 6, cap: 1,
    d: "Sənin təcrübən üçün pul ödəyən şirkətlər. Yalnız ad-san və illərin təcrübəsi ilə.",
    need: () => [!gigDegree() && "ali təhsil lazımdır", gigWorkYears() < 8 && `ən azı 8 il iş təcrübəsi lazımdır (səndə ${gigWorkYears()})`, gigRepPro() < 60 && "peşəkar reputasiya kifayət deyil"].filter(Boolean) },
  evbiz: { t: "Evdə kiçik biznes (tort, tikiş, dolma sifarişi)", icon: "🧁", grp: "oz", min: 18, max: 75, days: 12, cap: 2,
    d: "Əvvəl avadanlığa pul qoyursan, müştəri yavaş-yavaş gəlir. Alınmaya da bilər.",
    need: () => [(!gst().hb || gst().hb.closed) && P.money < 600 && "başlamaq üçün ən azı 600 ₼ lazımdır"].filter(Boolean) },
  kontent: { t: "Kontent yarat (video, blog)", icon: "🎬", grp: "oz", min: 14, max: 80, days: 6, cap: 2,
    d: "Uzun müddət pulsuz zəhmət. Auditoriya yavaş böyüyür; reklam yalnız minlərlə izləyicidən sonra.",
    need: () => [!gigOwns("telefon") && "smartfon lazımdır"].filter(Boolean) },
  esya: { t: "Köhnə əşyalarını sat", icon: "📦", grp: "oz", min: 12, max: 99, link: "trade",
    d: "Evdə nə varsa, o qədər. Alıcı tapmaq, bazarlıq etmək — “Al-sat” bölməsində.",
    need: () => [!(typeof tradeGoods === "function" && tradeGoods().length) && "satmağa əşya yoxdur"].filter(Boolean) },
  muqavile: { t: "Müvəqqəti müqavilə (layihə işi)", icon: "📝", grp: "pro", min: 18, max: 70, days: 20, cap: 1, oppOnly: true,
    d: "Bir neçə həftəlik layihə: sayım, tədbir təşkili, məlumat bazası. Yalnız təklif gələndə.", need: () => [] }
};
const GIG_GRP = { gun: "Gündəlik iş", pro: "Peşəkar iş", oz: "Öz işin" };
// time and place rules shared by all
function gigBase(G) {
  const r = [];
  if (P.age < G.min) r.push(`${G.min} yaşdan`);
  else if (G.max && P.age > G.max) r.push("bu yaşda çətindir");
  if (inPrison()) r.push("həbsdəsən");
  if (gigArmy()) r.push("hərbi xidmətdəsən");
  if (G.phys && P.st.health < 35) r.push("sağlamlıq imkan vermir");
  return r;
}
// one row for the UI and for bots: is it open, why not, what it roughly pays now
function gigState(id) {
  const G = GIGS[id], g = gigQ(), why = gigBase(G).concat(G.need());
  if (G.oppOnly && !why.length) why.push("yalnız təkliflə (tanışlar, elanlar)");
  const n = g.qn[id] || 0;
  if (!why.length && G.cap && n >= G.cap + (id === "frilans" && !(P.job && !P.job.susp) ? 1 : 0)) why.push("bu rüb sifariş qalmayıb");
  if (!why.length && !G.link && P.days != null && P.days < G.days) why.push(`${G.days} gün lazımdır`);
  if (!why.length && !G.link && g.qd + G.days > gigMaxDays()) why.push(`bu rüb əlavə işə artıq ${g.qd} gün vermisən — daha gücün qalmayıb`);
  const est = why.length || G.link ? null : gigEstimate(id);
  return { id, G, ok: !why.length, why, est: est && est.map(gigN) };
}
function gigList() { return Object.keys(GIGS).map(gigState).filter(s => P.age >= s.G.min - 2); }
function gigAny() { return P.age >= 16 && !inPrison() && !gigArmy(); }
// what a block roughly pays now (net, after costs) — shown before choosing; the real result varies
function gigEstimate(id) {
  const w = gigWage(), G = GIGS[id], dk = gigDemand(id);
  const r = {
    kuryer: () => { const v = gigVehicle(); return [Math.round(G.days * (v.rate - 6) * w * dk), Math.round(G.days * (v.rate + 6) * w * dk - G.days * v.fuel)]; },
    taksi: () => { const gross = G.days * 85 * w * dk * 0.8, fuel = G.days * 18 + (gigCar() ? 0 : G.days * 30); return [Math.round(gross * 0.75 - fuel), Math.round(gross * 1.2 - fuel)]; },
    satis: () => [Math.round(G.days * 14 * w), Math.round(G.days * 19 * w)],
    restoran: () => [Math.round(G.days * 18 * w * dk), Math.round(G.days * 28 * w * dk)],
    hefte: () => [Math.round(G.days * 22 * w * dk), Math.round(G.days * 38 * w * dk)],
    kend: () => { const far = gigKind() === "rayon" ? 0 : 80; return [Math.round(G.days * 14 * w - far), Math.round(G.days * 24 * w - far)]; },
    tikinti: () => [Math.round(G.days * 24 * w * dk * 0.6), Math.round(G.days * 38 * w * dk)],
    repetitor: () => { const s = gigStudents(), rate = gigLesson(); return [Math.round(Math.max(1, s - 1) * 6 * rate * dk), Math.round(s * 6 * rate * dk)]; },
    usta: () => { const n = gigOrders(); return [Math.round((n - 1) * 22 * w * dk) - (gst().tools ? 0 : 250), Math.round(n * 55 * w * dk)]; },
    frilans: () => { const v = gigProjVal(); return [0, Math.round(v * 2 * 0.85)]; },
    konsalt: () => [Math.round(G.days * 80 * w), Math.round(G.days * 200 * w)],
    evbiz: () => { const hb = gst().hb; if (!hb || hb.closed) return [-600, 0]; return [Math.round(hb.cust * 18 * w - 80), Math.round(hb.cust * 42 * w - 60)]; },
    kontent: () => { const f = P.soc ? P.soc.followers : 0; return [0, f >= 5000 ? Math.round(f * 0.006) : 0]; },
    muqavile: () => [600, 1500]
  }[id];
  return r ? r() : null;
}
// demand falls with each block in the same quarter (fewer orders left, other workers take them)
function gigDemand(id) { const n = gigQ().qn[id] || 0; return n === 0 ? 1 : n === 1 ? 0.7 : 0.45; }
function gigVehicle() {
  if (gigCar()) return { t: "maşınla", rate: 34, fuel: 12, risk: 0.01 };
  if (gigOwns("moto")) return { t: "motosikletlə", rate: 32, fuel: 6, risk: 0.025 };
  if (gigOwns("skuter")) return { t: "elektrik skuterlə", rate: 25, fuel: 1, risk: 0.02 };
  if (gigOwns("velosiped")) return { t: "velosipedlə", rate: 20, fuel: 0, risk: 0.015 };
  return { t: "piyada", rate: 14, fuel: 0, risk: 0.005 };
}
const gigStudents = () => clamp(Math.round(1 + gigRep("repetitor") / 22), 1, 5);
const gigLesson = () => Math.round((6 + gigRep("repetitor") / 10 + (gigDegree() ? 3 : 0) + (P.st.smarts >= 80 ? 2 : 0)) * gigWage());
const gigOrders = () => clamp(Math.round(2 + gigRep("usta") / 14), 2, 9);
const gigProjVal = () => Math.round((30 + gigFlSkill() * 2 + Math.min(20, gst().fl.port) * 5 + gigRep("frilans") * 5) * Math.max(0.8, gigWage()) * ((P.job && !P.job.susp) ? 0.8 : 1)); // evenings: smaller projects

// ---------- doing it ----------
// returns {text, changes, net} or {fail, noTime}
function gigDo(id, oppId) {
  const G = GIGS[id], g = gigQ();
  const opp = oppId ? (P.opps || []).find(o => o.id === oppId) : null;
  const st = gigState(id);
  if (!opp && !st.ok) return { fail: st.why[0] };
  if (opp) { const hard = gigBase(G).concat(G.need()); if (hard.length) return { fail: hard[0] }; }
  if (G.link) return { fail: "link", link: G.link };
  const days = (opp && opp.terms && opp.terms.days) || G.days;
  if (!timeOk(days)) return { fail: P.acts <= 0 ? "Bu rüb üçün vaxtın bitdi." : `Bunun üçün ${days} gün lazımdır, bu rübdə ${P.days} gün qalıb.`, noTime: true };
  // the first time an employer has to take you; a rejection costs a couple of days
  if (G.hire && !g.hired[id] && !opp) {
    const p = G.hire();
    if (!chance(p)) {
      spendTime(2, "g_" + id); g.qn[id] = (g.qn[id] || 0) + 1;
      const txt = pick({ kuryer: ["Platformada qeydiyyatdan keçdin, sənədləri yüklədin. “Müraciətiniz nəzərdən keçirilir.” Bir həftə cavab gəlmədi."], taksi: ["Maşının yoxlamasından keçmədi: “Buraxılış ili köhnədir.” Növbəti dəfə başqa park sına."] }[id] || ["“Sizə zəng edərik.” Zəng etmədilər.", "Müsahibədə dedilər ki, təcrübəli adam lazımdır. Hamı təcrübəli adam axtarır, təcrübəni harda qazanmaq lazımdır?", "Elan saytında yazdığın beş yerdən birində cavab verdilər, o da yer artıq tutulub."]);
      log(`${G.icon} İş axtarışı: ${G.t.toLowerCase()} — rədd cavabı.`); save();
      return { text: txt, changes: apply({ happy: -2 }), net: 0, rejected: true };
    }
    g.hired[id] = P.age;
  }
  spendTime(days, "g_" + id);
  const ctx = { id, G, days, opp, k: gigDemand(id) * (opp && opp.terms && opp.terms.k || 1) * gigTiredK(days), notes: [], changes: [], gross: 0, cost: 0, net: 0, later: 0 };
  ctx.k *= 1 + Math.min(0.25, (g.xp[id] || 0) * 0.02); // experience: you get faster
  (GIG_RUN[id] || gigSimple)(ctx);
  g.qn[id] = (g.qn[id] || 0) + 1; g.xp[id] = (g.xp[id] || 0) + 1; g.qd += days; g.yd += days;
  g.yr[id] = (g.yr[id] || 0) + Math.max(0, ctx.gross);
  g.tot[id] = Math.round(((g.tot[id] || 0) + ctx.net) * 100) / 100;
  if (opp) { gigOppUse(opp, ctx); }
  gigWear(ctx);
  ctx.later = gigN(ctx.later);
  const text = (typeof priceText === "function" ? priceText : x => x)([ctx.text, ...ctx.notes].filter(Boolean).join(" "), "wage");
  log(`${G.icon} ${G.t}: ${days} gün${ctx.net ? `, ${ctx.net > 0 ? "+" : ""}${fmtMoney(ctx.net)}` : ""}${ctx.later ? `, gözlənilən ödəniş ${fmtMoney(ctx.later)}` : ""}.`);
  save();
  return { text, changes: ctx.changes, net: ctx.net, later: ctx.later };
}
// a body has limits: next to a full-time job only evenings and weekends are left
function gigMaxDays() { if (P.job && !P.job.susp) return P.age < 18 ? 12 : 24; if (["uni", "magistr", "mekteb"].includes(P.edu.stage)) return 30; return 70; }
// working a job (or studying) and gigging on top: the third block in a quarter is already tired work
function gigTiredK(days) { const busy = P.job && !P.job.susp || ["uni", "magistr", "mekteb"].includes(P.edu.stage); const load = gigQ().qd + days; return busy ? (load > 30 ? 0.65 : load > 20 ? 0.85 : 1) : (load > 55 ? 0.75 : 1); }
// the price of long hours: body, mood, the family, the day job
function gigWear(ctx) {
  const g = gst(), busy = (P.job && !P.job.susp) || ["uni", "magistr"].includes(P.edu.stage), load = g.qd;
  if (ctx.G.phys) ctx.changes.push(...apply({ health: chance(0.5) ? -1 : 0, fitness: chance(0.3) ? 1 : 0 }));
  ctx.changes.push(...apply({ happy: -1 }));
  if ((busy && load > 20) || load > 50) {
    ctx.changes.push(...apply({ health: -rnd(1, 2), happy: -rnd(1, 3) }));
    if (P.job && !P.job.susp) P.job.perf = clamp(P.job.perf - rnd(2, 5));
    if (["uni", "magistr"].includes(P.edu.stage)) P.edu.gpa = clamp(P.edu.gpa - 2);
    const home = P.people.filter(p => p.alive && (p.role === "həyat yoldaşı" || (p.role === "uşaq" && p.age < 16)));
    for (const p of home) p.rel = clamp(p.rel - 2);
    ctx.notes.push(home.length ? "Evdə səni az görürlər. Axşam yeməyində yerin yenə boş idi." : "Yorğunluq artıq yuxuda da hiss olunur.");
  }
}
// plain day work: days × daily rate, minus costs, with the job's own risks
function gigSimple(ctx) {
  const { id, G, days } = ctx, w = gigWage();
  let rate = rnd(...{ satis: [14, 19], restoran: [18, 24], hefte: [22, 38], kend: [14, 24], tikinti: [24, 38] }[id] || [15, 25]);
  if (id === "restoran") rate += Math.round((P.st.looks + P.tal.social) / 40); // tips
  if (id === "hefte" && ["yay", "payız"].includes(gigSeason())) rate = Math.round(rate * 1.25);
  if (P.age < 18) rate = Math.round(rate * 0.7);
  let gross = days * rate * w * ctx.k, cost = 0;
  if (id === "kend" && gigKind() !== "rayon") cost += 80; // the bus to the district and a bed there
  const R0 = R();
  if (id === "tikinti" && R0 < 0.07) { gross *= 0.4; ctx.notes.push("Usta axırıncı həftənin pulunu vermədi: “Sifarişçi ödəməyib, gələn ay.” Gələn ay da gəlmədi."); }
  else if (id === "tikinti" && R0 < 0.10) { const bill = rnd(80, 350); cost += bill; ctx.changes.push(...apply({ health: -rnd(8, 18) })); ctx.notes.push(`İskələdən sürüşdün, qolun zədələndi. Həkim və dərman: ${fmtMoney(bill)}. Sığorta yox idi.`); }
  else if (id === "kend" && R0 < 0.05) { gross *= 0.5; ctx.notes.push("Fermer “məhsul satılmadı” deyib pulun yarısını verdi."); }
  else if (id === "kend" && R0 < 0.09) { ctx.changes.push(...apply({ health: -rnd(4, 8) })); ctx.notes.push("Günün altında başın ağrıdı, iki gün yataqda qaldın."); }
  else if (id === "hefte" && R0 < 0.06) { gross *= 0.6; ctx.notes.push("Tədbirin təşkilatçısı bir axşamın pulunu “unutdu”."); }
  else if (id === "restoran" && R0 < 0.03) { ctx.changes.push(...apply({ health: -rnd(3, 6) })); ctx.notes.push("Mətbəxdə əlin yandı."); }
  ctx.gross = gross; ctx.cost = cost; gigBook(ctx, gross - cost);
  ctx.text = pick({
    satis: [`${days} gün mağazada: rəfləri düzdün, kassada dayandın, müştərilərə gülümsədin.`, `Ticarət mərkəzində həftəsonu növbələri. Ayaqların ağrıyır, amma pul vaxtında gəldi.`],
    restoran: [`${days} gecə növbəsi. Masalar, sifarişlər, axırda yuyulan qablar.`, `Restoranın ən sıx axşamları sənin növbənə düşdü. Çayvoy pis olmadı.`],
    hefte: [`${days} toy və tədbirdə xidmət etdin. Musiqi səhərə qədər, sən də ayaq üstə.`, `Həftəsonları toy zalında: dolma boşqabları, “ay oğul, bir çay”, gecə yarısı taksi.`],
    kend: [gigKind() === "rayon" ? `${days} gün bağda: səhər tezdən yığım, günorta istisi, axşam yorğun bədən.` : `Rayona getdin: ${days} gün meyvə yığımı, kənd evində yataq, səhər tezdən iş.`],
    tikinti: [`${days} gün tikintidə: kərpic, sement, “bəri gəl, bunu qaldır”.`, `Səhər yeddidən meydançada. Usta söyür, amma gündəlik pul cibdədir.`]
  }[id] || [`${days} gün işlədin.`]);
}
// put money in the pocket now (or later), count costs; the change chip shows the net
// all rates and costs in this file are written at 2025 level; a block's money is turned into the game year's manat here,
// by the wage index (gig pay follows wages; the small running costs are taken along) — js/prices.js
const gigIdx = () => (typeof wageIdx === "function" ? wageIdx() : 1);
const gigN = v => Math.round(v * gigIdx() * 100) / 100;
function gigBookN(ctx, net) { net = Math.round(net * 100) / 100; ctx.net = Math.round((ctx.net + net) * 100) / 100; if (net) ctx.changes.unshift(gigPay(net)); }
function gigBook(ctx, net) { net = gigN(net); ctx.net = Math.round((ctx.net + net) * 100) / 100; if (net) ctx.changes.unshift(gigPay(net)); }
// simplified tax (2% of turnover) for registered self-employed; unregistered risk a fine (yearly check)
const gigTaxed = id => ["repetitor", "usta", "frilans", "konsalt", "evbiz", "muqavile"].includes(id);
function gigTax(ctx, gross) { if (!gigTaxed(ctx.id) || !gst().voen) return 0; const t = Math.round(gross * 0.02); ctx.notes.push(`Sadələşdirilmiş vergi: ${fmtMoney(t)}.`); return t; }

const GIG_RUN = {
  kuryer(ctx) {
    const v = gigVehicle(), w = gigWage(), rain = gigSeason() === "payız" || gigSeason() === "qış";
    const orders = Math.round(ctx.days * rnd(4, 7) * ctx.k * (rain ? 1.15 : 1)), per = (v.rate / 5.5) * w;
    let gross = orders * per * (0.9 + R() * 0.2), cost = ctx.days * v.fuel;
    if (chance(v.risk * (rain ? 1.5 : 1))) { const bill = rnd(60, 400); cost += bill; ctx.changes.push(...apply({ health: -rnd(6, 15) })); ctx.notes.push(`Yaş asfaltda sürüşüb yıxıldın. Zədə və təmir: ${fmtMoney(bill)}. Platforma “müstəqil podratçısınız” dedi.`); }
    else if (v.t !== "piyada" && chance(0.03)) { cost += 50; ctx.notes.push("Səkiyə çıxdığın üçün 50 ₼ cərimə yazdılar."); }
    if (chance(0.08)) { gross *= 0.9; ctx.notes.push("Bir müştəri sifarişi “gəlmədi” dedi, platforma pulu səndən tutdu."); }
    ctx.gross = gross; gigBook(ctx, gross - cost);
    ctx.text = `${ctx.days} gün ${v.t} ${orders} sifariş daşıdın${rain ? ", çoxu yağışın altında" : ""}. ${v.fuel ? `Benzin: ${fmtMoney(ctx.days * v.fuel)}.` : ""}`.trim();
  },
  taksi(ctx) {
    const w = gigWage(), trips = Math.round(ctx.days * rnd(8, 12) * ctx.k);
    const gross = trips * rnd(6, 9) * w, com = gross * 0.2, fuel = ctx.days * 18, rent = gigCar() ? 0 : ctx.days * 30;
    let cost = com + fuel + rent;
    const car = P.assets.find(a => a.type === "maşın"); if (car) car.value = Math.round(car.value * 0.985); // kilometres
    const x = R();
    if (x < 0.015) { const bill = rnd(300, 1500); cost += bill; ctx.changes.push(...apply({ health: -rnd(3, 8), happy: -5 })); ctx.notes.push(`Kəsişmədə qəza. Təqsir yarı-yarıya, təmir ${fmtMoney(bill)}.`); }
    else if (x < 0.06) { const f = rnd(40, 100); cost += f; ctx.notes.push(`Sürət kamerası: ${fmtMoney(f)} cərimə.`); }
    else if (x < 0.09) { ctx.changes.push(...apply({ happy: -5 })); ctx.notes.push("Bir sərnişin gecə yarısı yolda dava saldı, pulsuz düşüb getdi."); }
    ctx.gross = gross; ctx.cost = cost; gigBook(ctx, gross - cost);
    ctx.text = `${ctx.days} axşam taksi sürdün: ${trips} gediş, ${fmtMoney(gross)} dövriyyə. Komissiya ${fmtMoney(com)}, benzin ${fmtMoney(fuel)}${rent ? `, maşın kirayəsi ${fmtMoney(rent)}` : ""}.`;
  },
  repetitor(ctx) {
    const se = gigSeason(), dem = se === "yaz" ? 1.35 : se === "yay" ? 0.5 : 1;
    const s = Math.max(1, Math.round(gigStudents() * dem * Math.min(1, ctx.k + 0.15))), rate = gigLesson();
    let gross = s * 6 * rate;
    if (chance(0.1) && s > 1) { gross -= 6 * rate; ctx.notes.push("Bir valideyn “maaşı gecikib” deyib bu ayın pulunu sonraya saxladı. Hələ ki, gəlməyib."); }
    gigRepAdd("repetitor", chance(clamp(P.st.smarts / 130, 0.2, 0.75)) ? rnd(2, 5) : 0);
    if (chance(0.15)) ctx.notes.push("Şagirdin sınaq imtahanında balı qalxdı. Anası rəfiqələrinə sənin nömrəni verdi.");
    const tax = gigTax(ctx, gross);
    ctx.gross = gross; gigBook(ctx, gross - tax);
    ctx.text = `${s} şagird, hərəsi ilə altı dərs, dərsi ${fmtMoney(rate)}.${dem > 1 ? " İmtahan qabağı hamı repetitor axtarır." : dem < 1 ? " Yaydır: ailələr dənizdədir, dərslər azalıb." : ""}`;
  },
  usta(ctx) {
    const g = gst(), w = gigWage(); let cost = 0;
    if (!g.tools) { g.tools = P.age; cost += 250; ctx.notes.push("Alətlər aldın: perforator, tester, açar dəsti — 250 ₼."); }
    const n = Math.max(1, Math.round(gigOrders() * ctx.k));
    let gross = 0; for (let i = 0; i < n; i++) gross += rnd(20, 60) * w;
    if (chance(0.08)) { gross *= 0.8; gigRepAdd("usta", -6); ctx.notes.push("Bir sifarişçi işi bəyənmədi, pulun bir hissəsini vermədi. Məhəllədə danışacaqlar."); }
    else gigRepAdd("usta", rnd(2, 5));
    if (chance(0.015)) { ctx.changes.push(...apply({ health: -rnd(8, 15) })); ctx.notes.push("Elektrik xəttini yoxlayanda cərəyan vurdu. Qorxulu idi."); }
    const tax = gigTax(ctx, gross);
    ctx.gross = gross; gigBook(ctx, gross - cost - tax);
    ctx.text = `${n} sifariş: kran, rozetka, bir də qonşunun “beş dəqiqəlik” işi ki, üç saat çəkdi.`;
  },
  frilans(ctx) {
    const g = gst(), F = g.fl, sk = gigFlSkill(), rep = gigRep("frilans");
    const props = rnd(6, 12), market = 0.8 + R() * 0.4;
    const p = clamp((0.025 + rep / 400 + Math.min(20, F.port) * 0.008 + (sk - 30) / 600) * market * Math.min(1, ctx.k + 0.2), 0.02, 0.32);
    let wins = 0; for (let i = 0; i < props; i++) if (chance(p)) wins++;
    for (let i = 0; i < F.cli; i++) if (chance(0.3)) wins++; // returning clients
    const busy = (P.job && !P.job.susp) || ["uni", "magistr"].includes(P.edu.stage);
    wins = Math.min(wins, busy ? 1 : 2); // evenings after a day job hold one project, not two
    let cost = 20; // internet and the platform's connects
    if (!wins) {
      const test = chance(0.35);
      ctx.gross = 0; gigBook(ctx, -cost);
      ctx.text = test ? `${props} müraciət göndərdin. Biri “kiçik test tapşırığı” istədi, iki gün işlədin. Sonra cavab gəlmədi.` : `${props} müraciət göndərdin. Cavab gəlmədi. Profilində hələ heç bir rəy yoxdur.`;
      if (rep < 20) ctx.notes.push("Platformada səndən ucuz işləyən minlərlə adam var.");
      return;
    }
    let total = 0;
    for (let i = 0; i < wins; i++) {
      const v = Math.round(gigProjVal() * (0.7 + R() * 0.6));
      const scam = rep < 20 ? 0.08 : 0.03, x = R();
      const pay = x < scam ? 0 : x < scam + 0.07 ? Math.round(v * 0.5) : v;
      const netv = Math.round(pay * (1 - (0.1 + R() * 0.1) - 0.02)); // platform 10–20%, withdrawal ~2%
      if (pay === 0) ctx.notes.push("Bir müştəri işi aldı, sonra hesabını bağladı. Pul yoxdur.");
      else if (pay < v) ctx.notes.push("Müştəri ilə mübahisə: arbitraj pulun yarısını qaytardı.");
      if (netv > 0) { g.pend.push({ id: "frilans", amt: gigN(netv), day: Cal.addMonths(P.day, rnd(1, 4)), p: 0.97 }); total += netv; }
      F.port++; F.done++;
      if (pay < v || (sk < 40 && chance(0.2))) { gigRepAdd("frilans", -5); F.bad++; } else gigRepAdd("frilans", rnd(4, 8));
    }
    if (rep >= 45 && F.cli < 4 && chance(0.25)) { F.cli++; ctx.notes.push("Bir müştəri dedi: “Növbəti layihə də səninlədir.”"); }
    const tax = gigTax(ctx, total); if (tax && g.pend.length) { g.pend[g.pend.length - 1].amt -= gigN(tax); total -= tax; } // taken when the money comes
    ctx.gross = total; ctx.later = total; gigBook(ctx, -cost);
    ctx.text = `${props} müraciətdən ${wins} layihə aldın və bitirdin. Ödəniş platformada “gözləmədədir”: ${fmtMoney(total)} bir neçə aya gələcək.`;
  },
  konsalt(ctx) {
    const w = gigWage(), gross = Math.round(ctx.days * rnd(80, 200) * w * (0.8 + gigRepPro() / 250));
    const tax = gigTax(ctx, gross);
    gst().pend.push({ id: "konsalt", amt: gigN(gross - tax), day: Cal.addMonths(P.day, rnd(1, 3)), p: 0.95 });
    ctx.gross = gross; ctx.later = gross - tax;
    ctx.text = `Bir şirkətə ${ctx.days} günlük məsləhət: hesabat, iclaslar, “bizdə belə olmaz” deyən direktor. Faktura göndərildi.`;
  },
  evbiz(ctx) {
    const g = gst(), w = gigWage();
    if (!g.hb || g.hb.closed) {
      const kind = pick(["tort və şirniyyat sifarişi", "ev tikişi və paltar təmiri", "dolma, qutab, yarpaq sifarişi", "əl işi: bəzək və hədiyyə qutuları"]);
      g.hb = { kind, cust: rnd(1, 3), q: 0, loss: 0, since: P.age };
      ctx.gross = 0; gigBook(ctx, -600);
      ctx.text = `Evdə ${kind} başladın. Avadanlıq və ilk material: 600 ₼. İlk sifarişlər qonşulardan gəldi.`; return;
    }
    const hb = g.hb; hb.q++;
    const q = clamp((P.st.smarts + P.tal.social) / 2 + rnd(-15, 15));
    let rev = 0; const n = Math.round(hb.cust * ctx.k); for (let i = 0; i < n; i++) rev += rnd(22, 45) * w;
    let cost = 60 + rev * 0.45; // materials, gas, delivery
    hb.cust = clamp(hb.cust + (q > 55 ? rnd(1, 3) : q > 35 ? rnd(0, 1) : -1), 0, 25);
    const x = R();
    if (x < 0.05) { cost += 200; ctx.notes.push("Qonşu şikayət etdi, yoxlama gəldi: 200 ₼ cərimə."); }
    else if (x < 0.09) { hb.cust = Math.floor(hb.cust / 2); ctx.notes.push("Məhəllədə eyni işi edən biri ucuz qiymət qoydu. Müştərilərin yarısı getdi."); }
    const tax = gigTax(ctx, rev), net = rev - cost - tax;
    hb.loss = net < 0 ? hb.loss + 1 : 0;
    ctx.gross = rev; gigBook(ctx, net);
    ctx.text = `${hb.kind[0].toUpperCase() + hb.kind.slice(1)}: ${n} sifariş, dövriyyə ${fmtMoney(rev)}, material və xərclər ${fmtMoney(cost)}.`;
    if (hb.loss >= 3 || hb.cust === 0) { hb.closed = P.age; ctx.notes.push("Üç rüb ardıcıl zərər. Avadanlıq indi şkafın üstündə toz basır."); log(`🧁 Evdəki biznes bağlandı (${hb.kind}).`); }
  },
  kontent(ctx) {
    socOpen();
    const S = P.soc, f0 = S.followers, q = clamp(P.st.looks * 0.3 + P.tal.social * 0.3 + P.st.smarts * 0.2 + rnd(-10, 25));
    let gain = Math.round((rnd(3, 25) + f0 * 0.01) * (q / 50) * ctx.k);
    if (chance(0.012 + q / 8000)) { gain += rnd(2000, 25000); ctx.notes.push("Bir video gözlənilmədən yayıldı! Telefonun bildirişlərdən donur."); P.fame = clamp(P.fame + 2); }
    S.followers = f0 + gain; P.stats.maxFollowers = Math.max(P.stats.maxFollowers || 0, S.followers);
    let gross = 0;
    if (S.followers >= 5000 && chance(0.25 + Math.min(0.3, S.followers / 400000))) { gross = Math.round(S.followers * (0.002 + R() * 0.004)); ctx.notes.push(`Bir brend reklam təklif etdi: ${fmtMoney(gross)}.`); }
    ctx.gross = gross; gigBook(ctx, gross - 15);
    ctx.changes.push(["followers", gain]);
    ctx.text = gross ? `Çəkiliş, montaj, paylaşım. +${fmtNum(gain)} izləyici.` : `Çəkiliş, montaj, paylaşım. +${fmtNum(gain)} izləyici. Pul hələ yoxdur, amma hər video bir az daha yaxşı alınır.`;
  },
  muqavile(ctx) {
    const pay = (ctx.opp && ctx.opp.terms.pay) || rnd(600, 1500), tax = gigTax(ctx, pay);
    gst().pend.push({ id: "muqavile", amt: gigN(pay - tax), day: Cal.addMonths(P.day, rnd(1, 3)), p: 0.92 });
    ctx.gross = pay; ctx.later = pay - tax;
    ctx.text = `${ctx.days} gün layihədə işlədin. Müqavilə üzrə ${fmtMoney(pay)} işin təhvilindən sonra ödənəcək.`;
  }
};

// ---------- opportunities ----------
// what people around you can bring: a friend's restaurant needs hands, a cousin's site needs a helper,
// a former colleague remembers you, a business owner saw how you work. None of it is guaranteed.
const OPP_KINDS = {
  restoran: { from: ["dost", "qardaş", "bacı"], t: w => `${w}: “Əmimin oğlunun restoranında adam lazımdır, gecə növbəsi. Sənin adını demişəm.”` },
  tikinti: { from: ["dost", "qardaş", "ata"], t: w => `${w}: “Dayımın tikintisinə iki həftəlik köməkçi lazımdır. Pulu gündəlik verir.”` },
  repetitor: { from: ["dost", "bacı", "qardaş", "ana"], t: w => `${w}: “Qonşunun qızı buraxılış imtahanına hazırlaşır. Səni tövsiyə etdim.”` },
  hefte: { from: ["dost"], t: w => `${w}: “Şənbə böyük toy var, ofisiantlar çatmır. Gəlirsən?”` },
  usta: { from: ["dost", "ana", "ata"], t: w => `${w}: “Bizim binada üç mənzil təmir gözləyir. Nömrəni verim?”` },
  frilans: { from: ["dost", "keçmiş həmkar"], t: w => `${w}: “Xaricdəki müştərimə adam lazımdır, mən çatdıra bilmirəm. Səni tanıdım.”` },
  muqavile: { from: ["keçmiş həmkar", "həmkar", "dost"], t: w => `${w}: “Bir layihəyə üç həftəlik müqavilə ilə adam axtarırlar. Maraqlanırsan?”` },
  konsalt: { from: ["keçmiş həmkar", "həmkar"], t: w => `${w}: “Bizim şirkətə sənin bildiyin işdən məsləhət lazımdır. Ödəniş yaxşıdır.”` }
};
function gigPeople(roles) { return P.people.filter(p => p.alive && roles.includes(p.role) && p.age >= 16 && p.rel >= 45); }
function gigOppAdd(o) { P.opps = P.opps || []; if (P.opps.length >= 5) return null; o.id = "o" + Math.floor(R() * 1e9).toString(36); o.day = P.day; P.opps.push(o); return o; }
function oppGen(msgs) {
  P.opps = P.opps || [];
  if (P.age < 16 || inPrison() || gigArmy() || P.opps.length >= 4) return;
  const ties = gigPeople(["dost", "qardaş", "bacı", "ana", "ata", "keçmiş həmkar", "həmkar", "həyat yoldaşı"]);
  const p0 = clamp(0.12 + ties.length * 0.04 + (gigRepCom() - 50) / 300 + (gigRepPro() - 50) / 400, 0.05, 0.55);
  if (!chance(p0)) return;
  const exp = Cal.addMonths(P.day, rnd(2, 5));
  const r = R();
  // a former colleague recommends you for a job you can already apply to (Fəaliyyət → İş axtar)
  if (r < 0.22 && typeof jobOptions === "function") {
    const ex = gigPeople(["keçmiş həmkar", "həmkar", "dost"]).sort((a, b) => b.rel - a.rel)[0];
    const jobs = jobOptions().filter(o => !P.job || o.id !== P.job.id);
    if (ex && jobs.length) {
      const j = pick(jobs), c = CAREERS[j.id];
      const o = gigOppAdd({ k: "tovsiye", job: j.id, from: ex.id, who: ex.name, src: ex.role, exp, t: `${ex.name} (${ex.role}): “Bizdə ${c.lv[j.lv].toLowerCase()} yeri açılır. Adını rəhbərə demişəm — müraciət et, amma qərarı onlar verir.”` });
      if (o && msgs) msgs.push(`📨 ${ex.name} səni ${c.lv[j.lv].toLowerCase()} vəzifəsinə tövsiyə etdi.`);
      return;
    }
  }
  // a business owner who has seen your work offers a share (needs a track record in some line of work)
  const best = Object.entries(gst().rep).sort((a, b) => b[1] - a[1])[0];
  if (r < 0.32 && best && best[1] >= 55 && P.age >= 22 && P.money >= gigN(2000)) {
    const amt = Math.min(gigN(15000), Math.max(gigN(2000), Math.round(P.money * 0.4 / 500) * 500));
    gigOppAdd({ k: "ortaq", amt, src: "reputasiya", who: pick(["Kafe sahibi Rəşad", "Mağaza sahibi Elnarə", "Emalatxana sahibi Vüqar", "Kiçik firmanın sahibi Səbinə"]), exp, t: `İşini görən bir biznes sahibi ortaqlıq təklif edir: ${fmtMoney(amt)} qoy, gəlirdən pay al. Gəlir ola da bilər, olmaya da.` });
    return;
  }
  // a public ad (seasonal work, a project contract) — anyone can see it
  if (r < 0.5) {
    const kind = ["yay", "payız"].includes(gigSeason()) && chance(0.5) ? "kend" : chance(0.4) && gigDegree() ? "muqavile" : pick(["satis", "restoran", "hefte"]);
    gigOppAdd({ k: "gig", g: kind, src: "elan", who: "Elan", exp, terms: { k: 1.1, days: kind === "muqavile" ? rnd(15, 25) : null, pay: kind === "muqavile" ? rnd(600, 1300) : null }, t: kind === "muqavile" ? "Elan: layihə üzrə müvəqqəti mütəxəssis axtarılır, ali təhsil tələb olunur." : kind === "kend" ? "Elan: “Bağa yığımçılar lazımdır, yemək və yataq bizdən.”" : `Elan: ${GIGS[kind].t.toLowerCase()} — “təcrübəsiz də olar”.` });
    return;
  }
  // followers: a collaboration or a paid post
  if (r < 0.58 && P.soc && P.soc.followers >= 3000) {
    const pay = Math.round(P.soc.followers * (0.003 + R() * 0.004) * gigIdx());
    gigOppAdd({ k: "gig", g: "kontent", src: "sosial", who: "Bir brend", exp, terms: { k: 1, bonus: pay }, t: `Bir brend birgə video təklif edir: ${fmtMoney(pay)} üstəgəl çəkiliş.` });
    return;
  }
  // through a person
  const kinds = Object.keys(OPP_KINDS).filter(k => { const s = gigState(k); return s.why.every(w => /yalnız təkliflə|sifariş qalmayıb|gün lazımdır|mövsüm/.test(w)) || s.ok; });
  if (!kinds.length) return;
  const kind = pick(kinds), whoP = gigPeople(OPP_KINDS[kind].from)[0] && pick(gigPeople(OPP_KINDS[kind].from));
  if (!whoP) return;
  const terms = { k: 1.15 + whoP.rel / 400, days: kind === "muqavile" ? rnd(15, 25) : null, pay: kind === "muqavile" ? rnd(700, 1600) : null };
  gigOppAdd({ k: "gig", g: kind, from: whoP.id, who: whoP.name, src: whoP.role, exp, terms, t: OPP_KINDS[kind].t(whoP.name) });
}
// using an offer: the person who brought it cares how it went
function gigOppUse(o, ctx) {
  P.opps = P.opps.filter(x => x !== o);
  const p = o.from && P.people.find(x => x.id === o.from);
  if (o.terms && o.terms.bonus) { gigBookN(ctx, o.terms.bonus); ctx.notes.push(`Brendin ödənişi: ${fmtMoney(o.terms.bonus)}.`); }
  if (p) {
    if (chance(0.07)) { gigBookN(ctx, -Math.round(ctx.net * 0.5)); if (typeof bondHit === "function") bondHit(p, { t: -10, m: 8 }); ctx.notes.push(`Tanışlıqla gələn işin pulunu tam vermədilər. ${p.name} utandığından gözünü qaldırmır.`); }
    else { p.rel = clamp(p.rel + 3); if (typeof bondHit === "function") bondHit(p, { t: 3 }); ctx.notes.push(`${p.name} sevindi: “Səndən razı qaldılar.”`); }
  }
}
function oppTake(id) {
  const o = (P.opps || []).find(x => x.id === id); if (!o) return { fail: "Təklif artıq qüvvədə deyil." };
  if (o.k === "gig") return gigDo(o.g, o.id);
  if (o.k === "tovsiye") { o.used = true; return { text: `${o.who} rəhbərlə danışıb. “İş axtar” bölməsində ${CAREERS[o.job].t.toLowerCase()} üçün şansın artıb. Qərarı onlar verəcək.`, changes: [] }; }
  if (o.k === "ortaq") {
    if (P.money < o.amt) return { fail: "Pul çatmır." };
    if (!timeOk(4)) return { fail: "Vaxt çatmır.", noTime: true };
    spendTime(4, "g_ortaq"); P.opps = P.opps.filter(x => x !== o);
    const ch = [gigPay(-o.amt)];
    P.assets.push({ type: "pay", t: `Ortaqlıq payı (${o.who})`, value: o.amt, since: P.age, cost: o.amt, risk: rnd(10, 30) });
    log(`🤝 ${o.who} ilə ortaqlıq: ${fmtMoney(o.amt)} qoyuldu.`); save();
    return { text: `Müqaviləni imzaladınız. ${o.who} əlini sıxdı: “Bir ildən sonra hesablaşarıq.” Gəlir illik bölünəcək — əgər olsa.`, changes: ch };
  }
  return { fail: "?" };
}
// a recommendation really helps the hiring odds (but does not decide them)
if (typeof jobOptions === "function") { const _jobOptions = jobOptions; jobOptions = function () { const out = _jobOptions(); for (const o of out) if ((P.opps || []).some(x => x.k === "tovsiye" && x.job === o.id)) { o.odds = clamp(o.odds + 0.2, 0.05, 0.95); o.rec = true; } return out; }; }
// a lost job is remembered (for the money events); colleagues become former colleagues; a taken job uses the recommendation
if (typeof endJob === "function") { const _endJob = endJob; endJob = function (reason) { const had = P.job && { id: P.job.id, sal: salaryMonthly() }; const c = _endJob(reason); if (had) { if (/ixtisar|çıxarıldı|laqeyd|ziyan/.test(reason || "")) { P.fin = P.fin || {}; P.fin.lost = { day: P.day, sal: had.sal, reason, age: P.age }; } for (const p of P.people) if (p.role === "həmkar") p.role = "keçmiş həmkar"; } return c; }; }
if (typeof startJob === "function") { const _sj = startJob; startJob = function (id, ...rest) { const r = _sj(id, ...rest); if (P.opps && P.job && P.job.id === id) { const o = P.opps.find(x => x.k === "tovsiye" && x.job === id); if (o) { P.opps = P.opps.filter(x => x !== o); const p = P.people.find(x => x.id === o.from); if (p) { p.rel = clamp(p.rel + 5); if (typeof bondHit === "function") bondHit(p, { t: 5, s: 4 }); } } } return r; }; }
// someone who works gigs most of the year is not "living off the family" (js/fall.js)
if (typeof idleAdult === "function") { const _idle = idleAdult; idleAdult = function () { return _idle() && !((P.gig && P.gig.lyd || 0) >= 30); }; }

// ---------- the quarter and the year ----------
function gigQuarter(msgs) {
  if (!P.alive) return;
  const g = gst(); gigQ();
  // payments that were promised fall due; some never come
  const keep = [];
  for (const x of g.pend) {
    if (x.day > P.day) { keep.push(x); continue; }
    if (chance(x.p)) { gigPay(x.amt); g.tot[x.id] = Math.round(((g.tot[x.id] || 0) + x.amt) * 100) / 100; if (msgs) msgs.push(`💸 ${GIGS[x.id] ? GIGS[x.id].t : "Ödəniş"}: gözlənilən ${fmtMoney(x.amt)} nəhayət hesabına gəldi.`); }
    else if (!x.late) { x.late = 1; x.day = Cal.addMonths(P.day, 3); keep.push(x); if (msgs) msgs.push(`⏳ ${fmtMoney(x.amt)} yenə gecikir. “Gələn ay,” deyirlər.`); }
    else { (P.missed = P.missed || []).push({ day: P.day, age: P.age, kind: "pul", src: "gig", shown: null, t: `${fmtMoney(x.amt)} heç vaxt ödənmədi` }); if (msgs) msgs.push(`🕳️ ${fmtMoney(x.amt)} heç vaxt gəlmədi. Müştəri yoxa çıxdı.`); }
  }
  g.pend = keep;
  // offers expire: what was not taken goes to the list of roads not taken
  if (P.opps && P.opps.length) {
    const left = [];
    for (const o of P.opps) { if (o.exp > P.day) left.push(o); else if (!o.used) (P.missed = P.missed || []).push({ day: P.day, age: P.age, kind: "fürsət", t: o.t, src: o.src, shown: null }); }
    P.opps = left; if (P.missed && P.missed.length > 40) P.missed = P.missed.slice(-40);
  }
  // a colleague at the job you have (one per job: work friendships are where most offers come from)
  if (P.job && !P.job.susp && !P.job.gigColl && P.age >= 18 && chance(0.25)) {
    P.job.gigColl = 1; const c = addPerson("həmkar", pick(["k", "q"]), clamp(P.age + rnd(-8, 12), 20, 64)); c.rel = rnd(45, 65); c.job = jobTitle();
  }
  oppGen(msgs);
}
function gigYear(msgs) {
  const g = gst();
  // the tax office notices large unregistered income
  const taxable = Object.entries(g.yr).filter(([k]) => gigTaxed(k)).reduce((a, [, v]) => a + v, 0);
  if (!g.voen && taxable > 6000 && chance(0.15)) { const fine = Math.round(gigN(taxable * 0.1)); gigPay(-fine); if (msgs) msgs.push(`🧾 Vergi yoxlaması: qeydiyyatsız gəlirə görə ${fmtMoney(fine)} cərimə və borc.`); log(`🧾 Qeydiyyatsız əlavə gəlirə görə ${fmtMoney(fine)} vergi cəriməsi.`); }
  g.lyr = g.yr; g.yr = {}; g.lyd = g.yd; g.yd = 0;
  for (const k of Object.keys(g.rep)) if (!(g.lyr[k] > 0)) g.rep[k] = clamp(Math.round(g.rep[k] * 0.9)); // a line you stopped fades
  // partnership shares: a year of a small business
  for (const a of P.assets.filter(x => x.type === "pay")) {
    const x = R();
    if (x < a.risk / 200) { a.value = 0; a.t += " — batdı"; if (msgs) msgs.push(`📉 Ortağın biznesi bağlandı. Qoyduğun pul getdi.`); continue; }
    if (x < a.risk / 100) { if (msgs) msgs.push(`🤝 Ortaq bu il “gəlir olmadı” dedi. Kitablara baxmağa icazə vermir.`); continue; }
    const div = Math.round(a.cost * (0.04 + R() * 0.16)); gigPay(div); a.value = Math.round(a.value * (0.95 + R() * 0.15));
    if (msgs) msgs.push(`🤝 Ortaqlıq payından illik gəlir: ${fmtMoney(div)}.`);
  }
  P.assets = P.assets.filter(a => !(a.type === "pay" && a.value <= 0));
}
// the money that earned in side work across the life (for the life book and the economy check)
function gigEarned() { const g = P.gig; return g ? Object.values(g.tot).reduce((a, b) => a + b, 0) : 0; }

// ---------- financial pressure: helpers for data/events/money.json ----------
function finRenting() { const e = P.budget && P.budget.exp; return !!e && !!(e["Kirayə"] || e["Kirayə (ucuz otaq)"]); }
function finKin() { return P.people.filter(p => p.alive && ["qardaş", "bacı", "uşaq"].includes(p.role) && p.age >= 20).sort((a, b) => (a.job ? 1 : 0) - (b.job ? 1 : 0) || a.age - b.age)[0] || null; }
const finKinWord = p => p ? ({ "qardaş": "qardaşın", "bacı": "bacın", "uşaq": p.g === "k" ? "oğlun" : "qızın" }[p.role] || "qohumun") : "qohumun";
const loanTotal = () => (P.loans || []).reduce((a, l) => a + l.left, 0);
// pay a bill: the emergency fund first, then the account (which may go negative — that is the pressure)
function finBill(amt) { let left = amt; const f = P.fund || 0; const fromFund = Math.min(f, left); P.fund = f - fromFund; left -= fromFund; if (left) gigPay(-left); return { fromFund, fromMoney: left }; }
// the extra rent (rent increases) is booked in the yearly budget, after the town's prices
if (typeof localCosts === "function") { const _lc = localCosts; localCosts = function (exp) { _lc(exp); const k = P.fin && P.fin.rentK; if (k && k !== 1) for (const key of ["Kirayə", "Kirayə (ucuz otaq)"]) if (exp[key]) exp[key] = Math.round(exp[key] * k); }; }

(globalThis.INTERP_EXT = globalThis.INTERP_EXT || []).push({
  cond: {
    renting: v => finRenting() === v,
    fund_gte: v => (P.fund || 0) >= nominal(v),
    fund_lt: v => (P.fund || 0) < nominal(v),
    fin_kin: v => !!finKin() === v,
    lost_job_recent: v => (!!(P.fin && P.fin.lost) && P.day - P.fin.lost.day < 400 && !(P.job && !P.job.susp)) === v,
    debt_gt: v => loanTotal() > nominal(v),
    credit_lt: v => (P.credit ?? 60) < v,
    credit_gte: v => (P.credit ?? 60) >= v,
    gig_active: v => ((P.gig && (P.gig.yd || 0) + (P.gig.lyd || 0)) > 0) === v,
    freelancer: v => (!!(P.gig && P.gig.fl && P.gig.fl.done > 0)) === v,
    unregistered_income: v => (!!P.gig && !P.gig.voen && Object.entries(P.gig.lyr || {}).filter(([k]) => gigTaxed(k)).reduce((a, [, x]) => a + x, 0) > 3000) === v
  },
  act: {
    bill(o, ctx) { const amt = nominal(rnd(o[0], o[1]), "med"), r = finBill(amt); ctx.vars.bill = fmtMoney(amt); ctx.vars.bill_src = r.fromFund ? (r.fromMoney ? `${fmtMoney(r.fromFund)} təcili fonddan, qalanı hesabdan` : "hamısı təcili fonddan") : "hesabdan"; ctx.changes.push(["money", -r.fromMoney]); },
    fund_add(share, ctx) { const m = Math.max(0, Math.round(P.money * share)); if (!m) { ctx.vars.fund = fmtMoney(P.fund || 0); return; } P.money -= m; P.fund = (P.fund || 0) + m; ctx.vars.fund = fmtMoney(P.fund); ctx.changes.push(["money", -m]); log(`🛟 Təcili fonda ${fmtMoney(m)} ayırdı (cəmi ${fmtMoney(P.fund)}).`); },
    rent_up(k, ctx) { P.fin = P.fin || {}; P.fin.rentK = Math.round((P.fin.rentK || 1) * k * 100) / 100; ctx.vars.rent_k = Math.round((k - 1) * 100) + "%"; log(`🏠 Kirayə ${Math.round((k - 1) * 100)}% artdı.`); },
    rent_reset(o, ctx) { P.fin = P.fin || {}; P.fin.rentK = 0.9; const c = nominal(rnd(200, 500), "rent"); gigPay(-c); ctx.changes.push(["money", -c]); ctx.vars.amount = fmtMoney(c); log("🚚 Daha ucuz kirayəyə köçdü."); },
    loan_try(amt, ctx) { amt = nominal(amt); const o = takeCashLoan(amt); ctx.vars.loan_res = o.ok ? `Bank ${fmtMoney(amt)} kredit verdi: ildə ${fmtMoney(o.yearly)} ödəniş.` : `Bank rədd etdi: ${o.reasons[0]}.`; if (o.ok) ctx.changes.push(["money", amt]); },
    // lend to a relative: trust grows; whether it comes back is decided later (fin_qaytar)
    lend(o, ctx) { const p = finKin(); if (!p) return; const amt = Math.min(Math.max(0, Math.round(P.money)), nominal(rnd(o[0], o[1]))); if (amt <= 0) { ctx.vars.amount = "0 ₼"; return; } gigPay(-amt); ctx.changes.push(["money", -amt]); P.fin = P.fin || {}; P.fin.lent = { id: p.id, amt, day: P.day }; p.rel = clamp(p.rel + 8); if (typeof bondHit === "function") bondHit(p, { t: 6, s: 6, m: -5 }); (P.mem = P.mem || []).push({ tag: "borc_verdi", age: P.age, day: P.day, feel: 1, t: `${p.name} çətin günündə borc verdin` }); ctx.vars.amount = fmtMoney(amt); },
    refuse_kin(o) { const p = finKin(); if (!p) return; p.rel = clamp(p.rel - 8); if (typeof bondHit === "function") bondHit(p, { t: -6, m: 14 }); (P.mem = P.mem || []).push({ tag: "borc_vermedi", age: P.age, day: P.day, feel: -1, t: `${p.name} borc istədi, vermədin` }); },
    repay(o, ctx) { const L = P.fin && P.fin.lent; if (!L) return; const p = P.people.find(x => x.id === L.id); const b = p && typeof bondOf === "function" ? bondOf(p) : { s: 50 }; const back = p && p.alive && chance(0.45 + b.s / 250 + (p.job ? 0.15 : 0)); if (back) { gigPay(L.amt); ctx.changes.push(["money", L.amt]); if (typeof bondHit === "function") bondHit(p, { t: 8 }); ctx.vars.repay = `${p.name} borcu qaytardı: ${fmtMoney(L.amt)}. “Sən olmasaydın, bilmirəm nə edərdim.”`; } else { if (p && typeof bondHit === "function") bondHit(p, { t: -8, m: 10 }); ctx.vars.repay = p ? `${p.name} borcdan danışmır. Sən də soruşmursan. Amma hər bayram süfrəsində o pul ikinizin arasında oturur.` : "Borc qayıtmadı."; (P.missed = P.missed || []).push({ age: P.age, day: P.day, kind: "pul", t: `Qohuma verilən ${fmtMoney(L.amt)} qayıtmadı` }); } delete P.fin.lent; },
    unemp(o, ctx) { const L = P.fin && P.fin.lost; const m = Math.round(Math.max(nominal(300, "wage"), (L ? L.sal : nominal(500, "wage")) * 0.6) * 3); gigPay(m); ctx.changes.push(["money", m]); ctx.vars.amount = fmtMoney(m); },
    opp_gig(kind, ctx) { const o = gigOppAdd({ k: "gig", g: kind, src: "hadisə", who: "Tanış", exp: Cal.addMonths(P.day, 4), terms: { k: 1.1 }, t: `${GIGS[kind].t}: tanışın vasitəsilə yer var.` }); ctx.vars.opp = o ? GIGS[kind].t.toLowerCase() : "iş"; },
    credit(d) { P.credit = clamp((P.credit ?? 60) + d); },
    voen() { gst().voen = P.age; log("🧾 Fərdi sahibkar kimi qeydiyyatdan keçdi (VÖEN, sadələşdirilmiş vergi 2%)."); },
    item_buy(id, ctx) { const it = ITEMS.find(x => x.id === id); if (!it) return; gigPay(-it.price); ctx.changes.push(["money", -it.price], ...giveItem(it, "aldı")); }
  },
  text: {
    bill: () => "", bill_src: () => "", fund: () => fmtMoney(P.fund || 0), rent_k: () => "", loan_res: () => "", repay: () => "", opp: () => "",
    fin_kin: () => (finKin() || {}).name || "Qohumun", fin_kin_word: () => finKinWord(finKin()), fin_kin_dat: () => dat((finKin() || {}).name || "Qohum"),
    lent_amt: () => fmtMoney((P.fin && P.fin.lent && P.fin.lent.amt) || 0), lost_sal: () => fmtMoney((P.fin && P.fin.lost && P.fin.lost.sal) || 0),
    debt_total: () => fmtMoney(loanTotal())
  }
});

// ---------- the screen (index.html calls this from "Əlavə qazanc") ----------
function gigSheet() {
  const s = sheet("");
  const range = e => !e ? "" : e[1] <= 0 && e[0] <= 0 ? (e[0] < 0 ? `xərc ${fmtMoney(-e[0])}` : "hələ gəlir yoxdur") : `~${fmtMoney(Math.max(0, e[0]))}–${fmtMoney(e[1])}`;
  const draw = () => {
    const L = gigList(), open = L.filter(x => x.ok), shut = L.filter(x => !x.ok);
    const opps = (P.opps || []).filter(o => o.k !== "tovsiye" || !o.used);
    const g = gst(), pend = g.pend.reduce((a, x) => a + x.amt, 0);
    const row = x => `<button data-g="${x.id}">${x.G.icon} ${esc(x.G.t)} <span class="muted small">· ${x.G.link ? "Al-sat" : `${x.G.days} gün · ${range(x.est)}`}${(g.qn[x.id] || 0) ? " · bu rüb " + g.qn[x.id] + "-ci dəfə, sifariş azdır" : ""}</span><br><span class="muted small">${esc(x.G.d)}</span></button>`;
    s.el.innerHTML = `<div class="big">💼</div><p class="q">Əlavə qazanc</p>
      <p class="small muted" style="text-align:center;margin-top:-6px">Bu rüb ${P.days} boş gün${g.qd ? ` · əlavə işə ${g.qd} gün getdi` : ""}${pend ? ` · gözlənilən ödəniş ${fmtMoney(pend)}` : ""}<br>Rəqəmlər təxminidir: risk, komissiya və xərclər nəticəni dəyişir.</p>
      ${opps.length ? `<p class="sec-h">Təkliflər</p><div class="choices">${opps.map(o => `<button data-o="${o.id}">${o.k === "tovsiye" ? "📨" : o.k === "ortaq" ? "🤝" : GIGS[o.g] ? GIGS[o.g].icon : "✉️"} ${esc(o.t)} <span class="muted small">· ${Math.max(0, Math.round((o.exp - P.day) / 30))} ay qüvvədədir</span></button>`).join("")}</div>` : ""}
      ${Object.entries(GIG_GRP).map(([k, t]) => { const r = open.filter(x => x.G.grp === k); return r.length ? `<p class="sec-h">${t}</p><div class="choices">${r.map(row).join("")}</div>` : ""; }).join("")}
      ${shut.length ? `<p class="sec-h">Hələlik bağlıdır</p><div class="small muted">${shut.map(x => `<div>${x.G.icon} ${esc(x.G.t)} — ${esc(x.why[0])}</div>`).join("")}</div>` : ""}
      ${!g.voen && P.age >= 18 ? `<div class="choices" style="margin-top:10px"><button data-voen="1">🧾 Fərdi sahibkar kimi qeydiyyat (VÖEN): peşəkar gəlirdən 2% vergi, cərimə riski yoxdur</button></div>` : ""}
      <p class="small muted" style="margin-top:8px">Tam biznes üçün: Fəaliyyət → İş → “Öz biznesini qur”.</p>
      <button class="btn ghost close">Bağla</button>`;
    s.el.querySelector(".close").onclick = s.close;
    const show = r => {
      if (!r) return;
      if (r.fail === "link") { s.close(); return tradeSheet(); }
      if (r.fail) return toast(r.fail, 3000);
      typeof Sound !== "undefined" && Sound.play("action");
      s.el.innerHTML = `<div class="big">💼</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes || [])}</div>${r.later ? `<p class="small muted" style="text-align:center">Gözlənilən ödəniş: ${fmtMoney(r.later)} (sonrakı rüblərdə)</p>` : ""}<button class="btn close">Yaxşı</button>`;
      s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
    };
    s.el.querySelectorAll("[data-g]").forEach(b => b.onclick = () => show(gigDo(b.dataset.g)));
    s.el.querySelectorAll("[data-o]").forEach(b => b.onclick = () => show(oppTake(b.dataset.o)));
    const v = s.el.querySelector("[data-voen]"); if (v) v.onclick = () => { gst().voen = P.age; log("🧾 Fərdi sahibkar kimi qeydiyyatdan keçdi (VÖEN)."); save(); toast("Qeydiyyat tamamlandı: sadələşdirilmiş vergi 2%"); draw(); };
  };
  draw();
}
