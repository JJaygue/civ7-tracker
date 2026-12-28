export function normalizeText(str) {
  return String(str ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}


export function normalizeAssetPath(raw) {
  if (!raw) return "";
  const clean = String(raw).trim();
  if (
    !clean.startsWith("./assets/") ||
    clean.includes("\\") ||
    /[?#]/.test(clean) ||
    /%(?:2e|2f|5c)/i.test(clean)
  ) return "";
  const parts = clean.slice(2).split("/");
  if (parts.some(part => !part || part === "." || part === "..")) return "";
  return clean;
}


export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


export function compareIds(a, b) {
  return String(a.ID).localeCompare(String(b.ID), undefined, { numeric: true, sensitivity: "base" });
}


export function normalizeEraKey(rawEra) {
  const norm = normalizeText(rawEra);
  if (!norm || norm === "todas" || norm === "all" || norm === "all ages") return "todas";
  if (norm === "antiguedad" || norm === "antiquity") return "antiguedad";
  if (norm === "exploracion" || norm === "exploration") return "exploracion";
  if (norm === "moderna" || norm === "modern") return "moderna";
  return norm;
}


export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}


export function getDateKeyDayNumber(dateKey) {
  const value = String(dateKey || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [year, month, day] = value.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) return NaN;
  return timestamp / 86400000;
}


export function dayNumberToDateKey(dayNumber) {
  return new Date(dayNumber * 86400000).toISOString().slice(0, 10);
}
