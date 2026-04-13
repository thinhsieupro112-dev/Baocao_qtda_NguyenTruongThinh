import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { pushToSheet } from "../../data/sheets-sync.js";
import { escapeHtml, escapeAttr } from "../helpers.js";

/**
 * Hàm tạo danh sách <option> Giảng viên
 * @param {string} selectedName - Tên GV đã chọn trước đó
 * @param {string} tbmField - Lĩnh vực (Bộ môn) của TBM để lọc
 */
function getGvOptions(selectedName = "", tbmField = "") {
  // Lấy danh sách GV đầy đủ (kèm bộ môn) từ window
  const allGvData = window.__REAL_GV_FULL_DATA__ || [];
  
  // 🟢 LỌC: Chỉ lấy những GV có cùng lĩnh vực với TBM
  const filteredGvs = allGvData.filter(gv => gv.linh_vuc === tbmField);

  if (allGvData.length === 0) return '<option value="">(Đang tải dữ liệu...)</option>';
  if (filteredGvs.length === 0) return '<option value="">(Bộ môn chưa có GV)</option>';
  
  return '<option value="">— Chọn GVPB —</option>' + 
    filteredGvs.map(gv => `
      <option value="${escapeAttr(gv.ho_ten)}" ${gv.ho_ten === selectedName ? 'selected' : ''}>
        ${escapeHtml(gv.ho_ten)}
      </option>
    `).join("");
}

registerView("tbm-assign-pb", (ctx) => {
  // Lấy lĩnh vực (Bộ môn) của TBM đang đăng nhập
  const tbmField = ctx.linh_vuc || ""; 
  
  // Lọc danh sách sinh viên: Chỉ hiện SV thuộc bộ môn của TBM và đã có đề tài KLTN
  const allStudents = getAllStudents();
  const rows = allStudents.filter((r) => {
    if (!r.data.kltnTopic) return false;
    const svField = (r.data.kltnField || r.data.bcttField || "").trim();
    if (!tbmField) return true;
    return svField === tbmField;
  });

  // Cơ chế bám đuổi nếu data tải chậm
  if (!window.__REAL_GV_FULL_DATA__ || window.__REAL_GV_FULL_DATA__.length === 0) {
    setTimeout(() => {
      const selects = document.querySelectorAll('select[data-type="gv-pb-select"]');
      selects.forEach(sel => {
        const saved = sel.dataset.saved || "";
        sel.innerHTML = getGvOptions(saved, tbmField);
      });
    }, 1000);
  }

  const body = rows.map((r) => {
    const safeId = r.email.replace(/[@.]/g, "_");
    const savedReviewer = r.data.gvpbName || r.data.kltnReviewerEmail || "";

    return `
      <tr>
        <td><input type="checkbox" name="tbm-assign-pb-sel" value="${escapeAttr(r.email)}" /></td>
        <td>${escapeHtml(r.email)}</td>
        <td>${escapeHtml(r.data.kltnTopic)}</td>
        <td><span class="badge">${escapeHtml(tbmField)}</span></td>
        <td>${escapeHtml(r.data.kltnSupervisor)}</td>
        <td style="display:flex; align-items:center;">
          <select id="pb-select-${safeId}" 
                  data-type="gv-pb-select" 
                  data-saved="${escapeAttr(savedReviewer)}"
                  style="padding:4px; margin-right:8px; min-width:180px;">
            ${getGvOptions(savedReviewer, tbmField)}
          </select>
          <button type="button" class="btn-sm primary" data-action="tbm-save-pb" data-email="${escapeAttr(r.email)}">Lưu</button>
        </td>
      </tr>`;
  }).join("");

  return `
    <section>
      <p style="font-size:0.85rem; color:var(--color-text-muted); margin-bottom:1rem;">
        Hệ thống chỉ hiển thị Sinh viên và Giảng viên thuộc bộ môn <strong>${escapeHtml(tbmField)}</strong>.
      </p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th><input type="checkbox" data-action="table-select-all" data-target-name="tbm-assign-pb-sel" title="Chọn tất cả" /></th><th>SV</th><th>Đề tài</th><th>Bộ môn</th><th>GVHD</th><th>GVPB & Hành động</th></tr>
          </thead>
          <tbody>${body || `<tr><td colspan="6" style="text-align:center">${tbmField ? `Không có sinh viên nào thuộc bộ môn ${escapeHtml(tbmField)} cần phân công.` : "Không có sinh viên đăng ký KLTN hoặc thiếu linh_vuc TBM trên Sheet."}</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});

// Logic lưu dữ liệu (Giữ nguyên)
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action='tbm-save-pb']");
  if (!btn) return;

  const svEmail = btn.getAttribute("data-email");
  const safeId = svEmail.replace(/[@.]/g, "_");
  const sel = document.getElementById(`pb-select-${safeId}`);
  const pbValue = sel?.value.trim() || "";
  const pbEmail =
    sel && sel.options && sel.selectedIndex >= 0
      ? String(sel.options[sel.selectedIndex].getAttribute("data-email") || "").trim()
      : "";

  if (!pbValue) return alert("Vui lòng chọn một Giảng viên phản biện!");

  btn.textContent = "Đang lưu...";
  btn.disabled = true;

  try {
    const { getAllStudents } = await import("../../data/student-list.js");
    const { applyRemoteUserSnapshot } = await import("../../data/store.js");
    const studentInfo = getAllStudents().find((s) => s.email === svEmail);
    if (studentInfo) {
      const updatedData = {
        ...studentInfo.data,
        gvpbName: pbValue,
        kltnReviewerEmail: pbEmail || pbValue,
      };

      await pushToSheet("saveUserData", svEmail, updatedData);
      applyRemoteUserSnapshot(svEmail, {
        gvpbName: pbValue,
        kltnReviewerEmail: pbEmail || pbValue,
      });
      alert("✅ Đã phân công phản biện (đã gửi lên Google Sheet).");
      location.reload();
      return;
    }
  } catch (err) {
    alert("❌ Lỗi kết nối máy chủ!");
  } finally {
    btn.textContent = "Lưu";
    btn.disabled = false;
  }
});