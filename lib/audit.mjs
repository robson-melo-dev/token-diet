// Reads local Claude Code transcripts (~/.claude/projects/**/*.jsonl) and measures how much
// context each kind of tool call consumed. Nothing leaves the machine.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { evaluate, segments } from '../plugin/hooks/rules-engine.mjs';

// What a token-diet-compliant call would still cost (about a 50-line window).
const KEEP_CHARS = 2000;

export const toTokens = (chars) => Math.round(chars / 4);

function resultChars(content) {
  if (typeof content === 'string') return content.length;
  if (Array.isArray(content)) {
    return content.reduce((n, c) => n + (c && c.type === 'text' ? String(c.text || '').length : 0), 0);
  }
  return 0;
}

function signature(name, input = {}) {
  if (name === 'Bash') {
    // Skip setup segments ("cd dir &&", "P=/path;") so the real command names the group.
    const segs = segments(String(input.command || ''));
    const main = segs.find((s) => !/^(?:cd\b|[A-Za-z_][A-Za-z0-9_]*=)/.test(s)) || segs[0] || '';
    const words = main.split(/\s+/);
    return `Bash: ${words.slice(0, /^(?:npm|git|gh|python3?|node|npx)$/.test(words[0]) ? 2 : 1).join(' ')}`;
  }
  if (name === 'Read') return input.limit ? 'Read (windowed)' : 'Read (whole file)';
  return name;
}

function transcriptFiles(root, since, project) {
  const files = [];
  let dirs = [];
  try {
    dirs = readdirSync(root);
  } catch {
    return files;
  }
  for (const dir of dirs) {
    if (project && !dir.toLowerCase().includes(project.toLowerCase())) continue;
    let names = [];
    try {
      names = readdirSync(join(root, dir));
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.jsonl')) continue;
      const path = join(root, dir, name);
      try {
        if (statSync(path).mtimeMs >= since) files.push(path);
      } catch {
        // unreadable file: skip
      }
    }
  }
  return files;
}

export function audit({ days = 30, root = join(homedir(), '.claude', 'projects'), project, top = 10 } = {}) {
  const files = transcriptFiles(root, Date.now() - days * 864e5, project);
  const calls = new Map();
  const seen = new Set();
  const byTool = new Map();
  const byRule = new Map();
  const biggest = [];
  let totalChars = 0;
  let avoidableChars = 0;
  let results = 0;

  for (const file of files) {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const line of text.split('\n')) {
      if (!line.includes('"tool_')) continue;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      const content = entry.message && entry.message.content;
      if (!Array.isArray(content)) continue;
      for (const item of content) {
        if (entry.type === 'assistant' && item.type === 'tool_use') {
          calls.set(item.id, { name: item.name, input: item.input || {} });
        } else if (entry.type === 'user' && item.type === 'tool_result') {
          if (seen.has(item.tool_use_id)) continue;
          seen.add(item.tool_use_id);
          const call = calls.get(item.tool_use_id) || { name: 'unknown', input: {} };
          const chars = resultChars(item.content);
          results += 1;
          totalChars += chars;
          const sig = signature(call.name, call.input);
          const agg = byTool.get(sig) || { calls: 0, chars: 0 };
          agg.calls += 1;
          agg.chars += chars;
          byTool.set(sig, agg);
          biggest.push({ sig, chars, detail: describe(call) });
          const outputLines = typeof item.content === 'string' ? item.content.split('\n').length : -1;
          const verdict = evaluate(call.name, call.input, { countLines: () => outputLines });
          if (verdict && chars > KEEP_CHARS) {
            avoidableChars += chars - KEEP_CHARS;
            const r = byRule.get(verdict.rule) || { calls: 0, chars: 0 };
            r.calls += 1;
            r.chars += chars - KEEP_CHARS;
            byRule.set(verdict.rule, r);
          }
        }
      }
    }
  }

  biggest.sort((a, b) => b.chars - a.chars);
  return {
    days,
    sessions: files.length,
    results,
    totalChars,
    avoidableChars,
    byTool: [...byTool.entries()].sort((a, b) => b[1].chars - a[1].chars).slice(0, top),
    byRule: [...byRule.entries()].sort((a, b) => b[1].chars - a[1].chars),
    biggest: biggest.slice(0, top),
  };
}

function describe(call) {
  const i = call.input || {};
  const raw = call.name === 'Bash' ? i.command : i.file_path || i.pattern || i.url || '';
  const s = String(raw || '').replace(/\s+/g, ' ');
  return s.length > 70 ? `${s.slice(0, 67)}...` : s;
}

const fmt = (n) => n.toLocaleString('en-US');
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '0%');

export function formatAudit(r) {
  const out = [];
  out.push(`## token-diet audit — last ${r.days} days`);
  out.push('');
  out.push(`Sessions: ${fmt(r.sessions)} · Tool results: ${fmt(r.results)} · Tool output: ~${fmt(toTokens(r.totalChars))} tokens`);
  out.push(
    `**Avoidable with token-diet: ~${fmt(toTokens(r.avoidableChars))} tokens (${pct(r.avoidableChars, r.totalChars)} of tool output)**`,
  );
  out.push('');
  out.push('| Where your context went | Calls | ~Tokens | Share |');
  out.push('|---|---:|---:|---:|');
  for (const [sig, a] of r.byTool) out.push(`| ${sig.replace(/\|/g, '\\|')} | ${fmt(a.calls)} | ${fmt(toTokens(a.chars))} | ${pct(a.chars, r.totalChars)} |`);
  if (r.byRule.length) {
    out.push('');
    out.push('| Rule that would have fired | Calls | ~Tokens saved |');
    out.push('|---|---:|---:|');
    for (const [rule, a] of r.byRule) out.push(`| ${rule} | ${fmt(a.calls)} | ${fmt(toTokens(a.chars))} |`);
  }
  out.push('');
  out.push('| Biggest single results | ~Tokens | Call |');
  out.push('|---|---:|---|');
  for (const b of r.biggest) out.push(`| ${b.sig} | ${fmt(toTokens(b.chars))} | \`${b.detail.replace(/[|`]/g, ' ')}\` |`);
  out.push('');
  out.push('_Tokens estimated as characters ÷ 4. Tool output only; it stays in context for the rest of the session, so real cost repeats on every later turn._');
  return out.join('\n');
}
