/**
 * Lưu file nộp bài trong IndexedDB (cùng origin) — không cần Google Drive.
 * GV đăng nhập trên cùng trình duyệt/máy mới đọc được file của SV.
 */

const DB_NAME = "qtda_student_files";
const STORE = "blobs";
const VERSION = 1;

function makeId(email, fileKey) {
  return `${String(email || "").toLowerCase()}::${fileKey}`;
}

function openFilesDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
  });
}

/**
 * @param {string} email
 * @param {string} fileKey ví dụ bcttReportFile, kltnFile
 * @param {File|Blob} file
 */
export async function saveStudentFile(email, fileKey, file) {
  const db = await openFilesDb();
  const id = makeId(email, fileKey);
  const blob = file instanceof Blob ? file : new Blob([file]);
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({
        id,
        blob,
        name: file.name || "file",
        type: file.type || blob.type || "application/octet-stream",
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  } finally {
    try {
      db.close();
    } catch {}
  }
}

/**
 * @returns {Promise<{ blob: Blob, name: string, type: string } | null>}
 */
export async function getStudentFile(email, fileKey) {
  const db = await openFilesDb();
  const id = makeId(email, fileKey);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => {
        const row = req.result;
        if (!row?.blob) resolve(null);
        else resolve({ blob: row.blob, name: row.name, type: row.type });
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  } finally {
    try {
      db.close();
    } catch {}
  }
}
