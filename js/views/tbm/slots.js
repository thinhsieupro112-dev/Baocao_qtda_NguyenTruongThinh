import { registerView } from "../registry.js";
import { getGvSlotRowsForTbm } from "../../data/tbm-store.js";
import { escapeHtml, escapeAttr, idSafe } from "../helpers.js";

registerView("tbm-slots", (ctx) => {
  const tbmField = ctx.linh_vuc || "";
  const slots = getGvSlotRowsForTbm(tbmField);
  const body = slots
    .map(
      (s) => `
      <tr>
        <td>${escapeHtml(s.name)}</td>
        <td>
          <input type="number" min="0" id="slot-cap-${idSafe(s.name)}" value="${s.capacity}" style="width:72px" />
          <button type="button" class="btn-sm" data-action="tbm-cap-edit" data-name="${escapeAttr(s.name)}">Cập nhật hạn ngạch</button>
        </td>
        <td><span class="badge ${s.approved ? "badge--ok" : "badge--wait"}">${s.approved ? "Đã mở slot" : "Chờ duyệt"}</span></td>
        <td>
          <button type="button" class="btn-sm primary" data-action="tbm-slot-toggle" data-name="${escapeAttr(s.name)}">${s.approved ? "Thu hồi" : "Duyệt mở slot"}</button>
        </td>
      </tr>`
    )
    .join("");

  const hint = tbmField
    ? `Bộ môn của bạn: <strong>${escapeHtml(tbmField)}</strong>. Danh sách GV lấy từ Google Sheet (getRealData / loginUsers).`
    : `Chưa có <code>linh_vuc</code> trên tài khoản Sheet — hiển thị toàn bộ GV từ Sheet.`;

  return `
    <section>
      <p style="font-size:0.9rem;color:var(--color-text-muted)">${hint} Hạn ngạch và trạng thái duyệt lưu trên trình duyệt.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Giảng viên</th><th>Hạn ngạch</th><th>Trạng thái</th><th></th></tr>
          </thead>
          <tbody>${body || `<tr><td colspan="4">Chưa có dữ liệu GV. Kiểm tra Web App trả về gvFullData / gvList hoặc dòng GV trong loginUsers.</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});
