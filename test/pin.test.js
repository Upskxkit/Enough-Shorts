const test = require('node:test');
const assert = require('node:assert/strict');
const { createPinRecord, isPinCorrect } = require('../pin.js');

test('only the right PIN matches, also after being saved as JSON', async () => {
  const record = JSON.parse(JSON.stringify(await createPinRecord('0420')));
  assert.equal(await isPinCorrect('0420', record), true);
  for (const pin of ['420', '0421', '', undefined]) assert.equal(await isPinCorrect(pin, record), false);
});

test('the PIN is not stored, and equal PINs give different records', async () => {
  const [first, second] = [await createPinRecord('1234'), await createPinRecord('1234')];
  assert.deepEqual(Object.keys(first), ['salt', 'hash']);
  assert.notDeepEqual(first.hash, second.hash);
});
