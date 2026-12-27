/* The wide world: emigration to other countries, and a few more towns at home.
   Fəaliyyət → İmkanlar → "Xaricə köç": a country, a city, a visa (easy for neighbours, hard for the West),
   the move itself. Abroad wages and prices are higher, the local language decides which jobs you get and
   how much you earn, homesickness grows while the parents grow old, citizenship comes after some years,
   and "Vətənə qayıt" brings you home (with its own reverse culture shock).
   Story events use the conditions abroad / country / wcity / emig_years_gte / emig_back and the text
   variables {wcity} {wcountry} {wcountry_loc} {wcountry_dat} {wlang} {wlocal} {home}.
   Numbers are game configuration (rough proportions against Baku), not statistics. */
"use strict";

const LANG_T = { türk: "türk dili", rus: "rus dili", ingilis: "ingilis dili", alman: "alman dili", fransız: "fransız dili", gürcü: "gürcü dili", yapon: "yapon dili" };
const WORLD = {
  "Türkiyə": { flag: "🇹🇷", lang: "türk", loc: "Türkiyədə", dat: "Türkiyəyə", visa: 0.05, cit: 5, move: 1200,
    names: { k: ["Mehmet", "Emre", "Burak", "Kerem", "Onur"], q: ["Elif", "Zeynep", "Merve", "Selin", "Büşra"] },
    cities: { "İstanbul": { wage: 1.45, cost: 1.40, d: "On beş milyonluq şəhər, Boğazın iki sahili", sights: ["Kadıköydən Beşiktaşa vapura mindin, qağayılara simit atdın.", "Sultanəhməddə saatlarla gəzdin, Ayasofyanın günbəzinə baxıb susdun.", "Balatın rəngli küçələrində itdin, bir qəhvəxanada türk qəhvəsi içdin."] },
      "Ankara": { wage: 1.30, cost: 1.15, d: "Paytaxt: nazirliklər, universitetlər, sakit küçələr", sights: ["Anıtkabirin geniş meydanında külək əsirdi, uzun-uzun dayandın.", "Qalanın yanındakı köhnə məhəllədə bal və bal mumu satan qocadan söhbət eşitdin."] },
      "İzmir": { wage: 1.30, cost: 1.20, d: "Ege dənizi, isti axşamlar, boyoz və gevrek", sights: ["Kordonda gün batana qədər oturdun, dəniz sakit idi.", "Kemeraltı bazarında boyoz aldın, çay içdin, satıcı sənə 'qardaş' dedi."] } } },
  "Gürcüstan": { flag: "🇬🇪", lang: "gürcü", loc: "Gürcüstanda", dat: "Gürcüstana", visa: 0.03, cit: 7, move: 700,
    names: { k: ["Giorgi", "Levan", "Nika", "Davit", "Irakli"], q: ["Nino", "Tamar", "Mariam", "Ana", "Eka"] },
    cities: { "Tbilisi": { wage: 1.10, cost: 1.00, d: "Köhnə hamamlar, Kür üstündə eyvanlı evlər", sights: ["Abanotubanidə kükürd hamamına girdin, azərbaycanlı hamamçı səni yerlisi kimi qarşıladı.", "Narikala qalasına qalxdın, aşağıda şəhər qırmızı damlarla uzanırdı."] },
      "Batumi": { wage: 1.00, cost: 0.95, d: "Qara dəniz, yağışlı yay, işıqlı bulvar", sights: ["Bulvarda Əli və Ninonun hərəkətli heykəli gecə yanaşıb ayrılırdı. Uzun baxdın.", "Yağış altında dəniz kənarında gəzdin, çəkmələrin isləndi, ürəyin yox."] } } },
  "Rusiya": { flag: "🇷🇺", lang: "rus", loc: "Rusiyada", dat: "Rusiyaya", visa: 0.08, cit: 8, move: 1500,
    names: { k: ["Dmitri", "Sergey", "Aleksey", "İvan", "Maksim"], q: ["Olqa", "Natalya", "Anna", "Yekaterina", "Darya"] },
    cities: { "Moskva": { wage: 1.90, cost: 1.80, d: "Nəhəng şəhər, sərt qış, böyük pullar və böyük yorğunluq", sights: ["Metronun mərmər stansiyalarına baxa-baxa üç xətt dəyişdin.", "Qızıl meydanda qar yağırdı, turistlər şəkil çəkirdi, sən isə evə zəng edirdin."] },
      "Sankt-Peterburq": { wage: 1.60, cost: 1.50, d: "Kanallar, ağ gecələr, Ermitaj", sights: ["Ağ gecədə körpülərin açılmasını gözlədin, saat ikidə də hava işıq idi.", "Ermitajda bir rəsmin qarşısında yarım saat dayandın."] } } },
  "BƏƏ": { flag: "🇦🇪", lang: "ingilis", loc: "BƏƏ-də", dat: "BƏƏ-yə", visa: 0.35, cit: 99, move: 2500,
    names: { k: ["Əhməd", "Raşid", "Sultan", "Rajesh", "Omar"], q: ["Fatimə", "Mariam", "Priya", "Layla", "Noor"] },
    cities: { "Dubay": { wage: 3.00, cost: 2.90, d: "Səhrada gökdələnlər, 45 dərəcə yay, vergisiz maaş", sights: ["Bürc Xəlifənin 124-cü mərtəbəsindən səhraya baxdın: şəhər qum dənizinə tikilmiş kimidir.", "Köhnə Dubayda abra qayığı ilə körfəzi keçdin, ədviyyat bazarı burnunu yandırdı."] } } },
  "Almaniya": { flag: "🇩🇪", lang: "alman", loc: "Almaniyada", dat: "Almaniyaya", visa: 0.60, cit: 8, move: 3000,
    names: { k: ["Lukas", "Jonas", "Felix", "Tobias", "Klaus"], q: ["Anna", "Lena", "Sophie", "Katrin", "Julia"] },
    cities: { "Berlin": { wage: 2.80, cost: 2.60, d: "Divarın qalıqları, velosipedlər, hər dildə danışan küçələr", sights: ["Divarın qalan hissəsindəki rəsmlərin yanından keçdin, birinin qarşısında dayandın.", "Bazar günü şəhər susurdu: mağazalar bağlı, parklar dolu idi."] },
      "Münhen": { wage: 3.20, cost: 3.10, d: "Mühəndislər şəhəri, Alp dağları yaxında, kirayə çox baha", sights: ["İngilis bağında çayda sörf edənlərə baxdın, qış idi.", "Marienplatzda saat qülləsinin fiqurları fırlandı, turistlər alqışladı, sən də."] } } },
  "Böyük Britaniya": { flag: "🇬🇧", lang: "ingilis", loc: "Böyük Britaniyada", dat: "Böyük Britaniyaya", visa: 0.65, cit: 6, move: 3500,
    names: { k: ["Oliver", "Harry", "Jack", "George", "Tom"], q: ["Emily", "Charlotte", "Olivia", "Sophie", "Grace"] },
    cities: { "London": { wage: 3.40, cost: 3.50, d: "Yağış, qırmızı avtobuslar, dünyanın ən baha kirayələrindən biri", sights: ["Temza kənarında gəzdin, yağış üç dəfə başladı, üç dəfə kəsdi.", "Britaniya Muzeyində bir zalda hər şeyin yazısı oxunurdu, səninki kimi bir xalça da vardı."] } } },
  "Fransa": { flag: "🇫🇷", lang: "fransız", loc: "Fransada", dat: "Fransaya", visa: 0.60, cit: 5, move: 3000,
    names: { k: ["Pierre", "Lucas", "Hugo", "Antoine", "Jean"], q: ["Camille", "Léa", "Chloé", "Manon", "Claire"] },
    cities: { "Paris": { wage: 3.00, cost: 3.00, d: "Sena sahili, kafelər, tətillər və çörək növbəsi", sights: ["Monmartrda bir rəssam sənin portretini on beş dəqiqəyə çəkdi. Bir az oxşayırdı.", "Səhər bulka növbəsində dayandın, satıcı fransızcanı düzəltdi və gülümsədi."] } } },
  "ABŞ": { flag: "🇺🇸", lang: "ingilis", loc: "ABŞ-da", dat: "ABŞ-a", visa: 0.75, cit: 5, move: 5000,
    names: { k: ["Mike", "John", "David", "Chris", "Ryan"], q: ["Jessica", "Ashley", "Sarah", "Emma", "Megan"] },
    cities: { "Nyu-York": { wage: 4.00, cost: 4.10, d: "Heç yatmayan şəhər: metro, gökdələnlər, hər küncdə başqa ölkə", sights: ["Bruklin körpüsündən Manhettenə piyada keçdin, külək papağını apardı.", "Mərkəzi parkda skamyada oturub sincablara fındıq atdın."] },
      "Hyuston": { wage: 3.40, cost: 2.90, d: "Neft və qaz paytaxtı, bir çox azərbaycanlı mühəndis burada işləyir", sights: ["NASA mərkəzində raketin altında dayandın, özünü balaca hiss etdin.", "Texas barbekyusu yedin, porsiya üç adamlıq idi."] } } },
  "Kanada": { flag: "🇨🇦", lang: "ingilis", loc: "Kanadada", dat: "Kanadaya", visa: 0.55, cit: 4, move: 4500,
    names: { k: ["Liam", "Noah", "Ethan", "Logan", "Owen"], q: ["Chloe", "Ava", "Hannah", "Maya", "Abigail"] },
    cities: { "Toronto": { wage: 3.20, cost: 3.10, d: "Mühacirlər ölkəsi: hər iki nəfərdən biri başqa yerdə doğulub", sights: ["Ontario gölü dəniz kimi görünürdü, buz parçaları sahilə vururdu.", "Kensington bazarında bir gündə beş ölkənin yeməyini daddın."] } } },
  "Yaponiya": { flag: "🇯🇵", lang: "yapon", loc: "Yaponiyada", dat: "Yaponiyaya", visa: 0.55, cit: 10, move: 4000,
    names: { k: ["Kenji", "Haruto", "Takeshi", "Yuto", "Sota"], q: ["Yuki", "Sakura", "Aiko", "Hana", "Mei"] },
    cities: { "Tokio": { wage: 3.00, cost: 3.00, d: "Saniyəsi saniyəsinə gələn qatarlar, sakura, uzun iş saatları", sights: ["Şibuyada piyada keçidində min nəfər eyni anda yola çıxdı, heç kim kiməsə dəymədi.", "Kiçik bir məbəddə arzunu taxta lövhəyə yazıb asdın."] } } }
};
// new towns at home (Şuşa opens for living from 2023, the year families began returning)
Object.assign(PLACES, {
  "Şirvan":   { kind: "şəhər", cost: 0.66, wage: 0.74, d: "Neft mədənləri, Kür kənarı, isti yay" },
  "Zaqatala": { kind: "rayon", cost: 0.58, wage: 0.66, d: "Fındıq bağları, köhnə qala, dağ çayları" },
  "Qax":      { kind: "rayon", cost: 0.57, wage: 0.64, d: "İlisu kəndi, şəlalələr, sakit dağ həyatı" },
  "Qusar":    { kind: "rayon", cost: 0.60, wage: 0.67, d: "Şahdağın ətəyi, qış kurortu, ləzgi kəndləri" },
  "Astara":   { kind: "rayon", cost: 0.58, wage: 0.66, d: "Sərhəd şəhəri, çay bağları, subtropik meşələr" },
  "Tovuz":    { kind: "rayon", cost: 0.57, wage: 0.65, d: "Aşıq sənətinin yurdu, üzüm bağları" },
  "Gədəbəy":  { kind: "rayon", cost: 0.55, wage: 0.64, d: "Dağ meşələri, qızıl mədəni, sərin yay" },
  "Şuşa":     { kind: "şəhər", cost: 0.72, wage: 0.80, d: "Qarabağın tacı: Cıdır düzü, xarıbülbül, yenidən qurulan şəhər", from: 2023 }
});
for (const c of ["Şirvan", "Zaqatala", "Qax", "Qusar", "Astara", "Tovuz", "Gədəbəy"]) if (!CITIES.includes(c)) CITIES.push(c);
if (typeof CITY_SC !== "undefined") Object.assign(CITY_SC, {
  "Şirvan": { river: 1, mtn: 0, lm: "industry" }, "Zaqatala": { mtn: 3, forest: 1, lm: "orchard" }, "Qax": { mtn: 3, forest: 1, lm: "falls" },
  "Qusar": { mtn: 3, lm: "cable" }, "Astara": { sea: 1, mtn: 1, forest: 1, lm: "tea" }, "Tovuz": { mtn: 2, lm: "vine" },
  "Gədəbəy": { mtn: 3, forest: 1, lm: "village" }, "Şuşa": { mtn: 3, forest: 1, lm: "palace" }
});
const yearNow = () => Cal.toYMD(P.day).y;
globalThis.WORLD = WORLD;
const placeOpen = c => !PLACES[c] || !PLACES[c].from || yearNow() >= PLACES[c].from;

// ---------- state ----------
function emigOn() { return !!(P.abroad && P.abroad.emig && WORLD[P.abroad.country]); }
const wHere = () => emigOn() ? WORLD[P.abroad.country] : null;
function langs() {
  if (!P.langs) { const s = P.st.smarts, uni = ["bitdi"].includes(P.edu && P.edu.stage) && P.edu.uni ? 15 : 0;
    P.langs = { türk: Math.min(85, 55 + Math.round(s / 4)), rus: Math.min(70, 12 + Math.round(s / 5) + (P.born < 1995 ? 15 : 0)), ingilis: Math.min(70, 5 + Math.round(s / 4) + uni), alman: 0, fransız: 0, gürcü: 0, yapon: 0 }; }
  return P.langs;
}
const langOf = c => langs()[WORLD[c].lang] || 0;
function langHere() { return emigOn() ? langOf(P.abroad.country) : 100; }
function langAdd(n, k) { const L = langs(); k = k || (wHere() || {}).lang; if (!k) return; const v = L[k] || 0; L[k] = clamp(v + (n > 0 ? Math.max(1, Math.round(n * (1 - v / 130))) : n)); } // the better you speak, the slower it grows
const emig = () => (P.emig = P.emig || { hist: [], home: 0, countries: [] });

// abroad, the town data come from the foreign city; the language decides how much of the local wage you get
function worldPlace() {
  if (!emigOn()) return null;
  const c = WORLD[P.abroad.country].cities[P.abroad.city]; if (!c) return null;
  const L = langHere();
  return { kind: "xarici", cost: c.cost, wage: +(c.wage * (0.65 + 0.35 * Math.min(1, L / 80))).toFixed(3), d: c.d };
}
function worldJobFactor(id, raw) {
  if (!raw && P.abroad && P.abroad.permit && P.day < P.abroad.permit && id !== "biznes") return 0; // waiting for the residence/work permit
  const tr = (CAREERS[id] || {}).track;
  if (["military", "law", "rescue", "politics", "detective"].includes(tr)) return 0; // a foreign state does not hire you
  const L = langHere(); let f = Math.min(1, 0.2 + L / 110);
  if (["medicine", "education", "media"].includes(tr)) f *= L >= 60 ? 0.6 : 0.15; // diploma recognition, the language of the trade
  if (["it", "engineering", "science"].includes(tr)) f = Math.min(1, f + 0.25); // skills that travel
  return f;
}

// ---------- money abroad (data/abroad.json) ----------
// P.money stays in ₼ (game ₼ = 2025 prices). Abroad you earn and pay in the local currency: wages and costs come from
// the city data (net, local, 2025), are turned into ₼ at the year's rate and shown as "1 700 € (≈ 3 270 ₼)".
// The rate is a real exchange rate: nominal fx × local CPI ÷ Azerbaijan's CPI (so a falling lira really makes the
// courier in Istanbul poorer in ₼), damped and clamped so a 2000 or 2080 life stays playable; after 2025 it drifts.
// Shocks (crashes, strong years, the 2015 manat devaluation) multiply it. Without the data file the old multipliers stay.
let ABROAD = null;
function loadAbroad(d) {
  ABROAD = d || null; if (!ABROAD) return;
  for (const [c, a] of Object.entries(ABROAD.countries)) if (WORLD[c]) WORLD[c].cit = a.nat || 99; // naturalisation years from data
}
globalThis.loadAbroad = loadAbroad;
const abC = c => ABROAD && ABROAD.countries[c || (P.abroad || {}).country] || null;
const abCity = (c, ci) => { const a = abC(c); return a && a.cities[ci] || null; };
function tableAt(t, y) { // log-linear between the table's years, flat before the first
  const ks = Object.keys(t).map(Number).sort((a, b) => a - b);
  if (y <= ks[0]) return t[ks[0]]; if (y >= ks[ks.length - 1]) return t[ks[ks.length - 1]];
  for (let i = 1; i < ks.length; i++) if (y <= ks[i]) { const a = ks[i - 1], b = ks[i], f = (y - a) / (b - a); return Math.exp(Math.log(t[a]) * (1 - f) + Math.log(t[b]) * f); }
}
// ₼ (game) per 1 unit of local money in year y, before player-specific shocks
function fxRate(country, y) {
  const a = abC(country); if (!a) return 1; y = y ?? yearNow();
  const base = a.fx["2025"]; let q;
  if (y <= 2025) q = tableAt(a.fx, y) * tableAt(a.cpi, y) / (base * tableAt(ABROAD.az_cpi, y));
  else q = Math.pow((1 + a.fx_drift / 100) * (1 + a.inflation / 100) / (1 + ABROAD.az_inflation / 100), y - 2025);
  const sh = ((ABROAD.shocks || {})["*"] || {})[y] || 1, shc = ((ABROAD.shocks || {})[country] || {})[y] || 1;
  return base * Math.max(0.7, Math.min(1.45, Math.pow(q, 0.6))) * sh * shc;
}
globalThis.fxRate = fxRate;
const fxNow = c => fxRate(c) * (emigOn() && (!c || c === P.abroad.country) ? (P.abroad.shock || 1) : 1);
const toAzn = (local, c) => local * fxNow(c);
const toLocal = (azn, c) => azn / fxNow(c);
const groupNum = v => Math.round(v).toLocaleString("az").replace(/,/g, " ");
// what the price tag says in that year's money (local CPI back to 2000, inflation after 2025)
function fmtLocal(azn, c) {
  const a = abC(c); if (!a) return fmtMoney(azn);
  const y = yearNow(), nom = y <= 2025 ? tableAt(a.cpi, y) : Math.pow(1 + a.inflation / 100, Math.min(65, y - 2025));
  const v = toLocal(azn, c) * nom;
  return `${v < 0 ? "−" : ""}${groupNum(Math.abs(v))} ${a.sym} (≈ ${fmtMoney(azn)})`;
}
globalThis.fmtLocal = fmtLocal;
const LOW_TRACKS = ["plain", "unstable"];
const lowJob = id => !id || LOW_TRACKS.includes((CAREERS[id] || {}).track) || (CAREERS[id] || {}).plain;
// monthly ₼ for a job paying s at home: low-skill jobs follow the migrant wage, the rest the city average once
// the diploma is recognised (grows with years and language)
function abroadWage(s, id, country, city) {
  const c = abCity(country, city); if (!c) return null;
  const here = emigOn() && P.abroad.country === country, L = here ? langHere() : langOf(country), yrs = here ? ((P.emig || {}).cur || {}).years || 0 : 0, B = ABROAD.baku;
  if (lowJob(id)) return toAzn(c.low, country) * Math.pow(Math.max(0.3, s / B.low), 0.4) * (0.85 + 0.15 * Math.min(1, L / 40));
  const recog = P.edu && P.edu.uni ? Math.min(1.1, 0.55 + 0.08 * yrs + L / 250) : Math.min(0.9, 0.5 + 0.06 * yrs + L / 300);
  return toAzn(c.avg, country) * Math.pow(Math.max(0.3, s / B.avg), 0.6) * recog;
}
globalThis.abroadWage = abroadWage;
// a month of living (local money): a bed in a shared flat for migrant jobs, a flat of your own for the rest
function abroadBasket(country, city, pro, fam) {
  const c = abCity(country, city); if (!c) return null;
  const own = pro || fam, room = own ? c.rent : Math.min(0.5 * c.rent, 0.25 * c.low), food = pro ? c.food : Math.min(c.food, 0.24 * c.low);
  return { rent: Math.round(room), food: Math.round(food * (fam ? 1.6 : 1)), util: Math.round(own ? c.rent * 0.12 : Math.min(0.04 * c.rent, 0.03 * c.low)), transport: c.transport, misc: Math.round(pro ? c.avg * 0.08 : c.low * 0.06) };
}
globalThis.abroadBasket = abroadBasket;
const basketSum = b => b.rent + b.food + b.util + b.transport + b.misc;
// salaries abroad: the job's home pay → the city's wage (wrap; state jobs never run abroad)
if (typeof salaryMonthly === "function") { const _sal = salaryMonthly; salaryMonthly = function () {
  const r = _sal(); if (!r || !emigOn() || !ABROAD || !P.job || P.job.id === "biznes" || (P.team && P.team.contract)) return r;
  const w = abroadWage((typeof real2025 === "function" ? real2025(r, "wage") : r) / (place().wage || 1), P.job.id, P.abroad.country, P.abroad.city); return w == null ? r : Math.round(w * (P.age < 18 ? 0.5 : 1));
}; }
// living costs abroad replace the home lines (rent, food, utilities, transport, family share) with the city's
if (typeof localCosts === "function") { const _lc = localCosts; localCosts = function (exp) {
  if (!emigOn() || !ABROAD || !abCity(P.abroad.country, P.abroad.city)) return _lc(exp);
  for (const k of LOCAL_COSTS) delete exp[k];
  const co = P.abroad.country, fam = !!person("həyat yoldaşı"), pro = !!P.job && !P.job.susp && !lowJob(P.job.id) && salaryMonthly() > toAzn(abCity(co, P.abroad.city).low, co) * 1.3;
  const b = abroadBasket(co, P.abroad.city, pro, fam), y = v => Math.round(toAzn(v, co) * 12);
  exp[pro || fam ? "Kirayə" : "Kirayə (ucuz otaq)"] = y(b.rent); exp["Ərzaq və məişət"] = y(b.food); exp["Kommunal"] = y(b.util);
  exp["Nəqliyyat"] = y(b.transport); exp["Telefon, sığorta, xırda xərclər"] = y(b.misc);
  if (!(P.emig && P.emig.cit === co)) exp["Yaşayış icazəsi, rüsumlar"] = Math.round(toAzn(abC(co).permit_yearly, co)); // yearly
  if (exp["Geyim və əyləncə"]) exp["Geyim və əyləncə"] = Math.round(exp["Geyim və əyləncə"] * 0.4); // the migrant saves to send home
  if (exp["Uşaqlar (geyim, məktəb, dərnək)"]) exp["Uşaqlar (geyim, məktəb, dərnək)"] = Math.round(exp["Uşaqlar (geyim, məktəb, dərnək)"] * Math.max(1, toAzn(b.food, co) / 350));
}; }
// sending money home: the service decides the commission; a friend carrying cash is free but not always safe
let lastSend = null;
function sendHome() {
  const co = P.abroad.country, a = abC(co), y = yearNow(), ru = co === "Rusiya" && y >= 2022;
  const amt = Math.max(100, Math.min(Math.round(P.money * 0.3), Math.round(Math.max(salaryMonthly(), 600) * 0.5)));
  const S = [["bank köçürməsi", 0.03, 15], ["pul köçürmə xidməti", ru ? 0.04 : 0.015, 3], ...(y >= 2012 && !ru ? [["kartdan karta tətbiqlə", 0.01, 0]] : []), ["tanış vasitəsilə nağd", 0, 0]];
  const [name, pct, fix] = pick(S), fee = Math.round(amt * pct + fix * (a ? fxNow(co) / a.fx["2025"] : 1));
  const lost = name.startsWith("tanış") && chance(0.08);
  P.money -= amt + fee;
  const who = P.people.find(p => p.alive && ["ana", "ata"].includes(p.role)) || P.people.find(p => p.alive && ["həyat yoldaşı", "qardaş", "bacı", "nənə", "baba"].includes(p.role));
  if (who && !lost) { who.rel = clamp(who.rel + 5); if (typeof who.money === "number") who.money += amt; }
  const E = emig(); E.sent = (E.sent || 0) + (lost ? 0 : amt); E.home = clamp(E.home - 3);
  lastSend = { amt, fee, name, lost, who: who ? who.name : "ailə" };
  return lost ? { happy: -4 } : { happy: rnd(2, 4) };
}
function sendText() {
  const s = lastSend; if (!s) return "Evə pul göndərdin.";
  if (s.lost) return `${fmtLocal(s.amt)} bir tanışla evə yolladın. Tanış “yolda itdi” dedi, telefonunu da söndürdü. Pul getdi.`;
  return `${s.who} üçün ${fmtLocal(s.amt)} göndərdin (${s.name}). Komissiya: ${s.fee ? fmtLocal(s.fee) : "yoxdur"}. Axşam səsli mesaj gəldi: “Çatdı, bala. Özünü də unutma.”`;
}

// ---------- leaving ----------
function canEmigrate() { return P.age >= 18 && !inPrison() && !(P.army && !P.army.done) && !(typeof isPres === "function" && isPres()) && !(P.abroad && !P.abroad.emig) && !(typeof teamOn === "function" && P.team && teamOn()); }
function visaChance(country) {
  const W = WORLD[country]; if (!W) return 0;
  if (country === "ABŞ" && P.flags.grin_kart != null) return 1;
  if (emig().cit && emig().cit === country) return 1;
  let b = (P.st.smarts - 50) / 200 + (P.edu && P.edu.uni ? 0.12 : 0) + (P.edu && P.edu.master ? 0.08 : 0) + (P.money >= 20000 ? 0.1 : 0) + langOf(country) / 400;
  if (P.job && ["it", "engineering", "science", "medicine"].includes((CAREERS[P.job.id] || {}).track)) b += 0.2;
  if (typeof hasRecord === "function" && hasRecord()) b -= 0.3;
  return Math.max(0.05, Math.min(0.97, 1 - W.visa * (1 - Math.max(0, Math.min(0.9, b)))));
}
function emigCost(country, city) {
  const W = WORLD[country], c = W.cities[city];
  const ab = abCity(country, city), fees = ab ? (abC(country).visa_fee + ab.rent * 2) * fxRate(country) : 0; // visa/permit fee + deposit and first month
  return Math.round(W.move * Math.sqrt(c.cost) + fees + (person("həyat yoldaşı") ? W.move * 0.5 : 0) + people("uşaq").filter(k => k.alive && k.age < 18).length * W.move * 0.25);
}
function emigrate(country, city, free) {
  const W = WORLD[country]; if (!W || !W.cities[city]) return { text: "Belə yer yoxdur.", changes: [], ok: false };
  const ch = [];
  if (!free && R() > visaChance(country)) {
    const fee = Math.round(60 + W.move * 0.06); P.money -= fee; ch.push(["money", -fee], ...apply({ happy: -4 }));
    log(`🛂 ${W.flag} ${country} vizası rədd edildi.`);
    return { ok: false, changes: ch, text: `Konsulluqda iki saat növbə, sonra qısa bir məktub: “Müraciətiniz təmin edilmədi.” ${fmtMoney(fee)} rüsum geri qaytarılmır. Daha yaxşı sənədlər, dil və ya iş təklifi ilə yenidən yoxlaya bilərsən.` };
  }
  const cost = free ? Math.round(emigCost(country, city) / 3) : emigCost(country, city); P.money -= cost; ch.push(["money", -cost]);
  const E = emig(), wasAbroad = emigOn();
  if (wasAbroad) E.hist.push({ country: P.abroad.country, city: P.abroad.city, from: P.abroad.since, to: P.age });
  let jobNote = "";
  if (P.job && !P.job.susp && P.job.id !== "biznes") { const t = jobTitle(); endJob(wasAbroad ? "başqa ölkəyə köçdü" : "xaricə köçdü"); jobNote = ` ${t} işindən ayrıldın: orada iş axtarmalı olacaqsan.`; }
  if (!wasAbroad) for (const p of P.people.filter(x => x.alive && ["dost", "sevgili", "ana", "ata", "nənə", "baba", "qardaş", "bacı"].includes(x.role))) p.rel = clamp(p.rel - (p.role === "dost" ? 10 : p.role === "sevgili" ? 18 : 5));
  const AC = abC(country), cit = emig().cit === country;
  P.abroad = { city, country, since: P.age, emig: true, cur: AC ? AC.cur : null, shock: 1, permit: AC && !cit ? P.day + AC.permit_days : 0 };
  E.cur = { country, city, age: P.age, years: 0 }; if (!E.countries.includes(country)) E.countries.push(country);
  E.home = wasAbroad ? E.home : 10; E.first = E.first ?? P.age;
  P.flags.muhacir = P.flags.muhacir ?? P.age;
  ch.push(...apply({ happy: 5, smarts: 1 }));
  log(`✈️ ${W.flag} ${dat(city)} köçdü (${country}). Yeni ölkə, yeni dil, yeni həyat.`);
  for (const [ev, m] of [["emg_ilk_hefte", 1], ["emg_dil", 5], ["emg_hesret", 11]]) if (!P.seen[ev]) P.sched.push({ event: ev, day: Cal.addMonths(P.day, m), from: "emig" });
  const L = langOf(country), kids = people("uşaq").some(k => k.alive && k.age >= 6 && k.age < 18) ? " Uşaqlar yerli məktəbə yazıldı: ilk aylar onlara da çətin olacaq." : "";
  const money = AC ? ` Pul: ${AC.cur} (${AC.sym}). Kuryer burada ayda təxminən ${fmtLocal(abroadWage(550, "kuryer", country, city))} qazanır, şərikli otaq ${fmtLocal(toAzn(abroadBasket(country, city).rent, country))}.${P.abroad.permit ? ` Yaşayış/iş icazəsi təxminən ${AC.permit_days} gün çəkəcək: o vaxta qədər işə götürülməyəcəksən.` : ""}` : "";
  return { ok: true, changes: ch, text: `${W.flag} Təyyarə endi. ${city}: ${W.cities[city].d}.${money} ${LANG_T[W.lang][0].toUpperCase() + LANG_T[W.lang].slice(1)} biliyin: ${L}/100${L < 30 ? ", əvvəlcə dil lazımdır" : ""}.${jobNote}${kids}` };
}
function returnHome() {
  if (!emigOn()) return null;
  const E = emig(), W = wHere(), ch = [];
  E.hist.push({ country: P.abroad.country, city: P.abroad.city, from: P.abroad.since, to: P.age }); E.back = P.age; E.cur = null;
  const cost = Math.round(W.move * 0.6); P.money -= cost; ch.push(["money", -cost]);
  if (P.job && !P.job.susp && P.job.id !== "biznes") { endJob("vətənə qayıtdı"); }
  for (const p of P.people.filter(x => x.alive && ["ana", "ata", "nənə", "baba", "qardaş", "bacı"].includes(x.role))) p.rel = clamp(p.rel + 8);
  const from = P.abroad.country; P.abroad = null; E.home = 0;
  ch.push(...apply({ happy: 8 }));
  log(`🏠 ${from}-dən vətənə qayıtdı: ${P.city}.`);
  P.sched.push({ event: "emg_qayidis", day: Cal.addMonths(P.day, 2), from: "emig" });
  return { changes: ch, text: `Hava limanında səni gül-çiçəklə qarşıladılar. ${P.city} elə həmin ${P.city}dir, amma sən artıq həmin adam deyilsən.` };
}

// ---------- the year abroad ----------
function worldTick(msgs) {
  if (!emigOn() || !P.alive) return;
  const E = emig(), W = wHere(), c = E.cur || (E.cur = { country: P.abroad.country, city: P.abroad.city, age: P.abroad.since, years: 0 });
  c.years++;
  if (ABROAD && abC()) fxYear(msgs, W);
  const before = langHere();
  langAdd(rnd(2, 5) + (P.age < 30 ? 1 : 0) + (P.job ? 2 : 0));
  // a foreign state does not keep you in its police, army, courts or politics
  if (P.job && !P.job.susp && worldJobFactor(P.job.id, true) === 0) { msgs.push(`📄 ${W.loc} əcnəbi kimi ${jobTitle()} işində qala bilməzsən. İşdən ayrıldın.`); endJob("xaricdə bu iş olmur"); }
  const now = langHere();
  if (before < 50 && now >= 50) msgs.push(`🗣️ Artıq ${LANG_T[W.lang]} ilə rahat danışırsan: telefonda, aptekdə, iş müsahibəsində.`);
  // homesickness: strongest in the first years, eased by friends and calls home
  const friends = P.people.filter(p => p.alive && p.from === P.abroad.country).length;
  E.home = clamp(E.home + rnd(3, 9) - Math.min(6, c.years) - friends * 2);
  if (E.home >= 60) { apply({ happy: -rnd(2, 5) }); if (chance(0.5)) msgs.push(`🌙 Gecələr ${P.city} yuxuna girir: həyət, çay stəkanı, ananın səsi. ${P.abroad.city} gözəldir, amma sənin deyil.`); }
  for (const p of P.people.filter(x => x.alive && ["ana", "ata", "nənə", "baba"].includes(x.role))) p.rel = clamp(p.rel - rnd(0, 3));
  if (!E.cit && c.years >= W.cit && now >= 40 && !(typeof hasRecord === "function" && hasRecord())) {
    E.cit = P.abroad.country; P.flags.vetendasliq = P.age;
    msgs.push(`🛂 ${W.flag} ${c.years} il sonra ${W.loc} vətəndaşlıq aldın. Andı oxuyanda səsin titrədi: indi iki pasportun var, amma bir anan.`);
    log(`🛂 ${P.abroad.country} vətəndaşlığı aldı.`);
  }
  if (!P.job && P.age < 60 && chance(0.4)) msgs.push(`📄 ${P.abroad.city}-də iş axtarışı: ${now < 40 ? "dil zəif olanda yalnız sadə işlər qalır." : "elanlar çoxdur, rəqabət də."}`);
}

// the year's money news: the local currency against the manat (historic shocks from data, random crashes/booms)
function fxYear(msgs, W) {
  const co = P.abroad.country, a = abC(co), y = yearNow(), S = ABROAD.shocks || {};
  P.abroad.shock = 1 + ((P.abroad.shock || 1) - 1) * 0.5; // last year's jolt fades
  const hist = ((S["*"] || {})[y] || 1) * ((S[co] || {})[y] || 1);
  const vol = (ABROAD.volatility || {})[co] ?? (ABROAD.volatility || {})["*"] ?? 0.015;
  if (hist < 0.95) msgs.push(`💱 ${W.flag} ${a.cur} manata qarşı kəskin ucuzlaşdı (${y}). Maaşın yerində qaldı, amma evə göndərdiyin pul ${Math.round((1 - hist) * 100)}% az manat edir.`);
  else if (hist > 1.05) msgs.push(`💱 ${y}: ${(S["*"] || {})[y] ? "manat devalvasiya olundu" : a.cur + " bahalaşdı"}. Göndərdiyin hər ${a.sym} evdə daha çox manat edir: ana bazarda fərqi hiss etdi.`);
  else if (chance(vol)) { P.abroad.shock *= 0.72 + R() * 0.12; msgs.push(`📉 ${W.flag} ${a.cur} bir gecədə dəyər itirdi. Mağazada qiymətlər həftədə bir dəyişir, maaş isə yox. Manatla hesablayanda ${P.abroad.city}-dəki qazancın xeyli azaldı.`); }
  else if (chance(vol * 0.6)) { P.abroad.shock *= 1.08 + R() * 0.08; msgs.push(`📈 ${a.cur} güclənib: bu il evə göndərdiyin pul daha çox manat edir.`); }
  if (P.abroad.permit && P.day >= P.abroad.permit) P.abroad.permit = 0;
}
// no event or offer can put an emigrant into a foreign state's police, army, courts or politics
if (typeof startJob === "function") { const _startJob = startJob; startJob = function (id, ...rest) { if (emigOn() && worldJobFactor(id) === 0) return null; return _startJob(id, ...rest); }; }

// ---------- the story conditions, actions and words ----------
const wLocal = g => { const W = wHere() || WORLD["Türkiyə"]; return pick(W.names[g || (R() < 0.5 ? "k" : "q")]); };
(globalThis.INTERP_EXT = globalThis.INTERP_EXT || []).push({
  cond: {
    abroad: v => emigOn() === v,
    country: v => emigOn() && [].concat(v).includes(P.abroad.country),
    wcity: v => emigOn() && [].concat(v).includes(P.abroad.city),
    emig_years_gte: v => emigOn() && ((P.emig.cur || {}).years || 0) >= v,
    emig_back: v => (!!P.emig && P.emig.back != null && !emigOn()) === v,
    emig_ever: v => !!(P.emig && P.emig.countries && P.emig.countries.length) === v,
    lang_lt: v => emigOn() && langHere() < v,
    lang_gte: v => emigOn() && langHere() >= v,
    can_emig: v => canEmigrate() === v,
    year_gte: v => yearNow() >= v
  },
  act: {
    emig_home(n) { emig().home = clamp(emig().home + n); },
    lang(n) { langAdd(n); },
    emigrate(v, ctx) { const [co, ci] = String(v).split(":"); if (!canEmigrate() || emigOn()) return; const r = emigrate(co, ci, true); if (ctx && ctx.vars) ctx.vars.wcity = ci; return r; },
    return_home() { returnHome(); },
    local_friend() { if (!emigOn()) return; const g = R() < 0.5 ? "k" : "q", p = addPerson("dost", g, clamp(P.age + rnd(-6, 6), 18, 90)); p.name = wLocal(g); p.from = P.abroad.country; p.rel = 55; }
  },
  text: {
    wcity: () => emigOn() ? P.abroad.city : "xaricdə",
    wcountry: () => emigOn() ? P.abroad.country : "xarici ölkə",
    wcountry_loc: () => (wHere() || { loc: "xaricdə" }).loc,
    wcountry_dat: () => (wHere() || { dat: "xaricə" }).dat,
    wlang: () => emigOn() ? LANG_T[wHere().lang] : "yerli dil",
    wlocal: () => wLocal(),
    wflag: () => (wHere() || { flag: "🌍" }).flag,
    home: () => P.city,
    last_country: () => { const h = P.emig && P.emig.hist; return h && h.length ? h[h.length - 1].country : "xaricdə"; }
  }
});

// ---------- things to do abroad ----------
if (typeof ACTIONS !== "undefined") ACTIONS.push(
  { id: "w_gez", t: "Şəhəri kəşf et", icon: "🗺️", min: 18, days: 3, if: () => emigOn(), fx: () => ({ happy: rnd(3, 6), smarts: rnd(0, 1) }),
    r: () => pick(WORLD[P.abroad.country].cities[P.abroad.city].sights), after: () => { emig().home = clamp(emig().home - 2); } },
  { id: "w_pul", t: "Evə pul göndər", icon: "💸", min: 18, days: 1, if: () => emigOn() && !!ABROAD && P.money >= 300 && P.people.some(p => p.alive && ["ana", "ata", "həyat yoldaşı", "qardaş", "bacı", "nənə", "baba"].includes(p.role)),
    fx: () => sendHome(), r: () => sendText() },
  { id: "w_dil", t: "Yerli dil kursu", icon: "🗣️", min: 18, days: 10, cost: 80, if: () => emigOn() && langHere() < 95, fx: () => ({ smarts: rnd(1, 2), happy: -1 }),
    r: () => `${LANG_T[wHere().lang][0].toUpperCase() + LANG_T[wHere().lang].slice(1)} kursu: sözlər, qrammatika, səhv tələffüzə gülən sinif yoldaşları.`, after: () => { if (((P.qIds || {}).w_dil || 0) <= 1) langAdd(rnd(2, 4)); } }, // one course a quarter counts
  { id: "w_zeng", t: "Evə video zəng et", icon: "📱", min: 18, days: 2, if: () => emigOn() && P.people.some(p => p.alive && ["ana", "ata", "nənə", "baba", "qardaş", "bacı"].includes(p.role)),
    fx: () => ({ happy: rnd(1, 3) }), r: () => pick(["Ekranda ananın mətbəxi göründü: qazanda dolma bişirdi, “gələndə sənə də bişirərəm” dedi.", "Atan telefonu tutmağı bilmirdi, yarım saat tavanı göstərdi. Yenə də gözəl söhbət idi.", "Hamı eyni anda danışırdı. Bağlayandan sonra otaq çox sakit oldu."]),
    after: () => { for (const p of P.people.filter(x => x.alive && ["ana", "ata", "nənə", "baba"].includes(x.role))) p.rel = clamp(p.rel + 3); emig().home = clamp(emig().home - 4); } },
  { id: "w_diaspora", t: "Diaspora tədbirinə get", icon: "🇦🇿", min: 18, days: 3, if: () => emigOn(), fx: () => ({ happy: rnd(3, 5) }),
    r: () => pick(["Novruz şənliyində səməni, şəkərbura, kiminsə gətirdiyi tar. Bir anlıq evdə idin.", "Azərbaycanlılar evində toplaşdınız: plov, nərd, “kim haralıdır” sualları.", "Uşaqlar üçün azərbaycan dili dərnəyi açıldı, sən də könüllü oldun."]),
    after: () => { emig().home = clamp(emig().home - 6); if (chance(0.25)) addPerson("dost", R() < 0.5 ? "k" : "q", clamp(P.age + rnd(-8, 8), 18, 90)); } },
  { id: "w_yerli", t: "Yerlilərlə tanış ol", icon: "🤝", min: 18, days: 3, if: () => emigOn() && langHere() >= 25, fx: () => ({ happy: rnd(1, 3) }),
    r: () => `${wLocal()} səni evinə şama dəvət etdi. Yarısını başa düşdün, qalanını gülüşlə tamamladın.`, after: () => { langAdd(2); if (chance(0.4)) { const g = R() < 0.5 ? "k" : "q", p = addPerson("dost", g, clamp(P.age + rnd(-6, 6), 18, 90)); p.name = wLocal(g); p.from = P.abroad.country; p.rel = 50; } } }
);
// the language action at home also teaches English (and abroad, the local language)
(() => { const a = typeof ACTIONS !== "undefined" && ACTIONS.find(x => x.id === "s_dil"); if (!a) return; const f = a.after; a.after = () => { if (f) f(); if (((P.qIds || {}).s_dil || 0) <= 1) langAdd(rnd(3, 6), emigOn() ? wHere().lang : "ingilis"); }; })();

// ---------- screens (index.html helpers: sheet, esc, fxChips, toast, useAct, save, renderGame) ----------
function emigPicker() {
  const pct = v => (v >= 1 ? "+" : "") + Math.round((v - 1) * 100) + "%";
  const hard = v => v <= 0.1 ? "asan" : v <= 0.4 ? "orta" : "çətin";
  const rows = Object.entries(WORLD).filter(([c]) => !(emigOn() && P.abroad.country === c && Object.keys(WORLD[c].cities).length === 1));
  const s = sheet(`<div class="big">✈️</div><p class="q">Hansı ölkəyə?</p><p class="small muted" style="text-align:center;margin-top:-6px">Maaş və xərclər Bakıya nisbətən. Viza şansı təhsilə, dilə, peşəyə və pula bağlıdır.</p>
    <div class="cities">${rows.map(([c, W]) => `<button data-co="${esc(c)}"><span style="font-size:28px;text-align:center">${W.flag}</span><b>${esc(c)}</b><small>viza ${hard(W.visa)} · ${Math.round(visaChance(c) * 100)}% · ${esc(LANG_T[W.lang])} ${langOf(c)}</small></button>`).join("")}</div>
    <button class="btn ghost close">Bağla</button>`);
  s.el.querySelector(".close").onclick = s.close;
  s.el.querySelectorAll("[data-co]").forEach(b => b.onclick = () => {
    const co = b.dataset.co, W = WORLD[co], cs = Object.entries(W.cities).filter(([ci]) => !(emigOn() && P.abroad.city === ci));
    s.el.innerHTML = `<div class="big">${W.flag}</div><p class="q">${esc(co)}: hansı şəhər?</p>
      <div class="cities">${cs.map(([ci, x]) => `<button data-ci="${esc(ci)}"><span style="font-size:24px;text-align:center">🏙️</span><b>${esc(ci)}</b><small>${abCity(co, ci) ? `kuryer ${fmtLocal(abroadWage(550, "kuryer", co, ci), co)} · otaq+yemək ${fmtLocal(toAzn(basketSum(abroadBasket(co, ci)), co), co)}/ay · vergi ${Math.round(abC(co).tax * 100)}% · vətəndaşlıq ${abC(co).nat < 50 ? abC(co).nat + " il" : "yoxdur"}` : `maaş ${pct(x.wage)} · xərc ${pct(x.cost)}`} · köç ${fmtMoney(emigCost(co, ci))}</small><small>${esc(x.d)}</small></button>`).join("")}</div>
      <button class="btn ghost close">Geri</button>`;
    s.el.querySelector(".close").onclick = () => { s.close(); emigPicker(); };
    s.el.querySelectorAll("[data-ci]").forEach(bb => bb.onclick = () => {
      const ci = bb.dataset.ci, cost = emigCost(co, ci);
      if (P.money < cost) return toast(`Köç üçün ${fmtMoney(cost)} lazımdır.`);
      if (!useAct(20)) return;
      const r = emigrate(co, ci); save();
      typeof Sound !== "undefined" && Sound.play(r.ok ? "good" : "bad");
      s.el.innerHTML = `<div class="big">${r.ok ? W.flag : "🛂"}</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes)}</div><button class="btn close">Yaxşı</button>`;
      s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
    });
  });
}
function homeSheet() {
  const W = wHere(), E = emig();
  const s = sheet(`<div class="big">🏠</div><p class="q">${esc(P.city)}-ə qayıdırsan?</p><p class="small muted" style="text-align:center">${W.flag} ${esc(P.abroad.city)}-də ${(E.cur || {}).years || 0} il. ${E.cit ? "Vətəndaşlığın qalır, istəsən yenə gələ bilərsən." : "Vətəndaşlığa hələ çatmamısan."} İş burada qalacaq.</p>
    <div class="choices"><button data-y="1">Bəli, evə qayıdıram</button></div><button class="btn ghost close">Hələ yox</button>`);
  s.el.querySelector(".close").onclick = s.close;
  s.el.querySelector("[data-y]").onclick = () => {
    if (!useAct(15)) return;
    const r = returnHome(); save();
    s.el.innerHTML = `<div class="big">🏠</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes)}</div><button class="btn close">Yaxşı</button>`;
    s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
  };
}
