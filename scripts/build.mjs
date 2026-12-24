// Joins js/index.js and the WebAssembly file into dist/. `--blood` first rebuilds the WebAssembly from src/ (needs the
// Blood compiler, a clang with wasm32 and wasm-ld; see README).
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
if (process.argv.includes('--blood')) {
  execFileSync('blood', ['build', 'pda.root', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', 'js/blood-pda.wasm'], { stdio: 'inherit' });
}
const wasm = readFileSync('js/blood-pda.wasm');
const [web3, ...rest] = readFileSync('js/index.js', 'utf8').split('\n');
const main = rest.join('\n').replace(/^import .*\n/gm, '');
const head = '// blood-pda: built by scripts/build.mjs from js/ and src/. Do not edit.\n';
const code = `const WASM = '${wasm.toString('base64')}';\n${main}`;
const names = [...main.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.js', `${head}${web3}\n${code}`);
writeFileSync('dist/index.cjs', `${head}'use strict';\nconst { PublicKey: Web3PublicKey } = require('@solana/web3.js');\n${code.replace(/^export function/gm, 'function')}
Object.assign(exports, { ${names.join(', ')} });\n`);
copyFileSync('js/index.d.ts', 'dist/index.d.ts');
copyFileSync('js/index.d.ts', 'dist/index.d.cts');
console.log(`dist/index.js ${readFileSync('dist/index.js').length} bytes, WebAssembly ${wasm.length} bytes`);
