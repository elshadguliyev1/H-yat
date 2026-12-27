// ---------- Expansion 3.0: hidden psychological profile, joyful activities, the final scene and "Sən necə insan idin?" ----------
// Traits move with context: doing good when it is costly counts more, repeating your habit counts less,
// acting against your strong habit counts as a turning point. Nothing here is a test or a diagnosis.
const SOUL_GOOD = new Set(["empathy", "honesty", "loyalty", "forgiveness", "responsibility", "sacrifice", "patience"]);
function traitHit(k, v) {
  if (!P.tr) P.tr = {};
  const cur = P.tr[k] == null ? 50 : P.tr[k];
  let f = 0.8 + R() * 0.4;                                                     // the same choice never weighs exactly the same
  if (v > 0 && SOUL_GOOD.has(k) && (P.money < 1000 || P.st.happy < 40)) f *= 1.4; // kindness when it is hard
  if ((cur > 70 && v > 0) || (cur < 30 && v < 0)) f *= 0.6;                     // a habit barely moves you
  if ((cur > 70 && v < 0) || (cur < 30 && v > 0)) { f *= 1.3; (P.trTurn = P.trTurn || []).push({ age: P.age, k, up: v > 0 }); if (P.trTurn.length > 30) P.trTurn.shift(); }
  P.tr[k] = clamp(Math.round(cur + v * f));
  const L = (P.trLog = P.trLog || {})[k] = P.trLog[k] || { p: 0, n: 0 };
  if (v > 0) L.p++; else if (v < 0) L.n++;
  const dec = Math.floor(P.age / 10) * 10; P.trSnap = P.trSnap || {}; if (!P.trSnap[dec]) P.trSnap[dec] = Object.assign({}, P.tr);
}
const nudge = o => { if (typeof actK !== "undefined" && actK < 1 && R() > actK * actK) return; for (const [k, v] of Object.entries(o)) traitHit(k, v); };
const soon = (ev, months) => { if (!Interp.byId(ev) || P.sched.some(s => s.event === ev)) return; P.sched.push({ event: ev, day: Cal.addMonths(P.day, months || 1) }); P.sched.sort((a, b) => a.day - b.day); };
const remember = (tag, feel, t) => (P.mem = P.mem || []).push({ tag, age: P.age, day: P.day, feel, t });
const freeNow = () => !inPrison() && !(P.army && !P.army.done);
const anyRole = rs => rs.find(r => person(r));
let soulMsg = "";

// ---------- new activities (age, money, relations, health and the situation decide what is offered) ----------
const SOUL_ACTIONS = [
  { id: "s_futbol_g", t: "Dostlarla futbol oyna", icon: "⚽", min: 10, max: 25, if: () => freeNow() && P.st.health > 30, fx: () => ({ fitness: rnd(2, 5), happy: rnd(3, 7) }),
    r: () => chance(0.08) ? (apply({ health: -6 }), "Sürüşüb ayağını burxdun. Bir həftə topallayıb gəzdin, amma qol da sənin idi.") : chance(0.15) ? "Qapıçı olmaq istəmirdin, səni qapıya qoydular. Üç qol buraxdın, bir penalti tutdun və bütün həftə o penaltini danışdın." : pick(["Məktəbin arxasındakı meydançada qaranlıq düşənə qədər oynadınız.", "Top qonşunun eyvanına düşdü. Qaçan sən oldun, danlanan da sən.", "Uduzan komanda hamıya dondurma aldı. Uduzan siz idiniz."]),
    after: () => { relAdd("dost", 3); nudge({ social: 1 }); } },
  { id: "s_restoran", t: "Dostlarla restorana get", icon: "🍽️", min: 18, cost: 60, if: () => freeNow() && !!person("dost"), fx: () => ({ happy: rnd(4, 8) }),
    r: () => pick([`${who("dost")} hesabı ödəmək üçün “cüzdanım maşında qalıb” dedi. Maşını yoxdur.`, "Kabab gec gəldi, söhbət isə erkən başladı. Gecə yarısı ofisiant da sizə qoşuldu.", "Köhnə məktəb hekayələri. Biri ağlayana qədər güldü."]),
    after: () => { relAdd("dost", 5); nudge({ social: 1 }); } },
  { id: "s_karaoke", t: "Karaoke və əyləncə gecəsi", icon: "🎤", min: 18, max: 60, cost: 40, if: freeNow, fx: () => ({ happy: rnd(5, 9) }),
    r: () => P.tal.music > 60 ? "Mikrofonu götürəndə zal susdu. Mahnı bitəndə ayağa qalxdılar." : pick(["Mahnını yarıda unutdun, amma bütün zal sənin yerinə oxudu.", "Dostlar səni Rəşid Behbudovun mahnısına yazdırdılar. Bu, cinayət idi. Sən isə cəsarətlə oxudun."]),
    after: () => { nudge({ confidence: 2 }); if (chance(0.06)) soon("x3_karaoke_viral", 1); } },
  { id: "s_adgunu", t: "Ad günü təşkil et", icon: "🎂", min: 8, cost: 120, if: () => freeNow() && !!anyRole(["dost", "həyat yoldaşı", "uşaq", "ana"]), fx: () => ({ happy: rnd(5, 9) }),
    r: () => { const r = anyRole(["uşaq", "həyat yoldaşı", "dost", "ana"]); const n = who(r); return pick([`${n} üçün sürpriz ad günü: şarlar, tort və qapı açılanda bir qışqırıq. ${n} əvvəl qorxdu, sonra ağladı.`, `${n} üçün kiçik masa qurdun. Şamları üfürəndə bir arzu tutdu və sənə baxdı.`]); },
    after: () => { const r = anyRole(["uşaq", "həyat yoldaşı", "dost", "ana"]); relAdd(r, 8); nudge({ empathy: 1, responsibility: 1 }); } },
  { id: "s_toy", t: "Toya və ya nişana get", icon: "💐", min: 16, cost: 100, if: freeNow, fx: () => ({ happy: rnd(3, 7) }),
    r: () => (P.age < 35 && !person("sevgili") && !person("həyat yoldaşı") && chance(0.07)) ? (addPerson("sevgili", P.g === "k" ? "q" : "k", P.age + rnd(-3, 2)), `Toyda eyni masada oturduğun ${who("sevgili")} ilə səhərə qədər mesajlaşdınız. Bu toy sənin üçün də bir başlanğıc oldu.`) : pick(["Qohumun toyunda yallıya ilk sən başladın, son sən çıxdın.", "Nişanda üzük qutusu itdi. Qırx nəfər yeri axtardı. Qutu bəyin öz cibindən çıxdı.", "Toyda aparıcı adını səhv dedi, amma sən yenə ayağa qalxıb rəqs etdin.", "Masada qonşu xala səni “yaxşı birisi ilə” tanış etmək üçün yarım saat danışdı."]),
    after: () => nudge({ social: 1, family: 1 }) },
  { id: "s_piknik_g", t: "Ailəvi piknik", icon: "🧺", min: 5, max: 25, if: () => freeNow() && !!anyRole(["ana", "ata"]), fx: () => ({ happy: rnd(4, 8) }),
    r: () => pick(["Şabranda çay kənarında manqal. Ata kababı yandırdı, ana günahı küləyə yazdı.", "Göygöldə dəmlənmiş samovar çayı. Hamı eyni fotoda gülür, bu nadir idi.", "Yolda maşın xarab oldu. Pikniki yolun kənarında etdiniz və bu, ən yaddaqalanı oldu."]),
    after: () => { relAdd("ana", 4); relAdd("ata", 4); nudge({ family: 2 }); } },
  { id: "s_deniz", t: "Dənizə get", icon: "🏖️", min: 6, if: () => freeNow() && P.st.health > 25, fx: () => ({ happy: rnd(4, 8), health: rnd(0, 2) }),
    r: () => pick(["Nardaran çimərliyi, isti qum, soyuq qarpız. Dünyada başqa heç nə yox idi.", "Dalğa çəkmə şərfini apardı. Bir uşaq üzüb gətirdi və 1 manat istədi.", "Gün batana qədər dənizə baxdın. Dəniz heç nə soruşmadı."]) },
  { id: "s_dost_seyahet", t: "Dostlarla səyahətə çıx", icon: "🚐", min: 18, max: 60, cost: 600, if: () => freeNow() && !!person("dost"), fx: () => ({ happy: rnd(8, 12) }),
    r: () => pick(["Lahıcda yolu azdınız, bir kənd evində gecələdiniz. Ev sahibi sizi oğlu kimi yedirtdi.", "Batumidə yağış üç gün kəsmədi. Siz də üç gün kart oynadınız və bu, ən gözəl səyahət oldu.", `${who("dost")} xəritəni tərs tutubmuş. Qəbələ əvəzinə Şəkiyə çıxdınız. Pis olmadı.`]),
    after: () => { relAdd("dost", 8); P.stats.countries++; nudge({ social: 1, risk: 1 }); remember("dost_seyahet_" + P.age, 3, "Dostlarla səyahət"); } },
  { id: "s_balig", t: "Balıq tut", icon: "🎣", min: 10, if: freeNow, fx: () => ({ happy: rnd(3, 6) }),
    r: () => chance(0.2) ? "Bütün gün bir dənə də tutmadın. Amma göl kənarında bir qoca ilə söhbət etdin və onun sözü yadında qaldı: “Balıq bəhanədir.”" : pick(["Üç xramulya tutdun. Evdə hamı səni ovçu kimi qarşıladı.", "Böyük bir sazan tutdun, şəkil çəkdirənə qədər qaçdı. Heç kim inanmadı."]),
    after: () => nudge({ patience: 2 }) },
  { id: "s_hobbi", t: "Yeni hobbi tap", icon: "🎨", min: 10, if: freeNow, fx: () => ({ happy: rnd(3, 6), smarts: rnd(0, 2) }),
    r: () => { const h = pick(["rəsm", "keramika", "foto", "gitara", "bağçılıq", "xalçaçılıq", "taxta oyma"]); (P.hobbies = P.hobbies || []).includes(h) || P.hobbies.push(h); return `Özünə yeni bir məşğuliyyət tapdın: ${h}. İlk iş əyri çıxdı, amma sənindir.`; },
    after: () => nudge({ discipline: 1, confidence: 1 }) },
  { id: "s_surpriz", t: "Sevdiyin insana sürpriz et", icon: "💝", min: 16, cost: 80, if: () => freeNow() && !!anyRole(["sevgili", "həyat yoldaşı"]), fx: () => ({ happy: rnd(4, 8) }),
    r: () => { const n = who(anyRole(["həyat yoldaşı", "sevgili"])); return chance(0.2) ? `${n} üçün evdə şam yeməyi hazırladın. Tüstü siqnalizasiyası işə düşdü. Qonşular da gəldi. ${n} gülməkdən ağladı.` : pick([`${n} işdən çıxanda qapıda gül ilə gözləyirdin. Utandı, amma bütün yol əlini buraxmadı.`, `${n}-in çoxdan istədiyi kitabı tapıb yastığın altına qoydun.`]); },
    after: () => { const r = anyRole(["həyat yoldaşı", "sevgili"]); relAdd(r, 9); for (const p of people(r)) bondHit(p, { y: 6, s: 3 }); nudge({ empathy: 1, loyalty: 1 }); } },
  { id: "s_valideyn", t: "Valideynlərini sevindir", icon: "🌻", min: 12, if: () => freeNow() && !!anyRole(["ana", "ata"]), fx: () => ({ happy: rnd(3, 6) }),
    r: () => P.age < 18 ? pick(["Anana xəbərsiz mətbəxi yığışdırdın. Anan bir söz demədi, sadəcə alnından öpdü.", "Atanın köhnə saatını təmirə verdin. Atan saatı qoluna taxanda gülümsədi."]) : pick(["Valideynlərini teatra apardın. Ata yarıda yatdı, ana bütün tamaşanı pıçıltı ilə şərh etdi.", "Onların evinin pəncərələrini dəyişdin. Ana qonşulara üç gün danışdı."]),
    after: () => { relAdd("ana", 7); relAdd("ata", 7); if (P.age >= 18) P.money -= Math.min(P.money, 150); nudge({ family: 2, empathy: 1 }); } },
  { id: "s_park", t: "Uşağını əyləncə parkına apar", icon: "🎡", min: 20, cost: 50, if: () => freeNow() && people("uşaq").some(k => k.age >= 3 && k.age <= 13), fx: () => ({ happy: rnd(5, 9) }),
    r: () => { const k = people("uşaq").find(x => x.age >= 3 && x.age <= 13); return pick([`${k.name} çərxi-fələkdə əlini bərk sıxdı: “Qorxmuram, sadəcə sən qorxmayasan deyə tuturam.”`, `${k.name} pambıq konfeti saçına yapışdırdı. Evə qədər güldünüz.`, `${k.name} üç dəfə eyni attraksiona mindi. Dördüncüdə sən də mindin və başın fırlandı.`]); },
    after: () => { for (const k of people("uşaq").filter(x => x.age <= 13)) k.rel = clamp(k.rel + 8); nudge({ family: 2 }); if (chance(0.25)) remember("park_" + P.age, 3, "Övladınla əyləncə parkı"); } },
  { id: "s_kohne_dost", t: "Köhnə dostla görüş", icon: "🫂", min: 22, if: () => freeNow() && P.people.some(p => p.role === "dost" && p.alive), fx: () => ({ happy: rnd(4, 8) }),
    r: () => { const d = P.people.filter(p => p.role === "dost" && p.alive).sort((a, b) => a.rel - b.rel)[0]; return `${d.name} ilə illər sonra eyni çayxanada oturdunuz. Söhbət düz qaldığınız yerdən başladı.`; },
    after: () => { const d = P.people.filter(p => p.role === "dost" && p.alive).sort((a, b) => a.rel - b.rel)[0]; if (d) { d.rel = clamp(d.rel + 15); bondHit(d, { y: 10, m: -10 }); } nudge({ loyalty: 2 }); } },
  { id: "s_xeyriyye_t", t: "Xeyriyyə tədbirində könüllü ol", icon: "🤲", min: 14, if: freeNow, fx: () => ({ happy: rnd(3, 6) }),
    r: () => pick(["Qocalar evində bütün günü nərd oynadın. Bir nənə səni nəvəsi zənn etdi, düzəltmədin.", "Uşaq evində şənlik təşkil etdiniz. Bir uşaq gedəndə ayağını qucaqladı.", "Qan ianəsi aksiyasında iştirak etdin. Bir neçə həftə sonra sms gəldi: “Qanınız kiminsə həyatını xilas etdi.”"]),
    after: () => { nudge({ empathy: 2, sacrifice: 1 }); P.tal.social = clamp(P.tal.social + 1); } },
  { id: "s_qohum", t: "Qohumlarla münasibəti düzəlt", icon: "📞", min: 20, if: () => freeNow() && P.people.some(p => p.alive && p.rel < 45 && ["qardaş", "bacı", "ana", "ata", "nənə", "baba", "uşaq"].includes(p.role)), fx: () => ({ happy: rnd(1, 5) }),
    r: () => { const p = P.people.filter(x => x.alive && x.rel < 45 && ["qardaş", "bacı", "ana", "ata", "nənə", "baba", "uşaq"].includes(x.role)).sort((a, b) => a.rel - b.rel)[0]; soulMsg = p.name; return chance(0.6) ? `${p.name}-ə zəng etdin. Əvvəl soyuq cavab verdi. Sonra danışdınız və bir saat necə keçdi, bilmədiniz.` : `${p.name} telefonu açmadı. Mesaj yazdın: “Darıxmışam.” Cavab hələ gəlmədi, amma oxundu.`; },
    after: () => { const p = P.people.find(x => x.name === soulMsg && x.alive); soulMsg = ""; if (p) { p.rel = clamp(p.rel + rnd(5, 18)); bondHit(p, { m: -12 }); } nudge({ forgiveness: 2, family: 1 }); } },
  { id: "s_tanis", t: "Yeni insanlarla tanış ol", icon: "👋", min: 16, if: freeNow, fx: () => ({ happy: rnd(2, 6) }),
    r: () => { const ok = chance(0.35 + P.tal.social / 250); if (ok) { addPerson("dost", pick(["k", "q"]), P.age + rnd(-5, 5)); return `Kitab klubunda ${P.people[P.people.length - 1].name} ilə tanış oldun. Eyni kitabı fərqli səbəbdən sevirdiniz.`; } return "Tədbirdə hamı telefona baxırdı. Sən də baxdın. Amma bir nəfərlə gözləriniz rastlaşdı və ikiniz də güldünüz."; },
    after: () => nudge({ social: 2, confidence: 1 }) },
  { id: "s_yaris", t: "İdman yarışına qatıl (marafon, turnir)", icon: "🏅", min: 14, max: 65, cost: 30, if: () => freeNow() && P.st.health > 40, fx: () => ({ fitness: rnd(2, 5) }),
    r: () => { const good = R() < (P.st.fitness + P.tal.sport) / 220; if (good) { apply({ happy: 9, fame: 0.3 }); return "Bakı marafonunda finişə ilk yüzlükdə çatdın. Medal kiçikdir, amma ağırdır."; } apply({ happy: 3 }); return "Yarı yolda nəfəsin kəsildi, amma finişə yeriyərək çatdın. Bir qadın sənə su uzatdı: “Ən çətini bitirməkdir.”"; },
    after: () => nudge({ discipline: 2, courage: 1 }) },
  { id: "s_lotereya", t: "Lotereya bileti al", icon: "🎟️", min: 18, cost: 10, if: freeNow, fx: () => ({}),
    r: () => { const x = R(); if (x < 0.0001) { P.money += 25000; apply({ happy: 15 }); remember("lotereya_uddu", 4, "Lotereyada böyük uduş"); return "Rəqəmlər bir-bir tutdu. 25 000 manat! Əllərin titrəyirdi, bileti üç dəfə yoxladın."; } if (x < 0.05) { P.money += 50; return "50 manat uddun. Dostlara çay pulu çıxdı."; } return pick(["Bir rəqəm qaldı. Həmişə bir rəqəm qalır.", "Heç nə. Amma bileti qırana qədər beş dəqiqə milyonçu idin."]); },
    after: () => { nudge({ risk: 1 }); P.flags.lotereyaSay = (P.flags.lotereyaSay || 0) + 1; } },
  { id: "s_biznes", t: "Öz kiçik biznesini aç", icon: "🏪", min: 22, max: 65, cost: 6000, if: () => freeNow() && !P.assets.some(a => a.type === "biznes"), fx: () => ({ happy: 4 }),
    r: () => { soulMsg = pick(["kiçik qəhvəxana", "çiçək dükanı", "telefon təmiri emalatxanası", "şirniyyat sexi", "uşaq paltarı mağazası"]); return `${soulMsg[0].toUpperCase() + soulMsg.slice(1)} açdın. İlk müştəri qonşun oldu, borca aldı.`; },
    after: () => { const k = soulMsg || "kiçik dükan"; soulMsg = ""; P.assets.push({ type: "biznes", kind: "magaza", t: `Öz biznesin: ${k}`, value: 6000, since: P.age }); soon("x3_biz_il", 12); nudge({ risk: 3, independence: 3, courage: 2 }); } },
  // ---- own ideas
  { id: "s_muellim", t: "Köhnə müəlliminə baş çək", icon: "🧑‍🏫", min: 20, if: freeNow, fx: () => ({ happy: rnd(4, 7) }),
    r: () => pick(["Müəllimən səni qapıda tanıdı: “Sən o yazını yazan uşaqsan!” Hansı yazını, yadında deyil. Onun yadındadır.", "Riyaziyyat müəllimin indi təqaüddədir, pomidor əkir. Səni məsələ ilə qarşıladı. Həll edə bilmədin."]),
    after: () => nudge({ loyalty: 1, family: 1 }) },
  { id: "s_nene_baba", t: "Nənə-babana baş çək", icon: "👵", min: 8, max: 40, if: () => freeNow() && !!anyRole(["nənə", "baba"]), fx: () => ({ happy: rnd(3, 6) }),
    r: () => { const r = anyRole(["nənə", "baba"]); return pick([`${who(r)} sənə köhnə hekayələr danışdı. Bu dəfə qulaq asdın, axıra qədər.`, `${who(r)} cibinə gizlicə pul qoydu: “Ananga demə.”`, `${who(r)} ilə həyətdə tut yığdınız. Əllərin bənövşəyi oldu.`]); },
    after: () => { relAdd("nənə", 6); relAdd("baba", 6); nudge({ family: 2, patience: 1 }); if (chance(0.3)) remember("nene_baba_" + P.age, 3, "Nənə-baba evində bir gün"); } },
  { id: "s_gundelik", t: "Gündəlik yaz", icon: "📓", min: 11, fx: () => ({ happy: rnd(2, 4) }),
    r: () => pick(["Bu gün nə hiss etdiyini yazdın. Yazdıqca bir az yüngülləşdi.", "Gündəliyə illər sonra oxumaq üçün bir məktub yazdın: “Gələcək mən, yadında saxla...”"]),
    after: () => nudge({ honesty: 1, patience: 1 }) },
  { id: "s_reqs", t: "Rəqs kursuna yazıl", icon: "💃", min: 14, max: 70, cost: 50, if: freeNow, fx: () => ({ fitness: rnd(1, 3), happy: rnd(3, 6), looks: 1 }),
    r: () => pick(["Tanqo dərsində partnyorunun ayağını dörd dəfə tapdaladın. Beşincidə o, sənin ayağını tapdaladı. Barışdınız.", "Milli rəqs kursunda müəllim dedi: “Qollarını qartal kimi aç.” Sən toyuq kimi açdın. Amma xoşbəxt idin."]),
    after: () => nudge({ confidence: 2 }) },
  { id: "s_yemek", t: "Yeni yemək bişir", icon: "🥘", min: 12, if: freeNow, fx: () => ({ happy: rnd(2, 6) }),
    r: () => chance(0.3) ? "Reseptdə “bir stəkan duz” yazmışdı. Çay qaşığı imiş. Yemək dənizə bənzədi." : pick(["Lənkəran ləvəngisi bişirdin. Evdə hamı ikinci boşqab istədi.", "İlk dəfə xəngəl kəsdin. Formasız oldu, dadı isə nənənin xəngəlinə oxşadı."]),
    after: () => { relAdd("həyat yoldaşı", 3); nudge({ patience: 1, responsibility: 1 }); } },
  { id: "s_dag", t: "Dağa yürüşə çıx (Şahdağ, Laza)", icon: "⛰️", min: 14, max: 65, cost: 70, if: () => freeNow() && P.st.health > 45, fx: () => ({ fitness: rnd(3, 6), happy: rnd(5, 8) }),
    r: () => pick(["Lazada şəlalənin altında dayandın. Su o qədər soyuq idi ki, bütün dərdlər yaddan çıxdı.", "Zirvəyə az qalmış duman çökdü. Qayıtdınız. Bələdçi dedi: “Dağ qaçmır, gələn il gələrsiz.”"]),
    after: () => nudge({ courage: 2, discipline: 1 }) },
  { id: "s_sahmat", t: "Şahmat klubuna get", icon: "♟️", min: 7, max: 30, if: freeNow, fx: () => ({ smarts: rnd(2, 4), happy: rnd(1, 3) }),
    r: () => pick(["Bir uşağa uduzdun. Uşaq səkkiz yaşında idi. Sonra sənə necə uduzduğunu izah etdi.", "Turnirdə üç oyun qazandın. Məşqçi dedi: “Səbir sənin ən güclü fiqurundur.”"]),
    after: () => nudge({ patience: 2, discipline: 1 }) },
  { id: "s_konsert", t: "Konsertə get", icon: "🎶", min: 14, cost: 60, if: freeNow, fx: () => ({ happy: rnd(5, 9) }),
    r: () => pick(["Muğam gecəsi. Xanəndə “Segah”ı oxuyanda zalın yarısı gözlərini sildi.", "Rok konsertində səsin batdı. Ertəsi gün işdə ancaq pıçıltı ilə danışdın."]) },
  { id: "s_agac", t: "Ağac ək", icon: "🌱", min: 8, if: freeNow, fx: () => ({ happy: rnd(2, 5) }),
    r: () => { (P.trees = P.trees || []).push(P.age); return P.trees.length > 1 ? `Bu, sənin ${P.trees.length}-cü ağacındır. ${P.trees[0]} yaşında əkdiyin ilk ağac artıq kölgə salır.` : "Həyətdə bir tut ağacı əkdin. Kim bilir, onun kölgəsində kimlər oturacaq."; },
    after: () => nudge({ responsibility: 1, patience: 1 }) },
  { id: "s_qonsu", t: "Qonşulara kömək et", icon: "🧰", min: 12, if: freeNow, fx: () => ({ happy: rnd(2, 5) }),
    r: () => pick(["Qonşu nənənin kranını təmir etdin. Səni üç banka mürəbbə ilə yola saldı.", "Binanın girişini birlikdə rənglədiniz. Rəng bir az əyri çıxdı, amma qonşular ilk dəfə bir yerə yığışdı.", "Qonşunun uşağına riyaziyyat izah etdin. O, sabah “5” aldı və sənə şəkil çəkdi."]),
    after: () => nudge({ empathy: 1, responsibility: 1, social: 1 }) },
  { id: "s_album", t: "Köhnə foto albomlarını vərəqlə", icon: "📸", min: 25, fx: () => ({ happy: rnd(1, 5) }),
    r: () => { const m = (P.mem || []).filter(x => x.feel >= 2 && x.age < P.age - 5); if (m.length) { const x = pick(m); return `Bir şəkildə ${x.age} yaşın var. “${x.t}”. O günün qoxusu belə yadına düşdü.`; } const g = P.people.filter(p => !p.alive); return g.length ? `${pick(g).name}-in şəkli albomdan düşdü. Uzun müddət əlində tutdun.` : "Uşaqlıq şəkillərinə baxıb güldün: o saç düzümü kimin fikri idi?"; },
    after: () => nudge({ family: 1 }) },
  { id: "s_dil", t: "Xarici dil öyrən", icon: "🗣️", min: 10, max: 65, cost: 40, if: freeNow, fx: () => ({ smarts: rnd(2, 4) }),
    r: () => pick(["İngilis dili dərsində “I am fine” cümləsini o qədər təkrarladın ki, özün də yaxşı oldun.", "Türk serialları sayəsində türk dilini artıq yarıya qədər bilirdin. Müəllim təəccübləndi."]),
    after: () => nudge({ discipline: 2 }) },
  { id: "s_gece", t: "Gecə balkonda ürək söhbəti", icon: "🌙", min: 20, if: () => freeNow() && !!anyRole(["həyat yoldaşı", "sevgili"]), fx: () => ({ happy: rnd(4, 7) }),
    r: () => { const n = who(anyRole(["həyat yoldaşı", "sevgili"])); return pick([`${n} ilə gecə saat ikiyə qədər danışdınız: uşaqlıq qorxuları, gələcək planları. Bir-birinizi yenidən tanıdınız.`, `${n} qəfil soruşdu: “Əgər yenidən başlasaydıq, məni yenə seçərdin?” Cavabı düşünmədən verdin.`]); },
    after: () => { const r = anyRole(["həyat yoldaşı", "sevgili"]); for (const p of people(r)) bondHit(p, { t: 4, y: 8, m: -4 }); relAdd(r, 5); nudge({ honesty: 1, loyalty: 1 }); } },
  { id: "s_heyvan", t: "Heyvan sığınacağına kömək et", icon: "🐈", min: 10, if: freeNow, fx: () => ({ happy: rnd(3, 6) }),
    r: () => pick(["Sığınacaqda bir pişik sənin qucağından düşmək istəmədi. Adını “Ümid” qoydular.", "İtləri gəzdirdin, daha doğrusu, itlər səni gəzdirdi."]),
    after: () => nudge({ empathy: 2 }) },
  { id: "s_ders_ver", t: "Ehtiyacı olan uşağa pulsuz dərs ver", icon: "📚", min: 18, if: () => freeNow() && P.st.smarts > 55, fx: () => ({ happy: rnd(3, 6) }),
    r: () => pick(["Həftədə iki dəfə qonşu oğlana riyaziyyat. Bir il sonra o, olimpiadada üçüncü oldu və sənə zəng etdi.", "Sənin şagirdin universitetə qəbul olundu. Anası qapına pakhlava gətirdi."]),
    after: () => { nudge({ sacrifice: 2, responsibility: 1 }); if (chance(0.2)) remember("sagird_" + P.age, 3, "Pulsuz dərs verdiyin uşaq uğur qazandı"); } }
];
for (const a of SOUL_ACTIONS) if (!ACTIONS.some(x => x.id === a.id)) ACTIONS.splice(ACTIONS.length - 1, 0, a); // keep "Dincəl" last

// ---------- the final scene: a death that fits the life ----------
function finalScene() {
  const alive = r => P.people.filter(p => p.role === r && p.alive);
  const sp = alive("həyat yoldaşı")[0], kids = alive("uşaq"), grand = alive("nəvə"), friends = alive("dost");
  const mem = (P.mem || []).slice().sort((a, b) => b.feel - a.feel || a.age - b.age)[0];
  const cause = String(P.cause || "");
  const out = [];
  if (P.age < 30) out.push(`Hər şey çox tez bitdi. ${P.age} yaş: planlar, yarımçıq mesajlar, sabaha saxlanılan sözlər. Ondan sonra otağında hələ uzun müddət heç nəyə toxunmadılar.`);
  else if (/qəza|qətl|həbs|döyüş|ürək/.test(cause)) out.push(`Ölüm xəbərdarlıq etmədi. Səhər hər şey adi idi: çay, telefon, tələsik bir “gəlirəm”. Axşam isə o qapı bir daha açılmadı.`);
  else if (sp && kids.length) out.push(`Son gün ${sp.name} əlini tutmuşdu. Otaqda ${kids.length > 1 ? "övladlarının səsi" : "övladının səsi"}${grand.length ? ", qapı arxasında nəvələrin pıçıltısı" : ""} vardı. Heç kim böyük sözlər demədi. Lazım da deyildi.`);
  else if (kids.length) out.push(`Son günlərdə ${kids.map(k => k.name).slice(0, 2).join(" və ")} növbə ilə yanında qaldı. Bir gecə gözlərini açıb gülümsədi, sanki uzaqda tanış bir səs eşitmişdi.`);
  else if (sp) out.push(`${sp.name} çarpayının yanında oturub köhnə bir mahnını zümzümə edirdi. O, mahnının sonunu eşitmədi. Amma son anında gülümsəyirdi.`);
  else if (friends.length) out.push(`Ailəsi yox idi, amma tək deyildi. ${friends[0].name} hər gün gəlirdi, çay gətirirdi, köhnə zarafatları təkrarlayırdı.`);
  else out.push(`Son illər sakit və tənha keçdi. Onu ilk qonşu xatırladı: “Neçə gündür çörək almağa çıxmır.” Sonra hamı onun nə qədər yaxşı insan olduğunu dedi. Gec dedilər.`);
  if (mem) out.push(`Gözlərini yumanda gördüyü son şəkil: ${mem.age} yaşı, ${mem.t.charAt(0).toLowerCase() + mem.t.slice(1)}.`);
  return out;
}

// ---------- "SƏN NECƏ İNSAN İDİN?" (a literary reading of choices; the numbers are game estimates) ----------
const SOUL_TXT = {
  empathy: ["başqasının ağrısını öz ağrısı kimi hiss edirdi", "başqalarının hisslərinə uzaqdan baxırdı"],
  honesty: ["doğru sözü baha başa gələndə də deyirdi", "həqiqəti əyməkdə özünə bəhanə tapırdı"],
  courage: ["qorxanda da addım atırdı", "riskdən qaçırdı"],
  discipline: ["başladığını bitirirdi", "anlıq istəklərə uyurdu"],
  independence: ["öz yolunu özü seçirdi", "başqalarına söykənmədən qərar verə bilmirdi"],
  family: ["ailəni hər şeydən üstün tuturdu", "ailədən məsafə saxlayırdı"],
  social: ["insanlarla asan dil tapırdı", "kiçik və sakit dairəni seçirdi"],
  loyalty: ["verdiyi sözə və insanlara sadiq idi", "çətin anda tərəf dəyişə bilirdi"],
  patience: ["gözləməyi bacarırdı", "tələsik qərarlar verirdi"],
  confidence: ["özünə inanırdı", "özünə inanmaqda çətinlik çəkirdi"],
  risk: ["riski həyatın dadı sayırdı", "təhlükəsiz yolu seçirdi"],
  forgiveness: ["bağışlamağı bacarırdı", "küsünü illərlə daşıyırdı"],
  responsibility: ["yükü çiyninə götürürdü", "məsuliyyətdən yayınırdı"],
  material: ["maddi təhlükəsizliyə çox önəm verirdi", "pula az önəm verirdi"],
  confront: ["problemlə üzbəüz dayanırdı", "konfliktdən qaçırdı"],
  sacrifice: ["başqası üçün özündən keçirdi", "öz ehtiyaclarını önə qoyurdu"]
};
const SOUL_ARCH = [
  ["Qoruyucu", ["empathy", "sacrifice"], "Ətrafındakılar üçün sığınacaq idi: birinin dardan çıxması üçün öz rahatlığından keçirdi."],
  ["Ocaq bəkçisi", ["family", "loyalty"], "Onun dünyası ailəsi və sözünə sadiq qaldığı insanlar idi."],
  ["Macəraçı", ["courage", "risk"], "Həyatı qapı-qapı açıb gəzdi: bəzən qazandı, bəzən yıxıldı, amma heç vaxt evdə oturmadı."],
  ["Sütun", ["discipline", "responsibility"], "Hamı bilirdi ki, ona arxalanmaq olar. Yorulanda da yükü yerə qoymadı."],
  ["Tək yolçu", ["independence", "confidence"], "Öz yolunu özü çəkdi, kömək istəməyi az bacardı, amma heç kimə borclu qalmadı."],
  ["Məclisin ruhu", ["social", "confidence"], "Olduğu yerdə gülüş olurdu. İnsanlar onun yanında özlərini daha yaxşı hiss edirdi."],
  ["Doğru sözlü", ["honesty", "confront"], "Həqiqəti deyirdi, hətta otaq susanda da."],
  ["Səbirli ürək", ["forgiveness", "patience"], "İnciyirdi, amma kin saxlamırdı. Vaxtın yaraları sağaltdığına inanırdı."],
  ["Qurucu", ["material", "discipline"], "Daş üstünə daş qoydu: ev, iş, gələcək. Təhlükəsizlik onun sevgi dili idi."]
];
const SOUL_TRAITS = () => Object.keys(SOUL_TXT).filter(k => TRAITS[k]);
function soulReport() {
  const tr = P.tr || {}, keys = SOUL_TRAITS(), v = k => tr[k] == null ? 50 : tr[k];
  const arch = SOUL_ARCH.map(([n, ks, t]) => ({ n, t, s: (v(ks[0]) + v(ks[1])) / 2 })).sort((a, b) => b.s - a.s)[0];
  const archetype = arch.s >= 56 ? arch : { n: "Axtarışda olan", t: "Heç bir rola tam sığmadı: hər dövrdə özünü yenidən axtardı. Bu, onun zəifliyi də, gözəlliyi də idi." };
  const sorted = keys.slice().sort((a, b) => v(b) - v(a));
  const strengths = sorted.filter(k => v(k) >= 58).slice(0, 3).map(k => ({ k, t: TRAITS[k], v: v(k), txt: SOUL_TXT[k][0] }));
  const weak = sorted.slice().reverse().filter(k => v(k) <= 42).slice(0, 3).map(k => ({ k, t: TRAITS[k], v: v(k), txt: SOUL_TXT[k][1] }));
  if (v("sacrifice") >= 80) weak.push({ k: "sacrifice", t: TRAITS.sacrifice, v: v("sacrifice"), txt: "başqaları üçün yaşayarkən bəzən özünü unudurdu" });
  if (v("material") >= 80) weak.push({ k: "material", t: TRAITS.material, v: v("material"), txt: "təhlükəsizlik axtararkən bəzən sevinci sabaha saxlayırdı" });
  const relTxt = v("loyalty") >= 60 && v("forgiveness") >= 55 ? "İnsanlarla münasibətdə dərin və sadiq idi: az adamı yaxına buraxırdı, buraxdığını isə itirmirdi."
    : v("confront") >= 62 ? "Münasibətlərdə açıq danışırdı. Bu, bəzən incidirdi, amma heç kim onun arxasından danışdığını deyə bilməzdi."
    : v("confront") <= 38 ? "Mübahisədən qaçırdı. Sülh naminə çox şeyi içində saxladı və bəzi sözlər illərlə deyilməmiş qaldı."
    : v("social") >= 62 ? "Geniş dairədə özünü rahat hiss edirdi; dostları çox idi, amma ürəyini açdığı adam az idi."
    : "Münasibətlərdə ehtiyatlı və sakit idi: tələsmədən yaxınlaşır, tələsmədən uzaqlaşırdı.";
  const fp = P.fallPeak || 0;
  const hardTxt = v("confront") >= 60 && v("courage") >= 58 ? "Çətinlik gələndə qaçmırdı: üzünə baxır, dişini sıxır və qalxırdı."
    : v("patience") >= 60 ? "Çətin dövrlərdə səbirlə gözləyirdi. Fırtınanı keçirmək üçün dayanmağı bacarırdı."
    : fp >= 60 ? "Ağır günlərdə yolunu azdı. Kömək istəmək ona çox çətin gəlirdi."
    : v("confront") <= 40 ? "Çətinlik gələndə əvvəl geri çəkilir, sonra yavaş-yavaş geri qayıdırdı."
    : "Çətinliklərə hər dəfə fərqli cavab verdi: bəzən güclü, bəzən kövrək.";
  const log = P.trLog || {};
  const rep = Object.entries(log).map(([k, x]) => ({ k, n: Math.max(x.p, x.n), up: x.p >= x.n })).filter(x => TRAITS[x.k]).sort((a, b) => b.n - a.n)[0];
  const repeated = rep && rep.n >= 2 ? `Ən çox təkrarladığı davranış: ${SOUL_TXT[rep.k] ? SOUL_TXT[rep.k][rep.up ? 0 : 1] : TRAITS[rep.k]} (${rep.n} dəfə).` : "Davranışlarında bir qəlib yox idi: hər vəziyyətə yenidən baxırdı.";
  const neg = k => (log[k] || {}).n || 0;
  const contradiction = v("family") >= 60 && v("independence") >= 60 ? "Ailəsinə bağlı idi, amma azadlığından da keçə bilmirdi. Ömrü boyu bu iki ip arasında gərgin dayandı."
    : v("honesty") >= 60 && neg("honesty") >= 2 ? "Dürüstlüyü sevirdi, amma bir neçə dəfə özünə verdiyi sözü sındırdı. Bu xatirələr onu ən çox ağrıdanlar idi."
    : v("loyalty") >= 60 && neg("loyalty") >= 2 ? "Sadiqliyi müqəddəs sayırdı, amma ən çətin anda bir-iki dəfə tərəf dəyişdi."
    : v("empathy") >= 60 && v("material") >= 60 ? "Ürəyi başqaları üçün döyünürdü, əli isə pul kisəsini bərk tuturdu. İkisini də özünə izah edə bilirdi, amma tam yox."
    : v("courage") >= 60 && v("confidence") <= 42 ? "Cəsarətli addımlar atırdı, amma içində həmişə “mən bunu bacarmaram” deyən bir səs vardı."
    : v("forgiveness") >= 60 && (P.mem || []).some(m => /getmedi|gedilmedi/.test(m.tag)) ? "Bağışlamağı bacarırdı, amma ən vacib anda bir qapını döymədi."
    : "Böyük daxili ziddiyyəti görünmədi. Ya çox tarazlı idi, ya da ziddiyyətlərini heç kimə göstərmədi.";
  const turns = (P.trTurn || []).slice(-4).map(x => `${x.age} yaşında ${SOUL_TXT[x.k] ? (x.up ? "ilk dəfə " + SOUL_TXT[x.k][0] : "əvvəlkindən fərqli olaraq " + SOUL_TXT[x.k][1]) : TRAITS[x.k]}`);
  const snapAges = Object.keys(P.trSnap || {}).map(Number).sort((a, b) => a - b);
  if (snapAges.length) { const s0 = P.trSnap[snapAges[0]]; const d = keys.map(k => ({ k, d: v(k) - (s0[k] == null ? 50 : s0[k]) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    if (d && Math.abs(d.d) >= 15) turns.push(`${snapAges[0]}-ci illərdən sona qədər ən çox dəyişən tərəfi: ${TRAITS[d.k].toLowerCase()} (${d.d > 0 ? "+" : ""}${d.d})`); }
  const bad = (P.mem || []).filter(m => m.feel <= -2).sort((a, b) => a.feel - b.feel || b.age - a.age)[0];
  const regret = bad ? `${bad.age} yaşında: ${bad.t.charAt(0).toLowerCase() + bad.t.slice(1)}. Bu, illər sonra da yadına düşürdü.`
    : hasRecord() ? "Həbs illəri. Onları heç vaxt tam arxada qoya bilmədi."
    : P.people.some(p => p.role === "keçmiş həyat yoldaşı") ? "Dağılan ailə. Bəzən “başqa cür danışsaydım...” deyə düşünürdü."
    : "Böyük peşmanlıq qeyd olunmayıb. Bəlkə də var idi, sadəcə heç kimə danışmadı.";
  const top = sorted.slice(0, 2), best = (P.mem || []).filter(m => m.feel >= 3).sort((a, b) => b.feel - a.feel)[0];
  const remembered = `Ailəsi onu belə xatırlayacaq: ${top.map(k => SOUL_TXT[k][v(k) >= 50 ? 0 : 1]).join(" və ")}.` + (best ? ` Bir də ${best.t.charAt(0).toLowerCase() + best.t.slice(1)} günü, ${best.age} yaşında.` : "");
  const scores = keys.map(k => [TRAITS[k], v(k)]);
  return { archetype, strengths, weak: weak.slice(0, 3), relTxt, hardTxt, repeated, contradiction, turns, regret, remembered, scores,
    question: "Həyatımı bir də yaşasaydım, yenə eyni seçimləri edərdimmi?",
    note: "Bu portret oyundakı seçimlərin bədii şərhidir. Rəqəmlər oyun mexanikasının şərti qiymətləndirmələridir; klinik diaqnoz və ya psixoloq rəyi deyil." };
}
// memories worth a page of their own in the book
function bookMemories() {
  const m = (P.mem || []).filter(x => x.t).slice().sort((a, b) => Math.abs(b.feel) - Math.abs(a.feel) || a.age - b.age).slice(0, 10).sort((a, b) => a.age - b.age);
  const gone = P.people.filter(p => !p.alive && ["ana", "ata", "nənə", "baba", "həyat yoldaşı", "dost", "qardaş", "bacı", "uşaq"].includes(p.role)).slice(0, 8);
  return { mem: m, gone };
}

// "Başqa cür yaşasaydım?" — 2–3 roads not taken, read from the actual life (dream, traits, family); not predictions
function whatIf() {
  const tr = P.tr || {}, v = k => tr[k] ?? 50, out = [];
  const dream = typeof DREAMS !== "undefined" && DREAMS.find(d => d.id === P.dream), s = lifeSummary();
  if (dream && s.becameId !== P.dream) out.push({ t: "Xəyalının arxasınca getsəydin…", d: `Uşaqlıqda «${dream.t}» demişdin. Bir az daha inad, bir az daha risk, və bu kitabın başqa fəsilləri olardı. Amma onda bu fəsillərdəki insanların bəziləri də olmazdı.` });
  if (v("risk") < 40) out.push({ t: "Daha cəsarətli olsaydın…", d: "Çox vaxt təhlükəsiz yolu seçdin. Riskə getsəydin, bəlkə daha çox qazanardın, bəlkə də hər şeyi itirərdin. Bunu heç vaxt bilməyəcəksən." });
  else if (v("risk") > 70) out.push({ t: "Bir az ehtiyatlı olsaydın…", d: "Cəsarətin səni uzağa apardı, amma bəzi itkiləri də o gətirdi. Bir az səbir bəzi qapıları açıq saxlayardı." });
  if (v("family") < 40) out.push({ t: "Ailənə daha çox vaxt ayırsaydın…", d: "İş, dostlar, planlar həmişə növbədə öndə idi. Bəlkə süfrə başında daha çox gülüş olardı, daha az «sonra»." });
  else if (v("family") > 70 && v("independence") < 45) out.push({ t: "Bir az da özün üçün yaşasaydın…", d: "Hamıya vaxt tapdın, özündən başqa. Bəlkə yarımçıq qalan bir arzunu da tamamlayardın." });
  if (!s.married && P.age >= 40) out.push({ t: "Sevgiyə bir şans versəydin…", d: "Ömrünün çoxunu tək keçirdin. Bəlkə bir qapını vaxtında döysəydin, axşamlar başqa cür keçərdi." });
  if (v("forgiveness") < 35) out.push({ t: "Bağışlamağı bacarsaydın…", d: "Küsdüyün insanlarla barışsaydın, bəlkə son illərdə yanında daha çox adam olardı." });
  if (!out.length) out.push({ t: "Bir gün tez başlasaydın…", d: "Hər şeyi sonraya saxlamasaydın, bəlkə eyni yolu daha sakit, daha az tələsik keçərdin." });
  if (out.length < 2) out.push({ t: "Eyni həyatı yenidən yaşasaydın…", d: "Bəlkə hər şeyi yenə eyni edərdin. Bu da bir cavabdır: deməli, seçimlərin həqiqətən sənin idi." });
  if (out.length < 2) out.push({ t: "Başqa bir şəhərdə doğulsaydın…", d: "Başqa küçələr, başqa dostlar, başqa təsadüflər. Amma ürəyindəki sual, deyəsən, yenə eyni qalardı." });
  return out.slice(0, 3);
}
