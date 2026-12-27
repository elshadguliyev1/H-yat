// ================= Canlı personajlar · 1. SKELET (rig) =================
// Layered SVG characters on a reusable 2D skeleton, drawn here (no image files, no libraries).
//  · Identity agent  — one deterministic look per person (seed = person id): skin, face shape, eyes, brows, nose,
//    hair style/colour, facial hair, clothes, body type. Family members share the family palette (resemblance).
//  · Aging agent     — continuous age morph (baby → elderly): head/body proportions, posture, greying, hair loss, wrinkles.
//  · Child development agent — baby/toddler/child proportions, chubby cheeks, big eyes, small limbs, childish clothes.
// Bones (forward kinematics in JS, separate draw order like Spine/DragonBones):
//   root → pel → sp → ch → nk → hd ;  ch → uaF/uaN → faF/faN → hnF/hnN ;  pel → thF/thN → shF/shN → ftF/ftN
// Angles in degrees, 0 = rest (limbs hanging). The character faces right (3/4 view); dir = -1 mirrors it.
// Forward swing of a limb = negative angle. Knees bend positive, elbows negative.
"use strict";
const Rig = (() => {
  const H = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; };
  const hex = h => { if (h.length === 4) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
  const toHex = a => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const shade = (c, f) => f < 1 ? mix(c, "#1a0f0a", 1 - f) : mix(c, "#ffffff", f - 1);
  const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const f1 = v => Math.round(v * 100) / 100;

  // ---------- palettes ----------
  const SKIN = ["#f7dcc8", "#f0c9ab", "#e8b994", "#dcaa83", "#cd9772", "#b98260", "#9c6748"];
  const HAIR = ["#17110e", "#241811", "#3a2517", "#4f321f", "#6b4127", "#87512c", "#9c7146", "#c29a63"];
  const EYES = ["#2e1d12", "#4a2c17", "#5e3c1c", "#7a5a2a", "#56703f", "#4b6f98", "#6d7f8b"];
  const TOPS = ["#2f5d7c", "#7c2f3a", "#3d6b4f", "#c9a46a", "#5b4a7a", "#d9d2c3", "#2b2f3a", "#a8553a", "#4e7fa8", "#8c6a4f", "#d6866b", "#6b7f3a", "#e3b5a4", "#355070"];
  const BOTTOMS = ["#2b3445", "#3c3a38", "#4a5a6e", "#5e4b3c", "#1f2430", "#6b6255", "#2f3e57"];
  const SHOES = ["#2a1f19", "#3b2b20", "#1c1c20", "#6b4a33", "#d8d2c8"];
  const M_HAIR = ["short", "side", "curly", "buzz", "quiff", "wavy"], F_HAIR = ["long", "bob", "bun", "pony", "curlylong", "wavylong", "braid"];
  const FACE = ["oval", "round", "square", "heart", "long"];

  // ---------- Identity agent ----------
  // person = {id, name, g:'k'|'q', age, role, ...}; ctx = {fam (family seed), kin (true if blood family of the player)}
  function identity(person, ctx = {}) {
    const p = person || {}, seed = H(p.id || p.name || "x"), r = rng(seed), fr = rng(H("fam" + (ctx.fam || seed)));
    const g = p.g === "q" ? "q" : "k";
    const famSkin = Math.floor(fr() * 5) + 1, famHair = Math.floor(fr() * 5), famEye = Math.floor(fr() * 4);
    const kin = !!ctx.kin;
    const skinI = kin ? cl(famSkin + (r() < .3 ? (r() < .5 ? -1 : 1) : 0), 0, SKIN.length - 1) : cl(Math.floor(r() * r() * 3 + r() * 5), 0, SKIN.length - 1);
    const hairI = kin && r() < .7 ? famHair : Math.floor(r() * (r() < .85 ? 5 : HAIR.length));
    const eyeI = kin && r() < .6 ? famEye : Math.floor(r() * (r() < .8 ? 4 : EYES.length));
    const hs = g === "k" ? M_HAIR : F_HAIR;
    const id = {
      seed, g, name: p.name || "",
      skin: SKIN[skinI], hair: HAIR[hairI], eye: EYES[eyeI],
      face: FACE[Math.floor(r() * FACE.length)], hairStyle: hs[Math.floor(r() * hs.length)],
      eyeSize: .9 + r() * .25, browW: g === "k" ? 1.5 + r() * .5 : 1 + r() * .35, nose: Math.floor(r() * 3), lips: .85 + r() * .35,
      body: r() < .2 ? "slim" : r() < .8 ? "avg" : "broad", heightF: .94 + r() * .1,
      beard: g === "k" ? ["none", "none", "stubble", "mus", "beard", "none"][Math.floor(r() * 6)] : "none",
      top: TOPS[Math.floor(r() * TOPS.length)], top2: TOPS[Math.floor(r() * TOPS.length)], bottom: BOTTOMS[Math.floor(r() * BOTTOMS.length)], shoe: SHOES[Math.floor(r() * SHOES.length)],
      topStyle: g === "k" ? ["tee", "shirt", "sweater", "jacket"][Math.floor(r() * 4)] : ["blouse", "sweater", "dress", "tee", "cardigan"][Math.floor(r() * 5)],
      freckles: r() < .12, mole: r() < .2 ? [r() * 6 - 1, r() * 6 - 4] : null, glassesAge: r() < .12 ? 12 + Math.floor(r() * 40) : r() < .5 ? 55 + Math.floor(r() * 25) : 999,
      greyAge: 34 + Math.floor(r() * 18), baldAge: g === "k" && r() < .45 ? 32 + Math.floor(r() * 30) : 999, scarfOld: g === "q" && r() < .45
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
      glasses: age >= id.glassesAge, total: 0
    };
  }

  // ---------- outfits (scene can ask for "formal", "bride", "home", "sleep", "army", "grad", "winter") ----------
  function outfit(id, D, kind) {
    const o = { top: id.top, top2: id.top2, bottom: id.bottom, shoe: id.shoe, style: id.topStyle, skirt: id.topStyle === "dress" };
    if (D.age < 4) Object.assign(o, { style: "onesie", top: ["#f2c6c2", "#bcd6ea", "#f4e2a8", "#cfe3c3"][id.seed % 4], bottom: null, skirt: false });
    else if (D.age < 13) o.style = id.g === "q" && id.seed % 2 ? "dress" : "tee", o.skirt = o.style === "dress";
    if (kind === "formal") Object.assign(o, id.g === "q" ? { style: "dress", skirt: true, top: ["#7c2f3a", "#2f4f6f", "#5b3a6b", "#2e5a4a"][id.seed % 4] } : { style: "suit", top: "#24272f", top2: "#f4f1ea", bottom: "#24272f", shoe: "#141414" });
    if (kind === "bride") Object.assign(o, { style: "dress", skirt: true, long: true, top: "#fbf7f0", top2: "#e9dccb", shoe: "#f3ede4", veil: true });
    if (kind === "groom") Object.assign(o, { style: "suit", top: "#1b1d24", top2: "#ffffff", bottom: "#1b1d24", shoe: "#0e0e0e", tie: "#8b1e2b" });
    if (kind === "army") Object.assign(o, { style: "army", top: "#56603b", top2: "#434b2c", bottom: "#4b5433", shoe: "#1f1b16", skirt: false });
    if (kind === "grad") Object.assign(o, { gown: true, top: "#1d2240", cap: true });
    if (kind === "mourn") Object.assign(o, id.g === "q" ? { style: "dress", skirt: true, long: D.age > 30, top: "#22201f", top2: "#3a3634", shoe: "#141414", scarf: D.age > 25 ? "#1a1817" : o.scarf } : { style: "suit", top: "#1f1f22", top2: "#2b2b2e", bottom: "#1f1f22", shoe: "#111" });
    if (kind === "sleep") Object.assign(o, { style: "tee", top: "#b7c7d9", bottom: "#8ea3bb", skirt: false });
    if (kind === "winter") Object.assign(o, { coat: true, top2: o.top, top: ["#5a3a2a", "#2d3440", "#6b2d2d", "#3d4a3a"][id.seed % 4] });
    if (D.age >= 65 && id.scarfOld && !kind) o.scarf = ["#8a3b3b", "#3b4f8a", "#5a4a2a", "#2f2f2f"][id.seed % 4];
    return o;
  }

  // ---------- drawing parts (local coordinates of each bone) ----------
  // a tapered limb segment with rounded ends and an outline (w = top width, w2 = bottom width)
  const limb = (len, w, col, line, w2) => { w2 = w2 ?? w * .82; const a = w / 2, b = w2 / 2, L = f1(len);
    const d = `M${f1(-a)} 0C${f1(-a * 1.04)} ${f1(len * .35)} ${f1(-b * 1.08)} ${f1(len * .7)} ${f1(-b)} ${L}A${f1(b)} ${f1(b)} 0 0 0 ${f1(b)} ${L}C${f1(b * 1.1)} ${f1(len * .62)} ${f1(a * 1.08)} ${f1(len * .3)} ${f1(a)} 0A${f1(a)} ${f1(a)} 0 0 0 ${f1(-a)} 0Z`;
    return `<path d="${d}" fill="${col}" stroke="${line}" stroke-width=".9" stroke-linejoin="round"/><path d="M${f1(-a * .45)} ${f1(len * .1)}C${f1(-a * .6)} ${f1(len * .4)} ${f1(-b * .6)} ${f1(len * .7)} ${f1(-b * .45)} ${f1(len * .92)}" stroke="#000" stroke-opacity=".09" stroke-width="${f1(w * .3)}" fill="none" stroke-linecap="round"/>`; };
  function hand(D, skin, far) {
    const s = D.L * .95 + .1, ln = shade(skin, .72), c = far ? shade(skin, .9) : skin;
    return `<g transform="scale(${f1(s)})"><path d="M-3 -1C-3.6 3 -2.8 7.4 .4 8.4C3.2 9 4.2 6 3.8 3.2L3.6 -1Z" fill="${c}" stroke="${ln}" stroke-width=".8" stroke-linejoin="round"/><path d="M3.4 1.4C5.4 2 6 3.6 5 4.6C4.2 5.2 3.4 4.4 3.2 3.4" fill="${c}" stroke="${ln}" stroke-width=".7"/><path d="M-1.2 6.6L-1.2 8.4M.6 6.9L.6 8.8" stroke="${ln}" stroke-width=".45" opacity=".6"/></g>`;
  }
  function foot(D, col) {
    const s = D.L * .95 + .1, ln = shade(col, .6);
    return `<g transform="scale(${f1(s)})"><path d="M-4 -2.4C-4.6 1.8 -4 4.2 -2 4.4L11 4.4C13 4.4 13.4 2.6 12 1.4C10 -.2 6.4 -.6 3.6 -2.6Z" fill="${col}" stroke="${ln}" stroke-width=".9" stroke-linejoin="round"/><path d="M-3.6 3.4L12 3.4" stroke="${shade(col, 1.25)}" stroke-width=".9" opacity=".55"/></g>`;
  }
  function torso(id, D, O) {
    const sw = D.shW, ww = D.waistW, hw = D.hipW, top = -D.chest, bot = D.spine + D.hip + 2, c = O.top, ln = shade(c, .62), F = D.F && D.age >= 12;
    const bust = F ? `C${f1(sw + 1.8)} ${f1(top + D.chest * .35)} ${f1(ww + 2.4)} ${f1(top + D.chest * .62)} ${f1(ww)} ${f1(top + D.chest * .9)}` : `C${f1(sw + .6)} ${f1(top + D.chest * .4)} ${f1(ww + 1)} ${f1(top + D.chest * .7)} ${f1(ww)} ${f1(top + D.chest * .95)}`;
    const body = `M${f1(-sw + 1.5)} ${f1(top + 1)}C${f1(-sw * .4)} ${f1(top - 2.2)} ${f1(sw * .4)} ${f1(top - 2.2)} ${f1(sw - 1.2)} ${f1(top + .6)}C${f1(sw + 1)} ${f1(top + 2)} ${f1(sw + 1)} ${f1(top + 6)} ${f1(sw + .4)} ${f1(top + 8)}${bust}L${f1(hw + .6)} ${f1(bot)}L${f1(-hw - .4)} ${f1(bot)}L${f1(-ww - .6)} ${f1(top + D.chest * .95)}C${f1(-sw - .6)} ${f1(top + D.chest * .4)} ${f1(-sw - 1)} ${f1(top + 4)} ${f1(-sw + 1.5)} ${f1(top + 1)}Z`;
    let deco = "";
    const nk = `<path d="M-2.6 ${f1(top - .4)}Q.8 ${f1(top + 4.8)} 4.6 ${f1(top - .6)}" fill="${shade(id.skin, .93)}" stroke="${ln}" stroke-width=".8"/>`;
    if (O.style === "shirt" || O.style === "suit" || O.style === "army") deco += `<path d="M-3.4 ${f1(top - .6)}L.6 ${f1(top + 5.2)}L4.6 ${f1(top - .6)}L3 ${f1(top + 5)}L.6 ${f1(top + 3.4)}L-1.8 ${f1(top + 5)}Z" fill="${O.style === "shirt" ? shade(c, 1.15) : O.top2}" stroke="${ln}" stroke-width=".6"/><path d="M.6 ${f1(top + 5)}L.6 ${f1(bot - 2)}" stroke="${ln}" stroke-width=".6" opacity=".6"/>${[0, 1, 2].map(i => `<circle cx="1.6" cy="${f1(top + 8 + i * D.chest * .28)}" r=".55" fill="${ln}"/>`).join("")}`;
    else deco += nk;
    if (O.style === "suit") deco += `<path d="M-3 ${f1(top)}L.6 ${f1(top + 13)}L-1 ${f1(bot - 3)}M4.4 ${f1(top)}L.9 ${f1(top + 13)}" stroke="${shade(c, 1.4)}" stroke-width=".7" fill="none"/>${O.tie ? `<path d="M.1 ${f1(top + 4)}L1.4 ${f1(top + 4)}L2.2 ${f1(top + 15)}L.7 ${f1(top + 17)}L-.6 ${f1(top + 15)}Z" fill="${O.tie}"/>` : ""}`;
    if (O.style === "sweater") deco += `<path d="M${f1(-hw)} ${f1(bot - 2.4)}L${f1(hw)} ${f1(bot - 2.4)}" stroke="${ln}" stroke-width="1.2" opacity=".5"/>`;
    if (O.style === "jacket" || O.style === "cardigan") deco += `<path d="M${f1(-sw * .2)} ${f1(top)}L${f1(-sw * .05)} ${f1(bot)}M${f1(sw * .55)} ${f1(top)}L${f1(sw * .42)} ${f1(bot)}" stroke="${O.top2}" stroke-width="2.6" opacity=".9"/>`;
    if (O.style === "army") deco += `<path d="M${f1(-sw + 3)} ${f1(top + 9)}h5v3h-5zM${f1(sw - 6)} ${f1(top + 9)}h5v3h-5z" fill="${O.top2}"/>`;
    if (O.style === "onesie") deco += `<circle cx="1" cy="${f1(top + D.chest * .5)}" r="${f1(1.6 * D.W)}" fill="${shade(c, .8)}" opacity=".5"/>`;
    if (O.gown) deco += `<path d="M${f1(-sw - 1)} ${f1(top + 1)}L${f1(-hw - 5)} ${f1(bot + 26 * D.L)}L${f1(hw + 5)} ${f1(bot + 26 * D.L)}L${f1(sw + 1)} ${f1(top + 1)}Z" fill="${O.top}" opacity=".96"/>`;
    if (O.scarf) deco += `<path d="M-6 ${f1(top - 1)}Q1 ${f1(top + 7)} 7 ${f1(top - 1)}L6 ${f1(top + 8)}L1 ${f1(top + 15)}L-5 ${f1(top + 8)}Z" fill="${O.scarf}" opacity=".95"/>`;
    const shadow = `<path d="M${f1(-sw + 1)} ${f1(top + 3)}C${f1(-sw - .6)} ${f1(top + 10)} ${f1(-ww - 1)} ${f1(top + D.chest)} ${f1(-hw)} ${f1(bot)}L${f1(-hw + 4)} ${f1(bot)}C${f1(-ww + 3)} ${f1(top + D.chest)} ${f1(-sw + 4)} ${f1(top + 10)} ${f1(-sw + 3.4)} ${f1(top + 3)}Z" fill="#000" opacity=".1"/>`;
    return `<path d="${body}" fill="${c}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/>${shadow}${deco}`;
  }
  function hips(id, D, O) {
    const hw = D.hipW, c = O.skirt ? O.top : (O.bottom || O.top), ln = shade(c, .62);
    if (O.skirt) {
      const len = O.long ? D.thigh + D.shin + 2 : D.thigh * .78, fl = O.long ? 12 : 4;
      return `<path d="M${f1(-hw)} -5L${f1(hw + 1)} -5L${f1(hw + fl + 1)} ${f1(len)}Q0 ${f1(len + 3)} ${f1(-hw - fl)} ${f1(len)}Z" fill="${c}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/><path d="M${f1(-hw + 1)} 0L${f1(-hw - fl + 2)} ${f1(len - 1)}" stroke="#000" stroke-opacity=".1" stroke-width="3"/>${O.veil ? "" : ""}`;
    }
    return `<path d="M${f1(-hw)} -5L${f1(hw + 1)} -5Q${f1(hw + 2)} 4 ${f1(hw)} 9L${f1(-hw)} 9Q${f1(-hw - 1.4)} 2 ${f1(-hw)} -5Z" fill="${c}" stroke="${ln}" stroke-width="1.1"/><path d="M${f1(-hw)} -3.6L${f1(hw + 1)} -3.6" stroke="${shade(c, .5)}" stroke-width="1.2" opacity=".7"/>`;
  }

  // ---------- the head (local: neck top at 0,0; the face centre sits at hc) ----------
  const HAIR_BACK = {
    short: "", side: "", buzz: "", quiff: "", curly: "", wavy: "",
    long: "M-11.5 -4C-13 6 -12 16 -10 22C-4 24 2 23 6 21C8 14 9 6 8 2Z", bob: "M-11.6 -4C-12.6 3 -12 8 -10 10.5C-4 12 4 11.4 9 9.6C10 5 9.6 1 9 -2Z",
    bun: "", pony: "M-10 -6C-16 -4 -17 6 -15 16C-14 19 -11.6 18 -12 14C-12.6 8 -11 2 -9 -1Z", curlylong: "M-12.6 -6C-15 5 -13.4 15 -11 20C-6 23 2 22 8 19C11 12 11 4 9 0Z",
    wavylong: "M-12 -5C-14 4 -12 12 -12.6 19C-6 23 3 22 8 19.5C9.4 12 9.8 5 8.6 0Z", braid: "M-10 -4C-12 2 -11 7 -9.6 9Z"
  };
  const HAIR_FRONT = {
    short: "M-10.8 1.4C-12 -8 -7.4 -14.6 .4 -14.4C7.8 -14.2 11.6 -10 11 -4.4C9 -7.8 5.4 -8.6 2.4 -8.2C-.8 -8.8 -4.6 -8 -6.8 -5.6L-8.2 -1.6C-8.8 -.2 -9.8 .8 -10.8 1.4Z",
    side: "M-10.8 1.6C-12.4 -8.6 -7 -15.2 1 -14.8C8.6 -14.6 12.2 -9.6 11.4 -3.6C10.6 -6.6 8.4 -8.4 5.6 -8.8C2 -9.6 -1.6 -11 -3.6 -9.4C-5.6 -8 -7 -5 -8 -2C-8.8 -.4 -9.8 1 -10.8 1.6Z",
    buzz: "M-10.6 0C-11.4 -8.4 -6.8 -13.6 .4 -13.6C7.4 -13.6 11 -9.6 10.6 -4.6C7.6 -7.4 3 -8 -1 -7.8C-5 -7.2 -7.4 -4.6 -8.4 -1.8Z",
    quiff: "M-10.8 1.4C-12.4 -9 -7.6 -16.6 1.6 -17C8.4 -17.2 12.6 -13.2 11.6 -8.6C11 -6 9.6 -4.6 9 -4.2C8 -7.6 4.6 -8.6 1.4 -8.4C-2.4 -8.4 -5.6 -7 -7.4 -4.6L-8.6 -1.4C-9.2 0 -10 1 -10.8 1.4Z",
    curly: "M-11 2C-14 -2 -12.6 -8 -9.6 -10.6C-9 -14 -4.6 -16.2 -1 -15C2 -17 7 -16 8.6 -13C11.6 -12 12.6 -8.4 11.4 -5.6C10 -6 9 -7.4 7.6 -7.6C5.6 -9.4 2.4 -8.6 0 -9C-3 -8.4 -5.6 -7.4 -7 -5C-8.6 -4 -8.8 -1 -11 2Z",
    wavy: "M-10.8 1.8C-12.6 -8 -8 -15 .6 -15C8 -15.2 12.2 -11 11.6 -5.2C10.4 -7.4 8 -8 6.4 -7.2C4.6 -9 2 -9 .4 -8C-1.6 -9.2 -4.6 -8.6 -6.4 -6.2C-7.6 -4.6 -8.6 -1.6 -10.8 1.8Z",
    long: "M-11.4 4C-13.2 -7.6 -7.8 -15 .6 -15C8.6 -15 12.8 -10 11.6 -2.8C10.6 -6.4 7.6 -9.2 3.6 -9.8C1.6 -8.2 -1.4 -7 -4.6 -6.8C-7 -5 -8.6 -1 -9.2 4Z",
    bob: "M-11.6 6C-13.4 -7 -8 -15 .6 -15C9 -15 13 -9.4 11.4 -.4C10.2 -5 8 -8.2 4.6 -9.4C2 -7.6 -1.6 -6.6 -5 -6.6C-7.4 -4.6 -8.6 0 -9 5Z",
    bun: "M-10.8 2C-12.6 -8.4 -7.6 -14.6 .6 -14.6C8 -14.6 12 -10 11 -4C9.4 -7.6 6 -9 2.6 -8.6C-1 -9.4 -4.6 -8.4 -6.8 -6C-8.4 -4 -9.4 -1 -10.8 2ZM-9.4 -12.6C-12.2 -15 -10.6 -19.6 -6.8 -19.2C-3.4 -18.8 -2.8 -15.4 -5 -13.6Z",
    pony: "M-10.8 2C-12.6 -8.4 -7.6 -14.8 .6 -14.8C8 -14.8 12 -10 11 -4C9.4 -7.6 6 -9.2 2.6 -8.8C-1 -9.6 -4.6 -8.4 -6.8 -6C-8.4 -4 -9.4 -1 -10.8 2Z",
    curlylong: "M-12 5C-15 -1 -13.6 -9 -10 -11.6C-9 -15 -4.4 -16.6 -1 -15.6C2.4 -17 7.4 -15.8 9 -12.6C12.6 -11 13 -6 11.6 -2C10.6 -5 9 -7.4 6 -7.8C3.6 -9.6 .4 -8.4 -2.4 -8.2C-5.4 -7 -8 -4.6 -8.8 -.2C-9.4 2 -10.4 4 -12 5Z",
    wavylong: "M-11.6 4.4C-13.2 -7.6 -8 -15 .6 -15C8.6 -15 12.8 -10 11.8 -3.4C10.6 -6.8 8 -9 5.2 -9.2C2.4 -7.6 -1 -7.4 -3.8 -6.6C-6.6 -5 -8.6 -1.6 -9.6 3Z",
    braid: "M-10.8 2C-12.6 -8.4 -7.6 -14.8 .6 -14.8C8 -14.8 12 -10 11 -4C9.4 -7.6 6 -9.2 2.6 -8.8C-1 -9.6 -4.6 -8.4 -6.8 -6C-8.4 -4 -9.4 -1 -10.8 2Z"
  };
  function faceShape(f, chub) {
    const w = 9.6 + chub * 1.6, h = f === "long" ? 12.8 : f === "round" ? 11.4 : 12.2, jaw = f === "square" ? 2.4 : f === "heart" ? -.8 : f === "round" ? 1.6 : .8;
    const cx = 0, cy = 0, chin = 3.2;
    return `M${cx} ${-h}C${f1(w * 1.02)} ${-h} ${f1(w * 1.12)} ${f1(-h * .3)} ${f1(w)} ${f1(h * .12)}C${f1(w * .9)} ${f1(h * .62 + chub * 2)} ${f1(w * .3 + jaw + 2.6)} ${f1(h * .98)} ${f1(chin)} ${f1(h)}C${f1(-w * .2)} ${f1(h * 1.02)} ${f1(-w * .9 - jaw * .3)} ${f1(h * .7)} ${f1(-w)} ${f1(h * .05)}C${f1(-w * 1.05)} ${f1(-h * .6)} ${f1(-w * .6)} ${-h} ${cx} ${-h}Z`;
  }
  function head(id, D, O) {
    const skin = D.pale ? mix(id.skin, "#d8d2c8", .35) : id.skin, ln = shade(skin, .68), hc = D.hc;
    const hair = mix(mix(id.hair, "#a9a5a0", Math.min(1, D.grey * 1.15)), "#e9e6e1", Math.max(0, D.grey - .6) * 1.6), hl = shade(hair, .7);
    const bab = D.age < 2;
    const style = bab ? "baby" : D.bald > .55 && id.g === "k" ? "bald" : id.hairStyle;
    const scarf = O.scarf && id.g === "q";
    let back = scarf ? "" : (HAIR_BACK[style] || ""), front = scarf ? "" : HAIR_FRONT[style] || "";
    if (style === "bald") front = `M-10.6 1.4C-11.6 -3 -10.6 -6.4 -9 -8.2C-8 -5 -7.6 -2 -8.2 0Z`;
    if (style === "baby") front = `M-6 -11.8C-3 -14 2 -14.4 5 -12C2.6 -12.6 0 -12 -1.4 -10.4C-2.2 -12.2 -4 -12.4 -6 -11.8Z`;
    const thin = D.bald > 0 && style !== "bald" ? 1 - D.bald * .5 : 1;
    const ear = `<g transform="translate(-6.4 .6)"><ellipse rx="2.4" ry="3.3" fill="${skin}" stroke="${ln}" stroke-width=".8"/><path d="M-.6 -1.6Q1 -.6 -.2 1.4" stroke="${ln}" stroke-width=".6" fill="none"/></g>`;
    const cheekShade = `<path d="M-9.4 -2C-9.6 5 -5 10.6 1.2 12C-4.6 9 -7.4 4 -7.8 -2Z" fill="#000" opacity=".07"/>`;
    // eyes: 0,0 = eye centre; the lids scale (blink) and the iris moves (gaze)
    const ek = id.eyeSize * D.eyeK, eW = 2.45 * ek, eH = 1.95 * ek * (D.age > 70 ? .85 : 1);
    const eye = (x, far) => `<g transform="translate(${x} -1.4)${far ? " scale(.84 1)" : ""}"><g data-f="lid${far ? "F" : "N"}"><ellipse rx="${f1(eW)}" ry="${f1(eH)}" fill="#f6f1ea"/><g data-f="iris${far ? "F" : "N"}"><circle r="${f1(1.78 * ek)}" fill="${id.eye}"/><circle r="${f1(1.78 * ek)}" fill="none" stroke="${shade(id.eye, .55)}" stroke-width=".45"/><circle r="${f1(.86 * ek)}" fill="#0d0907"/><circle cx="${f1(.62 * ek)}" cy="${f1(-.66 * ek)}" r="${f1(.48 * ek)}" fill="#fff"/></g><path d="M${f1(-eW - .3)} 0C${f1(-eW * .6)} ${f1(-eH * 1.3)} ${f1(eW * .6)} ${f1(-eH * 1.35)} ${f1(eW + .3)} ${f1(-.2)}" stroke="#2a1a12" stroke-width="${D.F && D.age > 12 ? 1.15 : .85}" fill="none" stroke-linecap="round"/></g>${D.F && D.age > 12 ? `<path d="M${f1(eW)} ${f1(-.8)}l1 -1" stroke="#2a1a12" stroke-width=".7"/>` : ""}<path data-f="lidc${far ? "F" : "N"}" d="M0 0" fill="none" stroke="${shade(skin, .6)}" stroke-width=".6" stroke-linecap="round"/></g>`;
    const brow = (x, far) => `<g transform="translate(${x} -5.2)"><path data-f="brow${far ? "F" : "N"}" d="M-2.8 .4Q0 -1.2 2.8 0" stroke="${D.age < 2 ? shade(hair, 1.3) : mix(hl, "#d8d4cf", D.grey * .7)}" stroke-width="${f1(id.browW * (far ? .85 : 1) * (D.age < 6 ? .7 : 1))}" fill="none" stroke-linecap="round"/></g>`;
    const nose = [`M2.6 -1.4Q4.6 3 3.8 4.2Q2.8 4.8 1.8 4.4`, `M2.8 -1.6Q5.2 2.6 4.2 4.4Q3 5 1.6 4.4`, `M2.4 -1Q4 3.2 3.4 4Q2.6 4.6 1.8 4.2`][D.age < 6 ? 2 : id.nose];
    const wr = D.wrink, wrinkles = wr > 0 ? `<g stroke="${ln}" fill="none" stroke-width=".55" opacity="${f1(wr * .8)}" stroke-linecap="round"><path d="M7.8 -2.4l1.6 -.8M7.8 -1.2l1.8 .2"/><path d="M2.6 4.8Q1 7 1.2 8.6M6.8 4.8Q7.8 7 7.2 8.8"/><path d="M-1 -9.4Q2.6 -10.2 6.4 -9.4M0 -8Q2.6 -8.6 5.4 -8"/><path d="M-1.4 1.2Q0 1.8 1.4 1.2M5.6 1.2Q6.6 1.8 7.8 1.2"/></g>` : "";
    const beardC = mix(id.hair, "#cfcac4", Math.min(1, D.grey * 1.2));
    const beard = D.age >= 18 && id.beard !== "none" ? (id.beard === "stubble" ? `<path d="M-7 3C-6 9.4 -1 12.6 3.6 12.2C7.6 11.6 9.6 7 9.6 3.4C8 6 6 6.4 4.6 6C3 7.4 0 7 -1 5.4Z" fill="${beardC}" opacity=".22"/>` : id.beard === "mus" ? `<path d="M.2 6.4Q2.8 4.6 4.4 5.6Q6.2 4.6 8.4 6.2Q6.4 7.4 4.4 6.8Q2.2 7.6 .2 6.4Z" fill="${beardC}"/>` : `<path d="M-7.2 2C-6.8 10 -1.6 13.8 3.6 13.6C8 13 10.4 8.4 9.8 2.6C9 5.6 7.6 6.6 6.6 6.2Q4.6 5 2.6 6.2C1 7.4 -1.4 6.4 -2.4 4.4Z" fill="${beardC}" stroke="${shade(beardC, .75)}" stroke-width=".5"/><path d="M1.8 9.4Q4.4 10.4 6.6 9.2" stroke="${shade(beardC, .5)}" stroke-width=".7" fill="none"/>`) : "";
    const glasses = D.glasses && D.age >= 8 ? `<g fill="rgba(220,235,245,.18)" stroke="#2b1f18" stroke-width=".8"><rect x="-3" y="-3.8" width="5" height="4.4" rx="1.8"/><rect x="3.4" y="-3.9" width="5.8" height="4.6" rx="1.9"/><path d="M2 -2.2Q2.7 -2.9 3.4 -2.2M-3 -2.4L-6.4 -3.2"/></g>` : "";
    const freck = id.freckles ? `<g fill="${shade(skin, .78)}" opacity=".6">${[[1.4, 1.6], [2.6, 2.4], [6.2, 1.8], [7.4, 2.6], [3.8, 1]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".32"/>`).join("")}</g>` : "";
    const mole = id.mole && D.age > 10 ? `<circle cx="${f1(id.mole[0] + 3)}" cy="${f1(id.mole[1] + 6)}" r=".38" fill="${shade(skin, .5)}"/>` : "";
    const scarfB = scarf ? `<path d="M-12 -3C-13.4 -12 -7 -17.4 1 -17C9.4 -16.6 13.6 -10.6 12 -2C11.6 4 10 9 6.4 12.4C2 15 -6 15.4 -11.2 12C-13.4 8 -13 3 -12 -3Z" fill="${O.scarf}" stroke="${shade(O.scarf, .6)}" stroke-width=".9"/>` : "";
    const scarfF = scarf ? `<path d="M-9.6 -1.6C-10.6 -10 -5 -14.6 1.4 -14.4C7.6 -14.2 11.2 -10.4 10.8 -5.2C8.4 -9.4 4 -10 .4 -9.8C-4 -9.4 -7.6 -6.6 -9.6 -1.6Z" fill="${shade(O.scarf, 1.12)}" stroke="${shade(O.scarf, .6)}" stroke-width=".8"/><path d="M-4 -12.6Q2 -10 8 -12" stroke="${shade(O.scarf, 1.4)}" stroke-width=".6" fill="none" stroke-dasharray="1 1.4"/>` : "";
    const veil = O.veil ? `<path d="M-6 -14C-14 -10 -16 6 -14 26C-8 30 -2 28 -1 24C-4 10 -3 -4 1 -14Z" fill="#fff" opacity=".55"/><path d="M-6 -14.6Q2 -18 9 -13.6" stroke="#f3d6a0" stroke-width="1.4" fill="none"/>` : "";
    const cap = O.cap ? `<g data-f="cap"><path d="M-9 -12.6L1.4 -16.6L13 -12.8L2.4 -9.2Z" fill="#1d2240" stroke="#0e1124" stroke-width=".6"/><path d="M-4.6 -11.6Q2.4 -8.4 8.6 -11.6L8.4 -8.6Q2.4 -6 -4.4 -8.6Z" fill="#1d2240"/><path d="M1.6 -12.8L10.2 -6" stroke="#f3c770" stroke-width=".6"/></g>` : "";
    const babyCheek = D.chub > .2 ? `<ellipse cx="6.4" cy="3.6" rx="2.6" ry="1.8" fill="#f08a7a" opacity="${f1(.18 * D.chub)}"/>` : "";
    const G = `<g transform="translate(${f1(hc[0])} ${f1(hc[1])}) scale(${f1(D.hs)})">`;
    const hb = `${G}${veil}${back ? `<path d="${back}" fill="${hair}" stroke="${hl}" stroke-width=".9" opacity="${f1(thin)}"/>` : ""}${style === "braid" && !scarf ? `<path d="M-9 6l-1.4 3 1.6 2.6 -1.4 3 1.6 2.6 -1.2 2.8" stroke="${hair}" stroke-width="3.6" stroke-linecap="round" fill="none"/>` : ""}</g>`;
    return [hb, `${G}${scarfB}${scarf ? "" : ear}<path d="${faceShape(id.face, D.chub)}" fill="${skin}" stroke="${ln}" stroke-width="1" stroke-linejoin="round"/>${cheekShade}${wrinkles}${freck}${mole}
<g data-f="feat">${babyCheek}<ellipse data-f="blush" cx="5.6" cy="3.4" rx="3.2" ry="1.6" fill="#ec6f6a" opacity="0"/><ellipse data-f="blush2" cx="-2.4" cy="3.2" rx="2.4" ry="1.4" fill="#ec6f6a" opacity="0"/>
${eye(-.4, true)}${eye(6.2, false)}${brow(-.6, true)}${brow(6.4, false)}<path d="${nose}" stroke="${ln}" stroke-width=".9" fill="none" stroke-linecap="round"/>
${beard}<path data-f="mouth" d="M1 7.4Q3.6 8.6 6.6 7.4" fill="#7a2f2a" stroke="${shade(skin, .55)}" stroke-width=".8" stroke-linejoin="round"/><path data-f="teeth" d="M0 0" fill="#fff" opacity="0"/>
<g data-f="tears" opacity="0"><path data-f="tearN" d="M6.2 1.2Q7.4 4 6.6 6.6" stroke="#9fd0f0" stroke-width="1" fill="none" opacity=".9"/><path data-f="tearF" d="M-.4 1.2Q.6 4 -.2 6.2" stroke="#9fd0f0" stroke-width=".8" fill="none" opacity=".8"/><circle data-f="drop" cx="6.8" cy="6" r=".9" fill="#bfe3ff"/></g>${glasses}</g>
${front ? `<path d="${front}" fill="${hair}" stroke="${hl}" stroke-width=".9" stroke-linejoin="round" opacity="${f1(thin)}"/>` : ""}${style !== "bald" && style !== "baby" && front && !scarf ? `<path d="M-6 -11.4Q0 -14 6 -12.2" stroke="${shade(hair, 1.45)}" stroke-width="1.1" fill="none" opacity=".45" stroke-linecap="round"/>` : ""}${scarfF}${cap}</g>`];
  }

  // ---------- the skeleton ----------
  // [name, parent, offset fn (D) → [x,y], draw order]
  const BONES = [
    ["pel", null, D => [0, -(D.thigh + D.shin + D.ankle)]], ["sp", "pel", D => [0, -D.hip]], ["ch", "sp", D => [0, -D.spine]],
    ["nk", "ch", D => [1, -D.chest + .5]], ["hd", "nk", D => [0, -D.neck]],
    ["uaF", "ch", D => [-2.4 * D.W, -D.chest + 3.2]], ["faF", "uaF", D => [0, D.ua]], ["hnF", "faF", D => [0, D.fa]],
    ["uaN", "ch", D => [2.4 * D.W, -D.chest + 3.4]], ["faN", "uaN", D => [0, D.ua]], ["hnN", "faN", D => [0, D.fa]],
    ["thF", "pel", D => [-3.4 * D.W, 4]], ["shF", "thF", D => [0, D.thigh]], ["ftF", "shF", D => [0, D.shin]],
    ["thN", "pel", D => [3.4 * D.W, 4]], ["shN", "thN", D => [0, D.thigh]], ["ftN", "shN", D => [0, D.shin]]
  ];
  const ORDER = ["hnF", "faF", "uaF", "propF", "ftF", "shF", "thF", "ftN", "shN", "thN", "pel", "hb", "ch", "nk", "hd", "hnN", "faN", "propN", "uaN"];
  // joint limits (quality guard): no elbow bends backwards, no knee forwards, no broken necks
  const LIM = { sp: [-45, 35], ch: [-30, 30], nk: [-35, 40], hd: [-40, 40], uaF: [-200, 70], uaN: [-200, 70], faF: [-155, 4], faN: [-155, 4], hnF: [-60, 60], hnN: [-60, 60], thF: [-120, 60], thN: [-120, 60], shF: [-4, 155], shN: [-4, 155], ftF: [-40, 60], ftN: [-40, 60], pel: [-90, 90] };

  function parts(id, D, O) {
    const sk = D.pale ? mix(id.skin, "#d8d2c8", .35) : id.skin, skl = shade(sk, .7);
    const sleeve = O.style === "tee" || O.style === "dress" && !O.long || O.style === "blouse" && id.seed % 2 ? .45 : O.style === "onesie" ? .9 : 1;
    const armC = O.coat ? O.top : O.top, armL = shade(armC, .62);
    const legC = O.skirt ? sk : (O.bottom || O.top), legL = shade(legC, .62), longSkirt = O.skirt && O.long;
    const arm = far => {
      const c = far ? shade(armC, .86) : armC, ua = (sleeve >= .9 ? limb(D.ua, D.armW, c, armL) : limb(D.ua, D.armW * .92, far ? shade(sk, .9) : sk, skl) + limb(D.ua * sleeve, D.armW + 1.4, c, armL, D.armW + 1));
      const fa = sleeve >= 1 || O.style === "suit" ? limb(D.fa, D.foreW, c, armL) + (O.style === "suit" ? `<path d="M0 ${f1(D.fa - 1)}L0 ${f1(D.fa + .6)}" stroke="${O.top2}" stroke-width="${f1(D.foreW)}"/>` : "") : limb(D.fa, D.foreW * .9, far ? shade(sk, .9) : sk, skl);
      return [ua, fa, hand(D, sk, far)];
    };
    const leg = far => {
      const c = far ? shade(legC, .86) : legC, sc = O.skirt ? (far ? shade(sk, .9) : sk) : c, lw = O.skirt ? .82 : 1;
      return [longSkirt ? "" : limb(D.thigh, D.thighW * lw, c, O.skirt ? skl : legL, D.shinW * lw * 1.1), longSkirt ? "" : limb(D.shin, D.shinW * lw, sc, O.skirt ? skl : legL, D.shinW * lw * .7), foot(D, far ? shade(O.shoe, .85) : O.shoe)];
    };
    const [hb, hd] = head(id, D, O), [uaF, faF, hnF] = arm(1), [uaN, faN, hnN] = arm(0), [thF, shF, ftF] = leg(1), [thN, shN, ftN] = leg(0);
    const neck = `<path d="M0 1L0 ${f1(-D.neck - 2)}" stroke="${skl}" stroke-width="${f1(6.4 * D.W + 1.4)}" stroke-linecap="round"/><path d="M0 1L0 ${f1(-D.neck - 2)}" stroke="${sk}" stroke-width="${f1(6.4 * D.W)}" stroke-linecap="round"/><path d="M-2.6 ${f1(-D.neck + 1)}Q1 ${f1(-D.neck + 3.4)} 3.4 ${f1(-D.neck)}" stroke="#000" stroke-opacity=".12" stroke-width="2" fill="none"/>`;
    return { uaF, faF, hnF, thF, shF, ftF, thN, shN, ftN, pel: hips(id, D, O), ch: torso(id, D, O), nk: neck, hb, hd, faN, hnN, uaN, propF: "", propN: "" };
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
    W.hb = W.hd; W.propN = mul(W.hnN, TR(0, 0, pose.propNr || 0)); W.propF = mul(W.hnF, TR(0, 0, pose.propFr || 0));
    return W;
  }

  // ---------- build / bind / apply ----------
  function prepare(person, ctx = {}) {
    const id = ctx.identity || identity(person, ctx), D = dims(id, person.age ?? 30);
    D.pale = person.alive !== false && person.st && (person.st.health ?? 100) < 30;
    D.hc = [1.2, -11.6 * D.hs];
    const O = outfit(id, D, ctx.outfit);
    return { id, D, O, P: parts(id, D, O) };
  }
  // the whole character as an SVG <g> string, posed (used for static output and as the DOM to animate)
  function svg(C, pose, face) {
    const W = solve(C.D, pose);
    const sh = `<ellipse data-b="shadow" cx="${f1(pose.x || 0)}" cy="${f1((pose.y || 0) + .5)}" rx="${f1(16 * C.D.W * (pose.s || 1))}" ry="${f1(3 * (pose.s || 1))}" fill="#000" opacity=".18"/>`;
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
  const setA = (R, el, k, v) => { if (!el) return; const key = k + (el.__k || (el.__k = Math.random())); if (R.last[key] !== v) { R.last[key] = v; el.setAttribute(k, v); } };
  // mouth path from face params (sm: smile -1..1, op: open 0..1, oo: rounded "o" 0..1, w: width factor)
  function mouthPath(f, lips) {
    const sm = f.sm || 0, op = cl(f.op || 0, 0, 1), oo = cl(f.oo || 0, 0, 1), w = 2.9 * lips * (1 - oo * .45) * (1 + Math.max(0, sm) * .18), cx = 3.8, cy = 7.6;
    const ly = cy - sm * 1.5, ry = cy - sm * 1.7 - (f.smirk || 0) * 1.2, up = cy - op * .7 - Math.max(0, sm) * .3, dn = cy + op * 4.2 + Math.max(0, sm) * 1.2 * (op > .05 ? 1 : .55) - Math.max(0, -sm) * .8 + oo * 1.6;
    return { d: `M${f1(cx - w)} ${f1(ly)}Q${cx} ${f1(up - .4)} ${f1(cx + w)} ${f1(ry)}Q${cx} ${f1(dn + .5)} ${f1(cx - w)} ${f1(ly)}Z`, teeth: op > .12 && sm > .2 ? `M${f1(cx - w * .72)} ${f1(ly + .25)}Q${cx} ${f1(up + .1)} ${f1(cx + w * .72)} ${f1(ry + .25)}L${f1(cx + w * .6)} ${f1(ry + .9)}Q${cx} ${f1(up + 1.3)} ${f1(cx - w * .6)} ${f1(ly + .9)}Z` : "M0 0", to: op > .12 && sm > .2 ? .95 : 0 };
  }
  function apply(R, C, pose, face, t) {
    const W = solve(C.D, pose);
    for (const n of ORDER) { const el = R.b[n]; if (el) setA(R, el, "transform", mstr(W[n])); }
    setA(R, R.b.shadow, "cx", f1(pose.x || 0)); setA(R, R.b.shadow, "cy", f1((pose.y || 0) + .5));
    for (const k of ["propN", "propF"]) if ((pose[k] || "") !== R.props[k] && R.b[k]) { R.props[k] = pose[k] || ""; R.b[k].innerHTML = PROPS[pose[k]] || ""; }
    if (!face) return;
    const F = R.f, lid = cl(face.lid ?? 1, 0, 1.35), bl = face.blink || 0, open = cl(lid * (1 - bl), .04, 1.35);
    for (const s of ["N", "F"]) {
      setA(R, F["lid" + s], "transform", `scale(1 ${f1(Math.min(1.12, open))})`);
      setA(R, F["iris" + s], "transform", `translate(${f1(cl(face.gx || 0, -1, 1) * 1.1)} ${f1(cl(face.gy || 0, -1, 1) * .8)})`);
      const bi = face.bi || 0, bu = (face.bu || 0) + (s === "N" ? (face.bq || 0) : 0), iu = bi * 1.5, ou = -bi * .35; // inner raise (+sad/fear, -anger)
      const ly = .4 - bu * 1.4 - (s === "N" ? iu : ou), ry = -bu * 1.4 - (s === "N" ? ou : iu);
      setA(R, F["brow" + s], "d", `M-2.8 ${f1(ly)}Q0 ${f1(Math.min(ly, ry) - 1.3 - Math.max(0, bu) * .3)} 2.8 ${f1(ry)}`);
      // cheeks pushing the lower lids up when smiling (Duchenne smile)
      const ch = Math.max(0, face.sm || 0) * (face.op || 0) > .1 || (face.sm || 0) > .6 ? Math.max(0, (face.sm || 0) - .3) : 0;
      setA(R, F["lidc" + s], "d", ch > .05 ? `M-2.2 ${f1(2.5 - ch * .8)}Q0 ${f1(1.6 - ch * 1.2)} 2.2 ${f1(2.5 - ch * .8)}` : "M0 0");
    }
    const m = mouthPath(face, C.id.lips);
    setA(R, F.mouth, "d", m.d); setA(R, F.teeth, "d", m.teeth); setA(R, F.teeth, "opacity", m.to);
    setA(R, F.blush, "opacity", f1(cl(face.bl || 0, 0, 1) * .5)); setA(R, F.blush2, "opacity", f1(cl(face.bl || 0, 0, 1) * .35));
    const tr = cl(face.tr || 0, 0, 1); setA(R, F.tears, "opacity", f1(tr));
    if (tr > .02) { const k = ((t || 0) * .9) % 1; setA(R, F.drop, "cy", f1(5 + k * 7)); setA(R, F.drop, "opacity", f1(1 - k)); }
    setA(R, F.feat, "transform", featT(face));
  }
  return { identity, dims, stageOf, outfit, prepare, svg, bind, apply, solve, parts, PROPS, LIM, BONES, ORDER, hash: H, rng, mix, shade, cl, lerp };
})();
if (typeof globalThis !== "undefined") globalThis.Rig = Rig;
