/**
 * Giới hạn mục GV theo vai trò do TBM phân trên dữ liệu SV (Sheet).
 * TBM luôn xem được (bypass) để quản trị.
 */
import { ROLE_TBM } from "../auth/role-from-email.js";
import { getAllStudents } from "./student-list.js";
import {
  filterStudentsForGv,
  filterStudentsForGvpb,
  filterStudentsForCouncilChairRole,
  filterStudentsForCouncilRole,
  filterStudentsForSecretaryRole,
} from "./gv-filter.js";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function gvTbmBypass(ctx) {
  return String(ctx?.role || "").trim().toUpperCase() === ROLE_TBM;
}

export function hasGvhdAssignment(ctx, rows) {
  if (gvTbmBypass(ctx)) return true;
  return filterStudentsForGv(ctx.email, rows).length > 0;
}

export function hasGvpbAssignment(ctx, rows) {
  if (gvTbmBypass(ctx)) return true;
  return filterStudentsForGvpb(ctx, rows).length > 0;
}

export function hasCouncilChairAssignment(ctx, rows) {
  if (gvTbmBypass(ctx)) return true;
  return filterStudentsForCouncilChairRole(ctx, rows).length > 0;
}

export function hasCouncilAssignment(ctx, rows) {
  if (gvTbmBypass(ctx)) return true;
  return filterStudentsForCouncilRole(ctx, rows).length > 0;
}

export function hasSecretaryAssignment(ctx, rows) {
  if (gvTbmBypass(ctx)) return true;
  return filterStudentsForSecretaryRole(ctx, rows).length > 0;
}

/**
 * @param {string} sectionLabel — mô tả mục (hiển thị trong thông báo)
 * @returns {string} HTML
 */
export function gvNoRolePlaceholder(sectionLabel) {
  return `
    <section class="view-placeholder">
      <p>Bạn không có chức năng của <strong>${esc(sectionLabel)}</strong>.</p>
      <p style="margin-top:0.75rem;font-size:0.9rem;color:var(--color-text-muted)">
        Chỉ giảng viên được Trưởng bộ môn phân công đúng vai trò trên hệ thống / Sheet mới thao tác tại mục này. Bạn có thể xem các mục khác được phép hoặc liên hệ TBM để được gán vai trò.
      </p>
    </section>`;
}

/**
 * @param {{ email: string, name?: string, role?: string }} ctx
 * @param {"guide"|"feedback"|"council"|"chair"|"secretary"} section
 * @returns {string|null} HTML chặn truy cập hoặc null nếu được thao tác
 */
export function gvEnsureRoleOrPlaceholder(ctx, section) {
  const all = getAllStudents();
  const labels = {
    guide: "hướng dẫn (GVHD)",
    feedback: "phản biện (GVPB)",
    council: "hội đồng (Chủ tịch + thành viên chấm điểm)",
    chair: "chủ tịch hội đồng (duyệt chỉnh sửa)",
    secretary: "thư ký hội đồng",
  };
  const label = labels[section] || section;
  let ok = true;
  if (section === "guide") ok = hasGvhdAssignment(ctx, all);
  else if (section === "feedback") ok = hasGvpbAssignment(ctx, all);
  else if (section === "council") ok = hasCouncilAssignment(ctx, all);
  else if (section === "chair") ok = hasCouncilChairAssignment(ctx, all);
  else if (section === "secretary") ok = hasSecretaryAssignment(ctx, all);
  if (ok) return null;
  return gvNoRolePlaceholder(label);
}
