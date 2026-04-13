import { requireSession, clearSession } from "../auth/session.js";
import { getMenuForRole } from "../router.js";
import { renderView } from "../views/registry.js";
import { roleLabel } from "../auth/role-from-email.js";

import "../views/student/general.js";
import "../views/student/account.js";
import "../views/student/track.js";
import "../views/student/register-topic.js";
import "../views/student/submit.js"; // <

import "../views/gv/general.js";
import "../views/gv/guide.js";
import "../views/gv/feedback.js"; 
import "../views/gv/council.js";
import "../views/gv/chair.js";
import "../views/gv/secretary.js";
import "../views/gv/topics.js";

import "../views/tbm/open-time.js";
import "../views/tbm/open-time-bctt.js";
import "../views/tbm/slots.js";
import "../views/tbm/assign-pb.js"; // Đã có assign-pb
import "../views/tbm/assign-hd.js";
import "../views/tbm/stats.js";

// ...

import "../views/local-file-links.js";
import "../views/view-actions.js";

import { APPS_SCRIPT_WEB_APP_URL } from "../config.js";
import { bootstrapSheetOnDashboard } from "../data/sheet-bootstrap.js";
import { syncStudentLinhVucFromGoogleSheet } from "../data/student-sheet-field.js";

const session = requireSession("index.html");
if (!session) {
  throw new Error("No session");
}

console.log("SESSION:", session);
console.log("SESSION EMAIL:", session.email);
window.__DASHBOARD_EMAIL__ = session.email;
window.__DASHBOARD_NAME__ = session.name || "";
window.__DASHBOARD_LINH_VUC__ = session.linh_vuc || "";

const navEl = document.getElementById("app-nav");
const viewRoot = document.getElementById("view-root");
const viewTitle = document.getElementById("view-title");
const sidebarUser = document.getElementById("sidebar-user");

sidebarUser.textContent = `${session.email} · ${roleLabel(session.role)}`;

const menu = getMenuForRole(session.role);

function buildNav() {
  navEl.innerHTML = menu
    .map(
      (m) =>
        `<li><a href="#${m.id}" data-view="${m.id}">${m.label}</a></li>`
    )
    .join("");
}

function showView(id) {
  const item = menu.find((m) => m.id === id);
  if (!item) return;
  viewTitle.textContent = item.label;
  viewRoot.innerHTML = renderView(id, {
    email: session.email,
    role: session.role,
    linh_vuc: session.linh_vuc || "",
    name: session.name || "",
  });

  navEl.querySelectorAll("a").forEach((a) => {
    a.classList.toggle("is-active", a.getAttribute("data-view") === id);
  });
}

function routeFromHash() {
  const h = (location.hash || "").replace(/^#/, "");
  const first = menu[0]?.id;
  const id = menu.some((m) => m.id === h) ? h : first;
  if (id) showView(id);
}

document.getElementById("btn-logout").addEventListener("click", () => {
  clearSession();
  window.location.href = "index.html";
});

window.addEventListener("hashchange", routeFromHash);

navEl.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-view]");
  if (!a) return;
  e.preventDefault();
  const id = a.getAttribute("data-view");
  if (id) location.hash = `#${id}`;
});

async function startDashboard() {
  await bootstrapSheetOnDashboard();
  if (String(session.role || "").trim().toUpperCase() === "SV") {
    await syncStudentLinhVucFromGoogleSheet(session.email, session.role);
  }
  if (String(APPS_SCRIPT_WEB_APP_URL || "").trim()) {
    console.log("Sheet bootstrap GV:", window.__REAL_GV_FULL_DATA__?.length ?? 0);
  }
  buildNav();
  if (!location.hash && menu[0]) {
    location.hash = `#${menu[0].id}`;
  } else {
    routeFromHash();
  }
}

startDashboard();