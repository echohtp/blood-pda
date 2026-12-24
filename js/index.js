import { PublicKey as Web3PublicKey } from '@solana/web3.js';
import { WASM } from './wasm.js';

const MAX_SEED = 32;
const MAX_TOTAL = 512; // Solana's limit: 16 seeds of 32 bytes
const NAMES = ['findProgramAddressSync', 'createProgramAddressSync', 'isOnCurve'];
const patched = new Map(); // PublicKey class: its own functions

let wasm; // undefined: not started, null: not available here
let heap;
let seedsAt;
let programAt;
let outAt;

function start() {
  if (wasm !== undefined) return wasm !== null;
  wasm = null;
  try {
    const raw = atob(WASM);
    const code = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) code[i] = raw.charCodeAt(i);
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(code), {});
    exports.__wasm_call_ctors?.();
    seedsAt = exports.blood_alloc(MAX_TOTAL, 16) >>> 0;
    programAt = exports.blood_alloc(32, 16) >>> 0;
    outAt = exports.blood_alloc(32, 16) >>> 0;
    if (seedsAt === 0 || programAt === 0 || outAt === 0) return false;
    heap = new Uint8Array(exports.memory.buffer);
    wasm = exports;
  } catch {
    // No WebAssembly (React Native) or not allowed here (strict content policy): web3.js keeps its own functions.
  }
  return wasm !== null;
}

/** Copies the seeds in and returns their length, or -1 if these are not plain, valid seeds. */
function load(seeds) {
  if (!Array.isArray(seeds)) return -1;
  let size = 0;
  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    if (!(seed instanceof Uint8Array)) return -1;
    const n = seed.length;
    if (n > MAX_SEED || size + n > MAX_TOTAL) return -1;
    for (let j = 0; j < n; j++) heap[seedsAt + size + j] = seed[j];
    size += n;
  }
  return size;
}

/**
 * Speeds up `findProgramAddressSync`, `createProgramAddressSync` and `isOnCurve` on a web3.js 1.x `PublicKey` class, and
 * with them the async versions and everything that calls them. Anything unusual (other seed types, errors, a subclass)
 * goes to the function web3.js came with. Returns false if WebAssembly is not available, and then changes nothing.
 */
export function patch(PublicKey = Web3PublicKey) {
  if (patched.has(PublicKey)) return true;
  if (NAMES.some((name) => typeof PublicKey?.[name] !== 'function')) throw new TypeError('Expected PublicKey from @solana/web3.js 1.x');
  if (!start()) return false;
  const own = Object.fromEntries(NAMES.map((name) => [name, PublicKey[name]]));

  /** Runs `job` in WebAssembly. Undefined means: let web3.js do this one. */
  const run = (job, self, seeds, programId) => {
    if (wasm === null || self !== PublicKey || !(programId instanceof PublicKey)) return undefined;
    const size = load(seeds);
    if (size < 0) return undefined;
    heap.set(programId.toBuffer(), programAt);
    try {
      return wasm[job](seedsAt, size, programAt, 32, outAt, 32);
    } catch {
      wasm = null; // a crashed engine is not used again
      return undefined;
    }
  };
  const address = () => new PublicKey(heap.slice(outAt, outAt + 32));

  const fast = {
    findProgramAddressSync(seeds, programId) {
      const bump = run('pda_find', this, seeds, programId);
      return bump > 0 && bump < 256 ? [address(), bump] : own.findProgramAddressSync.call(this, seeds, programId);
    },
    createProgramAddressSync(seeds, programId) {
      const found = run('pda_create', this, seeds, programId);
      if (found === 1) return address();
      if (found === 0) throw new Error('Invalid seeds, address must fall off the curve');
      return own.createProgramAddressSync.call(this, seeds, programId);
    },
    isOnCurve(pubkeyData) {
      if (wasm !== null) {
        const bytes = new PublicKey(pubkeyData).toBuffer();
        heap.set(bytes, outAt);
        try {
          const answer = wasm.pda_on_curve(outAt, 32);
          if (answer < 2) return answer === 1;
        } catch {
          wasm = null;
        }
      }
      return own.isOnCurve.call(this, pubkeyData);
    },
  };
  for (const name of NAMES) Object.defineProperty(PublicKey, name, { value: fast[name], writable: true, enumerable: false, configurable: true });
  patched.set(PublicKey, own);
  return true;
}

/** Puts back the functions web3.js came with. */
export function unpatch(PublicKey = Web3PublicKey) {
  const own = patched.get(PublicKey);
  if (!own) return;
  for (const name of NAMES) Object.defineProperty(PublicKey, name, { value: own[name], writable: true, enumerable: false, configurable: true });
  patched.delete(PublicKey);
}

/** Is the fast version in use? */
export function active(PublicKey = Web3PublicKey) {
  return patched.has(PublicKey) && wasm !== null;
}

patch();
