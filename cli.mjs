#!/usr/bin/env node
import { audit, formatAudit } from './lib/audit.mjs';
import { formatBench, runBench } from './bench/bench.mjs';

const [cmd = 'help', ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 && rest[i + 1] ? rest[i + 1] : fallback;
};

if (cmd === 'audit') {
  console.log(formatAudit(audit({ days: Number(opt('days', 30)), project: opt('project'), top: Number(opt('top', 10)) })));
} else if (cmd === 'bench') {
  console.log(formatBench(runBench()));
} else {
  console.log(`token-diet — keep tool output from eating your Claude Code context

  token-diet audit [--days 30] [--project <name>] [--top 10]
      Scan your local transcripts and show where your context went.
  token-diet bench
      Reproducible benchmark: naive vs token-diet commands.`);
}
