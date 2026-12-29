(() => {
  const CHECK_INTERVAL_MS = 250;
  const WATCHED_AFTER_MS = 2000;
  const VIDEO_SEARCH_MS = 3000;
  const STILL_WATCHING_MS = 20_000; // must stay below the shortest block, 1 minute

  let state;
  let settings = ShortsLogic.cleanSettings();
  let history = {};
  let hasPin = false;
  let entered = null; // short already reported as "on screen"
  let counted = null; // short already reported as "watched"
  let dwell = 0;
  let lastReportAt = 0;
  let overlay = null;
  let videoLastFoundAt = 0;
  let videoSearchFailed = false;

  const isBlocking = () =>
    settings.enabled &&
    ShortsLogic.getShortId(location.pathname) !== null &&
    ShortsLogic.isBlocked(state, Date.now());

  function buildUnlockForm() {
    const root = document.createElement("form");
    root.className = "sb-unlock";
    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.textContent = "Unlock with PIN";
    const fields = document.createElement("div");
    fields.hidden = true;
    const input = document.createElement("input");
    // Not type="password": the browser would offer to save it for YouTube.
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.maxLength = 8;
    input.setAttribute("aria-label", "PIN");
    const submitButton = document.createElement("button");
    submitButton.textContent = "Unlock";
    const error = document.createElement("p");
    error.setAttribute("role", "alert");

    openButton.addEventListener("click", () => {
      openButton.hidden = true;
      fields.hidden = false;
      input.focus();
    });
    root.addEventListener("submit", async (event) => {
      event.preventDefault();
      error.textContent = "";
      const reply = await chrome.runtime
        .sendMessage({ type: "endBlock", pin: input.value })
        .catch(() => null);
      if (reply?.ok) return; // the saved state changes and the overlay closes
      error.textContent = "Wrong PIN. Try again.";
      input.select();
    });

    fields.append(input, submitButton);
    root.append(openButton, fields, error);
    return root;
  }

  function buildOverlay() {
    const root = document.createElement("div");
    root.id = "shorts-blocker-overlay";
    root.setAttribute("role", "dialog");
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

    const unlock = buildUnlockForm();

    // Inside the player, a click would otherwise also reach YouTube's play button.
    root.addEventListener("click", (event) => event.stopPropagation());
    root.append(text, time, total, leave, unlock);
    return { root, text, time, total, leave, unlock };
  }

  // YouTube's element around the current Short, and where the video sits inside it.
  // They are usually equal, but in a low, wide window the element is wider.
  // Not ytd-reel-video-renderer: some visitors get a test layout without it.
  function findVideoArea() {
    const player = document.querySelector("ytd-shorts #shorts-player");
    const area = player?.closest("#reel-overlay-container");
    if (!area) return null;
    const video = player.getBoundingClientRect();
    if (video.width < 200 || video.height < 200) return null;
    const outer = area.getBoundingClientRect();
    const edges = [
      video.top - outer.top,
      outer.right - video.right,
      outer.bottom - video.bottom,
      video.left - outer.left,
    ];
    return { element: area, inset: edges.map((edge) => `${edge}px`).join(" ") };
  }

  // Runs on every check: YouTube may drop the overlay or move to another Short.
  function placeOverlay() {
    const videoArea = settings.area === "video" ? findVideoArea() : null;
    if (videoArea) videoLastFoundAt = Date.now();
    // The player can be missing briefly while loading. After that, cover the page.
    const isSearching =
      settings.area === "video" && !videoArea && Date.now() - videoLastFoundAt < VIDEO_SEARCH_MS;
    if (isSearching) return;
    videoSearchFailed = settings.area === "video" && !videoArea;

    const parent = videoArea?.element ?? document.documentElement;
    overlay.root.style.inset = videoArea?.inset ?? "";
    overlay.root.classList.toggle("sb-video", Boolean(videoArea));
    overlay.root.setAttribute("aria-modal", String(!videoArea));
    if (overlay.root.parentNode === parent) return;

    const isFirstTime = !overlay.wasPlaced;
    const focused = overlay.root.contains(document.activeElement) ? document.activeElement : null;
    parent.append(overlay.root);
    overlay.wasPlaced = true;
    const focusTarget = focused ?? (isFirstTime || !videoArea ? overlay.leave : null);
    focusTarget?.focus({ preventScroll: true });
  }

  function showOverlay() {
    if (!overlay) {
      overlay = buildOverlay();
      // Don't wait again on a page where the last search already failed.
      videoLastFoundAt = videoSearchFailed ? 0 : Date.now();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    placeOverlay();
    overlay.text.textContent = settings.text;
    overlay.time.textContent = ShortsLogic.formatRemainingTime(
      state.blockedUntil - Date.now(),
    );
    const watchedThisWeek = ShortsLogic.countWatchedInDays(history, Date.now(), 7);
    overlay.total.textContent = `Shorts watched in the last 7 days: ${watchedThisWeek}`;
    overlay.unlock.hidden = !hasPin;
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
    } else if (id === counted && Date.now() - lastReportAt >= STILL_WATCHING_MS && isVideoPlaying()) {
      // A long or looping Short is not a break. It still counts only once.
      reportShort("shortWatched", id);
    }
  }

  const isVideoPlaying = () =>
    [...document.querySelectorAll("video")].some((video) => !video.paused);

  function reportShort(type, id) {
    lastReportAt = Date.now();
    chrome.runtime.sendMessage({ type, id }).catch(() => {});
  }

  const isTextField = (element) =>
    element instanceof HTMLElement &&
    (element.isContentEditable || element.matches("input, textarea"));

  // With only the video covered, YouTube's search box and comments still work.
  function isTypingOnPage(event) {
    const isOnlyVideoCovered = overlay?.root.classList.contains("sb-video");
    return isOnlyVideoCovered && isTextField(event.target) && !overlay.root.contains(event.target);
  }

  // The PIN field takes any key. Elsewhere only the keys that work links and buttons.
  function isKeyAllowed(event) {
    if (isTextField(event.target)) return overlay?.root.contains(event.target);
    if (event.key === " ") return event.target instanceof HTMLButtonElement;
    return ["Tab", "Enter", "Escape"].includes(event.key);
  }

  // Comments, menus and a long block text may scroll, up to their end. The list of
  // Shorts may not: it is whatever scroll area holds the player.
  function canScrollHere(event) {
    let element = event.target;
    for (; element instanceof Element; element = element.parentElement) {
      if (element.querySelector("#shorts-player")) return false;
      const scrolls = ["auto", "scroll"].includes(getComputedStyle(element).overflowY);
      const spaceBelow = element.scrollHeight - element.clientHeight - element.scrollTop;
      const hasSpace = event.deltaY < 0 ? element.scrollTop > 0 : spaceBelow > 1;
      if (scrolls && hasSpace) return true;
    }
    return false;
  }

  // While blocked: no autoplay, and no scrolling or shortcuts reaching YouTube.
  document.addEventListener(
    "play",
    (event) => {
      if (isBlocking() && event.target instanceof HTMLMediaElement) event.target.pause();
    },
    true,
  );

  for (const type of ["wheel", "touchmove", "keydown", "keypress", "keyup"]) {
    window.addEventListener(
      type,
      (event) => {
        if (!isBlocking() || event.ctrlKey || event.metaKey || event.altKey) return;
        const isKeyEvent = type.startsWith("key");
        if (isKeyEvent && isTypingOnPage(event)) return;
        event.stopImmediatePropagation();
        const isAllowed = isKeyEvent ? isKeyAllowed(event) : canScrollHere(event);
        if (!isAllowed) event.preventDefault();
      },
      { capture: true, passive: false },
    );
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.state) state = changes.state.newValue;
    if (changes.pin) hasPin = Boolean(changes.pin.newValue);
    if (changes.history) history = changes.history.newValue;
    if (changes.settings)
      settings = ShortsLogic.cleanSettings(changes.settings.newValue);
    if (isBlocking()) showOverlay();
    else hideOverlay();
  });

  let timer;
  chrome.storage.local.get(["state", "settings", "history", "pin"]).then((stored) => {
    state = stored.state;
    history = stored.history;
    hasPin = Boolean(stored.pin);
    settings = ShortsLogic.cleanSettings(stored.settings);
    timer = setInterval(checkPage, CHECK_INTERVAL_MS);
    checkPage();
  });
})();
