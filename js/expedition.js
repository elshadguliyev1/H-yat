/* Expeditions: the "Unudulmuş Sahillər" map (invented places), planning (team, supplies, budget, sponsor),
   quarters on the road with decisions, discoveries and what becomes of them years later.
   State: P.kesf = { seen:{node:age}, tries:{node:n}, done:[…], cur:null|{…}, curse:null|{…}, list:[discoveries] }.
   Everything is created lazily (kx()), so old saves need no migration. UI code here never calls R(). */
"use strict";

// ---------- the map: 10 invented places; most are hidden in fog until a rumour, a find or a story reveals them ----------
const KX_NODES = {
  liman:  { t: "Köhnə Liman", icon: "⚓", kind: "baza", x: 40, y: 214, d: "Bütün yollar buradan başlayır. Balıqçılar hər şeyi bilir, amma hamısını demir." },
  burun:  { t: "Qayalı Burun mayakı", icon: "🗼", kind: "sahil", x: 104, y: 168, diff: 1, q: 1, need: [], boat: false, open: true,
    d: "Otuz ildir sönük duran mayak. Deyirlər, son mayakçı bir gecə yoxa çıxıb.",
    find: { t: "Mayakçının gündəliyi", icon: "📔", type: "sirr", fame: 3, value: 400, reveal: ["duman"], museum: "Dəniz Tarixi Muzeyi",
      d: "Pilləkənin altındakı dəmir qutuda nəm çəkmiş gündəlik. Son səhifədə titrək xətlə: “Duman çəkiləndə ada görünür. Mən gedirəm.”" } },
  qamis:  { t: "Qamışlıq deltası", icon: "🌾", kind: "delta", x: 70, y: 112, diff: 1, q: 2, need: [], boat: false, open: true,
    d: "Çayın dənizə yüz qolla töküldüyü yer. Qayıqla belə azmaq asandır.",
    find: { t: "Kəhrəba ləçəkli zanbaq", icon: "🌼", type: "nov", fame: 7, value: 1500, reveal: ["sehir"], museum: "Təbiət Tarixi Muzeyi", base: "Kəhrəba zanbağı",
      d: "Qamışların arasında, qədim kanal daşlarının yanında heç bir kitabda olmayan çiçək. Ləçəkləri günəşdə kəhrəba kimi parlayır. Kanal daşları isə kimsə buranı vaxtilə suvarıb deyir." } },
  duman:  { t: "Duman adası", icon: "🌫️", kind: "ada", x: 176, y: 204, diff: 2, q: 2, need: [], boat: true,
    d: "İldə cəmi bir neçə gün dumandan çıxan ada. Xəritələrdə “ehtimal olunan sahil” deyə yazılıb.",
    find: { t: "Daş xəritə lövhəsi", icon: "🗿", type: "xerite", fame: 6, value: 3500, reveal: ["magara", "resed"], museum: "Dəniz Tarixi Muzeyi",
      d: "Mayakçının izləri sahildə daş daxmaya aparır. İçəridə divara söykənmiş daş lövhədə cızılmış xəritə: iki işarə, biri dənizin altında, biri təpənin başında." } },
  sehir:  { t: "Qumaltı Ərkan — səssiz şəhər", icon: "🏛️", kind: "şəhər", x: 128, y: 58, diff: 3, q: 3, need: [], boat: false,
    d: "Qumun altında qalmış şəhər. Çobanlar deyir ki, küləkli gecələrdə zəng səsi gəlir.",
    find: { t: "Mis lövhələr arxivi", icon: "📜", type: "artefakt", fame: 14, value: 14000, curse: 0.35, curseT: "Qara güzgü", museum: "Milli Tarix Muzeyi", later: ["kx_lovhe_oxundu", 8, 14],
      d: "Qumdan bir qapı, qapının arxasında yüzlərlə mis lövhə. Hamısı eyni əl yazısı ilə. Bu şəhər yazıb, sonra susub." } },
  asirim: { t: "Qarğa aşırımı", icon: "🏔️", kind: "dağ", x: 214, y: 44, diff: 3, q: 2, need: ["alpinist"], boat: false,
    d: "Yayda belə qar qalan keçid. Qədim karvan yolu buradan keçirmiş, sonra unudulub.",
    find: { t: "Buzda donmuş karvan", icon: "🐫", type: "artefakt", fame: 11, value: 8000, reveal: ["vadi"], museum: "Milli Tarix Muzeyi", later: ["kx_karvan_nesli", 5, 10],
      d: "Buz çatının içində yük heybələri, ipək top-topu, bir də sağ qalmış məktub: “Vadidə daş quşlar yatır. Kimsə inanmayacaq.”" } },
  magara: { t: "Mavi Boğaz sualtı mağarası", icon: "🌊", kind: "sualtı", x: 262, y: 222, diff: 4, q: 2, need: ["dalgic"], boat: true,
    d: "Ağzı suyun altında olan mağara. Gecələr içindən mavi işıq süzülür.",
    find: { t: "İşıq saçan bakteriya koloniyası", icon: "🦠", type: "elm", fame: 12, value: 5000, idea: "isiq", museum: "Dəniz Tədqiqatları İnstitutu",
      d: "Mağaranın qaranlıq zalında divarlar canlıdır: milyardlarla mikroskopik orqanizm mavi işıq saçır. Bunu laboratoriyada çoxaltmaq olsa, elektriksiz işıq olar." } },
  resed:  { t: "Ulduzlu Təpə rəsədxanası", icon: "🔭", kind: "xaraba", x: 252, y: 128, diff: 3, q: 2, need: [], boat: false,
    d: "Təpənin başında yarıuçuq dairəvi bina. Kim tikib, bilinmir.",
    find: { t: "Bürünc astrolabiya", icon: "🧭", type: "artefakt", fame: 9, value: 11000, curse: 0.15, curseT: "Geri gedən saat", reveal: ["son"], museum: "Elm və Texnika Muzeyi",
      d: "Daşların altında bürünc alət. Diskləri fırladanda ulduzlar adi səmaya uyğun gəlmir: bir ulduz artıqdır və o, dənizin üstündə, xəritədə olmayan bir yeri göstərir." } },
  vadi:   { t: "Kəhrəba vadisi", icon: "🦴", kind: "vadi", x: 310, y: 62, diff: 4, q: 3, need: ["alpinist"], boat: false,
    d: "Dağların arasında, yalnız aşırımdan keçərək çatılan qapalı vadi.",
    find: { t: "Naməlum nəhəng quşun fosili", icon: "🦅", type: "nov", fame: 18, value: 22000, museum: "Təbiət Tarixi Muzeyi", base: "Daş qartal",
      d: "Qayanın içində qanadları açıq yatan quş: qanadlarının arası avtobus boyda. Karvan məktubu yalan demirmiş." } },
  son:    { t: "Xəritədə olmayan ada", icon: "🏝️", kind: "ada", x: 322, y: 176, diff: 5, q: 4, need: [], boat: true,
    d: "Astrolabiyanın göstərdiyi yer. Gəmilər bu sulardan yan keçir.",
    find: { t: "Dünyadan xəbərsiz yaşayan kənd", icon: "🛖", type: "ada", fame: 30, value: 0,
      d: "Sahildə uşaqlar sənə baxır, qorxmurlar. Kəndin ağsaqqalı sənin dilinə bənzəyən köhnə bir dildə danışır: “Babalarımız dedi ki, bir gün kimsə gələcək. Sən gələn adamsan?”" } }
};
const KX_ROLES = {
  beledci:  { t: "Bələdçi", icon: "🧭", pay: 350, d: "yolu tapır, azmaq və xəyanət riski azalır" },
  hekim:    { t: "Səhra həkimi", icon: "⛑️", pay: 450, d: "xəstəlik və yaralar yüngül keçir" },
  dalgic:   { t: "Dalğıc", icon: "🤿", pay: 550, d: "sualtı yerlər üçün mütləqdir" },
  alpinist: { t: "Alpinist", icon: "🧗", pay: 500, d: "dağ keçidləri üçün mütləqdir" },
  arxeoloq: { t: "Arxeoloq", icon: "🏺", pay: 400, d: "tapıntını düzgün qazır, ehtimal və dəyər artır" }
};
const KX_SUP = [{ t: "Az", per: 150, food: 2, mor: -10 }, { t: "Kifayət", per: 350, food: 3, mor: 0 }, { t: "Bol", per: 650, food: 4, mor: 8 }];
const KX_SPONSOR = {
  oz:         { t: "Öz pulumla", share: 0, d: "Tapıntı tam sənindir." },
  cemiyyet:   { t: "Coğrafiya Cəmiyyətinin qrantı", share: 0.6, d: "Xərcin 60%-ni ödəyir, tapıntı muzeyə verilməlidir." },
  kolleksiya: { t: "Özəl kolleksiyaçı", share: 0.75, d: "Xərcin 75%-ni ödəyir, tapıntını o alır (sənə dəyərin 20%-i)." },
  institut:   { t: "İnstitut (iş yerin)", share: 0.7, d: "Xərcin 70%-ni iş yerin ödəyir, maaşın davam edir, tapıntı muzeyə gedir." }
};
const KX_BOAT = 1200, KX_BASE = 300, KX_MAX_TEAM = 3;

function kx() {
  if (!P.kesf) P.kesf = { seen: {}, tries: {}, done: [], cur: null, curse: null, list: [] };
  const K = P.kesf;
  for (const [id, n] of Object.entries(KX_NODES)) if ((n.open || id === "liman") && K.seen[id] == null) K.seen[id] = P.age;
  for (const f of Object.keys(P.flags)) if (f.startsWith("kxr_")) { const id = f.slice(4); if (KX_NODES[id] && K.seen[id] == null) { K.seen[id] = P.age; log(`🗺️ Xəritədə yeni yer açıldı: ${KX_NODES[id].t}.`); } delete P.flags[f]; }
  return K;
}
function kxAway() { return !!(P && P.kesf && P.kesf.cur); }
function kxVisible(id) { return id in kx().seen; }
// a discovery for the "Kəşflərim" list (engineering and patents use it too)
function discoveryAdd(e) { const K = kx(); K.list.push(Object.assign({ age: P.age, day: P.day }, e)); }

// ---------- planning (pure: no randomness, used by the UI preview and by the start) ----------
function kxSponsors(nodeId) {
  const n = KX_NODES[nodeId], out = ["oz"];
  if (P.job && !P.job.susp && P.job.id === "tedqiqatci") out.push("institut");
  if (P.fame >= 12 || kx().list.length || P.edu.master || P.flags.phd != null) out.push("cemiyyet");
  if (n && n.diff >= 2 && n.find.type !== "ada") out.push("kolleksiya");
  return out;
}
function kxBudget(plan) {
  const n = KX_NODES[plan.node]; if (!n || !n.q) return 0;
  const team = (plan.team || []).reduce((a, r) => a + KX_ROLES[r].pay, 0);
  return KX_BASE + (n.boat ? KX_BOAT : 0) + n.q * (team + KX_SUP[plan.sup ?? 1].per);
}
function kxOwnCost(plan) { return Math.round(kxBudget(plan) * (1 - KX_SPONSOR[plan.sponsor || "oz"].share)); }
function kxMissing(plan) { const n = KX_NODES[plan.node]; return (n.need || []).filter(r => !(plan.team || []).includes(r)); }
// chance of making the find at the end (road events add luck and morale on top)
function kxOdds(node, team, mor, luck) {
  const n = KX_NODES[node], has = r => team.includes(r);
  const jobB = P.job && !P.job.susp && P.job.id === "tedqiqatci" ? 0.04 * (P.job.lv + 1) : 0;
  return clamp(0.5 + (has("arxeoloq") && ["artefakt", "xerite", "sirr"].includes(n.find.type) ? 0.1 : 0) + (has("beledci") ? 0.06 : 0) + (luck || 0) * 0.07 + ((mor ?? 60) - 50) / 250
    + (P.st.smarts - 50) / 400 + (P.st.fitness - 50) / 500 - n.diff * 0.07 + Math.min(3, (kx().tries[node] || 0)) * 0.06 + jobB, 0.06, 0.93);
}
// danger per quarter on the road: 0..1 (also shown as a word)
function kxDanger(plan) {
  const n = KX_NODES[plan.node], team = plan.team || [];
  return clamp(0.08 + n.diff * 0.07 + (team.includes("beledci") ? -0.05 : 0.04) + (team.includes("hekim") ? -0.05 : 0) + ((plan.sup ?? 1) === 0 ? 0.1 : (plan.sup ?? 1) === 2 ? -0.04 : 0) + (P.st.health < 60 ? 0.06 : 0) + kxMissing(plan).length * 0.2, 0.03, 0.9);
}
const kxDangerWord = d => d < 0.18 ? "aşağı" : d < 0.32 ? "orta" : d < 0.5 ? "yüksək" : "çox yüksək";
function kxCanPlan() { return P.age >= 18 && P.age <= 72 && freeNow() && !isPres() && !kxAway() && P.st.health >= 35; }
// what the start does to an ordinary job: a long absence ends it (the explorer's own institute and a business wait)
function kxJobNote(nodeId) {
  const n = KX_NODES[nodeId];
  if (!P.job || P.job.susp || P.job.id === "tedqiqatci" || P.job.id === "biznes" || n.q < 2) return "";
  return CAREERS[P.job.id].track === "politics" ? "" : `${n.q * 3} ay yoxluğa heç bir iş yeri dözmür: ${jobTitle()} işindən çıxmalı olacaqsan.`;
}
function kxStart(plan) {
  const K = kx(), n = KX_NODES[plan.node];
  if (!n || !n.q || !kxVisible(plan.node)) return { err: "Bu yer hələ xəritədə yoxdur." };
  if (!kxCanPlan()) return { err: "İndi ekspedisiyaya çıxa bilməzsən." };
  const team = [...new Set(plan.team || [])].filter(r => KX_ROLES[r]).slice(0, KX_MAX_TEAM);
  if (kxMissing({ node: plan.node, team }).length) return { err: "Komandada lazım olan mütəxəssis yoxdur: " + kxMissing({ node: plan.node, team }).map(r => KX_ROLES[r].t.toLowerCase()).join(", ") + "." };
  const sponsor = kxSponsors(plan.node).includes(plan.sponsor) ? plan.sponsor : "oz", sup = clamp(plan.sup ?? 1, 0, 2);
  const cost = kxOwnCost({ node: plan.node, team, sup, sponsor });
  if (P.money < cost) return { err: `Pul çatmır: sənin payın ${fmtMoney(cost)}.` };
  P.money -= cost;
  const ch = [["money", -cost]], jn = kxJobNote(plan.node);
  if (jn) { endJob("uzun ekspedisiyaya getdi"); }
  const members = team.map(r => { const g = pick(["k", "q"]); return { role: r, name: pick(NAMES[g]), g, loyal: rnd(45, 85) }; });
  K.cur = { node: plan.node, team: members, sup, sponsor, food: KX_SUP[sup].food * n.q + 1, qTotal: n.q, qLeft: n.q, mor: clamp(60 + KX_SUP[sup].mor), luck: 0, rival: false, ev: null, res: null, age: P.age, day: P.day, cost, notes: [] };
  P.flags.kx_basladi = P.flags.kx_basladi ?? P.age;
  if (P.job && P.job.id === "tedqiqatci") P.job.perf = clamp(P.job.perf + 5);
  log(`🧭 Ekspedisiya başladı: ${n.t}. Komanda: ${members.length ? members.map(m => `${m.name} (${KX_ROLES[m.role].t.toLowerCase()})`).join(", ") : "təkbaşına"}.`);
  return { text: `${n.icon} ${n.t} istiqamətində yola düşdün. Təxminən ${n.q * 3} ay. ${members.length ? members.map(m => m.name).join(", ") + " limanda əl yellədi, sonra yükləri gəmiyə atdı." : "Təkbaşına. Yalnız sən, xəritə və bir az da cəsarət."}${jn ? " " + jn : ""}`, changes: ch };
}

// ---------- the road: one decision every quarter ----------
const kxHas = (C, r) => C.team.some(m => m.role === r);
const kxNode = C => KX_NODES[C.node];
const KX_ROAD = [
  { id: "firtina", icon: "⛈️", w: 3, when: C => kxNode(C).boat, t: C => "Göy qaraldı, dalğalar gəminin üstündən aşır. Kapitan qışqırır: “Ya geri dönürük, ya da hamımız dua edirik!”",
    ch: [
      { t: "Ən yaxın sahildə gözləyin (+3 ay)", go: C => { C.qLeft++; C.mor -= 6; return { r: "Üç ay sahil qayalarında gözlədiniz. Yemək azaldı, səbr də. Amma hamı sağ qaldı.", fx: { happy: -3 } }; } },
      { t: "Fırtınanın içindən keçin", go: C => chance(0.45 + P.st.fitness / 300 - kxNode(C).diff * 0.04) ? (C.mor += 12, C.luck += 1, { r: "Gəmi cırıldadı, amma keçdi. Səhər dəniz şüşə kimi idi. Komanda sənə başqa gözlə baxırdı.", fx: { happy: 6 } }) : (C.food -= 3, C.mor -= 12, { r: "Dalğa ərzaq qutularının yarısını apardı. Bir anlıq hamı susdu: geri yol da uzundur.", fx: { health: -8, happy: -6 } }) },
      { t: "Bələdçinin bildiyi körfəzə sığının", cond: C => kxHas(C, "beledci"), go: C => { C.mor += 4; return { r: `${C.team.find(m => m.role === "beledci").name} qayaların arxasında gizli körfəzi bilirdi. Fırtına başınızın üstündən keçdi.`, fx: { happy: 3 } }; } }
    ] },
  { id: "qizdirma", icon: "🤒", w: 3, when: () => true, t: C => C.team.length ? `${C.team[0].name} gecə qızdırmadan sayıqlayır. Səhərə yaxın sən də titrəməyə başladın.` : "Gecə qızdırma başladı. Çadırda təksən, termometr isə çantanın dibində qalıb.",
    ch: [
      { t: "Həkimə güvən", cond: C => kxHas(C, "hekim"), go: C => { C.mor += 3; return { r: `${C.team.find(m => m.role === "hekim").name} iki gün yatmadı. Üçüncü gün hamı ayağa qalxdı.`, fx: { health: -2 } }; } },
      { t: "Bir neçə gün dayanıb dincəlin", go: C => { C.food -= 1; return { r: "Dörd gün düşərgədə qaldınız. Qızdırma getdi, ərzaq azaldı.", fx: { health: -4 } }; } },
      { t: "Dayanmadan davam et", go: C => chance(P.st.health / 130) ? (C.mor -= 3, { r: "Dişini sıxıb yeridin. Bədənin səndən güclü çıxdı.", fx: { health: -6, fitness: 1 } }) : (C.mor -= 10, { r: "Yolda huşunu itirdin. Gözünü açanda komanda başının üstündə idi, səmada isə qartallar.", fx: { health: -14 } }) }
    ] },
  { id: "xeyanet", icon: "🗝️", w: 2, when: C => C.team.length >= 2, t: C => { const m = C.team.reduce((a, b) => a.loyal <= b.loyal ? a : b); C.susp = m.name; return `Gecə yarısı oyandın. ${m.name} fənərin işığında sənin xəritənin surətini çıxarır. Səni görəndə əlləri dondu.`; },
    ch: [
      { t: "Üzünə de və komandadan qov", go: C => { const i = C.team.findIndex(m => m.name === C.susp); const m = C.team.splice(i, 1)[0]; C.mor -= 4; if (typeof traitHit === "function") traitHit("confront", 3); return { r: `${m.name} səhər səssizcə çantasını götürüb getdi. Bir adam azaldı, amma yuxun rahatlaşdı.`, fx: { happy: -2 } }; } },
      { t: "Görməzdən gəl", go: C => { C.rival = true; if (typeof traitHit === "function") traitHit("patience", 2); return { r: "Heç nə demədin. Səhər hamı gülümsəyirdi. Bu gülüşlərin biri yalan idi.", fx: {} }; } },
      { t: "Danış: tapıntıdan ona pay ver", go: C => { const m = C.team.find(x => x.name === C.susp); if (m) m.loyal = 95; C.mor += 5; if (typeof traitHit === "function") traitHit("forgiveness", 2); return { r: `${C.susp} ağladı: borcu varmış, kimsə xəritəyə pul vəd edibmiş. İndi o, komandanın ən sadiq adamıdır.`, fx: { happy: 2 } }; } }
    ] },
  { id: "kohne_duserge", icon: "🏕️", w: 3, when: () => true, t: () => "Yolun kənarında kimsə vaxtilə düşərgə salıb: sönmüş ocaq, paslı qab-qacaq, bir də daşın altında bükülü kağız.",
    ch: [
      { t: "Hər şeyi diqqətlə araşdır (yolu uzadır)", go: C => { if (chance(0.55 + P.st.smarts / 300)) { C.luck += 2; return { r: "Kağız köhnə ekspedisiyanın qeydləri imiş. Onlar sənin getdiyin yerə çatmayıb, amma yarı yolu çəkiblər.", fx: { smarts: 2 } }; } C.food -= 1; return { r: "Saatlarla axtardın, kağız yalnız köhnə bir alış-veriş siyahısı idi. Kimsə yolda duz almağı unutmamaq istəyirmiş.", fx: {} }; } },
      { t: "Vaxt itirmə, davam et", go: C => { C.mor += 2; return { r: "Ötüb keçdiniz. Bəzən bilməmək daha yüngüldür.", fx: {} }; } }
    ] },
  { id: "yerli", icon: "🧓", w: 3, when: () => true, t: C => `Yolda qoca bir çoban ocağın başında çay qaynadır. “${kxNode(C).t}? Ora gedən çox olub. Qayıdan az.” Sonra əlavə edir: “Yolu bilirəm. Pulsuz deyil.”`,
    ch: [
      { t: "Ona 300 ₼ ver, yolu göstərsin", cond: () => P.money >= 300, go: C => { C.luck += 2; C.mor += 3; return { r: "Çoban səni elə cığırla apardı ki, heç bir xəritədə yoxdur. Ayrılanda dedi: “Daşlara toxunanda icazə istə.”", fx: { money: -300 } }; } },
      { t: "Çayını iç, söhbət et", go: C => { C.mor += 5; if (chance(0.3)) { C.luck += 1; return { r: "Pulsuz da olsa, bir sirr dedi: “Gecələr işıq hansı tərəfdən gəlirsə, ora get.”", fx: { happy: 4 } }; } return { r: "Çay acı, söhbət şirin idi. Yolu demədi, amma sənə bir parça pendir verdi.", fx: { happy: 3 } }; } },
      { t: "Nəzakətlə imtina et", go: C => ({ r: "Qoca çiyinlərini çəkdi: “Dağ da səni belə yola salacaq.”", fx: {} }) }
    ] },
  { id: "ucqun", icon: "🏔️", w: 3, when: C => ["dağ", "vadi"].includes(kxNode(C).kind), t: () => "Yuxarıdan boğuq gurultu gəldi. Qar yamacı yavaş-yavaş tərpənir.",
    ch: [
      { t: "Alpinistin dediyi kimi qayanın altına sığın", cond: C => kxHas(C, "alpinist"), go: C => { C.mor += 6; return { r: "Uçqun düz yanınızdan keçdi. Qarın tozu səngiyəndə hamı bir-birinə baxıb güldü: sağıq.", fx: { happy: 4 } }; } },
      { t: "Geri qaç", go: C => chance(0.5 + P.st.fitness / 250) ? { r: "Var gücünlə qaçdın. Uçqun ayağının ucunda dayandı.", fx: { health: -3, fitness: 1 } } : (C.food -= 2, { r: "Qar səni yarıya qədər basdırdı. Yükün bir hissəsi qarın altında qaldı.", fx: { health: -12 } }) }
    ] },
  { id: "oksigen", icon: "🤿", w: 3, when: C => kxNode(C).kind === "sualtı", t: () => "Mağaranın dar boğazında dalğıc balonunun göstəricisi gözlənildiyindən tez düşür. Qarşıda isə mavi işıq daha da parlaqdır.",
    ch: [
      { t: "Geri qayıt, sabah yenə gəl (+3 ay)", go: C => { C.qLeft++; return { r: "Ehtiyatlı olmaq ayıb deyil. Səhər yeni balonlarla qayıtdınız.", fx: {} }; } },
      { t: "Bir az da irəli", go: C => chance(0.4 + P.st.fitness / 300) ? (C.luck += 3, { r: "On metr sonra boğaz böyük zala açıldı. Divarlar işıq saçırdı. Bir neçə nümunə götürüb qayıtdın, balonda bir nəfəslik hava qalmışdı.", fx: { happy: 8 } }) : { r: "Başın gicəlləndi. Dalğıc səni qolundan tutub yuxarı çəkdi. Bir dəfə də belə etsən, qayıtmayacaqsan.", fx: { health: -15 } } }
    ] },
  { id: "gece_ses", icon: "🌙", w: 2, when: C => kxNode(C).diff >= 3, t: () => "Gecə düşərgədə kimsə adını çəkdi. Aydın eşitdin. Amma hamı yatırdı.",
    ch: [
      { t: "Səsin gəldiyi tərəfə get", go: C => { if (chance(0.5)) { C.luck += 2; return { r: "Qaranlıqda daş üstündə cızılmış ox gördün. Ox sənin getdiyin yeri göstərirdi. Kim çəkib? Bəlkə də heç bilməyəcəksən.", fx: { happy: 2 } }; } C.mor -= 6; return { r: "Səhərə qədər gəzdin, heç nə tapmadın. Qayıdanda komanda sənə qəribə baxdı.", fx: { happy: -4 } }; } },
      { t: "Yuxu idi. Yat", go: C => ({ r: "Gözlərini yumdun. Səs bir də təkrarlanmadı. Səhər isə çadırın qapısında qumda ayaq izi vardı. Sənin ölçündə.", fx: {} }) }
    ] },
  { id: "aclik", icon: "🥫", w: 0, when: C => C.food <= 0, t: () => "Ərzaq bitir. Qalan bir neçə konserv qutusuna hamı eyni anda baxır.",
    ch: [
      { t: "Payları yarıya endir", go: C => { C.food += 2; C.mor -= 8; return { r: "Hər kəs yarı ac yatdı. Amma heç kəs şikayət etmədi. Hələlik.", fx: { health: -5 } }; } },
      { t: "Ov et, balıq tut", go: C => chance(0.4 + P.st.fitness / 250) ? (C.food += 3, C.mor += 4, { r: "Gün batana qədər çalışdın: üç balıq, bir dovşan. Bu gecə ocaq başında mahnı oxundu.", fx: { fitness: 1 } }) : (C.food += 1, { r: "Bütün gün boş keçdi. Bir ovuc giləmeyvə tapdınız.", fx: { health: -4 } }) },
      { t: "Geri dön, ekspedisiyanı dayandır", go: C => { C.abort = true; return { r: "Qərar ağır idi, amma düzgün idi. Gəldiyiniz yolla geri döndünüz.", fx: { happy: -8 } }; } }
    ] }
];
function kxRoadPick(C) {
  if (C.food <= 0) return KX_ROAD.find(e => e.id === "aclik");
  const pool = KX_ROAD.filter(e => e.w && e.when(C) && !(C.notes || []).includes(e.id));
  const list = pool.length ? pool : KX_ROAD.filter(e => e.w && e.when(C));
  const tot = list.reduce((a, e) => a + e.w, 0); let r = R() * tot;
  for (const e of list) { r -= e.w; if (r <= 0) return e; }
  return list[0];
}
function kxEvent() { const C = P.kesf && P.kesf.cur; return C && C.ev ? KX_ROAD.find(e => e.id === C.ev.id) : null; }
function kxChoices() { const C = P.kesf.cur, e = kxEvent(); return e ? e.ch.filter(c => !c.cond || c.cond(C)) : []; }
function kxRoadChoose(i) {
  const C = P.kesf.cur, e = kxEvent(); if (!e) return null;
  const c = kxChoices()[i] || kxChoices()[0];
  const out = c.go(C); C.mor = clamp(C.mor); C.ev = null; (C.notes = C.notes || []).push(e.id);
  const changes = apply(out.fx);
  log(`${e.icon} ${out.r}`);
  return { text: out.r, changes };
}

// ---------- every quarter (and on the birthday, which ends the 4th quarter) ----------
function kesfQuarter() {
  if (!P.kesf) return;
  const K = kx(), C = K.cur; if (!C) return;
  if (C.ev) kxRoadChoose(0); // nobody answered (a test bot): the first, cautious option
  if (C.res) kxFinalize(C.res.ok ? C.res.opts[0] : null);
  if (!K.cur) return;
  C.qLeft--; C.food -= 3; P.acts = Math.min(P.acts, 1); // far away: one thing a quarter at most
  if (P.st.health <= 15 && !C.abort) { C.abort = true; log("🚑 Sağlamlığın ağır idi: komanda səni geri gətirdi."); }
  if (C.abort) return kxEnd(false, "Ekspedisiya yarıda dayandı. Evə yorğun, arıq və bir az da müdrik qayıtdın.");
  if (C.qLeft > 0) { const e = kxRoadPick(C); C.ev = { id: e.id, t: e.t(C) }; return; }
  kxArrive();
}
// arrival: is the find there, and is it still yours?
function kxArrive() {
  const C = P.kesf.cur, n = kxNode(C), team = C.team.map(m => m.role);
  const p = kxOdds(C.node, team, C.mor, C.luck);
  const K = P.kesf; K.tries[C.node] = (K.tries[C.node] || 0) + 1;
  if (K.curse && P.flags.kx_lenet_qaytar != null && C.node === K.curse.node) { P.flags.kx_lenet_bitdi = P.age; delete P.flags.kx_lenet_qaytar; C.returned = K.curse.t; K.curse = null; P.assets = P.assets.filter(a => !a.cursed); remember("kx_lenet_qaytardi", 4, "Lənətli əşyanı yerinə qaytardın"); } // the cursed thing goes back where it was found
  if (K.done.some(d => d.node === C.node && d.found)) { const ch = apply({ smarts: 2, happy: 4 }); return kxEnd(false, C.returned ? `${C.returned} köhnə yerinə, torpağın altına qoyuldu. Külək dərhal izləri örtdü. Geri dönəndə çiyinlərin yüngül idi, ev də sanki səni gözləyirdi.` : `${n.t}: tanış yerlər. Yeni tapıntı olmadı, amma köhnə kəşfinin ətrafında daha çox şey öyrəndin.`, ch); }
  if (!chance(p)) return kxEnd(false, `${n.t}: aylarla axtardınız. İzlər vardı, tapıntı yox idi. Amma indi bu yeri hamıdan yaxşı tanıyırsan: növbəti dəfə şansın daha böyük olacaq.`);
  const rival = C.rival && chance(0.55);
  const cursed = !!n.find.curse && chance(n.find.curse + (C.sponsor === "kolleksiya" ? 0.1 : 0));
  const sp = C.sponsor, opts = n.find.type === "ada" ? ["elan", "sirr", "alimler"] : sp === "cemiyyet" || sp === "institut" ? ["muzey"] : sp === "kolleksiya" ? ["kolleksiya"] : ["muzey", "sat", "saxla"];
  C.res = { ok: true, rival, cursed, opts, text: (C.returned ? `${C.returned} köhnə yerinə qayıtdı; külək izləri örtən kimi sanki yer özü rahat nəfəs aldı. ` : "") + (rival ? `Çatanda gördün ki, kimsə səndən əvvəl burada olub: təzə qazıntı, atılmış siqaret qutusu. Xəritənin surətini çıxaran adam boş oturmayıb. Yenə də onların görmədiyi bir şey qalmışdı. ` : "") + n.find.d + (cursed ? ` Tapıntının yanında bir şey də vardı: ${n.find.curseT}. Ona toxunanda barmaqların buz kimi soyudu.` : "") };
}
const KX_FATE = {
  muzey: { t: "Muzeyə təhvil ver", icon: "🏛️" }, sat: { t: "Kolleksiyaçıya sat", icon: "💰" }, saxla: { t: "Özündə saxla", icon: "🗝️" }, kolleksiya: { t: "Müqaviləyə görə kolleksiyaçıya ver", icon: "🤝" },
  elan: { t: "Dünyaya elan et", icon: "📣" }, sirr: { t: "Sirri saxla, heç kimə demə", icon: "🤫" }, alimler: { t: "Yalnız alimlərə de, yeri gizli qalsın", icon: "🔬" }
};
const KX_NAMING = [
  { id: "oz", t: () => `Öz adımla: “${kxSpecies(P.name)}”` }, { id: "ana", t: () => `Anamın adı ilə: “${kxSpecies(person("ana") ? person("ana").name : "Ana")}”`, cond: () => !!person("ana") },
  { id: "seher", t: () => `Doğma şəhərimin adı ilə: “${kxSpecies(P.city)}”` }
];
function kxSpecies(w) { const n = KX_NODES[P.kesf && P.kesf.cur ? P.kesf.cur.node : "qamis"]; return `${n.find.base || "Yeni növ"} ${w}`; }
// what becomes of the find; `name` is the naming choice for a new species
function kxFinalize(fate, name) {
  const K = kx(), C = K.cur; if (!C) return null;
  const n = kxNode(C), F = n.find, half = C.res && C.res.rival ? 0.5 : 1, ch = [];
  if (!C.res || !C.res.ok || !fate) return kxEnd(false, "Ekspedisiya bitdi.");
  const fame = Math.round(F.fame * half), value = Math.round(F.value * half);
  let text = "", fateT = "";
  const nm = F.type === "nov" ? kxSpecies(name === "ana" && person("ana") ? person("ana").name : name === "seher" ? P.city : P.name) : F.t;
  if (fate === "muzey") { ch.push(...apply({ fame, money: Math.round(value * 0.15), happy: 10 })); nudge({ honesty: 2, responsibility: 2 }); fateT = n.find.museum || "Muzeydə"; text = `${nm} indi ${gen(n.find.museum)} vitrinindədir. Altındakı lövhədə adın yazılıb. Muzey sənə ${fmtMoney(Math.round(value * 0.15))} mükafat verdi.`; }
  if (fate === "sat") { const m = Math.round(value * (0.85 + R() * 0.4)); ch.push(...apply({ money: m, fame: Math.round(fame / 3), happy: 6 })); nudge({ honesty: -3, material: 3 }); fateT = "Satıldı"; text = `Adı açıqlanmayan kolleksiyaçı ${fmtMoney(m)} ödədi. Tapıntı bir seyfin qaranlığına getdi.`; soonYears("kx_herrac", 6, 12); }
  if (fate === "kolleksiya") { const m = Math.round(value * 0.2); ch.push(...apply({ money: m, fame: Math.round(fame / 3), happy: 3 })); fateT = "Kolleksiyaçıda"; text = `Müqavilə müqavilədir: ${nm} kolleksiyaçıya getdi. Sənə ${fmtMoney(m)} və bir əl sıxışması düşdü.`; soonYears("kx_herrac", 6, 12); }
  if (fate === "saxla") { P.assets.push({ type: "artefakt", t: nm, value, since: P.age }); ch.push(...apply({ fame: Math.round(fame / 2), happy: 8 })); fateT = "Evdə, rəfin üstündə"; text = `${nm} indi evinin ən hörmətli yerindədir. Qonaqlar gələndə ilk ona baxırlar.`; }
  if (fate === "elan") { ch.push(...apply({ fame, money: 6000, happy: 12 })); nudge({ confidence: 3, honesty: 1 }); fateT = "Dünyaya elan olundu"; text = "Xəbər dünyanı dolaşdı: “Xəritədə olmayan adada yaşayan kənd!” Kitab müqaviləsi imzaladın. Ağsaqqalın sənə baxışı isə yadından çıxmır."; P.flags.kx_ada_elan = P.age; soonYears("kx_ada_turist", 6, 10); }
  if (fate === "sirr") { ch.push(...apply({ happy: 6 })); nudge({ loyalty: 3, empathy: 3 }); fateT = "Sirr olaraq qaldı"; text = "Xəritəni yandırdın. Ağsaqqal sənə bir muncuq verdi: “Bu, qayıtmaq istəyənə yol göstərir.” Heç kimə danışmadın. Danışsan da, inanmazdılar."; P.flags.kx_ada_sirr = P.age; soonYears("kx_ada_qonaq", 12, 20); }
  if (fate === "alimler") { ch.push(...apply({ fame: Math.round(fame / 2), happy: 8 })); nudge({ responsibility: 2 }); fateT = "Yalnız alimlər bilir"; text = "Üç alimə hər şeyi danışdın, yerini isə demədin. Məqalə “Anonim sahə” adı ilə çıxdı."; P.flags.kx_ada_alim = P.age; soonYears("kx_ada_xerite", 4, 8); }
  if (F.type === "nov" && name === "ana" && person("ana")) relAdd("ana", 15);
  if (C.res.cursed && (fate === "saxla" || fate === "sat")) { if (fate === "saxla") { delete P.flags.kx_lenet_bitdi; K.curse = { t: n.find.curseT, node: C.node, since: P.age }; P.assets.push({ type: "artefakt", t: n.find.curseT, value: 2500, since: P.age, cursed: true }); soonYears("kx_lenet_1", 0, 1); text += ` ${n.find.curseT} da səninlə gəldi. Gecələr ondan səs gəlir, ya sənə elə gəlir.`; } else text += ` ${n.find.curseT} da kolleksiyaçıya getdi. Onun əlləri onu alanda titrədi.`; }
  else if (C.res.cursed) text += ` ${n.find.curseT} muzeyin zirzəmisində, qalın şüşənin arxasında saxlanır.`;
  if (P.job && P.job.id === "tedqiqatci") { P.job.perf = clamp(P.job.perf + 15); P.job.boss = clamp(P.job.boss + 6); }
  if (P.soc && fame >= 5) apply({ followers: Math.round(fame * 40) });
  for (const id of F.reveal || []) if (K.seen[id] == null) { K.seen[id] = P.age; text += ` 🗺️ Xəritədə yeni yer: ${KX_NODES[id].t}.`; }
  if (F.idea) (P.eng = P.eng || {}).ideaUnlock = Object.assign((P.eng && P.eng.ideaUnlock) || {}, { [F.idea]: P.age });
  if (F.later) soonYears(F.later[0], F.later[1], F.later[2]);
  discoveryAdd({ kind: "ekspedisiya", icon: F.icon, t: nm, where: n.t, fate: fateT });
  P.flags.kx_kesf = P.flags.kx_kesf ?? P.age; if (K.list.filter(d => d.kind === "ekspedisiya").length >= 3) P.flags.kx_kesf3 = P.flags.kx_kesf3 ?? P.age;
  remember("kx_" + C.node, 4, `${n.t}: ${nm}`);
  return kxEnd(true, text, ch);
}
function kxEnd(found, text, ch = []) {
  const K = P.kesf, C = K.cur, n = kxNode(C);
  K.done.push({ node: C.node, age: C.age, back: P.age, found, team: C.team.map(m => m.name) });
  K.cur = null;
  const close = C.team.filter(m => m.loyal >= 75);
  if (found && close.length && typeof remember === "function") remember("kx_yoldas", 3, `${close[0].name} ilə ${n.t} ekspedisiyası`);
  log(`${found ? "🏆" : "🧭"} ${text}`);
  K.last = { text, changes: ch, found, node: C.node }; // shown once by the UI
  return K.last;
}
// schedule an explore.json story step a few years ahead (once per event)
function soonYears(ev, a, b) { if (typeof Interp === "undefined" || !Interp.byId(ev) || P.sched.some(s => s.event === ev)) return; P.sched.push({ event: ev, day: Cal.addMonths(Cal.addYears(P.day, rnd(a, b)), rnd(1, 11)), from: "kesf", set: P.day }); P.sched.sort((x, y) => x.day - y.day); }

// ---------- once a year: the curse, the map growing from stories ----------
function kesfYear() {
  if (!P.kesf) return;
  const K = kx();
  kesfQuarter();
  if (K.curse) {
    if (P.flags.kx_lenet_bitdi != null) { K.curse = null; P.assets = P.assets.filter(a => !a.cursed); log("🕊️ Lənətli əşya evdən getdi. Ev yüngülləşdi."); }
    else if (chance(0.3)) { const x = pick([{ health: -rnd(3, 7) }, { happy: -6 }, { money: -Math.min(Math.max(0, Math.round(P.money * 0.08)), 4000) }]); apply(x); log(pick(["🪞 Gecə yenə o səs. Səhər güzgüdə özünü tanımadın.", "🪞 Evdə hər şey əlindən düşür. Qonşu deyir: “O əşyanı evdən çıxar.”", "🪞 Bir il pis keçdi. Sənə elə gəlir ki, rəfin üstündəki əşya baxır."])); }
  }
}
// the travel action can bring back a rumour about a hidden place
function kxRumor() {
  if (P.age < 18 || P.stats.countries % 4 !== 1) return ""; // every fourth trip (no dice: travelling stays as it was)
  const K = kx(), hid = Object.keys(KX_NODES).filter(id => K.seen[id] == null && ["asirim", "duman", "sehir"].includes(id));
  if (!hid.length) return "";
  const id = hid[0]; K.seen[id] = P.age; log(`🗺️ Səfərdə eşitdiyin söhbət xəritəyə yeni yer əlavə etdi: ${KX_NODES[id].t}.`);
  return ` Yolda qoca bir səyyah ${KX_NODES[id].t} haqqında danışdı. Bu yer artıq sənin xəritəndədir (Fəaliyyət → Ekspedisiya).`;
}
(function hookTravel() {
  const a = ACTIONS.find(x => x.id === "seyahet"); if (!a) return;
  const r0 = a.r; a.r = () => r0() + kxRumor();
})();
// a long expedition is not idleness (js/fall.js)
if (typeof idleAdult === "function") { const idle0 = idleAdult; idleAdult = function () { return !kxAway() && idle0(); }; }

// what the player waits for (Həyat → Gözlənilənlər)
function kesfThreads() {
  const out = [], C = P.kesf && P.kesf.cur;
  if (C) out.push({ icon: "🧭", text: `Ekspedisiya: ${KX_NODES[C.node].t}`, months: C.qLeft * 3 });
  if (P.eng && P.eng.idea && P.eng.idea.patentDue != null) out.push({ icon: "📜", text: "Patent qərarı", months: Math.max(0, (P.eng.idea.patentDue - P.age) * 12) });
  return out;
}

// ---------- UI (browser only; no R() here) ----------
function kxMapSvg(sel, opts = {}) {
  const K = kx(), C = K.cur, nodes = Object.entries(KX_NODES), vis = id => K.seen[id] != null, visited = id => K.done.some(d => d.node === id && d.found);
  const fogHoles = nodes.filter(([id]) => vis(id)).map(([, n]) => `<circle cx="${n.x}" cy="${n.y}" r="44" fill="#000"/>`).join("");
  const route = C ? (() => { const a = KX_NODES.liman, b = KX_NODES[C.node], f = 1 - C.qLeft / C.qTotal; return `<path d="M${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 30} ${b.x} ${b.y}" class="kx-route"/><circle class="kx-me" r="5" cx="${a.x + (b.x - a.x) * f}" cy="${a.y + (b.y - a.y) * f - Math.sin(Math.PI * f) * 15}"/>`; })() : "";
  const fogPins = nodes.filter(([id]) => !vis(id)).map(([, n]) => `<g class="kx-fogpin" aria-hidden="true"><text x="${n.x}" y="${n.y + 5}" text-anchor="middle">?</text></g>`).join("");
  const pins = nodes.filter(([id]) => vis(id)).map(([id, n]) => `<g class="kx-pin${sel === id ? " sel" : ""}${visited(id) ? " done" : ""}${C && C.node === id ? " cur" : ""}" data-n="${id}" tabindex="${opts.static ? -1 : 0}" role="button" aria-label="${esc(n.t)}"><circle cx="${n.x}" cy="${n.y}" r="15"/><text x="${n.x}" y="${n.y + 5}" text-anchor="middle">${n.icon}</text><text class="lb" x="${n.x}" y="${n.y + 30}" text-anchor="middle">${esc(n.t.split(" — ")[0])}</text></g>`).join("");
  return `<svg class="kx-map" viewBox="0 0 360 260" role="img" aria-label="Ekspedisiya xəritəsi: Unudulmuş Sahillər">
    <defs><filter id="kxBlur"><feGaussianBlur stdDeviation="12"/></filter><mask id="kxFog"><rect width="360" height="260" fill="#fff"/><g filter="url(#kxBlur)">${fogHoles}</g></mask>
      <pattern id="kxWave" width="18" height="10" patternUnits="userSpaceOnUse"><path d="M0 6 q4.5 -4 9 0 t9 0" fill="none" stroke="rgba(121,168,219,.12)" stroke-width="1"/></pattern></defs>
    <rect width="360" height="260" class="kx-sea"/><rect width="360" height="260" fill="url(#kxWave)"/>
    <path class="kx-land" d="M0 0 H360 V92 C330 100 300 90 270 98 C240 106 222 88 196 96 C170 104 150 92 120 104 C96 112 80 140 60 150 C40 160 20 176 0 182 Z"/>
    <path class="kx-land" d="M150 200 c10 -14 40 -16 52 -4 c10 10 -2 24 -22 26 c-18 2 -36 -8 -30 -22 Z"/><path class="kx-land" d="M300 170 c8 -12 34 -12 40 2 c4 12 -12 22 -26 20 c-12 -2 -20 -12 -14 -22 Z"/>
    <path class="kx-land" d="M0 196 C20 190 40 196 60 206 C70 214 66 260 66 260 H0 Z"/>
    ${route}${pins}
    <rect width="360" height="260" class="kx-fog" mask="url(#kxFog)"/>${fogPins}
    <text x="352" y="252" text-anchor="end" class="kx-cap">UNUDULMUŞ SAHİLLƏR</text></svg>`;
}
function kxOpen() {
  const K = kx();
  if (K.cur) return kxStatusSheet();
  if (!kxCanPlan()) return toast(P.st.health < 35 ? "Sağlamlığın ekspedisiya üçün çox zəifdir." : "İndi ekspedisiyaya çıxa bilməzsən.");
  let sel = Object.keys(KX_NODES).find(id => KX_NODES[id].q && K.seen[id] != null && !K.done.some(d => d.node === id && d.found)) || "burun";
  const plan = { node: sel, team: [], sup: 1, sponsor: "oz" };
  const s = sheet(`<div class="kx"></div>`, "kx-sheet");
  const draw = () => {
    const n = KX_NODES[plan.node], miss = kxMissing(plan), sps = kxSponsors(plan.node); if (!sps.includes(plan.sponsor)) plan.sponsor = "oz";
    const own = kxOwnCost(plan), total = kxBudget(plan), d = kxDanger(plan), odds = kxOdds(plan.node, plan.team, 60 + KX_SUP[plan.sup].mor, 0), jn = kxJobNote(plan.node), found = K.done.some(x => x.node === plan.node && x.found);
    s.el.querySelector(".kx").innerHTML = `<div class="ribbon"><span>Ekspedisiya planı</span></div>${kxMapSvg(plan.node)}
      <div class="kx-dest"><b>${n.icon} ${esc(n.t)}</b><span class="muted small">${esc(n.d)}</span>
        <div class="kx-tags"><span class="chip">⏳ ${n.q * 3} ay</span><span class="chip">${"◆".repeat(n.diff)}${"◇".repeat(5 - n.diff)} çətinlik</span>${n.boat ? '<span class="chip">⛵ gəmi lazımdır</span>' : ""}${(n.need || []).map(r => `<span class="chip ${plan.team.includes(r) ? "acc" : "warn"}">${KX_ROLES[r].icon} ${KX_ROLES[r].t} mütləqdir</span>`).join("")}${found ? '<span class="chip">✔︎ artıq kəşf etmisən</span>' : (K.tries[plan.node] ? `<span class="chip">↻ ${K.tries[plan.node]} cəhd</span>` : "")}</div></div>
      <p class="sec-h">Komanda (ən çox ${KX_MAX_TEAM})</p><div class="kx-team">${Object.entries(KX_ROLES).map(([id, r]) => `<button data-r="${id}" aria-pressed="${plan.team.includes(id)}" ${!plan.team.includes(id) && plan.team.length >= KX_MAX_TEAM ? "disabled" : ""}><span>${r.icon}</span><b>${r.t}</b><small>${fmtMoney(r.pay)}/rüb · ${r.d}</small></button>`).join("")}</div>
      <p class="sec-h">Təchizat</p><div class="kx-seg" role="group" aria-label="Təchizat">${KX_SUP.map((x, i) => `<button data-s="${i}" aria-pressed="${plan.sup === i}">${x.t}<small>${fmtMoney(x.per)}/rüb</small></button>`).join("")}</div>
      <p class="sec-h">Maliyyə</p><div class="kx-spons">${sps.map(id => `<button data-p="${id}" aria-pressed="${plan.sponsor === id}"><b>${KX_SPONSOR[id].t}</b><small>${KX_SPONSOR[id].d}</small></button>`).join("")}</div>
      <div class="kx-sum card"><div><span>Ümumi büdcə</span><b>${fmtMoney(total)}</b></div><div><span>Sənin payın</span><b class="${own > P.money ? "bad" : ""}">${fmtMoney(own)}</b></div>
        <div><span>Yol təhlükəsi</span><b>${kxDangerWord(d)}</b></div><div><span>Tapıntı ehtimalı</span><b>~${Math.round(odds * 100)}%</b></div>
        <div class="meter" aria-hidden="true"><i style="width:${Math.round(odds * 100)}%"></i></div></div>
      ${jn ? `<p class="small kx-warn">⚠️ ${esc(jn)}</p>` : ""}${miss.length ? `<p class="small kx-warn">⚠️ Komandaya ${miss.map(r => KX_ROLES[r].t.toLowerCase()).join(", ")} əlavə et.</p>` : ""}
      <div class="kx-btns"><button class="btn" id="kxGo" ${miss.length || own > P.money || P.acts <= 0 ? "disabled" : ""}>Yola düş · 1 fəaliyyət</button><button class="btn ghost close">Bağla</button></div>
      ${K.list.length ? `<details class="small"><summary class="muted">Kəşflərim (${K.list.length})</summary>${kxListHtml()}</details>` : ""}`;
    const el = s.el;
    el.querySelectorAll(".kx-pin").forEach(g => { const go = () => { const id = g.dataset.n; if (!KX_NODES[id].q) return toast("Liman: bütün yollar buradan başlayır."); plan.node = id; draw(); }; g.onclick = go; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }; });
    el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { const r = b.dataset.r; plan.team = plan.team.includes(r) ? plan.team.filter(x => x !== r) : plan.team.concat(r); draw(); });
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { plan.sup = +b.dataset.s; draw(); });
    el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { plan.sponsor = b.dataset.p; draw(); });
    el.querySelector(".close").onclick = s.close;
    el.querySelector("#kxGo").onclick = () => {
      if (!useAct(10)) return;
      const r = kxStart(plan); if (r.err) { P.acts++; return toast(r.err); }
      save();
      el.innerHTML = `<div class="big" aria-hidden="true">⛵</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes)}</div><button class="btn close">Yola!</button>`;
      el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
    };
  };
  draw();
}
function kxStatusSheet() {
  const C = P.kesf.cur, n = KX_NODES[C.node];
  const s = sheet(`<div class="ribbon"><span>Ekspedisiya davam edir</span></div>${kxMapSvg(C.node, { static: true })}
    <div class="kx-dest"><b>${n.icon} ${esc(n.t)}</b><span class="muted small">Qayıdışa ~${C.qLeft * 3} ay qalıb · ${C.age} yaşında yola düşdün</span></div>
    <div class="kx-sum card"><div><span>Komandanın ruhu</span><b>${C.mor}/100</b></div><div><span>Ərzaq</span><b>${Math.max(0, C.food)} həftəlik</b></div><div><span>Komanda</span><b>${C.team.length ? C.team.map(m => KX_ROLES[m.role].icon + " " + esc(m.name)).join(", ") : "təkbaşına"}</b></div><div><span>Şans izləri</span><b>${"✦".repeat(Math.max(0, C.luck)) || "—"}</b></div></div>
    <p class="small muted">Uzaqdasan: hər rübdə yalnız bir fəaliyyətə vaxtın qalır. Yol qərarları hər rüb öz-özünə qarşına çıxacaq.</p>
    <button class="btn ghost close" style="width:100%">Bağla</button>`, "kx-sheet");
  s.el.querySelector(".close").onclick = s.close;
}
function kxListHtml() {
  const L = (P.kesf && P.kesf.list) || [];
  return `<div class="kx-list">${L.map(d => `<div><span class="i" aria-hidden="true">${d.icon}</span><span><b>${esc(d.t)}</b><small>${d.age} yaş · ${esc(d.where || "")}${d.fate ? " · " + esc(d.fate) : ""}</small></span></div>`).join("")}</div>`;
}
// pending moments of the journey: shown after the quarter's ordinary events (index.html renderGame)
function kesfPending() {
  if (!P || !P.alive || !P.kesf) return typeof engPending === "function" ? engPending() : false;
  const K = P.kesf, C = K.cur;
  if (C && C.ev) {
    const e = kxEvent(), ch = kxChoices();
    const s = sheet(`<div class="ribbon"><span>Ekspedisiya · ${esc(KX_NODES[C.node].t)}</span></div><div class="big" aria-hidden="true">${e.icon}</div><div class="age-tag">${Cal.fmtMonth(P.day)} · qayıdışa ~${C.qLeft * 3} ay</div><p class="q">${esc(C.ev.t)}</p><div class="choices">${ch.map((c, i) => `<button data-i="${i}">${esc(c.t)}</button>`).join("")}</div>`, "t-rare kx-sheet");
    s.el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { const r = kxRoadChoose(+b.dataset.i); save(); s.el.innerHTML = `<div class="big" aria-hidden="true">${e.icon}</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes)}</div><button class="btn close">Davam</button>`; s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; });
    return true;
  }
  if (C && C.res) {
    const n = KX_NODES[C.node], F = n.find; let name = "oz";
    const s = sheet(`<div class="ribbon"><span>Kəşf!</span></div>${kxMapSvg(C.node, { static: true })}<div class="big kx-glow" aria-hidden="true">${F.icon}</div><p class="q">${esc(C.res.text)}</p>
      ${F.type === "nov" ? `<p class="sec-h">Yeni növə ad ver</p><div class="kx-seg kx-names">${KX_NAMING.filter(x => !x.cond || x.cond()).map((x, i) => `<button data-nm="${x.id}" aria-pressed="${i === 0}">${esc(x.t())}</button>`).join("")}</div>` : ""}
      <p class="sec-h">Tapıntının taleyi</p><div class="choices">${C.res.opts.map(o => `<button data-f="${o}">${KX_FATE[o].icon} ${KX_FATE[o].t}</button>`).join("")}</div>`, "t-rare kx-sheet");
    s.el.querySelectorAll("[data-nm]").forEach(b => b.onclick = () => { name = b.dataset.nm; s.el.querySelectorAll("[data-nm]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    s.el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { kxFinalize(b.dataset.f, name); save(); kxResultSheet(s); });
    return true;
  }
  if (K.last) { const s = sheet(""); kxResultSheet(s); return true; }
  return typeof engPending === "function" ? engPending() : false;
}
function kxResultSheet(s) {
  const L = P.kesf.last; delete P.kesf.last; save();
  s.el.innerHTML = `<div class="ribbon"><span>${L.found ? "Ekspedisiyadan qayıdış" : "Evə dönüş"}</span></div><div class="big" aria-hidden="true">${L.found ? "🏆" : "🧭"}</div><p class="q">${esc(L.text)}</p><div class="fx">${fxChips(L.changes || [])}</div><button class="btn close">Evə</button>`;
  s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
}
// "Kəşflərim" in the profile (Mən) and in the life book
function kesfMeHtml() { const L = (P.kesf && P.kesf.list) || []; return L.length ? `<dt>Kəşflərim</dt><dd>${kxListHtml()}</dd>` : ""; }
function kesfBookHtml() {
  const L = (P.kesf && P.kesf.list) || []; if (!L.length) return "";
  const ex = L.filter(d => d.kind === "ekspedisiya").length, pat = L.filter(d => d.kind === "patent").length, eng = L.filter(d => d.kind === "mühəndislik").length;
  const lead = [ex && `${ex} ekspedisiya kəşfi`, pat && `${pat} patent`, eng && `${eng} imzalı layihə`].filter(Boolean).join(", ");
  return `<section class="bk-an"><h3>Kəşflərim</h3><p>${esc(P.name)} dünyaya bir az maraqla baxırdı və dünya da ona sirlərindən bir neçəsini açdı: ${esc(lead)}.</p>${P.kesf && Object.keys(P.kesf.seen).length > 3 ? kxMapSvg(null, { static: true }) : ""}${kxListHtml()}</section>`;
}
