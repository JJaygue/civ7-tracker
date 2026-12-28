import { els, runtime } from "./state.js";
import { t } from "./i18n.js";

export let serviceWorkerRegistration = null;

export let serviceWorkerUpdateAvailable = false;

export let serviceWorkerUpdateDismissed = false;

export let serviceWorkerUpdateRequested = false;

export let serviceWorkerHasController = false;

export let refreshing = false;

export let lastServiceWorkerUpdateCheck = 0;

export const SERVICE_WORKER_UPDATE_CHECK_INTERVAL = 5 * 60 * 1000;


export function isStandaloneApp() {
  const standaloneDisplay = typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  return standaloneDisplay ||
    (typeof navigator !== "undefined" && navigator.standalone === true);
}


export function updateInstallButton() {
  if (els.btnInstallApp) {
    els.btnInstallApp.hidden = !runtime.deferredInstallPrompt || isStandaloneApp();
  }
}


export function updateOnlineStatus() {
  if (els.offlineStatus) {
    els.offlineStatus.hidden =
      typeof navigator === "undefined" || navigator.onLine !== false;
  }
}


export function updateServiceWorkerBanner() {
  const tr = t();
  if (els.pwaUpdateMessage) els.pwaUpdateMessage.textContent = tr.pwaUpdateAvailable;
  if (els.btnPwaUpdate) {
    els.btnPwaUpdate.textContent = tr.pwaUpdate;
    els.btnPwaUpdate.disabled = serviceWorkerUpdateRequested || refreshing;
  }
  if (els.btnPwaUpdateLater) els.btnPwaUpdateLater.textContent = tr.pwaUpdateLater;
  if (els.pwaUpdateBanner) {
    els.pwaUpdateBanner.hidden = !serviceWorkerUpdateAvailable || serviceWorkerUpdateDismissed;
  }
}


export function requestServiceWorkerUpdate() {
  const waiting = serviceWorkerRegistration?.waiting;
  if (!waiting) {
    serviceWorkerUpdateAvailable = false;
    updateServiceWorkerBanner();
    return;
  }

  serviceWorkerUpdateRequested = true;
  updateServiceWorkerBanner();
  try {
    waiting.postMessage({ type: "SKIP_WAITING" });
  } catch (error) {
    serviceWorkerUpdateRequested = false;
    updateServiceWorkerBanner();
    console.error("Could not request service worker update:", error);
  }
}


export function dismissServiceWorkerUpdate() {
  serviceWorkerUpdateDismissed = true;
  updateServiceWorkerBanner();
}


export function showServiceWorkerUpdate(registration) {
  if (!registration.waiting || !navigator.serviceWorker.controller) return;
  serviceWorkerRegistration = registration;
  serviceWorkerUpdateAvailable = true;
  serviceWorkerUpdateRequested = false;
  updateServiceWorkerBanner();
}


export function checkForServiceWorkerUpdate(registration) {
  const now = Date.now();
  if (now - lastServiceWorkerUpdateCheck < SERVICE_WORKER_UPDATE_CHECK_INTERVAL) return;
  lastServiceWorkerUpdateCheck = now;
  registration.update().catch(error => {
    console.warn("Service worker update check failed:", error);
  });
}


export function registerServiceWorker() {
  if (
    typeof navigator === "undefined" ||
    !navigator.serviceWorker ||
    typeof location === "undefined"
  ) {
    return;
  }
  const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(location.hostname);
  if (location.protocol !== "https:" && !localHost) return;

  serviceWorkerHasController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!navigator.serviceWorker.controller) return;
    if (!serviceWorkerHasController) {
      serviceWorkerHasController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && serviceWorkerRegistration) {
      checkForServiceWorkerUpdate(serviceWorkerRegistration);
    }
  });

  navigator.serviceWorker.register("./sw.js", { scope: "./" }).then(registration => {
    serviceWorkerRegistration = registration;
    if (registration.waiting && navigator.serviceWorker.controller) {
      showServiceWorkerUpdate(registration);
    }
    registration.addEventListener("updatefound", () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed" && navigator.serviceWorker.controller) {
          showServiceWorkerUpdate(registration);
        }
      });
    });
    checkForServiceWorkerUpdate(registration);
  }).catch(error => {
    console.error("Service worker registration failed:", error);
  });
}
