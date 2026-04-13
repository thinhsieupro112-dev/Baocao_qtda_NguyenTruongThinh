/**
 * Lưu local + đẩy snapshot lên Google Sheet (nếu đã cấu hình APPS_SCRIPT_WEB_APP_URL).
 */
import { syncSnapshotToSheet } from "./sheets-sync.js";
import { registerStudentEmail } from "./student-registry.js";
import { normalizeGvpbRubric } from "./gvpb-rubric.js";

const PREFIX = "bctt_kltn_data_";

function keyFor(email) {
  return PREFIX + (email || "").toLowerCase();
}

/**
 * @param {string} email
 */
export function loadUserData(email) {
  try {
    const raw = localStorage.getItem(keyFor(email));
    if (!raw) return defaultUserData();
    const merged = { ...defaultUserData(), ...JSON.parse(raw) };
    merged.gvpbRubric = normalizeGvpbRubric(merged.gvpbRubric);
    return merged;
  } catch {
    return defaultUserData();
  }
}

/**
 * @param {string} email
 * @param {object} data
 */
export function saveUserData(email, data) {
  localStorage.setItem(keyFor(email), JSON.stringify(data));
  registerStudentEmail(email);
  syncSnapshotToSheet(email, data).catch(() => {});
}

/**
 * Ghi snapshot từ Sheet vào local (không gọi đồng bộ ngược) — dùng khi bootstrap getRealData.
 */
export function applyRemoteUserSnapshot(email, partial) {
  const prev = loadUserData(email);
  const next = { ...prev, ...partial };
  next.gvpbRubric = normalizeGvpbRubric(next.gvpbRubric);
  localStorage.setItem(keyFor(email), JSON.stringify(next));
  registerStudentEmail(email);
}

export { normalizeGvpbRubric };

export function defaultUserData() {
  return {
    bcttStatus: "none",
    kltnUnlocked: false,

    bcttTopic: "",
    bcttField: "",
    bcttSupervisor: "",
    bcttSupervisorEmail: "",
    bcttPeriod: "",

    bcttReportFile: "",
    bcttReportFileUrl: "",
    bcttReportFileLocal: false,
    bcttConfirmFile: "",
    bcttConfirmFileUrl: "",
    bcttConfirmFileLocal: false,

    kltnTopic: "",
    kltnField: "",
    kltnSupervisor: "",
    kltnSupervisorEmail: "",
    kltnSlot: "",
    kltnStatus: "none",

    kltnFile: "",
    kltnFileUrl: "",
    kltnFileLocal: false,
    kltnFileRevised: "",
    kltnFileRevisedUrl: "",
    kltnFileRevisedLocal: false,
    /** Biên bản giải trình (SV nộp thêm) */
    kltnExplanationFile: "",
    kltnExplanationFileUrl: "",
    kltnExplanationFileLocal: false,
    councilMinutesFile: "",
    councilMinutesFileUrl: "",
    councilMinutesFileLocal: false,
    /** File Turnitin do GV upload ở mục Hướng dẫn (tách biệt biên bản thư ký). */
    gvGuideTurnitinFile: "",
    gvGuideTurnitinFileUrl: "",
    gvGuideTurnitinFileLocal: false,

    kltnGvhdScore: "",
    kltnGvpbScore: "",
    /** Điểm HĐ (hội đồng — cột «Điểm HĐ»; lưu trong `kltnChairScore`). Điểm cuối `kltnFinalScore` = TB HD, PB, HĐ khi thư ký lưu. */
    kltnChairScore: "",
    /** Chair member score; kltnChairScore = average of roster member scores. */
    kltnCouncilChairGradingScore: "",
    /** Điểm chủ tịch sau chỉnh sửa (mục Chủ tịch HĐ — bảng «Sau chỉnh sửa»), sau khi GVHD + CT đã duyệt luồng sửa. */
    kltnChairScoreRevision: "",
    /** Điểm HD do GV nhập ở mục Hướng dẫn (tách biệt điểm Hội đồng `kltnFinalScore`). */
    kltnGuideHdScore: "",
    kltnFinalScore: "",
    defenseDate: "",
    defensePlace: "",
    gvpbName: "",
    councilChair: "",
    committeeSecretary: "",
    /** Mục Hội đồng: SV được tick sau khi chốt (đồng bộ Sheet). */
    councilChotIncluded: false,
    /** JSON string: danh sách họ tên thành viên HĐ đề xuất (cùng lĩnh vực). */
    councilProposedMembersJson: "",
    gvFeedbackComment: "",
    /** Bảng tiêu chí phản biện: 10 dòng { score, comment } + tổng */
    gvpbRubric: normalizeGvpbRubric(null),
    gvBcttComment: "",

    revisionRequested: false,
    revisionGvhdApproved: false,
    revisionChairApproved: false,
    revisionConfirmed: false,

    studentName: "",
    studentId: "",
    phone: "",
    /** Lĩnh vực / bộ môn SV đang theo học — dùng cố định cho BCTT/KLTN */
    studentStudyField: "",
  };
}

/**
 * Chỉ đăng ký KLTN khi đã đạt BCTT VÀ đã nộp đủ file (Báo cáo + Xác nhận).
 * @param {ReturnType<loadUserData>} data
 */
export function canRegisterKltn(data) {
  // 1. Phải được GV duyệt (Đạt / Approved)
  const isBcttApproved = data.bcttStatus === "approved" || data.bcttStatus === "passed";
  
  const hasReport =
    !!(data.bcttReportFileUrl && String(data.bcttReportFileUrl).trim() !== "") ||
    data.bcttReportFileLocal === true;
  const hasConfirm =
    !!(data.bcttConfirmFileUrl && String(data.bcttConfirmFileUrl).trim() !== "") ||
    data.bcttConfirmFileLocal === true;
  const hasFiles = hasReport && hasConfirm;
  
  // 3. Hoặc được Admin/TBM đặc cách mở khóa (kltnUnlocked = true)
  const isManualUnlocked = data.kltnUnlocked === true || String(data.kltnUnlocked).toLowerCase() === "true";

  // Kết quả: (Đạt + Đủ File) HOẶC Được đặc cách
  return (isBcttApproved && hasFiles) || isManualUnlocked;
}