import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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

test("PWA manifest uses relative scope and references existing icons", () => {
  const manifest = readJson("manifest.json");
  assert.equal(manifest.start_url.startsWith("/"), false);
  assert.equal(manifest.scope.startsWith("/"), false);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.short_name, "Civ VII Tracker");
  assert.deepEqual(
    manifest.icons.map(icon => icon.sizes).sort(),
    ["192x192", "512x512"]
  );
  for (const icon of manifest.icons) {
    assert.equal(icon.src.startsWith("/"), false);
    assert.equal(fs.existsSync(path.resolve(ROOT, icon.src)), true, `${icon.src} must exist`);
  }
});

test("service worker routing ignores external and non-GET requests and selects cache strategies", () => {
  const swPath = path.join(ROOT, "sw.js");
  const swSource = fs.readFileSync(swPath, "utf8");
  const context = vm.createContext({
    URL,
    self: { addEventListener: () => {} }
  });
  vm.runInContext(swSource, context, { filename: swPath });
  const classify = context.classifyServiceWorkerRequest;
  const origin = "https://jjaygue.github.io";

  assert.equal(classify("https://firestore.googleapis.com/firestore/v1", "GET", origin), "ignore");
  assert.equal(classify(`${origin}/civ7-tracker/data/challenges.json`, "POST", origin), "ignore");
  assert.equal(classify(`${origin}/civ7-tracker/`, "GET", origin, "navigate"), "network-first");
  assert.equal(classify(`${origin}/civ7-tracker/app.js?v=20261223l`, "GET", origin), "network-first");
  assert.equal(classify(`${origin}/civ7-tracker/styles.css`, "GET", origin), "network-first");
  assert.equal(classify(`${origin}/civ7-tracker/data/categories.json`, "GET", origin), "network-first");
  assert.equal(classify(`${origin}/civ7-tracker/assets/icons/antiquity.png`, "GET", origin), "cache-first");
  assert.equal(classify(`${origin}/civ7-tracker/assets/pwa/icon-192.png`, "GET", origin), "cache-first");

  const syntax = spawnSync(process.execPath, ["--check", swPath], { encoding: "utf8" });
  assert.equal(syntax.status, 0, syntax.stderr || syntax.error?.message);
});

function createAppHarness(initialStorage = {}, options = {}) {
  const values = new Map(Object.entries(initialStorage));
  const frameCallbacks = [];
  const scrollCalls = [];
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
    matchMedia: query => ({
      matches: query === "(prefers-reduced-motion: reduce)" && Boolean(options.prefersReducedMotion)
    }),
    scrollY: 0,
    scrollTo: options => scrollCalls.push(options),
    getComputedStyle: () => ({ position: "static", top: "0px" }),
    confirm: () => true
  };
  const context = vm.createContext({
    localStorage,
    document,
    window,
    console,
    requestAnimationFrame: callback => frameCallbacks.push(callback)
  });
  const sourcePath = path.join(ROOT, "app.js");
  const appSource = fs.readFileSync(sourcePath, "utf8");
  const sourceWithoutBootstrap = appSource.replace(/\ninit\(\);\s*$/, "\n");
  assert.notEqual(sourceWithoutBootstrap, appSource, "app.js bootstrap call should be isolated in this harness");

  vm.runInContext(
    `${sourceWithoutBootstrap}
globalThis.__civ7Test = {
  state,
  els,
  handleCategorySelectionClick,
  handleChallengeCompletionChange,
  loadProgress,
  saveProgress,
  importProgressFile,
  restoreProgressBackup,
  normalizeAssetPath,
  isEraOrLater,
  isCompetitiveChallenge,
  getPlanCriticalTypes,
  getLocalDateKey,
  filterChallengesByCollection,
  calculateXpStats,
  calculateActivityStats,
  calculateMilestoneStats,
  calculateCollectionStats,
  buildShareCardData,
  shouldShowChangelogNotice,
  APP_CHANGELOG_VERSION,
  CHANGELOG_STORAGE_KEY,
  initializeChangelogNotice,
  recordCurrentChangelogVersion,
  getActiveChallenges,
  setCollectionMode,
  shouldShowRecentCompletionFilter,
  getEffectiveCompletionActivity,
  setStatusFilter,
  suggestOptimalRun,
  buildRunGroups,
  getFiltered,
  renderGrid,
  getSyncLocalSnapshot
};`,
    context,
    { filename: sourcePath }
  );

  return { api: context.__civ7Test, values, frameCallbacks, scrollCalls };
}

test("sidebar sections start collapsed and the leader list uses compact two-column cards", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const styles = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const sections = [...html.matchAll(/<details class="sidebar-details panel">([\s\S]*?)<\/details>/g)];

  assert.equal(sections.length, 3);
  for (const [, section] of sections) {
    const summary = section.match(/<summary\b[^>]*>/)?.[0] || "";
    assert.match(summary, /aria-expanded="false"/);
    assert.match(section, /data-i18n="(?:eraTitle|foundationTitle|leadersTitle)"/);
  }
  assert.match(html, /id="leader-progress-list" class="progress-list progress-list--leaders"/);
  assert.match(styles, /\.progress-list--leaders\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.doesNotMatch(styles, /\.progress-list--scroll/);
  assert.doesNotMatch(styles.match(/\.sidebar\s*\{[^}]*\}/s)?.[0] || "", /position:\s*sticky/);
  assert.match(app, /section\.addEventListener\("toggle", syncExpanded\)/);
  assert.match(app, /class="progress-btn progress-btn--leader/);
  assert.match(app, /class="leader-card-count">\$\{c\.done\}\/\$\{c\.total\}/);
  assert.match(app, /els\.leaderList\?\.addEventListener\("click", e => handleCategorySelectionClick\(e, true\)\)/);
  assert.match(app, /els\.foundationList\?\.addEventListener\("click", handleCategorySelectionClick\)/);
});

test("leader selection scrolls to results but marking a challenge does not", () => {
  const { api, frameCallbacks, scrollCalls } = createAppHarness();
  api.els.resultsToolbar = { getBoundingClientRect: () => ({ top: 200 }) };

  api.handleCategorySelectionClick({
    target: {
      closest: () => ({ dataset: { categoria: "Leader B" } })
    }
  }, true);
  assert.equal(api.state.filters.categoria, "Leader B");
  assert.equal(frameCallbacks.length, 1);
  frameCallbacks.shift()();
  assert.equal(scrollCalls.length, 1);
  assert.equal(scrollCalls[0].top, 188);
  assert.equal(scrollCalls[0].behavior, "smooth");

  api.state.catalog = [{ ID: "CHECK-001", CATEGORIA: "Leader B", ERA: "MODERNA" }];
  api.handleChallengeCompletionChange({
    target: {
      classList: { contains: className => className === "card-check" },
      closest: () => ({ dataset: { id: "CHECK-001" } }),
      checked: true
    }
  });
  assert.equal(api.state.progressMap.get("CHECK-001").estado, true);
  assert.equal(frameCallbacks.length, 0);
  assert.equal(scrollCalls.length, 1);

  const reducedMotionHarness = createAppHarness({}, { prefersReducedMotion: true });
  reducedMotionHarness.api.els.resultsToolbar = { getBoundingClientRect: () => ({ top: 200 }) };
  reducedMotionHarness.api.handleCategorySelectionClick({
    target: {
      closest: () => ({ dataset: { categoria: "Leader B" } })
    }
  }, true);
  reducedMotionHarness.frameCallbacks.shift()();
  assert.equal(reducedMotionHarness.scrollCalls[0].behavior, "auto");
});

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
  assert.equal(ids.size, 2585);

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

test("optimal run suggestions prioritize pending challenges, break ties deterministically, and return empty at zero", () => {
  const { api } = createAppHarness();
  const fixture = [];
  const add = (ID, CATEGORIA, SUBCATEGORIA, ERA, XP, ESTADO = false, extra = {}) => {
    fixture.push({ ID, CATEGORIA, SUBCATEGORIA, ERA, XP, ESTADO, ...extra });
  };
  add("LID-ADA-001", "ADA", "", "ANTIGÜEDAD", 0);
  add("LID-ADA-002", "ADA", "", "MODERNA", 0);
  add("LID-ZETA-001", "ZETA", "", "ANTIGÜEDAD", 0);
  add("TUT-001", "TUTORIALES", "", "ANTIGÜEDAD", 0);

  const addPair = (suffix, name, era, wonderXp, civDone = false, wonderDone = false) => {
    add(`CIV-${suffix}`, "CIVILIZACION", name.toUpperCase(), era, undefined, civDone, {
      SUBCATEGORIA_ES: name,
      SUBCATEGORIA_EN: name
    });
    add(`MAR-${suffix}`, "MARAVILLAS", name.toUpperCase(), era, wonderXp, wonderDone, {
      SUBCATEGORIA_ES: name,
      SUBCATEGORIA_EN: name
    });
  };
  addPair("901", "Alpha", "ANTIGÜEDAD", 50);
  addPair("902", "Delta", "ANTIGÜEDAD", 75);
  addPair("903", "Gamma", "ANTIGÜEDAD", 75);
  addPair("904", "Beta", "ANTIGÜEDAD", 200, true);
  addPair("905", "Explora", "EXPLORACIÓN", 50);
  addPair("906", "Modern", "MODERNA", 50);

  const categories = ["ADA", "ZETA"];
  const first = api.suggestOptimalRun(fixture, categories);
  const second = api.suggestOptimalRun(fixture, categories);
  assert.deepEqual(first, second);
  assert.equal(first.leader, "ADA");
  assert.equal(first.civilizations.antiguedad.subcategory, "DELTA");
  assert.equal(first.civilizations.antiguedad.pendingCount, 2);
  assert.equal(first.civilizations.antiguedad.xp, 75);
  assert.equal(first.pendingCount, 9);
  assert.equal(first.xp, 175);
  assert.equal(api.suggestOptimalRun(fixture.map(challenge => ({ ...challenge, ESTADO: true })), categories), null);
});

test("competitive challenge detection recognizes Spanish and English First-to objectives", () => {
  const { api } = createAppHarness();
  assert.equal(api.isCompetitiveChallenge({ REQUISITO: "(Primero en) Construye una maravilla." }), true);
  assert.equal(api.isCompetitiveChallenge({ DESCRIPCION_EN: "(First to) Build 7 Wonders." }), true);
  assert.equal(api.isCompetitiveChallenge({ REQUISITO: "Completa cuatro triunfos mayores." }), false);
  assert.deepEqual(
    Array.from(api.getPlanCriticalTypes({
      ERA: "ANTIGÜEDAD",
      REQUISITO_EN: "(First to) Build 7 Wonders."
    }, "ANTIGÜEDAD")),
    ["era", "competitive"]
  );
  assert.deepEqual(
    Array.from(api.getPlanCriticalTypes({ ERA: "TODAS", DESCRIPCION: "(Primero en) ..." }, "ANTIGÜEDAD")),
    ["competitive"]
  );
});

test("recent-completion controls are enabled only for completed status and clear on exit", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const control = html.match(/<label\b(?=[^>]*id="activity-filter-control")[^>]*>/);
  assert.ok(control, "recent-completion filter control should exist");
  assert.match(control[0], /\shidden(?:\s|>)/, "control should start hidden");

  const { api } = createAppHarness();
  assert.equal(api.shouldShowRecentCompletionFilter(""), false);
  assert.equal(api.shouldShowRecentCompletionFilter("pending"), false);
  assert.equal(api.shouldShowRecentCompletionFilter("completed"), true);
  assert.equal(api.getEffectiveCompletionActivity("", "today"), "");
  assert.equal(api.getEffectiveCompletionActivity("pending", "7days"), "");
  assert.equal(api.getEffectiveCompletionActivity("completed", "today"), "today");

  api.state.catalog = [
    { ID: "DONE-TODAY", CATEGORIA: "CIVILIZACION", ERA: "ANTIGÜEDAD" },
    { ID: "DONE-OLD", CATEGORIA: "CIVILIZACION", ERA: "ANTIGÜEDAD" },
    { ID: "PENDING", CATEGORIA: "CIVILIZACION", ERA: "ANTIGÜEDAD" }
  ];
  const today = api.getLocalDateKey();
  const oldDate = new Date();
  oldDate.setDate(oldDate.getDate() - 8);
  api.state.progressMap = new Map([
    ["DONE-TODAY", { estado: true, fecha_completado: today }],
    ["DONE-OLD", { estado: true, fecha_completado: api.getLocalDateKey(oldDate) }],
    ["PENDING", { estado: false, fecha_completado: today }]
  ]);
  api.state.filters = {
    search: "",
    categoria: "",
    era: "",
    origen: "",
    estado: "completed",
    soloMeta: false,
    soloNotas: false,
    actividad: "today"
  };
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["DONE-TODAY"]);

  api.setStatusFilter("");
  assert.equal(api.state.filters.actividad, "");
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), [
    "DONE-OLD", "DONE-TODAY", "PENDING"
  ]);
  api.state.filters.actividad = "today";
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), [
    "DONE-OLD", "DONE-TODAY", "PENDING"
  ], "a stale activity filter must not affect the all-status listing");

  api.setStatusFilter("pending");
  assert.equal(api.state.filters.actividad, "");
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["PENDING"]);
  api.state.filters.actividad = "today";
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["PENDING"]);
});

test("notes and recent-completion filters combine with search, category, and status", () => {
  const { api } = createAppHarness();
  const dateOffset = days => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return api.getLocalDateKey(date);
  };
  api.state.catalog = [
    { ID: "TEST-01", CATEGORIA: "CIVILIZACION", REQUISITO: "needle one", ERA: "ANTIGÜEDAD" },
    { ID: "TEST-02", CATEGORIA: "CIVILIZACION", REQUISITO: "needle two", ERA: "ANTIGÜEDAD" },
    { ID: "TEST-03", CATEGORIA: "MARAVILLAS", REQUISITO: "needle three", ERA: "ANTIGÜEDAD" },
    { ID: "TEST-04", CATEGORIA: "CIVILIZACION", REQUISITO: "needle four", ERA: "ANTIGÜEDAD" },
    { ID: "TEST-05", CATEGORIA: "CIVILIZACION", REQUISITO: "needle five", ERA: "ANTIGÜEDAD" }
  ];
  api.state.progressMap = new Map([
    ["TEST-01", { estado: true, fecha_completado: dateOffset(0), notas: "needle today" }],
    ["TEST-02", { estado: true, fecha_completado: dateOffset(-6), notas: "needle this week" }],
    ["TEST-03", { estado: true, fecha_completado: dateOffset(-8), notas: "needle older" }],
    ["TEST-04", { estado: false, fecha_completado: dateOffset(0), notas: "needle pending" }],
    ["TEST-05", { estado: true, fecha_completado: dateOffset(-1), notas: "   " }]
  ]);
  api.state.filters = {
    search: "needle",
    categoria: "",
    era: "",
    origen: "",
    estado: "completed",
    soloMeta: false,
    soloNotas: true,
    actividad: ""
  };

  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), [
    "TEST-01", "TEST-02", "TEST-03"
  ]);
  api.state.filters.actividad = "today";
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["TEST-01"]);
  api.state.filters.actividad = "7days";
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["TEST-01", "TEST-02"]);
  api.state.filters.soloNotas = false;
  api.state.filters.categoria = "CIVILIZACION";
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), [
    "TEST-01", "TEST-02", "TEST-05"
  ]);
});

test("base-game collection filters progress and recommendations without changing saved DLC progress", () => {
  const { api, values } = createAppHarness();
  api.state.catalog = [
    { ID: "BASE-DONE", CATEGORIA: "TUTORIALES", ORIGEN: "BASE", XP: 10, ERA: "ANTIGÜEDAD" },
    { ID: "BASE-PENDING", CATEGORIA: "TUTORIALES", ORIGEN: "BASE", XP: 20, ERA: "ANTIGÜEDAD" },
    { ID: "DLC-DONE", CATEGORIA: "TUTORIALES", ORIGEN: "DLC", XP: 90, ERA: "ANTIGÜEDAD" }
  ];
  api.state.progressMap = new Map([
    ["BASE-DONE", { estado: false, notas: "" }],
    ["BASE-PENDING", { estado: false, notas: "" }],
    ["DLC-DONE", { estado: true, fecha_completado: "2026-03-10", notas: "DLC note" }]
  ]);
  const savedProgressBefore = JSON.stringify(Object.fromEntries(api.state.progressMap));

  api.setCollectionMode("base");
  const baseChallenges = Array.from(api.getActiveChallenges());
  const baseStats = api.calculateCollectionStats(baseChallenges, { today: "2026-03-10" });
  assert.deepEqual(baseChallenges.map(challenge => challenge.ID), ["BASE-DONE", "BASE-PENDING"]);
  assert.equal(baseStats.xp.total, 2);
  assert.equal(baseStats.xp.completed, 0);
  assert.equal(baseStats.xp.completionPercent, 0);
  assert.equal(baseStats.milestones.totalCivilizations, 0);
  const baseCatalogMilestones = api.calculateMilestoneStats(api.filterChallengesByCollection(challenges, "base"));
  const allCatalogMilestones = api.calculateMilestoneStats(challenges);
  assert.equal(baseCatalogMilestones.totalCivilizations, 30);
  assert.equal(baseCatalogMilestones.totalWonders, 30);
  assert.equal(allCatalogMilestones.totalCivilizations, 50);
  assert.equal(allCatalogMilestones.totalWonders, 50);
  assert.deepEqual(Array.from(api.getFiltered(), challenge => challenge.ID), ["BASE-DONE", "BASE-PENDING"]);
  assert.equal(api.state.progressMap.get("DLC-DONE").notas, "DLC note");
  assert.equal(api.state.progressMap.get("DLC-DONE").estado, true);
  assert.equal(values.get("civ7_collection_v1"), "base");
  assert.deepEqual(Object.keys(api.getSyncLocalSnapshot()), ["progress", "planner"]);
  assert.equal(JSON.stringify(Object.fromEntries(api.state.progressMap)), savedProgressBefore);

  const run = [];
  const add = (ID, CATEGORIA, SUBCATEGORIA, ERA, ORIGEN, EXTRA = {}) => {
    run.push({ ID, CATEGORIA, SUBCATEGORIA, ERA, ORIGEN, ESTADO: false, ...EXTRA });
  };
  add("LID-BASE-001", "Base Leader", "", "ANTIGÜEDAD", "BASE");
  add("LID-DLC-001", "DLC Leader", "", "ANTIGÜEDAD", "DLC");
  add("LID-DLC-002", "DLC Leader", "", "MODERNA", "DLC");
  for (const [era, suffix] of [["ANTIGÜEDAD", "101"], ["EXPLORACIÓN", "102"], ["MODERNA", "103"]]) {
    add(`CIV-${suffix}`, "CIVILIZACION", "Z BASE", era, "BASE", {
      SUBCATEGORIA_ES: "Z Base",
      SUBCATEGORIA_EN: "Z Base"
    });
    add(`MAR-${suffix}`, "MARAVILLAS", "Z BASE", era, "BASE");
    add(`CIV-${Number(suffix) + 100}`, "CIVILIZACION", "A DLC", era, "DLC", {
      SUBCATEGORIA_ES: "A DLC",
      SUBCATEGORIA_EN: "A DLC"
    });
    add(`MAR-${Number(suffix) + 100}`, "MARAVILLAS", "A DLC", era, "DLC");
  }
  const allSuggestion = api.suggestOptimalRun(run, ["Base Leader", "DLC Leader"]);
  const baseSuggestion = api.suggestOptimalRun(
    api.filterChallengesByCollection(run, "base"),
    ["Base Leader", "DLC Leader"]
  );
  assert.equal(allSuggestion.leader, "DLC Leader");
  assert.equal(baseSuggestion.leader, "Base Leader");
  for (const era of ["antiguedad", "exploracion", "moderna"]) {
    assert.equal(allSuggestion.civilizations[era].labelEn, "A DLC");
    assert.equal(baseSuggestion.civilizations[era].labelEn, "Z Base");
  }

  api.setCollectionMode("all");
  assert.equal(api.getActiveChallenges().length, 3);
  assert.equal(api.state.progressMap.get("DLC-DONE").notas, "DLC note");
  assert.equal(JSON.stringify(Object.fromEntries(api.state.progressMap)), savedProgressBefore);
});

test("collection XP totals accept only positive finite numeric rewards", () => {
  const { api } = createAppHarness();
  const records = [
    { ID: "BASE-1", ORIGEN: "BASE", XP: 50, ESTADO: true, FECHA_COMPLETADO: "2026-03-10" },
    { ID: "BASE-2", ORIGEN: "BASE", XP: 25, ESTADO: false },
    { ID: "DLC-1", ORIGEN: "DLC", XP: 75, ESTADO: true },
    { ID: "DLC-2", ORIGEN: "DLC", XP: "900", ESTADO: true },
    { ID: "INVALID-1", ORIGEN: "BASE", XP: 0, ESTADO: true },
    { ID: "INVALID-2", ORIGEN: "BASE", XP: -5, ESTADO: true },
    { ID: "INVALID-3", ORIGEN: "BASE", XP: Number.NaN, ESTADO: true },
    { ID: "INVALID-4", ORIGEN: "BASE", XP: Number.POSITIVE_INFINITY, ESTADO: true }
  ];

  const all = api.calculateXpStats(records);
  const base = api.calculateXpStats(api.filterChallengesByCollection(records, "base"));
  const zeroProgress = api.calculateXpStats(records.map(record => ({ ...record, ESTADO: false })));
  assert.equal(all.xpTotal, 150);
  assert.equal(all.xpEarned, 125);
  assert.equal(all.xpPercent, 83);
  assert.equal(all.completionPercent, 88);
  assert.equal(base.xpTotal, 75);
  assert.equal(base.xpEarned, 50);
  assert.equal(base.xpPercent, 67);
  assert.equal(base.completionPercent, 83);
  assert.equal(zeroProgress.xpEarned, 0);
  assert.equal(zeroProgress.xpPercent, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(api.calculateXpStats([]))), {
    xpEarned: 0,
    xpTotal: 0,
    xpPercent: 0,
    total: 0,
    completed: 0,
    completionPercent: 0,
    datedCompleted: 0,
    undatedCompleted: 0
  });
});

test("daily activity aggregates local dates, streaks, and months while ignoring missing or invalid dates", () => {
  const { api } = createAppHarness();
  const records = [
    { ID: "A", ESTADO: true, FECHA_COMPLETADO: "2026-03-10" },
    { ID: "B", ESTADO: true, FECHA_COMPLETADO: "2026-03-10" },
    { ID: "C", ESTADO: true, FECHA_COMPLETADO: "2026-03-09" },
    { ID: "D", ESTADO: true, FECHA_COMPLETADO: "2026-03-07" },
    { ID: "E", ESTADO: true, FECHA_COMPLETADO: "2026-03-01" },
    { ID: "F", ESTADO: true, FECHA_COMPLETADO: "2026-02-28" },
    { ID: "G", ESTADO: true, FECHA_COMPLETADO: "2026-03-12" },
    { ID: "H", ESTADO: true, FECHA_COMPLETADO: "2026-02-30" },
    { ID: "I", ESTADO: true, FECHA_COMPLETADO: "03/08/2026" },
    { ID: "J", ESTADO: true, FECHA_COMPLETADO: "" },
    { ID: "K", ESTADO: false, FECHA_COMPLETADO: "2026-03-10" }
  ];
  const activity = api.calculateActivityStats(records, {
    today: "2026-03-10",
    heatmapWeeks: 16,
    monthCount: 12
  });
  assert.equal(activity.datedCompletions, 7);
  assert.equal(activity.heatmap.length, 112);
  assert.equal(activity.heatmap.find(day => day.date === "2026-03-10").count, 2);
  assert.equal(activity.currentStreak, 2);
  assert.equal(activity.bestStreak, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(activity.mostProductiveDay)), { date: "2026-03-10", count: 2 });
  assert.equal(activity.months.find(month => month.month === "2026-03").count, 5);
  assert.equal(activity.months.find(month => month.month === "2026-02").count, 1);
  assert.equal(api.calculateActivityStats([], { today: "2026-03-10" }).datedCompletions, 0);
  assert.equal(api.calculateActivityStats([], { today: "2026-03-10" }).bestStreak, 0);
  assert.deepEqual(Array.from(api.calculateActivityStats([], { today: "2026-03-10" }).months, month => month.count), Array(12).fill(0));
});

test("share-card data localizes metrics and recalculates era, XP, milestone, and collection totals", () => {
  const { api } = createAppHarness();
  const fixture = [
    { ID: "LID-BASE-001", CATEGORIA: "Leader A", ORIGEN: "BASE", ERA: "ANTIGÜEDAD", XP: 10, ESTADO: true, FECHA_COMPLETADO: "2026-12-23" },
    { ID: "LID-BASE-002", CATEGORIA: "Leader A", ORIGEN: "BASE", ERA: "ANTIGÜEDAD", XP: 20, ESTADO: true, FECHA_COMPLETADO: "2026-12-22" },
    { ID: "CIV-901", CATEGORIA: "CIVILIZACION", ORIGEN: "BASE", ERA: "ANTIGÜEDAD", ESTADO: true, FECHA_COMPLETADO: "2026-12-23" },
    { ID: "MAR-901", CATEGORIA: "MARAVILLAS", ORIGEN: "BASE", ERA: "ANTIGÜEDAD", XP: 50, ESTADO: true, FECHA_COMPLETADO: "2026-12-23" },
    { ID: "CIV-902", CATEGORIA: "CIVILIZACION", ORIGEN: "BASE", ERA: "EXPLORACIÓN", ESTADO: false },
    { ID: "MAR-902", CATEGORIA: "MARAVILLAS", ORIGEN: "BASE", ERA: "EXPLORACIÓN", XP: 0, ESTADO: true, FECHA_COMPLETADO: "2026-12-21" },
    { ID: "LID-DLC-001", CATEGORIA: "Leader DLC", ORIGEN: "DLC", ERA: "MODERNA", XP: 100, ESTADO: false },
    { ID: "CIV-903", CATEGORIA: "CIVILIZACION", ORIGEN: "DLC", ERA: "MODERNA", ESTADO: true, FECHA_COMPLETADO: "2026-12-22" },
    { ID: "MAR-903", CATEGORIA: "MARAVILLAS", ORIGEN: "DLC", ERA: "MODERNA", XP: 75, ESTADO: false }
  ];
  const allEs = api.buildShareCardData(fixture, {
    lang: "es",
    collectionMode: "all",
    today: "2026-12-23"
  });
  const baseEs = api.buildShareCardData(fixture, {
    lang: "es",
    collectionMode: "base",
    today: "2026-12-23"
  });
  const allEn = api.buildShareCardData(fixture, {
    lang: "en",
    collectionMode: "all",
    today: "2026-12-23"
  });
  const baseEn = api.buildShareCardData(fixture, {
    lang: "en",
    collectionMode: "base",
    today: "2026-12-23"
  });

  assert.equal(allEs.title, "Civ VII · Desafíos");
  assert.equal(allEs.collection, "Colección completa (Base + DLC)");
  assert.equal(baseEs.collection, "Solo juego base");
  assert.equal(allEs.filename, "civ7-tracker-progress-2026-12-23.png");
  assert.equal(allEs.footer, "jjaygue.github.io/civ7-tracker");
  assert.deepEqual(JSON.parse(JSON.stringify(allEs.progress)), { completed: 6, total: 9, percent: 67 });
  assert.deepEqual(JSON.parse(JSON.stringify(baseEs.progress)), { completed: 5, total: 6, percent: 83 });
  assert.deepEqual(JSON.parse(JSON.stringify(allEs.xp)), { earned: 80, total: 255, percent: 31 });
  assert.deepEqual(JSON.parse(JSON.stringify(baseEs.xp)), { earned: 80, total: 80, percent: 100 });
  assert.deepEqual(
    Array.from(allEs.eras, era => [era.key, era.label, era.completed, era.total, era.percent]),
    [
      ["antiguedad", "Antigüedad", 4, 4, 100],
      ["exploracion", "Exploración", 1, 2, 50],
      ["moderna", "Moderna", 1, 3, 33],
      ["todas", "Todas", 6, 9, 67]
    ]
  );
  assert.deepEqual(
    Array.from(baseEs.eras, era => [era.key, era.completed, era.total, era.percent]),
    [
      ["antiguedad", 4, 4, 100],
      ["exploracion", 1, 2, 50],
      ["moderna", 0, 0, 0],
      ["todas", 5, 6, 83]
    ]
  );
  assert.equal(allEs.milestones.completedCategories, 1);
  assert.equal(allEs.milestones.totalCategories, 4);
  assert.equal(baseEs.milestones.completedCategories, 2);
  assert.equal(baseEs.milestones.totalCategories, 3);
  assert.equal(allEs.milestones.completedCivilizations, 2);
  assert.equal(allEs.milestones.totalCivilizations, 3);
  assert.equal(baseEs.milestones.completedWonders, 2);
  assert.equal(baseEs.milestones.totalWonders, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(allEs.streaks)), { current: 3, best: 3 });
  assert.equal(allEn.title, "Civ VII · Challenges");
  assert.equal(allEn.collection, "Full collection (Base + DLC)");
  assert.equal(baseEn.collection, "Base game only");
  assert.equal(allEn.labels.eraNames.antiguedad, "Antiquity");
  assert.equal(allEn.labels.categories, "Categories/leaders at 100%");
  assert.equal(baseEn.labels.streakSummary, "Current / best streak");
});

test("changelog notice is versioned, quiet for first visits, and excluded from sync payload", () => {
  const { api: returningApi, values: returningValues } = createAppHarness({
    civ7_local_progress_v1: JSON.stringify({ "KNOWN-001": { estado: true } }),
    civ7_changelog_seen_v1: "2026-12-22.2"
  });
  assert.equal(returningApi.shouldShowChangelogNotice({
    storedVersion: "2026-12-22.2",
    currentVersion: returningApi.APP_CHANGELOG_VERSION,
    hasPriorProgress: true
  }), true);
  assert.equal(returningApi.shouldShowChangelogNotice({
    storedVersion: returningApi.APP_CHANGELOG_VERSION,
    currentVersion: returningApi.APP_CHANGELOG_VERSION,
    hasPriorProgress: true
  }), false);
  assert.equal(returningApi.shouldShowChangelogNotice({
    storedVersion: "",
    currentVersion: returningApi.APP_CHANGELOG_VERSION,
    hasPriorProgress: false
  }), false);

  assert.equal(returningApi.initializeChangelogNotice(), true);
  assert.equal(returningValues.get("civ7_changelog_seen_v1"), "2026-12-22.2");
  assert.equal(returningApi.recordCurrentChangelogVersion(), true);
  assert.equal(returningValues.get("civ7_changelog_seen_v1"), returningApi.APP_CHANGELOG_VERSION);
  assert.deepEqual(Object.keys(returningApi.getSyncLocalSnapshot()), ["progress", "planner"]);

  const { api: newUserApi, values: newUserValues } = createAppHarness();
  assert.equal(newUserApi.initializeChangelogNotice(), false);
  assert.equal(newUserValues.get("civ7_changelog_seen_v1"), newUserApi.APP_CHANGELOG_VERSION);
  assert.deepEqual(Object.keys(newUserApi.getSyncLocalSnapshot()), ["progress", "planner"]);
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
