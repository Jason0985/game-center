export interface Release {
  version: string;
  date: string;
  /** Kurzfassung samt aller Patches (`> - …`), steht bei der Minor-Version */
  summary: string[];
  blocks: ReleaseBlock[];
}

/** Eine Minor-Version mit allen Patches, neueste zuerst */
export interface ReleaseGroup {
  version: string;
  date: string;
  summary: string[];
  releases: Release[];
}

export interface ReleaseBlock {
  kind: 'heading' | 'text' | 'item' | 'sub';
  text: string;
}

const RELEASE_HEAD = /^## (\d+(?:\.\d+)+) – (.+)$/;

/** CHANGELOG.md in Versionen zerlegen, neueste zuerst. Andere Abschnitte (Versionsschema) entfallen. */
export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  let release: Release | null = null;
  // Zeile, an die eine umbrochene Fortsetzung gehört
  let open: ReleaseBlock | null = null;
  // Datenbank-Notizen (mit ihren Unterpunkten) sind nur für Entwickler
  let skipping = false;

  const add = (kind: ReleaseBlock['kind'], text: string) => {
    open = { kind, text };
    release?.blocks.push(open);
  };

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('#')) {
      const head = RELEASE_HEAD.exec(line);
      release = head ? { version: head[1], date: head[2], summary: [], blocks: [] } : null;
      if (release) releases.push(release);
      open = null;
      skipping = false;
      continue;
    }
    if (!release) continue;
    const text = line.replace(/[*`]/g, '').trim();
    if (line.startsWith('>')) {
      const quote = text.slice(1).trim();
      if (quote.startsWith('- ')) release.summary.push(quote.slice(2));
      else release.summary.push(`${release.summary.pop()} ${quote}`);
    } else if (!text) {
      open = null;
    } else if (line.startsWith('- ')) {
      skipping = /^- Datenbank\b/.test(text);
      if (!skipping) add('item', text.slice(2));
    } else if (skipping && line.startsWith(' ')) {
      continue;
    } else if (/^\s+- /.test(line)) {
      skipping = false;
      if (/^- Datenbank\b/.test(text)) open = { kind: 'sub', text };
      else add('sub', text.slice(2));
    } else if (open) {
      (open as ReleaseBlock).text += ' ' + text;
    } else {
      add(line.startsWith('**') ? 'heading' : 'text', text);
    }
  }
  return releases;
}

/** 6.25, 6.25.1 und 6.25.2 zu „6.25“ zusammenfassen */
export function groupReleases(releases: Release[]): ReleaseGroup[] {
  const groups: ReleaseGroup[] = [];
  for (const release of releases) {
    const version = release.version.split('.').slice(0, 2).join('.');
    let group = groups.at(-1);
    if (group?.version !== version) {
      group = { version, date: release.date, summary: [], releases: [] };
      groups.push(group);
    }
    group.releases.push(release);
    if (release.summary.length) group.summary = release.summary;
  }
  return groups;
}
