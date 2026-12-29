// Pure counting/timer rules. Shared by the service worker, content script,
// settings page and the Node tests, so nothing here touches browser APIs.
const ShortsLogic = (() => {
  const MINUTE_MS = 60_000;
  const HISTORY_DAYS = 30;
  const DEFAULTS = Object.freeze({
    enabled: true,
    limit: 10,
    minutes: 15,
    text: 'Still scrolling? Go do something real.',
  });

  const toIntegerInRange = (value, min, max, fallback) => {
    const number = Math.round(Number(value));
    if (value === '' || value == null || !Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  };

  function cleanSettings(raw = {}) {
    return {
      enabled: raw.enabled !== false,
      limit: toIntegerInRange(raw.limit, 1, 1000, DEFAULTS.limit),
      minutes: toIntegerInRange(raw.minutes, 1, 1440, DEFAULTS.minutes),
      text: String(raw.text ?? '').trim().slice(0, 300) || DEFAULTS.text,
    };
  }

  const getCalendarDay = (now) => new Date(now).toDateString(); // local calendar day
  const createFreshState = (now) => ({ day: getCalendarDay(now), seen: [], blockedUntil: 0 });
  const isBlocked = (state, now) => Boolean(state) && state.blockedUntil > now;

  // Start over when a block has ended, or at midnight if no block is running.
  function getCurrentState(state, now) {
    if (!state) return createFreshState(now);
    if (isBlocked(state, now)) return state;
    if (state.blockedUntil || state.day !== getCalendarDay(now)) return createFreshState(now);
    return state;
  }

  // A short came on screen: block if the limit is used up and it is a new one.
  function blockIfLimitReached(state, settings, id, now) {
    const current = getCurrentState(state, now);
    if (!settings.enabled || isBlocked(current, now)) return current;
    if (current.seen.length < settings.limit || current.seen.includes(id)) return current;
    return { ...current, blockedUntil: now + settings.minutes * MINUTE_MS };
  }

  // A short stayed on screen long enough to count. Each one counts once.
  function countShort(state, settings, id, now) {
    const current = blockIfLimitReached(state, settings, id, now);
    if (!settings.enabled || isBlocked(current, now) || current.seen.includes(id)) return current;
    return { ...current, seen: [...current.seen, id] };
  }

  const getShortsLeft = (state, settings) =>
    Math.max(0, settings.limit - state.seen.length);

  // Today and the days before it, newest first.
  function getRecentDays(now, dayCount) {
    const date = new Date(now);
    return Array.from({ length: dayCount }, (_, daysAgo) =>
      getCalendarDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo)));
  }

  // History is a watched total per calendar day. Days past HISTORY_DAYS are dropped.
  function addToHistory(history = {}, now) {
    const today = getCalendarDay(now);
    const recentDays = getRecentDays(now, HISTORY_DAYS).filter((day) => history[day]);
    const kept = Object.fromEntries(recentDays.map((day) => [day, history[day]]));
    return { ...kept, [today]: (kept[today] ?? 0) + 1 };
  }

  const countWatchedInDays = (history = {}, now, dayCount) =>
    getRecentDays(now, dayCount).reduce((total, day) => total + (history[day] ?? 0), 0);

  // Icon badge: Shorts left, or the time left during a block. Four characters fit.
  function getBadgeText(state, settings, now) {
    if (!settings.enabled) return '';
    if (!isBlocked(state, now)) return String(getShortsLeft(state, settings));
    const minutesLeft = Math.ceil((state.blockedUntil - now) / MINUTE_MS);
    return minutesLeft < 100 ? `${minutesLeft}m` : `${Math.ceil(minutesLeft / 60)}h`;
  }

  // When the badge next changes by itself: each minute of a block, else midnight.
  function getNextBadgeChange(state, now) {
    if (!isBlocked(state, now)) return new Date(now).setHours(24, 0, 0, 0);
    const minutesLeft = Math.ceil((state.blockedUntil - now) / MINUTE_MS);
    return state.blockedUntil - (minutesLeft - 1) * MINUTE_MS;
  }

  const getShortId = (pathname) =>
    /^\/shorts\/([\w-]+)/.exec(pathname)?.[1] ?? null;

  function formatRemainingTime(milliseconds) {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const padTwoDigits = (number) => String(number).padStart(2, '0');
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return hours ? `${hours}:${padTwoDigits(minutes)}:${padTwoDigits(totalSeconds % 60)}` : `${padTwoDigits(minutes)}:${padTwoDigits(totalSeconds % 60)}`;
  }

  return {
    DEFAULTS,
    cleanSettings,
    getCurrentState,
    isBlocked,
    blockIfLimitReached,
    countShort,
    getShortsLeft,
    addToHistory,
    countWatchedInDays,
    getBadgeText,
    getNextBadgeChange,
    getShortId,
    formatRemainingTime,
  };
})();

if (typeof module !== 'undefined') module.exports = ShortsLogic;
