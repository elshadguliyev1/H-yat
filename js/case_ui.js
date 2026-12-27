/* UI of the investigations (js/case.js): the case board (suspects, evidence, notebook), the lab, the inbox of
   consequences that arrive years later, the archive and the life-book section. Uses sheet(), esc(), fxChips(), toast()
   and renderGame() from index.html. Never calls the seeded RNG for display; only player decisions reach the engine. */
"use strict";

const monthsLeft = d => Math.max(0, Math.round((d - P.day) / 30.44));
const leftWord = d => { const m = monthsLeft(d); return m <= 0 ? "bu rüb" : m < 12 ? `~${m} ay` : `~${Math.round(m / 12)} il`; };
const dec = v => Number(v).toFixed(1).replace(".", ",");
const actsDots = () => `<span class="energy" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < P.acts ? "" : "off"}"></i>`).join("")}</span>`;

// ---------- the "Araşdırmalar" block on the activities panel ----------
function caseActBlock(panel) {
  if (!P || !CASES || inPrison()) return;
  const role = caseRole(), lr = labRole(); if (!role && !lr && !P.cases) return;
  const C = caseState(), btn = (attr, icon, t, sub, dis) => `<button class="act" ${attr} ${dis ? "disabled" : ""}><span class="i" aria-hidden="true">${icon}</span><span>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
  const items = [];
  for (const c of C.active) items.push(btn(`data-cs="${c.id}"`, c.icon, c.title, `Son müddət ${leftWord(c.until)} · ${c.found.length}/${c.cards.length} kart`));
  if (caseCanNew()) items.push(btn('data-cx="new"', "📂", { polis: "Rəhbərdən yeni iş istə", dedektiv: "Yeni müştərinin işini götür", jurnalist: "Yeni araşdırma mövzusu götür" }[role], "pulsuz"));
  if (lr) {
    const p = C.lab.proj, st = p ? p.stage : null;
    items.push(btn('data-cx="lab"', "🔬", p ? `Layihə: ${p.t}` : "Yeni elmi layihə", !p ? "hipotez seç" : st === "run" ? `nəticələr ${leftWord(p.until)}` : st === "results" ? "nəticələr hazırdır!" : st === "design" ? "dizayn gözləyir" : "qərar gözləyir"));
    if (!C.lab.grant) items.push(btn('data-cx="grant"', "📑", "Qrant müraciəti yaz", "1 fəaliyyət", P.acts <= 0));
  }
  if (C.done.some(d => d.outcome !== "təhvil") || C.lab.pubs.length || C.awards.length) items.push(btn('data-cx="arch"', "🗂️", "Arxiv: işlər və nəşrlər", `nüfuz ${C.rep}/100`));
  if (!items.length) return;
  panel.insertAdjacentHTML("afterbegin", `<p class="sec-h">Araşdırmalar</p><div class="acts cs-acts">${items.join("")}</div>`);
  panel.querySelectorAll("[data-cs]").forEach(b => b.onclick = () => caseSheet(C.active.find(c => c.id === b.dataset.cs)));
  panel.querySelectorAll("[data-cx]").forEach(b => b.onclick = () => {
    const k = b.dataset.cx;
    if (k === "new") { const c = caseNew(); save(); if (c) caseSheet(c); else toast("Hazırda yeni iş yoxdur."); }
    else if (k === "lab") labSheet();
    else if (k === "arch") caseArchive();
    else if (k === "grant") { const r = labGrant(); save(); if (r.none) return toast(r.text); caseDone("📑", r.text); }
  });
}
function caseDone(icon, text, changes) {
  const s = sheet(`<div class="big" aria-hidden="true">${icon}</div><p class="q">${esc(text)}</p><div class="fx">${fxChips(changes || [])}</div><button class="btn close">Yaxşı</button>`);
  s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
  s.el.querySelector(".close").focus();
}

// ---------- the case board ----------
function caseSheet(c) {
  if (!c) return;
  let tab = "sus", sel = [], flash = null;
  const s = sheet("", "cs-sheet t-dramatic"), el = s.el;
  const cardHtml = (id, extra = "") => { const x = caseCard(c, id), on = sel.includes(id); return `<button class="cs-card k-${x.k}${on ? " on" : ""}" data-card="${id}" aria-pressed="${on}"><span class="tag">${{ st: x.v === 2 ? "İkinci ifadə" : "İfadə", sc: "Ekspertiza", mn: "İmkan", tr: "İz", cf: "Təsdiq" }[x.k]}</span>${esc(x.t)}${extra}</button>`; };
  const factChips = i => { const f = c.facts[i] || {}, mn = caseKnown(c, "mn") ? caseCard(c, "mn") : null, o = [];
    if (f.scene) o.push('<em class="bad">Cinayət yerində olub</em>'); if (f.changed) o.push('<em class="bad">İfadəsini dəyişib</em>'); if (f.lie) o.push('<em class="warn">Yalan danışıb</em>');
    if (f.confirmed) o.push('<em class="good">Alibi təsdiqlənib</em>'); if (f.cleared) o.push('<em class="good">Başqa yerdə olub</em>');
    if (mn) o.push(mn.holders.includes(i) ? '<em class="warn">İmkanı olub</em>' : '<em class="good">İmkanı olmayıb</em>');
    return o.join(""); };
  const sus = () => c.suspects.map((x, i) => { const lv = c.asked[i] || 0, st = caseStrength(c, i);
    return `<article class="cs-sus"><header><span class="ava" aria-hidden="true">${x.g === "q" ? "👩" : "👨"}</span><div><b>${esc(x.name)}</b><small>${esc(x.rel)} · ${x.age} yaş</small></div></header>
      ${lv ? `<p class="cs-attr"><span>${esc(c.label)}:</span> <b>${esc(x.attr)}</b></p><p class="cs-mot">${esc(x.motive)}</p>` : `<p class="cs-mot muted">Hələ dindirilməyib.</p>`}
      <div class="cs-facts">${factChips(i)}</div>
      ${["st", "sx"].map(p => p + i).filter(id => caseKnown(c, id)).map(id => cardHtml(id)).join("")}
      <div class="cs-row">${lv < 2 ? `<button class="btn ghost sm" data-ask="${i}" ${P.acts <= 0 ? "disabled" : ""}>🗣️ ${lv ? "Sıxışdır" : "Dindir"} <small>1 fəaliyyət</small></button>` : ""}
      <button class="btn ghost sm acc" data-acc="${i}">⚖️ ${c.role === "jurnalist" ? "Dərc et" : "İttiham et"} <small>sübut: ${strengthWord(st)}</small></button></div></article>`; }).join("");
  const ev = () => { const ids = c.found.filter(id => !["st", "sx"].some(p => id.startsWith(p)));
    const steps = caseSteps(c).filter(x => x.k !== "ask");
    return (ids.length ? ids.map(id => cardHtml(id)).join("") : '<p class="muted small">Hələ dəlil yoxdur. Cinayət yerindən başla.</p>')
      + (steps.length ? `<div class="cs-steps">${steps.map(x => `<button class="act" data-step="${x.k}" ${P.acts <= 0 ? "disabled" : ""}><span class="i" aria-hidden="true">${CASE_STEPS[x.k].icon}</span><span>${CASE_STEPS[x.k].t}<small>1 fəaliyyət</small></span></button>`).join("")}</div>` : ""); };
  const notes = () => `<p class="small muted cs-how">Kartlara toxun, iki kart seç və “Müqayisə et”. İfadəni izlə, ifadəni təsdiqlə, iki ifadəni bir-biri ilə tutuşdur. Müqayisə pulsuzdur — düşünmək vaxt aparmır.</p>`
    + (c.notes.length ? c.notes.slice().reverse().map(n => `<p class="cs-note r-${n.res}">${esc(n.text)}</p>`).join("") : '<p class="muted small">Dəftər boşdur.</p>');
  const draw = () => {
    const bribe = c.bribe && c.bribe.open ? `<div class="cs-bribe"><b>💵 Gecə qapın döyüldü.</b><p>Tanımadığın biri zərf uzatdı: “${fmtMoney(c.bribe.amount)}. İş öz-özünə bağlansın, vəssalam.”</p><div class="cs-row"><button class="btn ghost sm" data-bribe="0">Rədd et və protokola yaz</button><button class="btn ghost sm" data-bribe="1">Zərfi götür</button></div></div>` : "";
    el.innerHTML = `<div class="cs-head"><span class="cs-ic" aria-hidden="true">${c.icon}</span><div><h3>${esc(c.title)}</h3><small>${esc(c.kind)} · son müddət ${leftWord(c.until)} · ${actsDots()} ${P.acts} fəaliyyət</small></div></div>
      <p class="cs-scene">${esc(c.scene)}</p>${bribe}
      <div class="cs-tabs" role="tablist">${[["sus", "Şübhəlilər", c.suspects.length], ["ev", "Dəlillər", c.found.filter(id => !/^s[tx]/.test(id)).length], ["note", "Dəftər", c.notes.length]].map(([k, t, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t} <small>${n}</small></button>`).join("")}</div>
      ${flash ? `<p class="cs-flash r-${flash.res}" role="status">${esc(flash.text)}</p>` : ""}
      <div class="cs-body">${tab === "sus" ? sus() : tab === "ev" ? ev() : notes()}</div>
      <div class="cs-cmp"><span>${sel.length ? `Seçilib: ${sel.length}/2` : "Müqayisə üçün iki kart seç"}</span><button class="btn sm" id="cmp" ${sel.length === 2 ? "" : "disabled"}>Müqayisə et</button></div>
      <button class="btn ghost close">Bağla</button>`;
    el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; flash = null; draw(); });
    el.querySelectorAll("[data-card]").forEach(b => b.onclick = () => { const id = b.dataset.card; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel.slice(-1), id]; draw(); });
    el.querySelector("#cmp").onclick = () => { flash = caseCompare(c, sel[0], sel[1]); sel = []; save(); draw(); };
    el.querySelectorAll("[data-ask]").forEach(b => b.onclick = () => step("ask", +b.dataset.ask));
    el.querySelectorAll("[data-step]").forEach(b => b.onclick = () => step(b.dataset.step));
    el.querySelectorAll("[data-acc]").forEach(b => b.onclick = () => accuse(+b.dataset.acc));
    el.querySelectorAll("[data-bribe]").forEach(b => b.onclick = () => { const r = caseBribe(c, b.dataset.bribe === "1"); save(); if (!caseState().active.includes(c)) return result("💵", r); flash = { res: "ok", text: r.text }; draw(); });
    el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
  };
  const step = (k, i) => { const r = caseDo(c, k, i); if (r.none) return toast(r.text); save(); flash = { res: "ok", text: r.text + (r.cards.length ? ` (+${r.cards.length} kart)` : "") }; if (k !== "ask") tab = "ev"; draw(); };
  const accuse = i => {
    const x = c.suspects[i], st = caseStrength(c, i), j = c.role === "jurnalist";
    el.innerHTML = `<div class="big" aria-hidden="true">⚖️</div><p class="q">${j ? "Materialı dərc edirsən" : "İttiham edirsən"}: ${esc(x.name)} (${esc(x.rel)})?</p>
      <p class="small" style="text-align:center">Sübut gücü: <b class="cs-str s-${strengthWord(st)}">${strengthWord(st)}</b>. ${j ? "Səhv adam üçün böhtan iddiası və təzminat gözləyir." : "Səhv ittiham günahsız bir insanı həbsxanaya göndərə bilər."}</p>
      <div class="choices"><button id="yes">${j ? "Bəli, dərc et" : "Bəli, işi məhkəməyə göndər"}</button><button id="no">Geri qayıt, hələ araşdıracağam</button></div>`;
    el.querySelector("#no").onclick = draw;
    el.querySelector("#yes").onclick = () => { const r = caseAccuse(c, i); save(); result(r.win ? "🏅" : "⚖️", r); };
    el.querySelector("#no").focus();
  };
  const result = (icon, r) => { el.innerHTML = `<div class="big" aria-hidden="true">${icon}</div><p class="q">${esc(r.text)}</p><div class="fx">${fxChips(r.changes || [])}</div><button class="btn close">Yaxşı</button>`; el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; el.querySelector(".close").focus(); };
  draw();
}

// ---------- the lab ----------
function labSheet() {
  const C = caseState(), L = C.lab, s = sheet("", "cs-sheet t-rare"), el = s.el;
  let pick_ = 0, d = { sample: "m", control: true, blind: false }, msg = null;
  const head = () => `<div class="cs-head"><span class="cs-ic" aria-hidden="true">🔬</span><div><h3>Laboratoriya</h3><small>nüfuz ${C.rep}/100 · nəşr ${L.pubs.length} · qrant fondu ${fmtMoney(L.fund)}${L.grant ? ` · hesabat ${leftWord(L.grant.until)}` : ""}</small></div></div>${msg ? `<p class="cs-flash r-${msg.res || "ok"}" role="status">${esc(msg.text)}</p>` : ""}`;
  const design = () => { const S = labSci().samples;
    return `<p class="sec-h">Eksperimentin dizaynı</p><div class="lab-opts">${S.map(x => `<button class="lab-o${d.sample === x.id ? " on" : ""}" data-s="${x.id}" aria-pressed="${d.sample === x.id}"><b>${x.t}</b><small>n = ${x.n} · ${x.q * 3} ay · ${x.cost ? fmtMoney(x.cost) : "pulsuz"}</small></button>`).join("")}</div>
      <label class="lab-t"><input type="checkbox" id="ctl" ${d.control ? "checked" : ""}> <span><b>Nəzarət qrupu</b><small>Olmasa, “hər şey onsuz da yaxşılaşırdı” effekti nəticəyə qarışır və xəta böyüyür.</small></span></label>
      <label class="lab-t"><input type="checkbox" id="bld" ${d.blind ? "checked" : ""}> <span><b>Kor üsul (+500 ₼)</b><small>Ölçən adam qrupu bilmir: gözləntinin nəticəni “itələməsi” aradan qalxır.</small></span></label>
      <p class="small muted">Cəmi: <b>${fmtMoney(labCost(d))}</b>${L.fund ? ` (qrantdan ${fmtMoney(Math.min(L.fund, labCost(d)))})` : ""}. Jurnalın səviyyəsi dizaynın keyfiyyətindən asılıdır.</p>
      <button class="btn" id="go" style="width:100%" ${P.acts <= 0 ? "disabled" : ""}>Eksperimentə başla · 1 fəaliyyət</button>`; };
  const draw = () => {
    const p = L.proj, st = p ? p.stage : null; let body = "";
    if (!labRole()) body = `<p class="muted">Elmi iş üçün alim və ya həkim kimi işləməlisən. Layihən dondurulub.</p>`;
    else if (!p) { const O = labOffers();
      body = `<p class="sec-h">Hipotez seç</p>${O.map((o, i) => `<button class="lab-h${pick_ === i ? " on" : ""}" data-h="${i}" aria-pressed="${pick_ === i}"><small>${esc(o.h.field)}</small><b>${esc(o.h.t)}</b><em class="hint h-${o.hint}">Ədəbiyyatda əsası: ${o.hint}</em></button>`).join("")}<p class="small muted">Zəif əsaslı ideya çox vaxt boşa çıxır — amma doğru çıxsa, illər sonra böyük kəşf sayılır.</p>${design()}`; }
    else if (st === "design") body = `<p class="cs-scene">${esc(p.t)}</p><p class="small muted">Təkrar eksperiment: hipotez eynidir, dizaynı yenidən qur.</p>${design()}`;
    else if (st === "run") body = `<p class="cs-scene">${esc(p.t)}</p><div class="lab-run"><b>Nəticələrə ${leftWord(p.until)}</b><i><b style="width:${clamp(Math.round(100 * (P.day - (p.runStart ?? P.day)) / Math.max(1, p.until - (p.runStart ?? P.day))), 4, 100)}%"></b></i><small>Ölçmə dəqiqliyi: ${"●".repeat(p.work)}${"○".repeat(3 - p.work)}</small></div>
      ${p.work < 3 ? `<button class="btn ghost" id="work" style="width:100%" ${P.acts <= 0 ? "disabled" : ""}>Laboratoriyada çalış · 1 fəaliyyət</button>` : ""}`;
    else if (st === "results") { const r = p.res;
      body = `<p class="cs-scene">${esc(p.t)}</p><table class="stats lab-tab"><tr><th>Qrup</th><th>Orta (${esc(p.unit)})</th><th>Xəta (±)</th></tr><tr><td>Nəzarət</td><td>${dec(r.mC)}</td><td>${dec(r.eC)}</td></tr><tr><td>Təcrübə</td><td>${dec(r.mT)}</td><td>${dec(r.eT)}</td></tr></table>
        <p class="small cs-how">Qayda: fərqi (təcrübə − nəzarət) iki xətanın cəmi ilə müqayisə et. Fərq cəmdən <b>böyükdürsə</b> — effekt var; cəmin <b>yarısından kiçikdirsə</b> — effekt yoxdur; arada qalırsa — qeyri-müəyyən.</p>
        <div class="choices"><button data-v="real">Effekt var: məqalə yaz</button><button data-v="none">Effekt yoxdur</button><button data-v="unclear">Qeyri-müəyyəndir</button></div>`; }
    else if (st === "null" || st === "unclear") body = `<p class="cs-scene">${esc(p.t)}</p><p>${st === "null" ? "Hipotez təsdiqlənmədi." : "Nəticə qeyri-müəyyən qaldı."}${L.grant ? ` Qrant hesabatına ${leftWord(L.grant.until)} qalıb.` : ""}</p>
      <div class="choices">${st === "unclear" ? '<button data-n="rep">Təkrarla: daha yaxşı dizaynla</button>' : ""}<button data-n="pub">Mənfi nəticəni dürüstcə dərc et</button><button data-n="drop">Hipotezi bir kənara qoy</button><button data-n="fraud" class="cs-dark">“Kənar” ölçmələri at, cədvəli gözəlləşdir</button></div>`;
    const pubs = L.pubs.length ? `<p class="sec-h">Nəşrlərim</p>${L.pubs.slice().reverse().slice(0, 6).map(x => `<p class="small">📄 <b>${x.age} yaş:</b> ${esc(x.t)} <span class="muted">— ${esc(labSci().journals[x.tier])}${x.retracted ? ", geri çağırılıb" : x.recognised ? ", dünyada tanındı" : ""}</span></p>`).join("")}` : "";
    el.innerHTML = head() + body + pubs + '<button class="btn ghost close">Bağla</button>';
    el.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { pick_ = +b.dataset.h; draw(); });
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { d.sample = b.dataset.s; draw(); });
    const ctl = el.querySelector("#ctl"), bld = el.querySelector("#bld");
    if (ctl) ctl.onchange = () => { d.control = ctl.checked; draw(); };
    if (bld) bld.onchange = () => { d.blind = bld.checked; draw(); };
    const go = el.querySelector("#go"); if (go) go.onclick = () => { const r = labStart(pick_, d); save(); msg = { res: r.none ? "lie" : "ok", text: r.text }; draw(); };
    const w = el.querySelector("#work"); if (w) w.onclick = () => { const r = labWork(); save(); msg = { res: "ok", text: r.text }; draw(); };
    el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { const r = labInterpret(b.dataset.v); save(); msg = { res: r.wrong ? "lie" : r.win ? "contra" : "ok", text: r.text }; draw(); });
    el.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { const k = b.dataset.n; const r = k === "rep" ? labRepeat() : k === "fraud" ? labPublish(true) : labNull(k === "pub"); save(); msg = { res: k === "fraud" ? "lie" : "ok", text: r.text }; draw(); });
    el.querySelector(".close").onclick = () => { s.close(); renderGame(); };
  };
  draw();
}

// ---------- consequences that arrive later (shown once, some with a choice) ----------
function caseInbox() {
  if (!P || !P.cases || !P.cases.inbox || !P.cases.inbox.length || document.querySelector(".modal")) return false;
  const m = P.cases.inbox[0];
  const s = sheet(`<div class="ribbon"><span>Araşdırmalar</span></div><div class="big" aria-hidden="true">${m.icon}</div><div class="age-tag">${Cal.fmtMonth(P.day)} · ${P.age} yaş</div><h3 style="text-align:center">${esc(m.title)}</h3><p class="q">${esc(m.text)}</p>
    <div class="choices">${(m.choices || [{ k: "", t: "Yaxşı" }]).map(c => `<button data-k="${c.k}">${esc(c.t)}</button>`).join("")}</div>`, "t-dramatic");
  s.el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
    const r = caseInboxChoose(m.id, b.dataset.k); save();
    if (r && r.text) { s.el.innerHTML = `<div class="big" aria-hidden="true">${m.icon}</div><p class="q">${esc(r.text)}</p><button class="btn close">Yaxşı</button>`; s.el.querySelector(".close").onclick = () => { s.close(); renderGame(); }; }
    else { s.close(); renderGame(); }
  });
  return true;
}

// ---------- archive and the life book ----------
function caseBookInner(B, inBook) {
  return `${B.cases.length ? `${inBook ? "" : "<h4>Həll etdiyim işlər</h4>"}${B.cases.map(x => `<p${x.bad ? ' class="cs-bad"' : ""}><b>${x.age} yaş.</b> ${x.icon} ${esc(x.title)} — ${esc(x.t)}</p>`).join("")}` : ""}
    ${B.pubs.length ? `<h4>Elmi işlərim</h4>${B.pubs.map(x => `<p><b>${x.age} yaş.</b> ${esc(x.t)}${x.note ? ` <span style="color:var(--muted)">(${esc(x.note)})</span>` : ""}</p>`).join("")}` : ""}
    ${B.awards.length ? `<h4>Mükafatlar</h4>${B.awards.map(a => `<p>🏅 <b>${a.age} yaş.</b> ${esc(a.t)}</p>`).join("")}` : ""}
    <p class="small" style="color:var(--muted)">Peşə nüfuzu: ${B.rep}/100 · həll olunmuş işlər: ${B.solved}${B.secret ? " · heç kimə danışmadığın bir sirr də bu səhifələrdədir" : ""}</p>`;
}
function caseArchive() {
  const B = caseBook(); if (!B) return toast("Arxiv hələ boşdur.");
  const s = sheet(`<div class="book"><section class="bk-an"><h3>Arxiv</h3>${caseBookInner(B)}</section><button class="btn close" style="width:100%">Bağla</button></div>`);
  s.el.querySelector(".close").onclick = s.close;
}
function caseBookHtml() { const B = P && P.cases ? caseBook() : null; return B ? `<section class="bk-an"><h3>Həll etdiyim işlər</h3>${caseBookInner(B, true)}</section>` : ""; }
