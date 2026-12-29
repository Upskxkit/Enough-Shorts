const getElement = (id) => document.getElementById(id);

async function renderStatus() {
  const stored = await chrome.storage.local.get(['state', 'settings', 'history']);
  const settings = ShortsLogic.cleanSettings(stored.settings);
  const now = Date.now();
  const state = ShortsLogic.getCurrentState(stored.state, now);
  const blocked = ShortsLogic.isBlocked(state, now);

  getElement('fields').disabled = blocked;
  getElement('status').textContent = blocked
    ? `Blocked for ${ShortsLogic.formatRemainingTime(state.blockedUntil - now)}. Settings unlock when the block ends.`
    : `${ShortsLogic.getShortsLeft(state, settings)} Shorts left before the block.`;
  getElement('active-period').textContent = `${state.seen.length} of ${settings.limit}`;
  getElement('last-7-days').textContent = ShortsLogic.countWatchedInDays(stored.history, now, 7);
  getElement('last-30-days').textContent = ShortsLogic.countWatchedInDays(stored.history, now, 30);
  return settings;
}

getElement('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { ok } = await chrome.runtime.sendMessage({
    type: 'saveSettings',
    settings: {
      enabled: getElement('enabled').checked,
      limit: getElement('limit').value,
      minutes: getElement('minutes').value,
      text: getElement('text').value,
    },
  });
  getElement('message').textContent = ok ? 'Settings saved.' : 'Not saved: settings are locked during a block.';
  if (ok) fillForm(await renderStatus());
});

function fillForm(settings) {
  getElement('enabled').checked = settings.enabled;
  getElement('limit').value = settings.limit;
  getElement('minutes').value = settings.minutes;
  getElement('text').value = settings.text;
}

renderStatus().then(fillForm);
setInterval(renderStatus, 1000);
