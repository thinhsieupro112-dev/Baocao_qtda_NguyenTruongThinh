import { registerView } from "../registry.js";
import {
  getTopicSuggestions,
  getTopicCatalogByField,
  getAllTopicCatalogEntries,
} from "../../data/tbm-store.js";
import { escapeHtml } from "../helpers.js";

registerView("gv-topics", (ctx) => {
  const topics = getTopicSuggestions();
  const field = String(ctx?.linh_vuc || "").trim();
  const catalogByField = getTopicCatalogByField(field);
  const catalogHtml =
    catalogByField.length > 0
      ? `<ul>${catalogByField
          .map((t) => `<li>${escapeHtml(t)}</li>`)
          .join("")}</ul>`
      : getAllTopicCatalogEntries()
          .map(
            (g) =>
              `<h4 style="margin:10px 0 6px">${escapeHtml(g.field)}</h4><ul>${g.topics
                .map((t) => `<li>${escapeHtml(t)}</li>`)
                .join("")}</ul>`
          )
          .join("");
  const list = topics
    .map((t) => `<li>${escapeHtml(t.text)} <small style="color:var(--color-text-muted)">${escapeHtml(t.at)}</small></li>`)
    .join("");

  return `
    <section>
      <h3>Danh sách đề tài theo lĩnh vực ${field ? `(${escapeHtml(field)})` : ""}</h3>
      ${catalogHtml || "<p>Chưa có đề tài mẫu cho lĩnh vực này.</p>"}
      <div class="field" style="max-width:520px">
        <label for="gv-topic-input">Ý đề tài mới</label>
        <div class="toolbar" style="align-items:flex-end">
          <input id="gv-topic-input" type="text" style="flex:1;min-width:200px;padding:0.5rem;border:1px solid var(--color-border);border-radius:8px" placeholder="Nhập đề xuất..." />
          <button type="button" class="btn-sm primary" data-action="gv-topic-add">Thêm</button>
        </div>
      </div>
      <h3>Danh sách đề xuất</h3>
      <ul>${list || "<li>Chưa có đề xuất.</li>"}</ul>
    </section>`;
});
