import { ERA_ICONS, ERA_ORDER, PLAN_STORAGE_KEY } from "./constants.js";
import { compareIds, escapeHtml, normalizeAssetPath, normalizeEraKey, normalizeText } from "./utils.js";
import { els, notifySyncChange, runtime, state } from "./state.js";
import { getCategoryDisplayName, getChallengeDescription, getChallengeTitle, getEraDisplayName, getSubcategoryDisplayName, setSyncStatus, t } from "./i18n.js";
import { allowsSubcategory, extractReqPrefix, getLeaderName, resolveCivIcon } from "./data.js";
import { getActiveChallenges } from "./filters.js";
import { showStorageNotice } from "./storage.js";

export function loadSavedPlanConfig() {
  try {
    return JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}


export function savePlanConfig(cfg, source = runtime.applyingCloudState ? "cloud" : "local") {
  try {
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify({ ...cfg, onlyMeta: false }));
    notifySyncChange("civ7:local-plan-change", source);
  } catch {
    setSyncStatus("saveError", true);
    showStorageNotice("storageWriteError");
  }
}


export function getCivEraMap() {
  const civsByEra = {
    antiguedad: new Map(),
    exploracion: new Map(),
    moderna: new Map(),
    all: new Map()
  };

  for (const ch of getPlanAvailableChallenges(state.catalog, {
    packs: state.dlcPacks,
    enabledPackIds: state.enabledDlcPackIds
  })) {
    const cat = normalizeText(ch.CATEGORIA);
    const sub = String(ch.SUBCATEGORIA || "").trim();
    if (!sub) continue;
    if (!/^CIV-/.test(String(ch.ID || "")) ||
        (cat !== "civilizacion" && cat !== "civilization")) continue;
    const label = getSubcategoryDisplayName(ch) || sub;
    const eraKey = normalizeEraKey(ch.ERA);
    civsByEra.all.set(sub, label);
    if (eraKey === "antiguedad" || eraKey === "exploracion" || eraKey === "moderna") {
      civsByEra[eraKey].set(sub, label);
    }
  }
  return civsByEra;
}


function normalizePlannerName(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}


function getPlannerDlcContext(dlcConfig) {
  const packs = Array.isArray(dlcConfig)
    ? dlcConfig
    : dlcConfig?.packs || dlcConfig?.dlcPacks || [];
  const configuredEnabled = Array.isArray(dlcConfig)
    ? null
    : dlcConfig?.enabledPackIds ?? dlcConfig?.enabledDlcPackIds ?? dlcConfig?.activePackIds;
  const enabledPackIds = configuredEnabled == null
    ? new Set(packs.map(pack => pack.id))
    : new Set(
        configuredEnabled && typeof configuredEnabled.has === "function"
          ? [...configuredEnabled]
          : Array.isArray(configuredEnabled) ? configuredEnabled : []
      );
  return { packs, enabledPackIds, restrictDlc: packs.length > 0 || configuredEnabled != null };
}


function getPlannerPackId(challenge, packs) {
  const category = normalizePlannerName(challenge.CATEGORIA);
  const subcategory = normalizePlannerName(challenge.SUBCATEGORIA);
  for (const pack of packs) {
    const matchesLeader = pack.leaders.some(leader =>
      normalizePlannerName(leader) === category
    );
    const matchesCivilization = pack.civilizations.some(civilization =>
      normalizePlannerName(civilization) === subcategory
    );
    const matchesWonder = pack.wonders.some(wonder =>
      normalizePlannerName(wonder) === subcategory
    );
    if (matchesLeader || matchesCivilization || matchesWonder) return pack.id;
  }
  return packs.find(pack => pack.id === "other_dlc")?.id || "";
}


export function getPlanAvailableChallenges(challenges, dlcConfig) {
  const context = getPlannerDlcContext(dlcConfig);
  return (challenges || []).filter(challenge => {
    const origin = normalizePlannerName(challenge.ORIGEN);
    if (!["dlc", "contenido descargable", "downloadable content"].includes(origin)) return true;
    if (!context.restrictDlc) return true;
    const packId = getPlannerPackId(challenge, context.packs);
    return Boolean(packId && context.enabledPackIds.has(packId));
  });
}


function containsExactPlannerName(text, name) {
  const normalizedText = normalizePlannerName(text);
  const normalizedName = normalizePlannerName(name);
  return Boolean(normalizedName && ` ${normalizedText} `.includes(` ${normalizedName} `));
}


function getSelectedCivilizationKeys(selection = {}) {
  const values = [
    selection.civAnt,
    selection.civExp,
    selection.civMod,
    ...(Array.isArray(selection.civilizations) ? selection.civilizations : []),
    selection.civs?.antiquity,
    selection.civs?.exploration,
    selection.civs?.modern
  ];
  return new Set(values.filter(value => typeof value === "string" && value.trim())
    .map(normalizePlannerName));
}


function getVictoryTarget(selection = {}) {
  const value = normalizePlannerName(selection.victory ?? selection.victoryTarget ?? "any");
  if (["culture", "cultural"].includes(value)) return "cultural";
  if (["military", "militar"].includes(value)) return "military";
  if (["economic", "economica", "economico"].includes(value)) return "economic";
  if (["science", "scientific", "cientifica", "cientifico"].includes(value)) return "scientific";
  return "any";
}


function getChallengeVictoryType(challenge) {
  const text = normalizePlannerName([
    challenge.TITULO,
    challenge.TITULO_EN,
    challenge.REQUISITO,
    challenge.REQUISITO_EN
  ].join(" "));
  if (/\b(?:cultural|cultura)\b/.test(text)) return "cultural";
  if (/\b(?:military|militar)\b/.test(text)) return "military";
  if (/\b(?:economic|economica|economico)\b/.test(text)) return "economic";
  if (/\b(?:scientific|science|cientifica|cientifico|ciencia)\b/.test(text)) return "scientific";
  return "";
}


function plannerChallengeText(challenge) {
  return normalizePlannerName([
    challenge.TITULO,
    challenge.TITULO_EN,
    challenge.REQUISITO,
    challenge.REQUISITO_EN,
    challenge.DESCRIPCION,
    challenge.DESCRIPCION_EN
  ].join(" "));
}


function getFoundationMatchReason(challenge, context) {
  const category = String(challenge.ID || "").slice(0, 3);
  if (category !== "HAZ" && category !== "HIT") return "";
  const text = plannerChallengeText(challenge);
  const hasGameSelection = context.hasGameSelection;
  const challengeEra = normalizeEraKey(challenge.ERA);
  const startingEra = normalizeEraKey(context.selection.era || "");
  const eraIsAvailable = challengeEra === "todas" || !challengeEra ||
    !startingEra || startingEra === "todas" ||
    isEraOrLater(challengeEra, startingEra);
  const selectedEraIsRelevant = context.leaderSelected ||
    context.selectedCivilizationEras.has(challengeEra) ||
    (challengeEra === "exploracion" && context.selectedCivilizationEras.has("exploracion"));

  if (/\b(?:deidad|deity)\b/.test(text)) {
    return context.difficulty === "deity" && eraIsAvailable && selectedEraIsRelevant
      ? "deity"
      : "";
  }

  if (/\b(?:nivel 10|level 10)\b/.test(text)) {
    return context.leaderSelected ? "leader-level" : "";
  }

  if (/\b(?:every base game leader|cada lider del juego base)\b/.test(text)) {
    return context.selectedLeaderIsBase ? "base-leader" : "";
  }

  const isExplorationVictory = challengeEra === "exploracion" &&
    /\b(?:victoria|victory)\b/.test(text);
  if (isExplorationVictory) {
    return hasGameSelection && eraIsAvailable ? "exploration-victory" : "";
  }

  const isMajorTriumph = /\b(?:triunfos mayores?|major triumphs?)\b/.test(text);
  const isMinorTriumph = /\b(?:triunfos menores?|minor triumphs?)\b/.test(text);
  if (isMajorTriumph || isMinorTriumph) {
    if (!hasGameSelection || !eraIsAvailable) return "";
    if (/\b(?:lideres|leaders)\b/.test(text)) {
      return context.leaderSelected ? "leader-triumphs" : "";
    }
    if (/\b(?:civilizaciones|civilizations)\b/.test(text)) {
      return context.selectedCivilizationKeys.size ? "civilization-triumphs" : "";
    }
    return challengeEra === "todas" || selectedEraIsRelevant ? "age-triumphs" : "";
  }

  if (/\b(?:victorias|victory|victories)\b/.test(text) && hasGameSelection) {
    return "victory-count";
  }
  return "";
}


export function computeMatchPlan(challenges, dlcConfig, selection = {}, completedSet = new Set()) {
  const availableChallenges = getPlanAvailableChallenges(challenges, dlcConfig);
  const completed = completedSet && typeof completedSet.has === "function"
    ? completedSet
    : new Set(Array.isArray(completedSet) ? completedSet : []);
  const onlyPending = selection.onlyPending !== false;
  const leaderKey = normalizePlannerName(selection.leader || "");
  const selectedCivilizationKeys = getSelectedCivilizationKeys(selection);
  const difficulty = ["deity", "deidad"].includes(normalizePlannerName(selection.difficulty))
    ? "deity"
    : "any";
  const victory = getVictoryTarget(selection);
  const leaderRecord = availableChallenges.find(challenge =>
    /^LID-/.test(String(challenge.ID || "")) &&
    normalizePlannerName(challenge.CATEGORIA) === leaderKey
  );
  const leaderSelected = Boolean(leaderKey && leaderRecord);
  const selectedCivilizationRecords = availableChallenges.filter(challenge =>
    /^CIV-/.test(String(challenge.ID || "")) &&
    selectedCivilizationKeys.has(normalizePlannerName(challenge.SUBCATEGORIA))
  );
  const selectedCivilizationEras = new Set(selectedCivilizationRecords
    .map(challenge => normalizeEraKey(challenge.ERA)));
  const selectedLeaderIsBase = Boolean(leaderRecord &&
    ["base", "juego base", "base game"].includes(normalizePlannerName(leaderRecord.ORIGEN)));
  const hasGameSelection = leaderSelected || selectedCivilizationKeys.size > 0 ||
    difficulty === "deity" || victory !== "any";
  const context = {
    selection,
    difficulty,
    victory,
    leaderSelected,
    selectedLeaderIsBase,
    selectedCivilizationKeys,
    selectedCivilizationEras,
    hasGameSelection
  };
  const directMatches = {
    leader: new Map(),
    civilizations: new Map(),
    wonders: new Map()
  };
  const directIds = new Set();
  const addDirect = (group, challenge) => {
    const id = String(challenge.ID || "");
    if (!id || directIds.has(id)) return;
    directIds.add(id);
    directMatches[group].set(id, challenge);
  };

  for (const challenge of availableChallenges) {
    const id = String(challenge.ID || "");
    if (/^LID-/.test(id) && leaderSelected &&
        normalizePlannerName(challenge.CATEGORIA) === leaderKey) {
      const specialSlot = id.match(/-(05[1-6]|05[7-9]|060|061)$/)?.[1] || "";
      if (["057", "058", "059", "060"].includes(specialSlot) && victory !== "any" &&
          getChallengeVictoryType(challenge) !== victory) continue;
      if (specialSlot === "061" && difficulty !== "deity") continue;
      addDirect("leader", challenge);
      continue;
    }
    if (/^CIV-/.test(id) && selectedCivilizationKeys.has(normalizePlannerName(challenge.SUBCATEGORIA))) {
      addDirect("civilizations", challenge);
    }
  }

  const selectedCivilizationAliases = new Set();
  for (const challenge of selectedCivilizationRecords) {
    const names = [
      challenge.SUBCATEGORIA,
      challenge.SUBCATEGORIA_ES,
      challenge.SUBCATEGORY_ES,
      challenge.SUBCATEGORIA_EN,
      challenge.SUBCATEGORY_EN
    ];
    const spanishName = String(challenge.REQUISITO || "").match(/\bComo\s+([^,]+)/i)?.[1];
    const englishName = String(challenge.REQUISITO_EN || "").match(/^(.+?)\s+-\s+/)?.[1];
    names.push(spanishName, englishName);
    for (const name of names) {
      const normalized = normalizePlannerName(name);
      if (normalized) selectedCivilizationAliases.add(normalized);
    }
  }

  if (selectedCivilizationAliases.size) {
    for (const challenge of availableChallenges) {
      if (!/^MAR-/.test(String(challenge.ID || ""))) continue;
      const requirement = `${challenge.REQUISITO || ""} ${challenge.REQUISITO_EN || ""}`;
      if ([...selectedCivilizationAliases].some(alias =>
        containsExactPlannerName(requirement, alias)
      )) {
        addDirect("wonders", challenge);
      }
    }
  }

  const indirectMatches = new Map();
  for (const challenge of availableChallenges) {
    const challengeId = String(challenge.ID || "");
    if (!/^(?:HAZ|HIT)-/.test(challengeId) || directIds.has(challengeId)) continue;
    if (selection.includeMilestones === false && challengeId.startsWith("HIT-")) continue;
    const reason = getFoundationMatchReason(challenge, context);
    if (reason) indirectMatches.set(challengeId, { challenge, reason });
  }

  const onlyMeta = Boolean(selection.onlyMeta);
  const onlyCritical = Boolean(selection.onlyCritical);
  const isVisible = challenge =>
    (!onlyMeta || Boolean(challenge.ES_META)) &&
    (!onlyCritical || getPlanCriticalTypes(challenge, selection.era || "").length > 0);
  const isCompleted = challenge => completed.has(String(challenge.ID));
  const present = challenge => !onlyPending || !isCompleted(challenge);
  const toItem = (challenge, group, reason = "") => ({
    ...challenge,
    plannerCompleted: isCompleted(challenge),
    plannerGroup: group,
    plannerReason: reason,
    plannerSpecial: group === "leader" && /-05[1-6]$/.test(String(challenge.ID || ""))
  });
  const direct = Object.fromEntries(Object.entries(directMatches).map(([group, matches]) => [
    group,
    [...matches.values()]
      .filter(challenge => isVisible(challenge) && present(challenge))
      .sort(compareIds)
      .map(challenge => toItem(challenge, group))
  ]));
  const indirect = [...indirectMatches.values()]
    .filter(({ challenge }) => isVisible(challenge) && present(challenge))
    .sort((a, b) => compareIds(a.challenge, b.challenge))
    .map(({ challenge, reason }) => toItem(challenge, "indirect", reason));

  const directAll = Object.values(directMatches).flatMap(matches => [...matches.values()])
    .filter(isVisible);
  const indirectAll = [...indirectMatches.values()]
    .filter(({ challenge }) => isVisible(challenge))
    .map(({ challenge }) => challenge);
  const pendingDirect = directAll.filter(challenge => !isCompleted(challenge));
  const pendingAll = [...pendingDirect, ...indirectAll.filter(challenge => !isCompleted(challenge))];
  const sumXp = records => records.reduce((sum, challenge) =>
    sum + (Number.isFinite(challenge.XP) && challenge.XP > 0 ? challenge.XP : 0), 0);
  const items = [...direct.leader, ...direct.civilizations, ...direct.wonders, ...indirect];

  return {
    direct,
    indirect,
    items,
    directPendingCount: pendingDirect.length,
    directXpPotential: sumXp(pendingDirect),
    pendingCount: pendingAll.length,
    xpPotential: sumXp(pendingAll)
  };
}


export function populateRunSelectors() {
  if (!els.planLeader) return;
  const tr = t();
  const locale = state.lang === "en" ? "en" : "es";
  const saved = loadSavedPlanConfig() || {};
  const isUpdatedConfig = typeof saved.onlyPending === "boolean";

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
  if (els.planDifficulty) {
    els.planDifficulty.value = ["any", "deity"].includes(saved.difficulty)
      ? saved.difficulty
      : "any";
  }
  if (els.planVictory) {
    els.planVictory.value = ["any", "cultural", "military", "economic", "scientific"].includes(saved.victory)
      ? saved.victory
      : "any";
  }
  if (els.planOnlyPending) {
    els.planOnlyPending.checked = saved.onlyPending !== false;
  }
  if (els.planIncludeMilestones) {
    els.planIncludeMilestones.checked = isUpdatedConfig
      ? saved.includeMilestones !== false
      : true;
  }
  if (els.planOnlyCritical) {
    els.planOnlyCritical.checked = Boolean(saved.onlyCritical);
  }
}


export function isEraOrLater(challengeEra, selectedEra) {
  const selKey = normalizeEraKey(selectedEra);
  if (selKey === "todas") return true;

  const chKey = normalizeEraKey(challengeEra);
  if (chKey === "todas") return true;

  const selIdx = ERA_ORDER.indexOf(selKey);
  const chIdx = ERA_ORDER.indexOf(chKey);
  if (selIdx === -1 || chIdx === -1) return chKey === selKey;

  return chIdx >= selIdx;
}


export function isCompetitiveChallenge(challenge) {
  const text = normalizeText([
    challenge?.DESCRIPCION,
    challenge?.DESCRIPCION_EN,
    challenge?.REQUISITO,
    challenge?.REQUISITO_EN
  ].join(" "));
  return /\b(?:primero\s+en|first\s+to)\b/.test(text);
}


export function getPlanCriticalTypes(challenge, selectedEra) {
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


export function sumPendingXP(challenges) {
  return challenges.reduce((total, challenge) => {
    if (challenge.ESTADO || typeof challenge.XP !== "number" || !Number.isFinite(challenge.XP) || challenge.XP <= 0) {
      return total;
    }
    return total + challenge.XP;
  }, 0);
}


export function compareSuggestionCandidates(a, b) {
  return b.pendingCount - a.pendingCount ||
    b.xp - a.xp ||
    normalizeText(a.name).localeCompare(normalizeText(b.name), "en") ||
    String(a.id).localeCompare(String(b.id), "en", { numeric: true, sensitivity: "base" });
}


export function suggestOptimalRun(challenges, leaderCategoryKeys = [], { includeMilestones = false } = {}) {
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


export function buildRunGroups({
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


export function getPlanItemIcon(ch) {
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


export function syncPlanCivVisibility() {
  for (const select of [els.planCivAnt, els.planCivExp, els.planCivMod]) {
    const wrap = select?.closest(".plan-field");
    if (wrap) {
      wrap.classList.remove("is-hidden");
      wrap.style.display = "";
    }
  }
}


export function renderRunGroups() {
  if (!els.planList) return;
  syncPlanCivVisibility();
  const cfg = {
    leader: els.planLeader?.value || "",
    era: els.planEra?.value || "",
    civAnt: els.planCivAnt?.value || "",
    civExp: els.planCivExp?.value || "",
    civMod: els.planCivMod?.value || "",
    difficulty: els.planDifficulty?.value || "any",
    victory: els.planVictory?.value || "any",
    onlyPending: els.planOnlyPending ? Boolean(els.planOnlyPending.checked) : true,
    onlyMeta: false,
    includeMilestones: els.planIncludeMilestones ? Boolean(els.planIncludeMilestones.checked) : true,
    onlyCritical: Boolean(els.planOnlyCritical?.checked)
  };
  savePlanConfig(cfg);

  const completedIds = new Set([...state.progressMap]
    .filter(([, progress]) => progress?.estado)
    .map(([id]) => id));
  const planChallenges = state.catalog.map(challenge => ({
    ...challenge,
    ES_META: Boolean(state.progressMap.get(String(challenge.ID))?.es_meta)
  }));
  const matchPlan = computeMatchPlan(
    planChallenges,
    { packs: state.dlcPacks, enabledPackIds: state.enabledDlcPackIds },
    cfg,
    completedIds
  );
  const tr = t();
  const activeChallenges = getPlanAvailableChallenges(state.catalog, {
    packs: state.dlcPacks,
    enabledPackIds: state.enabledDlcPackIds
  });
  if (els.planTotalCount) {
    els.planTotalCount.textContent = tr.planTotalLabel(matchPlan.pendingCount);
    els.planTotalCount.hidden = false;
  }

  const selectedLeader = activeChallenges.find(challenge =>
    /^LID-/.test(String(challenge.ID || "")) &&
    normalizePlannerName(challenge.CATEGORIA) === normalizePlannerName(cfg.leader)
  );
  const selectedCivs = [cfg.civAnt, cfg.civExp, cfg.civMod]
    .map(key => activeChallenges.find(challenge =>
      /^CIV-/.test(String(challenge.ID || "")) &&
      normalizePlannerName(challenge.SUBCATEGORIA) === normalizePlannerName(key)
    ))
    .filter(Boolean)
    .map(challenge => getSubcategoryDisplayName(challenge));
  const selectedLabels = [
    selectedLeader ? getCategoryDisplayName(selectedLeader.CATEGORIA) : "",
    ...selectedCivs,
    cfg.difficulty === "deity" ? tr.planDeity : "",
    cfg.victory !== "any" ? tr[`planVictory${cfg.victory[0].toUpperCase()}${cfg.victory.slice(1)}`] : ""
  ].filter(Boolean);
  if (els.planSummary) {
    els.planSummary.textContent = tr.planSummary(
      selectedLabels.join(" · ") || tr.planAnySelection,
      matchPlan.directPendingCount,
      matchPlan.directXpPotential,
      matchPlan.pendingCount,
      matchPlan.xpPotential
    );
  }

  const groups = [
    {
      key: "leader",
      title: tr.planGroups.leader,
      items: matchPlan.direct.leader,
      emptyHint: cfg.leader ? tr.noMatches : tr.planSelectLeaderHint
    },
    {
      key: "civ",
      title: tr.planGroups.civ,
      items: matchPlan.direct.civilizations,
      emptyHint: cfg.civAnt || cfg.civExp || cfg.civMod ? tr.noMatches : tr.planSelectCivHint
    },
    {
      key: "wonders",
      title: tr.planGroups.wonders,
      items: matchPlan.direct.wonders,
      emptyHint: cfg.civAnt || cfg.civExp || cfg.civMod ? tr.noMatches : tr.planSelectCivWondersHint
    },
    {
      key: "compatible",
      title: tr.planGroups.compatible,
      items: matchPlan.indirect,
      emptyHint: tr.planNoCompatible
    }
  ];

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
            .map(type => `<span class="plan-critical-badge plan-critical-badge--${type}">${escapeHtml(type === "era" ? tr.planEraSensitive : tr.planCompetitive)}</span>`)
            .join("");
          const specialBadge = ch.plannerSpecial
            ? `<span class="plan-special-badge">${escapeHtml(tr.planSpecialBadge)}</span>`
            : "";
          const indirectBadge = ch.plannerReason
            ? `<span class="plan-indirect-badge">${escapeHtml(tr.planIndirectBadge)}</span>`
            : "";

          return `
            <li class="plan-item ${ch.plannerCompleted ? "is-done" : ""}">
              <label class="plan-item-check">
                <input type="checkbox" data-plan-id="${escapeHtml(ch.ID)}" ${ch.plannerCompleted ? "checked" : ""} aria-label="${escapeHtml(tr.toggleLabel(ch.ID))}" />
              </label>
              ${iconHtml}
              <div class="plan-item-body">
                <div class="plan-item-head">
                  <strong>${escapeHtml(ch.ID)}${star}</strong>
                  ${eraBadge}
                  ${specialBadge}
                  ${indirectBadge}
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


export function getLeaderCategoryKeys() {
  return [...state.tipoByCategory.entries()]
    .filter(([, type]) => type === "LIDER")
    .map(([category]) => category);
}


export function renderPlanSuggestion(suggestion, unavailable = false) {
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


export function applyOptimalRunSuggestion() {
  runtime.runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
    includeMilestones: Boolean(els.planIncludeMilestones?.checked)
  });
  if (!runtime.runSuggestion) {
    renderPlanSuggestion(null);
    return;
  }

  populateRunSelectors();
  const values = [
    [els.planLeader, runtime.runSuggestion.leader],
    [els.planCivAnt, runtime.runSuggestion.civilizations.antiguedad.subcategory],
    [els.planCivExp, runtime.runSuggestion.civilizations.exploracion.subcategory],
    [els.planCivMod, runtime.runSuggestion.civilizations.moderna.subcategory]
  ];
  if (values.some(([select, value]) => !select || ![...select.options].some(option => option.value === value))) {
    runtime.runSuggestion = null;
    renderPlanSuggestion(null, true);
    return;
  }

  els.planEra.value = "ANTIGÜEDAD";
  values.forEach(([select, value]) => { select.value = value; });
  if (els.planOnlyCritical) els.planOnlyCritical.checked = false;
  renderRunGroups();
  renderPlanSuggestion(runtime.runSuggestion);
}

/* --- EVENTS --- */
