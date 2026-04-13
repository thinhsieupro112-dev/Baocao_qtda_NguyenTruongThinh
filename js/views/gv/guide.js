import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { filterStudentsForGv } from "../../data/gv-filter.js";
import {
  escapeHtml,
  escapeAttr,
  idSafe,
  bcttFilesBlockHtml,
  pdfLinksCell,
  gvSharedScoringFormCellHtml,
} from "../helpers.js";
import { pushToSheet } from "../../data/sheets-sync.js";
import { gvEnsureRoleOrPlaceholder } from "../../data/gv-role-access.js";

registerView("gv-guide", (ctx) => {
  const denied = gvEnsureRoleOrPlaceholder(ctx, "guide");
  if (denied) return denied;

  // Lấy danh sách SV của GV này (GVHD — theo email trên hồ sơ SV)
  const rows = filterStudentsForGv(ctx.email, getAllStudents());
  
  // Phân loại sinh viên
  const pending = rows.filter((r) => r.data.bcttStatus === "pending");
  const approved = rows.filter((r) => r.data.bcttStatus === "approved" || r.data.bcttStatus === "passed"); // DANH SÁCH ĐÃ DUYỆT
  const kltnTopicRows = rows.filter((r) => r.data.kltnTopic);

  const scoringFormCellHtml = gvSharedScoringFormCellHtml();

  const gvGuideCouncilHtml = kltnTopicRows
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="gv-guide-council-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.kltnTopic)}</td>
        <td>${scoringFormCellHtml}</td>
        <td><input type="number" step="0.1" id="guide-hd-${idSafe(r.email)}" value="${escapeHtml(r.data.kltnGuideHdScore)}" style="width:80px" /></td>
        <td><button type="button" class="btn-sm primary" data-action="gv-guide-hd-save" data-email="${escapeAttr(r.email)}">Lưu điểm HD</button></td>
      </tr>`
    )
    .join("");

  const revisionAfterDefenseRows = rows.filter((r) => r.data.kltnFileRevised);
  const gvGuideRevisionHtml = revisionAfterDefenseRows
    .map((r) => {
      const d = r.data;
      const gvhdYes = !!d.revisionGvhdApproved;
      return `
      <tr>
        <td><input type="checkbox" name="gv-guide-revision-sel" value="${escapeAttr(r.email)}" /></td>
        <td>
          ${escapeHtml(r.email)}<br/>
          <span style="font-size:0.82em;color:var(--color-text-muted)">${escapeHtml(d.studentName || "")}</span>
        </td>
        <td>${escapeHtml(d.kltnTopic || "—")}</td>
        <td>${pdfLinksCell(d.councilMinutesFile, d.councilMinutesFileUrl, { svEmail: r.email, fileKey: "councilMinutesFile", local: d.councilMinutesFileLocal === true, viewOnly: true })}</td>
        <td>${pdfLinksCell(d.kltnExplanationFile, d.kltnExplanationFileUrl, { svEmail: r.email, fileKey: "kltnExplanationFile", local: d.kltnExplanationFileLocal === true, viewOnly: true })}</td>
        <td>
          <div style="font-size:0.88rem;margin-bottom:0.4rem;line-height:1.4">
            <strong>Đồng ý chỉnh sửa:</strong>
            ${
              gvhdYes
                ? `<span class="badge badge--ok" style="margin-left:0.35rem">Yes</span>`
                : `<span class="badge badge--no" style="margin-left:0.35rem">No</span>`
            }
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem">
            <button type="button" class="btn-sm primary" data-action="gv-revision-gvhd" data-email="${escapeAttr(r.email)}" data-approve="1">Yes</button>
            <button type="button" class="btn-sm" data-action="gv-revision-gvhd" data-email="${escapeAttr(r.email)}" data-approve="0">No</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");

  // 1. Bảng chờ duyệt
  const rowsHtml = pending
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="gv-bctt-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td><input type="text" id="topic-${idSafe(r.email)}" value="${escapeHtml(r.data.bcttTopic)}" style="min-width:200px" /></td>
        <td>${escapeHtml(r.data.bcttField)}</td>
        <td>${escapeHtml(r.data.bcttSupervisor)}</td>
        <td>${bcttFilesBlockHtml(r.data, r.email)}</td>
        <td>
          <button type="button" class="btn-sm primary" data-action="gv-bctt-approve" data-email="${escapeAttr(r.email)}">Đồng ý</button>
          <button type="button" class="btn-sm" data-action="gv-bctt-reject" data-email="${escapeAttr(r.email)}">Từ chối</button>
        </td>
      </tr>`
    )
    .join("");

  // 2. BẢNG MỚI: Danh sách đã duyệt
  const approvedHtml = approved
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="gv-guide-approved-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.bcttTopic)}</td>
        <td>${escapeHtml(r.data.bcttField)}</td>
        <td>${bcttFilesBlockHtml(r.data, r.email)}</td>
        <td><span class="badge badge--ok">Đã duyệt</span></td>
      </tr>`
    )
    .join("");

  // 3. Bảng nộp KLTN (Turnitin) — cột Turnitin: upload PDF giống biên bản thư ký, dữ liệu riêng
  const turnHtml = kltnTopicRows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.kltnTopic)}</td>
        <td>${pdfLinksCell(r.data.kltnFile, r.data.kltnFileUrl, { svEmail: r.email, fileKey: "kltnFile", local: r.data.kltnFileLocal === true, viewOnly: true }) || "Chưa có file"}</td>
        <td>
          <div style="display:flex;flex-direction:column;gap:0.4rem">
            <input
              type="file"
              accept=".pdf,application/pdf"
              id="guide-turnitin-${idSafe(r.email)}"
            />
            <button
              type="button"
              class="btn-sm primary"
              data-action="gv-guide-turnitin-upload"
              data-email="${escapeAttr(r.email)}"
            >
              Upload file Turnitin
            </button>
            <div style="margin-top:0.25rem">${pdfLinksCell(r.data.gvGuideTurnitinFile, r.data.gvGuideTurnitinFileUrl, { svEmail: r.email, fileKey: "gvGuideTurnitinFile", local: r.data.gvGuideTurnitinFileLocal === true })}</div>
          </div>
        </td>
      </tr>`
    )
    .join("");

  // VẼ GIAO DIỆN
  return `
    <section>
      <p style="font-size:0.9rem;color:var(--color-text-muted)">Sửa tên đề tài trong ô, chọn nhiều dòng rồi <strong>Đồng ý hàng loạt</strong>. Đồng ý = SV được coi là đạt BCTT và mở KLTN.</p>
      
      <div class="toolbar">
        <button type="button" class="btn-sm primary" data-action="gv-bctt-batch-approve">Đồng ý đã chọn</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-bctt-sel" title="Chọn tất cả" /></th><th>Email SV</th><th>Đề tài</th><th>Lĩnh vực</th><th>GVHD</th><th>File PDF BCTT</th><th>Hành động</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || `<tr><td colspan="7">Không có SV chờ duyệt.</td></tr>`}</tbody>
        </table>
      </div>

      <h3 style="margin-top:2rem">Danh sách đề tài ĐÃ DUYỆT</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th><input type="checkbox" data-action="table-select-all" data-target-name="gv-guide-approved-sel" title="Chọn tất cả" /></th><th>Email SV</th><th>Đề tài</th><th>Lĩnh vực</th><th>File PDF BCTT</th><th>Trạng thái</th></tr>
          </thead>
          <tbody>${approvedHtml || `<tr><td colspan="6">Chưa có SV nào được duyệt.</td></tr>`}</tbody>
        </table>
      </div>

      <h3 style="margin-top:2rem">Sau hạn nộp KLTN — Turnitin</h3>
      <p style="font-size:0.88rem;color:var(--color-text-muted);margin-bottom:0.75rem">Cột Turnitin: chọn PDF rồi <strong>Upload file Turnitin</strong> (lưu cục bộ trên trình duyệt này). Không dùng chung file với biên bản mục Thư ký HĐ.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Email</th><th>Đề tài KLTN</th><th>File SV</th><th>Turnitin</th></tr>
          </thead>
          <tbody>${turnHtml || `<tr><td colspan="4">Chưa có SV KLTN trong danh sách.</td></tr>`}</tbody>
        </table>
      </div>

      <h3 style="margin-top:2rem">Form chấm điểm & điểm hướng dẫn</h3>
      <p style="font-size:0.88rem;color:var(--color-text-muted);margin-bottom:0.75rem">Cột form chấm điểm dùng link mặc định trong <code>config.js</code>. <strong>Điểm HD</strong> ở đây chỉ lưu cho mục Hướng dẫn, không ghi đè điểm ở mục Hội đồng.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th><input type="checkbox" data-action="table-select-all" data-target-name="gv-guide-council-sel" title="Chọn tất cả" /></th><th>SV</th><th>Đề tài</th><th>Form chấm điểm</th><th>Điểm HD</th><th></th></tr>
          </thead>
          <tbody>${gvGuideCouncilHtml || `<tr><td colspan="6">Chưa có dữ liệu.</td></tr>`}</tbody>
        </table>
      </div>

      <h3 style="margin-top:2rem">Biên bản hội đồng &amp; đồng ý chỉnh sửa (GVHD)</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-guide-revision-sel" title="Chọn tất cả" /></th>
              <th>Sinh viên</th>
              <th>Đề tài</th>
              <th>Biên bản hội đồng</th>
              <th>Biên bản giải trình</th>
              <th>Đồng ý chỉnh sửa</th>
            </tr>
          </thead>
          <tbody>${gvGuideRevisionHtml || `<tr><td colspan="6">Chưa có SV nộp bản chỉnh sửa.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});


// --- XỬ LÝ SỰ KIỆN NÚT BẤM CỦA GIẢNG VIÊN ---
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.getAttribute("data-action");
  const svEmail = btn.getAttribute("data-email");

  if (action === "gv-bctt-approve") {
    if (!confirm(`Bạn có chắc muốn duyệt đề tài cho sinh viên ${svEmail}?`)) return;
    
    // Lấy tên đề tài nếu GV có chỉnh sửa trong ô text
    const topicInput = document.getElementById(`topic-${svEmail.replace(/[@.]/g, "_")}`);
    const updatedTopic = topicInput ? topicInput.value : "";

    // Gửi lệnh cập nhật lên Google Sheets
    await updateStudentDataFromGv(svEmail, {
      bcttStatus: "approved", 
      bcttTopic: updatedTopic,
      kltnUnlocked: true // 
    });

    alert("Đã duyệt thành công! Sinh viên này hiện có thể đăng ký KLTN.");
    location.reload(); 
  }

  // 2. CHỨC NĂNG: GV TỪ CHỐI ĐỀ TÀI BCTT
  if (action === "gv-bctt-reject") {
    if (!confirm(`Từ chối đề tài của sinh viên ${svEmail}?`)) return;
    
    await updateStudentDataFromGv(svEmail, {
      bcttStatus: "rejected"
    });

    alert("Đã từ chối đề tài.");
    location.reload();
  }

});

/**
 * Hàm hỗ trợ: Gọi API lên Google Sheets để cập nhật dữ liệu cho 1 sinh viên bất kỳ
 */
async function updateStudentDataFromGv(targetEmail, partialData) {
  // Lấy dữ liệu hiện tại của sinh viên đó từ cache (đã load khi hiển thị bảng)
  const { getAllStudents } = await import("../../data/student-list.js");
  const { applyRemoteUserSnapshot } = await import("../../data/store.js");
  const allStudents = getAllStudents();
  const studentInfo = allStudents.find(s => s.email === targetEmail);
  
  if (!studentInfo) return alert("Không tìm thấy thông tin sinh viên!");

  // Trộn dữ liệu cũ và dữ liệu mới GV vừa duyệt
  const updatedData = { ...studentInfo.data, ...partialData };

  // Đẩy lên Google Sheets thông qua action saveUserData
  try {
    await pushToSheet("saveUserData", targetEmail, updatedData);
    applyRemoteUserSnapshot(targetEmail, partialData);
  } catch (err) {
    console.error("Lỗi mạng:", err);
  }
}