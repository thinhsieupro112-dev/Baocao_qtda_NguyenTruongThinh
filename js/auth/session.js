const KEY = "bctt_kltn_session";

/**
 * @returns {{ email: string, role: string, linh_vuc?: string, name?: string, at: number } | null}
 */
export function getSession() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * @param {{ email: string, role: string, linh_vuc?: string, name?: string }} user
 */
export function setSession(user) {
  const payload = {
    email: user.email,
    role: user.role,
    linh_vuc: String(user.linh_vuc || "").trim(),
    name: String(user.name || "").trim(),
    at: Date.now(),
  };
  sessionStorage.setItem(KEY, JSON.stringify(payload));
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
}

/**
 * Gộp thêm trường vào session hiện tại (vd. cập nhật linh_vuc sau khi đồng bộ Sheet).
 * @param {{ linh_vuc?: string, name?: string, role?: string } | Record<string, string>} partial
 */
export function patchSession(partial) {
  const cur = getSession();
  if (!cur || !partial || typeof partial !== "object") return;
  setSession({
    email: cur.email,
    role: String(partial.role || cur.role || "").trim(),
    name: String(partial.name || cur.name || "").trim(),
    linh_vuc: String(partial.linh_vuc !== undefined ? partial.linh_vuc : cur.linh_vuc || "").trim(),
  });
}

export function requireSession(redirectTo = "index.html") {
  const s = getSession();
  if (!s) {
    window.location.href = redirectTo;
    return null;
  }
  return s;
}
