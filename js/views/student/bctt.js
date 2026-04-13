import { registerView } from "../registry.js";
import { loadUserData, saveUserData } from "../../data/store.js";
import { syncAfterBcttSubmit } from "../../data/sheets-sync.js";
import { escapeHtml, escapeAttr } from "../helpers.js";
import { APPS_SCRIPT_WEB_APP_URL } from "../../config.js";
import { getSession } from "../../auth/session.js";
import { effectiveStudentSheetLinhVuc } from "../../data/student-sheet-field.js";

let lecturersCache = [];
let isDataLoaded = false;

async function fetchLecturers() {
  try {
    const res = await fetch(`${APPS_SCRIPT_WEB_APP_URL}?action=lecturers`);
    const json = await res.json();
    if (json.ok) {
      lecturersCache = json.lecturers;
      isDataLoaded = true;
      refreshBcttDropdowns();
    }
  } catch (err) {
    console.error("Không thể tải danh sách giảng viên:", err);
  }
}

function refreshBcttDropdowns() {
  const fieldSelect = document.getElementById("bctt-field");
  if (!fieldSelect) return;

  const studyField = String(fieldSelect.dataset.studyField || "").trim();
  const currentField =
    studyField || String(fieldSelect.dataset.savedValue || "").trim();

  if (studyField) {
    fieldSelect.innerHTML = `<option value="${escapeAttr(studyField)}" selected>${escapeHtml(studyField)}</option>`;
    fieldSelect.disabled = true;
    updateGvSelect(studyField);
    return;
  }

  fieldSelect.disabled = false;
  const fields = [...new Set(lecturersCache.map((g) => g.linh_vuc).filter(Boolean))];

  fieldSelect.innerHTML =
    '<option value="">— Chọn Lĩnh vực —</option>' +
    fields
      .map(
        (f) =>
          `<option value="${escapeAttr(f)}" ${f === currentField ? "selected" : ""}>${escapeHtml(f)}</option>`
      )
      .join("");

  if (currentField) {
    updateGvSelect(currentField);
  }
}

function updateGvSelect(fieldValue) {
  const gvSelect = document.getElementById("bctt-sv");
  if (!gvSelect) return;

  const savedGv = gvSelect.dataset.savedGv || "";

  const filtered = lecturersCache.filter((g) => g.linh_vuc === fieldValue);

  gvSelect.innerHTML =
    '<option value="">— Chọn Giảng viên —</option>' +
    filtered
      .map(
        (g) =>
          `<option value="${escapeAttr(g.ho_ten)}" data-email="${escapeAttr(g.email || "")}" ${g.ho_ten === savedGv ? "selected" : ""}>${escapeHtml(g.ho_ten)}</option>`
      )
      .join("");
}

fetchLecturers();

registerView("sv-bctt", (ctx) => {
  const d = loadUserData(ctx.email);
  const studyF = effectiveStudentSheetLinhVuc(ctx, d);

  setTimeout(refreshBcttDropdowns, 100);

  return `
    <section>
      <p style="color:var(--color-text-muted);font-size:0.9rem">Hoàn thành BCTT trước khi đăng ký KLTN.</p>
      ${
        studyF
          ? `<p style="font-size:0.85rem;color:var(--color-text-muted);margin-top:0.5rem"><strong>Lĩnh vực</strong> theo cột <code>linh_vuc</code> trên Google Sheet (đăng nhập / đồng bộ khi mở bảng điều khiển).</p>`
          : `<p style="font-size:0.88rem;color:var(--color-text-muted);margin-top:0.5rem">Chưa có <code>linh_vuc</code> trên Sheet cho tài khoản này — chọn lĩnh vực bên dưới hoặc nhờ TBM cập nhật Sheet.</p>`
      }
      
      <form id="form-bctt" class="form-grid" style="max-width:560px;margin-top:1rem">
        <div class="field form-grid cols-2">
          <div>
            <label for="bctt-topic">Tên đề tài</label>
            <input id="bctt-topic" name="topic" type="text" value="${escapeHtml(d.bcttTopic)}" required />
          </div>
          <div>
            <label for="bctt-field">Lĩnh vực</label>
            <select id="bctt-field" name="field" data-saved-value="${escapeAttr(d.bcttField)}" data-study-field="${escapeAttr(studyF)}" required>
              <option value="">Đang tải...</option>
            </select>
          </div>
        </div>
        
        <div class="field">
          <label for="bctt-sv">Giảng viên hướng dẫn</label>
          <select id="bctt-sv" name="supervisor" data-saved-gv="${escapeAttr(d.bcttSupervisor)}" required>
            <option value="">Chọn lĩnh vực trước</option>
          </select>
        </div>

        <div class="field">
          <label for="bctt-period">Thời gian thực tập</label>
          <input id="bctt-period" name="period" type="text" placeholder="VD: HK2 2025-2026" value="${escapeHtml(d.bcttPeriod)}" required />
        </div>
        
        <div class="toolbar">
          <button type="submit" class="btn-sm primary">Gửi đăng ký</button>
        </div>
      </form>

      <hr style="margin:1.5rem 0;border:none;border-top:1px solid var(--color-border)" />
      <h3>Nộp file (PDF)</h3>
      <div class="form-grid" style="max-width:560px">
        <div class="field">
          <label>Báo cáo BCTT</label>
          <input type="file" accept=".pdf,application/pdf" data-sv-file="bcttReportFile" />
          <small>${escapeHtml(d.bcttReportFile) || "Chưa có"}</small>
        </div>
        <div class="field">
          <label>Phiếu xác nhận thực tập</label>
          <input type="file" accept=".pdf,application/pdf" data-sv-file="bcttConfirmFile" />
          <small>${escapeHtml(d.bcttConfirmFile) || "Chưa có"}</small>
        </div>
      </div>
    </section>`;
});

document.addEventListener("change", (e) => {
  if (e.target && e.target.id === "bctt-field" && !e.target.disabled) {
    updateGvSelect(e.target.value);
  }
});

document.addEventListener("submit", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || form.id !== "form-bctt") return;
  e.preventDefault();
  const email = window.__DASHBOARD_EMAIL__;
  if (!email) return;
  const fd = new FormData(form);
  const d = loadUserData(email);
  const sess = getSession();
  const bcttFieldVal =
    effectiveStudentSheetLinhVuc({ linh_vuc: sess?.linh_vuc }, d) ||
    String(fd.get("field") || "").trim();

  const svSelect = document.getElementById("bctt-sv");
  const selectedOption = svSelect?.options?.[svSelect.selectedIndex];
  const gvEmail = selectedOption?.getAttribute("data-email") || "";

  const data = {
    ...d,
    bcttTopic: String(fd.get("topic") || "").trim(),
    bcttField: bcttFieldVal,
    bcttSupervisor: String(fd.get("supervisor") || "").trim(),
    bcttSupervisorEmail: gvEmail,
    bcttPeriod: String(fd.get("period") || "").trim(),
    bcttStatus: "pending",
    kltnUnlocked: false,
  };

  saveUserData(email, data);
  syncAfterBcttSubmit(email, data).catch(() => {});
  alert("Đã lưu đăng ký BCTT thành công.");
  location.reload();
});
