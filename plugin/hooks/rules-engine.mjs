// Pure rule evaluation shared by the PreToolUse guard and the `audit` command.
// evaluate() returns null when the call is fine, or { rule, message } when it wastes context.

export const ALLOW_MARK = 'token-diet:allow';

const TEST_RUNNER = /^(?:npx\s+)?(?:(?:npm|pnpm|yarn)\s+(?:run\s+)?(?:test|build)|jest|vitest(?:\s+run)?|pytest|python3?\s+-m\s+pytest|cargo\s+(?:test|build)|dotnet\s+(?:test|build)|mvn|\.?\/?gradlew?)\b/;
const QUIET_FLAG = /(?:^|\s)(?:-q|--quiet|--silent|-v\s*q|--verbosity[= ]q(?:uiet)?|--reporter[= ]dots?)(?=\s|$)/;
const BINARY_EXT = /\.(?:png|jpe?g|gif|webp|bmp|ico|pdf|ipynb|zip|gz|mp[34]|mov|wav|woff2?|ttf|onnx)$/i;

// Split "a && b; c || d" into segments. Pipes stay inside their segment on purpose.
export function segments(command) {
  return command
    .split(/&&|\|\||;|\n/)
    .map((s) => s.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)+/, ''))
    .filter(Boolean);
}

const isFiltered = (seg) => /\||>/.test(seg);

export function evaluate(toolName, input = {}, { maxLines = 300, countLines = () => -1 } = {}) {
  if (toolName === 'Bash') return evaluateBash(String(input.command || ''), { maxLines, countLines });
  if (toolName === 'Read') return evaluateRead(input, { maxLines, countLines });
  return null;
}

function evaluateBash(command, { maxLines, countLines }) {
  if (command.includes(ALLOW_MARK)) return null;
  for (const seg of segments(command)) {
    const cat = seg.match(/^cat\s+("[^"]+"|'[^']+'|[^\s|<>]+)\s*$/);
    if (cat) {
      const file = cat[1].replace(/^["']|["']$/g, '');
      const lines = countLines(file);
      if (lines > maxLines) {
        return {
          rule: 'cat-large-file',
          message: `\`${seg}\` would dump ${lines} lines into context. Use \`grep -n <pattern> ${file}\` to locate, then \`sed -n 'START,ENDp' ${file}\` (50-line windows) or \`head -n 50 ${file}\`.`,
        };
      }
    }
    if (/^ls\b/.test(seg) && /\s-[a-zA-Z]*R/.test(seg) && !isFiltered(seg)) {
      return { rule: 'recursive-listing', message: `\`${seg}\` lists every file recursively. Use \`ls\` or \`tree -L 2\` (or \`find . -maxdepth 2\`).` };
    }
    if (/^tree\b/.test(seg) && !/\s-L\s*\d/.test(seg) && !isFiltered(seg)) {
      return { rule: 'recursive-listing', message: `\`${seg}\` has no depth limit. Use \`tree -L 1\` or \`tree -L 2\`.` };
    }
    if (TEST_RUNNER.test(seg) && !QUIET_FLAG.test(seg) && !isFiltered(seg)) {
      return {
        rule: 'noisy-test-or-build',
        message: `\`${seg}\` can print hundreds of lines. Add the runner's quiet flag (-q / --silent) and filter: \`${seg} 2>&1 | tail -n 30\` or \`| grep -iE "error|fail" -A 5\`.`,
      };
    }
  }
  return null;
}

function evaluateRead(input, { maxLines, countLines }) {
  const file = String(input.file_path || '');
  if (!file || input.limit || BINARY_EXT.test(file)) return null;
  const lines = countLines(file);
  if (lines > maxLines) {
    return {
      rule: 'read-large-file',
      message: `${file} has ${lines} lines. Search first (Grep), then Read with offset/limit (e.g. limit: 80) around the match.`,
    };
  }
  return null;
}
