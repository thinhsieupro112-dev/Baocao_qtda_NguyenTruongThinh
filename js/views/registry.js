/**
 * Đăng ký view theo id — mỗi file trong views/ gọi registerView(id, fn).
 */
const views = new Map();

/**
 * @param {string} id
 * @param {(ctx: { email: string, role: string }) => string} renderFn trả về HTML
 */
export function registerView(id, renderFn) {
  views.set(id, renderFn);
}

/**
 * @param {string} id
 * @param {{ email: string, role: string }} ctx
 */
export function renderView(id, ctx) {
  const fn = views.get(id);
  if (!fn) {
    return `<p class="view-placeholder">Chưa có giao diện cho: <code>${id}</code></p>`;
  }
  return fn(ctx);
}
