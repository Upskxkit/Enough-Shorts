// Stores the unlock PIN as a salted hash, so the PIN itself is never saved.
const HASH_ITERATIONS = 200_000;

async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const algorithm = { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations: HASH_ITERATIONS };
  return Array.from(new Uint8Array(await crypto.subtle.deriveBits(algorithm, key, 256)));
}

async function createPinRecord(pin) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await hashPin(pin, salt) };
}

async function isPinCorrect(pin, record) {
  const hash = await hashPin(String(pin ?? ''), record.salt);
  return hash.join() === record.hash.join();
}

if (typeof module !== 'undefined') module.exports = { createPinRecord, isPinCorrect };
