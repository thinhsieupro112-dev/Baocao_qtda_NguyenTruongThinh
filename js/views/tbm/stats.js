import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { escapeHtml, escapeAttr } from "../helpers.js";

function badgeBctt(s) {
  if (s === "passed" || s === "approved") return "badge--ok";
  if (s === "rejected") return "badge--no";
  return "badge--wait";
}

registerView("tbm-stats", () => {
  const rows = getAllStudents();
  const body = rows
    .map(
      (r) => `
      <tr>
        <td><input type="checkbox" name="tbm-stats-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.studentId)}</td>
        <td>${escapeHtml(r.data.bcttTopic)}</td>
        <td><span class="badge ${badgeBctt(r.data.bcttStatus)}">${escapeHtml(r.data.bcttStatus)}</span></td>
        <td>${r.data.revisionGvhdApproved ? "✓" : "—"}</td>
        <td>${r.data.revisionChairApproved ? "✓" : "—"}</td>
        <td>${escapeHtml(r.data.kltnFinalScore || "—")}</td>
      </tr>`
    )
    .join("");

  const total = rows.length;
  const passed = rows.filter((r) => r.data.bcttStatus === "passed").length;

  return `
    <section>
      <p>Tổng SV trong hệ thống (local): <strong>${total}</strong> — BCTT đạt: <strong>${passed}</strong></p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th><input type="checkbox" data-action="table-select-all" data-target-name="tbm-stats-sel" title="Chọn tất cả" /></th><th>Email</th><th>MSSV</th><th>Đề tài BCTT</th><th>BCTT</th><th>Duyệt sửa GVHD</th><th>Duyệt sửa CT</th><th>Điểm cuối</th>
            </tr>
          </thead>
          <tbody>${body || `<tr><td colspan="8">Chưa có SV.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});
