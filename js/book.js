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
// ---------- the story: facts of the life retold as literary prose (never the game's own log sentences) ----------
const NUM1 = ["", "bir", "iki", "üç", "dörd", "beş", "altı", "yeddi", "səkkiz", "doqquz"], NUM10 = ["", "on", "iyirmi", "otuz", "qırx", "əlli", "altmış", "yetmiş", "səksən", "doxsan"];
const numWord = n => n >= 100 ? "yüz" + (n % 100 ? " " + numWord(n % 100) : "") : [NUM10[Math.floor(n / 10)], NUM1[n % 10]].filter(Boolean).join(" ") || "sıfır";
const cap = s => s ? s[0].toLocaleUpperCase("az") + s.slice(1) : s;
const yasda = n => numWord(n) + " yaşında";           // "on dörd yaşında"
const Yasda = n => cap(yasda(n));
const locS = w => w + ("aıou".includes(lastVowel(w)) ? "da" : "də");
const ablS = w => w + ("aıou".includes(lastVowel(w)) ? "dan" : "dən");
const andList = a => a.length > 1 ? a.slice(0, -1).join(", ") + " və " + a[a.length - 1] : a.join("");
const daDe = w => "aıou".includes(lastVowel(w)) ? "da" : "də";
const lc = s => s ? s[0].toLocaleLowerCase("az") + s.slice(1) : s;
const SEASON = m => m <= 2 || m === 12 ? ["qarlı bir qış səhəri", "şaxtalı bir qış gecəsi"] : m <= 5 ? ["yağışlı bir yaz günü", "ərik ağaclarının çiçək açdığı bir yaz səhəri"] : m <= 8 ? ["isti bir yay axşamı", "küləkli bir yay günü"] : ["sarı yarpaqlı bir payız günü", "dumanlı bir payız səhəri"];

function storyFacts() {
  const F = [], add = (age, k, d = {}) => F.push({ age, k, d });
  const L = P.log || [], N = P.name;
  const find = (re, from = 0) => { for (const y of L) { if (y.age < from) continue; for (const t of y.items) { const m = t.match(re); if (m) return { age: y.age, m }; } } return null; };
  const findAll = re => { const o = []; for (const y of L) for (const t of y.items) { const m = t.match(re); if (m) o.push({ age: y.age, m }); } return o; };
  const ppl = r => P.people.filter(p => p.role === r), one = r => P.people.find(p => p.role === r);
  // birth
  const born = (P.moves && P.moves[0] && P.moves[0].from) || P.city;
  const b0 = (L[0] && L[0].items[0]) || "";
  const ma = one("ana"), pa = one("ata"), mJob = (b0.match(/Anası \S+ \(([^)]+)\)/) || [])[1], pJob = (b0.match(/atası \S+ \(([^)]+)\)/i) || [])[1];
  const sib = [...ppl("qardaş"), ...ppl("bacı")];
  add(0, "birth", { city: born, kind: place(born).kind, season: bp(SEASON(Cal.toYMD(P.birth).m), "season"), ma: ma && ma.name, pa: pa && pa.name, mJob, pJob, sib: sib.map(s => s.name) });
  const dream = DREAMS.find(d => d.id === P.dream); if (dream) add(5, "dream", { d: dream.t.toLowerCase() });
  // childhood
  const t1 = find(/İlk müəllimi: ([^\s.,!]+)/); if (t1) add(t1.age, "school", { t: t1.m[1] });
  const fr = find(/Yeni dost tapdı: ([^\s.,!]+)/); if (fr) add(fr.age, "friend", { f: fr.m[1] });
  if (P.flags.parents_divorced != null) add(P.flags.parents_divorced, "parentsSplit");
  for (const g of [...ppl("nənə"), ...ppl("baba")]) if (!g.alive && g.died != null && g.died > 0) add(g.died, "grandLoss", { age: g.died, r: g.role, n: g.name });
  if (P.sport) {
    add(P.sport.start, "sport", { s: SPORTS[P.sport.id].t });
    const ms = (P.sport.medals || []).slice().sort((a, b) => b.comp - a.comp || a.place - b.place);
    if (ms.length) add(ms[0].age, "medal", { s: SPORTS[P.sport.id].t, comp: sportComps(P.sport.id)[ms[0].comp][0], place: ms[0].place, n: ms.length });
  }
  // youth
  const love = (P.npcFlags && P.npcFlags.ilk_sevgi && P.people.find(p => p.id === P.npcFlags.ilk_sevgi)) || P.people.find(p => p.note === "ilk sevgi");
  if (love) add(15, "firstLove", { n: love.name, lost: P.flags.first_heartbreak != null || love.role.startsWith("keçmiş") });
  else if (P.flags.first_heartbreak != null) add(P.flags.first_heartbreak, "heartbreak");
  const sch = find(/Orta məktəbi bitirdi\. Orta qiyməti: ([\d.]+)/); if (sch) add(sch.age, "schoolEnd", { g: +sch.m[1] });
  const uni = find(/🎓 (.+?)-nə qəbul oldu/); if (uni) add(uni.age, "uni", { f: uni.m[1] });
  const dip = find(/🎓 (.+?)-ni bitirdi/); if (dip) add(dip.age, "diploma", { f: dip.m[1] });
  if (P.army && P.army.basis !== "officer" && P.army.months) {
    const a = Math.floor((P.army.start - P.birth) / 365.25), fr2 = P.npcFlags && P.npcFlags.army_friend && P.people.find(p => p.id === P.npcFlags.army_friend);
    add(a, "army", { a, m: P.army.months, f: fr2 && fr2.name, praise: P.flags.orduTerif != null });
  }
  // crime and prison
  const crimes = (P.legal && P.legal.history) || [];
  if (crimes.length) add(crimes[0].age, "crime", { caught: crimes[0].caught, n: crimes.length });
  const jail = find(/Həbsxanaya göndərildi: (\d+) il/); if (jail) add(jail.age, "prison", { y: +jail.m[1] });
  const free = find(/🔓/, jail ? jail.age : 999); if (jail && free) add(free.age, "release");
  // work
  const CH = P.careerHist || [];
  const first = CH.find(h => h.kind === "start"); if (first) add(first.age, "firstJob", { t: first.title, id: first.id });
  const promos = CH.filter(h => h.kind === "promo"); if (promos.length) { const top = promos[promos.length - 1]; add(top.age, "promo", { t: top.title, n: promos.length }); }
  const fired = (P.jobs || []).find(j => /laqeyd|çıxarıl|intizam|ixtisar/.test(j.reason || "")); if (fired) add(fired.to, "fired", { t: fired.title, cut: /ixtisar/.test(fired.reason) });
  if ((P.jobs || []).some(j => j.id === "biznes") || (P.job && P.job.id === "biznes")) add(((P.jobs || []).find(j => j.id === "biznes") || { from: P.job && P.job.from || 30 }).from, "business");
  for (const m of (P.moves || []).filter(m => m.why !== "klub")) add(m.age, "move", { from: m.from, to: m.to, kind: place(m.to).kind });
  if (P.emig) { const H = (P.emig.hist || []).concat(P.emig.cur && P.abroad ? [{ country: P.abroad.country, city: P.abroad.city, from: P.abroad.since, to: null }] : []);
    H.forEach((h, i) => add(h.from, "emig", { age: h.from, country: h.country, city: h.city, yrs: (h.to ?? P.age) - h.from, first: i === 0, cit: P.emig.cit === h.country, stayed: h.to == null }));
    if (P.emig.back != null) add(P.emig.back, "emigBack", { from: H.length ? H[H.length - 1].country : "" }); }
  if (P.team && P.team.hist && P.team.hist.length) {
    const T = P.team, h0 = T.hist[0], c0 = teamClub(h0.club, T.sport), fx = T.hist.find(h => h.foreign);
    if (c0) add(h0.age, "club", { c: c0.t, city: c0.city, s: SPORTS[T.sport].t });
    if (fx) { const c = teamClub(fx.club, T.sport); add(fx.age, "abroad", { c: c.t, city: c.city, country: c.country }); }
    const tot = teamTotals();
    if (tot && tot.seasons >= 2) add(T.ended || Math.max(...T.seasons.map(x => x.age)), "teamTotals", { sport: T.sport, apps: tot.apps, k: tot[TEAM_STATS[T.sport][0][0]], n: TEAM_STATS[T.sport][0][1], gk: T.pos === "qapici", cs: tot.cs, clubs: tot.clubs, cap: T.captain });
  }
  for (const o of (P.ownHist || []).concat(P.own ? [{ t: P.own.t, from: P.own.since, titles: P.own.hist.filter(h => h.place === 1).length, now: true }] : [])) add(o.from, "ownClub", { age: o.from, c: o.t, titles: o.titles, lost: !!o.lost, sold: !!o.sold });
  // love and family
  const sp = one("həyat yoldaşı") || one("keçmiş həyat yoldaşı");
  if (P.flags.evli != null) add(P.flags.evli, "wedding", { n: sp && sp.name });
  const ex = ppl("keçmiş həyat yoldaşı"); if (ex.length) add(Math.min(P.age, (P.flags.evli || 30) + 6), "divorce", { n: ex[0].name, jail: /həbs/.test(ex[0].note || "") });
  const kids = ppl("uşaq").filter(k => k.age != null).sort((a, b) => b.age - a.age);
  if (kids.length) add(Math.max(16, P.age - kids[0].age), "firstChild", { at: Math.max(16, P.age - kids[0].age), n: kids[0].name, g: kids[0].g, total: kids.length, names: kids.map(k => k.name) });
  const kw = find(/💍 (Oğlu|Qızı) (\S+) (\S+) ilə evləndi/); if (kw) add(kw.age, "kidWedding", { s: kw.m[1] === "Oğlu" ? "oğlu" : "qızı", n: kw.m[2], w: kw.m[3] });
  const ku = find(/🎓 (?:Oğlu|Qızı|Övladı)? ?([^\s]+) universitetə qəbul olundu/); if (ku) add(ku.age, "kidUni", { n: ku.m[1] });
  for (const x of sib) if (x.moved && x.married != null) { add(Math.min(P.age, x.married), "sibling", { n: x.name, r: x.role, to: x.moved }); break; }
  const gk = ppl("nəvə").sort((a, b) => b.age - a.age); if (gk.length) add(Math.max(0, P.age - gk[0].age), "grandchild", { n: gk[0].name, total: gk.length });
  if (ma && !ma.alive && ma.died > 0) add(ma.died, "parentLoss", { r: "ana", n: ma.name });
  if (pa && !pa.alive && pa.died > 0) add(pa.died, "parentLoss", { r: "ata", n: pa.name });
  if (sp && sp.role === "həyat yoldaşı" && !sp.alive && sp.died > 0) add(sp.died, "widow", { n: sp.name });
  for (const f of P.people.filter(p => p.role === "keçmiş dost" && /xaric/.test(p.note || ""))) { add(Math.max(20, P.age - 10), "friendAway", { n: f.name }); break; }
  // the slide and the climb
  for (const s of P.fallStages || []) add(s.age, s.id ? "fall_" + s.id : "fall_up");
  if (P.flags.alkoqol != null) add(P.flags.alkoqol, "drink");
  if (P.flags.qumar != null) add(P.flags.qumar, "gamble");
  if (P.flags.tufeyli != null) add(P.flags.tufeyli, "idle");
  // public life
  const pol = find(/🏛️ (.+?) siyasətçi oldu|🏛️/); if (pol) add(pol.age, "politics");
  if (P.flags.prezident != null) add(P.flags.prezident, "president");
  if (P.fame >= 50 || (P.stats && P.stats.maxFollowers >= 100000)) add(Math.max(20, Math.min(P.age, 35)), "fame");
  if (P.flags.teqaud != null) add(P.flags.teqaud, "pension");
<<<<<<< HEAD
  if (typeof agBookFacts === "function") for (const f of agBookFacts()) add(f.age, f.k, f.d); // ambitions, secrets, kindness returned (js/agents.js)
=======
  if (typeof intrigueFacts === "function") intrigueFacts(add); // js/intrigue.js
>>>>>>> worktree-agent-a789fbf117a3bbf9e
  // keep one of each kind per age (fall stages may repeat), sorted by age
  const seen = new Set();
  return F.filter(f => { const k = f.k + ":" + f.age; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.age - b.age);
}

// each fact told in a few literary ways (picked by the life's seed, so a life always reads the same)
const BEAT = {
  birth: d => [
    `${cap(d.season)} ${d.city} şəhərində bir uşaq dünyaya gəldi və ona ${P.name} adını verdilər.` + (d.ma ? ` Anası ${d.ma} körpəni ilk dəfə qucağına alanda yorğun-yorğun gülümsədi${d.pa ? `, atası ${d.pa} isə sevincindən bir söz də deyə bilmədi` : ""}.` : ""),
    `Bu hekayə ${d.season} başlayır: ${d.city} şəhərində, ${d.kind === "rayon" ? "həyətində tut ağacı olan kiçik bir evdə" : d.kind === "paytaxt" ? "pəncərələri küçə səsinə açılan bir mənzildə" : "köhnə bir binanın üçüncü mərtəbəsində"}, ${P.name} adlı bir uşağın ilk ağlaması eşidildi.` + (d.ma && d.pa ? ` ${d.ma} ilə ${d.pa} həmin gecə yatmadılar.` : "")
  ],
  dream: d => [`Beş yaşında ondan soruşanda ki, böyüyəndə kim olacaq, heç düşünmədən “${d.d}!” deyirdi. Bu söz, cibdə gəzdirilən bir daş kimi, illərlə onunla birlikdə gəzdi.`, `Balaca ${P.name} hələ beş yaşında öz yolunu seçmişdi: ${d.d} olacaqdı. Böyüklər gülümsəyirdi, o isə ciddi idi.`],
  school: d => [`Birinci sinfə getdiyi gün çantası özündən böyük idi. ${d.t} müəllim onun əlindən tutub partaya oturtdu və o gün əlifbanın ilk hərfləri dəftərə əyri-üyrü düzüldü.`, `${d.t} müəllimin sinfində ilk dəfə öz adını yazdı. Hərflər titrəyirdi, amma o, dəftəri evə gətirib anasına fəxrlə göstərdi.`],
  friend: d => [`${d.f} ilə həyətdə tanış oldular və bir yay ərzində ayrılmaz oldular: eyni topu qovdular, eyni ağacdan yıxıldılar.`, `Həyatına ilk dost da o illərdə girdi: ${d.f}. Sirr deyilən şeyi ilk dəfə ona etibar etdi.`],
  parentsSplit: () => [`${Yasda(P.flags.parents_divorced)} evin səsi dəyişdi. Atası ilə anası ayrıldılar. Heç kim qışqırmadı, heç kim ağlamadı, amma o gecə ev o qədər sakit idi ki, saatın tıqqıltısı da eşidilirdi.`, `Valideynləri ayrılanda o hələ uşaq idi. Böyüklər “sən günahkar deyilsən” deyirdilər, amma bu cümlə nədənsə ürəyini rahatlatmırdı.`],
  grandLoss: d => d.age < 14 ? [`${cap(d.r)} ${d.n} dünyasını dəyişəndə o, ilk dəfə anladı ki, böyüklər də ağlayır. ${d.r === "nənə" ? "Nənəsinin mətbəxindən gələn o isti çörək qoxusu" : "Babasının həyətdə oturduğu o köhnə kətil"} uzun müddət yaddaşından getmədi.`, `${d.r === "nənə" ? "Nənəsinin" : "Babasının"} getdiyi il yay daha qısa göründü. ${d.n} artıq yox idi, amma onun dediyi bir-iki söz bütün ömrü boyu qulağında qaldı.`]
    : [`${d.r === "nənə" ? "Nənəsi" : "Babası"} ${d.n} də dünyasını dəyişdi. Uşaqlığının son qapısı sanki o gün səssizcə örtüldü.`, `${d.r === "nənə" ? "Nənəsi" : "Babası"} ${d.n} getdi və onunla birlikdə uşaqlığın o köhnə həyəti də yaddaşa köçdü.`],
  sport: d => [`${d.s} zalına ilk dəfə girəndə tər və rezin qoxusu onu qorxutmadı, əksinə, çəkdi. O gündən həftənin günləri məşqlərlə ölçülməyə başladı.`, `Bir gün ${lc(d.s)} bölməsinə yazıldı. Əzələlər ağrıyırdı, dizləri göyərirdi, amma hər məşqdən sonra özünü bir az daha böyük hiss edirdi.`],
  medal: d => [`Və bir gün ${d.comp} adlı böyük yarışda boynuna ${["qızıl", "gümüş", "bürünc"][d.place]} medal asıldı. Tribunada kimsə onun adını qışqırırdı. Bu səsi heç vaxt unutmadı.`, `İllərin zəhməti ${d.comp}nda öz cavabını verdi: ${["qızıl", "gümüş", "bürünc"][d.place]} medal. Medal ağır idi, amma ona ağır gələn sevincdən titrəyən əlləri idi.`],
  firstLove: d => [`On beş yaşın baharında dəftərin arxa vərəqində bir ad peyda oldu: ${d.n}. ` + (d.lost ? "Bu sevgi uzun sürmədi. Amma ilk sevgi bitmir, sadəcə sakitləşir." : "Bulvardakı ilk görüşdə ikisi də nə deyəcəyini bilmirdi, amma ikisi də gülürdü."), `İlk sevgi ${d.n} adı ilə gəldi: tənəffüsdə oğrun baxışlar, kitabın arasına qoyulmuş bir qeyd. ` + (d.lost ? "Sonra yollar ayrıldı və o, ilk dəfə ürəyin necə ağrıdığını öyrəndi." : "O illərin işığı sonralar da onun üzündə qaldı.")],
  heartbreak: () => [`Gənc ürək ilk dəfə o illərdə qırıldı. Bunu heç kimə demədi; sadəcə bir müddət pəncərədən çox baxdı.`],
  schoolEnd: d => [`Son zəng çalanda ${d.g >= 4.4 ? "attestatı əla qiymətlərlə dolu idi və müəllimlər onu qapıya qədər ötürdülər" : d.g >= 3.6 ? "attestatı pis deyildi, müəllimlər “yolun açıq olsun” dedilər" : "attestatı parlaq deyildi, amma o, artıq bilirdi ki, həyat qiymət dəftərindən böyükdür"}.`, `Məktəb illəri bir buraxılış gecəsində bitdi: ağ köynək, son vals, bir az kədər. ${d.g >= 4.4 ? "Sinfin ən yaxşılarından biri kimi" : "Öz yolunu hələ tapmamış bir gənc kimi"} qapıdan çıxdı.`],
  uni: d => [`${gen(d.f)} qapısından ilk dəfə içəri girəndə özünü həm böyük, həm də itmiş hiss etdi. Auditoriyalar geniş, kitablar ağır, gələcək isə dumanlı idi.`, `Sonra ${d.f} gəldi: gecə yarısına qədər oxunan konspektlər, yataqxana çayı, bitməyən mübahisələr.`],
  diploma: d => [`Diplomu əlinə alanda anladı ki, bu kağız parçası illərin yuxusuz gecələrindən yığılıb.`, `${d.f} arxada qaldı, əlində diplom, qarşısında isə böyük dünya.`],
  army: d => [`${Yasda(d.a)} hərbi forma geyindi. ${cap(numWord(d.m))} ay boyunca səhərlər “Qalx!” əmri ilə açıldı, gecələr ulduzların altında posta duruldu.` + (d.f ? ` Orada ${d.f} ilə tanış oldu; əsgər dostluğu ömürlük olur deyirlər, düz deyirlər.` : "") + (d.praise ? " Komandir onu bir neçə dəfə bölüyün qarşısında təriflədi." : ""), `Vətən borcu ${numWord(d.m)} ay çəkdi. Ağır çəkmələr, isti çay, evdən gələn məktublar. Oradan bir az da kişiləşmiş qayıtdı.` + (d.f ? ` Yanında isə yeni bir qardaş vardı: ${d.f}.` : "")],
  crime: d => [d.caught ? `Gəncliyin bir dönəmində qanunun o biri tərəfinə keçdi. Bir səhv addım, bir “heç kim bilməyəcək” düşüncəsi, sonra isə qapı döyüldü.` : `Bir dəfə qanunla oynadı. Heç kim bilmədi, amma o, bilirdi. Vicdanın səsi bəzən polis sirenasından da yüksək olur.`],
  prison: d => [`Sonra dəmir qapılar bağlandı: ${numWord(d.y)} il. Həbsxana pəncərəsindən görünən göy bir qarış idi, amma o, həmin qarışa baxmağı öyrəndi.`, `Hökm oxunanda zalda anasının hıçqırığı eşidildi. Qarşıda ${numWord(d.y)} il var idi.`],
  release: () => [`Azadlığa çıxdığı gün hava adi idi, amma ona dünyanın bütün rəngləri parlaq göründü.`],
  firstJob: d => [`İlk maaşını ${lc(d.t)} kimi aldı. Pul az idi, amma onu ovcunda tutanda özünü ilk dəfə həqiqətən böyük hiss etdi.`, `Əmək həyatı sadə bir ${lc(d.t)} kimi başladı: səhər tıxacları, ilk iş yoldaşları, ilk “sabahınız xeyir” deməli olduğu müdir.`],
  promo: d => [`İllər keçdikcə zəhməti görüldü: ${lc(d.t)} vəzifəsinə qədər yüksəldi. Masasının üstündə artıq onun adı yazılmış lövhə dayanırdı.`, `${d.n > 1 ? "Pillə-pillə" : "Bir gün"} yuxarı qalxdı və ${lc(d.t)} oldu. Bu, onun üçün sadəcə vəzifə deyildi; bu, “mən bacardım” deməyin bir yolu idi.`],
  fired: d => [d.cut ? `Bir gün şirkət “ixtisar” adlı soyuq bir söz dedi və o, ${lc(d.t)} işindən ayrıldı. Evə qayıdanda pilləkənlər həmişəkindən uzun göründü.` : `İşdən çıxarıldığı gün əşyalarını bir karton qutuya yığıb binadan çıxdı. Kimsə arxasınca baxmadı. O gün özünə çox sual verdi.`],
  business: () => [`Bir gün qorxunu bir kənara qoyub öz işini qurdu. Gecələr hesablarla oyaq qaldı, səhərlər ilk gələn özü oldu.`],
  move: d => [`Sonra yol çantası yığıldı: ${ablS(d.from)} ${dat(d.to)}. Qatar pəncərəsindən geri qalan şəhərə baxanda bir parçasını orada qoyduğunu hiss etdi.`, `${cap(d.to)} onu ${d.kind === "paytaxt" ? "səs-küyü və işıqları" : d.kind === "rayon" ? "dağ havası və sakit axşamları" : "geniş küçələri"} ilə qarşıladı. Yeni şəhər, yeni küçələr, yeni “sabahınız xeyir”lər.`],
  wedding: d => [`${Yasda(P.flags.evli)} ${d.n ? d.n + " ilə" : "sevdiyi insanla"} ailə qurdu. Toy gecəsi musiqi səhərə qədər susmadı, o isə bütün gecə bir şeyi düşündü: “Bu, mənim həyatımdır.”`, `Və bir gün ${d.n ? d.n + " ilə" : "sevdiyi insanla"} eyni süfrənin arxasında oturmağa başladı. Bu, “biz” sözünün başlanğıcı idi.`],
  divorce: d => [d.jail ? `${d.n} onu gözləmədi. Həbsxanadan göndərilən məktublara cavab gəlmədi, sonra isə bir kağız gəldi: boşanma.` : `Amma bəzi evlər uzun dayanmır. ${d.n} ilə yolları ayrıldı. Ayrılıq qəfil olmadı; illərlə yığılan sükutdan doğdu.`],
  firstChild: d => [`${Yasda(d.at)} ilk dəfə ${P.g === "k" ? "ata" : "ana"} oldu. ${d.n} adlı balaca bir insan onun barmağını sıxanda dünya bir anlıq dayandı.` + (d.total > 1 ? ` Sonra ev daha da səsləndi: ${andList(d.names.slice(1))} ${daDe(d.names[d.names.length - 1])} dünyaya gəldi.` : ""), `Doğum evinin dəhlizində saatlar uzandı, sonra qapı açıldı: ${d.n}. O andan etibarən heç nə əvvəlki kimi deyildi.` + (d.total > 1 ? ` Zaman keçdikcə ${numWord(d.total)} uşağın səsi evi doldurdu.` : "")],
  grandchild: d => [`Saçları ağaranda qucağına ilk nəvə verildi: ${d.n}. Uşaqlarına vaxt tapa bilmədiyi nağılları indi nəvəsinə danışırdı.`, `${d.n} adlı nəvə dünyaya gəldi${d.total > 1 ? `, ardınca daha ${numWord(d.total - 1)}` : ""}. Bayram süfrəsi artıq böyük masaya sığmırdı.`],
  parentLoss: d => [`${cap(d.r === "ana" ? "anası" : "atası")} ${d.n} dünyasını dəyişəndə ${d.r === "ana" ? "evdəki ən isti otaq birdən soyudu" : "həyətdəki qapının cırıltısı da sanki susdu"}. O gün ilk dəfə hiss etdi ki, artıq onun arxasında heç kim dayanmır; indi o, kiminsə arxası olmalıdır.`, `${d.r === "ana" ? "Anası" : "Atası"} ${d.n} getdi. Telefon kitabçasında “${d.r === "ana" ? "Anam" : "Atam"}” yazılmış nömrəni uzun illər silə bilmədi.`],
  club: d => [`${Yasda(d.age)} ${d.c} klubunun formasını ilk dəfə geyindi. Soyunub-geyinmə otağında öz adı yazılmış şkafı görəndə uzun müddət ona baxdı: uşaqlıqdan bəri gözlədiyi an bu idi.`, `Peşəkar karyerası ${d.c} klubunda başladı. ${cap(d.city)} stadionunun işıqları altında ilk dəfə meydana çıxanda ayaqları titrəyirdi, ürəyi isə yox.`],
  emig: d => [(d.first ? `${Yasda(d.age)} çamadanını yığıb ${dat(d.city)} getdi (${d.country}). Yad dildə ilk “salam”, ilk kirayə otaq, gecələr evə zənglər. ` : `Sonra yol onu ${dat(d.country)} apardı: ${d.city}. `) + `${d.country} onun həyatının ${numWord(Math.max(1, d.yrs))} ilini aldı${d.cit ? ", ona ikinci pasport verdi" : ""}${d.stayed ? "; ömrünün sonuna qədər orada qaldı, amma ürəyinin bir parçası həmişə evdə idi." : "."}`],
  emigBack: d => [`İllər sonra vətənə qayıtdı. Hava limanında tanış hava, tanış səs-küy. ${d.from ? d.from + " onunla birlikdə gəldi: vərdişlərində, sözlərində, xatirələrində." : ""}`],
  abroad: d => [`Sonra ${d.country} çağırdı: ${d.c}. ${cap(d.city)} hava limanında onu yad dildə yazılmış bir lövhə qarşıladı. Gecələr evə zəng edir, anasının səsini eşidəndə susurdu.`, `${d.c} ilə imzaladığı müqavilə onu ${dat(d.city)} apardı. Yad şəhər, yad dil, yad mətbəx — amma top hər yerdə eyni dildə danışırdı.`],
  ownClub: d => [`${Yasda(d.age)} ${d.c} klubunun sahibi oldu. Tribunada deyil, direktorlar lojasında oturmaq başqa cür idi: hər qol sevinc, hər məğlubiyyət isə hesab-kitab idi.${d.titles ? ` Klub onunla ${numWord(d.titles)} dəfə çempion oldu.` : ""}${d.lost ? " Sonda borclar klubu əlindən aldı." : d.sold ? " Bir gün onu satdı və stadiondan son dəfə arxaya baxmadan çıxdı." : ""}`],
  teamTotals: d => [`Karyerası boyunca ${numWord(d.clubs)} klubda ${d.apps} oyuna çıxdı${d.gk ? `, ${d.cs} dəfə qapısını toxunulmaz saxladı` : d.k ? `, ${d.k} ${d.n} yazdı` : ""}.${d.cap ? " Kapitan sarğısını da daşıdı." : ""} Rəqəmlər soyuqdur, amma hər birinin arxasında bir axşam, bir tribuna, bir sevinc qışqırığı vardı.`],
  kidWedding: d => [`${cap(d.s)} ${d.n} ${d.w} ilə ailə quranda toyda hamıdan çox o rəqs etdi. Gecənin sonunda bir küncə çəkilib gözlərini sildi; heç kim görmədi, ya da görməzlikdən gəldi.`, `Bir gün ${d.s} ${d.n} evə ${d.w} adlı birini gətirdi. Süfrə açıldı, çay dəmləndi, və o anladı ki, nəsil artıq onun əlindən çıxıb öz yolu ilə gedir.`],
  kidUni: d => [`${d.n} universitetə qəbul olunanda nəticələri telefonda üç dəfə oxudu, sonra pəncərəyə dönüb uzun müddət danışmadı. Öz gəncliyi gözlərinin önündən keçdi.`],
  sibling: d => [`${d.r === "qardaş" ? "Qardaşı" : "Bacısı"} ${d.n} ailə qurub ${d.to} köçdü. Uşaqlıqda bir otağı bölüşən iki insan indi bayram zənglərində bir-birinin səsini axtarırdı.`],
  widow: d => [`${d.n} gedəndə evdə iki fincandan biri artıq çıxarılmadı. Qalan illəri o, bir az da tək, bir az da xatirələrlə yaşadı.`],
  friendAway: d => [`Uşaqlıq dostu ${d.n} uzaq bir ölkəyə köçdü. Əvvəlcə hər həftə zəng edirdilər, sonra bayramdan-bayrama.`],
  fall_surusme: () => [`Həyatın yolu elə o illərdə ilk dəfə əyildi. Kiçik bir “sabah edərəm”, kiçik bir yalan, kiçik bir boşluq... Heç biri təkbaşına təhlükəli görünmürdü.`, `Kənardan heç kim görmədi, amma o, yavaş-yavaş sürüşməyə başlamışdı.`],
  fall_enis: () => [`Sonra eniş sürətləndi. Telefon zəngləri cavabsız qaldı, verilən sözlər tutulmadı, ananın gözlərində narahatlıq kölgəsi daimi oldu.`, `İllər qaranlıq dəhliz kimi uzandı. Hər dəfə “bu dəfə dayanacağam” dedi və hər dəfə dayanmadı.`],
  fall_dib: () => [`Və nəhayət, dibə çatdı. Səhər oyananda niyə oyandığını bilmirdi. Güzgüdəki adamı tanımaqda çətinlik çəkirdi.`, `Elə bir gecə gəldi ki, aşağıda başqa pillə qalmamışdı. Dib soyuq və səssiz idi.`],
  fall_up: () => [`Amma hekayə burada bitmədi. Bir səhər pəncərəni açdı və uzun müddətdən sonra ilk dəfə havanın dadını hiss etdi. Qalxmaq yavaş oldu, amma o qalxdı.`, `Sonra dönüş gəldi: bir əl uzadıldı və o, bu dəfə həmin əli tutdu. Addım-addım öz həyatına geri qayıtdı.`],
  drink: () => [`Stəkan əvvəlcə təsəlli kimi gəldi, sonra isə ev sahibi kimi yerləşdi.`],
  gamble: () => [`Bir də qumar vardı: “bu dəfə mütləq udacağam” düşüncəsi ən bahalı yalan oldu.`],
  idle: () => [`Bir müddət ailənin çörəyini yedi, öz çörəyini qazanmadı. Anası susurdu, atası nəfəsini dərindən alırdı. Bu sükut sözdən ağır idi.`],
  politics: () => [`Bir gün ictimai işə qoşuldu: kənd meydanlarında, mədəniyyət evlərində insanların dərdini dinlədi.`],
  president: () => [`Və bir gün bütün ölkənin yükü onun çiyinlərinə düşdü. Prezident kreslosu yumşaq idi, amma o kresloda rahat yatan gecəsi az oldu.`],
  fame: () => [`Bir zaman gəldi ki, küçədə onu tanıyırdılar. Adı ekranlarda, dillərdə gəzirdi. Amma gecə evə qayıdanda yenə də o köhnə ${P.name} idi.`],
  pension: () => [`Təqaüdə çıxdığı gün iş masasını boşaldıb son dəfə qapını örtdü. Səhərlər artıq tələsmirdi; çayı yavaş içməyi indi öyrəndi.`, `Uzun illərin əməyi bir səhər bitdi. Təqaüd ona boşluq kimi yox, gec gələn bir istirahət kimi gəldi.`]
};
// a scene that opens each chapter: the age, the mood, the kind of town
const SCENE = {
  0: { bright: [k => `${k === "rayon" ? "Rayon həyətlərində" : "Şəhər həyətlərində"} günlər uzun, axşamlar şirin idi. Anaların “evə gəl!” səsi ilə bitən o oyunlar heç bitməyəcəkmiş kimi görünürdü.`, k => `${k === "rayon" ? "Kənddə səhərlər xoruz səsi ilə, axşamlar inək mələrtisi ilə gəlirdi" : "Səhərlər məktəb zəngi ilə, axşamlar həyətdəki top səsi ilə gəlirdi"}. Dünya kiçik idi, amma onun içində hər şey vardı.`], mixed: [k => `Uşaqlıq onun üçün həm nağıl, həm də sual idi. Böyüklərin pıçıltıları, qapı arxasında eşidilən səslər, yayın sonsuz günləri.`, k => `O illərin yaddaşı qarışıq rənglərdən toxunmuşdu: bayram süfrələri və bağlı qapılar, nənə nağılları və gecə eşidilən mübahisələr.`], dark: [k => `Uşaqlıq ona qayğısız gəlmədi. ${k === "rayon" ? "Kiçik evdə" : "Dar mənzildə"} böyüklərin dərdi uşağa da yük olurdu.`, k => `Bəzi uşaqlar erkən böyüyür. O da elələrindən idi: oyuncaqdan əvvəl qayğını tanıdı.`] },
  1: { bright: [k => `Yeniyetməlik pəncərəni taybatay açdı: musiqi, dostlar, ilk sirlər və hər şeyi bilmək iddiası.`, k => `On üç yaşından sonra zaman sürətləndi. Hər yay bir az daha uzun boy, bir az daha cəsarətli baxış gətirirdi.`], mixed: [k => `Güzgüdəki üz dəyişirdi, səs dəyişirdi, suallar çoxalırdı. Dünya onu bir az anlayır, bir az da anlamırdı.`, k => `Bu yaşlarda hər şey ya çox gülməli, ya da çox ağır görünürdü. Ortası yox idi.`], dark: [k => `Yeniyetməlik fırtına kimi gəldi. Qapılar çırpıldı, sözlər yarımçıq qaldı, o isə özünü dünyada tək hiss etdi.`, k => `Kimsə soruşsaydı “necəsən?”, “yaxşıyam” deyərdi. Amma heç kim soruşmurdu.`] },
  2: { bright: [k => `Gənclik qarşısında yüz yol açdı və o, cəsarətlə birini seçdi.`, k => `İyirmi yaşın havası başqa olur: hər səhər bir imkan, hər axşam bir plan.`], mixed: [k => `Gəncliyin yol ayrıcında hər seçim bir qapı açır, birini də səssizcə bağlayırdı.`, k => `Bu illər tələsik və dolaşıq keçdi. Hər qərar ya çox tez, ya da çox gec verilirdi.`], dark: [k => `Gəncliyin ilk illəri dumanlı keçdi. Asan yol həmişə yaxında idi və həmişə çağırırdı.`, k => `Gənclik ona qanad yox, yük kimi gəldi. Hər gün eyni sual: “Bundan sonra nə?”`] },
  3: { bright: [k => `Həyatın günortası gəlmişdi: əllər işdə, ürək evdə, gözlər isə hələ də uzaqlarda.`, k => `Otuzlar ona yaraşdı. Artıq başqaları ona arxalanırdı və o, bunu sevirdi.`], mixed: [k => `Bu illər ağır yüklə gəldi: iş, ev, qayğı. Hər gün bir az yorğunluq, bir az da ümid gətirirdi.`, k => `Bu yaşlarda zaman ayla yox, hesab-fakturalarla, uşaq bağçası növbələri ilə ölçülürdü.`], dark: [k => `Bu illər ondan çox şey istədi və çox şey aldı.`, k => `Otuzlar onu yorğun qarşıladı. Ev, iş, dostlar: hər biri bir az uzaqlaşırdı.`] },
  4: { bright: [k => `Saçına ilk ağ düşəndə gülümsədi. Orta yaş ona qorxu yox, sakitlik gətirmişdi.`, k => `Qırxdan sonra o, nəhayət, özü ilə barışdı. Səhv etdiyi yerləri bilirdi, amma artıq onları daşımırdı.`], mixed: [k => `Orta yaş öz sualı ilə gəldi: “Doğru yolda idimmi?” Cavab hər gün bir az dəyişirdi.`, k => `Bu illərdə bəzi qapılar bağlandı, bəziləri isə gec də olsa açıldı.`], dark: [k => `Orta yaş keçmişin hesabını gətirdi. Bəzi borclar puldan ağır idi.`, k => `Orta yaşın çiyinlərinə düşən yük heç vaxt yüngülləşmədi.`] },
  5: { bright: [k => `Axşam yumşaq gəldi. Pəncərə önündə çay, nəvələrin səsi, köhnə fotoşəkillər.`, k => `Qocalıq ona köhnə dost kimi gəldi: tələsmədən, xəbərdarlıq edərək, yumşaq.`], mixed: [k => `Axşam yaxınlaşdıqca keçmiş daha tez-tez qapını döyürdü: bəzən gülüşlə, bəzən peşmançılıqla.`, k => `Ağ saçlar, yavaş addımlar, uzun xatirələr. Bəzi günlər yüngül, bəziləri ağır keçirdi.`], dark: [k => `Qocalıq yorğun gəldi. Telefon nadir hallarda çalırdı, saat isə həmişəkindən yavaş işləyirdi.`, k => `Son illər səssiz keçdi. Qonşu qapısı belə nadir döyülürdü.`] }
};
const CLOSING = {
  bright: ["Sonralar bu illəri xatırlayanda gözlərində işıq yanırdı.", "Bu fəsil bir yay axşamı kimi isti bitdi.", "Və hələ qarşıda çox şey vardı."],
  mixed: ["Bu illər onu dəyişdi, amma sındırmadı.", "Fəsil bitdi, onun öyrətdikləri isə qaldı.", "Həyat öz bildiyi kimi axıb gedirdi."],
  dark: ["Bu fəsil ağır bitdi, amma kitab hələ bağlanmamışdı.", "Kənardan baxan deyərdi: “Hələ gec deyil.” O isə bunu hələ eşitmirdi.", "Qaranlıq uzun çəkdi."]
};
const LAST_CLOSE = {
  bright: ["Saat isə yavaş-yavaş son səhifəyə yaxınlaşırdı.", "Günəş üfüqə enirdi, amma hələ isti idi."],
  mixed: ["Kitabın son vərəqləri artıq görünürdü.", "Və saat öz işini görürdü, səssizcə."],
  dark: ["Son səhifələr ağır çevrilirdi.", "Gecə yaxınlaşırdı və o, bunu hiss edirdi."]
};
// the mood of a chapter: how happy the years were, and what happened in them
const GOOD = { emig: 1, emigBack: 1, ownClub: 1, club: 1.5, abroad: 1, wedding: 2, firstChild: 2, promo: 1, medal: 1.5, diploma: 1, uni: 0.5, grandchild: 1.5, kidWedding: 1, fall_up: 2, firstLove: 1, business: 0.5, president: 1, release: 1 };
const BAD = { parentLoss: 1.5, grandLoss: 0.5, divorce: 2, prison: 3, crime: 1, fired: 1.5, fall_surusme: 1, fall_enis: 2, fall_dib: 3, widow: 2.5, parentsSplit: 2, drink: 1.5, gamble: 1.5, idle: 1.5, heartbreak: 0.5 };
function stageMood(from, to, facts) {
  const s = (P.snap || []).filter(x => x.a >= from && x.a <= to);
  const h = s.length ? s.reduce((a, x) => a + x.h, 0) / s.length : P.st.happy;
  const f = s.length ? Math.max(...s.map(x => x.f)) : P.fall || 0;
  let sc = Math.max(-3, Math.min(1.5, (h - 75) / 10));
  for (const x of facts || []) sc += (GOOD[x.k] || 0) - (BAD[x.k] || 0);
  return f >= 50 || sc <= -1.5 ? "dark" : sc >= 2 && f < 25 ? "bright" : "mixed";
}
function tellFact(f, i) { const v = BEAT[f.k] && BEAT[f.k](f.d); return v && v.length ? bp(v, f.k + f.age + ":" + i) : ""; }
// short labels for the turning points in the reading
const TURN = { emig: "Mühacirət", emigBack: "Vətənə dönüş", ownClub: "Öz klubu", club: "İlk peşəkar klub", abroad: "Xaricdə karyera", parentsSplit: "Valideynlərin ayrılığı", firstLove: "İlk sevgi", army: "Hərbi xidmət", crime: "Qanunla ilk toqquşma", prison: "Həbs", release: "Azadlıq", firstJob: "İlk iş", promo: "Karyerada zirvə", fired: "İşini itirdiyi gün", business: "Öz işini qurdu", move: "Başqa şəhərə köç", wedding: "Ailə qurdu", divorce: "Ayrılıq", firstChild: "İlk övlad", parentLoss: "Valideyn itkisi", widow: "Həyat yoldaşını itirdi", fall_surusme: "İlk yanlış dönüş", fall_enis: "Eniş sürətləndi", fall_dib: "Dibə vurduğu il", fall_up: "Yolun yenidən düzəldiyi il", president: "Prezident oldu", pension: "Təqaüd", uni: "Universitet", medal: "Ən böyük medal" };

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
  const tr = P.tr, keys = Object.keys(TRAIT_TXT);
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
  const turning = storyFacts().filter(f => TURN[f.k]).map(f => ({ age: f.age, t: TURN[f.k] })).filter((x, i, a) => i === 0 || x.t !== a[i - 1].t).slice(0, 8);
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
const FILL = [
  ["O illərdən yaddaşda qalan: isti çörək qoxusu, həyətdə qovulan top, axşam yeməyinə çağıran səs.", "Uşaqlıq böyük hadisələrlə yox, kiçik sevinclərlə ölçülürdü."],
  ["Bu illər səssiz, amma dərin keçdi: kitablar, musiqi, gecə yarısına qədər dostlarla danışılan söhbətlər.", "Heç nə böyük görünmürdü, amma hər şey onu formalaşdırırdı."],
  ["Gənclik illəri tələsik keçdi: bir az axtarış, bir az gözləmə, bir az da özünü tanıma.", "Bu illərdə o, kim olmadığını öyrəndi. Kim olduğunu öyrənmək isə sonraya qaldı."],
  ["Günlər bir-birinə bənzəyirdi: iş, ev, axşam çayı. Amma bu sadəlikdə də bir sükunət vardı.", "Böyük hadisələr olmadı, kiçik qayğılar isə heç bitmədi."],
  ["Bu illərdə həyat sakit çay kimi axırdı: səs-küysüz, amma dayanmadan.", "Geriyə baxanda bu illər bir göz qırpımı kimi görünürdü."],
  ["Axşamlar uzun, söhbətlər yavaş oldu. Keçmiş tez-tez qonaq gəlirdi.", "O, pəncərədən baxıb illəri sayırdı və hər birini bir az bağışlayırdı."]
];
function epilogue() {
  const s = lifeSummary(), sp = P.people.find(p => p.role === "həyat yoldaşı" && p.alive), kids = P.people.filter(p => p.role === "uşaq" && p.alive), gk = P.people.filter(p => p.role === "nəvə" && p.alive);
  const out = [];
  const c = P.cause || "";
  out.push(/qocalıq/.test(c) ? `${Yasda(P.age)}, bir səhər, ${P.name} yuxudan oyanmadı. Üzündə sakit bir ifadə vardı, sanki uzun yolun sonunda nəhayət oturub dincəlmişdi.`
    : /zamanı|hadisə|qəza/.test(c) ? `${Yasda(P.age)} həyat gözlənilmədən qırıldı: ${c}. Yarımçıq qalan sözlər, açıq qalan qapılar oldu.`
    : `${Yasda(P.age)} ${c ? c + " onu" : "ölüm onu"} bu dünyadan apardı. Son günlərində pəncərədən çox baxdı, az danışdı.`);
  const mourn = [sp && sp.name, ...kids.map(k => k.name)].filter(Boolean);
  out.push(mourn.length ? `Onu ${andList(mourn)} yola saldı${gk.length ? `; nəvələrin ${gk.length > 1 ? "ən balacası" : "biri"} nə baş verdiyini anlamadan bütün gün babasının${P.g === "q" ? "" : ""} köhnə şərfini əlindən buraxmadı` : ""}.`.replace("babasının", P.g === "q" ? "nənəsinin" : "babasının")
    : `Onu yola salanlar az oldu: bir-iki qonşu, köhnə bir tanış. Amma hər ömür kiminsə yaddaşında bir iz qoyur.`);
  const dream = DREAMS.find(d => d.id === P.dream);
  if (dream) out.push(s.becameId === P.dream ? `Beş yaşında “${dream.t.toLowerCase()} olacağam” deyən o balaca uşaq sözünün üstündə durmuşdu. Bəlkə də ən böyük qələbəsi bu idi.`
    : `Uşaqlıqda ${dream.t.toLowerCase()} olmaq istəyirdi. Bu arzu gerçəkləşmədi, amma həyat ona başqa yollar göstərdi${s.became ? `: ${lc(s.became)} kimi yaşadı` : ""}. Həyat, sən nə qəribəsən.`);
  const END = { early: "Onun kitabı nazik oldu, amma hər səhifəsi işıqlı idi.", fell: "Bu kitabın son səhifələri qaranlıqdır. Amma oxuyan bilsin: hər səhifədə bir dönüş imkanı vardı.", risen: "Onun hekayəsi yıxılmaq haqqında deyil, qalxmaq haqqında idi.", leader: "Tarix onu necə xatırlayacaq, bilinmir. Amma evdə, axşam çayının başında o, sadəcə bir insan idi.", dream: "O, uşaqlıq ulduzunun arxasınca getdi və çatdı.", fame: "Alqışlar susdu. Qalan isə sevdiyi bir neçə üz oldu.", wanderer: "Çox şəhər gördü, çox qapı açdı. Evi isə həmişə yanında daşıdığı xatirələr oldu.", family: "Ən böyük mirası ev istisi oldu. O ocaq hələ də yanır.", quiet: "Sakit bir ömür idi. Amma sakit ömür də bir dünyadır." };
  if (typeof agEpilogue === "function") out.push(...agEpilogue()); // "Bu yolu seçsəydin…" (js/agents.js)
  out.push(END[lifeArchetype()]);
  return out;
}
function lifeBook() {
  const arch = lifeArchetype(), A = ARCH[arch], s = lifeSummary(), facts = storyFacts();
  const chapters = [];
  BOOK_STAGES.forEach((st, i) => {
    if (P.age < st.from) return;
    const from = i === 0 ? 0 : st.from, to = Math.min(st.to, P.age), mood = stageMood(st.from, to, facts.filter(f => f.age >= from && f.age <= to));
    const kind = place((P.moves || []).filter(m => m.age <= st.from).map(m => m.to).pop() || (P.moves && P.moves[0] ? P.moves[0].from : P.city)).kind;
    let beats = facts.filter(f => f.age >= from && f.age <= to).map((f, j) => tellFact(f, j)).filter(Boolean);
    if (beats.length > 7) beats = beats.filter((_, j) => j < 2 || j >= beats.length - 5);
    const scene = bp(SCENE[i][mood], "s" + i)(kind);
    const paras = i === 0 && beats.length ? [beats.shift(), scene + (beats.length ? " " + beats.shift() : "")] : [scene + (beats.length ? " " + beats.shift() : "")];
    if (!beats.length) paras.push(bp(FILL[i], "f" + i));
    while (beats.length) paras.push(beats.splice(0, 2).join(" "));
    const last = to >= P.age; // the chapter the life ends in leads into the epilogue
    paras[paras.length - 1] += " " + (last ? bp(LAST_CLOSE[mood], "lc" + i) : bp(CLOSING[mood], "c" + i));
    chapters.push({ n: st.n, title: bp(st.t, "t" + i), ages: `${st.from}–${to} yaş`, mood, text: paras });
  });
  chapters.push({ n: "", title: "Son", ages: "", mood: "mixed", text: epilogue() });
  return { title: `${s.name}: ${A.t}`, arch, epigraph: A.epi, poem: POEMS[arch], chapters, reading: lifeReading() };
}
