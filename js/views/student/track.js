import { registerView } from "../registry.js";
import { loadUserData } from "../../data/store.js";
import { AUTH_DEMO_MODE } from "../../config.js";
import { escapeHtml } from "../helpers.js";

// HÀM BẢO VỆ TỐI THƯỢNG: Diệt mọi thể loại rác từ LocalStorage
const isSet = (v) => v && String(v).trim() !== "" && v !== "none" && v !== "null" && v !== "undefined";

registerView("sv-track", (ctx) => {
  const d = loadUserData(ctx.email);
  const demoBtn = AUTH_DEMO_MODE
    ? `<p><button type="button" class="btn-sm primary" data-action="demo-pass-bctt">Demo: đánh dấu BCTT đạt (mở KLTN)</button></p>`
    : "";

  // 1. Phân tích BCTT
  const bcttStatus = isSet(d.bcttStatus) ? d.bcttStatus : "none";
  const bcttDone = bcttStatus !== "none";
  const bcttApproved = bcttStatus === "approved" || bcttStatus === "passed";
  const bcttPending = bcttStatus === "pending";
  const bcttRejected = bcttStatus === "rejected";

  // 2. Phân tích KLTN (Dùng isSet để loại bỏ chữ "null" ảo)
  const kltnUnlocked = d.kltnUnlocked === true || d.kltnUnlocked === "true";
  const kltnRegistered = kltnUnlocked && isSet(d.kltnStatus) && isSet(d.kltnTopic);
  const kltnSubmitted = isSet(d.kltnFile) || isSet(d.kltnFileRevised);
  const kltnRevised = isSet(d.kltnFileRevised) || isSet(d.revisionChairApproved);
  const hasKltnScore =
    isSet(d.kltnFinalScore) ||
    isSet(d.kltnGvhdScore) ||
    isSet(d.kltnGvpbScore) ||
    isSet(d.kltnChairScore) ||
    isSet(d.kltnChairScoreRevision) ||
    isSet(d.kltnGuideHdScore);

  const steps = [
    {
      done: bcttDone,
      label: "Đăng ký BCTT",
      active: !bcttDone
    },
    {
      done: bcttApproved,
      label: bcttRejected ? "BCTT bị từ chối" : "BCTT chờ duyệt",
      active: bcttPending || bcttRejected,
    },
    {
      done: kltnRegistered, 
      label: "BCTT đạt / mở KLTN",
      active: bcttApproved && !kltnRegistered 
    },
    {
      done: kltnSubmitted, 
      label: "Đăng ký KLTN",
      active: kltnRegistered && !kltnSubmitted
    },
    {
      done: kltnRevised,
      label: kltnRevised ? "Nộp & bản sửa" : kltnSubmitted ? "Đã nộp KLTN" : "Nộp KLTN",
      active: kltnSubmitted && !kltnRevised,
    },
  ];

  let activeIndex = steps.findIndex(s => s.active);
  if (activeIndex < 0) activeIndex = steps.findIndex(s => !s.done);
  if (activeIndex < 0) activeIndex = steps.length - 1;

  const stepState = (i, step) => {
    if (step.done) return "is-done";
    if (i === activeIndex) return "is-active";
    return "";
  };

  const progressHtml = `
    <div class="progress-steps" aria-label="Tiến độ đăng ký BCTT - KLTN">
      <div class="progress-steps__row">
        ${steps.map((s, i) => `
          <div class="progress-step ${stepState(i, s)}">
            <div class="progress-dot">
              ${s.done ? "✓" : i + 1}
            </div>
            <div class="progress-label">${escapeHtml(s.label)}</div>
          </div>`
        ).join("")}
      </div>
    </div>`;

  return `
    <section>
      ${demoBtn}
      ${progressHtml}
      <h3>Báo cáo thực tập</h3>
      <div class="table-wrap">
        <table class="data-table">
          <tbody>
            <tr><th>Trạng thái đăng ký</th><td><span class="badge ${badgeBctt(d.bcttStatus)}">${labelBctt(d.bcttStatus)}</span></td></tr>
            <tr><th>Đề tài</th><td>${escapeHtml(d.bcttTopic) || "—"}</td></tr>
            <tr><th>GVHD</th><td>${escapeHtml(d.bcttSupervisor) || "—"}</td></tr>
            <tr><th>File BCTT (PDF)</th><td>${escapeHtml(d.bcttReportFile) || "Chưa nộp"}</td></tr>
            <tr><th>Phiếu xác nhận CTY</th><td>${escapeHtml(d.bcttConfirmFile) || "Chưa nộp"}</td></tr>
          </tbody>
        </table>
      </div>
      <h3>Khóa luận tốt nghiệp</h3>
      <div class="table-wrap">
        <table class="data-table">
          <tbody>
            <tr><th>Được phép đăng ký KLTN</th><td><span class="badge ${kltnUnlocked ? "badge--ok" : "badge--wait"}">${kltnUnlocked ? "Có" : "Chưa"}</span></td></tr>
            <tr><th>Trạng thái</th><td>${escapeHtml(isSet(d.kltnStatus) ? d.kltnStatus : "Chưa đăng ký")}</td></tr>
            <tr><th>Đề tài KLTN</th><td>${escapeHtml(d.kltnTopic) || "—"}</td></tr>
            <tr><th>Điểm GVHD / GVPB / HĐ / Cuối (TB)</th><td>${escapeHtml(d.kltnGvhdScore || "—")} / ${escapeHtml(d.kltnGvpbScore || "—")} / ${escapeHtml(d.kltnChairScore || "—")} / ${escapeHtml(d.kltnFinalScore || "—")}</td></tr>
            <tr><th>Điểm chủ tịch (sau chỉnh sửa)</th><td>${escapeHtml(d.kltnChairScoreRevision || "—")}</td></tr>
            <tr><th>Điểm HD (GV hướng dẫn)</th><td>${escapeHtml(d.kltnGuideHdScore || "—")}</td></tr>
            <tr><th>Hội đồng (dự kiến)</th><td>${councilPlannedHtml(d)}</td></tr>
            <tr><th>File SV (KLTN) / bản sửa sau HĐ</th><td>${escapeHtml(d.kltnFile) || "—"} / ${escapeHtml(d.kltnFileRevised) || "—"}</td></tr>
            <tr><th>Biên bản giải trình</th><td>${escapeHtml(d.kltnExplanationFile) || "—"}</td></tr>
            <tr><th>Biên bản hội đồng (thư ký)</th><td>${escapeHtml(d.councilMinutesFile) || "—"}</td></tr>
            <tr><th>Chỉnh sửa sau bảo vệ</th><td>GVHD: ${d.revisionGvhdApproved ? "Đồng ý" : "—"} · Chủ tịch: ${d.revisionChairApproved ? "Đồng ý" : "—"}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="toolbar" style="margin-top:0.75rem">
        <button type="button" class="btn-sm primary" data-action="sv-export-kltn-word" ${hasKltnScore ? "" : "disabled"}>
          Xuất Word (KLTN)
        </button>
        <span style="font-size:0.85rem;color:var(--color-text-muted);margin-left:0.5rem">
          ${hasKltnScore ? "Xuất file chứa đề tài, điểm và nhận xét." : "Chỉ xuất được sau khi có điểm KLTN."}
        </span>
      </div>
      <p style="font-size:0.85rem;color:var(--color-text-muted);margin-top:1rem">
        Dữ liệu được lưu trên trình duyệt; khi cấu hình Web App sẽ đồng bộ thêm vào Google Sheet.
      </p>
    </section>`;
});

/** Hiển thị phân công từ TBM: tên HĐ, GVPB, chủ tịch, thư ký; kèm ngày/địa điểm nếu có. */
function councilPlannedHtml(d) {
  const parts = [];
  if (isSet(d.defenseCouncil)) parts.push(`HĐ: ${escapeHtml(d.defenseCouncil)}`);
  const gvpb = d.gvpbName || d.kltnReviewerEmail;
  if (isSet(gvpb)) parts.push(`GVPB: ${escapeHtml(gvpb)}`);
  if (isSet(d.councilChair)) parts.push(`Chủ tịch: ${escapeHtml(d.councilChair)}`);
  if (isSet(d.committeeSecretary)) parts.push(`Thư ký: ${escapeHtml(d.committeeSecretary)}`);
  const main = parts.join(" · ");
  const when = [d.defenseDate, d.defensePlace].filter(isSet).map(escapeHtml).join(" · ");
  if (!main && !when) return "—";
  if (main && when) {
    return `${main}<br/><span style="font-size:0.9em;color:var(--color-text-muted)">${when}</span>`;
  }
  return main || when;
}

function labelBctt(s) {
  const m = { none: "Chưa đăng ký", pending: "Chờ GV duyệt", approved: "Đã duyệt", rejected: "Không duyệt", passed: "Đạt (Pass)" };
  return m[s] || s;
}

function badgeBctt(s) {
  if (s === "passed" || s === "approved") return "badge--ok";
  if (s === "rejected") return "badge--no";
  return "badge--wait";
}