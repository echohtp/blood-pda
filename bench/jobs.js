// The calls apps make, before and after `import 'blood-pda'`. Same inputs in turn, results compared. Runs in Node, Bun and
// browsers. Returns microseconds per call, the median of nine rounds.
import { Keypair, PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { active, patch, unpatch } from '../dist/index.js';

const COUNT = 1000;
const ROUNDS = 9;
const WARMUP = 3;

export function run() {
  const owner = Keypair.generate().publicKey; // a wallet: on the curve
  const mints = Array.from({ length: COUNT }, () => new PublicKey(crypto.getRandomValues(new Uint8Array(32))));
  const jobs = {
    getAssociatedTokenAddressSync: (mint) => getAssociatedTokenAddressSync(mint, owner),
    findProgramAddressSync: (mint) => PublicKey.findProgramAddressSync([owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()], ASSOCIATED_TOKEN_PROGRAM_ID),
    isOnCurve: (mint) => PublicKey.isOnCurve(mint),
  };
  const results = {};
  for (const [name, job] of Object.entries(jobs)) {
    const times = { before: [], after: [] };
    const answers = {};
    for (let round = -WARMUP; round < ROUNDS; round++) {
      for (const kind of ['before', 'after']) {
        if (kind === 'after') patch(); else unpatch();
        if (active() !== (kind === 'after')) throw new Error('blood-pda is not available here');
        const start = performance.now();
        const made = mints.map((mint) => job(mint));
        const us = ((performance.now() - start) * 1000) / COUNT;
        if (round >= 0) times[kind].push(us);
        answers[kind] = made.map(String).join();
      }
    }
    if (answers.before !== answers.after) throw new Error(`${name} is wrong`);
    const [before, after] = [times.before, times.after].map((list) => Number(list.sort((a, b) => a - b)[ROUNDS >> 1].toFixed(2)));
    results[name] = { before, after };
  }
  return results;
}
