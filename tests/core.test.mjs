import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import {
  getSyncAccountGuard,
  mergeCloudAndLocalState,
  sanitizeCloudPayload,
  syncStatesEqual
} from "../sync-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ERA_VALUES = new Set(["ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA", "TODAS"]);

function readJson(relativePath) {
  const raw = fs.readFileSync(path.join(ROOT, relativePath), "utf8").replace(/^\uFEFF/, "");
  return JSON.parse(raw);
}

const challenges = readJson("data/challenges.json");
const categories = readJson("data/categories.json");
const civIcons = readJson("data/civ-icons.json");
let summary = {};

function createAppHarness(initialStorage = {}) {
  const values = new Map(Object.entries(initialStorage));
  const localStorage = {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(String(key), String(value));
    },
    removeItem(key) {
      values.delete(String(key));
    }
  };
  const document = {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    documentElement: { lang: "es" },
    title: ""
  };
  const window = {
    matchMedia: () => ({ matches: false }),
    confirm: () => true
  };
  const context = vm.createContext({ localStorage, document, window, console });
  const sourcePath = path.join(ROOT, "app.js");
  const appSource = fs.readFileSync(sourcePath, "utf8");
  const sourceWithoutBootstrap = appSource.replace(/\ninit\(\);\s*$/, "\n");
  assert.notEqual(sourceWithoutBootstrap, appSource, "app.js bootstrap call should be isolated in this harness");

  vm.runInContext(
    `${sourceWithoutBootstrap}
globalThis.__civ7Test = {
  state,
  els,
  loadProgress,
  saveProgress,
  importProgressFile,
  restoreProgressBackup,
  normalizeAssetPath,
  isEraOrLater,
  buildRunGroups,
  getFiltered,
  renderGrid
};`,
    context,
    { filename: sourcePath }
  );

  return { api: context.__civ7Test, values };
}

test("data JSON schema, IDs, categories, and paired eras are consistent", () => {
  assert.ok(Array.isArray(challenges));
  assert.ok(Array.isArray(categories));
  assert.ok(civIcons && typeof civIcons === "object" && !Array.isArray(civIcons));

  const ids = new Set();
  const categoryById = new Map();
  for (const category of categories) {
    for (const field of ["CATEGORIA", "TIPO", "ICONO", "CATEGORIA_ES", "CATEGORIA_EN"]) {
      assert.equal(typeof category[field], "string", `categories.json ${field} must be a string`);
    }
    assert.ok(category.CATEGORIA_ES.trim(), "category Spanish name must not be empty");
    assert.ok(category.CATEGORIA_EN.trim(), "category English name must not be empty");
    categoryById.set(category.CATEGORIA, category);
  }

  const requiredStringFields = ["ID", "CATEGORIA", "SUBCATEGORIA", "ERA", "ORIGEN", "REQUISITO"];
  const optionalStringFields = [
    "DESCRIPCION",
    "DESCRIPCION_EN",
    "ICONO",
    "REQUISITO_EN",
    "SUBCATEGORIA_EN",
    "SUBCATEGORIA_ES",
    "TITULO",
    "TITULO_EN"
  ];
  for (const challenge of challenges) {
    for (const field of requiredStringFields) {
      assert.equal(typeof challenge[field], "string", `${challenge.ID || "challenge"} ${field} must be a string`);
    }
    assert.ok(challenge.ID.trim(), "challenge IDs must not be empty");
    assert.ok(!ids.has(challenge.ID), `duplicate challenge ID: ${challenge.ID}`);
    ids.add(challenge.ID);
    assert.ok(ERA_VALUES.has(challenge.ERA), `${challenge.ID} has unsupported era ${challenge.ERA}`);
    assert.ok(categoryById.has(challenge.CATEGORIA), `${challenge.ID} has unknown category ${challenge.CATEGORIA}`);

    for (const field of optionalStringFields) {
      if (Object.hasOwn(challenge, field)) {
        assert.equal(typeof challenge[field], "string", `${challenge.ID} ${field} must be a string when present`);
      }
    }
  }

  const wonderMeta = challenges.find(challenge => challenge.ID === "MAR-032");
  const civMeta = challenges.find(challenge => challenge.ID === "CIV-032");
  assert.ok(wonderMeta, "MAR-032 meta challenge must remain in the catalog");
  assert.ok(civMeta, "CIV-032 meta challenge must remain in the catalog");
  assert.equal(wonderMeta.ERA, "TODAS");
  assert.equal(civMeta.ERA, "TODAS");
  assert.equal(ids.size, 2575);

  const getUniqueBySubcategory = (categoryId, excludedId) => {
    const records = challenges.filter(challenge =>
      challenge.CATEGORIA === categoryId && challenge.ID !== excludedId
    );
    const bySubcategory = new Map();
    for (const record of records) {
      assert.ok(record.SUBCATEGORIA.trim(), `${record.ID} must have a subcategory`);
      assert.ok(!bySubcategory.has(record.SUBCATEGORIA), `duplicate ${categoryId} subcategory: ${record.SUBCATEGORIA}`);
      bySubcategory.set(record.SUBCATEGORIA, record);
    }
    return bySubcategory;
  };
  const wonders = getUniqueBySubcategory("MARAVILLAS", "MAR-032");
  const civilizations = getUniqueBySubcategory("CIVILIZACION", "CIV-032");
  assert.deepEqual([...wonders.keys()].sort(), [...civilizations.keys()].sort());
  for (const [subcategory, wonder] of wonders) {
    assert.equal(
      wonder.ERA,
      civilizations.get(subcategory).ERA,
      `wonder/civilization era differs for ${subcategory}`
    );
  }

  summary = {
    challenges: challenges.length,
    categories: categories.length,
    uniqueIds: ids.size,
    pairedWonderCivilizations: wonders.size
  };
});

test("Spanish content is not left in sustained uppercase", () => {
  const fields = ["TITULO", "REQUISITO", "DESCRIPCION", "SUBCATEGORIA_ES"];
  const allowedAcronyms = new Set(["DLC", "XP", "PX", "PIB", "GDP", "ID"]);
  for (const challenge of challenges) {
    for (const field of fields) {
      const value = challenge[field];
      if (typeof value !== "string" || !value.trim() || allowedAcronyms.has(value.trim())) continue;
      const letters = [...value].filter(character => /\p{L}/u.test(character));
      assert.ok(
        !letters.length || !letters.every(character => character === character.toLocaleUpperCase("es")),
        `${challenge.ID} ${field} is still uppercase: ${value}`
      );
    }
  }
});

test("Civilization English fields do not fall back to Spanish", () => {
  const spanishInEnglish = /\b(?:como|el|la|los|las|de|del|triunfo(?:s)?|mayor(?:es)?|menor(?:es)?|logra|completa|civilizaci[oó]n|desaf[ií]o(?:s)?|durante|mismo|apogeo|culturales|diplom[aá]tic[oa]s|econ[oó]mic[oa]s|cient[ií]fic[oa]s|militarista(?:s)?|expansionista(?:s)?)\b/i;
  const civilizations = challenges.filter(challenge => challenge.ID.startsWith("CIV-"));
  for (const challenge of civilizations) {
    assert.ok(challenge.REQUISITO_EN.trim(), `${challenge.ID} is missing its English requirement`);
    for (const field of ["TITULO_EN", "REQUISITO_EN", "DESCRIPCION_EN"]) {
      assert.doesNotMatch(
        challenge[field] || "",
        spanishInEnglish,
        `${challenge.ID} ${field} contains Spanish text`
      );
    }
  }
  assert.equal(
    challenges.find(challenge => challenge.ID === "CIV-045").REQUISITO_EN,
    "Goryeo - 4 Major Cultural or Diplomatic"
  );
  assert.equal(
    challenges.find(challenge => challenge.ID === "CIV-046").REQUISITO_EN,
    "Joseon - 4 Minor Cultural or Expansionist"
  );
});

test("Civilization detail controls are consistent across languages", () => {
  const { api } = createAppHarness();
  api.state.catalog = challenges.filter(challenge => ["CIV-044", "CIV-045"].includes(challenge.ID));
  api.state.filters.search = "";
  api.els.grid = { innerHTML: "" };
  api.els.resultsCount = null;
  api.els.paginationBar = { hidden: false };
  api.els.btnLoadMore = { textContent: "" };

  api.state.lang = "es";
  api.renderGrid();
  assert.equal((api.els.grid.innerHTML.match(/class="details-toggle"/g) || []).length, 2);

  api.state.lang = "en";
  api.renderGrid();
  assert.equal((api.els.grid.innerHTML.match(/class="details-toggle"/g) || []).length, 0);
  assert.match(api.els.grid.innerHTML, /Republic of Pirates - 4 Major Economic or Militaristic/);
  assert.match(api.els.grid.innerHTML, /Goryeo - 4 Major Cultural or Diplomatic/);
});

test("Tutorial cards show the localized requirement and search matches it", () => {
  const { api } = createAppHarness();
  const tutorial = challenges.find(challenge => challenge.ID === "TUT-001");
  api.state.catalog = [tutorial];
  api.state.filters.search = "";
  api.state.lang = "es";
  api.els.grid = { innerHTML: "" };
  api.els.resultsCount = null;
  api.els.paginationBar = { hidden: false };
  api.els.btnLoadMore = { textContent: "" };

  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">Hic Sunt Dracones<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">Explora 100 casillas\.<\/p>/);
  assert.match(api.els.grid.innerHTML, /class="badge badge-xp">10 XP<\/span>/);
  assert.doesNotMatch(api.els.grid.innerHTML, /card-detail|details-toggle/);

  api.state.lang = "en";
  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">Hic Sunt Dracones<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">Explore 100 tiles\.<\/p>/);

  api.state.filters.search = "explore 100 tiles";
  const searchResults = api.getFiltered();
  assert.equal(searchResults.length, 1);
  assert.equal(searchResults[0].ID, "TUT-001");

  api.state.lang = "es";
  api.state.filters.search = "casillas";
  const spanishSearchResults = api.getFiltered();
  assert.equal(spanishSearchResults.length, 1);
  assert.equal(spanishSearchResults[0].ID, "TUT-001");
});

test("Leader Triumph cards show the localized title and objective", () => {
  const { api } = createAppHarness();
  const triumph = challenges.find(challenge => challenge.ID === "LID-EDW-003");
  api.state.catalog = [triumph];
  api.state.filters.search = "";
  api.els.grid = { innerHTML: "" };
  api.els.resultsCount = null;
  api.els.paginationBar = { hidden: false };
  api.els.btnLoadMore = { textContent: "" };

  api.state.lang = "es";
  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">Maravillas del Mundo Antiguo<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">\(Primero en\) construir 7 maravillas\.<\/p>/);
  assert.doesNotMatch(api.els.grid.innerHTML, /card-detail|details-toggle/);

  api.state.lang = "en";
  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">Wonders of the Ancient World<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">\(First to\) Build 7 Wonders\.<\/p>/);

  api.state.filters.search = "Build 7 Wonders";
  const searchResults = api.getFiltered();
  assert.equal(searchResults.length, 1);
  assert.equal(searchResults[0].ID, "LID-EDW-003");
});

test("Leader cards omit the redundant Spanish Triumph requirement", () => {
  const { api } = createAppHarness();
  const triumph = challenges.find(challenge => challenge.ID === "LID-ALE-017");
  api.state.catalog = [triumph];
  api.state.filters.search = "";
  api.els.grid = { innerHTML: "" };
  api.els.resultsCount = null;
  api.els.paginationBar = { hidden: false };
  api.els.btnLoadMore = { textContent: "" };

  api.state.lang = "es";
  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">El mundo no es suficiente<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">\(Primero en\) conquistar y mantener 6 asentamientos en tierras lejanas\.<\/p>/);
  assert.doesNotMatch(api.els.grid.innerHTML, /Como Alejandro, logra el Triunfo|card-detail|details-toggle/);

  api.state.lang = "en";
  api.renderGrid();
  assert.match(api.els.grid.innerHTML, /<h2 class="card-title card-title-official">Non Sufficit Orbis<\/h2>/);
  assert.match(api.els.grid.innerHTML, /<p class="card-requirement">\(First to\) Conquer and hold 6 Settlements in Distant Lands\.<\/p>/);

  api.state.catalog = [{ ...triumph, REQUISITO_EN: "Legacy Path" }];
  api.state.lang = "es";
  api.renderGrid();
  assert.doesNotMatch(api.els.grid.innerHTML, /Como Alejandro, logra el Triunfo/);
  assert.match(api.els.grid.innerHTML, /card-detail-text">\((?:Primero en)\) conquistar y mantener 6 asentamientos en tierras lejanas\./);
});

test("real app.js import, backup, restore, and quarantine protect progress", async () => {
  const previous = {
    "KNOWN-001": { estado: true, es_meta: false, notas: "before import" }
  };
  const { api, values } = createAppHarness({
    civ7_local_progress_v1: JSON.stringify(previous)
  });
  api.state.catalogIds = new Set(["KNOWN-001", "KNOWN-002", "KNOWN-003"]);
  api.loadProgress();

  await api.importProgressFile({
    text: async () => JSON.stringify({
      progress: {
        "KNOWN-002": { estado: true, es_meta: false, notas: "imported" },
        "UNKNOWN-001": { estado: true },
        "KNOWN-003": { unsupported: true }
      }
    })
  });

  const importedRaw = values.get("civ7_local_progress_v1");
  const imported = JSON.parse(importedRaw);
  assert.deepEqual(Object.keys(imported), ["KNOWN-002"]);
  assert.equal(imported["KNOWN-002"].notas, "imported");
  assert.deepEqual([...api.state.storageNoticeArgs], [1, 1, 1]);

  const backup = JSON.parse(values.get("civ7_local_progress_backup_v1"));
  assert.equal(backup.version, 1);
  assert.equal(backup.progress["KNOWN-001"].notas, "before import");

  await api.importProgressFile({ text: async () => "{broken json" });
  assert.equal(values.get("civ7_local_progress_v1"), importedRaw);
  assert.equal(api.state.storageNoticeKey, "importInvalidJson");

  await api.importProgressFile({
    text: async () => JSON.stringify({ version: 2, progress: { "KNOWN-001": { estado: true } } })
  });
  assert.equal(values.get("civ7_local_progress_v1"), importedRaw);
  assert.equal(api.state.storageNoticeKey, "importUnsupportedVersion");

  await api.importProgressFile({
    text: async () => JSON.stringify({ progress: { "UNKNOWN-002": { estado: true } } })
  });
  assert.equal(values.get("civ7_local_progress_v1"), importedRaw);
  assert.equal(api.state.storageNoticeKey, "importNoValid");

  api.restoreProgressBackup();
  const restored = JSON.parse(values.get("civ7_local_progress_v1"));
  assert.equal(restored["KNOWN-001"].notas, "before import");
  assert.equal(api.state.storageLocked, false);

  const corruptRaw = " { this is not valid JSON ";
  const corruptHarness = createAppHarness({ civ7_local_progress_v1: corruptRaw });
  corruptHarness.api.loadProgress();
  assert.equal(corruptHarness.api.state.storageLocked, true);
  assert.equal(corruptHarness.values.get("civ7_local_progress_v1"), corruptRaw);
  assert.equal(corruptHarness.values.get("civ7_local_progress_quarantine_v1"), corruptRaw);
  assert.equal(corruptHarness.api.saveProgress(new Map([["KNOWN-001", { estado: true }]])), false);
  assert.equal(corruptHarness.values.get("civ7_local_progress_v1"), corruptRaw);
  assert.equal(corruptHarness.api.state.storageNoticeKey, "progressChangesBlocked");
});

test("Run Planner era logic preserves inclusive ALL behavior and filters Ada by starting era", () => {
  const { api } = createAppHarness();
  api.state.catalog = challenges;
  api.state.progressMap = new Map();
  api.state.tipoByCategory = new Map(categories.map(category => [
    category.CATEGORIA.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(),
    category.TIPO
  ]));

  assert.equal(api.isEraOrLater("TODAS", "ANTIGÜEDAD"), true);
  assert.equal(api.isEraOrLater("ANTIGÜEDAD", "TODAS"), true);
  assert.equal(api.isEraOrLater("EXPLORACIÓN", "ANTIGÜEDAD"), true);
  assert.equal(api.isEraOrLater("ANTIGÜEDAD", "EXPLORACIÓN"), false);
  assert.equal(api.isEraOrLater("MODERNA", "MODERNA"), true);
  assert.equal(api.isEraOrLater("EXPLORACIÓN", "MODERNA"), false);

  const adaChallenges = challenges.filter(challenge => challenge.CATEGORIA === "ADA LOVELACE");
  const eras = ["ANTIGÜEDAD", "EXPLORACIÓN", "MODERNA"];
  const plannerCounts = eras.map(era => {
    const leaderGroup = api.buildRunGroups({ leader: "Ada Lovelace", era })
      .find(group => group.key === "leader");
    return leaderGroup.items.length;
  });
  const expectedCounts = eras.map(era =>
    adaChallenges.filter(challenge => api.isEraOrLater(challenge.ERA, era)).length
  );

  assert.deepEqual(plannerCounts, expectedCounts);
  assert.ok(plannerCounts[0] >= plannerCounts[1]);
  assert.ok(plannerCounts[1] >= plannerCounts[2]);
  summary.adaRunPlannerCounts = plannerCounts;
});

test("cloud payload sanitizer rejects unsafe shapes and filters invalid progress records", () => {
  const updatedAt = "2026-12-22T12:00:00.000Z";
  const cleanEntry = {
    estado: true,
    fecha_completado: "2026-12-22",
    es_meta: false,
    notas: "local note",
    updated_at: updatedAt
  };
  const result = sanitizeCloudPayload({
    version: 1,
    updatedAt,
    progress: {
      "KNOWN-001": cleanEntry,
      "UNKNOWN-001": cleanEntry,
      "KNOWN-002": { estado: "true" }
    },
    planner: null
  }, new Set(["KNOWN-001", "KNOWN-002"]));

  assert.equal(result.valid, true);
  assert.deepEqual(Object.keys(result.value.progress), ["KNOWN-001"]);
  assert.equal(result.unknown, 1);
  assert.equal(result.invalid, 1);
  assert.equal(result.value.planner, null);

  const planner = {
    leader: "Ada Lovelace",
    era: "ANTIGÜEDAD",
    civAnt: "Egypt",
    civExp: "",
    civMod: "",
    onlyMeta: false,
    includeMilestones: true
  };
  const validPlanner = sanitizeCloudPayload({
    version: 1,
    updatedAt,
    progress: {},
    planner
  }, new Set());
  assert.equal(validPlanner.valid, true);
  assert.deepEqual(validPlanner.value.planner, planner);

  assert.equal(sanitizeCloudPayload({
    version: 1,
    updatedAt,
    progress: {},
    planner: null,
    email: "private@example.test"
  }, new Set()).error, "fields");
  assert.equal(sanitizeCloudPayload({
    version: 2,
    updatedAt,
    progress: {},
    planner: null
  }, new Set()).error, "version");
  assert.equal(sanitizeCloudPayload({
    version: 1,
    updatedAt,
    progress: {},
    planner: { leader: "Ada Lovelace" }
  }, new Set()).error, "planner");
});

test("cloud/local merge is deterministic and guards account changes", () => {
  const ids = new Set(["KNOWN-001", "KNOWN-002"]);
  const local = {
    progress: {
      "KNOWN-001": {
        estado: true,
        fecha_completado: "",
        es_meta: false,
        notas: "local newer",
        updated_at: "2026-12-22T12:00:00.000Z"
      }
    },
    planner: null
  };
  const cloud = {
    progress: {
      "KNOWN-001": {
        estado: false,
        fecha_completado: "",
        es_meta: false,
        notas: "cloud older",
        updated_at: "2026-12-21T12:00:00.000Z"
      },
      "KNOWN-002": {
        estado: true,
        fecha_completado: "",
        es_meta: false,
        notas: "",
        updated_at: "2026-12-22T12:00:00.000Z"
      }
    },
    planner: null
  };

  const merged = mergeCloudAndLocalState(local, cloud, ids);
  assert.equal(merged.progress["KNOWN-001"].notas, "local newer");
  assert.equal(merged.progress["KNOWN-002"].estado, true);
  assert.deepEqual(Object.keys(mergeCloudAndLocalState(local, cloud, ids, "local").progress), ["KNOWN-001"]);
  assert.deepEqual(Object.keys(mergeCloudAndLocalState(local, cloud, ids, "cloud").progress).sort(), ["KNOWN-001", "KNOWN-002"]);
  assert.equal(syncStatesEqual(merged, mergeCloudAndLocalState(cloud, local, ids), ids), true);

  assert.deepEqual(getSyncAccountGuard("uid-a", "uid-a"), { allowed: true, reason: "same-account" });
  assert.deepEqual(getSyncAccountGuard("uid-b", "uid-a"), { allowed: false, reason: "account-changed" });
  assert.deepEqual(getSyncAccountGuard("uid-a", ""), { allowed: false, reason: "first-account" });
});

test("local icon normalizer rejects remote and traversal URLs", () => {
  const { api } = createAppHarness();
  assert.equal(api.normalizeAssetPath("./assets/icons/antiquity.png"), "./assets/icons/antiquity.png");
  assert.equal(api.normalizeAssetPath("https://example.test/icon.png"), "");
  assert.equal(api.normalizeAssetPath("javascript:alert(1)"), "");
  assert.equal(api.normalizeAssetPath("../assets/icons/antiquity.png"), "");
});

after(() => {
  if (Object.keys(summary).length) {
    console.log(
      `Core data summary: ${summary.challenges} challenges, ${summary.categories} categories, ` +
      `${summary.pairedWonderCivilizations} wonder/civilization pairs; ` +
      `Ada Run Planner counts by era: ${(summary.adaRunPlannerCounts || []).join(" / ")}.`
    );
  }
});
