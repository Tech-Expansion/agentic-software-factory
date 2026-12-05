// Pure helpers shared by the asf command and the plugin's hooks. No dependencies.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

/** The project root: the nearest folder, from `start` up, that has `.asf/team.md`. */
export function findRoot(start = process.cwd()) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, '.asf', 'team.md'))) return dir;
    const up = dirname(dir);
    if (up === dir) return undefined;
    dir = up;
  }
}

/**
 * The frontmatter of a markdown file as flat key/value strings. Only what the asf command reads lives there, so a
 * full YAML parser is not needed: `key: value`, an optional trailing `# comment`, and `[a, b]` lists.
 */
export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let v = kv[2];
    if (!/^["']/.test(v)) v = v.replace(/(^|\s+)#.*$/, '');
    v = v.trim().replace(/^(["'])(.*)\1$/, '$2');
    out[kv[1]] = v;
  }
  return out;
}

export const list = (v) =>
  (v ?? '')
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((s) => s.trim().replace(/^(["'])(.*)\1$/, '$2'))
    .filter(Boolean);

/** Replaces one frontmatter value, keeping its comment, or adds it. */
export function setField(text, key, value) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return text;
  const re = new RegExp(`^${key}:[^\\n]*$`, 'm');
  const block = re.test(m[1])
    ? m[1].replace(re, (line) => `${key}: ${value}${/\s+#.*$/.exec(line.slice(key.length + 1))?.[0] ?? ''}`)
    : `${m[1]}\n${key}: ${value}`;
  return text.replace(m[1], () => block);
}

export function readTeam(root) {
  const fm = frontmatter(readFileSync(join(root, '.asf', 'team.md'), 'utf8'));
  return {
    main: fm.main_branch || 'main',
    production: fm.production_branch || 'production',
    remote: fm.remote || '',
    setup: fm.setup || '',
    checks: fm.checks || '',
    notify: fm.notify || '',
    maxMinutes: Number(fm.max_run_minutes) || 120,
  };
}

/** The team's records, committed on main by the product owner. Everything else is code, which goes through asf merge. */
export const RECORDS = /^(\.asf\/|docs\/|GLOSSARY\.md$|CODING_STANDARDS\.md$|README\.md$|\.gitignore$|\.claude\/settings\.json$)/;

export const STATUSES = ['draft', 'ready', 'doing', 'waiting-owner', 'done', 'dropped'];

export function loadTickets(root) {
  const dir = join(root, '.asf', 'tickets');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .sort()
    .map((f) => {
      const file = join(dir, f);
      const fm = frontmatter(readFileSync(file, 'utf8'));
      return {
        file,
        id: fm.id || f.replace(/\.md$/, ''),
        title: fm.title || '',
        status: fm.status || 'draft',
        size: fm.size || 'normal',
        blockedBy: list(fm.blocked_by),
        sprint: fm.sprint || '',
      };
    });
}

/** Ready tickets whose blockers are all done or dropped: what can be worked now. */
export function frontier(tickets) {
  const closed = new Set(tickets.filter((t) => t.status === 'done' || t.status === 'dropped').map((t) => t.id));
  return tickets.filter((t) => t.status === 'ready' && t.blockedBy.every((b) => closed.has(b)));
}

export function latestSprint(root) {
  const dir = join(root, '.asf', 'sprints');
  if (!existsSync(dir)) return undefined;
  const files = readdirSync(dir)
    .filter((f) => /^\d+.*\.md$/.test(f))
    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const f = files.at(-1);
  if (!f) return undefined;
  const fm = frontmatter(readFileSync(join(dir, f), 'utf8'));
  return { file: join(dir, f), number: fm.sprint || String(parseInt(f, 10)), status: fm.status || 'active', next: fm.next || '', goal: fm.goal || '' };
}

/**
 * Whether an unattended run has something to do, decided from the files alone so an idle team spends no tokens.
 * Returns the reason, or undefined.
 */
export function work(root) {
  const tickets = loadTickets(root);
  const doing = tickets.filter((t) => t.status === 'doing');
  if (doing.length) return `resume ${doing.map((t) => t.id).join(', ')}`;
  const next = frontier(tickets);
  if (next.length) return `build ${next.map((t) => t.id).join(', ')}`;
  const sprint = latestSprint(root);
  if (sprint?.status === 'active') return `close sprint ${sprint.number}`;
  if (sprint?.status === 'done' && sprint.next === 'plan') return `plan the sprint after ${sprint.number}`;
  return undefined;
}

/** The added lines of a unified diff, with the file and the line number they land on. */
export function addedLines(diff) {
  const out = [];
  let file = '';
  let line = 0;
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) {
      file = l.replace(/^\+\+\+ (b\/)?/, '');
      continue;
    }
    if (l.startsWith('--- ')) continue;
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(l);
    if (hunk) {
      line = Number(hunk[1]);
      continue;
    }
    if (l.startsWith('+')) out.push({ file, line: line++, text: l.slice(1) });
    else if (!l.startsWith('-') && !l.startsWith('\\')) line++;
  }
  return out;
}

const SECRETS = [
  ['Anthropic key or token', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['OpenAI key', /\bsk-(?!ant-)(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['Atlassian API token', /\bATATT[A-Za-z0-9_\-=]{40,}/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
];

/** Where the added lines look like a secret, and what kind. Never the value: the report goes into logs. */
export function findSecrets(diff) {
  const hits = [];
  for (const a of addedLines(diff)) {
    const kind = SECRETS.find(([, re]) => re.test(a.text))?.[0];
    if (kind) hits.push(`${a.file}:${a.line}: ${kind}`);
  }
  return hits;
}

export const isTestFile = (p) =>
  /(^|\/)(tests?|__tests__|spec|e2e)\//.test(p) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(p) || /(_test\.(go|py)|(^|\/)test_[^/]*\.py)$/.test(p);

const SKIP =
  /\b(?:it|test|describe|context|suite)\.(?:skip|todo|only)\s*\(|\bx(?:it|describe|test)\s*\(|\bf(?:it|describe)\s*\(|@(?:Disabled|Ignore)\b|pytest\.mark\.(?:skip|xfail)|\bt\.Skip(?:Now|f)?\(|\{\s*skip\s*:\s*true/;

/** Test files deleted, or tests skipped or focused, in a change: ways to pass without being right. */
export function testTampering(nameStatus, diff) {
  const out = [];
  for (const row of nameStatus.split('\n').filter(Boolean)) {
    const [code = '', a = '', b] = row.split('\t');
    if (code === 'D' && isTestFile(a)) out.push(`deleted test file ${a}`);
    else if (code.startsWith('R') && isTestFile(a) && b && !isTestFile(b)) out.push(`moved test file ${a} out of the tests, to ${b}`);
  }
  for (const a of addedLines(diff)) if (isTestFile(a.file) && SKIP.test(a.text)) out.push(`${a.file}:${a.line} skips or focuses tests`);
  return out;
}

/**
 * A usage limit from Claude Code's stream-json output: the last `rate_limit_event` that rejected the session, as
 * epoch milliseconds when it resets. `limited` without `resetsAt` when only the result text says so.
 */
export function usageLimit(lines, resultText = '') {
  const ev = lines.filter((l) => l?.type === 'rate_limit_event').at(-1)?.rate_limit_info;
  if (ev && ev.status === 'rejected') {
    const windows = Object.values(ev.unifiedWindows ?? {});
    const reset = ev.resetsAt ?? windows.map((w) => w.resetsAt).filter(Boolean).sort().at(-1);
    return { limited: true, resetsAt: reset ? reset * 1000 : undefined };
  }
  const m = /usage limit reached\|(\d{10})/i.exec(resultText);
  if (m) return { limited: true, resetsAt: Number(m[1]) * 1000 };
  if (/(usage|rate) limit|hit your limit|limit reached|resets? at/i.test(resultText)) return { limited: true };
  return { limited: false };
}

export function git(cwd, args, allowFail = false) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 && !allowFail) throw new Error(`git ${args.join(' ')} failed in ${cwd}:\n${(r.stderr || r.stdout).trim()}`);
  return r.status === 0 ? r.stdout : '';
}

/** The worktree that has `branch` checked out, if any. */
export function worktreeOf(root, branch) {
  for (const block of git(root, ['worktree', 'list', '--porcelain']).split(/\n\n/)) {
    const path = /^worktree (.+)$/m.exec(block)?.[1];
    if (path && block.split('\n').includes(`branch refs/heads/${branch}`)) return path;
  }
  return undefined;
}

/**
 * Moves `branch` forward to `commit`, which must contain it. Where the branch is checked out, as a fast-forward merge
 * there, which keeps uncommitted changes and refuses only when they touch the same files.
 */
export function fastForward(root, branch, commit) {
  const wt = worktreeOf(root, branch);
  if (wt) git(wt, ['merge', '--ff-only', '-q', commit]);
  else git(root, ['update-ref', `refs/heads/${branch}`, commit, git(root, ['rev-parse', `refs/heads/${branch}`]).trim()]);
}
