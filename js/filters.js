import { compareIds, getDateKeyDayNumber, getLocalDateKey, normalizeEraKey, normalizeText } from "./utils.js";
import { state } from "./state.js";
import { I18N, getCategoryDisplayName, getChallengeDescription, getChallengeTitle, getEraDisplayName, getOriginDisplayName, getSubcategoryDisplayName } from "./i18n.js";
import { getDlcPackIdForChallenge, getMergedChallenges, isBaseChallenge, isDlcChallenge } from "./data.js";

export function matchesCompletionActivity(challenge, period, today = getLocalDateKey()) {
  if (!period) return true;
  if (!challenge.ESTADO) return false;
  const completedDay = getDateKeyDayNumber(challenge.FECHA_COMPLETADO);
  const todayDay = getDateKeyDayNumber(today);
  if (!Number.isFinite(completedDay) || !Number.isFinite(todayDay)) return false;
  if (period === "today") return completedDay === todayDay;
  if (period === "7days") return completedDay <= todayDay && completedDay >= todayDay - 6;
  return false;
}


export function shouldShowRecentCompletionFilter(status) {
  return status === "completed";
}


export function getEffectiveCompletionActivity(status, activity) {
  return shouldShowRecentCompletionFilter(status) ? activity : "";
}


export function setStatusFilter(status) {
  state.filters.estado = status;
  if (!shouldShowRecentCompletionFilter(status)) {
    state.filters.actividad = "";
  }
}


export function filterChallengesByCollection(challenges, selection = "all") {
  if (selection === "all") return challenges.slice();
  if (selection === "base") return challenges.filter(isBaseChallenge);

  const enabledIds = selection && typeof selection.has === "function"
    ? selection
    : new Set(Array.isArray(selection) ? selection : []);
  return challenges.filter(challenge => {
    if (!isDlcChallenge(challenge)) return true;
    const packId = getDlcPackIdForChallenge(challenge);
    return Boolean(packId && enabledIds.has(packId));
  });
}


export function hasActiveFilters() {
  const f = state.filters;
  return Boolean(
    f.search.trim() || f.categoria || f.era || f.origen || f.estado ||
    getEffectiveCompletionActivity(f.estado, f.actividad)
  );
}

/* --- STORAGE --- */

export function getActiveChallenges() {
  return filterChallengesByCollection(getMergedChallenges(), state.enabledDlcPackIds);
}

/* --- I18N --- */

export function sortFilteredChallenges(items) {
  return [...items].sort(compareIds);
}


export function matchesOrigin(challenge, filterOrigin) {
  const want = normalizeText(filterOrigin);
  if (!want) return true;
  if (want === "base") return isBaseChallenge(challenge);
  if (want === "dlc") return isDlcChallenge(challenge);
  const val = normalizeText(challenge.ORIGEN);
  return val === want;
}


export function getFiltered() {
  const q = normalizeText(state.filters.search);
  const eraFilter = state.filters.era ? normalizeEraKey(state.filters.era) : "";
  const items = getActiveChallenges();

  const matched = items.filter(d => {
    if (state.filters.categoria && d.CATEGORIA !== state.filters.categoria) return false;
    if (eraFilter && normalizeEraKey(d.ERA || "TODAS") !== eraFilter) return false;
    if (!matchesOrigin(d, state.filters.origen)) return false;
    if (state.filters.estado === "completed" && !d.ESTADO) return false;
    if (state.filters.estado === "pending" && d.ESTADO) return false;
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
