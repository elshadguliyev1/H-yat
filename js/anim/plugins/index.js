// ================= Canlı personajlar · plugin manifest =================
// ONE LINE PER PLUGIN: add "<name>" (file js/anim/plugins/<name>.js) to the array below — nothing else to edit.
// The page (index.html), the service worker (sw.js, offline cache) and tests (tests/run.js) all read this list.
// Plugins only use the ANIM.* API (js/anim/registry.js); see ANIM_API.md for formats and examples.
"use strict";
var ANIM_PLUGINS = [
  "core_extras",
];
(function () {
  var base = "js/anim/plugins/", files = ANIM_PLUGINS.map(function (n) { return base + n + ".js"; });
  if (typeof document !== "undefined" && document.currentScript) {
    // load in order, after this script, before the game starts drawing scenes (async=false keeps the order)
    var src = document.currentScript.src, root = src.slice(0, src.lastIndexOf("/") + 1);
    ANIM_PLUGINS.forEach(function (n) { var s = document.createElement("script"); s.src = root + n + ".js"; s.async = false; s.onload = function () { if (typeof ANIM !== "undefined") ANIM.loaded(n); }; document.head.appendChild(s); });
  }
  if (typeof self !== "undefined") self.ANIM_PLUGIN_FILES = files; // sw.js: importScripts("js/anim/plugins/index.js") → cache these too
})();
