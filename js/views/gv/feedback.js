import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { filterStudentsForGvpb } from "../../data/gv-filter.js";
import { gvEnsureRoleOrPlaceholder } from "../../data/gv-role-access.js";
import {
  escapeHtml,
  escapeAttr,
  idSafe,
  pdfLinksCell,
  gvGuideTurnitinLinksCell,
  gvSharedScoringFormCellHtml,
} from "../helpers.js";
import { formatGvpbPbScoreForDisplay } from "../../data/gvpb-rubric.js";

registerView("gv-feedback", (ctx) => {
  const denied = gvEnsureRoleOrPlaceholder(ctx, "feedback");
  if (denied) return denied;

  const rows = filterStudentsForGvpb(ctx, getAllStudents());

  const scoringFormCellHtml = gvSharedScoringFormCellHtml();

  const body = rows
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="gv-feedback-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.kltnTopic)}</td>
        <td>${pdfLinksCell(r.data.kltnFile, r.data.kltnFileUrl, { svEmail: r.email, fileKey: "kltnFile", local: r.data.kltnFileLocal === true })}</td>
        <td>${gvGuideTurnitinLinksCell(r.data, r.email)}</td>
        <td>${scoringFormCellHtml}</td>
        <td>
          <div class="fb-comment-cell">
            <button type="button" class="btn-sm" data-action="gv-gvpb-rubric-open" data-email="${escapeAttr(r.email)}">Bảng tiêu chí (TC1–TC10)</button>
            <textarea id="fb-cmt-${idSafe(r.email)}" rows="2" style="width:100%">${escapeHtml(r.data.gvFeedbackComment)}</textarea>
          </div>
        </td>
        <td>${escapeHtml(formatGvpbPbScoreForDisplay(r.data.gvpbRubric, r.data.kltnGvpbScore))}</td>
        <td><button type="button" class="btn-sm primary" data-action="gv-feedback-save" data-email="${escapeAttr(r.email)}">Lưu</button></td>
      </tr>`
    )
    .join("");

  const revRows = rows.filter((r) => r.data.kltnFileRevised);
  const revHtml = revRows
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="gv-feedback-rev-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.kltnTopic)}</td>
        <td>${pdfLinksCell(r.data.kltnFileRevised, r.data.kltnFileRevisedUrl, { svEmail: r.email, fileKey: "kltnFileRevised", local: r.data.kltnFileRevisedLocal === true })}</td>
        <td>${gvGuideTurnitinLinksCell(r.data, r.email)}</td>
        <td>
          <button type="button" class="btn-sm primary" data-action="gv-revision-gvhd" data-email="${escapeAttr(r.email)}" data-approve="1">Đồng ý sửa</button>
          <button type="button" class="btn-sm" data-action="gv-revision-gvhd" data-email="${escapeAttr(r.email)}" data-approve="0">Không</button>
        </td>
      </tr>`
    )
    .join("");

  return `
    <section>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-feedback-sel" title="Chọn tất cả" /></th><th>SV</th><th>Đề tài</th><th>File SV</th><th>Turnitin</th><th>Form chấm điểm</th><th>Nhận xét</th><th>Điểm PB</th><th></th>
            </tr>
          </thead>
          <tbody>${body || `<tr><td colspan="9">Chưa có đăng ký KLTN.</td></tr>`}</tbody>
        </table>
      </div>
      <h3 style="margin-top:1.5rem">GVHD — đồng ý chỉnh sửa sau bảo vệ</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th><input type="checkbox" data-action="table-select-all" data-target-name="gv-feedback-rev-sel" title="Chọn tất cả" /></th><th>SV</th><th>Đề tài</th><th>File sửa</th><th>Turnitin</th><th>Hành động</th></tr>
          </thead>
          <tbody>${revHtml || `<tr><td colspan="6">Chưa có bản sửa.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});
