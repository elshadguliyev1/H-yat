/* Where you live matters: the capital, a big city or a district town differ in living costs, wages and the jobs on offer.
   Moving is the player's choice (Fəaliyyət → İmkanlar → "Başqa şəhərə köç") and has a price: the move itself, the job
   left behind, friends who stay. Local events use the "place" condition (paytaxt / şəhər / rayon or a city name).
   Numbers are game configuration (rough proportions, not statistics). */
"use strict";

const PLACES = {
  "Bakı":       { kind: "paytaxt", cost: 1.00, wage: 1.00, d: "Paytaxt: işlər çox, maaş yüksək, kirayə baha" },
  "Sumqayıt":   { kind: "şəhər",   cost: 0.82, wage: 0.86, d: "Bakıya yaxın sənaye şəhəri" },
  "Gəncə":      { kind: "şəhər",   cost: 0.76, wage: 0.82, d: "İkinci böyük şəhər, universitetlər" },
  "Mingəçevir": { kind: "şəhər",   cost: 0.70, wage: 0.78, d: "Su elektrik stansiyası, Kür sahili" },
  "Naxçıvan":   { kind: "şəhər",   cost: 0.74, wage: 0.80, d: "Muxtar respublikanın paytaxtı, hava limanı" },
  "Lənkəran":   { kind: "rayon",   cost: 0.62, wage: 0.70, d: "Çay plantasiyaları, sitrus bağları" },
  "Şəki":       { kind: "rayon",   cost: 0.63, wage: 0.70, d: "Turistlər, halva, Xan sarayı" },
  "Quba":       { kind: "rayon",   cost: 0.60, wage: 0.68, d: "Alma bağları, dağ havası" },
  "Şamaxı":     { kind: "rayon",   cost: 0.60, wage: 0.68, d: "Üzüm bağları, rəsədxana" },
  "Qəbələ":     { kind: "rayon",   cost: 0.64, wage: 0.70, d: "Turizm, dağ kurortları" },
  "İsmayıllı":  { kind: "rayon",   cost: 0.60, wage: 0.66, d: "Meşələr, şəlalələr, Lahıc misgərləri" },
  "Xaçmaz":     { kind: "rayon",   cost: 0.60, wage: 0.67, d: "Dəniz sahili, meşə, meyvə bağları" },
  "Lerik":      { kind: "rayon",   cost: 0.55, wage: 0.62, d: "Dağ kəndləri, uzunömürlülər diyarı" }
};
function place(c) { if (c === undefined && typeof worldPlace === "function") { const w = worldPlace(); if (w) return w; } c = c ?? P.city; return PLACES[c] || { kind: "rayon", cost: 0.62, wage: 0.70, d: "" }; }
// how easy it is to find a given job here (1 = as in the capital; 0 = not here at all)
const JOB_PLACE = {
  proqramci: { "şəhər": 0.7, rayon: 0.4 }, aktyor: { "şəhər": 0.5, rayon: 0.25 }, mugenni: { "şəhər": 0.7, rayon: 0.5 },
  alim: { "şəhər": 0.6, rayon: 0.3 }, ofis: { "şəhər": 0.8, rayon: 0.6 }, kuryer: { "şəhər": 0.8, rayon: 0.4 },
  pilot: { "şəhər": 0.6, rayon: 0 }, herbi_pilot: { rayon: 0 }, futbolcu: { rayon: 0.6 }
};
function jobPlaceFactor(id) { const k = place().kind; if (k === "xarici") return worldJobFactor(id); return k === "paytaxt" ? 1 : (JOB_PLACE[id] || {})[k] ?? 1; };
// state salaries (army, police, rescue, politics) are the same everywhere; everyone else earns the local rate
function wageFactor(id) { return ["military", "law", "rescue", "politics"].includes((CAREERS[id] || {}).track) || id === "biznes" ? 1 : place().wage; }
// living costs that depend on the town (rent, food, utilities, transport, paying in at home)
const LOCAL_COSTS = ["Kirayə", "Kirayə (ucuz otaq)", "Ərzaq və məişət", "Kommunal", "Nəqliyyat", "Ailə büdcəsinə pay"];
function localCosts(exp) { const f = place().cost; for (const k of LOCAL_COSTS) if (exp[k]) exp[k] = Math.round(exp[k] * f); }

function canMove() { return P.age >= 18 && !P.abroad && !inPrison() && !(P.army && !P.army.done) && !isPres(); }
// the move: the family moves too; the job stays behind unless it is the player's own business or a state post
function moveTo(city) {
  if (!PLACES[city] || city === P.city) return null;
  const from = P.city, cost = Math.round(1500 * place(city).cost + (person("həyat yoldaşı") ? 800 : 0) + people("uşaq").filter(k => k.age < 18).length * 300);
  const ch = [["money", -cost]]; P.money -= cost;
  let jobNote = "";
  if (P.job && !P.job.susp && !["biznes"].includes(P.job.id) && !["military", "politics"].includes(CAREERS[P.job.id].track)) {
    const t = jobTitle(); endJob("başqa şəhərə köçdü"); jobNote = ` ${t} işindən çıxmalı oldun: yeni yerdə iş axtaracaqsan.`;
  }
  for (const p of P.people.filter(x => x.alive && ["dost", "sevgili", "ana", "ata", "nənə", "baba", "qardaş", "bacı"].includes(x.role))) p.rel = clamp(p.rel - (p.role === "dost" ? 12 : p.role === "sevgili" ? 15 : 5));
  P.city = city; P.moves = (P.moves || []).concat([{ age: P.age, from, to: city }]);
  ch.push(...apply({ happy: place(city).kind === "paytaxt" ? 4 : 2 }));
  log(`🚚 ${from} → ${city}: yeni şəhər, yeni həyat.`);
  const kidsNote = people("uşaq").some(k => k.age >= 6 && k.age < 18) ? " Uşaqlar yeni məktəbə keçdi." : "";
  return { text: `Əşyalar yığıldı, ${dat(city)} köçdünüz. ${place(city).d}.${jobNote}${kidsNote} Köhnə dostlar uzaqda qaldı.`, changes: ch };
}
