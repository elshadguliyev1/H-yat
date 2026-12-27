// Plugin: core_extras — reference plugin that exercises every ANIM.register* call (copy it to start a new one).
"use strict";
(function () {
  // emotions beyond the core nine (face params: sm smile, op open, oo "o", bi inner-brow, bu brow up, bq one brow, lid, bl blush, sq squint, smirk, gx/gy gaze)
  ANIM.registerEmotion("disgust", { face: { sm: -.35, smirk: -.7, op: .12, bi: -.6, bu: -.1, lid: .7, sq: .6, gx: -.3 }, posture: { hd: -4, nk: -3, sp: -3 }, gestureSet: ["shrug", "armscross"] });
  ANIM.registerEmotion("pride", { face: { sm: .45, smirk: .4, lid: .78, bu: .15, gy: -.3 }, posture: { ch: -5, nk: -4, hd: -3 }, gestureSet: ["armscross", "smile"] });
  ANIM.registerEmotion("confused", { face: { sm: -.15, bq: 1.1, bi: .3, op: .08, gx: .5, gy: -.5, smirk: .4 }, posture: { hd: 6, nk: 3 }, gestureSet: ["think", "shrug", "lookaround"] });
  ANIM.registerEmotion("hope", { face: { sm: .35, bi: .5, bu: .4, lid: 1.05, gy: -.6 }, posture: { ch: -2, hd: -4 }, gestureSet: ["pray", "lookaround"] });
  // a clip + state: shivering in the cold
  ANIM.registerClip("shiver", { dur: .3, loop: 1, upper: 1, k: { uaN: [-24, -22], faN: [-118, -114], hnN: [-20], uaF: [-22, -24], faF: [-116, -120], hnF: [-20], ch: [-2, -1.4], nk: [6], hd: [2, 3] } });
  ANIM.registerState("shiver", { b: "idle", u: "shiver", e: { fear: .2, tired: .3 } });
  // a prop: umbrella held overhead
  ANIM.registerProp("umbrella", `<path d="M1 4V-34" stroke="#3a2a20" stroke-width="1.1"/><path d="M-20 -30Q1 -52 22 -30Q16 -33 11 -30Q6 -34 1 -30Q-4 -34 -9 -30Q-14 -33 -20 -30Z" fill="#7c2f3a" stroke="#4a1a22" stroke-width=".7"/><path d="M1 4q0 3 -3 3" stroke="#3a2a20" stroke-width="1.1" fill="none"/>`);
  ANIM.registerClip("umbrellawalk", { dur: 1.05, loop: 1, upper: 1, prop: "umbrella", k: { uaN: [-28], faN: [-118], hnN: [-56], uaF: [6, 2, -4, 2], faF: [-14] } });
  ANIM.registerState("umbrella", { b: "walk", u: "umbrellawalk" });
  ANIM.registerState("umbrellastand", { b: "idle", u: "umbrellawalk" });
  // a background
  ANIM.registerBackground("rooftop", c => `<rect width="320" height="140" fill="${c.night ? "#121a30" : "#c9d6e6"}"/><g fill="${c.night ? "#1d2540" : "#9fb0c2"}">${[0, 40, 70, 120, 170, 210, 260, 290].map((x, i) => `<rect x="${x}" y="${50 + (i * 37) % 30}" width="${28 + (i * 7) % 14}" height="80"/>`).join("")}</g>${c.night ? [20, 90, 150, 230, 300].map(x => `<rect x="${x}" y="70" width="3" height="4" fill="#ffd27a" opacity=".8"/>`).join("") : ""}<rect y="112" width="320" height="28" fill="#5a5450"/><path d="M0 112h320" stroke="#3a3430" stroke-width="2"/>`);
  ANIM.registerBgContext("rooftop", { outdoor: 1 });
  // a scenario + an event matcher (rainy walk home)
  ANIM.registerScenario("rainwalk", { bg: "street", label: "Yağışda çətir altında evə", group: "EXTRA", make: W => ({ dur: 10, loop: 1, ctx: { weather: "yağış", evening: 1 }, cast: [ANIM.cast(W.me, 30, { state: "umbrella", e: { calm: .4, tired: .3 } }), ANIM.cast(W.partner, 10, { state: "walk", look: 0 })],
    tl: [[0, s => { s.move(0, 170, { then: "umbrellastand", slow: 1 }); s.move(1, 150, { then: "shiver" }); }], [5, s => { s.look(0, 1); s.feel(0, { love: .5 }); s.look(1, 0); s.set(1, "smile"); }], [7.5, s => { s.move(1, 200, { then: "holdstill" }); }]] }) });
  ANIM.registerEventMatcher((e) => /yağış|çətir|islandı|leysan/.test([e.id, e.t].join(" ").toLowerCase()) ? "rainwalk" : null);
  // crowd behaviour: two auto NPCs who are close start gossiping (one talks, the other listens)
  ANIM.registerCrowdBehavior("gossip", { chance: .3, when: (a, S) => S.actors.some(b => b !== a && b.auto && Math.abs(b.x - a.x) < 40), run: (a, S) => { const b = S.actors.find(x => x !== a && x.auto && Math.abs(x.x - a.x) < 40); a.lookAt(b); b.lookAt(a); a.set("talk"); b.set("listen"); } });
  // wardrobe: a bazaar trader outfit and an NPC job alias
  ANIM.registerOutfit("bazaar_trader", { parts: { top: "shirt", sleeve: "rolled", outer: "vest", bottom: "trousers", shoe: "shoe", head: ["kepka", null] }, palette: { top: ["#e9dccb", "#cfd6dc"], outer: ["#5a4a3a", "#3d4a5a"], bottom: ["#4a4038"], head: "#3a3a3e", shoe: "#3b2b20" }, tags: { age: [30, 90], g: "k", ctx: ["iş", "bazar"], job: ["bazarci"] } });
  ANIM.registerJobAlias("bazarda satıcı", "bazarci");
  // a light preset
  ANIM.registerLight("dawn", { tint: "#ffc9b0", blend: .22, glow: "#ffe0c0", rim: "#ffe6cc" });
})();
