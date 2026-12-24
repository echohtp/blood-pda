// Fills docs/ (the landing page) with web3.js and the current build to run side by side, and writes the benchmark
// results into the page and the README.
import { build } from 'esbuild';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const results = JSON.parse(readFileSync('bench/results.json', 'utf8'));

const { metafile } = await build({
  stdin: { contents: "export { PublicKey } from '@solana/web3.js'; export { active, patch, unpatch } from './dist/index.js';", resolveDir: '.' },
  inject: ['scripts/buffer.js'],
  plugins: [{ name: 'no-network', setup(b) { // the page never connects to a node, so leave the network clients out
    b.onResolve({ filter: /^(rpc-websockets|jayson\/lib\/client\/browser)$/ }, ({ path }) => ({ path, namespace: 'none' }));
    b.onLoad({ filter: /./, namespace: 'none' }, () => ({ contents: 'export class CommonClient {} export const WebSocket = undefined; export default class {}' }));
  } }],
  define: { global: 'globalThis' },
  bundle: true,
  minify: true,
  format: 'esm',
  metafile: true,
  legalComments: 'none',
  outfile: 'docs/vendor/solana.js',
  banner: { js: '/* @solana/web3.js and blood-pda, for the side by side on this page. Licenses: LICENSES.txt */' },
});
const used = Object.values(metafile.outputs)[0].inputs;
const packages = [...new Set(Object.entries(used).filter(([path, { bytesInOutput }]) => bytesInOutput > 0 && !path.startsWith('(disabled)')).map(([path]) => path.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean))].sort();
const notices = packages.map((dir) => {
  const { name, version, license } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
  if (!file && !license) throw new Error(`${name} has no license`);
  return `${name} ${version} (${license ?? 'license below'})\n\n${file ? readFileSync(`${dir}/${file}`, 'utf8').trim() : 'The package has no license file.'}`;
});
writeFileSync('docs/vendor/LICENSES.txt', `solana.js contains these packages.\n\n${notices.join(`\n\n${'-'.repeat(80)}\n\n`)}\n`);
writeFileSync('docs/results.js', `// Written by scripts/site.mjs from bench/results.json.\nexport default ${JSON.stringify(results, null, 2)};\n`);

const run = (start) => results.runs.find((r) => r.name.startsWith(start));
const times = ({ before, after }) => Math.floor(before / after);
const ATA = 'getAssociatedTokenAddressSync';
const facts = { node: times(run('node 24').jobs[ATA]), chrome: times(run('chrome').jobs[ATA]) };
const fill = (text) => text.replace(/(<!--(node|chrome)-->|<span data-x="(node|chrome)">)\d+/g, (_, tag, a, b) => tag + facts[a ?? b]);
writeFileSync('docs/index.html', fill(readFileSync('docs/index.html', 'utf8')));

const row = (cells) => `| ${cells.join(' | ')} |`;
const names = Object.keys(results.runs[0].jobs);
const table = [
  row(['', ...names.map((n) => `\`${n}\``)]),
  row(['---', ...names.map(() => '--:')]),
  ...results.runs.map((r) => row([r.name[0].toUpperCase() + r.name.slice(1), ...names.map((n) => { const { before, after } = r.jobs[n]; return `${before.toFixed(1)} / ${after.toFixed(1)}, **${(before / after).toFixed(1)}×**`; })])),
  '',
  `${results.machine}, web3.js ${results.web3}, ${results.date}.`,
].join('\n');
if (existsSync('README.md')) {
  const marks = /<!-- numbers -->[^]*?<!-- \/numbers -->/;
  const text = fill(readFileSync('README.md', 'utf8'));
  if (!marks.test(text)) throw new Error('README.md has no place for the numbers');
  writeFileSync('README.md', text.replace(marks, `<!-- numbers -->\n\n${table}\n\n<!-- /numbers -->`));
}
console.log(`${packages.length} packages in docs/vendor/solana.js, ${readFileSync('docs/vendor/solana.js').length} bytes`, facts);
