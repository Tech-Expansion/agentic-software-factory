// The asf command end to end, in a scratch git repository, with a fake `claude` on PATH. No tokens are spent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ASF = fileURLToPath(new URL('../scripts/asf.mjs', import.meta.url));

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'asf-'));
  const g = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  g('init', '-q', '-b', 'main');
  g('config', 'user.email', 'test@example.com');
  g('config', 'user.name', 'test');
  writeFileSync(join(dir, 'README.md'), '# scratch\n');
  g('add', '-A');
  g('commit', '-q', '-m', 'init');
  return { dir, g };
}

function asf(dir, args, env = {}) {
  return spawnSync(process.execPath, [ASF, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, ...env } });
}

function ticket(dir, id, fields = {}) {
  const f = { status: 'ready', size: 'normal', blocked_by: '[]', ...fields };
  writeFileSync(
    join(dir, '.asf', 'tickets', `${id}.md`),
    `---\nid: ${id}\ntitle: ${id} title\nstatus: ${f.status}\nsize: ${f.size}\nblocked_by: ${f.blocked_by}\n---\n\n## What\n\nx\n`,
  );
}

function team(dir, checks, setup) {
  const p = join(dir, '.asf', 'team.md');
  let s = readFileSync(p, 'utf8').replace(/^checks:.*$/m, `checks: ${checks}`);
  if (setup) s = s.replace(/^setup:.*$/m, `setup: ${setup}`);
  writeFileSync(p, s);
}

test('init sets up .asf, the settings and .gitignore without touching what exists', () => {
  const { dir } = repo();
  mkdirSync(join(dir, '.claude'));
  writeFileSync(join(dir, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(make:*)'] }, model: 'opus' }));
  const r = asf(dir, ['init']);
  assert.equal(r.status, 0, r.stderr);
  for (const f of ['.asf/team.md', '.asf/tickets/_template.md', '.asf/sprints/_template.md', '.asf/context/product.md', 'GLOSSARY.md', 'CODING_STANDARDS.md'])
    assert.ok(existsSync(join(dir, f)), f);
  const s = JSON.parse(readFileSync(join(dir, '.claude', 'settings.json'), 'utf8'));
  assert.equal(s.model, 'opus');
  assert.ok(s.permissions.allow.includes('Bash(make:*)') && s.permissions.allow.includes('Skill'));
  assert.ok(s.permissions.deny.includes('Read(./.env)'));
  assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /\.asf\/runs\/\n\.asf\/worktrees\//);
  assert.match(asf(dir, ['init']).stdout, /already set up/);
});

test('work, start, merge and answer: a ticket from ready to main', () => {
  const { dir, g } = repo();
  asf(dir, ['init']);
  team(dir, 'node -e "process.exit(require(\'fs\').existsSync(\'feature.txt\') ? 0 : 1)"');
  ticket(dir, 'T-1');
  ticket(dir, 'T-2', { blocked_by: '[T-1]' });
  g('add', '-A');
  g('commit', '-q', '-m', 'onboard');

  assert.equal(asf(dir, ['work']).stdout.trim(), 'build T-1');

  const wt = asf(dir, ['start', 'T-1']).stdout.trim();
  assert.ok(existsSync(wt));
  assert.match(readFileSync(join(dir, '.asf/tickets/T-1.md'), 'utf8'), /^status: doing$/m);
  assert.equal(asf(dir, ['work']).stdout.trim(), 'resume T-1');

  // Uncommitted work is refused, failing checks are refused.
  writeFileSync(join(wt, 'other.txt'), 'x');
  assert.match(asf(dir, ['merge', 'T-1']).stderr, /uncommitted/);
  spawnSync('git', ['add', '-A'], { cwd: wt });
  spawnSync('git', ['commit', '-q', '-m', 'wip'], { cwd: wt });
  assert.match(asf(dir, ['merge', 'T-1']).stderr, /checks failed/);

  // A secret is refused before the checks run.
  writeFileSync(join(wt, 'feature.txt'), `token = ghp_${'a'.repeat(36)}\n`);
  spawnSync('git', ['add', '-A'], { cwd: wt });
  spawnSync('git', ['commit', '-q', '-m', 'feature'], { cwd: wt });
  assert.match(asf(dir, ['merge', 'T-1']).stderr, /looks like a secret: feature.txt:1: GitHub token/);

  writeFileSync(join(wt, 'feature.txt'), 'done\n');
  spawnSync('git', ['commit', '-qam', 'no secret'], { cwd: wt });
  const m = asf(dir, ['merge', 'T-1']);
  assert.equal(m.status, 0, m.stderr);
  assert.ok(existsSync(join(dir, 'feature.txt')), 'main checkout moved forward');
  assert.ok(!existsSync(wt), 'worktree removed');
  assert.match(readFileSync(join(dir, '.asf/tickets/T-1.md'), 'utf8'), /^status: done$/m);
  assert.match(g('log', '-1', '--format=%s').stdout, /chore\(asf\): T-1 done/);
  assert.equal(asf(dir, ['work']).stdout.trim(), 'build T-2');

  ticket(dir, 'T-3', { status: 'waiting-owner' });
  asf(dir, ['answer', 'T-3', 'approve']);
  const t3 = readFileSync(join(dir, '.asf/tickets/T-3.md'), 'utf8');
  assert.match(t3, /^status: ready$/m);
  assert.match(t3, /## Owner\n\n- \d{4}-\d\d-\d\d owner: approve/);
});

test('start: setup may fail before the project has code, and a real failure leaves nothing half made', () => {
  const { dir, g } = repo();
  asf(dir, ['init']);
  team(dir, 'true', 'node -e "process.exit(require(\'fs\').existsSync(\'package.json\') ? 0 : 3)"');
  ticket(dir, 'T-1');
  ticket(dir, 'T-2');
  g('add', '-A');
  g('commit', '-q', '-m', 'onboard');

  // Only the team's records on main: the scaffold ticket starts without setup.
  const first = asf(dir, ['start', 'T-1']);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /as expected before the project has code/);
  assert.ok(existsSync(join(dir, '.asf/worktrees/T-1')));

  // Once main has code, a failing setup is an error, and the next start tries again from scratch.
  writeFileSync(join(dir, 'index.js'), '');
  g('add', '-A');
  g('commit', '-q', '-m', 'code');
  const second = asf(dir, ['start', 'T-2']);
  assert.notEqual(second.status, 0);
  assert.match(second.stderr, /setup .* failed for T-2/);
  assert.ok(!existsSync(join(dir, '.asf/worktrees/T-2')), 'worktree removed');
  assert.equal(g('branch', '--list', 'asf/T-2').stdout.trim(), '', 'branch removed');
  assert.match(readFileSync(join(dir, '.asf/tickets/T-2.md'), 'utf8'), /^status: ready$/m);

  writeFileSync(join(dir, 'package.json'), '{}');
  g('add', '-A');
  g('commit', '-q', '-m', 'manifest');
  assert.equal(asf(dir, ['start', 'T-2']).status, 0);
});

test('work: an active sprint with nothing left is closed; a done one is planned only when asked', () => {
  const { dir } = repo();
  asf(dir, ['init']);
  const sprint = (fm) => writeFileSync(join(dir, '.asf/sprints/1.md'), `---\nsprint: 1\n${fm}\n---\n`);
  assert.equal(asf(dir, ['work']).status, 1);
  sprint('status: active');
  assert.equal(asf(dir, ['work']).stdout.trim(), 'close sprint 1');
  sprint('status: done\nnext: wait-owner');
  assert.equal(asf(dir, ['work']).status, 1);
  sprint('status: done\nnext: plan');
  assert.equal(asf(dir, ['work']).stdout.trim(), 'plan the sprint after 1');
});

test('loop --once: a usage limit pauses until the reset, and nothing runs while there is no work', () => {
  const { dir } = repo();
  asf(dir, ['init']);
  const bin = mkdtempSync(join(tmpdir(), 'asf-bin-'));
  const reset = Math.floor(Date.now() / 1000) + 3600;
  const fake = join(bin, 'claude');
  writeFileSync(
    fake,
    `#!/bin/sh
echo "$@" > "${join(bin, 'args')}"
echo '{"type":"system","subtype":"init","session_id":"s-1"}'
echo '{"type":"rate_limit_event","rate_limit_info":{"status":"rejected","resetsAt":${reset}}}'
echo '{"type":"result","is_error":true,"result":"limit reached","total_cost_usd":0.01,"session_id":"s-1"}'
exit 1
`,
  );
  chmodSync(fake, 0o755);
  const env = { PATH: `${bin}:${process.env.PATH}` };

  asf(dir, ['loop', '--once'], env);
  assert.ok(!existsSync(join(bin, 'args')), 'no work, no run');

  ticket(dir, 'T-1');
  const r = asf(dir, ['loop', '--once'], env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(join(bin, 'args'), 'utf8'), /-p \/asf:run --output-format stream-json --verbose --permission-mode dontAsk/);
  const runs = readFileSync(join(dir, '.asf/runs', `${new Date().toISOString().slice(0, 10)}.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(runs.length, 1);
  assert.equal(runs[0].limited, true);
  assert.equal(runs[0].resetsAt, reset * 1000);
  assert.equal(runs[0].session, 's-1');
  assert.match(r.stdout, /usage limit reached; resuming at/);
  const beat = JSON.parse(readFileSync(join(dir, '.asf/runs/loop.json'), 'utf8'));
  assert.equal(beat.state, 'stopped');
  assert.ok(!existsSync(join(dir, '.asf/runs/loop.lock')));
});
