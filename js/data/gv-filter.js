function isCouncilChotIncluded_(d) {
  const x = d && typeof d === "object" ? d.councilChotIncluded : undefined;
  return x === true || String(x || "").toLowerCase() === "true";
}

/**
 * Bổ sung SV cùng tên HĐ, đã chốt trong danh sách HĐ (`councilChotIncluded`),
 * cùng Chủ tịch / Thư ký (hoặc cột vai trò còn trống) để bảng hiển thị đủ thành viên.
 * @param {{ email: string, data: object }[]} baseRows
 * @param {{ email: string, data: object }[]} allRows
 * @param {{ chairName?: string, secretaryName?: string }} opts
 */
export function expandDefenseCouncilRosterPeers(baseRows, allRows, opts) {
  const base = Array.isArray(baseRows) ? baseRows : [];
  const all = Array.isArray(allRows) ? allRows : [];
  const chairLower = String(opts?.chairName || "").trim().toLowerCase();
  const secLower = String(opts?.secretaryName || "").trim().toLowerCase();
  if (!chairLower && !secLower) return base;

  const map = new Map(
    base.map((r) => [String(r.email || "").trim().toLowerCase(), r]).filter(([k]) => k)
  );
  const dcSet = new Set();
  for (const r of base) {
    const dc = String(r?.data?.defenseCouncil || "").trim();
    if (dc) dcSet.add(dc);
  }
  if (!dcSet.size) return base;

  function roleOk(d) {
    if (chairLower) {
      const c = String(d.councilChair || "").trim().toLowerCase();
      return c === chairLower || c === "";
    }
    if (secLower) {
      const s = String(d.committeeSecretary || "").trim().toLowerCase();
      return s === secLower || s === "";
    }
    return false;
  }

  for (const r of all) {
    const em = String(r?.email || "").trim().toLowerCase();
    if (!em || map.has(em)) continue;
    const d = r.data && typeof r.data === "object" ? r.data : {};
    const dc = String(d.defenseCouncil || "").trim();
    if (!dcSet.has(dc)) continue;
    if (!isCouncilChotIncluded_(d)) continue;
    if (!String(d.kltnTopic || "").trim()) continue;
    if (!roleOk(d)) continue;
    map.set(em, r);
  }

  return [...map.values()].sort((a, b) =>
    String(a.email || "").localeCompare(String(b.email || ""), "vi")
  );
}

/**
 * Chỉ hiển thị sinh viên thuộc đúng giảng viên đang đăng nhập
 * bằng cách so khớp email giảng viên.
 */
export function filterStudentsForGv(gvEmail, rows) {
  const currentEmail = String(gvEmail || "").trim().toLowerCase();

  if (!currentEmail) return [];

  return (Array.isArray(rows) ? rows : []).filter((r) => {
    const data = r && r.data ? r.data : {};

    const bcttEmail = String(data.bcttSupervisorEmail || "")
      .trim()
      .toLowerCase();

    const kltnEmail = String(data.kltnSupervisorEmail || "")
      .trim()
      .toLowerCase();

    return bcttEmail === currentEmail || kltnEmail === currentEmail;
  });
}

/**
 * Sinh viên do thư ký HĐ phụ trách: khớp `committeeSecretary` với họ tên GV đăng nhập (`ctx.name`).
 * Nếu không có bản ghi nào khớp (hoặc chưa có tên), giữ hành vi cũ — danh sách theo GVHD.
 * @param {{ email: string, name?: string }} ctx
 * @param {{ email: string, data: object }[]} rows
 */
export function filterStudentsForSecretary(ctx, rows) {
  const secName = String(ctx?.name || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  let base = null;
  let matchedBySec = false;
  if (secName) {
    const bySec = list.filter((r) => {
      const assigned = String(r?.data?.committeeSecretary || "").trim();
      return assigned && assigned.toLowerCase() === secName.toLowerCase();
    });
    if (bySec.length) {
      base = bySec;
      matchedBySec = true;
    }
  }
  if (!base) base = filterStudentsForGv(ctx.email, list);
  if (matchedBySec) return expandDefenseCouncilRosterPeers(base, list, { secretaryName: secName });
  return base;
}

/**
 * Sinh viên do Chủ tịch HĐ phụ trách: khớp `councilChair` với họ tên GV (`ctx.name`) do TBM chỉ định.
 * Nếu không khớp, giữ danh sách theo GVHD như trước.
 * @param {{ email: string, name?: string }} ctx
 * @param {{ email: string, data: object }[]} rows
 */
export function filterStudentsForCouncilChair(ctx, rows) {
  const chairName = String(ctx?.name || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  let base = null;
  let matchedByChair = false;
  if (chairName) {
    const byChair = list.filter((r) => {
      const assigned = String(r?.data?.councilChair || "").trim();
      return assigned && assigned.toLowerCase() === chairName.toLowerCase();
    });
    if (byChair.length) {
      base = byChair;
      matchedByChair = true;
    }
  }
  if (!base) base = filterStudentsForGv(ctx.email, list);
  if (matchedByChair) return expandDefenseCouncilRosterPeers(base, list, { chairName });
  return base;
}

/**
 * GVPB: chỉ SV mà TBM đã phân (khớp họ tên GV hoặc email phản biện).
 * @param {{ email: string, name?: string }} ctx
 */
export function filterStudentsForGvpb(ctx, rows) {
  const name = String(ctx?.name || "").trim().toLowerCase();
  const em = String(ctx?.email || "").trim().toLowerCase();
  const list = Array.isArray(rows) ? rows : [];
  return list.filter((r) => {
    const d = r?.data || {};
    if (!String(d.kltnTopic || "").trim()) return false;
    const gvpb = String(d.gvpbName || "").trim().toLowerCase();
    const rev = String(d.kltnReviewerEmail || "").trim().toLowerCase();
    if (name && gvpb && gvpb === name) return true;
    if (em && rev && rev === em) return true;
    if (name && rev && rev === name) return true;
    return false;
  });
}

/**
 * Chủ tịch HĐ — không fallback GVHD; không có phân công thì danh sách rỗng.
 */
export function filterStudentsForCouncilChairRole(ctx, rows) {
  const chairName = String(ctx?.name || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  if (!chairName) return [];
  const byChair = list.filter((r) => {
    const assigned = String(r?.data?.councilChair || "").trim();
    return assigned && assigned.toLowerCase() === chairName.toLowerCase();
  });
  if (!byChair.length) return [];
  return expandDefenseCouncilRosterPeers(byChair, list, { chairName });
}

/**
 * Hội đồng (chấm điểm): cho phép cả Chủ tịch HĐ và Thành viên HĐ (TBM chốt trong councilProposedMembersJson).
 * @param {{ email: string, name?: string }} ctx
 * @param {{ email: string, data: object }[]} rows
 */
export function filterStudentsForCouncilRole(ctx, rows) {
  const name = String(ctx?.name || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  if (!name) return [];
  const lower = name.toLowerCase();

  const byChair = list.filter((r) => {
    const assigned = String(r?.data?.councilChair || "").trim().toLowerCase();
    return assigned && assigned === lower;
  });

  const byMember = list.filter((r) => {
    const d = r?.data || {};
    if (!String(d.kltnTopic || "").trim()) return false;
    const included = isCouncilChotIncluded_(d);
    if (!included) return false;
    try {
      const arr = JSON.parse(String(d.councilProposedMembersJson || "[]"));
      if (!Array.isArray(arr)) return false;
      return arr.map((x) => String(x || "").trim().toLowerCase()).includes(lower);
    } catch {
      return false;
    }
  });

  const map = new Map();
  [...byChair, ...byMember].forEach((r) => {
    const k = String(r?.email || "").trim().toLowerCase();
    if (k) map.set(k, r);
  });
  const base = [...map.values()];
  if (!base.length) return [];

  return expandDefenseCouncilRosterPeers(base, list, { chairName: name });
}

/**
 * Thư ký HĐ — không fallback GVHD.
 */
export function filterStudentsForSecretaryRole(ctx, rows) {
  const secName = String(ctx?.name || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  if (!secName) return [];
  const bySec = list.filter((r) => {
    const assigned = String(r?.data?.committeeSecretary || "").trim();
    return assigned && assigned.toLowerCase() === secName.toLowerCase();
  });
  if (!bySec.length) return [];
  return expandDefenseCouncilRosterPeers(bySec, list, { secretaryName: secName });
}