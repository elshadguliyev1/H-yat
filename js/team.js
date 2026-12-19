// ---------- team sports career: clubs at home and abroad, positions, season statistics, teammates ----------
// A professional team player (futbolçu, or peşəkar idmançı in basketball / volleyball) belongs to a club.
// Clubs live in a city (a domestic transfer moves you there; a foreign one takes you abroad), pay by their level,
// and every season leaves numbers: matches, goals or points, assists. Teammates are people with their own bond.
// All club names are invented.
"use strict";
// tier: 1 small … 5 world class; foreign clubs list their country
const TEAM_CLUBS = {
  futbol: [
    { id: "xezer", t: "Xəzər", city: "Bakı", tier: 3 }, { id: "abseron", t: "Abşeron FK", city: "Bakı", tier: 2 },
    { id: "kimyaci", t: "Sumqayıt Kimyaçı", city: "Sumqayıt", tier: 2 }, { id: "sahinler", t: "Gəncə Şahinləri", city: "Gəncə", tier: 2 },
    { id: "dag", t: "Qəbələ Dağ", city: "Qəbələ", tier: 2 }, { id: "kur", t: "Kür Mingəçevir", city: "Mingəçevir", tier: 1 },
    { id: "sahil", t: "Lənkəran Sahil", city: "Lənkəran", tier: 1 }, { id: "karvan", t: "Şəki Karvan", city: "Şəki", tier: 1 },
    { id: "qartal", t: "Naxçıvan Qartalları", city: "Naxçıvan", tier: 1 },
    { id: "bogazici", t: "Boğaziçi SK", city: "İstanbul", country: "Türkiyə", tier: 3 }, { id: "anadolu", t: "Anadolu Yıldızı", city: "Ankara", country: "Türkiyə", tier: 2 },
    { id: "volqa", t: "Volqa Kazan", city: "Kazan", country: "Rusiya", tier: 3 }, { id: "ren", t: "Ren 04", city: "Köln", country: "Almaniya", tier: 4 },
    { id: "atlantik", t: "Atlantik CF", city: "Lissabon", country: "Portuqaliya", tier: 4 }, { id: "mirvari", t: "Doha Mirvari", city: "Doha", country: "Qətər", tier: 3 },
    { id: "kastilya", t: "Kastilya CF", city: "Madrid", country: "İspaniya", tier: 5 }, { id: "lombardiya", t: "Lombardiya Kalçio", city: "Milan", country: "İtaliya", tier: 5 },
    { id: "temza", t: "Temza Yunayted", city: "London", country: "İngiltərə", tier: 5 }
  ],
  basketbol: [
    { id: "dalga", t: "Bakı Dalğaları", city: "Bakı", tier: 2 }, { id: "polad", t: "Sumqayıt Polad", city: "Sumqayıt", tier: 1 },
    { id: "gbasket", t: "Gəncə Basket", city: "Gəncə", tier: 1 }, { id: "xezerb", t: "Xəzər Basket", city: "Bakı", tier: 3 },
    { id: "bogazicib", t: "Boğaziçi Basket", city: "İstanbul", country: "Türkiyə", tier: 3 }, { id: "baltik", t: "Baltik Kaunas", city: "Kaunas", country: "Litva", tier: 3 },
    { id: "adriatik", t: "Adriatik Belqrad", city: "Belqrad", country: "Serbiya", tier: 3 }, { id: "kataloniya", t: "Kataloniya BC", city: "Barselona", country: "İspaniya", tier: 4 },
    { id: "okean", t: "Sakit Okean Ulduzları", city: "Los-Anceles", country: "ABŞ", tier: 5 }
  ],
  voleybol: [
    { id: "lepe", t: "Bakı Ləpələri", city: "Bakı", tier: 3 }, { id: "gvoley", t: "Gəncə Voley", city: "Gəncə", tier: 1 },
    { id: "sahilv", t: "Lənkəran Sahil VK", city: "Lənkəran", tier: 1 }, { id: "abseronv", t: "Abşeron Voley", city: "Sumqayıt", tier: 2 },
    { id: "bogaziciv", t: "Boğaziçi Voleybol", city: "İstanbul", country: "Türkiyə", tier: 4 }, { id: "poznan", t: "Varta Poznan", city: "Poznan", country: "Polşa", tier: 3 },
    { id: "ulduz", t: "Moskva Ulduzu", city: "Moskva", country: "Rusiya", tier: 4 }, { id: "alp", t: "Alp Voley", city: "Trento", country: "İtaliya", tier: 5 }
  ]
};
// positions: per-match rates of the season's numbers (scaled by form and minutes)
const TEAM_POS = {
  futbol: [
    { id: "qapici", t: "Qapıçı", icon: "🧤", r: { g: 0, a: 0.01, cs: 0.32 } },
    { id: "mudafie", t: "Müdafiəçi", icon: "🛡️", r: { g: 0.04, a: 0.06, cs: 0.2 } },
    { id: "yarim", t: "Yarımmüdafiəçi", icon: "🎯", r: { g: 0.13, a: 0.2, cs: 0 } },
    { id: "hucum", t: "Hücumçu", icon: "⚡", r: { g: 0.42, a: 0.11, cs: 0 } }
  ],
  basketbol: [
    { id: "oyunqurucu", t: "Oyunqurucu", icon: "🧠", r: { p: 11, a: 6, rb: 3 } },
    { id: "atici", t: "Atıcı müdafiəçi", icon: "🎯", r: { p: 15, a: 3, rb: 3 } },
    { id: "kicik", t: "Kiçik hücumçu", icon: "⚡", r: { p: 14, a: 3, rb: 5 } },
    { id: "agir", t: "Ağır hücumçu", icon: "💪", r: { p: 12, a: 2, rb: 7 } },
    { id: "merkez", t: "Mərkəz", icon: "🗼", r: { p: 11, a: 1.5, rb: 9 } }
  ],
  voleybol: [
    { id: "oturucu", t: "Ötürücü", icon: "🧠", r: { p: 2.5, s: 9, b: 0.4 } },
    { id: "diaqonal", t: "Diaqonal hücumçu", icon: "💥", r: { p: 16, s: 0.5, b: 1 } },
    { id: "zona4", t: "Hücumçu (4-cü zona)", icon: "⚡", r: { p: 12, s: 0.8, b: 0.8 } },
    { id: "blokcu", t: "Mərkəz blokçu", icon: "🧱", r: { p: 8, s: 0.3, b: 2.2 } },
    { id: "libero", t: "Libero", icon: "🛡️", r: { p: 0, s: 1.5, b: 0 } }
  ]
};
const TEAM_STATS = { futbol: [["g", "qol"], ["a", "məhsuldar ötürmə"], ["cs", "quru oyun"]], basketbol: [["p", "xal"], ["a", "ötürmə"], ["rb", "ribaund"]], voleybol: [["p", "xal"], ["s", "ötürmə"], ["b", "blok"]] };
const TEAM_GAMES = { futbol: 34, basketbol: 30, voleybol: 24 };
const TIER_NEED = [0, 38, 48, 58, 68, 78]; // the form a club expects from a starter
// monthly wage of a regular starter, by club tier (the contract pays this, scaled by form and contract length)
const TEAM_WAGE = { futbol: [0, 400, 1000, 2500, 5500, 12000], basketbol: [0, 350, 800, 1800, 4000, 9000], voleybol: [0, 300, 650, 1400, 3000, 6000] };
// short contracts pay more but end soon; long ones pay less, come with a signing bonus and keep you safe from bad years
const CONTRACT_TYPES = [
  { id: "1", years: 1, t: "1 illik", k: 1.15, sign: 0, note: "maaş yüksəkdir, amma il bitəndə yenidən özünü sübut etməlisən" },
  { id: "3", years: 3, t: "3 illik", k: 1, sign: 0.1, note: "orta yol: normal maaş, kiçik imza bonusu" },
  { id: "5", years: 5, t: "5 illik", k: 0.88, sign: 0.25, note: "maaş bir az aşağıdır, amma böyük imza bonusu və 5 il əminlik" }
];
const FOREIGN_NAMES = {
  "Türkiyə": [["Emre", "Burak", "Mert", "Kerem", "Arda", "Hakan", "Oğuz", "Caner", "Serkan", "Onur", "Yusuf", "Barış"], ["Elif", "Zeynep", "Ece", "Merve", "Selin", "Derya", "Büşra", "Gizem", "Ebru", "Tuğba"]],
  "Rusiya": [["Dmitri", "Aleksey", "Sergey", "İvan", "Nikita", "Pavel", "Artyom", "Maksim", "Roman", "Yegor", "Denis"], ["Anna", "Olqa", "Yelena", "Mariya", "Darya", "Kseniya", "Vera", "Polina", "İrina", "Natalya"]],
  "Almaniya": [["Lukas", "Jonas", "Feliks", "Tobias", "Leon", "Maks", "Florian", "Nils", "Yannik", "Paul", "Timo"], ["Lena", "Hanna", "Klara", "Mia", "Laura", "Sofi", "Yulia", "Anke", "Frida", "Greta"]],
  "Portuqaliya": [["Joau", "Dioqo", "Rui", "Tiaqo", "Bruno", "Nuno", "Andre", "Pedru", "Rikardu", "Fabiu"], ["İneş", "Beatris", "Mariana", "Rita", "Joana", "Sara", "Kataryna", "Ana", "Marta"]],
  "İspaniya": [["Pablo", "Serxio", "Xavyer", "Karlos", "Alvaro", "Dani", "Mikel", "İker", "Raul", "Rodri", "Hüqo"], ["Lusiya", "Marta", "Paula", "Alba", "Kristina", "Irene", "Laura", "Nuriya", "Elena"]],
  "İtaliya": [["Marko", "Luka", "Alessandro", "Matteo", "Lorenzo", "Federiko", "Davide", "Simone", "Andrea", "Riççardo", "Nikolo"], ["Culiya", "Kyara", "Françeska", "Sara", "Martina", "Alessiya", "Valentina", "Elisa", "Cecilya"]],
  "İngiltərə": [["Cek", "Harri", "Oliver", "Corc", "Ceyms", "Tomas", "Uilyam", "Deniel", "Ceymi", "Kallum", "Ben"], ["Emili", "Sofi", "Ceyn", "Elli", "Lüsi", "Amelya", "Ketrin", "Holli", "Rebekka"]],
  "Qətər": [["Xalid", "Yusif", "Həmzə", "Fəhd", "Səud", "Nasir", "Talal", "Majid", "Abdulla", "Salim"], ["Məryəm", "Nura", "Leyla", "Hind", "Əsma", "Salma", "Ruqayyə", "Dana"]],
  "Litva": [["Mantas", "Tomas", "Lukas", "Donatas", "Jonas", "Paulius", "Arvydas", "Darius", "Rokas", "Šarūnas"], ["İyeva", "Ruta", "Qintare", "Austeya", "Egle", "Lina", "Viktorija", "Greta"]],
  "Serbiya": [["Nikola", "Marko", "Stefan", "Bogdan", "Milan", "Dušan", "Nemanja", "Luka", "Vuk", "Filip"], ["Yelena", "Militsa", "Ana", "Teodora", "Milena", "Ivana", "Katarina", "Sanja"]],
  "ABŞ": [["Ceyms", "Maykl", "Tayler", "Kris", "Ceyson", "Brendon", "Devin", "Treyvon", "Kevin", "Marcus"], ["Eşli", "Meqan", "Keyt", "Brianna", "Cessika", "Teylor", "Morqan", "Keyla"]],
  "Polşa": [["Pyotr", "Yakub", "Kamil", "Tomaş", "Bartoş", "Mateuş", "Lukaş", "Pavel", "Krzysztof", "Mixal"], ["Zofya", "Anna", "Kasya", "Magda", "Agnieşka", "Julia", "Natalia", "Ola"]]
};
// a first name nobody around the player already has (teammates of one club must not share names)
function freshName(list) {
  const used = new Set([P.name, ...P.people.filter(x => x.alive).map(x => x.name), ...((P.own && P.own.squad) || []).map(x => x.name)]);
  const free = list.filter(n => !used.has(n));
  return pick(free.length ? free : list);
}
const shuffled = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

function teamSportOfJob() {
  if (!P.job) return null;
  if (P.job.id === "futbolcu") return "futbol";
  if (P.job.id === "idmanci" && P.sport && SPORTS[P.sport.id] && SPORTS[P.sport.id].team && TEAM_CLUBS[P.sport.id]) return P.sport.id;
  return null;
}
function teamOn() { return !!(P.team && P.team.active && P.job && teamSportOfJob() === P.team.sport); }
function teamClub(id, sport) { return (TEAM_CLUBS[sport || (P.team && P.team.sport)] || []).find(c => c.id === id) || null; }
function teamPos(id, sport) { return (TEAM_POS[sport || (P.team && P.team.sport)] || []).find(p => p.id === id) || null; }
function clubPlace(c) { return c.country ? `${c.city}, ${c.country}` : c.city; }
function teamStars(t) { return "★".repeat(t) + "☆".repeat(5 - t); }

// how good the player is right now, at the given position
function teamRating(posId) {
  const T = P.team, sp = T.sport;
  const base = sp === "futbol" ? P.st.fitness * 0.35 + P.tal.sport * 0.3 + (P.job ? P.job.perf : 60) * 0.2 + P.st.health * 0.15
    : sportActive() ? sportLevel() * 0.8 + P.st.fitness * 0.2 : P.st.fitness * 0.5 + P.tal.sport * 0.4;
  const age = P.age > 30 ? (P.age - 30) * 2 : 0;
  const apt = (T.apt && T.apt[posId || T.pos]) || 1;
  return clamp(Math.round((base + (T.yearsAtClub >= 2 ? 3 : 0) - age) * apt));
}
function teamChemistry() {
  const m = P.people.filter(p => p.alive && p.role === "komanda yoldaşı");
  return m.length ? 0.9 + m.reduce((a, p) => a + p.rel, 0) / m.length / 500 : 1;
}
function addTeammates(club, n) {
  for (let i = 0; i < n; i++) {
    const p = addPerson("komanda yoldaşı", P.g, Math.max(17, P.age + rnd(-4, 5)));
    p.rel = rnd(35, 60); p.club = club.id;
    if (club.country && FOREIGN_NAMES[club.country]) { p.name = freshName(FOREIGN_NAMES[club.country][P.g === "k" ? 0 : 1]); p.last = ""; p.note = club.country; }
  }
}
function leaveTeammates(note) { for (const p of P.people.filter(x => x.alive && x.role === "komanda yoldaşı")) { p.role = "keçmiş komanda yoldaşı"; if (note) p.note = p.note ? p.note + ", " + note : note; } }

// where the club plays decides where you live
function teamSettle(club) {
  const T = P.team;
  if (club.country) {
    if (!P.abroad || P.abroad.city !== club.city) { P.abroad = { city: club.city, country: club.country, since: P.age }; log(`✈️ ${dat(club.city)} köçdü (${club.country}): ${club.t} klubunda oynayacaq.`); }
  } else {
    if (P.abroad) { log(`🏠 Xaricdən qayıtdı: ${club.city}.`); P.abroad = null; }
    if (club.city !== P.city && PLACES[club.city]) { const from = P.city; P.city = club.city; P.moves = (P.moves || []).concat([{ age: P.age, from, to: club.city, why: "klub" }]); log(`🚚 ${from} → ${club.city}: ${club.t} klubu üçün köçdü.`); }
  }
  T.hist.push({ age: P.age, club: club.id, foreign: !!club.country });
}
function teamStart(sport) {
  const clubs = TEAM_CLUBS[sport]; if (!clubs) return;
  const prev = P.team && P.team.sport === sport ? P.team : null;
  // a first contract comes from a small home club (nearby if there is one)
  const home = clubs.filter(c => !c.country && c.tier <= 2), near = home.filter(c => c.city === P.city);
  const club = pick(near.length ? near : home);
  const apt = prev ? prev.apt : Object.fromEntries(TEAM_POS[sport].map(p => [p.id, Math.round((0.86 + R() * 0.26) * 100) / 100]));
  P.team = { sport, active: true, club: club.id, pos: prev ? prev.pos : null, posAge: null, since: P.age, yearsAtClub: 0, apt, seasons: prev ? prev.seasons : [], hist: prev ? prev.hist : [], offers: [], captain: false, contract: null, loan: null, expiring: false };
  if (P.job) P.job.employer = club.t;
  teamSettle(club); addTeammates(club, 3);
  teamContract(club, CONTRACT_TYPES[1]);
  log(`${SPORTS[sport].icon} ${club.t} (${club.city}) ilə ilk peşəkar müqaviləni imzaladı: 3 il, ${fmtMoney(P.team.contract.wage)}/ay.`);
}
function teamEnd(reason) {
  const T = P.team; if (!T || !T.active) return;
  T.active = false; T.ended = P.age; T.endReason = reason || ""; T.offers = []; T.loan = null; T.expiring = false; leaveTeammates();
  P.flags.exIdmanci = P.flags.exIdmanci || P.age; // a former professional can coach
  if (P.abroad) { log(`🏠 ${reason ? reason[0].toUpperCase() + reason.slice(1) + ", " : ""}vətənə qayıtdı.`); P.abroad = null; }
  if (reason !== "dəyişdi") log("🧢 Oyunçu karyerası bitdi. İndi məşqçi ola və ya öz klubunu ala bilərsən (Fəaliyyət bölməsi).");
}
function teamSetPos(id) {
  const T = P.team, pos = teamPos(id); if (!pos) return null;
  const first = !T.pos;
  if (!first && T.posAge === P.age) return { ok: false, text: "Bu mövsüm mövqeyini artıq bir dəfə dəyişmisən. Məşqçi: “Gələn il baxarıq.”" };
  if (!first && T.pos === id) return { ok: false, text: "Onsuz da bu mövqedə oynayırsan." };
  const better = (T.apt[id] || 1) >= (T.apt[T.pos] || 1);
  if (!first && !chance(better ? 0.75 : 0.4)) { T.posAge = P.age; return { ok: false, text: `Məşqçi razılaşmadı: “Sən ${teamPos(T.pos).t.toLowerCase()} kimi bizə daha lazımsan.”` }; }
  T.pos = id; T.posAge = P.age; log(`${pos.icon} Mövqe: ${pos.t}.`);
  return { ok: true, text: first ? `Məşqçi səni ${pos.t.toLowerCase()} kimi sınadı. Formanın arxasına nömrən yazıldı.` : `Artıq ${pos.t.toLowerCase()} kimi oynayırsan. İlk məşqlərdə hər şey qəribə gəldi, amma məşqçi razıdır.` };
}
// coach's pick when the player never chose: the best fit
function teamAutoPos() { const T = P.team; T.pos = Object.entries(T.apt).sort((a, b) => b[1] - a[1])[0][0]; }

// ---------- contracts ----------
function teamWage(club, ct) {
  const f = clamp(0.7 + (teamRating() - TIER_NEED[club.tier]) / 40, 0.5, 1.5);
  return Math.max(100, Math.round(TEAM_WAGE[P.team.sport][club.tier] * f * ct.k / 10) * 10);
}
// the terms a club puts on the table (a loan keeps the parent club's contract)
function teamTerms(offer) {
  const club = teamClub(offer.club); if (!club) return [];
  if (offer.loan) return [{ id: "icare", t: "İcarə (1 il)", years: 1, wage: P.team.contract ? P.team.contract.wage : teamWage(club, CONTRACT_TYPES[1]), sign: 0, note: "maaşı əsas klubun ödəyir; bir mövsüm oynayıb geri qayıdırsan" }];
  return CONTRACT_TYPES.map(ct => { const wage = Math.round(teamWage(club, ct) * (offer.renew ? 1.05 : 1) / 10) * 10; return { id: ct.id, t: ct.t, years: ct.years, wage, sign: Math.round(wage * 12 * ct.sign), note: ct.note }; });
}
function teamContract(club, ct) {
  const wage = teamWage(club, ct);
  P.team.contract = { club: club.id, type: ct.id, years: ct.years, from: P.age, until: P.age + ct.years, wage };
  return wage;
}
function teamYearsLeft() { const C = P.team && P.team.contract; return C ? Math.max(0, C.until - P.age) : 0; }
// changing clubs: city, teammates, the career ladder
function teamMove(club) {
  const T = P.team, old = teamClub(T.club);
  leaveTeammates(old ? old.t : "");
  T.club = club.id; T.yearsAtClub = 0; T.captain = false; T.offers = [];
  if (P.job) P.job.employer = club.t;
  teamSettle(club); addTeammates(club, 3);
  // the career ladder follows the club (futbolçu: "Avropa klubu" abroad at a strong club)
  if (P.job && P.job.id === "futbolcu") { const target = club.country && club.tier >= 4 ? 3 : club.tier >= 2 ? 1 : 0; while (P.job.lv < target && promote(true)); }
  return old;
}
// signing an offer with the chosen terms ("1", "3", "5"; a loan offer has its own)
function teamSign(offer, typeId) {
  const T = P.team, club = teamClub(offer.club); if (!T || !club) return null;
  const terms = teamTerms(offer), tm = terms.find(x => x.id === typeId) || terms[Math.min(1, terms.length - 1)];
  T.expiring = false;
  if (offer.loan) {
    const parent = T.loan ? T.loan.from : T.club, pc = teamClub(parent);
    teamMove(club); T.loan = { from: parent, until: P.age + 1 };
    log(`🔄 İcarə: ${pc.t} → ${club.t} (${clubPlace(club)}), 1 mövsüm.`);
    return { text: `${pc.t} səni bir mövsümlük ${dat(club.t)} icarəyə verdi. Burada əsas heyətdə oynayacaqsan; mövsüm bitəndə ${pc.t} səni geri çağıracaq.` };
  }
  const ct = CONTRACT_TYPES.find(x => x.id === tm.id);
  let text;
  if (offer.renew || club.id === T.club) {
    text = `${club.t} ilə müqaviləni ${ct.t} uzatdın: ${fmtMoney(tm.wage)}/ay${tm.sign ? `, imza bonusu ${fmtMoney(tm.sign)}` : ""}. Klub rəhbəri əlini sıxdı: “Sən bizim oyunçumuzsan.”`;
    log(`✍️ ${club.t}: müqavilə uzadıldı (${ct.t}, ${fmtMoney(tm.wage)}/ay).`);
  } else {
    const left = T.loan ? 0 : teamYearsLeft(), fee = left > 0 && T.contract ? Math.round(T.contract.wage * 12 * left * 0.8) : 0;
    const old = teamMove(club); T.loan = null;
    P.fame = clamp(P.fame + (club.country ? club.tier * 2 : club.tier));
    log(`🔁 Transfer: ${old ? old.t + " → " : ""}${club.t} (${clubPlace(club)}), ${ct.t} müqavilə, ${fmtMoney(tm.wage)}/ay${fee ? `; transfer haqqı ${fmtMoney(fee)}` : ", pulsuz transfer"}.`);
    text = (club.country ? `${club.t} ilə ${ct.t} müqavilə imzaladın. Təyyarə ${dat(club.city)} enəndə pəncərədən baxıb düşündün: “Bu, həqiqətən mənəm?” Yeni ölkə, yeni dil, yeni komanda.` : `${club.t} səni təqdim etdi: yeni forma, yeni nömrə${club.city !== (old && old.city) ? `, yeni şəhər: ${club.city}` : ""}. Azarkeşlər adını skandə etdi.`)
      + ` Maaş: ${fmtMoney(tm.wage)}/ay${tm.sign ? `, imza bonusu ${fmtMoney(tm.sign)}` : ""}.${fee ? ` ${club.t} köhnə klubuna ${fmtMoney(fee)} transfer haqqı ödədi.` : ""}`;
  }
  T.contract = { club: club.id, type: ct.id, years: ct.years, from: P.age, until: P.age + ct.years, wage: tm.wage };
  T.offers = [];
  if (tm.sign) P.money += tm.sign;
  return { text, sign: tm.sign };
}
// kept for events and old callers: a move on a 3-year contract
function teamTransfer(clubId, typeId) { const r = teamSign({ club: clubId }, typeId || "3"); return r; }

// clubs that want you: "window" (mid-contract, not every year), "expiry" (the contract is over: someone always calls), "agent" (you asked)
function teamOffers(kind = "window") {
  const T = P.team, r = teamRating(), cur = teamClub(T.club), home = T.loan ? teamClub(T.loan.from) : cur, clubs = TEAM_CLUBS[T.sport];
  if (kind === "window" && T.loan) return [];
  const cap = r >= 82 ? 5 : r >= 72 ? 4 : r >= 62 ? 3 : r >= 52 ? 2 : 1;
  const pool = clubs.filter(c => c.id !== T.club && c.id !== home.id && c.tier <= cap && c.tier >= Math.max(1, home.tier - (kind === "window" ? 1 : 2)) && (!c.country || cap >= 3));
  const up = pool.filter(c => c.tier > home.tier), out = [];
  if (kind === "expiry" && r >= TIER_NEED[home.tier] - 12 && P.age < 36) out.push({ club: home.id, renew: true });
  const p = kind === "window" ? (up.length ? 0.55 : 0.3) - (P.age >= 32 ? 0.15 : 0) : P.age >= 35 ? 0.5 : 1;
  if (pool.length && chance(p)) {
    for (const c of shuffled(up).concat(shuffled(pool.filter(c => c.tier <= home.tier)))) if (out.filter(o => !o.renew).length < 3 && chance(c.tier > home.tier ? 0.6 : 0.35)) out.push({ club: c.id });
    if (!out.some(o => !o.renew)) out.push({ club: pick(pool).id });
  }
  // a bench player: a smaller club asks for him on loan
  if (!T.loan && kind !== "expiry" && (T.lastStarter || 1) < 0.45 && home.tier >= 2) {
    const lo = clubs.filter(c => c.tier < home.tier && c.tier >= home.tier - 2 && !out.some(o => o.club === c.id));
    if (lo.length && chance(kind === "agent" ? 0.9 : 0.5)) out.push({ club: pick(lo).id, loan: true });
  }
  // nobody else: a weaker home club still calls a free agent
  if (kind === "expiry" && !out.length && P.age < 35) { const lo = clubs.filter(c => !c.country && c.id !== home.id && c.tier <= Math.max(1, home.tier - 1)); if (lo.length) out.push({ club: pick(lo).id }); }
  return out;
}
// the agent: look for a club, a loan, or a new contract at the current club (once a year)
function teamAgent(want) {
  const T = P.team, cur = teamClub(T.club);
  if (T.agentAge === P.age) return { text: "Agent: “Bu il artıq danışdıq. Bazar yavaş tərpənir, səbirli ol.”" };
  T.agentAge = P.age;
  const add = list => { for (const o of list) if (!T.offers.some(x => x.club === o.club && !!x.loan === !!o.loan)) T.offers.push(o); return list.length; };
  if (want === "renew") {
    if (T.loan) return { text: "Agent: “İcarədəsən. Əvvəlcə mövsümü bitir, sonra əsas klubunla danışarıq.”" };
    if (teamYearsLeft() > 2) return { text: `Klub rəhbəri: “Müqavilənin bitməsinə hələ ${teamYearsLeft()} il var. Sonra danışarıq.”` };
    if (teamRating() < TIER_NEED[cur.tier] - 6) return { text: "Klub rəhbəri: “Bu mövsüm formanı görmədik. Yeni müqavilə üçün tez deyil?”" };
    add([{ club: cur.id, renew: true }]);
    return { text: `${cur.t} yeni müqavilə təklif etdi. Şərtlərə “Klub təklifləri” bölməsində bax.` };
  }
  let list = teamOffers("agent").filter(o => !o.renew);
  if (want === "loan") list = list.filter(o => o.loan);
  else list = list.filter(o => !o.loan);
  if (want === "loan" && !list.length && !T.loan && cur.tier >= 2) { const lo = TEAM_CLUBS[T.sport].filter(c => c.tier < cur.tier); if (lo.length && chance(0.7)) list = [{ club: pick(lo).id, loan: true }]; }
  if (!add(list)) return { text: want === "loan" ? "Agent: “Hələ heç kim icarə istəmir. Bir neçə ay gözləyək.”" : "Agent zəng-zəng dolaşdı: “Hazırda səviyyənə uyğun klub tapmadım. Formanı qaldır, telefonlar özü zəng çalacaq.”" };
  return { text: `Agent ${list.length === 1 ? "bir" : numWordShort(list.length)} təkliflə qayıtdı: ${list.map(o => teamClub(o.club).t + (o.loan ? " (icarə)" : "")).join(", ")}.` };
}
const numWordShort = n => ["", "bir", "iki", "üç", "dörd"][n] || String(n);
// leaving the game on your own terms
function teamRetire() {
  const T = P.team, club = teamClub(T.club), tot = teamTotals();
  endJob("karyerasını bitirdi"); log(`🏁 ${club.t} formasında son oyun. Oyunçu karyerasını bitirdi.`);
  return { text: `Son oyunun son fiti çalındı. ${club.t} azarkeşləri ayağa qalxdı, komanda yoldaşların səni havaya atdı. ${tot.seasons} mövsüm, ${tot.apps} oyun. İndi nə? Məşqçilik, öz klubun, ya da sadəcə sakit həyat.` };
}
// what comes after: coaching (the career) or a club of your own (js/club.js)
function teamCoach() {
  const T = P.team, tot = teamTotals(), lv = P.fame >= 45 ? 2 : tot && tot.seasons >= 8 ? 1 : 0;
  const home = TEAM_CLUBS[T.sport].filter(c => !c.country), played = home.filter(c => T.hist.some(h => h.club === c.id));
  const club = pick(played.length ? played : home);
  startJob("mesqci", lv, "Məşqçi oldu", { employer: club.t });
  return { text: `${club.t} səni ${CAREERS.mesqci.lv[lv].toLowerCase()} kimi işə götürdü. Fit artıq sənin ağzındadır, amma meydana çıxa bilmirsən. Bu da başqa bir oyundur.` };
}

// the season: matches, numbers, money, people (yearly, after the sport tick)
function teamTick(msgs) {
  const sp = teamSportOfJob();
  if (P.team && P.team.active && sp !== P.team.sport) teamEnd("müqavilə bitdi"); // the contract is over
  if (sp && !(P.team && P.team.active)) teamStart(sp);
  if (!teamOn() || P.job.susp || (P.army && !P.army.done) || inPrison()) return;
  const T = P.team, G = TEAM_GAMES[T.sport];
  T.offers = (T.offers || []).map(o => typeof o === "string" ? { club: o } : o); // older saves
  if (!T.contract) teamContract(teamClub(T.club), CONTRACT_TYPES[1]);
  // last summer's offers were never answered: the agent decides
  if (T.expiring) {
    const o = T.offers.find(x => x.renew) || T.offers.find(x => !x.loan);
    if (!o) { msgs.push("📭 Müqaviləsiz qaldın, heç bir klub zəng etmədi. Oyunçu karyerası bitdi."); endJob("müqaviləsi bitdi"); return; }
    const r = teamSign(o, "1"); msgs.push(`✍️ Cavab vermədin, agent sənin adından 1 illik müqavilə imzaladı: ${teamClub(o.club).t}.`); if (r && !o.renew) msgs.push(r.text);
  }
  const club = teamClub(T.club);
  if (!T.pos) teamAutoPos();
  const pos = teamPos(T.pos), rating = teamRating();
  const starter = clamp((rating - TIER_NEED[club.tier]) / 30 + 0.5 + (T.loan ? 0.2 : 0), 0.08, 0.95);
  T.lastStarter = starter;
  // injuries: more likely with age and bad health; a bad one can end everything
  let inj = null;
  if (chance(0.05 + Math.max(0, P.age - 29) * 0.012 + (P.st.health < 50 ? 0.04 : 0))) { inj = chance(P.age >= 31 ? 0.3 : 0.12) ? "ağır" : "orta"; P.st.health = clamp(P.st.health - (inj === "ağır" ? rnd(15, 25) : rnd(5, 12))); }
  const apps = Math.min(G, Math.max(0, Math.round(G * Math.min(1, starter + 0.12) * (P.st.health < 45 ? 0.6 : 1) * (inj ? 0.4 : 1) * (0.9 + R() * 0.2))));
  const mult = (rating / 70) * (0.55 + starter * 0.45) * teamChemistry();
  const season = { age: P.age, club: club.id, pos: T.pos, apps, rating };
  for (const [k] of TEAM_STATS[T.sport]) season[k] = Math.max(0, Math.round((pos.r[k] || 0) * mult * apps * (0.8 + R() * 0.4)));
  if (T.sport === "futbol" && T.pos !== "qapici" && T.pos !== "mudafie") season.cs = 0;
  T.seasons.push(season); T.yearsAtClub++;
  const [k1, n1] = TEAM_STATS[T.sport][0], [k2, n2] = TEAM_STATS[T.sport][1];
  const line = T.sport === "futbol" ? (T.pos === "qapici" ? `${season.cs} quru oyun` : `${season[k1]} ${n1}, ${season[k2]} ${n2}`) : `oyunda orta hesabla ${apps ? (season[k1] / apps).toFixed(1) : 0} ${n1}, ${apps ? (season[k2] / apps).toFixed(1) : 0} ${n2}`;
  log(`${SPORTS[T.sport].icon} Mövsüm (${club.t}): ${apps} oyun, ${line}.`);
  msgs.push(`${SPORTS[T.sport].icon} Mövsüm bitdi: ${club.t} heyətində ${apps} oyun, ${line}.${inj ? (inj === "ağır" ? " 🩼 Ağır zədə aldın, aylarla meydandan kənarda qaldın." : " 🩹 Zədə səni bir neçə ay oyundan ayırdı.") : apps < G * 0.35 ? " Çox vaxt ehtiyat oturacağında oldun." : ""}`);
  // form feeds the career: performance and fame (the money is the contract wage)
  P.job.perf = clamp(P.job.perf + Math.round((starter - 0.5) * 16));
  const big = T.sport === "futbol" ? season.g >= 15 || season.cs >= 12 : apps && season[k1] / apps >= 16;
  P.fame = clamp(P.fame + (big ? 3 : 0) + (club.country ? 1 : 0));
  if (P.job.id === "futbolcu") { const target = club.tier >= 5 && rating >= 84 && starter >= 0.7 ? 4 : club.country && club.tier >= 4 ? 3 : starter >= 0.65 && club.tier >= 2 ? 2 : apps >= 12 ? 1 : 0; if (P.job.lv < target) promote(true); }
  // the dressing room
  const mates = P.people.filter(p => p.alive && p.role === "komanda yoldaşı");
  for (const m of mates) m.rel = clamp(m.rel + rnd(-3, 2) + (starter > 0.6 ? 1 : 0));
  if (mates.length && chance(0.22)) {
    const m = pick(mates);
    if (chance(0.5)) { m.rel = clamp(m.rel - 15); msgs.push(`😠 Soyunub-geyinmə otağında ${m.name} ilə mübahisə: “Topu niyə ötürmədin?!” Bir neçə həftə danışmadınız.`); }
    else { m.rel = clamp(m.rel + 12); msgs.push(`🤝 ${m.name} ilə meydanda bir-birinizi gözsüz də tapırsınız. Səfərlərdə otaq yoldaşısınız.`); }
  }
  if (!T.loan && !T.captain && T.yearsAtClub >= 3 && rating >= TIER_NEED[club.tier] + 8 && (!mates.length || mates.reduce((a, p) => a + p.rel, 0) / mates.length >= 55)) { T.captain = true; msgs.push(`©️ Komanda səni kapitan seçdi. Qolundakı sarğı yüngüldür, məsuliyyəti isə ağır.`); log(`©️ ${club.t} komandasının kapitanı oldu.`); }
  // abroad: far from home
  if (P.abroad) for (const p of P.people.filter(x => x.alive && ["ana", "ata", "həyat yoldaşı", "sevgili"].includes(x.role))) p.rel = clamp(p.rel - rnd(0, 3));
  // the end of a career: a bad injury, or the years
  if (inj === "ağır" && chance(P.age >= 30 ? 0.45 : 0.2)) { msgs.push("🩼 Həkimlər açıq danışdı: bu zədədən sonra peşəkar səviyyədə oynaya bilməyəcəksən. Oyunçu karyerası bitdi."); log("🩼 Ağır zədə: oyunçu karyerası bitdi."); P.flags.agirZede = P.age; endJob("ağır zədə"); return; }
  if (P.age >= 33 && chance((P.age - 31) / 7)) { msgs.push(`🏁 ${P.age} yaş. Bədən artıq əvvəlki kimi deyil. Mövsümün son oyunundan sonra karyeranı bitirdin.`); log("🏁 Yaşa görə oyunçu karyerasını bitirdi."); endJob("təqaüdə çıxdı"); return; }
  // a loan ends: back to the parent club
  if (T.loan && P.age >= T.loan.until) {
    const back = teamClub(T.loan.from); T.loan = null; teamMove(back);
    msgs.push(`🔙 İcarə bitdi: ${back.t} komandasına qayıtdın. Məşqçi formanı izləyirdi.`); log(`🔙 İcarədən qayıtdı: ${back.t}.`);
  }
  // the contract runs out: offers always come (a renewal if the club still wants you)
  if (teamYearsLeft() <= 0 && !T.loan) {
    T.expiring = true; T.offers = teamOffers("expiry");
    if (!T.offers.length) { msgs.push("📭 Müqavilən bitdi və heç bir klub zəng etmədi. Oyunçu karyerası bitdi."); endJob("müqaviləsi bitdi"); return; }
    msgs.push(`📝 ${club.t} ilə müqavilən bitdi. ${T.offers.some(o => o.renew) ? "Klub uzatmaq istəyir" : "Klub yeni müqavilə təklif etmədi"}; ${T.offers.filter(o => !o.renew).length} başqa klub da maraqlanır. (Fəaliyyət → Komanda → Klub təklifləri)`);
    return;
  }
  // the transfer window
  T.offers = teamOffers("window");
  if (T.offers.length) msgs.push(`📨 Transfer pəncərəsi: ${T.offers.length} klub səninlə maraqlanır. (Fəaliyyət → Komanda)`);
}
// a teammate action (used from the activities panel)
function teamBond() {
  const mates = P.people.filter(p => p.alive && p.role === "komanda yoldaşı"); if (!mates.length) return { text: "Komandada hələ yaxın tanışın yoxdur." };
  for (const m of mates) m.rel = clamp(m.rel + rnd(3, 7));
  const m = pick(mates);
  return { text: pick([`Məşqdən sonra ${m.name} ilə qalıb əlavə məşq etdiniz. Sonra komanda ilə birlikdə şam yeməyinə getdiniz.`, `Səfər avtobusunda ${m.name} gitara çaldı, hamı oxudu. Komanda bir ailə kimi görünürdü.`, `${m.name} ilə kafedə oturub ötən oyunu təhlil etdiniz. Növbəti oyunda bir-birinizi daha yaxşı başa düşəcəksiniz.`]), changes: apply({ happy: rnd(2, 4) }) };
}
// career totals (for the book and the stats sheet)
function teamTotals(sport) {
  const T = P.team; if (!T) return null;
  const S = T.seasons.filter(s => !sport || teamClub(s.club, sport));
  const tot = { apps: 0, seasons: S.length, clubs: new Set(S.map(s => s.club)).size };
  for (const [k] of TEAM_STATS[T.sport]) tot[k] = S.reduce((a, s) => a + (s[k] || 0), 0);
  tot.apps = S.reduce((a, s) => a + s.apps, 0);
  return tot;
}
