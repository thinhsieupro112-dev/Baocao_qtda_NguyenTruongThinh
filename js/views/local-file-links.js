/**
 * Xem / tải file SV lưu trong IndexedDB (delegation).
 */
import { getStudentFile } from "../data/file-storage.js";

document.addEventListener("click", async (e) => {
  const a = e.target.closest("a[data-local-file]");
  if (!a) return;
  e.preventDefault();

  const mode = a.getAttribute("data-local-file");
  const svEmail = a.getAttribute("data-sv-email");
  const fileKey = a.getAttribute("data-file-key");
  if (!svEmail || !fileKey) return;

  let rec;
  try {
    rec = await getStudentFile(svEmail, fileKey);
  } catch (err) {
    console.error(err);
    alert("Không đọc được file.");
    return;
  }

  if (!rec?.blob) {
    alert(
      "Chưa có dữ liệu file trên trình duyệt này. File được lưu cục bộ: SV và GV cần dùng chung một máy/trình duyệt (hoặc sau này bạn có thể bật lại upload lên server)."
    );
    return;
  }

  const url = URL.createObjectURL(rec.blob);
  if (mode === "view") {
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 120_000);
  } else {
    const dl = document.createElement("a");
    dl.href = url;
    dl.download = rec.name || "file";
    dl.rel = "noopener";
    dl.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
});
