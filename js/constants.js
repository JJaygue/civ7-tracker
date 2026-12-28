export const STORAGE_KEY = "civ7_local_progress_v1";

export const LANG_STORAGE_KEY = "civ7_lang_v1";

export const PLAN_STORAGE_KEY = "civ7_game_plan_v1";

export const COLLECTION_STORAGE_KEY = "civ7_collection_v1";

export const DLC_PACK_STORAGE_KEY = "civ7_dlc_packs_v1";

export const CHANGELOG_STORAGE_KEY = "civ7_changelog_seen_v1";

export const BACKUP_STORAGE_KEY = "civ7_local_progress_backup_v1";

export const BASE_GAME_UPDATE_LEADERS = new Set(["alejandro", "gilgamesh"]);

export const QUARANTINE_STORAGE_KEY = "civ7_local_progress_quarantine_v1";

export const PAGE_SIZE = 60;

export const FOUNDATION_ORDER = ["tutoriales", "maravillas", "civilizacion", "hazanas", "hitos"];

export const ERA_KEYS = ["ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA", "TODAS"];

export const ERA_ORDER = ["antiguedad", "exploracion", "moderna"];

export const PROGRESS_BOOLEAN_FIELDS = ["estado", "completed", "done", "es_meta", "meta", "target"];

export const PROGRESS_STRING_FIELDS = ["fecha_completado", "notas", "updated_at"];

export const PROGRESS_FIELDS = [...PROGRESS_BOOLEAN_FIELDS, ...PROGRESS_STRING_FIELDS];

export const ERA_ICONS = {
  antiguedad: "./assets/icons/antiquity.png",
  exploracion: "./assets/icons/exploration.png",
  moderna: "./assets/icons/modern_age.png"
};

export const APP_CHANGELOG_VERSION = "92779cd";

export const APP_CHANGELOG_ENTRIES = Object.freeze([
  { hash: "92779cd", date: "2026-12-28", es: "Corrige la sincronización del planificador y acepta el esquema actual y el heredado.", en: "Fixes planner sync and accepts both current and legacy schemas." },
  { hash: "69d3914", date: "2026-12-28", es: "Retira los contadores de series de hitos.", en: "Removes milestone series counters." },
  { hash: "9b4dc28", date: "2026-12-28", es: "Mejora los diseños móvil y tablet y precarga el módulo principal.", en: "Improves mobile and tablet layouts and precaches the main module." },
  { hash: "1dc6db1", date: "2026-12-28", es: "Admite requisitos vacíos en misiones de líderes.", en: "Handles empty requirements in leader missions." },
  { hash: "ea96263", date: "2026-12-28", es: "Limpia requisitos obsoletos de misiones narrativas de líderes.", en: "Clears obsolete requirements from leader narrative quests." },
  { hash: "d985d53", date: "2026-12-28", es: "Añade la vista de planificación de desafíos compatibles.", en: "Adds the challenge-match planning view." },
  { hash: "070f9a9", date: "2026-12-28", es: "Añade contadores automáticos de series para hitos.", en: "Adds automatic series counters for milestones." },
  { hash: "1ab68b3", date: "2026-12-28", es: "Divide la aplicación en módulos ES nativos.", en: "Splits the app into native ES modules." },
  { hash: "cf51c0f", date: "2026-12-28", es: "Añade un aviso controlado para actualizar la PWA.", en: "Adds a controlled PWA update banner." },
  { hash: "fd3a6bc", date: "2026-12-28", es: "Añade comprobaciones de integridad del catálogo y los DLC.", en: "Adds catalog and DLC integrity checks." },
  { hash: "86773c5", date: "2026-12-28", es: "Actualiza títulos de misiones de Himiko, Ibn Battuta e Isabella.", en: "Updates quest titles for Himiko, Ibn Battuta, and Isabella." },
  { hash: "d911b61", date: "2026-12-28", es: "Completa los valores de XP de las categorías de Fundación.", en: "Completes XP values for Foundation categories." },
  { hash: "fae7381", date: "2026-12-28", es: "Añade selección individual de DLC con iconos.", en: "Adds individual DLC selection with icons." },
  { hash: "dd2051e", date: "2026-12-28", es: "Añade selección individual de DLC con iconos.", en: "Adds individual DLC selection with icons." },
  { hash: "865515d", date: "2026-12-23", es: "Colapsa secciones, compacta tarjetas de líderes y mejora el desplazamiento.", en: "Collapses sections, compacts leader cards, and improves scrolling." },
  { hash: "a747f06", date: "2026-12-23", es: "Aplica reglas de XP y títulos en español a líderes.", en: "Applies XP rules and Spanish titles to leaders." },
  { hash: "4ec49a1", date: "2026-12-23", es: "Muestra completados recientes y su filtro de fecha.", en: "Shows recent completions and their date filter." },
  { hash: "67f51c8", date: "2026-12-23", es: "Añade tarjeta de progreso compartible, novedades y modo offline.", en: "Adds a shareable progress card, changelog, and offline support." },
  { hash: "c69c91f", date: "2026-12-23", es: "Añade tarjeta PNG de progreso y novedades versionadas.", en: "Adds a PNG progress card and versioned changelog." },
  { hash: "89fab04", date: "2026-12-23", es: "Añade colección Base/DLC y panel de estadísticas.", en: "Adds the Base/DLC collection and statistics dashboard." }
]);
