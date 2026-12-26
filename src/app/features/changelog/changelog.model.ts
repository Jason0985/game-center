export interface Release {
  version: string;
  date: string;
  blocks: ReleaseBlock[];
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
      release = head ? { version: head[1], date: head[2], blocks: [] } : null;
      if (release) releases.push(release);
      open = null;
      skipping = false;
      continue;
    }
    if (!release) continue;
    const text = line.replace(/[*`]/g, '').trim();
    if (!text) {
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
