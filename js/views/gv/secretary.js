import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { filterStudentsForSecretaryRole } from "../../data/gv-filter.js";
import { gvEnsureRoleOrPlaceholder } from "../../data/gv-role-access.js";
import { escapeHtml, escapeAttr, idSafe, pdfLinksCell } from "../helpers.js";

function groupByCouncil(rows) {
  const map = new Map();
  for (const r of rows) {
    const key = String(r.data.defenseCouncil || "").trim() || "— Chưa gán tên HĐ —";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }
  const keys = [...map.keys()].sort((a, b) => a.localeCompare(b, "vi"));
  return keys.map((k) => ({ council: k, rows: map.get(k) }));
}

registerView("gv-secretary", (ctx) => {
  const denied = gvEnsureRoleOrPlaceholder(ctx, "secretary");
  if (denied) return denied;

  const all = filterStudentsForSecretaryRole(ctx, getAllStudents()).filter((r) => r.data.kltnTopic);

  const groups = groupByCouncil(all);

  const blocks = groups
    .map(({ council, rows }) => {
      const body = rows
        .map((r) => {
          const sid = idSafe(r.email);
          const d = r.data;
          const hdVal =
            String(d.kltnGvhdScore ?? "").trim() ||
            String(d.kltnGuideHdScore ?? "").trim();
          const pbVal = String(d.kltnGvpbScore ?? "").trim();
          const chairVal = String(d.kltnChairScore ?? "").trim();

          let memberNames = [];
          try {
            const parsed = JSON.parse(String(d.councilProposedMembersJson || "[]"));
            if (Array.isArray(parsed)) memberNames = parsed.map((x) => String(x || "").trim()).filter(Boolean);
          } catch {
            memberNames = [];
          }
          const chairName = String(d.councilChair || "").trim();
          const secName = String(d.committeeSecretary || "").trim();
          memberNames = memberNames.filter((n) => n && n !== chairName && n !== secName);

          let savedMemberScores = {};
          try {
            const parsedScores = JSON.parse(String(d.kltnCouncilMemberScoresJson || "{}"));
            if (parsedScores && typeof parsedScores === "object") savedMemberScores = parsedScores;
          } catch {
            savedMemberScores = {};
          }

          const memberScoreValues = memberNames
            .map((name) => String(savedMemberScores[name] ?? "").trim())
            .map((v) => parseFloat(String(v).replace(",", ".")))
            .filter((n) => Number.isFinite(n));
          const chairNum = parseFloat(String(chairVal).replace(",", "."));
          const councilNums = [chairNum, ...memberScoreValues].filter((n) => Number.isFinite(n));
          const councilAvgDisp =
            councilNums.length > 0
              ? (councilNums.reduce((a, b) => a + b, 0) / councilNums.length).toFixed(2)
              : "—";


          const minutesUpdatedAt = String(d.councilMinutesDraftUpdatedAt || "").trim();
          return `
      <tr>
        <td><input type="checkbox" name="gv-secretary-sel" value="${escapeAttr(r.email)}" /></td>
        <td>
          ${escapeHtml(r.email)}<br/>
          <span style="font-size:0.82em;color:var(--color-text-muted)">${escapeHtml(d.studentName || "")}</span>
        </td>
        <td>${escapeHtml(d.studentId || "—")}</td>
        <td>${escapeHtml(d.kltnTopic || "")}</td>
        <td><input type="number" step="0.1" id="sec-hd-${sid}" value="${escapeAttr(hdVal)}" style="width:5.5rem" readonly title="Điểm HD lấy tự động từ mục Hướng dẫn/GVHD" /></td>
        <td><input type="number" step="0.1" id="sec-pb-${sid}" value="${escapeAttr(pbVal)}" style="width:5.5rem" readonly title="Điểm PB lấy tự động từ mục Phản biện" /></td>
        <td><strong id="sec-final-${sid}">${councilAvgDisp}</strong><div style="font-size:0.75rem;color:var(--color-text-muted);margin-top:0.15rem">TB(Chủ tịch + thành viên HĐ)</div></td>
        <td style="vertical-align:top">
          <div style="font-size:0.88rem;line-height:1.35">
            <div><strong style="display:block;margin-bottom:0.18rem">Biên bản hội đồng</strong>${pdfLinksCell(d.councilMinutesFile, d.councilMinutesFileUrl, { svEmail: r.email, fileKey: "councilMinutesFile", local: d.councilMinutesFileLocal === true, viewOnly: true })}</div>
            <div style="margin-top:0.45rem"><strong style="display:block;margin-bottom:0.18rem">Biên bản giải trình</strong>${pdfLinksCell(d.kltnExplanationFile, d.kltnExplanationFileUrl, { svEmail: r.email, fileKey: "kltnExplanationFile", local: d.kltnExplanationFileLocal === true, viewOnly: true })}</div>
          </div>
          <div style="font-size:0.76rem;color:var(--color-text-muted);margin-top:0.3rem">${minutesUpdatedAt ? `Đã đồng bộ nội dung lúc: ${escapeHtml(minutesUpdatedAt)}` : "Nội dung biên bản sẽ được xử lý ngầm khi lưu điểm."}</div>
        </td>
        <td>
          <div style="display:flex;flex-direction:column;gap:0.35rem;align-items:flex-start">
            <button type="button" class="btn-sm primary" data-action="gv-secretary-save-scores" data-email="${escapeAttr(r.email)}">Lưu điểm</button>
          </div>
        </td>
      </tr>`;
        })
        .join("");

      const chairs = [...new Set(rows.map((x) => String(x.data.councilChair || "").trim()).filter(Boolean))];
      const secs = [...new Set(rows.map((x) => String(x.data.committeeSecretary || "").trim()).filter(Boolean))];
      const chairLine = chairs.length ? chairs.map((c) => escapeHtml(c)).join(", ") : "—";
      const secLine = secs.length ? secs.map((c) => escapeHtml(c)).join(", ") : "—";

      return `
      <h3 style="margin:1.5rem 0 0.6rem;font-size:1.05rem">Hội đồng: ${escapeHtml(council)}</h3>
      <p style="font-size:0.82rem;color:var(--color-text-muted);margin:0 0 0.5rem">
        Chủ tịch: ${chairLine} · Thư ký: ${secLine}
      </p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="gv-secretary-sel" title="Chọn tất cả" /></th>
              <th>SV</th><th>MSSV</th><th>Đề tài</th>
              <th>Điểm HD</th><th>Điểm PB</th><th>Điểm HĐ (Final)</th><th>Biên bản / Xem file</th><th>Lưu điểm</th>
            </tr>
          </thead>
          <tbody>${body || `<tr><td colspan="9">Chưa có dữ liệu.</td></tr>`}</tbody>
        </table>
      </div>`;
    })
    .join("");

  return `
    <section>
      ${blocks || `<p class="table-wrap" style="padding:1rem">Chưa có sinh viên KLTN trong danh sách của bạn.</p>`}
    </section>`;
});
