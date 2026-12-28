const MAX_PROGRESS_ENTRIES = 4000;
const MAX_NOTE_LENGTH = 2000;
const MAX_DOCUMENT_BYTES = 800000;
const LEGACY_PLANNER_FIELDS = [
  "leader",
  "era",
  "civAnt",
  "civExp",
  "civMod",
  "onlyMeta",
  "includeMilestones"
];
const PLANNER_FIELDS = [
  ...LEGACY_PLANNER_FIELDS.slice(0, 5),
  "difficulty",
  "victory",
  "onlyPending",
  ...LEGACY_PLANNER_FIELDS.slice(5),
  "onlyCritical"
];
const PLANNER_ERAS = new Set(["", "ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA"]);
const PLANNER_DIFFICULTIES = new Set(["any", "deity"]);
const PLANNER_VICTORIES = new Set(["any", "cultural", "military", "economic", "scientific"]);
const PROGRESS_BOOLEAN_FIELDS = ["estado", "completed", "done", "es_meta", "meta", "target"];
const PROGRESS_STRING_FIELDS = ["fecha_completado", "notas", "updated_at"];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeTimestamp(value) {
  let date = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "string" && value.length <= 40) {
    date = new Date(value);
  } else if (value && typeof value.toDate === "function") {
    date = value.toDate();
  }
  return date instanceof Date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function normalizeProgressEntry(value) {
  if (!isRecord(value)) return null;
  const allowedFields = new Set([...PROGRESS_BOOLEAN_FIELDS, ...PROGRESS_STRING_FIELDS]);
  if (Object.keys(value).some(key => !allowedFields.has(key))) return null;
  if (!Object.keys(value).some(key => allowedFields.has(key))) return null;
  if (PROGRESS_BOOLEAN_FIELDS.some(key =>
    Object.prototype.hasOwnProperty.call(value, key) && typeof value[key] !== "boolean"
  )) return null;
  if (PROGRESS_STRING_FIELDS.some(key =>
    Object.prototype.hasOwnProperty.call(value, key) && typeof value[key] !== "string"
  )) return null;

  const notes = value.notas || "";
  const completedAt = value.fecha_completado || "";
  const updatedAt = value.updated_at || "";
  if (
    notes.length > MAX_NOTE_LENGTH ||
    completedAt.length > 40 ||
    updatedAt.length > 40 ||
    (updatedAt && !normalizeTimestamp(updatedAt))
  ) return null;

  return {
    estado: value.estado ?? value.completed ?? value.done ?? false,
    fecha_completado: completedAt,
    es_meta: value.es_meta ?? value.meta ?? value.target ?? false,
    notas: notes,
    updated_at: updatedAt
  };
}

function sanitizeProgress(progress, validIds) {
  if (!isRecord(progress)) return { progress: null, unknown: 0, invalid: 0 };
  const allowedIds = validIds instanceof Set ? validIds : new Set(validIds || []);
  const entries = Object.entries(progress);
  if (entries.length > MAX_PROGRESS_ENTRIES) {
    return { progress: null, unknown: 0, invalid: entries.length };
  }

  const clean = {};
  let unknown = 0;
  let invalid = 0;
  for (const [id, value] of entries) {
    if (!allowedIds.has(id)) {
      unknown++;
      continue;
    }
    const entry = normalizeProgressEntry(value);
    if (!entry) {
      invalid++;
      continue;
    }
    Object.defineProperty(clean, id, {
      value: entry,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return { progress: clean, unknown, invalid };
}

function sanitizePlanner(planner) {
  if (planner === null) return { valid: true, value: null };
  if (!isRecord(planner)) return { valid: false, value: null };
  const keys = Object.keys(planner);
  const isExactShape = fields =>
    keys.length === fields.length &&
    fields.every(key => Object.prototype.hasOwnProperty.call(planner, key)) &&
    keys.every(key => fields.includes(key));
  const isLegacy = isExactShape(LEGACY_PLANNER_FIELDS);
  if (!isLegacy && !isExactShape(PLANNER_FIELDS)) return { valid: false, value: null };

  const stringFields = ["leader", "era", "civAnt", "civExp", "civMod"];
  if (stringFields.some(key =>
    typeof planner[key] !== "string" || planner[key].length > 100
  )) return { valid: false, value: null };
  if (!PLANNER_ERAS.has(planner.era)) return { valid: false, value: null };
  if (typeof planner.onlyMeta !== "boolean" || typeof planner.includeMilestones !== "boolean") {
    return { valid: false, value: null };
  }
  if (!isLegacy && (
    !PLANNER_DIFFICULTIES.has(planner.difficulty) ||
    !PLANNER_VICTORIES.has(planner.victory) ||
    typeof planner.onlyPending !== "boolean" ||
    typeof planner.onlyCritical !== "boolean"
  )) return { valid: false, value: null };

  const normalized = isLegacy
    ? {
        ...planner,
        difficulty: "any",
        victory: "any",
        onlyPending: true,
        onlyCritical: false
      }
    : planner;
  return {
    valid: true,
    value: Object.fromEntries(PLANNER_FIELDS.map(key => [key, normalized[key]]))
  };
}

function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

export function sanitizeCloudPayload(payload, validIds) {
  if (!isRecord(payload)) return { valid: false, error: "format" };
  const expectedFields = ["version", "updatedAt", "progress", "planner"];
  if (
    Object.keys(payload).length !== expectedFields.length ||
    expectedFields.some(key => !Object.prototype.hasOwnProperty.call(payload, key)) ||
    Object.keys(payload).some(key => !expectedFields.includes(key))
  ) return { valid: false, error: "fields" };
  if (payload.version !== 1) return { valid: false, error: "version" };

  const updatedAt = normalizeTimestamp(payload.updatedAt);
  if (!updatedAt) return { valid: false, error: "timestamp" };
  const progressResult = sanitizeProgress(payload.progress, validIds);
  if (!progressResult.progress) return { valid: false, error: "progress-size" };
  const plannerResult = sanitizePlanner(payload.planner);
  if (!plannerResult.valid) return { valid: false, error: "planner" };

  const clean = {
    version: 1,
    updatedAt,
    progress: progressResult.progress,
    planner: plannerResult.value
  };
  if (byteLength(JSON.stringify(clean)) > MAX_DOCUMENT_BYTES) {
    return { valid: false, error: "document-size" };
  }
  return {
    valid: true,
    value: clean,
    unknown: progressResult.unknown,
    invalid: progressResult.invalid
  };
}

function normalizeState(state, validIds) {
  const progress = sanitizeProgress(state?.progress || {}, validIds);
  const planner = sanitizePlanner(state?.planner ?? null);
  return {
    progress: progress.progress || {},
    planner: planner.valid ? planner.value : null
  };
}

function latestEntry(localEntry, cloudEntry) {
  const localTime = normalizeTimestamp(localEntry.updated_at);
  const cloudTime = normalizeTimestamp(cloudEntry.updated_at);
  if (localTime && cloudTime && localTime !== cloudTime) {
    return Date.parse(localTime) > Date.parse(cloudTime) ? localEntry : cloudEntry;
  }
  if (localTime && !cloudTime) return localEntry;
  if (cloudTime && !localTime) return cloudEntry;
  return localEntry;
}

export function mergeCloudAndLocalState(localState, cloudState, validIds, strategy = "merge") {
  const local = normalizeState(localState, validIds);
  const cloud = normalizeState(cloudState, validIds);
  if (strategy === "local") return local;
  if (strategy === "cloud") return cloud;
  if (strategy !== "merge") throw new TypeError(`Unknown sync merge strategy: ${strategy}`);

  const progress = {};
  const ids = new Set([...Object.keys(local.progress), ...Object.keys(cloud.progress)]);
  for (const id of ids) {
    const localEntry = local.progress[id];
    const cloudEntry = cloud.progress[id];
    Object.defineProperty(progress, id, {
      value: !localEntry ? cloudEntry : !cloudEntry ? localEntry : latestEntry(localEntry, cloudEntry),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return {
    progress,
    planner: local.planner ?? cloud.planner
  };
}

export function getSyncAccountGuard(uid, lastSyncedUid) {
  if (typeof uid !== "string" || !uid) return { allowed: false, reason: "signed-out" };
  if (!lastSyncedUid) return { allowed: false, reason: "first-account" };
  if (uid !== lastSyncedUid) return { allowed: false, reason: "account-changed" };
  return { allowed: true, reason: "same-account" };
}

export function syncStatesEqual(first, second, validIds) {
  const a = normalizeState(first, validIds);
  const b = normalizeState(second, validIds);
  const sortedProgress = value => Object.fromEntries(
    Object.keys(value.progress).sort().map(id => [id, value.progress[id]])
  );
  return JSON.stringify(sortedProgress(a)) === JSON.stringify(sortedProgress(b)) &&
    JSON.stringify(a.planner) === JSON.stringify(b.planner);
}

export function hasSyncData(state, validIds) {
  const normalized = normalizeState(state, validIds);
  return Object.keys(normalized.progress).length > 0 || normalized.planner !== null;
}
