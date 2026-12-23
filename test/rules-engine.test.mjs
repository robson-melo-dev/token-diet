import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluate } from '../plugin/hooks/rules-engine.mjs';

const big = { countLines: () => 1200 };
const small = { countLines: () => 40 };
const bash = (command, ctx = small) => evaluate('Bash', { command }, ctx);

test('cat on a large file is blocked, small file is allowed', () => {
  assert.equal(bash('cat src/app.ts', big).rule, 'cat-large-file');
  assert.equal(bash('cat src/app.ts', small), null);
  assert.equal(bash('cat src/app.ts | grep foo', big), null);
});

test('recursive listings are blocked unless bounded or filtered', () => {
  assert.equal(bash('ls -R').rule, 'recursive-listing');
  assert.equal(bash('ls -laR src').rule, 'recursive-listing');
  assert.equal(bash('tree').rule, 'recursive-listing');
  assert.equal(bash('tree -L 2'), null);
  assert.equal(bash('ls -la'), null);
  assert.equal(bash('ls -R | head -n 20'), null);
});

test('noisy test and build runs need a quiet flag or a filter', () => {
  assert.equal(bash('npm test').rule, 'noisy-test-or-build');
  assert.equal(bash('pytest tests/').rule, 'noisy-test-or-build');
  assert.equal(bash('cd api && npx vitest run').rule, 'noisy-test-or-build');
  assert.equal(bash('pytest -q'), null);
  assert.equal(bash('npm test --silent'), null);
  assert.equal(bash('npm test 2>&1 | tail -n 30'), null);
  assert.equal(bash('dotnet test -v q'), null);
  assert.equal(bash('git status'), null);
});

test('allow marker and env-style prefixes', () => {
  assert.equal(bash('npm test # token-diet:allow'), null);
  assert.equal(bash('CI=1 npm test').rule, 'noisy-test-or-build');
});

test('Read of a large text file without limit is blocked', () => {
  assert.equal(evaluate('Read', { file_path: 'a.ts' }, big).rule, 'read-large-file');
  assert.equal(evaluate('Read', { file_path: 'a.ts', limit: 80 }, big), null);
  assert.equal(evaluate('Read', { file_path: 'shot.png' }, big), null);
  assert.equal(evaluate('Read', { file_path: 'a.ts' }, small), null);
});

test('other tools are ignored', () => {
  assert.equal(evaluate('Grep', { pattern: 'x' }, big), null);
});
