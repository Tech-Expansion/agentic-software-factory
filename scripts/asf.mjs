#!/usr/bin/env node
// The asf command: what the plugin needs done deterministically, outside a model.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fastForward,
  findRoot,
  findSecrets,
  frontier,
  git,
  latestSprint,
  RECORDS,
  loadTickets,
  readTeam,
  setField,
  testTampering,
  usageLimit,
  work,
} from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = join(HERE, '..', 'templates');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);

const HELP = `asf: the Agentic Software Factory command

Owner:
  asf init               set up .asf/ and the project's Claude Code settings in this repository
  asf status [--json]    the board: sprint, tickets, what waits for you, the loop
  asf answer <id> <text> answer a ticket that waits for you ("approve" approves it)
  asf loop [options]     keep the team working unattended; waits out usage limits
      --interval <s>     seconds between looks for work while idle (default 600)
      --once             one run if there is work, then exit (for cron)
      --model <m>        model for the product owner's session
  asf release [--dry]    move production to main: a pull request with a remote, a fast-forward without one

The team (called from the plugin's skills):
  asf start <id>         the ticket's worktree on branch asf/<id>, set up and marked doing
  asf merge <id>         checks and scans, then the ticket's branch into main
  asf work               whether an unattended run has something to do (exit 1 if not)
`;

function root() {
  const r = findRoot();
  if (!r) fail('no .asf/team.md here or above: run `asf init` in the repository first, then /asf:onboard in Claude Code');
  return r;
}

function fail(msg, code = 1) {
  process.stderr.write(`asf: ${msg}\n`);
  process.exit(code);
}

function ticket(r, id) {
  const t = loadTickets(r).find((x) => x.id === id);
  if (!t) fail(`no ticket ${id} in .asf/tickets/`);
  return t;
}

function setStatus(file, status) {
  writeFileSync(file, setField(readFileSync(file, 'utf8'), 'status', status));
}

function sh(cwd, command) {
  const r = spawnSync(command, { cwd, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

const tail = (s, n = 4000) => (s.length > n ? `[…]\n${s.slice(-n)}` : s);

/** Commits only the given files in the checkout that has `branch`, so nothing else the owner has there goes in. */
function commitState(r, branch, files, message) {
  const wt = spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd: r, encoding: 'utf8' }).stdout;
  const at = wt.split(/\n\n/).find((b) => b.split('\n').includes(`branch refs/heads/${branch}`));
  const path = at && /^worktree (.+)$/m.exec(at)?.[1];
  if (!path) return false;
  const rel = files.map((f) => relative(path, f));
  git(path, ['add', '--', ...rel]);
  if (!git(path, ['diff', '--cached', '--name-only', '--', ...rel]).trim()) return false;
  git(path, ['commit', '-q', '-m', message, '--', ...rel]);
  return true;
}

// ---------------------------------------------------------------------------------------------------------------

function init() {
  const r = git(process.cwd(), ['rev-parse', '--show-toplevel'], true).trim();
  if (!r) fail('not a git repository: run `git init` first');
  const asf = join(r, '.asf');
  if (existsSync(join(asf, 'team.md'))) {
    console.log('.asf/ is already set up. Run /asf:onboard in Claude Code to (re)write the team and context.');
    return;
  }
  cpSync(join(TEMPLATES, 'asf'), asf, { recursive: true, force: false, errorOnExist: false });
  for (const f of ['GLOSSARY.md', 'CODING_STANDARDS.md']) if (!existsSync(join(r, f))) cpSync(join(TEMPLATES, f), join(r, f));

  // Run state stays out of git.
  const ignore = join(r, '.gitignore');
  const lines = ['.asf/runs/', '.asf/worktrees/'];
  const have = existsSync(ignore) ? readFileSync(ignore, 'utf8') : '';
  const missing = lines.filter((l) => !have.split(/\r?\n/).includes(l));
  if (missing.length) appendFileSync(ignore, `${have && !have.endsWith('\n') ? '\n' : ''}${missing.join('\n')}\n`);

  // What unattended agents may do without asking. Merged into the project's settings, never replacing them.
  const settingsFile = join(r, '.claude', 'settings.json');
  const ours = JSON.parse(readFileSync(join(TEMPLATES, 'claude-settings.json'), 'utf8'));
  const settings = existsSync(settingsFile) ? JSON.parse(readFileSync(settingsFile, 'utf8')) : {};
  settings.permissions ??= {};
  for (const k of ['allow', 'deny']) settings.permissions[k] = [...new Set([...(settings.permissions[k] ?? []), ...ours.permissions[k]])];
  mkdirSync(dirname(settingsFile), { recursive: true });
  writeFileSync(settingsFile, `${JSON.stringify(settings, null, 2)}\n`);

  console.log(`Set up .asf/ in ${r}.
Next: open Claude Code here and run /asf:onboard. It asks whether this is a new idea or an existing project,
then writes the team, the context and the first sprint.`);
}

function status(json) {
  const r = root();
  const tickets = loadTickets(r);
  const sprint = latestSprint(r);
  const loop = readJson(join(r, '.asf', 'runs', 'loop.json'));
  const alive = loop?.pid && isAlive(loop.pid);
  const data = {
    sprint,
    frontier: frontier(tickets).map((t) => t.id),
    waiting: tickets.filter((t) => t.status === 'waiting-owner').map((t) => ({ id: t.id, title: t.title })),
    tickets: tickets.map(({ file, ...t }) => t),
    work: work(r) ?? null,
    loop: loop ? { ...loop, running: Boolean(alive) } : null,
  };
  if (json) return console.log(JSON.stringify(data, null, 2));
  const by = (s) => tickets.filter((t) => t.status === s);
  console.log(sprint ? `Sprint ${sprint.number} (${sprint.status}): ${sprint.goal || 'no goal set'}` : 'No sprint yet: run /asf:plan');
  for (const s of ['doing', 'ready', 'waiting-owner', 'draft', 'done']) {
    const ts = by(s);
    if (!ts.length) continue;
    console.log(`\n${s} (${ts.length})`);
    for (const t of s === 'done' ? ts.slice(-5) : ts) console.log(`  ${t.id}  ${t.title}${t.blockedBy.length && s === 'ready' ? `  (after ${t.blockedBy.join(', ')})` : ''}`);
  }
  if (data.waiting.length) console.log(`\nWaiting for you: open Claude Code and run /asf:review, or \`asf answer <id> <text>\`.`);
  console.log(
    `\nLoop: ${alive ? `${loop.state}${loop.paused_until ? ` until ${loop.paused_until}` : ''}, last look ${loop.at}` : 'not running (asf loop)'}`,
  );
  console.log(`Next for the team: ${data.work ?? 'nothing; plan a sprint (/asf:plan) or mark tickets ready'}`);
}

function answer(id, text) {
  const r = root();
  if (!text) fail('usage: asf answer <id> <text>');
  const t = ticket(r, id);
  let body = readFileSync(t.file, 'utf8');
  const line = `- ${today()} owner: ${text}`;
  body = /^## Owner\s*$/m.test(body) ? body.replace(/^## Owner\s*$/m, (h) => `${h}\n\n${line}`) : `${body.trimEnd()}\n\n## Owner\n\n${line}\n`;
  if (t.status === 'waiting-owner') body = setField(body, 'status', 'ready');
  writeFileSync(t.file, body);
  console.log(`${id}: answer recorded${t.status === 'waiting-owner' ? ', back to ready for the team' : ''}.`);
}

function start(id) {
  const r = root();
  const team = readTeam(r);
  const t = ticket(r, id);
  const path = join(r, '.asf', 'worktrees', id);
  const branch = `asf/${id}`;
  if (!existsSync(path)) {
    const exists = git(r, ['branch', '--list', branch]).trim() !== '';
    git(r, exists ? ['worktree', 'add', '-q', path, branch] : ['worktree', 'add', '-q', '-b', branch, path, team.main]);
    if (team.setup) {
      const s = sh(path, team.setup);
      // A new project has only the team's records until its first ticket scaffolds the code, so there is nothing
      // for setup to install yet.
      const noCode = () => git(r, ['ls-tree', '-r', '--name-only', team.main]).split('\n').filter(Boolean).every((f) => RECORDS.test(f));
      if (!s.ok && noCode()) {
        console.log(`note: setup (\`${team.setup}\`) failed, as expected before the project has code; the ticket goes on without it`);
      } else if (!s.ok) {
        // Nothing half made is left behind, so the next start runs setup again.
        git(r, ['worktree', 'remove', '--force', path], true);
        if (!exists) git(r, ['branch', '-q', '-D', branch], true);
        fail(`setup (\`${team.setup}\`) failed for ${id}:\n${tail(s.out)}`);
      }
    }
  }
  if (t.status !== 'doing') setStatus(t.file, 'doing');
  console.log(path);
}

function merge(id) {
  const r = root();
  const team = readTeam(r);
  const t = ticket(r, id);
  const branch = `asf/${id}`;
  const path = join(r, '.asf', 'worktrees', id);
  if (!existsSync(path)) fail(`no worktree for ${id}: run \`asf start ${id}\` first`);
  if (git(path, ['status', '--porcelain']).trim()) fail(`${id} has uncommitted changes in ${path}: commit them on ${branch} or discard them`);

  // Bring main in first, so the checks run on what main will become.
  const merged = spawnSync('git', ['merge', '--no-edit', '-q', team.main], { cwd: path, encoding: 'utf8' });
  if (merged.status !== 0) {
    git(path, ['merge', '--abort'], true);
    fail(`${branch} conflicts with ${team.main}. Merge ${team.main} into it in ${path}, resolve, commit, then merge again.`);
  }
  const base = git(path, ['merge-base', team.main, 'HEAD']).trim();
  const diff = git(path, ['diff', base, 'HEAD']);
  if (!diff.trim()) fail(`${branch} has no changes against ${team.main}`);

  const problems = findSecrets(diff).map((h) => `looks like a secret: ${h}`);
  const tampering = testTampering(git(path, ['diff', '--name-status', '-M', base, 'HEAD']), diff);
  if (t.size === 'risky') problems.push(...tampering);
  else for (const w of tampering) console.log(`warning: ${w} (allowed on a ${t.size} ticket; the tech lead's review decides)`);
  if (problems.length) fail(`${id} is not merged:\n  ${problems.join('\n  ')}`);

  if (team.checks) {
    const c = sh(path, team.checks);
    if (!c.ok) fail(`${id} is not merged: the checks failed (\`${team.checks}\`):\n${tail(c.out)}`);
  } else {
    console.log('warning: no `checks` in .asf/team.md; nothing was run before the merge');
  }

  try {
    fastForward(r, team.main, git(path, ['rev-parse', 'HEAD']).trim());
  } catch (err) {
    fail(`${id} passed but ${team.main} could not move forward (uncommitted changes there touch the same files?):\n${err.message}`);
  }
  git(r, ['worktree', 'remove', '--force', path], true);
  git(r, ['branch', '-q', '-d', branch], true);
  setStatus(t.file, 'done');
  commitState(r, team.main, [t.file], `chore(asf): ${id} done`);
  if (team.remote) {
    const p = spawnSync('git', ['push', '-q', team.remote, team.main], { cwd: r, encoding: 'utf8' });
    if (p.status !== 0) console.log(`warning: pushing ${team.main} to ${team.remote} failed:\n${tail(p.stderr, 1000)}`);
  }
  console.log(`${id} merged into ${team.main}.`);
}

function release(dry) {
  const r = root();
  const team = readTeam(r);
  const has = (ref) => git(r, ['rev-parse', '--verify', '-q', ref], true).trim() !== '';
  if (team.remote) {
    const cmds = [
      ['git', ['push', team.remote, team.main]],
      ['gh', ['pr', 'create', '--base', team.production, '--head', team.main, '--title', `Release ${today()}`, '--body', `Released by the owner with \`asf release\`.`]],
    ];
    if (dry) return cmds.forEach(([c, a]) => console.log(`${c} ${a.join(' ')}`));
    for (const [c, a] of cmds) {
      const p = spawnSync(c, a, { cwd: r, stdio: 'inherit' });
      if (p.status !== 0) fail(`${c} ${a.join(' ')} failed`);
    }
    return console.log(`Merge the pull request into ${team.production} with a merge commit when you are ready.`);
  }
  if (!has(team.production)) {
    if (dry) return console.log(`would create ${team.production} at ${team.main}`);
    git(r, ['branch', team.production, team.main]);
    return console.log(`${team.production} created at ${team.main}.`);
  }
  if (dry) return console.log(`would fast-forward ${team.production} to ${team.main}`);
  try {
    fastForward(r, team.production, git(r, ['rev-parse', team.main]).trim());
  } catch {
    fail(`${team.production} has commits that ${team.main} does not; merge ${team.production} into ${team.main} first`);
  }
  console.log(`${team.production} is now ${team.main}.`);
}

// ---------------------------------------------------------------------------------------------------------------
// The keeper: unattended runs, day and night.

function readJson(f) {
  try {
    return JSON.parse(readFileSync(f, 'utf8'));
  } catch {
    return undefined;
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** What changes when the team makes progress: ticket statuses, sprint state and branch heads. */
function fingerprint(r) {
  const tickets = loadTickets(r).map((t) => `${t.id}:${t.status}`).join(',');
  const s = latestSprint(r);
  const heads = git(r, ['for-each-ref', '--format=%(refname) %(objectname)', 'refs/heads'], true);
  const files = ['context', 'sprints']
    .map((d) => join(r, '.asf', d))
    .filter(existsSync)
    .flatMap((d) => readdirSync(d).map((f) => `${f}:${readFileSync(join(d, f), 'utf8').length}`))
    .join(',');
  return `${tickets}|${s?.number}:${s?.status}:${s?.next}|${heads}|${files}`;
}

function notify(team, message) {
  console.log(`[asf] ${message}`);
  if (!team.notify) return;
  spawnSync(team.notify, { shell: true, env: { ...process.env, ASF_MESSAGE: message }, stdio: 'ignore', timeout: 30_000 });
}

/** One unattended session of the product owner, `/asf:run`, with its outcome read from Claude Code's stream. */
function runOnce(r, team, opts) {
  return new Promise((resolveRun) => {
    const args = ['-p', '/asf:run', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'dontAsk'];
    if (opts.model) args.push('--model', opts.model);
    const started = Date.now();
    const child = spawn('claude', args, { cwd: r, shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    const lines = [];
    let buf = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i);
        buf = buf.slice(i + 1);
        try {
          const j = JSON.parse(l);
          if (j.type === 'rate_limit_event' || j.type === 'result' || j.type === 'system') lines.push(j);
        } catch {
          // Not JSON: ignore.
        }
      }
    });
    child.stderr.on('data', (d) => (stderr = (stderr + d).slice(-4000)));
    const timer = setTimeout(() => child.kill('SIGTERM'), team.maxMinutes * 60_000);
    opts.onChild?.(child);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      const result = lines.findLast((l) => l.type === 'result');
      const text = `${result?.result ?? ''}\n${stderr}`;
      const limit = usageLimit(lines, text);
      resolveRun({
        at: new Date(started).toISOString(),
        minutes: Math.round((Date.now() - started) / 600) / 100,
        session: lines.find((l) => l.type === 'system')?.session_id ?? result?.session_id,
        exit: code,
        timedOut: signal === 'SIGTERM',
        error: Boolean(result?.is_error) || (code !== 0 && !limit.limited),
        limited: limit.limited,
        resetsAt: limit.resetsAt,
        // Claude Code ignores the project's permission rules until the folder is trusted once, interactively.
        untrusted: /has not been trusted/.test(stderr),
        cost_usd: result?.total_cost_usd,
        usage: result?.usage,
        summary: (result?.result ?? stderr).slice(-600),
      });
    });
  });
}

async function loop(opts) {
  const r = root();
  const runs = join(r, '.asf', 'runs');
  mkdirSync(runs, { recursive: true });
  const lock = join(runs, 'loop.lock');
  const held = Number(existsSync(lock) && readFileSync(lock, 'utf8'));
  if (held && held !== process.pid && isAlive(held)) fail(`a loop is already running for this project (pid ${held})`);
  writeFileSync(lock, String(process.pid));

  let child;
  let stopping = false;
  const stop = () => {
    stopping = true;
    child?.kill('SIGTERM');
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  const heartbeat = join(runs, 'loop.json');
  let state = { pid: process.pid, started: new Date().toISOString(), state: 'idle', notified: [] };
  const beat = (patch) => {
    state = { ...state, ...patch, at: new Date().toISOString() };
    writeFileSync(heartbeat, `${JSON.stringify(state, null, 2)}\n`);
  };

  let errors = 0;
  let stalls = 0;
  let pausedUntil = 0;
  const interval = (opts.interval ?? 600) * 1000;
  console.log(`[asf] loop started for ${r} (pid ${process.pid}). Ctrl-C stops it; it resumes where it was.`);

  while (!stopping) {
    const team = readTeam(r);
    // Tell the owner, once, about each ticket that waits for them.
    const waiting = loadTickets(r).filter((t) => t.status === 'waiting-owner').map((t) => t.id);
    const fresh = waiting.filter((id) => !state.notified.includes(id));
    if (fresh.length) notify(team, `waiting for you: ${fresh.join(', ')} (asf status)`);
    beat({ notified: waiting });

    if (Date.now() < pausedUntil) {
      beat({ state: 'paused', paused_until: new Date(pausedUntil).toISOString() });
      await sleep(Math.min(pausedUntil - Date.now(), interval));
      continue;
    }
    const reason = work(r);
    if (!reason) {
      beat({ state: 'idle', paused_until: undefined });
      if (opts.once) break;
      await sleep(interval);
      continue;
    }

    beat({ state: 'working', reason, paused_until: undefined });
    console.log(`[asf] ${new Date().toISOString()} ${reason}`);
    const before = fingerprint(r);
    const run = await runOnce(r, team, { model: opts.model, onChild: (c) => (child = c) });
    child = undefined;
    appendFileSync(join(runs, `${today()}.jsonl`), `${JSON.stringify({ reason, ...run })}\n`);
    if (stopping) break;

    if (run.untrusted) notify(team, 'Claude Code ignores this project\'s permissions until you open `claude` here once and trust the folder');
    if (run.limited) {
      // The session ran out of quota. Nothing is lost: the next run reads the same files and worktrees.
      pausedUntil = (run.resetsAt ?? Date.now() + Math.min(15 * 60_000 * 2 ** errors, 60 * 60_000)) + 60_000;
      if (!run.resetsAt) errors++;
      notify(team, `usage limit reached; resuming at ${new Date(pausedUntil).toLocaleString()}`);
    } else if (run.error || run.timedOut) {
      errors++;
      pausedUntil = Date.now() + Math.min(5 * 60_000 * 2 ** (errors - 1), 60 * 60_000);
      if (errors === 3) notify(team, `three runs in a row failed; last: ${run.summary.slice(-200)}`);
    } else {
      errors = 0;
    }

    // A run that changes nothing would otherwise be retried at once, forever. Back off and say so.
    if (!run.limited && fingerprint(r) === before) {
      stalls++;
      if (stalls >= 2) {
        pausedUntil = Math.max(pausedUntil, Date.now() + interval);
        if (stalls === 2) notify(team, `two runs made no progress on "${reason}"; slowing down. Check asf status.`);
      }
    } else stalls = 0;

    if (opts.once) break;
    await sleep(5_000);
  }
  beat({ state: 'stopped' });
  rmSync(lock, { force: true });
}

// ---------------------------------------------------------------------------------------------------------------

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const value = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};

switch (cmd) {
  case 'init':
    init();
    break;
  case 'status':
  case undefined:
    if (cmd === undefined && !findRoot()) {
      console.log(HELP);
      break;
    }
    status(flag('--json'));
    break;
  case 'answer':
    answer(rest[0], rest.slice(1).join(' '));
    break;
  case 'start':
    start(rest[0] ?? fail('usage: asf start <id>'));
    break;
  case 'merge':
    merge(rest[0] ?? fail('usage: asf merge <id>'));
    break;
  case 'release':
    release(flag('--dry'));
    break;
  case 'work': {
    const w = work(root());
    console.log(w ?? 'nothing to do');
    process.exitCode = w ? 0 : 1;
    break;
  }
  case 'loop':
    await loop({ interval: Number(value('--interval')) || undefined, once: flag('--once'), model: value('--model') });
    break;
  case 'help':
  case '--help':
  case '-h':
    console.log(HELP);
    break;
  default:
    fail(`unknown command ${cmd}\n\n${HELP}`);
}
