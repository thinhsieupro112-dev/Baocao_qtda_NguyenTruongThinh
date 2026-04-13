import {
  APPS_SCRIPT_WEB_APP_URL,
  SHEET_SYNC_ENABLED,
  SHEET_SYNC_SECRET,
} from "../config.js";

/**
 * Gửi dữ liệu lên Google Sheet qua Web App (Apps Script).
 *
 * Trình duyệt thường CHẶN POST JSON (CORS/preflight) tới script.google.com.
 * Cách ổn định: gửi application/x-www-form-urlencoded với key "payload"
 * + mode no-cors (request vẫn tới server; phản hồi không đọc được nhưng Sheet vẫn ghi).
 */
export async function pushToSheet(action, email, data) {
  if (!SHEET_SYNC_ENABLED || !String(APPS_SCRIPT_WEB_APP_URL || "").trim()) {
    return { ok: false, skipped: true };
  }

  const payload = {
    action,
    email,
    data,
    secret: SHEET_SYNC_SECRET || undefined,
  };

  const json = JSON.stringify(payload);
  const bodyForm =
    "payload=" + encodeURIComponent(json);
  const url = APPS_SCRIPT_WEB_APP_URL;

  try {
    await fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: bodyForm,
      cache: "no-store",
    });
    return { ok: true, opaque: true };
  } catch (e) {
    console.warn("sheets-sync form POST:", e);
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
    });
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      return j.ok === false ? j : { ok: true, ...j };
    } catch {
      return { ok: res.ok, raw: text };
    }
  } catch (e2) {
    console.warn("sheets-sync JSON POST:", e2);
    return { ok: false, error: String(e2.message || e2) };
  }
}

export function syncSnapshotToSheet(email, data) {
  return pushToSheet("upsertSnapshot", email, data);
}

export function syncAfterBcttSubmit(email, data) {
  return pushToSheet("appendBctt", email, data);
}

export function syncAfterKltnSubmit(email, data) {
  return pushToSheet("appendKltn", email, data);
}
