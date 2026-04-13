/**
 * Xử lý nút / form động sau khi render view (delegation).
 */
import { AUTH_DEMO_MODE } from "../config.js";
import {
  loadUserData,
  saveUserData,
  normalizeGvpbRubric,
} from "../data/store.js";
import { saveStudentFile } from "../data/file-storage.js";
import { getGvSlots, saveGvSlots, addTopicSuggestion } from "../data/tbm-store.js";
import { idSafe } from "./helpers.js";
import { computeGvpbPbScoreFromRubric } from "../data/gvpb-rubric.js";
import { getSession } from "../auth/session.js";
import { effectiveStudentSheetLinhVuc } from "../data/student-sheet-field.js";
import {
  canUploadKltnRevisedSupplement,
} from "../data/workflow-gates.js";

function escapeHtmlLite_(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function downloadWordDoc_(filenameBase, htmlBody) {
  const full = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtmlLite_(filenameBase)}</title>
  </head>
  <body>${htmlBody}</body>
</html>`;

  const blob = new Blob(["\ufeff", full], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenameBase}.doc`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function reloadView() {
  location.reload();
}

function parseScoreInput_(v) {
  const n = parseFloat(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
}

/** Điểm HĐ = trung bình (Chủ tịch + các thành viên HĐ) từ dữ liệu đã lưu. */
function computeSecretaryAverageFromInputs_(email) {
  const d = loadUserData(email) || {};
  const chair = parseScoreInput_(d.kltnChairScore);
  let memberScores = {};
  try {
    const parsed = JSON.parse(String(d.kltnCouncilMemberScoresJson || "{}"));
    if (parsed && typeof parsed === "object") memberScores = parsed;
  } catch {
    memberScores = {};
  }
  const memberNums = Object.values(memberScores)
    .map((v) => parseScoreInput_(v))
    .filter((n) => n !== null);
  const nums = [chair, ...memberNums].filter((n) => n !== null);
  if (!nums.length) return "";
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return avg.toFixed(2);
}

function updateSecretaryFinalCell_(email) {
  const el = document.getElementById(`sec-final-${idSafe(email)}`);
  if (!el) return;
  const v = computeSecretaryAverageFromInputs_(email);
  el.textContent = v || "—";
}


function givenNameFromFullName_(fullName) {
  const s = String(fullName || "").trim();
  if (!s) return "—";
  const parts = s.split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : s;
}

function formatGvpbRubricCommentsPlain_(rubric) {
  const r = normalizeGvpbRubric(rubric);
  const lines = [];
  for (let i = 0; i < r.criteria.length; i++) {
    const cm = String(r.criteria[i]?.comment ?? "").trim();
    if (cm) lines.push(`  • TC${i + 1}: ${cm}`);
  }
  return lines.length ? lines.join("\n") : "  (chưa có nhận xét theo tiêu chí phản biện)";
}


/** Dữ liệu biên bản đồng bộ theo sinh viên (email). */
function councilMinutesPayload_(email) {
  const d = loadUserData(email);
  const s = idSafe(email);
  const hdRaw = document.getElementById(`sec-hd-${s}`)?.value?.trim();
  const pbRaw = document.getElementById(`sec-pb-${s}`)?.value?.trim();
  const chairRaw = document.getElementById(`sec-chair-${s}`)?.value?.trim();
  const hd =
    hdRaw !== undefined && hdRaw !== ""
      ? hdRaw
      : String(d.kltnGvhdScore || d.kltnGuideHdScore || "").trim();
  const pb =
    pbRaw !== undefined && pbRaw !== ""
      ? pbRaw
      : String(d.kltnGvpbScore || "").trim();
  const chair =
    chairRaw !== undefined && chairRaw !== ""
      ? chairRaw
      : String(d.kltnChairScore || "").trim();
  const nums = [hd, pb, chair]
    .map((x) => parseFloat(String(x).replace(",", ".")))
    .filter((n) => Number.isFinite(n));
  const avg =
    nums.length > 0
      ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)
      : "";
  const now = new Date();
  const draftTime = now.toLocaleString("vi-VN", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const dateSigned = now.toLocaleDateString("vi-VN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const mssv = String(d.studentId || "").trim();
  const cohort = mssv.length >= 2 ? mssv.slice(0, 2) : "—";
  const secFull = String(d.committeeSecretary || "").trim() || "—";
  const secSign = givenNameFromFullName_(d.committeeSecretary);

  const gvhdNx = String(d.gvBcttComment || "").trim() || "—";
  const gvpbNx = String(d.gvFeedbackComment || "").trim() || "—";
  const rubricBlock = formatGvpbRubricCommentsPlain_(d.gvpbRubric);
  const chairNote =
    chair && chair !== "—"
      ? `Điểm HĐ đã ghi: ${chair}`
      : "Chưa có điểm HĐ / nhận xét riêng của Chủ tịch trên hệ thống.";

  const revLines = [];
  if (d.revisionRequested) {
    revLines.push("Có ghi nhận sinh viên nộp / yêu cầu chỉnh sửa sau bảo vệ (revisionRequested).");
  }
  revLines.push(`GVHD đồng ý chỉnh sửa: ${d.revisionGvhdApproved ? "Có" : "Chưa"}`);
  revLines.push(`Chủ tịch đồng ý chỉnh sửa: ${d.revisionChairApproved ? "Có" : "Chưa"}`);
  if (!d.revisionRequested && !d.revisionGvhdApproved && !d.revisionChairApproved) {
    revLines.push("(Không có yêu cầu chỉnh sửa bổ sung ghi nhận trên hệ thống.)");
  }
  const chairRevision = String(d.kltnChairScoreRevision || "").trim();
  revLines.push(`Điểm chủ tịch (sau chỉnh sửa): ${chairRevision || "—"}`);
  const revisionBlock = revLines.join("\n");

  return {
    d,
    email,
    hd,
    pb,
    chair,
    chairRevision,
    avg,
    draftTime,
    dateSigned,
    mssv,
    cohort,
    secFull,
    secSign,
    gvhdNx,
    gvpbNx,
    rubricBlock,
    chairNote,
    revisionBlock,
  };
}

/** Nội dung dán vào mẫu «Biên bản hội đồng» (Google Doc). */
function buildCouncilMinutesDraft_(email) {
  const p = councilMinutesPayload_(email);
  const d = p.d;

  return `BIÊN BẢN HỘI ĐỒNG — BẢN ĐIỀN SẴN (theo sinh viên)
Thời điểm tạo / cập nhật nội dung: ${p.draftTime}

Khóa (2 số đầu MSSV): ${p.cohort}
Tên tiểu luận (đề tài): ${d.kltnTopic || "—"}
Sinh viên thực hiện: ${d.studentName || "—"}
MSSV: ${p.mssv || "—"}
Email SV: ${p.email}

Tên hội đồng: ${d.defenseCouncil || "—"}
Chủ tịch HĐ: ${d.councilChair || "—"}
Thư ký HĐ (họ và tên): ${p.secFull}
GV hướng dẫn: ${d.kltnSupervisor || d.bcttSupervisor || "—"}
GVPB: ${d.gvpbName || d.kltnReviewerEmail || "—"}
Lĩnh vực: ${d.kltnField || d.bcttField || "—"}
Ngày/giờ bảo vệ (nếu đã khai báo): ${d.defenseDate || "—"}
Địa điểm bảo vệ: ${d.defensePlace || "—"}

NHẬN XÉT CỦA CÁC THÀNH VIÊN HỘI ĐỒNG
- GV hướng dẫn: ${p.gvhdNx}
- Phản biện (nhận xét chung): ${p.gvpbNx}
- Phản biện (theo tiêu chí):
${p.rubricBlock}
- Chủ tịch: ${p.chairNote}

YÊU CẦU CHỈNH SỬA
${p.revisionBlock}

ĐIỂM (tham chiếu hệ thống)
Điểm GVHD (HD): ${p.hd || "—"}
Điểm phản biện (PB): ${p.pb || "—"}
Điểm HĐ: ${p.chair || "—"}
Điểm kết luận (trung bình các điểm đã nhập): ${p.avg || "—"}
Điểm chủ tịch (sau chỉnh sửa): ${p.chairRevision || "—"}

Ngày, tháng, năm (ghi theo thời điểm điền): ${p.dateSigned}

Thư ký
Họ và tên: ${p.secFull}
Ký (ghi tên): ${p.secSign}
`;
}


document.addEventListener("input", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLInputElement)) return;
  if (!t.classList.contains("sec-secretary-score")) return;
  const em = t.getAttribute("data-email");
  if (em) updateSecretaryFinalCell_(em);
});

function ensureGvpbRubricTableBody() {
  const tb = document.getElementById("gvpb-rubric-tbody");
  if (!tb || tb.dataset.ready === "1") return;
  const rows = [];
  for (let n = 1; n <= 10; n++) {
    rows.push(
      `<tr>
        <td>TC${n}</td>
        <td><input type="number" step="0.1" class="gvpb-rubric-score" data-tc="${n}" style="width:88px" /></td>
        <td><textarea class="gvpb-rubric-cmt" data-tc="${n}" rows="2" style="width:100%;min-width:12rem"></textarea></td>
      </tr>`
    );
  }
  rows.push(
    `<tr>
      <td><strong>Tổng điểm</strong></td>
      <td><input type="number" step="0.1" id="gvpb-rubric-total" style="width:88px" /></td>
      <td></td>
    </tr>`
  );
  tb.innerHTML = rows.join("");
  tb.dataset.ready = "1";
}

function openGvpbRubricModal(studentEmail) {
  ensureGvpbRubricTableBody();
  const modal = document.getElementById("gvpb-rubric-modal");
  const label = document.getElementById("gvpb-rubric-modal-sv");
  if (!modal || !label) return;
  modal.dataset.studentEmail = studentEmail;
  const data = loadUserData(studentEmail);
  const rubric = normalizeGvpbRubric(data.gvpbRubric);
  label.textContent = `Sinh viên: ${studentEmail}${data.studentName ? ` · ${data.studentName}` : ""}${data.studentId ? ` · MSSV ${data.studentId}` : ""}`;
  for (let n = 1; n <= 10; n++) {
    const sc = modal.querySelector(`.gvpb-rubric-score[data-tc="${n}"]`);
    const cm = modal.querySelector(`.gvpb-rubric-cmt[data-tc="${n}"]`);
    const c = rubric.criteria[n - 1];
    if (sc) sc.value = c.score;
    if (cm) cm.value = c.comment;
  }
  const totalEl = document.getElementById("gvpb-rubric-total");
  if (totalEl) totalEl.value = rubric.total;
  updateGvpbRubricPbPreview();
  modal.style.display = "flex";
  modal.setAttribute("aria-hidden", "false");
}

function closeGvpbRubricModal() {
  const modal = document.getElementById("gvpb-rubric-modal");
  if (!modal) return;
  modal.style.display = "none";
  modal.setAttribute("aria-hidden", "true");
  delete modal.dataset.studentEmail;
}

function readGvpbRubricFromModal() {
  const modal = document.getElementById("gvpb-rubric-modal");
  if (!modal) return normalizeGvpbRubric(null);
  const criteria = [];
  for (let n = 1; n <= 10; n++) {
    const sc = modal.querySelector(`.gvpb-rubric-score[data-tc="${n}"]`);
    const cm = modal.querySelector(`.gvpb-rubric-cmt[data-tc="${n}"]`);
    criteria.push({
      score: sc?.value?.trim() ?? "",
      comment: cm?.value?.trim() ?? "",
    });
  }
  const totalEl = document.getElementById("gvpb-rubric-total");
  return normalizeGvpbRubric({
    criteria,
    total: totalEl?.value?.trim() ?? "",
  });
}

function updateGvpbRubricPbPreview() {
  const rubric = readGvpbRubricFromModal();
  const v = computeGvpbPbScoreFromRubric(rubric);
  const el = document.getElementById("gvpb-rubric-pb-hint");
  if (!el) return;
  el.textContent =
    v !== ""
      ? `Điểm PB (trung bình, dự tính): ${v}`
      : "Điểm PB: — (nhập điểm từng TC, hoặc chỉ nhập Tổng điểm để lấy Tổng ÷ 10)";
}

document.getElementById("gvpb-rubric-modal")?.addEventListener("click", (e) => {
  if (e.target && e.target.id === "gvpb-rubric-modal") closeGvpbRubricModal();
});

document.getElementById("gvpb-rubric-modal")?.addEventListener("input", (e) => {
  const t = e.target;
  if (
    !(t instanceof HTMLInputElement) &&
    !(t instanceof HTMLTextAreaElement)
  ) {
    return;
  }
  if (
    t.classList.contains("gvpb-rubric-score") ||
    t.id === "gvpb-rubric-total"
  ) {
    updateGvpbRubricPbPreview();
  }
});

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-action]");
  if (!t) return;
  const action = t.dataset.action;
  const email = t.dataset.email;

  if (action === "table-select-all") {
    const targetName = String(t.dataset.targetName || "").trim();
    if (!targetName) return;
    const checked = !!t.checked;
    document
      .querySelectorAll(`input[type="checkbox"][name="${targetName}"]:not(:disabled)`)
      .forEach((cb) => {
        cb.checked = checked;
      });
    return;
  }

  if (action === "sv-account-toggle") {
    const wrap = document.getElementById("sv-account-form-inline");
    if (wrap) {
      const cur = wrap.style.display || "none";
      wrap.style.display = cur === "none" ? "block" : "none";
    }
    return;
  }

  if (action === "sv-revision-open") {
    const modal = document.getElementById("revision-modal");
    if (modal) modal.style.display = "flex";
    return;
  }

  if (action === "sv-revision-close") {
    const modal = document.getElementById("revision-modal");
    if (modal) modal.style.display = "none";
    return;
  }

  if (action === "sv-upload-kltn-open") {
    const el = document.getElementById("upload-kltn");
    if (el) {
      el.style.display = "block";
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return;
  }

  if (action === "sv-revision-confirm") {
    const me = window.__DASHBOARD_EMAIL__;
    if (!me) return;
    const cb = document.getElementById("revision-confirm-check");
    if (!cb?.checked) {
      alert("Vui lòng tick xác nhận trước khi bấm Xác nhận.");
      return;
    }
    const prev = loadUserData(me);
    saveUserData(me, { ...prev, revisionConfirmed: true });
    const modal = document.getElementById("revision-modal");
    if (modal) modal.style.display = "none";
    reloadView();
    return;
  }

  if (action === "sv-export-kltn-word") {
    const me = window.__DASHBOARD_EMAIL__;
    if (!me) return;
    const d = loadUserData(me);

    const hasScore =
      (d.kltnFinalScore && String(d.kltnFinalScore).trim()) ||
      (d.kltnGvhdScore && String(d.kltnGvhdScore).trim()) ||
      (d.kltnGvpbScore && String(d.kltnGvpbScore).trim()) ||
      (d.kltnChairScore && String(d.kltnChairScore).trim()) ||
      (d.kltnChairScoreRevision && String(d.kltnChairScoreRevision).trim()) ||
      (d.kltnGuideHdScore && String(d.kltnGuideHdScore).trim());
    if (!hasScore) {
      alert("Chưa có điểm KLTN để xuất.");
      return;
    }

    const studentName = d.studentName || "";
    const studentId = d.studentId || "";
    const topic = d.kltnTopic || d.bcttTopic || "";
    const field = d.kltnField || d.bcttField || "";
    const supervisor = d.kltnSupervisor || d.bcttSupervisor || "";
    const slot = d.kltnSlot || "";

    const gvhdScore = d.kltnGvhdScore || "";
    const gvpbScore = d.kltnGvpbScore || "";
    const chairScore = d.kltnChairScore || "";
    const chairRevisionScore = d.kltnChairScoreRevision || "";
    const finalScore = d.kltnFinalScore || "";
    const guideHdScore = d.kltnGuideHdScore || "";

    const comments = [
      d.gvFeedbackComment ? `Nhận xét (GVPB): ${d.gvFeedbackComment}` : "",
      d.gvBcttComment ? `Nhận xét (GVHD/BCTT): ${d.gvBcttComment}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const baseId = studentId || me.split("@")[0];
    const safeName = (studentName || "SV")
      .toString()
      .trim()
      .replace(/\s+/g, "_");
    const fileName = `KLTN_${baseId}_${safeName}`;

    const body = `
      <div style="font-family:Times New Roman, serif; font-size:12pt">
        <h2 style="text-align:center; margin:0 0 12pt">BÁO CÁO KẾT QUẢ KLTN</h2>
        <p><strong>Email:</strong> ${escapeHtmlLite_(me)}</p>
        <p><strong>Họ tên:</strong> ${escapeHtmlLite_(studentName) || "—"}</p>
        <p><strong>MSSV:</strong> ${escapeHtmlLite_(studentId) || "—"}</p>
        <hr />
        <p><strong>Đề tài:</strong> ${escapeHtmlLite_(topic) || "—"}</p>
        <p><strong>Lĩnh vực:</strong> ${escapeHtmlLite_(field) || "—"}</p>
        <p><strong>GVHD:</strong> ${escapeHtmlLite_(supervisor) || "—"}</p>
        <p><strong>Đợt:</strong> ${escapeHtmlLite_(slot) || "—"}</p>
        <h3 style="margin-top:16pt">Điểm</h3>
        <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse; width:100%">
          <tr>
            <th align="left">GVHD</th>
            <th align="left">GVPB</th>
            <th align="left">Điểm HĐ</th>
            <th align="left">Chủ tịch (sau sửa)</th>
            <th align="left">HD (Hướng dẫn)</th>
            <th align="left">Cuối (TB HĐ)</th>
          </tr>
          <tr>
            <td>${escapeHtmlLite_(gvhdScore) || "—"}</td>
            <td>${escapeHtmlLite_(gvpbScore) || "—"}</td>
            <td>${escapeHtmlLite_(chairScore) || "—"}</td>
            <td>${escapeHtmlLite_(chairRevisionScore) || "—"}</td>
            <td>${escapeHtmlLite_(guideHdScore) || "—"}</td>
            <td>${escapeHtmlLite_(finalScore) || "—"}</td>
          </tr>
        </table>
        <h3 style="margin-top:16pt">Nhận xét</h3>
        <div style="white-space:pre-wrap">${escapeHtmlLite_(comments) || "—"}</div>
      </div>
    `;

    downloadWordDoc_(fileName, body);
    return;
  }

  if (action === "demo-pass-bctt") {
    const me = window.__DASHBOARD_EMAIL__;
    if (!me || !AUTH_DEMO_MODE) return;
    const prev = loadUserData(me);
    saveUserData(me, {
      ...prev,
      bcttStatus: "passed",
      kltnUnlocked: true,
    });
    location.hash = "#sv-track";
    reloadView();
    return;
  }

  if (action === "gv-bctt-approve" && email) {
    const prev = loadUserData(email);
    const topicEl = document.getElementById(`topic-${idSafe(email)}`);
    const topic = topicEl?.value?.trim() || prev.bcttTopic;
    saveUserData(email, {
      ...prev,
      bcttTopic: topic,
      bcttStatus: "passed",
      kltnUnlocked: true,
    });
    reloadView();
    return;
  }

  if (action === "gv-bctt-reject" && email) {
    const prev = loadUserData(email);
    saveUserData(email, {
      ...prev,
      bcttStatus: "rejected",
      kltnUnlocked: false,
    });
    reloadView();
    return;
  }

  if (action === "gv-bctt-batch-approve") {
    document
      .querySelectorAll('input[name="gv-bctt-sel"]:checked')
      .forEach((cb) => {
        const em = cb.value;
        const prev = loadUserData(em);
        const topicEl = document.getElementById(`topic-${idSafe(em)}`);
        const topic = topicEl?.value?.trim() || prev.bcttTopic;
        saveUserData(em, {
          ...prev,
          bcttTopic: topic,
          bcttStatus: "passed",
          kltnUnlocked: true,
        });
      });
    reloadView();
    return;
  }

  if (action === "gv-gvpb-rubric-open" && email) {
    openGvpbRubricModal(email);
    return;
  }

  if (action === "gv-gvpb-rubric-close") {
    closeGvpbRubricModal();
    return;
  }

  if (action === "gv-gvpb-rubric-save") {
    const modal = document.getElementById("gvpb-rubric-modal");
    const studentEmail = modal?.dataset?.studentEmail;
    if (!studentEmail) return;
    const rubric = readGvpbRubricFromModal();
    const prev = loadUserData(studentEmail);
    const cmt =
      document.getElementById(`fb-cmt-${idSafe(studentEmail)}`)?.value ??
      prev.gvFeedbackComment;
    const pbComputed = computeGvpbPbScoreFromRubric(rubric);
    const kltnGvpbScore =
      pbComputed !== ""
        ? String(pbComputed)
        : String(prev.kltnGvpbScore ?? "").trim();
    const merged = {
      ...prev,
      kltnGvpbScore,
      gvFeedbackComment: cmt,
      gvpbRubric: rubric,
    };
    saveUserData(studentEmail, merged);
    alert(
      pbComputed !== ""
        ? `Đã lưu bảng tiêu chí. Điểm PB (trung bình): ${pbComputed}.`
        : "Đã lưu bảng tiêu chí (chưa tính được Điểm PB — nhập điểm TC hoặc Tổng)."
    );
    closeGvpbRubricModal();
    reloadView();
    return;
  }

  if (action === "gv-feedback-save" && email) {
    const prev = loadUserData(email);
    const cmt = document.getElementById(`fb-cmt-${idSafe(email)}`)?.value ?? "";
    const pbComputed = computeGvpbPbScoreFromRubric(prev.gvpbRubric);
    const kltnGvpbScore =
      pbComputed !== ""
        ? String(pbComputed)
        : String(prev.kltnGvpbScore ?? "").trim();
    saveUserData(email, {
      ...prev,
      kltnGvpbScore,
      gvFeedbackComment: cmt,
    });
    alert("Đã lưu nhận xét và cập nhật Điểm PB từ bảng tiêu chí (nếu có).");
    reloadView();
    return;
  }

  if (action === "gv-council-save" && email) {
    const prev = loadUserData(email);
    const meName = String(window.__DASHBOARD_NAME__ || "").trim().toLowerCase();
    if (!meName) {
      alert("Không xác định được họ tên tài khoản đăng nhập.");
      return;
    }
    let memberScores = {};
    try {
      const parsed = JSON.parse(String(prev.kltnCouncilMemberScoresJson || "{}"));
      if (parsed && typeof parsed === "object") memberScores = parsed;
    } catch {
      memberScores = {};
    }
    const v = document.getElementById(`council-member-${idSafe(email)}`)?.value ?? "";
    const trimmed = String(v).trim();
    if (!trimmed) delete memberScores[String(window.__DASHBOARD_NAME__ || "").trim()];
    else memberScores[String(window.__DASHBOARD_NAME__ || "").trim()] = trimmed;

    saveUserData(email, {
      ...prev,
      kltnCouncilMemberScoresJson: JSON.stringify(memberScores),
    });
    alert("Đã lưu điểm thành viên hội đồng.");
    return;
  }

  if (action === "gv-secretary-save-scores" && email) {
    const prev = loadUserData(email);
    const kltnFinalScore = computeSecretaryAverageFromInputs_(email);

    const nowIso = new Date().toISOString();
    const minutesDraft = buildCouncilMinutesDraft_(email);

    saveUserData(email, {
      ...prev,
      kltnFinalScore,
      councilMinutesDraft: minutesDraft,
      councilMinutesDraftUpdatedAt: nowIso,
    });
    updateSecretaryFinalCell_(email);
    alert("Đã đồng bộ điểm Final theo trung bình cộng (Chủ tịch + các thành viên HĐ).");
    reloadView();
    return;
  }


  if (action === "gv-guide-hd-save" && email) {
    const prev = loadUserData(email);
    const hd = document.getElementById(`guide-hd-${idSafe(email)}`)?.value ?? "";
    saveUserData(email, { ...prev, kltnGuideHdScore: hd });
    alert("Đã lưu điểm HD (mục Hướng dẫn).");
    return;
  }

  if (action === "gv-revision-gvhd" && email) {
    const prev = loadUserData(email);
    const ok = t.dataset.approve === "1";
    saveUserData(email, { ...prev, revisionGvhdApproved: ok });
    reloadView();
    return;
  }

  if (action === "gv-revision-chair" && email) {
    const prev = loadUserData(email);
    const ok = t.dataset.approve === "1";
    if (ok && !prev.revisionGvhdApproved) {
      alert("Cần GVHD đồng ý chỉnh sửa trước.");
      return;
    }
    saveUserData(email, { ...prev, revisionChairApproved: ok });
    reloadView();
    return;
  }

  if (action === "gv-revision-chair-score-save" && email) {
    const prev = loadUserData(email);
    const v =
      document.getElementById(`chair-rev-score-${idSafe(email)}`)?.value ?? "";
    saveUserData(email, { ...prev, kltnChairScoreRevision: String(v).trim() });
    alert("Đã lưu điểm chủ tịch (sau chỉnh sửa).");
    reloadView();
    return;
  }

  if (action === "tbm-slot-toggle" && t.dataset.name) {
    const gvName = t.dataset.name;
    let slots = getGvSlots();
    const existing = slots.find((s) => s.name === gvName);
    if (existing) {
      slots = slots.map((s) =>
        s.name === gvName ? { ...s, approved: !s.approved } : s
      );
    } else {
      slots = [...slots, { name: gvName, capacity: 5, approved: true }];
    }
    saveGvSlots(slots);
    reloadView();
    return;
  }

  if (action === "tbm-cap-edit" && t.dataset.name) {
    const gvName = t.dataset.name;
    const cap = parseInt(
      document.getElementById(`slot-cap-${idSafe(gvName)}`)?.value || "0",
      10
    );
    const nextCap = Number.isFinite(cap) ? cap : 5;
    let slots = getGvSlots();
    const existing = slots.find((s) => s.name === gvName);
    if (existing) {
      slots = slots.map((s) =>
        s.name === gvName ? { ...s, capacity: nextCap } : s
      );
    } else {
      slots = [...slots, { name: gvName, capacity: nextCap, approved: false }];
    }
    saveGvSlots(slots);
    reloadView();
    return;
  }

  if (action === "gv-topic-add") {
    const inp = document.getElementById("gv-topic-input");
    const v = inp?.value?.trim();
    if (!v) return;
    addTopicSuggestion(v);
    inp.value = "";
    reloadView();
    return;
  }

  if (action === "gv-guide-turnitin-upload" && email) {
    const input = document.getElementById(`guide-turnitin-${idSafe(email)}`);
    const file = input?.files?.[0];
    if (!file) {
      alert("Chọn file PDF Turnitin trước khi upload.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("File quá lớn (tối đa 10MB).");
      return;
    }
    (async () => {
      try {
        await saveStudentFile(email, "gvGuideTurnitinFile", file);
        const prev = loadUserData(email);
        saveUserData(email, {
          ...prev,
          gvGuideTurnitinFile: file.name,
          gvGuideTurnitinFileUrl: "",
          gvGuideTurnitinFileLocal: true,
        });
        alert("Đã upload file Turnitin (mục Hướng dẫn, lưu trên trình duyệt này).");
        reloadView();
      } catch (err) {
        console.error(err);
        alert("Không upload được file.");
      }
    })();
    return;
  }
});

document.addEventListener("submit", (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement) || form.id !== "form-sv-account") return;
  e.preventDefault();
  const me = window.__DASHBOARD_EMAIL__;
  if (!me) return;
  const prev = loadUserData(me);
  const fd = new FormData(form);
  const sess = getSession();
  const sheetStudy = effectiveStudentSheetLinhVuc({ linh_vuc: sess?.linh_vuc }, prev);
  const studyFromForm = String(fd.get("studentStudyField") || "").trim();
  const studentStudyField = sheetStudy || studyFromForm;
  const next = {
    ...prev,
    studentName: String(fd.get("studentName") || "").trim(),
    studentId: String(fd.get("studentId") || "").trim(),
    studentStudyField,
    phone: String(fd.get("phone") || "").trim(),
  };
  if (sheetStudy) {
    next.bcttField = sheetStudy;
    next.kltnField = sheetStudy;
  }
  saveUserData(me, next);
  alert("Đã lưu thông tin.");
  reloadView();
});

document.addEventListener("change", (e) => {
  const inp = e.target;
  if (!(inp instanceof HTMLInputElement) || inp.type !== "file") return;
  const field = inp.dataset.svFile;
  if (!field) return;
  const me = window.__DASHBOARD_EMAIL__;
  if (!me) return;
  const f = inp.files?.[0];
  if (!f) return;
  if (f.size > 10 * 1024 * 1024) {
    alert("File quá lớn (tối đa 10MB).");
    inp.value = "";
    return;
  }
  if (field === "kltnFileRevised" || field === "kltnExplanationFile") {
    const prev0 = loadUserData(me);
    if (!canUploadKltnRevisedSupplement(prev0)) {
      alert(
        "Chưa thể nộp file này: cần đã nộp bài KLTN chính và đã có điểm cuối (thư ký HĐ lưu) trước."
      );
      inp.value = "";
      return;
    }
  }
  (async () => {
    try {
      await saveStudentFile(me, field, f);
      const prev = loadUserData(me);
      const next = {
        ...prev,
        [field]: f.name,
        [`${field}Url`]: "",
        [`${field}Local`]: true,
      };
      if (field === "kltnFileRevised") next.revisionRequested = true;
      saveUserData(me, next);
      alert(`Đã lưu file: ${f.name}`);
    } catch (err) {
      console.error(err);
      alert("Không lưu được file.");
    }
  })();
});

document.addEventListener("change", (e) => {
  const sel = e.target;
  if (!(sel instanceof HTMLSelectElement)) return;
  if (sel.dataset.tbmPb != null) {
    const studentEmail = sel.dataset.tbmPb;
    const prev = loadUserData(studentEmail);
    saveUserData(studentEmail, { ...prev, gvpbName: sel.value });
    return;
  }
  if (sel.dataset.tbmChair != null) {
    const studentEmail = sel.dataset.tbmChair;
    const prev = loadUserData(studentEmail);
    saveUserData(studentEmail, { ...prev, councilChair: sel.value });
    return;
  }
});

document.addEventListener("change", (e) => {
  const inp = e.target;
  if (!(inp instanceof HTMLInputElement)) return;
  if (inp.dataset.tbmDefense != null) {
    const studentEmail = inp.dataset.tbmDefense;
    const prev = loadUserData(studentEmail);
    saveUserData(studentEmail, { ...prev, defenseDate: inp.value });
  }
});
