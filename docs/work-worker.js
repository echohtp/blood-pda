// Computes the same 1,000 token addresses with web3.js as it comes and with blood-pda, in turns, and times each batch.
import { PublicKey, unpatch, patch, active } from './vendor/solana.js';

const COUNT = 1000;
const PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'].map((s) => new PublicKey(s));
const key = () => new PublicKey(crypto.getRandomValues(new Uint8Array(32)));
const owner = key();
const mints = Array.from({ length: COUNT }, key);
const job = () => mints.map((mint) => PublicKey.findProgramAddressSync([owner.toBuffer(), PROGRAMS[0].toBuffer(), mint.toBuffer()], PROGRAMS[1]));
const times = [[], []];
const found = [];
for (let round = -2; round < 5; round++) {
  for (const i of [0, 1]) {
    if (i) patch(); else unpatch();
    const start = performance.now();
    found[i] = job();
    if (round >= 0) times[i].push(performance.now() - start);
  }
}
const [before, after] = found.map((list) => list.map(([a, bump]) => `${a.toBase58()} ${bump}`));
postMessage({
  active: active(),
  same: before.every((t, i) => t === after[i]),
  ms: times.map((t) => t.sort((a, b) => a - b)[2]),
  list: after,
});
