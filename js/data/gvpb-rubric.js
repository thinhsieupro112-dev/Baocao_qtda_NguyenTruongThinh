/** Chuẩn hoá cấu trúc rubric phản biện (10 tiêu chí + tổng). */
export function normalizeGvpbRubric(raw) {
  const criteriaIn = raw && Array.isArray(raw.criteria) ? raw.criteria : [];
  const criteria = Array.from({ length: 10 }, (_, i) => ({
    score: String(criteriaIn[i]?.score ?? ""),
    comment: String(criteriaIn[i]?.comment ?? ""),
  }));
  return { criteria, total: String(raw?.total ?? "") };
}

/**
 * Điểm PB (trung bình): ưu tiên trung bình cộng các điểm TC1–TC10 đã nhập (số hợp lệ).
 * Nếu không có TC nào hợp lệ nhưng có ô Tổng điểm: PB = Tổng / 10 (coi tổng là tổng 10 tiêu chí).
 * @returns {number | ""}
 */
export function computeGvpbPbScoreFromRubric(raw) {
  const r = normalizeGvpbRubric(raw);
  const nums = [];
  for (const c of r.criteria) {
    const v = parseFloat(String(c.score ?? "").trim().replace(",", "."));
    if (Number.isFinite(v)) nums.push(v);
  }
  if (nums.length > 0) {
    const sum = nums.reduce((a, b) => a + b, 0);
    return Math.round((sum / nums.length) * 100) / 100;
  }
  const t = parseFloat(String(r.total ?? "").trim().replace(",", "."));
  if (Number.isFinite(t)) {
    return Math.round((t / 10) * 100) / 100;
  }
  return "";
}

export function formatGvpbPbScoreForDisplay(raw, fallbackKltnGvpbScore) {
  const v = computeGvpbPbScoreFromRubric(raw);
  if (v !== "") return String(v);
  const f = String(fallbackKltnGvpbScore ?? "").trim();
  return f || "—";
}
