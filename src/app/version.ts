// 6.0.0 → 6.0, Bugfix-Releases mit Patch: 6.0.1 → 6.0.1
export function displayVersion(full: string): string {
  const [major, minor, patch] = full.split('.');
  return patch && patch !== '0' ? `${major}.${minor}.${patch}` : `${major}.${minor}`;
}
