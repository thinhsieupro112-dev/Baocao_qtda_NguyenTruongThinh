import { registerView } from "../registry.js";
import { loadUserData } from "../../data/store.js";
import { escapeHtml, escapeAttr } from "../helpers.js";
import { effectiveStudentSheetLinhVuc } from "../../data/student-sheet-field.js";
import { APPS_SCRIPT_WEB_APP_URL } from "../../config.js";

let lecturersCache = [];

async function fetchLecturersForGeneral() {
  const base = String(APPS_SCRIPT_WEB_APP_URL || "").trim();
  if (!base) return;
  try {
    const sep = base.includes("?") ? "&" : "?";
    const res = await fetch(`${base}${sep}action=lecturers`);
    const json = await res.json();
    if (json.ok && Array.isArray(json.lecturers)) {
      lecturersCache = json.lecturers;
      refreshStudyFieldSelect();
    }
  } catch (err) {
    console.error("Không tải danh sách lĩnh vực:", err);
  }
}

function refreshStudyFieldSelect() {
  const sel = document.getElementById("sv-study-field");
  if (!sel) return;
  const sheetLocked = String(sel.dataset.sheetLocked || "").trim() === "1";
  if (sheetLocked) return;
  const saved = String(sel.dataset.savedValue || "").trim();
  const fields = [...new Set(lecturersCache.map((g) => g.linh_vuc).filter(Boolean))];
  sel.innerHTML =
    '<option value="">— Chọn lĩnh vực đang theo học —</option>' +
    fields
      .map(
        (f) =>
          `<option value="${escapeAttr(f)}" ${f === saved ? "selected" : ""}>${escapeHtml(f)}</option>`
      )
      .join("");
}

fetchLecturersForGeneral();

registerView("sv-general", (ctx) => {
  const d = loadUserData(ctx.email);
  const sheetLv = effectiveStudentSheetLinhVuc(ctx, d);
  const studyDisp = sheetLv || String(d.bcttField || d.kltnField || "").trim() || "—";
  const firstTime = !d.studentName || !d.studentId;
  const btnLabel = firstTime ? "Đăng ký thông tin" : "Cập nhật thông tin";
  setTimeout(refreshStudyFieldSelect, 120);

  const studyFieldBlock = sheetLv
    ? `<div class="field">
            <label>Lĩnh vực (Google Sheet — linh_vuc)</label>
            <p style="margin:0;padding:0.5rem 0;font-weight:600">${escapeHtml(sheetLv)}</p>
            <input type="hidden" id="sv-study-field" name="studentStudyField" data-sheet-locked="1" data-saved-value="${escapeAttr(sheetLv)}" value="${escapeAttr(sheetLv)}" />
            <small style="display:block;margin-top:0.25rem;color:var(--color-text-muted)">Giá trị lấy từ Sheet khi đăng nhập / mở dashboard; BCTT/KLTN dùng cùng lĩnh vực này. Muốn sửa — cập nhật cột <code>linh_vuc</code> trên Sheet.</small>
          </div>`
    : `<div class="field">
            <label for="sv-study-field">Lĩnh vực đang theo học</label>
            <select id="sv-study-field" name="studentStudyField" data-saved-value="${escapeAttr(d.studentStudyField || "")}" required>
              <option value="">Đang tải...</option>
            </select>
            <small style="display:block;margin-top:0.25rem;color:var(--color-text-muted)">Chưa có <code>linh_vuc</code> trên Sheet — chọn theo danh sách GV (đồng bộ với BCTT/KLTN khi lưu).</small>
          </div>`;

  return `
    <section>
      <div class="panel">
        <p><strong>Email đăng nhập:</strong> ${escapeHtml(ctx.email)}</p>
        <p><strong>Họ tên:</strong> ${d.studentName ? escapeHtml(d.studentName) : "—"}</p>
        <p><strong>MSSV:</strong> ${d.studentId ? escapeHtml(d.studentId) : "—"}</p>
        <p><strong>Lĩnh vực đang theo học:</strong> ${escapeHtml(studyDisp)}</p>
        <p><strong>Điện thoại:</strong> ${d.phone ? escapeHtml(d.phone) : "—"}</p>
        <p style="margin: 0.75rem 0 0.25rem">
          <button type="button" class="btn-sm primary" data-action="sv-account-toggle">${btnLabel}</button>
        </p>
        <div id="sv-account-form-inline" style="display:none;margin-top:1rem">
          <form id="form-sv-account" class="form-grid" style="max-width:520px">
            <div class="field">
              <label for="studentName">Họ và tên</label>
              <input id="studentName" name="studentName" type="text" value="${escapeHtml(d.studentName)}" required />
            </div>
            <div class="field">
              <label for="studentId">MSSV</label>
              <input id="studentId" name="studentId" type="text" value="${escapeHtml(d.studentId)}" required />
            </div>
            ${studyFieldBlock}
            <div class="field">
              <label for="phone">Điện thoại</label>
              <input id="phone" name="phone" type="text" value="${escapeHtml(d.phone)}" placeholder="VD: 09xxxxxxxx" />
            </div>
            <div class="toolbar">
              <button type="submit" class="btn-sm primary">Lưu thông tin</button>
            </div>
          </form>
        </div>
        <p style="color:var(--color-text-muted);font-size:0.9rem;margin-top:0.75rem">
          ${sheetLv ? "Lĩnh vực BCTT/KLTN khớp <strong>linh_vuc</strong> trên Google Sheet." : "Chọn <strong>lĩnh vực</strong> trước khi đăng ký BCTT/KLTN (khi Sheet đã có <code>linh_vuc</code> thì hệ thống khóa theo Sheet)."}
        </p>
      </div>
    </section>`;
});
