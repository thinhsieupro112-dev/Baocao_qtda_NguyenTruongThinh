/**
 * Lĩnh vực SV theo cột Google Sheet (Users / loginUsers: linh_vuc).
 * Phiên đăng nhập đưa vào ctx.linh_vuc; có thể đồng bộ lại khi mở dashboard.
 */
import { fetchLoginUsersFromSheet } from "../auth/sheets-auth.js";
import { loadUserData, saveUserData } from "./store.js";
import { patchSession } from "../auth/session.js";

/**
 * @param {{ linh_vuc?: string } | null | undefined} ctx
 * @param {{ studentStudyField?: string } | null | undefined} data
 */
export function effectiveStudentSheetLinhVuc(ctx, data) {
  return String(ctx?.linh_vuc || "").trim() || String(data?.studentStudyField || "").trim();
}

/**
 * Đọc lại dòng đăng nhập trên Sheet và ghi `studentStudyField` + `bcttField` + `kltnField` (chỉ SV).
 * @returns {string} linh_vuc từ Sheet (rỗng nếu không có)
 */
export async function syncStudentLinhVucFromGoogleSheet(email, role) {
  if (String(role || "").trim().toUpperCase() !== "SV") return "";
  const em = String(email || "").trim().toLowerCase();
  if (!em) return "";
  try {
    const users = await fetchLoginUsersFromSheet();
    const row = users.find((u) => String(u.email || "").trim().toLowerCase() === em);
    const lv = String(row?.linh_vuc || row?.Linh_vuc || row?.field || "").trim();
    if (!lv) return "";
    const prev = loadUserData(em);
    saveUserData(em, {
      ...prev,
      studentStudyField: lv,
      bcttField: lv,
      kltnField: lv,
    });
    patchSession({ linh_vuc: lv });
    return lv;
  } catch {
    return "";
  }
}
