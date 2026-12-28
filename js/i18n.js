import { normalizeEraKey, normalizeText } from "./utils.js";
import { els, state } from "./state.js";

export const CATEGORY_I18N = {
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


export const I18N = {
  es: {
    pageTitle: "Civ VII · Desafíos",
    brandTitle: "Civ VII · Desafíos",
    brandSubtitle: "Seguimiento de hitos, líderes, eras y estrategias",
    modeBadge: "LOCAL",
    globalProgress: "Progreso global",
    kofiSupport: "Apoyar en Ko-fi",
    installApp: "Instalar app",
    offlineStatus: "Sin conexión (modo local)",
    pwaUpdateAvailable: "Hay una nueva versión disponible.",
    pwaUpdate: "Actualizar",
    pwaUpdateLater: "Más tarde",
    languageLabel: "Idioma / Language",
    filtersBtn: "Filtros",
    filterCountLabel: count => `${count} filtros activos`,
    catalogAria: "Catálogo de desafíos",
    toolbarAria: "Buscador y filtros rápidos",
    exploreCategories: "Explorar categorías",
    foundationCategories: "Categorías de Fundación",
    leaderProgress: "Progreso de líderes",
    planBtn: "Planificador",
    exportBtn: "Exportar",
    importBtn: "Importar",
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
    foundationTitle: "Fundación",
    leadersTitle: "Líderes",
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
    shortcutsHint: "Atajos: / buscar · Esc cerrar o limpiar",
    searchShortcutTitle: "Buscar (atajo /)",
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
    titlePendingDlc: "Título pendiente (DLC)",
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
    loadMore: n => `Cargar ${n} más`,
    resultsCount: (vis, filt, tot) => `Mostrando ${vis} de ${filt} (${tot} totales)`,
    globalText: (done, tot, pct) => `${done} / ${tot} (${pct}%)`,
    planTitle: "Planificador de partida",
    planLeader: "Líder",
    planDifficulty: "Dificultad",
    planAnyDifficulty: "Cualquiera",
    planDeity: "Deidad",
    planVictoryTarget: "Victoria objetivo",
    planAnyVictory: "Cualquiera",
    planVictoryCultural: "Cultural",
    planVictoryMilitary: "Militar",
    planVictoryEconomic: "Económica",
    planVictoryScientific: "Científica",
    planOnlyPending: "Solo pendientes",
    planAnySelection: "Sin filtros de partida",
    planNoCompatible: "No hay retos indirectos compatibles con esta configuración.",
    planSummary: (selection, directCount, directXp, totalCount, totalXp) =>
      `${selection} · Directos pendientes: ${directCount} (${directXp} XP) · Total pendientes: ${totalCount} (${totalXp} XP)`,
    planSpecialBadge: "Misión especial",
    planIndirectBadge: "Compatible · no garantizado",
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
      milestones: "Hitos acumulativos",
      compatible: "Fundación compatible (no garantizado)"
    },
    collectionLabel: "Mi colección",
    collectionAll: "Todo (Base + DLC)",
    collectionBase: "Solo juego base",
    collectionAllPacks: "Todos los packs",
    collectionStateAll: "Todo",
    collectionStateBase: "Solo base",
    collectionStateCount: (count, total) => `${count}/${total} DLC`,
    collectionDialogTitle: "Configurar mi colección",
    collectionDialogDescription: "Los retos y su progreso se conservan aunque ocultes un pack.",
    collectionGroupMain: "Colecciones principales",
    collectionGroupIndividual: "Packs individuales / de edición",
    collectionLeaders: "Líderes",
    collectionCivilizations: "Civilizaciones",
    collectionWonders: "Maravillas",
    collectionChallengeCount: count => `${count} retos`,
    collectionClose: "Cerrar selector de colección",
    statisticsBtn: "Estadísticas",
    statisticsTitle: "Estadísticas",
    statsClose: "Cerrar estadísticas",
    changelogBtn: "Novedades",
    changelogBtnAria: "Abrir novedades",
    changelogUnseenAria: "Abrir novedades sin leer",
    changelogTitle: "Novedades",
    changelogClose: "Cerrar novedades",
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
    statsEraTitle: "Progreso por era",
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
    chipSearch: "Búsqueda",
    chipActivity: "Completados recientes",
    removeFilterLabel: label => `Quitar filtro ${label}`
  },
  en: {
    pageTitle: "Civ VII · Challenges",
    brandTitle: "Civ VII · Challenges",
    brandSubtitle: "Track milestones, leaders, ages, and strategies",
    modeBadge: "LOCAL",
    globalProgress: "Global progress",
    kofiSupport: "Support on Ko-fi",
    installApp: "Install app",
    offlineStatus: "Offline (local mode)",
    pwaUpdateAvailable: "A new version is available.",
    pwaUpdate: "Update",
    pwaUpdateLater: "Later",
    languageLabel: "Language",
    filtersBtn: "Filters",
    filterCountLabel: count => `${count} active filters`,
    catalogAria: "Challenges catalog",
    toolbarAria: "Search and quick filters",
    exploreCategories: "Browse categories",
    foundationCategories: "Foundation categories",
    leaderProgress: "Leader progress",
    planBtn: "Planner",
    exportBtn: "Export",
    importBtn: "Import",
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
    foundationTitle: "Foundation",
    leadersTitle: "Leaders",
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
    shortcutsHint: "Shortcuts: / search · Esc close or clear",
    searchShortcutTitle: "Search (shortcut /)",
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
    titlePendingDlc: "Title pending (DLC)",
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
    loadMore: n => `Load ${n} more`,
    resultsCount: (vis, filt, tot) => `Showing ${vis} of ${filt} (${tot} total)`,
    globalText: (done, tot, pct) => `${done} / ${tot} (${pct}%)`,
    planTitle: "Run Planner",
    planLeader: "Leader",
    planDifficulty: "Difficulty",
    planAnyDifficulty: "Any",
    planDeity: "Deity",
    planVictoryTarget: "Target victory",
    planAnyVictory: "Any",
    planVictoryCultural: "Cultural",
    planVictoryMilitary: "Military",
    planVictoryEconomic: "Economic",
    planVictoryScientific: "Scientific",
    planOnlyPending: "Pending only",
    planAnySelection: "No game filters selected",
    planNoCompatible: "No compatible indirect challenges for this setup.",
    planSummary: (selection, directCount, directXp, totalCount, totalXp) =>
      `${selection} · Direct pending: ${directCount} (${directXp} XP) · Total pending: ${totalCount} (${totalXp} XP)`,
    planSpecialBadge: "Special mission",
    planIndirectBadge: "Compatible · not guaranteed",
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
      milestones: "Cumulative Milestones",
      compatible: "Compatible Foundation challenges (not guaranteed)"
    },
    collectionLabel: "My collection",
    collectionAll: "All (Base + DLC)",
    collectionBase: "Base game only",
    collectionAllPacks: "All packs",
    collectionStateAll: "All",
    collectionStateBase: "Base only",
    collectionStateCount: (count, total) => `${count}/${total} DLC packs`,
    collectionDialogTitle: "Configure my collection",
    collectionDialogDescription: "Challenges and their progress are kept when you hide a pack.",
    collectionGroupMain: "Main collections",
    collectionGroupIndividual: "Individual / edition packs",
    collectionLeaders: "Leaders",
    collectionCivilizations: "Civilizations",
    collectionWonders: "Wonders",
    collectionChallengeCount: count => `${count} challenges`,
    collectionClose: "Close collection selector",
    statisticsBtn: "Statistics",
    statisticsTitle: "Statistics",
    statsClose: "Close statistics",
    changelogBtn: "What's new",
    changelogBtnAria: "Open what's new",
    changelogUnseenAria: "Open unread updates",
    changelogTitle: "What's new",
    changelogClose: "Close what's new",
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
    statsEraTitle: "Progress by age",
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
    chipSearch: "Search",
    chipActivity: "Recently completed",
    removeFilterLabel: label => `Remove filter ${label}`
  }
};


export function t() {
  return I18N[state.lang] || I18N.es;
}


export function pickLocalizedValue(val) {
  if (val && typeof val === "object") {
    return String(val[state.lang] ?? val.es ?? val.en ?? "").trim();
  }
  return String(val ?? "").trim();
}


export function getEraDisplayName(eraKey) {
  const names = t().eraNames;
  const norm = normalizeEraKey(eraKey);
  return names[norm] || String(eraKey || names.todas);
}


export function getCategoryDisplayName(rawCategory, challenge = null) {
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


export function getSubcategoryDisplayName(challenge) {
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


export function getChallengeTitle(challenge) {
  if (!challenge) return t().untitled;
  if (isPendingDlcTitle(challenge)) return t().titlePendingDlc;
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


export function isPendingDlcTitle(challenge) {
  return /^LID-.+-05[1-6]$/.test(String(challenge?.ID || "")) &&
    !String(challenge.TITULO || "").trim() &&
    !String(challenge.TITULO_EN || "").trim();
}


export function getOfficialChallengeTitle(challenge) {
  if (!challenge) return "";
  const field = state.lang === "en" ? "TITULO_EN" : "TITULO";
  return pickLocalizedValue(challenge[field]);
}


export function getChallengeRequirement(challenge) {
  if (!challenge) return "";
  if (state.lang === "en") {
    return pickLocalizedValue(challenge.REQUISITO_EN || challenge.REQUIREMENT_EN || challenge.REQUISITO);
  }
  return pickLocalizedValue(challenge.REQUISITO_ES || challenge.REQUISITO);
}


export function getChallengeDescription(challenge) {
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


export function getOriginDisplayName(rawOrigin) {
  const tr = t();
  const norm = normalizeText(rawOrigin);
  if (!norm) return "";
  if (norm === "base" || norm === "juego base" || norm === "base game") return tr.originBase;
  if (norm === "dlc") return tr.originDlc;
  return String(rawOrigin).trim();
}


export function setSyncStatus(key, isError = false) {
  state.syncStatus = { key, isError };
  if (!els.syncStatus) return;
  const tr = t();
  els.syncStatus.textContent = typeof tr[key] === "string" ? tr[key] : key;
  els.syncStatus.className = `status-pill ${isError ? "status-offline" : "status-ok"}`;
}
