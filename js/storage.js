import { BACKUP_STORAGE_KEY, PROGRESS_BOOLEAN_FIELDS, PROGRESS_FIELDS, PROGRESS_STRING_FIELDS, QUARANTINE_STORAGE_KEY, STORAGE_KEY } from "./constants.js";
import { els, notesTimers, notifySyncChange, runtime, state } from "./state.js";
import { setSyncStatus, t } from "./i18n.js";

export function sanitizeProgressEntry(raw) {
  if (!raw || typeof raw !== "object") {
    return { estado: false, fecha_completado: "", es_meta: false, notas: "" };
  }
  return {
    estado: Boolean(raw.estado ?? raw.completed ?? raw.done),
    fecha_completado: typeof raw.fecha_completado === "string" ? raw.fecha_completado : "",
    es_meta: Boolean(raw.es_meta ?? raw.meta ?? raw.target),
    notas: typeof raw.notas === "string" ? raw.notas : "",
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : ""
  };
}


export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}


export function isValidProgressEntry(value) {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  if (!keys.some(key => PROGRESS_FIELDS.includes(key))) return false;
  return PROGRESS_BOOLEAN_FIELDS.every(key =>
    !Object.prototype.hasOwnProperty.call(value, key) || typeof value[key] === "boolean"
  ) && PROGRESS_STRING_FIELDS.every(key =>
    !Object.prototype.hasOwnProperty.call(value, key) || typeof value[key] === "string"
  );
}


export function isValidProgressObject(value) {
  return isRecord(value) && Object.entries(value).every(([id, entry]) =>
    Boolean(id.trim()) && isValidProgressEntry(entry)
  );
}


export function getLocalizedNotice(key, args = []) {
  const message = t()[key];
  return typeof message === "function" ? message(...args) : message || "";
}


export function renderStorageNotice() {
  if (!els.storageNotice || !els.storageNoticeMessage) return;
  const messages = [];
  if (state.storageLocked && state.storageLockMessageKey) {
    messages.push(getLocalizedNotice(state.storageLockMessageKey));
  }
  if (state.storageLocked && state.storageQuarantineMessageKey) {
    messages.push(getLocalizedNotice(state.storageQuarantineMessageKey));
  }
  if (state.storageNoticeKey) {
    messages.push(getLocalizedNotice(state.storageNoticeKey, state.storageNoticeArgs));
  }
  const hasQuarantine = state.corruptProgressRaw !== null || state.quarantinedProgressRaw !== null;
  if (hasQuarantine && !state.storageLocked && !state.storageNoticeDismissed) {
    messages.push(getLocalizedNotice("quarantineAvailable"));
  }

  els.storageNotice.hidden = messages.length === 0;
  els.storageNoticeMessage.textContent = messages.join(" ");
  els.storageNotice.classList.toggle("is-error", state.storageLocked || [
    "storageWriteError",
    "backupSaveFailed",
    "backupInvalid",
    "importInvalidJson",
    "importInvalidFormat",
    "importUnsupportedVersion",
    "importReadError",
    "importNoValid",
    "catalogLoadError",
    "catalogNotReady"
  ].includes(state.storageNoticeKey));

  if (els.btnExportQuarantined) els.btnExportQuarantined.hidden = !hasQuarantine;
  if (els.btnDiscardCorrupt) {
    els.btnDiscardCorrupt.hidden = !state.storageLocked || state.corruptProgressRaw === null;
  }
  if (els.btnExportCurrent) {
    els.btnExportCurrent.hidden = state.storageNoticeKey !== "storageWriteError";
  }
  if (els.btnDismissNotice) {
    els.btnDismissNotice.hidden = state.storageLocked;
  }
}


export function showStorageNotice(key, ...args) {
  state.storageNoticeKey = key;
  state.storageNoticeArgs = args;
  state.storageNoticeDismissed = false;
  renderStorageNotice();
}


export function readProgressBackup() {
  let raw;
  try {
    raw = localStorage.getItem(BACKUP_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const backup = JSON.parse(raw);
    if (
      !isRecord(backup) ||
      backup.version !== 1 ||
      !isValidProgressObject(backup.progress)
    ) return null;
    return backup;
  } catch {
    return null;
  }
}


export function discardCorruptProgress() {
  if (!state.storageLocked || state.corruptProgressRaw === null) return;
  if (!state.quarantineStored && !state.corruptRawExported) {
    showStorageNotice("discardNeedsExport");
    return;
  }
  if (!window.confirm(t().discardCorruptConfirm)) return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
    return;
  }

  state.progressMap = new Map();
  state.corruptProgressRaw = null;
  state.storageLocked = false;
  state.storageLockMessageKey = "";
  state.storageQuarantineMessageKey = "";
  state.storageNoticeKey = "corruptDiscarded";
  state.storageNoticeArgs = [];
  state.storageNoticeDismissed = false;
  setSyncStatus("saved", false);
  runtime.renderAll?.(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}


export function loadProgress() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    state.storageLocked = true;
    state.storageLockMessageKey = "storageReadError";
    state.storageNoticeKey = "storageReadError";
    return;
  }
  try {
    state.quarantinedProgressRaw = localStorage.getItem(QUARANTINE_STORAGE_KEY);
    state.quarantineStored = state.quarantinedProgressRaw !== null;
  } catch {
    state.quarantinedProgressRaw = null;
    state.quarantineStored = false;
  }
  if (raw === null) {
    renderStorageNotice();
    return;
  }

  try {
    const obj = JSON.parse(raw);
    if (!isValidProgressObject(obj)) throw new Error("Invalid progress structure");
    state.progressMap = new Map(
      Object.entries(obj).map(([k, v]) => [k, sanitizeProgressEntry(v)])
    );
  } catch {
    state.storageLocked = true;
    state.storageLockMessageKey = "storageCorrupt";
    state.corruptProgressRaw = raw;
    state.progressMap = new Map();
    try {
      if (state.quarantinedProgressRaw === null) {
        localStorage.setItem(QUARANTINE_STORAGE_KEY, raw);
        state.quarantinedProgressRaw = raw;
        state.quarantineStored = true;
      } else {
        state.quarantineStored = state.quarantinedProgressRaw === raw;
      }
    } catch {
      state.quarantineStored = false;
    }
    state.storageQuarantineMessageKey = state.quarantineStored
      ? "storageCorruptQuarantined"
      : "storageQuarantineFailed";
    renderStorageNotice();
  }
}


export function saveProgress(progressMap = state.progressMap) {
  if (state.storageLocked) {
    showStorageNotice("progressChangesBlocked");
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(progressMap)));
    setSyncStatus("saved", false);
    if (state.storageNoticeKey === "storageWriteError") {
      state.storageNoticeKey = "";
      state.storageNoticeArgs = [];
      renderStorageNotice();
    }
    return true;
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
    return false;
  }
}


export function updateEntries(entries) {
  if (state.storageLocked) {
    showStorageNotice("progressChangesBlocked");
    return false;
  }
  const next = new Map(state.progressMap);
  const updatedAt = new Date().toISOString();
  for (const [id, patch] of entries) {
    const current = next.get(id) || sanitizeProgressEntry(null);
    next.set(id, { ...current, ...patch, updated_at: updatedAt });
  }
  if (!saveProgress(next)) return false;
  state.progressMap = next;
  notifySyncChange("civ7:local-progress-change");
  return true;
}


export function updateEntry(id, patch) {
  return updateEntries([[id, patch]]);
}




export function flushPendingNotes() {
  for (const [id, timer] of notesTimers.entries()) {
    clearTimeout(timer);
    notesTimers.delete(id);
    const textarea = els.grid?.querySelector(`.card[data-id="${CSS.escape(id)}"] .card-notes`);
    if (textarea) {
      updateEntry(id, { notas: textarea.value });
    }
  }
}


export function getProgressSnapshot() {
  const snapshot = new Map(state.progressMap);
  els.grid?.querySelectorAll(".card[data-id] .card-notes").forEach(textarea => {
    const id = textarea.closest(".card")?.dataset.id;
    if (!id) return;
    const current = snapshot.get(id) || sanitizeProgressEntry(null);
    if (textarea.value !== current.notas) {
      snapshot.set(id, { ...current, notas: textarea.value });
    }
  });
  return Object.fromEntries(snapshot);
}


export function downloadTextFile(filename, contents, type = "application/json") {
  const blob = new Blob([contents], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


export function exportCurrentProgress() {
  flushPendingNotes();
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: getProgressSnapshot()
  };
  downloadTextFile(
    `${t().exportFilePrefix}-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2)
  );
}


export function exportQuarantinedProgress() {
  const raw = state.corruptProgressRaw ?? state.quarantinedProgressRaw;
  if (raw === null) return;
  downloadTextFile(
    `${t().quarantineExportFilePrefix}-${new Date().toISOString().slice(0, 10)}.json`,
    raw
  );
  if (state.corruptProgressRaw !== null && !state.quarantineStored) {
    state.corruptRawExported = true;
  }
}


export function createProgressBackup(progress) {
  const backup = {
    version: 1,
    createdAt: new Date().toISOString(),
    progress
  };
  localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(backup));
}


export function restoreProgressBackup() {
  const backup = readProgressBackup();
  if (!backup) {
    showStorageNotice("backupInvalid");
    return;
  }
  if (!window.confirm(t().restoreConfirm)) return;

  const restored = new Map(
    Object.entries(backup.progress).map(([id, entry]) => [id, sanitizeProgressEntry(entry)])
  );
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(backup.progress));
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
    return;
  }

  state.progressMap = restored;
  state.corruptProgressRaw = null;
  state.storageLocked = false;
  state.storageLockMessageKey = "";
  state.storageQuarantineMessageKey = "";
  state.storageNoticeKey = "backupRestored";
  state.storageNoticeArgs = [];
  setSyncStatus("saved", false);
  runtime.renderAll?.(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}


export function validateImportedProgress(parsed) {
  if (!isRecord(parsed) || !isRecord(parsed.progress)) {
    return { error: "importInvalidFormat" };
  }
  if (!state.catalogIds.size) return { error: "catalogNotReady" };
  if (
    Object.prototype.hasOwnProperty.call(parsed, "version") &&
    parsed.version !== 1
  ) {
    return { error: "importUnsupportedVersion" };
  }

  const progress = new Map();
  let unknown = 0;
  let invalid = 0;
  for (const [id, entry] of Object.entries(parsed.progress)) {
    if (!state.catalogIds.has(id)) {
      unknown++;
      continue;
    }
    if (!isValidProgressEntry(entry)) {
      invalid++;
      continue;
    }
    progress.set(id, sanitizeProgressEntry(entry));
  }
  if (progress.size === 0) {
    return { error: "importNoValid", unknown, invalid };
  }
  return { progress, unknown, invalid };
}


export async function importProgressFile(file) {
  let contents;
  try {
    contents = await file.text();
  } catch {
    setSyncStatus("invalidJson", true);
    showStorageNotice("importReadError");
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(contents);
  } catch {
    setSyncStatus("invalidJson", true);
    showStorageNotice("importInvalidJson");
    return;
  }

  const result = validateImportedProgress(parsed);
  if (result.error) {
    setSyncStatus("invalidJson", true);
    showStorageNotice(result.error, result.unknown || 0, result.invalid || 0);
    return;
  }

  try {
    createProgressBackup(getProgressSnapshot());
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("backupSaveFailed");
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(result.progress)));
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
    return;
  }

  state.progressMap = result.progress;
  state.corruptProgressRaw = null;
  state.storageLocked = false;
  state.storageLockMessageKey = "";
  state.storageQuarantineMessageKey = "";
  state.storageNoticeKey = "importSuccess";
  state.storageNoticeArgs = [result.progress.size, result.unknown, result.invalid];
  state.storageNoticeDismissed = false;
  setSyncStatus("saved", false);
  runtime.renderAll?.(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}

/* --- CATALOG --- */
