/**
 * Nháp chốt danh sách hội đồng — mục Phân công HĐ (TBM).
 * Khóa: TBM + lĩnh vực + tên hội đồng (trùng «Tên HĐ» trong bảng phân công).
 */
const PREFIX = "bctt_council_roster_v1_";
const LAST_PREFIX = "bctt_council_roster_last_v1_";

function key(tbmEmail, field, councilName) {
  const e = String(tbmEmail || "").trim().toLowerCase();
  const f = String(field || "").trim();
  const c = String(councilName || "").trim();
  return PREFIX + encodeURIComponent(e) + "_" + encodeURIComponent(f) + "_" + encodeURIComponent(c);
}

function lastCouncilKey(tbmEmail, field) {
  const e = String(tbmEmail || "").trim().toLowerCase();
  const f = String(field || "").trim();
  return LAST_PREFIX + encodeURIComponent(e) + "_" + encodeURIComponent(f);
}

/** Remember last council name for this TBM+field (reload used to clear the input). */
export function saveLastCouncilNameForTbm(tbmEmail, field, councilName) {
  const c = String(councilName || "").trim();
  if (!c) return;
  try {
    localStorage.setItem(lastCouncilKey(tbmEmail, field), c);
  } catch {
    /* ignore */
  }
}

export function loadLastCouncilNameForTbm(tbmEmail, field) {
  try {
    return String(localStorage.getItem(lastCouncilKey(tbmEmail, field)) || "").trim();
  } catch {
    return "";
  }
}

/**
 * @returns {{ memberNames: string[], finalized: boolean, selectedSvEmails: string[] }}
 */
export function loadCouncilRosterDraft(tbmEmail, field, councilName) {
  const empty = { memberNames: [], finalized: false, selectedSvEmails: [] };
  if (!String(councilName || "").trim()) return { ...empty };
  try {
    const raw = localStorage.getItem(key(tbmEmail, field, councilName));
    if (!raw) return { ...empty };
    const o = JSON.parse(raw);
    return {
      memberNames: Array.isArray(o.memberNames) ? o.memberNames : [],
      finalized: o.finalized === true,
      selectedSvEmails: Array.isArray(o.selectedSvEmails) ? o.selectedSvEmails : [],
    };
  } catch {
    return { ...empty };
  }
}

/**
 * @param {{ memberNames?: string[], finalized?: boolean, selectedSvEmails?: string[] }} draft
 */
export function saveCouncilRosterDraft(tbmEmail, field, councilName, draft) {
  const c = String(councilName || "").trim();
  if (!c) return;
  const prev = loadCouncilRosterDraft(tbmEmail, field, c);
  const next = {
    memberNames: draft.memberNames ?? prev.memberNames,
    finalized: draft.finalized ?? prev.finalized,
    selectedSvEmails: draft.selectedSvEmails ?? prev.selectedSvEmails,
  };
  localStorage.setItem(key(tbmEmail, field, c), JSON.stringify(next));
}
