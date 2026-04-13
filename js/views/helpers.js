import { GVHD_SCORING_FORM_NAME, GVHD_SCORING_FORM_URL } from "../config.js";

export function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

export function escapeAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");
}

/** Dùng làm id HTML an toàn từ email */
export function idSafe(email) {
  return String(email || "").replace(/[^a-zA-Z0-9]/g, "_");
}

/**
 * Chuyển link xem Google Drive thành URL tải (uc?export=download) khi nhận diện được.
 */
export function driveDirectDownloadUrl(url) {
  const u = String(url || "");
  const m = u.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return `https://drive.google.com/uc?export=download&id=${m[1]}`;
  const m2 = u.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2 && u.includes("drive.google.com")) {
    return `https://drive.google.com/uc?export=download&id=${m2[1]}`;
  }
  return u;
}

/**
 * Tên file + Xem / Tải.
 * - Có URL (Drive…): mở link.
 * - local + svEmail + fileKey: file trong IndexedDB (cùng trình duyệt).
 */
export function pdfLinksCell(fileName, fileUrl, ctx) {
  const name = String(fileName || "").trim();
  const u = String(fileUrl || "").trim();
  const label = name ? escapeHtml(name) : "PDF";
  const local = ctx?.local === true;
  const svEmail = ctx?.svEmail;
  const fileKey = ctx?.fileKey;
  const viewOnly = ctx?.viewOnly === true;

  if (u) {
    const view = escapeAttr(u);
    if (viewOnly) {
      return `<span class="file-link">${label}</span> <span class="file-actions">(<a href="${view}" target="_blank" rel="noopener noreferrer">Xem</a>)</span>`;
    }
    const dl = escapeAttr(driveDirectDownloadUrl(u));
    return `<span class="file-link">${label}</span> <span class="file-actions">(<a href="${view}" target="_blank" rel="noopener noreferrer">Xem</a> · <a href="${dl}" target="_blank" rel="noopener noreferrer">Tải</a>)</span>`;
  }

  if (local && svEmail && fileKey) {
    const ev = escapeAttr(svEmail);
    const ek = escapeAttr(fileKey);
    if (viewOnly) {
      return `<span class="file-link">${label}</span> <span class="file-actions">(<a href="#" data-local-file="view" data-sv-email="${ev}" data-file-key="${ek}">Xem</a>)</span>`;
    }
    return `<span class="file-link">${label}</span> <span class="file-actions">(<a href="#" data-local-file="view" data-sv-email="${ev}" data-file-key="${ek}">Xem</a> · <a href="#" data-local-file="download" data-sv-email="${ev}" data-file-key="${ek}">Tải</a>)</span>`;
  }

  if (!name) return `<span class="file-link">—</span>`;
  return `<span class="file-link">${label}</span> <small style="color:var(--color-text-muted)">(chưa có file)</small>`;
}

/**
 * Ô "Form chấm điểm" dùng chung (mục Hướng dẫn & Hội đồng): tên + Xem / Tải theo `GVHD_SCORING_FORM_*` trong config.
 */
export function gvSharedScoringFormCellHtml() {
  const u = String(GVHD_SCORING_FORM_URL || "").trim();
  if (!u) {
    return `<span class="file-link">—</span> <small style="color:var(--color-text-muted)">Chưa có link: điền <strong>GVHD_SCORING_FORM_URL</strong> trong <code>js/config.js</code></small>`;
  }
  return pdfLinksCell(GVHD_SCORING_FORM_NAME, u, {});
}

/**
 * File Turnitin do GV upload ở mục Hướng dẫn — cùng luồng `gvGuideTurnitin*` / IndexedDB `gvGuideTurnitinFile`.
 */
/**
 * @param {object} data
 * @param {string} svEmail
 * @param {{ viewOnly?: boolean }} [opts] — `viewOnly`: chỉ hiển thị «Xem» (không «Tải»), giống các mục xem file chỉ đọc.
 */
export function gvGuideTurnitinLinksCell(data, svEmail, opts = {}) {
  const r = data || {};
  const em = svEmail || "";
  return pdfLinksCell(r.gvGuideTurnitinFile, r.gvGuideTurnitinFileUrl, {
    svEmail: em,
    fileKey: "gvGuideTurnitinFile",
    local: r.gvGuideTurnitinFileLocal === true,
    viewOnly: opts.viewOnly === true,
  });
}

/** Hai file BCTT (báo cáo + phiếu xác nhận) trong một ô bảng. `svEmail` = email SV (để mở file local). */
export function bcttFilesBlockHtml(data, svEmail) {
  const r = data || {};
  const em = svEmail || "";
  return `<div class="gv-bctt-pdfs" style="min-width:220px;font-size:0.88rem;line-height:1.35">
    <div style="margin-bottom:0.45rem"><strong style="display:block;margin-bottom:0.2rem">Báo cáo</strong>${pdfLinksCell(r.bcttReportFile, r.bcttReportFileUrl, { svEmail: em, fileKey: "bcttReportFile", local: r.bcttReportFileLocal === true })}</div>
    <div><strong style="display:block;margin-bottom:0.2rem">Xác nhận TT</strong>${pdfLinksCell(r.bcttConfirmFile, r.bcttConfirmFileUrl, { svEmail: em, fileKey: "bcttConfirmFile", local: r.bcttConfirmFileLocal === true })}</div>
  </div>`;
}
