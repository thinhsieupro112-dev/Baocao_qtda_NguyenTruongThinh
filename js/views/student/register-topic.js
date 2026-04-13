import { APPS_SCRIPT_WEB_APP_URL } from "../../config.js";
import { registerView } from "../registry.js";
import { loadUserData, saveUserData, canRegisterKltn } from "../../data/store.js";
import { syncAfterBcttSubmit, syncAfterKltnSubmit } from "../../data/sheets-sync.js";
import { escapeHtml, escapeAttr, pdfLinksCell } from "../helpers.js";
import { getSession } from "../../auth/session.js";
import { effectiveStudentSheetLinhVuc } from "../../data/student-sheet-field.js";
import {
  canUploadKltnRevisedSupplement,
  workflowHintKltnRevised,
} from "../../data/workflow-gates.js";
import {
  getStudentKltnSlotOptionsByField,
  getStudentBcttPeriodOptionsByField,
} from "../../data/tbm-store.js";

let lecturersCache = [];
let isDataLoaded = false;

const PERIOD_OPTIONS = ["HK 1 2026", "HK 2 2026", "HK 1 2027", "HK 2 2027"];

function periodOptionsHtml(savedValue) {
  const cur = String(savedValue || "").trim();
  const opts = PERIOD_OPTIONS.map(
    (p) =>
      `<option value="${escapeAttr(p)}" ${p === cur ? "selected" : ""}>${escapeHtml(p)}</option>`
  ).join("");
  return `<option value="">— Chọn đợt —</option>${opts}`;
}

function optionsByListHtml(listValues, savedValue, placeholder = "— Chọn đợt —") {
  const list = Array.isArray(listValues) ? listValues : [];
  const saved = String(savedValue || "").trim();
  if (!list.length) return periodOptionsHtml(saved);

  const unique = [...new Set(list.map((x) => String(x || "").trim()).filter(Boolean))];
  const selected = unique.includes(saved) ? saved : unique[0];
  const opts = unique
    .map(
      (v) => `<option value="${escapeAttr(v)}" ${v === selected ? "selected" : ""}>${escapeHtml(v)}</option>`
    )
    .join("");
  return `<option value="">${escapeHtml(placeholder)}</option>${opts}`;
}

// 1. Kéo dữ liệu Giảng viên từ Google Sheets
async function fetchLecturersFromSheet() {
  console.log("🚀 Bắt đầu gọi API kéo Giảng viên...");
  const base = String(APPS_SCRIPT_WEB_APP_URL || "").trim();
  if (!base) return;

  const sep = base.includes("?") ? "&" : "?";
  const url = `${base}${sep}action=lecturers`;

  try {
    const res = await fetch(url, { method: "GET", mode: "cors" });
    const json = await res.json();
    if (json.ok && Array.isArray(json.lecturers)) {
      lecturersCache = json.lecturers;
      isDataLoaded = true;
      console.log("✅ Kéo data thành công!", lecturersCache);
      refreshAllDropdowns();
    }
  } catch (err) {
    console.error("Lỗi tải danh sách GV:", err);
  }
}

// 2. Cập nhật lại dữ liệu cho các thẻ Select
function refreshAllDropdowns() {
  const fieldSelect = document.getElementById("bctt-field");
  const gvSelect = document.getElementById("bctt-sv");
  
  if (!fieldSelect) {
    // Cơ chế bám đuổi nếu HTML chưa kịp vẽ
    setTimeout(refreshAllDropdowns, 100);
    return;
  }

  const studyField = String(fieldSelect.dataset.studyField || "").trim();
  const currentField =
    studyField || String(fieldSelect.dataset.saved || "").trim();
  const currentGv = gvSelect ? gvSelect.dataset.saved : "";

  if (studyField) {
    fieldSelect.innerHTML = `<option value="${escapeAttr(studyField)}" selected>${escapeHtml(studyField)}</option>`;
    fieldSelect.disabled = true;
    if (gvSelect) updateGvDropdown(studyField, currentGv);
    return;
  }

  fieldSelect.disabled = false;
  const uniqueFields = [...new Set(lecturersCache.map(g => g.linh_vuc).filter(Boolean))];

  fieldSelect.innerHTML = '<option value="">— Chọn Lĩnh vực —</option>' + 
    uniqueFields.map(f => `<option value="${escapeAttr(f)}" ${f === currentField ? 'selected' : ''}>${escapeHtml(f)}</option>`).join("");
  
  if (gvSelect) updateGvDropdown(currentField, currentGv);
}

// 3. Lọc Giảng viên theo Lĩnh vực (Có lưu Email Giảng viên)
function updateGvDropdown(fieldValue, selectedGv = "") {
  const gvSelect = document.getElementById("bctt-sv");
  if (!gvSelect) return;

  const filtered = lecturersCache.filter(g => String(g.linh_vuc || "").trim() === String(fieldValue || "").trim());
  
  gvSelect.innerHTML = '<option value="">— Chọn Giảng viên —</option>' + 
    filtered.map(g => `<option value="${escapeAttr(g.ho_ten)}" data-email="${escapeAttr(g.email || "")}" ${g.ho_ten === selectedGv ? 'selected' : ''}>${escapeHtml(g.ho_ten)}</option>`).join("");
}

fetchLecturersFromSheet();

// --- UI Helpers ---
function labelBctt(s) { const m = { none: "Chưa đăng ký", pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Không duyệt", passed: "Đạt" }; return m[s] || s; }
function badgeBctt(s) { if (s === "passed" || s === "approved") return "badge--ok"; if (s === "rejected") return "badge--no"; return "badge--wait"; }
function labelKltnProgress(d) { if (d.kltnFinalScore) return "Đã có điểm HĐ"; if (d.kltnFileRevised || d.revisionRequested) return "Đã nộp bản sửa"; if (d.kltnFile) return "Đã nộp KLTN"; if (d.kltnUnlocked) return "Đã đăng ký KLTN"; return "Chưa mở đăng ký KLTN"; }
function badgeKltnProgress(d) { if (d.kltnFinalScore) return "badge--ok"; if (d.kltnFileRevised || d.revisionRequested) return "badge--wait"; if (d.kltnFile) return "badge--wait"; if (d.kltnUnlocked) return "badge--wait"; return "badge--no"; }
function revisionStatus(d) { if (!d.kltnFinalScore) return "—"; if (d.revisionConfirmed) return "Đã xác nhận"; if (d.kltnFileRevised) return "Chờ xác nhận"; return "Chưa nộp bản sửa"; }

function fmtScore(v) {
  const s = String(v ?? "").trim();
  return s ? escapeHtml(s) : "—";
}

// --- HIỂN THỊ GIAO DIỆN CHÍNH ---
function effectiveStudyField(ctx, d) {
  return effectiveStudentSheetLinhVuc(ctx, d);
}

registerView("sv-register", (ctx) => {
  const d = loadUserData(ctx.email);
  const studyF = effectiveStudyField(ctx, d);
  const fieldForOpenTime = studyF || d.kltnField || d.bcttField;
  const kltnSlotOptions = getStudentKltnSlotOptionsByField(fieldForOpenTime);
  const bcttPeriodOptions = getStudentBcttPeriodOptionsByField(fieldForOpenTime);
  const canKltn = canRegisterKltn(d);
  const initType = d.bcttStatus === "none" ? "bctt" : canKltn ? "kltn" : "bctt";
  const showKltnStatus =
    canKltn ||
    d.kltnStatus === "registered" ||
    String(d.kltnTopic || "").trim() !== "";

  const registeredKltn =
    d.kltnStatus === "registered" || String(d.kltnTopic || "").trim() !== "";
  const submittedMain = String(d.kltnFile || "").trim() !== "";

  if (isDataLoaded) setTimeout(refreshAllDropdowns, 50);

  const typeSelect = `
    <div class="field">
      <label for="dt-type">Loại đề tài</label>
      <select id="dt-type" name="dtType">
        <option value="bctt" ${initType === "bctt" ? "selected" : ""}>BCTT (báo cáo thực tập)</option>
        <option value="kltn" ${initType === "kltn" ? "selected" : ""} ${canKltn ? "" : "disabled"}>KLTN (khóa luận tốt nghiệp)</option>
      </select>
    </div>`;

  const bcttForm = `
    <form id="form-register-bctt" style="${initType === "bctt" ? "" : "display:none"}" class="form-grid">
      <div class="field">
        <label for="bctt-topic">Tên đề tài</label>
        <input id="bctt-topic" name="topic" type="text" value="${escapeHtml(d.bcttTopic)}" required />
      </div>
      <div class="field">
        <label for="bctt-field">Lĩnh vực</label>
        <select id="bctt-field" name="field" data-saved="${escapeAttr(d.bcttField)}" data-study-field="${escapeAttr(studyF)}" required>
          <option value="">Đang tải dữ liệu...</option>
        </select>
      </div>
      <div class="field">
        <label for="bctt-sv">Giảng viên hướng dẫn</label>
        <select id="bctt-sv" name="supervisor" data-saved="${escapeAttr(d.bcttSupervisor)}" required>
          <option value="">Chọn lĩnh vực trước</option>
        </select>
      </div>
      <div class="field">
        <label for="bctt-period">Đợt / thời gian thực tập</label>
        <select id="bctt-period" name="period" required>
          ${optionsByListHtml(bcttPeriodOptions, d.bcttPeriod, "— Chọn đợt thực tập —")}
        </select>
      </div>
      <div class="toolbar">
        <button type="submit" class="btn-sm primary">Gửi đăng ký BCTT</button>
      </div>
    </form>`;

  const kltnForm = `
    <form id="form-register-kltn" style="${initType === "kltn" ? "" : "display:none"}" class="form-grid">
      <div class="field">
        <label for="kltn-topic">Tên đề tài</label>
        <input id="kltn-topic" name="topic" type="text" value="${escapeHtml(d.kltnTopic)}" required />
      </div>
      <div class="field">
        <label for="kltn-field">Lĩnh vực</label>
        <input id="kltn-field" name="field" type="text" value="${escapeHtml(studyF || d.kltnField || d.bcttField)}" disabled />
      </div>
      <div class="field">
        <label for="kltn-sv">Giảng viên hướng dẫn</label>
        <input id="kltn-sv" name="supervisor" type="text" value="${escapeHtml(d.kltnSupervisor || d.bcttSupervisor)}" disabled />
      </div>
      <div class="field">
        <label for="kltn-slot">Đợt / thời gian bảo vệ</label>
        <select id="kltn-slot" name="slot" required>
          ${optionsByListHtml(kltnSlotOptions, d.kltnSlot, "— Chọn đợt bảo vệ —")}
        </select>
      </div>
      <div class="toolbar">
        <button type="submit" class="btn-sm primary" ${canKltn ? "" : "disabled"}>Gửi đăng ký KLTN</button>
      </div>
    </form>`;

  const studyHint = studyF
    ? `<p style="font-size:0.85rem;color:var(--color-text-muted);margin:0 0 0.75rem"><strong>Lĩnh vực BCTT/KLTN</strong> lấy theo cột <code>linh_vuc</code> trên Google Sheet (phiên đăng nhập).</p>`
    : `<p style="font-size:0.88rem;color:var(--color-text-muted);margin:0 0 0.75rem">Chưa có <code>linh_vuc</code> trên Sheet — chọn lĩnh vực trong form BCTT hoặc nhờ quản trị cập nhật tài khoản.</p>`;

  return `
    <section>
      <div class="panel" style="margin-bottom:1rem">
        ${studyHint}
        ${typeSelect}
        <div style="margin-top:1rem">${bcttForm}</div>
        <div style="margin-top:1rem">${kltnForm}</div>
      </div>
      ${
        showKltnStatus
          ? `
      <div class="panel" style="margin-top:1.25rem">
        <h3 style="margin-top:0">Trạng thái KLTN</h3>
        <p style="font-size:0.88rem;color:var(--color-text-muted);margin:0 0 1rem">
          Bài KLTN chính nộp tại mục <strong>Nộp bài / Báo cáo</strong>. Điểm do GV cập nhật; biên bản hội đồng bạn chỉ <strong>xem</strong> tại đây khi đã có (do thư ký / quản trị gắn file).
        </p>
        <div class="table-wrap">
          <table class="data-table" style="max-width:720px">
            <tbody>
              <tr>
                <th scope="row" style="width:40%">Đăng ký KLTN</th>
                <td>${
                  registeredKltn
                    ? `<span class="badge badge--ok">Đã gửi đăng ký</span>`
                    : `<span class="badge badge--no">Chưa đăng ký</span>`
                }</td>
              </tr>
              <tr>
                <th scope="row">File SV (bài KLTN chính)</th>
                <td>${
                  submittedMain
                    ? `<span class="badge badge--ok">Đã nộp</span> <small style="color:var(--color-text-muted)">${escapeHtml(d.kltnFile)}</small>`
                    : `<span class="badge badge--wait">Chưa nộp</span>`
                }</td>
              </tr>
              <tr>
                <th scope="row">Điểm GVHD</th>
                <td>${fmtScore(d.kltnGvhdScore)}</td>
              </tr>
              <tr>
                <th scope="row">Điểm GVPB</th>
                <td>${fmtScore(d.kltnGvpbScore)}</td>
              </tr>
              <tr>
                <th scope="row">Điểm HĐ</th>
                <td>${fmtScore(d.kltnChairScore)}</td>
              </tr>
              <tr>
                <th scope="row">Điểm HD (mục Hướng dẫn)</th>
                <td>${fmtScore(d.kltnGuideHdScore)}</td>
              </tr>
              <tr>
                <th scope="row">Điểm cuối (TB HD + PB + HĐ)</th>
                <td>${fmtScore(d.kltnFinalScore)}</td>
              </tr>
              <tr>
                <th scope="row">Điểm chủ tịch (sau chỉnh sửa)</th>
                <td>${fmtScore(d.kltnChairScoreRevision)}</td>
              </tr>
              <tr>
                <th scope="row">Biên bản hội đồng (thư ký)</th>
                <td>${pdfLinksCell(d.councilMinutesFile, d.councilMinutesFileUrl, {
                  svEmail: ctx.email,
                  fileKey: "councilMinutesFile",
                  local: d.councilMinutesFileLocal === true,
                  viewOnly: true,
                })}</td>
              </tr>
            </tbody>
          </table>
        </div>

        ${
          registeredKltn
            ? `
        <hr style="margin:1.25rem 0;border:none;border-top:1px solid var(--color-border)" />
        <h4 style="margin:0 0 0.75rem">Nộp thêm (sau bảo vệ / bổ sung)</h4>
        ${
          canUploadKltnRevisedSupplement(d)
            ? `<div class="form-grid" style="max-width:560px">
          <div class="field">
            <label>File đã chỉnh sửa (PDF)</label>
            <input type="file" accept=".pdf,application/pdf" data-sv-file="kltnFileRevised" />
            <div style="margin-top:0.35rem;font-size:0.88rem">${pdfLinksCell(d.kltnFileRevised, d.kltnFileRevisedUrl, {
              svEmail: ctx.email,
              fileKey: "kltnFileRevised",
              local: d.kltnFileRevisedLocal === true,
            })}</div>
          </div>
          <div class="field">
            <label>Biên bản giải trình (PDF)</label>
            <input type="file" accept=".pdf,application/pdf" data-sv-file="kltnExplanationFile" />
            <div style="margin-top:0.35rem;font-size:0.88rem">${pdfLinksCell(d.kltnExplanationFile, d.kltnExplanationFileUrl, {
              svEmail: ctx.email,
              fileKey: "kltnExplanationFile",
              local: d.kltnExplanationFileLocal === true,
              viewOnly: true,
            })}</div>
          </div>
        </div>`
            : `<p style="font-size:0.88rem;color:var(--color-text-muted);max-width:560px">${workflowHintKltnRevised()}</p>`
        }`
            : ""
        }
      </div>`
          : ""
      }
    </section>`;
});

// --- LẮNG NGHE SỰ KIỆN GIAO DIỆN ---
document.addEventListener("change", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLInputElement) && !(t instanceof HTMLSelectElement)) return;

  if (t.id === "dt-type") {
    const type = t.value;
    document.getElementById("form-register-bctt").style.display = type === "bctt" ? "block" : "none";
    document.getElementById("form-register-kltn").style.display = type === "kltn" ? "block" : "none";
  }

  if (t.id === "bctt-field") updateGvDropdown(t.value, "");
});

// --- LẮNG NGHE SỰ KIỆN LƯU FORM ---
document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  
  const email = window.__DASHBOARD_EMAIL__;
  if (!email) return;

  // 1. XỬ LÝ ĐĂNG KÝ BCTT
  if (form.id === "form-register-bctt") {
    e.preventDefault();
    const fd = new FormData(form);
    const d = loadUserData(email);
    
    const svSelect = document.getElementById("bctt-sv");
    const selectedOption = svSelect.options[svSelect.selectedIndex];
    const gvEmail = selectedOption ? selectedOption.getAttribute("data-email") || "" : "";

    const sess = getSession();
    const bcttFieldVal =
      effectiveStudentSheetLinhVuc({ linh_vuc: sess?.linh_vuc }, d) ||
      String(fd.get("field") || "").trim();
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

    try {
      const btn = form.querySelector('button[type="submit"]');
      btn.textContent = "Đang gửi...";
      btn.disabled = true;

      saveUserData(email, data);
      await syncAfterBcttSubmit(email, data);
      
      alert("✅ Đã gửi đăng ký BCTT thành công!");
      location.reload(); 
    } catch (err) {
      alert("❌ Lỗi khi gửi dữ liệu BCTT!");
    }
  }

  // 2. XỬ LÝ ĐĂNG KÝ KLTN
  if (form.id === "form-register-kltn") {
    e.preventDefault();
    const fd = new FormData(form);
    const d = loadUserData(email);

    // KLTN thường lấy lại thông tin từ BCTT đã được duyệt
    const sess = getSession();
    const kltnFieldVal =
      effectiveStudentSheetLinhVuc({ linh_vuc: sess?.linh_vuc }, d) ||
      String(d.bcttField || "").trim();
    const data = {
      ...d,
      kltnTopic: String(fd.get("topic") || "").trim(),
      kltnField: kltnFieldVal,
      kltnSupervisor: d.bcttSupervisor, // Lấy lại GVHD từ BCTT
      kltnSupervisorEmail: d.bcttSupervisorEmail, // Quan trọng để GV thấy bài
      kltnSlot: String(fd.get("slot") || "").trim(),
      kltnStatus: "registered", // Đánh dấu trạng thái đã đăng ký
    };

    try {
      const btn = form.querySelector('button[type="submit"]');
      btn.textContent = "Đang gửi...";
      btn.disabled = true;

      saveUserData(email, data);
      // Gọi hàm sync dành riêng cho KLTN (Đảm bảo file sheets-sync.js của bạn có hàm này)
      await syncAfterKltnSubmit(email, data);
      
      alert("✅ Chúc mừng! Bạn đã đăng ký Khóa luận Tốt nghiệp thành công.");
      location.reload();
    } catch (err) {
      console.error(err);
      alert("❌ Lỗi khi gửi dữ liệu KLTN!");
      btn.textContent = "Gửi đăng ký KLTN";
      btn.disabled = false;
    }
  }
});