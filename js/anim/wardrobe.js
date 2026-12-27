// ================= Canlı personajlar · 1b. QARDEROB (data-driven outfits + selector) =================
// Every character type gets clothes that fit who they are and where they are: age band, gender, role in the
// player's life (ana, ata, nənə, baba, uşaq, sevgili, həyat yoldaşı, dost, həmkar, müəllim…), job (career ids of
// data/careers.json; NPC job texts like "Həkim", "Aşpaz" are mapped by JOB_ALIAS), context (ev, iş, toy, yas,
// məktəb, idman, xəstəxana/xəstə, həbs, hərbi, bayram, məzun, yuxu), season, era (birth year + age) and class.
//
// OUTFIT FORMAT (ANIM.registerOutfit(id, def) or Wardrobe.add(id, def)):
//   { parts:   { top, sleeve, bottom, skirt, shoe, outer, outerSleeve, head, neckwear, acc:[…], tuck, tights },
//     palette: { top, top2, bottom, outer, shoe, accent, head, neck, skirt, tights }  ← each a colour or an array
//              (picked by the person's seed). Tokens: "$fav" "$fav2" (the person's favourite colours), "$bottom",
//              "$shoe", "$top" (the resolved top colour), "$hair". Missing slots fall back to the identity's colours.
//     tags:    { age:[min,max], g:"k"|"q", role:[…], job:[…], ctx:[…], season:[…], era:[y0,y1], cls:[0|1|2] },
//     need:    ["role"]  (tags that must match; job/ctx/era/cls/season always must when present),
//     when:    (id, D, info) => bool  (optional extra condition), w: weight (default 1) }
//   Any part value may be an array → one is picked per person (variety without new outfits); null = none.
//   Part names: top tee|shirt|polo|blouse|sweater|turtleneck|hoodie|dress|gown|uniform|chef|scrubs|jersey|onesie|pajama|tank|vneck
//     sleeve short|long|rolled|cap|none · bottom trousers|jeans|track|uniform|shorts|null · skirt mini|knee|midi|long|gown|coat|labcoat|apron
//     outer jacket|blazer|coat|labcoat|vest|cardigan|apron|hivis|gradgown · shoe sneaker|shoe|boot|heel|slipper|bootie|sandal
//     head hijab|scarf|kepka|beanie|cap|beret|peaked|hardhat|chef|surgcap|grad|veil|bow|straw · neckwear tie|bow|stetho|scarf|pearls|kerchief
//     acc badge|medals|lanyard|stripes|press|whistle|epaulettes|backpack|delivery   (new names: ANIM.registerPart(slot, name, fn))
// SELECTION: candidates pass the age/gender/hard tags; score = job 10 · context 6 · role 4 · season 2 · era/class 1;
//   the best tier is picked by weight with the person's seed (stable: the same person wears the same thing in the
//   same context). No candidate for the context → everyday clothes. Winter outdoors adds a coat/scarf layer.
"use strict";
const Wardrobe = (() => {
  const OUT = {};
  const STRICT = new Set(["toy", "yas", "hərbi", "məzun", "xəstə", "həbs", "yuxu", "idman"]); // contexts that replace everyday clothes
  const KIND = { formal: { ctx: "bayram" }, army: { ctx: "hərbi" }, grad: { ctx: "məzun" }, mourn: { ctx: "yas" }, sleep: { ctx: "yuxu" }, winter: { season: "qış", outdoor: true }, bride: { id: "bride" }, groom: { id: "groom" }, gown: { ctx: "xəstə" }, patient: { ctx: "xəstə" } };
  const JOB_ALIAS = { "həkim": "hekim", "cərrah": "cerrah", "tibb bacısı": "tibb", "müəllim": "muellim", "proqramçı": "proqramci", "mühəndis": "muhendis", "memar": "muhendis", "polis": "polis", "hərbçi": "herbci",
    "aşpaz": "asci", "fəhlə": "fehle", "kuryer": "kuryer", "ofisiant": "ofisiant", "satıcı": "satici", "mağaza işçisi": "satici", "sürücü": "taksi", "taksi sürücüsü": "taksi", "bank işçisi": "ofis", "mühasib": "ofis",
    "hüquqşünas": "ofis", "dövlət qulluqçusu": "ofis", "operator": "ofis", "ofis işçisi": "ofis", "elektrik": "usta", "santexnik": "usta", "avtomexanik": "usta", "usta": "usta", "bərbər": "berber", "dərzi": "derzi",
    "jurnalist": "jurnalist", "biznesmen": "biznes", "öz biznesi": "biznes", "müğənni": "mugenni", "aktyor": "aktyor", "alim": "alim", "pilot": "pilot", "xilasedici": "xilasedici", "futbolçu": "futbolcu", "fermer": "fermer" };
  function jobOf(p, info = {}) {
    let j = info.job ?? (p && p.job); if (!j) return "";
    if (typeof j === "object") j = j.id || j.t || "";
    j = String(j).toLowerCase(); if (OUT_JOBS.has(j)) return j;
    for (const k in JOB_ALIAS) if (j.startsWith(k)) return JOB_ALIAS[k];
    return j;
  }
  const OUT_JOBS = new Set();
  function classOf(p, info) { if (typeof info.cls === "number") return info.cls; const m = p && (p.money ?? (p.agent && p.agent.money)); if (typeof m === "number") return m > 50000 ? 2 : m < 0 ? 0 : 1; const c = p && p.agent && (p.agent.cls ?? p.agent.class); return typeof c === "number" ? c : 1; }
  function add(id, def) { OUT[id] = { w: 1, ...def, id, tags: def.tags || {}, parts: def.parts || {}, palette: def.palette || {} }; for (const j of OUT[id].tags.job || []) OUT_JOBS.add(j); return OUT[id]; }

  // ---------- base wardrobe ----------
  const P = { // shared palettes
    kid: ["#e05a5a", "#3f8fd2", "#f2b134", "#4caf7a", "#8a5ad6", "#ef7fa8", "#30a7a0"], pastel: ["#f2c6c2", "#bcd6ea", "#f4e2a8", "#cfe3c3", "#e3cdee"],
    jeans: ["#3d5a80", "#2f4560", "#4a6a96", "#28374d"], dark: ["#1f2430", "#2b2f3a", "#2a2a2e", "#1d2538"], navy: ["#1f2a44", "#243150", "#1d2538"], white: ["#f6f3ec", "#f1eee6"],
    earth: ["#8c6a4f", "#6b5a3f", "#5e4b3c", "#7a6a52", "#4f4a3f"], jewel: ["#7c2f3a", "#2f4f6f", "#5b3a6b", "#2e5a4a", "#a8553a", "#1f5f6a"], grey: ["#6b6f75", "#55595e", "#7a7d80"],
    sneak: ["#f4f1ea", "#2a2a2e", "#d84a3a", "#3b6aa8"], leather: ["#2a1f19", "#3b2b20", "#1c1c20", "#5a3b26"], elder: ["#5a4a3a", "#3b4f6a", "#6b3a3a", "#4a5a3a", "#5b4a6a", "#2f2f2f", "#7a6a52"],
    scarf: ["#8a3b3b", "#3b4f8a", "#5a4a2a", "#2f2f2f", "#6b5a7a", "#a87a4a", "#3e6a5a"]
  };
  const BASE = [
    // babies, toddlers, children
    ["baby_onesie", { top: "onesie", sleeve: "long", bottom: "trousers", shoe: "bootie" }, { top: P.pastel, bottom: "$top", shoe: P.white }, { age: [0, 2.4] }],
    ["toddler_play", { top: ["tee", "tee", "sweater"], sleeve: ["short", "long"], bottom: ["shorts", "trousers"], shoe: "sneaker" }, { top: P.kid, bottom: P.jeans.concat(P.pastel), shoe: P.sneak }, { age: [2, 5] }],
    ["kid_tee", { top: "tee", sleeve: "short", bottom: ["shorts", "jeans", "track"], shoe: "sneaker", head: [null, null, null, "cap"] }, { top: P.kid, bottom: P.jeans, shoe: P.sneak, head: P.kid, accent: "#f4f1ea" }, { age: [4, 12], g: "k" }],
    ["kid_hoodie", { top: "hoodie", sleeve: "long", bottom: ["jeans", "track"], shoe: "sneaker" }, { top: P.kid, bottom: P.jeans, shoe: P.sneak }, { age: [4, 12] }],
    ["girl_dress", { top: "dress", sleeve: ["short", "cap"], skirt: "knee", shoe: ["shoe", "sandal"], head: ["bow", null], tights: [null, null, "#f4f1ea"] }, { skirt: P.kid.concat(P.pastel), accent: P.white, shoe: ["#d84a5a", "#f4f1ea", "#3b2b20"], head: ["#f4f1ea", "#e05a6a"] }, { age: [3, 12], g: "q" }, 1.4],
    ["girl_tee_skirt", { top: ["tee", "blouse"], sleeve: "short", skirt: "knee", shoe: "sneaker", head: [null, "bow"] }, { top: P.pastel.concat(P.white), skirt: P.kid, shoe: P.sneak, head: P.kid, accent: P.kid }, { age: [4, 12], g: "q" }],
    ["kid_sweater", { top: "sweater", sleeve: "long", bottom: ["jeans", "trousers"], shoe: "sneaker" }, { top: P.kid, bottom: P.jeans, shoe: P.sneak }, { age: [4, 12], season: ["qış", "payız"] }],
    // school uniform (Azerbaijani schools: dark navy/black, white shirt; ribbons for small girls)
    ["school_boy", { top: "shirt", sleeve: "long", tuck: true, bottom: "trousers", shoe: "shoe", outer: [null, "blazer", "vest"], neckwear: [null, "tie"], acc: ["backpack"] }, { top: P.white, top2: P.white, bottom: P.navy, outer: P.navy, shoe: P.leather, neck: ["#7c2f3a", "#1f2a44"], accent: P.kid }, { age: [6, 17], g: "k", ctx: ["məktəb"] }],
    ["school_girl", { top: "shirt", sleeve: "long", skirt: "knee", shoe: "shoe", outer: ["vest", null, "blazer"], neckwear: ["bow", "tie", null], tights: ["#2b2f3a", null, "#f4f1ea"], acc: ["backpack"], head: ["bow", null] }, { top: P.white, top2: P.white, skirt: P.navy, outer: P.navy, shoe: P.leather, neck: ["#1f2a44", "#7c2f3a"], head: P.white, accent: P.kid }, { age: [6, 17], g: "q", ctx: ["məktəb"] }],
    // teens
    ["teen_hoodie", { top: "hoodie", sleeve: "long", bottom: ["jeans", "track"], shoe: "sneaker" }, { top: ["$fav", "#2b2f3a", "#6b7f3a", "#7c2f3a", "#d9d2c3"], bottom: P.jeans, shoe: P.sneak }, { age: [12, 22] }],
    ["teen_tee", { top: "tee", sleeve: "short", bottom: "jeans", shoe: "sneaker", outer: [null, null, "jacket"] }, { top: ["$fav", "$fav2", "#f6f3ec", "#2a2a2e"], bottom: P.jeans, shoe: P.sneak, outer: ["#2a2a2e", "#5a3b26", "#355070"] }, { age: [12, 24] }],
    ["teen_girl", { top: ["tee", "blouse", "sweater"], sleeve: ["short", "long"], skirt: ["knee", "mini"], shoe: "sneaker", tights: [null, "#2b2f3a"] }, { top: ["$fav", "#f6f3ec", "#e3b5a4", "#c9a46a"], skirt: P.jeans.concat(["#2b2f3a", "#7c2f3a"]), shoe: P.sneak }, { age: [12, 22], g: "q" }],
    // adults — everyday (also the fallback for home/office/school visits)
    ["m_tee_jeans", { top: "tee", sleeve: "short", bottom: "jeans", shoe: "sneaker" }, { top: ["$fav", "$fav2", "#f6f3ec", "#2a2a2e"], bottom: P.jeans, shoe: P.sneak }, { age: [18, 59], g: "k" }],
    ["m_shirt", { top: "shirt", sleeve: ["long", "rolled"], bottom: "trousers", shoe: "shoe", tuck: [false, true] }, { top: ["$fav", "#f6f3ec", "#cfe0ee", "#e9dccb", "#8aa6c4"], bottom: P.earth.concat(P.dark), shoe: P.leather }, { age: [18, 64], g: "k" }, 1.4],
    ["m_polo", { top: "polo", sleeve: "short", bottom: ["trousers", "jeans"], shoe: ["shoe", "sneaker"] }, { top: ["$fav", "$fav2", "#f6f3ec"], bottom: P.earth.concat(P.jeans), shoe: P.leather }, { age: [18, 64], g: "k" }],
    ["m_sweater", { top: ["sweater", "turtleneck"], sleeve: "long", bottom: ["trousers", "jeans"], shoe: ["shoe", "boot"] }, { top: ["$fav", "#5a4a3a", "#2f4f6f", "#6b7f3a", "#7c2f3a"], bottom: P.dark.concat(P.jeans), shoe: P.leather }, { age: [16, 70], g: "k", season: ["qış", "payız"] }],
    ["m_jacket", { top: ["tee", "shirt"], sleeve: "short", outer: "jacket", bottom: "jeans", shoe: ["sneaker", "boot"] }, { top: ["#f6f3ec", "$fav", "#2a2a2e"], outer: ["#2a2a2e", "#5a3b26", "#355070", "#4a5a3a"], bottom: P.jeans, shoe: P.leather.concat(P.sneak) }, { age: [16, 55], g: "k" }],
    ["f_blouse_skirt", { top: "blouse", sleeve: ["long", "short"], skirt: ["midi", "knee"], shoe: ["heel", "shoe"] }, { top: ["$fav", "#f6f3ec", "#e3b5a4", "#cfe0ee"], skirt: P.dark.concat(P.earth, ["$fav2"]), shoe: P.leather, accent: P.white }, { age: [18, 64], g: "q" }, 1.3],
    ["f_tee_jeans", { top: ["tee", "vneck"], sleeve: "short", bottom: "jeans", shoe: "sneaker" }, { top: ["$fav", "$fav2", "#f6f3ec"], bottom: P.jeans, shoe: P.sneak }, { age: [18, 50], g: "q" }],
    ["f_dress", { top: "dress", sleeve: ["short", "cap", "long"], skirt: ["knee", "midi"], shoe: ["heel", "sandal", "shoe"] }, { skirt: ["$fav", "$fav2", "#7c2f3a", "#2f4f6f", "#e3b5a4", "#3f8f8a"], accent: ["#2a2a2e", "#f6f3ec", "#c9a46a"], shoe: P.leather }, { age: [16, 60], g: "q" }, 1.3],
    ["f_cardigan", { top: "blouse", sleeve: "long", outer: "cardigan", skirt: ["long", "midi"], shoe: "shoe" }, { top: P.white.concat(["#e3b5a4"]), outer: ["$fav", "#8c6a4f", "#5b4a7a", "#2f4f6f"], skirt: P.dark.concat(P.earth), shoe: P.leather, accent: P.white }, { age: [30, 70], g: "q" }],
    ["f_sweater", { top: ["sweater", "turtleneck"], sleeve: "long", bottom: ["trousers", "jeans"], shoe: ["boot", "shoe"] }, { top: ["$fav", "#c9a46a", "#7c2f3a", "#d9d2c3"], bottom: P.dark.concat(P.jeans), shoe: P.leather }, { age: [16, 60], g: "q", season: ["qış", "payız"] }],
    ["f_jacket", { top: ["tee", "blouse"], sleeve: "long", outer: "jacket", bottom: "jeans", shoe: ["boot", "sneaker"] }, { top: P.white.concat(["$fav"]), outer: ["#2a2a2e", "#8c6a4f", "#7c2f3a", "#d9c7a6"], bottom: P.jeans, shoe: P.leather }, { age: [16, 50], g: "q" }],
    // dressing up for someone (sevgili / həyat yoldaşı)
    ["m_date", { top: "shirt", sleeve: "long", outer: [null, "blazer"], bottom: ["trousers", "jeans"], shoe: "shoe" }, { top: ["#f6f3ec", "#cfe0ee", "$fav"], top2: P.white, outer: ["#2b2f3a", "#3d4a5a", "#5a4a3a"], bottom: P.dark.concat(P.jeans), shoe: P.leather }, { age: [16, 50], g: "k", role: ["sevgili", "həyat yoldaşı"], need: ["role"] }, 1.2],
    ["f_date", { top: "dress", sleeve: ["cap", "short"], skirt: ["knee", "midi"], shoe: "heel", neckwear: [null, "pearls"] }, { skirt: ["#7c2f3a", "#b0485a", "#2f4f6f", "#f6f3ec", "$fav"], accent: ["#2a2a2e", "#c9a46a"], shoe: P.leather }, { age: [16, 50], g: "q", role: ["sevgili", "həyat yoldaşı"], need: ["role"] }, 1.2],
    // parents at home: practical clothes
    ["home_m", { top: ["tee", "sweater"], sleeve: ["short", "long"], bottom: "track", shoe: "slipper" }, { top: ["$fav", "#6b6f75", "#2f4f6f"], bottom: ["#2a2a2e", "#3d4a5a"], shoe: ["#3b2b20", "#2a2a2e"], accent: "#f4f1ea" }, { age: [18, 99], g: "k", ctx: ["ev"] }],
    ["home_f", { top: ["blouse", "tee", "dress"], sleeve: ["short", "long"], skirt: ["long", "midi"], shoe: "slipper" }, { top: ["$fav", "#e3b5a4", "#cfe0ee"], skirt: ["$fav2", "#5a4a3a", "#3b4f6a"], shoe: ["#7c2f3a", "#3b2b20"], accent: P.white }, { age: [18, 99], g: "q", ctx: ["ev"] }],
    // elders (nənə / baba): headscarf, kepka, vest, cardigan, long skirt
    ["baba_vest", { top: "shirt", sleeve: "long", outer: "vest", bottom: "trousers", shoe: "shoe", head: ["kepka", "kepka", null] }, { top: ["#e9dccb", "#cfd6dc", "#f6f3ec", "#c9b8a0"], outer: P.elder, bottom: P.elder, shoe: P.leather, head: ["#4a4038", "#3a3a3e", "#5a4a3a"] }, { age: [58, 110], g: "k", role: ["baba", "ata"] }, 1.5],
    ["baba_cardigan", { top: ["shirt", "turtleneck"], sleeve: "long", outer: "cardigan", bottom: "trousers", shoe: "shoe" }, { top: P.white.concat(["#cfd6dc"]), outer: P.elder, bottom: P.elder, shoe: P.leather }, { age: [58, 110], g: "k" }],
    ["baba_oldsuit", { top: "shirt", sleeve: "long", outer: "blazer", bottom: "trousers", shoe: "shoe", head: ["kepka", null] }, { top: P.white, top2: P.white, outer: ["#4a4038", "#3d4a5a", "#5a5048"], bottom: ["#4a4038", "#3d4a5a"], shoe: P.leather, head: ["#3a3a3e", "#4a4038"] }, { age: [60, 110], g: "k" }],
    ["nene_scarf", { top: "blouse", sleeve: "long", outer: [null, "cardigan", "vest"], skirt: "long", shoe: "shoe", head: "scarf", tights: "#6b5a4a" }, { top: ["#e9dccb", "#cfd6dc", "#d9c7b8", "#b8a8c8"], outer: P.elder, skirt: P.elder, head: P.scarf, shoe: P.leather, accent: P.elder }, { age: [55, 110], g: "q", role: ["nənə", "ana"] }, 1.6, (id) => id.scarfOld],
    ["nene_dress", { top: "dress", sleeve: "long", outer: [null, "cardigan"], skirt: "long", shoe: "shoe", neckwear: [null, "pearls"] }, { skirt: P.elder, outer: ["#8c6a4f", "#3b4f6a", "#5b4a6a"], shoe: P.leather, accent: P.elder }, { age: [58, 110], g: "q" }],
    // work — generic and per career (job ids from data/careers.json)
    ["work_m", { top: "shirt", sleeve: "long", tuck: true, bottom: "trousers", shoe: "shoe", neckwear: [null, "tie"] }, { top: ["#f6f3ec", "#cfe0ee", "#e9dccb"], bottom: P.dark.concat(P.grey), shoe: P.leather, neck: P.jewel }, { age: [18, 70], g: "k", ctx: ["iş"] }],
    ["work_f", { top: "blouse", sleeve: "long", skirt: ["knee", "midi"], bottom: null, shoe: ["heel", "shoe"], outer: [null, "blazer"] }, { top: P.white.concat(["#cfe0ee", "#e3b5a4"]), top2: P.white, skirt: P.dark.concat(P.grey), outer: P.dark.concat(["#7c2f3a"]), shoe: P.leather, accent: P.white }, { age: [18, 70], g: "q", ctx: ["iş"] }],
    ["office_m", { top: "shirt", sleeve: "long", outer: "blazer", bottom: "trousers", shoe: "shoe", neckwear: "tie", acc: [[], ["lanyard"]] }, { top: P.white.concat(["#cfe0ee"]), top2: P.white, outer: P.dark.concat(P.grey, P.navy), bottom: "$outer", shoe: P.leather, neck: P.jewel, accent: P.jewel }, { age: [20, 70], g: "k", ctx: ["iş"], job: ["ofis", "biznes", "siyasetci", "prezident"] }],
    ["office_f", { top: "blouse", sleeve: "long", outer: "blazer", skirt: ["knee", "midi"], shoe: "heel", neckwear: [null, "pearls"] }, { top: P.white.concat(["#e3b5a4"]), top2: P.white, outer: P.dark.concat(P.grey, ["#7c2f3a"]), skirt: "$outer", shoe: P.leather, accent: P.white }, { age: [20, 70], g: "q", ctx: ["iş"], job: ["ofis", "biznes", "siyasetci", "prezident"] }],
    ["programmer", { top: ["hoodie", "tee"], sleeve: ["long", "short"], bottom: "jeans", shoe: "sneaker", acc: ["lanyard"] }, { top: ["#2a2a2e", "$fav", "#3d4a5a"], bottom: P.jeans, shoe: P.sneak, accent: ["#3b6aa8", "#d84a3a"] }, { age: [18, 60], ctx: ["iş"], job: ["proqramci"] }],
    ["teacher_m", { top: "shirt", sleeve: "long", outer: ["vest", "blazer", "cardigan"], bottom: "trousers", shoe: "shoe", neckwear: [null, "tie"] }, { top: P.white.concat(["#cfe0ee"]), top2: P.white, outer: P.earth.concat(["#3d4a5a"]), bottom: P.earth.concat(P.dark), shoe: P.leather, neck: P.jewel }, { age: [22, 70], g: "k", ctx: ["iş", "məktəb"], job: ["muellim"] }],
    ["teacher_f", { top: "blouse", sleeve: "long", outer: [null, "cardigan", "blazer"], skirt: ["midi", "long"], shoe: "shoe" }, { top: P.white.concat(["#e3b5a4"]), top2: P.white, outer: ["#8c6a4f", "#5b4a7a", "#2f4f6f"], skirt: P.dark.concat(P.earth), shoe: P.leather, accent: P.white }, { age: [22, 70], g: "q", ctx: ["iş", "məktəb"], job: ["muellim"] }],
    ["coach", { top: "tee", sleeve: "short", outer: "jacket", bottom: "track", shoe: "sneaker", acc: ["whistle", "stripes"] }, { top: P.white, outer: ["#1f5f6a", "#1f2a44", "#7c2f3a"], bottom: "$outer", shoe: P.sneak, accent: "#f4f1ea" }, { age: [20, 70], ctx: ["iş", "idman", "məktəb"], job: ["bedenterbiye", "mesqci"] }],
    ["doctor", { top: ["shirt", "blouse"], sleeve: "long", outer: "labcoat", skirt: "labcoat", bottom: "trousers", shoe: "shoe", neckwear: "stetho" }, { top: ["#cfe0ee", "#f6f3ec", "#e9dccb"], outer: "#f7f7f4", bottom: P.dark.concat(P.grey), shoe: P.leather }, { age: [22, 75], ctx: ["iş", "xəstəxana"], job: ["hekim", "alim"] }],
    ["surgeon", { top: "scrubs", sleeve: "short", bottom: "trousers", shoe: "sneaker", head: "surgcap" }, { top: ["#3f8f8a", "#4a7fa8"], bottom: "$top", head: "$top", shoe: P.white }, { age: [22, 75], ctx: ["iş", "xəstəxana"], job: ["cerrah"] }],
    ["nurse", { top: "scrubs", sleeve: "short", bottom: "trousers", shoe: "sneaker" }, { top: ["#8ab8d8", "#f4f1ea", "#9ccfc0"], bottom: "$top", shoe: P.white }, { age: [18, 70], ctx: ["iş", "xəstəxana"], job: ["tibb"] }],
    ["police", { top: "uniform", sleeve: ["long", "short"], tuck: true, bottom: "uniform", shoe: "boot", head: "peaked", acc: ["badge", "epaulettes"] }, { top: ["#8fb0d0", "#5b7fa6"], bottom: "#1f2a44", head: "#1f2a44", shoe: "#141416", accent: "#e8c35a" }, { age: [20, 65], ctx: ["iş"], job: ["polis"] }],
    ["military", { top: "uniform", sleeve: "long", tuck: true, bottom: "uniform", shoe: "boot", head: ["beret", "peaked"], acc: ["epaulettes"] }, { top: ["#56603b", "#5f6b44"], bottom: "$top", head: ["#3d4a2a", "#56603b"], shoe: "#1f1b16", accent: "#3d4a2a" }, { age: [17, 70], ctx: ["iş", "hərbi"], job: ["herbci", "herbi_pilot"] }],
    ["army", { top: "uniform", sleeve: "long", tuck: true, bottom: "uniform", shoe: "boot", head: ["beret", "peaked", null], acc: ["epaulettes"] }, { top: ["#56603b", "#5f6b44"], bottom: "$top", head: ["#3d4a2a", "#56603b"], shoe: "#1f1b16", accent: "#3d4a2a" }, { age: [17, 70], ctx: ["hərbi"] }],
    ["pilot", { top: "uniform", sleeve: "short", tuck: true, bottom: "trousers", shoe: "shoe", head: "peaked", neckwear: "tie", acc: ["epaulettes"] }, { top: "#f6f3ec", bottom: "#1f2a44", head: "#1f2a44", neck: "#1f2a44", shoe: "#141416", accent: "#e8c35a" }, { age: [22, 65], ctx: ["iş"], job: ["pilot"] }],
    ["rescue", { top: "uniform", sleeve: "long", tuck: true, bottom: "uniform", shoe: "boot", head: "hardhat", outer: "hivis" }, { top: "#d8662a", bottom: "#2a2a2e", outer: "#e8832a", head: "#f2c230", shoe: "#1f1b16", accent: "#d8dde0" }, { age: [18, 65], ctx: ["iş"], job: ["xilasedici"] }],
    ["worker", { top: ["tee", "shirt"], sleeve: ["short", "rolled"], outer: "hivis", bottom: ["jeans", "trousers"], shoe: "boot", head: ["hardhat", null, "cap"] }, { top: ["#6b6f75", "#4a5a3a", "$fav"], outer: ["#e8d23a", "#e8832a"], bottom: ["#3d4a5a", "#4a4038"].concat(P.jeans), head: ["#f2c230", "#f4f1ea", "#e8832a"], shoe: ["#5a3b26", "#3b2b20"] }, { age: [16, 70], ctx: ["iş"], job: ["usta", "fehle", "muhendis"] }],
    ["courier", { top: ["tee", "polo"], sleeve: "short", outer: "jacket", outerSleeve: "long", bottom: ["jeans", "track"], shoe: "sneaker", head: ["cap", null], acc: ["delivery"] }, { top: ["#2a2a2e", "$fav"], outer: ["#2fa84f", "#3aa0d8", "#e8832a", "#f2c230"], bottom: P.jeans.concat(["#2a2a2e"]), head: "$outer", shoe: P.sneak, accent: "$outer" }, { age: [16, 60], ctx: ["iş"], job: ["kuryer"] }],
    ["waiter", { top: "shirt", sleeve: "long", tuck: true, outer: "vest", bottom: "trousers", shoe: "shoe", neckwear: "bow" }, { top: "#f6f3ec", outer: "#1f1f22", bottom: "#1f1f22", neck: "#1f1f22", shoe: "#141416" }, { age: [16, 60], ctx: ["iş"], job: ["ofisiant"] }],
    ["seller", { top: ["tee", "polo", "shirt"], sleeve: ["short", "rolled"], outer: "apron", skirt: "apron", bottom: "trousers", shoe: "shoe" }, { top: ["$fav", "#f6f3ec"], accent: ["#3d6b4f", "#7c2f3a", "#2f4f6f", "#c4583f"], bottom: P.dark, shoe: P.leather }, { age: [16, 80], ctx: ["iş"], job: ["satici"] }],
    ["taxi", { top: ["polo", "shirt"], sleeve: ["short", "long"], outer: [null, "jacket"], bottom: "trousers", shoe: "shoe", head: [null, "kepka"] }, { top: ["$fav", "#cfe0ee"], outer: ["#2a2a2e", "#5a3b26"], bottom: P.dark, head: "#3a3a3e", shoe: P.leather }, { age: [18, 75], ctx: ["iş"], job: ["taksi"] }],
    ["chef", { top: "chef", sleeve: "long", bottom: "trousers", shoe: "shoe", head: "chef", outer: "apron", skirt: "apron" }, { top: "#f7f7f4", bottom: ["#3a3a3e", "#55595e"], head: "#f7f7f4", accent: ["#2a2a2e", "#7c2f3a"], shoe: "#141416" }, { age: [16, 75], ctx: ["iş"], job: ["asci"] }],
    ["athlete", { top: "jersey", sleeve: "short", bottom: "shorts", shoe: "sneaker" }, { top: ["#d84a3a", "#1f5fa8", "#f2c230", "#2fa84f", "#f6f3ec"], bottom: ["#f6f3ec", "#1f2a44", "#2a2a2e"], accent: ["#f6f3ec", "#1f2a44"], shoe: P.sneak }, { age: [8, 45], ctx: ["iş", "idman"], job: ["futbolcu", "idmanci"] }],
    ["artist", { top: ["tee", "turtleneck"], sleeve: "long", outer: ["blazer", "jacket"], bottom: "jeans", shoe: "boot" }, { top: ["#2a2a2e", "#f6f3ec"], top2: "#2a2a2e", outer: ["#5b3a6b", "#7c2f3a", "#2a2a2e", "#c9a46a"], bottom: P.jeans.concat(["#2a2a2e"]), shoe: P.leather }, { age: [16, 75], g: "k", ctx: ["iş"], job: ["mugenni", "aktyor"] }],
    ["artist_f", { top: "dress", sleeve: ["cap", "long"], skirt: ["midi", "long"], shoe: "heel", neckwear: "pearls" }, { skirt: ["#5b3a6b", "#7c2f3a", "#1f5f6a", "#c9a46a"], accent: "#e8c35a", shoe: P.leather }, { age: [16, 75], g: "q", ctx: ["iş"], job: ["mugenni", "aktyor"] }],
    ["explorer", { top: "shirt", sleeve: "rolled", bottom: "trousers", shoe: "boot", head: "straw", acc: ["backpack"] }, { top: ["#c9b07a", "#a89060"], bottom: ["#7a6a4a", "#5e5a3c"], head: "#d9c08a", shoe: "#5a3b26", accent: "#5e5a3c" }, { age: [18, 75], ctx: ["iş"], job: ["tedqiqatci", "fermer"] }],
    ["detective", { top: "shirt", sleeve: "long", outer: "coat", skirt: "coat", bottom: "trousers", shoe: "shoe", neckwear: "tie" }, { top: "#f6f3ec", outer: ["#b59a6a", "#8a7a5a", "#3a3a3e"], bottom: P.dark, neck: P.jewel, shoe: P.leather }, { age: [22, 75], ctx: ["iş"], job: ["dedektiv"] }],
    ["journalist", { top: "shirt", sleeve: "rolled", outer: "vest", bottom: ["jeans", "trousers"], shoe: "shoe", acc: ["press"] }, { top: P.white.concat(["#cfe0ee"]), outer: ["#4a5a3a", "#5a4a3a"], bottom: P.jeans, shoe: P.leather }, { age: [20, 70], ctx: ["iş"], job: ["jurnalist"] }],
    ["barber_tailor", { top: "shirt", sleeve: "rolled", outer: "apron", skirt: "apron", bottom: "trousers", shoe: "shoe" }, { top: P.white, accent: ["#2a2a2e", "#5a3b26"], bottom: P.dark, shoe: P.leather }, { age: [18, 80], ctx: ["iş"], job: ["berber", "derzi"] }],
    // contexts: wedding, mourning, holiday, hospital, prison, army, graduation, sport, sleep
    ["toy_m", { top: "shirt", sleeve: "long", outer: "blazer", bottom: "trousers", shoe: "shoe", neckwear: ["tie", "tie", "bow"] }, { top: P.white, top2: P.white, outer: ["#24272f", "#2f3a4f", "#3a2f2f", "#4a4a52"], bottom: "$outer", neck: P.jewel, shoe: "#141414" }, { age: [13, 110], g: "k", ctx: ["toy"] }],
    ["toy_f", { top: "dress", sleeve: ["cap", "long", "none"], skirt: ["long", "midi"], shoe: "heel", neckwear: ["pearls", null] }, { skirt: P.jewel.concat(["#c9a46a", "#b0485a"]), accent: ["#e8c35a", "#f6f3ec"], shoe: P.leather }, { age: [13, 110], g: "q", ctx: ["toy", "bayram"] }, 1.2],
    ["toy_elder_f", { top: "dress", sleeve: "long", skirt: "long", shoe: "shoe", head: "scarf", neckwear: "pearls" }, { skirt: ["#5b3a6b", "#2f4f6f", "#7c2f3a"], head: ["#e8c35a", "#f6f3ec", "#c9a46a"], accent: "#e8c35a", shoe: P.leather }, { age: [55, 110], g: "q", ctx: ["toy", "bayram"] }, 1.4, id => id.scarfOld],
    ["toy_kid_m", { top: "shirt", sleeve: "long", tuck: true, outer: [null, "vest"], bottom: "trousers", shoe: "shoe", neckwear: "bow" }, { top: P.white, outer: P.navy, bottom: P.navy.concat(P.dark), neck: ["#7c2f3a", "#1f2a44"], shoe: P.leather }, { age: [3, 12], g: "k", ctx: ["toy", "bayram"] }],
    ["toy_kid_f", { top: "dress", sleeve: ["cap", "short"], skirt: "knee", shoe: "shoe", head: "bow", tights: "#f4f1ea" }, { skirt: ["#f2c6c2", "#e3cdee", "#f6f3ec", "#bcd6ea"], head: ["#f6f3ec", "#e05a6a"], accent: P.white, shoe: ["#f4f1ea", "#d84a5a"] }, { age: [3, 12], g: "q", ctx: ["toy", "bayram"] }],
    ["bride", { top: "dress", sleeve: ["long", "cap"], skirt: "gown", shoe: "heel", head: "veil", neckwear: "pearls" }, { skirt: "#fbf7f0", accent: "#e9dccb", shoe: "#f3ede4" }, { age: [16, 110], g: "q", ctx: ["gəlin"] }],
    ["groom", { top: "shirt", sleeve: "long", outer: "blazer", bottom: "trousers", shoe: "shoe", neckwear: "tie" }, { top: "#ffffff", top2: "#ffffff", outer: "#1b1d24", bottom: "#1b1d24", neck: "#8b1e2b", shoe: "#0e0e0e" }, { age: [16, 110], g: "k", ctx: ["bəy"] }],
    ["bayram_m", { top: "shirt", sleeve: "long", outer: [null, "blazer", "vest"], bottom: "trousers", shoe: "shoe" }, { top: ["#f6f3ec", "#cfe0ee", "$fav"], top2: P.white, outer: P.dark.concat(P.earth), bottom: P.dark, shoe: P.leather }, { age: [13, 110], g: "k", ctx: ["bayram"] }],
    ["yas_m", { top: "shirt", sleeve: "long", outer: "blazer", bottom: "trousers", shoe: "shoe" }, { top: ["#1f1f22", "#2b2b2e"], top2: "#2b2b2e", outer: "#1f1f22", bottom: "#1f1f22", shoe: "#111" }, { age: [13, 110], g: "k", ctx: ["yas"] }],
    ["yas_f", { top: "dress", sleeve: "long", skirt: "long", shoe: "shoe", head: "scarf" }, { skirt: "#22201f", head: "#1a1817", accent: "#3a3634", shoe: "#141414" }, { age: [25, 110], g: "q", ctx: ["yas"] }],
    ["yas_young", { top: ["sweater", "shirt", "blouse"], sleeve: "long", bottom: "trousers", shoe: "shoe" }, { top: ["#2a2a2e", "#1f1f22"], bottom: "#1f1f22", shoe: "#141414", accent: "#2a2a2e" }, { age: [3, 25], ctx: ["yas"] }],
    ["patient", { top: "gown", sleeve: "short", skirt: "knee", shoe: "slipper" }, { skirt: ["#a8c8e0", "#b8d8d0"], accent: "#5a88a8", shoe: "#f4f1ea" }, { age: [0, 110], ctx: ["xəstə"] }],
    ["prisoner", { top: "uniform", sleeve: "long", bottom: "uniform", shoe: "shoe" }, { top: ["#4a4a48", "#5a5a56"], bottom: "$top", shoe: "#2a2a2a", accent: "#6a6a64" }, { age: [14, 110], ctx: ["həbs"] }],
    ["grad", { top: "dress", sleeve: "long", outer: "gradgown", skirt: "long", shoe: "shoe", head: "grad" }, { top: "#1d2240", outer: "#1d2240", skirt: "#1d2240", head: "#1d2240", accent: "#c9a46a", shoe: P.leather }, { age: [14, 80], ctx: ["məzun"] }],
    ["sport", { top: ["tee", "tank"], sleeve: ["short", "none"], outer: [null, "jacket"], bottom: ["track", "shorts"], shoe: "sneaker", acc: [["stripes"], []] }, { top: ["$fav", "#f6f3ec", "#2a2a2e"], outer: ["#1f5f6a", "#1f2a44", "#7c2f3a", "#2a2a2e"], bottom: ["#1f2a44", "#2a2a2e"], accent: "#f4f1ea", shoe: P.sneak }, { age: [6, 80], ctx: ["idman"] }],
    ["pajama", { top: "pajama", sleeve: "long", bottom: "trousers", shoe: "slipper" }, { top: ["#b7c7d9", "#e3cdee", "#cfe3c3", "#f2c6c2"], bottom: "$top", shoe: ["#7c2f3a", "#3b4f6a"] }, { age: [2, 110], ctx: ["yuxu"] }],
    // era & class flavours (flashbacks, rich/poor)
    ["retro_m", { top: "shirt", sleeve: "long", bottom: "trousers", shoe: "shoe", outer: [null, "vest"] }, { top: ["#c9a46a", "#a8553a", "#e9dccb", "#8aa6c4"], outer: ["#6b4a33", "#5e4b3c"], bottom: ["#6b4a33", "#5e4b3c", "#4a4038"], shoe: P.leather }, { age: [16, 60], g: "k", era: [1950, 1989] }, 1.5],
    ["retro_f", { top: "dress", sleeve: ["short", "cap"], skirt: "midi", shoe: "shoe", head: [null, "scarf"] }, { skirt: ["#a8553a", "#3d6b4f", "#c9a46a", "#5b4a7a"], accent: "#f6f3ec", head: P.scarf, shoe: P.leather }, { age: [16, 60], g: "q", era: [1950, 1989] }, 1.5],
    ["rich_m", { top: "turtleneck", sleeve: "long", outer: ["blazer", "coat"], skirt: [null], bottom: "trousers", shoe: "shoe" }, { top: ["#2a2a2e", "#e9dccb"], top2: "#2a2a2e", outer: ["#3a3a3e", "#5a4a3a", "#1f2a44"], bottom: P.dark, shoe: "#141414" }, { age: [25, 80], g: "k", cls: [2] }],
    ["rich_f", { top: "dress", sleeve: "long", outer: [null, "coat"], skirt: "midi", shoe: "heel", neckwear: "pearls" }, { skirt: ["#2a2a2e", "#7c2f3a", "#e9dccb"], outer: ["#c9b08a", "#3a3a3e"], accent: "#c9a46a", shoe: "#141414" }, { age: [25, 80], g: "q", cls: [2] }],
    ["worn_m", { top: ["tee", "sweater"], sleeve: ["short", "long"], outer: [null, "jacket"], bottom: "trousers", shoe: "shoe" }, { top: ["#6b6f75", "#7a6a52", "#5a4a3a"], outer: ["#4a4038", "#55595e"], bottom: ["#4a4038", "#55595e"], shoe: "#3b2b20" }, { age: [18, 90], g: "k", cls: [0] }]
  ];
  for (const [id, parts, palette, tags, w, when] of BASE) add(id, { parts, palette, tags, w: w || 1, when, need: tags.need });

  // ---------- selector ----------
  const pickA = (v, r) => Array.isArray(v) ? v[Math.floor(r() * v.length) % v.length] : v;
  function score(def, q) {
    const t = def.tags; let s = 1;
    if (t.age && (q.age < t.age[0] || q.age > t.age[1])) return -1;
    if (t.g && t.g !== q.g) return -1;
    if (t.ctx) { if (q.ctx && t.ctx.includes(q.ctx)) s += 6; else return -1; } else if (q.ctx && STRICT.has(q.ctx)) return -1;
    if (t.job) { if (t.job.includes(q.job)) s += q.job ? 10 : 0; else return -1; }
    if (t.role) { if (t.role.includes(q.role)) s += 4; else if ((def.need || []).includes("role")) return -1; }
    if (t.season) { if (t.season.includes(q.season)) s += 2; else return -1; }
    if (t.era) { if (q.year >= t.era[0] && q.year <= t.era[1]) s += 1; else return -1; }
    if (t.cls) { if (t.cls.includes(q.cls)) s += 1.5; else return -1; }
    if (def.when && !def.when(q.id, q.D, q)) return -1;
    return s;
  }
  // info: {kind, context, season, year, role, job, cls, outdoor, person, outfit}
  function select(id, D, info = {}) {
    const p = info.person || {}, K = KIND[info.kind] || {}, forced = OUT[info.kind] || OUT[K.id] || OUT[info.outfitId];
    const year = info.year || (p.birth ? p.birth + D.age : 2025);
    let cx = info.kind === "formal" && info.context && STRICT.has(info.context) ? info.context : K.ctx || info.context || null;
    if (cx === "xəstəxana" && /^(lie|sleep|baby)$/.test(info.state || "") || info.patient) cx = "xəstə";
    const q = { id, D, age: D.age, g: id.g, ctx: cx, job: jobOf(p, info), role: info.role || p.role || "", season: K.season || info.season || "", year, cls: classOf(p, info), outdoor: K.outdoor ?? info.outdoor };
    let def = forced && score({ ...forced, tags: { ...forced.tags, ctx: null, job: null, role: null } }, { ...q, ctx: null }) > 0 ? forced : null;
    if (!def) {
      const run = qq => { const c = []; for (const k in OUT) { const s = score(OUT[k], qq); if (s > 0) c.push([s, OUT[k]]); } return c; };
      let c = run(q); if (!c.length && q.ctx) c = run({ ...q, ctx: null }); if (!c.length) c = run({ ...q, ctx: null, season: "", job: "" });
      if (!c.length) c = [[1, OUT.m_tee_jeans]];
      const top = Math.max(...c.map(x => x[0])), pool = c.filter(x => x[0] >= top - 1.5).sort((a, b) => a[1].id < b[1].id ? -1 : 1);
      const r = Rig.rng(id.seed ^ Rig.hash("w" + (q.ctx || "") + q.job + q.season)); let tw = 0; for (const x of pool) tw += x[1].w; let u = r() * tw;
      def = pool[pool.length - 1][1]; for (const x of pool) { u -= x[1].w; if (u <= 0) { def = x[1]; break; } }
    }
    const r = Rig.rng(id.seed ^ Rig.hash("o" + def.id)), pr = def.parts, O = { id: def.id, seed: id.seed, c: {} };
    for (const k of ["top", "sleeve", "bottom", "skirt", "shoe", "outer", "outerSleeve", "head", "neckwear", "acc", "tuck", "tights", "belt"]) { const v = pr[k]; O[k] = k === "acc" ? (Array.isArray(v) && Array.isArray(v[0]) ? pickA(v, r) : v || []) : pickA(v, r) ?? null; }
    if (O.top === "dress" || O.top === "gown") { O.bottom = null; O.skirt = O.skirt || "knee"; }
    if (O.skirt && O.skirt !== "coat" && O.skirt !== "labcoat" && O.skirt !== "apron") O.bottom = null;
    if (O.skirt && O.bottom === null && O.top !== "dress" && O.top !== "gown" && !O.outer && O.top !== "sweater" && O.top !== "hoodie") O.tuck = true;
    const pal = def.palette, base = { top: id.top, top2: id.top2, bottom: id.bottom, outer: id.top2, shoe: id.shoe, accent: id.top2, head: id.top2, neck: id.top2, skirt: id.top, tights: null };
    const tok = v => v === "$fav" ? id.top : v === "$fav2" ? id.top2 : v === "$bottom" ? id.bottom : v === "$shoe" ? id.shoe : v === "$hair" ? id.hair : v === "$top" ? O.c.top : v === "$outer" ? O.c.outer : v;
    for (const k of ["top", "top2", "outer", "skirt", "bottom", "shoe", "accent", "head", "neck"]) O.c[k] = tok(pal[k] !== undefined ? pickA(pal[k], r) : base[k]) || base[k];
    if (pal.skirt === undefined && (O.top === "dress" || O.top === "gown")) O.c.skirt = O.c.top;
    if (O.top === "dress" || O.top === "gown") O.c.top = O.c.skirt;
    if (q.cls === 0) for (const k in O.c) O.c[k] = Rig.mix(O.c[k], "#8a8478", .22);
    // winter outdoors: a coat, a scarf, a beanie for kids
    if (q.season === "qış" && q.outdoor && D.age >= 3 && !O.outer && !STRICT.has(q.ctx || "")) {
      O.outer = "coat"; O.c.outer = ["#5a3a2a", "#2d3440", "#6b2d2d", "#3d4a3a", "#4a4a52", "#8a7a5a"][id.seed % 6]; if (!O.skirt) O.skirt = "coat"; if (!O.neckwear) { O.neckwear = "scarf"; O.c.neck = ["#b0485a", "#c9a46a", "#3f8f8a", "#e3b5a4"][id.seed % 4]; }
      if (!O.head && D.age < 14) { O.head = "beanie"; O.c.head = O.c.neck; }
    }
    // the hijab-style scarf for women in mourning/prayer comes from the outfit; elders keep their identity scarf habit
    if (!O.head && id.scarfOld && D.age >= 65 && id.g === "q" && q.ctx !== "yuxu") { O.head = "scarf"; O.c.head = ["#8a3b3b", "#3b4f8a", "#5a4a2a", "#2f2f2f"][id.seed % 4]; }
    if (O.tights === "$skin") O.tights = null;
    return O;
  }
  return { add, select, OUT, jobOf, classOf, JOB_ALIAS, STRICT, KIND };
})();
if (typeof globalThis !== "undefined") globalThis.Wardrobe = Wardrobe;
