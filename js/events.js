import { LANG_STORAGE_KEY, PAGE_SIZE } from "./constants.js";
import { getLocalDateKey, normalizeEraKey } from "./utils.js";
import { desktopMedia, els, notesTimers, runtime, state } from "./state.js";
import { setSyncStatus, t } from "./i18n.js";
import { getActiveChallenges, getEffectiveCompletionActivity, hasActiveFilters, setStatusFilter } from "./filters.js";
import { discardCorruptProgress, exportCurrentProgress, exportQuarantinedProgress, importProgressFile, renderStorageNotice, showStorageNotice, updateEntry } from "./storage.js";
import { applyOptimalRunSuggestion, getLeaderCategoryKeys, populateRunSelectors, renderPlanSuggestion, renderRunGroups, suggestOptimalRun } from "./planner.js";
import { dismissServiceWorkerUpdate, requestServiceWorkerUpdate, updateInstallButton, updateOnlineStatus } from "./sw-update.js";
import { applyStaticTranslations, copyShareCardImage, downloadShareCard, handleCategorySelectionClick, handleChallengeCompletionChange, recordCurrentChangelogVersion, renderAll, renderChangelog, renderCollectionPicker, renderGrid, renderProgress, renderShareCard, renderStatistics, resetFilters, syncResponsiveControls } from "./render.js";

export function bindEvents(actions) {
  els.filtersForm?.addEventListener("submit", e => e.preventDefault());
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("click", e => {
      if (e.target === dialog) dialog.close();
    });
  });

  updateOnlineStatus();
  updateInstallButton();
  els.btnPwaUpdate?.addEventListener("click", requestServiceWorkerUpdate);
  els.btnPwaUpdateLater?.addEventListener("click", dismissServiceWorkerUpdate);
  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    runtime.deferredInstallPrompt = event;
    updateInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    runtime.deferredInstallPrompt = null;
    updateInstallButton();
  });
  els.btnInstallApp?.addEventListener("click", async () => {
    if (!runtime.deferredInstallPrompt) return;
    const promptEvent = runtime.deferredInstallPrompt;
    runtime.deferredInstallPrompt = null;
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

  els.accountMenu?.addEventListener("toggle", () => {
    els.accountMenu.querySelector("summary")?.setAttribute("aria-expanded", String(els.accountMenu.open));
  });
  els.filtersToggle?.addEventListener("click", () => {
    const expanded = els.filtersToggle.getAttribute("aria-expanded") !== "true";
    if (els.filterControls) els.filterControls.hidden = !expanded;
    els.filtersToggle.setAttribute("aria-expanded", String(expanded));
  });
  document.addEventListener("pointerdown", e => {
    if (els.accountMenu?.open && !els.accountMenu.contains(e.target)) {
      els.accountMenu.open = false;
    }
  });

  els.search?.addEventListener("input", () => {
    clearTimeout(runtime.searchTimer);
    runtime.searchTimer = setTimeout(() => {
      state.filters.search = els.search.value;
      renderAll(true);
    }, 120);
  });

  els.collectionPicker?.addEventListener("click", () => {
    renderCollectionPicker();
    els.collectionDialog?.showModal?.();
    if (els.accountMenu) els.accountMenu.open = false;
  });
  els.collectionDialogClose?.addEventListener("click", () => els.collectionDialog?.close?.());
  els.collectionAllPacks?.addEventListener("click", () => actions.setCollectionMode("all"));
  els.collectionBaseOnly?.addEventListener("click", () => actions.setCollectionMode("base"));
  els.collectionPackGroups?.addEventListener("change", e => {
    const checkbox = e.target.closest("input[data-dlc-pack]");
    if (!checkbox) return;
    actions.setCollectionPackEnabled(checkbox.dataset.dlcPack, checkbox.checked);
  });

  els.btnOpenStatistics?.addEventListener("click", () => {
    renderStatistics();
    if (els.accountMenu) els.accountMenu.open = false;
    els.statisticsModal?.showModal?.();
  });

  els.btnCloseStatistics?.addEventListener("click", () => els.statisticsModal?.close?.());

  els.btnShareProgress?.addEventListener("click", () => {
    renderShareCard();
    els.shareModal?.showModal?.();
  });
  els.btnCloseShareCard?.addEventListener("click", () => els.shareModal?.close?.());
  els.btnDownloadShare?.addEventListener("click", downloadShareCard);
  els.btnCopyShare?.addEventListener("click", copyShareCardImage);

  els.btnOpenChangelog?.addEventListener("click", () => {
    renderChangelog();
    els.changelogModal?.showModal?.();
  });
  els.btnCloseChangelog?.addEventListener("click", () => els.changelogModal?.close?.());
  els.changelogModal?.addEventListener("close", recordCurrentChangelogVersion);

  els.btnOpenFoundation?.addEventListener("click", () => {
    renderProgress();
    els.foundationModal?.showModal?.();
  });
  els.btnCloseFoundation?.addEventListener("click", () => els.foundationModal?.close?.());
  els.btnOpenLeaders?.addEventListener("click", () => {
    renderProgress();
    els.leadersModal?.showModal?.();
  });
  els.btnCloseLeaders?.addEventListener("click", () => els.leadersModal?.close?.());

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
      if (els.planModal?.open) {
        populateRunSelectors();
        renderRunGroups();
        if (els.planSuggestion && !els.planSuggestion.hidden) {
          renderPlanSuggestion(runtime.runSuggestion);
        }
      }
    });
  });

  els.foundationList?.addEventListener("click", e => handleCategorySelectionClick(e, true));
  els.leaderList?.addEventListener("click", e => handleCategorySelectionClick(e, true));

  els.activeFilters?.addEventListener("click", e => {
    const chip = e.target.closest("[data-clear]");
    if (!chip) return;
    const key = chip.dataset.clear;
    if (key === "search") {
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

      if (els.accountMenu?.open) {
        e.preventDefault();
        els.accountMenu.open = false;
        els.accountMenu.querySelector("summary")?.focus();
        return;
      }
    }

    if (document.querySelector("dialog[open]")) return;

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
        clearTimeout(runtime.searchTimer);
        runtime.searchTimer = null;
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
  [els.planLeader, els.planEra, els.planCivAnt, els.planCivExp, els.planCivMod, els.planDifficulty, els.planVictory, els.planOnlyPending, els.planIncludeMilestones, els.planOnlyCritical]
    .filter(Boolean)
    .forEach(el => el.addEventListener("change", renderRunGroups));

  els.btnSuggestRun?.addEventListener("click", () => {
    runtime.runSuggestion = suggestOptimalRun(getActiveChallenges(), getLeaderCategoryKeys(), {
      includeMilestones: Boolean(els.planIncludeMilestones?.checked)
    });
    renderPlanSuggestion(runtime.runSuggestion);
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
      clearTimeout(runtime.copyFeedbackTimer);
      els.btnCopyPlan.textContent = t().planCopied;
      runtime.copyFeedbackTimer = setTimeout(() => {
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
    renderRunGroups();
  });
}
