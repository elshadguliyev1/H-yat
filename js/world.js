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
function worldJobFactor(id) {
  const tr = (CAREERS[id] || {}).track;
  if (["military", "law", "rescue", "politics", "detective"].includes(tr)) return 0; // a foreign state does not hire you
  const L = langHere(); let f = Math.min(1, 0.2 + L / 110);
  if (["medicine", "education", "media"].includes(tr)) f *= L >= 60 ? 0.6 : 0.15; // diploma recognition, the language of the trade
  if (["it", "engineering", "science"].includes(tr)) f = Math.min(1, f + 0.25); // skills that travel
  return f;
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
  return Math.round(W.move * Math.sqrt(c.cost) + (person("həyat yoldaşı") ? W.move * 0.5 : 0) + people("uşaq").filter(k => k.alive && k.age < 18).length * W.move * 0.25);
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
  P.abroad = { city, country, since: P.age, emig: true };
  E.cur = { country, city, age: P.age, years: 0 }; if (!E.countries.includes(country)) E.countries.push(country);
  E.home = wasAbroad ? E.home : 10; E.first = E.first ?? P.age;
  P.flags.muhacir = P.flags.muhacir ?? P.age;
  ch.push(...apply({ happy: 5, smarts: 1 }));
  log(`✈️ ${W.flag} ${dat(city)} köçdü (${country}). Yeni ölkə, yeni dil, yeni həyat.`);
  for (const [ev, m] of [["emg_ilk_hefte", 1], ["emg_dil", 5], ["emg_hesret", 11]]) if (!P.seen[ev]) P.sched.push({ event: ev, day: Cal.addMonths(P.day, m), from: "emig" });
  const L = langOf(country), kids = people("uşaq").some(k => k.alive && k.age >= 6 && k.age < 18) ? " Uşaqlar yerli məktəbə yazıldı: ilk aylar onlara da çətin olacaq." : "";
  return { ok: true, changes: ch, text: `${W.flag} Təyyarə endi. ${city}: ${W.cities[city].d}. ${LANG_T[W.lang][0].toUpperCase() + LANG_T[W.lang].slice(1)} biliyin: ${L}/100${L < 30 ? ", əvvəlcə dil lazımdır" : ""}.${jobNote}${kids}` };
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
  const before = langHere();
  langAdd(rnd(2, 5) + (P.age < 30 ? 1 : 0) + (P.job ? 2 : 0));
  // a foreign state does not keep you in its police, army, courts or politics
  if (P.job && !P.job.susp && worldJobFactor(P.job.id) === 0) { msgs.push(`📄 ${W.loc} əcnəbi kimi ${jobTitle()} işində qala bilməzsən. İşdən ayrıldın.`); endJob("xaricdə bu iş olmur"); }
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
      <div class="cities">${cs.map(([ci, x]) => `<button data-ci="${esc(ci)}"><span style="font-size:24px;text-align:center">🏙️</span><b>${esc(ci)}</b><small>maaş ${pct(x.wage)} · xərc ${pct(x.cost)} · köç ${fmtMoney(emigCost(co, ci))}</small><small>${esc(x.d)}</small></button>`).join("")}</div>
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
