import { loginWithSheet, loginWithSchoolEmail } from "../auth/sheets-auth.js";
import { GOOGLE_CLIENT_ID } from "../config.js";
import { saveUserData, loadUserData } from "../data/store.js";
import { setSession } from "../auth/session.js";

const form = document.getElementById("form-login");
const errEl = document.getElementById("login-error");
const btn = document.getElementById("btn-login");
const schoolMailBtn = document.getElementById("btn-login-school-mail");
const emailInput = document.getElementById("email");

function showError(msg) {
  errEl.textContent = msg;
  errEl.classList.add("is-visible");
}

function hideError() {
  errEl.classList.remove("is-visible");
  errEl.textContent = "";
}

function isGoogleReady() {
  return Boolean(window.google && window.google.accounts && window.google.accounts.oauth2);
}

async function waitForGoogleSdk(timeoutMs = 10000) {
  const start = Date.now();
  while (!isGoogleReady()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error("Không tải được Google Sign-In SDK");
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
}

function requestAccessToken(promptMode) {
  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "openid email profile",
      callback: (resp) => {
        if (!resp || !resp.access_token) {
          reject(new Error("Không lấy được access token từ Google"));
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: () => reject(new Error("Không thể xác thực Google")),
    });

    tokenClient.requestAccessToken({ prompt: promptMode });
  });
}

async function fetchGoogleEmail() {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error("Thiếu GOOGLE_CLIENT_ID trong config.js");
  }

  await waitForGoogleSdk();

  let accessToken = "";
  try {
    // Silent first: nếu user đã đăng nhập + đã cấp quyền thì có thể lấy ngay.
    accessToken = await requestAccessToken("");
  } catch (_) {
    // Fallback: mở chọn tài khoản khi silent không được.
    accessToken = await requestAccessToken("select_account");
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!profileRes.ok) {
    throw new Error("Không lấy được thông tin tài khoản Google");
  }

  const profile = await profileRes.json();
  const email = String(profile.email || "").trim().toLowerCase();
  if (!email) {
    throw new Error("Không đọc được email từ tài khoản Google");
  }

  return email;
}

function applyLoginSuccess(result) {
  const oldData = loadUserData(result.email);
  const derivedStudentId =
    !result.studentId && String(result.role || "").toUpperCase() === "SV"
      ? String(result.email || "")
          .trim()
          .toLowerCase()
          .split("@")[0]
          .match(/\d{5,}/)?.[0] || ""
      : "";
  const roleUp = String(result.role || "").trim().toUpperCase();
  const sheetLv = String(result.linh_vuc || "").trim();
  const next = {
    ...oldData,
    studentName: result.name || oldData.studentName,
    studentId: result.studentId || derivedStudentId || oldData.studentId,
    phone: result.phone || oldData.phone,
  };
  if (roleUp === "SV" && sheetLv) {
    next.studentStudyField = sheetLv;
    next.bcttField = sheetLv;
    next.kltnField = sheetLv;
  }
  saveUserData(result.email, next);

  setSession({
    email: result.email,
    role: result.role,
    linh_vuc: result.linh_vuc || "",
    name: result.name || "",
  });
  window.location.href = "dashboard.html";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideError();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  btn.disabled = true;
  schoolMailBtn.disabled = true;
  try {
    const result = await loginWithSheet(email, password);

    if (!result.ok) {
      showError(result.error || "Đăng nhập thất bại.");
      return;
    }

    applyLoginSuccess(result);
  } finally {
    btn.disabled = false;
    schoolMailBtn.disabled = false;
  }
});

schoolMailBtn.addEventListener("click", async () => {
  hideError();
  btn.disabled = true;
  schoolMailBtn.disabled = true;
  try {
    const email = await fetchGoogleEmail();
    emailInput.value = email;
    const result = await loginWithSchoolEmail(email);

    if (!result.ok) {
      showError(result.error || "Đăng nhập thất bại.");
      return;
    }

    applyLoginSuccess(result);
  } finally {
    btn.disabled = false;
    schoolMailBtn.disabled = false;
  }
});
