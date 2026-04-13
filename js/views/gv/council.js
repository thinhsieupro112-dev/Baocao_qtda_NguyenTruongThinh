import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { filterStudentsForCouncilRole } from "../../data/gv-filter.js";
import { gvEnsureRoleOrPlaceholder } from "../../data/gv-role-access.js";
import {
  escapeHtml,
  escapeAttr,
  idSafe,
  pdfLinksCell,
} from "../helpers.js";

registerView("gv-council", (ctx) => {
  const denied = gvEnsureRoleOrPlaceholder(ctx, "council");
  if (denied) return denied;

  const rows = filterStudentsForCouncilRole(ctx, getAllStudents()).filter(
    (r) => r.data.kltnTopic
  );

  const meName = String(ctx.name || "").trim();

  const body = rows
    .map((r) => {
      const d = r.data || {};
      let savedMemberScores = {};
      try {
        const parsed = JSON.parse(String(d.kltnCouncilMemberScoresJson || "{}"));
        if (parsed && typeof parsed === "object") savedMemberScores = parsed;
      } catch {
        savedMemberScores = {};
      }
      const myScore = String(savedMemberScores[meName] ?? "").trim();
      return `
      <tr>
        <td><input type="checkbox" name="gv-council-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(d.kltnTopic)}</td>
        <td>${pdfLinksCell(d.kltnFile, d.kltnFileUrl, { svEmail: r.email, fileKey: "kltnFile", local: d.kltnFileLocal === true })}</td>
        <td><input type="number" step="0.1" id="council-member-${idSafe(r.email)}" value="${escapeAttr(myScore)}" style="width:80px" title="Điểm của thành viên hội đồng hiện tại" /></td>
        <td><button type="button" class="btn-sm primary" data-action="gv-council-save" data-email="${escapeAttr(r.email)}">Lưu điểm</button></td>
      </tr>`;
    })
    .join("");

  const chairHint = String(ctx.name || "").trim()
    ? `<p style="font-size:0.88rem;color:var(--color-text-muted);margin:0 0 0.75rem">Danh sách theo vai trò <strong>Hội đồng</strong> (họ tên «${escapeHtml(ctx.name)}» khớp phân công TBM): gồm <strong>Chủ tịch</strong> và <strong>thành viên hội đồng</strong> đã được chốt. Phân công tại <strong>Phân công HĐ</strong>.</p>`
    : `<p style="font-size:0.88rem;color:var(--color-text-muted);margin:0 0 0.75rem">Cần có <strong>họ tên</strong> trên Sheet đăng nhập trùng phân công hội đồng (Chủ tịch hoặc thành viên) do TBM gán. Thành lập hội đồng tại <strong>Phân công HĐ</strong>.</p>`;

  return `
    <section>
      ${chairHint}
      <p style="font-size:0.88rem;color:var(--color-text-muted);margin:0 0 0.75rem">Bảng thành viên hội đồng: chỉ nhập <strong>điểm của chính thành viên đang đăng nhập</strong>. Điểm Chủ tịch nhập ở mục <strong>Chủ tịch</strong>. Điểm Final do Thư ký tự động tính trung bình từ các điểm đã lưu.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th><input type="checkbox" data-action="table-select-all" data-target-name="gv-council-sel" title="Chọn tất cả" /></th><th>SV</th><th>Đề tài</th><th>File SV</th><th>Điểm của thành viên</th><th></th></tr>
          </thead>
          <tbody>${body || `<tr><td colspan="6">Chưa có dữ liệu.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});
