import { FIREBASE_SDK_VERSION, firebaseConfig } from "./firebase-config.js?v=20261222b";
import {
  getSyncAccountGuard,
  hasSyncData,
  mergeCloudAndLocalState,
  sanitizeCloudPayload,
  syncStatesEqual
} from "./sync-core.mjs";

export { getSyncAccountGuard, mergeCloudAndLocalState, sanitizeCloudPayload };

const AUTO_SYNC_KEY = "civ7_cloud_sync_enabled_v1";
const LAST_SYNCED_UID_KEY = "civ7_cloud_last_uid_v1";
const QUARANTINE_ACK_KEY = "civ7_cloud_quarantine_ack_v1";
const EMPTY_STATE = { progress: {}, planner: null };
const COPY = {
  es: {
    local: "Solo en este dispositivo",
    loading: "Conectando con Firebase…",
    readyToSignIn: "Firebase está listo; vuelve a pulsar para abrir Google.",
    checking: "Cuenta conectada; revisando el progreso…",
    saving: "Guardando en la nube…",
    done: "Sincronizado",
    deleted: "Datos de esta cuenta borrados de la nube; el progreso local se conserva.",
    offline: "Sin conexión; el progreso sigue guardado localmente.",
    error: "No se pudo sincronizar. El progreso local se conserva.",
    validationError: "Hay datos locales que exceden el formato seguro de nube; no se subió progreso.",
    storageBlocked: "Sincronización automática bloqueada: resuelve primero el aviso de almacenamiento.",
    accountChanged: "Cambió la cuenta de Firebase. El progreso no se transferirá sin tu elección.",
    loginBlocked: "El navegador puede bloquear la ventana de Google. Abre esta página en Chrome o Safari.",
    loginNetwork: "No hay conexión con Google/Firebase. Comprueba tu conexión e inténtalo de nuevo.",
    loginDomain: "Este dominio no está autorizado en Firebase Authentication.",
    loginError: "No se pudo iniciar sesión con Google. El progreso local no se ha modificado.",
    loginCancelled: "Inicio de sesión cancelado.",
    sdkError: "No se pudo cargar Firebase. La app sigue disponible en modo local."
  },
  en: {
    local: "This device only",
    loading: "Connecting to Firebase…",
    readyToSignIn: "Firebase is ready; select sign in again to open Google.",
    checking: "Account connected; checking progress…",
    saving: "Saving to the cloud…",
    done: "Synced",
    deleted: "This account's cloud data was deleted; local progress is preserved.",
    offline: "Offline; progress remains saved locally.",
    error: "Could not sync. Local progress is preserved.",
    validationError: "Some local data exceeds the safe cloud format; no progress was uploaded.",
    storageBlocked: "Automatic sync is blocked until the storage warning is resolved.",
    accountChanged: "The Firebase account changed. Progress will not transfer without your choice.",
    loginBlocked: "Google may block this popup. Open this page in Chrome or Safari.",
    loginNetwork: "Cannot connect to Google/Firebase. Check your connection and try again.",
    loginDomain: "This domain is not authorized in Firebase Authentication.",
    loginError: "Could not sign in with Google. Local progress was not changed.",
    loginCancelled: "Sign-in cancelled.",
    sdkError: "Could not load Firebase. The app remains available in local mode."
  }
};

const state = {
  bridge: null,
  sdk: null,
  sdkPromise: null,
  auth: null,
  db: null,
  user: null,
  authUnsubscribe: null,
  awaitingChoice: false,
  handlingUid: "",
  pendingTimer: null,
  initialized: false,
  statusKey: "local",
  cloudDeleted: false
};

const elements = {};

function language() {
  return document.documentElement.lang === "en" ? "en" : "es";
}

function quarantineAcknowledged() {
  try {
    return localStorage.getItem(QUARANTINE_ACK_KEY) === "1";
  } catch {
    return false;
  }
}

function acknowledgeQuarantine() {
  try {
    localStorage.setItem(QUARANTINE_ACK_KEY, "1");
    return true;
  } catch {
    setStatus("error");
    return false;
  }
}

function setStatus(key) {
  state.statusKey = key;
  const copy = COPY[language()];
  const message = copy[key] || copy.error;
  if (elements.status) elements.status.textContent = message;
  if (elements.alert) {
    const important = [
      "offline",
      "error",
      "validationError",
      "storageBlocked",
      "accountChanged",
      "loginBlocked",
      "loginNetwork",
      "loginDomain",
      "loginError",
      "sdkError"
    ].includes(key);
    elements.alert.hidden = !important;
    elements.alert.textContent = important ? message : "";
    elements.alert.classList.toggle("is-error", ["error", "validationError", "loginNetwork", "loginDomain", "loginError", "sdkError"].includes(key));
  }
}

function setAccountUi(signedIn) {
  if (elements.signIn) elements.signIn.hidden = signedIn;
  if (elements.syncNow) elements.syncNow.hidden = !signedIn;
  if (elements.signOut) elements.signOut.hidden = !signedIn;
  if (elements.deleteCloud) elements.deleteCloud.hidden = !signedIn;
}

function readLastSyncedUid() {
  try {
    return localStorage.getItem(LAST_SYNCED_UID_KEY) || "";
  } catch {
    return "";
  }
}

function rememberUid(uid) {
  try {
    localStorage.setItem(LAST_SYNCED_UID_KEY, uid);
    return true;
  } catch {
    setStatus("error");
    return false;
  }
}

function rememberOptIn(enabled) {
  try {
    if (enabled) localStorage.setItem(AUTO_SYNC_KEY, "1");
    else localStorage.removeItem(AUTO_SYNC_KEY);
    return true;
  } catch {
    setStatus("error");
    return false;
  }
}

function embeddedBrowser() {
  const userAgent = navigator.userAgent || "";
  return /(Discord|FBAN|FBAV|Instagram|Line\/|TikTok)/i.test(userAgent) ||
    (window.self && window.top && window.self !== window.top);
}

function firebaseErrorCode(error) {
  return typeof error?.code === "string" ? error.code : "";
}

function showLoginError(error) {
  const code = firebaseErrorCode(error);
  if (code === "auth/popup-blocked" || embeddedBrowser()) {
    setStatus("loginBlocked");
  } else if (code === "auth/popup-closed-by-user") {
    setStatus("loginCancelled");
  } else if (code === "auth/network-request-failed" || !navigator.onLine) {
    setStatus("loginNetwork");
  } else if (code === "auth/unauthorized-domain") {
    setStatus("loginDomain");
  } else {
    setStatus("loginError");
  }
}

function ensureElements() {
  Object.assign(elements, {
    menu: document.getElementById("sync-account-menu"),
    status: document.getElementById("cloud-sync-status"),
    alert: document.getElementById("cloud-sync-alert"),
    signIn: document.getElementById("btn-cloud-sign-in"),
    syncNow: document.getElementById("btn-cloud-sync-now"),
    signOut: document.getElementById("btn-cloud-sign-out"),
    deleteCloud: document.getElementById("btn-cloud-delete"),
    conflictDialog: document.getElementById("sync-conflict-dialog"),
    merge: document.getElementById("btn-sync-merge"),
    useCloud: document.getElementById("btn-sync-use-cloud"),
    uploadLocal: document.getElementById("btn-sync-upload-local"),
    conflictCancel: document.getElementById("btn-sync-conflict-cancel"),
    signOutDialog: document.getElementById("sync-signout-dialog"),
    keepLocal: document.getElementById("btn-signout-keep-local"),
    clearLocal: document.getElementById("btn-signout-clear-local"),
    signOutCancel: document.getElementById("btn-signout-cancel"),
    deleteDialog: document.getElementById("sync-delete-dialog"),
    confirmDelete: document.getElementById("btn-confirm-cloud-delete"),
    cancelDelete: document.getElementById("btn-cancel-cloud-delete")
  });
}

function chooseFromDialog(dialog, options, initialFocus) {
  return new Promise(resolve => {
    if (!dialog?.showModal) {
      resolve(null);
      return;
    }
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
      if (dialog.open) dialog.close();
      resolve(value);
    };
    const onCancel = () => finish(null);
    const onClose = () => finish(null);
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);
    for (const [button, value] of options) {
      if (button) button.onclick = () => finish(value);
    }
    dialog.showModal();
    initialFocus?.focus();
  });
}

async function ensureFirebase() {
  if (state.sdk) return state.sdk;
  if (state.sdkPromise) return state.sdkPromise;
  if (!navigator.onLine) throw Object.assign(new Error("offline"), { code: "auth/network-request-failed" });

  state.sdkPromise = Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
  ]).then(([appSdk, authSdk, firestoreSdk]) => {
    const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(firebaseConfig);
    state.sdk = { appSdk, authSdk, firestoreSdk };
    state.auth = authSdk.getAuth(app);
    state.db = firestoreSdk.getFirestore(app);
    if (!state.authUnsubscribe) {
      state.authUnsubscribe = authSdk.onAuthStateChanged(
        state.auth,
        user => { void handleAuthState(user); },
        () => setStatus("error")
      );
    }
    return state.sdk;
  }).catch(error => {
    state.sdkPromise = null;
    throw error;
  });
  return state.sdkPromise;
}

function safeLocalState() {
  if (!state.bridge) return EMPTY_STATE;
  return state.bridge.getLocalSnapshot();
}

function catalogIds() {
  return new Set(state.bridge?.getCatalogIds?.() || []);
}

function normalizeLocalState(local) {
  const sanitized = sanitizeCloudPayload({
    version: 1,
    updatedAt: new Date().toISOString(),
    progress: local.progress,
    planner: local.planner ?? null
  }, catalogIds());
  if (!sanitized.valid) return { ok: false, error: sanitized.error };
  return { ok: true, value: sanitized.value, unknown: sanitized.unknown, invalid: sanitized.invalid };
}

export async function pullCloudState() {
  if (!state.user || !state.db) return { ok: false, error: "signed-out" };
  try {
    const { firestoreSdk } = state.sdk;
    const snapshot = await firestoreSdk.getDoc(
      firestoreSdk.doc(state.db, "users", state.user.uid)
    );
    if (!snapshot.exists()) {
      return { ok: true, exists: false, value: { ...EMPTY_STATE } };
    }
    const sanitized = sanitizeCloudPayload(snapshot.data(), catalogIds());
    if (!sanitized.valid) return { ok: false, error: sanitized.error };
    return { ok: true, exists: true, value: sanitized.value };
  } catch (error) {
    return { ok: false, error: firebaseErrorCode(error) || "read-failed" };
  }
}

export async function pushCloudState(options = {}) {
  const automatic = options.automatic === true;
  const accountApproved = options.accountApproved === true;
  const strategy = options.strategy || "merge";
  if (!state.user || !state.db) return { ok: false, error: "signed-out" };
  if (state.awaitingChoice && !accountApproved) return { ok: false, error: "choice-required" };

  const safety = state.bridge.getStorageSafety();
  if (safety.locked || (automatic && safety.quarantined)) {
    setStatus("storageBlocked");
    return { ok: false, error: "storage-locked" };
  }
  const guard = getSyncAccountGuard(state.user.uid, readLastSyncedUid());
  if (!accountApproved && !guard.allowed) {
    if (guard.reason === "account-changed") setStatus("accountChanged");
    return { ok: false, error: "account-choice-required" };
  }

  const ids = catalogIds();
  const localResult = normalizeLocalState(safeLocalState());
  if (!localResult.ok || localResult.invalid) {
    setStatus("validationError");
    return { ok: false, error: localResult.error || "invalid-local-state" };
  }
  setStatus("saving");

  try {
    const { firestoreSdk } = await ensureFirebase();
    const reference = firestoreSdk.doc(state.db, "users", state.user.uid);
    const result = await firestoreSdk.runTransaction(state.db, async transaction => {
      const currentDocument = await transaction.get(reference);
      let cloudState = EMPTY_STATE;
      if (currentDocument.exists()) {
        const cloudResult = sanitizeCloudPayload(currentDocument.data(), ids);
        if (!cloudResult.valid) throw new Error(`invalid-cloud:${cloudResult.error}`);
        cloudState = cloudResult.value;
      }

      const nextState = strategy === "local"
        ? mergeCloudAndLocalState(localResult.value, cloudState, ids, "local")
        : strategy === "cloud"
          ? mergeCloudAndLocalState(localResult.value, cloudState, ids, "cloud")
          : mergeCloudAndLocalState(localResult.value, cloudState, ids, "merge");
      const changed = !currentDocument.exists() ||
        !syncStatesEqual(nextState, cloudState, ids);
      if (changed) {
        transaction.set(reference, {
          version: 1,
          updatedAt: firestoreSdk.serverTimestamp(),
          progress: nextState.progress,
          planner: nextState.planner
        });
      }
      return { state: nextState, changed };
    });

    const localNow = safeLocalState();
    if (!syncStatesEqual(localNow, result.state, ids)) {
      const applied = state.bridge.applyCloudSnapshot(result.state);
      if (!applied.ok) {
        setStatus("error");
        return { ok: false, error: applied.error || "local-apply-failed" };
      }
    }
    if (!rememberUid(state.user.uid)) return { ok: false, error: "uid-storage-failed" };
    state.awaitingChoice = false;
    state.cloudDeleted = false;
    setStatus("done");
    return { ok: true, changed: result.changed, value: result.state };
  } catch (error) {
    setStatus(navigator.onLine ? "error" : "offline");
    return { ok: false, error: firebaseErrorCode(error) || error?.message || "write-failed" };
  }
}

async function resolveConflict() {
  const result = await pushCloudState({ strategy: "merge", accountApproved: true });
  return result.ok;
}

async function handleAuthenticatedUser(user) {
  if (!user || !state.bridge) return;
  if (state.handlingUid === user.uid) return;
  state.handlingUid = user.uid;
  state.user = user;
  setAccountUi(true);
  setStatus("checking");
  try {
    const safety = state.bridge.getStorageSafety();
    if (safety.locked) {
      setStatus("storageBlocked");
      return;
    }
    const cloudResult = await pullCloudState();
    if (!cloudResult.ok) {
      setStatus(navigator.onLine ? "error" : "offline");
      return;
    }
    const ids = catalogIds();
    const local = safeLocalState();
    const cloud = cloudResult.exists ? cloudResult.value : EMPTY_STATE;
    const equal = syncStatesEqual(local, cloud, ids);
    const guard = getSyncAccountGuard(user.uid, readLastSyncedUid());
    const accountChanged = guard.reason === "account-changed";
    const mismatchWithData = !equal && (
      hasSyncData(local, ids) || hasSyncData(cloud, ids)
    );
    const quarantineNeedsChoice = state.bridge.getStorageSafety().quarantined &&
      !quarantineAcknowledged();

    if (accountChanged || mismatchWithData || quarantineNeedsChoice) {
      state.awaitingChoice = true;
      if (accountChanged) setStatus("accountChanged");
      const choice = await chooseFromDialog(
        elements.conflictDialog,
        [
          [elements.merge, "merge"],
          [elements.useCloud, "cloud"],
          [elements.uploadLocal, "local"],
          [elements.conflictCancel, null]
        ],
        elements.conflictCancel
      );
      if (!choice) {
        setStatus(accountChanged ? "accountChanged" : "checking");
        return;
      }
      if (choice === "cloud") {
        const latest = await pullCloudState();
        if (!latest.ok) {
          setStatus("error");
          return;
        }
        const stateToApply = latest.exists ? latest.value : EMPTY_STATE;
        const applied = state.bridge.applyCloudSnapshot(stateToApply);
        if (!applied.ok || !rememberUid(user.uid) ||
          (state.bridge.getStorageSafety().quarantined && !acknowledgeQuarantine())) {
          setStatus(applied.error === "storage-locked" ? "storageBlocked" : "error");
          return;
        }
        state.awaitingChoice = false;
        state.cloudDeleted = false;
        setStatus("done");
        return;
      }
      const resolved = choice === "merge"
        ? await resolveConflict()
        : (await pushCloudState({ strategy: "local", accountApproved: true })).ok;
      if (resolved) {
        if (state.bridge.getStorageSafety().quarantined && !acknowledgeQuarantine()) return;
        state.awaitingChoice = false;
        state.cloudDeleted = false;
        setStatus("done");
      }
      return;
    }

    if (!rememberUid(user.uid)) return;
    state.awaitingChoice = false;
    state.cloudDeleted = false;
    setStatus("done");
  } finally {
    if (state.handlingUid === user.uid) state.handlingUid = "";
  }
}

async function handleAuthState(user) {
  if (!user) {
    state.user = null;
    state.awaitingChoice = false;
    setAccountUi(false);
    if (state.pendingTimer) clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
    setStatus("local");
    return;
  }
  await handleAuthenticatedUser(user);
}

function scheduleAutomaticPush() {
  if (!state.user || state.awaitingChoice || state.cloudDeleted) return;
  const safety = state.bridge.getStorageSafety();
  if (safety.locked || (safety.quarantined && !quarantineAcknowledged())) {
    setStatus("storageBlocked");
    return;
  }
  const guard = getSyncAccountGuard(state.user.uid, readLastSyncedUid());
  if (!guard.allowed) {
    if (guard.reason === "account-changed") setStatus("accountChanged");
    return;
  }
  if (state.pendingTimer) clearTimeout(state.pendingTimer);
  state.pendingTimer = setTimeout(() => {
    state.pendingTimer = null;
    void pushCloudState({ automatic: true });
  }, 1800);
}

function startGooglePopup() {
  try {
    const provider = new state.sdk.authSdk.GoogleAuthProvider();
    return state.sdk.authSdk.signInWithPopup(state.auth, provider).then(credential => {
      if (credential?.user) {
        state.user = credential.user;
        setAccountUi(true);
        setStatus("checking");
      }
      return { ok: true };
    }).catch(error => {
      showLoginError(error);
      return { ok: false, error: firebaseErrorCode(error) || "sign-in-failed" };
    });
  } catch (error) {
    showLoginError(error);
    return Promise.resolve({ ok: false, error: firebaseErrorCode(error) || "sign-in-failed" });
  }
}

export async function signInWithGoogle() {
  if (!rememberOptIn(true)) return { ok: false, error: "storage-unavailable" };
  if (state.sdk) {
    if (embeddedBrowser()) setStatus("loginBlocked");
    return startGooglePopup();
  }
  if (embeddedBrowser()) setStatus("loginBlocked");
  else setStatus("loading");
  try {
    await ensureFirebase();
    setStatus("readyToSignIn");
    return { ok: false, error: "popup-requires-user-gesture" };
  } catch (error) {
    if (!firebaseErrorCode(error) && error instanceof TypeError) setStatus("sdkError");
    else showLoginError(error);
    return { ok: false, error: firebaseErrorCode(error) || "sign-in-failed" };
  }
}

export async function signOutUser(options = {}) {
  if (!state.auth || !state.sdk) return { ok: false, error: "not-initialized" };
  if (state.pendingTimer) clearTimeout(state.pendingTimer);
  state.pendingTimer = null;
  state.awaitingChoice = false;
  try {
    await state.sdk.authSdk.signOut(state.auth);
    state.user = null;
    const preferenceSaved = rememberOptIn(false);
    if (options.clearLocal) {
      const cleared = state.bridge.clearLocalProgress();
      if (!cleared.ok) {
        setStatus("error");
        return { ok: false, error: "local-clear-failed" };
      }
    }
    setAccountUi(false);
    setStatus(preferenceSaved ? "local" : "error");
    return { ok: preferenceSaved, error: preferenceSaved ? undefined : "preference-storage-failed" };
  } catch (error) {
    setStatus(navigator.onLine ? "error" : "offline");
    return { ok: false, error: firebaseErrorCode(error) || "sign-out-failed" };
  }
}

export async function deleteCloudData() {
  if (!state.user || !state.db) return { ok: false, error: "signed-out" };
  if (state.pendingTimer) clearTimeout(state.pendingTimer);
  state.pendingTimer = null;
  try {
    const { firestoreSdk } = await ensureFirebase();
    await firestoreSdk.deleteDoc(
      firestoreSdk.doc(state.db, "users", state.user.uid)
    );
    state.cloudDeleted = true;
    setStatus("deleted");
    return { ok: true };
  } catch (error) {
    setStatus(navigator.onLine ? "error" : "offline");
    return { ok: false, error: firebaseErrorCode(error) || "delete-failed" };
  }
}

async function onSignOutRequested() {
  const choice = await chooseFromDialog(
    elements.signOutDialog,
    [
      [elements.keepLocal, "keep"],
      [elements.clearLocal, "clear"],
      [elements.signOutCancel, null]
    ],
    elements.signOutCancel
  );
  if (choice) await signOutUser({ clearLocal: choice === "clear" });
}

async function onCloudDeleteRequested() {
  const choice = await chooseFromDialog(
    elements.deleteDialog,
    [
      [elements.confirmDelete, "delete"],
      [elements.cancelDelete, null]
    ],
    elements.cancelDelete
  );
  if (choice === "delete") {
    const result = await deleteCloudData();
    if (!result.ok) setStatus(navigator.onLine ? "error" : "offline");
  }
}

async function onSyncNow() {
  if (!state.user) return;
  await handleAuthenticatedUser(state.user);
}

export async function initSync(bridge = window.Civ7TrackerSyncBridge) {
  if (state.initialized || !bridge) return;
  state.bridge = bridge;
  ensureElements();
  setAccountUi(false);
  setStatus("local");
  const catalogReady = await bridge.waitForCatalog();
  state.initialized = true;
  if (!catalogReady) {
    if (elements.signIn) elements.signIn.disabled = true;
    setStatus("error");
    return;
  }

  elements.signIn?.addEventListener("click", () => { void signInWithGoogle(); });
  elements.signIn?.addEventListener("pointerdown", () => {
    if (state.sdk || state.sdkPromise) return;
    setStatus("loading");
    void ensureFirebase().then(() => setStatus("readyToSignIn")).catch(error => {
      setStatus(!navigator.onLine ? "offline" : "sdkError");
    });
  });
  elements.signOut?.addEventListener("click", () => { void onSignOutRequested(); });
  elements.deleteCloud?.addEventListener("click", () => { void onCloudDeleteRequested(); });
  elements.syncNow?.addEventListener("click", () => { void onSyncNow(); });
  window.addEventListener("civ7:local-progress-change", event => {
    if (event.detail?.source !== "cloud") scheduleAutomaticPush();
  });
  window.addEventListener("civ7:local-plan-change", event => {
    if (event.detail?.source !== "cloud") scheduleAutomaticPush();
  });
  window.addEventListener("offline", () => setStatus("offline"));
  window.addEventListener("online", () => {
    if (state.user) void handleAuthenticatedUser(state.user);
    else setStatus("local");
  });
  document.querySelectorAll(".lang-btn[data-lang]").forEach(button => {
    button.addEventListener("click", () => setStatus(state.statusKey));
  });
  elements.menu?.addEventListener("toggle", () => {
    const summary = document.getElementById("sync-account-toggle");
    summary?.setAttribute("aria-expanded", String(elements.menu.open));
  });

  let autoSyncEnabled = false;
  try {
    autoSyncEnabled = localStorage.getItem(AUTO_SYNC_KEY) === "1";
  } catch {
    setStatus("error");
  }
  if (autoSyncEnabled) {
    setStatus("loading");
    try {
      await ensureFirebase();
    } catch {
      setStatus(navigator.onLine ? "sdkError" : "offline");
    }
  }
}

if (typeof window !== "undefined") {
  if (window.Civ7TrackerSyncBridge) {
    void initSync(window.Civ7TrackerSyncBridge);
  } else {
    window.addEventListener("civ7:sync-bridge-ready", () => {
      void initSync(window.Civ7TrackerSyncBridge);
    }, { once: true });
  }
}
