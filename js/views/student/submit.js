import { registerView } from "../registry.js";
import { loadUserData, saveUserData } from "../../data/store.js";
import { escapeHtml, escapeAttr } from "../helpers.js";
import { saveStudentFile } from "../../data/file-storage.js";

registerView("sv-submit", (ctx) => {
  const d = loadUserData(ctx.email);
  const me = escapeAttr(ctx.email);

  // Kiểm tra quyền nộp BCTT và KLTN
  const canSubmitBctt = d.bcttStatus === "pending" || d.bcttStatus === "approved" || d.bcttStatus === "passed";
  const canSubmitKltn = d.kltnStatus && d.kltnStatus !== "none" && d.kltnStatus !== "null" && String(d.kltnStatus).trim() !== "";

  /** File đã nộp: link Drive hoặc file lưu cục bộ (IndexedDB). */
  const renderUploadedFile = (fieldKey) => {
    const url = d[`${fieldKey}Url`];
    const name = d[fieldKey];
    const local = d[`${fieldKey}Local`] === true;
    if (!name && !url && !local) return "";
    let open = "";
    if (url && String(url).trim()) {
      open = `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-primary);font-weight:bold;">Xem</a>`;
    } else if (local) {
      open = `<a href="#" data-local-file="view" data-sv-email="${me}" data-file-key="${escapeAttr(fieldKey)}" style="color:var(--color-primary);font-weight:bold;">Xem</a>`;
    }
    return `<div style="margin-top:4px;font-size:0.85em;color:green;">
              ✅ Đã nộp: ${escapeHtml(name || "file")}${open ? ` · ${open}` : ""}
            </div>`;
  };

  return `
    <section>
      <p style="font-size:0.9rem;color:var(--color-text-muted);margin-bottom:2rem;">
        Chọn file từ máy (PDF, Word, ảnh). File được lưu trên trình duyệt này để giảng viên xem/tải khi đăng nhập trên <b>cùng máy/trình duyệt</b> (không dùng Google Drive). <b>Tối đa 10MB/file.</b>
      </p>
      
      <div class="panel" style="margin-bottom:2rem; ${canSubmitBctt ? '' : 'opacity:0.5; pointer-events:none;'}">
        <h3 style="margin-top:0; border-bottom:1px solid #eee; padding-bottom:0.5rem">1. Nộp Báo cáo Thực tập (BCTT)</h3>
        ${!canSubmitBctt ? '<p style="color:red; font-size:0.85rem">Bạn chưa đăng ký BCTT hoặc chưa được duyệt.</p>' : ''}
        
        <form id="form-submit-bctt" class="form-grid" style="margin-top:1rem">
          <div class="field">
            <label for="bctt-report">Chọn File Báo cáo BCTT (PDF, DOCX) <span style="color:red">*</span></label>
            <input id="bctt-report" type="file" accept=".pdf,application/pdf" data-sv-file="bcttReportFile" />
            ${renderUploadedFile("bcttReportFile")}
          </div>
          <div class="field">
            <label for="bctt-confirm">Chọn Phiếu xác nhận của Công ty (PDF, JPG, PNG) <span style="color:red">*</span></label>
            <input id="bctt-confirm" type="file" accept=".pdf,.png,.jpg,.jpeg" data-sv-file="bcttConfirmFile" />
            ${renderUploadedFile("bcttConfirmFile")}
          </div>
          <div class="toolbar" style="margin-top:1rem">
            <button type="submit" class="btn-sm primary" data-type="bctt">Lưu hồ sơ BCTT</button>
          </div>
        </form>
      </div>

      <div class="panel" style="${canSubmitKltn ? '' : 'opacity:0.5; pointer-events:none;'}">
        <h3 style="margin-top:0; border-bottom:1px solid #eee; padding-bottom:0.5rem">2. Nộp Khóa luận Tốt nghiệp (KLTN)</h3>
        ${!canSubmitKltn ? '<p style="color:red; font-size:0.85rem">Bạn chưa đăng ký Khóa luận tốt nghiệp.</p>' : ''}
        
        <form id="form-submit-kltn" class="form-grid" style="margin-top:1rem">
          <div class="field">
            <label for="kltn-report">Chọn File Khóa luận (PDF, DOCX) <span style="color:red">*</span></label>
            <input id="kltn-report" type="file" accept=".pdf,application/pdf" data-sv-file="kltnFile" />
            ${renderUploadedFile("kltnFile")}
          </div>
          <div class="toolbar" style="margin-top:1rem">
            <button type="submit" class="btn-sm primary" data-type="kltn">Lưu hồ sơ KLTN</button>
          </div>
        </form>
      </div>
    </section>
  `;
});

// --- XỬ LÝ SỰ KIỆN: SINH VIÊN BẤM LƯU HỒ SƠ ---
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (form.id !== "form-submit-bctt" && form.id !== "form-submit-kltn") return;
  e.preventDefault();

  const email = window.__DASHBOARD_EMAIL__;
  if (!email) return;

  const btn = form.querySelector('button[type="submit"]');
  btn.textContent = "Đang lưu...";
  btn.disabled = true;

  try {
    const d = loadUserData(email);
    let updatedData = { ...d };
    let hasNewFile = false;

    const saveLocalFile = async (inputId, fileKey) => {
      const fileInput = document.getElementById(inputId);
      if (!fileInput || !fileInput.files[0]) return;

      const file = fileInput.files[0];
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(`File ${file.name} quá lớn! Vui lòng chọn file dưới 10MB.`);
      }

      hasNewFile = true;
      btn.textContent = `Đang lưu: ${file.name}...`;

      await saveStudentFile(email, fileKey, file);
      updatedData[fileKey] = file.name;
      updatedData[fileKey + "Url"] = "";
      updatedData[fileKey + "Local"] = true;
    };

    // Lưu tuần tự vào IndexedDB (không gọi Google Drive)
    if (form.id === "form-submit-bctt") {
      await saveLocalFile("bctt-report", "bcttReportFile");
      await saveLocalFile("bctt-confirm", "bcttConfirmFile");
    } else {
      await saveLocalFile("kltn-report", "kltnFile");
    }

    if (!hasNewFile) {
      alert("ℹ️ Bạn chưa chọn file mới nào để lưu.");
      return;
    }

    saveUserData(email, updatedData);

    alert("✅ Đã lưu hồ sơ. Giảng viên có thể Xem/Tải file khi đăng nhập trên cùng trình duyệt/máy này.");
    location.reload(); 

  } catch (err) {
    alert("❌ Lỗi: " + err.message);
  } finally {
    btn.textContent = form.id === "form-submit-bctt" ? "Lưu hồ sơ BCTT" : "Lưu hồ sơ KLTN";
    btn.disabled = false;
  }
});