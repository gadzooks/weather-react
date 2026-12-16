// BuildInfo.ts
// What is deployed: the app's (baked in at build time, vite.config.ts) and
// the forecast service's (GET /health). Shown in Settings → About.

export interface BuildCommit {
  /** Short commit hash */
  hash: string;
  /** Commit date, ISO 8601 */
  date: string;
  /** First line of the commit message */
  subject: string;
}

export interface BuildInfo {
  /** Short hash of the deployed commit; null when unknown */
  commit: string | null;
  /** When it was built or deployed, ISO 8601 */
  builtAt: string | null;
  /** The latest changes (merges left out), newest first */
  changes: BuildCommit[];
}
