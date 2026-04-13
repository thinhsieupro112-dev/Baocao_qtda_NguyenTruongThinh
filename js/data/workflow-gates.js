/**
 * Các bước phụ thuộc: phần sau chỉ thao tác được khi phần trước đã có dữ liệu.
 */

function hasMainKltnFile_(d) {
  const x = d && typeof d === "object" ? d : {};
  return (
    !!(String(x.kltnFileUrl || "").trim()) ||
    x.kltnFileLocal === true ||
    !!(String(x.kltnFile || "").trim())
  );
}

function hasDefenseFinalScore_(d) {
  const x = d && typeof d === "object" ? d : {};
  return !!(String(x.kltnFinalScore || "").trim());
}

/** Sinh viên: nộp file chỉnh sửa / giải trình sau HĐ — cần đã nộp KLTN chính và đã có điểm cuối. */
export function canUploadKltnRevisedSupplement(d) {
  return hasMainKltnFile_(d) && hasDefenseFinalScore_(d);
}

/** Chủ tịch: cột điểm chỉnh sửa sau bảo vệ — cần GVHD Yes và Chủ tịch đã duyệt sửa. */
export function canEnterChairRevisionScore(d) {
  const x = d && typeof d === "object" ? d : {};
  return !!x.revisionGvhdApproved && !!x.revisionChairApproved;
}

export function workflowHintKltnRevised() {
  return "Chỉ mở sau khi đã <strong>nộp bài KLTN chính</strong> và hệ thống đã có <strong>điểm cuối</strong> (thư ký HĐ lưu).";
}
