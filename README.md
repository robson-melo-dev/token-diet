<h1 align="center">token-diet 🥗</h1>

<p align="center">
  <strong>Stop tool output from eating your Claude Code context window.</strong><br>
  Guard hooks that block wasteful <code>cat</code> / <code>ls -R</code> / noisy test runs, plus an audit that shows where your context actually went.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-plugin-D97757" alt="Claude Code plugin">
  <img src="https://img.shields.io/badge/dependencies-0-blue" alt="zero dependencies">
  <a href="README.pt-BR.md"><img src="https://img.shields.io/badge/lang-pt--BR-009C3B" alt="Português"></a>
</p>

---

Every byte a tool prints stays in the conversation and counts against your context window **on every later turn**. One `cat` of a 1,500-line file or one verbose `npm test` can cost more context than the rest of your session, push you into auto-compaction sooner, and leave less room for actual reasoning.

**token-diet** fixes this where it happens: before the tool runs.

```text
● Bash(npm test)
  ⎿  [token-diet] `npm test` can print hundreds of lines. Add the runner's quiet flag
     (-q / --silent) and filter: `npm test 2>&1 | tail -n 30` or `| grep -iE "error|fail" -A 5`.

● Bash(npm test --silent 2>&1 | tail -n 30)
  ⎿  FAIL invoice › totals › rounds half-up ...
```

Claude gets the reason and the cheaper command, and retries on its own.

## Benchmark

The same four everyday operations, done the naive way and the token-diet way. Reproduce with `npx github:robson-melo-dev/token-diet bench`.

| Operation | Naive | token-diet | Saved |
|---|---:|---:|---:|
| Run a noisy test suite (1 failure)<br>`npm test` → `npm test --silent 2>&1 \| tail -n 30` | 3,124 | 186 | 94% |
| Find a function in a 1,500-line file<br>`cat src/pricing.ts` → `grep -n` + `sed -n '806,855p'` | 22,141 | 736 | 97% |
| Understand a project layout (600 files)<br>`ls -R` → `tree -L 2` | 9,268 | 59 | 99% |
| Find the error in a 900-line build log<br>`npm run build` → `… \| grep -iE "error\|fail" -A 3` | 13,054 | 19 | 100% |
| **Total** | **47,587** | **1,000** | **98%** |

<sub>Tokens of tool output (characters ÷ 4). Synthetic fixtures, deterministic. This measures the operations token-diet changes, not a whole session: your real savings depend on how often these patterns show up. Run the audit below to see it in your own history.</sub>

## Install

```bash
claude plugin marketplace add robson-melo-dev/token-diet
claude plugin install token-diet@token-diet
```

Requires Node.js 18+. Restart Claude Code after installing.

## Audit your own sessions

```bash
npx github:robson-melo-dev/token-diet audit --days 30
```

It reads your local transcripts (`~/.claude/projects`), nothing leaves your machine, and prints:

- **where your context went**, grouped by tool and command (`Bash: cat`, `Read (whole file)`, `WebSearch`…);
- **the biggest single tool results**;
- **how many tokens token-diet would have avoided**, by rule.

Options: `--days <n>`, `--project <folder name>`, `--top <n>`.

## What it does

| Piece | How |
|---|---|
| **Guard** (`PreToolUse` hook on `Bash` and `Read`) | Blocks the call and tells Claude what to run instead |
| **Rules** (`SessionStart` hook) | Injects short context-budget rules at session start |
| **Audit** | Measures tool-output cost in your real transcripts |
| **Bench** | Reproducible naive vs token-diet comparison |

### Rules enforced

| Rule | Blocks | Suggests |
|---|---|---|
| `cat-large-file` | `cat file` when the file has more than 300 lines | `grep -n` to locate, then `sed -n 'X,Yp'` / `head -n 50` |
| `read-large-file` | `Read` of a 300+ line text file without `limit` | Grep first, then Read with `offset` / `limit` |
| `recursive-listing` | `ls -R`, unbounded `tree` | `ls`, `tree -L 2`, `find . -maxdepth 2` |
| `noisy-test-or-build` | `npm test`, `pytest`, `vitest`, `jest`, `cargo test`, `dotnet test`, `mvn`, `gradle`, `npm run build`… with no quiet flag and no filter | `-q` / `--silent` and `2>&1 \| tail -n 30` |

Piped or redirected commands are never blocked (`ls -R | head` is fine).

### Escape hatches

- Append `# token-diet:allow` to a command to run it as-is.
- `TOKEN_DIET=off` disables everything for a session.
- `TOKEN_DIET_MAX_LINES=500` changes the large-file threshold (default 300).
- If the hook itself fails for any reason, it lets the call through. It never breaks your session.

## Development

```bash
npm test          # node:test, zero dependencies
npm run bench
npm run audit
```

The rule logic lives in [`plugin/hooks/rules-engine.mjs`](plugin/hooks/rules-engine.mjs) and is shared by the guard and the audit. New rules are welcome: open an issue with the command that flooded your context.

## Support

If token-diet saved you tokens (and money), consider supporting:

- ⭐ **Star the repo.** It helps other people find it.
- 💖 [GitHub Sponsors](https://github.com/sponsors/robson-melo-dev)
- 🇧🇷 Pix via [LivePix](https://livepix.gg/asaventurasderobson)

## Author

Built by **Robson Melo de Souza**, a fullstack developer working on AI-assisted development and automation. Open to remote contracts: [LinkedIn](https://www.linkedin.com/in/robsonthedev/) · [GitHub](https://github.com/robson-melo-dev).

## License

[MIT](LICENSE)
