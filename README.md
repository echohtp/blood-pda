<p align="center">
  <a href="https://echohtp.github.io/blood-pda/"><img src="docs/img/banner.svg" alt="blood-pda: faster Solana token addresses with one import" width="100%"></a>
</p>

<p align="center">
  <a href="https://echohtp.github.io/blood-pda/"><b>Run it in your browser</b></a>
</p>

**blood-pda** makes program-derived addresses (PDAs) and token addresses in [`@solana/web3.js`](https://github.com/solana-foundation/solana-web3.js) faster: <!--node-->26× on Node 24, <!--chrome-->6× in Chrome. You add one import and change no calls. The core is written in [Blood](https://blood-lang.org) and ships as 15 KB of WebAssembly inside the package.

```sh
npm i github:echohtp/blood-pda
```

Put this on the first line of the file where your app starts:

```js
import 'blood-pda'
```

`require('blood-pda')` works too. Your code, `@solana/spl-token` and Anchor all speed up, because they all call the same functions on `PublicKey`.

## Numbers

<img src="docs/img/numbers.svg" alt="Bar chart of the time to compute one token address in five JavaScript engines, with and without blood-pda. The table below has the numbers." width="100%">

Microseconds per call, web3.js as it comes / with blood-pda. Lower is better.

<!-- numbers -->

|  | `getAssociatedTokenAddressSync` | `findProgramAddressSync` | `isOnCurve` |
| --- | --: | --: | --: |
| Node 25 | 270.7 / 9.8, **27.7×** | 199.2 / 7.5, **26.6×** | 85.4 / 2.6, **33.1×** |
| Node 24 | 232.5 / 8.9, **26.2×** | 159.4 / 6.7, **23.7×** | 74.4 / 2.4, **31.4×** |
| Node 22 | 232.2 / 8.5, **27.2×** | 160.6 / 6.3, **25.4×** | 73.7 / 2.2, **33.3×** |
| Chrome 159 | 58.8 / 9.1, **6.5×** | 43.9 / 6.6, **6.7×** | 14.6 / 2.4, **6.1×** |
| Bun 1.3 | 150.8 / 8.8, **17.2×** | 119.8 / 7.1, **16.9×** | 43.5 / 2.1, **20.6×** |

Apple M2 Max, web3.js 1.99.0, 2026-12-24.

<!-- /numbers -->

Each figure is the median of nine rounds of 1,000 calls. Both sides get the same random keys in turn, and every result is compared. `findProgramAddressSync` is measured with the three seeds of a token address.

The gain in Chrome is smaller because its newer engine runs web3.js's own math much faster. Later Node versions will probably show the same.

Run it on your machine with `npm run bench`, or `npm run bench -- --chrome` for Chrome.

## What it changes

Importing the package replaces three functions on the `PublicKey` class of web3.js:

- `findProgramAddressSync`
- `createProgramAddressSync`
- `isOnCurve`

The async versions call these, so they speed up too. Results and error messages are the same. Anything unusual, such as a seed that is too long or a subclass of `PublicKey`, goes to the function web3.js came with.

```js
import { active, patch, unpatch } from 'blood-pda'

active()            // true when the fast version is in use
unpatch()           // puts web3.js's own functions back
patch()             // and in again
patch(PublicKey)    // for a second copy of web3.js in the same app
```

## Before you use it

- **It changes web3.js while your app runs.** That is how your calls can stay as they are. If your team does not allow that, this is not for you.
- **web3.js 1.x only.** `@solana/kit` works differently and is not touched.
- **React Native sees no change.** Its engine has no WebAssembly, so web3.js keeps its own functions. The same goes for pages whose content policy does not allow `wasm-unsafe-eval`.
- **It is not constant-time.** It only handles public data: addresses and seeds. No private key passes through it.
- **It is new.** Version 0.1, tested side by side with web3.js, not yet proven in production. Blood calls itself early pre-alpha.

## How it works

A PDA is a SHA-256 hash that must not be a point on the Ed25519 curve. About half of all hashes are, so finding one takes two tries on average, and each try needs a curve check. That check is where nearly all the time goes.

web3.js checks by working out the point, which takes a 252-bit power in BigInt math. blood-pda only asks whether a number is a square. A Jacobi symbol answers that with a few hundred small steps on ordinary integers. The method is the one [libsecp256k1](https://github.com/bitcoin-core/secp256k1) uses, adapted to the Ed25519 field.

It also hashes the part of the seeds that never changes only once, when that fills a whole block.

The code is in [`src/pda.blood`](src/pda.blood).

## How it is checked

`npm test` compares blood-pda with a second, untouched copy of web3.js:

- random addresses and seeds of every length, with the same bump
- curve checks on random values and on the edge cases: numbers at and above the field prime, x = 0, the sign bit
- odd and bad input, with the same result or the same error
- the async versions, and calls through spl-token and Anchor

Checked with web3.js 1.70, 1.95, 1.98 and 1.99, on Node 20.20, 22.23, 24.13 and 25.9, Bun 1.3 and Chrome 159. Builds from Vite, webpack and esbuild ran in Chrome.

## Building

`npm run build` puts `dist/` together from `js/`. The WebAssembly file is in the repo, so you only need the Blood compiler to change the core:

```sh
node scripts/build.mjs --blood    # needs blood, and clang and wasm-ld with wasm32 support
npm test
```

`BLOOD_CC` and `BLOOD_WASM_LD` point Blood at a specific clang and wasm-ld.

## License

[MIT](LICENSE). Notices for the parts written by others are in [THIRD_PARTY.md](THIRD_PARTY.md). blood-pda is an independent project, not affiliated with Solana, Blood or their makers. See also [blood58](https://github.com/echohtp/blood58), the same idea for bs58.
