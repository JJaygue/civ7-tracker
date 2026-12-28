import { BACKUP_STORAGE_KEY, COLLECTION_STORAGE_KEY, DLC_PACK_STORAGE_KEY, PLAN_STORAGE_KEY, QUARANTINE_STORAGE_KEY, STORAGE_KEY } from "./js/constants.js";
import { normalizeAssetPath, normalizeText } from "./js/utils.js";
import { catalogReady, els, getSavedDlcPackIds, notifySyncChange, runtime, settleCatalogReady, state } from "./js/state.js";
import { CATEGORY_I18N, setSyncStatus, t } from "./js/i18n.js";
import { getAvailableDlcPacks, getCollectionStateMode } from "./js/data.js";
import { getActiveChallenges } from "./js/filters.js";
import { createProgressBackup, flushPendingNotes, getProgressSnapshot, isRecord, isValidProgressEntry, isValidProgressObject, loadProgress, renderStorageNotice, sanitizeProgressEntry, showStorageNotice } from "./js/storage.js";
import { getLeaderCategoryKeys, loadSavedPlanConfig, populateRunSelectors, renderPlanSuggestion, renderRunGroups, suggestOptimalRun } from "./js/planner.js";
import { registerServiceWorker } from "./js/sw-update.js";
import { applyStaticTranslations, initializeChangelogNotice, renderAll, renderCollectionPicker, syncResponsiveControls } from "./js/render.js";
import { bindEvents } from "./js/events.js";

export function configureDlcPacks(packs) {
  if (!Array.isArray(packs) || packs.some(pack =>
    !pack || typeof pack.id !== "string" ||
    !Array.isArray(pack.leaders) || !Array.isArray(pack.civilizations) || !Array.isArray(pack.wonders)
  )) {
    throw new TypeError("El catálogo de packs DLC no tiene un formato válido.");
  }
  if (new Set(packs.map(pack => pack.id)).size !== packs.length) {
    throw new Error("El catálogo de packs DLC contiene IDs duplicados.");
  }

  state.dlcPacks = packs;
  const storedIds = getSavedDlcPackIds();
  const configuredIds = new Set(packs.map(pack => pack.id));
  if (storedIds) {
    state.enabledDlcPackIds = new Set([...storedIds].filter(id => configuredIds.has(id)));
  } else {
    state.enabledDlcPackIds = state.collectionMode === "base" ? new Set() : configuredIds;
  }
  state.collectionMode = getCollectionStateMode();
  persistDlcPackSelection();
  renderCollectionPicker();
}


export function persistDlcPackSelection() {
  state.collectionMode = getCollectionStateMode();
  try {
    const orderedIds = state.dlcPacks
      .filter(pack => state.enabledDlcPackIds.has(pack.id))
      .map(pack => pack.id);
    localStorage.setItem(DLC_PACK_STORAGE_KEY, JSON.stringify(orderedIds));
    localStorage.setItem(COLLECTION_STORAGE_KEY, state.collectionMode === "base" ? "base" : "all");
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
  }
}


export function refreshPlannerForCollection() {
  if (!els.planModal?.open) return;
  const hadSuggestion = Boolean(els.planSuggestion && !els.planSuggestion.hidden);
  populateRunSelectors();
  renderRunGroups();
  if (hadSuggestion) {
    runtime.runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
      includeMilestones: Boolean(els.planIncludeMilestones?.checked)
    });
    renderPlanSuggestion(runtime.runSuggestion);
  }
}


export function setCollectionPackEnabled(packId, enabled) {
  const nextIds = new Set(state.enabledDlcPackIds);
  if (enabled) nextIds.add(packId);
  else nextIds.delete(packId);
  setCollectionSelection(nextIds);
}


export function setCollectionSelection(packIds) {
  const selectedIds = packIds && typeof packIds.has === "function"
    ? packIds
    : new Set(Array.isArray(packIds) ? packIds : []);
  const nextIds = new Set(
    state.dlcPacks.filter(pack => selectedIds.has(pack.id)).map(pack => pack.id)
  );
  if (
    nextIds.size === state.enabledDlcPackIds.size &&
    [...nextIds].every(id => state.enabledDlcPackIds.has(id))
  ) {
    return;
  }

  const selectedCategory = normalizeText(state.filters.categoria);
  const selectedPackId = state.dlcPacks.find(pack =>
    pack.leaders.some(leader => normalizeText(leader) === selectedCategory)
  )?.id || "";
  state.enabledDlcPackIds = nextIds;
  if (selectedPackId && !nextIds.has(selectedPackId)) {
    state.filters.categoria = "";
  }
  if (
    !getAvailableDlcPacks().some(pack => nextIds.has(pack.pack.id)) &&
    normalizeText(state.filters.origen) === "dlc"
  ) {
    state.filters.origen = "";
  }

  persistDlcPackSelection();
  runtime.runSuggestion = null;
  renderAll(true);
  refreshPlannerForCollection();
}


export async function loadCatalog() {
  const [catsRes, chRes, dlcPacksRes] = await Promise.all([
    fetch("./data/categories.json", { cache: "no-store" }),
    fetch("./data/challenges.json", { cache: "no-store" }),
    fetch("./data/dlc-packs.json", { cache: "no-store" })
  ]);
  if (!catsRes.ok || !chRes.ok || !dlcPacksRes.ok) {
    throw new Error(`HTTP ${catsRes.status} / ${chRes.status} / ${dlcPacksRes.status}`);
  }
  state.categorias = await catsRes.json();
  state.catalog = await chRes.json();
  configureDlcPacks(await dlcPacksRes.json());
  state.catalogIds = new Set(state.catalog.map(challenge => String(challenge.ID)));

  state.iconByName.clear();
  state.tipoByCategory.clear();
  state.categoryLabelByKey.clear();

  for (const cat of state.categorias) {
    const key = normalizeText(cat.CATEGORIA);
    if (!key) continue;
    const icon = normalizeAssetPath(cat.ICONO);
    if (icon) state.iconByName.set(key, icon);
    state.tipoByCategory.set(key, String(cat.TIPO || "").toUpperCase());

    const labelEs = String(cat.CATEGORIA_ES || cat.NOMBRE_ES || cat.CATEGORIA || "").trim();
    const labelEn = String(cat.CATEGORIA_EN || cat.NOMBRE_EN || cat.NAME_EN || cat.EN || "").trim();
    if (labelEs || labelEn) {
      state.categoryLabelByKey.set(key, {
        es: labelEs || cat.CATEGORIA,
        en: labelEn || CATEGORY_I18N[key]?.en || labelEs || cat.CATEGORIA
      });
    }
  }

  try {
    const civRes = await fetch("./data/civ-icons.json", { cache: "no-store" });
    if (civRes.ok) {
      const civJson = await civRes.json();
      state.civIconByName.clear();
      for (const [k, v] of Object.entries(civJson || {})) {
        const icon = normalizeAssetPath(v);
        if (k && icon) state.civIconByName.set(normalizeText(k), icon);
      }
    }
  } catch {
    // Opcional: si no existe civ-icons.json, no bloquea la app
  }
}


export function setCollectionMode(mode) {
  const nextIds = mode === "base"
    ? new Set()
    : new Set(state.dlcPacks.map(pack => pack.id));
  setCollectionSelection(nextIds);
}


export function isValidSyncPlanner(value) {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  const legacyKeys = ["leader", "era", "civAnt", "civExp", "civMod", "onlyMeta", "includeMilestones"];
  const currentKeys = [
    "leader", "era", "civAnt", "civExp", "civMod",
    "difficulty", "victory", "onlyPending", "onlyMeta", "includeMilestones", "onlyCritical"
  ];
  const keys = Object.keys(value);
  const hasExactKeys = expected =>
    keys.length === expected.length &&
    expected.every(key => Object.prototype.hasOwnProperty.call(value, key)) &&
    keys.every(key => expected.includes(key));
  const isLegacy = hasExactKeys(legacyKeys);
  if (!isLegacy && !hasExactKeys(currentKeys)) {
    return false;
  }
  if (["leader", "civAnt", "civExp", "civMod"].some(key =>
    typeof value[key] !== "string" || value[key].length > 100
  )) return false;
  const hasCommonFields = ["", "ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA"].includes(value.era) &&
    typeof value.onlyMeta === "boolean" &&
    typeof value.includeMilestones === "boolean";
  if (!hasCommonFields || isLegacy) return hasCommonFields;
  return ["any", "deity"].includes(value.difficulty) &&
    ["any", "cultural", "military", "economic", "scientific"].includes(value.victory) &&
    typeof value.onlyPending === "boolean" &&
    typeof value.onlyCritical === "boolean";
}


export function getSyncLocalSnapshot() {
  flushPendingNotes();
  const planner = loadSavedPlanConfig();
  return {
    progress: getProgressSnapshot(),
    planner: planner === null ? null : { ...planner, onlyMeta: false }
  };
}


export function applyCloudSnapshot(snapshot) {
  if (state.storageLocked || state.corruptProgressRaw !== null) {
    return { ok: false, error: "storage-locked" };
  }
  if (!isRecord(snapshot) || !isValidProgressObject(snapshot.progress) || !isValidSyncPlanner(snapshot.planner)) {
    return { ok: false, error: "invalid-snapshot" };
  }

  const cleanProgress = {};
  const cleanPlanner = snapshot.planner === null
    ? null
    : { ...snapshot.planner, onlyMeta: false };
  for (const [id, entry] of Object.entries(snapshot.progress)) {
    if (!state.catalogIds.has(id) || !isValidProgressEntry(entry)) {
      return { ok: false, error: "invalid-progress" };
    }
    Object.defineProperty(cleanProgress, id, {
      value: sanitizeProgressEntry(entry),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }

  let previousProgress;
  let previousPlanner;
  try {
    previousProgress = localStorage.getItem(STORAGE_KEY);
    previousPlanner = localStorage.getItem(PLAN_STORAGE_KEY);
    createProgressBackup(getProgressSnapshot());
  } catch {
    return { ok: false, error: "backup-failed" };
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanProgress));
    if (cleanPlanner === null) {
      localStorage.removeItem(PLAN_STORAGE_KEY);
    } else {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(cleanPlanner));
    }
  } catch {
    try {
      if (previousProgress === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, previousProgress);
      if (previousPlanner === null) localStorage.removeItem(PLAN_STORAGE_KEY);
      else localStorage.setItem(PLAN_STORAGE_KEY, previousPlanner);
    } catch {
      state.storageLocked = true;
      state.storageLockMessageKey = "storageWriteError";
    }
    showStorageNotice("storageWriteError");
    return { ok: false, error: "write-failed" };
  }

  state.progressMap = new Map(
    Object.entries(cleanProgress).map(([id, entry]) => [id, entry])
  );
  state.corruptProgressRaw = null;
  state.storageLocked = false;
  state.storageLockMessageKey = "";
  state.storageQuarantineMessageKey = "";
  state.storageNoticeKey = "";
  state.storageNoticeArgs = [];
  state.storageNoticeDismissed = false;
  runtime.applyingCloudState = true;
  try {
    renderAll(false);
    if (els.planModal?.open) {
      populateRunSelectors();
      renderRunGroups();
    }
  } finally {
    runtime.applyingCloudState = false;
  }
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change", "cloud");
  notifySyncChange("civ7:local-plan-change", "cloud");
  return { ok: true };
}


export function clearLocalProgressForSharedDevice() {
  const keys = [STORAGE_KEY, BACKUP_STORAGE_KEY, QUARANTINE_STORAGE_KEY, PLAN_STORAGE_KEY];
  const previous = new Map();
  try {
    keys.forEach(key => previous.set(key, localStorage.getItem(key)));
    keys.forEach(key => localStorage.removeItem(key));
  } catch {
    try {
      for (const [key, value] of previous) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
    } catch {
      state.storageLocked = true;
      state.storageLockMessageKey = "storageWriteError";
    }
    showStorageNotice("storageWriteError");
    return { ok: false };
  }
  state.progressMap = new Map();
  state.corruptProgressRaw = null;
  state.quarantinedProgressRaw = null;
  state.quarantineStored = false;
  state.corruptRawExported = false;
  state.storageLocked = false;
  state.storageLockMessageKey = "";
  state.storageQuarantineMessageKey = "";
  state.storageNoticeKey = "";
  state.storageNoticeArgs = [];
  state.storageNoticeDismissed = false;
  if (state.catalogIds.size) renderAll(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
  notifySyncChange("civ7:local-plan-change");
  return { ok: true };
}

window.Civ7TrackerSyncBridge = Object.freeze({
  waitForCatalog: () => catalogReady,
  getCatalogIds: () => [...state.catalogIds],
  getLocalSnapshot: getSyncLocalSnapshot,
  getStorageSafety: () => ({
    locked: state.storageLocked || state.corruptProgressRaw !== null,
    quarantined: state.corruptProgressRaw !== null || state.quarantinedProgressRaw !== null
  }),
  applyCloudSnapshot,
  clearLocalProgress: clearLocalProgressForSharedDevice
});
notifySyncChange("civ7:sync-bridge-ready", "app");

/* --- INIT --- */

export async function init() {
  if (els.paginationBar) els.paginationBar.hidden = true;

  loadProgress();
  applyStaticTranslations();
  initializeChangelogNotice();
  syncResponsiveControls();
  bindEvents({ setCollectionMode, setCollectionPackEnabled });
  registerServiceWorker();

  try {
    await loadCatalog();
    state.initError = "";
    setSyncStatus("ready", false);
    renderAll(true);
    settleCatalogReady(true);
  } catch (err) {
    console.error("Error en init():", err);
    state.initError = err?.message || String(err);
    setSyncStatus("missingJson", true);
    if (els.resultsCount) {
      els.resultsCount.textContent = `${t().missingJsonHint} (${state.initError})`;
    }
    if (els.paginationBar) els.paginationBar.hidden = true;
    showStorageNotice("catalogLoadError");
    settleCatalogReady(false);
  }
}

runtime.renderAll = renderAll;
init();
