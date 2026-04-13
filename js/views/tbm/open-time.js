import { registerView } from "../registry.js";
import { escapeAttr, escapeHtml } from "../helpers.js";
import {
  addFieldKltnOpenTime,
  buildKltnSlotLabel,
  getFieldKltnOpenTimes,
  removeFieldKltnOpenTime,
} from "../../data/tbm-store.js";

registerView("tbm-open-time", (ctx) => {
  const field = String(ctx.linh_vuc || "").trim();
  const items = getFieldKltnOpenTimes(field);

  const rows = items
    .map((x, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(buildKltnSlotLabel(x) || "—")}</td>
        <td>
          <button type="button" class="btn-sm" data-action="tbm-kltn-open-remove" data-id="${escapeAttr(x.id)}">Xóa</button>
        </td>
      </tr>`)
    .join("");

  return `
    <section>
      <p style="font-size:0.9rem;color:var(--color-text-muted);margin:0 0 0.85rem">
        Mục này chỉ áp dụng cho sinh viên thuộc lĩnh vực <strong>${escapeHtml(field || "(chưa có lĩnh vực)")}</strong> của TBM hiện tại.
        Dữ liệu lưu dạng <strong>danh sách</strong> để sinh viên có nhiều lựa chọn trong <strong>Đợt / thời gian bảo vệ</strong>.
      </p>

      <div class="panel" style="max-width:760px">
        <form id="form-tbm-open-time" class="form-grid">
          <div class="field">
            <label for="tbm-open-term">Thời gian mở ĐKi KLTN</label>
            <input id="tbm-open-term" name="term" type="text" placeholder="VD: HK2 - 2027" required />
          </div>

          <div class="field">
            <label for="tbm-open-place">Địa điểm: phòng</label>
            <input id="tbm-open-place" name="place" type="text" placeholder="VD: A3-403" required />
          </div>

          <div class="field">
            <label for="tbm-open-submit">Hạn nộp (... kể từ ngày ĐKi)</label>
            <input id="tbm-open-submit" name="submitDeadline" type="text" placeholder="VD: 14 ngày" required />
          </div>

          <div class="field">
            <label for="tbm-open-revise">Hạn chỉnh sửa (... tuần sau hạn nộp)</label>
            <input id="tbm-open-revise" name="revisionDeadline" type="text" placeholder="VD: 2 tuần" required />
          </div>

          <div class="toolbar">
            <button type="submit" class="btn-sm primary">Thêm mốc thời gian</button>
          </div>
        </form>
      </div>

      <div class="panel" style="margin-top:1rem;max-width:760px">
        <h3 style="margin-top:0">Danh sách đồng bộ sang sinh viên</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>#</th><th>Tùy chọn Đợt / thời gian bảo vệ</th><th></th></tr>
            </thead>
            <tbody>${rows || `<tr><td colspan="3">Chưa có dữ liệu.</td></tr>`}</tbody>
          </table>
        </div>
      </div>
    </section>`;
});


document.addEventListener("submit", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || form.id !== "form-tbm-open-time") return;
  e.preventDefault();

  const field = String(window.__DASHBOARD_LINH_VUC__ || "").trim();
  if (!field) {
    alert("Không xác định được lĩnh vực TBM.");
    return;
  }

  const fd = new FormData(form);
  addFieldKltnOpenTime(field, {
    term: String(fd.get("term") || "").trim(),
    place: String(fd.get("place") || "").trim(),
    submitDeadline: String(fd.get("submitDeadline") || "").trim(),
    revisionDeadline: String(fd.get("revisionDeadline") || "").trim(),
  });

  alert("Đã thêm mốc thời gian ĐKi KLTN.");
  location.reload();
});


document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action='tbm-kltn-open-remove']");
  if (!btn) return;
  const field = String(window.__DASHBOARD_LINH_VUC__ || "").trim();
  const id = String(btn.getAttribute("data-id") || "").trim();
  if (!field || !id) return;
  removeFieldKltnOpenTime(field, id);
  location.reload();
});
