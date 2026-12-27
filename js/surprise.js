/* Sürpriz sistemləri — həyatın gizli sapları (data/events/surprise.json ilə birlikdə)
   1. Başqa yol: ölümdən sonra eyni seed ilə həyat yenidən oynanılır, bir vacib qərar tərsinə çevrilir (sxAltLife)
   2. Gecikmiş toxumlar: 5–17 yaşın adi seçimləri 20–40 il sonra xəbərdarlıqsız qayıdır (yalnız JSON)
   3. Övladla davam: yetkin övladın adı, yaşı, mirası, soyadı, valideynin adı-sanı və köhnə düşmən/dost (sxContinueAs)
   4. Keçmiş həyatların izləri: arxivdəki personajlar yeni həyatda görünür (küçə, nəvə, köhnə ev, foto)
   5. Ömür boyu sirr: 6 iz hadisəsi, kimlik yalnız ölüm səhnəsində açılır (sxReveal)
   6. Gələcəyə məktub: 18 yaşda yazılır, 50 yaşda gəlir və real həyatla müqayisə olunur
   7. Kitabı başqaları yazır: övladın (sevgiylə) və ən pis münasibətli adamın (kinlə) versiyası (sxOthers)
   8. Real təqvim: cihazın tarixi Novruz, Yeni il, personajın ad günü ilə üst-üstə düşəndə (sxCalendar)
   Oyun qərarları üçün təsadüf yalnız R()-dir; sürpriz seçimləri seed-dən hash ilə gəlir (R() axınını yemir). */
"use strict";

let SX_ARCHIVE = [];   // DB.listArchive() — UI doldurur (sandbox-da boş qalır)
let SX_SIM_SRC = null; // "başqa yol" simulyasiyası zamanı real həyat (sirr və izlər eyni qalsın)
function surpriseArchive(list) { SX_ARCHIVE = Array.isArray(list) ? list.filter(a => a && a.name && !a.legacy) : []; }
const sxHash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const sxH = k => sxHash((P.seed >>> 0) + ":" + k);
const sxCap = s => s ? s.charAt(0).toLocaleUpperCase("az") + s.slice(1) : s;
const sxLow = s => s ? s.charAt(0).toLocaleLowerCase("az") + s.slice(1) : s;
function sxSched(event, day) { P.sched.push({ event, day: Math.max(day, P.day), from: "sx" }); P.sched.sort((a, b) => a.day - b.day); }
function sxWealth() { return Math.round(P.money + P.assets.reduce((a, x) => a + (x.value || 0), 0) - (P.loans || []).reduce((a, l) => a + l.left, 0)); }

// ---------------- 5. Ömür boyu sirr ----------------
const SX_SECRET = {
  seven: { g: "other", dAge: 1, title: "Gizli sevən", motif: [
    "Kağızdan zəif yasəmən ətri gəlir.", "Gülün sapına bir budaq quru yasəmən bağlanıb.", "Qəbzin arxasına kiçik bir yasəmən şəkli çəkilib.",
    "Zərfdən quru yasəmən ləçəkləri tökülür.", "Getdiyi yerdə havada yasəmən ətri qalmışdı.", "Fotonun arxasına bir budaq yasəmən yapışdırılıb."],
    reveal: (s, n) => `Vida mərasimində ən arxada bir ${s.g === "k" ? "kişi" : "qadın"} dayanmışdı, əlində bir budaq yasəmən. Sonra öyrəndilər: ${n}. Məktəb illərindən səni sevirmiş, amma bunu deməyə heç vaxt cəsarəti çatmayıb. Bütün açıqcaları, gülləri, aptekdəki o qəbzi də o göndəribmiş. Yasəmən sənin uşaqlıq həyətinin ətri idi: onu səndən öyrənmişdi.` },
  ogey: { g: "any", dAge: -4, title: "Ögey qardaş", motif: [
    "Açıqcanın altında imza əvəzinə tək bir hərf var: soyadının ilk hərfi.", "Kartda yenə həmin hərf: soyadının ilk hərfi.", "Ödəniş qəbzində ad yoxdur, yalnız soyadının ilk hərfi.",
    "Xətt qəribə dərəcədə sənin xəttinə oxşayır.", "Uzaqdan baxan adamın gözləri sənə tanış gəldi: güzgüdə gördüyün gözlər kimi.", "Fotonun bir küncündə atanın gənclik şəkli də var. Yanında tanımadığın bir qadın dayanıb."],
    reveal: (s, n) => `Mərasimdə ${n} öz adını deyəndə hamı susdu. Atanın ilk evliliyindən olan övlad idi: sənin ögey ${s.g === "k" ? "qardaşın" : "bacın"}. Bunu həmişə bilirmiş, amma ailəni dağıtmaq istəməyib. Ömrü boyu uzaqdan baxıb. İmzanın yerindəki o tək hərf sizin ortaq soyadınız idi.` },
  dusmen: { g: "same", dAge: 0, title: "Köhnə düşmən", motif: [
    "Bir sözün üstündən xətt çəkilib, altından çətinliklə oxunur: «bağışla».", "Kartda yazılıb: «Gecikmiş təbrik.» Sonra nəsə yazılıb, pozulub.", "Qəbzin kənarında kələ-kötür bir xətt: «Borcumu qaytarıram.»",
    "Məktubda neçə sətir pozulub. Bircə sətir qalıb: «Mən səhv etmişdim.»", "Uzaqdan baxan adam gözlərini yerə dikdi, sanki utanırdı.", "Fotoda məktəb həyəti görünür. Arxa planda iki uşaq dalaşır. Biri sənsən."],
    reveal: (s, n) => `${n} məzarın başında uzun müddət dayandı. Uşaqlıqda sənə ən çox əziyyət verən o idi: itələyən, ləqəb qoyan, çantanı gölməçəyə atan. Böyüyəndə peşman olub, amma üzr istəməyə heç vaxt üzü gəlməyib. O pozulmuş «bağışla» sözləri, ödənmiş qəbzlər — hamısı onun səssiz üzrü imiş.` },
  muellim: { g: "any", dAge: 26, title: "Keçmiş müəllim", motif: [
    "Hərflər qırmızı mürəkkəblə, dəftər yoxlayan adamın səliqəsi ilə yazılıb.", "Kartda yenə qırmızı mürəkkəb. Hətta bir vergül səhvini də düzəldiblər.", "Qəbzin üstündə qırmızı mürəkkəblə: «Oxumağı dayandırma.»",
    "Məktub nöqtəsinə qədər səliqəlidir, yenə qırmızı mürəkkəblə.", "Uzaqdakı adamın qoltuğunda köhnə bir jurnal vardı: sinif jurnalına oxşayırdı.", "Fotonun arxasında qırmızı mürəkkəblə: «Ən yaxşı şagirdlərimdən biri.»"],
    reveal: (s, n) => `Vəsiyyət oxunanda bir ad çıxdı: ${n}, ibtidai sinifdəki müəllimin. Səndə nəsə görmüşdü və səni itirməmək üçün illərlə uzaqdan izləyib. Qırmızı mürəkkəb onun ömürlük vərdişi idi. Son məktubunu vəkilə əmanət qoyubmuş: «Mən onu xoşbəxt görmək üçün yaşadım.»` },
  xilas: { g: "any", dAge: 30, title: "Babanın xilas etdiyi uşaq", motif: [
    "Açıqcanın içinə kiçik bir kağız gəmi qoyulub.", "Gül dəstəsinin arasında kağızdan qatlanmış bir gəmi var.", "Qəbzin üstündə kağız gəmi şəkli çəkilib.",
    "Zərfin küncündə yenə o kağız gəmi.", "Gedəndə onun əlində kağız gəmi gördün.", "Köhnə fotoda sel suyunun içində bir kişi bir uşağı qucağında aparır. Kişi sənin babana oxşayır."],
    reveal: (s, n) => `Mərasimə ağsaçlı bir ${s.g === "k" ? "kişi" : "qadın"} gəldi: ${n}. Uşaq ikən sel onu aparanda sənin baban suya atılıb onu xilas edibmiş. O gün özünə söz verib: bu ailənin övladı heç vaxt tək qalmayacaq. Kağız gəmi onun imzası idi.` }
};
function sxReveal(L = P) {
  const sx = L.sx; if (!sx || !sx.secret || !sx.clues) return null;
  const T = SX_SECRET[sx.secret.type]; if (!T) return null;
  const r = sx.react || {}, top = ["saxla", "axtar", "at"].sort((a, b) => (r[b] || 0) - (r[a] || 0))[0];
  const lines = [T.reveal(sx.secret, sx.secret.name)];
  lines.push(sx.guessed ? "Son izlərdən sonra sən təxmin etmişdin. Düz tapmışdın, sadəcə heç kimə deməmişdin."
    : top === "saxla" ? `Sən ${sx.clues} izin hamısını bir qutuda saxlamışdın. Qutunu açanda ${sx.secret.name} ağladı.`
    : top === "axtar" ? "Sən onu ömür boyu axtardın; o isə hər dəfə bir addım geridə dayandı." : "Sən izlərə çox vaxt fikir vermədin. O isə yenə də vaz keçmədi.");
  return { title: sx.secret.type === "ogey" && sx.secret.g === "q" ? "Ögey bacı" : T.title, name: sx.secret.name, clues: sx.clues, lines };
}

// ---------------- init: every new life gets its hidden threads ----------------
function surpriseInit(opt = {}) {
  const src = save.off && SX_SIM_SRC && SX_SIM_SRC.sx ? SX_SIM_SRC.sx : null; // the "what if" twin keeps the same secret and traces
  const sx = P.sx = { v: 1, city0: P.city, dream0: P.dream, clues: 0, react: {}, cal: {} };
  const types = Object.keys(SX_SECRET), type = types[sxH("sirr") % types.length], T = SX_SECRET[type];
  const g = T.g === "other" ? (P.g === "k" ? "q" : "k") : T.g === "same" ? P.g : (sxH("g") % 2 ? "k" : "q");
  const used = new Set([P.name, ...P.people.map(p => p.name)]), names = NAMES[g].filter(n => !used.has(n));
  sx.secret = src && src.secret ? Object.assign({}, src.secret) : { type, g, name: names[sxH("ad") % names.length], age: P.age + T.dAge };
  sxSched("sx_sirr_1", opt.adult ? Cal.addMonths(P.day, 8 + sxH("c") % 20) : Cal.addMonths(Cal.addYears(P.birth, 8 + sxH("c") % 5), sxH("cm") % 12));
  if (P.age < 18) sxSched("sx_mektub_18", Cal.addMonths(Cal.addYears(P.birth, 18), 1 + sxH("m") % 8));
  // 4. a previous life of this device leaves a trace
  const past = src ? src.past : sxPickPast(opt.skip);
  if (past) {
    sx.past = past;
    const kind = past.famous ? "sx_iz_kuce" : past.kids > 0 ? "sx_iz_neve" : past.city === P.city ? "sx_iz_ev" : "sx_iz_foto";
    const at = a => opt.adult ? Cal.addMonths(P.day, a) : Cal.addYears(P.birth, Math.max(P.age + 1, Math.round(a / 12)));
    sxSched(kind, at(opt.adult ? 14 + sxH("iz") % 30 : 108 + sxH("iz") % 120));
    if (kind !== "sx_iz_foto" && sxH("iz2") % 2) sxSched("sx_iz_foto", at(opt.adult ? 50 + sxH("iz3") % 60 : 216 + sxH("iz3") % 120));
  }
}
function sxPickPast(skipId) {
  const list = SX_ARCHIVE.filter(a => a.id !== skipId && a.id !== (P && P.id));
  if (!list.length) return null;
  const a = list[sxH("past") % Math.min(list.length, 12)];
  const full = String(a.name), parts = full.split(" "), born = a.birth != null ? Cal.toYMD(a.birth).y : null, died = a.deathDay != null ? Cal.toYMD(a.deathDay).y : null;
  const famous = (a.followers || 0) >= 10000 || (a.money || 0) >= 1000000 || /Prezident|Nazir|Ulduz|Xalq|Kapitan|Akademik|Professor|Baş məşqçi|Millət vəkili/i.test(a.became || "");
  return { id: a.id, name: full, first: parts[0], last: parts.slice(1).join(" ") || parts[0], g: a.g, age: a.age || 0, became: a.became || "", city: a.city || "", kids: a.kids || 0, born, died, famous };
}

// ---------------- text variables {sx_…} and actions {"sx": …} used by surprise.json ----------------
const SX_WISH = {
  aile: "Ümid edirəm, evin uşaq səsi ilə doludur və axşamlar süfrə başında yer çatmır.",
  pul: "Ümid edirəm, artıq qiymətlərə baxmadan alış-veriş edirsən və heç kimə borclu deyilsən.",
  sohret: "Ümid edirəm, küçədə səni tanıyırlar və adın hər yerdə çəkilir.",
  is: d => `Ümid edirəm, artıq ${d} olmusan və işində ən yaxşılardan birisən.`,
  xosbext: "Ümid edirəm, sadəcə xoşbəxtsən. Qalanı o qədər də vacib deyil."
};
function sxLetterMatch() {
  const L = P.sx && P.sx.letter; if (!L) return null;
  const married = P.people.some(p => p.role === "həyat yoldaşı" && p.alive), kids = P.people.filter(p => p.role === "uşaq").length, w = sxWealth();
  const sp = P.people.find(p => p.role === "həyat yoldaşı" && p.alive), fol = P.soc ? P.soc.followers : 0;
  const everDream = (P.job && P.job.id === P.dream) || P.jobs.some(j => j.id === P.dream) || (L.dreamId && ((P.job && P.job.id === L.dreamId) || P.jobs.some(j => j.id === L.dreamId)));
  switch (L.w) {
    case "aile": return { m: married && kids >= 2 ? "yes" : married || kids ? "part" : "no", d: kids ? `${kids} övladın var${sp ? `, ${sp.name} yanındadır` : ""}.` : married ? `Evdə ${sp.name} ilə ikinizsiniz.` : "Ev sakitdir. Süfrədə bir boşqab." };
    case "pul": return { m: w >= 150000 ? "yes" : w >= 40000 ? "part" : "no", d: `Hesabında və əmlakında cəmi ${fmtMoney(w)} var.` };
    case "sohret": return { m: P.fame >= 40 || fol >= 20000 ? "yes" : P.fame >= 15 || fol >= 3000 ? "part" : "no", d: `Şöhrətin ${Math.round(P.fame)}/100${fol ? `, izləyicilərin ${fmtNum(fol)}` : ""}.` };
    case "is": return { m: everDream ? "yes" : P.job && P.job.lv >= 2 ? "part" : "no", d: P.job ? `İndi sən ${sxLow(jobTitle())} işləyirsən.` : P.jobs.length ? `Son işin: ${sxLow(P.jobs[P.jobs.length - 1].title)}.` : "Bir işin qulpundan tutmaq heç alınmadı." };
    default: return { m: P.st.happy >= 70 ? "yes" : P.st.happy >= 50 ? "part" : "no", d: `Xoşbəxtliyin bu gün ${Math.round(P.st.happy)}/100-dür.` };
  }
}
const SX_MATCH_T = { yes: "Oxuyub gülümsədin: on səkkiz yaşlı sən narahat olmasın, arzusu gerçəkləşib.", part: "Bir az fikrə getdin: arzunun yarısı gerçəkləşib.", no: "Uzun müddət pəncərədən baxdın. O uşaq başqa bir həyat təsəvvür edirdi." };
const SX_FEEL_T = { yes: "Ürəyin istiləndi. O uşaq səninlə fəxr edərdi.", part: "Yarısı da az deyil. Bəlkə elə ən vacibi o yarıdır.", no: "Arzu başqa idi, həyat başqa oldu. Amma sən hələ də buradasan və bu da bir cavabdır." };
function sxParent() { return P.sx && P.sx.parent; }
function sxVar(k) {
  const sx = P.sx || {}, T = sx.secret && SX_SECRET[sx.secret.type], par = sx.parent, past = sx.past, L = sx.letter;
  switch (k) {
    case "sx_sirr_iz": return T ? T.motif[Math.min(5, sx.clues || 0)] : "";
    case "sx_mektub_soz": return L ? (L.w === "is" ? SX_WISH.is(L.dream || "bir peşə sahibi") : SX_WISH[L.w]) : SX_WISH.xosbext;
    case "sx_mektub_cavab": { const m = sxLetterMatch(); return m ? `${SX_MATCH_T[m.m]} ${m.d}` : ""; }
    case "sx_mektub_hiss": { const m = L && (L.at70 || L.at50); return m ? SX_FEEL_T[m] : ""; }
    case "sx_valideyn": return par ? par.first : "valideynin";
    case "sx_valideyn_gen": return par ? gen(par.first) : "valideyninin";
    case "sx_valideyn_dat": return par ? dat(par.first) : "valideyninə";
    case "sx_valideyn_rol": return par ? (par.g === "k" ? "Atan" : "Anan") : "Valideynin";
    case "sx_valideyn_rol_acc": return par ? (par.g === "k" ? "atanı" : "ananı") : "valideynini";
    case "sx_valideyn_rol_l": return par ? (par.g === "k" ? "atan" : "anan") : "valideynin";
    case "sx_valideyn_qeyd": return par && par.notes && par.notes.length ? par.notes[sxH("qeyd") % par.notes.length] : "Hər şey yaxşı olacaq.";
    case "sx_valideyn_yas": return par ? String(par.age) : "";
    case "sx_reput_t": return par ? SX_REP[par.rep].t(par) : "";
    case "sx_kecmis": return past ? past.name : "köhnə bir ad";
    case "sx_kecmis_ad": return past ? past.first : "o";
    case "sx_kecmis_soyad": return past ? past.last : "köhnə";
    case "sx_kecmis_iller": return past && past.born ? `${past.born}–${past.died || "?"}`.replace("?", "…") : "çox illər əvvəl";
    case "sx_kecmis_il": return past && past.born ? String(past.born + Math.min(past.age, 25)) : "köhnə illər";
    case "sx_kecmis_oldu": return past && past.became ? sxLow(past.became) : "sadə bir insan";
    case "sx_kecmis_yas": return past ? String(past.age) : "uzun";
    case "sx_kecmis_neve": return past ? (past.g === "k" ? "babamın atası" : "nənəmin anası") : "ulu babam";
    default: return "";
  }
}
// reputation the heir inherits
const SX_REP = {
  good: { fx: { happy: 6, fame: 2 }, t: p => `Bazarda yaşlı bir satıcı soyadını eşidib pul götürmədi: «Sən ${gen(p.first)} övladısan? ${p.g === "k" ? "Atan" : "Anan"} çətin günümdə əlimdən tutmuşdu. Bu borcu heç vaxt qaytara bilmədim.»` },
  mid: { fx: { happy: 3 }, t: p => `Yeni iş yerində müdir soyadını eşidib başını qaldırdı: «${p.full}? Tanıyırdım. Sakit, öz işində olan adam idi.» Sonra əlavə etdi: «Görək sən necəsən.»` },
  bad: { fx: { happy: -6 }, t: p => `Bankda işçi soyadını eşidəndə üzü dəyişdi: «${p.full}… Qohumunuzdur?» Sənədlərini iki dəfə yoxladı. ${p.g === "k" ? "Atanın" : "Ananın"} adı bu şəhərdə hələ də yaxşı xatırlanmır.` }
};
function sxAction(v, ctx) {
  const sx = P.sx = P.sx || { v: 1, clues: 0, react: {}, cal: {} };
  const [k, arg] = String(v).split(":");
  if (k.startsWith("sirr_")) {
    const r = k.slice(5);
    if (r === "tapdi") { sx.guessed = true; return; }
    sx.clues = (sx.clues || 0) + 1; sx.react = sx.react || {}; sx.react[r] = (sx.react[r] || 0) + 1;
  } else if (k === "mektub") { sx.letter = { w: arg, age: P.age, dream: dreamName(), dreamId: P.dream }; }
  else if (k === "mektub50" || k === "mektub70") {
    const m = sxLetterMatch(); if (!m) return;
    sx.letter[k === "mektub50" ? "at50" : "at70"] = m.m;
    ctx.changes.push(...apply({ happy: m.m === "yes" ? 10 : m.m === "part" ? 3 : -4 }));
    (P.mem = P.mem || []).push({ tag: "sx_mektub", age: P.age, day: P.day, feel: m.m === "yes" ? 4 : m.m === "part" ? 1 : -2, t: `${P.age} yaşında 18 yaşlı özünün məktubunu oxudu` });
  } else if (k === "reput") { const p = sxParent(); if (p) ctx.changes.push(...apply(SX_REP[p.rep].fx)); }
}

// ---------------- 1. "Başqa yol": the same seed, one important decision reversed ----------------
const SX_BIG_DO = ["move_city", "start_job", "end_job", "exam", "skip_university", "master_start", "master_skip", "crime", "trial", "team_transfer", "army_start", "phd_start", "flight_school", "sport_join", "pol_join", "biz_handover", "remove_role", "promote_role", "recover", "dekret"];
function sxChoiceWeight(c) {
  const steps = [...(c.do || []), ...(c.odds || []).flatMap(o => o.do || [])];
  let w = 0;
  for (const s of steps) for (const [k, v] of Object.entries(s)) {
    if (SX_BIG_DO.includes(k)) w += 4;
    if (k === "add_person" && ["həyat yoldaşı", "sevgili", "uşaq"].includes(v.role)) w += 5;
    if (k === "promote_role" && v.to === "həyat yoldaşı") w += 5;
    if (k === "schedule") w += 1;
  }
  return w;
}
// the most important decisions of the real life, best first (the twin flips the first one it meets)
function sxPivots(L) {
  const best = {};
  (L.hist || []).forEach((h, i) => {
    const e = Interp.byId(h.e); if (!e || /^sx_/.test(e.id)) return;
    const ch = e.ch || []; if (!e.choices_gen && ch.length < 2) return;
    let s = (e.tone === "rare" ? 3 : e.tone === "dramatic" ? 2 : 0) + (["love", "career", "family"].includes(e.cat) ? 2 : 0) + (h.age >= 15 && h.age <= 45 ? 1 : 0);
    if (/evlən|toy|elçi|nişan|köç|universitet|imtahan|iş təklif|biznes|xaricə|müqavilə|boşan|xəyanət|cinayət|rüşvət/i.test(e.t)) s += 3;
    s += e.choices_gen === "faculties" ? 6 : Math.max(0, ...ch.map(sxChoiceWeight));
    s += (sxHash(L.seed + ":" + i) % 100) / 1000; // deterministic tie-break
    if (!best[h.e] || best[h.e].s < s) best[h.e] = { e: h.e, age: h.age, c: h.c, s };
  });
  const list = Object.values(best).sort((a, b) => b.s - a.s);
  return list.filter(x => x.s >= list[0].s - 3).slice(0, 6); // only decisions of about the same weight as the biggest one
}
function sxAltIndex(ch, c) {
  if (ch.length < 2) return null;
  const idx = ch.map((x, i) => i).filter(i => i !== c);
  idx.sort((a, b) => sxChoiceWeight(ch[b]) - sxChoiceWeight(ch[a]) || a - b);
  return idx[0];
}
// one bot year (the same rules as tests/run.js): seeded actions, the real life's recorded answers, the reversed pivot
function sxBotChoose(job, e) {
  const ch = Interp.choicesOf(e); if (!ch.length) return;
  let i = job.replay[e.id] != null && job.replay[e.id] < ch.length ? job.replay[e.id] : Math.floor(R() * ch.length);
  const pv = !job.applied && job.pivots.find(x => x.e === e.id);
  if (pv) {
    const real = Math.min(pv.c, ch.length - 1), alt = sxAltIndex(ch, real);
    if (alt != null) { i = alt; job.applied = { age: P.age, q: Interp.text(e.t).split(/(?<=[.!?…])\s/)[0], real: Interp.text(ch[real].t), alt: Interp.text(ch[alt].t) }; }
  }
  P.seen[e.id] = P.age;
  const res = Interp.choose(e, ch[i]);
  P.hist.push({ day: P.day, age: P.age, e: e.id, c: i, o: res.outcome }); // the twin's own history (never sent to the database)
}
function sxBotDue(job) {
  for (const ev of dueEvents()) {
    P.yearEvents.splice(P.yearEvents.indexOf(ev), 1);
    const e = Interp.byId(ev.id); if (!e || !eventOk(e)) continue;
    P.day = Math.max(P.day, ev.day);
    sxBotChoose(job, e);
    if (!P.alive) return;
  }
}
function sxBotYear(job) {
  if (!job.applied) for (const pv of job.pivots) {
    const pe = Interp.byId(pv.e);
    if (pe && P.age >= pv.age && P.age <= pv.age + 2 && P.seen[pe.id] == null && (!pe.age || (P.age >= pe.age[0] && P.age <= pe.age[1] + 2)) && Interp.stillOk(pe)) { sxBotChoose(job, pe); if (job.applied) break; }
  }
  const a0 = P.age;
  for (let q = 0; q < 4 && P.age === a0 && P.alive; q++) {
    for (let i = 0; i < P.acts; i++) {
      const list = ACTIONS.filter(a => P.age >= a.min && (!a.max || P.age <= a.max) && (!a.if || a.if()) && !a.special && (!a.cost || P.age < 18 || P.money >= a.cost) && (P.army && !P.army.done ? !!a.army : !a.army));
      const a = pick(list); if (a) { apply(a.fx ? softenFx(a.fx()) : {}); if (a.cost && P.age >= 18) P.money -= a.cost; if (a.after) a.after(); }
    }
    if (q === 0 && P.soc && chance(.5)) { const ts = POST_TYPES.filter(t => P.age >= t.min && (!t.need || t.need())); if (ts.length) makePost(pick(ts).id); }
    if (q === 0 && P.age >= 17 && !P.job && !["uni", "magistr"].includes(P.edu.stage) && !(P.army && !P.army.done) && chance(.5)) { const o = jobOptions(); if (o.length) { const x = pick(o); if (chance(x.odds)) startJob(x.id); } }
    sxBotDue(job);
    if (!P.alive) return;
    advanceQuarter();
  }
  if (P.alive) sxBotDue(job);
}
function sxBirthCity(L) { if (L.sx && L.sx.city0) return L.sx.city0; const y = (L.log || []).find(x => x.age === 0); const m = y && /(\S+) şəhərində doğuldu/.exec(y.items[0] || ""); return m && CITIES.includes(m[1]) ? m[1] : L.city; }
function sxAltJob(real = P) {
  const pivots = sxPivots(real); if (!pivots.length) return null;
  const replay = {}; for (const h of real.hist || []) if (replay[h.e] == null) replay[h.e] = h.c;
  return { real, pivots, replay, alt: null, applied: null, done: false, result: null };
}
// runs up to `years` years of the twin life; the real P is always put back (also on errors)
function sxAltStep(job, years) {
  const keep = P; save.off = true; SX_SIM_SRC = job.real;
  try {
    if (!job.alt) {
      const r = job.real;
      if (r.sx && r.sx.start) P = JSON.parse(r.sx.start);
      else { const b = Cal.toYMD(r.birth); newLife(r.name, r.g, sxBirthCity(r), (r.sx && r.sx.dream0) || r.dream, r.seed, { y: b.y, m: b.m, d: b.d }); }
      P.sim = true; job.alt = P;
    } else P = job.alt;
    for (let i = 0; i < years && P.alive && P.age < 112; i++) sxBotYear(job);
    if (!P.alive || P.age >= 112) { job.done = true; job.result = sxAltSummary(job); }
  } catch (err) { job.done = true; job.result = null; if (typeof console !== "undefined") console.warn("başqa yol:", err); }
  finally { P = keep; save.off = false; SX_SIM_SRC = null; }
  return job.done;
}
function sxFacts(L) {
  const keep = P; P = L;
  try {
    const s = lifeSummary(), sp = L.people.find(p => p.role === "həyat yoldaşı") || L.people.find(p => p.role === "keçmiş həyat yoldaşı");
    return { name: L.name, g: L.g, became: s.became, spouse: sp ? sp.name : null, divorced: !!sp && sp.role !== "həyat yoldaşı", kids: s.kids, age: L.age, cause: L.cause, money: sxWealth(), city: L.abroad ? L.abroad.city : L.city, fame: Math.round(L.fame), prison: !!(L.legal && (L.legal.record || []).some(r => r.verdict === "həbs")), dream: !!(s.becameId && s.becameId === L.dream) };
  } finally { P = keep; }
}
function sxAltSummary(job) { return { v: 1, pivot: job.applied, real: sxFacts(job.real), alt: sxFacts(job.alt) }; }
function sxAltLife(real = P) {
  if (real.sx && real.sx.alt !== undefined) return real.sx.alt;
  const job = sxAltJob(real); let res = null;
  if (job) { while (!sxAltStep(job, 200)); res = job.result; }
  if (real.sx) real.sx.alt = res;
  return res;
}
// UI: the twin life is played in small chunks so the page never freezes
function sxAltLifeAsync(done) {
  const real = P;
  if (real.sx && real.sx.alt !== undefined) return done(real.sx.alt);
  const job = sxAltJob(real); if (!job) { if (real.sx) real.sx.alt = null; return done(null); }
  const tick = () => { if (P !== real) return; if (sxAltStep(job, 6)) { if (real.sx) real.sx.alt = job.result; save(true); done(job.result); } else setTimeout(tick, 0); };
  setTimeout(tick, 30);
}
function sxAltStory(a) {
  if (!a || !a.alt) return [];
  const A = a.alt, Rl = a.real, pv = a.pivot, out = [];
  if (pv) out.push(`${pv.age} yaşında həyat səni yol ayrıcına gətirmişdi: «${pv.q}» Sən «${pv.real}» dedin. Bəs «${pv.alt}» desəydin?`);
  else out.push("Eyni gün doğuldun, eyni ailədə, eyni adla. Sadəcə bu dəfə həyat başqa zarı atdı: o taleyüklü an heç gəlmədi.");
  const job = A.became === Rl.became ? `Yenə də ${sxLow(A.became)} oldu: bəzi yollar hər halda eyni yerə çıxır.` : `${sxCap(A.became)} oldu${Rl.became ? `, ${sxLow(Rl.became)} yox` : ""}.`;
  const love = A.spouse ? (A.spouse === Rl.spouse ? `Yenə ${A.spouse} ilə ailə qurdu: deyəsən bu, tale idi.` : `${A.spouse} ilə evləndi${A.divorced ? ", sonra yolları ayrıldı" : ""}${Rl.spouse ? ` — ${Rl.spouse} ilə heç tanış olmadı` : ""}.`) : Rl.spouse ? `Heç vaxt evlənmədi. ${Rl.spouse} adlı biri o həyatda yox idi.` : "Bu həyatda da evlənmədi.";
  out.push(`O biri ${A.name} ${A.city} şəhərində yaşadı. ${job} ${love} ${A.kids ? `${A.kids} övladı oldu.` : "Övladı olmadı."}${A.prison ? " Bir dəfə həbs də gördü." : ""}${A.dream ? " Uşaqlıq xəyalını gerçəkləşdirdi." : ""}`);
  const dm = A.money - Rl.money, rich = Math.abs(dm) < 5000 ? "təxminən sənin qədər" : dm > 0 ? `səndən ${fmtMoney(dm)} çox` : `səndən ${fmtMoney(-dm)} az`;
  out.push(`${A.age} yaşında ${A.cause || "qocalıqdan"} səbəbindən dünyasını dəyişdi (sən ${Rl.age} yaşında). Arxasında ${fmtMoney(A.money)} qoydu: ${rich}.`);
  out.push(["Hansı həyat daha yaxşı idi? Bunu heç kim bilmir. Sadəcə fərqli idi.", "Bir seçim, bir anlıq tərəddüd — və bütöv bir ömür başqa səmtə axdı.", "O biri sən səni heç vaxt tanımadı. Amma bəlkə hərdən yuxusunda sənin həyatını görürdü."][sxHash(A.name + A.age) % 3]);
  return out;
}

// ---------------- 3. Övladla davam ----------------
const SX_KIDJOB = { "Həkim": "hekim", "Proqramçı": "proqramci", "Müəllim": "muellim", "Satıcı": "satici", "Mağaza işçisi": "satici", "Sürücü": "taksi", "Kuryer": "kuryer", "Ofisiant": "ofisiant", "Aşpaz": "ofisiant", "Fəhlə": "fehle", "Elektrik": "usta", "Bərbər": "usta", "Avtomexanik": "usta", "Dərzi": "usta", "Santexnik": "usta", "Tibb bacısı": "usta" };
const SX_KIDDEG = { hekim: "hekim", proqramci: "proqramci", muellim: "muellim" };
function sxHeirs(L = P) { return (L.people || []).filter(p => p.role === "uşaq" && p.alive && p.age >= 18); }
function sxContinueAs(kidId) {
  const par = P, kid = par.people.find(p => p.id === kidId && p.role === "uşaq" && p.alive && p.age >= 18);
  if (!kid) return null;
  const E = estate(), share = E.total > 0 && E.heirs.includes(kid) ? E.share : 0;
  const deathDay = par.deathDay || par.day, KL = kid.life || {};
  const isBlood = p => ["ana", "ata", "nənə", "baba", "qardaş", "bacı", "uşaq", "nəvə", "həyat yoldaşı", "gəlin", "kürəkən"].includes(p.role);
  const friend = par.people.filter(p => p.alive && p.role === "dost" && p.rel >= 50 && p.age < 95).sort((a, b) => b.rel - a.rel)[0];
  const foe = par.people.filter(p => p.alive && !isBlood(p) && p.age < 95 && (p.role === "rəqib" || p.rel < 35) && p.id !== kid.spouse).sort((a, b) => a.rel - b.rel)[0];
  const notes = par.log.flatMap(y => y.items.filter(t => /💍|👶|🎓|💼|🏆|🏠|🎉|✈️/.test(t)).map(t => t.replace(/^\S+\s/, ""))).slice(-12);
  let rep = (par.fame || 0) * 0.6 + par.people.filter(p => p.alive).reduce((a, p, _, l) => a + p.rel / l.length, 0) * 0.5;
  if (par.legal && (par.legal.record || []).length) rep -= 35; if ((par.fall || 0) >= 50) rep -= 15;
  const city = KL.moved ? (CITIES.find(c => KL.moved.startsWith(c.slice(0, -1))) || par.city) : par.city;
  const mJob = SX_KIDJOB[kid.job] || (kid.job && kid.job.startsWith("Öz biznesi") ? "biznes" : KL.edu === "ali" && kid.job ? "ofis" : null);
  const dream = DREAMS.find(d => d.id === mJob) ? mJob : par.dream;
  const seed = sxHash(par.seed + ":" + kid.id + ":varis");
  newLife(kid.name, kid.g, city, dream, seed);
  const h = k => sxHash(seed + ":" + k);
  // reshape the newborn life into the grown child at the parent's death
  P.birth = Cal.addYears(deathDay, -kid.age); P.day = deathDay; P.age = kid.age; P.born = Cal.toYMD(P.birth).y; P.q = 0; P.acts = QUARTER_ACTS;
  P.fam = par.fam; P.sched = []; P.seen = {}; P.hist = []; P.npcFlags = {}; P.flags = {}; P.log = []; P.snap = []; P.yearEvents = [];
  P.st = { health: clamp(94 - Math.floor(kid.age / 2.2) - h("he") % 8), happy: 42, smarts: clamp((KL.edu === "ali" ? 66 : 50) + h("sm") % 12), fitness: clamp(62 - Math.floor(kid.age / 4) + h("fi") % 10), looks: clamp(50 + h("lo") % 25) };
  for (const k of Object.keys(TRAITS)) P.tr[k] = clamp(Math.round(50 + ((par.tr || {})[k] ?? 50) * 0.4 - 20));
  P.fame = Math.round((par.fame || 0) * 0.35);
  P.edu = { stage: "bitdi", grade: 11, gpa: 70, fac: null, uniYear: 0, degree: KL.edu === "ali" ? (SX_KIDDEG[mJob] || "biznes") : null };
  if (KL.edu === "ali") P.flags.diplom = Math.min(P.age, 22); if (KL.edu === "peşə") P.flags.pese_mekteb = Math.min(P.age, 19);
  P.lic = { surucu: kid.age >= 20 };
  P.owned = { telefon: { age: P.age, day: P.day }, geyim: { age: P.age, day: P.day } };
  if (P.g === RULES.military.applies_to_gender && kid.age >= 20) { const st = Cal.addYears(P.birth, 18); P.army = { start: st, end: Cal.addMonths(st, 18), months: 18, done: true, out: Cal.addMonths(st, 18) }; } else P.army = null;
  // family as the child sees it
  const ppl = [], copy = (p, role, extra = {}) => Object.assign({ id: p.id, role, g: p.g, name: p.name, age: p.age, rel: clamp(p.rel), alive: p.alive }, p.died != null ? { died: p.died } : {}, extra);
  const parRole = par.g === "k" ? "ata" : "ana";
  ppl.push({ id: "n" + (seed % 2176782336).toString(36), role: parRole, g: par.g, name: par.name, age: par.age, rel: clamp(kid.rel), alive: false, died: kid.age, last: surname(par.fam, par.g) });
  const other = par.people.find(p => p.role === "həyat yoldaşı" && p.alive) || par.people.find(p => p.role === "həyat yoldaşı");
  if (other) ppl.push(copy(other, other.g === "k" ? "ata" : "ana", { rel: clamp(kid.rel + 5) }));
  for (const s of par.people.filter(p => p.role === "uşaq" && p.id !== kid.id)) ppl.push(copy(s, s.g === "k" ? "qardaş" : "bacı", { rel: clamp(55 + h(s.id) % 30) }));
  for (const g of par.people.filter(p => ["ana", "ata"].includes(p.role) && p.alive)) ppl.push(copy(g, g.g === "k" ? "baba" : "nənə"));
  const sp = kid.spouse && par.people.find(p => p.id === kid.spouse);
  if (sp) { ppl.push(copy(sp, "həyat yoldaşı", { rel: clamp(sp.rel || 70) })); P.flags.evli = Math.max(18, P.age - 1 - h("ev") % 6); }
  const gk = par.people.filter(p => p.role === "nəvə" && p.parent === kid.id);
  for (const c of gk) ppl.push(copy(c, "uşaq", { rel: clamp(c.rel || 75) }));
  if (friend) { ppl.push(copy(friend, "dost", { rel: 58, note: `${gen(par.name)} köhnə dostu` })); P.npcFlags.sx_dost = friend.id; }
  if (foe) { ppl.push(copy(foe, "rəqib", { rel: 22, note: `${gen(par.name)} köhnə düşməni` })); P.npcFlags.sx_dusmen = foe.id; }
  P.people = ppl;
  P.stats = { posts: 0, maxFollowers: 0, kids: gk.length, jobsHad: 0, countries: 0, crimes: 0 };
  // the inheritance: money, the family home, a business left to this child
  const home = E.total > 0 ? par.assets.find(a => a.type === "ev") : null, biz = par.assets.find(a => a.type === "biznes" && a.heir === kid.id);
  P.assets = [home, biz].filter(Boolean).map(a => Object.assign({}, a, { since: P.age }));
  P.money = Math.max(0, Math.round(share - (home ? home.value : 0) - (biz ? biz.value : 0)));
  if (home && share < home.value) P.money = 0;
  if (mJob && CAREERS[mJob]) startJob(mJob, 0, `${gen(par.name)} ölümündən sonra işini davam etdirir`);
  const pw = par.g === "k" ? "Atası" : "Anası";
  log(`${kid.name} ${city} şəhərində doğuldu. ${pw} ${par.name}.`, 0);
  log(`🕯️ ${pw} ${par.name} ${par.age} yaşında dünyasını dəyişdi. İndi həyat ${gen(kid.name)} öz əlindədir.`);
  log(`📜 Miras: ${home ? home.t + ", " : ""}${biz ? biz.t + ", " : ""}${fmtMoney(P.money)}${E.total <= 0 ? " (borclar mirasdan çox idi)" : ""}. Soyad: ${surname(par.fam, P.g)}.`);
  // hidden threads for the heir + memories of the parent
  surpriseInit({ adult: true, skip: par.id });
  P.sx.dream0 = dream;
  P.sx.heir = true;
  P.sx.parent = { id: par.id, first: par.name, full: par.name + " " + surname(par.fam, par.g), g: par.g, age: par.age, cause: par.cause, fame: Math.round(par.fame || 0), rep: rep >= 45 ? "good" : rep < 25 ? "bad" : "mid", notes };
  const at = m => Cal.addMonths(P.day, m);
  sxSched("sx_irs_1", at(4 + h("i1") % 6)); sxSched("sx_irs_2", at(30 + h("i2") % 24)); sxSched("sx_irs_3", at(110 + h("i3") % 36)); sxSched("sx_irs_4", at(180 + h("i4") % 60));
  if (friend) sxSched("sx_irs_dost", at(18 + h("i5") % 40));
  if (foe) sxSched("sx_irs_dusmen", at(26 + h("i6") % 50));
  // the first year
  const ids = Interp.pickYear(rnd(2, 3)), next = Cal.addYears(P.birth, P.age + 1) - 1, days = ids.map(() => rnd(P.day, next)).sort((a, b) => a - b);
  P.yearEvents = ids.map((id, i) => ({ id, day: days[i] }));
  P.yearEvents.push(...Interp.takeScheduled(quarterEnd())); P.yearEvents.sort((a, b) => a.day - b.day);
  const snap = JSON.parse(JSON.stringify(P)); delete snap.sx.start; P.sx.start = JSON.stringify(snap); // the "what if" twin of an heir starts here
  save(true);
  return P;
}

// ---------------- 7. Kitabı başqaları yazır ----------------
const SX_LOVE_TR = { empathy: "küçədə ağlayan uşağı görəndə dayanıb nə olduğunu soruşması", honesty: "bir dəfə də olsun mənə yalan deməməsi, hətta acı olanda belə", courage: "qorxduğunu biləndə də qabağa birinci çıxması", discipline: "səhər saat altıda çay dəmləyib hamını oyatması", independence: "heç kimdən icazə almadan öz yolunu seçməsi", family: "bayram süfrəsində hamını bir-bir yerinə oturtması", social: "harada olsa, ətrafına adam yığması", loyalty: "bir dəfə verdiyi sözü illərlə unutmaması", patience: "mənim səhvlərimə səbirlə, gülümsəyərək baxması", confidence: "«Bacaracaqsan» deyəndə səsinin titrəməməsi", risk: "hərdən hər şeyi atıb bilinməyən yollara düşməsi", forgiveness: "küsəndən sonra hamıdan əvvəl barışmağa gəlməsi", responsibility: "yorulanda da yükü yerə qoymaması", material: "hər qəpiyin hesabını bilib bizə heç nə çatışmamağa çalışması", confront: "haqsızlıq görəndə susmaması", sacrifice: "son tikəni də bizə verib «mən toxam» deməsi" };
const SX_LESSON = { empathy: "insanın dərdini soruşmağı", honesty: "acı olsa da düz danışmağı", courage: "qorxa-qorxa da addım atmağı", discipline: "başladığımı bitirməyi", independence: "öz yolumu özüm seçməyi", family: "süfrəni dağıtmamağı", social: "insanları bir yerə yığmağı", loyalty: "sözümün üstündə durmağı", patience: "gözləməyi", confidence: "özümə inanmağı", risk: "bilinməyən yoldan qorxmamağı", forgiveness: "küsü uzatmamağı", responsibility: "yükü yerə qoymamağı", material: "hər qəpiyin qədrini bilməyi", confront: "haqsızlıq qarşısında susmamağı", sacrifice: "son tikəni bölməyi" };
function sxOthers(L = P) {
  const keep = P; P = L;
  try {
    const out = [], s = lifeSummary(), tr = P.tr || {}, kids = P.people.filter(p => p.role === "uşaq" && p.age >= 6);
    const word = P.g === "k" ? "Atam" : "Anam", wordL = sxLow(word);
    const topTr = Object.keys(SX_LOVE_TR).sort((a, b) => (tr[b] ?? 50) - (tr[a] ?? 50))[0];
    const lowTr = Object.keys(SOUL_TXT).sort((a, b) => (tr[a] ?? 50) - (tr[b] ?? 50))[0];
    const mem = (P.mem || []).filter(m => m.t && m.feel >= 2).sort((a, b) => b.feel - a.feel)[0];
    const jailed = !!(P.legal && (P.legal.record || []).some(r => r.verdict === "həbs")), fell = (P.fall || 0) >= 40, E = estate();
    // with love: the child closest to the parent (or else the closest person)
    const kid = kids.sort((a, b) => b.alive - a.alive || b.rel - a.rel)[0];
    const lover = kid || P.people.filter(p => !/müəllim|məşqçi|rəqib|komanda|sevgili|həyat yoldaşı/.test(p.role) || p.role === "həyat yoldaşı").sort((a, b) => b.alive - a.alive || b.rel - a.rel)[0];
    if (lover) {
      const W = kid ? word : P.name, Wl = kid ? wordL : P.name;
      const t = [`${kid ? `${W} haqqında soruşanda` : `${P.name} haqqında soruşanda`} əvvəlcə ${SX_LOVE_TR[topTr]} yadıma düşür.`];
      t.push(s.became && !/məktəbli|tələbə|işsiz/.test(s.became) ? `İnsanlar ${dat(Wl)} «${sxLow(s.became)}» deyirdi${P.fame >= 40 ? ", hamı tanıyırdı" : ""}. Mənim üçünsə ${kid ? `sadəcə ${wordL} idi` : "sadəcə doğma bir insan idi"}.` : `Böyük vəzifələri olmadı. Amma bizim evdə ən vacib adam ${kid ? wordL : "o"} idi.`);
      if (jailed || fell) t.push(`Pis illəri də oldu${jailed ? ", hətta həbs də gördü" : ""}. O illəri xatırlayıram. Amma bağışlamışam, çünki qayıtmağı bacardı.`);
      if (mem) t.push(`Ən çox ${mem.age} yaşından danışırdı. Sevdiyi xatirə: «${mem.t.replace(/[.!]$/, "")}». Bunu danışanda gözləri işıqlanırdı.`);
      const heir = E.share > 0 && E.heirs.includes(lover);
      t.push(`${heir ? `Mənə ${fmtMoney(E.share)} miras qaldı. Amma əsl miras o deyil.` : "Mənə pul qoyub getmədi. Qoyub getdiyi daha ağırdır."} O mənə ${SX_LESSON[topTr]} öyrətdi.`);
      out.push({ who: lover.name, role: kid ? (kid.g === "k" ? "oğlu" : "qızı") : lover.role, tone: "love", title: kid ? `${gen(lover.name)} gözü ilə: «${word}»` : `${gen(lover.name)} gözü ilə`, text: t });
    }
    // with a grudge: the worst relationship of the life
    const foe = P.people.filter(p => p !== lover && p.age >= 12 && p.role !== "nəvə").sort((a, b) => (a.rel - (a.b ? a.b.m / 3 : 0)) - (b.rel - (b.b ? b.b.m / 3 : 0)))[0];
    if (foe) {
      const why = foe.role.includes("həyat yoldaşı") ? "Mənə verdiyi sözləri tutmadı. Bir yastığa baş qoyduq, amma ayrı-ayrı yuxular gördük."
        : foe.role.includes("sevgi") ? "Məni bir gün dayandığı yerdə qoyub getdi. İzahat da vermədi."
        : ["ana", "ata"].includes(foe.role) ? "Övladım idi, amma uzaq övlad. Zəng gözlədiyim bayramlar çox oldu."
        : ["qardaş", "bacı"].includes(foe.role) ? "Bir evdə böyüdük, amma bir süfrədə otura bilmədik."
        : foe.role === "uşaq" ? "Mənim valideynim idi. Amma ən çox ehtiyacım olanda yanımda olmadı."
        : foe.role === "rəqib" ? "İllərlə yolumu kəsdi. Mən bir addım atanda o iki addım atırdı, özü də mənim üstümdən."
        : foe.role.includes("dost") ? "Dost dedim. Dar günümdə isə telefonu söndürülü idi." : "Onunla aramızda nə olduğunu ikimiz bilirdik. İndi bir nəfər bilir.";
      const jab = jailed ? "Məhkəmə qərarını hamı unutdu, mən unutmadım." : fell ? "Özünü də aşağı çəkdi, yanındakıları da." : s.money > 300000 ? "Pulunu saydı, insanları saymadı." : !P.jobs.length && !P.job && P.age > 30 ? "Ömrü boyu bir işin qulpundan yapışmadı." : `Hamı deyir ki, ${SOUL_TXT[topTr][0]}. Mən isə başqa şey gördüm: ${SOUL_TXT[lowTr][1]}.`;
      const end = foe.rel < 20 ? "Məzarına getmədim. Getməyəcəyəm də." : "Amma… vida mərasimində arxa sırada mən də vardım. Heç kimə demədim.";
      out.push({ who: foe.name, role: foe.role, tone: "grudge", title: `${gen(foe.name)} gözü ilə`, text: [`Hamı ${acc(P.name)} yaxşı xatırlayır. Mən isə başqa cür.`, why, jab, end] });
    }
    return out;
  } finally { P = keep; }
}

// ---------------- 8. Real təqvim ----------------
const SX_CAL = {
  novruz: { icon: "🔥", title: "Novruz bayramı", fx: { happy: 5, health: 1 }, rel: 4, t: [
    n => `Bu gün təqvimdə — sənin telefonunda da — Novruzdur. ${n} də bayramı qeyd edir: tonqalın üstündən tullanır, səməninin yanında şam yandırır.`,
    n => `Real dünyada Novruzdur və ${n} də bunu hiss edir: qapıların ağzına papaq atılır, süfrədə şəkərbura, paxlava, rəngli yumurtalar.`] },
  yeniil: { icon: "🎆", title: "Yeni il", fx: { happy: 4 }, rel: 3, t: [
    n => `Sənin dünyanda Yeni il gəlir. ${n} də pəncərədən fişənglərə baxır və gələn il üçün bir arzu tutur.`,
    n => `Bu gecə real təqvimdə il dəyişir. ${n} də masa arxasında, saat on ikini gözləyir. Yeni il mübarək!`] },
  adgunu: { icon: "🎂", title: "Ad günü", fx: { happy: 7, looks: 1 }, rel: 5, t: [
    n => `Bu gün təsadüf deyil: real təqvimdə də ${gen(n)} ad günüdür! Telefonda təbriklər, masada şam. Ad günün mübarək, ${n}!`,
    n => `Saatlar eyni günü göstərir: həm sənin dünyanda, həm ${gen(n)} dünyasında bu gün ad günüdür. Kimsə qapını döyür, əlində tort var.`] }
};
function sxCalendar(now = new Date()) {
  if (!P || !P.birth) return [];
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate(), b = Cal.toYMD(P.birth), out = [];
  if (m === 3 && (d === 20 || d === 21)) out.push(["novruz", y]);
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) out.push(["yeniil", m === 12 ? y + 1 : y]);
  if (b.m === m && b.d === d) out.push(["adgunu", y]);
  return out.map(([k, yr]) => {
    const C = SX_CAL[k], key = k + ":" + yr;
    return { key, k, icon: C.icon, title: C.title, text: C.t[sxHash(P.seed + key) % C.t.length](P.name), fx: C.fx, rel: C.rel };
  });
}
// applies each real-date celebration once per life and per year; returns what was applied
function sxCalendarApply(now = new Date()) {
  if (!P || !P.alive) return [];
  const sx = P.sx = P.sx || { v: 1, clues: 0, react: {}, cal: {} }; sx.cal = sx.cal || {};
  const out = [];
  for (const c of sxCalendar(now)) {
    if (sx.cal[c.key] != null) continue;
    sx.cal[c.key] = P.age;
    const changes = apply(c.fx);
    for (const p of P.people) if (p.alive && ["ana", "ata", "həyat yoldaşı", "uşaq", "nəvə", "qardaş", "bacı", "dost"].includes(p.role)) p.rel = clamp(p.rel + c.rel);
    log(`${c.icon} ${c.title}: real təqvimlə eyni gün. Ailə bir yerə yığıldı.`);
    out.push(Object.assign({ changes }, c));
  }
  return out;
}

// ---------------- UI (index.html calls these; sheet/esc/fxChips live there) ----------------
function surpriseCalendarUI() {
  const got = sxCalendarApply(); if (!got.length) return;
  save();
  const s = sheet(`<div class="ribbon"><span>Real təqvim</span></div>${got.map(c => `<div class="big" aria-hidden="true">${c.icon}</div><h3 style="text-align:center;margin:0 0 6px">${esc(c.title)}</h3><p class="q">${esc(c.text)}</p><div class="fx">${fxChips(c.changes)}</div>`).join("")}<button class="btn close">Bayramınız mübarək!</button>`, "t-rare");
  s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
}
const sxCard = (title, body, extra = "") => `<div class="card sx-card" style="text-align:left;margin-bottom:12px"${extra}><h3 style="font-size:18px;margin-bottom:8px">${title}</h3>${body}</div>`;
const sxP = (t, st = "") => `<p style="margin:6px 0;${st}">${esc(t)}</p>`;
function sxLetterLines(L = P) {
  const l = L.sx && L.sx.letter; if (!l) return null;
  const keep = P; P = L;
  try {
    const wish = l.w === "is" ? SX_WISH.is(l.dream || "bir peşə sahibi") : SX_WISH[l.w];
    const m = sxLetterMatch(), lines = [`${l.age} yaşında yazmışdın: «${wish}»`];
    if (l.at50) lines.push(`Məktub ${l.age + 32} yaşında gəldi. ${SX_MATCH_T[l.at50]}`);
    else lines.push(`Məktub 50 yaşında gəlməli idi. Poçtalyon zərfi ailəyə verdi. Onu sənin əvəzinə başqaları oxudu. ${m ? SX_MATCH_T[m.m].replace("Oxuyub gülümsədin", "Oxuyub gülümsədilər").replace("Bir az fikrə getdin", "Bir az fikrə getdilər").replace("Uzun müddət pəncərədən baxdın", "Uzun müddət susdular") : ""}`);
    return lines;
  } finally { P = keep; }
}
function surpriseEndHtml() {
  const R0 = sxReveal(), heirs = sxHeirs(), let0 = sxLetterLines(), cached = P.sx && P.sx.alt !== undefined;
  let h = "";
  if (R0) h += sxCard(`🗝️ Ömür boyu sirr: ${esc(R0.title)}`, `<p class="small muted" style="margin:0 0 6px">${R0.clues} iz · kimlik yalnız indi açılır</p>${R0.lines.map(t => sxP(t, "font-style:italic")).join("")}`);
  h += sxCard("🔀 Başqa yol", `<div id="sxAlt">${cached ? sxAltHtml(P.sx.alt) : `<p class="muted" style="margin:0">Eyni gün, eyni ailə, eyni ad… Həyat bir qərar fərqli olsaydı necə gedərdi, hesablanır<span class="sx-dots">…</span></p>`}</div>`);
  if (let0) h += sxCard("✉️ Gələcəyə məktub", let0.map(t => sxP(t)).join(""));
  if (heirs.length) h += sxCard("🌱 Hekayə davam edə bilər", `<p class="small muted" style="margin:0 0 8px">Övladın sənin soyadını, mirasını, adını-sanını və köhnə hesablarını götürüb öz həyatına başlayır.</p>${heirs.map(k => `<button class="btn" data-sxkid="${esc(k.id)}" style="width:100%;margin-top:6px">${k.g === "k" ? "👨" : "👩"} ${esc(k.name)} ilə davam et · ${k.age} yaş</button>`).join("")}`);
  return h;
}
function sxAltHtml(a) { const t = sxAltStory(a); return t.length ? t.map((x, i) => sxP(x, i === 0 ? "font-style:italic" : "")).join("") : `<p class="muted" style="margin:0">Bu həyatda geri dönüb dəyişiləsi bir yol ayrıcı tapılmadı. Bəlkə də elə belə olmalı idi.</p>`; }
function surpriseEndBind(go) {
  if (typeof DB !== "undefined") DB.listArchive().then(surpriseArchive).catch(() => {});
  document.querySelectorAll("[data-sxkid]").forEach(b => b.onclick = () => {
    const k = P.people.find(p => p.id === b.dataset.sxkid); if (!k) return;
    if (!confirm(`${k.name} ilə yeni həyata başlansın? Bu həyat kitab kimi arxivdə qalacaq.`)) return;
    P.endSeen = true; save(true); sxContinueAs(k.id); if (typeof DB !== "undefined") DB.setMeta("active", P.id); go();
  });
  const box = document.getElementById("sxAlt");
  if (box && !(P.sx && P.sx.alt !== undefined)) { const me = P; sxAltLifeAsync(a => { const el = document.getElementById("sxAlt"); if (el && P === me) el.innerHTML = sxAltHtml(a); }); }
}
function surpriseBookHtml() {
  const sec = (t, body) => `<section class="bk-an"><h3>${t}</h3>${body}</section>`;
  const o = sxOthers(), R0 = sxReveal(), a = sxAltLife(), let0 = sxLetterLines();
  let h = "";
  if (o.length) h += sec("Kitabı başqaları yazır", `<p class="small" style="color:var(--mut)">Eyni həyat, iki fərqli göz.</p>${o.map(x => `<h4>${x.tone === "love" ? "❤️" : "🖤"} ${esc(x.title)}</h4>${x.text.map(t => `<p${x.tone === "grudge" ? ' style="font-style:italic"' : ""}>${esc(t)}</p>`).join("")}`).join("")}`);
  if (a) h += sec("Başqa yol", sxAltStory(a).map(t => `<p>${esc(t)}</p>`).join(""));
  if (R0) h += sec(`Ömür boyu sirr: ${esc(R0.title)}`, R0.lines.map(t => `<p>${esc(t)}</p>`).join(""));
  if (let0) h += sec("Gələcəyə məktub", let0.map(t => `<p>${esc(t)}</p>`).join(""));
  return h;
}
