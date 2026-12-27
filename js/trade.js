// ---------- trade: sell, swap and flip things at every age ----------
// A child swaps toys and sells an old bike to the neighbour's kid; a teenager sells a phone to a classmate;
// an adult flips used goods; an old person finds that some old things have become valuable.
"use strict";

// things that exist only through trading (not in the shop): collections that keep or gain value
const TRADE_ITEMS = [
  { id: "stiker", t: "Stiker albomu", icon: "📒", price: 8, age: [5, 12], own: "stiker", life: 5, trade: true, fx: { happy: 2 } },
  { id: "kartlar", t: "Futbolçu kartları", icon: "🃏", price: 15, age: [6, 15], own: "kartlar", life: 6, trade: true, fx: { happy: 3 } },
  { id: "marka", t: "Köhnə marka kolleksiyası", icon: "📮", price: 40, age: [9, 99], own: "marka", trade: true, collect: 0.05, fx: { smarts: 1, happy: 2 } },
  { id: "qrammofon", t: "Köhnə qrammofon", icon: "📯", price: 350, age: [25, 99], own: "qrammofon", trade: true, collect: 0.04, fx: { happy: 4 } },
  { id: "samovar", t: "Mis samovar", icon: "🫖", price: 250, age: [25, 99], own: "samovar", trade: true, collect: 0.03, fx: { happy: 3 } }
];
priceify(TRADE_ITEMS, "price", "cpi");
for (const it of TRADE_ITEMS) if (!ITEMS.some(x => x.id === it.id)) ITEMS.push(it);

const itemByOwn = k => ITEMS.find(x => x.own === k);
// what a thing is worth now: used things lose value; collections gain; very old gadgets become "retro"
function itemValue(it, rec) {
  const yrs = Math.max(0, P.age - (rec && rec.age != null ? rec.age : P.age));
  if (it.collect) return Math.round(it.price * (1 + it.collect * yrs));
  if (it.retro && yrs >= 25) return Math.round(it.price * (0.5 + (yrs - 25) * 0.03));
  return Math.max(1, Math.round(it.price * Math.max(0.12, 1 - 0.14 * yrs)));
}
function tradeGoods() {
  return Object.entries(P.owned || {}).map(([k, rec]) => { const it = itemByOwn(k); return it && !it.spouse ? { key: k, it, rec, value: itemValue(it, rec) } : null; }).filter(Boolean);
}
function canTrade() { return P.age >= 5 && P.alive && !inPrison() && !(P.army && !P.army.done); }
const tradeSkill = () => clamp(Math.round(P.tal.social * 0.5 + P.st.smarts * 0.3 + Math.min(20, ((P.stats && P.stats.trades) || 0) * 2)), 0, 100);
function tradePlace() {
  if (P.age < 12) return { t: "Həyətdə alver", d: "Uşaqlar oyuncaqları dəyişir, bəzən satır da.", buyers: ["Qonşunun oğlu", "Sinif yoldaşın", "Həyətdəki böyük uşaq"] };
  if (P.age < 18) return { t: "Məktəb və elan saytı", d: "Sinif yoldaşları, elan saytı, komisyon mağazası.", buyers: ["Sinif yoldaşın", "Elan saytından alıcı", "Komisyon mağazası"] };
  if (P.age < 60) return { t: "Elan saytı və bazar", d: "İşlənmiş mallar, alverçilər, tanışlar.", buyers: ["Elan saytından alıcı", "İşlənmiş mal mağazası", "Tanışın tanışı"] };
  return { t: "Bazar və antikvar", d: "Köhnə şeylərin bəzisi indi qiymətlidir.", buyers: ["Antikvarçı", "Elan saytından alıcı", "Qonşu"] };
}
function noteTrade(profit) { P.stats = P.stats || {}; P.stats.trades = (P.stats.trades || 0) + 1; P.stats.tradeProfit = Math.round(((P.stats.tradeProfit || 0) + profit) * 100) / 100; }

// ---------- sell ----------
// three buyers; the last one is the fast-cash dealer who pays least
function sellOffers(g) {
  const pl = tradePlace(), sk = tradeSkill();
  return pl.buyers.map((who, i) => {
    const lo = i === 2 ? 0.45 : 0.6, hi = i === 2 ? 0.7 : 1.05;
    let f = lo + R() * (hi - lo); f *= 1 + (sk - 50) / 500;
    if (P.age < 12) f *= 0.8; // children pay with children's money
    return { who, price: Math.max(1, Math.round(g.value * f)), fast: i === 2 };
  });
}
function sellItem(g, offer) {
  delete P.owned[g.key]; P.money = Math.round((P.money + offer.price) * 100) / 100; noteTrade(offer.price - g.value * 0.8);
  const ch = [["money", offer.price]];
  let text = `${g.it.icon} ${g.it.t} ${offer.price} ₼-a satıldı. Alan: ${offer.who.toLowerCase()}.`;
  // a child selling a present: the family notices
  if (P.age < 16 && g.rec && g.rec.how === "hədiyyə") {
    const par = person("ana") || person("ata") || person("nənə") || person("baba");
    if (par && chance(0.6)) { par.rel = clamp(par.rel - 4); text += ` ${par.role === "ana" ? "Anan" : par.role === "ata" ? "Atan" : par.role === "nənə" ? "Nənən" : "Baban"} bilib incidi: “O, hədiyyə idi…”`; }
  }
  if (g.it.collect && offer.price > g.it.price) text += " Kolleksiya illər ərzində qiymətə minib.";
  log(`💱 ${g.it.t} satıldı (${fmtMoney(offer.price)}).`);
  return { text, changes: ch.concat(apply({ happy: P.age < 12 ? 1 : 2 })) };
}
// haggling: a good talker gets more; push too hard and the buyer walks away
function haggle(offer) {
  const p = clamp(0.3 + tradeSkill() / 200, 0.25, 0.8);
  if (chance(p)) { const up = Math.max(1, Math.round(offer.price * (0.08 + R() * 0.12))); offer.price += up; return { ok: true, text: `“Yaxşı, ${offer.price} ₼ olsun.” Qiymət ${up} ₼ qalxdı.` }; }
  offer.gone = true; return { ok: false, text: `${offer.who}: “Onda özün saxla.” Alıcı getdi.` };
}

// ---------- swap ----------
const swapPartners = () => {
  const fr = P.people.filter(p => p.alive && ["dost", "qardaş", "bacı"].includes(p.role) && Math.abs(p.age - P.age) <= 6);
  return fr.length ? fr : null;
};
function swapOffer() {
  const mine = tradeGoods(); if (!mine.length) return null;
  const g = pick(mine);
  const want = ITEMS.filter(it => it.own && !it.spouse && !owns(it.own) && P.age >= it.age[0] && P.age <= it.age[1] && (!it.g || it.g === P.g) && it.price <= Math.max(30, g.value * 2.2) && it.price >= g.value * 0.4);
  if (!want.length) return null;
  const it = pick(want), used = rnd(0, 2), value = itemValue(it, { age: P.age - used });
  const fr = swapPartners(), who = fr ? pick(fr) : null;
  const ratio = value / Math.max(1, g.value);
  return { give: g, get: it, used, value, ratio, who: who ? who.name : P.age < 12 ? "Həyətdəki uşaq" : P.age < 18 ? "Sinif yoldaşın" : "Elan saytında biri", whoId: who && who.id, fair: ratio > 1.25 ? "sənin xeyrinə" : ratio < 0.8 ? "sənin zərərinə" : "ədalətli" };
}
function doSwap(o) {
  delete P.owned[o.give.key];
  // too good to be true is sometimes broken
  const broken = o.ratio > 1.4 && chance(0.3);
  if (!broken) { const ch = giveItem(o.get, "dəyişdi"); P.owned[o.get.own].age = P.age - o.used; P.owned[o.get.own].how = "dəyişdi"; }
  const fr = o.whoId && P.people.find(p => p.id === o.whoId); if (fr) { fr.rel = clamp(fr.rel + (o.fair === "sənin zərərinə" ? 6 : 3)); if (typeof bondHit === "function") bondHit(fr, broken ? { t: -15, m: 10 } : { t: 4 }); }
  noteTrade(broken ? -o.give.value : o.value - o.give.value);
  log(`🔄 ${o.give.it.t} → ${o.get.t}${broken ? " (sınıq çıxdı)" : ""}.`);
  return broken ? { text: `Dəyişdiniz. Evdə baxanda gördün ki, ${o.get.t.toLowerCase()} sınıqdır. ${o.who} artıq telefonu götürmür.`, changes: apply({ happy: -5 }) }
    : { text: `${o.give.it.icon} ${o.give.it.t} getdi, ${o.get.icon} ${o.get.t} gəldi. ${o.fair === "sənin zərərinə" ? "Bir az uduzdun, amma " + o.who + " çox sevindi." : o.fair === "sənin xeyrinə" ? "Yaxşı alver oldu!" : "Hər iki tərəf razı qaldı."}`, changes: apply(o.get.fx ? softenFx(o.get.fx) : { happy: 3 }) };
}

// ---------- flip: buy used, fix up, sell (from 14) ----------
const DEALS = [
  { id: "tel", t: "İşlənmiş telefon", icon: "📱", age: [14, 70], buy: 180, sell: [240, 330], risk: 0.18 },
  { id: "krossovka", t: "Endirimdə brend krossovka", icon: "👟", age: [14, 40], buy: 90, sell: [130, 175], risk: 0.15 },
  { id: "noutbuk", t: "Sınıq noutbuk (təmir edib satmaq)", icon: "💻", age: [17, 70], buy: 400, sell: [550, 820], risk: 0.22, smart: true },
  { id: "meyve", t: "Topdan meyvə (bazarda satmaq)", icon: "🍎", age: [18, 75], buy: 300, sell: [330, 460], risk: 0.12 },
  { id: "mebel", t: "Köhnə mebel (bərpa edib satmaq)", icon: "🪑", age: [22, 75], buy: 500, sell: [650, 1100], risk: 0.2, smart: true },
  { id: "masin", t: "Ucuz qiymətə köhnə maşın", icon: "🚗", age: [21, 70], buy: 6000, sell: [6300, 7600], risk: 0.22 },
  { id: "antik", t: "Antikvar bazarında köhnə saat", icon: "🕰️", age: [45, 95], buy: 250, sell: [300, 700], risk: 0.25, smart: true }
];
priceify(DEALS, ["buy", "sell"], d => d.id === "masin" ? "car" : ["tel", "noutbuk"].includes(d.id) ? "tech" : "cpi");
function dealsFor() { return P.age < 14 ? [] : DEALS.filter(d => P.age >= d.age[0] && P.age <= d.age[1]); }
function doDeal(d) {
  if (P.money < d.buy) return null;
  const sk = tradeSkill(), scam = d.risk * (1 - sk / 160) * (d.smart ? 1.2 - P.st.smarts / 150 : 1);
  const qk = P.age * 4 + (P.q || 0), T = P.tradeQ = P.tradeQ && P.tradeQ.k === qk ? P.tradeQ : { k: qk, n: 0 }, sat = Math.max(0.7, 1 - 0.09 * T.n); T.n++; // the same quarter: buyers are fewer, sellers more
  let back, text;
  if (chance(scam)) { back = Math.round(d.buy * (P.age < 18 ? 0.2 : 0.1)); text = pick([`Satıcı yoxa çıxdı, ${d.t.toLowerCase()} saxta çıxdı. Az qala hamısını itirdin.`, `Evdə gördün ki, ${d.t.toLowerCase()} içindən xarabdır. Hissə-hissə satdın.`]); }
  else {
    const [lo, hi] = d.sell, top = lo + (hi - lo) * clamp(0.25 + sk / 130 + R() * 0.4, 0, 1);
    back = Math.round(top * sat); text = (sat < 1 ? "Bu rüb bazar belə mallarla doludur, alıcılar qiyməti kəsir. " : "") + (back > d.buy ? `${d.icon} Aldın ${d.buy} ₼-a, satdın ${back} ₼-a. Qazanc: ${back - d.buy} ₼.` : `${d.icon} Alıcı tapmaq çətin oldu, ${back} ₼-a verdin.`);
  }
  const net = back - d.buy; P.money = Math.round((P.money + net) * 100) / 100; noteTrade(net);
  log(`📦 Alver: ${d.t} (${net >= 0 ? "+" : ""}${fmtMoney(net)}).`);
  return { text, changes: [["money", net], ...apply({ happy: net > 0 ? 3 : -3 })] };
}
