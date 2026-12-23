#!/usr/bin/env node
// PreToolUse hook: blocks Bash/Read calls that would flood the context window.
// Exit 2 + stderr tells Claude why and what to run instead. Any internal error exits 0
// so the hook can never break a session.
import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { evaluate } from './rules-engine.mjs';

const HUGE = 20 * 1024 * 1024;

function lineCounter(cwd) {
  return (file) => {
    try {
      const path = isAbsolute(file) ? file : resolve(cwd || process.cwd(), file);
      const st = statSync(path);
      if (!st.isFile()) return -1;
      if (st.size > HUGE) return Number.MAX_SAFE_INTEGER;
      const text = readFileSync(path, 'utf8');
      return text.split('\n').length;
    } catch {
      return -1;
    }
  };
}

async function main() {
  if (process.env.TOKEN_DIET === 'off') return;
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const payload = JSON.parse(raw || '{}');
  const verdict = evaluate(payload.tool_name, payload.tool_input, {
    maxLines: Number(process.env.TOKEN_DIET_MAX_LINES) || 300,
    countLines: lineCounter(payload.cwd),
  });
  if (!verdict) return;
  process.stderr.write(
    `[token-diet] ${verdict.message}\n` +
      `(To run it anyway, append "# token-diet:allow" to the command, or set TOKEN_DIET=off.)\n`,
  );
  process.exit(2);
}

main().catch(() => process.exit(0));
