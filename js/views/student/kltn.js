import { registerView } from "../registry.js";
import { loadUserData, saveUserData, canRegisterKltn } from "../../data/store.js";
import { syncAfterKltnSubmit } from "../../data/sheets-sync.js";
import { escapeHtml } from "../helpers.js";
import { getSession } from "../../auth/session.js";
import { effectiveStudentSheetLinhVuc } from "../../data/student-sheet-field.js";
import {
  canUploadKltnRevisedSupplement,
  workflowHintKltnRevised,
} from "../../data/workflow-gates.js";

registerView("sv-kltn", (ctx) => {
  const d = loadUserData(ctx.email);
  const ok = canRegisterKltn(d);
  if (!ok) {
    return `
      <section class="view-placeholder">
        <p>Bạn cần <strong>đạt BCTT</strong> trước. Trạng thái BCTT: <code>${escapeHtml(d.bcttStatus)}</code>.</p>
      </section>`;
  }

  const studyF = effectiveStudentSheetLinhVuc(ctx, d);
  const fieldDisp = studyF || d.kltnField || d.bcttField || "";

  return `
    <section>
      <p style="font-size:0.9rem;color:var(--color-text-muted)">GVHD gợi ý từ BCTT: <strong>${escapeHtml(d.bcttSupervisor) || "—"}</strong></p>
      <form id="form-kltn" class="form-grid" style="max-width:560px;margin-top:1rem">
        <div class="field">
          <label for="kltn-topic">Tên đề tài</label>
          <input id="kltn-topic" name="topic" type="text" value="${escapeHtml(d.kltnTopic)}" required />
        </div>
        <div class="field">
          <label for="kltn-field">Lĩnh vực (cột linh_vuc trên Google Sheet / BCTT)</label>
          <input id="kltn-field" name="field" type="text" value="${escapeHtml(fieldDisp)}" readonly style="background:var(--color-bg-muted, #f5f5f5)" />
        </div>
        <div class="field">
          <label for="kltn-sv">Giảng viên hướng dẫn</label>
          <input id="kltn-sv" name="supervisor" type="text" value="${escapeHtml(d.kltnSupervisor || d.bcttSupervisor)}" />
        </div>
        <div class="field">
          <label for="kltn-slot">Cụm / nhóm bảo vệ</label>
          <input id="kltn-slot" name="slot" type="text" value="${escapeHtml(d.kltnSlot)}" placeholder="VD: Cụm sáng thứ 6" />
        </div>
        <div class="toolbar">
          <button type="submit" class="btn-sm primary">Gửi đăng ký KLTN</button>
        </div>
      </form>
      <hr style="margin:1.5rem 0;border:none;border-top:1px solid var(--color-border)" />
      <h3>Nộp bài KLTN &amp; bản sửa sau hội đồng</h3>
      <div class="form-grid" style="max-width:560px">
        <div class="field">
          <label>Bài KLTN (PDF)</label>
          <input type="file" accept=".pdf,application/pdf" data-sv-file="kltnFile" />
          <small>${escapeHtml(d.kltnFile) || "Chưa có"}</small>
        </div>
        ${
          canUploadKltnRevisedSupplement(d)
            ? `<div class="field">
          <label>Bản đã chỉnh sửa sau bảo vệ (PDF)</label>
          <input type="file" accept=".pdf,application/pdf" data-sv-file="kltnFileRevised" />
          <small>${escapeHtml(d.kltnFileRevised) || "Chưa có"}</small>
        </div>`
            : `<div class="field"><p style="font-size:0.88rem;color:var(--color-text-muted);margin:0">${workflowHintKltnRevised()}</p></div>`
        }
      </div>
    </section>`;
});

document.addEventListener("submit", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || form.id !== "form-kltn") return;
  e.preventDefault();
  const email = window.__DASHBOARD_EMAIL__;
  if (!email) return;
  const prev = loadUserData(email);
  if (!canRegisterKltn(prev)) return;
  const sess = getSession();
  const kltnFieldVal =
    effectiveStudentSheetLinhVuc({ linh_vuc: sess?.linh_vuc }, prev) ||
    String(form.field.value || "").trim() ||
    String(prev.bcttField || "").trim();
  const data = {
    ...prev,
    kltnTopic: form.topic.value.trim(),
    kltnField: kltnFieldVal,
    kltnSupervisor: form.supervisor.value.trim(),
    kltnSlot: form.slot.value.trim(),
    kltnUnlocked: true,
    kltnStatus: "registered",
  };
  saveUserData(email, data);
  syncAfterKltnSubmit(email, data).catch(() => {});
  alert("Đã lưu đăng ký KLTN.");
});
