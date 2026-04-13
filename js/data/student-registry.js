/**
 * Danh sách email SV đã từng lưu — để GV/TBM xem toàn bộ (demo, localStorage).
 */
const KEY = "bctt_kltn_registry_emails";

export function getRegisteredEmails() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function registerStudentEmail(email) {
  const e = String(email || "")
    .trim()
    .toLowerCase();
  if (!e) return;
  const arr = getRegisteredEmails();
  if (!arr.includes(e)) {
    arr.push(e);
    localStorage.setItem(KEY, JSON.stringify(arr));
  }
}
