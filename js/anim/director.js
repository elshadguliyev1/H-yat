// ================= Canlı personajlar · 5. REJİSSOR (orchestrator, agents, scenarios, game hooks) =================
// The "agents" are small deterministic modules talking over one event bus (Director.bus) — no AI calls, no randomness
// outside the person/event seeds. A scene request flows:  scene:request → Context → Casting(Family, Relationship,
// Memory, Needs, Child development) → Scenario (Social interaction / Conflict / Affection / Conversation timelines)
// → Composition → Reaction/NPC autonomy flags → Quality → Stage.  Each agent below says what it owns.
"use strict";
const Director = (() => {
  const HAS_DOM = typeof document !== "undefined";
  const G = 131, S0 = .6;
  const g = n => { try { return typeof globalThis[n] !== "undefined" ? globalThis[n] : (0, eval)(`typeof ${n} !== "undefined" ? ${n} : undefined`); } catch (e) { return undefined; } };
  // ---------- event bus ----------
  const subs = {};
  const bus = { on(t, f) { (subs[t] = subs[t] || []).push(f); }, emit(t, d) { for (const f of subs[t] || []) { const r = f(d); if (r !== undefined) d = r; } return d; } };
  const AGENTS = [];
  const agent = (name, doc, topics) => { AGENTS.push({ name, doc }); for (const [t, f] of Object.entries(topics || {})) bus.on(t, f); };

  // ---------- Context agent: where, when, what weather ----------
  agent("Context", "məkan, mövsüm, günün vaxtı, hava — P.day, P.city / P.abroad, sceneWeather()", {
    "scene:request": r => {
      const P = g("P"), Cal = g("Cal");
      const m = P && Cal ? Cal.toYMD(P.day).m : 6, season = m === 12 || m <= 2 ? "qış" : m <= 5 ? "yaz" : m <= 8 ? "yay" : "payız";
      const city = P ? (P.abroad ? P.abroad.city : P.city) : "Bakı";
      const sw = g("sceneWeather"), weather = r.weather || (sw && P ? sw(season, city, P.day, (r.event && r.event.id) || "x") : "aydın");
      const ev = r.event || {}, dark = ev.tone === "dramatic";
      r.ctx = { season, city, weather, night: r.night ?? (dark && (Rig.hash(ev.id || "") % 3 === 0)), evening: r.evening ?? (dark || ev.tone === "rare"), tone: ev.tone || "everyday", ...(r.ctx || {}) };
      return r;
    }
  });
  // ---------- Casting: Family / Relationship / Memory / Needs / Child development agents ----------
  const FAMILY = ["həyat yoldaşı", "uşaq", "nəvə", "ana", "ata", "qardaş", "bacı", "nənə", "baba", "gəlin", "kürəkən"];
  const syn = (key, gnd, age, extra = {}) => ({ id: "syn-" + key, g: gnd, age, name: "", rel: 70, alive: true, ...extra });
  function who(P) {
    const al = P && P.people ? P.people.filter(p => p.alive !== false) : [];
    const by = (...roles) => al.filter(p => roles.includes(p.role)).sort((a, b) => (b.rel || 0) - (a.rel || 0));
    const me = P ? P : syn("me", "k", 30);
    const og = me.g === "q" ? "k" : "q";
    const W = {
      me, all: al,
      partner: by("həyat yoldaşı", "sevgili")[0] || syn("partner" + (me.id || ""), og, Math.max(18, (me.age || 30) + (og === "q" ? -2 : 2))),
      exPartner: by("keçmiş sevgili")[0],
      parent: by("ana", "ata")[0] || syn("parent" + (me.id || ""), "q", (me.age || 30) + 27), parent2: by("ana", "ata")[1] || syn("parent2" + (me.id || ""), "k", (me.age || 30) + 30),
      kids: by("uşaq", "nəvə"), friend: by("dost")[0] || syn("friend" + (me.id || ""), me.g || "k", me.age || 30), friend2: by("dost")[1] || syn("friend2" + (me.id || ""), og, me.age || 30),
      friend3: by("dost")[2] || syn("friend3" + (me.id || ""), me.g || "k", (me.age || 30) + 1),
      sibling: by("qardaş", "bacı")[0] || syn("sib" + (me.id || ""), og, Math.max(4, (me.age || 30) - 3)), grand: by("nənə", "baba")[0] || syn("grand" + (me.id || ""), "q", (me.age || 30) + 55),
      boss: syn("boss" + (me.id || ""), "k", 48, { job: "ofis", role: "həmkar" }), doctor: syn("doctor" + (me.id || ""), "q", 44, { job: "hekim" }), stranger: syn("str" + (me.id || ""), og, me.age || 30)
    };
    const kidOf = (lo, hi, def) => W.kids.find(k => k.age >= lo && k.age <= hi) || syn("kid" + lo + (me.id || ""), (me.age || 30) % 2 ? "q" : "k", def);
    W.baby = kidOf(0, 1, 0.6); W.toddler = kidOf(2, 3, 2); W.kid = kidOf(4, 12, 7); W.teen = kidOf(13, 17, 15);
    return W;
  }
  // Family agent: blood relatives share the family palette (resemblance); Relationship agent: stance from rel & bonds
  function castCtx(p) {
    const P = g("P"); const kin = !!P && (p === P || FAMILY.includes(p.role) && !["həyat yoldaşı", "gəlin", "kürəkən"].includes(p.role));
    return { kin, fam: P ? P.fam || P.id : "x" };
  }
  agent("Family", "ailə üzvləri (ata, ana, uşaq, nəvə…) ailə palitrasını paylaşır — oxşarlıq; süfrə və bayram düzümü", {});
  agent("Relationship", "rel, kin.js bağları (t etibar, y yaxınlıq, m münaqişə, s bağlılıq) → məsafə, baxış, soyuqluq/istilik", {
    "cast:actor": c => {
      const p = c.person, b = p && p.b, rel = p && typeof p.rel === "number" ? p.rel : 70;
      const cold = rel < 35 || (b && b.m > 60), warm = rel > 80 || (b && b.y > 75);
      c.e = { ...(c.e || {}), ...(cold ? { anger: .2 } : {}), ...(warm ? { love: .25, joy: .2 } : {}) };
      c.stance = cold ? "cold" : warm ? "warm" : "neutral";
      return c;
    }
  });
  agent("Memory", "P.people[i].mem (varsa) — xəyanət/kömək xatirələri baxışı və məsafəni dəyişir", {
    "cast:actor": c => {
      const m = c.person && c.person.mem; if (!m) return c;
      const s = JSON.stringify(m).toLowerCase();
      if (/xəyanət|betray|aldat|küs/.test(s)) { c.stance = "cold"; c.e = { ...(c.e || {}), anger: .3, sad: .2 }; }
      else if (/kömək|help|qurtar|dəstək/.test(s)) c.e = { ...(c.e || {}), love: .3, joy: .2 };
      return c;
    }
  });
  agent("Needs", "sağlamlıq, xoşbəxtlik, pul, yorğunluq → baza əhval və duruş", {
    "cast:actor": c => {
      const p = c.person, st = p && p.st; if (!st) return c;
      const e = c.e || {}; if ((st.health ?? 100) < 35) e.tired = .6; if ((st.happy ?? 50) < 25) e.sad = Math.max(e.sad || 0, .35); if ((st.happy ?? 50) > 85) e.joy = Math.max(e.joy || 0, .3);
      if (typeof p.money === "number" && p.money < 0) e.fear = Math.max(e.fear || 0, .2);
      c.e = e; return c;
    }
  });
  agent("ChildDevelopment", "körpə qucaqda/sürünür, 2–3 yaş yeriyir (toddle), uşaq ölçüləri, böyüdükcə proporsiyalar", {
    "cast:actor": c => { const a = c.person ? c.person.age ?? 30 : 30; if (a < 1.5 && !c.keep) c.state = c.carried ? "baby" : "crawl"; else if (a < 4 && (c.state === "walk" || c.state === "idle")) c.state = c.state === "walk" ? "toddle" : "idle"; return c; }
  });
  agent("Aging", "yaş morfu (Rig.dims): baş/bədən nisbəti, əyilmə, ağarma, qırışlar, yavaşlıq — eyni şəxs tanınır", {});
  agent("Identity", "şəxsin id-sindən deterministik görünüş (Rig.identity); heç nə saxlanmır", {});
  agent("Personality", "P.tr / NPC agent xüsusiyyətləri → ifadə gücü, baxışdan qaçma, qürur, narahat tərpəniş (Anim.personality)", {});
  agent("Emotion", "hadisə tonu, nəticə dəyişiklikləri, vəziyyət → emosiya hədəfləri; tədricən keçid (Anim.Actor.feel)", {});
  agent("Face", "göz qapaqları, baxış, qaşlar, ağız/visemlər, göz yaşı, qızartı (Rig.apply)", {});
  agent("BodyLanguage", "emosiyadan duruş: kədər çökür, qürur sinə önə, qorxu büzülür, qəzəb irəli", {});
  agent("Movement", "yerimə/qaçış, hədəfə yaxınlaşma/uzaqlaşma, istiqamət (Actor.moveTo)", {});
  agent("Conversation", "danışan/dinləyən növbəsi, visemlər, başla təsdiq, partnyora baxış", {});
  agent("SocialInteraction", "iki və daha çox personajın sinxron zaman xətləri (SCN)", {});
  agent("Conflict", "mübahisə: jest, baxışdan qaçma, üz döndərmə, gedib-getmə; barışıq", {});
  agent("Affection", "baxış, təbəssüm, əl tutma, qucaqlaşma, ölçülü öpüş (yalnız yetkin cütlük), valideyn nəvazişi", {});
  agent("Reaction", "seçimin nəticəsinə dərhal bədən reaksiyası (sevinc, göz yaşı, şok, utanc)", {});
  agent("SceneComposition", "dərinlik sıraları, üz istiqaməti, z-sırası, ön plan əşyaları (masa, tort)", {
    "scene:compose": spec => { spec.cast.forEach(c => { if (c.row === 1) { c.y = 122; c.s = (c.s || S0) * .86; c.z = -1; } if (c.row === 2) { c.y = 116; c.s = (c.s || S0) * .72; c.z = -2; } }); return spec; }
  });
  agent("Crowd", "arxa planda ucuz insanlar: az yenilənmə, kiçik miqyas, tutqun rəng", {});
  agent("NPCAutonomy", "qrup səhnələrində NPC-lər özləri hərəkət edir: yaxınlaşır, çağırır, təsəlli verir, qaçır, gedir (Stage)", {});
  agent("AnimationQuality", "oynaq hədləri, bir qatda bir klip, minimum keçid, klip məlumatının yoxlanması (Anim.validate)", {
    "scene:compose": spec => { spec.cast = spec.cast.filter(c => c.person); for (const c of spec.cast) { c.x = Math.max(-40, Math.min(360, c.x)); if (!Anim.STATES[c.state || "idle"]) c.state = "idle"; } return spec; }
  });
  agent("AudioSync", "zaman xəttindəki işarələr → document 'anim:cue' {type} hadisələri", {});
  agent("AnimationDirector", "vəziyyət maşını, qatlar, keçidlər; ssenari seçimi (pick)", {});

  // ---------- helpers for scenarios ----------
  const A = (person, x, o = {}) => ({ person, x, y: o.y ?? G, s: o.s ?? S0, dir: o.dir ?? 1, state: o.state || "idle", ...o });
  const adult = (W, p) => p && (p.age ?? 30) >= 18;
  // the adult/child pair for parent–child scenes, from the player's point of view
  const pc = (W, kidKey = "kid") => (W.me.age ?? 30) < 16 ? [W.parent, W.me] : [W.me, W[kidKey]];
  const couple = W => [W.me, W.partner];
  const flyCap = (x, y) => `<g class="an-capfly" style="--x:${x}px;--y:${y}px"><path d="M-6 0l6-2.4 6.6 2.2-6 2z" fill="#1d2240"/></g>`;
  const ballFx = `<circle class="an-ball" cx="0" cy="0" r="3.6" fill="#e05a3a" stroke="#8a2a1a" stroke-width=".5"/>`;
  const sparkle = (x, y) => `<g class="an-spark" transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map(a => `<path d="M0 -4v-5" stroke="#f3c770" stroke-width="1.4" transform="rotate(${a})"/>`).join("")}</g>`;
  const heart = (x, y) => `<path class="an-heart" d="M${x} ${y}c-3-4 -9-1 -5 4l5 4 5-4c4-5 -2-8 -5-4z" fill="#e05a6a"/>`;

  // ---------- scenarios: { bg, label, make(W) → {cast, tl, fg, dur, loop} } ----------
  // timeline steps: [seconds, api => …] using api.set/move/look/feel/attach/at/face/fx/cue (see Stage)
  const SCN = {
    // ---- P3: two-character interactions ----
    romance: { bg: "park", label: "Baxışlar, təbəssüm, yaxınlaşma", make: W => { const [a, b] = couple(W); return { dur: 10, cast: [A(a, 50, { state: "lookaround" }), A(b, 262, { dir: -1, state: "phone" })], tl: [
      [.8, s => { s.look(0, 1); s.set(0, "smile"); s.feel(0, { love: .35, joy: .3 }); }], [2, s => { s.set(1, "idle"); s.look(1, 0); s.feel(1, { surprise: .3, shame: .3 }); }],
      [3, s => { s.set(1, "smile"); s.feel(1, { love: .5, shame: .3 }); s.cue("heartbeat"); }], [4, s => s.move(0, 142, { then: "talk" })], [4.6, s => s.move(1, 176, { then: "smile" })],
      [7.4, s => { s.set(0, "listen"); s.set(1, "laugh"); s.feel(1, { joy: .8, love: .5, shame: .2 }); s.fx(heart(160, 34)); }], [9, s => s.set(1, "smile")]] }; } },
    holdhands: { bg: "park", label: "Əl-ələ gəzinti", make: W => { const [a, b] = couple(W); return { dur: 9, cast: [A(a, -20, { z: 1, e: { love: .6, joy: .4 } }), A(b, -34, { y: G - 3, e: { love: .6, joy: .4 } })], tl: [
      [0, s => { s.move(0, 160, { anim: "holdhand", then: "holdstill" }); s.move(1, 146, { anim: "holdhand", then: "holdstill" }); }],
      [5.6, s => { s.face(0, -1); s.look(0, 1); s.look(1, 0); s.set(0, "smile"); s.set(1, "smile"); s.fx(heart(152, 30)); }], [7, s => { s.set(1, "laugh"); }]] }; } },
    hug: { bg: "street", label: "Qucaqlaşma", make: W => { const [a, b] = couple(W); return { dur: 9, cast: [A(a, 30, { state: "idle" }), A(b, 290, { dir: -1 })], tl: [
      [.2, s => { s.look(0, 1); s.look(1, 0); s.set(0, "smile"); s.set(1, "smile"); s.feel(0, { joy: .7, love: .5 }); s.feel(1, { joy: .7, love: .5 }); }],
      [1, s => { s.move(0, 152, { then: "hug" }); s.move(1, 168, { then: "hug" }); }], [4.6, s => { s.cue("hug"); s.fx(heart(160, 28)); }],
      [7.4, s => { s.move(0, 146, { then: "talk" }); s.move(1, 176, { then: "laugh" }); }]] }; } },
    kiss: { bg: "balcony", label: "Ölçülü öpüş", make: W => { const [a, b] = couple(W); return { dur: 8, ctx: { evening: 1 }, cast: [A(a, 140, { look: 1, state: "holdstill", e: { love: .6 } }), A(b, 178, { dir: -1, look: 0, state: "smile", e: { love: .6, shame: .2 } })], tl: [
      [1.4, s => { s.move(0, 152, { then: "kiss" }); s.move(1, 166, { then: "kiss" }); s.feel(1, { love: 1 }); }], [3, s => { s.cue("kiss"); s.fx(heart(159, 26)); }],
      [5.2, s => { s.move(0, 146, { then: "smile" }); s.move(1, 172, { then: "laugh" }); s.feel(1, { love: .7, shame: .5, joy: .5 }); }]] }; } },
    argue: { bg: "room", label: "Mübahisə: jest, baxışdan qaçma, gediş", make: W => { const [a, b] = couple(W); return { dur: 11, cast: [A(a, 120, { look: 1 }), A(b, 196, { dir: -1, look: 0 })], tl: [
      [.3, s => { s.set(0, "anger"); s.set(1, "armscross"); s.cue("argue"); }], [2.6, s => { s.set(1, "anger"); s.set(0, "facepalm"); }], [4.6, s => { s.set(0, "point"); s.feel(0, { anger: 1 }); s.set(1, "armscross"); }],
      [6, s => { s.face(1, 1); s.set(1, "disappoint"); s.feel(1, { sad: .7, anger: .4 }); s.look(0, null); }], [7.6, s => { s.move(1, 330, { then: "idle" }); s.cue("door"); }], [8.4, s => { s.set(0, "disappoint"); s.feel(0, { sad: .6, anger: .3 }); }]] }; } },
    reconcile: { bg: "room", label: "Barışıq: tərəddüd, yumşalma, qucaq", make: W => { const [a, b] = couple(W); return { dur: 12, cast: [A(a, 90, { state: "disappoint", e: { sad: .7 } }), A(b, 262, { dir: 1, state: "disappoint", e: { sad: .6 } })], tl: [
      [1.2, s => { s.face(1, -1); s.set(1, "hesitate"); }], [2.8, s => s.move(1, 170, { then: "hesitate" })], [4.8, s => { s.look(0, 1); s.face(0, 1); s.set(0, "surprise"); s.feel(0, { surprise: .4, sad: .4 }); }],
      [6, s => { s.look(1, 0); s.set(1, "reach"); s.feel(1, { love: .5, sad: .4 }); }], [7, s => { s.set(0, "hesitate"); }],
      [7.8, s => { s.move(0, 133, { then: "hug" }); s.move(1, 148, { then: "hug" }); s.feel(0, { love: .8, sad: .72 }); s.feel(1, { love: .8, sad: .7 }); s.cue("hug"); }],
      [10.6, s => { s.set(0, "smile"); s.set(1, "smile"); s.feel(0, { love: .6, joy: .5 }); s.feel(1, { love: .6, joy: .5 }); }]] }; } },
    carrybaby: { bg: "nursery", label: "Körpəni qucaqda yırğalamaq", make: W => { const p = adult(W, W.me) ? W.me : W.parent; return { dur: 8, cast: [A(p, 160, { state: "rock", e: { love: .9, joy: .3 } }), A(W.baby, 160, { state: "baby", s: S0, carried: 1, e: { joy: .3 } })], tl: [
      [0, s => { s.attach(1, 0, "hnN", -4, 2); s.z(1, 1); s.cue("lullaby"); }], [3, s => s.feel(1, { tired: .9 })], [5.5, s => s.feel(0, { love: 1, joy: .5 })]] }; } },
    toddlerwalk: { bg: "park", label: "Balaca ilk addımlar — əlindən tutub yeritmək", make: W => { const [p, k] = (W.me.age ?? 30) < 16 ? [W.parent, W.toddler] : [W.me, W.toddler]; return { dur: 9, cast: [A(p, 60, { state: "idle" }), A(k, 84, { state: "idle", e: { joy: .4 } })], tl: [
      [.3, s => { s.move(1, 190, { anim: "toddle", then: "celebrate", v: 21 }); s.move(0, 166, { anim: "walk", then: "clap", v: 21 }); }], [.4, s => { s.A(0).L.u.clip = Anim.CLIPS.reach; s.A(0).L.u.w = 1; }],
      [5.2, s => { s.look(0, 1); s.cue("cheer"); s.fx(sparkle(196, 70)); }]] }; } },
    play: { bg: "park", label: "Valideyn və uşaq top oynayır", make: W => { const [p, k] = pc(W); return { dur: 8, loop: 1, cast: [A(p, 110, { look: 1, state: "smile" }), A(k, 210, { dir: -1, look: 0, state: "smile", e: { joy: .7 } })],
      onTick: (S, t) => { const b = S.fx && S.fx.querySelector(".an-ball"); if (!b) return; const u = (t % 2) / 2, fw = Math.floor(t / 2) % 2 === 0, x0 = fw ? 118 : 202, x1 = fw ? 202 : 118; b.setAttribute("transform", `translate(${x0 + (x1 - x0) * u} ${78 - Math.sin(u * Math.PI) * 40})`); },
      tl: [[0, s => s.fx(ballFx)], [0, s => { s.set(0, "clap"); s.set(1, "celebrate"); }], [2, s => { s.set(0, "laugh"); s.set(1, "clap"); }], [4, s => { s.set(0, "clap"); s.set(1, "laugh"); s.cue("laugh"); }], [6, s => { s.set(0, "smile"); s.set(1, "celebrate"); }]] }; } },
    story: { bg: "sofa", label: "Yatmazdan əvvəl nağıl", make: W => { const [p, k] = pc(W); return { dur: 10, ctx: { night: 1 }, cast: [A(p, 118, { state: "sittalk", e: { love: .5 } }), A(k, 148, { dir: -1, state: "sitlisten", look: 0, e: { joy: .3 } })], tl: [
      [0, s => { s.prop(0, "book"); s.look(0, 1); }], [3.5, s => { s.set(1, "sitlaugh"); s.set(0, "sitlaugh"); s.prop(0, "book"); s.cue("laugh"); }], [5.2, s => { s.set(1, "sitlisten"); s.set(0, "sittalk"); s.prop(0, "book"); }], [7.5, s => { s.set(1, "sleep"); s.feel(0, { love: .9 }); s.set(0, "sit"); s.prop(0, "book"); }]] }; } },
    comfort: { bg: "room", label: "Ağlayan uşağa təsəlli", make: W => { const [p, k] = pc(W); return { dur: 10, cast: [A(p, 280, { dir: -1 }), A(k, 120, { state: "cry", e: { sad: 1 } })], tl: [
      [.5, s => { s.look(0, 1); s.set(0, "surprise"); s.feel(0, { fear: .3, love: .4 }); s.cue("cry"); }], [1.6, s => s.move(0, 142, { then: "kneel", face: -1 })], [4.6, s => { s.look(1, 0); s.face(1, 1); s.set(1, "hug"); s.set(0, "kneel"); s.A(0).L.u.clip = Anim.CLIPS.hug; s.A(0).L.u.w = 0; s.feel(1, { sad: .66, love: .6 }); }],
      [7.2, s => { s.feel(1, { sad: .2, love: .6, joy: .3 }); }], [8.4, s => { s.set(1, "smile"); s.feel(1, { joy: .6, love: .5 }); }]] }; } },
    achievement: { bg: "school", label: "Uşağın uğuru — birlikdə sevinc", make: W => { const [p, k] = pc(W); return { dur: 9, cast: [A(p, 230, { dir: -1, look: 1, state: "lookaround" }), A(k, 60, { state: "run", e: { joy: .9 } })], tl: [
      [0, s => s.move(1, 180, { run: 1, then: "jump" })], [.4, s => { s.prop(1, "photo"); }], [2.4, s => { s.set(0, "surprise"); s.feel(0, { surprise: .6, joy: .6 }); }], [3.6, s => { s.set(0, "clap"); s.cue("cheer"); s.fx(sparkle(180, 40)); }],
      [5.4, s => { s.move(0, 196, { then: "hug" }); s.set(1, "hug"); s.look(1, 0); }], [7.6, s => { s.set(1, "celebrate"); s.set(0, "laugh"); }]] }; } },
    greet: { bg: "street", label: "Dostlarla salamlaşma", make: W => { return { dur: 8, cast: [A(W.me, 40), A(W.friend, 280, { dir: -1 })], tl: [
      [.4, s => { s.look(0, 1); s.look(1, 0); s.set(1, "wave"); s.set(0, "wave"); s.cue("greet"); }], [1.8, s => { s.move(0, 148, { then: "reach" }); s.move(1, 174, { then: "reach" }); }],
      [5, s => { s.set(0, "hug"); s.set(1, "hug"); s.at(0, 152); s.at(1, 168); }], [6.6, s => { s.at(0, 146); s.at(1, 176); s.set(0, "laugh"); s.set(1, "talk"); }]] }; } },
    laughtogether: { bg: "cafe", label: "Kafedə dostlarla gülüş", fg: "tablesmall", make: W => ({ dur: 10, loop: 1, cast: [A(W.me, 132, { state: "sittalk", look: 1 }), A(W.friend, 190, { dir: -1, state: "sitlisten", look: 0 }), A(W.stranger, 270, { row: 2, state: "phone", cheap: 1 })], tl: [
      [0, s => s.cue("cafe")], [2.4, s => { s.set(1, "sitlaugh"); s.set(0, "sitlaugh"); s.cue("laugh"); }], [4.4, s => { s.set(1, "sittalk"); s.set(0, "sitlisten"); }], [6.6, s => { s.set(0, "sitlaugh"); s.set(1, "sitlaugh"); }], [8.4, s => { s.set(0, "sitdrink"); s.set(1, "sit"); }]] }) },
    reunion: { bg: "station", label: "İllər sonra görüş", make: W => { const o = W.exPartner && false ? W.exPartner : W.friend; return { dur: 11, cast: [A(W.me, 50, { state: "lookaround" }), A(o, 290, { dir: -1, state: "idle" })], tl: [
      [0, s => s.prop(1, "suitcase")], [1.6, s => { s.look(0, 1); s.set(0, "surprise"); s.feel(0, { surprise: .8 }); }], [2.4, s => { s.look(1, 0); s.set(1, "surprise"); s.prop(1, ""); }],
      [3.4, s => { s.move(0, 150, { run: 1, then: "hug" }); s.move(1, 166, { run: 1, then: "hug" }); s.feel(0, { joy: .8, sad: .75 }); s.feel(1, { joy: .8, sad: .72 }); s.cue("reunion"); }],
      [7.6, s => { s.at(0, 142); s.at(1, 174); s.set(0, "laugh"); s.set(1, "laugh"); s.feel(0, { joy: 1, sad: .3 }); s.feel(1, { joy: 1, sad: .3 }); }], [9.6, s => { s.set(0, "talk"); s.set(1, "listen"); }]] }; } },
    helpup: { bg: "street", label: "Bir-birinə kömək", make: W => ({ dur: 9, cast: [A(W.me, 130, { state: "kneel", e: { sad: .5 } }), A(W.friend, 290, { dir: -1 })], tl: [
      [.8, s => { s.look(1, 0); s.set(1, "surprise"); }], [1.6, s => s.move(1, 160, { then: "reach" })], [4, s => { s.look(0, 1); s.set(0, "reach"); s.feel(0, { sad: .2, joy: .3 }); }],
      [5.2, s => { s.set(0, "idle", { fade: 1 }); }], [6.4, s => { s.set(0, "smile"); s.set(1, "smile"); s.feel(0, { joy: .6, love: .3 }); }]] }) },
    // ---- P5/P6: group & environmental scenes ----
    dinner: { bg: "dining", label: "Ailə süfrəsi", fg: "table", make: W => { const kids = W.kids.filter(k => k.age < 18).slice(0, 2), fam = (W.me.age ?? 30) < 18 ? [W.parent, W.parent2, W.me, W.sibling] : [W.me, W.partner, ...(kids.length ? kids : [W.kid])]; const xs = [92, 136, 184, 228, 260];
      return { dur: 12, loop: 1, cast: fam.slice(0, 4).map((p, i) => A(p, xs[i], { dir: i < 2 ? 1 : -1, state: i % 2 ? "eat" : "sittalk", auto: i > 1, e: { joy: .3, love: .3 } })), tl: [
        [0, s => s.cue("dinner")], [2.5, s => { s.set(1, "sitlaugh"); s.set(0, "eat"); }], [4.5, s => { s.set(2, "sittalk"); s.set(1, "sitdrink"); }], [6.5, s => { s.set(3, "sitlaugh"); s.set(0, "sitlaugh"); s.cue("laugh"); }], [9, s => { s.set(0, "sitdrink"); s.set(2, "eat"); }]] }; } },
    birthday: { bg: "party", label: "Ad günü: şamlar, alqış", fg: "cake", make: W => { const kid = (W.me.age ?? 30) < 13 ? W.me : W.kid, a = (W.me.age ?? 30) < 13 ? W.parent : W.me, b = (W.me.age ?? 30) < 13 ? W.parent2 : W.partner;
      return { dur: 9, cast: [A(a, 88, { state: "clap" }), A(kid, 160, { y: G - 2, state: "smile", e: { joy: .7 } }), A(b, 234, { dir: -1, state: "clap" }), A(W.friend, 52, { row: 1, state: "clap", auto: 1 }), A(W.friend2, 270, { row: 1, dir: -1, state: "smile", auto: 1 })], tl: [
        [0, s => { s.look(0, 1); s.look(2, 1); s.cue("birthday"); }], [3, s => { s.set(1, "surprise"); s.A(1).feel({ joy: .8, surprise: .3 }); }], [3.6, s => { s.S.el && s.S.el.classList.add("an-blown"); s.cue("blow"); }],
        [4.4, s => { s.set(1, "celebrate"); s.set(0, "laugh"); s.set(2, "clap"); s.fx(sparkle(160, 40)); s.fx(sparkle(120, 30)); s.cue("cheer"); }], [7, s => { s.set(1, "hug"); s.move(0, 146, { then: "hug" }); }]] }; } },
    wedding: { bg: "wedding", label: "Toy: yallı, alqış, bəy-gəlin rəqsi", make: W => { const [a, b] = adult(W, W.me) ? couple(W) : [W.parent2, W.parent]; const bride = a.g === "q" ? a : b, groom = a.g === "q" ? b : a;
      return { dur: 12, loop: 1, cast: [A(groom, 140, { outfit: "groom", state: "dance", look: 1, e: { joy: .9, love: .6 } }), A(bride, 182, { dir: -1, outfit: "bride", state: "dance", look: 0, e: { joy: .8, love: .7, shame: .2 } }),
        A(W.parent, 60, { row: 1, outfit: "formal", state: "clap", auto: 1 }), A(W.friend, 260, { row: 1, outfit: "formal", dir: -1, state: "dance", auto: 1 }), A(W.friend2, 30, { row: 2, outfit: "formal", state: "dance", cheap: 1 }), A(W.friend3, 296, { row: 2, outfit: "formal", dir: -1, state: "clap", cheap: 1 }), A(W.grand, 100, { row: 2, outfit: "formal", state: "clap", cheap: 1 })], tl: [
        [0, s => s.cue("wedding")], [4, s => { s.move(0, 150, { then: "dance" }); s.move(1, 172, { then: "dance" }); }], [7, s => { s.set(2, "pray"); s.feel(2, { joy: .8, sad: .7 }); }], [9, s => { s.fx(sparkle(160, 30)); s.set(2, "clap"); }]] }; } },
    party: { bg: "party", label: "Məclis: rəqs, gülüş", make: W => ({ dur: 10, loop: 1, cast: [A(W.me, 120, { state: "dance", e: { joy: .8 } }), A(W.friend, 180, { dir: -1, state: "dance" }), A(W.friend2, 240, { dir: -1, state: "drink", auto: 1 }), A(W.friend3, 60, { state: "laugh", auto: 1 }), A(W.stranger, 290, { row: 2, dir: -1, state: "dance", cheap: 1 })], tl: [
      [0, s => s.cue("party")], [4, s => { s.set(0, "laugh"); s.set(1, "talk"); }], [6, s => { s.set(0, "dance"); s.set(1, "dance"); }]] }) },
    groupchat: { bg: "cafe", label: "Qrup söhbəti — növbə ilə danışmaq", make: W => { const c = [A(W.me, 100, { state: "talk" }), A(W.friend, 150, { dir: -1, state: "listen" }), A(W.friend2, 205, { dir: -1, state: "listen" }), A(W.friend3, 250, { dir: -1, state: "listen" })]; const tl = [];
      for (let i = 0; i < 6; i++) tl.push([i * 2.2, s => { const sp = i % 4; s.S.actors.forEach((a, j) => { if (j === sp) { a.set("talk"); a.look = s.S.actors[(sp + 1) % 4]; } else { a.set(j % 2 && i % 3 === 2 ? "laugh" : "listen"); a.lookAt(s.S.actors[sp]); } }); }]);
      return { dur: 13.2, loop: 1, cast: c, tl }; } },
    newsreact: { bg: "room", label: "Kollektiv reaksiya — televizorda xəbər", fg: "tv", make: W => ({ dur: 9, cast: [A(W.me, 90, { state: "sit" }), A(W.partner, 122, { state: "sit" }), A(W.parent, 236, { dir: -1, state: "idle" }), A(W.kid, 206, { dir: -1, state: "idle" })], tl: [
      [2.2, s => { s.S.actors.forEach((a, i) => a.set(i < 2 ? "sitthink" : "surprise")); s.cue("news"); }], [3.4, s => { s.S.actors.forEach(a => a.feel({ surprise: .8, fear: .3 })); }],
      [5, s => { s.set(0, "standup"); s.set(2, "facepalm"); s.set(3, "fear"); s.look(1, 0); s.set(1, "sitnervous"); }], [7, s => { s.set(0, "talk"); s.look(0, 1); }]] }) },
    rainwindow: { bg: "rainwin", label: "Tək, yağışlı pəncərə önündə", make: W => ({ dur: 10, ctx: { night: 1, weather: "yağış" }, cast: [A(W.me, 160, { state: "sitsad", y: G - 2, e: { sad: .6 } })], fg: `<g>${"" /* the armchair in front */}</g>`, tl: [
      [0, s => s.cue("rain")], [3, s => { s.set(0, "sitdrink"); s.feel(0, { sad: .5, calm: .3 }); }], [6.6, s => { s.set(0, "sitsad"); s.feel(0, { sad: .7 }); }]] }) },
    oldphotos: { bg: "sofa", label: "Yaşlılıqda köhnə şəkillər", make: W => { const me = (W.me.age ?? 30) >= 55 ? W.me : W.grand; return { dur: 10, cast: [A(me, 120, { state: "sit", e: { joy: .3, sad: .3 } })], tl: [
      [0, s => { s.prop(0, "photo"); s.set(0, "sitthink"); s.prop(0, "photo"); }], [3, s => { s.set(0, "sit"); s.prop(0, "photo"); s.feel(0, { joy: .55, sad: .68, love: .3 }); s.cue("memory"); }], [7, s => { s.set(0, "sitlaugh"); s.feel(0, { joy: .8, sad: .4 }); }]] }; } },
    waiting: { bg: "corridor", label: "Xəbər gözləyərkən həyəcan", make: W => ({ dur: 13, cast: [A(W.me, 100, { state: "nervous", e: { fear: .6 } }), A(W.partner, 70, { state: "sitnervous", e: { fear: .5 } }), A(W.doctor, 340, { dir: -1, context: "iş" })], tl: [
      [.4, s => s.move(0, 220, { then: "nervous" })], [3, s => s.move(0, 110, { then: "call" })], [5.4, s => { s.set(0, "nervous"); s.move(0, 200, { then: "think" }); }], [7.4, s => { s.move(2, 250, { then: "talk" }); s.look(2, 0); }],
      [8.6, s => { s.look(0, 2); s.set(0, "surprise"); s.set(1, "standup"); s.look(1, 2); }], [10.2, s => { s.set(0, "cry"); s.feel(0, { joy: .9, sad: .72 }); s.move(1, 186, { then: "hug" }); s.cue("relief"); }]] }) },
    newborn: { bg: "hospital", label: "Yeni doğulmuş körpəni qarşılamaq", make: W => { const [m, f] = W.me.g === "q" ? [W.me, W.partner] : [W.partner, W.me]; return { dur: 11, cast: [A(m, 150, { state: "rock", e: { love: 1, tired: .4 } }), A(W.baby, 150, { state: "baby", carried: 1 }), A(f, 330, { dir: -1 })], tl: [
      [0, s => { s.attach(1, 0, "hnN", -4, 2); s.z(1, 1); }], [.8, s => s.move(2, 196, { then: "surprise" })], [3.6, s => { s.look(2, 1); s.set(2, "cry"); s.feel(2, { joy: 1, sad: .75, love: .8 }); s.cue("newborn"); }],
      [6.2, s => { s.set(2, "reach"); s.feel(2, { joy: .8, love: 1 }); s.look(0, 2); s.set(0, "smile"); s.A(0).L.u.clip = null; }], [8, s => { s.fx(heart(170, 34)); s.set(2, "smile"); s.set(0, "rock"); }]] }; } },
    newjob: { bg: "room", label: "Yeni iş — zəngdən sonra sevinc", make: W => ({ dur: 10, cast: [A(W.me, 130, { state: "call" }), A(W.partner, 250, { dir: -1, state: "idle", look: 0 })], tl: [
      [.3, s => s.cue("phone")], [2.6, s => { s.set(0, "surprise"); s.feel(0, { surprise: .8 }); s.prop(0, "phone"); }], [3.8, s => { s.set(0, "celebrate"); s.feel(0, { joy: 1 }); s.cue("cheer"); s.fx(sparkle(130, 30)); }],
      [5.6, s => { s.set(1, "clap"); s.feel(1, { joy: .8 }); }], [6.8, s => { s.move(1, 150, { then: "hug" }); s.set(0, "hug"); s.look(0, 1); }]] }) },
    // ---- 20+ extra scenarios ----
    bike: { bg: "park", label: "Uşağa velosiped sürməyi öyrətmək", make: W => { const [p, k] = pc(W); return { dur: 10, cast: [A(k, 40, { state: "ride", e: { fear: .4, joy: .4 } }), A(p, 18, { state: "walk" })], onTick: (S) => { const b = S.fx && S.fx.querySelector(".an-bike"); if (b) b.setAttribute("transform", `translate(${S.actors[0].x + (S.actors[0].dir > 0 ? 4 : -4)} 131)`); }, tl: [
      [0, s => { s.fx(AnimWorld.FG.bike(40)); s.move(0, 220, { anim: "ride", then: "ride" }); s.A(0).target.then = "celebrate"; s.move(1, 196, { then: "clap" }); s.A(1).L.u.clip = Anim.CLIPS.reach; }],
      [3.4, s => { s.move(1, 150, { then: "clap" }); s.feel(0, { fear: .1, joy: .8 }); s.cue("cheer"); }], [6, s => { s.look(1, 0); s.set(1, "laugh"); }]] }; } },
    grandnap: { bg: "sofa", label: "Baba kresloda mürgüləyir", make: W => { const gp = (W.me.age ?? 30) >= 60 ? W.me : W.grand; return { dur: 10, loop: 1, cast: [A(gp, 120, { state: "sleep" }), A(W.kid, 260, { dir: -1, state: "idle" })], tl: [
      [2, s => { s.move(1, 150, { then: "idle" }); s.look(1, 0); }], [4.4, s => { s.set(1, "laugh"); s.feel(1, { joy: .7 }); }], [5.6, s => { s.set(0, "sit"); s.feel(0, { surprise: .5 }); s.look(0, 1); }], [7, s => { s.set(0, "sitlaugh"); s.set(1, "laugh"); s.cue("laugh"); }], [9.4, s => s.set(0, "sleep")]] }; } },
    teenslam: { bg: "door", label: "Yeniyetmə qapını çırpır", make: W => { const [p, t] = (W.me.age ?? 30) < 20 ? [W.parent, W.me] : [W.me, W.teen]; return { dur: 8, cast: [A(p, 90, { look: 1, state: "talk" }), A(t, 170, { dir: -1, look: 0, state: "armscross", e: { anger: .5 } })], tl: [
      [1.8, s => { s.set(1, "anger"); s.feel(1, { anger: 1 }); }], [3, s => { s.look(1, null); s.move(1, 250, { then: "slam" }); s.set(0, "surprise"); }], [4.6, s => { s.cue("door_slam"); s.S.el && s.S.el.classList.add("an-shake"); }], [5.2, s => s.show(1, 0)], [5.6, s => { s.set(0, "disappoint"); s.feel(0, { sad: .6 }); }]] }; } },
    schoolwave: { bg: "school", label: "Məktəbin ilk günü — əl yelləmək", make: W => { const [p, k] = pc(W); return { dur: 9, ctx: { season: "payız" }, cast: [A(p, 90, { state: "idle", e: { love: .6, sad: .3 } }), A(k, 110, { state: "idle", e: { fear: .3, joy: .4 } })], tl: [
      [0, s => s.prop(1, "bag")], [1, s => s.move(1, 172, { then: "idle" })], [3.6, s => { s.face(1, -1); s.look(1, 0); s.set(1, "wave"); s.set(0, "wave"); s.cue("school_bell"); }], [6, s => { s.face(1, 1); s.move(1, 330); s.feel(0, { love: .7, sad: .5 }); }], [8, s => s.set(0, "smile")]] }; } },
    balconytea: { bg: "balcony", label: "Balkonda çay", make: W => ({ dur: 10, loop: 1, ctx: { evening: 1 }, cast: [A(W.me, 130, { state: "sitdrink" }), A(W.partner.age >= 18 ? W.partner : W.parent, 178, { dir: -1, state: "sittalk", look: 0 })], fg: "tablesmall", tl: [
      [0, s => { s.set(0, "sitdrink"); s.cue("tea"); }], [3, s => { s.set(0, "sitlisten"); s.look(0, 1); }], [5.5, s => { s.set(1, "sitdrink"); s.set(0, "sitlaugh"); }]] }) },
    novruz: { bg: "bonfire", label: "Novruz tonqalı üstündən tullanmaq", make: W => ({ dur: 8, loop: 1, cast: [A(W.me, 60, { e: { joy: .7 } }), A(W.friend, 250, { dir: -1, state: "clap" }), A(W.sibling, 280, { row: 1, dir: -1, state: "clap", auto: 1 })], tl: [
      [.6, s => s.move(0, 116, { run: 1, then: "jump" })], [1.6, s => { s.cue("whoosh"); s.move(0, 196, { run: 1, then: "celebrate" }); s.A(0).L.b.clip = Anim.CLIPS.jump; s.A(0).L.b.t = 0; s.A(0).L.b.w = 1; }], [3.2, s => { s.cue("cheer"); s.fx(sparkle(200, 40)); }]] }) },
    armyfarewell: { bg: "station", label: "Əsgərliyə yola salma", make: W => { const sol = (W.me.age ?? 30) < 30 ? W.me : W.kid; const mom = (W.me.age ?? 30) < 30 ? W.parent : W.me; return { dur: 11, cast: [A(sol, 170, { outfit: "army", dir: -1, look: 1 }), A(mom, 120, { look: 0, e: { sad: .6, love: .7 } }), A(W.parent2, 80, { row: 1, state: "idle", e: { sad: .3 } })], tl: [
      [.6, s => { s.set(1, "cry"); s.feel(1, { sad: .8, love: .8 }); }], [2.6, s => { s.move(1, 150, { then: "hug" }); s.set(0, "hug"); s.cue("farewell"); }], [6, s => { s.at(1, 136); s.set(1, "pray"); s.set(0, "smile"); }], [7.6, s => { s.face(0, 1); s.move(0, 330); }], [8.2, s => s.set(2, "wave")], [8.6, s => s.set(1, "wave")]] }; } },
    bedside: { bg: "hospital", label: "Xəstəxanada çarpayı başında", make: W => { const sick = (W.me.st && (W.me.st.health ?? 100) < 40) ? W.me : W.parent, vis = sick === W.me ? W.partner : W.me; return { dur: 10, bgx: AnimWorld.chair(178, G, -1), cast: [A(sick, 110, { state: "lie", y: 108, e: { tired: .8, sad: .3 } }), A(vis, 300, { dir: -1, state: "idle", look: 0, e: { sad: .5, love: .7 } })], tl: [
      [.4, s => s.move(1, 172, { then: "sit", face: -1 })], [3.4, s => { s.set(1, "sithold"); s.cue("heartbeat"); }], [5, s => { s.feel(0, { tired: .6, love: .5, joy: .2 }); s.look(0, 1); }], [7, s => { s.set(1, "sitsad"); s.feel(1, { sad: .4, love: .8 }); }]] }; } },
    gradcap: { bg: "campus", label: "Buraxılış — papaqların atılması", make: W => ({ dur: 8, loop: 1, cast: [A(W.me, 110, { outfit: "grad", state: "smile", e: { joy: .7 } }), A(W.friend, 170, { outfit: "grad", state: "smile" }), A(W.friend2, 230, { outfit: "grad", dir: -1, state: "smile" }), A(W.parent, 40, { row: 1, state: "clap", auto: 1 })], tl: [
      [1.6, s => { [0, 1, 2].forEach(i => s.set(i, "throwup")); s.cue("cheer"); }], [2.2, s => { s.fx(flyCap(110, -60)); s.fx(flyCap(170, -70)); s.fx(flyCap(230, -56)); s.S.actors.slice(0, 3).forEach(a => { if (a.R && a.R.f.cap) a.R.f.cap.style.display = "none"; }); }], [4.6, s => { s.set(0, "hug"); s.set(1, "laugh"); s.look(0, 1); }]] }) },
    moving: { bg: "room", label: "Köçmək — qutular", fg: "boxes", make: W => ({ dur: 9, loop: 1, cast: [A(W.me, 60, { state: "carrybox" }), A(W.partner, 250, { dir: -1, state: "idle" })], tl: [
      [0, s => s.move(0, 230, { anim: "carrybox", then: "idle" })], [3.8, s => { s.prop(0, ""); s.set(0, "shrug"); s.look(0, 1); s.set(1, "laugh"); }], [5.6, s => { s.face(0, -1); s.move(0, 40, { anim: "walk", then: "lookaround" }); s.cue("sigh"); }]] }) },
    airport: { bg: "airport", label: "Hava limanında vidalaşma", make: W => ({ dur: 11, cast: [A(W.me, 160, { dir: -1, look: 1, e: { sad: .5 } }), A(W.parent, 120, { look: 0, e: { sad: .7, love: .8 } })], tl: [
      [0, s => s.prop(0, "suitcase")], [1, s => { s.prop(0, ""); s.move(0, 146, { then: "hug" }); s.set(1, "hug"); s.feel(1, { sad: .8, love: .9 }); s.cue("farewell"); }], [5, s => { s.at(0, 160); s.set(0, "smile"); s.set(1, "cry"); }], [6.6, s => { s.prop(0, "suitcase"); s.face(0, 1); s.move(0, 330); }], [7.6, s => s.set(1, "wave")], [9.6, s => s.set(1, "pray")]] }) },
    grave: { bg: "cemetery", label: "Məzar ziyarəti, dua", fg: "grave", make: W => ({ dur: 10, ctx: { evening: 0 }, cast: [A(W.me, 120, { state: "pray", outfit: "mourn", e: { sad: .7 } }), A(W.sibling, 200, { dir: -1, outfit: "mourn", state: "pray", e: { sad: .6 } })], tl: [
      [0, s => s.cue("grave")], [4, s => { s.set(0, "cry"); s.feel(0, { sad: .9 }); }], [6, s => { s.move(1, 136, { then: "hug" }); s.look(1, 0); }], [9, s => { s.set(0, "pray"); s.feel(0, { sad: .6, calm: .4 }); }]] }) },
    interview: { bg: "interview", label: "Əsəbi iş müsahibəsi", fg: "desk", make: W => ({ dur: 10, cast: [A(W.me, 110, { state: "sitnervous", outfit: "formal", e: { fear: .6 } }), A(W.boss, 230, { dir: -1, state: "sittalk", outfit: "formal", look: 0 })], tl: [
      [2.4, s => { s.set(0, "sittalk"); s.set(1, "sitlisten"); s.look(0, 1); }], [5, s => { s.set(1, "sitthink"); s.set(0, "sitnervous"); }], [7, s => { s.set(1, "sitlaugh"); s.feel(0, { fear: .2, joy: .4 }); s.set(0, "sitlaugh"); }]] }) },
    badnews: { bg: "room", label: "Telefonda pis xəbər", make: W => ({ dur: 10, ctx: { evening: 1 }, cast: [A(W.me, 160, { state: "call", e: { calm: .3 } })], tl: [
      [.2, s => s.cue("phone")], [2, s => { s.feel(0, { surprise: .6, fear: .6 }); }], [3.2, s => { s.set(0, "surprise"); s.prop(0, "phone"); s.feel(0, { fear: .7, sad: .6 }); s.cue("shock"); }], [4.8, s => { s.prop(0, ""); s.set(0, "cry"); s.feel(0, { sad: 1 }); }], [7.4, s => s.set(0, "sitcry")]] }) },
    examstress: { bg: "room", label: "İmtahan stresi", fg: "desk", make: W => ({ dur: 9, loop: 1, cast: [A(W.me, 150, { state: "computer", e: { fear: .5, tired: .4 } })], tl: [[2.6, s => s.set(0, "sitthink")], [4.4, s => { s.set(0, "sitnervous"); s.feel(0, { fear: .7 }); }], [6.4, s => { s.set(0, "computer"); s.feel(0, { fear: .3, joy: .3 }); }]] }) },
    firststeps: { bg: "nursery", label: "Körpənin ilk sürünməsi və gülüşü", make: W => { const [p] = (W.me.age ?? 30) < 16 ? [W.parent] : [W.me]; return { dur: 9, loop: 1, cast: [A(W.baby, 110, { state: "crawl", s: S0, e: { joy: .5 } }), A(p, 230, { dir: -1, state: "kneel", look: 0, e: { joy: .6, love: .8 } })], tl: [
      [0, s => s.move(0, 190, { anim: "crawl", then: "crawl" })], [2.2, s => { s.A(0).target = null; s.set(0, "crawl"); }], [5, s => { s.set(1, "clap"); s.cue("baby_laugh"); s.feel(0, { joy: .9 }); }]] }; } },
    proposal: { bg: "balcony", label: "Evlilik təklifi — diz üstə", make: W => { const [a, b] = couple(W); const asker = a.g === "k" ? a : b, other = asker === a ? b : a; return { dur: 10, ctx: { night: 1 }, cast: [A(asker, 140, { look: 1, state: "nervous", e: { fear: .4, love: .6 } }), A(other, 186, { dir: -1, look: 0, state: "smile" })], tl: [
      [1.6, s => { s.set(0, "kneel"); s.prop(0, "flowers"); }], [3, s => { s.set(1, "surprise"); s.feel(1, { surprise: .9, love: .6 }); }], [4.6, s => { s.set(1, "cry"); s.feel(1, { joy: 1, sad: .7, love: 1 }); s.cue("proposal"); }],
      [6.6, s => { s.prop(0, ""); s.set(0, "idle", { fade: .8 }); }], [7.6, s => { s.move(0, 160, { then: "hug" }); s.set(1, "hug"); s.fx(heart(170, 30)); }]] }; } },
    retirement: { bg: "office", label: "Təqaüdə yola salma — hədiyyə", make: W => ({ dur: 9, cast: [A((W.me.age ?? 30) >= 55 ? W.me : W.parent, 160, { state: "smile", outfit: "formal", e: { joy: .5, sad: .3 } }), A(W.friend, 90, { state: "clap", outfit: "formal" }), A(W.boss, 230, { dir: -1, outfit: "formal", state: "talk" }), A(W.stranger, 270, { row: 1, dir: -1, state: "clap", cheap: 1 })], tl: [
      [2.4, s => { s.move(2, 186, { then: "reach" }); s.prop(2, "flowers"); }], [4.6, s => { s.prop(2, ""); s.prop(0, "flowers"); s.set(0, "cry"); s.feel(0, { joy: .9, sad: .66 }); s.cue("cheer"); }], [6.8, s => { s.set(1, "hug"); s.move(1, 146); s.set(0, "laugh"); }]] }) },
    windfall: { bg: "room", label: "Böyük uduş — sevincdən tullanmaq", make: W => ({ dur: 8, loop: 1, cast: [A(W.me, 160, { state: "phone" })], tl: [[1.8, s => { s.set(0, "surprise"); s.feel(0, { surprise: 1 }); }], [3, s => { s.set(0, "celebrate"); s.feel(0, { joy: 1 }); s.cue("cheer"); s.fx(sparkle(160, 30)); }], [6, s => s.set(0, "dance")]] }) },
    sick: { bg: "bedroom", label: "Xəstə yataqda, qayğı", make: W => { const care = (W.me.age ?? 30) < 18 ? W.parent : W.partner; return { dur: 10, cast: [A(W.me, 190, { state: "lie", y: 112, e: { tired: .9, sad: .3 } }), A(care, 100, { state: "idle", look: 0 })], tl: [[.6, s => { s.move(1, 160, { then: "reach" }); s.prop(1, "cup"); }], [4, s => { s.feel(0, { tired: .6, love: .5 }); s.look(0, 1); }], [6.4, s => { s.prop(1, ""); s.set(1, "pray"); }]] }; } },
    jog: { bg: "park", label: "Səhər qaçışı", make: W => ({ dur: 7, loop: 1, cast: [A(W.me, -30, { e: { joy: .3 } }), A(W.stranger, 360, { dir: -1, row: 1, cheap: 1 })], tl: [[0, s => { s.move(0, 350, { run: 1 }); s.move(1, -40); }]] }) },
    homecoming: { bg: "door", label: "Uzaqdan evə qayıdış", make: W => ({ dur: 10, cast: [A(W.me, 250, { dir: -1, hidden: 1 }), A(W.parent, 80, { state: "sit", e: { sad: .4 } }), A(W.grand, 120, { state: "sleep", row: 1 })], tl: [
      [.8, s => { s.show(0, 1); s.prop(0, "suitcase"); s.cue("door"); }], [1.6, s => { s.look(1, 0); s.set(1, "surprise"); }], [2.8, s => { s.prop(0, ""); s.set(1, "standup"); s.move(0, 116, { then: "hug" }); }], [4.6, s => { s.set(1, "hug"); s.feel(1, { joy: .9, sad: .7, love: 1 }); s.cue("reunion"); }], [7, s => { s.set(2, "sit"); s.look(2, 0); s.set(2, "sitlaugh"); }]] }) },
    lonely: { bg: "park", label: "Skamyada tənha qoca, göyərçinlər", make: W => ({ dur: 9, loop: 1, ctx: { evening: 1, season: "payız" }, cast: [A((W.me.age ?? 30) >= 60 ? W.me : W.grand, 160, { state: "sitsad", e: { sad: .5, tired: .3 } }), A(W.kid, 360, { dir: -1, row: 2, cheap: 1 })], fg: `<rect x="128" y="104" width="64" height="5" fill="#6b4a31"/>`,
      tl: [[0, s => s.move(1, -40, { run: 1 })], [3, s => { s.set(0, "sitthink"); s.look(0, 1); }], [5.4, s => { s.set(0, "smile"); s.set(0, "sit"); s.feel(0, { joy: .3, sad: .3 }); }]] }) },
    funeral: { bg: "cemetery", label: "Yas mərasimi", make: W => ({ dur: 11, cast: [A(W.me, 120, { outfit: "mourn", state: "cry", e: { sad: .9 } }), A(W.sibling, 170, { outfit: "mourn", dir: -1, state: "pray", e: { sad: .7 }, auto: 1 }), A(W.parent2, 210, { outfit: "mourn", dir: -1, state: "pray", row: 1, e: { sad: .6 } }), A(W.friend, 70, { outfit: "mourn", state: "disappoint", row: 1, e: { sad: .6 }, auto: 1 }), A(W.stranger, 260, { outfit: "mourn", dir: -1, row: 2, state: "pray", cheap: 1 })], fg: "grave", tl: [
      [0, s => s.cue("funeral")], [5, s => { s.set(0, "pray"); s.feel(0, { sad: .8, calm: .2 }); }]] }) },
    teenlove: { bg: "school", label: "Yeniyetmə utancaqlığı — ilk simpatiya", make: W => { const t = (W.me.age ?? 30) < 20 ? W.me : W.teen, o = { ...W.stranger, age: t.age, g: t.g === "k" ? "q" : "k", id: "teen-o" + (t.id || "") }; return { dur: 9, cast: [A(t, 120, { state: "idle", look: 1 }), A(o, 200, { dir: -1, state: "phone" })], tl: [
      [1, s => { s.set(0, "hesitate"); s.feel(0, { shame: .6, love: .4 }); }], [3, s => { s.set(1, "smile"); s.look(1, 0); s.feel(1, { shame: .4, joy: .4 }); }], [4.6, s => { s.set(0, "facepalm"); s.feel(0, { shame: .8, joy: .4 }); }], [6.4, s => { s.set(0, "wave"); s.set(1, "laugh"); }]] }; } },
    bazaar: { bg: "bazaar", label: "Bazarda alış-veriş, bazarlıq", make: W => ({ dur: 10, loop: 1, cast: [A(W.me, 120, { look: 1, state: "point" }), A(W.stranger, 200, { dir: -1, look: 0, state: "talk" }), A(W.friend3, 280, { row: 2, cheap: 1, state: "idle" })], tl: [[2, s => { s.set(0, "shrug"); s.set(1, "anger"); }], [4, s => { s.set(0, "talk"); s.set(1, "listen"); }], [6.4, s => { s.set(1, "laugh"); s.set(0, "laugh"); s.prop(0, "bag"); }]] }) },
    prisonvisit: { bg: "prison", label: "Dəmir barmaqlıq arxasında görüş", make: W => ({ dur: 9, ctx: { night: 1 }, cast: [A(W.me, 130, { look: 1, state: "disappoint", e: { sad: .7, shame: .5 } }), A(W.parent, 210, { dir: -1, look: 0, state: "cry", e: { sad: .8, love: .7 } })], tl: [[3, s => { s.set(0, "reach"); s.set(1, "reach"); }], [6, s => { s.set(0, "pray"); s.set(1, "smile"); s.feel(1, { sad: .66, love: .8 }); }]] }) }
  };
  const INTERACTIONS = ["romance", "holdhands", "hug", "kiss", "argue", "reconcile", "carrybaby", "toddlerwalk", "play", "story", "comfort", "achievement", "greet", "laughtogether", "reunion", "helpup"];
  const GROUP = ["dinner", "birthday", "wedding", "party", "groupchat", "newsreact", "funeral"];
  const ENV = ["rainwindow", "argue", "birthday", "laughtogether", "wedding", "oldphotos", "waiting", "newborn", "newjob", "dinner"];
  const EXTRA = ["bike", "grandnap", "teenslam", "schoolwave", "balconytea", "novruz", "armyfarewell", "bedside", "gradcap", "moving", "airport", "grave", "interview", "badnews", "examstress", "firststeps", "proposal", "retirement", "windfall", "sick", "jog", "homecoming", "lonely", "teenlove", "bazaar", "prisonvisit"];

  // ---------- solo states for portraits and generic events ----------
  const SOLO = { joy: ["laugh", "smile", "celebrate", "dance"], dramatic: ["think", "disappoint", "hesitate", "nervous", "lookaround"], rare: ["surprise", "smile", "lookaround"], everyday: ["idle", "think", "lookaround", "smile", "phone"] };

  // ---------- AnimationDirector: event → scenario ----------
  const RULES = [
    [/vefat|olum|dafn|yas_|rehmet|⚰|🕯|dəfn|vəfat|rəhmət|dünyasını dəyiş/, W => "funeral"],
    [/nisan|elci|evlilik təklif|üzük/, W => W.me.age >= 18 ? "proposal" : null], [/toy|💍|💐|nikah|gəlin/, W => "wedding"],
    [/doğul|dogul|dünyaya gəl|körpə|👶|hamilə|dogum|doğum/, W => W.me.age >= 18 ? "newborn" : "carrybaby"],
    [/ad gün|🎂|tort|ad_gunu|bday/, W => "birthday"], [/novruz|tonqal|səməni/, W => "novruz"],
    [/army|hərbi|əsgər|çağırış|🪖|herbi|esger/, W => "armyfarewell"], [/diplom|məzun|🎓|buraxılış|mezun/, W => W.me.age >= 16 ? "gradcap" : "achievement"],
    [/bagca|birinci sinif|ilk dərs|1 sentyabr|məktəbə ged/, W => "schoolwave"], [/imtahan|exam|📝|abituriyent|sınaq/, W => "examstress"],
    [/müsahibə|musahibe|interview/, W => "interview"], [/işə qəbul|iş təklif|vəzifə|maaş artı|terfi|💼|yeni iş/, W => "newjob"],
    [/təqaüd|teqaud|pensiya/, W => "retirement"], [/lotereya|uduş|miras|💰|🎰|qazandın/, W => "windfall"],
    [/boşan|bosan/, W => "argue"], [/barış|üzr|bağışla|barisiq/, W => "reconcile"], [/dava|mübahisə|küs|qışqır|💢|😠|mubahise|kus_/, W => W.me.age < 18 && W.me.age >= 13 ? "teenslam" : "argue"],
    [/həbs|hebs|türmə|məhbus|🔒|prison|pr_/, W => "prisonvisit"],
    [/xəstəxana|🏥|əməliyyat|reanimasiya|🚑|xestexana/, W => "bedside"], [/xəstə|🤒|qrip|hərarət|🤧/, W => "sick"],
    [/✈|mühacir|xaricə|viza|aeroport|muhacir|xarice/, W => "airport"], [/köç|tasin|köçür|yeni ev|ev al|kirayə/, W => "moving"],
    [/illər sonra|uşaqlıq dostu|qayıtdı|nostalji|xatirə|nost_/, W => W.me.age >= 60 ? "oldphotos" : "reunion"], [/qayıt|vətənə/, W => "homecoming"],
    [/qəbir|məzar|ziyarət/, W => "grave"], [/📞|zəng|telefon/, (W, e) => e.tone === "dramatic" ? "badnews" : null],
    [/sevgi|💕|❤|💘|aşiq|romant|öp|görüş|sevgili|evlilik/, W => W.me.age >= 16 ? (W.me.age < 20 ? "teenlove" : ["romance", "holdhands", "hug", "kiss"][Rig.hash(W.me.id || "") % 4]) : null],
    [/velosiped|🚲/, W => "bike"], [/bazar|alış-veriş|🛒/, W => "bazaar"], [/idman|qaçış|🏃|məşq/, W => "jog"],
    [/dost|məclis|qonaq|🎉|🍷|kafe|☕/, W => W.me.age >= 14 ? (Rig.hash(W.me.id || "x") % 2 ? "laughtogether" : "party") : "play"],
    [/nəvə|neve/, W => W.me.age >= 50 ? "grandnap" : null]
  ];
  function pick(e, W) {
    const pl = typeof ANIM !== "undefined" ? ANIM.matchEvent(e, W) : null; if (pl) return pl;
    const txt = [e.id, e.icon, e.cat, typeof e.t === "string" ? e.t : ""].join(" ").toLowerCase();
    for (const [re, f] of RULES) if (re.test(txt)) { const s = f(W, e); if (s && SCN[s]) return s; }
    const a = W.me.age ?? 30;
    if (e.cat === "family") return a < 13 ? ["play", "story", "dinner"][Rig.hash(e.id) % 3] : a >= 60 ? ["grandnap", "dinner", "oldphotos"][Rig.hash(e.id) % 3] : ["dinner", "balconytea"][Rig.hash(e.id) % 2];
    if (e.cat === "love" && a >= 16) return "romance";
    if (e.cat === "friends") return a < 13 ? "play" : "laughtogether";
    if (e.cat === "school" || e.cat === "edu") return a < 18 ? "examstress" : "interview";
    if (e.tone === "dramatic") return a >= 60 ? "lonely" : "rainwindow";
    return null; // a solo moment
  }
  // build the stage spec for a scenario (all agents run here)
  function build(name, o = {}) {
    let r = bus.emit("scene:request", { name, event: o.event, ctx: o.ctx, night: o.night });
    const W = o.who || who(g("P")), def = SCN[name]; if (!def) return null;
    const made = def.make(W);
    const ctx = { ...r.ctx, ...(made.ctx || {}) }; if (ctx.night) ctx.evening = 0;
    const bc = typeof ANIM !== "undefined" ? ANIM.BGCTX[def.bg] || {} : {}, P0 = g("P"), yr = P0 && P0.birth ? P0.birth + (P0.age || 0) : undefined;
    made.cast = made.cast.map(c => bus.emit("cast:actor", { ...castCtx(c.person), context: (made.ctx && made.ctx.context) || bc.context, outdoor: bc.outdoor, season: ctx.season, year: yr && c.person && c.person.age != null && P0 ? yr : undefined, ...c }));
    let spec = { label: def.label, bgSvg: AnimWorld.bg(def.bg, ctx), cast: made.cast, tl: made.tl, dur: made.dur, loop: o.loop ?? made.loop, onTick: made.onTick, prio: o.prio || 3, cls: o.cls || "", light: typeof ANIM !== "undefined" ? ANIM.lightFor(ctx, def.bg) : "" };
    const chairs = def.bg === "sofa" || def.bg === "rainwin" || def.bg === "hospital" ? "" : made.cast.filter(c => Anim.STATES[c.state] && Anim.STATES[c.state].seat && !c.row).map(c => AnimWorld.chair(c.x - 6 * (c.dir || 1), G, c.dir || 1)).join("");
    spec.bgSvg += (made.bgx || "") + chairs + (def.bg === "rainwin" ? AnimWorld.armchair(168, G) : "");
    const fg = made.fg || def.fg; spec.fgSvg = (typeof fg === "string" && AnimWorld.FG[fg] ? AnimWorld.FG[fg]() : fg || "") + AnimWorld.vig;
    spec = bus.emit("scene:compose", spec);
    return spec;
  }
  function solo(state, o = {}) {
    const W = o.who || who(g("P")), r = bus.emit("scene:request", { event: o.event, ctx: o.ctx });
    const bgName = o.bg || "room";
    const bc = typeof ANIM !== "undefined" ? ANIM.BGCTX[bgName] || {} : {};
    const cast = [bus.emit("cast:actor", { ...castCtx(W.me), context: bc.context, outdoor: bc.outdoor, season: r.ctx && r.ctx.season, ...A(W.me, 160, { state, e: o.e }) })];
    return bus.emit("scene:compose", { label: "", bgSvg: AnimWorld.bg(bgName, r.ctx), fgSvg: AnimWorld.vig, cast, tl: o.tl || [], prio: o.prio || 2, cls: o.cls || "", light: typeof ANIM !== "undefined" ? ANIM.lightFor(r.ctx || {}, bgName) : "" });
  }
  // ---------- Reaction agent: a choice's result → the player's body ----------
  function reaction(changes) {
    const d = {}; for (const c of changes || []) if (Array.isArray(c)) d[c[0]] = (d[c[0]] || 0) + c[1];
    const h = d.happy || 0, m = d.money || 0, hl = d.health || 0;
    if (hl <= -8) return ["fear", { fear: .8 }];
    if (h >= 10) return ["celebrate", { joy: 1 }]; if (m > 0 && h >= 0 && m >= 500) return ["celebrate", { joy: .9 }]; if (h >= 3) return ["laugh", { joy: .8 }];
    if (h <= -10) return m < 0 ? ["anger", { anger: .9 }] : ["cry", { sad: 1 }]; if (h <= -3) return ["disappoint", { sad: .6 }];
    if (m < 0) return ["facepalm", { shame: .4 }]; if (d.fame > 0) return ["wave", { joy: .7 }];
    return ["smile", { joy: .4 }];
  }
  const BG_CAT = { family: "dining", love: "park", friends: "cafe", school: "school", edu: "school", work: "office", career: "office", health: "hospital", money: "room", crime: "street", world: "airport", sport: "park" };
  // ---------- game hooks ----------
  function eventStage(e) {
    const P = g("P"); if (!P) return "";
    const W = who(P), name = pick(e, W);
    const spec = name ? build(name, { event: e, prio: 4 }) : solo(SOLO[e.tone === "rare" ? "rare" : /kom_|yumor/.test(e.id) ? "joy" : e.tone || "everyday"][Rig.hash(e.id) % 5 % (SOLO[e.tone || "everyday"] || SOLO.everyday).length] || "idle", { event: e, bg: BG_CAT[e.cat] || "room", prio: 4 });
    if (!spec) return "";
    return Stage.create({ ...spec, cls: "art an-ev" }).html;
  }
  // an activity's result card: the scene registered for it (ANIM.registerActionScene), or nothing (the old icon stays)
  function actionStage(a, ctx) {
    const P = g("P"); if (!P || !a || typeof ANIM === "undefined" || !ANIM.actionScene) return "";
    const W = who(P), name = ANIM.actionScene(a, W, ctx); if (!name) return "";
    const spec = build(name, { action: a, ctx, prio: 4 }); if (!spec) return "";
    return Stage.create({ ...spec, cls: "art an-ev an-act" }).html;
  }
  function reactionStage(changes, e) {
    const [st, emo] = reaction(changes);
    return Stage.create({ ...solo(st, { e: emo, bg: e ? BG_CAT[e.cat] || "room" : "room", prio: 5 }), cls: "art an-ev an-react" }).html;
  }
  // portraits: head and shoulders of the same rig, idling (cached per person+age+mood, pooled as strings)
  const pcache = new Map();
  function portrait(p, cls = "") {
    const P = g("P"); const me = p === P;
    const rel = typeof p.rel === "number" ? p.rel : 70, b = p.b;
    const st = me ? ((P.st && P.st.happy) < 25 ? "disappoint" : (P.st && P.st.happy) > 80 ? "smile" : "idle") : rel < 30 || (b && b.m > 65) ? "armscross" : rel > 82 ? "smile" : "idle";
    const c0 = { ...castCtx(p), person: p, x: 0, y: 0, s: 1, dir: 1, state: st };
    const c = bus.emit("cast:actor", c0);
    const D = Rig.dims(Rig.identity(p, c), p.age ?? 30), top = -(D.thigh + D.shin + D.ankle + D.hip + D.spine + D.chest + D.neck) - 12 * D.hs, w = 44 * D.hs + 6;
    const vb = `${(5.4 - w / 2).toFixed(1)} ${(top - w * .46).toFixed(1)} ${w.toFixed(1)} ${w.toFixed(1)}`;
    const jail = me && typeof g("inPrison") === "function" && g("inPrison")();
    const spec = { label: p.name || "", viewBox: vb, bgSvg: `<rect x="-200" y="-400" width="400" height="500" fill="${["#e9d6b8", "#d6e3ea", "#ead6dc", "#dde6d2"][Rig.hash(p.id || p.name || "x") % 4]}"/>`, cast: [{ ...c, tl: null }], tl: [], prio: me ? 3 : 1,
      overlay: jail ? `<g fill="#2a2420" opacity=".85">${[-.35, -.15, .05, .25].map(k => `<rect x="${(1.2 + k * w).toFixed(1)}" y="${top - w}" width="${(w * .05).toFixed(1)}" height="${w * 2}"/>`).join("")}</g>` : "" };
    return Stage.create({ ...spec, cls: "an-ava " + cls }).html;
  }
  let installed = false;
  function install() {
    if (installed || !HAS_DOM) return; installed = true;
    const oldEvent = g("eventArt"), oldAva = g("avatarArt");
    if (typeof oldEvent === "function") globalThis.eventArt = function (e) { try { return eventStage(e) || oldEvent(e); } catch (err) { console.warn(err); return oldEvent(e); } };
    if (typeof oldAva === "function") globalThis.avatarArt = function (p, cls = "") { try { const P = g("P"); p = p || P; return p && (p === P || p.alive !== false) ? portrait(p, cls) : oldAva(p, cls); } catch (err) { console.warn(err); return oldAva(p, cls); } };
    // the result card: swap the still emotion picture for the player's own reaction
    const Interp = g("Interp");
    if (Interp && typeof Interp.choose === "function") { const ch = Interp.choose; Interp.choose = function (e, c) { const r = ch.apply(this, arguments); Director.last = { e, changes: r && r.changes }; return r; }; }
    new MutationObserver(() => {
      const sh = document.querySelector(".modal .sheet .fx"); if (!sh || !Director.last) return;
      const s = sh.closest(".sheet"); if (s.querySelector(".an-react")) return;
      const old = s.querySelector(":scope > .spr.emo, :scope > .big"); const html = reactionStage(Director.last.changes, Director.last.e);
      if (old) old.outerHTML = html; else s.insertAdjacentHTML("afterbegin", html);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (HAS_DOM) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install); else install(); }
  return { bus, AGENTS, SCN, INTERACTIONS, GROUP, ENV, EXTRA, who, pick, build, solo, reaction, portrait, eventStage, reactionStage, actionStage, install, last: null };
})();
if (typeof globalThis !== "undefined") globalThis.Director = Director;
