/**
 * Gán vai trò theo hậu tố email (có thể mở rộng đọc cột role từ Sheet).
 */
export const ROLE_STUDENT = "SV";
export const ROLE_LECTURER = "GV";
export const ROLE_TBM = "TBM";

/**
 * @param {string} email
 * @returns {string} ROLE_*
 */
export function roleFromEmail(email) {
  const e = (email || "").trim().toLowerCase();
  /** Hai biến thể domain mail sinh viên phổ biến tại HCMUTE */
  if (e.endsWith("@student.hcmute.edu.vn")) return ROLE_STUDENT;
  if (e.endsWith("@student.hcmute.vn")) return ROLE_STUDENT;
  if (e.endsWith("@hcmute.edu.vn")) return ROLE_LECTURER;
  if (e.endsWith("@gmail.com")) return ROLE_TBM;
  return ROLE_STUDENT;
}

export function roleLabel(role) {
  switch (role) {
    case ROLE_STUDENT:
      return "Sinh viên";
    case ROLE_LECTURER:
      return "Giảng viên";
    case ROLE_TBM:
      return "Trưởng bộ môn";
    default:
      return role;
  }
}
