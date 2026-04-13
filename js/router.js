import { ROLE_STUDENT, ROLE_LECTURER, ROLE_TBM } from "./auth/role-from-email.js";

/**
 * Định nghĩa menu theo vai trò — thêm/sửa mục tại đây.
 */
export const menus = {
  [ROLE_STUDENT]: [
    { id: "sv-general", label: "Thông tin chung" },
    { id: "sv-register", label: "Đăng ký đề tài mới" },
    { id: "sv-track", label: "Theo dõi trạng thái" },
    { id: "sv-submit", label: "Nộp bài / Báo cáo" } 
  ],
  [ROLE_LECTURER]: [
    { id: "gv-general", label: "Thông tin chung" },
    { id: "gv-guide", label: "Hướng dẫn" },
    { id: "gv-feedback", label: "Phản biện" },
    { id: "gv-council", label: "Hội đồng" },
    { id: "gv-chair", label: "Chủ tịch HĐ" },
    { id: "gv-secretary", label: "Thư ký HĐ" },
    { id: "gv-topics", label: "Gợi ý đề tài" },
  ],
  [ROLE_TBM]: [
    // Đây là các chức năng ĐẶC QUYỀN cộng thêm cho TBM
    { id: "tbm-open-time", label: "Thời gian mở ĐKi KLTN" },
    { id: "tbm-open-time-bctt", label: "Thời gian mở ĐKi BCTT" },
    { id: "tbm-slots", label: "Hạn ngạch GV & duyệt slot" },
    { id: "tbm-assign-pb", label: "Phân công phản biện" },
    { id: "tbm-assign-hd", label: "Phân công hội đồng" },
    { id: "tbm-stats", label: "Thống kê" },
  ],
};

/**
 * @param {string} role
 */
export function getMenuForRole(role) {
  // NẾU LÀ TBM: Gộp toàn bộ menu của GV và menu của TBM lại thành 1 danh sách dài
  if (role === ROLE_TBM) {
    return [...menus[ROLE_LECTURER], ...menus[ROLE_TBM]];
  }
  
  // NẾU LÀ SV HOẶC GV BÌNH THƯỜNG: Chỉ lấy menu tương ứng
  return menus[role] || [];
}