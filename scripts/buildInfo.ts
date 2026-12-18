// buildInfo.ts
// The commit being built and its latest changes, from git, for Settings →
// About (src/interfaces/BuildInfo.ts). Vite bakes it in as __BUILD_INFO__.
// Without git (or with a shallow clone) it falls back to Render's
// RENDER_GIT_COMMIT and fewer or no changes.

import { execFileSync } from 'node:child_process';
import type { BuildCommit, BuildInfo } from '../src/interfaces/BuildInfo';

const CHANGES_SHOWN = 5;
const SEP = '\x1f';

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

export function buildInfo(): BuildInfo {
  const commit =
    git(['rev-parse', '--short', 'HEAD']) ||
    process.env.RENDER_GIT_COMMIT?.slice(0, 7) ||
    null;
  const log = git([
    'log',
    `-${CHANGES_SHOWN}`,
    '--no-merges',
    `--format=%h${SEP}%cI${SEP}%s`,
  ]);
  const changes: BuildCommit[] = (log ? log.split('\n') : [])
    .map((line) => line.split(SEP))
    .filter((parts) => parts.length === 3)
    .map(([hash, date, subject]) => ({ hash, date, subject }));
  return { commit, builtAt: new Date().toISOString(), changes };
}
