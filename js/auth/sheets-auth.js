import { APPS_SCRIPT_WEB_APP_URL } from "../config.js";

function roleFromEmail(email) {
  const em = String(email || "").trim().toLowerCase();

  if (em.endsWith("@student.hcmute.edu.vn")) return "SV";
  if (em.endsWith("@hcmute.edu.vn")) return "GV";
  if (em.endsWith("@gmail.com")) return "TBM";

  return "";
}

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

function isSchoolEmail(email) {
  const em = String(email || "").trim().toLowerCase();
  return em.endsWith("@student.hcmute.edu.vn") || em.endsWith("@hcmute.edu.vn");
}

function buildGetUrl(action) {
  const base = String(APPS_SCRIPT_WEB_APP_URL || "").trim();
  if (!base) throw new Error("Thiếu APPS_SCRIPT_WEB_APP_URL trong config.js");

  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}action=${encodeURIComponent(action)}`;
}

export async function fetchLoginUsersFromSheet() {
  const url = buildGetUrl("loginUsers");

  const res = await fetch(url, {
    method: "GET",
    mode: "cors",
  });

  if (!res.ok) {
    throw new Error(`Không đọc được danh sách tài khoản (${res.status})`);
  }

  const json = await res.json();

  if (!json.ok) {
    throw new Error(json.error || "Lấy danh sách tài khoản thất bại");
  }

  return Array.isArray(json.users) ? json.users : [];
}

export async function loginWithSheet(email, password) {
  const inputEmail = String(email || "").trim().toLowerCase();
  const inputPassword = String(password || "").trim();

  if (!inputEmail || !inputPassword) {
    return {
      ok: false,
      error: "Vui lòng nhập email và mật khẩu",
    };
  }

  const users = await fetchLoginUsersFromSheet();

  const row = users.find((u) => {
    const userEmail = String(u.email || "").trim().toLowerCase();
    const userPassword = String(u.mat_khau || "").trim();
    return userEmail === inputEmail && userPassword === inputPassword;
  });

  if (!row) {
    return {
      ok: false,
      error: "Sai tài khoản hoặc mật khẩu",
    };
  }

  return {
    ok: true,
    email: String(row.email || "").trim().toLowerCase(),
    role: normalizeRole(row.role) || roleFromEmail(row.email),
    name: String(row.ho_ten || row.name || "").trim(),
    studentId: String(row.mssv || row.studentId || "").trim(),
    phone: String(row.phone || "").trim(),
    linh_vuc: String(row.linh_vuc || row.Linh_vuc || row.field || "").trim(),
  };
}

export async function loginWithSchoolEmail(email) {
  const inputEmail = String(email || "").trim().toLowerCase();

  if (!inputEmail) {
    return {
      ok: false,
      error: "Vui lòng nhập email trường",
    };
  }

  if (!isSchoolEmail(inputEmail)) {
    return {
      ok: false,
      error: "Chỉ hỗ trợ email trường HCMUTE",
    };
  }

  const users = await fetchLoginUsersFromSheet();
  const row = users.find((u) => String(u.email || "").trim().toLowerCase() === inputEmail);

  if (!row) {
    return {
      ok: false,
      error: "Email chưa có dữ liệu trong hệ thống",
    };
  }

  return {
    ok: true,
    email: String(row.email || "").trim().toLowerCase(),
    role: normalizeRole(row.role) || roleFromEmail(row.email),
    name: String(row.ho_ten || row.name || "").trim(),
    studentId: String(row.mssv || row.studentId || "").trim(),
    phone: String(row.phone || "").trim(),
    linh_vuc: String(row.linh_vuc || row.Linh_vuc || row.field || "").trim(),
  };
}