import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSecrets, frontier, frontmatter, list, setField, testTampering, usageLimit } from '../scripts/lib.mjs';
import { check } from '../hooks/guard.mjs';

test('frontmatter reads flat values, strips comments, keeps quoted #', () => {
  const fm = frontmatter('---\nstatus: draft   # draft | ready\nremote: # e.g. origin\ntitle: "C# basics"\nblocked_by: [T-1, T-2]\n---\nbody');
  assert.equal(fm.status, 'draft');
  assert.equal(fm.remote, '');
  assert.equal(fm.title, 'C# basics');
  assert.deepEqual(list(fm.blocked_by), ['T-1', 'T-2']);
});

test('setField replaces a value and keeps its comment, or adds the key', () => {
  const t = '---\nid: T-1\nstatus: draft   # draft | ready\n---\nstatus: in body\n';
  const out = setField(t, 'status', 'doing');
  assert.match(out, /^status: doing\s+# draft \| ready$/m);
  assert.match(out, /status: in body/);
  assert.match(setField(t, 'sprint', '2'), /sprint: 2\n---/);
});

test('frontier: ready tickets whose blockers are done or dropped', () => {
  const t = (id, status, blockedBy = []) => ({ id, status, blockedBy });
  const ids = frontier([t('T-1', 'done'), t('T-2', 'ready', ['T-1']), t('T-3', 'ready', ['T-4']), t('T-4', 'doing'), t('T-5', 'ready', ['T-6']), t('T-6', 'dropped')]).map((x) => x.id);
  assert.deepEqual(ids, ['T-2', 'T-5']);
});

test('findSecrets reports where and what, never the value', () => {
  const diff = '+++ b/src/a.js\n@@ -1,0 +1,2 @@\n+const ok = 1;\n+const k = "ghp_' + 'a'.repeat(36) + '";\n';
  const hits = findSecrets(diff);
  assert.deepEqual(hits, ['src/a.js:2: GitHub token']);
});

test('testTampering: deleted test files and skipped tests', () => {
  const diff = '+++ b/src/x.test.ts\n@@ -1,0 +1,1 @@\n+it.skip("works", () => {});\n+++ b/src/x.ts\n@@ -1,0 +1,1 @@\n+it.skip("not a test file", () => {});\n';
  const out = testTampering('D\ttest/old.test.js\nM\tsrc/x.ts', diff);
  assert.deepEqual(out, ['deleted test file test/old.test.js', 'src/x.test.ts:1 skips or focuses tests']);
});

test('usageLimit reads the rejecting rate_limit_event, the legacy text, or a vague message', () => {
  assert.deepEqual(usageLimit([{ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 2_000_000_000 } }]), {
    limited: true,
    resetsAt: 2_000_000_000_000,
  });
  assert.deepEqual(usageLimit([{ type: 'rate_limit_event', rate_limit_info: { status: 'allowed_warning', resetsAt: 1 } }]), { limited: false });
  assert.deepEqual(usageLimit([], 'Claude AI usage limit reached|1900000000'), { limited: true, resetsAt: 1_900_000_000_000 });
  assert.deepEqual(usageLimit([], "You've hit your limit · resets 3pm"), { limited: true });
  assert.deepEqual(usageLimit([], 'All tickets merged.'), { limited: false });
});

test('guard: production, history and the merge gate', () => {
  const team = { main: 'main', production: 'production' };
  const on = (branch, stagedFiles = []) => ({ branchAt: () => branch, staged: () => stagedFiles });
  const refused = (cmd, env = on('asf/T-1')) => check(cmd, '/p', team, env);

  assert.match(refused('git push origin production'), /owner's release/);
  assert.match(refused('git push --force origin asf/T-1'), /Force/);
  assert.match(refused('git push origin +main'), /Force/);
  assert.match(refused('git push origin :asf/T-1'), /remote branch/);
  assert.match(refused('git push', on('production')), /owner's release/);
  assert.equal(refused('git push origin main'), undefined);
  assert.equal(refused('git push -u origin asf/T-1'), undefined);

  assert.match(refused('git reset --hard HEAD~1', on('main')), /Rewriting main/);
  assert.equal(refused('git reset --hard HEAD~1'), undefined);
  assert.match(refused('cd /p && git rebase -i HEAD~2', on('main')), /Rewriting/);
  assert.match(refused('git branch -D main'), /cannot be deleted/);

  assert.match(refused('git merge asf/T-1', on('main')), /asf merge/);
  assert.equal(refused('git merge main'), undefined);
  assert.equal(refused('git merge --abort', on('main')), undefined);

  assert.equal(refused('git add -A && git commit -m x', on('main', ['.asf/tickets/T-1.md', 'docs/adr/0001.md', '.claude/settings.json', '.gitignore'])), undefined);
  assert.match(refused('git commit -m x', on('main', ['.asf/tickets/T-1.md', 'src/app.ts'])), /Staged: src\/app.ts/);
  assert.match(refused('git commit -m x', on('production')), /owner's release/);
  assert.match(refused('git commit --no-verify -m x'), /no-verify/);

  assert.match(refused('asf release'), /owner's/);
  assert.match(refused('gh pr merge 12 --merge'), /owner/);
  assert.equal(refused('npm test && git status'), undefined);
});
