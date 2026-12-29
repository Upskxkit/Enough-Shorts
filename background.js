importScripts('logic.js', 'pin.js');

// All state changes go through this queue, so two tabs can't overwrite each other.
let queue = Promise.resolve();

async function handleMessage(message) {
  const now = Date.now();
  const stored = await chrome.storage.local.get(['state', 'settings', 'history', 'pin']);
  const settings = ShortsLogic.cleanSettings(stored.settings);
  const state = ShortsLogic.getCurrentState(stored.state, settings, now);

  if (message.type === 'saveSettings') {
    const newSettings = ShortsLogic.cleanSettings(message.settings);
    const needsPin = stored.pin && ShortsLogic.needsPinToSave(state, settings, now);
    if (needsPin && !(await isPinCorrect(message.pin, stored.pin))) return { ok: false, reason: 'wrongPin' };
    await chrome.storage.local.set({ settings: newSettings });
    return { ok: true };
  }
  if (message.type === 'endBlock') {
    if (!stored.pin || !(await isPinCorrect(message.pin, stored.pin))) return { ok: false, reason: 'wrongPin' };
    if (ShortsLogic.isBlocked(state, now)) {
      await chrome.storage.local.set({ state: ShortsLogic.createFreshState(now) });
    }
    return { ok: true };
  }
  if (message.type === 'savePin') {
    if (stored.pin && !(await isPinCorrect(message.currentPin, stored.pin))) return { ok: false, reason: 'wrongPin' };
    if (!ShortsLogic.isValidPin(message.newPin)) return { ok: false, reason: 'invalidPin' };
    await chrome.storage.local.set({ pin: await createPinRecord(message.newPin) });
    return { ok: true };
  }
  if (message.type === 'removePin') {
    if (stored.pin && !(await isPinCorrect(message.currentPin, stored.pin))) return { ok: false, reason: 'wrongPin' };
    await chrome.storage.local.remove('pin');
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
  const state = ShortsLogic.getCurrentState(stored.state, settings, now);
  await chrome.action.setBadgeBackgroundColor({ color: '#ffc24b' });
  await chrome.action.setBadgeTextColor({ color: '#14171c' });
  await chrome.action.setBadgeText({ text: ShortsLogic.getBadgeText(state, settings, now) });
  await chrome.alarms.create('update-badge', { when: ShortsLogic.getNextBadgeChange(state, settings, now) });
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
