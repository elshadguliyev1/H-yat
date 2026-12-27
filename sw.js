// Offline: app files network-first (so updates arrive), fonts cache-first.
<<<<<<< HEAD
const CACHE = "heyat-v36";
const FILES = ["./", "index.html", "css/app.css", "engine.js", "js/core.js", "js/db.js", "js/world.js", "js/interp.js", "data/rules.json", "data/events/world.json", "data/events/core_5_17.json", "data/events/core_18_plus.json", "data/events/pack_v1.json", "data/events/arcs_5_18.json", "data/events/paths.json", "data/events/politics.json", "data/events/gender.json", "data/events/suspense.json", "data/events/chains.json", "data/events/place.json", "data/events/kin.json", "data/events/trade.json", "data/events/fall.json", "data/events/army.json", "data/events/life3.json", "data/careers.json", "js/career.js", "js/justice.js", "js/sport.js", "js/team.js", "js/club.js", "js/politics.js", "js/items.js", "js/family.js", "js/place.js", "js/kin.js", "js/art.js", "js/sprites.js", "js/trade.js", "js/fall.js", "js/book.js", "js/soul.js", "js/sound.js", "img/paket.jpg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "css/motion.css", "js/motion.js", "js/scene.js", "js/meta.js", "css/meta.css", "data/achievements.json", "data/events/surprise.json", "js/surprise.js", "data/events/explore.json", "js/expedition.js", "js/engineer.js", "css/kesf.css", "data/events/crime.json", "js/crime.js", "css/crime.css", "js/case.js", "js/case_ui.js", "css/case.css", "data/cases.json", "data/events/case.json", "js/gig.js", "data/events/money.json", "js/agents.js", "data/events/agents.json"];
=======
const CACHE = "heyat-v35";
const FILES = ["./", "index.html", "css/app.css", "engine.js", "js/core.js", "js/db.js", "js/world.js", "js/interp.js", "data/rules.json", "data/events/world.json", "data/events/core_5_17.json", "data/events/core_18_plus.json", "data/events/pack_v1.json", "data/events/arcs_5_18.json", "data/events/paths.json", "data/events/politics.json", "data/events/gender.json", "data/events/suspense.json", "data/events/chains.json", "data/events/place.json", "data/events/kin.json", "data/events/trade.json", "data/events/fall.json", "data/events/army.json", "data/events/life3.json", "data/careers.json", "js/career.js", "js/justice.js", "js/sport.js", "js/team.js", "js/club.js", "js/politics.js", "js/items.js", "js/family.js", "js/place.js", "js/kin.js", "js/art.js", "js/sprites.js", "js/trade.js", "js/fall.js", "js/book.js", "js/soul.js", "js/sound.js", "img/paket.jpg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "css/motion.css", "js/motion.js", "js/scene.js", "js/meta.js", "css/meta.css", "data/achievements.json", "data/events/surprise.json", "js/surprise.js", "data/events/explore.json", "js/expedition.js", "js/engineer.js", "css/kesf.css", "data/events/crime.json", "js/crime.js", "css/crime.css", "js/case.js", "js/case_ui.js", "css/case.css", "data/cases.json", "data/events/case.json", "data/events/intrigue.json", "js/intrigue.js"];
>>>>>>> worktree-agent-a789fbf117a3bbf9e
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; }).catch(() => new Response("", { status: 504 }))));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === "navigate" ? caches.match("./") : undefined))));
});
