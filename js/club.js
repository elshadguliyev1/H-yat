// ---------- owning a club: buy or found one, the squad, transfers, facilities, the budget, the season ----------
// Any rich adult can buy a domestic club (a former player gets a warmer welcome). The club has its own budget,
// separate from the owner's money: tickets, sponsors and prizes come in; wages and upkeep go out.
// The owner can put money in, take money out, upgrade the stadium, training base and academy, buy and sell players,
// and sell the whole club. All club and player names are invented.
"use strict";
const CLUB_PRICE = [0, 300000, 1000000, 3500000];   // a domestic club by tier (basketball and volleyball cost less)
const CLUB_SPORT_K = { futbol: 1, basketbol: 0.5, voleybol: 0.4 };
const CLUB_FOUND = 60000;                              // a new amateur club from scratch
const CLUB_FAC = {
  stadion: { t: "Stadion", icon: "🏟️", cost: [0, 0, 120000, 400000, 1200000, 3500000], up: 8000, what: "daha çox tamaşaçı və bilet gəliri, azarkeşlər artır" },
  baza: { t: "Məşq bazası", icon: "🏋️", cost: [0, 0, 80000, 250000, 700000, 2000000], up: 6000, what: "oyunçular daha sürətli inkişaf edir, komanda güclənir" },
  akademiya: { t: "Akademiya", icon: "🎓", cost: [0, 0, 60000, 200000, 600000, 1600000], up: 5000, what: "hər il daha istedadlı yerli gənclər yetişir" }
};
const CLUB_SQUAD = 14, CLUB_CORE = { futbol: 11, basketbol: 5, voleybol: 6 };

function clubPrice(c, sport) { return Math.round(CLUB_PRICE[Math.min(3, c.tier)] * (CLUB_SPORT_K[sport] || 1)); }
function clubGender() { return P.team && P.g === "q" ? "q" : "k"; }
// a player's market value and wage from form and age
function clubVal(r, age) { return Math.round(5000 * Math.pow(1.11, r - 30) * (age <= 23 ? 1.3 : age >= 30 ? Math.max(0.2, 1 - (age - 29) * 0.12) : 1) * (CLUB_SPORT_K[(P.own && P.own.sport) || "futbol"] || 1) / 100) * 100; }
function clubWageOf(r, age) { return Math.max(150, Math.round(clubVal(r, age) / 60 / 10) * 10); }
function clubPlayer(r, age, foreign) {
  const g = clubGender(), sp = (P.own && P.own.sport) || "futbol";
  const used = new Set([P.name, ...P.people.filter(x => x.alive).map(x => x.name), ...((P.own && P.own.squad) || []).concat((P.own && P.own.market) || []).map(x => x.name)]);
  let name;
  for (let i = 0; i < 30; i++) {
    if (foreign) { const ctry = pick(Object.keys(FOREIGN_NAMES)); name = pick(FOREIGN_NAMES[ctry][g === "k" ? 0 : 1]) + " (" + ctry + ")"; }
    else name = pick(NAMES[g]) + " " + surname(pick(SURN), g);
    if (!used.has(name)) break;
  }
  const pos = pick(TEAM_POS[sp]).id;
  r = clamp(Math.round(r), 25, 95);
  return { id: "c" + Math.floor(R() * 2176782336).toString(36), name, pos, age, r, wage: clubWageOf(r, age), val: clubVal(r, age) };
}
function clubLevel(t) { return { 1: 43, 2: 53, 3: 62, 4: 70 }[Math.min(4, t)] || 40; }
function clubMakeSquad(level) { const out = []; for (let i = 0; i < CLUB_SQUAD; i++) { const p = clubPlayer(level + rnd(-8, 8), rnd(18, 33), chance(0.15)); out.push(p); P.own.squad = out; } return out; }
function clubMarket() { const O = P.own, lv = clubStrength(); O.market = []; for (let i = 0; i < 6; i++) O.market.push(clubPlayer(lv + rnd(-6, 12), rnd(18, 32), chance(0.4))); }
function clubCore() { const O = P.own; return O.squad.slice().sort((a, b) => b.r - a.r).slice(0, CLUB_CORE[O.sport]); }
function clubStrength() { const O = P.own, c = clubCore(); return c.length ? Math.round(c.reduce((a, p) => a + p.r, 0) / c.length + (O.fac.baza - 1) * 1.5) : 30; }
function clubWages() { return P.own.squad.reduce((a, p) => a + p.wage, 0); }
function clubUpkeep() { const O = P.own; return Object.entries(CLUB_FAC).reduce((a, [k, f]) => a + f.up * O.fac[k], 0); }
function clubWorth() {
  const O = P.own, fac = Object.entries(CLUB_FAC).reduce((a, [k, f]) => a + f.cost.slice(0, O.fac[k] + 1).reduce((x, y) => x + y, 0) * 0.5, 0);
  return Math.max(10000, Math.round((O.fans * 10 + fac + O.squad.reduce((a, p) => a + p.val, 0) * 0.25 + O.budget + (O.id || O.tier >= 2 ? CLUB_PRICE[Math.min(3, O.tier)] * 0.6 * CLUB_SPORT_K[O.sport] : 0)) / 1000) * 1000);
}
function canBuyClub() { return P.age >= 21 && !P.own && !inPrison() && !(P.army && !P.army.done) && P.money >= CLUB_FOUND; }
function clubsForSale(sport) { return TEAM_CLUBS[sport].filter(c => !c.country).map(c => ({ c, price: clubPrice(c, sport) })); }

// buying an existing club (id) or founding a new one (id = null, name given)
function clubBuy(sport, id, name) {
  if (P.own) return { ok: false, text: "Artıq bir klubun var." };
  const c = id ? teamClub(id, sport) : null, price = c ? clubPrice(c, sport) : CLUB_FOUND;
  if (P.money < price) return { ok: false, text: `Bunun üçün ${fmtMoney(price)} lazımdır.` };
  P.money -= price;
  const legend = !!(c && P.team && P.team.hist.some(h => h.club === c.id));
  const tier = c ? c.tier : 1;
  P.own = { sport, id: c ? c.id : null, t: c ? c.t : name || `${P.city} ${sport === "futbol" ? "FK" : sport === "basketbol" ? "BK" : "VK"}`, city: c ? c.city : P.city, tier, price, since: P.age,
    budget: Math.round(price * 0.1 + 20000), fans: Math.round([0, 2000, 6000, 15000, 30000][tier] * (legend ? 1.3 : 1) * (c ? 1 : 0.3)),
    fac: { stadion: c ? Math.min(3, tier) : 1, baza: c ? Math.min(2, tier) : 1, akademiya: 1 }, squad: [], market: [], hist: [], neg: 0, dividends: 0, invested: price };
  clubMakeSquad(c ? clubLevel(tier) : 36);
  clubMarket();
  log(`🏟️ ${c ? `${P.own.t} klubunu ${fmtMoney(price)}-a aldı` : `Öz klubunu qurdu: ${P.own.t} (${fmtMoney(price)})`}.`);
  return { ok: true, text: c ? `${P.own.t} artıq sənindir. ${legend ? "Azarkeşlər köhnə oyunçularının sahib kimi qayıtmasını sevinclə qarşıladı. " : ""}İlk iclasda maliyyə direktoru qovluğu qarşına qoydu: “Büdcə, heyət, stadion. Hamısı indi sizin qərarınızdır.”` : `Kiçik bir meydança, köhnə formalar, ${CLUB_SQUAD} həvəskar oyunçu. ${P.own.t} doğuldu. Hər şey sıfırdan başlayır.` };
}
// money between the owner and the club
function clubInject(sum) { const O = P.own; sum = Math.min(sum, Math.max(0, P.money)); if (sum <= 0) return { text: "Cibində qoyacaq pul yoxdur." }; P.money -= sum; O.budget += sum; O.invested += sum; log(`💼 ${O.t} büdcəsinə ${fmtMoney(sum)} qoydu.`); return { text: `${fmtMoney(sum)} klubun hesabına köçürüldü. Büdcə: ${fmtMoney(O.budget)}.` }; }
function clubWithdraw(sum) { const O = P.own; sum = Math.min(sum, Math.max(0, O.budget)); if (sum <= 0) return { text: "Klubun büdcəsində götürüləcək pul yoxdur." }; O.budget -= sum; P.money += sum; O.dividends += sum; log(`💼 ${O.t} büdcəsindən ${fmtMoney(sum)} götürdü.`); return { text: `${fmtMoney(sum)} klubdan sənin hesabına keçdi. Azarkeşlər bunu bəyənməyəcək.`, fans: true }; }
function clubUpgrade(k) {
  const O = P.own, f = CLUB_FAC[k], lv = O.fac[k]; if (!f) return null;
  if (lv >= 5) return { ok: false, text: `${f.t} artıq ən yüksək səviyyədədir.` };
  const cost = f.cost[lv + 1]; if (O.budget < cost) return { ok: false, text: `${f.t} üçün klub büdcəsində ${fmtMoney(cost)} lazımdır (indi ${fmtMoney(O.budget)}).` };
  O.budget -= cost; O.fac[k]++; log(`${f.icon} ${O.t}: ${f.t} ${O.fac[k]}-ci səviyyəyə qaldırıldı (${fmtMoney(cost)}).`);
  return { ok: true, text: `${f.t} yeniləndi: səviyyə ${O.fac[k]}. ${f.what[0].toUpperCase() + f.what.slice(1)}.` };
}
function clubBuyPlayer(pid) {
  const O = P.own, p = O.market.find(x => x.id === pid); if (!p) return null;
  if (O.squad.length >= CLUB_SQUAD + 4) return { ok: false, text: "Heyət doludur. Əvvəlcə kimisə sat." };
  if (O.budget < p.val) return { ok: false, text: `Klub büdcəsi çatmır: ${fmtMoney(p.val)} lazımdır.` };
  O.budget -= p.val; O.market = O.market.filter(x => x.id !== pid); O.squad.push(p);
  log(`✍️ ${O.t}: ${p.name} transfer olundu (${fmtMoney(p.val)}).`);
  return { ok: true, text: `${p.name} ${O.t} formasını geyindi. Transfer haqqı ${fmtMoney(p.val)}, maaşı ${fmtMoney(p.wage)}/ay.` };
}
function clubSellPlayer(pid) {
  const O = P.own, p = O.squad.find(x => x.id === pid); if (!p) return null;
  if (O.squad.length <= CLUB_CORE[O.sport] + 1) return { ok: false, text: "Heyətdə çox az oyunçu qalıb, satmaq olmaz." };
  const fee = Math.round(p.val * (0.8 + R() * 0.4) / 100) * 100;
  O.budget += fee; O.squad = O.squad.filter(x => x.id !== pid);
  log(`💰 ${O.t}: ${p.name} satıldı (${fmtMoney(fee)}).`);
  return { ok: true, text: `${p.name} başqa kluba ${fmtMoney(fee)}-a satıldı.` };
}
function clubSell() {
  const O = P.own, worth = clubWorth();
  P.money += worth; log(`🤝 ${O.t} klubunu ${fmtMoney(worth)}-a satdı.`);
  P.ownHist = (P.ownHist || []).concat([{ t: O.t, sport: O.sport, from: O.since, to: P.age, best: Math.min(...O.hist.map(h => h.place), 99), titles: O.hist.filter(h => h.place === 1).length, sold: worth, invested: O.invested, dividends: O.dividends }]);
  P.own = null;
  return { text: `${O.t} yeni sahibinə keçdi: ${fmtMoney(worth)}. Son dəfə tribunadan meydana baxdın.` };
}

// the season (yearly, from ageUp)
function clubTick(msgs) {
  const O = P.own; if (!O) return;
  const sp = O.sport;
  // players grow and age; the old retire; the academy sends a youngster
  for (const p of O.squad) {
    p.age++;
    p.r = clamp(p.r + (p.age <= 23 ? rnd(0, 3) + Math.floor((O.fac.baza - 1) / 2) : p.age <= 28 ? rnd(-1, 1) + (O.fac.baza >= 3 ? 1 : 0) : -rnd(1, 4)), 20, 95);
    p.val = clubVal(p.r, p.age); p.wage = Math.max(p.wage, clubWageOf(p.r, p.age)); // a better player asks for more
  }
  // bigger clubs come for your best players (the fee goes to the budget)
  const star = O.squad.filter(p => p.r >= clubLevel(Math.min(4, O.tier + 1)) && p.age <= 29).sort((a, b) => b.r - a.r)[0];
  if (star && chance(0.35)) {
    const fee = Math.round(star.val * (1 + R() * 0.3) / 100) * 100; O.squad = O.squad.filter(p => p !== star); O.budget += fee;
    msgs.push(`💰 Xarici klub ${star.name} üçün ${fmtMoney(fee)} ödədi. Oyunçu getmək istədi, saxlamaq olmadı.`); log(`💰 ${O.t}: ${star.name} ${fmtMoney(fee)}-a satıldı.`);
  }
  const gone = O.squad.filter(p => p.age >= 35 || (p.age >= 32 && chance(0.25)));
  if (gone.length) { O.squad = O.squad.filter(p => !gone.includes(p)); msgs.push(`👋 ${O.t}: ${gone.map(p => p.name).join(", ")} karyerasını bitirdi.`); }
  const kid = clubPlayer(32 + O.fac.akademiya * 6 + rnd(0, 10), 17, false); kid.wage = Math.max(150, Math.round(kid.wage * 0.5));
  O.squad.push(kid);
  while (O.squad.length < CLUB_CORE[sp] + 2) O.squad.push(clubPlayer(clubLevel(1) - 5 + rnd(-5, 5), rnd(18, 30), false)); // cheap fill-ins
  // the league: ten clubs around the domestic level
  const S = clubStrength() + rnd(-4, 4);
  let place = 1; for (let i = 0; i < 9; i++) if (52 + (R() + R() + R() - 1.5) * 14 > S) place++;
  O.tier = S >= 66 ? 4 : S >= 58 ? 3 : S >= 48 ? 2 : 1;
  // money
  const k = CLUB_SPORT_K[sp];
  const tickets = Math.round(O.fans * 6 * (0.6 + 0.2 * O.fac.stadion));
  const sponsor = Math.round((25000 * Math.pow(O.tier, 1.6) + O.fans * 2) * k);
  const prize = Math.round([0, 150000, 90000, 60000, 40000, 30000, 20000, 15000, 10000, 8000, 5000][place] * k);
  const europe = place <= 2 && O.tier >= 3 ? Math.round((place === 1 ? 200000 : 100000) * k) : 0;
  const wages = clubWages() * 12, upkeep = clubUpkeep();
  const net = tickets + sponsor + prize + europe - wages - upkeep;
  O.budget += net;
  const seats = [0, 4000, 10000, 20000, 35000, 60000][O.fac.stadion]; // the stadium limits how far the crowd can grow
  O.fans = Math.max(300, Math.round(O.fans * (1 + ((5.5 - place) / 40 + (O.fac.stadion - 1) * 0.02) * (O.fans > seats * 1.5 && place < 6 ? 0.2 : 1))));
  O.hist.push({ age: P.age, place, S, net, fans: O.fans });
  log(`🏟️ ${O.t}: liqada ${place}-ci yer, il ${net >= 0 ? "mənfəətlə" : "ziyanla"} bağlandı (${fmtMoney(net)}).`);
  msgs.push(`🏟️ ${O.t} mövsümü ${place === 1 ? "🏆 ÇEMPİON kimi" : place + "-ci yerdə"} bitirdi.${europe ? " Avrokuboklara vəsiqə qazandı!" : ""} Gəlir ${fmtMoney(tickets + sponsor + prize + europe)}, xərc ${fmtMoney(wages + upkeep)}. Büdcə: ${fmtMoney(O.budget)}.`);
  if (place === 1) { P.fame = clamp(P.fame + 3); apply({ happy: 8 }); }
  // debts: the owner covers what he can; two bad years and the creditors take the club
  if (O.budget < 0) {
    const cover = Math.min(-O.budget, Math.max(0, P.money));
    if (cover > 0) { P.money -= cover; O.budget += cover; O.invested += cover; msgs.push(`💸 Klubun borcunu öz cibindən ödədin: ${fmtMoney(cover)}.`); }
    if (O.budget < 0) {
      O.neg++;
      if (O.neg >= 2) { msgs.push(`⚖️ ${O.t} iki il borc içində qaldı. Kreditorlar klubu əlindən aldı.`); log(`⚖️ ${O.t} borclara görə əlindən alındı.`); P.ownHist = (P.ownHist || []).concat([{ t: O.t, sport: O.sport, from: O.since, to: P.age, lost: true, titles: O.hist.filter(h => h.place === 1).length }]); P.own = null; apply({ happy: -15 }); return; }
      msgs.push(`⚠️ ${O.t} borcdadır (${fmtMoney(O.budget)}). Gələn il də belə olsa, klubu itirəcəksən.`);
    }
  } else O.neg = 0;
  clubMarket();
}
