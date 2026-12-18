// ---------- the life book: the simulated life told as chapters, a poem and a (non-clinical) psychological reading ----------
// Built only from what the save remembers: the yearly log, memories, careers, people, the slide and the way back.
// No randomness: the same life always reads the same.
"use strict";
const bookHash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const bp = (arr, salt) => arr[bookHash((P.seed || 0) + ":" + salt) % arr.length];

const BOOK_STAGES = [
  { from: 5, to: 12, n: "I", t: ["Həyətin uşağı", "Dünyanın ilk rəngləri", "Kiçik ayaqlar, böyük həyət"] },
  { from: 13, to: 17, n: "II", t: ["Böyüməyin ağrısı", "Güzgüdəki yad üz", "İlk sirlər"] },
  { from: 18, to: 25, n: "III", t: ["Yol ayrıcı", "Qanadlar və küləklər", "İlk addımlar"] },
  { from: 26, to: 40, n: "IV", t: ["Öz evin", "Yükün ağırlığı", "Günorta yaxınlaşır"] },
  { from: 41, to: 60, n: "V", t: ["Günorta günəşi", "Geriyə baxmaq vaxtı", "Kölgələr uzanır"] },
  { from: 61, to: 200, n: "VI", t: ["Axşam çağı", "Pəncərə önündə", "Sakit sular"] }
];
const OPEN = {
  bright: {
    0: ["{şəhər} həyətlərində gülüşün hamıdan uca idi.", "O illər günəşli idi: həyət, top, nənənin çayı və bitməyən yay."],
    1: ["Yeniyetməlik sənə tez gəldi və sən onu iki əllə qarşıladın.", "Bu illərdə dünya genişləndi, sən də onunla birlikdə böyüdün."],
    2: ["Gənclik qapısını açanda qarşında yüz yol var idi.", "Bu illər cəsarətli idi: ilk qərarlar, ilk məsuliyyət."],
    3: ["Otuzlar sənə yaraşdı: əllərin işdə, ürəyin evdə idi.", "Artıq başqaları sənə arxalanırdı və sən bunu sevirdin."],
    4: ["Orta yaş sənə sükunət gətirdi, qorxu yox.", "Saçına ağ düşdü, amma baxışın aydın qaldı."],
    5: ["Qocalıq sənə yumşaq gəldi, köhnə dost kimi.", "Axşam çağı gözəl idi: nəvələrin səsi, çayın buxarı."]
  },
  mixed: {
    0: ["{şəhər} həyətlərində uşaqlıq həm şirin, həm də bir az qorxulu idi.", "Uşaqlıq hər kəsdə olduğu kimi gəldi: gah gülüşlə, gah göz yaşı ilə."],
    1: ["Yeniyetməlik çətin illər idi, amma sən onlardan keçdin.", "Bu illərdə çox sual yarandı, cavablar isə gecikirdi."],
    2: ["Gənclik sənə həm imkan, həm də sınaq verdi.", "Yol ayrıcında hər seçim bir qapı açır, birini də bağlayırdı."],
    3: ["Bu illər ağır idi: iş, borclar, ailə qayğısı.", "Hər gün bir az yorğunluq, bir az ümid gətirdi."],
    4: ["Orta yaş sualları ilə gəldi: “Doğru yoldayammı?”", "Bu illərdə bəzi qapılar bağlandı, bəziləri gec də olsa açıldı."],
    5: ["Qocalıq gəldi, öz ağrıları və öz sevincləri ilə.", "Axşam yaxınlaşdıqca keçmiş daha tez-tez yada düşürdü."]
  },
  dark: {
    0: ["Uşaqlıq sənə qayğısız gəlmədi.", "{şəhər} həyətlərində də kölgələr olur, sən onları tez tanıdın."],
    1: ["Yeniyetməlik fırtına kimi gəldi.", "Bu illərdə sən çox tək idin, ya da elə hiss edirdin."],
    2: ["Gəncliyin ilk illəri yanlış dönüşlərlə doldu.", "Yol ayrıcında sən çox vaxt asan yolu seçdin."],
    3: ["Bu illər səndən çox şey aldı.", "Ev, iş, dostlar: hər biri bir az uzaqlaşdı."],
    4: ["Orta yaş sənə hesab gətirdi, keçmişin hesabını.", "Bu illərdə yükün ağırlığı çiyinlərindən düşmədi."],
    5: ["Qocalıq yorğun gəldi.", "Axşam çağı səssiz idi, telefon nadir hallarda zəng çalırdı."]
  }
};
const CLOSE = {
  bright: ["Sonradan bu illəri xatırlayanda gülümsəyirdin.", "Bu fəsil işıqlı bitdi.", "Və hər şey hələ qabaqda idi."],
  mixed: ["Bu illər səni dəyişdi, amma sındırmadı.", "Fəsil bitdi, dərsləri isə qaldı.", "Həyat davam edirdi, öz bildiyi kimi."],
  dark: ["Bu fəsil ağır bitdi.", "Kənardan baxan deyərdi: “Hələ gec deyil.” Sən isə bunu eşitmirdin.", "Qaranlıq uzun çəkdi."]
};
// which log lines carry a story (by the leading emoji); the rest are everyday noise
const KEY_EMO = "💍🎓👶🕯️⚖️🚚💼📈🏛️🥇🥈🥉🏆💔🌱🕳️📉🎰🧳🏠🏪🔒🔓🎖️✈️🛫📜🤝🏥🕊️💐🌤️🌫️📭🚪🛋️🍾💸🧑‍🎓🎒🏅⭐👰🤵🎤🎬🩺🔬";
function keyLines(from, to) {
  const out = [];
  for (const y of P.log || []) {
    if (y.age < from || y.age > to) continue;
    for (const t of y.items) {
      const first = [...t][0] || "";
      if (KEY_EMO.includes(first) && !/dünyasını dəyişdi \(/.test(t)) out.push({ age: y.age, t });
    }
  }
  return out;
}
const clean = t => t.replace(/^[^\p{L}\p{N}“"(]+/u, "").trim();
function stageMood(from, to) {
  const s = (P.snap || []).filter(x => x.a >= from && x.a <= to);
  const h = s.length ? s.reduce((a, x) => a + x.h, 0) / s.length : P.st.happy;
  const f = s.length ? Math.max(...s.map(x => x.f)) : P.fall || 0;
  return f >= 50 || h < 35 ? "dark" : h >= 62 && f < 25 ? "bright" : "mixed";
}

// ---------- archetype: what kind of story this was ----------
function lifeArchetype() {
  const s = lifeSummary(), fp = P.fallPeak || 0, fe = P.fall || 0;
  if (P.age < 40) return "early";
  if (fp >= 70 && fe >= 50) return "fell";
  if (fp >= 50 && fe < 30) return "risen";
  if (P.flags.prezident != null) return "leader";
  if (s.becameId && s.becameId === P.dream) return "dream";
  if (P.fame >= 60) return "fame";
  if ((P.moves || []).length >= 2) return "wanderer";
  if (s.kids >= 2 && P.tr.family >= 60) return "family";
  return "quiet";
}
const ARCH = {
  early: { t: "Yarımçıq nəğmə", epi: "Ömür illərlə yox, sevgi ilə ölçülür." },
  fell: { t: "Yolunu azan", epi: "Hər uçurum bir addımla başlayır. Hər dönüş də." },
  risen: { t: "Dibdən qalxan", epi: "Yıxılmaq ayıb deyil. Ayıb yerdə qalmaqdır." },
  leader: { t: "Ölkənin yükü", epi: "Hakimiyyət insanı dəyişmir, onu göstərir." },
  dream: { t: "Arzusuna çatan", epi: "Uşaqlıq arzusu böyüyən insana yol göstərən ulduzdur." },
  fame: { t: "Alqış səsi", epi: "Şöhrət işıqdır: isidir də, yandırır da." },
  wanderer: { t: "Yolçu", epi: "Ev bir şəhər deyil, insanın daşıdığı bir hissdir." },
  family: { t: "Ocaq", epi: "Ən böyük miras ev istisidir." },
  quiet: { t: "Sakit çay", epi: "Kiçik həyat olmur. Hər ömür bir dünyadır." }
};
const POEMS = {
  early: ["Tez gəldi bahar, tez də getdi,", "Bir nəğmə qaldı yarımçıq.", "Gözündə hələ arzular vardı,", "Ürəyi isə gül kimi açıq.", "", "Həyətdə bir gülüş dolaşır,", "Bir ad yazılıb dəftərə.", "Az yaşadı, çox sevdi, deyirlər,", "Sığmadı ömür illərə."],
  fell: ["Bir addım yanlış, bir söz yalan,", "Sonra yolun özü apardı.", "Hər dəfə “sabah” deyib qalan", "O sabahı heç tapmadı.", "", "Ananın gözü qapıda qaldı,", "Dostların adı yaddan çıxdı.", "Bu nağıl acıdır, bilirəm,", "Amma oxuyan dərs aldı."],
  risen: ["Dibə düşdü, dizi qanadı,", "Qaranlıq çağırdı, getmədi.", "Bir səhər pəncərəni açdı,", "Günəş də ondan əl çəkmədi.", "", "Yıxılmaq ayıb deyil, deyirlər,", "Ayıb odur, yerdə qalasan.", "O qalxdı, yavaş, səbrlə,", "Belə qalxır ancaq insan olan."],
  leader: ["Bir ölkənin yükü çiyninə düşdü,", "Hər səhər min gözə baxdı.", "Bəziləri alqışladı onu,", "Bəzisi küsdü, bəzi qaçdı.", "", "Tarix yazacaq, ya da unudacaq,", "Kim bilir, kim nə deyəcək.", "Amma evdə, axşam çayında", "O da bir insan idi, tək."],
  dream: ["Uşaq ikən bir arzu dedi,", "Böyüklər güldü: “Hələ körpəsən.”", "Yol uzun idi, illər keçdi,", "Arzu pıçıldadı: “Sən gələrsən.”", "", "Və gəldi: yorğun, amma xoşbəxt,", "Ovcunda o köhnə ulduz yandı.", "Həyat, sən nə qəribəsən,", "Bəzən sözünü də tutursan."],
  fame: ["Adı ekranlarda, dillərdə gəzdi,", "Alqış səsində böyüdü ömrü.", "Amma gecələr, işıq sönəndə,", "O da axtardı sadə sevgini.", "", "Şöhrət gəldi, şöhrət getdi,", "Qaldı bir neçə doğma üz.", "Səhnədən enəndə anladı:", "Ən böyük alqış sevgidir, düz."],
  wanderer: ["Yol çantası həmişə hazır,", "Bir şəhərdən başqasına köçdü.", "Hər yerdə özündən bir az qoydu,", "Hər yerdən bir az da götürdü.", "", "Soruşsalar: “Evin haradır?”", "Gülümsəyib çiynini çəkərdi.", "Ev divar deyil, ev yoldur,", "Bunu o yaxşı bilərdi."],
  family: ["Ocağın başında çay dəmləndi,", "Uşaq səsi doldu evə.", "Nə şöhrət, nə qızıl istədi,", "Ömrünü verdi ailəyə.", "", "İndi nəvələr adını çəkir,", "Bayram süfrəsi yenə açılır.", "Ev hələ istidir, işıq yanır,", "O ocaq nəsildən keçir."],
  quiet: ["Nə böyük şöhrət, nə böyük qəza,", "Sakit bir çay kimi axdı ömrü.", "Səhər çayı, axşam söhbəti,", "Pəncərədən görünən dünya.", "", "Deyirlər, kiçik həyat olmur,", "Hər ömür bir böyük kitabdır.", "Bu kitabın səhifəsi sadə,", "Amma hər birində bir insan var."]
};

// ---------- the reading (not a clinical assessment) ----------
const TRAIT_TXT = {
  empathy: ["Başqalarının ağrısını öz ağrısı kimi hiss edirdi. Bu, onu sevilən, amma bəzən yorğun insan edirdi.", "Başqalarının hisslərinə məsafə saxlayırdı. Bu, onu qorusa da, yaxınlarını bəzən soyuq hiss etdirirdi."],
  honesty: ["Doğru sözə sadiq idi, hətta baha başa gələndə də.", "Həqiqəti əyməyə meyilli idi. Qısa yolda qazandığını uzun yolda itirirdi."],
  courage: ["Qorxanda belə addım atırdı. Risk onun üçün həyatın dadı idi.", "Riskdən qaçırdı. Bu, onu çox bəladan qorudu, amma bəzi imkanları da əlindən aldı."],
  discipline: ["Planlı və səbirli idi: başladığını bitirirdi.", "Anlıq istəkləri çox vaxt planlardan güclü çıxırdı."],
  independence: ["Öz qərarını özü verirdi, kömək istəməyi çətin bacarırdı.", "Başqalarına söykənməyə meyilli idi: tək qalmaqdan qorxurdu."],
  family: ["Ailə onun üçün dayaq nöqtəsi idi.", "Ailədən məsafə saxlayırdı; bu, köhnə yaralardan, ya da azadlıq istəyindən gəlirdi."],
  social: ["İnsanlarla asan dil tapırdı, tənhalıq ona yad idi.", "Kiçik, sakit dairəni böyük məclislərdən üstün tuturdu."]
};
function lifeReading() {
  const tr = P.tr, keys = Object.keys(TRAITS);
  const sorted = keys.slice().sort((a, b) => tr[b] - tr[a]);
  const high = sorted.filter(k => tr[k] >= 58).slice(0, 2), low = sorted.slice().reverse().filter(k => tr[k] <= 42).slice(0, 2);
  const traitLines = [...high.map(k => ({ k, t: TRAITS[k], v: tr[k], txt: TRAIT_TXT[k][0] })), ...low.map(k => ({ k, t: TRAITS[k], v: tr[k], txt: TRAIT_TXT[k][1] }))];
  // decisions
  const crimes = (P.legal && P.legal.record || []).length, jobs = (P.jobs || []).length, moves = (P.moves || []).length;
  const vices = ["alkoqol", "qumar", "siqaret", "pis_dost"].filter(f => P.flags[f] != null).length + (P.flags.mercSay || 0) / 5;
  const risk = clamp(Math.round(tr.courage * 0.5 + crimes * 12 + vices * 8 + Math.min(20, ((P.stats && P.stats.trades) || 0) * 2) + moves * 4 - tr.discipline * 0.2), 0, 100);
  const style = risk >= 65 ? (tr.discipline < 45 ? "impulsiv" : "cəsarətli") : risk <= 30 ? (tr.discipline >= 55 ? "planlı və ehtiyatlı" : "ehtiyatlı, bəzən qərarsız") : "balanslı";
  const STYLE_TXT = { impulsiv: "Qərarları çox vaxt anın hissi ilə verirdi. Bu, ona canlı həyat yaşatdı, amma bəzi səhvlər təkrarlandı.", "cəsarətli": "Risk edirdi, amma düşünərək. Uduzanda da ayağa qalxmağı bacarırdı.", "planlı və ehtiyatlı": "Hər addımı ölçüb-biçirdi. Həyatı sabit idi; bəzən isə “bəs etsəydim?” sualı ilə qaldı.", "ehtiyatlı, bəzən qərarsız": "Qərar verməkdə tərəddüd edirdi. Fürsətlər bəzən o düşünənə qədər keçib gedirdi.", "balanslı": "Ürəklə ağıl arasında bir yol tapmışdı: nə çox risk, nə çox qorxu." };
  // bonds
  const fam = P.people.filter(p => ["ana", "ata", "həyat yoldaşı", "uşaq", "qardaş", "bacı"].includes(p.role));
  const bondAvg = k => { const xs = fam.filter(p => p.b).map(p => p.b[k]); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null; };
  const trust = bondAvg("t"), conflict = bondAvg("m"), loyal = bondAvg("s");
  const exSpouse = P.people.filter(p => p.role === "keçmiş həyat yoldaşı").length, friends = P.people.filter(p => p.role === "dost").length;
  const relTxt = (trust == null ? "Yaxınları ilə münasibətləri sadə və az danışılan idi." : trust >= 60 && (conflict || 0) < 30 ? "Yaxınlığa açıq idi: insanlar ona güvənirdi, o da güvənməyi bacarırdı." : (conflict || 0) >= 40 ? "Münasibətlərində gərginlik çox idi: sevgi var idi, amma tez-tez yaralar da açılırdı." : (loyal || 0) >= 60 ? "Sözlə az, əməllə çox bağlı idi: dar gündə yanında olurdu." : "Yaxınlıqdan bir az ehtiyat edirdi: məsafə ona təhlükəsiz görünürdü.")
    + (exSpouse ? ` ${exSpouse > 1 ? "Bir neçə dəfə" : "Bir dəfə"} ailə dağıldı; bu, ömrünün ən dərin izlərindən biri oldu.` : "") + (friends >= 2 ? " Dostları sona qədər yanında qaldı." : friends === 0 && P.age > 30 ? " Sonda yaxın dostu qalmamışdı." : "");
  // hardship
  const fp = P.fallPeak || 0, rec = P.flags.dirceldi != null || (fp >= 50 && (P.fall || 0) < 30);
  const resil = clamp(Math.round(55 + (rec ? 25 : 0) - (fp >= 75 && !rec ? 30 : 0) + (tr.discipline - 50) * 0.4 + (P.stats && P.stats.posts ? 0 : 0) - crimes * 5), 0, 100);
  const hardTxt = fp >= 75 ? (rec ? "Həyatının bir dövründə dibə qədər düşdü və oradan qalxmağı bacardı. Bu, onun ən böyük qələbəsi idi." : "Həyatının bir dövründə dibə düşdü və oradan tam çıxa bilmədi. Pis vərdişlər, verilməyən sözlər, kömək istəməyə gecikmək: zəncir uzun oldu.")
    : fp >= 50 ? (rec ? "Bir dəfə ciddi şəkildə yolunu azdı, amma vaxtında dayanıb geri döndü." : "Yolunu azdığı illər oldu və bunun izi sona qədər qaldı.")
    : fp >= 25 ? "Bəzən sürüşdü, amma ayağını tez yerə basdı." : "Çətinliklərə əsasən sakit cavab verdi; böyük sarsıntılardan özünü qorudu.";
  // balance
  const avgH = (P.snap || []).length ? Math.round(P.snap.reduce((a, x) => a + x.h, 0) / P.snap.length) : P.st.happy;
  const careerTop = Math.max(0, ...(P.careerHist || []).map(h => CAREERS[h.id] ? (CAREERS[h.id].lv.indexOf(h.title) + 1) : 0)), workYears = (P.work || {}).years || 0;
  const bal = [
    ["Ailə", clamp(Math.round((fam.filter(p => p.alive).reduce((a, p) => a + p.rel, 0) / Math.max(1, fam.filter(p => p.alive).length)) * 0.7 + tr.family * 0.3))],
    ["Karyera", clamp(Math.round(workYears * 1.6 + careerTop * 8 + (lifeSummary().becameId === P.dream ? 20 : 0)))],
    ["Sağlamlıq", clamp(Math.round((P.snap || []).length ? P.snap.reduce((a, x) => a + x.he, 0) / P.snap.length : P.st.health))],
    ["Maddi rifah", clamp(Math.round(Math.log10(Math.max(10, estate().total + 10)) * 16))],
    ["Daxili sakitlik", clamp(Math.round(avgH - fp * 0.3))],
    ["Dürüstlük", tr.honesty]
  ];
  // turning points: the slide, the climb, the great joys and losses
  const tp = [];
  for (const s of P.fallStages || []) tp.push({ age: s.age, t: s.id === "dib" ? "Dibə vurduğu il" : s.id === "enis" ? "Həyatın aşağı sürüşməyə başladığı il" : !s.id ? "Yolun yenidən düzəldiyi il" : s.id === "surusme" ? "İlk yanlış dönüş" : "" });
  for (const k of keyLines(5, 200)) if (/^(💍|🎓|👶|🕯️|⚖️|🚚|🏛️|🏆|🌱|🔒)/u.test(k.t)) tp.push({ age: k.age, t: clean(k.t) });
  const turning = tp.filter(x => x.t).sort((a, b) => a.age - b.age).filter((x, i, a) => i === 0 || x.t !== a[i - 1].t).slice(0, 7);
  // a closing thought in the second person, from the strongest pattern
  const lesson = fp >= 75 && !rec ? "Bu hekayə xatırladır: kömək istəmək zəiflik deyil. Ən uzun yol da bir zənglə başlaya bilər."
    : rec ? "Bu hekayə xatırladır: insan ən dərin yerdən də qalxa bilər, əgər bir əl uzadılsa və o, həmin əli tutsa."
    : tr.family >= 65 ? "Bu hekayənin mərkəzində ev var idi. Böyük qərarların çoxu “ailə necə olacaq?” sualından keçirdi."
    : style === "impulsiv" ? "Bu həyat sürətli və canlı idi. Bəzən dayanıb düşünmək ona daha çox xoşbəxtlik verə bilərdi."
    : style.startsWith("planlı") ? "Bu həyat təhlükəsiz və səliqəli idi. Bəlkə bir-iki cəsarətli addım ona yeni rənglər qatardı."
    : "Bu həyat öz balansını axtardı və çox vaxt tapdı.";
  return { traits: traitLines, style, styleTxt: STYLE_TXT[style], risk, relTxt, hardTxt, resil, balance: bal, turning, lesson,
    note: "Bu şərh oyundakı seçimlərə əsaslanan ədəbi-əyləncəli təhlildir. Həkim və ya peşəkar psixoloq rəyi deyil və real insan haqqında nəticə çıxarmaq üçün istifadə edilməməlidir." };
}

// ---------- the book itself ----------
function lifeBook() {
  const arch = lifeArchetype(), A = ARCH[arch], s = lifeSummary();
  const chapters = [];
  BOOK_STAGES.forEach((st, i) => {
    if (P.age < st.from) return;
    const to = Math.min(st.to, P.age), mood = stageMood(st.from, to);
    const parts = [bp(OPEN[mood][i], "o" + i).replace("{şəhər}", P.city)];
    const lines = keyLines(st.from, to);
    // at most six moments per chapter, spread over the years
    const step = Math.max(1, Math.ceil(lines.length / 6)), chosen = lines.filter((_, j) => j % step === 0).slice(0, 6);
    let lastAge = null;
    for (const l of chosen) { const lead = l.age !== lastAge ? `${l.age} yaşında: ` : ""; parts.push(lead + clean(l.t)); lastAge = l.age; }
    const mem = (P.mem || []).filter(m => m.age >= st.from && m.age <= to && m.t).slice(-2);
    if (mem.length) parts.push(`Bu illərdən yaddaşında qalan: ${mem.map(m => m.t.replace(/\.$/, "")).join("; ")}.`);
    const fs = (P.fallStages || []).filter(x => x.age >= st.from && x.age <= to);
    if (fs.some(x => x.id === "dib")) parts.push("Bu fəsildə sən dibə qədər düşdün.");
    else if (fs.some(x => !x.id)) parts.push("Və bu fəsildə uzun bir qaranlıqdan çıxdın.");
    parts.push(bp(CLOSE[mood], "c" + i));
    chapters.push({ n: st.n, title: bp(st.t, "t" + i), ages: `${st.from}–${to} yaş`, mood, text: parts });
  });
  const end = [`${P.age} yaşında ${P.cause ? P.cause + " səbəbindən " : ""}dünyasını dəyişdi.`];
  const sv = survivors(); if (sv.now.length) end.push(sv.now[0]);
  const af = afterYears(); if (af.length) end.push(af[af.length - 1]);
  chapters.push({ n: "", title: "Son", ages: "", mood: "mixed", text: end });
  return { title: `${s.name}: ${A.t}`, arch, epigraph: A.epi, poem: POEMS[arch], chapters, reading: lifeReading() };
}
