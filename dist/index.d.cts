import type { PublicKey } from '@solana/web3.js';

type PublicKeyClass = typeof PublicKey;

/**
 * Speeds up `findProgramAddressSync`, `createProgramAddressSync` and `isOnCurve`. Importing the package already does this
 * for the `@solana/web3.js` it finds. Call it yourself only for a second copy of web3.js.
 * Returns false, and changes nothing, where WebAssembly is not available.
 */
export declare function patch(publicKey?: PublicKeyClass): boolean;
/** Puts back the functions web3.js came with. */
export declare function unpatch(publicKey?: PublicKeyClass): void;
/** Is the fast version in use? */
export declare function active(publicKey?: PublicKeyClass): boolean;
