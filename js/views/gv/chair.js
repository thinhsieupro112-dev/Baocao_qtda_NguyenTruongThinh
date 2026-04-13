import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { filterStudentsForCouncilChairRole } from "../../data/gv-filter.js";
import { gvEnsureRoleOrPlaceholder } from "../../data/gv-role-access.js";
import {
  escapeHtml,
  escapeAttr,
  idSafe,
  pdfLinksCell,
  gvGuideTurnitinLinksCell,
} from "../helpers.js";

registerView("gv-chair", (ctx) => {
  const denied = gvEnsureRoleOrPlaceholder(ctx, "chair");
  if (denied) return denied;

  const rows = filterStudentsForCouncilChairRole(ctx, getAllStudents()).filter(
    (r) => r.data.kltnFileRevised
  );

  const body = rows
    .map((r) => {
      const d = r.data;
      const gvhdOk = !!d.revisionGvhdApproved;
      const chairApproved = !!d.revisionChairApproved;
      const gvhdBadge = gvhdOk
        ? `<span class="badge badge--ok">Yes</span>`
        : `<span class="badge badge--no">No</span>`;
      const duyetDisabled =
        !gvhdOk || chairApproved
          ? ` disabled title="${!gvhdOk ? "GVHD chưa chọn Yes ở mục Hướng dẫn — không thể duyệt" : "Đã ghi nhận duyệt"}"`
          : "";
      return `
      <tr>
        <td><input type="checkbox" name="gv-chair-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(d.kltnTopic)}</td>
        <td>${pdfLinksCell(d.kltnFile, d.kltnFileUrl, { svEmail: r.email, fileKey: "kltnFile", local: d.kltnFileLocal === true })}</td>
        <td>${gvGuideTurnitinLinksCell(d, r.email, { viewOnly: true })}</td>
        <td>${pdfLinksCell(d.kltnExplanationFile, d.kltnExplanationFileUrl, { svEmail: r.email, fileKey: "kltnExplanationFile", local: d.kltnExplanationFileLocal === true, viewOnly: true })}</td>
        <td>${gvhdBadge}</td>
        <td>
          <div style="font-size:0.88rem;margin-bottom:0.4rem;line-height:1.4">
            <strong>Chủ tịch HĐ:</strong>
            ${
              chairApproved
                ? `<span class="badge badge--ok" style="margin-left:0.35rem">Đã duyệt</span>`
                : `<span class="badge badge--wait" style="margin-left:0.35rem">Chưa duyệt</span>`
            }
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem">
            <button type="button" class="btn-sm primary" data-action="gv-revision-chair" data-email="${escapeAttr(r.email)}" data-approve="1"${duyetDisabled}>Duyệt</button>
            <button type="button" class="btn-sm" data-action="gv-revision-chair" data-email="${escapeAttr(r.email)}" data-approve="0">Không duyệt</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");

  const afterRevisionBody = rows
    .map((r) => {
      const d = r.data;
      const scoreTitle = "Điểm chủ tịch sau chỉnh sửa — đồng bộ SV / Sheet";
      return `
      <tr>
        <td><input type="checkbox" name="gv-chair-rev-sel" value="${escapeAttr(r.email)}" /></td>
        <td>
          ${escapeHtml(r.email)}<br/>
          <span style="font-size:0.82em;color:var(--color-text-muted)">${escapeHtml(d.studentName || "")}</span>
        </td>
        <td>${pdfLinksCell(d.kltnFileRevised, d.kltnFileRevisedUrl, { svEmail: r.email, fileKey: "kltnFileRevised", local: d.kltnFileRevisedLocal === true, viewOnly: true })}</td>
        <td>${pdfLinksCell(d.councilMinutesFile, d.councilMinutesFileUrl, { svEmail: r.email, fileKey: "councilMinutesFile", local: d.councilMinutesFileLocal === true, viewOnly: true })}</td>
        <td>
          <input type="number" step="0.1" id="chair-rev-score-${idSafe(r.email)}" value="${escapeAttr(d.kltnChairScoreRevision ?? "")}" style="width:5.5rem" title="${escapeAttr(scoreTitle)}" />
          <div style="margin-top:0.35rem">
            <button type="button" class="btn-sm primary" data-action="gv-revision-chair-score-save" data-email="${escapeAttr(r.email)}">Lưu điểm</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");

  return `
    <section>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-chair-sel" title="Chọn tất cả" /></th>
              <th>SV</th>
              <th>Đề tài</th>
              <th>File SV</th>
              <th>Turnitin</th>
              <th>Biên bản hội đồng</th>
              <th>Trạng thái duyệt (GVHD)</th>
              <th>Duyệt chỉnh sửa</th>
            </tr>
          </thead>
          <tbody>${body || `<tr><td colspan="8">Chưa có SV nộp bản sửa.</td></tr>`}</tbody>
        </table>
      </div>

      <h3 style="margin-top:2rem">Sau chỉnh sửa</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-chair-rev-sel" title="Chọn tất cả" /></th>
              <th>Danh sách sinh viên</th>
              <th>File chỉnh sửa</th>
              <th>Biên bản giải trình</th>
              <th>Điểm chủ tịch</th>
            </tr>
          </thead>
          <tbody>${afterRevisionBody || `<tr><td colspan="5">Chưa có SV nộp bản sửa.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});
