const test = require('node:test');
const assert = require('node:assert/strict');
const ShortsLogic = require('../logic.js');

const NOON = new Date(2026, 0, 10, 12).getTime();
const MINUTE_MS = 60_000;
const settings = ShortsLogic.cleanSettings({ limit: 3, minutes: 5 });
const watchShorts = (ids, now = NOON) =>
  ids.reduce((state, id) => ShortsLogic.countShort(state, settings, id, now), undefined);

test('allows N shorts, blocks on entering the next one', () => {
  const state = watchShorts(['a', 'b', 'c']);
  assert.equal(ShortsLogic.isBlocked(state, NOON), false);
  assert.equal(ShortsLogic.blockIfLimitReached(state, settings, 'd', NOON).blockedUntil, NOON + 5 * MINUTE_MS);
});

test('a repeated short neither counts nor blocks', () => {
  assert.equal(watchShorts(['a', 'a', 'a']).seen.length, 1);
  assert.equal(ShortsLogic.isBlocked(ShortsLogic.blockIfLimitReached(watchShorts(['a', 'b', 'c']), settings, 'b', NOON), NOON), false);
});

test('entering without watching does not count', () => {
  assert.equal(ShortsLogic.blockIfLimitReached(undefined, settings, 'a', NOON).seen.length, 0);
});

test('activity during a block does not extend it', () => {
  const state = ShortsLogic.blockIfLimitReached(watchShorts(['a', 'b', 'c']), settings, 'd', NOON);
  assert.deepEqual(ShortsLogic.countShort(state, settings, 'e', NOON + MINUTE_MS), state);
});

test('counter resets exactly when the block ends', () => {
  const state = ShortsLogic.blockIfLimitReached(watchShorts(['a', 'b', 'c']), settings, 'd', NOON);
  assert.equal(ShortsLogic.isBlocked(state, NOON + 5 * MINUTE_MS - 1), true);
  assert.deepEqual(ShortsLogic.getCurrentState(state, NOON + 5 * MINUTE_MS).seen, []);
});

test('midnight resets the counter but not a running block', () => {
  const late = new Date(2026, 0, 10, 23, 58).getTime();
  const state = watchShorts(['a', 'b', 'c'], late);
  assert.deepEqual(ShortsLogic.getCurrentState(state, late + 3 * MINUTE_MS).seen, []);
  const blocked = ShortsLogic.blockIfLimitReached(state, settings, 'd', late);
  assert.equal(ShortsLogic.isBlocked(ShortsLogic.getCurrentState(blocked, late + 3 * MINUTE_MS), late + 3 * MINUTE_MS), true);
});

test('disabled means no counting and no blocking', () => {
  const off = { ...settings, enabled: false };
  assert.equal(ShortsLogic.countShort(undefined, off, 'a', NOON).seen.length, 0);
  assert.equal(ShortsLogic.blockIfLimitReached(watchShorts(['a', 'b', 'c']), off, 'd', NOON).blockedUntil, 0);
});

test('bad settings are clamped or replaced by defaults', () => {
  assert.deepEqual(ShortsLogic.cleanSettings({}), ShortsLogic.DEFAULTS);
  const state = ShortsLogic.cleanSettings({ limit: 0, minutes: '99999', text: '   ' });
  assert.deepEqual([state.limit, state.minutes, state.text], [1, 1440, ShortsLogic.DEFAULTS.text]);
  assert.equal(ShortsLogic.cleanSettings({ limit: 'abc' }).limit, 10);
});

test('only Shorts URLs are recognised', () => {
  assert.equal(ShortsLogic.getShortId('/shorts/abc_-123'), 'abc_-123');
  for (const pathname of ['/watch', '/', '/shorts', '/shorts/', '/@me/shorts']) assert.equal(ShortsLogic.getShortId(pathname), null);
});

test('countdown format', () => {
  assert.equal(ShortsLogic.formatRemainingTime(61_000), '01:01');
  assert.equal(ShortsLogic.formatRemainingTime(3_661_000), '1:01:01');
  assert.equal(ShortsLogic.formatRemainingTime(-5), '00:00');
});

test('Shorts left never goes below zero', () => {
  assert.equal(ShortsLogic.getShortsLeft(watchShorts(['a']), settings), 2);
  assert.equal(ShortsLogic.getShortsLeft(watchShorts(['a', 'b', 'c']), { ...settings, limit: 1 }), 0);
});

test('7 and 30 day totals include today and stop at the right day', () => {
  const daysAgo = (days) => new Date(2026, 0, 10 - days, 12).getTime();
  let history;
  for (const days of [30, 29, 7, 6, 0, 0]) history = ShortsLogic.addToHistory(history, daysAgo(days));
  assert.equal(ShortsLogic.countWatchedInDays(history, NOON, 7), 3);
  assert.equal(ShortsLogic.countWatchedInDays(history, NOON, 30), 5);
  assert.equal(Object.keys(history).length, 4); // the day 30 days ago was dropped
  assert.equal(ShortsLogic.countWatchedInDays(undefined, NOON, 7), 0);
});

test('badge shows Shorts left, then time left, and nothing when disabled', () => {
  const state = watchShorts(['a']);
  const blockedFor = (minutes) => ({ ...state, blockedUntil: NOON + minutes * MINUTE_MS });
  assert.equal(ShortsLogic.getBadgeText(state, settings, NOON), '2');
  assert.equal(ShortsLogic.getBadgeText(blockedFor(5), settings, NOON), '5m');
  assert.equal(ShortsLogic.getBadgeText(blockedFor(1440), settings, NOON), '24h');
  assert.equal(ShortsLogic.getBadgeText(state, { ...settings, enabled: false }, NOON), '');
});

test('badge refreshes each minute of a block, otherwise at midnight', () => {
  const state = { ...watchShorts(['a']), blockedUntil: NOON + 5 * MINUTE_MS };
  assert.equal(ShortsLogic.getNextBadgeChange(state, NOON), NOON + MINUTE_MS);
  assert.equal(ShortsLogic.getNextBadgeChange(state, NOON + 4.5 * MINUTE_MS), state.blockedUntil);
  assert.equal(ShortsLogic.getNextBadgeChange(watchShorts(['a']), NOON), new Date(2026, 0, 11).getTime());
});
