import changelog from '../../../../CHANGELOG.md' with { loader: 'text' };
import { groupReleases, parseChangelog } from './changelog.model';

describe('parseChangelog', () => {
  it('trennt Versionen, setzt Umbrüche zusammen und lässt Datenbank-Notizen weg', () => {
    const releases = parseChangelog(`# Releases

## Versionsschema

- gehört nicht dazu

## 6.1 – 2. Dezember 2026

> - Kurz und
>   umbrochen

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
        summary: ['Kurz und umbrochen'],
        blocks: [
          { kind: 'heading', text: 'Freunde' },
          { kind: 'item', text: 'Ein Punkt mit Code, der umbricht.' },
          { kind: 'sub', text: 'Unterpunkt' },
        ],
      },
      {
        version: '6.0.3',
        date: '1. Dezember 2026',
        summary: [],
        blocks: [{ kind: 'item', text: 'Alt' }],
      },
    ]);
  });

  it('liest CHANGELOG.md bis zur ersten Version, jede mit Inhalt und nur einmal', () => {
    const releases = parseChangelog(changelog);
    expect(releases.at(-1)?.version).toBe('1.2');
    expect(releases.filter((release) => !release.blocks.length)).toEqual([]);
    expect(new Set(releases.map((release) => release.version)).size).toBe(releases.length);
  });

  it('fasst Patches zusammen und hat für jede Version mit Patches eine Kurzfassung', () => {
    const releases = parseChangelog(changelog);
    const groups = groupReleases(releases);
    expect(new Set(groups.map((group) => group.version)).size).toBe(groups.length);
    expect(groups.flatMap((group) => group.releases)).toEqual(releases);
    expect(groups.find((group) => group.version === '6.14')?.releases).toHaveLength(6);
    expect(
      groups
        .filter((group) => group.releases.length > 1 && !group.summary.length)
        .map((group) => group.version),
    ).toEqual([]);
  });
});
