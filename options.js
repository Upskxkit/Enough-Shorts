const getElement = (id) => document.getElementById(id);
const NOTICE_MS = 2500;
const PIN_ERRORS = {
  wrongPin: 'Not changed: the current PIN is wrong.',
  invalidPin: 'Not changed: use 4 to 8 digits.',
};
// No known reason usually means an old background script is still running.
const RELOAD_MESSAGE = 'Not changed. Reload Enough Shorts on the browser\'s extensions page, then try again.';

let savedSettings = null;
let notice = { text: '', until: 0 };
let latestState = null;
let hasPin = false;
let saveError = '';

const readForm = () => ({
  enabled: getElement('enabled').checked,
  limit: getElement('limit').value,
  minutes: getElement('minutes').value,
  text: getElement('text').value,
  area: getElement('form').elements.area.value,
});

function fillForm(settings) {
  getElement('enabled').checked = settings.enabled;
  getElement('limit').value = settings.limit;
  getElement('minutes').value = settings.minutes;
  getElement('text').value = settings.text;
  getElement('form').elements.area.value = settings.area;
  renderForm();
}

// Form values are text, saved ones may be numbers, so compare them as text.
function isDifferent(first, second) {
  return Object.keys(first).some((name) => String(first[name]) !== String(second[name]));
}

const hasUnsavedChanges = () => isDifferent(readForm(), savedSettings);

// Everything that follows what is typed: presets, text length, preview, save bar.
function renderForm() {
  const values = readForm();
  const preview = ShortsLogic.cleanSettings(values);
  getElement('enabled-label').textContent = values.enabled ? 'On' : 'Off';
  getElement('text-length').textContent = `${values.text.length} / 300`;
  getElement('preview-text').textContent = preview.text;
  getElement('preview-time').textContent = ShortsLogic.formatRemainingTime(preview.minutes * 60_000);
  for (const button of document.querySelectorAll('[data-preset]')) {
    button.setAttribute('aria-pressed', button.value === values[button.dataset.preset]);
  }
  renderSaveBar();
}

function showNotice(text) {
  notice = { text, until: Date.now() + NOTICE_MS };
  renderSaveBar();
}

function renderSaveBar() {
  const canSave = hasUnsavedChanges();
  const showsNotice = Date.now() < notice.until;
  const needsPin = canSave && hasPin &&
    ShortsLogic.needsPinToSave(latestState, savedSettings, Date.now());
  let message = canSave ? 'Unsaved changes' : '';
  if (needsPin) message = saveError || 'Enter the PIN to save during a block';
  if (showsNotice) message = notice.text;
  // Only write on a real change, or screen readers repeat it every second.
  if (getElement('message').textContent !== message) getElement('message').textContent = message;
  getElement('block-pin').hidden = !needsPin;
  getElement('save').hidden = getElement('discard').hidden = !canSave;
  getElement('save-bar').classList.toggle('open', canSave || showsNotice);
}

function renderStatus(state, history, now) {
  const { enabled, limit } = savedSettings;
  const watched = state.seen.length;
  const shortsLeft = ShortsLogic.getShortsLeft(state, savedSettings);

  const resetTime = ShortsLogic.getBreakResetTime(state, savedSettings);
  const resetNote = watched > 0 && Number.isFinite(resetTime)
    ? ` Resets in ${ShortsLogic.formatRemainingTime(resetTime - now)} without Shorts.`
    : '';

  let status = {
    number: shortsLeft,
    label: `${shortsLeft === 1 ? 'Short' : 'Shorts'} left before the block`,
    note: `${watched} of ${limit} watched in the active period.${resetNote}`,
    progress: watched / limit,
  };
  if (!enabled) {
    status = { number: 'Off', label: '', note: 'Shorts are not counted or blocked.', progress: 0 };
  } else if (ShortsLogic.isBlocked(state, now)) {
    const blockedFrom = state.blockedFrom ?? now; // missing in blocks started before 0.3.1
    status = {
      number: ShortsLogic.formatRemainingTime(state.blockedUntil - now),
      label: 'until Shorts unlock',
      note: 'A new limit or block length applies after this block.',
      progress: (now - blockedFrom) / (state.blockedUntil - blockedFrom),
    };
  }

  getElement('status-number').textContent = status.number;
  getElement('status-label').textContent = status.label;
  getElement('status-note').textContent = status.note;
  getElement('progress-fill').style.width = `${Math.min(1, Math.max(0, status.progress)) * 100}%`;
  getElement('last-7-days').textContent = ShortsLogic.countWatchedInDays(history, now, 7);
  getElement('last-30-days').textContent = ShortsLogic.countWatchedInDays(history, now, 30);
}

async function refreshPage() {
  const stored = await chrome.storage.local.get(['state', 'settings', 'history', 'pin']);
  const settings = ShortsLogic.cleanSettings(stored.settings);
  const now = Date.now();
  const state = ShortsLogic.getCurrentState(stored.state, settings, now);

  latestState = state;
  hasPin = Boolean(stored.pin);
  renderPinControls();

  // Show settings saved in another tab, but never overwrite unsaved edits here.
  const isFirstLoad = savedSettings === null;
  const shouldFillForm = isFirstLoad || (isDifferent(settings, savedSettings) && !hasUnsavedChanges());
  savedSettings = settings;
  if (shouldFillForm) fillForm(settings);
  else renderSaveBar();
  renderStatus(state, stored.history, now);
}

async function saveForm(event) {
  event.preventDefault();
  const pin = getElement('block-pin').value;
  const { ok } = await chrome.runtime.sendMessage({ type: 'saveSettings', settings: readForm(), pin });
  getElement('block-pin').value = '';
  saveError = !ok && pin ? 'Wrong PIN. Try again.' : '';
  if (ok) {
    const stored = await chrome.storage.local.get('settings');
    savedSettings = ShortsLogic.cleanSettings(stored.settings);
    fillForm(savedSettings);
    showNotice('Saved');
  }
  await refreshPage();
}

// The setup section shows until a PIN exists. After that, the key button opens the dialog.
function renderPinControls() {
  getElement('pin-section').hidden = hasPin;
  getElement('open-pin-dialog').hidden = !hasPin;
}

async function sendPinChange(message, messageElement, successText) {
  const { ok, reason } = await chrome.runtime.sendMessage(message);
  messageElement.textContent = ok ? '' : PIN_ERRORS[reason] ?? RELOAD_MESSAGE;
  if (ok) showNotice(successText);
  await refreshPage();
  return ok;
}

async function setFirstPin(event) {
  event.preventDefault();
  const newPin = getElement('first-pin').value;
  const ok = await sendPinChange({ type: 'savePin', newPin }, getElement('setup-message'), 'PIN set');
  if (ok) getElement('first-pin').value = '';
}

async function sendFromDialog(message, successText) {
  const currentPin = getElement('current-pin').value;
  const ok = await sendPinChange({ ...message, currentPin }, getElement('pin-message'), successText);
  if (ok) getElement('pin-dialog').close();
  else getElement('current-pin').select();
}

function changePin(event) {
  event.preventDefault();
  sendFromDialog({ type: 'savePin', newPin: getElement('new-pin').value }, 'PIN changed');
}

function removePin() {
  if (!getElement('current-pin').reportValidity()) return; // still empty
  sendFromDialog({ type: 'removePin' }, 'PIN removed');
}

function openPinDialog() {
  getElement('pin-form').reset();
  getElement('pin-message').textContent = '';
  getElement('pin-dialog').showModal();
}

function discardChanges() {
  saveError = '';
  getElement('block-pin').value = '';
  fillForm(savedSettings);
}

function handleInput() {
  saveError = '';
  notice.until = 0;
  renderForm();
}

function handleClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const { stepUp, stepDown, preset } = button.dataset;
  if (stepUp) getElement(stepUp).stepUp();
  else if (stepDown) getElement(stepDown).stepDown();
  else if (preset) getElement(preset).value = button.value;
  else return;
  handleInput();
}

getElement('form').addEventListener('submit', saveForm);
getElement('form').addEventListener('input', handleInput);
getElement('fields').addEventListener('click', handleClick);
getElement('discard').addEventListener('click', discardChanges);
getElement('setup-form').addEventListener('submit', setFirstPin);
getElement('open-pin-dialog').addEventListener('click', openPinDialog);
getElement('cancel-pin').addEventListener('click', () => getElement('pin-dialog').close());
getElement('pin-form').addEventListener('submit', changePin);
getElement('remove-pin').addEventListener('click', removePin);

refreshPage();
setInterval(refreshPage, 1000);
