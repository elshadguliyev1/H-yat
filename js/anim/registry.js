// ================= Canlı personajlar · 6. PLAGİN API (ANIM.*) =================
// One stable entry point so many agents/plugins can extend the animation system WITHOUT editing core files.
// Load order: rig.js → wardrobe.js → anim.js → world.js → stage.js → director.js → registry.js → plugins/index.js.
// A plugin is js/anim/plugins/<name>.js, listed once in the manifest array in js/anim/plugins/index.js.
// Everything registers into live tables, so registering at any time (even after scenes exist) is safe.
//
//  ANIM.registerClip(name, {dur, loop?, upper?, prop?, k:{channel:[values…]}})
//      channels: bones (pel sp ch nk hd uaN faN hnN uaF faF hnF thN shN ftN thF shF ftF, degrees), pelX/pelY (offsets),
//      face overrides fsm fop flid fgx fgy fht foo. upper:1 → may only touch upper-body + face channels.
//  ANIM.registerState(name, {b: baseClip, u?: upperClip, e?: {emotion: 0..1}, seat?, lying?, talk?, next?})
//  ANIM.registerEmotion(name, {face:{sm,op,oo,bi,bu,bq,lid,bl,tr,gx,gy,sq,smirk,w}, posture:{bone: deg at full}, gestureSet:[state…]})
//  ANIM.registerScenario(name, {bg, label, fg?, group?: "INTERACTIONS"|"GROUP"|"ENV"|"EXTRA", make: W => ({dur, loop?, ctx?, cast:[…], tl:[[t, s => …]]})})
//      helpers for make(): ANIM.cast(person, x, opts) → cast entry; W = Director.who(P) (me, partner, parent, kid, baby, friend…)
//  ANIM.registerBackground(name, ctx => svg)         ctx = {season, city, weather, night, evening, tone}; 320×140 viewBox
//  ANIM.registerProp(name, svgStringOrFn)             drawn in the palm frame (wrist at 0,0, fingers toward +y)
//  ANIM.registerEventMatcher((event, W) => scenarioName | null)   checked before the built-in rules
//  ANIM.registerActionScene(actionId | "*", scenarioName | (action, W, ctx) => scenarioName | null)   scene shown after an activity
//  ANIM.registerCrowdBehavior(name, {chance?: 0..1, when(actor, scene) → bool, run(actor, scene, api)})
//  ANIM.registerOutfit(id, def)                       see js/anim/wardrobe.js header for the format
//  ANIM.registerPart(slot, name, fn)                  new garment shapes: slot top|outer|acc → fn(G, D, O) → svg;
//                                                     head → {hides, front(c), back?(c)}; shoe → fn(colour) → svg
//  ANIM.registerJobAlias(text, careerId)              NPC job text → wardrobe job id
//  ANIM.registerLight(name, {tint, glow?, rim?, blend?})  scene lighting preset (see LIGHTS)
//  ANIM.registerBgContext(bgName, {context, outdoor, light})  what a background implies for clothes and light
//  ANIM.plugins — names of the loaded plugins; ANIM.loaded(name) marks one (index.js does it).
"use strict";
const ANIM = (() => {
  const G = globalThis, actScenes = {}, matchers = [], crowd = {}, emotions = {}, plugins = [];
  const arr = v => Array.isArray(v) ? v : [v];
  // lighting presets: multiply tint over the stage (characters + background together), optional glow and rim light
  const LIGHTS = {
    day: { tint: "#fffaf0", blend: .0, rim: "" },
    evening: { tint: "#ffb27a", blend: .26, glow: "#ffcf8a", rim: "#ffd39a" },
    night: { tint: "#6f82c8", blend: .42, rim: "#9fc4ff" },
    rain: { tint: "#9aa6b4", blend: .3, rim: "#cfe0f0" },
    candle: { tint: "#ffa860", blend: .3, glow: "#ffbf6a", rim: "#ffc27a" },
    interior: { tint: "#ffe0b8", blend: .12, rim: "" }
  };
  // background → wardrobe context, outdoor flag, default light
  const BGCTX = {
    office: { context: "iş" }, interview: { context: "iş" }, school: { context: "məktəb", outdoor: 1 }, campus: { context: "məktəb", outdoor: 1 },
    hospital: { context: "xəstəxana" }, corridor: { context: "xəstəxana" }, wedding: { context: "toy", light: "candle" }, cemetery: { context: "yas", outdoor: 1 },
    prison: { context: "həbs" }, gym: { context: "idman" }, party: { context: "bayram", light: "evening" }, room: { context: "ev", light: "interior" }, sofa: { context: "ev", light: "interior" },
    dining: { context: "ev", light: "interior" }, bedroom: { context: "ev", light: "interior" }, nursery: { context: "ev", light: "interior" }, door: { context: "ev" }, rainwin: { context: "ev", light: "rain" },
    street: { outdoor: 1 }, park: { outdoor: 1 }, bazaar: { outdoor: 1 }, station: { outdoor: 1 }, balcony: { context: "ev", outdoor: 1 }, bonfire: { outdoor: 1, light: "candle" }, cafe: { light: "interior" }, airport: {}
  };
  function lightFor(ctx = {}, bg) {
    const b = BGCTX[bg] || {};
    if (ctx.light && LIGHTS[ctx.light]) return ctx.light;
    if (ctx.night) return b.light === "candle" || b.light === "interior" ? "candle" : "night";
    if (ctx.weather === "yağış" && b.outdoor) return "rain";
    if (ctx.evening) return b.light === "interior" ? "candle" : "evening";
    return b.light || "day";
  }
  // stage HTML for a light: a tint layer (mix-blend multiply) + a soft glow; the rim class turns on .rl strokes
  function lightLayer(name) {
    const L = LIGHTS[name]; if (!L || !L.blend) return "";
    return `<div class="an-light" style="background:${L.tint};opacity:${L.blend}"></div>${L.glow ? `<div class="an-glow" style="background:radial-gradient(ellipse at 50% 30%,${L.glow}66,transparent 70%)"></div>` : ""}`;
  }
  const norm = def => { for (const k in def.k || {}) if (!Array.isArray(def.k[k])) def.k[k] = [def.k[k]]; return def; };
  const api = {
    LIGHTS, BGCTX, emotions, matchers, crowd, plugins, lightFor, lightLayer,
    registerClip(name, def) { G.Anim.CLIPS[name] = norm(def); return api; },
    registerState(name, def) { G.Anim.STATES[name] = def; return api; },
    registerEmotion(name, def = {}) {
      const A = G.Anim; emotions[name] = def; A.FX[name] = def.face || {}; if (!A.EMO.includes(name)) A.EMO.push(name);
      if (def.posture) A.POSTURE[name] = def.posture; return api;
    },
    registerScenario(name, def) {
      const D = G.Director; D.SCN[name] = def; const list = D[def.group || "EXTRA"] || D.EXTRA; if (!list.includes(name)) list.push(name); return api;
    },
    registerBackground(name, fn) { G.AnimWorld.BG[name] = fn; return api; },
    registerProp(name, svg) { G.Rig.PROPS[name] = typeof svg === "function" ? svg() : svg; return api; },
    registerEventMatcher(fn) { matchers.push(fn); return api; },
    // activities (ACTIONS in engine.js, gigs in js/gig.js): ANIM.registerActionScene("q_futbol", "futbol_meydan") or (a, W, ctx) => scenarioName | null
    registerActionScene(id, sc) { (actScenes[id] = actScenes[id] || []).push(sc); return api; },
    actionScene(a, W, ctx) { for (const sc of (actScenes[a.id] || []).concat(actScenes["*"] || [])) { try { const n = typeof sc === "function" ? sc(a, W, ctx || {}) : sc; if (n && G.Director.SCN[n]) return n; } catch (err) { if (G.console) console.warn("ANIM action", err); } } return null; },
    registerCrowdBehavior(name, def) { crowd[name] = { chance: 1, ...def }; return api; },
    registerOutfit(id, def) { G.Wardrobe.add(id, def); return api; },
    registerPart(slot, name, fn) { const t = G.Rig.PARTS[slot]; if (!t) throw new Error("ANIM.registerPart: slot " + slot); t[name] = fn; return api; },
    registerJobAlias(text, id) { G.Wardrobe.JOB_ALIAS[String(text).toLowerCase()] = id; return api; },
    registerLight(name, def) { LIGHTS[name] = { blend: .25, ...def }; return api; },
    registerBgContext(bg, def) { BGCTX[bg] = def; return api; },
    cast: (person, x, o = {}) => ({ person, x, y: 131, s: .5, dir: 1, state: "idle", ...o }),
    loaded(name) { if (!plugins.includes(name)) plugins.push(name); },
    // used by the core (director/stage): first matching plugin scenario, crowd behaviour runner
    matchEvent(e, W) { for (const m of matchers) { try { const n = m(e, W); if (n && G.Director.SCN[n]) return n; } catch (err) { if (G.console) console.warn("ANIM matcher", err); } } return null; },
    runCrowd(a, scene, r) {
      for (const k in crowd) { const b = crowd[k]; try { if ((!b.when || b.when(a, scene)) && r() < b.chance) { b.run(a, scene, scene.api); return true; } } catch (err) { if (G.console) console.warn("ANIM crowd " + k, err); } }
      return false;
    },
    gestureFor(a, r) { let best = "", v = .35; for (const k in emotions) if ((a.emo[k] || 0) > v && emotions[k].gestureSet) { best = k; v = a.emo[k]; } const gs = best && emotions[best].gestureSet; return gs && gs.length ? gs[Math.floor(r() * gs.length)] : null; }
  };
  return api;
})();
if (typeof globalThis !== "undefined") globalThis.ANIM = ANIM;
