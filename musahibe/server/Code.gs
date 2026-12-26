/**
 * Popeyes — Müsahibə qeydiyyatı: SERVER hissəsi (Google Apps Script)
 *
 * QURULUM (bir dəfə):
 *  1) Aşağıda ADMIN_SIFRE-ni öz şifrənizlə əvəz edin (ən azı 6 simvol).
 *  2) Yuxarıda funksiya siyahısından "qurulum" seçin və ▶ Çalıştır / Run basın.
 *  3) Dağıt / Deploy → Yeni dağıtım / New deployment → Veb uygulaması / Web app
 *     Yürüt / Execute as: Ben / Me      Erişim / Who has access: Herkes / Anyone
 *  4) Verilən "…/exec" linkini proqramın sahibinə göndərin.
 *
 * Məlumatlar sizin Google Drive-ınızda "Popeyes Müsahibə — məlumat bazası" cədvəlində saxlanılır.
 */
const ADMIN_ISTIFADECI = "admin";
const ADMIN_SIFRE = "BURAYA-SIFRE-YAZIN";
const RESTORANLAR = ["Ağ Şəhər", "Əhmədli", "Fəvvarələr Meydanı", "Gənclik Mall", "28 May", "Crescent Mall"];
const SESSIYA_GUN = 30;

const R_SHEET = "Namizədlər", U_SHEET = "İstifadəçilər";
const R_COLS = ["id", "stage", "name", "phone", "dob", "shift", "slots", "partNote", "partText", "rest", "inviteDate", "inviteTime", "idate", "medDate", "docsDate", "note", "created", "updated", "by", "hiredAt", "src", "ivPos", "ivName", "fin", "idExp"];
const U_COLS = ["username", "salt", "hash", "role", "rest", "created", "watch", "banu"];
// İşçilər (Tibbi müayinə bölməsi — Admin və "Banu" statuslu hesablar)
const E_SHEET = "İşçilər";
const E_COLS = ["id", "rest", "name", "phone", "lead", "medLast", "contract", "refund", "refundDue", "refundPaidAt", "attStart", "attLast", "note", "status", "recId", "src", "created", "updated", "by"];
const STAGES = ["invited", "noshow", "failed", "hired"];

// ───────────── Qurulum ─────────────
function qurulum() {
  if (ADMIN_SIFRE === "BURAYA-SIFRE-YAZIN" || String(ADMIN_SIFRE).length < 6) throw new Error("Əvvəlcə kodun yuxarısında ADMIN_SIFRE-ni dəyişin (ən azı 6 simvol).");
  const props = PropertiesService.getScriptProperties();
  let ss, id = props.getProperty("SS_ID");
  if (id) ss = SpreadsheetApp.openById(id);
  else { ss = SpreadsheetApp.create("Popeyes Müsahibə — məlumat bazası"); ss.getSheets()[0].setName(R_SHEET); props.setProperty("SS_ID", ss.getId()); }
  sheet_(ss, R_SHEET, R_COLS); sheet_(ss, U_SHEET, U_COLS);
  const name = String(ADMIN_ISTIFADECI).trim().toLowerCase();
  if (!users_().some(u => u.username === name)) saveUser_({ username: name, password: ADMIN_SIFRE, role: "admin", rest: "" });
  Logger.log("✅ Hazırdır. Məlumat cədvəli: " + ss.getUrl());
  Logger.log("İndi: Dağıt → Yeni dağıtım → Veb uygulaması (Erişim: Herkes) və /exec linkini göndərin.");
}

// ───────────── HTTP ─────────────
function doGet() { return json_({ ok: true, app: "musahibe" }); }
function doPost(e) {
  let out;
  try { const q = JSON.parse((e && e.postData && e.postData.contents) || "{}"); out = Object.assign({ ok: true }, route_(q)); }
  catch (err) { out = { ok: false, error: String((err && err.message) || err), auth: !!(err && err.auth) }; }
  return json_(out);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function route_(q) {
  const a = q.action;
  if (a === "ping") return {};
  if (a === "login") return login_(q);
  // Giriş ekranındakı siyahı üçün: yalnız istifadəçi adı, rol və restoran (şifrə və heşlər qaytarılmır)
  if (a === "loginUsers") return { users: users_().map(pub_).sort((x, y) => (x.role === "admin" ? 0 : 1) - (y.role === "admin" ? 0 : 1) || String(x.rest).localeCompare(String(y.rest)) || x.username.localeCompare(y.username)) };
  const me = auth_(q.token);
  const admin = me.role === "admin", all = admin;
  const need = () => { if (!admin) throw new Error("Bu əməliyyat yalnız admin üçündür"); };
  const needM = () => { if (!canMed_(me)) throw new Error("Bu bölmə yalnız Admin və Banu statuslu hesablar üçündür"); };
  switch (a) {
    case "list": {
      let rs = rows_(R_SHEET, R_COLS).map(recOut_);
      if (!all) rs = rs.filter(r => sees_(me, r));
      return { records: rs, user: pub_(me), rests: RESTORANLAR };
    }
    case "save": return { record: lock_(() => saveRec_(q.record, me)) };
    case "delete": lock_(() => delRec_(String(q.id), me)); return {};
    case "bulk": need(); return { added: lock_(() => bulk_(q.records, me)) };
    case "users": need(); return { users: users_().map(pub_) };
    case "userSave": need(); lock_(() => saveUser_(q.user || {})); return { users: users_().map(pub_) };
    case "userDelete": {
      need(); const u = String(q.username || "").toLowerCase();
      if (u === me.username) throw new Error("Öz hesabınızı silə bilməzsiniz");
      lock_(() => delRow_(U_SHEET, U_COLS, "username", u)); return { users: users_().map(pub_) };
    }
    case "impersonate": {
      // Admin şifrəsiz başqa hesaba keçir (12 saatlıq ayrıca sessiya)
      need(); const u = users_().find(x => x.username === String(q.username || "").toLowerCase());
      if (!u) throw new Error("İstifadəçi tapılmadı");
      return { token: session_(u.username, 12 * 36e5), user: pub_(u), rests: RESTORANLAR };
    }
    case "empList": needM(); return lock_(() => { syncEmps_(); return { emps: emps_(), watch: watch_(me) }; });
    case "empSave": needM(); return { emp: lock_(() => saveEmp_(q.emp || {}, me)) };
    case "empDelete": needM(); lock_(() => delEmp_(String(q.id || ""), me)); return {};
    case "empImport": needM(); return lock_(() => importEmps_(q.rest, q.emps, me));
    case "watchSave": {
      needM(); const w = (Array.isArray(q.watch) ? q.watch : []).filter(r => RESTORANLAR.indexOf(r) >= 0);
      lock_(() => { const u = users_().find(x => x.username === me.username); u.watch = JSON.stringify(w); writeRow_(sheet_(ss_(), U_SHEET, U_COLS), u._row, U_COLS, u); });
      return { watch: w };
    }
    case "changePassword": lock_(() => changePw_(me, q.oldPassword, q.newPassword)); return {};
    case "logout": PropertiesService.getScriptProperties().deleteProperty("S_" + q.token); return {};
  }
  throw new Error("Naməlum əməliyyat");
}

// ───────────── Giriş / sessiya ─────────────
function login_(q) {
  const name = String(q.username || "").trim().toLowerCase();
  const u = users_().find(x => x.username === name);
  if (!u || hash_(String(q.password || ""), u.salt) !== u.hash) { Utilities.sleep(700); throw new Error("İstifadəçi adı və ya şifrə yanlışdır"); }
  return { token: session_(u.username, SESSIYA_GUN * 864e5), user: pub_(u), rests: RESTORANLAR };
}
function session_(username, ms) {
  const props = PropertiesService.getScriptProperties(), now = Date.now();
  const all = props.getProperties();
  Object.keys(all).forEach(k => { if (k.indexOf("S_") === 0) { try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); } } });
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  props.setProperty("S_" + token, JSON.stringify({ u: username, exp: now + ms }));
  return token;
}
function auth_(token) {
  const bad = () => { const e = new Error("Sessiyanın vaxtı bitib, yenidən daxil olun"); e.auth = true; return e; };
  if (!token) throw bad();
  const props = PropertiesService.getScriptProperties(), raw = props.getProperty("S_" + token);
  if (!raw) throw bad();
  const s = JSON.parse(raw);
  if (s.exp < Date.now()) { props.deleteProperty("S_" + token); throw bad(); }
  const u = users_().find(x => x.username === s.u);
  if (!u) throw bad();
  return u;
}
function hash_(pw, salt) {
  let h = salt + "|" + pw;
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8));
  return h;
}
function pub_(u) { return { username: u.username, role: u.role, rest: u.rest || "", banu: u.banu === "1" }; }

// ───────────── İstifadəçilər ─────────────
function users_() { return rows_(U_SHEET, U_COLS).map(u => Object.assign(u, { username: String(u.username).toLowerCase() })); }
function saveUser_(o) {
  const username = String(o.username || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error("İstifadəçi adı 3–30 simvol olmalıdır: latın hərfləri, rəqəm, nöqtə, tire");
  const role = o.role === "admin" ? "admin" : "restaurant";
  if (role === "restaurant" && RESTORANLAR.indexOf(o.rest) < 0) throw new Error("Restoranı seçin");
  const all = users_(), ex = all.find(u => u.username === username);
  const pw = o.password ? String(o.password) : "";
  if (!ex && pw.length < 6) throw new Error("Şifrə ən azı 6 simvol olmalıdır");
  if (pw && pw.length < 6) throw new Error("Şifrə ən azı 6 simvol olmalıdır");
  if (ex && ex.role === "admin" && role !== "admin" && all.filter(u => u.role === "admin").length < 2) throw new Error("Sonuncu admin hesabını restorana çevirmək olmaz");
  const obj = ex ? Object.assign({}, ex) : { username: username, created: Date.now() };
  obj.role = role; obj.rest = role === "restaurant" ? o.rest : "";
  if (o.banu !== undefined) obj.banu = o.banu ? "1" : "";
  if (pw) { obj.salt = Utilities.getUuid(); obj.hash = hash_(pw, obj.salt); }
  writeRow_(sheet_(ss_(), U_SHEET, U_COLS), ex ? ex._row : 0, U_COLS, obj);
}
function changePw_(me, oldPw, newPw) {
  if (hash_(String(oldPw || ""), me.salt) !== me.hash) throw new Error("Köhnə şifrə yanlışdır");
  if (String(newPw || "").length < 6) throw new Error("Yeni şifrə ən azı 6 simvol olmalıdır");
  const obj = Object.assign({}, me); obj.salt = Utilities.getUuid(); obj.hash = hash_(String(newPw), obj.salt);
  writeRow_(sheet_(ss_(), U_SHEET, U_COLS), me._row, U_COLS, obj);
}

// ───────────── Namizədlər ─────────────
function checkRec_(r) {
  if (!r || typeof r !== "object") throw new Error("Məlumat boşdur");
  if (!r.id || String(r.id).length > 40) throw new Error("Yanlış qeyd");
  if (!r.name || String(r.name).trim().length < 2) throw new Error("Ad Soyad boşdur");
  if (RESTORANLAR.indexOf(r.rest) < 0) throw new Error("Restoran yanlışdır: " + r.rest);
  if (STAGES.indexOf(r.stage) < 0) throw new Error("Status yanlışdır");
}
// rest = işçinin götürüldüyü restoran, src = müsahibəni aparan restoran.
// Restoran istifadəçisi istənilən restoran üçün müsahibə edə bilər; öz restoranına aid
// və ya özünün apardığı qeydləri görür və dəyişir.
function sees_(me, r) { return me.role === "admin" || r.rest === me.rest || r.src === me.rest; }
const canMed_ = me => me.role === "admin" || me.banu === "1";
function saveRec_(rec, me) {
  checkRec_(rec);
  const sh = sheet_(ss_(), R_SHEET, R_COLS);
  const ex = rows_(R_SHEET, R_COLS).find(r => r.id === String(rec.id));
  if (ex && !sees_(me, ex)) throw new Error("Bu qeyd sizin restorana aid deyil");
  const src = ex ? (ex.src || "") : (me.role === "admin" ? "" : me.rest);
  const o = Object.assign({}, rec, { id: String(rec.id), src: src, updated: Date.now(), by: me.username, created: ex ? ex.created : (rec.created || Date.now()) });
  writeRow_(sh, ex ? ex._row : 0, R_COLS, o);
  return recOut_(o);
}
function delRec_(id, me) {
  const r = rows_(R_SHEET, R_COLS).find(o => String(o.id) === id);
  if (!r) throw new Error("Qeyd tapılmadı");
  if (!sees_(me, r)) throw new Error("Bu qeyd sizin restorana aid deyil");
  sheet_(ss_(), R_SHEET, R_COLS).deleteRow(r._row);
}
function bulk_(list, me) {
  if (!Array.isArray(list)) return 0;
  const sh = sheet_(ss_(), R_SHEET, R_COLS);
  const ids = {}; rows_(R_SHEET, R_COLS).forEach(r => ids[r.id] = 1);
  const out = [];
  list.forEach(r => { try { checkRec_(r); if (ids[r.id]) return; ids[r.id] = 1; out.push(vals_(R_COLS, Object.assign({}, r, { updated: Date.now(), by: me.username, created: r.created || Date.now() }))); } catch (e) { } });
  if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, R_COLS.length).setValues(out);
  return out.length;
}
function recOut_(r) {
  const o = {}; R_COLS.forEach(k => o[k] = r[k] === undefined ? "" : r[k]);
  if (typeof o.slots === "string") { try { o.slots = o.slots ? JSON.parse(o.slots) : []; } catch (e) { o.slots = []; } }
  ["created", "updated", "hiredAt"].forEach(k => o[k] = Number(o[k]) || 0);
  return o;
}

// ───────────── İşçilər: tibbi müayinə, 50% geri ödəniş, attestasiya ─────────────
const ISO_ = /^\d{4}-\d{2}-\d{2}$/;
function addM_(iso, n) {
  if (!ISO_.test(String(iso || ""))) return "";
  const [y, m, d] = String(iso).split("-").map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return t.getUTCFullYear() + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
}
const nameKey_ = (rest, name) => String(rest) + "|" + String(name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
function empOut_(e) { const o = {}; E_COLS.forEach(k => o[k] = e[k] === undefined ? "" : e[k]); ["created", "updated"].forEach(k => o[k] = Number(o[k]) || 0); return o; }
function emps_() { return rows_(E_SHEET, E_COLS).filter(e => e.status !== "deleted").map(empOut_); }
function watch_(me) { try { const w = JSON.parse(me.watch || "[]"); return Array.isArray(w) ? w : []; } catch (e) { return []; } }
// Müsahibədən keçib, tibbə göndərilmiş və sənədlərini təhvil vermiş namizədləri avtomatik işçi siyahısına əlavə et
function syncEmps_() {
  const all = rows_(E_SHEET, E_COLS), linked = {}, byName = {};
  all.forEach(e => { if (e.recId) linked[e.recId] = 1; byName[nameKey_(e.rest, e.name)] = e; });
  const recs = rows_(R_SHEET, R_COLS).filter(r => r.stage === "hired" && r.medDate && r.docsDate && !linked[r.id]);
  if (!recs.length) return;
  const sh = sheet_(ss_(), E_SHEET, E_COLS), out = [], now = Date.now();
  recs.forEach(r => {
    const ex = byName[nameKey_(r.rest, r.name)];
    if (ex && !ex.recId) { ex.recId = r.id; if (!ex.phone) ex.phone = r.phone; writeRow_(sh, ex._row, E_COLS, ex); return; }
    out.push(vals_(E_COLS, { id: "e" + r.id, recId: r.id, rest: r.rest, name: r.name, phone: r.phone, lead: "", medLast: r.medDate, contract: r.docsDate,
      refund: "pending", refundDue: addM_(r.medDate, 2), attStart: r.docsDate, src: "auto", created: now, updated: now, by: "avtomatik" }));
  });
  if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, E_COLS.length).setValues(out);
}
function cleanEmp_(o) {
  const e = {};
  e.name = String(o.name || "").trim().replace(/\s+/g, " ");
  if (e.name.length < 2) throw new Error("Ad Soyad boşdur");
  e.rest = String(o.rest || ""); if (RESTORANLAR.indexOf(e.rest) < 0) throw new Error("Restoran yanlışdır: " + e.rest);
  ["medLast", "contract", "refundDue", "refundPaidAt", "attStart", "attLast"].forEach(k => { const v = String(o[k] || ""); e[k] = ISO_.test(v) ? v : ""; });
  e.refund = ["pending", "paid", "none"].indexOf(o.refund) >= 0 ? o.refund : "";
  e.lead = o.lead ? "1" : "";
  e.status = o.status === "left" ? "left" : "";
  e.phone = String(o.phone || "").slice(0, 30); e.note = String(o.note || "").slice(0, 500);
  return e;
}
function saveEmp_(o, me) {
  const e = cleanEmp_(o), sh = sheet_(ss_(), E_SHEET, E_COLS);
  const ex = o.id ? rows_(E_SHEET, E_COLS).find(x => x.id === String(o.id)) : null;
  const obj = Object.assign({}, ex || { id: String(o.id || "e" + Utilities.getUuid().replace(/-/g, "").slice(0, 12)), created: Date.now(), src: "manual" }, e, { updated: Date.now(), by: me.username });
  if (ex) { obj.recId = ex.recId; obj.src = ex.src; }
  writeRow_(sh, ex ? ex._row : 0, E_COLS, obj);
  return empOut_(obj);
}
function delEmp_(id, me) {
  const ex = rows_(E_SHEET, E_COLS).find(x => x.id === id);
  if (!ex) throw new Error("İşçi tapılmadı");
  // Avtomatik əlavə olunan işçi yenidən yaranmasın deyə sətir silinmir, "deleted" kimi işarələnir
  const sh = sheet_(ss_(), E_SHEET, E_COLS);
  if (ex.recId) { ex.status = "deleted"; ex.updated = Date.now(); ex.by = me.username; writeRow_(sh, ex._row, E_COLS, ex); }
  else sh.deleteRow(ex._row);
}
function importEmps_(rest, list, me) {
  if (RESTORANLAR.indexOf(rest) < 0) throw new Error("Restoranı seçin");
  if (!Array.isArray(list) || !list.length) throw new Error("Siyahı boşdur");
  const sh = sheet_(ss_(), E_SHEET, E_COLS), all = rows_(E_SHEET, E_COLS), byName = {}, now = Date.now(), out = [];
  all.forEach(e => { if (e.status !== "deleted") byName[nameKey_(e.rest, e.name)] = e; });
  let added = 0, updated = 0;
  list.slice(0, 2000).forEach(o => {
    let e; try { e = cleanEmp_(Object.assign({}, o, { rest: rest })); } catch (err) { return; }
    const ex = byName[nameKey_(rest, e.name)];
    if (ex) { const obj = Object.assign({}, ex, e, { updated: now, by: me.username }); if (!o.phone) obj.phone = ex.phone; writeRow_(sh, ex._row, E_COLS, obj); updated++; }
    else { const obj = Object.assign({ id: "e" + Utilities.getUuid().replace(/-/g, "").slice(0, 12), src: "import", created: now }, e, { updated: now, by: me.username });
      byName[nameKey_(rest, e.name)] = obj; out.push(vals_(E_COLS, obj)); added++; }
  });
  if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, E_COLS.length).setValues(out);
  return { added: added, updated: updated, emps: emps_() };
}

// ───────────── Cədvəl köməkçiləri ─────────────
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty("SS_ID");
  if (!id) throw new Error("Server qurulmayıb: əvvəlcə qurulum funksiyasını işə salın.");
  return SpreadsheetApp.openById(id);
}
function sheet_(ss, name, cols) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) { sh.appendRow(cols); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cols.length).setFontWeight("bold"); }
  else if (sh.getLastColumn() < cols.length) sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
  return sh;
}
function norm_(v) { return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd") : v; }
function rows_(name, cols) {
  const sh = sheet_(ss_(), name, cols), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, cols.length).getValues().map((r, i) => { const o = { _row: i + 2 }; cols.forEach((k, j) => o[k] = norm_(r[j])); return o; })
    .filter(o => o[cols[0]] !== "");
}
// Mətnləri "'" ilə yazırıq ki, Google Cədvəl "28 May", "16:00", "050…" kimi dəyərləri tarixə/rəqəmə çevirməsin.
function vals_(cols, obj) {
  return cols.map(k => { let v = obj[k]; if (v === undefined || v === null) v = ""; if (typeof v === "object") v = JSON.stringify(v); if (typeof v === "string" && v !== "") v = "'" + v; return v; });
}
function writeRow_(sh, row, cols, obj) {
  const v = vals_(cols, obj);
  if (row) sh.getRange(row, 1, 1, cols.length).setValues([v]); else sh.appendRow(v);
}
function delRow_(name, cols, key, val) {
  const r = rows_(name, cols).find(o => String(o[key]) === val);
  if (!r) throw new Error("Qeyd tapılmadı");
  sheet_(ss_(), name, cols).deleteRow(r._row);
}
function lock_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }
