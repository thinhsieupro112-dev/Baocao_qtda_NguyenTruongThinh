import { registerView } from "../registry.js";
import { getAllStudents } from "../../data/student-list.js";
import { pushToSheet } from "../../data/sheets-sync.js";
import {
  loadCouncilRosterDraft,
  saveCouncilRosterDraft,
  saveLastCouncilNameForTbm,
  loadLastCouncilNameForTbm,
} from "../../data/council-draft-store.js";
import { escapeHtml, escapeAttr, idSafe } from "../helpers.js";

/**
 * Hàm tạo danh sách <option> Giảng viên (Đã lọc theo bộ môn)
 */
function getGvOptions(selectedName = "", tbmField = "", placeholder = "— Chọn GV —") {
  const allGvData = window.__REAL_GV_FULL_DATA__ || [];

  const filteredGvs = allGvData.filter((gv) => gv.linh_vuc === tbmField);

  if (allGvData.length === 0) return '<option value="">(Đang tải...)</option>';
  if (filteredGvs.length === 0) return '<option value="">(Không có GV)</option>';

  return (
    `<option value="">${placeholder}</option>` +
    filteredGvs
      .map(
        (gv) => `
      <option value="${escapeAttr(gv.ho_ten)}" ${gv.ho_ten === selectedName ? "selected" : ""}>
        ${escapeHtml(gv.ho_ten)}
      </option>
    `
      )
      .join("")
  );
}

function hasSubmittedKltn(d) {
  return (
    !!(String(d.kltnFileUrl || "").trim()) ||
    d.kltnFileLocal === true ||
    !!(String(d.kltnFile || "").trim())
  );
}

function memberNamesFromDraftOrData(draft, rosterRows) {
  if (draft.memberNames && draft.memberNames.length) return draft.memberNames;
  for (const r of rosterRows) {
    const raw = String(r.data?.councilProposedMembersJson || "").trim();
    if (!raw) continue;
    try {
      const a = JSON.parse(raw);
      if (Array.isArray(a) && a.length) return a;
    } catch {
      /* ignore */
    }
  }
  return [];
}

registerView("tbm-assign-hd", (ctx) => {
  const tbmField = ctx.linh_vuc || "";
  const tbmEmail = String(ctx.email || "").trim().toLowerCase();

  const allStudents = getAllStudents();
  const rows = allStudents.filter((r) => {
    if (!r.data.kltnTopic) return false;
    const svField = (r.data.kltnField || r.data.bcttField || "").trim();
    if (!tbmField) return true;
    return svField === tbmField;
  });

  if (!window.__REAL_GV_FULL_DATA__ || window.__REAL_GV_FULL_DATA__.length === 0) {
    setTimeout(() => {
      document.querySelectorAll('select[data-type="gv-hd-select"]').forEach((sel) => {
        const saved = sel.dataset.saved || "";
        const ph = sel.dataset.placeholder || "— Chọn GV —";
        sel.innerHTML = getGvOptions(saved, tbmField, ph);
      });
    }, 1000);
  }

  const councilNamesInRows = [
    ...new Set(
      rows.map((r) => String(r.data.defenseCouncil || "").trim()).filter(Boolean)
    ),
  ];
  const presetCouncilName = councilNamesInRows.length === 1 ? councilNamesInRows[0] : "";
  const rosterCouncilInput =
    String(presetCouncilName || loadLastCouncilNameForTbm(tbmEmail, tbmField) || "").trim();

  const rosterDraft = loadCouncilRosterDraft(tbmEmail, tbmField, rosterCouncilInput);

  const allGv = (typeof window !== "undefined" && window.__REAL_GV_FULL_DATA__) || [];
  const rawMembers = !tbmField
    ? [...allGv]
    : [...allGv].filter((g) => String(g.linh_vuc || "").trim() === tbmField);
  const seenNames = new Set();
  const membersInField = rawMembers
    .filter((g) => {
      const n = String(g.ho_ten || "").trim();
      if (!n || seenNames.has(n)) return false;
      seenNames.add(n);
      return true;
    })
    .sort((a, b) =>
      String(a.ho_ten || "").localeCompare(String(b.ho_ten || ""), "vi")
    );

  const memberNamesForUi = memberNamesFromDraftOrData(rosterDraft, rows);

  const memberCheckboxes = membersInField.length
    ? membersInField
        .map((gv) => {
          const name = String(gv.ho_ten || "").trim();
          if (!name) return "";
          const checked = memberNamesForUi.includes(name) ? " checked" : "";
          return `<label style="display:block;margin:0.2rem 0;font-size:0.86rem;line-height:1.35"><input type="checkbox" name="tbm-council-member" value="${escapeAttr(name)}"${checked}/> ${escapeHtml(name)}</label>`;
        })
        .join("")
    : `<p style="font-size:0.85rem;color:var(--color-text-muted);margin:0">Không có GV theo lĩnh vực (Sheet / <code>linh_vuc</code> TBM).</p>`;

  const rosterRows = rows.filter((r) => hasSubmittedKltn(r.data));
  const rosterTableBody = rosterRows.length
    ? rosterRows
        .map((r) => {
          const d = r.data;
          const fromData =
            d.councilChotIncluded === true ||
            String(d.councilChotIncluded || "").toLowerCase() === "true";
          const draftSet = new Set(
            (rosterDraft.selectedSvEmails || []).map((e) =>
              String(e || "").trim().toLowerCase()
            )
          );
          const fromDraft = draftSet.has(String(r.email || "").trim().toLowerCase());
          const checked = fromData || fromDraft ? " checked" : "";
          const disabled = rosterDraft.finalized ? "" : " disabled";
          const title = rosterDraft.finalized
            ? "Tick = chọn, bỏ tick = không chọn — có thể sửa từng dòng sau «Chọn tất cả sinh viên»"
            : "Chốt danh sách thành viên trước";
          const cbId = `tbm-roster-sv-${idSafe(r.email)}`;
          return `
      <tr>
        <td>
          ${escapeHtml(r.email)}<br/>
          <span style="font-size:0.82em;color:var(--color-text-muted)">${escapeHtml(d.studentName || "")}</span>
        </td>
        <td>${escapeHtml(d.kltnTopic || "—")}</td>
        <td style="text-align:center;vertical-align:middle;padding:0.6rem 0.5rem">
          <label for="${escapeAttr(cbId)}" style="display:inline-flex;align-items:center;justify-content:center;gap:0.45rem;cursor:${rosterDraft.finalized ? "pointer" : "not-allowed"};user-select:none;margin:0">
            <input type="checkbox" class="tbm-roster-sv-pick" data-email="${escapeAttr(r.email)}" id="${escapeAttr(cbId)}" title="${escapeAttr(title)}"${checked}${disabled} style="width:1.25rem;height:1.25rem;margin:0;cursor:inherit;flex-shrink:0;accent-color:var(--color-primary, #1a365d)" />
            <span style="font-size:0.8rem;color:var(--color-text-muted);white-space:nowrap">${rosterDraft.finalized ? "Chọn" : "—"}</span>
          </label>
        </td>
      </tr>`;
        })
        .join("")
    : `<tr><td colspan="3">Chưa có sinh viên đã nộp file KLTN (cùng lĩnh vực).</td></tr>`;

  const body = rows
    .map((r) => {
      const safeId = r.email.replace(/[@.]/g, "_");

      const councilName = r.data.defenseCouncil || "";
      const savedChair = r.data.councilChair || "";
      const savedSec = r.data.committeeSecretary || "";

      return `
      <tr>
        <td>
          <strong>${escapeHtml(r.email)}</strong><br/>
          <span style="font-size:0.85em; color:var(--color-text-muted);">${escapeHtml(r.data.kltnTopic)}</span>
        </td>
        <td>${escapeHtml(r.data.kltnSupervisor)}</td>
        <td>${escapeHtml(r.data.gvpbName || r.data.kltnReviewerEmail || "Chưa có GVPB")}</td>
        <td>
          <input type="text" id="hd-name-${safeId}" value="${escapeAttr(councilName)}" placeholder="VD: HĐ 01" style="width: 80px; padding: 4px; border: 1px solid #ccc; border-radius: 4px;" />
        </td>
        <td>
          <select id="hd-chair-${safeId}" data-type="gv-hd-select" data-saved="${escapeAttr(savedChair)}" data-placeholder="— Chủ tịch —" style="margin-bottom: 6px; width: 100%; padding:4px;">
            ${getGvOptions(savedChair, tbmField, "— Chủ tịch —")}
          </select><br/>
          <select id="hd-sec-${safeId}" data-type="gv-hd-select" data-saved="${escapeAttr(savedSec)}" data-placeholder="— Thư ký —" style="width: 100%; padding:4px;">
            ${getGvOptions(savedSec, tbmField, "— Thư ký —")}
          </select>
        </td>
        <td style="text-align:center;">
          <button type="button" class="btn-sm primary" data-action="tbm-save-hd" data-email="${escapeAttr(r.email)}">Lưu HĐ</button>
        </td>
      </tr>`;
    })
    .join("");

  return `
    <section>
      <h3 style="margin:0 0 0.75rem;font-size:1.05rem">Chốt danh sách hội đồng &amp; sinh viên</h3>
      <div style="display:flex;flex-wrap:wrap;gap:1rem;align-items:flex-start;margin-bottom:0.75rem">
        <div style="min-width:12rem">
          <label style="display:block;font-size:0.82rem;margin-bottom:0.25rem"><strong>Tên hội đồng</strong></label>
          <input type="text" id="tbm-roster-council-name" value="${escapeAttr(rosterCouncilInput)}" placeholder="VD: HĐ 01" style="width:100%;max-width:16rem;padding:6px;border:1px solid #ccc;border-radius:4px" />
          ${councilNamesInRows.length > 1 ? `<p style="font-size:0.78rem;color:var(--color-text-muted);margin:0.35rem 0 0">Có nhiều tên HĐ trong danh sách — gõ đúng tên để chỉnh từng hội đồng.</p>` : ""}
        </div>
        <div style="flex:1;min-width:14rem;max-width:22rem;padding:0.65rem 0.85rem;border:1px solid var(--color-border, #ddd);border-radius:6px">
          <strong style="font-size:0.86rem">Thành viên (cùng lĩnh vực)</strong>
          <div style="max-height:11rem;overflow:auto;margin-top:0.35rem">${memberCheckboxes}</div>
        </div>
      </div>
      <div class="toolbar" style="margin-bottom:0.75rem;display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center">
        <button type="button" class="btn-sm primary" data-action="tbm-council-roster-finalize" data-field="${escapeAttr(tbmField)}">Chốt danh sách thành viên</button>
        <button type="button" class="btn-sm" data-action="tbm-council-roster-tick-all">Chọn tất cả sinh viên</button>
        <button type="button" class="btn-sm" data-action="tbm-council-roster-untick-all">Bỏ chọn tất cả sinh viên</button>
        <button type="button" class="btn-sm primary" data-action="tbm-council-roster-save" data-field="${escapeAttr(tbmField)}">Lưu danh sách sinh viên</button>
      </div>
      <div class="table-wrap" style="margin-bottom:2rem">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sinh viên</th>
              <th>Đề tài</th>
              <th scope="col">Chọn vào danh sách HĐ</th>
            </tr>
          </thead>
          <tbody>${rosterTableBody}</tbody>
        </table>
      </div>

      <h3 style="margin:0 0 0.5rem;font-size:1.05rem">Phân công Chủ tịch / Thư ký theo sinh viên</h3>
      <p style="font-size:0.85rem; color:var(--color-text-muted); margin-bottom:1rem;">Nhập Tên Hội đồng và phân vai trò Chủ tịch, Thư ký cho từng Sinh viên. Giảng viên được chọn làm <strong>Chủ tịch</strong> sẽ thấy đúng sinh viên ở mục <strong>Hội đồng</strong> (chấm điểm) và <strong>Chủ tịch (duyệt sửa)</strong>; <strong>Thư ký</strong> thấy đúng danh sách ở mục <strong>Thư ký HĐ</strong>. Dữ liệu đồng bộ lên Sheet.</p>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Sinh viên & Đề tài</th><th>GVHD</th><th>GVPB</th><th>Tên HĐ</th><th>Phân vai trò</th><th>Hành động</th></tr>
          </thead>
          <tbody>${body || `<tr><td colspan="6" style="text-align:center">${tbmField ? `Không có sinh viên thuộc bộ môn ${escapeHtml(tbmField)}.` : "Không có sinh viên KLTN hoặc thiếu linh_vuc TBM trên Sheet."}</td></tr>`}</tbody>
        </table>
      </div>
    </section>`;
});

document.addEventListener("click", async (e) => {
  const t = e.target.closest("button[data-action]");
  if (!t) return;

  const action = t.getAttribute("data-action");
  const field = String(t.getAttribute("data-field") || "").trim();
  const tbm = String(window.__DASHBOARD_EMAIL__ || "").trim().toLowerCase();

  if (action === "tbm-council-roster-finalize") {
    const councilName = document.getElementById("tbm-roster-council-name")?.value?.trim() || "";
    if (!councilName) {
      alert("⚠️ Nhập Tên hội đồng (trùng cột Tên HĐ bên dưới).");
      return;
    }
    if (!tbm) return;
    const boxes = document.querySelectorAll('input[name="tbm-council-member"]:checked');
    const names = [...boxes].map((b) => String(b.value || "").trim()).filter(Boolean);
    const prev = loadCouncilRosterDraft(tbm, field, councilName);
    saveCouncilRosterDraft(tbm, field, councilName, {
      memberNames: names,
      finalized: true,
      selectedSvEmails: prev.selectedSvEmails || [],
    });
    alert("✅ Đã chốt danh sách thành viên. Có thể tick sinh viên đã nộp KLTN, rồi Lưu danh sách sinh viên.");
    location.reload();
    return;
  }

  if (action === "tbm-council-roster-tick-all") {
    document.querySelectorAll("input.tbm-roster-sv-pick:not(:disabled)").forEach((el) => {
      if (el instanceof HTMLInputElement) el.checked = true;
    });
    return;
  }

  if (action === "tbm-council-roster-untick-all") {
    document.querySelectorAll("input.tbm-roster-sv-pick:not(:disabled)").forEach((el) => {
      if (el instanceof HTMLInputElement) el.checked = false;
    });
    return;
  }

  if (action === "tbm-council-roster-save") {
    const councilName = document.getElementById("tbm-roster-council-name")?.value?.trim() || "";
    if (!councilName) {
      alert("⚠️ Nhập Tên hội đồng.");
      return;
    }
    if (!tbm) return;
    const draft = loadCouncilRosterDraft(tbm, field, councilName);
    if (!draft.finalized) {
      alert("⚠️ Cần bấm Chốt danh sách thành viên trước.");
      return;
    }
    const memberBoxes = document.querySelectorAll('input[name="tbm-council-member"]:checked');
    const names = [...memberBoxes].map((b) => String(b.value || "").trim()).filter(Boolean);
    const membersJson = JSON.stringify(names);
    const picks = document.querySelectorAll("input.tbm-roster-sv-pick");
    const selectedEmails = [];

    const { loadUserData, saveUserData } = await import("../../data/store.js");

    for (const cb of picks) {
      if (!(cb instanceof HTMLInputElement)) continue;
      const em = String(cb.getAttribute("data-email") || "").trim();
      if (!em) continue;
      const prev = loadUserData(em);
      const on = cb.checked === true;
      if (on) selectedEmails.push(em.toLowerCase());
      saveUserData(em, {
        ...prev,
        councilChotIncluded: on,
        councilProposedMembersJson: membersJson,
      });
    }
    saveCouncilRosterDraft(tbm, field, councilName, {
      memberNames: names,
      finalized: true,
      selectedSvEmails: selectedEmails,
    });
    alert("✅ Đã lưu danh sách sinh viên và thành viên (đồng bộ local + Sheet nếu bật).");
    location.reload();
    return;
  }

  if (action !== "tbm-save-hd") return;

  const btn = t;
  const svEmail = btn.getAttribute("data-email");
  const safeId = svEmail.replace(/[@.]/g, "_");

  const hdName = document.getElementById(`hd-name-${safeId}`)?.value.trim() || "";
  const hdChair = document.getElementById(`hd-chair-${safeId}`)?.value.trim() || "";
  const hdSec = document.getElementById(`hd-sec-${safeId}`)?.value.trim() || "";

  if (!hdName || !hdChair || !hdSec) {
    return alert("⚠️ Vui lòng nhập Tên HĐ và chọn đầy đủ Chủ tịch, Thư ký!");
  }

  btn.textContent = "Đang lưu...";
  btn.disabled = true;

  try {
    const { getAllStudents: getStudents } = await import("../../data/student-list.js");
    const { applyRemoteUserSnapshot } = await import("../../data/store.js");
    const studentInfo = getStudents().find((s) => s.email === svEmail);

    if (studentInfo) {
      const updatedData = {
        ...studentInfo.data,
        defenseCouncil: hdName,
        councilChair: hdChair,
        committeeSecretary: hdSec,
      };

      await pushToSheet("saveUserData", svEmail, updatedData);
      applyRemoteUserSnapshot(svEmail, {
        defenseCouncil: hdName,
        councilChair: hdChair,
        committeeSecretary: hdSec,
      });
      alert("✅ Đã lưu phân công Hội đồng (đã gửi lên Google Sheet).");
      location.reload();
      return;
    }
  } catch (err) {
    alert("❌ Lỗi mạng khi lưu dữ liệu!");
  } finally {
    btn.textContent = "Lưu HĐ";
    btn.disabled = false;
  }
});
