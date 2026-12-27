#!/usr/bin/env node
/* Avtonom NPC agentlərinin simulyasiyası: node tests/sim_agents.js [həyat sayı] [hesabat faylı]
   ≥200 tam həyatı başsız oynayır və ölçür: həyat başına avtonom NPC hadisələri (vəziyyət dəyişikliyi + səhnə),
   hadisə növlərinin paylanması, eyni mətnin bir həyatda təkrarı, rüb tick-inin müddəti, NPC əhalisinin ömür boyu sayı.
   Sandbox tests/run.js-dəki ilə eynidir (oradan oxunur ki, fayl siyahısı ayrı-ayrı köhnəlməsin). */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { performance } = require("perf_hooks");
const N = +(process.argv[2] || 200), OUT = process.argv[3] || null;
const src = fs.readFileSync(path.join(__dirname, "run.js"), "utf8");
const body = src.slice(src.indexOf("const read ="), src.indexOf("let failed = 0")).replace(/\/\/ strict JSON check first[\s\S]*?process\.exit\(1\); \} \}\n/, "");
const sandbox = new Function("require", "__dirname", "const fs = require('fs'), path = require('path'), vm = require('vm'); const ROOT = path.join(__dirname, '..');\n" + body + "\nreturn sandbox;")(require, __dirname);
const S = sandbox();
S.__now = () => performance.now(); S.__T = [];
vm.runInContext("{ const o = agentsTick; agentsTick = function (m, y) { const t = __now(); o(m, y); __T.push(__now() - t); }; }", S);

const repIds = {}, kinds = {}, perLife = [], autoN = [], rep = [], pops = {}, stories = [];
let shown = 0, t0 = performance.now();
const dreams = ["polis", "hekim", "futbolcu", "mugenni", "muellim", "proqramci", "biznes", "aktyor"];
for (let i = 0; i < N; i++) {
  const texts = new Map(), story = [];
  let n = 0;
  const P = S.playLife("Sim", i % 2 ? "q" : "k", dreams[i % 8], 900000 + i, 130, (e, t, c) => {
    if (!e.id.startsWith("npc_ag")) return;
    n++; kinds[e.id] = (kinds[e.id] || 0) + 1;
    texts.set(t, (texts.get(t) || 0) + 1);
    if (story.length < 40) story.push({ age: S.P.age, id: e.id, t, c: S.Interp.text(c.t) });
  });
  shown += n; perLife.push(n); autoN.push((P.ag && P.ag.auto) || 0);
  for (const [t, v] of texts) if (v > 1) repIds[t.slice(0, 70)] = (repIds[t.slice(0, 70)] || 0) + 1;
  rep.push([...texts.values()].filter(v => v > 1).reduce((s, v) => s + v - 1, 0));
  (P.ag && P.ag.pop || []).forEach((v, k) => { const a = 5 + k, b = a < 18 ? "5–17" : a < 30 ? "18–29" : a < 45 ? "30–44" : a < 60 ? "45–59" : a < 75 ? "60–74" : "75+"; (pops[b] = pops[b] || []).push(v); });
  if (i < 12) stories.push({ seed: 900000 + i, age: P.age, story, rep: P.rep, cls: P.ag && P.ag.cls, missed: (P.missed || []).length, book: S.lifeBook().chapters.map(c => c.text.join(" ")).join(" ").match(/[^.]*(?:arzu|sirr|yaxşılıq|borc|küsülülük|təbəqə|durğunluq|Bu yolu)[^.]*\./g) || [] });
}
const ms = performance.now() - t0, T = S.__T.slice().sort((a, b) => a - b);
const avg = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const lines = [];
lines.push(`# Avtonom NPC agentləri — simulyasiya hesabatı`, ``, `${N} tam həyat (seed 900000…${900000 + N - 1}), ümumi vaxt ${(ms / 1000).toFixed(1)} s.`, ``);
lines.push(`## Həyat başına`, `- Göstərilən agent səhnələri (data/events/agents.json): orta **${avg(perLife).toFixed(1)}**, median ${perLife.slice().sort((a, b) => a - b)[N >> 1]}, max ${Math.max(...perLife)}`);
lines.push(`- Avtonom NPC vəziyyət dəyişiklikləri (iş tapdı/itirdi, biznes, borc, evləndi, uşaq, köçdü, qayıtdı, küsdü, barışdı…; səhnəsiz): orta **${avg(autoN).toFixed(1)}**`);
lines.push(`- Eyni mətnin bir həyatda təkrarı: orta ${avg(rep).toFixed(2)} təkrar/həyat; təkrarı olan həyatlar ${rep.filter(x => x).length}/${N}`, ...Object.entries(repIds).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, v]) => `  - ${v}×: «${t}…»`), ``);
lines.push(`## Rüb tick-i (agentsTick) müddəti`, `- ${T.length} çağırış: orta ${avg(T).toFixed(3)} ms, median ${pct(T, 0.5).toFixed(3)} ms, p95 ${pct(T, 0.95).toFixed(3)} ms, p99 ${pct(T, 0.99).toFixed(3)} ms, max ${T[T.length - 1].toFixed(2)} ms (hədəf < 2 ms)`, ``);
lines.push(`## NPC əhalisi (canlı, aktiv rollar) yaşa görə`, ...Object.entries(pops).map(([b, v]) => `- ${b}: orta ${avg(v).toFixed(1)}, max ${Math.max(...v)}`), ``);
lines.push(`## Hadisə növlərinin paylanması`, ...Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v} (${(v / N).toFixed(2)}/həyat, ${(v / shown * 100).toFixed(1)}%)`), ``);
lines.push(`## Nümunə hekayələr (ilk 3 həyatdan)`);
for (const s of stories.slice(0, 3)) {
  lines.push(``, `### seed ${s.seed} — ${s.age} yaş yaşadı; reputasiya com ${Math.round(s.rep.com)} / pro ${Math.round(s.rep.pro)} / fam ${Math.round(s.rep.fam)}; qaçırılmış fürsət ${s.missed}`);
  for (const x of s.story.slice(0, 14)) lines.push(`- **${x.age} yaş** (${x.id}): ${x.t} → _${x.c}_`);
  if (s.book.length) lines.push(``, `Həyat kitabından: ${s.book.slice(0, 3).join(" ")}`);
}
const report = lines.join("\n");
console.log(report);
if (OUT) fs.writeFileSync(OUT, report + "\n");
