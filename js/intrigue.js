/* Intrigue arcs (data/events/intrigue.json): mafia honour and betrayal, assassination plots (as a target, or drawn
   into one only at the level of a decision), a counter-terror career in a fictional security service, and deaths
   that weigh. Pure narrative: outcomes are names, choices and odds, never methods. Randomness only through R()/rnd/pick.
   This file adds a few event-language helpers and the life-book lines for these arcs. */
"use strict";

const INTR_PLACES = ["metroda", "konsert zalında", "mərkəzi bazarda"];
// the counter-terror operation: the path chosen earlier and the mole hunt change the odds, but nothing guarantees a good end
function txOdds(lead) {
  const F = P.flags, path = F.tx_tez != null ? "tez" : F.tx_gozle != null ? "gozle" : F.tx_kanal != null ? "kanal" : "inanmadi";
  let ok = { tez: 0.6, gozle: 0.5, kanal: 0.42, inanmadi: 0.3 }[path];
  if (F.tx_kostebek_tutuldu != null) ok += 0.15;
  if (F.tx_tek != null) ok -= 0.05;
  if (lead) ok += 0.05;
  return { path, ok: Math.min(0.75, ok), part: 0.22 };
}
function txOp(o, ctx) {
  const { path, ok, part } = txOdds(o && o.lead), roll = R(), yer = P.intrYer || "izdihamlı bir yerdə";
  if (o && o.lead && chance(0.06)) { die("terrorçuların həbsi zamanı həlak oldu"); ctx.vars.tx_result = "Qapını ilk sən açdın. Sonrasını yoldaşların danışdı: əməliyyat baş tutdu, amma sən evə qayıtmadın."; return; }
  if (roll < ok) {
    P.flags.tx_qarsi = P.age; P.flags.tx_medal = P.age; if (P.job) promote(true);
    ctx.changes.push(...apply({ happy: 10, fame: 2 }));
    log(`🎖️ Terror aktının qarşısı alındı (${yer}). Qapalı mərasimdə medal.`);
    ctx.vars.tx_result = path === "inanmadi" ? `Heç nə olmadı. Sonradan bilindi ki, qrup ${yer} gəlmişdi, amma son anda nəyisə dəyişib. Bəlkə də sizin hərəkətiniz onları qorxutmuşdu. Medalı alanda içində bir şey deyirdi: “Bu, şans idi.”` : `Qrup hadisədən iki gün əvvəl yaxalandı. Şəhər heç nə bilmədi: ${yer} insanlar gündəlik işlərində idi. Bu işin ən böyük mükafatı da budur: heç kim bilmir. Qapalı mərasimdə sinənə medal taxdılar.`;
  } else if (roll < ok + part) {
    P.flags.tx_qismen = P.age; crSched("tx_istintaq", 2, 6);
    ctx.changes.push(...apply({ happy: -8, perf: -10 }));
    log(`⚠️ Əməliyyat yarımçıq qaldı: ${yer} təşviş, yaralılar var.`);
    ctx.vars.tx_result = `Qrupun bir hissəsi tutuldu, biri qaçdı. ${cap(yer)} çaxnaşma düşdü, insanlar yaralandı, amma ölən olmadı. Səhər qəzetlər yazdı: “Xüsusi xidmətlər nə edirdi?” Sən bilirdin ki, edə biləcəyinin çoxunu etmişdin. Bu, heç kimə təsəlli deyildi.`;
  } else {
    P.flags.tx_facie = P.age; crSched("tx_istintaq", 2, 6); crSched("tx_travma", 12, 30);
    const id = P.npcFlags && P.npcFlags.tx_yoldas, p = id && P.people.find(x => x.id === id && x.alive);
    if (p && chance(0.6)) { P.npcFlags.tx_olen = p.id; p.alive = false; p.died = P.age; log(`🕯️ ${p.name} əməliyyat zamanı həlak oldu.`); crSched("tx_defn", 0, 1); }
    ctx.changes.push(...apply({ happy: -25, health: -5 }));
    log(`🕯️ Terror aktının qarşısını almaq olmadı (${yer}). Ölənlər var.`);
    ctx.vars.tx_result = `Gecikdiniz. Hücum ${yer} baş verdi. Rəqəmlər səhər xəbərlərində idi; sən isə hər rəqəmin arxasında bir ad, bir ana, bir yarımçıq qalmış çay stəkanı görürdün. Qərarların düzgün idi, ya yox — bunu illərlə özündən soruşacaqsan.`;
  }
}

(globalThis.INTERP_EXT = globalThis.INTERP_EXT || []).push({
  cond: {},
  act: {
    intr_yer() { P.intrYer = pick(INTR_PLACES); },
    // a sworn brother inside the gang: a real crew member, remembered by the story
    in_qardas_new() { if (!mobOn()) return; const p = crewAdd(); P.npcFlags.in_qardas = p.id; p.loyal = Math.max(p.loyal, 80); p.note = (p.note ? p.note + ", " : "") + "and içdiyin qardaş"; },
    // a story person dies; the funeral event then reads the name from npcFlags[as]
    intr_fallen(o) { P.npcFlags = P.npcFlags || {}; const id = P.npcFlags[o.flag], p = id && P.people.find(x => x.id === id && x.alive); if (!p) { delete P.npcFlags[o.as]; return; } p.alive = false; p.died = P.age; P.npcFlags[o.as] = p.id; log(`🕯️ ${p.name} dünyasını dəyişdi.`); },
    tx_op(o, ctx) { txOp(o, ctx); }
  },
  text: { intr_yer: () => P.intrYer || "izdihamlı bir yerdə", tx_result: () => "" }
});

// ---------- the life book (js/book.js): facts, prose, turning points ----------
function intrigueFacts(add) {
  const F = P.flags, nm = f => { const id = P.npcFlags && P.npcFlags[f], p = id && P.people.find(x => x.id === id); return p && p.name; };
  if (F.in_xeyanet != null) add(F.in_xeyanet, "intr_betray", { n: nm("in_qardas") });
  if (F.in_bagisladi != null) add(F.in_bagisladi, "intr_forgive", { n: nm("in_qardas") });
  if (F.in_qurban != null) add(F.in_qurban, "intr_sacrifice");
  if (F.si_sag != null) add(F.si_sag, "intr_survived");
  if (F.si_qan_oldu != null) add(F.si_qan_oldu, "intr_blood");
  if (F.tx_qarsi != null) add(F.tx_qarsi, "intr_prevented");
  if (F.tx_facie != null) add(F.tx_facie, "intr_tragedy");
  if (F.yas_yoldas != null) add(F.yas_yoldas, "intr_funeral");
}
if (typeof BEAT !== "undefined") {
  Object.assign(BEAT, {
    intr_betray: d => [`${Yasda(P.flags.in_xeyanet)} öyrəndi ki, xəyanət ən çox and içilən süfrədən gəlir. ${d.n || "Qardaş bildiyi adam"} onu satdı, o da qaydanı seçdi. O gündən sonra heç kimin əlini tam ürəkdən sıxmadı.`, `Qan qardaşı ${d.n || "bildiyi adam"} xəyanət edəndə ${P.name} bağışlamadı. Bu qərarın ağırlığını illərlə, səssizcə daşıdı.`],
    intr_forgive: d => [`${Yasda(P.flags.in_bagisladi)} ona xəyanət edən ${d.n || "yoldaşına"} getməyə imkan verdi. O dünyada bağışlamaq zəiflik sayılırdı; o isə bunu son insanlıq qırıntısı kimi saxladı.`],
    intr_sacrifice: () => [`${Yasda(P.flags.in_qurban)} başqasının yükünü öz çiyninə götürdü. “Söz verdim,” dedi, və o sözün qiyməti dəmir barmaqlıqların arxasında keçən illər oldu.`],
    intr_survived: () => [`${Yasda(P.flags.si_sag)} ölüm onun yanından keçdi. Sui-qəsddən sağ çıxdı, amma o gündən sonra hər restoranda qapıya üzü oturdu.`, `Onu öldürmək istədilər. Bacarmadılar. ${P.name} isə sonralar deyirdi: “O gün yox, bir başqa gün öldüm — qorxu ilə yaşamağa başladığım gün.”`],
    intr_blood: () => [`${Yasda(P.flags.si_qan_oldu)} qapalı bir otaqda bir “hə” dedi. Bu bir sözün ağırlığı ömrünün sonuna qədər çiynindən düşmədi.`],
    intr_prevented: () => [`${Yasda(P.flags.tx_qarsi)} şəhər bir faciədən xilas oldu və bunu heç kim bilmədi. Qapalı otaqda sinəsinə taxılan medal onun ən səssiz qələbəsi idi.`],
    intr_tragedy: () => [`${Yasda(P.flags.tx_facie)} hər şeyi doğru etməyə çalışdı, amma çatmadı. Ölənlərin adlarını əzbər bilirdi. Həyat ədalətli deyil — bunu o gün öyrəndi.`, `O il ${P.name} öyrəndi ki, düzgün qərar da yanlış nəticə verə bilər. Xəbərlərdəki rəqəmlər onun yuxularında adlarla qayıdırdı.`],
    intr_funeral: () => [`${Yasda(P.flags.yas_yoldas)} bir yoldaşını torpağa tapşırdı. Tabutun ağırlığını çiynində hiss edəndə anladı ki, bu yolun qiymətini təkcə o ödəmir.`]
  });
  Object.assign(TURN, { intr_betray: "Qardaş xəyanəti", intr_sacrifice: "Başqasının yükü", intr_survived: "Sui-qəsddən sağ çıxdı", intr_blood: "Qanlı razılıq", intr_prevented: "Faciənin qarşısı alındı", intr_tragedy: "Qarşısı alınmayan faciə" });
  Object.assign(GOOD, { intr_prevented: 2, intr_survived: 1, intr_forgive: 1 });
  Object.assign(BAD, { intr_betray: 2, intr_sacrifice: 2, intr_blood: 3, intr_tragedy: 2.5, intr_funeral: 1.5 });
}
