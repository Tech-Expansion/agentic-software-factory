#!/usr/bin/env node
// PreToolUse guard for Bash in an ASF project: production, shared history and the merge gate stay out of an agent's
// reach. It does nothing outside a project with .asf/team.md. A guard rail, not a sandbox: branch protection on the
// remote is the second line.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findRoot, readTeam } from '../scripts/lib.mjs';

// The team's records, which the product owner commits on main. Code goes through asf merge.
const STATE = /^(\.asf\/|docs\/|GLOSSARY\.md$|CODING_STANDARDS\.md$|README\.md$|\.gitignore$|\.claude\/settings\.json$)/;

/** The folder a git command runs in: `git -C <dir>`, or a leading `cd <dir> &&`. */
function gitDir(segment, cwd) {
  const c = / -C\s+("[^"]+"|'[^']+'|\S+)/.exec(segment)?.[1];
  return c ? resolve(cwd, c.replace(/^["']|["']$/g, '')) : cwd;
}

const branchAt = (dir) => spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, encoding: 'utf8' }).stdout?.trim();
const staged = (dir) =>
  (spawnSync('git', ['diff', '--cached', '--name-only'], { cwd: dir, encoding: 'utf8' }).stdout ?? '').split('\n').filter(Boolean);

/** Why the command is refused, or undefined. `env` lets the tests stand in for git. */
export function check(command, cwd, team, env = { branchAt, staged }) {
  const { main, production } = team;
  let dir = cwd;
  for (const raw of command.split(/&&|\|\||;|\n/)) {
    const seg = raw.trim();
    const cd = /^cd\s+("[^"]+"|'[^']+'|\S+)/.exec(seg);
    if (cd) {
      dir = resolve(dir, cd[1].replace(/^["']|["']$/g, ''));
      continue;
    }
    if (/^asf\s+release\b/.test(seg)) return 'A release is the owner\'s: they run `asf release` themselves.';
    if (/\bgh\s+pr\s+merge\b/.test(seg)) return 'Pull requests are merged by the owner, not by the team.';
    if (/--no-verify\b/.test(seg) && /\bgit\b/.test(seg)) return 'Do not skip the hooks with --no-verify; fix what they report.';
    const g = /\bgit\b(.*)$/.exec(seg);
    if (!g) continue;
    const args = g[1];
    const d = gitDir(seg, dir);
    const here = () => env.branchAt(d);
    const sub = /^\s*(?:-C\s+\S+\s+|-c\s+\S+\s+)*(\S+)/.exec(args)?.[1];

    if (sub === 'push') {
      if (/\s(--force|-f|--force-with-lease|--mirror|--delete|-d|--prune)\b|\s\+\S/.test(args)) return 'Force pushes, mirror pushes and remote deletes are not allowed.';
      if (/\s:\S/.test(args)) return 'Deleting a remote branch is not allowed.';
      if (new RegExp(`(^|[\\s:/])${production}(\\s|$)`).test(args) || (!/\s\S+\s+\S/.test(args) && here() === production))
        return `${production} moves only on the owner's release (asf release).`;
    }
    if ((sub === 'reset' && /--hard/.test(args)) || sub === 'rebase' || (sub === 'commit' && /--amend/.test(args))) {
      const b = here();
      if (b === main || b === production) return `Rewriting ${b} is not allowed. Work on the ticket's branch.`;
    }
    if (sub === 'branch' && /\s-(D|f|M|-force|-delete)\b/.test(args) && new RegExp(`\\s(${main}|${production})(\\s|$)`).test(args))
      return `${main} and ${production} cannot be deleted or moved with git branch.`;
    if (sub === 'merge' && !/--abort/.test(args)) {
      const b = here();
      if (b === main) return `Code reaches ${main} through \`asf merge <id>\`, which runs the checks first.`;
      if (b === production) return `${production} moves only on the owner's release.`;
    }
    if (sub === 'commit') {
      const b = here();
      if (b === production) return `${production} moves only on the owner's release.`;
      if (b === main) {
        const code = env.staged(d).filter((f) => !STATE.test(f));
        if (code.length) return `Only the team's records (.asf/, docs) are committed on ${main}. Code goes through a ticket: asf start <id>, then asf merge <id>. Staged: ${code.slice(0, 5).join(', ')}`;
      }
    }
    if (sub === 'update-ref' && new RegExp(`refs/heads/(${main}|${production})\\b`).test(args)) return `Use asf merge or the owner's release to move ${main} or ${production}.`;
  }
  return undefined;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0);
  }
  const cwd = input.cwd || process.cwd();
  const root = findRoot(cwd);
  const command = input.tool_input?.command;
  // ASF_GUARD=off is for the owner's own sessions in an ASF project (`ASF_GUARD=off claude`), never for the loop.
  if (!root || typeof command !== 'string' || process.env.ASF_GUARD === 'off') process.exit(0);
  const why = check(command, cwd, readTeam(root));
  if (why) {
    process.stderr.write(`asf guard: ${why}\n`);
    process.exit(2);
  }
}
