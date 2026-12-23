#!/usr/bin/env node
// SessionStart hook: injects the token-diet working rules into Claude's context.
import { readFileSync } from 'node:fs';

if (process.env.TOKEN_DIET !== 'off') {
  try {
    process.stdout.write(readFileSync(new URL('../rules.md', import.meta.url), 'utf8'));
  } catch {
    // Missing rules file: start the session without them.
  }
}
