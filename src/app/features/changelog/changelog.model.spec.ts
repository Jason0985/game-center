import changelog from '../../../../CHANGELOG.md' with { loader: 'text' };
import { parseChangelog } from './changelog.model';

describe('parseChangelog', () => {
  it('trennt Versionen, setzt Umbrüche zusammen und lässt Datenbank-Notizen weg', () => {
    const releases = parseChangelog(`# Releases

## Versionsschema

- gehört nicht dazu

## 6.1 – 2. Dezember 2026

**Freunde**

- Ein Punkt mit \`Code\`, der
  umbricht.
  - Unterpunkt
  - Datenbank: nur für Entwickler,
    auch umbrochen
- Datenbank: Migration \`x\`,
  auch umbrochen.

## 6.0.3 – 1. Dezember 2026

- Alt
`);
    expect(releases).toEqual([
      {
        version: '6.1',
        date: '2. Dezember 2026',
        blocks: [
          { kind: 'heading', text: 'Freunde' },
          { kind: 'item', text: 'Ein Punkt mit Code, der umbricht.' },
          { kind: 'sub', text: 'Unterpunkt' },
        ],
      },
      { version: '6.0.3', date: '1. Dezember 2026', blocks: [{ kind: 'item', text: 'Alt' }] },
    ]);
  });

  it('liest CHANGELOG.md bis zur ersten Version, jede mit Inhalt und nur einmal', () => {
    const releases = parseChangelog(changelog);
    expect(releases.at(-1)?.version).toBe('1.2');
    expect(releases.filter((release) => !release.blocks.length)).toEqual([]);
    expect(new Set(releases.map((release) => release.version)).size).toBe(releases.length);
  });
});
