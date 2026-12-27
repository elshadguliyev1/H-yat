// ---------- the illustration pack (img/paket.jpg): characters, ages, emotions, jobs, places, scenes ----------
// One image, shown piece by piece (CSS sprite). Boxes are [x0, y0, x1, y1] in the 1280×853 original.
"use strict";
const SPR_W = 1280, SPR_H = 853, SPR_SRC = "img/paket.jpg";
const SPR = {
  p_k: [22,150,134,262], p_q: [172,150,284,262], age_1: [329,196,399,266], age_2: [406,176,480,250], age_3: [493,160,571,238],
  age_4: [581,156,661,236], age_5: [672,156,752,236], age_6: [760,162,840,242], ata: [22,378,88,444], ana: [110,378,176,444],
  baci: [181,398,239,456], qardas: [244,378,310,444], nene: [312,378,378,444], baba: [377,378,443,444], yoldas: [445,378,511,444],
  ovlad_k: [519,398,577,456], ovlad_q: [581,398,639,456], neve_k: [643,398,701,456], neve_q: [706,398,764,456],
  dost: [794,376,866,448], reqib: [869,376,941,448], mentor: [949,376,1021,448], sevgi: [1036,376,1108,448],
  qonsu: [1109,376,1181,448], dusmen: [1192,376,1264,448], j_hekim: [25,543,89,607], j_muellim: [97,527,169,599],
  j_herbci: [176,527,248,599], j_polis: [253,527,325,599], j_pilot: [330,527,402,599], j_muhendis: [409,527,481,599],
  j_alim: [489,527,561,599], j_it: [574,527,646,599], j_aspaz: [662,527,734,599], j_sahibkar: [744,527,816,599],
  j_idman: [826,527,898,599], j_ressam: [906,527,978,599], j_jurnalist: [989,527,1061,599], j_huquq: [1072,527,1144,599],
  j_prezident: [1169,530,1241,602], emo_sevinc: [879,147,945,213], emo_keder: [962,147,1028,213], emo_qezeb: [1045,147,1111,213],
  emo_teeccub: [1125,147,1191,213], emo_qorxu: [1204,147,1270,213], emo_dusunce: [879,246,945,312], emo_utanc: [962,246,1028,312],
  emo_heyecan: [1045,246,1111,312], emo_kederli_sevinc: [1125,246,1191,312], emo_qerarliliq: [1204,246,1270,312],
  l_baki: [21,693,107,748], l_gence: [119,693,205,748], l_seki: [218,693,304,748], l_quba: [316,693,402,748],
  l_qebele: [415,693,501,748], l_lenkeran: [513,693,599,748], l_samaxi: [21,776,107,831], l_ismayilli: [119,776,205,831],
  l_qarabag: [218,776,304,831], l_naxcivan: [316,776,402,831], l_lerik: [415,776,501,831], l_xacmaz: [513,776,599,831],
  s_aile: [642,691,745,742], s_tehsil: [764,691,867,742], s_is: [886,691,989,742], s_biznes: [1008,691,1111,742],
  s_arasdirma: [1130,691,1233,742], s_elm: [627,772,705,821], s_macera: [721,772,799,821], s_gulmeli: [816,772,894,821],
  s_qerar: [910,772,988,821], s_herbi: [1005,772,1083,821], s_xestelik: [1099,772,1177,821], s_ugur: [1194,772,1272,821]
};
// a piece of the pack as a block that scales with its CSS width (aspect ratio comes from the box)
function sprite(key, cls = "", label = "") {
  const b = SPR[key]; if (!b) return "";
  const w = b[2] - b[0], h = b[3] - b[1];
  const st = `aspect-ratio:${w}/${h};background-image:url(${SPR_SRC});background-size:${(SPR_W / w * 100).toFixed(2)}% auto;background-position:${(b[0] / (SPR_W - w) * 100).toFixed(3)}% ${(b[1] / (SPR_H - h) * 100).toFixed(3)}%`;
  return `<span class="spr ${cls}" style="${st}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}></span>`;
}

// ---------- who looks like whom ----------
const hashId = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const POOL = {
  k: { baby: ["neve_k"], kid: ["ovlad_k", "neve_k", "qardas"], teen: ["qardas", "age_2"], young: ["dost", "qonsu", "j_it", "j_idman"], adult: ["dost", "qonsu", "j_sahibkar", "j_huquq", "j_alim"], old: ["baba", "mentor"] },
  q: { baby: ["neve_q"], kid: ["ovlad_q", "neve_q", "baci"], teen: ["baci", "ovlad_q"], young: ["sevgi", "j_jurnalist", "j_ressam", "yoldas"], adult: ["ana", "j_muellim", "j_jurnalist", "sevgi"], old: ["nene"] }
};
const stageOf = a => a < 5 ? "baby" : a < 13 ? "kid" : a < 18 ? "teen" : a < 30 ? "young" : a < 60 ? "adult" : "old";
// the player: the same face growing up (the pack draws the boy's ages; the girl's are taken from the family row)
function playerSprite(p = P) {
  const a = p.age;
  if (p.g === "k") return a < 5 ? "neve_k" : a < 13 ? "age_1" : a < 18 ? "age_2" : a < 26 ? "age_3" : a < 41 ? "age_4" : a < 61 ? "age_5" : "age_6";
  return a < 5 ? "neve_q" : a < 13 ? "baci" : a < 26 ? "p_q" : a < 41 ? "sevgi" : a < 61 ? "ana" : "nene";
}
const ROLE_SPR = { ata: "ata", ana: "ana", "nənə": "nene", baba: "baba", "müəllim": p => p.g === "q" ? "j_muellim" : "mentor", "məşqçi": "j_idman", "rəqib": "reqib", "gəlin": "yoldas", "düşmən": "dusmen", "qonşu": "qonsu" };
function npcSprite(p) {
  const r = ROLE_SPR[p.role]; if (r) return typeof r === "function" ? r(p) : (p.age >= 60 && (r === "ata" || r === "ana") ? (r === "ata" ? "baba" : "nene") : r);
  const pool = POOL[p.g === "q" ? "q" : "k"][stageOf(p.age)];
  return pool[hashId(p.id || p.name) % pool.length];
}
function avatarArt(p = P, cls = "") { const k = p === P ? playerSprite(p) : npcSprite(p); return typeof avatarFx === "function" ? avatarFx(p, k, cls) : sprite(k, "ava-spr " + cls); } // js/scene.js adds age and state layers

const JOB_SPR = { hekim: "j_hekim", cerrah: "j_hekim", muellim: "j_muellim", herbci: "j_herbci", polis: "j_polis", pilot: "j_pilot", herbi_pilot: "j_pilot", usta: "j_muhendis", fehle: "j_muhendis", alim: "j_alim", proqramci: "j_it", ofisiant: "j_aspaz", biznes: "j_sahibkar", futbolcu: "j_idman", idmanci: "j_idman", mesqci: "j_idman", bedenterbiye: "j_idman", aktyor: "j_ressam", mugenni: "j_ressam", ofis: "j_jurnalist", siyasetci: "j_huquq", prezident: "j_prezident" };
function jobArt(id, cls = "") { return JOB_SPR[id] ? sprite(JOB_SPR[id], "job-spr " + cls) : ""; }
const CITY_SPR = { "Bakı": "l_baki", "Gəncə": "l_gence", "Şəki": "l_seki", "Quba": "l_quba", "Qəbələ": "l_qebele", "Lənkəran": "l_lenkeran", "Şamaxı": "l_samaxi", "Naxçıvan": "l_naxcivan", "İsmayıllı": "l_ismayilli", "Lerik": "l_lerik", "Xaçmaz": "l_xacmaz" };
function cityArt(c, cls = "") { return CITY_SPR[c] ? sprite(CITY_SPR[c], "city-spr " + cls) : ""; }

// a painted scene for an event card when one fits; otherwise the drawn SVG scene (js/art.js) is used
const SCENE_HINTS = [[/^yer_/, null], [/sci_|alim|kesf|ixtira|laborator/, "s_elm"], [/avi|ucus|kocur|xarici|sefer|seyahet|turist/, "s_macera"], [/crime|dava|trial|mehkem|vekil|polis_|istintaq|ogru/, "s_arasdirma"], [/ordu|mil_|herb|esger|cagiris/, "s_herbi"], [/xeste|hekim|med_|analiz|ameliyyat|vefat|olum|npc_xeste/, "s_xestelik"], [/biz|inv_|alver|bazar|dukan|magaza/, "s_biznes"], [/medal|qelebe|ugur|mukafat|lot_netice|cekpot|terfi|promo/, "s_ugur"]];
const CAT_RASTER = { family: "s_aile", school: "s_tehsil", education: "s_tehsil", career: "s_is", money: "s_biznes", justice: "s_arasdirma", military: "s_herbi", health: "s_xestelik", friends: "s_gulmeli" };
function rasterScene(e) {
  if (/^yer_/.test(e.id)) return CITY_SPR[P && P.city] || null;
  for (const [re, s] of SCENE_HINTS) if (s && re.test(e.id)) return s;
  if (e.tone === "rare" && /lot|uduş|qazan/.test(e.id)) return "s_ugur";
  if (CAT_RASTER[e.cat]) return CAT_RASTER[e.cat];
  if (e.tone === "dramatic" && e.cat === "life") return "s_qerar";
  return null;
}
// the player's face after a choice (the pack's emotion set is drawn for the boy)
function emotionKey(changes) {
  const d = Object.fromEntries((changes || []).filter(c => Array.isArray(c)).map(([k, v]) => [k, v]));
  const h = d.happy || 0, m = d.money || 0, hl = d.health || 0;
  if (hl <= -8) return "emo_qorxu";
  if (h >= 10) return "emo_heyecan"; if (h >= 3) return "emo_sevinc";
  if (h <= -10) return m < 0 ? "emo_qezeb" : "emo_keder"; if (h <= -3) return "emo_utanc";
  if (h > 0 && m < 0) return "emo_kederli_sevinc";
  return Object.keys(d).length ? "emo_qerarliliq" : "emo_dusunce";
}
