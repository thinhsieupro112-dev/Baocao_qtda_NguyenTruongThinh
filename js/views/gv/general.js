import { registerView } from "../registry.js";
import { escapeHtml } from "../helpers.js";

registerView("gv-general", (ctx) => {
  const name = String(ctx.name || "").trim() || "—";
  const field = String(ctx.linh_vuc || "").trim() || "—";
  return `
    <section>
      <div class="panel">
        <p><strong>Họ và tên:</strong> ${escapeHtml(name)}</p>
        <p><strong>Lĩnh vực / bộ môn:</strong> ${escapeHtml(field)}</p>
        <p><strong>Email:</strong> ${escapeHtml(ctx.email)}</p>
      </div>
    </section>`;
});
