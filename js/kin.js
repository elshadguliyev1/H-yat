// ---------- kin: four-sided relationships, grown children's own lives, the years after death ----------
// p.rel stays the single number the rest of the game reads; p.b adds what it hides:
//   t = etibar (trust), y = yaxınlıq (closeness), m = münaqişə (conflict), s = bağlılıq (loyalty)
const BOND = { t: "Etibar", y: "Yaxınlıq", m: "Münaqişə", s: "Bağlılıq" };
const BLOOD = ["ana", "ata", "nənə", "baba", "qardaş", "bacı", "uşaq", "nəvə"];
function bondOf(p) {
  if (!p.b) {
    const kin = BLOOD.includes(p.role) || p.role === "həyat yoldaşı";
    p.b = { t: clamp(p.rel - 5 + rnd(-5, 5)), y: p.rel, m: rnd(0, 12), s: kin ? clamp(55 + rnd(0, 25)) : clamp(p.rel - 20 + rnd(0, 10)) };
    p.relPrev = p.rel;
  }
  return p.b;
}
// a sudden blow (a betrayal, a fight) is not the same as slowly drifting apart
function bondHit(p, d) { const b = bondOf(p); for (const k in d) b[k] = clamp(b[k] + d[k]); }
// once a year: what happened to rel shows up in the four sides; old fights cool, long ties deepen
function bondTick() {
  for (const p of P.people) {
    if (!p.alive || p.role.startsWith("keçmiş")) continue;
    const b = bondOf(p), d = p.rel - (p.relPrev ?? p.rel);
    b.y = clamp(Math.round(b.y * 0.6 + p.rel * 0.4));
    if (d > 0) b.t = clamp(b.t + Math.round(d / 2));
    if (d < 0) { b.m = clamp(b.m - d); b.t = clamp(b.t + Math.round(d / 3)); }
    b.m = clamp(Math.round(b.m * 0.75));
    b.s = clamp(b.s + (p.rel >= 55 ? 1 : p.rel < 30 ? -2 : 0));
    p.relPrev = p.rel;
  }
}
const bondWord = (k, v) => k === "m" ? (v >= 60 ? "kəskin" : v >= 30 ? "var" : v >= 10 ? "az" : "yoxdur") : v >= 80 ? "çox güclü" : v >= 60 ? "güclü" : v >= 40 ? "orta" : v >= 20 ? "zəif" : "yox kimi";

// ---------- grown children ----------
const KID_JOBS = {
  ali: ["Həkim", "Mühəndis", "Proqramçı", "Müəllim", "Hüquqşünas", "Mühasib", "Bank işçisi", "Memar", "Jurnalist", "Dövlət qulluqçusu"],
  "peşə": ["Elektrik", "Aşpaz", "Bərbər", "Tibb bacısı", "Avtomexanik", "Dərzi", "Santexnik"],
  orta: ["Satıcı", "Sürücü", "Kuryer", "Ofisiant", "Fəhlə", "Operator", "Mağaza işçisi"]
};
const KID_CITIES = ["Bakıya", "Gəncəyə", "Sumqayıta", "İstanbula", "Almaniyaya", "Moskvaya", "Dubaya"];
// the player's own means as a parent (0..6): income plus savings
function parentMeans() { return clamp(Math.round(((P.job ? salaryMonthly() : 0) + Math.max(0, P.money) / 120) / 350), 0, 6); }
const kidWho = k => k.g === "k" ? "Oğlun" : "Qızın";
// what the child does at 17–30 is decided by the family's means, the bond with the parent and the parent's help
function kidLifeTick() {
  for (const k of P.people.filter(p => p.role === "uşaq" && p.alive)) {
    const L = k.life = k.life || {};
    if (k.age === 17 && !L.edu) {
      const edge = typeof agKidEdge === "function" ? agKidEdge(k) : 0; // class, the family name, the child's own dream (js/agents.js)
      const p = clamp((parentMeans() * 0.12 + k.rel / 250 + (L.paid ? 1 : 0) + edge) * 100, 0, 100) / 100;
      L.edu = chance(p) ? "ali" : chance(0.45 + (typeof agKidEdge === "function" ? agKidEdge(k, "peşə") : 0)) ? "peşə" : "orta";
      if (L.edu === "ali") { k.note = "tələbə"; log(`🎓 ${kidWho(k)} ${k.name} universitetə qəbul olundu${L.paid ? " (təhsil haqqını sən ödəyirsən)" : ""}.`); }
      else if (L.edu === "peşə") { k.note = "peşə məktəbində"; log(`🛠️ ${kidWho(k)} ${k.name} peşə məktəbinə getdi.`); }
      else log(`🎒 ${kidWho(k)} ${k.name} məktəbi bitirdi, oxumağa getmədi.`);
    }
    const startAt = L.edu === "ali" ? 22 : L.edu === "peşə" ? 19 : 18;
    if (L.edu && !k.job && k.age >= startAt && k.age < 60 && chance(0.6 * (typeof agKidEdge === "function" ? agKidEdge(k, "job") : 1))) {
      k.job = pick(KID_JOBS[L.edu]); if (k.note === "tələbə" || k.note === "peşə məktəbində") k.note = undefined;
      log(`💼 ${kidWho(k)} ${k.name} işə düzəldi: ${k.job.toLowerCase()}.`);
    }
    if (k.job && !L.moved && k.age >= 20 && k.age <= 35 && chance(0.03)) { L.moved = pick(KID_CITIES); bondHit(k, { y: -8 }); log(`🧳 ${kidWho(k)} ${k.name} ${L.moved} köçdü.`); }
    if (L.biz && L.biz.res == null && k.age >= 1) {
      L.biz.years = (L.biz.years || 0) + 1;
      if (L.biz.years >= 2) {
        L.biz.res = chance(0.45 + (L.edu === "ali" ? 0.1 : 0)) ? "ok" : "fail";
        if (L.biz.res === "ok") { k.job = "Öz biznesi: " + L.biz.t; bondHit(k, { s: 10, t: 5 }); log(`🏪 ${gen(k.name)} biznesi ayağa qalxdı: ${L.biz.t}.`); }
        else { bondHit(k, { m: 10 }); log(`📉 ${gen(k.name)} biznesi bağlandı. Verdiyin pul batdı.`); }
      }
    }
    if (k.job && !k.job.startsWith("Öz biznesi") && k.age >= 25 && k.age < 60 && chance(0.02)) { const was = k.job; k.job = null; log(`📭 ${kidWho(k)} ${k.name} işini itirdi (${was.toLowerCase()}).`); }
  }
}
// help the parent can give a grown child (shown on the child's card)
const KID_HELP = {
  tuition: { icon: "🎓", t: "Universitet haqqını öz üzərimə götürürəm", cost: 9000, ok: k => k.age >= 15 && k.age <= 17 && !(k.life || {}).paid && !(k.life || {}).edu },
  house: { icon: "🏠", t: "Ev almağa kömək et", cost: 30000, ok: k => k.age >= 22 && !(k.life || {}).house },
  biz: { icon: "🏪", t: "Biznes açmağa pul ver", cost: 15000, ok: k => k.age >= 23 && k.age <= 50 && !(k.life || {}).biz },
  debt: { icon: "🤝", t: "Çətin vaxtında dəstək ol", cost: 2000, ok: k => k.age >= 18 && !k.job && (k.life || {}).edu && k.age >= 23 }
};
priceify(Object.values(KID_HELP), "cost", h => h.icon === "🎓" ? "edu" : h.icon === "🏠" ? "house" : "cpi");
const BIZ_IDEAS = ["kafe", "gözəllik salonu", "onlayn mağaza", "avtoservis", "tikinti firması", "aptek", "kurs mərkəzi"];
function kidHelp(k, id) {
  const H = KID_HELP[id], L = k.life = k.life || {};
  P.money -= H.cost; k.rel = clamp(k.rel + (id === "debt" ? 8 : 15)); bondHit(k, { s: 12, t: 8, m: -10 });
  if (typeof agMem === "function") agMem(k, "helped", 3); // remembered for years (js/agents.js)
  let text;
  if (id === "tuition") { L.paid = true; text = `${k.name} hələ inanmır: “Doğrudan? Onda mən də oxuyacağam!” İndi universitet şansı çox böyükdür.`; }
  if (id === "house") { L.house = true; text = `Açarı ${dat(k.name)} verdin. “Bu, sənin evindir. Amma bayramlarda burada olacağıq.” ${k.name} qucaqlayıb buraxmadı.`; }
  if (id === "biz") { L.biz = { t: pick(BIZ_IDEAS) }; text = `${k.name} ${L.biz.t} açır. “Sənin pulunu batırmayacağam,” dedi. İki ilə bəlli olacaq.`; }
  if (id === "debt") { text = `${k.name} pulu götürəndə gözlərini qaldırmadı. “Tezliklə iş tapacağam.” Sən də bilirsən ki, tapacaq.`; }
  log(`💝 ${KID_HELP[id].t.replace(" (2 000 ₼)", "")}: ${k.name} (${fmtMoney(H.cost)}).`);
  return { text, changes: [["money", -H.cost], ...apply({ happy: 6 })] };
}
// grown children with work and a good bond help an old parent; a child's business sends a share
function kinMoney(inc) {
  if (P.age < 62) return;
  for (const k of P.people.filter(p => p.role === "uşaq" && p.alive && p.job)) {
    const b = bondOf(k); if (k.rel < 45 || b.s < 50) continue;
    const add = (k.job.startsWith("Öz biznesi") ? 3600 : 1200) * (b.s >= 75 ? 1.5 : 1);
    inc["Övladların köməyi"] = Math.round((inc["Övladların köməyi"] || 0) + add);
  }
}

// ---------- the family tree ----------
function familyTree() {
  const alive = p => p.alive, by = id => P.people.find(x => x.id === id);
  const escK = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
  const node = (p, me) => `<div class="tn ${me ? "me" : ""} ${p && !p.alive ? "dead" : ""}"><b>${escK(me ? P.name : p.name)}</b><small>${me ? `${P.age} yaş · sən` : `${escK(p.role)} · ${p.alive ? p.age + " yaş" : "🕯️"}`}</small></div>`;
  const row = (title, list) => list.length ? `<div class="tg"><div class="tl">${title}</div><div class="tr">${list.join("")}</div></div>` : "";
  const R = r => P.people.filter(p => p.role === r);
  const kids = R("uşaq"), grand = R("nəvə");
  return `<div class="tree">
    ${row("Nənə və babalar", [...R("nənə"), ...R("baba")].map(p => node(p)))}
    ${row("Valideynlər", [...R("ana"), ...R("ata")].map(p => node(p)))}
    ${row("Sən", [node(null, true), ...R("həyat yoldaşı").map(p => node(p)), ...[...R("qardaş"), ...R("bacı")].map(p => node(p))])}
    ${row("Övladlar", kids.map(k => { const sp = k.spouse && by(k.spouse); return `<div class="tc">${node(k)}${sp ? node(sp) : ""}</div>`; }))}
    ${row("Nəvələr", kids.filter(k => grand.some(g => g.parent === k.id)).map(k => `<div class="tc"><div class="tl2">${escK(gen(k.name))} övladları</div>${grand.filter(g => g.parent === k.id).map(g => node(g)).join("")}</div>`))}
  </div>`;
}

// ---------- the years after: a short, limited look at the family once the player is gone ----------
// Only people who exist in the save; no new relatives except grandchildren of married children.
function afterYears() {
  if (P.after) return P.after;
  const out = [], E = estate(), rows = [];
  const sp = P.people.find(p => p.role === "həyat yoldaşı" && p.alive);
  const kids = P.people.filter(p => p.role === "uşaq" && p.alive);
  if (E.total > 0 && E.heirs.length) rows.push({ y: 0, t: `📜 Miras ${E.heirs.length} nəfər arasında bölündü: hər birinə təxminən ${fmtMoney(E.share)}.` });
  else if (E.total < 0) rows.push({ y: 0, t: `📜 Borclar mirasdan çox idi. Ailə əmlakın bir hissəsini satmalı oldu.` });
  const biz = P.assets.find(a => a.type === "biznes" && a.heir), bizKid = biz && P.people.find(p => p.id === biz.heir && p.alive);
  if (bizKid) rows.push({ y: rnd(2, 6), t: chance(0.6) ? `🏢 ${bizKid.name} ailə biznesini böyütdü, ikinci filial açıldı.` : `🏢 ${bizKid.name} ailə biznesini satıb öz yolunu tutdu.` });
  if (sp) { const left = Math.max(1, Math.min(20, Math.round((85 - sp.age) * (0.4 + R() * 0.6)))); rows.push({ y: left, t: `🕯️ ${sp.name} ${sp.age + left} yaşında dünyasını dəyişdi${sp.age + left >= 70 ? ". Yanında dəfn olundu." : "."}` });
    if (sp.age < 50 && chance(0.25)) rows.push({ y: rnd(3, 8), t: `💍 ${sp.name} bir neçə il sonra yenidən ailə qurdu.` }); }
  for (const k of kids) {
    const L = k.life || {};
    if (!k.spouse && k.age >= 18 && k.age < 40 && chance(0.6)) { const y = Math.max(1, rnd(25, 32) - k.age); rows.push({ y, t: `💍 ${k.name} ${k.age + y} yaşında evləndi. Toyda ${P.g === "q" ? "anasının" : "atasının"} yeri boş qaldı.` }); }
    if (k.age < 17) rows.push({ y: 17 - k.age + rnd(1, 5), t: `🎓 ${k.name} böyüdü, ${chance(0.5) ? "universiteti bitirdi" : "peşə öyrəndi"}.` });
    if (k.job && chance(0.5)) rows.push({ y: rnd(3, 12), t: `💼 ${k.name} ${k.job.startsWith("Öz biznesi") ? "biznesini genişləndirdi" : "işində irəli getdi"}.` });
    if (L.house) rows.push({ y: rnd(1, 4), t: `🏠 ${k.name} hələ də sənin kömək etdiyin evdə yaşayır.` });
    if ((k.spouse || k.age >= 18) && k.age < 45 && chance(0.6)) { const y = rnd(2, 10); rows.push({ y, t: `👶 ${gen(k.name)} ${chance(0.5) ? "oğlu" : "qızı"} oldu. Adını ${P.g === "q" ? "nənəsinin" : "babasının"} adı ilə ${P.name} qoydular.` }); }
  }
  if (typeof agAfter === "function") rows.push(...agAfter()); // reputation and debts the children inherit (js/agents.js)
  const fr = P.people.find(p => p.role === "dost" && p.alive && p.rel >= 60); if (fr) rows.push({ y: rnd(1, 10), t: `🤝 ${fr.name} hər il ölüm gününə gəlib məzarı ziyarət edir.` });
  if (P.fame >= 60) rows.push({ y: rnd(5, 15), t: `🏛️ Doğulduğu şəhərdə bir küçəyə ${P.name} ${surname(P.fam, P.g)} adı verildi.` });
  rows.sort((a, b) => a.y - b.y);
  for (const r of rows.filter(r => r.y <= 20)) out.push((r.y ? `${r.y} il sonra: ` : "") + r.t);
  if (!out.length) out.push("Onu xatırlayanlar az idi. Amma bir nəfər hər bayram məzarına gül qoydu.");
  return (P.after = out);
}
