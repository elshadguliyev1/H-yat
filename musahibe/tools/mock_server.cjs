#!/usr/bin/env node
// Saxta API — yalnız yerli sınaq üçün (dizayn, regressiya). Real serverə qoşulmur, real məlumat yoxdur.
// İşə salma:  node musahibe/tools/mock_server.cjs 8795
// Sayt:       http://localhost:8793/index.html?api=http://localhost:8795/
// Girişlər:   admin / test  (admin, Banu bölməsi açıq) · filial / test (restoran hesabı)
"use strict";
const http = require("http");
const PORT = +process.argv[2] || 8795;
const RESTS = ["Ağ Şəhər", "Əhmədli", "Fəvvarələr Meydanı", "Gənclik Mall", "28 May", "Crescent Mall"];
const USERS = [{ username: "admin", role: "admin", rest: "", banu: true, pw: "test" }, { username: "filial", role: "rest", rest: "Gənclik Mall", banu: false, pw: "test" }];
const pub = u => ({ username: u.username, role: u.role, rest: u.rest, banu: !!u.banu });
const NAMES = ["Test Namizəd", "Nümunə İşçi", "Sınaq Adam", "Demo Şəxs", "Misal Qız", "Örnək Oğlan", "Fərz Edək", "Xəyali Biri", "Uydurma Ad", "Saxta Soyad", "Qondarma İsim", "Model Namizəd"];
const iso = d => d.toISOString().slice(0, 10), day = n => iso(new Date(Date.now() + n * 864e5));
let seq = 0; const id = () => "r" + (++seq).toString(36) + Math.random().toString(36).slice(2, 7);
const records = [], emps = [];
const STAGES = ["invited", "invited", "invited", "hired", "hired", "hired", "hired", "noshow", "failed", "invited", "hired", "invited"];
for (let i = 0; i < 36; i++) {
  const stage = STAGES[i % STAGES.length], d = (i % 9) - 3, rest = RESTS[i % RESTS.length], now = Date.now() - i * 36e5;
  const r = { id: id(), stage, name: NAMES[i % NAMES.length] + " " + (i + 1), phone: "+99450000" + String(1000 + i).slice(-4), dob: `200${i % 6}-0${1 + i % 8}-1${i % 9}`, shift: ["full", "part", "night"][i % 3],
    slots: [], partNote: "", partText: "", rest, inviteDate: day(d), inviteTime: ["10:00", "12:30", "15:00", "17:30"][i % 4], idate: stage === "invited" ? "" : day(d - 1),
    medDate: stage === "hired" && i % 2 ? day(d - 2) : "", docsDate: stage === "hired" && i % 4 === 1 ? day(d - 1) : "", note: i % 5 ? "" : "Saxta qeyd", created: now, updated: now, by: "admin",
    hiredAt: stage === "hired" ? now : 0, src: "", ivPos: "", ivName: "", fin: "", idExp: "" };
  records.push(r);
}
for (let i = 0; i < 18; i++) {
  const c = new Date(); c.setMonth(c.getMonth() - (i % 5)); c.setDate(1 + (i * 3) % 27); const contract = iso(c);
  const due = new Date(c); due.setMonth(due.getMonth() + 2);
  emps.push({ id: "e" + i, rest: RESTS[i % 3], name: "Sınaq İşçi " + (i + 1), phone: "", lead: i % 7 === 0 ? "1" : "", medLast: contract, contract, refund: i % 3 === 0 ? "paid" : "pending",
    refundDue: iso(due), refundPaidAt: i % 3 === 0 ? day(-2) : "", attStart: contract, attLast: "", note: "", status: "", recId: "", src: i % 4 ? "import" : "auto", created: 1, updated: 1, by: "admin" });
}
const sessions = {}; let watch = ["Ağ Şəhər", "Əhmədli", "Fəvvarələr Meydanı"];
function route(q) {
  const a = q.action;
  if (a === "ping") return {};
  if (a === "loginUsers") return { users: USERS.map(pub) };
  if (a === "login") { const u = USERS.find(x => x.username === String(q.username || "").toLowerCase() && x.pw === q.password); if (!u) throw new Error("İstifadəçi adı və ya şifrə yanlışdır");
    const t = "t" + Math.random().toString(36).slice(2); sessions[t] = u.username; return { token: t, user: pub(u), rests: RESTS }; }
  const me = USERS.find(u => u.username === sessions[q.token]); if (!me) { const e = new Error("Sessiya bitib"); e.auth = true; throw e; }
  const sees = r => me.role === "admin" || r.rest === me.rest;
  switch (a) {
    case "list": return { records: records.filter(sees), user: pub(me), rests: RESTS };
    case "save": { const r = Object.assign({}, q.record); if (!r.id) { r.id = id(); r.created = Date.now(); records.unshift(r); } else { const i = records.findIndex(x => x.id === r.id); if (i >= 0) records[i] = Object.assign(records[i], r); else { r.created = r.created || Date.now(); records.unshift(r); } }
      r.updated = Date.now(); return { record: records.find(x => x.id === r.id) }; }
    case "delete": { const i = records.findIndex(x => x.id === q.id); if (i >= 0) records.splice(i, 1); return {}; }
    case "bulk": return { added: (q.records || []).length };
    case "users": case "userSave": case "userDelete": return { users: USERS.map(pub) };
    case "impersonate": { const u = USERS.find(x => x.username === q.username); const t = "t" + Math.random().toString(36).slice(2); sessions[t] = u.username; return { token: t, user: pub(u), rests: RESTS }; }
    case "empList": return { emps, watch };
    case "empSave": { const e = Object.assign({}, q.emp); if (!e.id) { e.id = "e" + Date.now(); e.created = Date.now(); emps.push(e); } else { const i = emps.findIndex(x => x.id === e.id); emps[i] = Object.assign(emps[i], e); } e.updated = Date.now(); return { emp: emps.find(x => x.id === e.id) }; }
    case "empDelete": { const i = emps.findIndex(x => x.id === q.id); if (i >= 0) emps.splice(i, 1); return {}; }
    case "empImport": { (q.emps || []).forEach((o, i) => emps.push(Object.assign({ id: "i" + Date.now() + i, rest: q.rest, status: "", src: "import", created: 1, updated: 1 }, o))); return { added: (q.emps || []).length, updated: 0, emps }; }
    case "watchSave": watch = q.watch || []; return { watch };
    case "changePassword": case "logout": return {};
  }
  throw new Error("Naməlum əməliyyat");
}
http.createServer((req, res) => {
  const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json" };
  if (req.method === "OPTIONS") { res.writeHead(204, H); return res.end(); }
  let b = ""; req.on("data", c => b += c); req.on("end", () => {
    let out; try { const q = JSON.parse(b || "{}"); out = Object.assign({ ok: true }, route(q)); } catch (e) { out = { ok: false, error: e.message, auth: !!e.auth }; }
    setTimeout(() => { res.writeHead(200, H); res.end(JSON.stringify(out)); }, 120);
  });
}).listen(PORT, () => console.log("saxta API: http://localhost:" + PORT + "/"));
