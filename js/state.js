import { COLLECTION_STORAGE_KEY, DLC_PACK_STORAGE_KEY, LANG_STORAGE_KEY, PAGE_SIZE } from "./constants.js";

export const runtime = {
  searchTimer: null,
  copyFeedbackTimer: null,
  runSuggestion: null,
  currentShareCardData: null,
  deferredInstallPrompt: null,
  bodyOverflowBeforeDrawer: "",
  rootOverflowBeforeDrawer: "",
  drawerReturnFocus: null,
  catalogReadyResolve: null,
  catalogReadySettled: false,
  applyingCloudState: false,
  renderAll: null
};

export const notesTimers = new Map();

export function getLang() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}


export function getSavedCollectionMode() {
  try {
    return localStorage.getItem(COLLECTION_STORAGE_KEY) === "base" ? "base" : "all";
  } catch {
    return "all";
  }
}


export function getSavedDlcPackIds() {
  try {
    const raw = localStorage.getItem(DLC_PACK_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter(id => typeof id === "string"))
      : null;
  } catch {
    return null;
  }
}


export const state = {
  lang: getLang(),
  collectionMode: getSavedCollectionMode(),
  dlcPacks: [],
  enabledDlcPackIds: getSavedDlcPackIds() || new Set(),
  syncStatus: { key: "ready", isError: false },
  initError: "",
  catalog: [],
  catalogIds: new Set(),
  categorias: [],
  progressMap: new Map(),
  storageLocked: false,
  storageLockMessageKey: "",
  storageQuarantineMessageKey: "",
  corruptProgressRaw: null,
  quarantinedProgressRaw: null,
  quarantineStored: false,
  corruptRawExported: false,
  storageNoticeKey: "",
  storageNoticeArgs: [],
  storageNoticeDismissed: false,
  iconByName: new Map(),
  civIconByName: new Map(),
  tipoByCategory: new Map(),
  categoryLabelByKey: new Map(),
  visibleLimit: PAGE_SIZE,
  filters: {
    search: "",
    categoria: "",
    era: "",
    origen: "",
    estado: "",
    actividad: ""
  }
};


export const els = {
  syncStatus: document.getElementById("sync-status"),
  offlineStatus: document.getElementById("offline-status"),
  pwaUpdateBanner: document.getElementById("pwa-update-banner"),
  pwaUpdateMessage: document.getElementById("pwa-update-message"),
  btnPwaUpdate: document.getElementById("btn-pwa-update"),
  btnPwaUpdateLater: document.getElementById("btn-pwa-update-later"),
  btnInstallApp: document.getElementById("btn-install-app"),
  globalText: document.getElementById("global-progress-text"),
  globalBar: document.getElementById("global-progress-bar"),
  foundationList: document.getElementById("foundation-progress-list"),
  leaderList: document.getElementById("leader-progress-list"),
  foundationModal: document.getElementById("foundation-modal"),
  leadersModal: document.getElementById("leaders-modal"),
  btnOpenFoundation: document.getElementById("btn-open-foundation"),
  btnOpenLeaders: document.getElementById("btn-open-leaders"),
  btnCloseFoundation: document.getElementById("btn-close-foundation"),
  btnCloseLeaders: document.getElementById("btn-close-leaders"),
  foundationSelectionIndicator: document.getElementById("foundation-selection-indicator"),
  leadersSelectionIndicator: document.getElementById("leaders-selection-indicator"),
  filtersForm: document.getElementById("filters-form"),
  searchRowMain: document.querySelector(".search-row-main"),
  search: document.getElementById("search-input"),
  activityControl: document.getElementById("activity-filter-control"),
  activityFilter: document.getElementById("activity-filter"),
  btnReset: document.getElementById("btn-reset-filters"),
  activeFilters: document.getElementById("active-filters"),
  resultsCount: document.getElementById("results-count"),
  resultsToolbar: document.querySelector(".results-toolbar"),
  grid: document.getElementById("challenges-grid"),
  paginationBar: document.getElementById("pagination-bar"),
  btnLoadMore: document.getElementById("btn-load-more"),
  btnShowAll: document.getElementById("btn-show-all"),
  btnExport: document.getElementById("btn-export"),
  inputImport: document.getElementById("input-import"),
  storageNotice: document.getElementById("storage-notice"),
  storageNoticeMessage: document.getElementById("storage-notice-message"),
  btnExportQuarantined: document.getElementById("btn-export-quarantined"),
  btnDiscardCorrupt: document.getElementById("btn-discard-corrupt"),
  btnExportCurrent: document.getElementById("btn-export-current"),
  btnDismissNotice: document.getElementById("btn-dismiss-storage-notice"),
  accountMenu: document.getElementById("sync-account-menu"),
  filtersToggle: document.getElementById("btn-toggle-filters"),
  filterCount: document.getElementById("filter-count"),
  filterControls: document.getElementById("filter-controls"),
  btnGamePlan: document.getElementById("btn-game-plan"),
  collectionPicker: document.getElementById("btn-open-collection"),
  collectionSummary: document.getElementById("collection-summary"),
  collectionDialog: document.getElementById("collection-dialog"),
  collectionPackGroups: document.getElementById("collection-pack-groups"),
  collectionAllPacks: document.getElementById("btn-collection-all"),
  collectionBaseOnly: document.getElementById("btn-collection-base"),
  collectionDialogClose: document.getElementById("btn-close-collection"),
  btnOpenStatistics: document.getElementById("btn-open-statistics"),
  statisticsModal: document.getElementById("statistics-modal"),
  btnCloseStatistics: document.getElementById("btn-close-statistics"),
  statisticsContent: document.getElementById("statistics-content"),
  btnShareProgress: document.getElementById("btn-share-progress"),
  shareModal: document.getElementById("share-card-modal"),
  btnCloseShareCard: document.getElementById("btn-close-share-card"),
  shareCanvas: document.getElementById("share-card-canvas"),
  shareCardStatus: document.getElementById("share-card-status"),
  btnCopyShare: document.getElementById("btn-copy-share-card"),
  btnDownloadShare: document.getElementById("btn-download-share-card"),
  btnOpenChangelog: document.getElementById("btn-open-changelog"),
  changelogIndicator: document.getElementById("changelog-indicator"),
  changelogModal: document.getElementById("changelog-modal"),
  btnCloseChangelog: document.getElementById("btn-close-changelog"),
  changelogContent: document.getElementById("changelog-content"),
  planModal: document.getElementById("game-plan-modal"),
  btnClosePlan: document.getElementById("btn-close-plan"),
  planLeader: document.getElementById("plan-leader"),
  planDifficulty: document.getElementById("plan-difficulty"),
  planVictory: document.getElementById("plan-victory"),
  planEra: document.getElementById("plan-era"),
  planCivAnt: document.getElementById("plan-civ-ant"),
  planCivExp: document.getElementById("plan-civ-exp"),
  planCivMod: document.getElementById("plan-civ-mod"),
  planOnlyPending: document.getElementById("plan-only-pending"),
  planIncludeMilestones: document.getElementById("plan-include-milestones"),
  planOnlyCritical: document.getElementById("plan-only-critical"),
  planTotalCount: document.getElementById("plan-total-count"),
  btnSuggestRun: document.getElementById("btn-suggest-run"),
  planSuggestion: document.getElementById("plan-suggestion"),
  planSuggestionSummary: document.getElementById("plan-suggestion-summary"),
  planSuggestionDetails: document.getElementById("plan-suggestion-details"),
  btnApplySuggestion: document.getElementById("btn-apply-suggestion"),
  btnGeneratePlan: document.getElementById("btn-generate-plan"),
  btnCopyPlan: document.getElementById("btn-copy-plan"),
  planList: document.getElementById("game-plan-list"),
  planSummary: document.getElementById("plan-summary")
};


export const desktopMedia = window.matchMedia("(min-width: 1025px)");

export const catalogReady = new Promise(resolve => {
  runtime.catalogReadyResolve = resolve;
});


export function settleCatalogReady(ready) {
  if (runtime.catalogReadySettled) return;
  runtime.catalogReadySettled = true;
  runtime.catalogReadyResolve(ready);
}


export function notifySyncChange(eventName, source = "local") {
  if (typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
  window.dispatchEvent(new CustomEvent(eventName, { detail: { source } }));
}
