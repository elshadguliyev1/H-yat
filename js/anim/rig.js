// ================= Canlı personajlar · 1. SKELET (rig) — 3/4 illustrated characters =================
// Layered SVG characters on a reusable 2D skeleton, drawn here (no image files, no libraries, no filters).
//  · Identity agent  — one deterministic look per person (seed = person id): skin, face shape, eyes, brows, nose,
//    hair style/colour (12+ styles per gender, child variants), facial hair, body type, favourite colours.
//    Family members share the family palette (resemblance). Identity never depends on plugins (stable forever).
//  · Aging agent     — continuous age morph (baby → elderly): head/body proportions, posture, greying, hair loss, wrinkles.
//  · Child development agent — baby/toddler/child proportions, chubby cheeks, big eyes, small limbs.
//  · Wardrobe        — clothes come from js/anim/wardrobe.js (data-driven outfits, ANIM.registerOutfit); this file
//    draws the garments as shapes over the body: collars, sleeves, cuffs, trousers/skirts/dresses, coats, headwear.
// VIEW: 3/4 — the body is turned ~30° from profile toward the viewer and faces +x; dir = -1 mirrors it.
//   The near side (N: the character's right arm/leg) is on screen-left and drawn in front; the far side (F) peeks
//   out from behind the chest. Face: near eye big, far eye foreshortened, nose breaks the far cheek line.
// SHADING: soft cel-shading — every material gets ONE flat shadow tone (hue-shifted, no gradients/filters) on the
//   side away from the key light, a thin coloured outline, a few highlights; optional rim light (.rl strokes, shown
//   when the stage has class .an-rim — colour from CSS var --an-rim; see css/anim.css lighting presets).
// Bones (forward kinematics in JS, separate draw order like Spine/DragonBones):
//   root → pel → sp → ch → nk → hd ;  ch → uaF/uaN → faF/faN → hnF/hnN ;  pel → thF/thN → shF/shN → ftF/ftN
//   extra draw slots: bk (back items, ch), col (collars/ties, ch), hb (hair back, hd)
// Angles in degrees, 0 = rest (limbs hanging). Forward swing of a limb = negative angle. Knees bend +, elbows −.
"use strict";
const Rig = (() => {
  const H = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; };
  const hex = h => { if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
  const toHex = a => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const MIXC = new Map();
  const mix = (a, b, t) => { const k = a + b + t; let v = MIXC.get(k); if (v) return v; const x = hex(a), y = hex(b); v = toHex(x.map((q, i) => q + (y[i] - q) * t)); if (MIXC.size > 4000) MIXC.clear(); MIXC.set(k, v); return v; };
  const shade = (c, f) => f < 1 ? mix(c, "#1a0f0a", 1 - f) : mix(c, "#ffffff", f - 1);
  // cel tones of one material: shadow (hue-shifted toward violet), outline, highlight
  const SH = c => mix(c, "#3b2440", .3), LN = c => mix(c, "#22130c", .58), HI = c => mix(c, "#fff3df", .32);
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const f1 = v => Math.round(v * 100) / 100;
  // tagged template: numbers are rounded → compact, deterministic SVG
  const S = (s, ...v) => { let o = s[0]; for (let i = 0; i < v.length; i++) o += (typeof v[i] === "number" ? f1(v[i]) : v[i]) + s[i + 1]; return o; };

  // ---------- palettes ----------
  const SKIN = ["#f8dfcc", "#f1caa9", "#e8b892", "#dba67e", "#c9926a", "#b07a55", "#8f5f40"];
  const HAIR = ["#1a1210", "#2a1a12", "#3d2618", "#56351f", "#704428", "#8c562f", "#a8784a", "#c9a067"];
  const EYES = ["#3a2414", "#55331a", "#6b4420", "#7d6030", "#5a7a44", "#4a72a0", "#6f8494"];
  const TOPS = ["#2f5d7c", "#7c2f3a", "#3d6b4f", "#c9a46a", "#5b4a7a", "#d9d2c3", "#2b2f3a", "#a8553a", "#4e7fa8", "#8c6a4f", "#d6866b", "#6b7f3a", "#e3b5a4", "#355070", "#b0485a", "#3f8f8a"];
  const BOTTOMS = ["#2b3445", "#3c3a38", "#4a5a6e", "#5e4b3c", "#1f2430", "#6b6255", "#2f3e57", "#3d5a80"];
  const SHOES = ["#2a1f19", "#3b2b20", "#1c1c20", "#6b4a33", "#e9e4da"];
  // hair styles (see HAIR_STYLES below): ≥12 per gender + child sets. Order is part of identity — append only.
  const M_HAIR = ["crew", "sidepart", "quiff", "buzz", "curlytop", "slick", "spiky", "undercut", "wavy", "manbun", "afro", "longm"];
  const F_HAIR = ["long", "wavylong", "bob", "bun", "pony", "curlylong", "braid", "bangs", "pixie", "lowbun", "shoulder", "halfup"];
  const KID_M = ["crew", "curlytop", "buzz", "spiky", "sidepart", "bowl"], KID_F = ["pigtails", "pony", "bangs", "braid", "bob", "long"];
  const FACE = ["oval", "round", "square", "heart", "long"];

  // ---------- Identity agent ----------
  // person = {id, name, g:'k'|'q', age, role, job, ...}; ctx = {fam (family seed), kin (true if blood family of the player)}
  function identity(person, ctx = {}) {
    const p = person || {}, seed = H(p.id || p.name || "x"), r = rng(seed), fr = rng(H("fam" + (ctx.fam || seed)));
    const g = p.g === "q" ? "q" : "k";
    const famSkin = Math.floor(fr() * 5) + 1, famHair = Math.floor(fr() * 5), famEye = Math.floor(fr() * 4), famFace = Math.floor(fr() * FACE.length), famNose = Math.floor(fr() * 3);
    const kin = !!ctx.kin;
    const skinI = kin ? cl(famSkin + (r() < .3 ? (r() < .5 ? -1 : 1) : 0), 0, SKIN.length - 1) : cl(Math.floor(r() * r() * 3 + r() * 5), 0, SKIN.length - 1);
    const hairI = kin && r() < .7 ? famHair : Math.floor(r() * (r() < .85 ? 5 : HAIR.length));
    const eyeI = kin && r() < .6 ? famEye : Math.floor(r() * (r() < .8 ? 4 : EYES.length));
    const hs = g === "k" ? M_HAIR : F_HAIR, ks = g === "k" ? KID_M : KID_F;
    const faceR = r(), noseR = r();
    const id = {
      seed, g, name: p.name || "",
      skin: SKIN[skinI], hair: HAIR[hairI], eye: EYES[eyeI],
      face: kin && faceR < .6 ? FACE[famFace] : FACE[Math.floor(faceR * FACE.length)], hairStyle: p.hair || hs[Math.floor(r() * hs.length)], kidHair: ks[Math.floor(r() * ks.length)],
      eyeSize: .92 + r() * .22, browW: g === "k" ? 1.55 + r() * .5 : 1.05 + r() * .3, nose: kin && noseR < .6 ? famNose : Math.floor(noseR * 3), lips: .88 + r() * .3,
      body: r() < .2 ? "slim" : r() < .8 ? "avg" : "broad", heightF: .94 + r() * .1,
      beard: g === "k" ? ["none", "none", "stubble", "mus", "beard", "none", "goatee", "short"][Math.floor(r() * 8)] : "none",
      top: TOPS[Math.floor(r() * TOPS.length)], top2: TOPS[Math.floor(r() * TOPS.length)], bottom: BOTTOMS[Math.floor(r() * BOTTOMS.length)], shoe: SHOES[Math.floor(r() * SHOES.length)],
      topStyle: g === "k" ? ["tee", "shirt", "sweater", "jacket"][Math.floor(r() * 4)] : ["blouse", "sweater", "dress", "tee", "cardigan"][Math.floor(r() * 5)],
      freckles: r() < .12, mole: r() < .2 ? [r() * 6 - 1, r() * 6 - 4] : null, glassesAge: r() < .12 ? 12 + Math.floor(r() * 40) : r() < .5 ? 55 + Math.floor(r() * 25) : 999,
      greyAge: 34 + Math.floor(r() * 18), baldAge: g === "k" && r() < .45 ? 32 + Math.floor(r() * 30) : 999, scarfOld: g === "q" && r() < .45,
      lash: g === "q" ? 1 : 0, brow: r() < .5 ? 0 : 1
    };
    return id;
  }

  // ---------- Aging + Child development agents: proportions for an age ----------
  const AGE_K = [ // age, head, torso, limbs, width
    [0, .74, .3, .24, .56], [1, .76, .34, .3, .58], [3, .8, .42, .4, .62], [6, .86, .54, .54, .68], [9, .9, .66, .68, .74],
    [12, .94, .78, .82, .8], [15, .97, .9, .94, .88], [18, .99, .97, .99, .95], [25, 1, 1, 1, 1], [60, 1, 1, 1, 1.04], [80, 1, .95, .96, 1.02]];
  function stageOf(a) { return a < 2 ? "baby" : a < 4 ? "toddler" : a < 13 ? "child" : a < 18 ? "teen" : a < 30 ? "young" : a < 50 ? "adult" : a < 65 ? "middle" : "elderly"; }
  function dims(id, age) {
    age = cl(+age || 0, 0, 110);
    let i = 0; while (i < AGE_K.length - 2 && AGE_K[i + 1][0] <= age) i++;
    const [a0, ...k0] = AGE_K[i], [a1, ...k1] = AGE_K[i + 1], t = cl((age - a0) / (a1 - a0), 0, 1);
    const [hs0, ts, ls, ws] = k0.map((v, j) => lerp(v, k1[j], t)), hs = hs0 * 1.1;
    const F = id.g === "q", B = { slim: .9, avg: 1, broad: 1.12 }[id.body] * (age >= 40 ? 1 + Math.min(.08, (age - 40) / 300) : 1);
    const hf = age >= 18 ? id.heightF * (F ? .95 : 1) : 1;
    const L = ls * hf, T = ts * hf;
    return {
      age, stage: stageOf(age), F, hs, L, T, W: ws * B,
      thigh: 42 * L, shin: 41 * L, ua: 29 * L, fa: 25 * L, spine: 18 * T, chest: 22 * T, neck: (age < 3 ? 3 : 7) * T, hip: 4 * T, ankle: 4 * L,
      shW: (F ? 11.5 : 14) * ws * B, waistW: (F ? 8.6 : 11) * ws * B * (age >= 45 ? 1.08 : 1), hipW: (F && age >= 13 ? 13 : 11) * ws * B,
      armW: (F ? 7 : 8.5) * ws * B, foreW: (F ? 5.8 : 7) * ws * B, thighW: (F ? 12 : 12.8) * ws * B, shinW: (F ? 8.6 : 9.6) * ws * B,
      chub: age < 6 ? 1 - age / 6 : 0, eyeK: age < 12 ? 1.25 - age / 48 : age > 70 ? .92 : 1,
      grey: cl((age - id.greyAge) / 26, 0, 1), bald: cl((age - id.baldAge) / 22, 0, 1), wrink: cl((age - 38) / 40, 0, 1),
      stoop: age > 62 ? cl((age - 62) / 25, 0, 1) : 0, speed: age < 3 ? .55 : age > 65 ? cl(1 - (age - 65) / 50, .45, 1) : 1,
      glasses: age >= id.glassesAge, total: 0,
      bust: F && age >= 12 ? cl((age - 12) / 6, 0, 1) * 2.4 : 0, belly: !F && age > 38 && id.body !== "slim" ? cl((age - 38) / 30, 0, 1) * (id.body === "broad" ? 3.2 : 1.6) : 0
    };
  }

  // ---------- outfits: resolved by the wardrobe (js/anim/wardrobe.js); a tiny fallback keeps rig.js standalone ----------
  // Resolved outfit O = { id, top, sleeve, bottom, skirt, shoe, outer, head, neckwear, acc:[], tuck, tights, c:{top,top2,bottom,outer,shoe,accent,head,neck,skirt} }
  function outfit(id, D, kind, ctx = {}) {
    const W = globalThis.Wardrobe;
    if (W) return W.select(id, D, { ...ctx, kind: kind || ctx.kind });
    const baby = D.age < 3;
    return { id: "fallback", top: baby ? "onesie" : "tee", sleeve: "short", bottom: baby ? null : "trousers", skirt: null, shoe: baby ? "bootie" : "sneaker", outer: null, head: null, neckwear: null, acc: [], tuck: false, tights: null,
      c: { top: id.top, top2: id.top2, bottom: id.bottom, outer: id.top2, shoe: id.shoe, accent: id.top2, head: id.top2, neck: id.top2, skirt: id.top } };
  }

  // ---------- drawing primitives (local coordinates of each bone; limbs point down +y) ----------
  // tapered limb with a bulge (muscle/calf) at 30%, one cel-shadow strip on the back side, a highlight on the front edge
  function limb(len, w1, w2, col, o = {}) {
    const a = w1 / 2, b = w2 / 2, m = Math.max(a, b) * (1 + (o.bul || 0)), L = len, ln = LN(col), sh = SH(col);
    const back = S`M${-a} 0C${-a * 1.02} ${L * .12} ${-m} ${L * .2} ${-m} ${L * .36}C${-m} ${L * .62} ${-b * 1.06} ${L * .84} ${-b} ${L}`;
    const d = S`${back}A${b} ${b} 0 0 0 ${b} ${L}C${b * 1.06} ${L * .84} ${m} ${L * .62} ${m} ${L * .36}C${m} ${L * .2} ${a * 1.02} ${L * .12} ${a} 0A${a} ${a} 0 0 0 ${-a} 0Z`;
    const shd = S`${back}L${-b * .3} ${L}C${-b * .3} ${L * .8} ${-m * .3} ${L * .55} ${-m * .25} ${L * .36}C${-m * .25} ${L * .2} ${-a * .3} ${L * .1} ${-a * .3} 0Z`;
    return S`<path d="${d}" fill="${col}"/><path d="${shd}" fill="${sh}"/>${o.hi === false ? "" : S`<path d="M${m * .55} ${L * .22}C${m * .62} ${L * .4} ${b * .6} ${L * .7} ${b * .5} ${L * .82}" stroke="${HI(col)}" stroke-width="${Math.max(.6, w2 * .14)}" fill="none" stroke-linecap="round" opacity=".55"/>`}<path d="${d}" fill="none" stroke="${ln}" stroke-width=".8" stroke-linejoin="round"/>${o.hem ? S`<path d="M${-b * 1.02} ${L - o.hem}Q0 ${L - o.hem + 1} ${b * 1.02} ${L - o.hem}" stroke="${ln}" stroke-width=".7" fill="none"/>` : ""}`;
  }
  // a short flared sleeve over the top of an arm
  const sleeveCap = (len, w, col, flare = 1.2) => { const a = w / 2 + .5, b = w / 2 + flare, ln = LN(col);
    return S`<path d="M${-a} 0C${-a - .4} ${len * .4} ${-b} ${len * .8} ${-b} ${len}Q0 ${len + 1.4} ${b} ${len}C${b} ${len * .7} ${a + .4} ${len * .4} ${a} 0A${a} ${a} 0 0 0 ${-a} 0Z" fill="${col}" stroke="${ln}" stroke-width=".8"/><path d="M${-a} 0C${-a - .4} ${len * .4} ${-b} ${len * .8} ${-b} ${len}L${-b * .35} ${len + .5}C${-a * .3} ${len * .6} ${-a * .3} ${len * .3} ${-a * .3} 0Z" fill="${SH(col)}"/><path d="M${-b + .3} ${len - .6}Q0 ${len + .6} ${b - .3} ${len - .6}" stroke="${ln}" stroke-width=".6" fill="none" opacity=".7"/>`; };
  // hand: palm-and-fingers mitten with a thumb on the forward side (poses read well at small sizes)
  function hand(D, skin, far) {
    const s = D.L * .95 + .12, c = far ? mix(skin, "#3b2440", .14) : skin, ln = LN(c);
    const palm = "M-2.7 -.8C-3.3 1.8 -3.4 4.6 -2.7 6.6C-2 8.8 1.4 9.4 2.8 7.8C3.7 6.6 3.6 3.6 3.2 1.4L3.1 -.8Z";
    return S`<g transform="scale(${s})"><path d="${palm}" fill="${c}"/><path d="M-2.7 -.8C-3.3 1.8 -3.4 4.6 -2.7 6.6C-2.2 8 -1 8.8 .2 8.9C-1.2 7 -1.4 3 -1 -.8Z" fill="${SH(c)}"/><path d="${palm}" fill="none" stroke="${ln}" stroke-width=".8" stroke-linejoin="round"/><path d="M2.6 1.2C4.6 1.3 5.9 3 5.4 4.7C5 5.8 3.8 5.6 3.1 4.4" fill="${c}" stroke="${ln}" stroke-width=".75" stroke-linejoin="round"/><path d="M-1.4 6.2L-1.3 8.2M.5 6.5L.6 8.6" stroke="${ln}" stroke-width=".45" opacity=".55"/></g>`;
  }
  // shoes (ankle at 0,0, toe toward +x, sole at y≈4.4); 3/4 foreshortened
  const SHOE = {
    sneaker: c => S`<path d="M-3.8 -2.8C-4.8 .8 -4.6 3 -3 3.6L11 3.6C12.8 3.6 13.2 1.8 11.8 .8C9.8 -.6 6.6 -1 4 -3Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-4.4 3.2L12.6 3.2L12.4 4.8L-4 4.8Z" fill="#f4f1ea" stroke="#9a948a" stroke-width=".6"/><path d="M2 -1.6l2.4 1.4M3.4 -2.2l2.4 1.4" stroke="${HI(c)}" stroke-width=".7"/>`,
    shoe: c => S`<path d="M-3.8 -2.4C-4.8 1.2 -4.4 4 -2.6 4.4L11.4 4.4C13.2 4.4 13.4 2.4 11.8 1.4C9.6 0 6.6 -.6 4 -2.6Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-3 3.6H12.4" stroke="${LN(c)}" stroke-width="1.2"/><path d="M5 -.6Q8.6 .2 10.6 1.6" stroke="#fff" stroke-width=".8" opacity=".45" fill="none"/>`,
    boot: c => S`<path d="M-3.8 -9C-4.6 -2 -4.8 3 -3 4.4L11.6 4.4C13.2 4.4 13.4 2.2 11.8 1.2C9.8 0 7 -.4 4.4 -1.6L4 -9Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-4 3.4H12.8" stroke="#1a1410" stroke-width="1.6"/><path d="M-3.4 -7.6H3.8" stroke="${HI(c)}" stroke-width=".6" opacity=".6"/>`,
    heel: c => S`<path d="M-3 -2.2C-4 0 -3.8 2 -3 3.4L-2.2 5.6L-1 5.6L-.6 3.2C3 2.2 7 3.4 11.8 4.4C13 4.2 12.8 2.6 11.6 1.8C9 .6 6 -.6 3.6 -2.4Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M4.6 .2Q8 1 10.4 2.2" stroke="#fff" stroke-width=".7" opacity=".5" fill="none"/>`,
    slipper: c => S`<path d="M-3.8 .4C-4.6 2.4 -4 3.8 -2.6 4L11 4C12.8 4 13 2.2 11.6 1.2C9.6 0 7 -.2 5 -.8L-1 .2Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-3.6 -2.6C-3.8 -1 -3.4 0 -2 .4L5 -.6C3.4 -1.6 1 -2.6 -1 -3Z" fill="${SKIN_OF(c)}"/>`,
    bootie: c => S`<path d="M-3.6 -3C-4.6 1 -4 4 -1.6 4.2L9 4.2C11.6 4.2 11.8 1.4 10 .4C8 -.6 5 -1 3.6 -3Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-3.4 -2.2H3.6" stroke="${HI(c)}" stroke-width="1.2"/>`,
    sandal: c => S`<path d="M-3.6 -2.6C-4.4 1 -4 3.4 -2.6 3.8L11 3.8C12.6 3.8 12.8 2 11.4 1.2C9.4 0 6.6 -.4 4 -2.4Z" fill="${SKIN_OF(c)}" stroke="${LN(SKIN_OF(c))}" stroke-width=".7"/><path d="M-4 3.6H12.4V4.8H-4Z" fill="${c}"/><path d="M0 -1.6L1.6 3.4M5 -1L3.4 3.4" stroke="${c}" stroke-width="1.2"/>`
  };
  let SKIN_OF = () => "#e8b892"; // set per character while drawing (sandals/slippers show the foot)
  function foot(D, kind, col, far) { const s = D.L * .95 + .12, c = far ? mix(col, "#3b2440", .14) : col; return S`<g transform="scale(${s * .9} ${s})">${(SHOE[kind] || SHOE.shoe)(c)}</g>`; }

  // ---------- torso (ch frame: shoulders at y=-chest, waist ≈ spine*.5, crotch at spine+hip) ----------
  function torsoGeo(D, O) {
    const sw = D.shW, ww = D.waistW, hw = D.hipW, top = -D.chest, sp = D.spine, bu = D.bust * (O.outer ? .6 : 1), be = D.belly;
    const bot = O.top === "dress" && !O.outer ? sp * .62 : sp + D.hip + (O.tuck && !O.outer ? -3 : O.outer === "jacket" || O.outer === "blazer" ? 3.5 : 2);
    const back = S`M${-3.4} ${top - 1.2}C${-6.6} ${top - .6} ${-sw * .82} ${top} ${-sw * .93} ${top + 2.6}C${-sw * 1.03} ${top + 5} ${-sw * .99} ${top + D.chest * .55} ${-ww * 1.02} ${-D.chest * .06}C${-ww * .95} ${sp * .3} ${-ww * .93} ${sp * .45} ${-ww * .94} ${sp * .6}C${-ww * .96} ${sp * .85} ${-hw * 1.02} ${bot - 5} ${-hw} ${bot}`;
    const front = S`L${hw * .98} ${bot}C${hw * 1.03 + be * .3} ${bot - 5} ${ww + be} ${sp * .85} ${ww * .98 + be * .8} ${sp * .55}C${ww * .96 + be * .4} ${sp * .2} ${ww * .98 + bu * .3} ${-D.chest * .05} ${sw * .86 + bu} ${top + D.chest * .62}C${sw * .92 + bu * 1.1} ${top + D.chest * .35} ${sw * .95} ${top + 4} ${sw * .8} ${top + 1.6}C${sw * .58} ${top} ${6.2} ${top - .4} ${4.4} ${top - 1.2}Z`;
    const shadow = S`M${-sw * .93} ${top + 2.6}C${-sw * 1.03} ${top + 5} ${-sw * .99} ${top + D.chest * .55} ${-ww * 1.02} ${-D.chest * .06}C${-ww * .95} ${sp * .3} ${-ww * .93} ${sp * .45} ${-ww * .94} ${sp * .6}C${-ww * .96} ${sp * .85} ${-hw * 1.02} ${bot - 5} ${-hw} ${bot}L${-hw * .55} ${bot}C${-ww * .5} ${sp * .7} ${-ww * .6} ${sp * .2} ${-ww * .62} ${-D.chest * .1}C${-sw * .62} ${top + D.chest * .5} ${-sw * .64} ${top + 6} ${-sw * .58} ${top + 3.2}Z`;
    const rim = S`M${sw * .8} ${top + 1.8}C${sw * .95} ${top + 4} ${sw * .92 + bu * 1.1} ${top + D.chest * .35} ${sw * .86 + bu} ${top + D.chest * .62}`;
    return { d: back + front, line: back + S`M${hw * .98} ${bot}` + front.slice(front.indexOf("C")).replace(/Z$/, ""), shadow, rim, sw, ww, hw, top, sp, bot, bu, be };
  }
  // the inner top visible in an open jacket/coat (strip down the sternum)
  const strip = (G, col, w0 = 2.4, w1 = 3.4, to) => S`<path d="M${1.2 - w0} ${G.top - .6}L${1.4 + w0} ${G.top - .6}L${1.8 + w1} ${to ?? G.bot}L${.6 - w1} ${to ?? G.bot}Z" fill="${col}" stroke="${LN(col)}" stroke-width=".6"/>`;
  const buttons = (x, y0, y1, n, col) => Array.from({ length: n }, (_, i) => S`<circle cx="${x}" cy="${y0 + (y1 - y0) * i / Math.max(1, n - 1)}" r=".62" fill="${col}"/>`).join("");
  function torso(id, D, O) {
    const G = torsoGeo(D, O), c = O.c, outer = O.outer, body = outer ? c.outer : O.top === "dress" || O.top === "gown" ? c.skirt || c.top : c.top, ln = LN(body);
    let s = S`<path d="${G.d}" fill="${body}"/><path d="${G.shadow}" fill="${SH(body)}"/>`;
    s += S`<ellipse cx="${G.sw * .42}" cy="${G.top + D.chest * .32}" rx="${G.sw * .3}" ry="${D.chest * .16}" fill="${HI(body)}" opacity=".35"/>`;
    if (G.bu > .5) s += S`<path d="M${G.ww * .2} ${G.top + D.chest * .78}Q${G.sw * .6} ${G.top + D.chest * .9} ${G.sw * .84 + G.bu} ${G.top + D.chest * .66}" stroke="${SH(body)}" stroke-width="1.4" fill="none" opacity=".8"/>`;
    const T = TOPS_DRAW[O.top]; if (!outer && T) s += T(G, D, O, body);
    if (outer && OUTER_DRAW[outer]) s += OUTER_DRAW[outer](G, D, O);
    for (const a of O.acc || []) if (ACC_DRAW[a]) s += ACC_DRAW[a](G, D, O);
    s += S`<path d="${G.line}" fill="none" stroke="${ln}" stroke-width="1" stroke-linejoin="round"/><path class="rl" d="${G.rim}"/>`;
    return s;
  }
  // top garments (drawn on the torso when no outer layer covers them)
  const TOPS_DRAW = {
    tee: (G, D, O, c) => S`<path d="M${-G.ww * .4} ${G.sp * .7}Q${0} ${G.sp * .62} ${G.ww * .5} ${G.sp * .75}" stroke="${SH(c)}" stroke-width=".7" fill="none"/>`,
    sweater: (G, D, O, c) => S`<path d="M${-G.hw} ${G.bot - 2.4}L${G.hw * .98} ${G.bot - 2.4}L${G.hw * .98} ${G.bot}L${-G.hw} ${G.bot}Z" fill="${SH(c)}"/>${[-.6, -.2, .2, .6].map(k => S`<path d="M${G.hw * k} ${G.bot - 2.2}V${G.bot - .2}" stroke="${LN(c)}" stroke-width=".4" opacity=".6"/>`).join("")}`,
    shirt: (G, D, O, c) => S`<path d="M1.4 ${G.top + 3}L1.5 ${G.bot - 1}" stroke="${LN(c)}" stroke-width=".55"/>${buttons(2.2, G.top + 6, G.bot - 4, 4, LN(c))}${O.acc && O.acc.includes("pockets") ? "" : S`<path d="M${G.sw * .32} ${G.top + 7}h4.4v4.4h-4.4z" fill="none" stroke="${LN(c)}" stroke-width=".5" opacity=".7"/>`}`,
    polo: (G, D, O, c) => buttons(2, G.top + 3.2, G.top + 7, 2, LN(c)),
    blouse: (G, D, O, c) => S`${buttons(1.8, G.top + 6, G.sp * .4, 3, HI(c))}<path d="M${-G.ww * .2} ${G.sp * .55}Q${G.ww * .3} ${G.sp * .45} ${G.ww * .9} ${G.sp * .6}" stroke="${SH(c)}" stroke-width=".6" fill="none"/>`,
    hoodie: (G, D, O, c) => S`<path d="M${-G.ww * .62} ${G.sp * .35}H${G.ww * .82}L${G.ww * .92} ${G.sp * .85}H${-G.ww * .72}Z" fill="${SH(c)}" opacity=".6" stroke="${LN(c)}" stroke-width=".5"/><path d="M${-G.hw} ${G.bot - 2}H${G.hw * .98}" stroke="${LN(c)}" stroke-width=".6"/>`,
    dress: (G, D, O, c) => S`<path d="M${-G.ww * .86} ${G.sp * .5}Q0 ${G.sp * .6} ${G.ww * .88} ${G.sp * .48}" stroke="${O.c.accent}" stroke-width="1.6" fill="none"/>`,
    gown: (G, D, O, c) => [[-.4, .1], [.3, .3], [-.1, .6], [.55, .75], [-.55, .9], [.1, 1.1]].map(([x, y]) => S`<circle cx="${G.sw * x}" cy="${G.top + D.chest * y + 2}" r=".7" fill="${O.c.accent}" opacity=".7"/>`).join(""),
    uniform: (G, D, O, c) => S`${buttons(1.8, G.top + 6, G.bot - 4, 4, LN(c))}<path d="M1.2 ${G.top + 3}V${G.bot - 1}" stroke="${LN(c)}" stroke-width=".5"/>${[-G.sw * .55, G.sw * .3].map(x => S`<path d="M${x} ${G.top + 6.4}h4.6v5h-4.6z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".5"/><path d="M${x - .3} ${G.top + 6.4}h5.2l-.4 2h-4.4z" fill="${c}" stroke="${LN(c)}" stroke-width=".5"/>`).join("")}`,
    chef: (G, D, O, c) => S`${buttons(-1.6, G.top + 6, G.sp * .7, 3, "#c9c2b4")}${buttons(4.6, G.top + 6, G.sp * .7, 3, "#c9c2b4")}<path d="M-3 ${G.top + 1}L${G.ww * .7} ${G.sp * .8}" stroke="${LN(c)}" stroke-width=".5"/>`,
    scrubs: (G, D, O, c) => S`<path d="M${G.sw * .3} ${G.top + 8}h4.6v4h-4.6z" fill="none" stroke="${LN(c)}" stroke-width=".55"/>`,
    jersey: (G, D, O, c) => S`<text x="${G.sw * .32}" y="${G.top + D.chest * .62}" font-size="${D.chest * .34}" font-weight="700" font-family="sans-serif" fill="${O.c.accent}" text-anchor="middle">${(id => 7 + id % 13)(O.seed || 3)}</text><path d="M${-G.sw * .9} ${G.top + 3}L${-G.ww} ${G.sp * .5}" stroke="${O.c.accent}" stroke-width="1.4"/>`,
    onesie: (G, D, O, c) => S`${buttons(1.6, G.top + 5, G.sp * .6, 3, "#fff")}<circle cx="${G.sw * .3}" cy="${G.sp * .1}" r="${2 * D.W}" fill="${HI(c)}" opacity=".8"/>`,
    pajama: (G, D, O, c) => S`${buttons(1.8, G.top + 5, G.bot - 3, 4, HI(c))}<path d="M1.2 ${G.top + 3}V${G.bot}" stroke="${HI(c)}" stroke-width=".8"/>`,
    tank: (G, D, O, c) => "",
    turtleneck: (G, D, O, c) => TOPS_DRAW.sweater(G, D, O, c),
    vneck: (G, D, O, c) => ""
  };
  // outer layers (coat/jacket/…): body colour = outer, the top shows as a strip, lapels go to the collar layer
  const OUTER_DRAW = {
    jacket: (G, D, O) => S`${strip(G, O.c.top, 2.2, 2.8)}<path d="M${-G.hw} ${G.bot - 2.2}H${G.hw * .98}" stroke="${LN(O.c.outer)}" stroke-width=".7"/><path d="M${G.sw * .38} ${G.sp * .5}l3.6 -.6" stroke="${LN(O.c.outer)}" stroke-width=".7"/>`,
    blazer: (G, D, O) => S`${strip(G, O.c.top2, 2.6, .4, G.top + D.chest * .66)}${buttons(1.8, G.sp * .2, G.sp * .6, 2, LN(O.c.outer))}<path d="M${G.sw * .42} ${G.sp * .62}h4" stroke="${LN(O.c.outer)}" stroke-width=".7"/><path d="M${-G.sw * .5} ${G.top + 7}h4" stroke="${LN(O.c.outer)}" stroke-width=".6"/>`,
    coat: (G, D, O) => S`${strip(G, O.c.top, 1.6, .8, G.top + D.chest * .5)}${buttons(2.4, G.top + D.chest * .55, G.bot - 2, 3, LN(O.c.outer))}<path d="M${-G.ww} ${G.sp * .55}H${G.ww}" stroke="${SH(O.c.outer)}" stroke-width="1.6"/>`,
    labcoat: (G, D, O) => S`${strip(G, O.c.top, 2.2, 1.6)}<path d="M${G.sw * .34} ${G.top + 7}h4.4v4h-4.4z" fill="none" stroke="#b9c3c6" stroke-width=".6"/><path d="M${G.sw * .4} ${G.top + 6.6}l.6 -2.6" stroke="#3a6fb0" stroke-width=".8"/>`,
    vest: (G, D, O) => S`<path d="M${-G.sw * .86} ${G.top + 4}L-2.6 ${G.top}L1.4 ${G.top + D.chest * .55}L4.8 ${G.top}L${G.sw * .78} ${G.top + 4}L${G.ww * .96} ${G.sp * .5}L${G.hw * .96} ${G.bot - .6}L${-G.hw * .98} ${G.bot - .6}L${-G.ww * .92} ${G.sp * .5}Z" fill="${O.c.outer}" stroke="${LN(O.c.outer)}" stroke-width=".7"/><path d="M${-G.sw * .86} ${G.top + 4}L${-G.ww * .92} ${G.sp * .5}L${-G.hw * .98} ${G.bot - .6}L${-G.hw * .5} ${G.bot - .6}L${-G.ww * .55} ${G.sp * .4}Z" fill="${SH(O.c.outer)}"/>${buttons(1.8, G.top + D.chest * .62, G.bot - 3, 3, LN(O.c.outer))}`,
    cardigan: (G, D, O) => S`${strip(G, O.c.top, 1.6, 2.6)}${buttons(3.8, G.top + D.chest * .4, G.bot - 3, 4, HI(O.c.outer))}<path d="M${-G.hw} ${G.bot - 2.2}H${G.hw * .98}" stroke="${SH(O.c.outer)}" stroke-width="1.6"/>`,
    apron: (G, D, O) => S`<path d="M${-1.6} ${G.top + D.chest * .35}H${G.ww * .9}L${G.hw * 1.02} ${G.bot}H${-G.hw * .4}Z" fill="${O.c.accent}" stroke="${LN(O.c.accent)}" stroke-width=".6"/><path d="M-1.4 ${G.top + D.chest * .35}L-2.6 ${G.top}M${G.ww * .88} ${G.top + D.chest * .35}L5 ${G.top}" stroke="${O.c.accent}" stroke-width="1"/><path d="M${-G.ww * .95} ${G.sp * .5}H${G.ww}" stroke="${O.c.accent}" stroke-width=".9"/>`,
    hivis: (G, D, O) => S`<path d="M${-G.sw * .88} ${G.top + 4}L-2.4 ${G.top}L1.2 ${G.top + 8}L4.6 ${G.top}L${G.sw * .8} ${G.top + 4}L${G.hw * .98} ${G.bot - .5}H${-G.hw}Z" fill="${O.c.outer}" stroke="${LN(O.c.outer)}" stroke-width=".7"/>${[G.sp * .2, G.sp * .65].map(y => S`<path d="M${-G.ww * .98} ${y}H${G.ww * 1.02}" stroke="#d8dde0" stroke-width="2.2"/>`).join("")}`,
    gradgown: (G, D, O) => S`<path d="M-3 ${G.top}L1.4 ${G.top + 10}L5 ${G.top}" stroke="${O.c.accent}" stroke-width="2.2" fill="none"/>`
  };
  // accessories drawn on the torso
  const ACC_DRAW = {
    badge: (G, D, O) => S`<path d="M${G.sw * .5} ${G.top + 6}l1 2.2 2.3 .2 -1.8 1.5 .6 2.3 -2.1 -1.3 -2.1 1.3 .6 -2.3 -1.8 -1.5 2.3 -.2z" fill="#e8c35a" stroke="#8a6a20" stroke-width=".3"/>`,
    belt: (G, D, O) => "",
    medals: (G, D, O) => S`<path d="M${-G.sw * .4} ${G.top + 7}h4" stroke="#b23a3a" stroke-width="1.6"/><path d="M${-G.sw * .4 + 1} ${G.top + 8}h2" stroke="#3a6fb0" stroke-width="1.6"/>`,
    lanyard: (G, D, O) => S`<path d="M-2 ${G.top}L1.4 ${G.top + D.chest * .62}L4.6 ${G.top}" stroke="${O.c.accent}" stroke-width=".8" fill="none"/><rect x="-.4" y="${G.top + D.chest * .62}" width="3.8" height="5" rx=".6" fill="#f4f1ea" stroke="#8a8a8a" stroke-width=".4"/>`,
    pockets: () => "", stripes: (G, D, O) => S`<path d="M${-G.sw * .92} ${G.top + 3}L${-G.hw} ${G.bot}" stroke="${O.c.accent}" stroke-width="1.2"/>`,
    press: (G, D, O) => S`<rect x="${G.sw * .2}" y="${G.top + 7}" width="7" height="3" rx=".5" fill="#f4f1ea"/><text x="${G.sw * .2 + 3.5}" y="${G.top + 9.4}" font-size="2.4" text-anchor="middle" font-family="sans-serif" fill="#222">PRESS</text>`,
    whistle: (G, D, O) => S`<path d="M-2 ${G.top}L1 ${G.top + 9}L4.6 ${G.top}" stroke="#d04040" stroke-width=".6" fill="none"/><rect x=".2" y="${G.top + 9}" width="3" height="1.6" rx=".6" fill="#c8c8cc"/>`,
    epaulettes: () => "", backpack: () => "", hood: () => ""
  };
  // collar layer (over the neck base): necklines, collars, lapels, ties
  function collar(id, D, O) {
    const G = torsoGeo(D, O), top = G.top, c = O.c, sk = id.skin;
    const base = O.outer ? (O.outer === "vest" || O.outer === "hivis" || O.outer === "apron" ? c.top : c.outer) : O.top === "dress" || O.top === "gown" ? c.skirt || c.top : c.top;
    const crew = col => S`<path d="M-3.8 ${top - 1.1}Q.9 ${top + 3.4} 5.6 ${top - 1.1}" stroke="${col}" stroke-width="1.5" fill="none"/><path d="M-3.8 ${top - 1.1}Q.9 ${top + 3.4} 5.6 ${top - 1.1}" stroke="${LN(col)}" stroke-width=".5" fill="none" transform="translate(0 .9)"/>`;
    const vneck = (col, d = 6) => S`<path d="M-3.6 ${top - 1.2}L1 ${top + d}L5.6 ${top - 1.2}L4.2 ${top - 1.2}L1 ${top + d - 2}L-2.2 ${top - 1.2}Z" fill="${col}" stroke="${LN(col)}" stroke-width=".5"/><path d="M-2.2 ${top - 1}L1 ${top + d - 2.2}L4.2 ${top - 1}" fill="${sk}"/>`;
    const points = col => S`<path d="M-4.2 ${top - 1.8}L-1.4 ${top + 4.6}L1 ${top + 1}Z" fill="${col}" stroke="${LN(col)}" stroke-width=".6"/><path d="M6 ${top - 1.6}L3.4 ${top + 4.8}L1 ${top + 1}Z" fill="${col}" stroke="${LN(col)}" stroke-width=".6"/>`;
    const lapels = (col, len) => S`<path d="M-4 ${top - 1}L1 ${top + len}L-1.4 ${top + len * .45}L-5.4 ${top + 3.4}Z" fill="${SH(col)}" stroke="${LN(col)}" stroke-width=".6"/><path d="M6 ${top - 1}L1.4 ${top + len}L3.4 ${top + len * .45}L7.4 ${top + 3}Z" fill="${col}" stroke="${LN(col)}" stroke-width=".6"/>`;
    let s = "";
    const tp = O.top;
    if (tp === "shirt" || tp === "uniform" || tp === "polo") s += points(tp === "polo" ? base : O.outer ? c.top : base);
    else if (tp === "turtleneck") s += S`<path d="M-3.4 ${top - D.neck * .7}H5.4V${top + .4}Q1 ${top + 2} -3.4 ${top + .4}Z" fill="${O.outer ? c.top : base}" stroke="${LN(c.top)}" stroke-width=".6"/>`;
    else if (tp === "scrubs" || tp === "gown" || tp === "vneck") s += vneck(base, tp === "gown" ? 4 : 6);
    else if (tp === "blouse") s += S`${crew(base)}<path d="M.2 ${top + 1.6}q1.4 -1.6 2.6 0q-1.2 1.4 -2.6 0z" fill="${c.accent}"/>`;
    else if (tp === "chef") s += S`<path d="M-3.6 ${top - 2.4}H5.6V${top + .6}Q1 ${top + 1.6} -3.6 ${top + .6}Z" fill="${base}" stroke="${LN(base)}" stroke-width=".6"/>`;
    else if (tp === "hoodie") s += S`${crew(base)}<path d="M-.6 ${top + 1.6}v6M3.2 ${top + 1.4}v5.4" stroke="#f4f1ea" stroke-width=".6"/>`;
    else if (tp !== "tank" && !O.outer) s += crew(base);
    if (O.outer === "blazer" || O.outer === "coat") s += (O.outer === "coat" ? "" : points(c.top2)) + lapels(c.outer, O.outer === "coat" ? D.chest * .5 : D.chest * .66);
    else if (O.outer === "jacket" || O.outer === "labcoat" || O.outer === "cardigan") s += (tp === "shirt" || tp === "uniform" ? points(c.top) : crew(c.top)) + lapels(c.outer, O.outer === "cardigan" ? D.chest * .4 : D.chest * .5);
    else if (O.outer === "vest" || O.outer === "hivis") s += tp === "shirt" ? "" : crew(c.top);
    else if (O.outer === "gradgown") s += lapels(c.outer, D.chest * .4);
    const nw = O.neckwear;
    if (nw === "tie") s += S`<path d="M.2 ${top + 2}H2.2L2.6 ${top + 3.6}L3.2 ${top + D.chest * .72}L1.2 ${top + D.chest * .82}L-.6 ${top + D.chest * .72}L-.1 ${top + 3.6}Z" fill="${c.neck}" stroke="${LN(c.neck)}" stroke-width=".5"/><path d="M.2 ${top + 2}H2.2L2 ${top + 3.6}H.3Z" fill="${SH(c.neck)}"/>`;
    else if (nw === "bow") s += S`<path d="M1.2 ${top + 2.4}L-1.8 ${top + 1}V${top + 4}ZM1.2 ${top + 2.4}L4.2 ${top + 1}V${top + 4}Z" fill="${c.neck}" stroke="${LN(c.neck)}" stroke-width=".4"/><circle cx="1.2" cy="${top + 2.5}" r=".8" fill="${SH(c.neck)}"/>`;
    else if (nw === "stetho") s += S`<path d="M-3.6 ${top - .6}C-4.6 ${top + 8} -1 ${top + 11} .6 ${top + 13}M5.6 ${top - .6}C6.6 ${top + 6} 4.6 ${top + 10} 2.6 ${top + 13}" stroke="#2f3640" stroke-width=".9" fill="none"/><circle cx="1.6" cy="${top + 14}" r="1.4" fill="#c8ccd0" stroke="#2f3640" stroke-width=".6"/>`;
    else if (nw === "scarf") s += S`<path d="M-4.6 ${top - 2}Q1 ${top + 3} 6.4 ${top - 2}L6.6 ${top + 1.4}Q1 ${top + 6} -4.6 ${top + 1.4}Z" fill="${c.neck}" stroke="${LN(c.neck)}" stroke-width=".6"/><path d="M-1.6 ${top + 2}L-2.6 ${top + 13}L.8 ${top + 13}L1 ${top + 3}Z" fill="${SH(c.neck)}" stroke="${LN(c.neck)}" stroke-width=".5"/>`;
    else if (nw === "pearls") s += S`<path d="M-3.4 ${top}Q1 ${top + 5} 5.4 ${top}" stroke="#f4efe4" stroke-width="1.1" stroke-dasharray=".1 1.3" stroke-linecap="round" fill="none"/>`;
    else if (nw === "kerchief") s += S`<path d="M-3.6 ${top - .8}L1 ${top + 4.6}L5.6 ${top - .8}Z" fill="${c.neck}" stroke="${LN(c.neck)}" stroke-width=".5"/>`;
    if (O.acc && O.acc.includes("epaulettes")) s += S`<path d="M${-G.sw * .92} ${top + 1.4}l4.6 -1.6l.6 1.6l-4.6 1.6z" fill="${c.accent}"/><path d="M${G.sw * .52} ${top + .2}l4 .8l-.4 1.6l-4 -.8z" fill="${c.accent}"/>`;
    if (O.acc && O.acc.includes("backpack")) s += S`<path d="M${-G.sw * .7} ${top + 1}C${-G.sw * .4} ${top + 8} ${-G.sw * .3} ${top + 14} ${-G.sw * .45} ${G.sp * .3}" stroke="${c.accent}" stroke-width="2" fill="none"/>`;
    return s;
  }
  // back slot (ch frame, behind the torso): hood, backpack, cape
  function backItems(id, D, O) {
    const G = torsoGeo(D, O), c = O.c; let s = "";
    if (O.top === "hoodie" && !O.outer) s += S`<path d="M-7 ${G.top - 1}C-12 ${G.top - 4} -10 ${G.top - 11} -3 ${G.top - 9}C1 ${G.top - 8} 3 ${G.top - 4} 3 ${G.top - 1}Z" fill="${SH(c.top)}" stroke="${LN(c.top)}" stroke-width=".7"/>`;
    if (O.acc && O.acc.includes("backpack")) s += S`<rect x="${-G.sw - 7}" y="${G.top + 2}" width="${9 * D.W + 3}" height="${D.chest * .9 + 4}" rx="3" fill="${c.accent}" stroke="${LN(c.accent)}" stroke-width=".8"/><rect x="${-G.sw - 7}" y="${G.top + D.chest * .5}" width="${4 * D.W}" height="${D.chest * .4}" rx="1.4" fill="${SH(c.accent)}"/>`;
    if (O.acc && O.acc.includes("delivery")) s += S`<rect x="${-G.sw - 13}" y="${G.top - 2}" width="16" height="16" rx="1.6" fill="${c.accent}" stroke="${LN(c.accent)}" stroke-width=".8"/><path d="M${-G.sw - 10} ${G.top + 6}h10" stroke="${HI(c.accent)}" stroke-width="1.4"/>`;
    return s;
  }
  // pelvis: trousers seat / skirt (the skirt group sways with the thighs in Rig.apply)
  function hips(id, D, O) {
    const hw = D.hipW, c = O.c;
    let s = "";
    if (O.bottom) {
      const b = c.bottom, ln = LN(b);
      s += S`<path d="M${-hw} -7L${hw * .98} -7C${hw * 1.04} -2 ${hw * 1.02} 4 ${hw * .9} 9L${-hw * .92} 9C${-hw * 1.05} 4 ${-hw * 1.04} -2 ${-hw} -7Z" fill="${b}"/><path d="M${-hw} -7C${-hw * 1.04} -2 ${-hw * 1.05} 4 ${-hw * .92} 9L${-hw * .45} 9C${-hw * .6} 3 ${-hw * .6} -2 ${-hw * .55} -7Z" fill="${SH(b)}"/><path d="M${-hw} -7L${hw * .98} -7C${hw * 1.04} -2 ${hw * 1.02} 4 ${hw * .9} 9L${-hw * .92} 9C${-hw * 1.05} 4 ${-hw * 1.04} -2 ${-hw} -7Z" fill="none" stroke="${ln}" stroke-width=".9"/>`;
      if (O.tuck) s += S`<path d="M${-hw} -6.8H${hw * .98}V-4.6H${-hw}Z" fill="${O.belt || "#2a1f19"}"/><rect x="1" y="-7" width="2.6" height="2.6" rx=".4" fill="none" stroke="#c9a85a" stroke-width=".6"/>`;
      if (O.bottom === "jeans") s += S`<path d="M${hw * .2} -4Q${hw * .6} 0 ${hw * .95} -3.6" stroke="#d9b46a" stroke-width=".45" fill="none" stroke-dasharray="1 .8"/>`;
      if (O.bottom === "track" || O.bottom === "uniform") s += S`<path d="M${hw * .9} -6V9" stroke="${c.accent}" stroke-width="1.2"/>`;
    }
    if (O.skirt) s += skirtUpper(D, O);
    return s;
  }
  // knee-length (or upper part of a long) skirt in the pelvis frame
  const SKIRT = { mini: [.55, 3], knee: [.98, 5], midi: [1.25, 7], long: [1.92, 8], gown: [1.95, 16], coat: [.75, 3.5], labcoat: [1.02, 3], apron: [.92, 2] };
  function skirtUpper(D, O) {
    const [lf, fl] = SKIRT[O.skirt] || SKIRT.knee, hw = D.hipW + (O.skirt === "coat" || O.skirt === "labcoat" ? 1.2 : 0), len = D.thigh * lf + 4, col = O.skirt === "coat" || O.skirt === "labcoat" ? O.c.outer : O.skirt === "apron" ? O.c.accent : O.c.skirt, ln = LN(col);
    const x0 = O.skirt === "apron" ? -hw * .35 : -hw, y0 = O.top === "dress" && !O.outer ? -(D.hip + D.spine * .38) : -7, wt = O.top === "dress" && !O.outer ? D.waistW * .96 : hw;
    const xa = O.skirt === "apron" ? x0 : -wt; O.skirtK = Math.min(1, (D.thigh + 6) / (len + 7));
    const d = S`M${xa} ${y0}L${wt * .99} ${y0}C${hw + .6} ${len * .2} ${hw + fl} ${len * .8} ${hw + fl} ${len}Q${(x0 + hw) / 2} ${len + 2.6} ${x0 - fl * .9} ${len}C${x0 - fl * .7} ${len * .8} ${x0 - .6} ${len * .2} ${xa} ${y0}Z`;
    const open = O.skirt === "coat" || O.skirt === "labcoat" ? S`<path d="M${hw * .3} -2L${hw * .5 + fl * .5} ${len + 1}" stroke="${ln}" stroke-width=".8"/>` : "";
    return S`<g data-f="skirt"><path d="${d}" fill="${col}"/><path d="M${xa} ${y0}C${x0 - 1} ${len * .35} ${x0 - fl * .7} ${len * .8} ${x0 - fl * .9} ${len}L${x0 * .2} ${len + 1.6}C${x0 * .3} ${len * .6} ${x0 * .4} ${len * .3} ${x0 * .45} -7Z" fill="${SH(col)}"/>${[.15, .6].map(k => S`<path d="M${lerp(x0, hw, k)} ${len * .3}L${lerp(x0 - fl, hw + fl, k)} ${len}" stroke="${SH(col)}" stroke-width=".8" opacity=".9"/>`).join("")}${open}<path d="${d}" fill="none" stroke="${ln}" stroke-width=".9" stroke-linejoin="round"/>${O.skirt === "gown" ? S`<path d="M${x0 - fl * .9} ${len - 1}Q${(x0 + hw) / 2} ${len + 1.4} ${hw + fl} ${len - 1}" stroke="${HI(col)}" stroke-width="1.2" fill="none"/>` : ""}</g>`;
  }


  // ---------- hair: parametric 3/4 styles. Each style = front cap (over the skull, with a hairline), back mass
  // (behind head & body), a near-side lock (wraps the cheek/ear), and extras (pony, bun, braid…). Head units:
  // skull centre (0.3,-2.8), top at y≈-15.8, chin at y≈13, ear around (-5.8, 1.2), face front edge x≈11.7.
  const SK = (deg, g = 0) => { const r = deg * Math.PI / 180; return [.3 + (11.7 + g) * Math.cos(r), -2.8 + (13 + g) * Math.sin(r)]; };
  const arc = (a0, a1, g, n = 8) => Array.from({ length: n + 1 }, (_, i) => SK(lerp(a0, a1, i / n), typeof g === "function" ? g(i / n) : g));
  // Catmull-Rom → cubic Bézier through points; bumpy() → scalloped (curly) outline; zig() → spikes
  const smooth = pts => { let d = S`M${pts[0][0]} ${pts[0][1]}`; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2; d += S`C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`; } return d; };
  const bumpy = (pts, r = 2.2) => { let d = S`M${pts[0][0]} ${pts[0][1]}`; for (let i = 1; i < pts.length; i++) d += S`A${r} ${r} 0 0 1 ${pts[i][0]} ${pts[i][1]}`; return d; };
  const cont = d => d.replace(/^M[^A-Za-z]+/, ""); // drop the leading move so outlines can be chained
  const EAR_PATH = [[-3.8, -3.6], [-4, 1.4], [-4.9, 1.6], [-5.2, -2.6], [-8.4, -2.9], [-9.8, 1], [-10, 4.4]]; // sideburn, around the ear, to the nape
  const COVER_EAR = [[-3.6, -3], [-4.8, 4], [-7.2, 6.4], [-10.4, 6]];
  const HL = { // hairlines from the front edge back to the temple (head units)
    crew: [[11.2, -7], [8, -8.8], [4, -9], [0, -8.4], [-2.8, -6.6]],
    side: [[11.4, -6.2], [9.6, -9.8], [6, -10.6], [2.6, -9.6], [-.6, -9.6], [-3, -7.6]],
    high: [[10.8, -9.4], [7, -11.8], [2, -12], [-1.6, -10.4], [-3.4, -7.2]],
    bangs: [[11.9, -2.6], [9.8, -3.8], [7.4, -3], [5, -4.2], [2.4, -3.4], [-.2, -4.6], [-2.8, -3.8]],
    sweep: [[11.9, -1], [10.6, -3.4], [7.8, -6.2], [4.2, -8], [.6, -8.6], [-2.8, -6.8]],
    center: [[11.8, -2.2], [10.8, -6.8], [7.8, -10.4], [5.6, -11.8], [3.8, -10.6], [1.2, -8.8], [-2.2, -6.8]],
    pixie: [[11.7, -4.2], [9.2, -7.2], [6.4, -6.2], [3.4, -7.8], [.4, -6.8], [-2.6, -6]],
    spiky: [[11.6, -6.4], [9.6, -9.4], [7.6, -8], [5.4, -9.8], [3, -8.2], [.6, -9.4], [-2.4, -7.4]],
    baby: [[9.4, -10.6], [6, -12.4], [2, -12.6], [-2, -11]]
  };
  // style table: cap {hl, vol, edge, a0 (where the cap starts at the back)}, back {len, w, edge, flare}, lock, extras, ears covered
  const HAIR_STYLES = {
    crew: { hl: "crew", vol: 1.2 }, sidepart: { hl: "side", vol: 1.6, part: 1 }, quiff: { hl: "side", vol: 1.4, quiff: 1 }, buzz: { hl: "crew", vol: .45, buzz: 1 },
    curlytop: { hl: "crew", vol: 2.2, edge: "curly" }, slick: { hl: "high", vol: 1.3, shine: 1 }, spiky: { hl: "spiky", vol: 1.8, edge: "spiky" }, undercut: { hl: "side", vol: 2.4, under: 1 },
    wavy: { hl: "side", vol: 2, back: { len: 7, w: 1.2, edge: "wavy" } }, manbun: { hl: "high", vol: 1.2, ex: ["manbun"] }, afro: { hl: "crew", vol: 4.2, edge: "curly", back: { len: 6, w: 4.4, edge: "curly" } },
    longm: { hl: "center", vol: 1.6, back: { len: 20, w: 1.6, edge: "wavy" }, lock: 15, ears: 1 }, bowl: { hl: "bangs", vol: 1.8, back: { len: 4, w: 1 } },
    long: { hl: "sweep", vol: 1.6, back: { len: 30, w: 1.6 }, lock: 24, ears: 1 }, wavylong: { hl: "center", vol: 2, back: { len: 28, w: 2.6, edge: "wavy", flare: 2 }, lock: 22, ears: 1 },
    bob: { hl: "bangs", vol: 2, back: { len: 11, w: 2.4, flare: 1.4 }, lock: 11, ears: 1 }, bun: { hl: "side", vol: 1.2, ex: ["bun"] }, pony: { hl: "sweep", vol: 1.2, ex: ["pony"] },
    curlylong: { hl: "center", vol: 3, edge: "curly", back: { len: 26, w: 3.6, edge: "curly", flare: 2.4 }, lock: 20, ears: 1 }, braid: { hl: "center", vol: 1.2, ex: ["braid"] },
    bangs: { hl: "bangs", vol: 1.8, back: { len: 26, w: 1.8 }, lock: 22, ears: 1 }, pixie: { hl: "pixie", vol: 1.4, back: { len: 4, w: .8 } }, lowbun: { hl: "center", vol: 1.1, ex: ["lowbun"] },
    shoulder: { hl: "sweep", vol: 1.8, back: { len: 17, w: 2.2, edge: "wavy", flare: 1.6 }, lock: 16, ears: 1 }, halfup: { hl: "sweep", vol: 1.6, back: { len: 24, w: 1.8 }, lock: 20, ears: 1, ex: ["clip"] },
    pigtails: { hl: "bangs", vol: 1.4, ex: ["pigtails"] }, bald: { bald: 1 }, baby: { baby: 1 }
  };
  // a style's paths: {back (behind everything), front (over the face), lock (near-side lock), extras}
  function hairPaths(st) {
    const out = { back: "", front: "", frontEx: "", backEx: "" };
    if (st.baby) { out.front = smooth([[-6.6, -11.6], [-2, -15.4], [3, -15.6], [6.4, -13.4], [3, -13.2], [.4, -12.2], [-2, -12.8], [-4.4, -11.2], [-6.6, -11.6]]) + "Z"; return out; }
    if (st.bald) { out.front = smooth([[-3.8, -2.2], [-4, 1.4], [-5, 1.6], [-5.6, -2.8], [-9, -4.6], [-11.8, -2.6], [-11.4, 2.4], [-9.6, 4.6], [-8.2, 1], [-7.4, -2], [-5.8, -1.2], [-3.8, -2.2]]) + "Z"; return out; }
    const v = st.vol || 1.2, hl = HL[st.hl] || HL.crew, a0 = st.ears ? 150 : 158;
    // cap outline: back-low → over the top → front hairline point, then the hairline back to the temple, around/over the ear
    const capPts = arc(a0, 334, t => v * (st.quiff && t > .62 ? 1 + 1.8 * Math.sin((t - .62) / .38 * Math.PI) : 1) * (st.under && t < .35 ? .25 : 1), 14);
    let cap;
    if (st.edge === "curly") cap = bumpy(capPts, 2.4) + cont(smooth([capPts[capPts.length - 1], ...hl]));
    else if (st.edge === "spiky") { const z = capPts.map((p, i) => i % 2 && i > 3 ? SK(lerp(a0, 334, i / 14), v + 2.4) : p); cap = S`M${z[0][0]} ${z[0][1]}` + z.slice(1).map(p => S`L${p[0]} ${p[1]}`).join("") + cont(smooth([z[z.length - 1], ...hl])); }
    else cap = smooth(capPts) + cont(smooth([capPts[capPts.length - 1], ...hl]));
    cap += (st.ears ? cont(smooth([hl[hl.length - 1], ...COVER_EAR])) : cont(smooth([hl[hl.length - 1], ...EAR_PATH]))) + "Z";
    out.front = cap;
    if (st.back) {
      const b = st.back, L = b.len, w = b.w || 1, fl = b.flare || 0;
      const pts = [[1, -15.4 - v], [-8, -12.6 - v], [-12.6 - w, -4], [-13 - w - fl * .4, L * .5], [-12 - w - fl, L], [-6, L + 1.6], [1, L + 1], [7 + fl * .5, L], [11.8 + w * .4, L * .55], [12.4 + w * .3, 0], [11, -9]];
      out.back = (b.edge === "curly" ? bumpy(pts, 2.6) : b.edge === "wavy" ? smooth(pts.map((p, i) => i > 2 && i < 9 ? [p[0] + (i % 2 ? 1 : -1) * .9, p[1]] : p)) : smooth(pts)) + "Z";
    }
    if (st.lock) { const L = st.lock; out.lock = smooth([[-3.9, -7.4], [-4.2, 1], [-4.8, L * .6], [-5.4, L], [-7.8, L - 1.2], [-9.4, L * .45], [-10.2, 0], [-8.4, -6.4]]) + "Z"; }
    for (const e of st.ex || []) {
      if (e === "pony") out.backEx += smooth([[-9, -9.6], [-16.4, -7.6], [-17, 6], [-14.6, 17], [-12.6, 19], [-11.2, 15], [-12, 6], [-10.6, -2], [-8.6, -5]]) + "Z";
      if (e === "bun") out.frontEx += "M-6 -13.6m-5 0a5 4.6 0 1 0 10 0a5 4.6 0 1 0 -10 0Z";
      if (e === "manbun") out.frontEx += "M-7.6 -14.2m-3.4 0a3.4 3 0 1 0 6.8 0a3.4 3 0 1 0 -6.8 0Z";
      if (e === "lowbun") out.backEx += "M-11.6 2.6m-4.8 0a4.8 4.6 0 1 0 9.6 0a4.8 4.6 0 1 0 -9.6 0Z";
      if (e === "braid") out.lockEx = Array.from({ length: 6 }, (_, i) => S`M${-4.8 + i * .2} ${4 + i * 3.6}m-2.4 0a2.4 2 0 1 0 4.8 0a2.4 2 0 1 0 -4.8 0Z`).join("");
      if (e === "pigtails") out.backEx += smooth([[-10.4, -2], [-15.6, 2], [-15, 12], [-12.4, 14], [-12, 8], [-10.4, 3]]) + "Z" + smooth([[10.6, -3.4], [14.6, 0], [14.4, 9], [12.4, 10.6], [12, 5], [11, 1]]) + "Z";
      if (e === "clip") out.frontEx += "M-9.4 -9.4l2.6 -2.2l1.2 1.4l-2.6 2.2z";
    }
    return out;
  }

  // ---------- headwear (head units; drawn over hair). hides: "all" (hair hidden), "top" (cap over the crown) ----------
  const HEADWEAR = {
    hijab: { hides: "all", back: c => S`<path d="M-13.6 -4C-14.6 -14 -6 -18.6 1 -18.4C9 -18 13.8 -12 13.4 -3C13 6 10 13 4 17.6L-8 22C-13 20 -14.6 14 -14 4Z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".8"/>`,
      front: c => S`<path d="M-12.6 -3C-13.6 -13 -6 -17.6 1 -17.4C8.6 -17.2 13 -12 12.8 -4.6C12.6 4 9.6 11 4.6 14.6C1 17 -4 17.4 -8 16C-11.4 13 -12.8 6 -12.6 -3ZM10.6 -1C10.8 -7.6 7.4 -11.6 2.4 -12C-2.6 -12.2 -5.6 -8.4 -5.2 -2.6C-5 4 -2.6 9.6 2.6 12.2C6.6 11 10.4 5.4 10.6 -1Z" fill="${c}" fill-rule="evenodd" stroke="${LN(c)}" stroke-width=".8"/><path d="M-5.2 -2.6C-5 4 -2.6 9.6 2.6 12.2" stroke="${SH(c)}" stroke-width="1.6" fill="none"/><path d="M-9 -12Q-2 -15.6 6 -14.6" stroke="${HI(c)}" stroke-width=".7" fill="none" opacity=".7"/>` },
    scarf: { hides: "all", back: c => S`<path d="M-13.2 -4C-14.4 -14 -6 -18.6 1 -18.2C9 -17.8 13.4 -12 13 -4C12 4 9 10 6 13L-6 16C-12 14 -14 8 -13.2 -4Z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-11 10L-15 20L-9 19L-7 13Z" fill="${c}" stroke="${LN(c)}" stroke-width=".7"/>`,
      front: c => S`<path d="M-12.4 -3C-13.4 -13 -6 -17.8 1 -17.6C8.8 -17.4 13 -12.4 12.6 -5.6C12.4 -3 11.8 -1.6 11.2 -.8C11 -6.6 7.6 -10.6 2.6 -10.8C-2.2 -11 -5.4 -7.6 -5.6 -2.4C-5.8 3.4 -3.6 8.6 .4 12.2C-2.6 13.6 -6.6 13.6 -9.4 11.6C-12 8.6 -12.8 3 -12.4 -3Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-5.6 -2.4C-5.8 3.4 -3.6 8.6 .4 12.2" stroke="${SH(c)}" stroke-width="1.4" fill="none"/><path d="M-1 12.4C1 11.6 3 12.2 4 13.6C2.4 15.6 -.4 15.6 -1.6 14Z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".6"/>${[[-8, -12], [-3, -14.6], [3, -14.8], [8, -12.6], [-10, -5], [-9.4, 2], [-7, 8]].map(([x, y]) => S`<circle cx="${x}" cy="${y}" r=".9" fill="${HI(c)}" opacity=".75"/>`).join("")}` },
    kepka: { hides: "top", front: c => S`<path d="M-12 -4.4C-12.6 -13.4 -5.4 -18 1.6 -17.4C8 -16.8 11.4 -13.2 12 -9.6L16.8 -8.4C17.4 -7 15.6 -6 11.6 -6.4L-11.6 -3.6Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-12 -4.4C-12.6 -13.4 -5.4 -18 1.6 -17.4C-3 -15.4 -8 -11 -9 -4Z" fill="${SH(c)}"/><path d="M11.8 -6.6L16.6 -7.8" stroke="${LN(c)}" stroke-width=".8"/>` },
    beanie: { hides: "top", front: c => S`<path d="M-12.2 -3.6C-13 -14 -6 -19 1 -18.6C8 -18.4 12.8 -14 12.6 -6.4Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-12.6 -5.6L12.8 -8.4L13 -5.2L-12.4 -2.4Z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".7"/><circle cx="-2" cy="-19" r="2.4" fill="${HI(c)}"/>` },
    cap: { hides: "top", front: c => S`<path d="M-11.8 -5C-12.4 -14 -5.4 -18 1.4 -17.6C7.6 -17.2 11.6 -13.6 12.2 -8.6L19 -7.4C19.6 -5.8 17 -5 12 -5.8Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-11.8 -5C-12.4 -14 -5.4 -18 1.4 -17.6C-3 -15 -7 -10 -8 -4.6Z" fill="${SH(c)}"/>` },
    beret: { hides: "top", front: c => S`<path d="M-12.6 -5.4C-14.4 -12.6 -6 -18.6 3 -17.8C10 -17 13 -13 11.4 -9.6C7 -8.6 -4 -7 -12.6 -5.4Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-11.8 -6.6Q0 -9.6 11 -9.4" stroke="${LN(c)}" stroke-width="1.4"/><circle cx="7.4" cy="-12.6" r="1.6" fill="#e8c35a"/>` },
    peaked: { hides: "top", front: c => S`<path d="M-11.4 -7C-13 -14 -6 -19.6 2 -19.4C9.6 -19 13.4 -15 12.4 -9.6L-11 -6.4Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-11.4 -8.6L12.4 -10.4L12.6 -7.6L-11 -5.8Z" fill="#1d1d22"/><path d="M8 -8.4L17.6 -6.4C17 -4.6 13 -4.6 9 -5.6Z" fill="#141416"/><circle cx="7.6" cy="-13.6" r="1.6" fill="#e8c35a"/>` },
    hardhat: { hides: "top", front: c => S`<path d="M-11.6 -6C-12 -15 -5 -19.4 1.6 -19C8.6 -18.6 12.8 -14 12.4 -7Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/><path d="M-13.4 -5.8L15.6 -7.6L15.4 -5.4L-13.2 -3.8Z" fill="${SH(c)}" stroke="${LN(c)}" stroke-width=".7"/><path d="M.4 -19L.2 -7" stroke="${HI(c)}" stroke-width="1.6"/>` },
    chef: { hides: "top", front: c => S`<path d="M-10.4 -6.6L-11.4 -16C-15 -18 -13 -25 -8 -23.6C-6 -28 2 -28 3.6 -24C8 -26 12.4 -21 9.6 -16.6L9.6 -7.6Z" fill="${c}" stroke="#b9b2a4" stroke-width=".8"/><path d="M-10.6 -9.6L9.8 -10.6" stroke="#b9b2a4" stroke-width=".7"/>` },
    surgcap: { hides: "top", front: c => S`<path d="M-11.8 -4.6C-12.6 -13.6 -6 -18 1 -17.6C8 -17.2 12.4 -13 12 -6.4Z" fill="${c}" stroke="${LN(c)}" stroke-width=".8"/>` },
    grad: { hides: "top", front: c => S`<path d="M-10.6 -11.4Q2 -8 10.6 -11.4L10.2 -7.6Q2 -5 -10.2 -7.6Z" fill="${c}"/><g data-f="cap"><path d="M-13 -13.2L1.4 -18.4L16.6 -13.6L2.4 -8.8Z" fill="${c}" stroke="${LN(c)}" stroke-width=".7"/><path d="M1.6 -13.6L12 -7" stroke="#f3c770" stroke-width=".7"/><circle cx="12" cy="-6.6" r=".9" fill="#f3c770"/></g>` },
    veil: { hides: "", back: c => S`<path d="M-6 -15C-16 -11 -18 8 -16 32C-9 36 -2 33 -1 28C-4 12 -3 -4 1 -15Z" fill="#ffffff" opacity=".55"/>`, front: c => S`<path d="M-8.4 -14.4Q1.6 -19 10 -13.8" stroke="#f3d6a0" stroke-width="1.6" fill="none"/>${[-4, 0, 4, 8].map(x => S`<circle cx="${x}" cy="${-16.2 + Math.abs(x - 2) * .14}" r=".8" fill="#fff6e0"/>`).join("")}` },
    bow: { hides: "", front: c => S`<path d="M-7 -12.8L-12 -15.8V-9.6ZM-7 -12.8L-2.4 -16.2V-9.8Z" fill="${c}" stroke="${LN(c)}" stroke-width=".6"/><circle cx="-7" cy="-12.8" r="1.3" fill="${SH(c)}"/>` },
    straw: { hides: "top", front: c => S`<ellipse cx="1" cy="-9.6" rx="19" ry="3.6" fill="${c}" stroke="${LN(c)}" stroke-width=".7"/><path d="M-9.6 -10C-10.6 -17 -4 -20.4 1.4 -20C7.6 -19.6 11 -16 10.4 -10Z" fill="${c}" stroke="${LN(c)}" stroke-width=".7"/><path d="M-9.8 -12.4L10.6 -12.6" stroke="#7c2f3a" stroke-width="1.6"/>` }
  };

  // ---------- the head (local: neck top at 0,0; face centre at hc) ----------
  function faceShape(f, chub) {
    const jw = { oval: 0, round: 1.2, square: 1.8, heart: -1, long: -.4 }[f] || 0, ch = { long: 1.1, round: -.6, heart: .4 }[f] || 0, c = chub * 1.8;
    return S`M-11 -2.6C-11.2 -10.6 -5.6 -15.8 .6 -15.8C7.4 -15.8 11.8 -10.8 11.7 -4.6C11.6 -2.6 10.7 -1.4 10.8 .4C${11 + c} ${2.6} ${10.8 + c} ${5 + c * .3} ${9.6 + jw * .3} ${7.6 + ch * .4}C${8.2 + jw * .4} ${10.6 + ch} ${6} ${13 + ch} ${3.6} ${13.2 + ch}C${1.6} ${13.3 + ch} ${-1.4} ${12.2 + ch} ${-3.6} ${10.4}C${-5.6 - jw * .5} ${8.6} ${-7.4} ${7.2} ${-8.6} ${6}C-10.6 4 -11 1.2 -11 -2.6Z`;
  }
  // eye (near N / far F): almond sclera clipped iris, lid line, crease; the lid group scales for blinks
  function eye(id, D, x, y, far, ck) {
    const ek = id.eyeSize * D.eyeK, eW = 2.75 * ek, eH = 2.1 * ek * (D.age > 70 ? .86 : 1), k = far ? "F" : "N";
    const alm = S`M${-eW} .2C${-eW * .7} ${-eH * 1.25} ${eW * .55} ${-eH * 1.32} ${eW} -.1C${eW * .62} ${eH * 1.05} ${-eW * .6} ${eH * 1.02} ${-eW} .2Z`;
    const ir = 1.95 * ek, cid = `rge${ck}${k}`, lw = D.F && D.age > 12 ? 1.25 : .95, oc = far ? eW : -eW, od = far ? 1 : -1;
    return S`<g transform="translate(${x} ${y})${far ? " scale(.72 1)" : ""}"><path d="M${-eW * .85} ${-eH * 1.55}Q0 ${-eH * 2.15} ${eW * .85} ${-eH * 1.45}" stroke="${LN(id.skin)}" stroke-width=".5" fill="none" opacity=".45"/><g data-f="lid${k}"><clipPath id="${cid}"><path d="${alm}"/></clipPath><path d="${alm}" fill="#fbf7f1"/><g clip-path="url(#${cid})"><g data-f="iris${k}"><circle r="${ir}" fill="${id.eye}"/><path d="M${-ir} 0A${ir} ${ir} 0 0 1 ${ir} 0Z" fill="${SH(id.eye)}"/><circle r="${ir}" fill="none" stroke="${LN(id.eye)}" stroke-width=".5"/><circle r="${.92 * ek}" fill="#120b08"/><circle cx="${.7 * ek}" cy="${-.75 * ek}" r="${.55 * ek}" fill="#fff"/><circle cx="${-.7 * ek}" cy="${.6 * ek}" r="${.25 * ek}" fill="#fff" opacity=".8"/></g><path d="M${-eW} .2C${-eW * .7} ${-eH * 1.25} ${eW * .55} ${-eH * 1.32} ${eW} -.1L${eW} ${-eH * .2}C${eW * .4} ${-eH * .9} ${-eW * .5} ${-eH * .85} ${-eW} ${eH * .1}Z" fill="#3b2440" opacity=".14"/></g><path d="M${-eW * .55} ${eH * .78}Q0 ${eH * 1.05} ${eW * .6} ${eH * .62}" stroke="${LN(id.skin)}" stroke-width=".4" fill="none" opacity=".5"/><path d="M${-eW - .3} .3C${-eW * .7} ${-eH * 1.3} ${eW * .55} ${-eH * 1.38} ${eW + .3} -.2" stroke="#24150e" stroke-width="${lw}" fill="none" stroke-linecap="round"/>${id.lash && D.age > 10 ? S`<path d="M${oc} ${-.2}l${od * 1.3} -1.2M${oc - od * .6} ${-eH * .7}l${od * 1.1} -1.3" stroke="#24150e" stroke-width=".7" stroke-linecap="round"/>` : ""}</g><path data-f="lidc${k}" d="M0 0" fill="none" stroke="${LN(id.skin)}" stroke-width=".6" stroke-linecap="round"/></g>`;
  }
  function head(id, D, O) {
    const skin = D.pale ? mix(id.skin, "#d8d2c8", .35) : id.skin, ln = LN(skin), sh = SH(skin), hc = D.hc, k = D.hs * .9;
    const hair = mix(mix(id.hair, "#a9a5a0", Math.min(1, D.grey * 1.15)), "#ebe8e3", Math.max(0, D.grey - .6) * 1.6), hsh = SH(hair), hln = LN(hair);
    const hwr = HEADWEAR[O.head], hides = hwr ? hwr.hides : "";
    const styleName = D.age < 1.6 ? "baby" : D.bald > .55 && id.g === "k" ? "bald" : D.age < 13 && id.g === "q" ? id.kidHair : D.age < 11 ? id.kidHair : id.hairStyle;
    let st = HAIR_STYLES[styleName] || HAIR_STYLES.crew;
    if (D.bald > .2 && !st.bald && id.g === "k") st = { ...st, hl: "high", back: st.back && { ...st.back, len: Math.min(st.back.len, 6) } };
    const HP = hides === "all" ? {} : hairPaths(st), thin = D.bald > 0 && !st.bald ? 1 - D.bald * .4 : 1;
    const hp = (d, fill, extra = "") => d ? S`<path d="${d}" fill="${fill}" stroke="${hln}" stroke-width=".8" stroke-linejoin="round" opacity="${thin}"${extra}/>` : "";
    const ck = `${id.seed}a${Math.round(D.age)}`;
    // features
    const nose = [S`M6.2 -1.2C7 1.2 8.4 3 8.8 4.2C9.1 5.3 8.1 5.9 7 5.6`, S`M6.2 -1.4C7.2 1 8.9 3 9.3 4.4C9.6 5.6 8.4 6.2 7 5.8`, S`M6.4 -.8C7 1.4 8 3 8.3 4C8.5 4.9 7.8 5.4 7 5.2`][D.age < 6 ? 2 : id.nose];
    const noseG = D.age < 6 ? `transform="translate(7.6 4) scale(.62) translate(-7.6 -4)"` : "";
    const wr = D.wrink, wrinkles = wr > 0 ? S`<g stroke="${ln}" fill="none" stroke-width=".55" opacity="${wr * .75}" stroke-linecap="round"><path d="M-3.8 -1.4l-1.6 -.8M-3.8 .2l-1.8 .2"/><path d="M10 -1.2l1 -.6"/><path d="M6.2 6.2Q4.6 8 4.8 9.8M10 6Q10.6 7.6 10 9.2"/><path d="M-.6 -9.4Q3.6 -10.4 8 -9.4M.4 -7.8Q3.6 -8.6 7 -7.8"/><path d="M-2.2 2.2Q0 3 2.4 2.2M6.4 2Q7.6 2.6 9 2"/></g>` : "";
    const beardC = mix(id.hair, "#cfcac4", Math.min(1, D.grey * 1.2)), bl = LN(beardC);
    const BEARD = {
      stubble: S`<path d="M-7.4 3C-6.4 9.6 -1 13 3.6 13C7.8 12.6 10 8 10.2 4.4C8.6 6.6 7 7 5.6 6.6C4 7.6 1 7.4 -.4 5.6Z" fill="${beardC}" opacity=".22"/>`,
      mus: S`<path d="M2.4 7.4Q5 5.6 6.8 6.6Q8.6 5.6 10 7Q8.6 8.4 6.8 7.8Q4.6 8.6 2.4 7.4Z" fill="${beardC}" stroke="${bl}" stroke-width=".4"/>`,
      beard: S`<path d="M-7.6 2C-7.2 10 -2 14.2 3.6 14.2C8.4 13.8 10.8 9 10.4 3C9.4 6 8 7 7 6.6Q5 5.4 3 6.6C1.4 7.6 -1 6.6 -2 4.6Z" fill="${beardC}" stroke="${bl}" stroke-width=".5"/><path d="M3.2 9.8Q5.6 11 7.8 9.6" stroke="${bl}" stroke-width=".7" fill="none"/><path d="M2.4 7.4Q5 5.6 6.8 6.6Q8.6 5.6 10 7Q8.6 8.4 6.8 7.8Q4.6 8.6 2.4 7.4Z" fill="${beardC}"/>`,
      goatee: S`<path d="M3.4 10.4Q5.8 9.6 8.4 10.4Q8 13.4 5.8 13.6Q3.6 13.4 3.4 10.4Z" fill="${beardC}" stroke="${bl}" stroke-width=".4"/><path d="M2.6 7.4Q5 5.8 6.8 6.8Q8.6 5.8 9.8 7.2Q8.6 8.2 6.8 7.8Q4.6 8.4 2.6 7.4Z" fill="${beardC}"/>`,
      short: S`<path d="M-7.2 2.6C-6.8 9.4 -1.6 12.8 3.6 12.8C8 12.4 10.2 8.4 10.2 4C9 6.4 7.6 7.2 6.4 6.8Q4.6 6 2.8 6.8C1 7.6 -1.2 6.6 -2.2 4.6Z" fill="${beardC}" opacity=".85"/>`
    };
    const beard = D.age >= 18 && BEARD[id.beard] ? BEARD[id.beard] : "";
    const gl = D.glasses && D.age >= 8 ? S`<g fill="rgba(220,235,245,.2)" stroke="#2b1f18" stroke-width=".8"><rect x="-3.4" y="-3.4" width="7" height="5.4" rx="2.2"/><rect x="6" y="-3.6" width="4.8" height="5.4" rx="2"/><path d="M3.6 -1.6Q4.8 -2.6 6 -1.8M-3.4 -1.6L-6.4 -2.4"/></g>` : "";
    const freck = id.freckles ? S`<g fill="${LN(skin)}" opacity=".35">${[[1.4, 2.4], [2.8, 3], [7.6, 2.4], [8.6, 3.2], [4.4, 1.6]].map(([x, y]) => S`<circle cx="${x}" cy="${y}" r=".34"/>`).join("")}</g>` : "";
    const mole = id.mole && D.age > 10 ? S`<circle cx="${id.mole[0] + 4}" cy="${id.mole[1] + 7}" r=".4" fill="${LN(skin)}"/>` : "";
    const babyCheek = D.chub > .2 ? S`<ellipse cx="8" cy="5" rx="2.8" ry="2" fill="#f08a7a" opacity="${.2 * D.chub}"/>` : "";
    const cheeks = S`<ellipse cx="0" cy="4.6" rx="3" ry="1.7" fill="#ec7f72" opacity="${D.F || D.age < 13 ? .16 : .08}"/><ellipse cx="9" cy="4.4" rx="1.6" ry="1.4" fill="#ec7f72" opacity="${D.F || D.age < 13 ? .14 : .07}"/>`;
    const G = S`<g transform="translate(${hc[0]} ${hc[1]}) scale(${k})">`;
    const hwc = O.c.head;
    // back layer: hair mass, pony/bun behind, headwear drape, veil
    const hb = `${G}${hwr && hwr.back ? hwr.back(hwc) : ""}${hides !== "all" ? hp(HP.back, hsh) + hp(HP.backEx, hsh) : ""}</g>`;
    const ear = S`<g transform="translate(-5.8 1.2)"><path d="M-1.6 -3.2C-3.6 -3.4 -3.6 3 -1.4 3.6C.2 3.8 .8 2 .6 0C.4 -2 -.2 -3.2 -1.6 -3.2Z" fill="${skin}" stroke="${ln}" stroke-width=".7"/><path d="M-1.2 -1.6Q-2.4 0 -1 1.8" stroke="${ln}" stroke-width=".55" fill="none"/></g>`;
    const skull = faceShape(id.face, D.chub);
    const faceShadow = S`<path d="M-11 -2.6C-11 1.2 -10.6 4 -8.6 6C-7.4 7.2 -5.6 8.6 -3.6 10.4C-1.4 12.2 1.6 13.3 3.6 13.2C1 12 -1.8 9.8 -3.6 7C-5 4.6 -5.6 1 -5.4 -2.6C-5.2 -6 -7 -9 -9.4 -9.6Z" fill="${sh}"/>`;
    const capFront = hides === "all" ? "" : hides === "top" ? hp(HP.lock, hair) + hp(HP.lockEx, hair) : hp(HP.front, hair) + hp(HP.frontEx, hair) + hp(HP.lock, hair) + hp(HP.lockEx, hair);
    const hairHi = hides || !HP.front || st.bald || st.baby ? "" : S`<path d="M-4 -12.6Q2 -15.6 8.4 -12.8" stroke="${HI(hair)}" stroke-width="${st.shine ? 1.6 : 1.1}" fill="none" opacity=".55" stroke-linecap="round"/><path d="M-6.4 -9Q-2 -11.2 3 -10.6" stroke="${hsh}" stroke-width=".6" fill="none" opacity=".8"/>`;
    const sideHair = hides === "top" && HP.front && !st.bald ? hp(smooth([[-3.8, -4.4], [-4, 1.4], [-5, 1.6], [-5.4, -3], [-9, -3.6], [-10.4, 2], [-10, 4.6], [-11.6, -4.6]]) + "Z", hair) : "";
    const hd = `${G}${hides === "all" ? "" : ""}<path d="${skull}" fill="${skin}"/>${faceShadow}<path class="rl" d="M10.4 -9.4C11.6 -7 11.8 -5 11.6 -3.6"/><path d="${skull}" fill="none" stroke="${ln}" stroke-width=".9" stroke-linejoin="round"/>${st.ears || hides === "all" ? "" : ear}${wrinkles}${freck}${mole}${cheeks}
<g data-f="feat">${babyCheek}<ellipse data-f="blush" cx="0" cy="4.4" rx="3.4" ry="1.8" fill="#e85d62" opacity="0"/><ellipse data-f="blush2" cx="9" cy="4.4" rx="1.8" ry="1.5" fill="#e85d62" opacity="0"/>
${eye(id, D, .4, -.4, false, ck)}${eye(id, D, 7.6, -.6, true, ck)}<g transform="translate(.4 -4.8)"><path data-f="browN" d="M-2.8 .4Q0 -1.2 2.8 0" stroke="${D.age < 2 ? HI(hair) : mix(hln, "#d8d4cf", D.grey * .7)}" stroke-width="${id.browW * (D.age < 6 ? .7 : 1)}" fill="none" stroke-linecap="round"/></g><g transform="translate(7.8 -5) scale(.72 1)"><path data-f="browF" d="M-2.8 .4Q0 -1.2 2.8 0" stroke="${D.age < 2 ? HI(hair) : mix(hln, "#d8d4cf", D.grey * .7)}" stroke-width="${id.browW * .9 * (D.age < 6 ? .7 : 1)}" fill="none" stroke-linecap="round"/></g>
<g ${noseG}><path d="${nose}C6.4 5.5 5.8 5.2 5.6 4.8" fill="${sh}" opacity=".35"/><path d="${nose}" stroke="${ln}" stroke-width=".85" fill="none" stroke-linecap="round"/><path d="M5.6 5.2Q6.2 5.9 7 5.6" stroke="${ln}" stroke-width=".6" fill="none"/></g>
${beard}<path data-f="mouth" d="M3 8.6Q5 9.4 7.4 8.6" fill="#6e2a2c" stroke="${mix(skin, "#6e2a2c", .55)}" stroke-width=".8" stroke-linejoin="round"/><ellipse data-f="tongue" cx="5" cy="10" rx="1.6" ry=".9" fill="#d0626a" opacity="0"/><path data-f="teeth" d="M0 0" fill="#fff" opacity="0"/><path d="M4 11.2Q5.2 11.7 6.4 11.2" stroke="${sh}" stroke-width=".7" fill="none" opacity=".6"/>
<g data-f="tears" opacity="0"><path data-f="tearN" d="M.6 1.6Q1.4 4.6 .8 7.4" stroke="#9fd0f0" stroke-width="1" fill="none" opacity=".9"/><path data-f="tearF" d="M7.8 1.4Q8.4 4 8 6.4" stroke="#9fd0f0" stroke-width=".8" fill="none" opacity=".8"/><circle data-f="drop" cx="1" cy="6" r=".9" fill="#bfe3ff"/></g>${gl}</g>
${sideHair}${capFront}${hairHi}${hwr ? hwr.front(hwc) : ""}${O.head === "veil" || O.head === "bow" ? "" : ""}</g>`;
    return [hb, hd];
  }

  // ---------- the skeleton ----------
  // [name, parent, offset fn (D) → [x,y]]. 3/4 view: near shoulder/hip on screen-left, far ones peek out at the front.
  const BONES = [
    ["pel", null, D => [0, -(D.thigh + D.shin + D.ankle)]], ["sp", "pel", D => [0, -D.hip]], ["ch", "sp", D => [0, -D.spine]],
    ["nk", "ch", D => [1, -D.chest + .5]], ["hd", "nk", D => [0, -D.neck]],
    ["uaF", "ch", D => [D.shW * .5, -D.chest + 3.4]], ["faF", "uaF", D => [0, D.ua]], ["hnF", "faF", D => [0, D.fa]],
    ["uaN", "ch", D => [-D.shW * .62, -D.chest + 3.2]], ["faN", "uaN", D => [0, D.ua]], ["hnN", "faN", D => [0, D.fa]],
    ["thF", "pel", D => [D.hipW * .44, 4]], ["shF", "thF", D => [0, D.thigh]], ["ftF", "shF", D => [0, D.shin]],
    ["thN", "pel", D => [-D.hipW * .5, 4]], ["shN", "thN", D => [0, D.thigh]], ["ftN", "shN", D => [0, D.shin]]
  ];
  const ORDER = ["hnF", "faF", "uaF", "propF", "ftF", "shF", "thF", "ftN", "shN", "thN", "pel", "bk", "hb", "ch", "nk", "col", "hd", "hnN", "faN", "propN", "uaN"];
  // joint limits (quality guard): no elbow bends backwards, no knee forwards, no broken necks
  const LIM = { sp: [-45, 35], ch: [-30, 30], nk: [-35, 40], hd: [-40, 40], uaF: [-200, 70], uaN: [-200, 70], faF: [-155, 4], faN: [-155, 4], hnF: [-60, 60], hnN: [-60, 60], thF: [-120, 60], thN: [-120, 60], shF: [-4, 155], shN: [-4, 155], ftF: [-40, 60], ftN: [-40, 60], pel: [-90, 90] };

  // garment part renderers that plugins may extend (ANIM.registerPart): slot → name → fn(G, D, O) → svg
  const PARTS = { top: TOPS_DRAW, outer: OUTER_DRAW, acc: ACC_DRAW, head: HEADWEAR, shoe: SHOE };

  function parts(id, D, O) {
    const sk = D.pale ? mix(id.skin, "#d8d2c8", .35) : id.skin; SKIN_OF = () => sk;
    const c = O.c, slv = O.outer && O.outer !== "vest" && O.outer !== "hivis" && O.outer !== "apron" ? (O.outer === "gradgown" ? "long" : O.outerSleeve || "long") : O.sleeve || "short";
    const armC = O.outer && O.outer !== "vest" && O.outer !== "hivis" && O.outer !== "apron" ? c.outer : O.top === "dress" || O.top === "gown" ? c.skirt || c.top : c.top;
    const cuffC = O.outer === "blazer" ? c.top2 : null;
    const dk = (col, far) => far ? mix(col, "#3b2440", .16) : col;
    const arm = far => {
      const cc = dk(armC, far), ss = dk(sk, far);
      const ua = slv === "none" ? limb(D.ua, D.armW * .9, D.foreW * .98, ss, { bul: .08 })
        : slv === "short" || slv === "cap" ? limb(D.ua, D.armW * .9, D.foreW * .98, ss, { bul: .08 }) + sleeveCap(D.ua * (slv === "cap" ? .32 : .52), D.armW, cc)
        : limb(D.ua, D.armW * 1.06, D.foreW * 1.12, cc, { bul: .04 });
      const fa = slv === "long" ? limb(D.fa, D.foreW * 1.08, D.foreW * .86, cc, { hem: 2.4 }) + (cuffC ? S`<path d="M${-D.foreW * .42} ${D.fa - .4}h${D.foreW * .84}v1.4h${-D.foreW * .84}z" fill="${dk(cuffC, far)}"/>` : "")
        : slv === "rolled" ? limb(D.fa, D.foreW, D.foreW * .64, ss) + S`<path d="M${-D.foreW * .56} -.6h${D.foreW * 1.12}v3.4h${-D.foreW * 1.12}z" fill="${cc}" stroke="${LN(cc)}" stroke-width=".6"/>`
        : limb(D.fa, D.foreW, D.foreW * .64, ss);
      return [ua, fa, hand(D, sk, far)];
    };
    const tights = O.tights, legSkin = tights || sk;
    const leg = far => {
      const b = O.bottom, bc = dk(c.bottom || c.top, far), ls = dk(legSkin, far);
      let th, sh;
      if (b && b !== "shorts") { th = limb(D.thigh, D.thighW, D.shinW * 1.1, bc, { bul: .03 }); sh = limb(D.shin, D.shinW * 1.08, D.shinW * (b === "jeans" || b === "uniform" ? .96 : .9), bc, { hem: b === "track" ? 2 : 0 }); }
      else { th = limb(D.thigh, D.thighW * .94, D.shinW * 1.02, ls, { bul: .05 }) + (b === "shorts" ? limb(D.thigh * .56, D.thighW * 1.06, D.thighW * 1.02, bc, { hem: 1.4 }) : ""); sh = limb(D.shin, D.shinW * .98, D.shinW * .56, ls, { bul: .12 }); }
      return [th, sh, foot(D, O.shoe, c.shoe, far)];
    };
    const [hb, hd] = head(id, D, O), [uaF, faF, hnF] = arm(1), [uaN, faN, hnN] = arm(0), [thF, shF, ftF] = leg(1), [thN, shN, ftN] = leg(0);
    const nw = 6.6 * D.W, nl = D.neck;
    const neck = S`<path d="M${-nw / 2} 1.5L${-nw * .46} ${-nl - 2.4}L${nw * .46} ${-nl - 2.4}L${nw / 2} 1.5Z" fill="${sk}"/><path d="M${-nw * .46} ${-nl - 2.4}L${nw * .46} ${-nl - 2.4}L${nw * .48} ${-nl * .35}Q0 ${-nl * .05} ${-nw * .48} ${-nl * .5}Z" fill="${SH(sk)}"/><path d="M${-nw / 2} 1.5L${-nw * .46} ${-nl - 2.4}M${nw * .46} ${-nl - 2.4}L${nw / 2} 1.5" stroke="${LN(sk)}" stroke-width=".8"/>`;
    return { uaF, faF, hnF, thF, shF, ftF, thN, shN, ftN, pel: hips(id, D, O), bk: backItems(id, D, O), ch: torso(id, D, O), nk: neck, col: collar(id, D, O), hb, hd, faN, hnN, uaN, propF: "", propN: "" };
  }
  // ---------- props held in a hand (local: palm) ----------
  const PROPS = {
    phone: `<rect x="-1.6" y="3" width="5" height="8.6" rx="1.1" fill="#1d2228" stroke="#090b0e" stroke-width=".5"/><rect x="-1" y="3.8" width="3.8" height="6.6" rx=".6" fill="#5b8fbf"/>`,
    cup: `<path d="M-1 4h6.4l-.8 6.6h-4.8z" fill="#f3efe8" stroke="#a99c8c" stroke-width=".5"/><path d="M5.4 5.6q2 0 1.6 2t-2 1.4" stroke="#a99c8c" stroke-width=".7" fill="none"/>`,
    tea: `<path d="M0 3.2q-1 3.2 .8 5q-1.2 1.6 .2 3.4h4q1.4-1.8 .2-3.4q1.8-1.8 .8-5z" fill="#b5542a" stroke="#f3c770" stroke-width=".5" opacity=".95"/><ellipse cx="3" cy="11.8" rx="3.6" ry=".9" fill="#d8c8a8"/>`,
    book: `<path d="M-4 3h12v9h-12z" fill="#7c2f3a" stroke="#4a1a22" stroke-width=".5"/><path d="M2 3v9" stroke="#f3e9da" stroke-width=".9"/>`,
    spoon: `<path d="M1 2l1.2 9" stroke="#c8c8cc" stroke-width=".9"/><ellipse cx="2.4" cy="12" rx="1.3" ry="1.8" fill="#c8c8cc"/>`,
    flowers: `<path d="M1 4l2 10M1 4l-2 9M1 4l4 8" stroke="#3d6b4f" stroke-width=".8"/>${[[-2, 1], [2, 0], [5, 2], [0, -2], [3, -3]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2" fill="${["#e05a6a", "#f3c770", "#f2f0ea", "#e05a6a", "#d98ab5"][i]}"/>`).join("")}`,
    bag: `<rect x="-5" y="8" width="13" height="14" rx="2" fill="#6b4a33" stroke="#3b2618" stroke-width=".6"/><path d="M-1 8q2-5 5 0" stroke="#3b2618" stroke-width="1" fill="none"/>`,
    box: `<rect x="-10" y="-2" width="20" height="15" fill="#c9a46a" stroke="#8a6a3a" stroke-width=".7"/><path d="M-10 3h20" stroke="#8a6a3a" stroke-width=".5"/>`,
    glass: `<path d="M0 2h5l-.6 8h-3.8z" fill="#e9f3f7" opacity=".7" stroke="#9ab" stroke-width=".4"/><path d="M.4 5.4h4.2l-.4 4.4h-3.4z" fill="#b5383a" opacity=".8"/>`,
    pen: `<path d="M0 3l3 8" stroke="#2a3b5a" stroke-width="1.1"/>`,
    cap: `<path d="M-5 0l6-2.4 6.6 2.2-6 2z" fill="#1d2240"/>`,
    ball: `<circle cx="2" cy="9" r="4.6" fill="#e05a3a" stroke="#8a2a1a" stroke-width=".5"/><path d="M-2.4 9h8.8" stroke="#f3e9da" stroke-width=".7"/>`,
    photo: `<rect x="-3" y="2" width="9" height="7" fill="#f3e9da" stroke="#8a7a6a" stroke-width=".5"/><rect x="-2" y="3" width="7" height="4.6" fill="#a08060"/>`,
    rattle: `<path d="M1 3l1 6" stroke="#e8c070" stroke-width="1"/><circle cx="2.4" cy="10.6" r="2.4" fill="#f08a9a"/>`,
    torch: `<path d="M1 3l1.4 10" stroke="#5a3b24" stroke-width="1.4"/><path d="M1 3q-2-3 1-6q1 2 2 1q1 3-3 5z" fill="#f3a53b"/>`,
    suitcase: `<rect x="-6" y="9" width="14" height="11" rx="1.6" fill="#3d5a7a" stroke="#1d2a3a" stroke-width=".6"/><path d="M-1 9v-3h4v3" stroke="#1d2a3a" stroke-width="1" fill="none"/>`,
    tray: `<path d="M-8 3h20" stroke="#b98a57" stroke-width="1.6"/><path d="M-4 3q-1-4 1-5h2q2 1 1 5M5 3q-1-4 1-5h2q2 1 1 5" fill="#b5542a"/>`
  };


  // ---------- 2D matrices ----------
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const TR = (x, y, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, x, y]; };
  const mstr = m => `matrix(${m.map(v => Math.round(v * 1000) / 1000).join(" ")})`;

  // world transforms for a pose: pose = {x, y, dir, s, pelY, pelX, <bone>: deg}
  function solve(D, pose) {
    const W = {}, root = [pose.dir * (pose.s || 1), 0, 0, pose.s || 1, pose.x || 0, pose.y || 0];
    for (const [n, par, off] of BONES) {
      let [ox, oy] = off(D); if (n === "pel") { ox += (pose.pelX || 0) * D.L; oy += (pose.pelY || 0) * D.L; }
      const L = LIM[n], a = cl(pose[n] || 0, L ? L[0] : -360, L ? L[1] : 360);
      W[n] = mul(par ? W[par] : root, TR(ox, oy, a));
    }
    W.hb = W.hd; W.bk = W.col = W.ch;
    W.propN = mul(W.hnN, TR(0, 0, pose.propNr || 0)); W.propF = mul(W.hnF, TR(0, 0, pose.propFr || 0));
    return W;
  }

  // ---------- build / bind / apply ----------
  // ctx: {identity, kin, fam, outfit (old kind or outfit id), context, season, year, role, job, cls, wealth}
  function prepare(person, ctx = {}) {
    const id = ctx.identity || identity(person, ctx), D = dims(id, person.age ?? 30);
    D.pale = person.alive !== false && person.st && (person.st.health ?? 100) < 30;
    D.hc = [2.2, -11.4 * D.hs];
    const O = outfit(id, D, ctx.outfit, { ...ctx, person });
    return { id, D, O, P: parts(id, D, O) };
  }
  // the whole character as an SVG <g> string, posed (used for static output and as the DOM to animate)
  function svg(C, pose, face) {
    const W = solve(C.D, pose);
    const sh = S`<ellipse data-b="shadow" cx="${pose.x || 0}" cy="${(pose.y || 0) + .5}" rx="${15 * C.D.W * (pose.s || 1)}" ry="${2.8 * (pose.s || 1)}" fill="#1b1020" opacity=".22"/>`;
    const g = ORDER.map(n => `<g data-b="${n}" transform="${mstr(W[n])}">${n === "propN" ? PROPS[pose.propN] || "" : n === "propF" ? PROPS[pose.propF] || "" : C.P[n]}</g>`).join("");
    const out = `<g class="rg" data-id="${C.id.seed}">${sh}${g}</g>`;
    return face ? out.replace(/<g data-f="feat">/, `<g data-f="feat" transform="${featT(face)}">`) : out;
  }
  const featT = f => `translate(${f1((f.ht || 0) * 2.4)} ${f1((f.nod || 0) * 1)})`;
  function bind(gEl) {
    const R = { root: gEl, b: {}, f: {}, last: {}, props: { propN: "", propF: "" } };
    gEl.querySelectorAll("[data-b]").forEach(e => R.b[e.getAttribute("data-b")] = e);
    gEl.querySelectorAll("[data-f]").forEach(e => R.f[e.getAttribute("data-f")] = e);
    return R;
  }
  let KEY = 0;
  const setA = (R, el, k, v) => { if (!el) return; const key = k + (el.__k || (el.__k = ++KEY)); if (R.last[key] !== v) { R.last[key] = v; el.setAttribute(k, v); } };
  // mouth path from face params (sm: smile -1..1, op: open 0..1, oo: rounded "o" 0..1, smirk, w: width). 3/4: the near
  // half of the mouth is wider than the far half.
  function mouthPath(f, lips) {
    const sm = f.sm || 0, op = cl(f.op || 0, 0, 1), oo = cl(f.oo || 0, 0, 1), w = 2.7 * lips * (1 - oo * .45) * (1 + Math.max(0, sm) * .2) * (f.w || 1), cx = 5.2, cy = 8.7, wl = w * 1.12, wr = w * .78;
    const ly = cy - sm * 1.4, ry = cy - sm * 1.5 - (f.smirk || 0) * 1.2, up = cy - op * .7 - Math.max(0, sm) * .3, dn = cy + op * 4 + Math.max(0, sm) * 1.2 * (op > .05 ? 1 : .55) - Math.max(0, -sm) * .8 + oo * 1.6;
    const open = op > .12;
    return { d: S`M${cx - wl} ${ly}Q${cx} ${up - .4} ${cx + wr} ${ry}Q${cx} ${dn + .5} ${cx - wl} ${ly}Z`, teeth: open && sm > .15 ? S`M${cx - wl * .72} ${ly + .25}Q${cx} ${up + .1} ${cx + wr * .72} ${ry + .25}L${cx + wr * .6} ${ry + .9}Q${cx} ${up + 1.3} ${cx - wl * .6} ${ly + .9}Z` : "M0 0", to: open && sm > .15 ? .95 : 0, ty: (dn + up) / 2 + op * 1.2, tg: op > .3 ? .9 : 0 };
  }
  function apply(R, C, pose, face, t) {
    const W = solve(C.D, pose);
    for (const n of ORDER) { const el = R.b[n]; if (el) setA(R, el, "transform", mstr(W[n])); }
    // contact shadow: follows the feet, shrinks and fades in the air, widens when lying
    const s = pose.s || 1, lift = Math.max(0, -(pose.pelY || 0)) * C.D.L, k = 1 / (1 + lift / 16), lying = Math.abs(pose.pel || 0) > 45;
    setA(R, R.b.shadow, "cx", f1(pose.x || 0)); setA(R, R.b.shadow, "cy", f1((pose.y || 0) + .5));
    setA(R, R.b.shadow, "rx", f1(15 * C.D.W * s * k * (lying ? 2.2 : 1))); setA(R, R.b.shadow, "opacity", f1(.22 * k));
    for (const p of ["propN", "propF"]) if ((pose[p] || "") !== R.props[p] && R.b[p]) { R.props[p] = pose[p] || ""; R.b[p].innerHTML = PROPS[pose[p]] || ""; }
    // the skirt follows the thighs (sitting folds it forward, walking swings it)
    if (R.f.skirt) { const a = cl(((pose.thN || 0) + (pose.thF || 0)) / 2, -95, 40), sp = Math.min(.5, Math.abs((pose.thN || 0) - (pose.thF || 0)) / 140); const fold = cl((-a - 25) / 45, 0, 1), ky = lerp(1, C.O.skirtK || 1, fold); setA(R, R.f.skirt, "transform", `rotate(${f1(a * .92)}) scale(${f1(1 + sp)} ${f1(ky)})`); }
    if (!face) return;
    const F = R.f, lid = cl(face.lid ?? 1, 0, 1.35), bl = face.blink || 0, open = cl(lid * (1 - bl), .04, 1.35);
    for (const sd of ["N", "F"]) {
      setA(R, F["lid" + sd], "transform", `scale(1 ${f1(Math.min(1.12, open))})`);
      setA(R, F["iris" + sd], "transform", `translate(${f1(cl(face.gx || 0, -1, 1) * 1.1)} ${f1(cl(face.gy || 0, -1, 1) * .8)})`);
      const bi = face.bi || 0, bu = (face.bu || 0) + (sd === "N" ? (face.bq || 0) : 0), iu = bi * 1.5, ou = -bi * .35; // inner raise (+sad/fear, -anger)
      // the near brow's inner end is on its right (+x), the far brow's inner end on its left
      const ly = .4 - bu * 1.4 - (sd === "N" ? ou : iu), ry = -bu * 1.4 - (sd === "N" ? iu : ou);
      setA(R, F["brow" + sd], "d", `M-2.8 ${f1(ly)}Q0 ${f1(Math.min(ly, ry) - 1.3 - Math.max(0, bu) * .3)} 2.8 ${f1(ry)}`);
      // cheeks pushing the lower lids up when smiling (Duchenne smile) or squinting
      const ch = Math.max((face.sm || 0) * (face.op || 0) > .1 || (face.sm || 0) > .6 ? Math.max(0, (face.sm || 0) - .3) : 0, face.sq || 0);
      setA(R, F["lidc" + sd], "d", ch > .05 ? `M-2.4 ${f1(2.7 - ch * .8)}Q0 ${f1(1.7 - ch * 1.3)} 2.4 ${f1(2.7 - ch * .8)}` : "M0 0");
    }
    const m = mouthPath(face, C.id.lips);
    setA(R, F.mouth, "d", m.d); setA(R, F.teeth, "d", m.teeth); setA(R, F.teeth, "opacity", m.to);
    setA(R, F.tongue, "opacity", m.tg); if (m.tg) setA(R, F.tongue, "cy", f1(m.ty));
    setA(R, F.blush, "opacity", f1(cl(face.bl || 0, 0, 1) * .5)); setA(R, F.blush2, "opacity", f1(cl(face.bl || 0, 0, 1) * .4));
    const tr = cl(face.tr || 0, 0, 1); setA(R, F.tears, "opacity", f1(tr));
    if (tr > .02) { const q = ((t || 0) * .9) % 1; setA(R, F.drop, "cy", f1(5 + q * 7)); setA(R, F.drop, "opacity", f1(1 - q)); }
    setA(R, F.feat, "transform", featT(face));
  }
  return { identity, dims, stageOf, outfit, prepare, svg, bind, apply, solve, parts, PROPS, PARTS, HAIR_STYLES, M_HAIR, F_HAIR, LIM, BONES, ORDER, hash: H, rng, mix, shade, SH, LN, HI, S, cl, lerp, TOPS };
})();
if (typeof globalThis !== "undefined") globalThis.Rig = Rig;
