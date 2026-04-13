/**
 * Web App API for the frontend in this repo.
 *
 * Deploy: Apps Script -> Deploy -> New deployment -> Web app
 * - Execute as: Me
 * - Who has access: Anyone
 *
 * Then copy the /exec URL into js/config.js -> APPS_SCRIPT_WEB_APP_URL
 */

// IMPORTANT: This must be the Google SHEET id (docs.google.com/spreadsheets/d/<ID>/...)
// NOT the Apps Script deployment id (AKfy...).
const SPREADSHEET_ID = "1eyGDwZYCGKf0cOizQmCWJUGMgO7LKochrynxIVk_xFU";

// Sheet names (auto-created if missing).
// Your spreadsheet may have the login table under different tab names.
// We'll try these in order and only create a new one if none exist.
const SHEET_LOGIN_USERS_CANDIDATES = ["Users", "loginUsers"];
const SHEET_SNAPSHOTS = "snapshots";
const SHEET_DU_LIEU = "Du_lieu";
const SHEET_BCTT = "bctt";
const SHEET_KLTN = "kltn";

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || "").trim();
  try {
    if (action === "debugSheets") {
      return jsonOut_({
        ok: true,
        spreadsheetId: SPREADSHEET_ID,
        sheets: ss_()
          .getSheets()
          .map((s) => s.getName()),
      });
    }
    if (action === "loginUsers") return jsonOut_({ ok: true, users: getLoginUsers_() });
    if (action === "getRealData") return jsonOut_(getRealData_());
    if (action === "lecturers") return jsonOut_({ ok: true, lecturers: getLecturers_() });
    return jsonOut_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const payload = parsePayload_(e);
    const action = String(payload.action || "").trim();
    const email = String(payload.email || "").trim().toLowerCase();
    const data = payload.data && typeof payload.data === "object" ? payload.data : {};

    if (!action) return jsonOut_({ ok: false, error: "Missing action" });

    if (action === "upsertSnapshot" || action === "saveUserData") {
      if (!email) return jsonOut_({ ok: false, error: "Missing email" });
      upsertSnapshot_(email, data);
      return jsonOut_({ ok: true });
    }

    if (action === "appendBctt") {
      if (!email) return jsonOut_({ ok: false, error: "Missing email" });
      appendEvent_(SHEET_BCTT, action, email, data);
      upsertSnapshot_(email, data);
      return jsonOut_({ ok: true });
    }

    if (action === "appendKltn") {
      if (!email) return jsonOut_({ ok: false, error: "Missing email" });
      appendEvent_(SHEET_KLTN, action, email, data);
      upsertSnapshot_(email, data);
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// ---------------- helpers ----------------

function ss_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function ensureSheet_(name, headers) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (headers && headers.length) {
    const lastCol = sh.getLastColumn();
    const firstRow = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    const hasAny = firstRow.some((v) => String(v || "").trim());
    if (!hasAny) sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

function getFirstExistingSheet_(names) {
  const ss = ss_();
  for (var i = 0; i < names.length; i++) {
    var n = String(names[i] || "").trim();
    if (!n) continue;
    var sh = ss.getSheetByName(n);
    if (sh) return sh;
  }
  return null;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function parsePayload_(e) {
  // Frontend sends either:
  // - application/x-www-form-urlencoded: payload=<json>
  // - application/json: { action, email, data }
  const p = (e && e.parameter) || {};
  if (p.payload) {
    return JSON.parse(String(p.payload));
  }
  const raw = e && typeof e.postData === "object" ? e.postData.contents : "";
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (_) {
    // Sometimes postData.contents looks like "payload=%7B...%7D"
    const m = String(raw).match(/payload=([^&]+)/);
    if (m) return JSON.parse(decodeURIComponent(m[1]));
    throw new Error("Invalid payload");
  }
}

function valuesToObjects_(values) {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => normalizeHeader_(h));
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    if (!row || row.every((c) => String(c || "").trim() === "")) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      const k = headers[c];
      if (!k) continue;
      obj[k] = row[c];
    }
    out.push(obj);
  }
  return out;
}

function normalizeHeader_(h) {
  const s = String(h || "").trim();
  if (!s) return "";
  // Lowercase + remove Vietnamese diacritics, then map to snake-ish keys.
  // Example: "Mật khẩu" -> "mat_khau", "Họ tên" -> "ho_ten"
  const noMarks = s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  return noMarks.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

// ---------------- actions ----------------

function getLoginUsers_() {
  var sh =
    getFirstExistingSheet_(SHEET_LOGIN_USERS_CANDIDATES) ||
    ensureSheet_(SHEET_LOGIN_USERS_CANDIDATES[0], [
      "email",
      "mat_khau",
      "role",
      "ho_ten",
      "mssv",
      "phone",
      "linh_vuc",
    ]);
  const rng = sh.getDataRange();
  const values = rng.getValues();
  return valuesToObjects_(values).map((u) => ({
    email: String(
      u.email ||
        u.tai_khoan ||
        u.taikhoan ||
        u.username ||
        u.user ||
        u.account ||
        u.tai_khoan_email ||
        u.user_email ||
        ""
    ).trim(),
    mat_khau: String(u.mat_khau || u.password || u.matkhau || "").trim(),
    role: String(u.role || u.vaitro || u.vai_tro || "").trim(),
    ho_ten: String(u.ho_ten || u.hoten || u.ho_ten || u.name || "").trim(),
    mssv: String(u.mssv || u.studentId || "").trim(),
    phone: String(u.phone || "").trim(),
    linh_vuc: String(u.linh_vuc || u.linhvuc || u.linh_vuc || u.field || "").trim(),
  }));
}

function getLecturers_() {
  const users = getLoginUsers_();
  return users
    .filter((u) => {
      const role = String(u.role || "").trim().toUpperCase();
      if (role === "GV" || role === "LECTURER") return true;
      const em = String(u.email || "").toLowerCase();
      if (em.endsWith("@hcmute.edu.vn") && em.indexOf("student") === -1) return true;
      return false;
    })
    .map((u) => ({
      ho_ten: u.ho_ten || String(u.email || "").split("@")[0],
      linh_vuc: u.linh_vuc || "",
      email: u.email || "",
    }))
    .filter((x) => x.ho_ten);
}

function getRealData_() {
  // Minimal response shape expected by frontend.
  const gvFullData = getLecturers_().map((x) => ({
    ho_ten: x.ho_ten,
    linh_vuc: x.linh_vuc,
  }));
  return {
    ok: true,
    gvFullData: gvFullData,
    gvList: gvFullData.map((g) => g.ho_ten),
    fieldList: Array.from(
      gvFullData.reduce((s, g) => {
        const f = String(g.linh_vuc || "").trim();
        if (f) s.add(f);
        return s;
      }, new Set())
    ),
    studentSnapshots: getSnapshots_(),
  };
}

function getSnapshots_() {
  const sh = ensureSheet_(SHEET_SNAPSHOTS, ["email", "data_json", "updated_at"]);
  const values = sh.getDataRange().getValues();
  const objs = valuesToObjects_(values);
  return objs
    .map((r) => {
      const email = String(r.email || "").trim().toLowerCase();
      if (!email) return null;
      let data = {};
      try {
        data = r.data_json ? JSON.parse(String(r.data_json)) : {};
      } catch (_) {
        data = {};
      }
      return { email: email, data: data };
    })
    .filter(Boolean);
}

function upsertSnapshot_(email, data) {
  const sh = ensureSheet_(SHEET_SNAPSHOTS, ["email", "data_json", "updated_at"]);
  const lastRow = sh.getLastRow();
  const now = new Date();
  const json = JSON.stringify(data || {});

  if (lastRow < 2) {
    sh.appendRow([email, json, now]);
    return;
  }

  const emailCol = 1;
  const rng = sh.getRange(2, emailCol, lastRow - 1, 1);
  const vals = rng.getValues().map((r) => String(r[0] || "").trim().toLowerCase());
  const idx = vals.indexOf(String(email || "").trim().toLowerCase());
  if (idx >= 0) {
    const rowNumber = 2 + idx;
    sh.getRange(rowNumber, 2, 1, 2).setValues([[json, now]]);
    upsertDuLieuRow_(email, data, now);
    return;
  }
  sh.appendRow([email, json, now]);
  upsertDuLieuRow_(email, data, now);
}

function appendEvent_(sheetName, action, email, data) {
  const sh = ensureSheet_(sheetName, ["ts", "action", "email", "data_json"]);
  sh.appendRow([new Date(), String(action), String(email), JSON.stringify(data || {})]);
}

/**
 * Mirror snapshot object into a flattened table in sheet "Du_lieu".
 * - Column A: email
 * - Other columns: keys from data
 * - A "cap_nhat" column stores ISO timestamp
 */
function upsertDuLieuRow_(email, data, now) {
  const sh = ensureSheet_(SHEET_DU_LIEU, ["email", "cap_nhat"]);
  const ts = (now || new Date()).toISOString();
  const obj = data && typeof data === "object" ? data : {};

  // Ensure headers contain all keys we want to write.
  const headerRow = sh.getRange(1, 1, 1, sh.getLastColumn() || 2).getValues()[0];
  const headers = headerRow.map((h) => String(h || "").trim());
  const headerSet = headers.reduce((s, h) => (h ? (s[h] = true) : s), {});

  const keys = Object.keys(obj)
    .map((k) => String(k || "").trim())
    .filter((k) => k && k !== "email");

  let added = 0;
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (!headerSet[k]) {
      headers.push(k);
      headerSet[k] = true;
      added++;
    }
  }
  if (!headerSet["cap_nhat"]) {
    headers.push("cap_nhat");
    headerSet["cap_nhat"] = true;
    added++;
  }
  if (added > 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }

  // Build output row aligned to headers.
  const rowValues = headers.map((h) => {
    if (h === "email") return email;
    if (h === "cap_nhat") return ts;
    var v = obj[h];
    if (v === null || typeof v === "undefined") return "";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  });

  // Find existing row by email, else append.
  const lastRow = sh.getLastRow();
  if (lastRow < 2) {
    sh.appendRow(rowValues);
    return;
  }
  const rng = sh.getRange(2, 1, lastRow - 1, 1);
  const vals = rng.getValues().map((r) => String(r[0] || "").trim().toLowerCase());
  const idx = vals.indexOf(String(email || "").trim().toLowerCase());
  if (idx >= 0) {
    const rowNumber = 2 + idx;
    sh.getRange(rowNumber, 1, 1, rowValues.length).setValues([rowValues]);
    return;
  }
  sh.appendRow(rowValues);
}