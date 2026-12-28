import { BASE_GAME_UPDATE_LEADERS, FOUNDATION_ORDER } from "./constants.js";
import { normalizeAssetPath, normalizeText } from "./utils.js";
import { state } from "./state.js";
import { getSubcategoryDisplayName, pickLocalizedValue } from "./i18n.js";

export function isBaseChallenge(challenge) {
  if (isBaseGameUpdateLeader(challenge)) return true;
  const origin = normalizeText(challenge.ORIGEN);
  return origin === "base" || origin === "juego base" || origin === "base game";
}


export function isBaseGameUpdateLeader(challenge) {
  const category = normalizeText(challenge.CATEGORIA);
  const leaderKey = ["lider", "lideres", "leader", "leaders"].includes(category)
    ? normalizeText(challenge.SUBCATEGORIA)
    : category;
  return BASE_GAME_UPDATE_LEADERS.has(leaderKey);
}


export function isDlcChallenge(challenge) {
  if (isBaseGameUpdateLeader(challenge)) return false;
  const origin = normalizeText(challenge.ORIGEN);
  return origin === "dlc" || origin === "contenido descargable" || origin === "downloadable content";
}


export function getDlcPackIdForChallenge(challenge) {
  if (isBaseGameUpdateLeader(challenge)) return "";
  const category = normalizeText(challenge.CATEGORIA);
  const subcategory = normalizeText(challenge.SUBCATEGORIA);
  const isCivilization = category === "civilizacion" || category === "civilization";
  const isWonder = category === "maravillas" || category === "wonders";

  for (const pack of state.dlcPacks) {
    if (pack.leaders.some(leader => normalizeText(leader) === category)) return pack.id;
    if (isCivilization && pack.civilizations.some(civilization => normalizeText(civilization) === subcategory)) {
      return pack.id;
    }
    if (
      isWonder &&
      (
        pack.civilizations.some(civilization => normalizeText(civilization) === subcategory) ||
        pack.wonders.some(wonder => normalizeText(wonder) === subcategory)
      )
    ) {
      return pack.id;
    }
  }

  return state.dlcPacks.find(pack => pack.id === "other_dlc")?.id || "";
}


export function getDlcPackStats(challenges = state.catalog) {
  const stats = new Map(state.dlcPacks.map(pack => [pack.id, {
    pack,
    leaders: new Set(),
    civilizations: new Set(),
    wonders: new Set(),
    challenges: 0
  }]));

  for (const challenge of challenges) {
    if (!isDlcChallenge(challenge)) continue;
    const packStats = stats.get(getDlcPackIdForChallenge(challenge));
    if (!packStats) continue;

    packStats.challenges++;
    const category = normalizeText(challenge.CATEGORIA);
    const subcategory = normalizeText(challenge.SUBCATEGORIA);
    if (packStats.pack.leaders.some(leader => normalizeText(leader) === category)) {
      packStats.leaders.add(category);
    } else if (category === "civilizacion" || category === "civilization") {
      packStats.civilizations.add(subcategory);
    } else if (category === "maravillas" || category === "wonders") {
      packStats.wonders.add(subcategory);
    }
  }

  return [...stats.values()].map(item => ({
    ...item,
    leaders: item.leaders.size,
    civilizations: item.civilizations.size,
    wonders: item.wonders.size
  }));
}


export function getAvailableDlcPacks() {
  return getDlcPackStats().filter(pack => pack.challenges > 0);
}


export function getCollectionSummary(selection = state.enabledDlcPackIds, lang = state.lang) {
  if (selection === "base") return lang === "en" ? "Base game only" : "Solo juego base";
  if (selection === "all") return lang === "en" ? "Full collection (Base + DLC)" : "Colección completa (Base + DLC)";

  const enabledIds = selection && typeof selection.has === "function"
    ? selection
    : new Set(Array.isArray(selection) ? selection : []);
  const availablePacks = getAvailableDlcPacks();
  const activeCount = availablePacks.filter(pack => enabledIds.has(pack.pack.id)).length;
  if (!activeCount) return lang === "en" ? "Base game only" : "Solo juego base";
  if (activeCount === availablePacks.length) {
    return lang === "en" ? "Full collection (Base + DLC)" : "Colección completa (Base + DLC)";
  }
  return `Base + ${activeCount}/${availablePacks.length} ${lang === "en" ? "packs" : "packs"}`;
}


export function getCollectionStateMode() {
  const availablePacks = getAvailableDlcPacks();
  if (!availablePacks.length) return state.enabledDlcPackIds.size ? "all" : "base";
  const activeCount = availablePacks.filter(pack => state.enabledDlcPackIds.has(pack.pack.id)).length;
  if (!activeCount) return "base";
  return activeCount === availablePacks.length ? "all" : "custom";
}


export function getCollectionPackContent(pack) {
  const leaders = pack.leaders.map(leaderKey => {
    const category = state.categorias.find(item =>
      normalizeText(item.CATEGORIA) === normalizeText(leaderKey)
    );
    if (!category) return null;
    const name = state.lang === "en"
      ? category.CATEGORIA_EN || category.NAME_EN || category.CATEGORIA
      : category.CATEGORIA_ES || category.CATEGORIA;
    return {
      key: category.CATEGORIA,
      name: String(name).trim(),
      icon: normalizeAssetPath(category.ICONO)
    };
  }).filter(item => item && item.name);

  const civilizationKeys = new Set(pack.civilizations.map(normalizeText));
  const civilizations = new Map();
  const wonderKeys = new Set([
    ...pack.civilizations,
    ...pack.wonders
  ].map(normalizeText));
  const wonders = new Map();

  for (const challenge of state.catalog) {
    if (!isDlcChallenge(challenge)) continue;
    const category = normalizeText(challenge.CATEGORIA);
    const subcategory = normalizeText(challenge.SUBCATEGORIA);
    if (
      (category === "civilizacion" || category === "civilization") &&
      civilizationKeys.has(subcategory) &&
      !civilizations.has(subcategory)
    ) {
      civilizations.set(subcategory, {
        key: challenge.SUBCATEGORIA,
        name: getSubcategoryDisplayName(challenge),
        icon: normalizeAssetPath(resolveCivIcon(challenge))
      });
    } else if (
      (category === "maravillas" || category === "wonders") &&
      wonderKeys.has(subcategory) &&
      !wonders.has(subcategory)
    ) {
      const title = state.lang === "en"
        ? challenge.TITULO_EN || challenge.TITLE_EN || challenge.TITULO || challenge.SUBCATEGORIA_EN
        : challenge.TITULO_ES || challenge.TITULO || challenge.SUBCATEGORIA_ES || challenge.SUBCATEGORIA;
      wonders.set(subcategory, {
        key: challenge.ID,
        name: String(title || "").trim(),
        icon: normalizeAssetPath(challenge.ICONO) || normalizeAssetPath(resolveCivIcon(challenge))
      });
    }
  }

  return {
    leaders,
    civilizations: [...civilizations.values()],
    wonders: [...wonders.values()]
  };
}


export function allowsSubcategory(categoria) {
  const key = normalizeText(categoria);
  return key === "maravillas" || key === "civilizacion" || key === "wonders" || key === "civilization";
}


export function resolveTipo(categoria) {
  const key = normalizeText(categoria);
  const fromJson = state.tipoByCategory.get(key);
  if (fromJson === "FUNDACION" || fromJson === "LIDER") return fromJson;
  return FOUNDATION_ORDER.includes(key) ? "FUNDACION" : "LIDER";
}


export function extractReqPrefix(ch) {
  const req = pickLocalizedValue(ch.REQUISITO);
  const idx = req.indexOf(" - ");
  return idx > 0 ? req.slice(0, idx).trim() : "";
}


export function getLeaderName(ch) {
  const catKey = normalizeText(ch.CATEGORIA);
  if (catKey === "lideres" || catKey === "lider" || catKey === "leaders" || catKey === "leader") {
    return String(ch.SUBCATEGORIA || "").trim();
  }
  if (resolveTipo(ch.CATEGORIA) === "LIDER") {
    return String(ch.CATEGORIA || "").trim();
  }
  return "";
}


export function resolveCivIcon(challenge) {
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


export function getMergedChallenges() {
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
