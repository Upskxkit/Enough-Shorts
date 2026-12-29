importScripts('logic.js');

// All state changes go through this queue, so two tabs can't overwrite each other.
let queue = Promise.resolve();

async function handleMessage(message) {
  const now = Date.now();
  const stored = await chrome.storage.local.get(['state', 'settings', 'history']);
  const settings = ShortsLogic.cleanSettings(stored.settings);
  const state = ShortsLogic.getCurrentState(stored.state, now);

  if (message.type === 'saveSettings') {
    if (ShortsLogic.isBlocked(state, now)) return { ok: false };
    await chrome.storage.local.set({ settings: ShortsLogic.cleanSettings(message.settings) });
    return { ok: true };
  }
  if (message.type === 'shortOpened' || message.type === 'shortWatched') {
    const updateState = message.type === 'shortWatched'
      ? ShortsLogic.countShort
      : ShortsLogic.blockIfLimitReached;
    const nextState = updateState(state, settings, message.id, now);
    const wasCounted = nextState.seen.length > state.seen.length;
    const history = wasCounted ? ShortsLogic.addToHistory(stored.history, now) : stored.history ?? {};
    await chrome.storage.local.set({ state: nextState, history });
    return { ok: true };
  }
  return { ok: false };
}

async function updateBadge() {
  const now = Date.now();
  const stored = await chrome.storage.local.get(['state', 'settings']);
  const settings = ShortsLogic.cleanSettings(stored.settings);
  const state = ShortsLogic.getCurrentState(stored.state, now);
  await chrome.action.setBadgeBackgroundColor({ color: '#ffc24b' });
  await chrome.action.setBadgeTextColor({ color: '#14171c' });
  await chrome.action.setBadgeText({ text: ShortsLogic.getBadgeText(state, settings, now) });
  await chrome.alarms.create('update-badge', { when: ShortsLogic.getNextBadgeChange(state, now) });
}

function queueBadgeUpdate() {
  queue = queue.then(updateBadge).catch(console.error);
}

chrome.storage.onChanged.addListener(queueBadgeUpdate);
chrome.alarms.onAlarm.addListener(queueBadgeUpdate);
chrome.runtime.onStartup.addListener(queueBadgeUpdate);
queueBadgeUpdate(); // first install, or the extension was turned back on

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  queue = queue.then(() => handleMessage(message)).then(reply, (error) => {
    console.error(error);
    reply({ ok: false });
  });
  return true; // reply is async
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
