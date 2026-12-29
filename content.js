(() => {
  const CHECK_INTERVAL_MS = 250;
  const WATCHED_AFTER_MS = 2000;

  let state;
  let settings = ShortsLogic.cleanSettings();
  let history = {};
  let entered = null; // short already reported as "on screen"
  let counted = null; // short already reported as "watched"
  let dwell = 0;
  let overlay = null;

  const isBlocking = () =>
    settings.enabled &&
    ShortsLogic.getShortId(location.pathname) !== null &&
    ShortsLogic.isBlocked(state, Date.now());

  function buildOverlay() {
    const root = document.createElement("div");
    root.id = "shorts-blocker-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Shorts are blocked");

    const text = document.createElement("p");
    text.className = "sb-text";
    const time = document.createElement("p");
    time.className = "sb-time";
    const total = document.createElement("p");
    total.className = "sb-total";
    const leave = document.createElement("a");
    leave.className = "sb-leave";
    leave.href = "/";
    leave.textContent = "Leave Shorts";

    root.append(text, time, total, leave);
    return { root, text, time, total, leave };
  }

  function showOverlay() {
    if (!overlay) {
      overlay = buildOverlay();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    // Re-attached on every check in case the page drops it.
    if (!overlay.root.isConnected) {
      document.documentElement.append(overlay.root);
      overlay.leave.focus({ preventScroll: true });
    }
    overlay.text.textContent = settings.text;
    overlay.time.textContent = ShortsLogic.formatRemainingTime(
      state.blockedUntil - Date.now(),
    );
    const watchedThisWeek = ShortsLogic.countWatchedInDays(history, Date.now(), 7);
    overlay.total.textContent = `Shorts watched in the last 7 days: ${watchedThisWeek}`;
    document.querySelectorAll("video").forEach((video) => video.pause());
  }

  function hideOverlay() {
    if (!overlay) return;
    overlay.root.remove();
    overlay = null;
    entered = counted = null; // the short behind the block starts a new count
    dwell = 0;
  }

  function checkPage() {
    if (!chrome.runtime?.id) {
      // extension was reloaded or removed
      hideOverlay();
      clearInterval(timer);
      return;
    }
    if (isBlocking()) return showOverlay();
    hideOverlay();

    const id = ShortsLogic.getShortId(location.pathname);
    if (id !== entered) dwell = 0;
    if (!id) entered = counted = null;
    if (!id || !settings.enabled || document.hidden) return;

    if (id !== entered) {
      entered = id;
      reportShort("shortOpened", id);
    } else if (id !== counted && (dwell += CHECK_INTERVAL_MS) >= WATCHED_AFTER_MS) {
      counted = id;
      reportShort("shortWatched", id);
    }
  }

  const reportShort = (type, id) =>
    chrome.runtime.sendMessage({ type, id }).catch(() => {});

  // While blocked: no autoplay, and no scrolling or shortcuts reaching YouTube.
  document.addEventListener(
    "play",
    (event) => {
      if (isBlocking() && event.target instanceof HTMLMediaElement) event.target.pause();
    },
    true,
  );

  for (const type of ["wheel", "touchmove", "keydown"]) {
    window.addEventListener(
      type,
      (event) => {
        if (!isBlocking() || event.ctrlKey || event.metaKey || event.altKey) return;
        event.stopImmediatePropagation();
        if (type !== "keydown" || !["Tab", "Enter"].includes(event.key))
          event.preventDefault();
      },
      { capture: true, passive: false },
    );
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.state) state = changes.state.newValue;
    if (changes.history) history = changes.history.newValue;
    if (changes.settings)
      settings = ShortsLogic.cleanSettings(changes.settings.newValue);
    if (isBlocking()) showOverlay();
  });

  let timer;
  chrome.storage.local.get(["state", "settings", "history"]).then((stored) => {
    state = stored.state;
    history = stored.history;
    settings = ShortsLogic.cleanSettings(stored.settings);
    timer = setInterval(checkPage, CHECK_INTERVAL_MS);
    checkPage();
  });
})();
