import { GV_LIST } from "../config.js";

const SLOTS_KEY = "bctt_kltn_gv_slots";
const TOPICS_KEY = "bctt_kltn_topic_suggestions";
const OPEN_TIME_KLTN_KEY = "bctt_kltn_open_time_kltn_by_field";
const OPEN_TIME_BCTT_KEY = "bctt_kltn_open_time_bctt_by_field";
const FIELD_TOPIC_CATALOG = {
  KTOAN: [
    "Ke toan doanh thu, chi phi va xac dinh ket qua kinh doanh",
    "Ke toan hang ton kho va khoan phai tra nguoi ban",
    "Ke toan tien luong va cac khoan trich theo luong",
  ],
  TMDT: [
    "Chien luoc Social Commerce",
    "Ca nhan hoa trai nghiem",
    "An ninh mang trong thuong mai dien tu",
  ],
  LOG: [
    "Green Logistics",
    "Logistics thong minh",
  ],
  KDQT: [
    "Dich chuyen FDI",
    "Thuong mai xuyen bien gioi",
    "Kinh te so toan cau",
  ],
  QLCN: [
    "Smart Factory 4.0",
    "Kinh te tuan hoan trong san xuat",
    "Nang cao nang suat",
  ],
};

function normalizeFieldKey(field) {
  return String(field || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "");
}

function defaultSlots() {
  return GV_LIST.map((name) => ({
    name,
    capacity: 5,
    approved: false,
  }));
}

export function getGvSlots() {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return defaultSlots();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length ? arr : defaultSlots();
  } catch {
    return defaultSlots();
  }
}

/**
 * Hàng hiển thị trang TBM slot: ưu tiên GV từ Sheet (__REAL_GV_FULL_DATA__) cùng bộ môn, gộp hạn ngạch local.
 */
export function getGvSlotRowsForTbm(tbmField) {
  const sheetGvs =
    (typeof window !== "undefined" && window.__REAL_GV_FULL_DATA__) || [];
  const field = String(tbmField || "").trim();
  const filtered = field
    ? sheetGvs.filter((g) => String(g.linh_vuc || "").trim() === field)
    : sheetGvs;
  const stored = getGvSlots();
  if (filtered.length) {
    return filtered.map((g) => {
      const name = String(g.ho_ten || g.name || "").trim();
      const s = stored.find((x) => x.name === name);
      return s || { name, capacity: 5, approved: false };
    });
  }
  return stored.length ? stored : defaultSlots();
}

export function saveGvSlots(slots) {
  localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
}

export function getTopicSuggestions() {
  try {
    const raw = localStorage.getItem(TOPICS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addTopicSuggestion(text) {
  const arr = getTopicSuggestions();
  arr.push({ text, at: new Date().toISOString() });
  localStorage.setItem(TOPICS_KEY, JSON.stringify(arr));
}

export function getTopicCatalogByField(field) {
  const key = normalizeFieldKey(field);
  return FIELD_TOPIC_CATALOG[key] ? [...FIELD_TOPIC_CATALOG[key]] : [];
}

export function getAllTopicCatalogEntries() {
  return Object.entries(FIELD_TOPIC_CATALOG).map(([field, topics]) => ({
    field,
    topics: [...topics],
  }));
}

function readOpenTimeMap_(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function saveOpenTimeMap_(storageKey, map) {
  localStorage.setItem(storageKey, JSON.stringify(map || {}));
}

function normalizeFieldKeyForOpenTime_(field) {
  return normalizeFieldKey(field || "");
}

export function getFieldKltnOpenTimes(field) {
  const key = normalizeFieldKeyForOpenTime_(field);
  const map = readOpenTimeMap_(OPEN_TIME_KLTN_KEY);
  const arr = Array.isArray(map[key]) ? map[key] : [];
  return arr.map((x) => ({
    id: String(x?.id || "").trim(),
    term: String(x?.term || "").trim(),
    place: String(x?.place || "").trim(),
    submitDeadline: String(x?.submitDeadline || "").trim(),
    revisionDeadline: String(x?.revisionDeadline || "").trim(),
    updatedAt: String(x?.updatedAt || "").trim(),
  }));
}

export function addFieldKltnOpenTime(field, payload) {
  const key = normalizeFieldKeyForOpenTime_(field);
  if (!key) return;
  const map = readOpenTimeMap_(OPEN_TIME_KLTN_KEY);
  const cur = Array.isArray(map[key]) ? map[key] : [];
  const now = new Date().toISOString();
  cur.push({
    id: `kltn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    term: String(payload?.term || "").trim(),
    place: String(payload?.place || "").trim(),
    submitDeadline: String(payload?.submitDeadline || "").trim(),
    revisionDeadline: String(payload?.revisionDeadline || "").trim(),
    updatedAt: now,
  });
  map[key] = cur;
  saveOpenTimeMap_(OPEN_TIME_KLTN_KEY, map);
}

export function removeFieldKltnOpenTime(field, id) {
  const key = normalizeFieldKeyForOpenTime_(field);
  const targetId = String(id || "").trim();
  if (!key || !targetId) return;
  const map = readOpenTimeMap_(OPEN_TIME_KLTN_KEY);
  const cur = Array.isArray(map[key]) ? map[key] : [];
  map[key] = cur.filter((x) => String(x?.id || "").trim() !== targetId);
  saveOpenTimeMap_(OPEN_TIME_KLTN_KEY, map);
}

export function buildKltnSlotLabel(openTimeCfg) {
  const d = openTimeCfg || {};
  const term = String(d.term || "").trim();
  const place = String(d.place || "").trim();
  const submit = String(d.submitDeadline || "").trim();
  const revise = String(d.revisionDeadline || "").trim();
  const parts = [];
  if (term) parts.push(term);
  if (place) parts.push(`Phòng ${place}`);
  if (submit) parts.push(`Hạn nộp: ${submit} kể từ ngày ĐKi`);
  if (revise) parts.push(`Hạn chỉnh sửa: ${revise} tuần sau hạn nộp`);
  return parts.join(" | ");
}

export function getStudentKltnSlotOptionsByField(field) {
  return getFieldKltnOpenTimes(field)
    .map((x) => buildKltnSlotLabel(x))
    .filter(Boolean);
}

export function getFieldBcttOpenTimes(field) {
  const key = normalizeFieldKeyForOpenTime_(field);
  const map = readOpenTimeMap_(OPEN_TIME_BCTT_KEY);
  const arr = Array.isArray(map[key]) ? map[key] : [];
  return arr.map((x) => ({
    id: String(x?.id || "").trim(),
    term: String(x?.term || "").trim(),
    submitDeadline: String(x?.submitDeadline || "").trim(),
    updatedAt: String(x?.updatedAt || "").trim(),
  }));
}

export function addFieldBcttOpenTime(field, payload) {
  const key = normalizeFieldKeyForOpenTime_(field);
  if (!key) return;
  const map = readOpenTimeMap_(OPEN_TIME_BCTT_KEY);
  const cur = Array.isArray(map[key]) ? map[key] : [];
  const now = new Date().toISOString();
  cur.push({
    id: `bctt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    term: String(payload?.term || "").trim(),
    submitDeadline: String(payload?.submitDeadline || "").trim(),
    updatedAt: now,
  });
  map[key] = cur;
  saveOpenTimeMap_(OPEN_TIME_BCTT_KEY, map);
}

export function removeFieldBcttOpenTime(field, id) {
  const key = normalizeFieldKeyForOpenTime_(field);
  const targetId = String(id || "").trim();
  if (!key || !targetId) return;
  const map = readOpenTimeMap_(OPEN_TIME_BCTT_KEY);
  const cur = Array.isArray(map[key]) ? map[key] : [];
  map[key] = cur.filter((x) => String(x?.id || "").trim() !== targetId);
  saveOpenTimeMap_(OPEN_TIME_BCTT_KEY, map);
}

export function buildBcttPeriodLabel(openTimeCfg) {
  const d = openTimeCfg || {};
  const term = String(d.term || "").trim();
  const submit = String(d.submitDeadline || "").trim();
  const parts = [];
  if (term) parts.push(term);
  if (submit) parts.push(`Hạn nộp: ${submit} kể từ ngày ĐKi`);
  return parts.join(" | ");
}

export function getStudentBcttPeriodOptionsByField(field) {
  return getFieldBcttOpenTimes(field)
    .map((x) => buildBcttPeriodLabel(x))
    .filter(Boolean);
}
