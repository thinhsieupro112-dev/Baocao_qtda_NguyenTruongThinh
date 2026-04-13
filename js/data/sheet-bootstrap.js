/**
 * Tải GV + (tuỳ chọn) snapshot SV từ Web App khi mở dashboard.
 *
 * getRealData nên trả về (tuỳ chọn):
 * - gvFullData: [{ ho_ten, linh_vuc }]
 * - hoặc gvList: string[] | object[]
 * - studentSnapshots | userRows | allUsers: [{ email, ...data }] hoặc { email, data }
 */
import { APPS_SCRIPT_WEB_APP_URL } from "../config.js";
import { fetchLoginUsersFromSheet } from "../auth/sheets-auth.js";
import { applyRemoteUserSnapshot } from "./store.js";

function normalizeGvFullDataFromResponse(json) {
  if (Array.isArray(json.gvFullData) && json.gvFullData.length) {
    return json.gvFullData
      .map((x) => ({
        ho_ten: String(x.ho_ten ?? x.name ?? x.Ho_ten ?? "").trim(),
        linh_vuc: String(x.linh_vuc ?? x.field ?? x.Linh_vuc ?? "").trim(),
      }))
      .filter((x) => x.ho_ten);
  }
  const gl = json.gvList;
  if (!Array.isArray(gl) || !gl.length) return null;
  if (typeof gl[0] === "string") {
    return gl
      .map((ho_ten) => ({ ho_ten: String(ho_ten).trim(), linh_vuc: "" }))
      .filter((x) => x.ho_ten);
  }
  return gl
    .map((x) => ({
      ho_ten: String(x.ho_ten ?? x.name ?? "").trim(),
      linh_vuc: String(x.linh_vuc ?? x.field ?? "").trim(),
    }))
    .filter((x) => x.ho_ten);
}

function roleNorm(r) {
  return String(r || "").trim().toUpperCase();
}

async function gvListFromLoginUsers() {
  const users = await fetchLoginUsersFromSheet();
  return users
    .filter((u) => {
      const em = String(u.email || "").toLowerCase();
      const role = roleNorm(u.role);
      if (role === "GV" || role === "LECTURER") return true;
      if (em.endsWith("@hcmute.edu.vn") && !em.includes("student")) return true;
      return false;
    })
    .map((u) => ({
      ho_ten: String(u.ho_ten || u.name || "").trim() || String(u.email || "").split("@")[0],
      linh_vuc: String(u.linh_vuc || u.Linh_vuc || u.field || "").trim(),
    }))
    .filter((x) => x.ho_ten);
}

function applyStudentSnapshots(json) {
  const snaps =
    json.studentSnapshots || json.userRows || json.allUsers || json.snapshots;
  if (!Array.isArray(snaps)) return;
  for (const row of snaps) {
    const email = String(row.email || row.Email || "").trim().toLowerCase();
    if (!email) continue;
    const data = row.data && typeof row.data === "object" ? row.data : { ...row };
    delete data.email;
    applyRemoteUserSnapshot(email, data);
  }
}

export async function bootstrapSheetOnDashboard() {
  const base = String(APPS_SCRIPT_WEB_APP_URL || "").trim();
  window.__REAL_GV_FULL_DATA__ = window.__REAL_GV_FULL_DATA__ || [];

  if (!base) return;

  try {
    const sep = base.includes("?") ? "&" : "?";
    const res = await fetch(`${base}${sep}action=getRealData`, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
    });
    const json = await res.json();
    if (json.ok) {
      let gv = normalizeGvFullDataFromResponse(json);
      if (!gv || !gv.length) {
        try {
          gv = await gvListFromLoginUsers();
        } catch {
          gv = [];
        }
      }
      window.__REAL_GV_FULL_DATA__ = gv || [];
      window.__REAL_GV_LIST__ =
        json.gvList ||
        window.__REAL_GV_FULL_DATA__.map((g) => g.ho_ten);
      window.__REAL_FIELD_LIST__ =
        json.fieldList ||
        [...new Set(window.__REAL_GV_FULL_DATA__.map((g) => g.linh_vuc).filter(Boolean))];
      applyStudentSnapshots(json);
    }
  } catch (e) {
    console.warn("bootstrap getRealData:", e);
    try {
      window.__REAL_GV_FULL_DATA__ = await gvListFromLoginUsers();
    } catch {
      window.__REAL_GV_FULL_DATA__ = [];
    }
  }
}
