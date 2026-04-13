import { registerView } from "../registry.js";
import { loadUserData } from "../../data/store.js";
import { escapeHtml } from "../helpers.js";

registerView("sv-account", (ctx) => {
  const d = loadUserData(ctx.email);
  return `
    <section>
      <form id="form-sv-account" class="form-grid" style="max-width:480px">
        <div class="field">
          <label for="studentName">Họ và tên</label>
          <input id="studentName" name="studentName" type="text" value="${escapeHtml(d.studentName)}" required />
        </div>
        <div class="field">
          <label for="studentId">MSSV</label>
          <input id="studentId" name="studentId" type="text" value="${escapeHtml(d.studentId)}" required />
        </div>
        <div class="field">
          <label for="phone">Điện thoại</label>
          <input id="phone" name="phone" type="text" value="${escapeHtml(d.phone)}" placeholder="VD: 09xxxxxxxx" />
        </div>
        <div class="toolbar">
          <button type="submit" class="btn-sm primary">Lưu thông tin</button>
        </div>
      </form>
    </section>`;
});
