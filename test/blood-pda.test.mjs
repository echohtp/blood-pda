// Compares web3.js with the patch against a second, untouched copy of web3.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const path = require.resolve('@solana/web3.js');
const plain = require(path).PublicKey;
delete require.cache[path];
const { PublicKey } = await import('@solana/web3.js');
const { patch, unpatch, active } = await import('../dist/index.js');
const { getAssociatedTokenAddressSync } = await import('@solana/spl-token');
const anchor = (await import('@coral-xyz/anchor')).default;

const outcome = (f) => { try { return f(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const flat = (r) => (Array.isArray(r) ? `${r[0].toBase58()} ${r[1]}` : r?.toBase58?.() ?? r);
/** Same result, or the same error, from both. */
const same = (name, make) => assert.deepEqual(flat(outcome(() => PublicKey[name](...make(PublicKey)))), flat(outcome(() => plain[name](...make(plain)))));
const bytes32 = (v) => Buffer.from(v.toString(16).padStart(64, '0'), 'hex').reverse();

test('the patch is on, and the other copy is untouched', () => {
  assert.notEqual(PublicKey, plain);
  assert.equal(active(), true);
  assert.equal(active(plain), false);
});

test('4,000 random addresses, 0 to 16 seeds of 0 to 32 bytes', () => {
  for (let i = 0; i < 4000; i++) {
    const program = randomBytes(32);
    const seeds = Array.from({ length: i % 17 }, (_, k) => randomBytes((i * 7 + k * 5) % 33));
    same('findProgramAddressSync', (P) => [seeds, new P(program)]);
  }
});

test('every length of seeds from 0 to 512 bytes, so every place the bump can fall in a hash block', () => {
  for (let size = 0; size <= 512; size++) {
    const all = randomBytes(size);
    const seeds = [];
    for (let at = 0; at < size; at += 32) seeds.push(all.subarray(at, at + 32));
    same('findProgramAddressSync', (P) => [seeds, new P(Buffer.alloc(32, size))]);
  }
});

test('createProgramAddressSync, on and off the curve', () => {
  let refused = 0;
  for (let i = 0; i < 1500; i++) {
    const [seed, program] = [randomBytes(i % 33), randomBytes(32)];
    same('createProgramAddressSync', (P) => [[seed], new P(program)]);
    if (typeof outcome(() => PublicKey.createProgramAddressSync([seed], new PublicKey(program))) === 'string') refused++;
  }
  assert.ok(refused > 600 && refused < 900);
});

test('isOnCurve: random points, and every edge of the rules', () => {
  for (let i = 0; i < 5000; i++) { const b = randomBytes(32); same('isOnCurve', () => [b]); }
  const p = 2n ** 255n - 19n;
  for (const base of [0n, p, 2n ** 255n - 1n, 2n ** 254n, p / 2n, 2n ** 240n, 2n ** 30n]) {
    for (let d = -45n; d <= 45n; d++) {
      const y = base + d;
      if (y >= 0n && y < 2n ** 255n) for (const sign of [0n, 1n]) { const b = bytes32(y | (sign << 255n)); same('isOnCurve', () => [b]); }
    }
  }
  for (let bit = 0n; bit < 256n; bit++) { const b = bytes32(1n << bit); same('isOnCurve', () => [b]); }
});

test('odd input gives the same result or the same error', () => {
  const key = randomBytes(32);
  for (const seeds of [
    [Buffer.alloc(33)], [[1, 2, 3]], ['text'], [new Uint8Array(3), [4]], Array.from({ length: 20 }, () => Buffer.alloc(32, 1)),
    [new Uint8Array(randomBytes(40).buffer, 0, 8)], [null], [undefined], [5], null, undefined, 'seeds', new Uint8Array(4), {},
  ]) for (const name of ['findProgramAddressSync', 'createProgramAddressSync']) same(name, (P) => [seeds, new P(key)]);
  for (const program of [null, undefined, 'text', key, {}]) same('findProgramAddressSync', () => [[Buffer.from('a')], program]);
  for (const value of ['11111111111111111111111111111111', 'not a key', '', 0, 1, 255, null, undefined, Buffer.alloc(33, 1), new Uint8Array(3), [1, 2]]) same('isOnCurve', () => [value]);
  same('isOnCurve', (P) => [new P(key)]);
});

test('called without its class, or from a subclass, like the original', () => {
  const [a, b] = [PublicKey, plain].map((P) => { const { findProgramAddressSync } = P; return outcome(() => findProgramAddressSync([], new P(1))); });
  assert.equal(a, b);
  const [c, d] = [PublicKey, plain].map((P) => { class Mine extends P { static createProgramAddressSync() { return 'mine'; } } return Mine.findProgramAddressSync([], new P(1)); });
  assert.deepEqual(c, d);
});

test('the async versions', async () => {
  const [seed, program] = [randomBytes(9), randomBytes(32)];
  assert.equal(flat(await PublicKey.findProgramAddress([seed], new PublicKey(program))), flat(await plain.findProgramAddress([seed], new plain(program))));
  await assert.rejects(PublicKey.findProgramAddress([Buffer.alloc(40)], new PublicKey(program)), TypeError);
});

test('results do not share memory', () => {
  const program = new PublicKey(randomBytes(32));
  const first = PublicKey.findProgramAddressSync([Buffer.from('a')], program)[0];
  const text = first.toBase58();
  PublicKey.findProgramAddressSync([Buffer.from('b')], program);
  assert.equal(first.toBase58(), text);
});

test('spl-token and Anchor use it without any change', () => {
  const [owner, mint] = [PublicKey.unique(), PublicKey.unique()];
  const quick = [getAssociatedTokenAddressSync(mint, owner, true), anchor.utils.token.associatedAddress({ mint, owner })].map(String);
  const original = PublicKey.findProgramAddressSync;
  let calls = 0;
  PublicKey.findProgramAddressSync = function (...a) { calls++; return original.apply(this, a); };
  getAssociatedTokenAddressSync(mint, owner, true);
  anchor.utils.token.associatedAddress({ mint, owner });
  PublicKey.findProgramAddressSync = original;
  assert.equal(calls, 2);
  unpatch();
  assert.deepEqual([getAssociatedTokenAddressSync(mint, owner, true), anchor.utils.token.associatedAddress({ mint, owner })].map(String), quick);
  assert.equal(active(), false);
  assert.equal(patch(), true);
});

test('patching twice does nothing, and another class is refused', () => {
  const now = PublicKey.findProgramAddressSync;
  assert.equal(patch(), true);
  assert.equal(PublicKey.findProgramAddressSync, now);
  assert.throws(() => patch(class {}), TypeError);
});

const child = (code) => execFileSync(process.execPath, code, { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
test('without WebAssembly, web3.js keeps its own functions', () => {
  assert.equal(child(['--input-type=module', '-e', `
    import { PublicKey } from '@solana/web3.js'; const own = PublicKey.findProgramAddressSync; delete globalThis.WebAssembly;
    const { active } = await import('./dist/index.js'); console.log(active(), PublicKey.findProgramAddressSync === own);`]), 'false true');
});
test('require() works', () => {
  assert.equal(child(['-e', "const { active } = require('./dist/index.cjs'); console.log(active(), require('@solana/web3.js').PublicKey.findProgramAddressSync([], require('@solana/web3.js').SystemProgram.programId)[1] > 0)"]), 'true true');
});
