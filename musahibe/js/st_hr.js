/* ScrollTide — oturmuş HR əməkdaşı (SVG, oynaqlı, 2 sümüklü IK). Asılılıq yoxdur.
   window.STHR = { mount(el), lookAt(x,y), focus(el,kind), clear(), react(tip), unmount() }
   viewBox 400×440; masanın üst xətti təxminən y=350 (hündürlüyün ~80%-i) — əllər orada dincəlir. */
"use strict";
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const LITE = matchMedia("(pointer: coarse)").matches;
  const L1 = 84, L2 = 76, REACH = L1 + L2;            // sümük uzunluqları sabitdir — qol heç vaxt uzanmır
  const SH = { "-1": [139, 217], "1": [261, 217] };   // çiyinlər (-1 ekranda sol, 1 sağ)
  const REST = { "-1": [172, 340], "1": [228, 340] }; // masada dincələn biləklər
  const HEAD = [200, 126];

  const CSS = `.sthr{display:block;width:100%;height:100%;overflow:visible;pointer-events:none;user-select:none}
.sthr .s{fill:#c98f68}.sthr .s2{fill:#b57c58}.sthr .nv{fill:#1c2841}.sthr .nv2{fill:#27365a}.sthr .or{fill:#e35205}.sthr .hr{fill:#2b1a14}
.sthr .ln{fill:none;stroke:#8a5438;stroke-width:1.3;stroke-linecap:round}.sthr text{font-family:system-ui,sans-serif;font-weight:800}`;

  const hand = point => point
    ? `<path class="s" d="M-4,-9 C6,-12 14,-12 19,-9 L39,-8.5 C44,-8 44,-1 39,-.5 L24,0 C29,2 28,7 23,7.5 C25,11 22,14 17,13.5 C17,16 13,17 9,15.5 C3,15 -1,11 -4,9 Z"/>
<path class="ln" d="M24,0 L15,0 M23,7.5 L14,7 M17,13.5 L11,12 M2,-10 C7,-4 13,-3 17,-5"/>`
    : `<path class="s" d="M-4,-9 C5,-12 14,-13 21,-10 C29,-9 34,-6 33,-2 C35,0 34,4 31,5 C32,8 28,11 24,10 C22,13 17,13 14,11.5 C7,14 0,11 -4,9 Z"/>
<path class="ln" d="M33,-2 L21,-2.5 M31,5 L20,3.5 M24,10 L17,8.5 M3,-10.5 C7,-5 12,-4 16,-5.5"/>`;

  const eye = (x, id) => `<g class="eye" data-x="${x}">
<path fill="#fbf4ec" d="M${x - 10},117 Q${x},106.5 ${x + 10},117 Q${x},125.5 ${x - 10},117Z"/>
<g clip-path="url(#sthr-${id})"><g class="iris"><circle cx="${x}" cy="116.5" r="5" fill="#4a2a18"/><circle cx="${x}" cy="116.5" r="2.5" fill="#160b06"/><circle cx="${x + 1.8}" cy="114.6" r="1.5" fill="#fff"/></g></g>
<path d="M${x - 10.5},117 Q${x},107.5 ${x + 10.5},117" fill="none" stroke="#3a2015" stroke-width="2.2" stroke-linecap="round"/></g>`;
  const clip = (x, id) => `<clipPath id="sthr-${id}"><path d="M${x - 10},117 Q${x},106.5 ${x + 10},117 Q${x},125.5 ${x - 10},117Z"/></clipPath>`;

  const arm = side => `<g class="arm" data-s="${side}">
<path class="nv2 ua" stroke="#111a2e" stroke-width="1.4"/><path class="nv2 fa" stroke="#111a2e" stroke-width="1.4"/>
<path class="cuff or"/><g class="hand"><g class="hr0">${hand(false)}</g><g class="hp" opacity="0">${hand(true)}</g></g></g>`;

  const SVG = `<svg class="sthr" xmlns="${NS}" viewBox="0 0 400 440" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Popeyes HR əməkdaşı">
<defs>${clip(178, "l")}${clip(222, "r")}
<linearGradient id="sthr-t" x1="0" x2="1"><stop offset="0" stop-color="#172139"/><stop offset=".45" stop-color="#2b3b62"/><stop offset="1" stop-color="#151e35"/></linearGradient>
<linearGradient id="sthr-f" x1="0" x2="1"><stop offset="0" stop-color="#b9805c"/><stop offset=".4" stop-color="#d59c74"/><stop offset="1" stop-color="#bd835e"/></linearGradient></defs>
<path fill="#131b30" d="M122,205 Q124,180 160,178 L240,178 Q276,180 278,205 L290,400 L110,400 Z"/>
<path fill="none" stroke="#e35205" stroke-width="3" opacity=".8" d="M130,210 Q132,188 162,186 L238,186 Q268,188 270,210"/>
<path fill="#10172a" d="M138,335 L262,335 Q296,350 292,392 L108,392 Q104,350 138,335Z"/>
<g class="body">
<path fill="url(#sthr-t)" d="M178,188 C158,194 138,197 130,207 C122,218 130,244 141,262 C146,290 146,320 143,360 L257,360 C254,320 254,290 259,262 C270,244 278,218 270,207 C262,197 242,194 222,188 Q200,204 178,188Z"/>
<path class="s2" d="M183,160 L217,160 L219,192 Q200,212 181,192Z"/>
<path fill="#fff8ed" d="M180,190 Q200,207 220,190 L200,232Z"/>
<path class="or" d="M181,184 L201,212 L187,224 L170,193Z M219,184 L199,212 L213,224 L230,193Z"/>
<path fill="none" stroke="#111a2e" stroke-width="1.5" d="M200,232 L200,356 M170,193 L187,224 L200,232 L213,224 L230,193"/>
<circle cx="200" cy="256" r="2.6" class="or"/><circle cx="200" cy="284" r="2.6" class="or"/>
<g transform="translate(214,240)"><rect width="38" height="23" rx="4" fill="#fff8ed"/><rect width="38" height="8" rx="4" class="or"/><text x="19" y="6.4" font-size="6" fill="#fff" text-anchor="middle">POPEYES</text><text x="19" y="18" font-size="9" fill="#1c2841" text-anchor="middle">HR</text></g>
<g class="head">
<g class="back"><path class="hr" d="M148,112 C142,70 170,58 200,58 C232,58 260,72 252,116 C258,148 250,166 236,170 L164,170 C148,164 142,146 148,112Z"/></g>
<ellipse class="s2" cx="154" cy="125" rx="7" ry="11"/><ellipse class="s2" cx="246" cy="125" rx="7" ry="11"/>
<path fill="url(#sthr-f)" d="M155,108 C155,80 174,70 200,70 C226,70 245,80 245,108 C246,142 232,162 217,171 Q200,181 183,171 C168,162 154,142 155,108Z"/>
<g class="face">
<ellipse cx="170" cy="138" rx="9" ry="5" fill="#d9775a" opacity=".22"/><ellipse cx="230" cy="138" rx="9" ry="5" fill="#d9775a" opacity=".22"/>
<g class="brows" fill="none" stroke="#2b1a14" stroke-width="3.4" stroke-linecap="round"><path d="M166,106 Q177,100.5 189,104.5"/><path d="M211,104.5 Q223,100.5 234,106"/></g>
${eye(178, "l")}${eye(222, "r")}
<path class="ln" d="M201,119 Q200,132 196,138 Q200,142 206,139"/>
<path class="teeth" fill="#fff"/><path class="mouth" fill="none" stroke="#8d3d32" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<g class="front">
<path class="hr" d="M153,120 C149,100 152,86 163,80 L238,80 C248,88 251,102 247,120 C242,108 240,98 236,94 C215,99 185,97 170,89 C162,94 158,104 153,120Z"/>
<path class="nv" d="M153,84 C154,52 176,42 200,42 C226,42 247,54 247,84 Q200,72 153,84Z"/>
<path class="or" d="M153,84 Q200,72 247,84 L247,90 Q200,79 153,90Z"/>
<path fill="#c24503" d="M160,88 Q200,74 240,88 Q232,95 222,93 Q200,88 178,93 Q166,95 160,88Z"/>
<circle cx="200" cy="61" r="9.5" fill="#fff8ed"/><text x="200" y="65.3" font-size="12" text-anchor="middle" fill="#e35205">P</text>
</g>
</g>
</g>
${arm(-1)}${arm(1)}
<g class="spark" fill="#ffb347" opacity="0"><path d="M112,80l4,10 10,4 -10,4 -4,10 -4,-10 -10,-4 10,-4Z"/><path d="M292,62l3,8 8,3 -8,3 -3,8 -3,-8 -8,-3 8,-3Z"/><path d="M280,140l2,6 6,2 -6,2 -2,6 -2,-6 -6,-2 6,-2Z"/></g>
</svg>`;

  let svg, q, host, raf = 0, visible = true, io, last = 0, t = 0, frame = 0;
  let mouse = null, mouseAt = -1e9, target = null, kind = "", act = "", actAt = 0, nextBlink = 2, blinkAt = -9, nextGlance = 6, glance = [0, 0], glanceEnd = 0;
  const cur = { gx: 0, gy: 0, hx: 0, hy: 0, lean: 0, tilt: 0, smile: .35, brow: 0 };
  let arms;

  const now = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f = n => Math.round(n * 10) / 10;
  const DUR = { hello: 2.6, ok: 2.2, open: 1.4, radio: 6 };

  // Ölçmələr (getScreenCTM, getBoundingClientRect) məcburi layout yaradır — kamera hərəkətində hər kadr oxumamaq üçün ~90 ms keşlənir
  let ctmAt = -1, ctmInv = null, rectAt = -1, rectEl = null, rectV = null;
  function toSvg(x, y) {
    const n = performance.now();
    if (n - ctmAt > 90 || !ctmInv) { const m = svg.getScreenCTM(); ctmInv = m && m.inverse(); ctmAt = n; }
    if (!ctmInv) return null;
    const p = new DOMPoint(x, y).matrixTransform(ctmInv);
    return [p.x, p.y];
  }
  function rectOf(el) {
    const n = performance.now();
    if (el !== rectEl || n - rectAt > 90) { rectV = el.getBoundingClientRect(); rectEl = el; rectAt = n; }
    return rectV;
  }

  // konusvari qol seqmenti
  function capsule(a, ra, b, rb) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = Math.acos(clamp((ra - rb) / d, -1, 1));
    const pt = (c, r, s) => f(c[0] + r * Math.cos(ang + s)) + "," + f(c[1] + r * Math.sin(ang + s));
    return `M${pt(a, ra, off)} A${ra},${ra} 0 ${off < Math.PI / 2 ? 1 : 0} 1 ${pt(a, ra, -off)} L${pt(b, rb, -off)} A${rb},${rb} 0 ${off > Math.PI / 2 ? 1 : 0} 1 ${pt(b, rb, off)}Z`;
  }

  // 2 sümüklü IK: dirsək bayıra-aşağı seçilir; uzunluqlar dəyişmir
  function ik(S, T, side) {
    let dx = T[0] - S[0], dy = T[1] - S[1];
    const d = clamp(Math.hypot(dx, dy), 30, REACH * .985), base = Math.atan2(dy, dx);
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const e = [1, -1].map(k => [S[0] + L1 * Math.cos(base + k * a), S[1] + L1 * Math.sin(base + k * a)]);
    const score = p => (p[0] - S[0]) * side * .8 + (p[1] - S[1]);
    return score(e[0]) > score(e[1]) ? e[0] : e[1];
  }

  // hədəfə görə hansı əl və bilək harada olmalıdır
  function plan(S) {
    const out = { "-1": { w: REST[-1], point: 0, aim: null }, "1": { w: REST[1], point: 0, aim: null }, lean: 0, tilt: 0, look: null, side: 0 };
    if (!target || !target.isConnected) return out;
    const r = rectOf(target); if (!r.width && !r.height) return out;
    const p = toSvg(r.left + r.width / 2, r.top + r.height / 2); if (!p) return out;
    out.look = p;
    const side = kind === "door" ? -1 : (kind === "cabinet" || kind === "med") ? 1 : p[0] < 200 ? -1 : 1;
    out.side = side;
    const fwd = kind === "folder" || kind === "chair";
    out.lean = fwd ? 1 : 0;
    out.tilt = fwd ? clamp((p[0] - 200) / 80, -1, 1) : side * .7;
    const s = S[side];
    let dx = p[0] - s[0], dy = p[1] - s[1];
    if (!fwd) { // yuxarı/bayıra işarə: qol üzü və gövdəni kəsmir
      if (dx * side < 40) dx = 40 * side;
      const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = clamp(dy / d, -.8, .75), n = Math.hypot(ux, uy);
      const len = REACH * .93;
      out[side] = { w: [s[0] + ux / n * len, s[1] + uy / n * len], point: 1, aim: [s[0] + ux / n * 600, s[1] + uy / n * 600] };
    } else { // irəli: masanın üstünə uzanır, bilək gövdə xəttindən bayırda qalır
      const tx = clamp(p[0] - 200, -150, 150), ty = clamp(p[1], 290, 336);
      const w = [200 + side * clamp(Math.abs(tx) * .8, 46, 150), ty - 12];
      out[side] = { w, point: 1, aim: [p[0] + side * 30, Math.max(p[1], w[1] + 14)] };
    }
    return out;
  }

  function step(dt) {
    t = now(); frame++;
    const still = RM.matches;
    const k = r => still ? 1 : 1 - Math.exp(-dt * r);
    const age = t - actAt;
    if (act && age > DUR[act]) act = "";
    const breath = still ? 0 : Math.sin(t * 1.7);

    const S = { "-1": [SH[-1][0], 0], "1": [SH[1][0], 0] };
    for (const s of [-1, 1]) S[s][1] = SH[s][1] + cur.lean * 13 - breath * 1.4;
    const P = plan(S);

    // baxış: hədəf > siçan (son 3 s) > istifadəçiyə / təsadüfi baxış
    let g = [0, 0];
    const toward = p => { const x = p[0] - HEAD[0], y = p[1] - HEAD[1], d = Math.hypot(x, y) + 120; return [x / d, y / d]; };
    if (!still && t > nextGlance) { glance = [Math.random() * 1.2 - .6, Math.random() * .4 - .1]; glanceEnd = t + .9 + Math.random(); nextGlance = t + 6 + Math.random() * 6; }
    if (P.look) g = toward(P.look);
    else if (mouse && t - mouseAt < 3) { const p = toSvg(mouse[0], mouse[1]); if (p) g = toward(p); }
    else if (t < glanceEnd) g = glance;
    if (act === "hello" || act === "ok") g = [g[0] * .2, g[1] * .2];
    cur.gx += (g[0] - cur.gx) * k(16); cur.gy += (g[1] - cur.gy) * k(16);   // göz tez,
    cur.hx += (g[0] - cur.hx) * k(5); cur.hy += (g[1] - cur.hy) * k(5);     // baş arxasınca

    cur.lean += (P.lean - cur.lean) * k(4.5);
    cur.tilt += (P.tilt - cur.tilt) * k(4);
    const happy = act === "ok" ? 1 : act === "hello" || act === "open" ? .85 : target ? .6 : act === "radio" ? .65 : .35;
    cur.smile += (happy - cur.smile) * k(7);
    cur.brow += (((act === "hello" || act === "ok") ? 1 : target ? .5 : 0) - cur.brow) * k(8);

    // hərəkətlər (react)
    let bob = 0, nod = 0, spark = 0;
    if (act === "hello" || act === "ok") for (const s of act === "ok" ? [-1, 1] : [1]) {
      const w = still ? 0 : Math.sin(age * (act === "ok" ? 9 : 11));
      P[s] = age < DUR[act] - .5
        ? { w: [200 + s * (act === "ok" ? 128 : 130 + w * 17), act === "ok" ? 185 + w * 5 : 160 + Math.abs(w) * 5], point: 0, aim: [200 + s * (130 + w * (act === "ok" ? 0 : 60)), 40] }
        : P[s];
    }
    if (act === "ok" && !still) { bob = -Math.abs(Math.sin(age * 7)) * 5 * (1 - age / DUR.ok); spark = Math.sin(Math.PI * age / DUR.ok); }
    if (act === "open" && !still) nod = Math.max(0, Math.sin(age * 8)) * 6;
    if (act === "radio" && !still) { nod = Math.abs(Math.sin(age * 5.2)) * 4; cur.tilt += Math.sin(age * 2.6) * .02; }

    const lean = cur.lean, sway = still ? 0 : Math.sin(t * .45) * .5;
    const rot = cur.tilt * 2.6 + sway;
    q.body.setAttribute("transform", `translate(${f(cur.tilt * 4)},${f(lean * 13 + bob - breath * 1.1)}) rotate(${f(rot)} 200 345)`);
    const hx = cur.hx, hy = cur.hy;
    q.head.setAttribute("transform", `translate(${f(hx * 5)},${f(lean * 5 + nod + hy * 3 - breath * .5)}) rotate(${f(hx * 6 - cur.tilt * 1.2 + (still ? 0 : Math.sin(t * .7) * .8))} 200 172)`);
    q.face.setAttribute("transform", `translate(${f(hx * 9)},${f(hy * 7 + lean * 2)})`);
    q.front.setAttribute("transform", `translate(${f(hx * 3)},${f(hy * 2.5)})`);
    q.back.setAttribute("transform", `translate(${f(-hx * 3)},${f(-hy * 1.5)})`);
    q.brows.setAttribute("transform", `translate(0,${f(-cur.brow * 3)})`);

    // göz qırpma
    if (!still && t > nextBlink) { blinkAt = t; nextBlink = t + (Math.random() < .15 ? .3 : 2.2 + Math.random() * 3.5); }
    const b = (t - blinkAt) / .16, open = b >= 0 && b < 1 ? 1 - Math.sin(Math.PI * b) * .92 : 1;
    q.eyes.forEach(e => {
      e.setAttribute("transform", `translate(0,117) scale(1,${f(open * 10) / 10}) translate(0,-117)`);
      e.querySelector(".iris").setAttribute("transform", `translate(${f(cur.gx * 6)},${f(cur.gy * 3.5)})`);
    });

    // ağız
    const sm = cur.smile, c = 147 - sm * 3, w = 13 + sm * 5, o = Math.max(0, sm - .5) * 22;
    q.mouth.setAttribute("d", `M${f(200 - w)},${f(c)} Q200,${f(148 + sm * 9)} ${f(200 + w)},${f(c)}` + (o > .5 ? ` Q200,${f(148 + sm * 9 + o)} ${f(200 - w)},${f(c)}Z` : ""));
    q.mouth.setAttribute("fill", o > .5 ? "#7a2a24" : "none");
    q.teeth.setAttribute("d", o > 2 ? `M${f(200 - w + 3)},${f(c + 1.5)} Q200,${f(148 + sm * 9 + 1)} ${f(200 + w - 3)},${f(c + 1.5)} Q200,${f(148 + sm * 9 + o * .55)} ${f(200 - w + 3)},${f(c + 1.5)}Z` : "");
    q.spark.setAttribute("opacity", f(spark * 10) / 10);

    // qollar
    for (const s of [-1, 1]) {
      const A = arms[s], goal = P[s];
      // çiyin gövdənin çevrilməsini izləyir
      const a = rot * Math.PI / 180, ox = S[s][0] - 200, oy = SH[s][1] - 345;
      const sh = [200 + ox * Math.cos(a) - oy * Math.sin(a) + cur.tilt * 4, 345 + ox * Math.sin(a) + oy * Math.cos(a) + lean * 13 + bob - breath * 2];
      let gw = goal.w;
      if (!goal.point && !act && !still && gw === REST[s]) gw = [gw[0], gw[1] - (s === 1 ? Math.pow(Math.max(0, Math.sin(t * .9)), 8) * 4 : 0)];
      // bilək çiyin ətrafında qövslə hərəkət edir
      A.w[0] += (gw[0] - A.w[0]) * k(6.5); A.w[1] += (gw[1] - A.w[1]) * k(6.5);
      A.p += (goal.point - A.p) * k(8);
      const want = ik(sh, A.w, s);
      const rel = [want[0] - sh[0], want[1] - sh[1]];
      A.e[0] += (rel[0] - A.e[0]) * k(11); A.e[1] += (rel[1] - A.e[1]) * k(11);
      const el = Math.hypot(A.e[0], A.e[1]) || 1;
      const E = [sh[0] + A.e[0] / el * L1, sh[1] + A.e[1] / el * L1];
      let fx = A.w[0] - E[0], fy = A.w[1] - E[1]; const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl;
      const W = [E[0] + fx * L2, E[1] + fy * L2];
      const resting = !goal.aim;
      const aim = goal.aim || [W[0] - s * 60, W[1] + 6];
      let ha = Math.atan2(aim[1] - W[1], aim[0] - W[0]), fa = Math.atan2(fy, fx);
      let dh = Math.atan2(Math.sin(ha - fa), Math.cos(ha - fa));
      dh = clamp(dh, -1.1, 1.1);                       // bilək təbii həddə bükülür
      if (resting) dh *= .85;
      A.h += (dh - A.h) * k(9);
      const deg = (fa + A.h) * 180 / Math.PI;
      A.ua.setAttribute("d", capsule(sh, 20, E, 14.5));
      A.fa.setAttribute("d", capsule(E, 15, [W[0] - fx * 4, W[1] - fy * 4], 10));
      A.cuff.setAttribute("d", capsule([W[0] - fx * 9, W[1] - fy * 9], 11, [W[0] - fx * 2, W[1] - fy * 2], 10.4));
      // baş barmaq həmişə yuxarı/içəri tərəfdə
      const flip = Math.cos(fa + A.h) < 0 ? -1 : 1;
      A.hand.setAttribute("transform", `translate(${f(W[0])},${f(W[1])}) rotate(${f(deg)}) scale(1,${flip})`);
      A.hp.setAttribute("opacity", A.p > .5 ? 1 : 0); A.hr.setAttribute("opacity", A.p > .5 ? 0 : 1);
    }
  }

  function loop(ms) {
    raf = 0;
    if (!svg || !svg.isConnected || !visible || document.hidden || RM.matches) return;
    // toxunma cihazlarında boş dayanma animasiyası (nəfəs, göz) 30 fps-ə endirilir — kamera üçün kadr büdcəsi qalır
    if (LITE && last && ms - last < 30 && !act && !target) { raf = requestAnimationFrame(loop); return; }
    const dt = last ? Math.min(.05, (ms - last) / 1000) : .016; last = ms;
    step(dt);
    raf = requestAnimationFrame(loop);
  }
  function wake() {
    if (!svg) return;
    if (RM.matches) { step(1); return; }
    if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); }
  }
  document.addEventListener("visibilitychange", wake);
  RM.addEventListener("change", wake);

  function unmount() {
    cancelAnimationFrame(raf); raf = 0;
    if (io) io.disconnect();
    if (svg) svg.remove();
    svg = q = host = target = null; act = ""; mouse = null;
  }

  function mount(el) {
    if (!el) return;
    if (host === el && svg && svg.parentNode === el) return wake();
    unmount();
    if (!document.getElementById("sthr-css")) {
      const s = document.createElement("style"); s.id = "sthr-css"; s.textContent = CSS; document.head.appendChild(s);
    }
    host = el;
    const tpl = document.createElement("template"); tpl.innerHTML = SVG.trim();
    svg = tpl.content.firstChild; el.appendChild(svg);
    const $ = s => svg.querySelector(s);
    q = { body: $(".body"), head: $(".head"), face: $(".face"), front: $(".front"), back: $(".back"), brows: $(".brows"), mouth: $(".mouth"), teeth: $(".teeth"), spark: $(".spark"), eyes: [...svg.querySelectorAll(".eye")] };
    arms = {};
    for (const s of [-1, 1]) {
      const g = $(`.arm[data-s="${s}"]`), S = SH[s], e = ik(S, REST[s], s);
      arms[s] = { ua: g.querySelector(".ua"), fa: g.querySelector(".fa"), cuff: g.querySelector(".cuff"), hand: g.querySelector(".hand"), hp: g.querySelector(".hp"), hr: g.querySelector(".hr0"), w: REST[s].slice(), e: [e[0] - S[0], e[1] - S[1]], h: 0, p: 0 };
    }
    visible = true;
    if (window.IntersectionObserver) { io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }); io.observe(svg); }
    nextBlink = now() + 1.5; nextGlance = now() + 6;
    step(.016); wake();
  }

  window.STHR = {
    mount, unmount,
    lookAt(x, y) { mouse = [x, y]; mouseAt = now(); if (svg && RM.matches) wake(); },
    focus(el, k) { target = el || null; kind = k || ""; if (act === "hello") act = ""; wake(); },
    clear() { target = null; kind = ""; wake(); },
    react(type) { if (!DUR[type]) return; act = type; actAt = now(); wake(); if (RM.matches) setTimeout(() => { if (svg && now() - actAt >= DUR[type]) { act = ""; wake(); } }, DUR[type] * 1000 + 30); }
  };
})();
