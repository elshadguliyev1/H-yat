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
const TEAM_PAY = [0, 0.7, 1, 1.6, 3, 6];   // salary multiplier by club tier (paid as a yearly contract bonus on top of the career salary)
const TIER_NEED = [0, 38, 48, 58, 68, 78]; // the form a club expects from a starter
const FOREIGN_NAMES = {
  "Türkiyə": [["Emre", "Burak", "Mert", "Kerem", "Arda", "Hakan"], ["Elif", "Zeynep", "Ece", "Merve", "Selin"]],
  "Rusiya": [["Dmitri", "Aleksey", "Sergey", "İvan", "Nikita"], ["Anna", "Olqa", "Yelena", "Mariya", "Darya"]],
  "Almaniya": [["Lukas", "Jonas", "Feliks", "Tobias"], ["Lena", "Hanna", "Klara", "Mia"]],
  "Portuqaliya": [["Joau", "Dioqo", "Rui", "Tiaqo"], ["İneş", "Beatris", "Mariana"]],
  "İspaniya": [["Pablo", "Serxio", "Xavyer", "Karlos"], ["Lusiya", "Marta", "Paula"]],
  "İtaliya": [["Marko", "Luka", "Alessandro", "Matteo"], ["Culiya", "Kyara", "Françeska"]],
  "İngiltərə": [["Cek", "Harri", "Oliver", "Corc"], ["Emili", "Sofi", "Ceyn"]],
  "Qətər": [["Xalid", "Yusif", "Həmzə", "Fəhd"], ["Məryəm", "Nura", "Leyla"]],
  "Litva": [["Mantas", "Tomas", "Lukas", "Donatas"], ["İyeva", "Ruta", "Qintare"]],
  "Serbiya": [["Nikola", "Marko", "Stefan", "Bogdan"], ["Yelena", "Militsa", "Ana"]],
  "ABŞ": [["Ceyms", "Maykl", "Tayler", "Kris"], ["Eşli", "Meqan", "Keyt"]],
  "Polşa": [["Pyotr", "Yakub", "Kamil", "Tomaş"], ["Zofya", "Anna", "Kasya"]]
};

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
    if (club.country && FOREIGN_NAMES[club.country]) { p.name = pick(FOREIGN_NAMES[club.country][P.g === "k" ? 0 : 1]); p.last = ""; p.note = club.country; }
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
  P.team = { sport, active: true, club: club.id, pos: prev ? prev.pos : null, posAge: null, since: P.age, yearsAtClub: 0, apt, seasons: prev ? prev.seasons : [], hist: prev ? prev.hist : [], offers: [], captain: false };
  if (P.job) P.job.employer = club.t;
  teamSettle(club); addTeammates(club, 3);
  log(`${SPORTS[sport].icon} ${club.t} (${club.city}) ilə müqavilə imzaladı.`);
}
function teamEnd(reason) {
  const T = P.team; if (!T || !T.active) return;
  T.active = false; T.ended = P.age; T.offers = []; leaveTeammates();
  if (P.abroad) { log(`🏠 ${reason ? reason[0].toUpperCase() + reason.slice(1) + ", " : ""}vətənə qayıtdı.`); P.abroad = null; }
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

function teamTransfer(clubId) {
  const T = P.team, club = teamClub(clubId); if (!T || !club) return null;
  const old = teamClub(T.club);
  leaveTeammates(old ? old.t : "");
  T.club = club.id; T.yearsAtClub = 0; T.captain = false; T.offers = [];
  if (P.job) P.job.employer = club.t;
  teamSettle(club); addTeammates(club, 3);
  // the career ladder follows the club (futbolçu: "Avropa klubu" abroad at a strong club)
  if (P.job && P.job.id === "futbolcu") { const target = club.country && club.tier >= 4 ? 3 : club.tier >= 2 ? 1 : 0; while (P.job.lv < target && promote(true)); }
  P.fame = clamp(P.fame + (club.country ? club.tier * 2 : club.tier));
  log(`🔁 Transfer: ${old ? old.t + " → " : ""}${club.t} (${clubPlace(club)}).`);
  return { text: club.country ? `${club.t} ilə müqavilə imzaladın. Təyyarə ${dat(club.city)} enəndə pəncərədən baxıb düşündün: “Bu, həqiqətən mənəm?” Yeni ölkə, yeni dil, yeni komanda.` : `${club.t} səni təqdim etdi: yeni forma, yeni nömrə${club.city !== (old && old.city) ? `, yeni şəhər: ${club.city}` : ""}. Azarkeşlər adını skandə etdi.` };
}
// clubs that want you, by your form and your current level
function teamOffers() {
  const T = P.team, r = teamRating(), cur = teamClub(T.club);
  const cap = r >= 82 ? 5 : r >= 72 ? 4 : r >= 62 ? 3 : r >= 52 ? 2 : 1;
  const pool = TEAM_CLUBS[T.sport].filter(c => c.id !== T.club && c.tier <= cap && c.tier >= Math.max(1, cur.tier - 1) && (!c.country || cap >= 3));
  // not every window brings offers: a player who outgrows the club is noticed more often
  const up = pool.filter(c => c.tier > cur.tier);
  if (!pool.length || !chance(up.length ? 0.4 : 0.15)) return [];
  const out = [];
  for (const c of [...up, ...pool.filter(c => c.tier <= cur.tier)]) if (out.length < 3 && chance(c.tier > cur.tier ? 0.5 : 0.25)) out.push(c.id);
  return out.length ? out : [pick(pool).id];
}

// the season: matches, numbers, money, people (yearly, after the sport tick)
function teamTick(msgs) {
  const sp = teamSportOfJob();
  if (P.team && P.team.active && sp !== P.team.sport) teamEnd(); // the contract is over
  if (sp && !(P.team && P.team.active)) teamStart(sp);
  if (!teamOn() || P.job.susp || (P.army && !P.army.done) || inPrison()) return;
  const T = P.team, club = teamClub(T.club), G = TEAM_GAMES[T.sport];
  if (!T.pos) teamAutoPos();
  const pos = teamPos(T.pos), rating = teamRating();
  const starter = clamp((rating - TIER_NEED[club.tier]) / 30 + 0.5, 0.08, 0.95);
  const apps = Math.min(G, Math.max(0, Math.round(G * Math.min(1, starter + 0.12) * (P.st.health < 45 ? 0.6 : 1) * (0.9 + R() * 0.2))));
  const mult = (rating / 70) * (0.55 + starter * 0.45) * teamChemistry();
  const season = { age: P.age, club: club.id, pos: T.pos, apps, rating };
  for (const [k] of TEAM_STATS[T.sport]) season[k] = Math.max(0, Math.round((pos.r[k] || 0) * mult * apps * (0.8 + R() * 0.4)));
  if (T.sport === "futbol" && T.pos !== "qapici" && T.pos !== "mudafie") season.cs = 0;
  T.seasons.push(season); T.yearsAtClub++;
  const [k1, n1] = TEAM_STATS[T.sport][0], [k2, n2] = TEAM_STATS[T.sport][1];
  const line = T.sport === "futbol" ? (T.pos === "qapici" ? `${season.cs} quru oyun` : `${season[k1]} ${n1}, ${season[k2]} ${n2}`) : `oyunda orta hesabla ${apps ? (season[k1] / apps).toFixed(1) : 0} ${n1}, ${apps ? (season[k2] / apps).toFixed(1) : 0} ${n2}`;
  log(`${SPORTS[T.sport].icon} Mövsüm (${club.t}): ${apps} oyun, ${line}.`);
  msgs.push(`${SPORTS[T.sport].icon} Mövsüm bitdi: ${club.t} heyətində ${apps} oyun, ${line}.${apps < G * 0.35 ? " Çox vaxt ehtiyat oturacağında oldun." : ""}`);
  // form feeds the career: performance, fame, contract bonus
  P.job.perf = clamp(P.job.perf + Math.round((starter - 0.5) * 16));
  const big = T.sport === "futbol" ? season.g >= 15 || season.cs >= 12 : apps && season[k1] / apps >= 16;
  P.fame = clamp(P.fame + (big ? 3 : 0) + (club.country ? 1 : 0));
  const bonus = Math.round(P.job.sal * 12 * Math.max(0, TEAM_PAY[club.tier] - 1) * 0.5);
  if (bonus > 0) { P.money += bonus; msgs.push(`💶 Kontrakt bonusu: ${fmtMoney(bonus)}.`); }
  if (P.job.id === "futbolcu") { const target = club.tier >= 5 && rating >= 84 && starter >= 0.7 ? 4 : club.country && club.tier >= 4 ? 3 : starter >= 0.65 && club.tier >= 2 ? 2 : apps >= 12 ? 1 : 0; if (P.job.lv < target) promote(true); }
  // the dressing room
  const mates = P.people.filter(p => p.alive && p.role === "komanda yoldaşı");
  for (const m of mates) m.rel = clamp(m.rel + rnd(-3, 2) + (starter > 0.6 ? 1 : 0));
  if (mates.length && chance(0.22)) {
    const m = pick(mates);
    if (chance(0.5)) { m.rel = clamp(m.rel - 15); msgs.push(`😠 Soyunub-geyinmə otağında ${m.name} ilə mübahisə: “Topu niyə ötürmədin?!” Bir neçə həftə danışmadınız.`); }
    else { m.rel = clamp(m.rel + 12); msgs.push(`🤝 ${m.name} ilə meydanda bir-birinizi gözsüz də tapırsınız. Səfərlərdə otaq yoldaşısınız.`); }
  }
  if (!T.captain && T.yearsAtClub >= 3 && rating >= TIER_NEED[club.tier] + 8 && (!mates.length || mates.reduce((a, p) => a + p.rel, 0) / mates.length >= 55)) { T.captain = true; msgs.push(`©️ Komanda səni kapitan seçdi. Qolundakı sarğı yüngüldür, məsuliyyəti isə ağır.`); log(`©️ ${club.t} komandasının kapitanı oldu.`); }
  // abroad: far from home
  if (P.abroad) for (const p of P.people.filter(x => x.alive && ["ana", "ata", "həyat yoldaşı", "sevgili"].includes(x.role))) p.rel = clamp(p.rel - rnd(0, 3));
  // the transfer window
  T.offers = teamOffers();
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
