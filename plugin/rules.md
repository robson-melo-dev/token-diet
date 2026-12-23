# token-diet rules (context budget)

Tool output stays in the context window for the rest of the session. Keep it small.

- **Files:** check size before reading. Locate with `grep -n`, then read 50-line windows (`sed -n 'X,Yp'`, or Read with offset/limit). Never `cat` a large file.
- **Directories:** `ls` or `tree -L 1`/`-L 2`. Never `ls -R` or an unbounded `tree`.
- **Tests and builds:** use the quiet flag (`-q`, `--silent`) and filter output: `2>&1 | tail -n 30` or `| grep -iE "error|fail" -A 5`.
- **Searches:** targeted `grep -n` with `--include`, not broad recursive dumps.
- **Reporting:** on success, report one line (what passed, next step). On failure, report the full error.

A PreToolUse guard enforces the first three rules. If a blocked command is truly needed, append `# token-diet:allow`.
