// ---------- losing one's way: a slow slide that bad choices start and good ones can stop ----------
// P.fall 0..100. Laziness while able to work, living off parents, drink, gambling, crime, lies and broken
// promises push it up; work, discipline and asking for help bring it down. The higher it is, the more life
// takes back: health, happiness, money, work, friends, the family's trust. There is always a way back.
"use strict";
const FALL_STAGES = [
  { min: 75, id: "dib", t: "Dibə vurub", icon: "🕳️" },
  { min: 50, id: "enis", t: "Aşağı yuvarlanır", icon: "📉" },
  { min: 25, id: "surusme", t: "Yolunu azmağa başlayıb", icon: "🌫️" },
  { min: 0, id: "", t: "", icon: "" }
];
function fallStage(f = P.fall || 0) { return FALL_STAGES.find(s => f >= s.min); }
function fallAdd(d, why) {
  if (!d) return;
  const before = fallStage().id;
  P.fall = clamp(Math.round(((P.fall || 0) + d) * 10) / 10);
  P.fallPeak = Math.max(P.fallPeak || 0, P.fall);
  if (why && Math.abs(d) >= 3) (P.fallLog = P.fallLog || []).push({ age: P.age, d: Math.round(d), why });
  const after = fallStage();
  if (after.id !== before) {
    const down = FALL_STAGES.findIndex(s => s.id === after.id) < FALL_STAGES.findIndex(s => s.id === before);
    if (down) log(after.id === "surusme" ? "🌫️ Nəsə dəyişir: günlər bir-birinə qarışır, verilən sözlər tutulmur." : after.id === "enis" ? "📉 Həyat aşağı sürüşür. Yaxınlar artıq bunu açıq deyir." : "🕳️ Dib. Bundan aşağı yer qalmayıb.");
    else log(before === "dib" ? "🌱 Dibdən çıxmağa başladın." : !after.id ? "🌤️ Həyat yenidən öz yoluna düşdü." : "🌱 Vəziyyət yaxşılaşır.");
    (P.fallStages = P.fallStages || []).push({ age: P.age, id: after.id });
  }
}
// an adult who could work but does not (no study, army, prison, pension, maternity leave, own home duties with a working spouse)
function idleAdult() {
  if (P.age < 20 || P.age >= 60 || P.job || inPrison() || (P.army && !P.army.done) || ["uni", "magistr"].includes(P.edu.stage)) return false;
  if (typeof onPension === "function" && onPension()) return false;
  if (P.dekret && !P.dekret.back) return false;
  if (P.flags.evdar != null) return false;
  return true;
}
// called from the event interpreter after every choice: what the choice said about the person
function fallFromChoice(tr) {
  if (!tr) return;
  let neg = 0, pos = 0;
  for (const k of ["honesty", "discipline", "family"]) { const v = tr[k] || 0; if (v < 0) neg -= v; else pos += v; }
  if (neg) fallAdd(neg * 0.4, "seçim");
  if (pos) fallAdd(-pos * 0.25);
}
// once a year: habits keep pulling (or the climb back continues), and the slide has its price
function fallTick(msgs) {
  if (!P.alive) return;
  P.fall = P.fall || 0;
  let pull = 0;
  const why = [];
  if (idleAdult()) {
    P.idleYears = (P.idleYears || 0) + 1;
    if (P.idleYears >= 2) {
      pull += 4; why.push("işləmədən yaşamaq");
      const par = [person("ana"), person("ata")].filter(Boolean).sort((a, b) => b.rel - a.rel)[0], sp = person("həyat yoldaşı");
      const giver = par && par.rel >= 25 ? par : sp && sp.rel >= 35 ? sp : null;
      if (giver) { // living off the family
        const m = rnd(500, 1400); P.money += m; giver.rel = clamp(giver.rel - 4); if (typeof bondHit === "function") bondHit(giver, { t: -4, m: 5 });
        P.flags.tufeyli = P.flags.tufeyli ?? P.age;
        if (P.idleYears === 2 || chance(0.3)) msgs.push(`🛋️ Yenə ${giver.role === "həyat yoldaşı" ? "həyat yoldaşının" : giver.role === "ana" ? "ananın" : "atanın"} pulu ilə yaşayırsan (${fmtMoney(m)} bu il). Heç kim heç nə demir, amma baxışlar deyir.`);
      }
    }
  } else { if (P.job && !P.job.susp) pull -= 3; P.idleYears = 0; }
  // habits can also be dropped: a scare, a birth, simply getting tired of it
  if (P.flags.alkoqol != null && P.age - P.flags.alkoqol >= 2 && chance(P.fall < 50 ? 0.12 : 0.06)) { delete P.flags.alkoqol; msgs.push("🚫 İçkini atdın. Asan olmadı, amma səhərlər yenidən aydındır."); log("🚫 İçkini atdı."); }
  if (P.flags.qumar != null && P.age - P.flags.qumar >= 1 && chance(0.12)) { delete P.flags.qumar; msgs.push("📵 Mərc saytlarını sildin və bloku qoydun."); log("📵 Qumarı atdı."); }
  if (P.flags.alkoqol != null) { pull += 4; why.push("içki"); }
  if (P.flags.qumar != null) { pull += 5; why.push("qumar"); const loss = Math.min(Math.max(0, P.money) * 0.3, rnd(300, 2500)); if (loss > 0) { P.money -= Math.round(loss); msgs.push(`🎰 Mərc saytlarında bu il ${fmtMoney(Math.round(loss))} getdi.`); } }
  if (P.flags.siqaret != null && P.age > 30) pull += 0.5;
  if (P.legal && P.legal.record && P.legal.record.some(r => !r.expunged)) pull += 1.5;
  if (P.flags.pis_dost != null && P.age - P.flags.pis_dost < 6) { pull += 2; why.push("pis dostlar"); }
  const debt = (P.loans || []).reduce((x, l) => x + l.left, 0); if (debt > Math.max(6000, salaryMonthly() * 30)) { pull += 2; why.push("borc"); }
  if (P.tr.discipline < 30) pull += 2; else if (P.tr.discipline > 65) pull -= 2;
  if (P.flags.dirceli_s != null) { pull -= 8; if (P.fall < 10) { delete P.flags.dirceli_s; P.flags.dirceldi = P.age; } }
  if (pull <= 0 && P.fall > 0) pull -= 3; // time and a steady life heal
  fallAdd(pull, why.join(", "));
  // the price of the slide
  const st = fallStage().id;
  if (st) {
    apply({ happy: st === "dib" ? -6 : st === "enis" ? -4 : -2, health: st === "dib" ? -4 : st === "enis" ? -2 : 0 });
    for (const p of P.people.filter(x => x.alive && ["ana", "ata", "həyat yoldaşı", "uşaq", "qardaş", "bacı"].includes(x.role))) { p.rel = clamp(p.rel - (st === "dib" ? 4 : st === "enis" ? 2 : 1)); if (typeof bondHit === "function") bondHit(p, { t: st === "surusme" ? -1 : -3 }); }
    if (P.job && !P.job.susp) { P.job.perf = clamp((P.job.perf || 60) - (st === "dib" ? 15 : st === "enis" ? 8 : 3)); if (st !== "surusme" && P.job.id !== "biznes" && !["military", "politics"].includes(CAREERS[P.job.id].track) && chance(st === "dib" ? 0.4 : 0.15)) { endJob("işə laqeyd münasibət"); msgs.push("📭 İşdən çıxarıldın. Gecikmələr, səhvlər… rəhbər daha gözləmədi."); } }
    if (st !== "surusme") {
      const fr = P.people.find(x => x.alive && x.role === "dost" && x.rel < 40); if (fr && chance(0.4)) { fr.role = "keçmiş dost"; msgs.push(`🚪 ${fr.name} artıq zənglərinə cavab vermir.`); }
    }
    if (st === "dib" && !P.flags.dib_gordu) { P.flags.dib_gordu = P.age; }
  }
  P.fallYears = P.fallYears || {}; if (st) P.fallYears[st] = (P.fallYears[st] || 0) + 1;
}
// a few things one can choose to do (only offered to adults, never picked by the automatic test player)
const VICE_ACTIONS = [
  { id: "v_yat", t: "Heç nə etmə, bütün gün yat", icon: "🛋️", min: 18, if: () => !P.job, run: () => { fallAdd(3, "tənbəllik"); return { text: pick(["Günortaya qədər yatdın. Sonra telefon. Sonra yenə axşam oldu.", "Divan səni yaxşı tanıyır artıq. Gün heç nə olmadan keçdi."]), changes: apply({ happy: 1, fitness: -1 }) }; } },
  { id: "v_merc", t: "Onlayn mərc oyna", icon: "🎰", min: 18, cost: 100, run: () => {
    P.money -= 100; const n = (P.flags.mercSay = (P.flags.mercSay || 0) + 1); fallAdd(4, "mərc");
    if (n >= 3 && P.flags.qumar == null) P.flags.qumar = P.age;
    if (chance(0.25)) { const w = rnd(120, 450); P.money += w; return { text: `Udduq! +${w} ₼. Ürəyin döyünür: bəlkə bu, sənin yolundur? (Elə hamı belə düşünür.)`, changes: [["money", w - 100], ...apply({ happy: 5 })] }; }
    return { text: n >= 3 ? "Yenə uduzdun. Əlin özü-özünə “bir dəfə də” düyməsinə gedir. Bu artıq oyun deyil." : "Uduzdun. 100 ₼ bir anda getdi.", changes: [["money", -100], ...apply({ happy: -3 })] }; } },
  { id: "v_gece", t: "Gecə məclisi və içki", icon: "🍾", min: 18, cost: 80, run: () => {
    P.money -= 80; fallAdd(3, "içki"); const ch = [["money", -80], ...apply({ happy: rnd(4, 8), health: -2 })];
    if (P.flags.alkoqol == null && chance(0.15 + (P.flags.gece || 0) * 0.05)) { P.flags.alkoqol = P.age; return { text: "Səhərə qədər. Növbəti axşam da. Sonrakı da. Artıq içkisiz axşam boş görünür.", changes: ch }; }
    P.flags.gece = (P.flags.gece || 0) + 1; return { text: pick(["Musiqi, gülüş, sonra heç nə xatırlamırsan. Səhər başın partlayır.", "Gecə gözəl idi. Səhər telefonda 14 buraxılmış zəng: hamısı evdən."]), changes: ch }; } },
  { id: "v_yardim", t: "Kömək istə: psixoloq, ailə, dəstək qrupu", icon: "🤝", min: 16, if: () => (P.fall || 0) >= 25 && P.flags.dirceli_s == null, run: () => {
    P.flags.dirceli_s = P.age; delete P.flags.qumar; fallAdd(-10, "kömək istədi");
    for (const r of ["ana", "ata", "həyat yoldaşı"]) { const p = person(r); if (p) { p.rel = clamp(p.rel + 8); if (typeof bondHit === "function") bondHit(p, { t: 6, m: -10 }); } }
    return { text: "Ən çətini ilk cümlə idi: “Mənə kömək lazımdır.” Deyəndən sonra çiynindən bir dağ götürüldü. Yol uzundur, amma artıq yoldasan.", changes: apply({ happy: 6 }) }; } }
];
for (const v of VICE_ACTIONS) if (!ACTIONS.some(a => a.id === v.id)) ACTIONS.push(Object.assign({ special: "vice" }, v));
