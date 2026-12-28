import { APP_CHANGELOG_ENTRIES, APP_CHANGELOG_VERSION, CHANGELOG_STORAGE_KEY, ERA_ICONS, ERA_ORDER, FOUNDATION_ORDER, PAGE_SIZE, STORAGE_KEY } from "./constants.js";
import { escapeHtml, getLocalDateKey, normalizeAssetPath, normalizeEraKey, normalizeText } from "./utils.js";
import { desktopMedia, els, runtime, state } from "./state.js";
import { getCategoryDisplayName, getChallengeDescription, getChallengeRequirement, getChallengeTitle, getEraDisplayName, getOfficialChallengeTitle, getOriginDisplayName, getSubcategoryDisplayName, isPendingDlcTitle, setSyncStatus, t } from "./i18n.js";
import { allowsSubcategory, getCollectionPackContent, getDlcPackStats, isBaseChallenge, resolveCivIcon, resolveTipo } from "./data.js";
import { getActiveChallenges, getEffectiveCompletionActivity, getFiltered, shouldShowRecentCompletionFilter } from "./filters.js";
import { buildShareCardData, calculateCollectionStats, shouldShowChangelogNotice } from "./stats.js";
import { renderStorageNotice, showStorageNotice, updateEntry } from "./storage.js";
import { updateServiceWorkerBanner } from "./sw-update.js";

export function syncResponsiveControls() {
  const isDesktop = desktopMedia.matches;
  if (els.filtersToggle) {
    els.filtersToggle.hidden = isDesktop;
    els.filtersToggle.setAttribute("aria-expanded", String(isDesktop));
  }
  if (els.filterControls) els.filterControls.hidden = !isDesktop;
  const resetTarget = isDesktop ? els.searchRowMain : els.filterControls;
  if (resetTarget && els.btnReset?.parentElement !== resetTarget) {
    resetTarget.append(els.btnReset);
  }
}


export function updateFilterCount() {
  if (!els.filterCount) return;
  const filters = state.filters;
  const count = [
    filters.search.trim(),
    filters.categoria,
    filters.era,
    filters.origen,
    filters.estado,
    getEffectiveCompletionActivity(filters.estado, filters.actividad)
  ].filter(Boolean).length;
  els.filterCount.textContent = String(count);
  els.filterCount.setAttribute("aria-label", t().filterCountLabel(count));
}


export function renderCollectionPackContent(content) {
  const tr = t();
  const groups = [
    ["leaders", tr.collectionLeaders, content.leaders],
    ["civilizations", tr.collectionCivilizations, content.civilizations],
    ["wonders", tr.collectionWonders, content.wonders]
  ];

  return groups
    .filter(([, , items]) => items.length > 0)
    .map(([key, title, items]) => `
      <div class="collection-pack-content-group" data-pack-content-group="${key}">
        <span class="collection-pack-content-label">${escapeHtml(title)}</span>
        <div class="collection-pack-chips">
          ${items.map(item => `
            <span class="collection-pack-chip" title="${escapeHtml(item.name)}">
              ${item.icon ? `<img src="${escapeHtml(item.icon)}" alt="" loading="lazy" class="collection-pack-chip-icon" />` : ""}
              <span>${escapeHtml(item.name)}</span>
            </span>
          `).join("")}
        </div>
      </div>
    `)
    .join("");
}


export function renderCollectionPicker() {
  const tr = t();
  const stats = getDlcPackStats();
  const availablePacks = stats.filter(pack => pack.challenges > 0);
  const activeCount = availablePacks.filter(pack => state.enabledDlcPackIds.has(pack.pack.id)).length;
  const summary = availablePacks.length
    ? tr.collectionStateCount(activeCount, availablePacks.length)
    : tr.collectionStateBase;

  if (els.collectionSummary) els.collectionSummary.textContent = summary;
  if (els.collectionPicker) els.collectionPicker.setAttribute("aria-label", `${tr.collectionLabel}: ${summary}`);
  if (!els.collectionPackGroups) return;

  const groups = [
    ["collections", tr.collectionGroupMain],
    ["individual", tr.collectionGroupIndividual]
  ];
  els.collectionPackGroups.innerHTML = groups.map(([group, label]) => {
    const packs = stats.filter(item => item.pack.group === group && item.challenges > 0);
    if (!packs.length) return "";
    const rows = packs.map(item => {
      const packName = item.pack.name[state.lang] || item.pack.name.en;
      const checked = state.enabledDlcPackIds.has(item.pack.id);
      const packContent = renderCollectionPackContent(getCollectionPackContent(item.pack));
      const packTag = item.pack.tag?.[state.lang] || item.pack.period?.[state.lang] || "";
      return `
        <article class="collection-pack-option">
          <div class="collection-pack-heading">
            <label class="collection-pack-select">
              <input type="checkbox" data-dlc-pack="${escapeHtml(item.pack.id)}" ${checked ? "checked" : ""} />
              <strong class="collection-pack-title">${escapeHtml(packName)}</strong>
            </label>
            ${packTag ? `<span class="collection-pack-tag">${escapeHtml(packTag)}</span>` : ""}
            <span class="collection-pack-challenge-count">${escapeHtml(tr.collectionChallengeCount(item.challenges))}</span>
          </div>
          ${packContent}
        </article>
      `;
    }).join("");
    return `<fieldset class="collection-pack-group">
      <legend>${escapeHtml(label)}</legend>
      <div class="collection-pack-options">${rows}</div>
    </fieldset>`;
  }).join("");
}


export function drawShareCard(canvas, card) {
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


export function getSavedChangelogVersion() {
  try {
    return localStorage.getItem(CHANGELOG_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}


export function hasStoredProgressSnapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}


export function recordCurrentChangelogVersion() {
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


export function renderChangelogButton() {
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


export function initializeChangelogNotice() {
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


export function renderChangelog() {
  if (!els.changelogContent) return;
  const locale = state.lang === "en" ? "en" : "es";
  els.changelogContent.innerHTML = APP_CHANGELOG_ENTRIES.map(entry => {
    const [year, month, day] = entry.date.split("-").map(Number);
    const dateLabel = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC"
    }).format(new Date(Date.UTC(year, month - 1, day)));
    return `<article class="changelog-entry">
      <p class="changelog-entry-meta"><code>${escapeHtml(entry.hash)}</code> · ${escapeHtml(dateLabel)}</p>
      <p class="changelog-entry-description">${escapeHtml(entry[locale] || entry.en)}</p>
    </article>`;
  }).join("");
}


export function setShareCardStatus(message, isError = false) {
  if (!els.shareCardStatus) return;
  els.shareCardStatus.textContent = message;
  els.shareCardStatus.classList.toggle("is-error", isError);
  els.shareCardStatus.hidden = !message;
}


export function renderShareCard() {
  if (!els.shareCanvas) return false;
  const card = buildShareCardData(getActiveChallenges(), {
    lang: state.lang,
    collectionMode: state.collectionMode,
    enabledDlcPackIds: state.enabledDlcPackIds,
    today: getLocalDateKey()
  });
  try {
    drawShareCard(els.shareCanvas, card);
    runtime.currentShareCardData = card;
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
    runtime.currentShareCardData = null;
    setShareCardStatus(t().shareRenderFailed, true);
    if (els.btnDownloadShare) els.btnDownloadShare.disabled = true;
    if (els.btnCopyShare) els.btnCopyShare.disabled = true;
    return false;
  }
}


export function downloadShareCard() {
  if (!runtime.currentShareCardData || !els.shareCanvas) return;
  try {
    const dataUrl = els.shareCanvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = runtime.currentShareCardData.filename;
    document.body.append(link);
    link.click();
    link.remove();
    setShareCardStatus("");
  } catch {
    setShareCardStatus(t().shareDownloadFailed, true);
  }
}


export async function copyShareCardImage() {
  if (!runtime.currentShareCardData || !els.shareCanvas) return;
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


export function getEffectiveChallengeOrigin(challenge) {
  return isBaseChallenge(challenge) ? "BASE" : challenge.ORIGEN;
}


export function applyStaticTranslations() {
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

  updateFilterCount();
  renderStorageNotice();
  updateServiceWorkerBanner();

  setSyncStatus(state.syncStatus.key, state.syncStatus.isError);
  renderChangelogButton();

  if (state.initError && els.resultsCount) {
    els.resultsCount.textContent = `${tr.missingJsonHint} (${state.initError})`;
  }
}

/* --- FILTERING, SORTING & RENDERING --- */

export function syncQuickFilterButtons() {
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

  const foundationSelected = Boolean(state.filters.categoria) &&
    resolveTipo(state.filters.categoria) === "FUNDACION";
  const leaderSelected = Boolean(state.filters.categoria) && !foundationSelected;
  for (const [button, indicator, selected] of [
    [els.btnOpenFoundation, els.foundationSelectionIndicator, foundationSelected],
    [els.btnOpenLeaders, els.leadersSelectionIndicator, leaderSelected]
  ]) {
    if (button) {
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    if (indicator) {
      indicator.hidden = !selected;
      indicator.textContent = selected ? "1" : "";
    }
  }

  if (els.activityFilter && els.activityFilter.value !== state.filters.actividad) {
    els.activityFilter.value = state.filters.actividad;
  }

}


export function renderActiveFilterChips() {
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


export function renderCategoryList(targetEl, entries, compactLeaders = false) {
  if (!targetEl) return;
  targetEl.innerHTML = entries.map(c => {
    const p = c.total ? Math.round((c.done / c.total) * 100) : 0;
    const isActive = state.filters.categoria === c.name;
    const icon = state.iconByName.get(normalizeText(c.name));
    const displayName = getCategoryDisplayName(c.name);
    const iconHtml = icon
      ? `<img class="leader-icon" src="${escapeHtml(icon)}" alt="" loading="lazy" onerror="this.style.display='none'" />`
      : "";
    const xpLabel = `${formatStatisticsNumber(c.xpDone)} / ${formatStatisticsNumber(c.xpTotal)} XP`;
    if (compactLeaders) {
      return `
        <button type="button" class="progress-btn progress-btn--leader ${isActive ? "is-active" : ""}" data-categoria="${escapeHtml(c.name)}" aria-label="${escapeHtml(`${displayName} ${c.done}/${c.total}, ${xpLabel}`)}" aria-pressed="${isActive}">
          <span class="leader-card-heading">
            ${iconHtml}
            <span class="leader-card-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</span>
          </span>
          <span class="leader-card-progress">
            <span class="leader-card-count">${c.done}/${c.total}</span>
            <span class="progress-track" aria-hidden="true"><span class="progress-fill" style="width:${p}%"></span></span>
            <span class="category-progress-xp">${escapeHtml(xpLabel)}</span>
          </span>
        </button>
      `;
    }
    return `
      <button type="button" class="progress-btn progress-btn--foundation ${isActive ? "is-active" : ""}" data-categoria="${escapeHtml(c.name)}" aria-label="${escapeHtml(`${displayName} ${c.done}/${c.total}, ${xpLabel}`)}" aria-pressed="${isActive}">
        <div class="progress-row-head">
          <span class="leader-label">${iconHtml}${escapeHtml(displayName)}</span>
          <span>${c.done}/${c.total}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${p}%"></div></div>
        <span class="category-progress-xp">${escapeHtml(xpLabel)}</span>
      </button>
    `;
  }).join("");
}


export function formatStatisticsNumber(value) {
  return new Intl.NumberFormat(state.lang === "en" ? "en" : "es", {
    maximumFractionDigits: 1
  }).format(value);
}


export function renderStatistics() {
  if (!els.statisticsContent) return;
  const tr = t();
  const challenges = getActiveChallenges();
  const stats = calculateCollectionStats(challenges, { today: getLocalDateKey() });
  const { xp, activity, milestones } = stats;
  const xpTotalForBar = Math.max(1, xp.xpTotal);
  const xpBarValue = Math.min(xp.xpEarned, xp.xpTotal);
  const eraNames = {
    antiguedad: "ANTIGÜEDAD",
    exploracion: "EXPLORACIÓN",
    moderna: "MODERNA"
  };
  const eraProgress = ERA_ORDER.map(key => {
    const eraChallenges = challenges.filter(challenge => normalizeEraKey(challenge.ERA) === key);
    const completed = eraChallenges.filter(challenge => challenge.ESTADO).length;
    const percent = eraChallenges.length ? Math.round((completed / eraChallenges.length) * 100) : 0;
    const xpTotal = eraChallenges.reduce((total, challenge) =>
      total + (typeof challenge.XP === "number" && Number.isFinite(challenge.XP) && challenge.XP > 0 ? challenge.XP : 0), 0);
    const xpEarned = eraChallenges.reduce((total, challenge) =>
      total + (challenge.ESTADO && typeof challenge.XP === "number" && Number.isFinite(challenge.XP) && challenge.XP > 0 ? challenge.XP : 0), 0);
    return `<article class="stats-era-item">
      <div class="stats-era-meta"><strong>${escapeHtml(getEraDisplayName(eraNames[key]))}</strong><span>${completed} / ${eraChallenges.length} · ${percent}%</span></div>
      <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${Math.max(1, eraChallenges.length)}" aria-valuenow="${completed}" aria-valuetext="${escapeHtml(tr.statsCompletionSummary(completed, eraChallenges.length, percent))}"><span class="progress-fill" style="width:${percent}%"></span></div>
      <span class="stats-era-xp">${escapeHtml(tr.statsXpSummary(formatStatisticsNumber(xpEarned), formatStatisticsNumber(xpTotal)))}</span>
    </article>`;
  }).join("");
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
    <section class="stats-card stats-era-card" aria-labelledby="stats-era-heading">
      <h3 id="stats-era-heading">${escapeHtml(tr.statsEraTitle)}</h3>
      <div class="stats-era-list">${eraProgress}</div>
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


export function renderProgress() {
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
  renderCollectionPicker();

  const mapCat = new Map();
  for (const d of items) {
    const k = d.CATEGORIA || "";
    if (!mapCat.has(k)) {
      mapCat.set(k, { name: k, tipo: resolveTipo(k), total: 0, done: 0, xpTotal: 0, xpDone: 0 });
    }
    const entry = mapCat.get(k);
    entry.total++;
    const xp = typeof d.XP === "number" && Number.isFinite(d.XP) && d.XP > 0 ? d.XP : 0;
    entry.xpTotal += xp;
    if (d.ESTADO) {
      entry.done++;
      entry.xpDone += xp;
    }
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


export function renderGrid() {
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
      const pendingDlcTitle = isPendingDlcTitle(d);
      const titleClass = `card-title${officialTitle ? " card-title-official" : ""}${pendingDlcTitle ? " card-title-pending" : ""}`;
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
      const originDisplay = getOriginDisplayName(getEffectiveChallengeOrigin(d));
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
                <h2 class="${titleClass}">${escapeHtml(titleDisplay)}</h2>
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


export function scrollToChallengeList() {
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


export function handleCategorySelectionClick(e, scrollToList = false) {
  const button = e.target.closest("[data-categoria]");
  if (!button) return;
  state.filters.categoria = state.filters.categoria === button.dataset.categoria ? "" : button.dataset.categoria;
  if (els.foundationModal?.open) els.foundationModal.close();
  if (els.leadersModal?.open) els.leadersModal.close();
  renderAll(true);
  if (scrollToList) scrollToChallengeList();
}


export function handleChallengeCompletionChange(e) {
  if (!e.target.classList.contains("card-check")) return;
  const id = e.target.closest(".card")?.dataset.id;
  if (!id) return;
  const checked = e.target.checked;
  if (!updateEntry(id, {
    estado: checked,
    fecha_completado: checked ? getLocalDateKey() : ""
  })) {
    renderGrid();
    return;
  }
  renderProgress();
  renderGrid();
}


export function renderAll(resetPage = false) {
  if (resetPage) state.visibleLimit = PAGE_SIZE;
  syncQuickFilterButtons();
  renderActiveFilterChips();
  renderProgress();
  renderGrid();
  if (els.shareModal?.open) renderShareCard();
}


export function resetFilters() {
  clearTimeout(runtime.searchTimer);
  runtime.searchTimer = null;
  state.filters = {
    search: "",
    categoria: "",
    era: "",
    origen: "",
    estado: "",
    actividad: ""
  };
  if (els.search) els.search.value = "";
  renderAll(true);
}

/* --- RUN PLANNER --- */
