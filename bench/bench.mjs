// Reproducible synthetic benchmark: the same four everyday operations done the "naive" way
// and the token-diet way. Deterministic, no network, no model calls.
import { toTokens } from '../lib/audit.mjs';

const lines = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).join('\n');

const traceback = lines(14, (i) => `    at frame${i} (src/billing/invoice.ts:${40 + i}:${(i * 7) % 30})`);

function noisyTests() {
  const naive =
    lines(300, (i) => `Mocking data block ${i}... OK`) +
    '\n' +
    lines(120, (i) => `  PASS  suite ${Math.ceil(i / 10)} › case ${i}`) +
    `\n  FAIL  invoice › totals › rounds half-up\nExpected: 10.05\nReceived: 10.04\n${traceback}\nTests: 1 failed, 120 passed, 121 total`;
  const diet = `  FAIL  invoice › totals › rounds half-up\nExpected: 10.05\nReceived: 10.04\n${traceback}\nTests: 1 failed, 120 passed, 121 total`;
  return { name: 'Run a noisy test suite (1 failure)', naiveCmd: 'npm test', dietCmd: 'npm test --silent 2>&1 | tail -n 30', naive, diet };
}

function largeFile() {
  const src = lines(1500, (i) =>
    i === 812 ? 'export function applyDiscount(total, coupon) {' : `  const value${i} = compute(${i}, options); // line ${i}`,
  );
  const all = src.split('\n');
  const naive = all.map((l, i) => `${i + 1}\t${l}`).join('\n');
  const grep = '812:export function applyDiscount(total, coupon) {';
  const window = all.slice(805, 855).map((l, i) => `${806 + i}\t${l}`).join('\n');
  return {
    name: 'Find a function in a 1,500-line file',
    naiveCmd: 'cat src/pricing.ts',
    dietCmd: "grep -n applyDiscount src/pricing.ts && sed -n '806,855p' src/pricing.ts",
    naive,
    diet: `${grep}\n${window}`,
  };
}

function recursiveListing() {
  const out = [];
  const top = [];
  for (let d = 1; d <= 12; d++) {
    top.push(`module${d}`);
    out.push(`./src/module${d}:`);
    for (let f = 1; f <= 50; f++) out.push(`component${f}.tsx  component${f}.test.tsx  component${f}.module.css`);
    out.push('');
  }
  return {
    name: 'Understand a project layout (600 files)',
    naiveCmd: 'ls -R',
    dietCmd: 'tree -L 2',
    naive: out.join('\n'),
    diet: `.\n├── package.json\n├── README.md\n└── src\n${top.map((t) => `    ├── ${t}`).join('\n')}`,
  };
}

function buildLog() {
  const naive =
    lines(880, (i) => `[webpack] asset chunk-${i}.js ${(i * 37) % 900} KiB [emitted] [minimized]`) +
    '\nERROR in ./src/app.tsx 42:7\nModule not found: Error: Can\'t resolve "./routes"\n' +
    lines(12, (i) => `[webpack] asset vendor-${i}.js emitted`);
  const diet = 'ERROR in ./src/app.tsx 42:7\nModule not found: Error: Can\'t resolve "./routes"';
  return { name: 'Find the error in a 900-line build log', naiveCmd: 'npm run build', dietCmd: 'npm run build 2>&1 | grep -iE "error|fail" -A 3', naive, diet };
}

export function runBench() {
  return [noisyTests(), largeFile(), recursiveListing(), buildLog()].map((s) => ({
    ...s,
    naiveTokens: toTokens(s.naive.length),
    dietTokens: toTokens(s.diet.length),
  }));
}

export function formatBench(rows) {
  const fmt = (n) => n.toLocaleString('en-US');
  const esc = (s) => s.replace(/\|/g, '\\|');
  const out = ['| Operation | Naive | token-diet | Saved |', '|---|---:|---:|---:|'];
  let n = 0;
  let d = 0;
  for (const r of rows) {
    n += r.naiveTokens;
    d += r.dietTokens;
    out.push(`| ${r.name}<br>\`${esc(r.naiveCmd)}\` → \`${esc(r.dietCmd)}\` | ${fmt(r.naiveTokens)} | ${fmt(r.dietTokens)} | ${(((r.naiveTokens - r.dietTokens) / r.naiveTokens) * 100).toFixed(0)}% |`);
  }
  out.push(`| **Total** | **${fmt(n)}** | **${fmt(d)}** | **${(((n - d) / n) * 100).toFixed(0)}%** |`);
  return out.join('\n');
}
