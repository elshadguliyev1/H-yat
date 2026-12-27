// ================= Canlı personajlar · 2. ANİMASİYA (clips, layers, emotions, state machine) =================
//  · Animation director agent — keyframed clips on four layers (base pose/locomotion, upper-body gesture, face, additive
//    breathing/blinking/fidget), cross-faded; a state machine that refuses impossible jumps (sitting → walking goes through
//    "stand up", lying → "get up").
//  · Emotion agent — a continuous emotion vector (joy, sad, anger, fear, surprise, love, shame, tired) that moves toward
//    its target at limited speed: nobody switches from crying to laughing in one frame.
//  · Face agent — eyelids, blinks, gaze/saccades, brows, mouth (incl. talk visemes), tears, blush from emotion + clip.
//  · Body language agent — posture from emotion (sad slumps, proud chest up, fear shrinks, anger leans in).
//  · Personality agent — trait-based intensity/choices: introverts glance away, proud people hide sadness, anxious ones fidget.
//  · Movement agent — walk/run to a target with stride-matched cycle speed, facing, approach/leave.
//  · Conversation agent — talk/listen turn taking: visemes while talking, nods while listening, gaze at the partner.
//  · Animation quality agent — joint limits (Rig.LIM), one clip per layer, minimum blend times, validation of clip data.
"use strict";
const Anim = (() => {
  const cl = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const rot = (a, n) => a.slice(n).concat(a.slice(0, n));
  // ---------- clips: k = {channel: [values evenly spaced over the clip]} ----------
  const WALK = { thN: [-25, -18, -5, 10, 20, 8, -10, -22], shN: [4, 14, 8, 6, 22, 52, 44, 12], ftN: [-12, 0, 0, 8, 18, 8, -8, -14] };
  const RUN = { thN: [-52, -36, -6, 24, 32, 10, -28, -46], shN: [22, 40, 30, 44, 78, 104, 92, 44], ftN: [-14, 0, 6, 20, 26, 10, -10, -16] };
  const legs = (o, sh = 4) => ({ ...o, thF: rot(o.thN, sh), shF: rot(o.shN, sh), ftF: rot(o.ftN, sh) });
  const SIT = { pelY: 40, thN: -86, shN: 86, ftN: -4, thF: -82, shF: 84, ftF: -2, sp: -2 };
  const LIE = { pel: -90, pelY: 70, pelX: 0, thN: -4, shN: 6, thF: -2, shF: 4, uaN: 8, faN: -10, uaF: 4, faF: -8, nk: 0 };
  const C = {
    idle: { dur: 4.2, loop: 1, k: { sp: [0, .6, 0, -.4], ch: [0, .8, 0, .4], nk: [0, -1, 0, 1], hd: [0, 1, 0, -1], uaF: [4, 5, 4, 3], uaN: [-3, -2, -3, -4], faF: [-8, -10, -8, -9], faN: [-10, -8, -10, -11], hnN: [-6], hnF: [-4], thN: [-3, -2, -3, -4], shN: [4], thF: [3, 2, 3, 4], shF: [1], pelX: [0, .6, 0, -.6] } },
    walk: { dur: 1.05, loop: 1, k: { ...legs(WALK), uaN: [16, 12, 4, -6, -14, -6, 6, 14], faN: [-12, -10, -14, -22, -28, -22, -14, -10], uaF: rot([16, 12, 4, -6, -14, -6, 6, 14], 4), faF: rot([-12, -10, -14, -22, -28, -22, -14, -10], 4), pelY: [.4, 2, .4, -.6, .4, 2, .4, -.6], sp: [3], nk: [-1], hd: [-1, 0, -1, 0] } },
    run: { dur: .64, loop: 1, k: { ...legs(RUN), uaN: [42, 26, 0, -32, -46, -30, 0, 30], faN: [-80, -86, -92, -100, -104, -98, -90, -84], uaF: rot([42, 26, 0, -32, -46, -30, 0, 30], 4), faF: rot([-80, -86, -92, -100, -104, -98, -90, -84], 4), pelY: [1, 4, 1, -2, 1, 4, 1, -2], sp: [11], nk: [-6], hd: [-4] } },
    toddle: { dur: .8, loop: 1, k: { ...legs({ thN: [-18, -10, 2, 12, 16, 4, -8, -16], shN: [6, 10, 6, 4, 14, 30, 26, 10], ftN: [-6, 0, 0, 4, 10, 4, -4, -8] }), uaN: [-48, -42, -38, -44], uaF: [-44, -38, -48, -42], faN: [-30], faF: [-30], pel: [-4, 0, 4, 0, -4, 0, 4, 0], pelY: [0, 2, 0, 2], sp: [-2] } },
    sit: { dur: 4, loop: 1, k: { ...SIT, uaN: [-16, -15, -16, -17], faN: [-50, -48, -50, -51], uaF: [-10], faF: [-52], hnN: [-10], ch: [0, .6, 0, .3], nk: [0, 1, 0, -1] } },
    standup: { dur: 1.05, k: { pelY: [40, 36, 16, 0], thN: [-86, -78, -36, -3], shN: [86, 80, 36, 4], thF: [-82, -74, -32, 3], shF: [84, 76, 30, 1], sp: [-2, 24, 14, 0], ch: [0, 8, 4, 0], uaN: [-16, -30, -10, -3], faN: [-50, -40, -20, -10], uaF: [-10, -26, -6, 4], faF: [-52, -40, -16, -8] } },
    lie: { dur: 5, loop: 1, k: { ...LIE, ch: [0, 1.4, 0, .6] } },
    getup: { dur: 1.4, k: { pel: [-90, -60, -20, 0], pelY: [70, 46, 20, 0], thN: [-4, -50, -40, -3], shN: [6, 70, 40, 4], thF: [-2, -46, -30, 3], shF: [4, 66, 30, 1], uaN: [8, -20, -10, -3], uaF: [4, 20, 8, 4] } },
    lookaround: { dur: 4.5, loop: 1, upper: 1, k: { nk: [0, -3, -3, 2, 2, 0], hd: [0, -4, -4, 3, 3, 0], fht: [0, -.7, -.7, .9, .9, 0], fgx: [0, -1, -1, 1, 1, 0], fgy: [0, -.3, -.3, .2, .2, 0], ch: [0, -2, -2, 2, 2, 0] } },
    talk: { dur: 2.6, loop: 1, upper: 1, k: { uaN: [-8, -26, -14, -32, -10, -20], faN: [-42, -72, -54, -84, -40, -62], hnN: [0, -22, 8, -16, 4, -10], uaF: [2, -6, 0, -10, 2, -4], faF: [-14, -30, -20, -40, -14, -24], ch: [0, -2, 0, -1, 0, -1], hd: [0, -3, 2, -2, 1, -1] } },
    listen: { dur: 3.2, loop: 1, upper: 1, k: { nk: [0, 5, 0, 1, 4, 0], hd: [2, 4, 2, 3, 5, 2], uaN: [-4], faN: [-18], uaF: [2], faF: [-14] } },
    armscross: { dur: 3, loop: 1, upper: 1, k: { uaN: [-14, -13, -14], faN: [-112, -110, -112], hnN: [20], uaF: [-20, -19, -20], faF: [-104, -102, -104], hnF: [20], ch: [-2], hd: [-3] } },
    laugh: { dur: .9, loop: 1, upper: 1, k: { ch: [-6, -2, -8, -3], sp: [-4, 0, -6, -1], nk: [-6, -2, -8, -2], hd: [-8, -3, -10, -4], uaN: [-10, -14, -10, -16], faN: [-84, -92, -84, -96], hnN: [30], uaF: [6, 2, 6, 0], faF: [-30, -34, -30, -36], fsm: [1], fop: [.75, .45, .85, .5], flid: [.35, .5, .3, .5] } },
    smile: { dur: 3.5, loop: 1, upper: 1, k: { hd: [5, 7, 5, 6], nk: [2], uaN: [-4], faN: [-16], uaF: [2], faF: [-12] } },
    cry: { dur: 4.4, loop: 1, upper: 1, k: { sp: [6, 7, 6, 8, 6, 6, 6, 7], ch: [5, 8, 5, 9, 4, 4, 4, 6], nk: [10, 12, 10, 13, 7, 5, 7, 10], hd: [7, 9, 7, 9, 3, 1, 3, 7], uaN: [-26, -30, -26, -30, -50, -58, -50, -30], faN: [-110, -120, -110, -120, -128, -140, -128, -112], hnN: [-20, -20, -20, -20, 10, 26, 10, -20], uaF: [-30, -34, -30, -34, -16, -12, -16, -30], faF: [-118, -124, -118, -124, -60, -50, -60, -116] } },
    anger: { dur: 1.5, loop: 1, upper: 1, k: { sp: [5], ch: [-4, -2, -4, -3], hd: [-6], nk: [4], uaN: [-16, -40, -12, -36], faN: [-62, -104, -60, -100], hnN: [-10, 18, -10, 18], uaF: [12, 10, 12, 10], faF: [-22, -26, -22, -26] } },
    fear: { dur: 1, loop: 1, k: { sp: [-6, -5, -6, -5], ch: [-4], nk: [6], hd: [-2], uaN: [-58, -62, -58, -61], faN: [-112, -116, -112, -115], hnN: [-30], uaF: [-52, -56, -52, -55], faF: [-114, -118, -114, -117], thN: [-10], shN: [14], thF: [4], shF: [12], pelY: [3], pelX: [-2] } },
    surprise: { dur: 1.2, upper: 1, k: { sp: [0, -7, -6, -5], ch: [0, -5, -4, -4], hd: [0, -8, -7, -6], uaN: [-4, -52, -46, -44], faN: [-10, -108, -100, -98], hnN: [0, -40, -36, -34], uaF: [4, -40, -36, -34], faF: [-8, -100, -96, -94] } },
    think: { dur: 3.4, loop: 1, upper: 1, k: { uaN: [-30, -32, -30, -31], faN: [-146, -148, -146, -148], hnN: [-26, -20, -26, -22], uaF: [-14], faF: [-78], hnF: [10], hd: [6, 8, 6, 7], nk: [-2], fgx: [.4, .6, .4, .2], fgy: [-.8, -.9, -.7, -.8] } },
    hesitate: { dur: 2.4, loop: 1, upper: 1, k: { uaN: [-10, -18, -12, -16], faN: [-60, -80, -64, -76], hnN: [10, -10, 10, -10], uaF: [-6, -12, -8, -10], faF: [-56, -72, -60, -70], nk: [6, 8, 6, 8], hd: [4, -2, 4, -2], fgx: [-.6, .3, -.6, .2], fgy: [.5] } },
    phone: { dur: 2.2, loop: 1, upper: 1, prop: "phone", k: { uaN: [-14], faN: [-98, -100, -98, -100], hnN: [-28, -32, -28, -34], uaF: [-12], faF: [-96, -98, -96, -98], hnF: [-20], nk: [16, 17, 16, 17], hd: [8], fgy: [.9] } },
    call: { dur: 3, loop: 1, upper: 1, prop: "phone", k: { uaN: [-26], faN: [-152, -150, -152, -151], hnN: [-58], uaF: [-6, -16, -6, -12], faF: [-60, -80, -60, -70], hd: [-4, -2, -4, -3] } },
    computer: { dur: .9, loop: 1, k: { ...SIT, sp: [4], ch: [2], nk: [6], uaN: [-48], faN: [-46, -50, -46, -52], hnN: [-14, -4, -14, -6], uaF: [-44], faF: [-50, -46, -52, -46], hnF: [-6, -14, -6, -14], fgy: [.3] } },
    eat: { dur: 2.4, loop: 1, k: { ...SIT, sp: [4, 6, 4, 4], nk: [6, 2, 6, 8], uaN: [-22, -44, -30, -22], faN: [-64, -142, -100, -64], hnN: [-20, -50, -30, -20], uaF: [-28], faF: [-52], fop: [0, .35, .15, 0, .2, 0] }, prop: "spoon" },
    drink: { dur: 3.2, loop: 1, upper: 1, prop: "tea", k: { uaN: [-22, -42, -40, -22], faN: [-80, -150, -150, -80], hnN: [-24, -58, -58, -24], nk: [0, -8, -8, 0], hd: [0, -6, -6, 0], uaF: [-14], faF: [-64], flid: [1, .55, .55, 1] } },
    sleep: { dur: 5.5, loop: 1, k: { ...SIT, sp: [-10], ch: [-3, -1, -3, -2], nk: [22, 24, 22, 23], hd: [16, 18, 16, 17], uaN: [-10], faN: [-56], uaF: [-6], faF: [-58], flid: [0], fop: [.1, .2, .1, .15] } },
    dance: { dur: 1.3, loop: 1, k: { pelX: [-3, 0, 3, 0], pelY: [0, 2.6, 0, 2.6], sp: [-5, 0, 5, 0], hd: [-4, 0, 4, 0], uaN: [-150, -138, -156, -140], faN: [-26, -40, -20, -36], hnN: [-30, 30, -30, 30], uaF: [-112, -124, -108, -122], faF: [-40, -24, -44, -26], hnF: [30, -30, 30, -30], thN: [-14, -4, -2, -4], shN: [20, 8, 4, 8], thF: [-2, -4, -14, -4], shF: [4, 8, 20, 8], fsm: [.8] } },
    celebrate: { dur: .95, loop: 1, k: { pelY: [2, 7, -10, 0], thN: [-4, -24, -10, -4], shN: [6, 40, 10, 6], thF: [4, -20, -6, 4], shF: [4, 36, 8, 4], uaN: [-160, -150, -172, -162], faN: [-14, -30, -6, -12], hnN: [20], uaF: [-150, -142, -166, -154], faF: [-16, -30, -6, -12], sp: [-4], hd: [-8, -4, -10, -8], fsm: [1], fop: [.6] } },
    disappoint: { dur: 4.5, loop: 1, upper: 1, k: { ch: [6, 8, 6, 7], sp: [3], nk: [5, 7, 5, 6], hd: [3], uaN: [6, 4, 6, 5], faN: [-4], uaF: [8], faF: [-4], fgy: [.8] } },
    wave: { dur: .9, loop: 1, upper: 1, k: { uaN: [-160, -158, -160, -158], faN: [-18, -52, -18, -52], hnN: [10, -20, 10, -20], hd: [-3] } },
    hug: { dur: 2.4, loop: 1, upper: 1, k: { sp: [5, 6, 5, 6], ch: [3], nk: [8], hd: [10], uaN: [-42, -44, -42, -44], faN: [-58, -61, -58, -61], hnN: [-24], uaF: [-38, -40, -38, -40], faF: [-64], hnF: [-24], flid: [.15] } },
    holdhand: { dur: 3, loop: 1, upper: 1, k: { uaN: [-22, -24, -22, -23], faN: [-8], hnN: [-20] } },
    reach: { dur: 2, loop: 1, upper: 1, k: { uaN: [-58], faN: [-12], hnN: [-10], sp: [6] } },
    kiss: { dur: 2.6, loop: 1, upper: 1, k: { sp: [7], nk: [9], hd: [6], uaN: [-12], faN: [-62], uaF: [-8], faF: [-58], flid: [.05], fsm: [.25], foo: [.5] } },
    carry: { dur: 3, loop: 1, upper: 1, k: { uaN: [-16, -18, -16, -18], faN: [-84, -86, -84, -86], hnN: [-10], uaF: [-10, -12, -10, -12], faF: [-90, -92, -90, -92], nk: [12], hd: [8], sp: [-3] } },
    rock: { dur: 2.2, loop: 1, k: { uaN: [-16, -20, -16, -20], faN: [-84, -88, -84, -88], uaF: [-10, -14, -10, -14], faF: [-90, -94, -90, -94], nk: [12], hd: [8], sp: [-4, -2, -4, -2], pelX: [-2, 2, -2, 2], pel: [-2, 2, -2, 2] } },
    point: { dur: 2, loop: 1, upper: 1, k: { uaN: [-86, -90, -86, -88], faN: [-4], hnN: [-6], sp: [3] } },
    clap: { dur: .45, loop: 1, upper: 1, k: { uaN: [-36], faN: [-84, -98], hnN: [-30], uaF: [-38], faF: [-100, -82], hnF: [-30], hd: [-3] } },
    pray: { dur: 4, loop: 1, upper: 1, k: { uaN: [-34], faN: [-106, -108, -106, -108], hnN: [-50], uaF: [-36], faF: [-104, -106, -104, -106], hnF: [-50], nk: [12], hd: [8], flid: [.35] } },
    kneel: { dur: 4, loop: 1, k: { pelY: [34], thN: [-84], shN: [92], ftN: [-6], thF: [6], shF: [94], ftF: [30], sp: [6], nk: [10], uaN: [-16], faN: [-40], uaF: [-10], faF: [-30] } },
    crouch: { dur: 3, loop: 1, k: { pelY: [30], thN: [-100], shN: [130], ftN: [-30], thF: [-70], shF: [120], ftF: [-40], sp: [24], nk: [-8], uaN: [-50], faN: [-30], uaF: [-44], faF: [-34] } },
    carrybox: { dur: 1.05, loop: 1, prop: "box", k: { ...legs(WALK), uaN: [-52], faN: [-60], uaF: [-50], faF: [-62], sp: [-4], pelY: [.4, 2, .4, -.6, .4, 2, .4, -.6] } },
    jump: { dur: 1.1, k: { pelY: [0, 10, -26, -24, 8, 0], thN: [-4, -40, -60, -30, -30, -4], shN: [6, 60, 70, 40, 50, 6], thF: [4, -36, -20, 10, -20, 4], shF: [4, 56, 90, 60, 40, 4], uaN: [10, 30, -120, -100, -20, -4], uaF: [10, 34, -110, -90, -10, 4], sp: [0, 14, 4, 0, 10, 0] } },
    throwup: { dur: 1.2, k: { uaN: [-10, 20, -175, -170], faN: [-30, -80, -10, -6], uaF: [-10, 10, -160, -150], faF: [-30, -60, -10, -8], pelY: [0, 6, -4, 0], hd: [0, 2, -14, -12], fsm: [.4, .5, 1, 1], fop: [0, 0, .7, .6] } },
    slam: { dur: 1, k: { uaN: [-10, -60, -86, -60, -10], faN: [-30, -80, -10, -10, -20], sp: [2, -2, 10, 6, 2], hd: [-4, -6, -2, -2, -4] } },
    shrug: { dur: 1.6, k: { uaN: [-2, -12, -12, -4], faN: [-10, -84, -84, -12], hnN: [0, -50, -50, 0], uaF: [2, -8, -8, 2], faF: [-8, -80, -80, -10], ch: [0, -3, -3, 0], hd: [0, 8, 8, 0] } },
    facepalm: { dur: 2.2, loop: 1, upper: 1, k: { uaN: [-34], faN: [-148, -150, -148, -150], hnN: [-50], nk: [14], hd: [10], uaF: [6], faF: [-10] } },
    nervous: { dur: 1.4, loop: 1, upper: 1, k: { uaN: [-18, -20, -18, -21], faN: [-80, -86, -80, -88], hnN: [-20, 10, -20, 10], uaF: [-18, -19, -18, -20], faF: [-82, -78, -84, -78], hnF: [-30, 0, -30, 0], nk: [5], fgx: [-.5, .4, -.2, .6], fgy: [.4] } },
    crawl: { dur: 1.1, loop: 1, k: { pel: [68], pelY: [46, 47, 46, 47], sp: [6], nk: [-32], hd: [-30], thN: [-70, -52, -70, -88], shN: [92, 100, 92, 84], ftN: [30], thF: [-70, -88, -70, -52], shF: [92, 84, 92, 100], ftF: [30], uaN: [-66, -84, -66, -48], faN: [-8], hnN: [-20], uaF: [-66, -48, -66, -84], faF: [-8], hnF: [-20] } },
    ride: { dur: .9, loop: 1, k: { pelY: [26], thN: [-70, -40, -70, -100], shN: [60, 40, 60, 90], thF: [-40, -70, -100, -70], shF: [40, 60, 90, 60], sp: [10], uaN: [-70], faN: [-20], uaF: [-66], faF: [-22] } },
    sway: { dur: 3.6, loop: 1, k: { pelX: [-2, 2, -2, 2], sp: [-2, 2, -2, 2], hd: [-3, 3, -3, 3], uaN: [-4], faN: [-14], uaF: [4], faF: [-12] } },
    baby: { dur: 3.5, loop: 1, k: { pel: [-72], pelY: [87], thN: [-70, -60, -76, -62], shN: [80, 60, 90, 70], thF: [-60, -74, -64, -70], shF: [70, 86, 66, 80], uaN: [-90, -70, -100, -80], faN: [-60, -80, -50, -70], uaF: [-80, -96, -70, -90], faF: [-70, -60, -80, -64], nk: [-20], hd: [-10] } }
  };
  for (const c of Object.values(C)) for (const k in c.k) if (!Array.isArray(c.k[k])) c.k[k] = [c.k[k]]; // scalars → one-key tracks
  // ---------- state machine: name → clips + emotion target ----------
  const ST = {
    idle: { b: "idle" }, walk: { b: "walk" }, run: { b: "run" }, sit: { b: "sit", seat: 1 }, standup: { b: "standup", next: "idle" },
    lookaround: { b: "idle", u: "lookaround", e: { surprise: .15 } }, talk: { b: "idle", u: "talk", talk: 1 }, listen: { b: "idle", u: "listen", e: { calm: .4 } },
    laugh: { b: "idle", u: "laugh", e: { joy: 1 } }, smile: { b: "idle", u: "smile", e: { joy: .65 } }, cry: { b: "idle", u: "cry", e: { sad: 1 } },
    anger: { b: "idle", u: "anger", e: { anger: 1 }, talk: 1 }, fear: { b: "fear", e: { fear: 1 } }, surprise: { b: "idle", u: "surprise", e: { surprise: 1 } },
    think: { b: "idle", u: "think", e: { calm: .3 } }, hesitate: { b: "idle", u: "hesitate", e: { fear: .3, shame: .3 } }, phone: { b: "idle", u: "phone" }, call: { b: "idle", u: "call", talk: 1 },
    computer: { b: "computer", seat: 1, e: { calm: .4 } }, eat: { b: "eat", seat: 1, e: { joy: .3 } }, drink: { b: "idle", u: "drink", e: { calm: .5 } }, sitdrink: { b: "sit", u: "drink", seat: 1, e: { calm: .5 } },
    sleep: { b: "sleep", seat: 1, e: { tired: 1 } }, lie: { b: "lie", lying: 1 }, getup: { b: "getup", next: "idle" }, dance: { b: "dance", e: { joy: .9 } }, celebrate: { b: "celebrate", e: { joy: 1 } },
    disappoint: { b: "idle", u: "disappoint", e: { sad: .6, shame: .2 } }, wave: { b: "idle", u: "wave", e: { joy: .6 } }, hug: { b: "idle", u: "hug", e: { love: .8 } },
    holdhand: { b: "walk", u: "holdhand", e: { love: .6 } }, holdstill: { b: "idle", u: "holdhand", e: { love: .6 } }, kiss: { b: "idle", u: "kiss", e: { love: 1 } }, carry: { b: "idle", u: "carry", e: { love: .7 } },
    rock: { b: "rock", e: { love: .8 } }, point: { b: "idle", u: "point" }, clap: { b: "idle", u: "clap", e: { joy: .8 } }, pray: { b: "idle", u: "pray", e: { calm: .7, sad: .2 } },
    kneel: { b: "kneel", e: { calm: .3 } }, crouch: { b: "crouch" }, carrybox: { b: "carrybox" }, jump: { b: "jump", next: "idle", e: { joy: .9 } }, throwup: { b: "throwup", next: "celebrate", e: { joy: 1 } },
    slam: { b: "slam", next: "anger", e: { anger: 1 } }, shrug: { b: "shrug", next: "idle" }, facepalm: { b: "idle", u: "facepalm", e: { shame: .6 } }, nervous: { b: "idle", u: "nervous", e: { fear: .55 } },
    armscross: { b: "idle", u: "armscross", e: { anger: .35 } }, reach: { b: "idle", u: "reach" }, crawl: { b: "crawl" }, ride: { b: "ride", e: { joy: .7, fear: .2 } }, sway: { b: "sway" },
    toddle: { b: "toddle", e: { joy: .5 } }, baby: { b: "baby" }, sitcry: { b: "sit", u: "cry", seat: 1, e: { sad: 1 } }, sittalk: { b: "sit", u: "talk", seat: 1, talk: 1 }, sitlisten: { b: "sit", u: "listen", seat: 1 },
    sitlaugh: { b: "sit", u: "laugh", seat: 1, e: { joy: 1 } }, sitthink: { b: "sit", u: "think", seat: 1 }, sitphone: { b: "sit", u: "phone", seat: 1 }, sitnervous: { b: "sit", u: "nervous", seat: 1, e: { fear: .6 } }, sitsad: { b: "sit", u: "disappoint", seat: 1, e: { sad: .7 } }, sithold: { b: "sit", u: "carry", seat: 1, e: { love: .7 } }
  };
  // ---------- faces ----------
  const FACE0 = { sm: .08, op: 0, oo: 0, bi: 0, bu: 0, lid: 1, bl: 0, tr: 0 };
  const FX = {
    joy: { sm: 1, op: .18, bu: .25, lid: .82, bl: .12 }, sad: { sm: -.7, op: .04, bi: 1, lid: .72, gy: .5 }, anger: { sm: -.55, op: .14, bi: -1.1, bu: -.2, lid: .78, bl: .25 },
    fear: { sm: -.4, op: .35, oo: .3, bi: .8, bu: .9, lid: 1.28 }, surprise: { sm: 0, op: .7, oo: .8, bu: 1.1, lid: 1.32 }, love: { sm: .6, lid: .78, bl: .75 },
    shame: { sm: -.15, bi: .4, lid: .62, bl: .6, gy: .8, gx: -.5 }, tired: { sm: -.1, lid: .45, bi: .2 }, calm: { sm: .2, lid: .9 }
  };
  const EMO = Object.keys(FX);
  const POSTURE = {}; // emotion → {bone: degrees at full intensity} (ANIM.registerEmotion)

  function sample(clip, t, out, w = 1, only) {
    if (!clip) return;
    const d = clip.dur, u = clip.loop ? ((t % d) + d) % d / d : cl(t / d, 0, 1);
    for (const ch in clip.k) {
      if (only && !only[ch]) continue;
      const a = clip.k[ch], n = a.length; let v;
      if (n === 1) v = a[0];
      else if (clip.loop) { const x = u * n, i = Math.floor(x) % n, f = x - Math.floor(x); const p0 = a[(i - 1 + n) % n], p1 = a[i], p2 = a[(i + 1) % n], p3 = a[(i + 2) % n]; v = .5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f); }
      else { const x = u * (n - 1), i = Math.min(n - 2, Math.floor(x)); v = lerp(a[i], a[i + 1], ease(x - i)); }
      out[ch] = out[ch] === undefined || w >= 1 ? (out[ch] === undefined ? v : lerp(out[ch], v, w)) : lerp(out[ch], v, w);
    }
  }
  const UPPER = { sp: 1, ch: 1, nk: 1, hd: 1, uaN: 1, faN: 1, hnN: 1, uaF: 1, faF: 1, hnF: 1, fsm: 1, fop: 1, flid: 1, fgx: 1, fgy: 1, fht: 1, foo: 1 };

  // ---------- personality (traits of the player P.tr, an NPC's agent traits if present, else from the seed) ----------
  function personality(p, seed) {
    const r = Rig.rng(seed ^ 0x9e3779b9), tr = (p && (p.agent && (p.agent.traits || p.agent.big5))) || (p && p.tr) || {};
    const g = (ks, def) => { for (const k of ks) if (typeof tr[k] === "number") return tr[k] > 1 ? tr[k] / 100 : tr[k]; return def; };
    const ext = g(["extraversion", "e", "E", "social"], r()), neu = g(["neuroticism", "n", "N"], null), conf = g(["confidence"], r());
    const anx = neu != null ? neu : cl(1 - conf * .8 - g(["patience"], r()) * .3 + .25, 0, 1);
    return { ext, anx, pride: cl(conf * .7 + g(["independence"], r()) * .3, 0, 1), warm: g(["empathy", "agreeableness", "a", "A", "family"], r()),
      expr: .7 + ext * .5, introvert: ext < .38, anxious: anx > .62, proud: conf > .68 };
  }

  // ---------- an actor: one living character ----------
  let ACT_ID = 0;
  class Actor {
    constructor(person, o = {}) {
      this.uid = ++ACT_ID; this.person = person; this.C = Rig.prepare(person, o); this.seed = this.C.id.seed;
      this.x = o.x || 0; this.y = o.y || 0; this.dir = o.dir || 1; this.s = o.s || 1; this.z = o.z || 0;
      this.L = { b: { clip: C.idle, t: (this.seed % 97) / 10, prev: null, pt: 0, w: 1, fade: .4 }, u: { clip: null, t: 0, prev: null, pt: 0, w: 1, fade: .4 } };
      this.state = "idle"; this.queue = []; this.emo = Object.fromEntries(EMO.map(k => [k, 0])); this.emoT = { ...this.emo };
      this.pers = personality(person, this.seed); this.nextBlink = 1 + (this.seed % 30) / 10; this.blinkT = -1; this.sacc = { t: 0, x: 0, y: 0 };
      this.look = null; this.target = null; this.talking = 0; this.prop = { N: "", F: "" }; this.attach = null; this.cheap = !!o.cheap; this.flip = 0;
      this.pose = { x: this.x, y: this.y, dir: this.dir, s: this.s }; this.face = { ...FACE0 }; this.time = 0; this.lastState = 0;
      if (o.state) this.set(o.state, { now: 1 });
    }
    // Animation director: change state through the state machine
    set(name, o = {}) {
      const S = ST[name]; if (!S) return this;
      const cur = ST[this.state] || ST.idle;
      if (!o.now && !o.chain) {
        if (cur.seat && !S.seat && name !== "standup" && name !== "sleep") { this.queue = [[name, o]]; return this.set("standup", { chain: 1 }); }
        if (cur.lying && !S.lying && name !== "getup") { this.queue = [[name, o]]; return this.set("getup", { chain: 1 }); }
      }
      if (!o.chain) this.queue = o.keepQueue ? this.queue : [];
      this.state = name; this.stateT = 0;
      const fade = o.now ? 0 : o.fade ?? (S.seat !== cur.seat ? .75 : .35);
      this._layer("b", C[S.b], fade); this._layer("u", S.u ? C[S.u] : null, fade);
      const pr = (S.u && C[S.u].prop) || C[S.b].prop || o.prop || ""; this.prop.N = pr; this.prop.F = o.propF || "";
      if (S.e || o.e) this.feel({ ...(S.e || {}), ...(o.e || {}) }, o.hold);
      this.talking = S.talk ? 1 : 0;
      if (o.now) { for (const k in this.emoT) this.emo[k] = this.emoT[k]; }
      return this;
    }
    _layer(l, clip, fade) {
      const L = this.L[l]; if (L.clip === clip) return;
      L.prev = L.clip; L.pt = L.t; L.clip = clip; L.t = clip && clip.loop ? (this.seed % 13) / 10 : 0; L.w = fade > 0 ? 0 : 1; L.fade = fade || .001;
    }
    // Emotion agent: set targets; values follow at limited speed
    feel(e = {}, hold) { for (const k of EMO) this.emoT[k] = hold ? Math.max(this.emoT[k] * .5, e[k] || 0) : e[k] || 0; return this; }
    moveTo(x, o = {}) { this.target = { x, run: !!o.run, slow: !!o.slow, v: o.v, then: o.then || (this.state === "walk" || this.state === "run" ? "idle" : this.state), face: o.face }; this.set(o.run ? "run" : (o.anim || (this.C.D.age < 3 ? "toddle" : "walk")), { keepQueue: 1 }); return this; }
    lookAt(a) { this.look = a; return this; }
    update(dt, T) {
      this.time += dt; this.stateT = (this.stateT || 0) + dt;
      const D = this.C.D, sp = D.speed;
      // Movement agent
      if (this.target && !this.attach) {
        const v = this.target.v || (this.target.run ? 250 : this.C.D.age < 3 ? 70 : this.target.slow ? 70 : 118) * D.L * (this.C.D.age < 3 ? 1 : sp) * this.s, dx = this.target.x - this.x;
        if (Math.abs(dx) < v * dt + .5) { this.x = this.target.x; const t = this.target; this.target = null; if (t.face) this.dir = t.face; this.set(t.then); }
        else { this.x += Math.sign(dx) * v * dt; this.dir = Math.sign(dx); }
      }
      if (this.look && !this.target && this.look.x !== this.x && !this.lockDir) this.dir = this.look.x > this.x ? 1 : -1;
      // Emotion agent: approach targets (rise fast, fall slow)
      for (const k of EMO) { const a = this.emo[k] || 0, b = this.emoT[k] || 0, r = b > a ? 2.2 : .7; this.emo[k] = a + (b - a) * Math.min(1, r * dt); }
      // layers
      const step = sp * (this.cheap ? 1 : 1);
      for (const l of ["b", "u"]) { const L = this.L[l]; L.t += dt * step; L.pt += dt * step; if (L.w < 1) L.w = Math.min(1, L.w + dt / L.fade); }
      const Lb = this.L.b;
      if (Lb.clip && !Lb.clip.loop && Lb.t >= Lb.clip.dur) { const S = ST[this.state]; const q = this.queue.shift(); if (q) this.set(q[0], { ...q[1], chain: 1 }); else if (S && S.next) this.set(S.next, { chain: 1 }); }
      const p = { x: this.x, y: this.y, dir: this.dir, s: this.s };
      if (Lb.prev && Lb.w < 1) { sample(Lb.prev, Lb.pt, p); sample(Lb.clip, Lb.t, p, ease(Lb.w)); } else sample(Lb.clip, Lb.t, p);
      const Lu = this.L.u;
      if (Lu.clip || (Lu.prev && Lu.w < 1)) {
        const tmp = {}; let w = ease(Lu.w);
        if (Lu.clip) sample(Lu.clip, Lu.t, tmp); else { sample(Lb.clip, Lb.t, tmp, 1, UPPER); }
        if (Lu.prev && Lu.w < 1) { const pv = {}; sample(Lu.prev, Lu.pt, pv); for (const k in tmp) if (pv[k] !== undefined) tmp[k] = lerp(pv[k], tmp[k], w); else if (p[k] !== undefined) tmp[k] = lerp(p[k], tmp[k], w); for (const k in pv) if (tmp[k] === undefined) tmp[k] = lerp(pv[k], p[k] ?? 0, w); w = 1; }
        for (const k in tmp) if (UPPER[k]) p[k] = p[k] === undefined ? tmp[k] * w : lerp(p[k], tmp[k], w);
      }
      // Body language agent: posture from emotion, scaled by personality
      const e = this.emo, P2 = this.pers, sadVis = e.sad * (P2.proud ? .55 : 1);
      const add = (k, v) => p[k] = (p[k] || 0) + v;
      add("nk", sadVis * 4 + e.shame * 6 - e.joy * 2 + e.anger * 3 + D.stoop * 12); add("ch", sadVis * 4 - e.joy * 2 - (P2.proud ? 2 : 0) + D.stoop * 6); add("sp", e.anger * 3 - e.fear * 3 + D.stoop * 8 + e.tired * 4);
      for (const k in POSTURE) { const v = e[k] || 0; if (v > .01) for (const b in POSTURE[k]) add(b, POSTURE[k][b] * v); }
      add("uaN", e.fear * -6); add("uaF", e.fear * -6); add("hd", -e.joy * 2 + e.love * 3 + sadVis * 2);
      if (!ST[this.state].seat && !ST[this.state].lying) { add("shN", D.stoop * 10); add("thN", -D.stoop * 6); add("shF", D.stoop * 10); add("thF", -D.stoop * 6); add("pelY", D.stoop * 2.4); }
      // additive layer: breathing, fear tremble, anxious fidget
      const br = Math.sin(this.time * (e.fear > .5 || e.anger > .5 ? 4.6 : 1.7 + e.joy * .4)) * (this.cheap ? .5 : 1);
      add("ch", br * .9); add("uaN", br * .8); add("uaF", -br * .6); add("pelY", e.tired > .8 ? br * .4 : 0);
      if (e.fear > .4) { const tr = Math.sin(this.time * 31) * e.fear * 1.2; add("hnN", tr * 6); add("hd", tr); }
      if (P2.anxious && !this.cheap && this.state === "idle") add("hnN", Math.sin(this.time * 5.3) * 8);
      if (ST[this.state].seat && !this.floor) p.y -= (1 - D.L) * 47 * this.s; // children sit on the same chairs
      p.propN = this.prop.N; p.propF = this.prop.F; if (this.flipProp) p.propNr = 0;
      if (this.attach) { const A = this.attach, W = Rig.solve(A.actor.C.D, A.actor.pose), m = W[A.bone || "hnN"]; p.x = m[4] + (A.dx || 0) * A.actor.dir; p.y = m[5] + (A.dy || 0); p.dir = A.dir ?? A.actor.dir; this.x = p.x; this.y = p.y; }
      // Face agent
      const f = { ...FACE0 }; let sum = 0; for (const k of EMO) sum += this.emo[k] || 0;
      const nrm = sum > 1 ? 1 / sum : 1, ex = P2.expr;
      for (const k of EMO) { const v = (this.emo[k] || 0) * nrm * (k === "sad" && P2.proud ? .7 : 1) * (k === "calm" ? 1 : ex); if (v < .01) continue; const X = FX[k]; for (const c in X) f[c] = (f[c] ?? 0) + (X[c] - (FACE0[c] ?? 0)) * Math.min(1.2, v); }
      f.tr = cl((this.emo.sad - .62) * 3, 0, 1) * (P2.proud ? .6 : 1);
      if (p.fsm !== undefined) f.sm = lerp(f.sm, p.fsm, .8); if (p.fop !== undefined) f.op = Math.max(f.op, p.fop); if (p.flid !== undefined) f.lid = Math.min(f.lid, p.flid);
      if (p.foo !== undefined) f.oo = p.foo; if (p.fgx !== undefined) f.gx = p.fgx; if (p.fgy !== undefined) f.gy = p.fgy; if (p.fht !== undefined) f.ht = p.fht;
      // Conversation agent: visemes while talking
      if (this.talking) { const s = this.time * 13 + this.seed % 7, v = Math.abs(Math.sin(s) * Math.sin(s * .37 + 1)); f.op = Math.max(f.op, v * .55 * (this.emo.anger > .5 ? 1.2 : 1)); f.oo = Math.max(f.oo || 0, (Math.sin(s * .5) > .6) * .5); }
      // gaze: at the partner, saccades, introverts glance away
      if (!this.cheap) {
        this.sacc.t -= dt; if (this.sacc.t <= 0) { const r = Rig.rng(this.seed + Math.floor(this.time * 10)); this.sacc = { t: .7 + r() * 2.2, x: (r() - .5) * .5, y: (r() - .5) * .35, away: P2.introvert && r() < .35 }; }
        if (f.gx === undefined || p.fgx === undefined) f.gx = (this.look ? .65 : 0) + this.sacc.x + (this.sacc.away && this.look ? -1.2 : 0);
        if (p.fgy === undefined) f.gy = (f.gy || 0) + this.sacc.y + (this.sacc.away && this.look ? .4 : 0);
        if (this.look && p.fht === undefined) f.ht = -.15;
      }
      // blinks (faster when anxious, none while asleep)
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkT = 0; const r = Rig.rng(this.seed + Math.floor(this.time * 7)); this.nextBlink = (P2.anxious ? 1.2 : 2.2) + r() * 3.4; }
      if (this.blinkT >= 0) { this.blinkT += dt; f.blink = this.blinkT < .07 ? this.blinkT / .07 : this.blinkT < .16 ? 1 - (this.blinkT - .07) / .09 : 0; if (this.blinkT > .16) this.blinkT = -1; }
      this.pose = p; this.face = f;
      return p;
    }
  }
  // ---------- quality guard: check clips against joint limits and layer rules ----------
  function validate() {
    const errs = [];
    for (const [n, c] of Object.entries(C)) {
      if (!(c.dur > 0)) errs.push(n + ": dur");
      for (const [ch, a] of Object.entries(c.k)) {
        if (!Array.isArray(a) || !a.length || a.some(v => !isFinite(v))) errs.push(n + "." + ch + ": dəyər");
        const L = Rig.LIM[ch]; if (L && a.some(v => v < L[0] - 1 || v > L[1] + 1)) errs.push(n + "." + ch + ": oynaq həddi");
        if (c.upper && !UPPER[ch]) errs.push(n + "." + ch + ": yuxarı qat ayaqlara toxuna bilməz");
      }
    }
    for (const [n, s] of Object.entries(ST)) { if (!C[s.b]) errs.push(n + ": baza klipi yoxdur"); if (s.u && !C[s.u]) errs.push(n + ": yuxarı klip yoxdur"); if (s.u && !C[s.u].upper) errs.push(n + ": yuxarı qatda tam-bədən klipi"); }
    return errs;
  }
  return { Actor, CLIPS: C, STATES: ST, FX, EMO, POSTURE, sample, validate, personality, ease };
})();
if (typeof globalThis !== "undefined") globalThis.Anim = Anim;
