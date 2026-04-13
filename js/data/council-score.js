/**
 * Council (HĐ) score = average of member scores that exist in `councilProposedMembersJson`:
 * - Name matches supervisor -> kltnGvhdScore (fallback kltnGuideHdScore)
 * - Name matches GVPB -> kltnGvpbScore
 * - Name matches council chair -> kltnCouncilChairGradingScore
 */

export function parseCouncilScoreInput(v) {
  const n = parseFloat(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
}

function normMemberName(s) {
  return String(s || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function councilMemberNamesFromData(d) {
  const raw = String(d?.councilProposedMembersJson || "").trim();
  if (!raw) return [];
  try {
    const a = JSON.parse(raw);
    if (!Array.isArray(a)) return [];
    return a.map((x) => String(x || "").trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * @returns {{ average: number | null, count: number }}
 */
export function computeCouncilMemberAverageScore(data) {
  const d = data && typeof data === "object" ? data : {};
  const members = [...new Set(councilMemberNamesFromData(d).map(normMemberName))].filter(
    Boolean
  );

  const chairN = normMemberName(d.councilChair);
  const supN = normMemberName(d.kltnSupervisor || d.bcttSupervisor);
  const gvpbN = normMemberName(d.gvpbName);

  const nums = [];

  if (members.length) {
    if (supN && members.includes(supN)) {
      const v = parseCouncilScoreInput(d.kltnGvhdScore ?? d.kltnGuideHdScore);
      if (v !== null) nums.push(v);
    }
    if (gvpbN && members.includes(gvpbN)) {
      const v = parseCouncilScoreInput(d.kltnGvpbScore);
      if (v !== null) nums.push(v);
    }
    if (chairN && members.includes(chairN)) {
      const v = parseCouncilScoreInput(d.kltnCouncilChairGradingScore);
      if (v !== null) nums.push(v);
    }
  } else {
    const g = parseCouncilScoreInput(d.kltnCouncilChairGradingScore);
    if (g !== null) nums.push(g);
  }

  if (!nums.length) return { average: null, count: 0 };
  const average = nums.reduce((a, b) => a + b, 0) / nums.length;
  return { average, count: nums.length };
}
