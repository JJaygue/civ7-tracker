const STORAGE_KEY = "civ7_local_progress_v1";
const LANG_STORAGE_KEY = "civ7_lang_v1";
const PLAN_STORAGE_KEY = "civ7_game_plan_v1";
const COLLECTION_STORAGE_KEY = "civ7_collection_v1";
const CHANGELOG_STORAGE_KEY = "civ7_changelog_seen_v1";
const SORT_STORAGE_KEY = "civ7_sort_v1";
const BACKUP_STORAGE_KEY = "civ7_local_progress_backup_v1";
const QUARANTINE_STORAGE_KEY = "civ7_local_progress_quarantine_v1";
const PAGE_SIZE = 60;
const FOUNDATION_ORDER = ["tutoriales", "maravillas", "civilizacion", "hazanas", "hitos"];
const ERA_KEYS = ["ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA", "TODAS"];
const ERA_ORDER = ["antiguedad", "exploracion", "moderna"];
const PROGRESS_BOOLEAN_FIELDS = ["estado", "completed", "done", "es_meta", "meta", "target"];
const PROGRESS_STRING_FIELDS = ["fecha_completado", "notas", "updated_at"];
const PROGRESS_FIELDS = [...PROGRESS_BOOLEAN_FIELDS, ...PROGRESS_STRING_FIELDS];
const ERA_ICONS = {
  antiguedad: "./assets/icons/antiquity.png",
  exploracion: "./assets/icons/exploration.png",
  moderna: "./assets/icons/modern_age.png"
};
const APP_CHANGELOG_VERSION = "2026-12-23.3";
const APP_CHANGELOG_ENTRIES = Object.freeze([{
  date: "2026-12-23",
  es: [
    "Se añadieron cinco civilizaciones y sus maravillas asociadas con iconos.",
    "El Run Planner sugiere partidas óptimas y destaca retos sensibles a la Era.",
    "Mi colección alterna entre juego base y DLC; Estadísticas recalcula progreso, XP y actividad.",
    "Comparte el progreso con una tarjeta PNG descargable."
  ],
  en: [
    "Added five civilizations and their associated wonders with icons.",
    "The Run Planner suggests optimal runs and highlights era-sensitive challenges.",
    "My collection switches between base game and DLC; Statistics recalculates progress, XP, and activity.",
    "Share your progress with a downloadable PNG card."
  ]
}]);

const notesTimers = new Map();
let searchTimer = null;
let copyFeedbackTimer = null;
let runSuggestion = null;
let currentShareCardData = null;
let deferredInstallPrompt = null;

const CATEGORY_I18N = {
  tutoriales: { es: "Tutoriales", en: "Tutorials" },
  tutorials: { es: "Tutoriales", en: "Tutorials" },
  maravillas: { es: "Maravillas", en: "Wonders" },
  wonders: { es: "Maravillas", en: "Wonders" },
  civilizacion: { es: "Civilización", en: "Civilization" },
  civilization: { es: "Civilización", en: "Civilization" },
  hazanas: { es: "Hazañas", en: "Feats" },
  feats: { es: "Hazañas", en: "Feats" },
  hitos: { es: "Hitos", en: "Milestones" },
  milestones: { es: "Hitos", en: "Milestones" },
  lideres: { es: "Líderes", en: "Leaders" },
  leaders: { es: "Líderes", en: "Leaders" },
  lider: { es: "Líder", en: "Leader" },
  leader: { es: "Líder", en: "Leader" },
  "sin categoria": { es: "Sin categoría", en: "Uncategorized" },
  uncategorized: { es: "Sin categoría", en: "Uncategorized" }
};

const I18N = {
  es: {
    pageTitle: "Civ VII · Desafíos",
    brandTitle: "Civ VII · Desafíos",
    brandSubtitle: "Seguimiento de hitos, líderes, eras y estrategias",
    modeBadge: "LOCAL",
    globalProgress: "Progreso global",
    sidebarNavigation: "Navegación por desafíos",
    sidebarAria: "Resumen de progreso",
    sidebarTitle: "Explorar desafíos",
    kofiSupport: "Apoyar en Ko-fi",
    kofiSubtitle: "Gratis y sin anuncios · Invítame a un café",
    sidebarButton: "Explorar",
    openSidebar: "Abrir navegación",
    closeSidebar: "Cerrar navegación",
    openActions: "Abrir acciones",
    closeActions: "Cerrar acciones",
    installApp: "Instalar app",
    offlineStatus: "Sin conexión (modo local)",
    actionsMenu: "Acciones",
    languageLabel: "Idioma / Language",
    filtersBtn: "Filtros",
    filterCountLabel: count => `${count} filtros activos`,
    catalogAria: "Catálogo de desafíos",
    toolbarAria: "Buscador y filtros rápidos",
    planBtn: "Plan de partida",
    planBtnShort: "Plan",
    exportBtn: "Exportar JSON",
    importBtn: "Importar JSON",
    syncMenuLabel: "Cuenta",
    syncMenuAria: "Cuenta y sincronización",
    syncSignIn: "Iniciar sesión con Google",
    syncSignOut: "Cerrar sesión",
    syncDeleteCloud: "Borrar mis datos de la nube",
    syncNow: "Sincronizar ahora",
    syncLocal: "Solo en este dispositivo",
    syncLoading: "Conectando con Firebase…",
    syncSignedIn: "Cuenta conectada; revisando el progreso…",
    syncSaving: "Guardando en la nube…",
    syncDone: "Sincronizado",
    syncOffline: "Sin conexión; el progreso sigue guardado localmente.",
    syncError: "No se pudo sincronizar. El progreso local se conserva.",
    syncStorageBlocked: "Sincronización automática bloqueada: resuelve primero el aviso de almacenamiento.",
    syncConflictTitle: "Elegir qué progreso usar",
    syncConflictBody: "No se combinará ni sobrescribirá ningún progreso hasta que elijas una opción.",
    syncMerge: "Combinar",
    syncUseCloud: "Usar nube",
    syncUploadLocal: "Subir local",
    syncCancel: "Ahora no",
    syncAccountChanged: "Cambió la cuenta de Firebase. El progreso no se transferirá sin tu elección.",
    syncSignOutTitle: "Cerrar sesión",
    syncSignOutBody: "¿Qué quieres hacer con el progreso guardado en este dispositivo?",
    syncKeepLocal: "Mantener en este dispositivo",
    syncClearLocal: "Borrar datos locales de este dispositivo",
    syncDeleteTitle: "Borrar datos de la nube",
    syncDeleteBody: "Se eliminará de Firestore el progreso de esta cuenta. El progreso local no se borrará.",
    syncConfirmDelete: "Borrar datos de la nube",
    syncLoginBlocked: "El navegador puede bloquear la ventana de Google. Abre esta página en Chrome o Safari.",
    syncLoginNetwork: "No hay conexión con Google/Firebase. Comprueba tu conexión e inténtalo de nuevo.",
    syncLoginDomain: "Este dominio no está autorizado en Firebase Authentication.",
    syncLoginError: "No se pudo iniciar sesión con Google. El progreso local no se ha modificado.",
    quarantineExportFilePrefix: "civ7-progreso-cuarentena",
    restoreBackup: "Restaurar copia",
    restoreConfirm: "¿Restaurar la copia de progreso anterior? El progreso actual será reemplazado.",
    backupMissing: "No hay una copia de progreso válida para restaurar.",
    backupInvalid: "La copia guardada no es válida; no se modificó el progreso actual.",
    backupSaveFailed: "No se pudo guardar una copia previa; no se importó el archivo.",
    backupRestored: "Se restauró la copia de progreso anterior.",
    importSuccess: (valid, unknown, invalid) =>
      `Importación completada: ${valid} registros aplicados; ${unknown} IDs desconocidos y ${invalid} registros inválidos omitidos.`,
    importNoValid: (unknown, invalid) =>
      `El archivo no contiene progreso válido. No se modificó el progreso actual; ${unknown} IDs desconocidos y ${invalid} registros inválidos.`,
    importInvalidJson: "El archivo no contiene JSON válido. No se modificó el progreso actual.",
    importInvalidFormat: "El archivo debe contener un objeto progress válido. No se modificó el progreso actual.",
    importUnsupportedVersion: "La versión del archivo no es compatible. No se modificó el progreso actual.",
    importReadError: "No se pudo leer el archivo de progreso.",
    catalogNotReady: "El catálogo aún no está listo. Espera un momento y vuelve a importar.",
    storageCorrupt: "El progreso local está corrupto. Se conservó intacto y no se sobrescribirá hasta que decidas cómo continuar.",
    storageCorruptQuarantined: "Hay una copia recuperable en cuarentena.",
    storageQuarantineFailed: "No se pudo guardar la copia en cuarentena; expórtala antes de descartar los datos.",
    storageReadError: "No se pudo leer el almacenamiento local; se bloquearon las escrituras para proteger los datos existentes.",
    storageWriteError: "No se pudo guardar en el almacenamiento local. Este cambio no se ha confirmado; libera espacio o expórtalo.",
    progressChangesBlocked: "Los cambios de progreso están bloqueados hasta resolver el aviso de almacenamiento.",
    exportQuarantined: "Exportar datos en cuarentena",
    discardCorrupt: "Iniciar sin progreso",
    discardCorruptConfirm: "¿Descartar el progreso corrupto activo e iniciar sin progreso? La copia en cuarentena se conservará si pudo guardarse.",
    discardNeedsExport: "La copia en cuarentena no pudo guardarse. Expórtala antes de descartar el estado original.",
    corruptDiscarded: "Se inició sin progreso. La copia en cuarentena se conserva para recuperarla.",
    quarantineAvailable: "Hay datos locales en cuarentena disponibles para exportar.",
    exportCurrent: "Exportar progreso actual",
    dismissNotice: "Cerrar aviso",
    catalogLoadError: "No se pudo cargar el catálogo. Comprueba los archivos JSON y vuelve a cargar la página.",
    clipboardError: "No se pudo copiar el plan al portapapeles.",
    unknownIds: n => `${n} IDs desconocidos`,
    invalidEntries: n => `${n} registros inválidos`,
    exportFilePrefix: "civ7-progreso",
    eraTitle: "Progreso por era",
    filterHint: "Filtrar",
    foundationTitle: "Fundación",
    pathHint: "Ruta",
    leadersTitle: "Líderes",
    iconsHint: "Iconos",
    searchLabel: "Buscar",
    searchPlaceholder: "ID (MAR-001), requisito, civilización o notas...",
    eraLabel: "Era",
    originLabel: "Origen",
    statusLabel: "Estado",
    eraNames: {
      antiguedad: "Antigüedad",
      exploracion: "Exploración",
      moderna: "Moderna",
      todas: "Todas"
    },
    originAllShort: "Todos",
    originBase: "Base",
    originDlc: "DLC",
    statusAllShort: "Todos",
    statusDoneShort: "Hechos",
    statusPendingShort: "Pendientes",
    sortLabel: "Ordenar por",
    sortId: "ID",
    sortMeta: "Metas primero",
    sortPending: "Pendientes primero",
    sortRecent: "Completados recientes",
    shortcutsHint: "Atajos: / buscar · Esc cerrar o limpiar",
    searchShortcutTitle: "Buscar (atajo /)",
    onlyMeta: "★ Solo metas",
    onlyMetaTitle: "Mostrar solo metas",
    onlyWithNotes: "Solo con notas",
    onlyWithNotesTitle: "Mostrar solo desafíos con notas",
    activityLabel: "Completados recientes",
    activityAny: "Cualquier fecha",
    activityToday: "Hoy",
    activity7Days: "Últimos 7 días",
    resetBtn: "Limpiar",
    closeLabel: "Cerrar",
    autosave: "Guardado automático en este navegador",
    showAll: "Mostrar todos",
    ready: "Listo",
    saved: "Guardado",
    saveError: "Error al guardar",
    invalidJson: "JSON inválido",
    missingJson: "Faltan datos JSON",
    missingJsonHint: "Asegúrate de tener data/categories.json y data/challenges.json",
    noMatches: "No hay desafíos que coincidan con los filtros actuales.",
    untitled: "Sin título",
    uncategorized: "Sin categoría",
    notesPlaceholder: "Notas o estrategia...",
    notesAdd: "+ Nota",
    notesEdit: "Editar nota",
    detailsShow: "Ver detalles",
    detailsHide: "Ocultar detalles",
    requirementLabel: "Requisito",
    descriptionLabel: "Condición / detalle",
    toggleLabel: id => `Marcar o desmarcar ${id}`,
    completedOn: date => `Completado el ${date}`,
    metaOn: "★ META",
    metaOff: "☆ Meta",
    loadMore: n => `Cargar ${n} más`,
    resultsCount: (vis, filt, tot) => `Mostrando ${vis} de ${filt} (${tot} totales)`,
    globalText: (done, tot, pct) => `${done} / ${tot} (${pct}%)`,
    planTitle: "Plan de partida",
    planLeader: "Líder",
    planStartEra: "Era inicial",
    planCiv: "Civilización",
    planCivAntiquity: "Civ · Antigüedad",
    planCivExploration: "Civ · Exploración",
    planCivModern: "Civ · Moderna",
    planAnyLeader: "Cualquier líder",
    planAnyCiv: "Sin seleccionar",
    planIncludeMilestones: "Incluir hitos",
    planOnlyCritical: "Solo retos críticos",
    planOnlyCriticalTitle: "Mostrar solo retos críticos o competitivos",
    planEraSensitive: "Exclusivo de esta era",
    planCompetitive: "Primero en",
    planSuggest: "Sugerir partida óptima",
    planApplySuggestion: "Aplicar sugerencia",
    planNoSuggestion: "No hay retos pendientes para recomendar.",
    planSuggestionUnavailable: "No se pudo aplicar la sugerencia al catálogo actual.",
    planSuggestionSummary: (count, xp) => `${count} retos pendientes · ${xp} XP confirmada`,
    planSuggestionDetails: (leader, civs) => `Líder: ${leader} · Civilizaciones: ${civs}`,
    planCopy: "Copiar",
    planCopied: "Copiado ✓",
    planTotalLabel: n => `${n} pendientes`,
    planSelectLeaderHint: "Selecciona un líder arriba para ver sus desafíos pendientes.",
    planSelectCivHint: "Elige al menos una civilización (Antigüedad, Exploración o Moderna) para ver sus retos.",
    planSelectCivWondersHint: "Elige al menos una civilización para ver sus maravillas asociadas.",
    planGroups: {
      leader: "Líder",
      civ: "Civilización",
      wonders: "Maravillas de civilización",
      tutsFeats: "Tutoriales y hazañas",
      milestones: "Hitos acumulativos"
    },
    collectionLabel: "Mi colección",
    collectionAll: "Todo (Base + DLC)",
    collectionBase: "Solo juego base",
    collectionBaseActive: "Vista limitada al juego base",
    statisticsBtn: "Estadísticas",
    statisticsTitle: "Estadísticas",
    statsClose: "Cerrar estadísticas",
    changelogBtn: "Novedades",
    changelogBtnAria: "Abrir novedades",
    changelogUnseenAria: "Abrir novedades sin leer",
    changelogTitle: "Novedades",
    changelogClose: "Cerrar novedades",
    changelogVersion: version => `Versión ${version}`,
    shareBtn: "Compartir progreso",
    shareTitle: "Tarjeta de progreso",
    shareClose: "Cerrar vista previa",
    shareDownload: "Descargar PNG",
    shareCopy: "Copiar imagen",
    shareCopySuccess: "Imagen copiada al portapapeles.",
    shareCopyUnavailable: "Este navegador no permite copiar imágenes aquí. Puedes descargar el PNG.",
    shareCopyFailed: "No se pudo copiar la imagen. Puedes descargar el PNG.",
    shareDownloadFailed: "No se pudo generar el PNG. Vuelve a intentarlo.",
    shareRenderFailed: "No se pudo dibujar la tarjeta de progreso.",
    sharePreviewAria: "Vista previa de tarjeta compartible",
    statsXpTitle: "XP confirmada",
    statsXpNote: "El total de XP incluye solo desafíos con recompensa de XP confirmada.",
    statsXpProgress: "Progreso de XP",
    statsChallengesProgress: "Progreso de desafíos",
    statsDated: "Completados con fecha",
    statsUndated: "Completados sin fecha",
    statsActivityTitle: "Actividad diaria",
    statsNoActivity: "Aún no hay desafíos completados con fecha.",
    statsHeatmapAria: "Actividad diaria de las últimas 16 semanas",
    statsLess: "Menos",
    statsMore: "Más",
    statsCurrentStreak: "Racha actual",
    statsBestStreak: "Mejor racha",
    statsDayUnit: "días",
    statsMostProductive: "Día más productivo",
    statsNoProductiveDay: "Sin actividad registrada",
    statsMonthTitle: "Progreso mensual · últimos 12 meses",
    statsMonthAria: "Desafíos completados por mes",
    statsMonthCell: (month, count) => `${month}: ${count} completados`,
    statsMilestonesTitle: "Hitos destacados",
    statsCategoriesComplete: "Categorías/líderes al 100%",
    statsCivilizationsComplete: "Civilizaciones completadas",
    statsWondersComplete: "Maravillas completadas",
    statsCompletionSummary: (done, total, pct) => `${done} / ${total} desafíos (${pct}%)`,
    statsXpSummary: (earned, total) => `${earned} / ${total} XP`,
    statsHeatmapCell: (date, count) => `${date}: ${count} completados`,
    chipCategory: "Categoría",
    chipEra: "Era",
    chipOrigin: "Origen",
    chipStatus: "Estado",
    chipMeta: "★ Solo metas",
    chipSearch: "Búsqueda",
    chipNotes: "Solo con notas",
    chipActivity: "Completados recientes",
    removeFilterLabel: label => `Quitar filtro ${label}`
  },
  en: {
    pageTitle: "Civ VII · Challenges",
    brandTitle: "Civ VII · Challenges",
    brandSubtitle: "Track milestones, leaders, ages, and strategies",
    modeBadge: "LOCAL",
    globalProgress: "Global progress",
    sidebarNavigation: "Challenge navigation",
    sidebarAria: "Progress summary",
    sidebarTitle: "Explore challenges",
    kofiSupport: "Support on Ko-fi",
    kofiSubtitle: "Free & ad-free · Buy me a coffee",
    sidebarButton: "Browse",
    openSidebar: "Open navigation",
    closeSidebar: "Close navigation",
    openActions: "Open actions",
    closeActions: "Close actions",
    installApp: "Install app",
    offlineStatus: "Offline (local mode)",
    actionsMenu: "Actions",
    languageLabel: "Language",
    filtersBtn: "Filters",
    filterCountLabel: count => `${count} active filters`,
    catalogAria: "Challenges catalog",
    toolbarAria: "Search and quick filters",
    planBtn: "Run Planner",
    planBtnShort: "Plan",
    exportBtn: "Export JSON",
    importBtn: "Import JSON",
    syncMenuLabel: "Account",
    syncMenuAria: "Account and sync",
    syncSignIn: "Sign in with Google",
    syncSignOut: "Sign out",
    syncDeleteCloud: "Delete my cloud data",
    syncNow: "Sync now",
    syncLocal: "This device only",
    syncLoading: "Connecting to Firebase…",
    syncSignedIn: "Account connected; checking progress…",
    syncSaving: "Saving to the cloud…",
    syncDone: "Synced",
    syncOffline: "Offline; progress remains saved locally.",
    syncError: "Could not sync. Local progress is preserved.",
    syncStorageBlocked: "Automatic sync is blocked until the storage warning is resolved.",
    syncConflictTitle: "Choose which progress to use",
    syncConflictBody: "No progress will be merged or overwritten until you choose an option.",
    syncMerge: "Merge",
    syncUseCloud: "Use cloud",
    syncUploadLocal: "Upload local",
    syncCancel: "Not now",
    syncAccountChanged: "The Firebase account changed. Progress will not transfer without your choice.",
    syncSignOutTitle: "Sign out",
    syncSignOutBody: "What should happen to the progress saved on this device?",
    syncKeepLocal: "Keep on this device",
    syncClearLocal: "Clear this device's local data",
    syncDeleteTitle: "Delete cloud data",
    syncDeleteBody: "This account's progress will be deleted from Firestore. Local progress will remain.",
    syncConfirmDelete: "Delete cloud data",
    syncLoginBlocked: "Google may block this popup. Open this page in Chrome or Safari.",
    syncLoginNetwork: "Cannot connect to Google/Firebase. Check your connection and try again.",
    syncLoginDomain: "This domain is not authorized in Firebase Authentication.",
    syncLoginError: "Could not sign in with Google. Local progress was not changed.",
    quarantineExportFilePrefix: "civ7-progress-quarantine",
    restoreBackup: "Restore backup",
    restoreConfirm: "Restore the previous progress snapshot? Current progress will be replaced.",
    backupMissing: "There is no valid progress backup to restore.",
    backupInvalid: "The saved backup is invalid; current progress was not changed.",
    backupSaveFailed: "A previous copy could not be saved; the file was not imported.",
    backupRestored: "The previous progress snapshot was restored.",
    importSuccess: (valid, unknown, invalid) =>
      `Import complete: ${valid} records applied; ${unknown} unknown IDs and ${invalid} invalid records skipped.`,
    importNoValid: (unknown, invalid) =>
      `The file contains no valid progress. Current progress was not changed; ${unknown} unknown IDs and ${invalid} invalid records.`,
    importInvalidJson: "The file does not contain valid JSON. Current progress was not changed.",
    importInvalidFormat: "The file must contain a valid progress object. Current progress was not changed.",
    importUnsupportedVersion: "The file version is not supported. Current progress was not changed.",
    importReadError: "The progress file could not be read.",
    catalogNotReady: "The catalog is not ready yet. Wait a moment and try importing again.",
    storageCorrupt: "Local progress is corrupt. It was preserved and will not be overwritten until you choose how to continue.",
    storageCorruptQuarantined: "A recoverable copy is in quarantine.",
    storageQuarantineFailed: "The quarantine copy could not be saved; export it before discarding the data.",
    storageReadError: "Local storage could not be read; writes are blocked to protect existing data.",
    storageWriteError: "This change could not be saved to local storage. It is not confirmed; free storage or export it.",
    progressChangesBlocked: "Progress changes are blocked until the storage warning is resolved.",
    exportQuarantined: "Export quarantined data",
    discardCorrupt: "Start with empty progress",
    discardCorruptConfirm: "Discard the active corrupt progress and start empty? The quarantine copy will be kept if it was saved.",
    discardNeedsExport: "The quarantine copy could not be saved. Export it before discarding the original state.",
    corruptDiscarded: "Started with empty progress. The quarantine copy is retained for recovery.",
    quarantineAvailable: "Quarantined local data is available to export.",
    exportCurrent: "Export current progress",
    dismissNotice: "Dismiss notice",
    catalogLoadError: "The catalog could not be loaded. Check the JSON files and reload the page.",
    clipboardError: "The plan could not be copied to the clipboard.",
    unknownIds: n => `${n} unknown IDs`,
    invalidEntries: n => `${n} invalid records`,
    exportFilePrefix: "civ7-progress",
    eraTitle: "Progress by age",
    filterHint: "Filter",
    foundationTitle: "Foundation",
    pathHint: "Path",
    leadersTitle: "Leaders",
    iconsHint: "Icons",
    searchLabel: "Search",
    searchPlaceholder: "ID (MAR-001), requirement, civilization, or notes...",
    eraLabel: "Age",
    originLabel: "Source",
    statusLabel: "Status",
    eraNames: {
      antiguedad: "Antiquity",
      exploracion: "Exploration",
      moderna: "Modern",
      todas: "All ages"
    },
    originAllShort: "All",
    originBase: "Base",
    originDlc: "DLC",
    statusAllShort: "All",
    statusDoneShort: "Done",
    statusPendingShort: "Pending",
    sortLabel: "Sort by",
    sortId: "ID",
    sortMeta: "Targets first",
    sortPending: "Pending first",
    sortRecent: "Recently completed",
    shortcutsHint: "Shortcuts: / search · Esc close or clear",
    searchShortcutTitle: "Search (shortcut /)",
    onlyMeta: "★ Targets only",
    onlyMetaTitle: "Show targets only",
    onlyWithNotes: "With notes only",
    onlyWithNotesTitle: "Show challenges with notes only",
    activityLabel: "Recently completed",
    activityAny: "Any date",
    activityToday: "Today",
    activity7Days: "Last 7 days",
    resetBtn: "Clear",
    closeLabel: "Close",
    autosave: "Autosaved in this browser",
    showAll: "Show all",
    ready: "Ready",
    saved: "Saved",
    saveError: "Save error",
    invalidJson: "Invalid JSON",
    missingJson: "Missing JSON data",
    missingJsonHint: "Make sure data/categories.json and data/challenges.json exist",
    noMatches: "No challenges match the current filters.",
    untitled: "Untitled",
    uncategorized: "Uncategorized",
    notesPlaceholder: "Notes or strategy...",
    notesAdd: "+ Note",
    notesEdit: "Edit note",
    detailsShow: "Show details",
    detailsHide: "Hide details",
    requirementLabel: "Requirement",
    descriptionLabel: "Condition / details",
    toggleLabel: id => `Toggle ${id}`,
    completedOn: date => `Completed on ${date}`,
    metaOn: "★ TARGET",
    metaOff: "☆ Target",
    loadMore: n => `Load ${n} more`,
    resultsCount: (vis, filt, tot) => `Showing ${vis} of ${filt} (${tot} total)`,
    globalText: (done, tot, pct) => `${done} / ${tot} (${pct}%)`,
    planTitle: "Run Planner",
    planLeader: "Leader",
    planStartEra: "Starting age",
    planCiv: "Civilization",
    planCivAntiquity: "Civ · Antiquity",
    planCivExploration: "Civ · Exploration",
    planCivModern: "Civ · Modern",
    planAnyLeader: "Any leader",
    planAnyCiv: "None selected",
    planIncludeMilestones: "Include milestones",
    planOnlyCritical: "Critical challenges only",
    planOnlyCriticalTitle: "Show only era-sensitive or competitive challenges",
    planEraSensitive: "Current age only",
    planCompetitive: "First to",
    planSuggest: "Suggest optimal run",
    planApplySuggestion: "Apply suggestion",
    planNoSuggestion: "No pending challenges to recommend.",
    planSuggestionUnavailable: "The suggestion could not be applied to the current catalog.",
    planSuggestionSummary: (count, xp) => `${count} pending challenges · ${xp} confirmed XP`,
    planSuggestionDetails: (leader, civs) => `Leader: ${leader} · Civilizations: ${civs}`,
    planCopy: "Copy",
    planCopied: "Copied ✓",
    planTotalLabel: n => `${n} pending`,
    planSelectLeaderHint: "Select a leader above to see their pending challenges.",
    planSelectCivHint: "Select at least one civilization (Antiquity, Exploration, or Modern) to see its challenges.",
    planSelectCivWondersHint: "Select at least one civilization to see its linked wonders.",
    planGroups: {
      leader: "Leader",
      civ: "Civilization",
      wonders: "Civilization Wonders",
      tutsFeats: "Tutorials & Feats",
      milestones: "Cumulative Milestones"
    },
    collectionLabel: "My collection",
    collectionAll: "All (Base + DLC)",
    collectionBase: "Base game only",
    collectionBaseActive: "Showing base game only",
    statisticsBtn: "Statistics",
    statisticsTitle: "Statistics",
    statsClose: "Close statistics",
    changelogBtn: "What's new",
    changelogBtnAria: "Open what's new",
    changelogUnseenAria: "Open unread updates",
    changelogTitle: "What's new",
    changelogClose: "Close what's new",
    changelogVersion: version => `Version ${version}`,
    shareBtn: "Share progress",
    shareTitle: "Progress card",
    shareClose: "Close preview",
    shareDownload: "Download PNG",
    shareCopy: "Copy image",
    shareCopySuccess: "Image copied to the clipboard.",
    shareCopyUnavailable: "This browser cannot copy images here. You can download the PNG.",
    shareCopyFailed: "Could not copy the image. You can download the PNG.",
    shareDownloadFailed: "Could not create the PNG. Please try again.",
    shareRenderFailed: "Could not draw the progress card.",
    sharePreviewAria: "Shareable card preview",
    statsXpTitle: "Confirmed XP",
    statsXpNote: "Total XP includes only challenges with a confirmed XP reward.",
    statsXpProgress: "XP progress",
    statsChallengesProgress: "Challenge progress",
    statsDated: "Completed with a date",
    statsUndated: "Completed without a date",
    statsActivityTitle: "Daily activity",
    statsNoActivity: "No challenges with a completion date yet.",
    statsHeatmapAria: "Daily activity for the last 16 weeks",
    statsLess: "Less",
    statsMore: "More",
    statsCurrentStreak: "Current streak",
    statsBestStreak: "Best streak",
    statsDayUnit: "days",
    statsMostProductive: "Most productive day",
    statsNoProductiveDay: "No activity recorded",
    statsMonthTitle: "Monthly progress · last 12 months",
    statsMonthAria: "Completed challenges by month",
    statsMonthCell: (month, count) => `${month}: ${count} completed`,
    statsMilestonesTitle: "Highlights",
    statsCategoriesComplete: "Categories/leaders at 100%",
    statsCivilizationsComplete: "Civilizations completed",
    statsWondersComplete: "Wonders completed",
    statsCompletionSummary: (done, total, pct) => `${done} / ${total} challenges (${pct}%)`,
    statsXpSummary: (earned, total) => `${earned} / ${total} XP`,
    statsHeatmapCell: (date, count) => `${date}: ${count} completed`,
    chipCategory: "Category",
    chipEra: "Age",
    chipOrigin: "Source",
    chipStatus: "Status",
    chipMeta: "★ Targets only",
    chipSearch: "Search",
    chipNotes: "With notes only",
    chipActivity: "Recently completed",
    removeFilterLabel: label => `Remove filter ${label}`
  }
};

function getLang() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}

function getSavedSort() {
  try {
    const v = localStorage.getItem(SORT_STORAGE_KEY);
    return ["id", "meta", "pending", "recent"].includes(v) ? v : "id";
  } catch {
    return "id";
  }
}

function getSavedCollectionMode() {
  try {
    return localStorage.getItem(COLLECTION_STORAGE_KEY) === "base" ? "base" : "all";
  } catch {
    return "all";
  }
}

const state = {
  lang: getLang(),
  sortBy: getSavedSort(),
  collectionMode: getSavedCollectionMode(),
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
    soloMeta: false,
    soloNotas: false,
    actividad: ""
  }
};

const els = {
  syncStatus: document.getElementById("sync-status"),
  offlineStatus: document.getElementById("offline-status"),
  btnInstallApp: document.getElementById("btn-install-app"),
  globalText: document.getElementById("global-progress-text"),
  globalBar: document.getElementById("global-progress-bar"),
  eraList: document.getElementById("era-progress-list"),
  foundationList: document.getElementById("foundation-progress-list"),
  leaderList: document.getElementById("leader-progress-list"),
  filtersForm: document.getElementById("filters-form"),
  searchRowMain: document.querySelector(".search-row-main"),
  search: document.getElementById("search-input"),
  sortSelect: document.getElementById("sort-select"),
  btnFilterMeta: document.getElementById("btn-filter-meta"),
  btnFilterNotes: document.getElementById("btn-filter-notes"),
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
  btnRestoreBackup: document.getElementById("btn-restore-backup"),
  inputImport: document.getElementById("input-import"),
  storageNotice: document.getElementById("storage-notice"),
  storageNoticeMessage: document.getElementById("storage-notice-message"),
  btnExportQuarantined: document.getElementById("btn-export-quarantined"),
  btnDiscardCorrupt: document.getElementById("btn-discard-corrupt"),
  btnExportCurrent: document.getElementById("btn-export-current"),
  btnDismissNotice: document.getElementById("btn-dismiss-storage-notice"),
  actionsToggle: document.getElementById("btn-toggle-actions"),
  actionsPanel: document.getElementById("header-actions-panel"),
  sidebarToggle: document.getElementById("btn-open-sidebar"),
  sidebarClose: document.getElementById("btn-close-sidebar"),
  sidebarBackdrop: document.getElementById("sidebar-backdrop"),
  sidebar: document.getElementById("sidebar-panel"),
  sidebarButtonLabel: document.getElementById("sidebar-button-label"),
  filtersToggle: document.getElementById("btn-toggle-filters"),
  filterCount: document.getElementById("filter-count"),
  filterControls: document.getElementById("filter-controls"),
  btnGamePlan: document.getElementById("btn-game-plan"),
  collectionMode: document.getElementById("collection-mode"),
  collectionModeIndicator: document.getElementById("collection-mode-indicator"),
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
  planEra: document.getElementById("plan-era"),
  planCivAnt: document.getElementById("plan-civ-ant"),
  planCivExp: document.getElementById("plan-civ-exp"),
  planCivMod: document.getElementById("plan-civ-mod"),
  planOnlyMeta: document.getElementById("plan-only-meta"),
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
  sidebarDetails: [...document.querySelectorAll(".sidebar-details")]
};

const desktopMedia = window.matchMedia("(min-width: 1025px)");
let bodyOverflowBeforeDrawer = "";
let rootOverflowBeforeDrawer = "";
let drawerReturnFocus = null;
let catalogReadyResolve;
let catalogReadySettled = false;
let applyingCloudState = false;
const catalogReady = new Promise(resolve => {
  catalogReadyResolve = resolve;
});

function settleCatalogReady(ready) {
  if (catalogReadySettled) return;
  catalogReadySettled = true;
  catalogReadyResolve(ready);
}

function notifySyncChange(eventName, source = "local") {
  if (typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
  window.dispatchEvent(new CustomEvent(eventName, { detail: { source } }));
}

function t() {
  return I18N[state.lang] || I18N.es;
}

function focusWhenVisible(element) {
  if (!element) return;
  const panel = element.closest("#sidebar-panel");
  const focus = () => {
    if (!element.isConnected) return;
    if (panel && (!panel.classList.contains("is-open") || getComputedStyle(panel).visibility !== "visible")) return;
    element.focus({ preventScroll: true });
  };
  if (!panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setTimeout(focus, 0);
    return;
  }

  const onTransitionEnd = event => {
    if (event.target !== panel || event.propertyName !== "transform") return;
    panel.removeEventListener("transitionend", onTransitionEnd);
    focus();
  };
  panel.addEventListener("transitionend", onTransitionEnd);
  window.setTimeout(() => {
    panel.removeEventListener("transitionend", onTransitionEnd);
    focus();
  }, 300);
}

function setSidebarOpen(open, restoreFocus = true) {
  if (!els.sidebar || !els.sidebarToggle || (open && desktopMedia.matches)) return;
  const isOpen = els.sidebar.classList.contains("is-open");
  if (open === isOpen) return;

  if (open) {
    drawerReturnFocus = els.sidebarToggle;
    bodyOverflowBeforeDrawer = document.body.style.overflow;
    rootOverflowBeforeDrawer = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    els.sidebar.classList.add("is-open");
    els.sidebar.setAttribute("role", "dialog");
    els.sidebar.setAttribute("aria-modal", "true");
    if (els.sidebarBackdrop) els.sidebarBackdrop.hidden = false;
    els.sidebarToggle.setAttribute("aria-expanded", "true");
    focusWhenVisible(els.sidebarClose || els.sidebar.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"));
    return;
  }

  els.sidebar.classList.remove("is-open");
  els.sidebar.removeAttribute("role");
  els.sidebar.removeAttribute("aria-modal");
  if (els.sidebarBackdrop) els.sidebarBackdrop.hidden = true;
  els.sidebarToggle.setAttribute("aria-expanded", "false");
  document.body.style.overflow = bodyOverflowBeforeDrawer;
  document.documentElement.style.overflow = rootOverflowBeforeDrawer;
  if (restoreFocus) focusWhenVisible(drawerReturnFocus || els.sidebarToggle);
  drawerReturnFocus = null;
}

function setActionsOpen(open, restoreFocus = false) {
  if (!els.actionsPanel || !els.actionsToggle) return;
  if (desktopMedia.matches) {
    els.actionsPanel.hidden = false;
    els.actionsToggle.setAttribute("aria-expanded", "false");
    els.actionsToggle.setAttribute("aria-label", t().openActions);
    els.actionsToggle.title = t().openActions;
    return;
  }
  els.actionsPanel.hidden = !open;
  els.actionsToggle.setAttribute("aria-expanded", String(open));
  els.actionsToggle.setAttribute("aria-label", open ? t().closeActions : t().openActions);
  els.actionsToggle.title = open ? t().closeActions : t().openActions;
  if (restoreFocus && !open) els.actionsToggle.focus();
}

function syncResponsiveControls() {
  const isDesktop = desktopMedia.matches;
  setSidebarOpen(false, false);
  setActionsOpen(false);
  if (els.actionsPanel) els.actionsPanel.hidden = !isDesktop;
  if (els.filtersToggle) {
    els.filtersToggle.hidden = isDesktop;
    els.filtersToggle.setAttribute("aria-expanded", String(isDesktop));
  }
  if (els.filterControls) els.filterControls.hidden = !isDesktop;
  const resetTarget = isDesktop ? els.searchRowMain : els.filterControls;
  if (resetTarget && els.btnReset?.parentElement !== resetTarget) {
    resetTarget.append(els.btnReset);
  }
  if (isDesktop && els.sidebar) {
    els.sidebar.removeAttribute("role");
    els.sidebar.removeAttribute("aria-modal");
  }
  if (els.sidebarToggle) {
    els.sidebarToggle.setAttribute("aria-expanded", "false");
    els.sidebarToggle.setAttribute("aria-label", t().openSidebar);
    els.sidebarToggle.title = t().openSidebar;
  }
}

function updateFilterCount() {
  if (!els.filterCount) return;
  const filters = state.filters;
  const count = [
    filters.search.trim(),
    filters.categoria,
    filters.era,
    filters.origen,
    filters.estado,
    filters.soloMeta,
    filters.soloNotas,
    getEffectiveCompletionActivity(filters.estado, filters.actividad),
    state.sortBy !== "id"
  ].filter(Boolean).length;
  els.filterCount.textContent = String(count);
  els.filterCount.setAttribute("aria-label", t().filterCountLabel(count));
}

function normalizeText(str) {
  return String(str ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function normalizeAssetPath(raw) {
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

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function compareIds(a, b) {
  return String(a.ID).localeCompare(String(b.ID), undefined, { numeric: true, sensitivity: "base" });
}

function pickLocalizedValue(val) {
  if (val && typeof val === "object") {
    return String(val[state.lang] ?? val.es ?? val.en ?? "").trim();
  }
  return String(val ?? "").trim();
}

function normalizeEraKey(rawEra) {
  const norm = normalizeText(rawEra);
  if (!norm || norm === "todas" || norm === "all" || norm === "all ages") return "todas";
  if (norm === "antiguedad" || norm === "antiquity") return "antiguedad";
  if (norm === "exploracion" || norm === "exploration") return "exploracion";
  if (norm === "moderna" || norm === "modern") return "moderna";
  return norm;
}

function getEraDisplayName(eraKey) {
  const names = t().eraNames;
  const norm = normalizeEraKey(eraKey);
  return names[norm] || String(eraKey || names.todas);
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateKeyDayNumber(dateKey) {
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

function matchesCompletionActivity(challenge, period, today = getLocalDateKey()) {
  if (!period) return true;
  if (!challenge.ESTADO) return false;
  const completedDay = getDateKeyDayNumber(challenge.FECHA_COMPLETADO);
  const todayDay = getDateKeyDayNumber(today);
  if (!Number.isFinite(completedDay) || !Number.isFinite(todayDay)) return false;
  if (period === "today") return completedDay === todayDay;
  if (period === "7days") return completedDay <= todayDay && completedDay >= todayDay - 6;
  return false;
}

function shouldShowRecentCompletionFilter(status) {
  return status === "completed";
}

function getEffectiveCompletionActivity(status, activity) {
  return shouldShowRecentCompletionFilter(status) ? activity : "";
}

function setStatusFilter(status) {
  state.filters.estado = status;
  if (!shouldShowRecentCompletionFilter(status)) {
    state.filters.actividad = "";
  }
}

function filterChallengesByCollection(challenges, mode = "all") {
  if (mode !== "base") return challenges.slice();
  return challenges.filter(challenge => {
    const origin = normalizeText(challenge.ORIGEN);
    return origin === "base" || origin === "juego base" || origin === "base game";
  });
}

function calculateXpStats(challenges) {
  const completed = challenges.filter(challenge => challenge.ESTADO);
  const xpFor = challenge =>
    typeof challenge.XP === "number" && Number.isFinite(challenge.XP) && challenge.XP > 0
      ? challenge.XP
      : 0;
  const xpTotal = challenges.reduce((total, challenge) => total + xpFor(challenge), 0);
  const xpEarned = completed.reduce((total, challenge) => total + xpFor(challenge), 0);
  const datedCompleted = completed.filter(challenge =>
    Number.isFinite(getDateKeyDayNumber(challenge.FECHA_COMPLETADO))
  ).length;
  const total = challenges.length;
  const completedCount = completed.length;
  return {
    xpEarned,
    xpTotal,
    xpPercent: xpTotal ? Math.round((xpEarned / xpTotal) * 100) : 0,
    total,
    completed: completedCount,
    completionPercent: total ? Math.round((completedCount / total) * 100) : 0,
    datedCompleted,
    undatedCompleted: completedCount - datedCompleted
  };
}

function dayNumberToDateKey(dayNumber) {
  return new Date(dayNumber * 86400000).toISOString().slice(0, 10);
}

function calculateActivityStats(challenges, {
  today = getLocalDateKey(),
  heatmapWeeks = 16,
  monthCount = 12
} = {}) {
  const todayDay = getDateKeyDayNumber(today);
  if (!Number.isFinite(todayDay)) {
    return {
      datedCompletions: 0,
      heatmap: [],
      currentStreak: 0,
      bestStreak: 0,
      mostProductiveDay: null,
      months: []
    };
  }

  const allDateCounts = new Map();
  for (const challenge of challenges) {
    if (!challenge.ESTADO) continue;
    const dateKey = String(challenge.FECHA_COMPLETADO || "");
    if (!Number.isFinite(getDateKeyDayNumber(dateKey))) continue;
    allDateCounts.set(dateKey, (allDateCounts.get(dateKey) || 0) + 1);
  }

  const datedCompletions = [...allDateCounts.values()].reduce((sum, count) => sum + count, 0);
  const dateCounts = new Map([...allDateCounts].filter(([dateKey]) =>
    getDateKeyDayNumber(dateKey) <= todayDay
  ));
  const weekDay = new Date(todayDay * 86400000).getUTCDay();
  const startDay = todayDay - ((weekDay + 6) % 7) - (Math.max(1, Math.floor(heatmapWeeks)) - 1) * 7;
  const heatmap = Array.from({ length: Math.max(1, Math.floor(heatmapWeeks)) * 7 }, (_, index) => {
    const date = dayNumberToDateKey(startDay + index);
    const count = dateCounts.get(date) || 0;
    return {
      date,
      count,
      level: count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4
    };
  });

  let currentStreak = 0;
  let streakCursor = todayDay;
  if (!dateCounts.has(dayNumberToDateKey(streakCursor)) &&
      dateCounts.has(dayNumberToDateKey(streakCursor - 1))) {
    streakCursor--;
  }
  while (dateCounts.has(dayNumberToDateKey(streakCursor))) {
    currentStreak++;
    streakCursor--;
  }

  const sortedDays = [...dateCounts.keys()]
    .map(getDateKeyDayNumber)
    .sort((a, b) => a - b);
  let bestStreak = 0;
  let runningStreak = 0;
  let previousDay = NaN;
  for (const day of sortedDays) {
    runningStreak = day === previousDay + 1 ? runningStreak + 1 : 1;
    bestStreak = Math.max(bestStreak, runningStreak);
    previousDay = day;
  }

  const mostProductiveDay = [...dateCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || null;

  const [year, month] = today.split("-").map(Number);
  const months = Array.from({ length: Math.max(1, Math.floor(monthCount)) }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (Math.max(1, Math.floor(monthCount)) - index - 1), 1));
    const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const count = [...dateCounts.entries()].reduce((sum, [dateKey, value]) =>
      dateKey.startsWith(monthKey) ? sum + value : sum, 0
    );
    return { month: monthKey, count };
  });

  return {
    datedCompletions,
    heatmap,
    currentStreak,
    bestStreak,
    mostProductiveDay: mostProductiveDay
      ? { date: mostProductiveDay[0], count: mostProductiveDay[1] }
      : null,
    months
  };
}

function calculateMilestoneStats(challenges) {
  const categories = new Map();
  const civilizations = [];
  const wonders = [];
  for (const challenge of challenges) {
    const category = String(challenge.CATEGORIA || "").trim();
    if (category) {
      const progress = categories.get(category) || { total: 0, completed: 0 };
      progress.total++;
      if (challenge.ESTADO) progress.completed++;
      categories.set(category, progress);
    }

    if (normalizeEraKey(challenge.ERA) === "todas") continue;
    if (/^CIV-/i.test(String(challenge.ID || ""))) civilizations.push(challenge);
    if (/^MAR-/i.test(String(challenge.ID || ""))) wonders.push(challenge);
  }
  return {
    completedCategories: [...categories.values()].filter(item => item.total && item.total === item.completed).length,
    totalCategories: categories.size,
    completedCivilizations: civilizations.filter(challenge => challenge.ESTADO).length,
    totalCivilizations: civilizations.length,
    completedWonders: wonders.filter(challenge => challenge.ESTADO).length,
    totalWonders: wonders.length
  };
}

function calculateCollectionStats(challenges, options = {}) {
  return {
    xp: calculateXpStats(challenges),
    activity: calculateActivityStats(challenges, options),
    milestones: calculateMilestoneStats(challenges)
  };
}

function shouldShowChangelogNotice({ storedVersion, currentVersion, hasPriorProgress }) {
  return Boolean(hasPriorProgress) && String(storedVersion || "") !== String(currentVersion || "");
}

function buildShareCardData(challenges, {
  lang = "es",
  collectionMode = "all",
  today = getLocalDateKey()
} = {}) {
  const language = lang === "en" ? "en" : "es";
  const date = Number.isFinite(getDateKeyDayNumber(today)) ? String(today) : getLocalDateKey();
  const copy = language === "en"
    ? {
        title: "Civ VII · Challenges",
        collection: collectionMode === "base" ? "Base game only" : "Full collection (Base + DLC)",
        labels: {
          global: "GLOBAL PROGRESS",
          completed: "CHALLENGES COMPLETED",
          xp: "CONFIRMED XP",
          eras: "PROGRESS BY AGE",
          milestones: "HIGHLIGHTS",
          categories: "Categories/leaders at 100%",
          civilizations: "Civilizations completed",
          wonders: "Wonders completed",
          currentStreak: "Current streak",
          bestStreak: "Best streak",
          streakSummary: "Current / best streak",
          days: "days",
          eraNames: {
            antiguedad: "Antiquity",
            exploracion: "Exploration",
            moderna: "Modern",
            todas: "All"
          }
        }
      }
    : {
        title: "Civ VII · Desafíos",
        collection: collectionMode === "base" ? "Solo juego base" : "Colección completa (Base + DLC)",
        labels: {
          global: "PROGRESO GLOBAL",
          completed: "DESAFÍOS COMPLETADOS",
          xp: "XP CONFIRMADA",
          eras: "PROGRESO POR ERA",
          milestones: "HITOS DESTACADOS",
          categories: "Categorías/líderes al 100%",
          civilizations: "Civilizaciones completadas",
          wonders: "Maravillas completadas",
          currentStreak: "Racha actual",
          bestStreak: "Mejor racha",
          streakSummary: "Racha actual / mejor",
          days: "días",
          eraNames: {
            antiguedad: "Antigüedad",
            exploracion: "Exploración",
            moderna: "Moderna",
            todas: "Todas"
          }
        }
      };
  const activeChallenges = filterChallengesByCollection(challenges, collectionMode);
  const stats = calculateCollectionStats(activeChallenges, { today: date });
  const eraBars = ERA_ORDER.map(key => {
    const eraChallenges = activeChallenges.filter(challenge => normalizeEraKey(challenge.ERA) === key);
    const completed = eraChallenges.filter(challenge => challenge.ESTADO).length;
    return {
      key,
      label: copy.labels.eraNames[key],
      completed,
      total: eraChallenges.length,
      percent: eraChallenges.length ? Math.round((completed / eraChallenges.length) * 100) : 0
    };
  });
  eraBars.push({
    key: "todas",
    label: copy.labels.eraNames.todas,
    completed: stats.xp.completed,
    total: stats.xp.total,
    percent: stats.xp.completionPercent
  });

  return {
    language,
    title: copy.title,
    collection: copy.collection,
    date,
    filename: `civ7-tracker-progress-${date}.png`,
    footer: "jjaygue.github.io/civ7-tracker",
    labels: copy.labels,
    progress: {
      completed: stats.xp.completed,
      total: stats.xp.total,
      percent: stats.xp.completionPercent
    },
    xp: {
      earned: stats.xp.xpEarned,
      total: stats.xp.xpTotal,
      percent: stats.xp.xpPercent
    },
    eras: eraBars,
    milestones: {
      completedCategories: stats.milestones.completedCategories,
      totalCategories: stats.milestones.totalCategories,
      completedCivilizations: stats.milestones.completedCivilizations,
      totalCivilizations: stats.milestones.totalCivilizations,
      completedWonders: stats.milestones.completedWonders,
      totalWonders: stats.milestones.totalWonders
    },
    streaks: {
      current: stats.activity.currentStreak,
      best: stats.activity.bestStreak
    }
  };
}

function drawShareCard(canvas, card) {
  if (!canvas) throw new Error("Missing share-card canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");

  const roundedRect = (x, y, width, height, radius, fill, stroke = "") => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };
  const drawText = (text, x, y, font, color, maxWidth, align = "left") => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(text), x, y, maxWidth);
  };
  const formatNumber = value => new Intl.NumberFormat(card.language === "en" ? "en" : "es", {
    maximumFractionDigits: 1
  }).format(value);
  const drawBar = (x, y, width, height, percent) => {
    roundedRect(x, y, width, height, height / 2, "#1e2b42");
    const fillWidth = Math.max(0, Math.min(width, width * percent / 100));
    if (fillWidth > 0) roundedRect(x, y, fillWidth, height, height / 2, "#e3be68");
  };

  const background = ctx.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, "#111825");
  background.addColorStop(0.55, "#090d14");
  background.addColorStop(1, "#142035");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "rgba(227, 190, 104, 0.06)";
  ctx.beginPath();
  ctx.arc(1080, 48, 190, 0, Math.PI * 2);
  ctx.fill();
  roundedRect(48, 42, 1104, 576, 24, "rgba(9, 13, 20, 0.28)", "rgba(227, 190, 104, 0.24)");

  drawText(card.title, 80, 91, "700 34px system-ui, -apple-system, 'Segoe UI', sans-serif", "#eef2f7", 760);
  drawText(card.collection, 82, 122, "500 17px system-ui, -apple-system, 'Segoe UI', sans-serif", "#98a6bd", 760);
  drawText(card.date, 1120, 89, "600 16px ui-monospace, SFMono-Regular, Consolas, monospace", "#e3be68", 250, "right");

  roundedRect(72, 151, 1056, 164, 18, "#111825", "rgba(148, 163, 184, 0.2)");
  drawText(card.labels.global, 100, 188, "700 13px system-ui, sans-serif", "#98a6bd", 300);
  drawText(`${card.progress.percent}%`, 98, 272, "700 72px system-ui, -apple-system, 'Segoe UI', sans-serif", "#e3be68", 300);

  ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
  ctx.fillRect(420, 179, 1, 108);
  ctx.fillRect(785, 179, 1, 108);
  drawText(card.labels.completed, 458, 201, "700 13px system-ui, sans-serif", "#98a6bd", 300);
  drawText(`${formatNumber(card.progress.completed)} / ${formatNumber(card.progress.total)}`, 458, 247, "700 34px system-ui, -apple-system, 'Segoe UI', sans-serif", "#eef2f7", 300);
  drawText(card.labels.xp, 825, 201, "700 13px system-ui, sans-serif", "#98a6bd", 260);
  drawText(`${formatNumber(card.xp.earned)} / ${formatNumber(card.xp.total)} XP`, 825, 247, "700 27px system-ui, -apple-system, 'Segoe UI', sans-serif", "#eef2f7", 265);
  drawBar(458, 270, 590, 9, card.progress.percent);

  roundedRect(72, 337, 650, 222, 18, "#111825", "rgba(148, 163, 184, 0.2)");
  roundedRect(744, 337, 384, 222, 18, "#111825", "rgba(148, 163, 184, 0.2)");
  drawText(card.labels.eras, 98, 377, "700 15px system-ui, sans-serif", "#e3be68", 590);
  card.eras.forEach((era, index) => {
    const y = 414 + index * 34;
    drawText(era.label, 98, y + 5, "600 14px system-ui, sans-serif", "#eef2f7", 165);
    drawBar(278, y - 7, 330, 12, era.percent);
    drawText(`${era.percent}%`, 674, y + 5, "700 14px system-ui, sans-serif", "#e3be68", 40, "right");
  });
  drawText(card.labels.milestones, 770, 377, "700 15px system-ui, sans-serif", "#e3be68", 335);
  const milestoneRows = [
    [card.labels.categories, `${card.milestones.completedCategories} / ${card.milestones.totalCategories}`],
    [card.labels.civilizations, `${card.milestones.completedCivilizations} / ${card.milestones.totalCivilizations}`],
    [card.labels.wonders, `${card.milestones.completedWonders} / ${card.milestones.totalWonders}`],
    [card.labels.streakSummary, `${card.streaks.current} / ${card.streaks.best} ${card.labels.days}`]
  ];
  milestoneRows.forEach(([label, value], index) => {
    const y = 415 + index * 34;
    drawText(label, 770, y, "500 13px system-ui, sans-serif", "#98a6bd", 225);
    drawText(value, 1100, y, "700 13px system-ui, sans-serif", "#eef2f7", 105, "right");
  });

  ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
  ctx.fillRect(80, 576, 1040, 1);
  drawText(card.footer, 82, 603, "500 13px system-ui, sans-serif", "#98a6bd", 600);
  drawText("Civ VII Tracker", 1118, 603, "600 13px system-ui, sans-serif", "#e3be68", 250, "right");
}

function getSavedChangelogVersion() {
  try {
    return localStorage.getItem(CHANGELOG_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function hasStoredProgressSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function recordCurrentChangelogVersion() {
  try {
    localStorage.setItem(CHANGELOG_STORAGE_KEY, APP_CHANGELOG_VERSION);
    renderChangelogButton();
    return true;
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
    renderChangelogButton();
    return false;
  }
}

function renderChangelogButton() {
  const unseen = shouldShowChangelogNotice({
    storedVersion: getSavedChangelogVersion(),
    currentVersion: APP_CHANGELOG_VERSION,
    hasPriorProgress: hasStoredProgressSnapshot()
  });
  if (els.changelogIndicator) els.changelogIndicator.hidden = !unseen;
  if (els.btnOpenChangelog) {
    const ariaLabel = unseen ? t().changelogUnseenAria : t().changelogBtnAria;
    els.btnOpenChangelog.setAttribute("aria-label", ariaLabel);
    els.btnOpenChangelog.title = ariaLabel;
  }
  return unseen;
}

function initializeChangelogNotice() {
  const hasPriorProgress = hasStoredProgressSnapshot();
  let storedVersion = getSavedChangelogVersion();
  if (!hasPriorProgress && storedVersion !== APP_CHANGELOG_VERSION) {
    recordCurrentChangelogVersion();
    storedVersion = getSavedChangelogVersion();
  }
  return renderChangelogButton() ||
    shouldShowChangelogNotice({
      storedVersion,
      currentVersion: APP_CHANGELOG_VERSION,
      hasPriorProgress
    });
}

function renderChangelog() {
  if (!els.changelogContent) return;
  const locale = state.lang === "en" ? "en" : "es";
  const tr = t();
  els.changelogContent.innerHTML = APP_CHANGELOG_ENTRIES.map(entry => {
    const [year, month, day] = entry.date.split("-").map(Number);
    const dateLabel = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC"
    }).format(new Date(Date.UTC(year, month - 1, day)));
    const points = entry[locale] || entry.en;
    return `<article class="changelog-entry">
      <p class="changelog-entry-meta">${escapeHtml(dateLabel)} · ${escapeHtml(tr.changelogVersion(APP_CHANGELOG_VERSION))}</p>
      <ul>${points.map(point => `<li>${escapeHtml(point)}</li>`).join("")}</ul>
    </article>`;
  }).join("");
}

function setShareCardStatus(message, isError = false) {
  if (!els.shareCardStatus) return;
  els.shareCardStatus.textContent = message;
  els.shareCardStatus.classList.toggle("is-error", isError);
  els.shareCardStatus.hidden = !message;
}

function renderShareCard() {
  if (!els.shareCanvas) return false;
  const card = buildShareCardData(getActiveChallenges(), {
    lang: state.lang,
    collectionMode: state.collectionMode,
    today: getLocalDateKey()
  });
  try {
    drawShareCard(els.shareCanvas, card);
    currentShareCardData = card;
    els.shareCanvas.setAttribute("aria-label", [
      card.title,
      card.collection,
      `${card.progress.percent}%`,
      `${card.progress.completed} / ${card.progress.total}`,
      `${card.xp.earned} / ${card.xp.total} XP`
    ].join(". "));
    setShareCardStatus("");
    if (els.btnDownloadShare) els.btnDownloadShare.disabled = false;
    if (els.btnCopyShare) els.btnCopyShare.disabled = false;
    return true;
  } catch {
    currentShareCardData = null;
    setShareCardStatus(t().shareRenderFailed, true);
    if (els.btnDownloadShare) els.btnDownloadShare.disabled = true;
    if (els.btnCopyShare) els.btnCopyShare.disabled = true;
    return false;
  }
}

function downloadShareCard() {
  if (!currentShareCardData || !els.shareCanvas) return;
  try {
    const dataUrl = els.shareCanvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = currentShareCardData.filename;
    document.body.append(link);
    link.click();
    link.remove();
    setShareCardStatus("");
  } catch {
    setShareCardStatus(t().shareDownloadFailed, true);
  }
}

async function copyShareCardImage() {
  if (!currentShareCardData || !els.shareCanvas) return;
  if (
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    setShareCardStatus(t().shareCopyUnavailable, true);
    return;
  }
  try {
    const blob = await new Promise((resolve, reject) => {
      try {
        els.shareCanvas.toBlob(result => {
          if (result) resolve(result);
          else reject(new Error("Canvas did not produce a PNG blob"));
        }, "image/png");
      } catch (error) {
        reject(error);
      }
    });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    setShareCardStatus(t().shareCopySuccess);
  } catch {
    setShareCardStatus(t().shareCopyFailed, true);
  }
}

function getCategoryDisplayName(rawCategory, challenge = null) {
  if (challenge) {
    const field = state.lang === "en"
      ? (challenge.CATEGORIA_EN || challenge.CATEGORY_EN)
      : (challenge.CATEGORIA_ES || challenge.CATEGORY_ES);
    if (field) return String(field).trim();
  }
  const key = normalizeText(rawCategory);
  if (!key) return t().uncategorized;

  const fromCatJson = state.categoryLabelByKey.get(key);
  if (fromCatJson?.[state.lang]) return fromCatJson[state.lang];

  if (CATEGORY_I18N[key]?.[state.lang]) return CATEGORY_I18N[key][state.lang];

  return String(rawCategory).trim();
}

function getSubcategoryDisplayName(challenge) {
  if (!challenge) return "";
  if (state.lang === "en") {
    const en = challenge.SUBCATEGORIA_EN || challenge.SUBCATEGORY_EN;
    if (en) return String(en).trim();
  } else {
    const es = challenge.SUBCATEGORIA_ES || challenge.SUBCATEGORY_ES;
    if (es) return String(es).trim();
  }
  return pickLocalizedValue(challenge.SUBCATEGORIA);
}

function getChallengeTitle(challenge) {
  if (!challenge) return t().untitled;
  if (state.lang === "en") {
    const en = pickLocalizedValue(
      challenge.REQUISITO_EN ||
      challenge.REQUIREMENT_EN ||
      challenge.DESCRIPCION_EN ||
      challenge.DESCRIPTION_EN ||
      challenge.TITULO_EN ||
      challenge.TITLE_EN
    );
    if (en) return en;
    const spanishTitle = pickLocalizedValue(challenge.TITULO_ES || challenge.TITULO);
    if (spanishTitle) return spanishTitle;
  } else {
    const es = pickLocalizedValue(
      challenge.REQUISITO_ES ||
      challenge.DESCRIPCION_ES ||
      challenge.TITULO_ES
    );
    if (es) return es;
  }
  return (
    pickLocalizedValue(challenge.REQUISITO) ||
    pickLocalizedValue(challenge.DESCRIPCION) ||
    pickLocalizedValue(challenge.TITULO) ||
    t().untitled
  );
}

function getOfficialChallengeTitle(challenge) {
  if (!challenge) return "";
  const field = state.lang === "en" ? "TITULO_EN" : "TITULO";
  return pickLocalizedValue(challenge[field]);
}

function getChallengeRequirement(challenge) {
  if (!challenge) return "";
  if (state.lang === "en") {
    return pickLocalizedValue(challenge.REQUISITO_EN || challenge.REQUIREMENT_EN || challenge.REQUISITO);
  }
  return pickLocalizedValue(challenge.REQUISITO_ES || challenge.REQUISITO);
}

function getChallengeDescription(challenge) {
  if (!challenge) return "";
  if (state.lang === "en") {
    const en = pickLocalizedValue(challenge.DESCRIPCION_EN || challenge.DESCRIPTION_EN);
    if (en) return en;
  } else {
    const es = pickLocalizedValue(challenge.DESCRIPCION_ES);
    if (es) return es;
  }
  return pickLocalizedValue(challenge.DESCRIPCION);
}

function getOriginDisplayName(rawOrigin) {
  const tr = t();
  const norm = normalizeText(rawOrigin);
  if (!norm) return "";
  if (norm === "base" || norm === "juego base" || norm === "base game") return tr.originBase;
  if (norm === "dlc") return tr.originDlc;
  return String(rawOrigin).trim();
}

function allowsSubcategory(categoria) {
  const key = normalizeText(categoria);
  return key === "maravillas" || key === "civilizacion" || key === "wonders" || key === "civilization";
}

function resolveTipo(categoria) {
  const key = normalizeText(categoria);
  const fromJson = state.tipoByCategory.get(key);
  if (fromJson === "FUNDACION" || fromJson === "LIDER") return fromJson;
  return FOUNDATION_ORDER.includes(key) ? "FUNDACION" : "LIDER";
}

function extractReqPrefix(ch) {
  const req = pickLocalizedValue(ch.REQUISITO);
  const idx = req.indexOf(" - ");
  return idx > 0 ? req.slice(0, idx).trim() : "";
}

function getLeaderName(ch) {
  const catKey = normalizeText(ch.CATEGORIA);
  if (catKey === "lideres" || catKey === "lider" || catKey === "leaders" || catKey === "leader") {
    return String(ch.SUBCATEGORIA || "").trim();
  }
  if (resolveTipo(ch.CATEGORIA) === "LIDER") {
    return String(ch.CATEGORIA || "").trim();
  }
  return "";
}

function resolveCivIcon(challenge) {
  const subKey = normalizeText(challenge.SUBCATEGORIA);
  if (subKey && state.civIconByName.has(subKey)) {
    return state.civIconByName.get(subKey);
  }
  const prefixKey = normalizeText(extractReqPrefix(challenge));
  if (prefixKey && state.civIconByName.has(prefixKey)) {
    return state.civIconByName.get(prefixKey);
  }
  return "";
}

function setSyncStatus(key, isError = false) {
  state.syncStatus = { key, isError };
  if (!els.syncStatus) return;
  const tr = t();
  els.syncStatus.textContent = typeof tr[key] === "string" ? tr[key] : key;
  els.syncStatus.className = `status-pill ${isError ? "status-offline" : "status-ok"}`;
}

function isStandaloneApp() {
  const standaloneDisplay = typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  return standaloneDisplay ||
    (typeof navigator !== "undefined" && navigator.standalone === true);
}

function updateInstallButton() {
  if (els.btnInstallApp) {
    els.btnInstallApp.hidden = !deferredInstallPrompt || isStandaloneApp();
  }
}

function updateOnlineStatus() {
  if (els.offlineStatus) {
    els.offlineStatus.hidden =
      typeof navigator === "undefined" || navigator.onLine !== false;
  }
}

function registerServiceWorker() {
  if (
    typeof navigator === "undefined" ||
    !navigator.serviceWorker ||
    typeof location === "undefined"
  ) {
    return;
  }
  const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(location.hostname);
  if (location.protocol !== "https:" && !localHost) return;

  navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(error => {
    console.error("Service worker registration failed:", error);
  });
}

function hasActiveFilters() {
  const f = state.filters;
  return Boolean(
    f.search.trim() || f.categoria || f.era || f.origen || f.estado ||
    f.soloMeta || f.soloNotas || getEffectiveCompletionActivity(f.estado, f.actividad)
  );
}

/* --- STORAGE --- */
function sanitizeProgressEntry(raw) {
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

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidProgressEntry(value) {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  if (!keys.some(key => PROGRESS_FIELDS.includes(key))) return false;
  return PROGRESS_BOOLEAN_FIELDS.every(key =>
    !Object.prototype.hasOwnProperty.call(value, key) || typeof value[key] === "boolean"
  ) && PROGRESS_STRING_FIELDS.every(key =>
    !Object.prototype.hasOwnProperty.call(value, key) || typeof value[key] === "string"
  );
}

function isValidProgressObject(value) {
  return isRecord(value) && Object.entries(value).every(([id, entry]) =>
    Boolean(id.trim()) && isValidProgressEntry(entry)
  );
}

function getLocalizedNotice(key, args = []) {
  const message = t()[key];
  return typeof message === "function" ? message(...args) : message || "";
}

function renderStorageNotice() {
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

function showStorageNotice(key, ...args) {
  state.storageNoticeKey = key;
  state.storageNoticeArgs = args;
  state.storageNoticeDismissed = false;
  renderStorageNotice();
}

function readProgressBackup() {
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

function updateRestoreBackupButton() {
  if (!els.btnRestoreBackup) return;
  els.btnRestoreBackup.disabled = !readProgressBackup();
}

function discardCorruptProgress() {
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
  renderAll(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}

function loadProgress() {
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

function saveProgress(progressMap = state.progressMap) {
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

function updateEntry(id, patch) {
  if (state.storageLocked) {
    showStorageNotice("progressChangesBlocked");
    return false;
  }
  const cur = state.progressMap.get(id) || sanitizeProgressEntry(null);
  const next = new Map(state.progressMap);
  next.set(id, { ...cur, ...patch, updated_at: new Date().toISOString() });
  if (!saveProgress(next)) return false;
  state.progressMap = next;
  notifySyncChange("civ7:local-progress-change");
  return true;
}



function flushPendingNotes() {
  for (const [id, timer] of notesTimers.entries()) {
    clearTimeout(timer);
    notesTimers.delete(id);
    const textarea = els.grid?.querySelector(`.card[data-id="${CSS.escape(id)}"] .card-notes`);
    if (textarea) {
      updateEntry(id, { notas: textarea.value });
    }
  }
}

function getProgressSnapshot() {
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

function downloadTextFile(filename, contents, type = "application/json") {
  const blob = new Blob([contents], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCurrentProgress() {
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

function exportQuarantinedProgress() {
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

function createProgressBackup(progress) {
  const backup = {
    version: 1,
    createdAt: new Date().toISOString(),
    progress
  };
  localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(backup));
}

function restoreProgressBackup() {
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
  updateRestoreBackupButton();
  renderAll(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}

function validateImportedProgress(parsed) {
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

async function importProgressFile(file) {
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
  updateRestoreBackupButton();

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
  renderAll(false);
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change");
}

/* --- CATALOG --- */
async function loadCatalog() {
  const [catsRes, chRes] = await Promise.all([
    fetch("./data/categories.json", { cache: "no-store" }),
    fetch("./data/challenges.json", { cache: "no-store" })
  ]);
  if (!catsRes.ok || !chRes.ok) {
    throw new Error(`HTTP ${catsRes.status} / ${chRes.status}`);
  }
  state.categorias = await catsRes.json();
  state.catalog = await chRes.json();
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

function getMergedChallenges() {
  return state.catalog.map(c => {
    const p = state.progressMap.get(String(c.ID)) || {};
    return {
      ...c,
      ID: String(c.ID),
      ESTADO: Boolean(p.estado),
      FECHA_COMPLETADO: p.fecha_completado || "",
      ES_META: Boolean(p.es_meta),
      NOTAS: p.notas || ""
    };
  });
}

function getActiveChallenges() {
  return filterChallengesByCollection(getMergedChallenges(), state.collectionMode);
}

/* --- I18N --- */
function applyStaticTranslations() {
  const tr = t();
  document.documentElement.lang = state.lang;
  document.title = tr.pageTitle;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (typeof tr[key] === "string") {
      el.textContent = tr[key];
    }
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(el => {
    const key = el.dataset.i18nAria;
    if (typeof tr[key] === "string") {
      el.setAttribute("aria-label", tr[key]);
    }
  });

  document.querySelectorAll("[data-i18n-title]").forEach(el => {
    const key = el.dataset.i18nTitle;
    if (typeof tr[key] === "string") {
      el.title = tr[key];
    }
  });

  if (els.search) els.search.placeholder = tr.searchPlaceholder;

  document.querySelectorAll(".era-btn[data-era]").forEach(btn => {
    const label = getEraDisplayName(btn.dataset.era);
    btn.title = label;
    btn.setAttribute("aria-label", label);
  });

  if (els.planEra) {
    for (const opt of els.planEra.options) {
      opt.textContent = getEraDisplayName(opt.value || "TODAS");
    }
  }

  document.querySelectorAll(".lang-btn[data-lang]").forEach(btn => {
    const active = btn.dataset.lang === state.lang;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  if (els.sidebarToggle) {
    els.sidebarToggle.setAttribute("aria-label", t().openSidebar);
    els.sidebarToggle.title = t().openSidebar;
  }
  if (els.sidebarBackdrop) els.sidebarBackdrop.setAttribute("aria-label", t().closeSidebar);
  if (els.actionsPanel) els.actionsPanel.setAttribute("aria-label", t().actionsMenu);
  setActionsOpen(els.actionsToggle?.getAttribute("aria-expanded") === "true");
  updateFilterCount();
  updateRestoreBackupButton();
  renderStorageNotice();

  setSyncStatus(state.syncStatus.key, state.syncStatus.isError);
  renderChangelogButton();

  if (state.initError && els.resultsCount) {
    els.resultsCount.textContent = `${tr.missingJsonHint} (${state.initError})`;
  }
}

/* --- FILTERING, SORTING & RENDERING --- */
function sortFilteredChallenges(items) {
  const mode = state.sortBy;
  const copy = [...items];

  if (mode === "meta") {
    return copy.sort((a, b) => Number(b.ES_META) - Number(a.ES_META) || compareIds(a, b));
  }
  if (mode === "pending") {
    return copy.sort((a, b) =>
      Number(a.ESTADO) - Number(b.ESTADO) ||
      Number(b.ES_META) - Number(a.ES_META) ||
      compareIds(a, b)
    );
  }
  if (mode === "recent") {
    return copy.sort((a, b) => {
      const da = a.FECHA_COMPLETADO || "";
      const db = b.FECHA_COMPLETADO || "";
      if (da !== db) return db.localeCompare(da);
      return Number(b.ESTADO) - Number(a.ESTADO) || compareIds(a, b);
    });
  }
  return copy.sort(compareIds);
}

function matchesOrigin(challengeOrigin, filterOrigin) {
  const want = normalizeText(filterOrigin);
  if (!want) return true;
  const val = normalizeText(challengeOrigin);
  if (want === "base") return val === "base" || val === "juego base" || val === "base game";
  if (want === "dlc") return val.includes("dlc");
  return val === want;
}

function getFiltered() {
  const q = normalizeText(state.filters.search);
  const eraFilter = state.filters.era ? normalizeEraKey(state.filters.era) : "";
  const items = getActiveChallenges();

  const matched = items.filter(d => {
    if (state.filters.categoria && d.CATEGORIA !== state.filters.categoria) return false;
    if (eraFilter && normalizeEraKey(d.ERA || "TODAS") !== eraFilter) return false;
    if (!matchesOrigin(d.ORIGEN, state.filters.origen)) return false;
    if (state.filters.estado === "completed" && !d.ESTADO) return false;
    if (state.filters.estado === "pending" && d.ESTADO) return false;
    if (state.filters.soloMeta && !d.ES_META) return false;
    if (state.filters.soloNotas && !String(d.NOTAS || "").trim()) return false;
    if (!matchesCompletionActivity(
      d,
      getEffectiveCompletionActivity(state.filters.estado, state.filters.actividad)
    )) return false;
    if (q) {
      const hay = normalizeText([
        d.ID,
        d.CATEGORIA,
        getCategoryDisplayName(d.CATEGORIA, d),
        d.SUBCATEGORIA,
        getSubcategoryDisplayName(d),
        d.REQUISITO,
        d.REQUISITO_EN,
        d.TITULO,
        d.TITULO_EN,
        d.DESCRIPCION,
        d.DESCRIPCION_EN,
        getChallengeTitle(d),
        getChallengeDescription(d),
        d.ERA,
        getEraDisplayName(d.ERA),
        d.ORIGEN,
        getOriginDisplayName(d.ORIGEN),
        d.NOTAS
      ].join(" "));
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return sortFilteredChallenges(matched);
}

function syncQuickFilterButtons() {
  const activeEra = state.filters.era ? normalizeEraKey(state.filters.era) : "";
  document.querySelectorAll(".era-btn[data-era]").forEach(btn => {
    const on = Boolean(activeEra) && normalizeEraKey(btn.dataset.era) === activeEra;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", String(on));
  });

  const activeOrigin = String(state.filters.origen || "").toUpperCase();
  document.querySelectorAll(".origin-btn[data-origin]").forEach(btn => {
    const disabled = state.collectionMode === "base" && btn.dataset.origin === "DLC";
    btn.disabled = disabled;
    const on = String(btn.dataset.origin || "").toUpperCase() === activeOrigin;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", String(on));
  });

  const activeStatus = state.filters.estado;
  document.querySelectorAll(".status-btn[data-status]").forEach(btn => {
    const on = btn.dataset.status === activeStatus;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", String(on));
  });

  const showRecentCompletions = shouldShowRecentCompletionFilter(activeStatus);
  if (els.activityControl) els.activityControl.hidden = !showRecentCompletions;
  if (!showRecentCompletions) state.filters.actividad = "";

  if (els.btnFilterMeta) {
    const metaOn = Boolean(state.filters.soloMeta);
    els.btnFilterMeta.classList.toggle("is-active", metaOn);
    els.btnFilterMeta.setAttribute("aria-pressed", String(metaOn));
  }

  if (els.btnFilterNotes) {
    const notesOn = Boolean(state.filters.soloNotas);
    els.btnFilterNotes.classList.toggle("is-active", notesOn);
    els.btnFilterNotes.setAttribute("aria-pressed", String(notesOn));
  }

  if (els.activityFilter && els.activityFilter.value !== state.filters.actividad) {
    els.activityFilter.value = state.filters.actividad;
  }

  if (els.sortSelect && els.sortSelect.value !== state.sortBy) {
    els.sortSelect.value = state.sortBy;
  }
}

function renderActiveFilterChips() {
  if (!els.activeFilters) return;
  const tr = t();
  const chips = [];

  if (state.filters.categoria) {
    chips.push({ key: "categoria", label: `${tr.chipCategory}: ${getCategoryDisplayName(state.filters.categoria)}` });
  }
  if (state.filters.era) {
    chips.push({ key: "era", label: `${tr.chipEra}: ${getEraDisplayName(state.filters.era)}` });
  }
  if (state.filters.origen) {
    const originText = getOriginDisplayName(state.filters.origen);
    chips.push({ key: "origen", label: `${tr.chipOrigin}: ${originText}` });
  }
  if (state.filters.estado) {
    const statusText = state.filters.estado === "completed" ? tr.statusDoneShort : tr.statusPendingShort;
    chips.push({ key: "estado", label: `${tr.chipStatus}: ${statusText}` });
  }
  if (state.filters.soloMeta) {
    chips.push({ key: "soloMeta", label: tr.chipMeta });
  }
  if (state.filters.soloNotas) {
    chips.push({ key: "soloNotas", label: tr.chipNotes });
  }
  const activityFilter = getEffectiveCompletionActivity(
    state.filters.estado,
    state.filters.actividad
  );
  if (activityFilter) {
    const activityText = activityFilter === "today"
      ? tr.activityToday
      : tr.activity7Days;
    chips.push({ key: "actividad", label: `${tr.chipActivity}: ${activityText}` });
  }
  if (state.filters.search.trim()) {
    chips.push({ key: "search", label: `${tr.chipSearch}: "${state.filters.search.trim()}"` });
  }

  els.activeFilters.hidden = chips.length === 0;
  els.activeFilters.innerHTML = chips
    .map(c => `<button type="button" class="filter-chip" data-clear="${escapeHtml(c.key)}" aria-label="${escapeHtml(tr.removeFilterLabel(c.label))}">${escapeHtml(c.label)} <span aria-hidden="true">×</span></button>`)
    .join("");
  updateFilterCount();
}

function renderCategoryList(targetEl, entries, compactLeaders = false) {
  if (!targetEl) return;
  targetEl.innerHTML = entries.map(c => {
    const p = c.total ? Math.round((c.done / c.total) * 100) : 0;
    const isActive = state.filters.categoria === c.name;
    const icon = state.iconByName.get(normalizeText(c.name));
    const displayName = getCategoryDisplayName(c.name);
    const iconHtml = icon
      ? `<img class="leader-icon" src="${escapeHtml(icon)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
      : "";
    if (compactLeaders) {
      return `
        <button type="button" class="progress-btn progress-btn--leader ${isActive ? "is-active" : ""}" data-categoria="${escapeHtml(c.name)}" aria-label="${escapeHtml(`${displayName} ${c.done}/${c.total}`)}" aria-pressed="${isActive}">
          <span class="leader-card-heading">
            ${iconHtml}
            <span class="leader-card-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span>
          </span>
          <span class="leader-card-progress">
            <span class="leader-card-count">${c.done}/${c.total}</span>
            <span class="progress-track" aria-hidden="true"><span class="progress-fill" style="width:${p}%"></span></span>
          </span>
        </button>
      `;
    }
    return `
      <button type="button" class="progress-btn ${isActive ? "is-active" : ""}" data-categoria="${escapeHtml(c.name)}" aria-pressed="${isActive}">
        <div class="progress-row-head">
          <span class="leader-label">${iconHtml}${escapeHtml(displayName)}</span>
          <span>${c.done}/${c.total}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${p}%"></div></div>
      </button>
    `;
  }).join("");
}

function formatStatisticsNumber(value) {
  return new Intl.NumberFormat(state.lang === "en" ? "en" : "es", {
    maximumFractionDigits: 1
  }).format(value);
}

function renderStatistics() {
  if (!els.statisticsContent) return;
  const tr = t();
  const challenges = getActiveChallenges();
  const stats = calculateCollectionStats(challenges, { today: getLocalDateKey() });
  const { xp, activity, milestones } = stats;
  const xpTotalForBar = Math.max(1, xp.xpTotal);
  const xpBarValue = Math.min(xp.xpEarned, xp.xpTotal);
  const weekdays = state.lang === "en" ? ["M", "", "W", "", "F", "", ""] : ["L", "", "X", "", "V", "", ""];
  const heatmap = activity.datedCompletions
    ? `<div class="stats-heatmap-scroll">
        <div class="stats-heatmap-layout" role="group" aria-label="${escapeHtml(tr.statsHeatmapAria)}">
          <div class="stats-weekdays" aria-hidden="true">${weekdays.map(day => `<span>${day}</span>`).join("")}</div>
          <div class="stats-heatmap-grid">
            ${activity.heatmap.map(day =>
              `<span class="stats-heatmap-cell" data-level="${day.level}" role="img" title="${escapeHtml(tr.statsHeatmapCell(day.date, day.count))}" aria-label="${escapeHtml(tr.statsHeatmapCell(day.date, day.count))}"></span>`
            ).join("")}
          </div>
        </div>
      </div>`
    : `<p class="stats-empty">${escapeHtml(tr.statsNoActivity)}</p>`;
  const legend = `<div class="stats-heatmap-legend"><span>${escapeHtml(tr.statsLess)}</span>${[0, 1, 2, 3, 4].map(level =>
    `<span class="stats-heatmap-cell" data-level="${level}" aria-hidden="true"></span>`
  ).join("")}<span>${escapeHtml(tr.statsMore)}</span></div>`;
  const productive = activity.mostProductiveDay
    ? `${activity.mostProductiveDay.date} · ${activity.mostProductiveDay.count}`
    : tr.statsNoProductiveDay;
  const monthMax = Math.max(1, ...activity.months.map(month => month.count));
  const months = activity.months.map(item => {
    const [year, month] = item.month.split("-").map(Number);
    const label = new Intl.DateTimeFormat(state.lang === "en" ? "en" : "es", { month: "short" })
      .format(new Date(year, month - 1, 1))
      .replace(/\.$/, "");
    const barHeight = Math.round((item.count / monthMax) * 100);
    const labelText = tr.statsMonthCell(label, item.count);
    return `<div class="stats-month-item" role="img" aria-label="${escapeHtml(labelText)}" title="${escapeHtml(labelText)}">
      <span class="stats-month-value">${item.count}</span>
      <span class="stats-month-track"><span style="height:${barHeight}%"></span></span>
      <span class="stats-month-label">${escapeHtml(label)}</span>
    </div>`;
  }).join("");
  const xpProgressText = tr.statsXpSummary(formatStatisticsNumber(xp.xpEarned), formatStatisticsNumber(xp.xpTotal));
  const challengeProgressText = tr.statsCompletionSummary(
    xp.completed,
    xp.total,
    xp.completionPercent
  );
  const streakSuffix = `${tr.statsDayUnit}`;
  els.statisticsContent.innerHTML = `
    <section class="stats-card stats-xp-card" aria-labelledby="stats-xp-heading">
      <h3 id="stats-xp-heading">${escapeHtml(tr.statsXpTitle)}</h3>
      <div class="stats-metric-line"><strong>${escapeHtml(xpProgressText)}</strong><span>${xp.xpPercent}%</span></div>
      <div class="stats-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${xpTotalForBar}" aria-valuenow="${xpBarValue}" aria-valuetext="${escapeHtml(`${xpProgressText} (${xp.xpPercent}%)`)}">
        <span style="width:${xp.xpPercent}%"></span>
      </div>
      <p class="stats-note">${escapeHtml(tr.statsXpNote)}</p>
      <div class="stats-completion-row">
        <div><span>${escapeHtml(tr.statsChallengesProgress)}</span><strong>${escapeHtml(challengeProgressText)}</strong></div>
        <div><span>${escapeHtml(tr.statsDated)}</span><strong>${xp.datedCompleted}</strong></div>
        <div><span>${escapeHtml(tr.statsUndated)}</span><strong>${xp.undatedCompleted}</strong></div>
      </div>
    </section>
    <section class="stats-card" aria-labelledby="stats-activity-heading">
      <h3 id="stats-activity-heading">${escapeHtml(tr.statsActivityTitle)}</h3>
      ${heatmap}
      ${legend}
      <div class="stats-activity-metrics">
        <div><span>${escapeHtml(tr.statsCurrentStreak)}</span><strong>${activity.currentStreak} ${escapeHtml(streakSuffix)}</strong></div>
        <div><span>${escapeHtml(tr.statsBestStreak)}</span><strong>${activity.bestStreak} ${escapeHtml(streakSuffix)}</strong></div>
        <div><span>${escapeHtml(tr.statsMostProductive)}</span><strong>${escapeHtml(productive)}</strong></div>
      </div>
    </section>
    <section class="stats-card" aria-labelledby="stats-month-heading">
      <h3 id="stats-month-heading">${escapeHtml(tr.statsMonthTitle)}</h3>
      <div class="stats-month-chart" role="group" aria-label="${escapeHtml(tr.statsMonthAria)}">${months}</div>
    </section>
    <section class="stats-card" aria-labelledby="stats-milestones-heading">
      <h3 id="stats-milestones-heading">${escapeHtml(tr.statsMilestonesTitle)}</h3>
      <div class="stats-milestone-grid">
        <div><span>${escapeHtml(tr.statsCategoriesComplete)}</span><strong>${milestones.completedCategories} / ${milestones.totalCategories}</strong></div>
        <div><span>${escapeHtml(tr.statsCivilizationsComplete)}</span><strong>${milestones.completedCivilizations} / ${milestones.totalCivilizations}</strong></div>
        <div><span>${escapeHtml(tr.statsWondersComplete)}</span><strong>${milestones.completedWonders} / ${milestones.totalWonders}</strong></div>
      </div>
    </section>`;
}

function renderProgress() {
  const tr = t();
  const items = getActiveChallenges();
  const total = items.length;
  const done = items.filter(d => d.ESTADO).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  if (els.globalText) els.globalText.textContent = tr.globalText(done, total, pct);
  if (els.globalBar) {
    els.globalBar.style.width = `${pct}%`;
    els.globalBar.setAttribute("aria-valuemax", String(total));
    els.globalBar.setAttribute("aria-valuenow", String(done));
    els.globalBar.setAttribute("aria-valuetext", tr.globalText(done, total, pct));
  }
  if (els.collectionMode && els.collectionMode.value !== state.collectionMode) {
    els.collectionMode.value = state.collectionMode;
  }
  if (els.collectionModeIndicator) {
    els.collectionModeIndicator.hidden = state.collectionMode !== "base";
    els.collectionModeIndicator.textContent = tr.collectionBaseActive;
  }
  if (els.sidebarButtonLabel) {
    els.sidebarButtonLabel.textContent = state.filters.categoria
      ? getCategoryDisplayName(state.filters.categoria)
      : tr.sidebarButton;
  }

  const activeEraNorm = state.filters.era ? normalizeEraKey(state.filters.era) : "";
  if (els.eraList) {
    els.eraList.innerHTML = ERA_KEYS.map(era => {
      const eraNorm = normalizeEraKey(era);
      const group = items.filter(d => normalizeEraKey(d.ERA || "TODAS") === eraNorm);
      const ok = group.filter(d => d.ESTADO).length;
      const p = group.length ? Math.round((ok / group.length) * 100) : 0;
      const isActive = Boolean(activeEraNorm) && activeEraNorm === eraNorm;
      const eraIcon = ERA_ICONS[eraNorm];
      const eraIconHtml = eraIcon
        ? `<img class="leader-icon" src="${escapeHtml(eraIcon)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
        : "";
      return `
        <button type="button" class="progress-btn ${isActive ? "is-active" : ""}" data-era="${escapeHtml(era)}" aria-pressed="${isActive}">
          <div class="progress-row-head">
            <span class="leader-label">${eraIconHtml}${escapeHtml(getEraDisplayName(era))}</span>
            <span>${ok}/${group.length}</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${p}%"></div></div>
        </button>
      `;
    }).join("");
  }

  const mapCat = new Map();
  for (const d of items) {
    const k = d.CATEGORIA || "";
    if (!mapCat.has(k)) mapCat.set(k, { name: k, tipo: resolveTipo(k), total: 0, done: 0 });
    const entry = mapCat.get(k);
    entry.total++;
    if (d.ESTADO) entry.done++;
  }

  const allCats = [...mapCat.values()];
  const locale = state.lang === "en" ? "en" : "es";

  const foundationCats = allCats
    .filter(c => c.tipo === "FUNDACION")
    .sort((a, b) => {
      const ia = FOUNDATION_ORDER.indexOf(normalizeText(a.name));
      const ib = FOUNDATION_ORDER.indexOf(normalizeText(b.name));
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      return getCategoryDisplayName(a.name).localeCompare(getCategoryDisplayName(b.name), locale);
    });

  const leaderCats = allCats
    .filter(c => c.tipo !== "FUNDACION")
    .sort((a, b) => b.done - a.done || getCategoryDisplayName(a.name).localeCompare(getCategoryDisplayName(b.name), locale));

  renderCategoryList(els.foundationList, foundationCats);
  renderCategoryList(els.leaderList, leaderCats, true);
  if (els.statisticsModal?.open) renderStatistics();
}

function renderGrid() {
  const tr = t();
  const filtered = getFiltered();
  const visible = filtered.slice(0, state.visibleLimit);
  const remaining = filtered.length - visible.length;

  if (els.resultsCount) {
    els.resultsCount.textContent = tr.resultsCount(visible.length, filtered.length, getActiveChallenges().length);
  }

  if (!visible.length) {
    if (els.grid) {
      els.grid.innerHTML = `<div class="panel empty-state">${escapeHtml(tr.noMatches)}</div>`;
    }
    if (els.paginationBar) els.paginationBar.hidden = true;
    return;
  }

  if (els.grid) {
    els.grid.innerHTML = visible.map(d => {
      const catKey = normalizeText(d.CATEGORIA);
      const isTutorial = catKey === "tutoriales" || catKey === "tutorials";
      const isLeader = String(d.ID || "").startsWith("LID-");
      const isLeaderTriumph = String(d.ID || "").startsWith("LID-") &&
        /^Triumph:\s/i.test(String(d.REQUISITO_EN || ""));
      const subDisplay = getSubcategoryDisplayName(d);
      const showSub = allowsSubcategory(d.CATEGORIA) && Boolean(subDisplay);
      const catDisplay = getCategoryDisplayName(d.CATEGORIA, d);
      const officialTitle = getOfficialChallengeTitle(d);
      const titleDisplay = officialTitle || getChallengeTitle(d);
      const requirementDisplay = getChallengeRequirement(d);
      const descriptionDisplay = getChallengeDescription(d);
      const normalizedTitle = normalizeText(titleDisplay);
      const hasLeaderDescription = isLeader && Boolean(descriptionDisplay.trim());
      const redundantLeaderRequirement = hasLeaderDescription &&
        /^Como\b[\s\S]*\blogra el Triunfo\b/i.test(requirementDisplay);
      const cardRequirementDisplay = isTutorial ? requirementDisplay : isLeaderTriumph ? descriptionDisplay : "";
      const detailRequirement = !isTutorial && !isLeaderTriumph && !redundantLeaderRequirement &&
        normalizeText(requirementDisplay) !== normalizedTitle ? requirementDisplay : "";
      const detailDescription = !isLeaderTriumph &&
        normalizeText(descriptionDisplay) !== normalizedTitle ? descriptionDisplay : "";
      const hasDetails = Boolean(detailRequirement || detailDescription);
      const xpBadge = typeof d.XP === "number" && Number.isFinite(d.XP)
        ? `<span class="badge badge-xp">${escapeHtml(`${d.XP} XP`)}</span>`
        : "";
      const originDisplay = getOriginDisplayName(d.ORIGEN);
      const catIcon = state.iconByName.get(catKey);
      const civIcon = showSub || catKey === "civilizacion" || catKey === "maravillas" ? resolveCivIcon(d) : "";
      const ownIcon = normalizeAssetPath(d.ICONO);
      const chosenIcon = ownIcon || civIcon || catIcon;
      const notes = String(d.NOTAS || "");
      const hasNotes = Boolean(notes.trim());
      const notesId = `notes-${escapeHtml(d.ID)}`;
      const detailsId = `details-${escapeHtml(d.ID)}`;
      const detailsButtonId = `details-toggle-${escapeHtml(d.ID)}`;
      const iconHtml = chosenIcon
        ? `<img class="card-icon" src="${escapeHtml(chosenIcon)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
        : "";
      const toggleText = tr.toggleLabel(d.ID);
      const detailsHtml = hasDetails
        ? `<div class="card-details" id="${detailsId}" aria-labelledby="${detailsButtonId}" hidden>
            ${detailRequirement ? `<p class="card-detail"><span class="card-detail-label">${escapeHtml(tr.requirementLabel)}</span><span class="card-detail-text">${escapeHtml(detailRequirement)}</span></p>` : ""}
            ${detailDescription ? `<p class="card-detail"><span class="card-detail-label">${escapeHtml(tr.descriptionLabel)}</span><span class="card-detail-text">${escapeHtml(detailDescription)}</span></p>` : ""}
          </div>`
        : "";
      const detailsButton = hasDetails
        ? `<button type="button" class="details-toggle" id="${detailsButtonId}" aria-label="${escapeHtml(tr.detailsShow)}" title="${escapeHtml(tr.detailsShow)}" aria-controls="${detailsId}" aria-expanded="false">⋯</button>`
        : "";

      return `
        <article class="card ${d.ESTADO ? "is-done" : ""}" role="listitem" data-id="${escapeHtml(d.ID)}">
          <div class="card-top">
            <div class="card-title-wrap">
              <label class="card-toggle" title="${escapeHtml(toggleText)}">
                <input class="card-check" type="checkbox" ${d.ESTADO ? "checked" : ""} aria-label="${escapeHtml(toggleText)}" />
              </label>
              <div class="card-heading">
                <div class="card-id-row">
                  <div class="card-id">${escapeHtml(d.ID)} · ${escapeHtml(catDisplay)}</div>
                  ${xpBadge}
                </div>
                <h2 class="card-title ${officialTitle ? "card-title-official" : ""}">${escapeHtml(titleDisplay)}</h2>
                ${cardRequirementDisplay ? `<p class="card-requirement">${escapeHtml(cardRequirementDisplay)}</p>` : ""}
              </div>
            </div>
            ${iconHtml}
          </div>
          <div class="badges">
            ${showSub ? `<span class="badge">${escapeHtml(subDisplay)}</span>` : ""}
            ${d.ERA ? (() => { const eIcon = ERA_ICONS[normalizeEraKey(d.ERA)]; return `<span class="badge badge-era">${eIcon ? `<img class="badge-icon" src="${escapeHtml(eIcon)}" alt="" loading="lazy" onerror="this.style.display='none'" />` : ""}${escapeHtml(getEraDisplayName(d.ERA))}</span>`; })() : ""}
            ${originDisplay ? `<span class="badge">${escapeHtml(originDisplay)}</span>` : ""}
            ${d.ESTADO && d.FECHA_COMPLETADO ? `<span class="badge badge-date" title="${escapeHtml(tr.completedOn(d.FECHA_COMPLETADO))}">✓ ${escapeHtml(d.FECHA_COMPLETADO)}</span>` : ""}
            <button type="button" class="badge btn-meta ${d.ES_META ? "meta is-active" : ""}" aria-pressed="${d.ES_META}">${escapeHtml(d.ES_META ? tr.metaOn : tr.metaOff)}</button>
            ${detailsButton}
          </div>
          ${detailsHtml}
          <div class="notes-editor ${hasNotes ? "" : "is-collapsed"}">
            <button type="button" class="btn btn-secondary notes-toggle" aria-controls="${notesId}" aria-expanded="${hasNotes}">${escapeHtml(hasNotes ? tr.notesEdit : tr.notesAdd)}</button>
            <textarea class="card-notes" id="${notesId}" placeholder="${escapeHtml(tr.notesPlaceholder)}">${escapeHtml(notes)}</textarea>
          </div>
        </article>
      `;
    }).join("");
  }

  if (els.paginationBar) els.paginationBar.hidden = remaining <= 0;
  if (els.btnLoadMore) els.btnLoadMore.textContent = tr.loadMore(Math.min(PAGE_SIZE, remaining));
}

function scrollToChallengeList() {
  const target = els.resultsToolbar;
  if (!target || typeof window.scrollTo !== "function") return;

  requestAnimationFrame(() => {
    const stickyElements = [
      document.querySelector(".topbar"),
      els.filtersForm,
      els.storageNotice && !els.storageNotice.hidden ? els.storageNotice : null
    ];
    let stickyBottom = 0;
    for (const element of stickyElements) {
      if (!element) continue;
      const style = window.getComputedStyle(element);
      if (style.position !== "sticky" && style.position !== "fixed") continue;
      const top = Number.parseFloat(style.top);
      stickyBottom = Math.max(
        stickyBottom,
        (Number.isFinite(top) ? top : 0) + element.getBoundingClientRect().height
      );
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = window.scrollY + target.getBoundingClientRect().top - stickyBottom - 12;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: reducedMotion ? "auto" : "smooth"
    });
  });
}

function handleCategorySelectionClick(e, scrollToList = false) {
  const button = e.target.closest("[data-categoria]");
  if (!button) return;
  state.filters.categoria = state.filters.categoria === button.dataset.categoria ? "" : button.dataset.categoria;
  renderAll(true);
  if (!desktopMedia.matches) setSidebarOpen(false);
  if (scrollToList) scrollToChallengeList();
}

function handleChallengeCompletionChange(e) {
  if (!e.target.classList.contains("card-check")) return;
  const id = e.target.closest(".card")?.dataset.id;
  if (!id) return;
  const checked = e.target.checked;
  updateEntry(id, {
    estado: checked,
    fecha_completado: checked ? getLocalDateKey() : ""
  });
  renderProgress();
  renderGrid();
}

function renderAll(resetPage = false) {
  if (resetPage) state.visibleLimit = PAGE_SIZE;
  syncQuickFilterButtons();
  renderActiveFilterChips();
  renderProgress();
  renderGrid();
  if (els.shareModal?.open) renderShareCard();
}

function setCollectionMode(mode) {
  const nextMode = mode === "base" ? "base" : "all";
  if (state.collectionMode === nextMode) return;
  state.collectionMode = nextMode;
  if (nextMode === "base" && normalizeText(state.filters.origen) === "dlc") {
    state.filters.origen = "";
  }
  try {
    localStorage.setItem(COLLECTION_STORAGE_KEY, nextMode);
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
  }

  runSuggestion = null;
  renderAll(true);
  if (els.planModal?.open) {
    const hadSuggestion = Boolean(els.planSuggestion && !els.planSuggestion.hidden);
    populateRunSelectors();
    renderRunGroups();
    if (hadSuggestion) {
      runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
        includeMilestones: Boolean(els.planIncludeMilestones?.checked)
      });
      renderPlanSuggestion(runSuggestion);
    }
  }
}

function resetFilters() {
  clearTimeout(searchTimer);
  searchTimer = null;
  state.filters = {
    search: "",
    categoria: "",
    era: "",
    origen: "",
    estado: "",
    soloMeta: false,
    soloNotas: false,
    actividad: ""
  };
  if (els.search) els.search.value = "";
  renderAll(true);
}

/* --- RUN PLANNER --- */
function loadSavedPlanConfig() {
  try {
    return JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

function savePlanConfig(cfg, source = applyingCloudState ? "cloud" : "local") {
  try {
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(cfg));
    notifySyncChange("civ7:local-plan-change", source);
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
  }
}

function getCivEraMap() {
  const civsByEra = {
    antiguedad: new Map(),
    exploracion: new Map(),
    moderna: new Map(),
    all: new Map()
  };

  for (const ch of getActiveChallenges()) {
    const cat = normalizeText(ch.CATEGORIA);
    const sub = String(ch.SUBCATEGORIA || "").trim();
    if (!sub) continue;
    if (cat !== "civilizacion" && cat !== "civilization" && cat !== "maravillas" && cat !== "wonders") {
      continue;
    }
    const label = getSubcategoryDisplayName(ch) || sub;
    const eraKey = normalizeEraKey(ch.ERA);
    civsByEra.all.set(sub, label);
    if (eraKey === "antiguedad" || eraKey === "exploracion" || eraKey === "moderna") {
      civsByEra[eraKey].set(sub, label);
    }
  }
  return civsByEra;
}

function populateRunSelectors() {
  if (!els.planLeader) return;
  const tr = t();
  const locale = state.lang === "en" ? "en" : "es";
  const saved = loadSavedPlanConfig() || {};

  const leadersMap = new Map();
  for (const ch of getActiveChallenges()) {
    const cat = normalizeText(ch.CATEGORIA);
    const subLabel = getSubcategoryDisplayName(ch) || String(ch.SUBCATEGORIA || "").trim();
    const leaderRaw = getLeaderName(ch);
    if (leaderRaw && !leadersMap.has(leaderRaw)) {
      const leaderLabel =
        cat === "lideres" || cat === "lider" || cat === "leaders" || cat === "leader"
          ? subLabel
          : getCategoryDisplayName(leaderRaw, ch);
      leadersMap.set(leaderRaw, leaderLabel || leaderRaw);
    }
  }

  const prevLeader = els.planLeader.value || saved.leader || "";
  const sortedLeaders = [...leadersMap.entries()].sort((a, b) => a[1].localeCompare(b[1], locale));
  els.planLeader.innerHTML = `<option value="">${escapeHtml(tr.planAnyLeader)}</option>` +
    sortedLeaders.map(([val, label]) => `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`).join("");
  if (leadersMap.has(prevLeader)) els.planLeader.value = prevLeader;

  const civsByEra = getCivEraMap();
  const fillCivSelect = (selectEl, eraBucket, savedVal) => {
    if (!selectEl) return;
    const sourceMap = eraBucket.size ? eraBucket : civsByEra.all;
    const current = selectEl.value || savedVal || "";
    const sorted = [...sourceMap.entries()].sort((a, b) => a[1].localeCompare(b[1], locale));
    selectEl.innerHTML = `<option value="">${escapeHtml(tr.planAnyCiv)}</option>` +
      sorted.map(([val, label]) => `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`).join("");
    if (sourceMap.has(current)) selectEl.value = current;
  };

  fillCivSelect(els.planCivAnt, civsByEra.antiguedad, saved.civAnt || saved.civ || "");
  fillCivSelect(els.planCivExp, civsByEra.exploracion, saved.civExp || "");
  fillCivSelect(els.planCivMod, civsByEra.moderna, saved.civMod || "");

  if (els.planEra && typeof saved.era === "string") {
    els.planEra.value = saved.era;
  }
  if (els.planOnlyMeta) {
    els.planOnlyMeta.checked = Boolean(saved.onlyMeta);
  }
  if (els.planIncludeMilestones) {
    els.planIncludeMilestones.checked = Boolean(saved.includeMilestones);
  }
}

function isEraOrLater(challengeEra, selectedEra) {
  const selKey = normalizeEraKey(selectedEra);
  if (selKey === "todas") return true;

  const chKey = normalizeEraKey(challengeEra);
  if (chKey === "todas") return true;

  const selIdx = ERA_ORDER.indexOf(selKey);
  const chIdx = ERA_ORDER.indexOf(chKey);
  if (selIdx === -1 || chIdx === -1) return chKey === selKey;

  return chIdx >= selIdx;
}

function isCompetitiveChallenge(challenge) {
  const text = normalizeText([
    challenge?.DESCRIPCION,
    challenge?.DESCRIPCION_EN,
    challenge?.REQUISITO,
    challenge?.REQUISITO_EN
  ].join(" "));
  return /\b(?:primero\s+en|first\s+to)\b/.test(text);
}

function getPlanCriticalTypes(challenge, selectedEra) {
  const types = [];
  const planEra = normalizeEraKey(selectedEra);
  const challengeEra = normalizeEraKey(challenge?.ERA);
  if (
    planEra !== "todas" &&
    challengeEra !== "todas" &&
    challengeEra === planEra
  ) types.push("era");
  if (isCompetitiveChallenge(challenge)) types.push("competitive");
  return types;
}

function sumPendingXP(challenges) {
  return challenges.reduce((total, challenge) => {
    if (challenge.ESTADO || typeof challenge.XP !== "number" || !Number.isFinite(challenge.XP) || challenge.XP <= 0) {
      return total;
    }
    return total + challenge.XP;
  }, 0);
}

function compareSuggestionCandidates(a, b) {
  return b.pendingCount - a.pendingCount ||
    b.xp - a.xp ||
    normalizeText(a.name).localeCompare(normalizeText(b.name), "en") ||
    String(a.id).localeCompare(String(b.id), "en", { numeric: true, sensitivity: "base" });
}

function suggestOptimalRun(challenges, leaderCategoryKeys = [], { includeMilestones = false } = {}) {
  const leaderCategories = new Set([...leaderCategoryKeys].map(normalizeText));
  const leaderAliases = new Set(["lider", "lideres", "leader", "leaders"]);
  const leaderGroups = new Map();
  const civilizationPairs = new Map();
  const eraNames = {
    antiguedad: "ANTIGÜEDAD",
    exploracion: "EXPLORACIÓN",
    moderna: "MODERNA"
  };

  for (const challenge of challenges) {
    const category = normalizeText(challenge.CATEGORIA);
    let leader = "";
    if (leaderAliases.has(category)) {
      leader = String(challenge.SUBCATEGORIA || "").trim();
    } else if (leaderCategories.has(category)) {
      leader = String(challenge.CATEGORIA || "").trim();
    }
    if (leader) {
      let candidate = leaderGroups.get(normalizeText(leader));
      if (!candidate) {
        candidate = { name: leader, ids: [], pending: [] };
        leaderGroups.set(normalizeText(leader), candidate);
      }
      candidate.ids.push(String(challenge.ID || ""));
      if (!challenge.ESTADO && isEraOrLater(challenge.ERA, "ANTIGÜEDAD")) {
        candidate.pending.push(challenge);
      }
    }

    const era = normalizeEraKey(challenge.ERA);
    if (!eraNames[era]) continue;
    const isCivilization = category === "civilizacion" || category === "civilization";
    const isWonder = category === "maravillas" || category === "wonders";
    if (
      (!isCivilization || !String(challenge.ID || "").startsWith("CIV-")) &&
      (!isWonder || !String(challenge.ID || "").startsWith("MAR-"))
    ) continue;

    const subcategory = String(challenge.SUBCATEGORIA || "").trim();
    const subcategoryKey = normalizeText(subcategory);
    if (!subcategoryKey) continue;
    const pairKey = `${era}|${subcategoryKey}`;
    let pair = civilizationPairs.get(pairKey);
    if (!pair) {
      pair = {
        era,
        subcategory,
        labelEs: String(challenge.SUBCATEGORIA_ES || challenge.SUBCATEGORY_ES || "").trim(),
        labelEn: String(challenge.SUBCATEGORIA_EN || challenge.SUBCATEGORY_EN || "").trim(),
        civilizations: [],
        wonders: []
      };
      civilizationPairs.set(pairKey, pair);
    }
    if (isCivilization) pair.civilizations.push(challenge);
    if (isWonder) pair.wonders.push(challenge);
  }

  const leaders = [...leaderGroups.values()]
    .map(candidate => ({
      name: candidate.name,
      id: candidate.ids.sort()[0] || candidate.name,
      pendingCount: candidate.pending.length,
      xp: sumPendingXP(candidate.pending)
    }))
    .sort(compareSuggestionCandidates);
  if (!leaders.length) return null;

  const civilizations = {};
  for (const era of Object.keys(eraNames)) {
    const candidates = [...civilizationPairs.values()]
      .filter(pair => pair.era === era && pair.civilizations.length && pair.wonders.length)
      .map(pair => {
        const pending = [...pair.civilizations, ...pair.wonders].filter(challenge => !challenge.ESTADO);
        const civ = pair.civilizations.slice().sort((a, b) =>
          String(a.ID).localeCompare(String(b.ID), "en", { numeric: true })
        )[0];
        const wonder = pair.wonders.slice().sort((a, b) =>
          String(a.ID).localeCompare(String(b.ID), "en", { numeric: true })
        )[0];
        return {
          era,
          name: pair.subcategory,
          subcategory: pair.subcategory,
          labelEs: pair.labelEs || pair.subcategory,
          labelEn: pair.labelEn || pair.subcategory,
          id: [civ.ID, wonder.ID].sort().join("|"),
          pendingCount: pending.length,
          xp: sumPendingXP(pending)
        };
      })
      .sort(compareSuggestionCandidates);
    if (!candidates.length) return null;
    civilizations[era] = candidates[0];
  }

  const pendingCount = leaders[0].pendingCount +
    Object.values(civilizations).reduce((total, candidate) => total + candidate.pendingCount, 0);
  const sharedChallenges = challenges.filter(challenge => {
    const category = normalizeText(challenge.CATEGORIA);
    const isTutorialOrFeat =
      category === "tutoriales" || category === "tutorials" ||
      category === "hazanas" || category === "feats";
    const isMilestone = category === "hitos" || category === "milestones";
    return !challenge.ESTADO &&
      (isTutorialOrFeat || (includeMilestones && isMilestone)) &&
      isEraOrLater(challenge.ERA, "ANTIGÜEDAD");
  });
  const sharedCount = sharedChallenges.length;
  if (pendingCount + sharedCount === 0) return null;

  return {
    leader: leaders[0].name,
    leaderId: leaders[0].id,
    civilizations,
    pendingCount: pendingCount + sharedCount,
    xp: leaders[0].xp +
      Object.values(civilizations).reduce((total, candidate) => total + candidate.xp, 0) +
      sumPendingXP(sharedChallenges)
  };
}

function buildRunGroups({
  leader = "",
  era = "",
  civAnt = "",
  civExp = "",
  civMod = "",
  onlyMeta = false,
  includeMilestones = false,
  onlyCritical = false
} = {}) {
  const tr = t();
  const leaderKey = normalizeText(leader);
  const selectedCivKeys = [civAnt, civExp, civMod].map(normalizeText).filter(Boolean);
  const selectedCivSet = new Set(selectedCivKeys);
  const eraKey = normalizeEraKey(era);

  const pending = getActiveChallenges().filter(ch => {
    if (ch.ESTADO) return false;
    if (onlyMeta && !ch.ES_META) return false;
    if (onlyCritical && !getPlanCriticalTypes(ch, era).length) return false;
    return true;
  });

  const leaderChallenges = pending.filter(ch =>
    leaderKey && normalizeText(getLeaderName(ch)) === leaderKey && isEraOrLater(ch.ERA, era)
  );

  const civChallenges = pending.filter(ch => {
    if (!selectedCivSet.size) return false;
    const cat = normalizeText(ch.CATEGORIA);
    return (cat === "civilizacion" || cat === "civilization") && selectedCivSet.has(normalizeText(ch.SUBCATEGORIA));
  });

  const wonderChallenges = pending.filter(ch => {
    if (!selectedCivSet.size) return false;
    const cat = normalizeText(ch.CATEGORIA);
    if (cat !== "maravillas" && cat !== "wonders") return false;
    return selectedCivSet.has(normalizeText(ch.SUBCATEGORIA)) || selectedCivSet.has(normalizeText(extractReqPrefix(ch)));
  });

  const tutsFeatsChallenges = pending.filter(ch => {
    const cat = normalizeText(ch.CATEGORIA);
    const isTutOrFeat =
      cat === "tutoriales" || cat === "tutorials" ||
      cat === "hazanas" || cat === "feats";
    return isTutOrFeat && isEraOrLater(ch.ERA, era);
  });

  const milestoneChallenges = includeMilestones
    ? pending.filter(ch => {
        const cat = normalizeText(ch.CATEGORIA);
        return (cat === "hitos" || cat === "milestones") && isEraOrLater(ch.ERA, era);
      })
    : [];

  const selIdx = ERA_ORDER.indexOf(eraKey);
  const sortRunItems = (a, b) => {
    const metaDiff = Number(b.ES_META) - Number(a.ES_META);
    if (metaDiff !== 0) return metaDiff;

    const eraDist = ch => {
      const idx = ERA_ORDER.indexOf(normalizeEraKey(ch.ERA));
      if (selIdx === -1 || idx === -1) return 1;
      return Math.max(0, idx - selIdx) * 2;
    };
    const distDiff = eraDist(a) - eraDist(b);
    if (distDiff !== 0) return distDiff;

    return compareIds(a, b);
  };

  const groups = [
    {
      key: "leader",
      title: tr.planGroups.leader,
      items: leaderChallenges.sort(sortRunItems),
      emptyHint: !leaderKey ? tr.planSelectLeaderHint : tr.noMatches
    },
    {
      key: "civ",
      title: tr.planGroups.civ,
      items: civChallenges.sort(sortRunItems),
      emptyHint: !selectedCivSet.size ? tr.planSelectCivHint : tr.noMatches
    },
    {
      key: "wonders",
      title: tr.planGroups.wonders,
      items: wonderChallenges.sort(sortRunItems),
      emptyHint: !selectedCivSet.size ? tr.planSelectCivWondersHint : tr.noMatches
    },
    {
      key: "tutsFeats",
      title: tr.planGroups.tutsFeats,
      items: tutsFeatsChallenges.sort(sortRunItems),
      emptyHint: tr.noMatches
    }
  ];

  if (includeMilestones) {
    groups.push({
      key: "milestones",
      title: tr.planGroups.milestones,
      items: milestoneChallenges.sort(sortRunItems),
      emptyHint: tr.noMatches
    });
  }

  return groups;
}

function getPlanItemIcon(ch) {
  const ownIcon = normalizeAssetPath(ch.ICONO);
  if (ownIcon) return ownIcon;
  const catKey = normalizeText(ch.CATEGORIA);
  if (allowsSubcategory(ch.CATEGORIA) || catKey === "civilizacion" || catKey === "maravillas") {
    const civIcon = resolveCivIcon(ch);
    if (civIcon) return civIcon;
  }
  const catIcon = state.iconByName.get(catKey);
  if (catIcon) return catIcon;
  const eraIcon = typeof ERA_ICONS !== "undefined" ? ERA_ICONS[normalizeEraKey(ch.ERA)] : "";
  return eraIcon || "";
}

function syncPlanCivVisibility() {
  const eraKey = normalizeEraKey(els.planEra?.value || "");
  const showAnt = eraKey === "todas" || eraKey === "antiguedad";
  const showExp = eraKey === "todas" || eraKey === "antiguedad" || eraKey === "exploracion";

  const antWrap = els.planCivAnt?.closest(".plan-field");
  const expWrap = els.planCivExp?.closest(".plan-field");
  const modWrap = els.planCivMod?.closest(".plan-field");

  if (antWrap) {
    antWrap.classList.toggle("is-hidden", !showAnt);
    antWrap.style.display = showAnt ? "" : "none";
  }
  if (expWrap) {
    expWrap.classList.toggle("is-hidden", !showExp);
    expWrap.style.display = showExp ? "" : "none";
  }
  if (modWrap) {
    modWrap.classList.remove("is-hidden");
    modWrap.style.display = "";
  }
}

function renderRunGroups() {
  if (!els.planList) return;
  syncPlanCivVisibility();
  const eraKey = normalizeEraKey(els.planEra?.value || "");
  const showAnt = eraKey === "todas" || eraKey === "antiguedad";
  const showExp = eraKey === "todas" || eraKey === "antiguedad" || eraKey === "exploracion";

  const cfg = {
    leader: els.planLeader?.value || "",
    era: els.planEra?.value || "",
    civAnt: showAnt ? (els.planCivAnt?.value || "") : "",
    civExp: showExp ? (els.planCivExp?.value || "") : "",
    civMod: els.planCivMod?.value || "",
    onlyMeta: Boolean(els.planOnlyMeta?.checked),
    includeMilestones: Boolean(els.planIncludeMilestones?.checked)
  };
  savePlanConfig(cfg);

  const groups = buildRunGroups({
    ...cfg,
    onlyCritical: Boolean(els.planOnlyCritical?.checked)
  });
  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  if (els.planTotalCount) {
    els.planTotalCount.textContent = t().planTotalLabel(totalCount);
    els.planTotalCount.hidden = false;
  }

  els.planList.innerHTML = groups.map(g => {
    const rows = g.items.length
      ? g.items.map(ch => {
          const req = getChallengeTitle(ch);
          const desc = typeof getChallengeDescription === "function" ? getChallengeDescription(ch) : "";
          const showDesc = Boolean(desc) && normalizeText(desc) !== normalizeText(req);
          const star = ch.ES_META ? " ★" : "";
          const icon = getPlanItemIcon(ch);
          const eraIcon = typeof ERA_ICONS !== "undefined" ? ERA_ICONS[normalizeEraKey(ch.ERA)] : "";
          const iconHtml = icon
            ? `<img class="plan-item-icon" src="${escapeHtml(icon)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
            : "";
          const eraBadge = ch.ERA
            ? `<span class="badge badge-era plan-era-badge">${eraIcon ? `<img class="badge-icon" src="${escapeHtml(eraIcon)}" alt="" loading="lazy" onerror="this.style.display='none'" />` : ""}${escapeHtml(getEraDisplayName(ch.ERA))}</span>`
            : "";
          const criticalBadges = getPlanCriticalTypes(ch, cfg.era)
            .map(type => `<span class="plan-critical-badge plan-critical-badge--${type}">${escapeHtml(type === "era" ? t().planEraSensitive : t().planCompetitive)}</span>`)
            .join("");

          return `
            <li class="plan-item">
              <label class="plan-item-check">
                <input type="checkbox" data-plan-id="${escapeHtml(ch.ID)}" aria-label="${escapeHtml(t().toggleLabel(ch.ID))}" />
              </label>
              ${iconHtml}
              <div class="plan-item-body">
                <div class="plan-item-head">
                  <strong>${escapeHtml(ch.ID)}${star}</strong>
                  ${eraBadge}
                  ${criticalBadges}
                </div>
                <span class="plan-item-title">${escapeHtml(req)}</span>
                ${showDesc ? `<p class="plan-item-desc">${escapeHtml(desc)}</p>` : ""}
              </div>
            </li>
          `;
        }).join("")
      : `<li class="plan-item plan-empty"><span>${escapeHtml(g.emptyHint)}</span></li>`;

    return `
      <li class="plan-group">
        <h3>${escapeHtml(g.title)} (${g.items.length})</h3>
        <ul class="plan-list">${rows}</ul>
      </li>
    `;
  }).join("");
}

function getLeaderCategoryKeys() {
  return [...state.tipoByCategory.entries()]
    .filter(([, type]) => type === "LIDER")
    .map(([category]) => category);
}

function renderPlanSuggestion(suggestion, unavailable = false) {
  if (!els.planSuggestion) return;
  const tr = t();
  els.planSuggestion.hidden = false;
  if (!suggestion) {
    if (els.planSuggestionSummary) {
      els.planSuggestionSummary.textContent = unavailable ? tr.planSuggestionUnavailable : tr.planNoSuggestion;
    }
    if (els.planSuggestionDetails) els.planSuggestionDetails.textContent = "";
    if (els.btnApplySuggestion) els.btnApplySuggestion.hidden = true;
    return;
  }

  const civLabels = ERA_ORDER.map(era => {
    const civ = suggestion.civilizations[era];
    const label = state.lang === "en" ? civ.labelEn : civ.labelEs;
    return `${getEraDisplayName(era)}: ${label}`;
  });
  if (els.planSuggestionSummary) {
    els.planSuggestionSummary.textContent = tr.planSuggestionSummary(suggestion.pendingCount, suggestion.xp);
  }
  if (els.planSuggestionDetails) {
    els.planSuggestionDetails.textContent = tr.planSuggestionDetails(
      getCategoryDisplayName(suggestion.leader),
      civLabels.join(" · ")
    );
  }
  if (els.btnApplySuggestion) els.btnApplySuggestion.hidden = false;
}

function applyOptimalRunSuggestion() {
  runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
    includeMilestones: Boolean(els.planIncludeMilestones?.checked)
  });
  if (!runSuggestion) {
    renderPlanSuggestion(null);
    return;
  }

  populateRunSelectors();
  const values = [
    [els.planLeader, runSuggestion.leader],
    [els.planCivAnt, runSuggestion.civilizations.antiguedad.subcategory],
    [els.planCivExp, runSuggestion.civilizations.exploracion.subcategory],
    [els.planCivMod, runSuggestion.civilizations.moderna.subcategory]
  ];
  if (values.some(([select, value]) => !select || ![...select.options].some(option => option.value === value))) {
    runSuggestion = null;
    renderPlanSuggestion(null, true);
    return;
  }

  els.planEra.value = "ANTIGÜEDAD";
  values.forEach(([select, value]) => { select.value = value; });
  if (els.planOnlyMeta) els.planOnlyMeta.checked = false;
  if (els.planOnlyCritical) els.planOnlyCritical.checked = false;
  renderRunGroups();
  renderPlanSuggestion(runSuggestion);
}

/* --- EVENTS --- */
function bindEvents() {
  for (const section of els.sidebarDetails) {
    const summary = section.querySelector("summary");
    if (!summary) continue;
    const syncExpanded = () => summary.setAttribute("aria-expanded", String(section.open));
    section.addEventListener("toggle", syncExpanded);
    syncExpanded();
  }

  els.filtersForm?.addEventListener("submit", e => e.preventDefault());

  updateOnlineStatus();
  updateInstallButton();
  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    updateInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    updateInstallButton();
  });
  els.btnInstallApp?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    updateInstallButton();
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch (error) {
      console.error("PWA installation prompt failed:", error);
    }
  });

  const onViewportChange = () => syncResponsiveControls();
  if (desktopMedia.addEventListener) {
    desktopMedia.addEventListener("change", onViewportChange);
  } else {
    desktopMedia.addListener(onViewportChange);
  }

  els.sidebarToggle?.addEventListener("click", () => {
    setSidebarOpen(!els.sidebar?.classList.contains("is-open"));
  });
  els.sidebarClose?.addEventListener("click", () => setSidebarOpen(false));
  els.sidebarBackdrop?.addEventListener("click", () => setSidebarOpen(false));
  els.actionsToggle?.addEventListener("click", () => {
    setActionsOpen(els.actionsPanel?.hidden);
  });
  els.filtersToggle?.addEventListener("click", () => {
    const expanded = els.filtersToggle.getAttribute("aria-expanded") !== "true";
    if (els.filterControls) els.filterControls.hidden = !expanded;
    els.filtersToggle.setAttribute("aria-expanded", String(expanded));
  });
  document.addEventListener("pointerdown", e => {
    if (
      els.actionsPanel &&
      !els.actionsPanel.hidden &&
      !els.actionsPanel.contains(e.target) &&
      !els.actionsToggle?.contains(e.target)
    ) {
      setActionsOpen(false);
    }
  });

  els.search?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.filters.search = els.search.value;
      renderAll(true);
    }, 120);
  });

  els.collectionMode?.addEventListener("change", () => {
    setCollectionMode(els.collectionMode.value);
  });

  els.btnOpenStatistics?.addEventListener("click", () => {
    renderStatistics();
    els.statisticsModal?.showModal?.();
  });

  els.btnCloseStatistics?.addEventListener("click", () => els.statisticsModal?.close?.());
  els.statisticsModal?.addEventListener("click", e => {
    if (e.target === els.statisticsModal) els.statisticsModal.close();
  });

  els.btnShareProgress?.addEventListener("click", () => {
    renderShareCard();
    els.shareModal?.showModal?.();
  });
  els.btnCloseShareCard?.addEventListener("click", () => els.shareModal?.close?.());
  els.shareModal?.addEventListener("click", e => {
    if (e.target === els.shareModal) els.shareModal.close();
  });
  els.btnDownloadShare?.addEventListener("click", downloadShareCard);
  els.btnCopyShare?.addEventListener("click", copyShareCardImage);

  els.btnOpenChangelog?.addEventListener("click", () => {
    renderChangelog();
    els.changelogModal?.showModal?.();
  });
  els.btnCloseChangelog?.addEventListener("click", () => els.changelogModal?.close?.());
  els.changelogModal?.addEventListener("click", e => {
    if (e.target === els.changelogModal) els.changelogModal.close();
  });
  els.changelogModal?.addEventListener("close", recordCurrentChangelogVersion);

  els.sortSelect?.addEventListener("change", () => {
    state.sortBy = els.sortSelect.value;
    try {
      localStorage.setItem(SORT_STORAGE_KEY, state.sortBy);
    } catch {
      setSyncStatus("saveError", true);
      showStorageNotice("storageWriteError");
    }
    renderAll(true);
  });

  els.btnFilterMeta?.addEventListener("click", () => {
    state.filters.soloMeta = !state.filters.soloMeta;
    renderAll(true);
  });

  els.btnFilterNotes?.addEventListener("click", () => {
    state.filters.soloNotas = !state.filters.soloNotas;
    renderAll(true);
  });

  els.activityFilter?.addEventListener("change", () => {
    state.filters.actividad = getEffectiveCompletionActivity(
      state.filters.estado,
      els.activityFilter.value
    );
    renderAll(true);
  });

  els.btnReset?.addEventListener("click", resetFilters);

  els.btnLoadMore?.addEventListener("click", () => {
    state.visibleLimit += PAGE_SIZE;
    renderGrid();
  });

  els.btnShowAll?.addEventListener("click", () => {
    state.visibleLimit = getActiveChallenges().length;
    renderGrid();
  });

  document.querySelectorAll(".era-btn[data-era]").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.era;
      state.filters.era = normalizeEraKey(state.filters.era) === normalizeEraKey(next) ? "" : next;
      renderAll(true);
    });
  });

  document.querySelectorAll(".origin-btn[data-origin]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.filters.origen = btn.dataset.origin;
      renderAll(true);
    });
  });

  document.querySelectorAll(".status-btn[data-status]").forEach(btn => {
    btn.addEventListener("click", () => {
      setStatusFilter(btn.dataset.status);
      renderAll(true);
    });
  });

  document.querySelectorAll(".lang-btn[data-lang]").forEach(btn => {
    btn.addEventListener("click", () => {
      const nextLang = btn.dataset.lang === "en" ? "en" : "es";
      if (nextLang === state.lang) return;
      state.lang = nextLang;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, state.lang);
      } catch {
        setSyncStatus("saveError", true);
        showStorageNotice("storageWriteError");
      }
      applyStaticTranslations();
      renderAll(false);
      setActionsOpen(false);
      if (els.planModal?.open) {
        populateRunSelectors();
        renderRunGroups();
        if (els.planSuggestion && !els.planSuggestion.hidden) {
          renderPlanSuggestion(runSuggestion);
        }
      }
    });
  });

  els.eraList?.addEventListener("click", e => {
    const b = e.target.closest("[data-era]");
    if (!b) return;
    const next = b.dataset.era;
    state.filters.era = normalizeEraKey(state.filters.era) === normalizeEraKey(next) ? "" : next;
    renderAll(true);
    if (!desktopMedia.matches) setSidebarOpen(false);
  });

  els.foundationList?.addEventListener("click", handleCategorySelectionClick);
  els.leaderList?.addEventListener("click", e => handleCategorySelectionClick(e, true));

  els.activeFilters?.addEventListener("click", e => {
    const chip = e.target.closest("[data-clear]");
    if (!chip) return;
    const key = chip.dataset.clear;
    if (key === "soloMeta" || key === "soloNotas") state.filters[key] = false;
    else if (key === "search") {
      state.filters.search = "";
      if (els.search) els.search.value = "";
    } else if (key in state.filters) {
      state.filters[key] = "";
    }
    renderAll(true);
  });

  els.grid?.addEventListener("click", e => {
    const detailsButton = e.target.closest(".details-toggle");
    if (detailsButton) {
      e.preventDefault();
      e.stopPropagation();
      const details = detailsButton.closest(".card")?.querySelector(".card-details");
      if (!details) return;
      const expanded = detailsButton.getAttribute("aria-expanded") !== "true";
      details.hidden = !expanded;
      detailsButton.setAttribute("aria-expanded", String(expanded));
      const label = expanded ? t().detailsHide : t().detailsShow;
      detailsButton.setAttribute("aria-label", label);
      detailsButton.title = label;
      return;
    }

    const notesButton = e.target.closest(".notes-toggle");
    if (notesButton) {
      const editor = notesButton.closest(".notes-editor");
      const textarea = editor?.querySelector(".card-notes");
      if (!editor || !textarea) return;
      const expanded = editor.classList.toggle("is-collapsed") === false;
      notesButton.setAttribute("aria-expanded", String(expanded));
      notesButton.textContent = expanded ? t().notesEdit : t().notesAdd;
      if (expanded) textarea.focus();
      return;
    }

    const btn = e.target.closest(".btn-meta");
    if (!btn) return;
    const id = btn.closest(".card")?.dataset.id;
    if (!id) return;
    const cur = state.progressMap.get(id) || {};
    if (!updateEntry(id, { es_meta: !cur.es_meta })) {
      renderGrid();
      return;
    }
    renderGrid();
  });

  els.grid?.addEventListener("change", handleChallengeCompletionChange);

  els.grid?.addEventListener("input", e => {
    if (!e.target.classList.contains("card-notes")) return;
    const id = e.target.closest(".card")?.dataset.id;
    if (!id) return;
    if (state.storageLocked) {
      e.target.value = state.progressMap.get(id)?.notas || "";
      showStorageNotice("progressChangesBlocked");
      return;
    }
    const notas = e.target.value;
    clearTimeout(notesTimers.get(id));
    notesTimers.set(id, setTimeout(() => {
      notesTimers.delete(id);
      updateEntry(id, { notas });
    }, 350));
  });

  els.grid?.addEventListener("focusout", e => {
    if (!e.target.classList.contains("card-notes")) return;
    const id = e.target.closest(".card")?.dataset.id;
    if (!id || !notesTimers.has(id)) return;
    clearTimeout(notesTimers.get(id));
    notesTimers.delete(id);
    updateEntry(id, { notas: e.target.value });
  });

  els.btnExport?.addEventListener("click", () => {
    exportCurrentProgress();
  });

  els.btnRestoreBackup?.addEventListener("click", restoreProgressBackup);
  els.btnExportQuarantined?.addEventListener("click", exportQuarantinedProgress);
  els.btnExportCurrent?.addEventListener("click", exportCurrentProgress);
  els.btnDiscardCorrupt?.addEventListener("click", discardCorruptProgress);
  els.btnDismissNotice?.addEventListener("click", () => {
    if (state.storageLocked) return;
    state.storageNoticeKey = "";
    state.storageNoticeArgs = [];
    state.storageNoticeDismissed = true;
    renderStorageNotice();
  });

  els.inputImport?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importProgressFile(file);
    } finally {
      e.target.value = "";
    }
  });

  /* --- KEYBOARD SHORTCUTS --- */
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      const openDialog = document.querySelector("dialog[open]");
      if (openDialog) {
        e.preventDefault();
        openDialog.close();
        return;
      }

      if (els.sidebar?.classList.contains("is-open")) {
        e.preventDefault();
        setSidebarOpen(false);
        return;
      }
      if (!desktopMedia.matches && els.actionsPanel && !els.actionsPanel.hidden) {
        e.preventDefault();
        setActionsOpen(false, true);
        return;
      }
    }

    if (document.querySelector("dialog[open]")) return;

    if (e.key === "Tab" && els.sidebar?.classList.contains("is-open")) {
      const focusable = [...els.sidebar.querySelectorAll(
        'button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )].filter(el => el.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }

    const target = e.target;
    const isTyping = Boolean(
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    );

    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping) {
      e.preventDefault();
      els.search?.focus();
      els.search?.select();
      return;
    }

    if (e.key === "Escape") {
      const searchFocused = document.activeElement === els.search;
      if (els.search && (searchFocused || (els.search.value && !isTyping))) {
        clearTimeout(searchTimer);
        searchTimer = null;
        if (els.search.value) {
          els.search.value = "";
          state.filters.search = "";
          renderAll(true);
        }
        if (searchFocused) els.search.blur();
        return;
      }

      if (!isTyping && hasActiveFilters()) resetFilters();
    }
  });

  /* --- RUN PLANNER EVENTS --- */
  els.btnGamePlan?.addEventListener("click", () => {
    populateRunSelectors();
    renderRunGroups();
    els.planModal?.showModal?.();
  });

  els.btnClosePlan?.addEventListener("click", () => els.planModal?.close?.());

  els.planModal?.addEventListener("click", e => {
    if (e.target === els.planModal) els.planModal.close();
  });
  [els.planLeader, els.planEra, els.planCivAnt, els.planCivExp, els.planCivMod, els.planOnlyMeta, els.planIncludeMilestones, els.planOnlyCritical]
    .filter(Boolean)
    .forEach(el => el.addEventListener("change", renderRunGroups));

  els.btnSuggestRun?.addEventListener("click", () => {
    runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
      includeMilestones: Boolean(els.planIncludeMilestones?.checked)
    });
    renderPlanSuggestion(runSuggestion);
  });

  els.btnApplySuggestion?.addEventListener("click", applyOptimalRunSuggestion);

  els.btnCopyPlan?.addEventListener("click", async () => {
    const lines = [];
    els.planList?.querySelectorAll(".plan-group").forEach(group => {
      const title = group.querySelector("h3")?.textContent?.trim();
      const items = [...group.querySelectorAll(".plan-item:not(.plan-empty)")];
      if (!items.length) return;
      if (title) lines.push(`## ${title}`);
      items.forEach(li => {
        const chk = li.querySelector("input[type='checkbox']")?.checked ? "[x]" : "[ ]";
        const id = li.querySelector("strong")?.textContent?.trim() || "";
        const req = li.querySelector(".plan-item-title")?.textContent?.trim() || "";
        const desc = li.querySelector(".plan-item-desc")?.textContent?.trim() || "";
        lines.push(desc ? `- ${chk} ${id}: ${req} — ${desc}` : `- ${chk} ${id}: ${req}`);
      });
      lines.push("");
    });

    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      clearTimeout(copyFeedbackTimer);
      els.btnCopyPlan.textContent = t().planCopied;
      copyFeedbackTimer = setTimeout(() => {
        if (els.btnCopyPlan) els.btnCopyPlan.textContent = t().planCopy;
      }, 1500);
    } catch {
      setSyncStatus("saveError", true);
      showStorageNotice("clipboardError");
    }
  });

  els.planList?.addEventListener("change", e => {
    const chk = e.target.closest("input[type='checkbox'][data-plan-id]");
    if (!chk) return;
    const id = chk.dataset.planId;
    const checked = chk.checked;
    if (!updateEntry(id, {
      estado: checked,
      fecha_completado: checked ? getLocalDateKey() : ""
    })) {
      chk.checked = !checked;
      chk.closest(".plan-item")?.classList.toggle("is-done", !checked);
      return;
    }
    chk.closest(".plan-item")?.classList.toggle("is-done", checked);
    renderProgress();
    renderGrid();
  });
}

function isValidSyncPlanner(value) {
  if (value === null) return true;
  if (!isRecord(value)) return false;
  const keys = ["leader", "era", "civAnt", "civExp", "civMod", "onlyMeta", "includeMilestones"];
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(value, key))) {
    return false;
  }
  if (["leader", "civAnt", "civExp", "civMod"].some(key =>
    typeof value[key] !== "string" || value[key].length > 100
  )) return false;
  return ["", "ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA"].includes(value.era) &&
    typeof value.onlyMeta === "boolean" &&
    typeof value.includeMilestones === "boolean";
}

function getSyncLocalSnapshot() {
  flushPendingNotes();
  return {
    progress: getProgressSnapshot(),
    planner: loadSavedPlanConfig()
  };
}

function applyCloudSnapshot(snapshot) {
  if (state.storageLocked || state.corruptProgressRaw !== null) {
    return { ok: false, error: "storage-locked" };
  }
  if (!isRecord(snapshot) || !isValidProgressObject(snapshot.progress) || !isValidSyncPlanner(snapshot.planner)) {
    return { ok: false, error: "invalid-snapshot" };
  }

  const cleanProgress = {};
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
    if (snapshot.planner === null) {
      localStorage.removeItem(PLAN_STORAGE_KEY);
    } else {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(snapshot.planner));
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
  updateRestoreBackupButton();
  applyingCloudState = true;
  try {
    renderAll(false);
    if (els.planModal?.open) {
      populateRunSelectors();
      renderRunGroups();
    }
  } finally {
    applyingCloudState = false;
  }
  renderStorageNotice();
  notifySyncChange("civ7:local-progress-change", "cloud");
  notifySyncChange("civ7:local-plan-change", "cloud");
  return { ok: true };
}

function clearLocalProgressForSharedDevice() {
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
async function init() {
  if (els.paginationBar) els.paginationBar.hidden = true;

  loadProgress();
  applyStaticTranslations();
  initializeChangelogNotice();
  syncResponsiveControls();
  bindEvents();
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

init();