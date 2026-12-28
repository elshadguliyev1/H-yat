# ANIM plugin API (js/anim/registry.js)

Core: `rig.js` (3/4 characters) → `wardrobe.js` (outfits) → `anim.js` → `world.js` → `stage.js` → `director.js` → `registry.js` → `plugins/index.js`.
**Plugins never edit core files.** One plugin = `js/anim/plugins/<name>.js` + **one line** in the `ANIM_PLUGINS` array of `js/anim/plugins/index.js`
(index.html, sw.js offline cache and tests/run.js all read that list). Reference plugin: `plugins/core_extras.js` (uses every call).
Run `node tests/run.js` — `Anim.validate()` checks every clip against joint limits; every outfit is rendered once.

## Calls
| call | format |
|---|---|
| `ANIM.registerClip(name, def)` | `{dur, loop?, upper?, prop?, k:{channel:[v…]}}` — bones `pel sp ch nk hd uaN faN hnN uaF faF hnF thN shN ftN thF shF ftF` (deg, forward swing = −, elbow −, knee +), `pelX/pelY`, face `fsm fop flid fgx fgy fht foo`. `upper:1` → only upper body + face. Scalars allowed. |
| `ANIM.registerState(name, def)` | `{b: baseClip, u?: upperClip, e?: {emotion: 0..1}, seat?, lying?, talk?, next?}` |
| `ANIM.registerEmotion(name, def)` | `{face:{sm,op,oo,bi,bu,bq,lid,bl,tr,gx,gy,sq,smirk,w}, posture:{bone: deg at 1.0}, gestureSet:[state…]}` — autonomous NPCs pick gestures from the dominant emotion |
| `ANIM.registerScenario(name, def)` | `{bg, label, fg?, group?: "INTERACTIONS"/"GROUP"/"ENV"/"EXTRA", make: W => ({dur, loop?, ctx?, cast:[ANIM.cast(W.me, x, {state, dir, look, e, outfit, context, auto})], tl:[[sec, s => s.move(i,x,{then}) / s.set(i,state) / s.look(i,j) / s.feel(i,{…}) / s.prop(i,"phone") / s.fx(svg) / s.cue("type")]]})}` |
| `ANIM.registerBackground(name, ctx => svg)` | 320×140; `ctx = {season, city, weather, night, evening, tone}` |
| `ANIM.registerBgContext(bg, {context, outdoor, light})` | what a place implies for clothes and light |
| `ANIM.registerProp(name, svg)` | palm frame: wrist (0,0), fingers toward +y |
| `ANIM.registerEventMatcher((event, W) => name\|null)` | checked before built-in rules |
| `ANIM.registerCrowdBehavior(name, {chance, when(a, scene), run(a, scene, api)})` | auto NPCs |
| `ANIM.registerOutfit(id, def)` | see below |
| `ANIM.registerPart(slot, name, fn)` | `top/outer/acc: (G, D, O) => svg` (torso frame, G = torso geometry), `head: {hides:"all"/"top"/"", front(c), back?(c)}` (head units), `shoe: colour => svg` |
| `ANIM.registerJobAlias(text, jobId)` | NPC job text ("Bərbər") → wardrobe job id |
| `ANIM.registerLight(name, {tint, blend, glow?, rim?})` | presets: day, evening, night, rain, candle, interior |

## Outfits (one plugin per career group is the intended pattern)
```js
ANIM.registerOutfit("dentist", {
  parts:   { top: "scrubs", sleeve: "short", outer: ["labcoat", null], skirt: "labcoat", bottom: "trousers", shoe: "sneaker", neckwear: null, acc: [["lanyard"], []] },
  palette: { top: ["#8ab8d8", "#9ccfc0"], bottom: "$top", outer: "#f7f7f4", shoe: "#f4f1ea", accent: "#3b6aa8" },
  tags:    { age: [22, 75], g: null, job: ["stomatoloq"], ctx: ["iş"], role: [], season: [], era: [1990, 2100], cls: [1, 2] },
  w: 1, need: [], when: (id, D, q) => true
});
ANIM.registerJobAlias("Stomatoloq", "stomatoloq");
```
- **parts** (arrays = per-person variety, null = none): top `tee shirt polo blouse sweater turtleneck hoodie dress gown uniform chef scrubs jersey onesie pajama tank vneck` · sleeve `short long rolled cap none` · bottom `trousers jeans track uniform shorts` · skirt `mini knee midi long gown coat labcoat apron` · outer `jacket blazer coat labcoat vest cardigan apron hivis gradgown` · shoe `sneaker shoe boot heel slipper bootie sandal` · head `hijab scarf kepka beanie cap beret peaked hardhat chef surgcap grad veil bow straw` · neckwear `tie bow stetho scarf pearls kerchief` · acc `badge medals lanyard stripes press whistle epaulettes backpack delivery` · `tuck`, `tights` (colour).
- **palette** slots `top top2 bottom outer shoe accent head neck skirt`; tokens `$fav $fav2` (person's own colours → identity across outfits), `$top $outer $bottom $shoe $hair`.
- **tags**: job = career ids of data/careers.json (`polis hekim cerrah muellim proqramci herbci kuryer ofisiant satici taksi ofis biznes usta fehle muhendis pilot …`), context `ev iş toy yas məktəb idman xəstəxana xəstə həbs hərbi bayram məzun yuxu`, role = P.people role (`ana ata nənə baba uşaq sevgili "həyat yoldaşı" dost həmkar müəllim`).
- **selection**: age/gender/job/ctx/season/era/cls are hard filters when present; score job 10 · ctx 6 · role 4 · season 2 · era/cls 1; best tier picked by weight with the person's seed (stable). Strict contexts (toy, yas, hərbi, məzun, xəstə, həbs, yuxu, idman) replace everyday clothes; otherwise everyday clothes are the fallback. Winter outdoors adds a coat + scarf. Scene cast may pass `outfit: "<id or old kind formal/bride/groom/army/grad/mourn/sleep/winter>"`, `context`, `patient`.

## Look
3/4 view (near arm/leg screen-left, far side peeks out), cel-shaded (one hue-shifted shadow tone per material, no filters/gradients), rim light `.rl` paths shown on `.an-rim` stages, contact shadow scales with jumps. 24 hair styles (`Rig.HAIR_STYLES`; add more by `Rig.HAIR_STYLES.x = {hl, vol, edge, back, lock, ex}` and set `person.hair = "x"` — identity pools are fixed so existing people never change).
