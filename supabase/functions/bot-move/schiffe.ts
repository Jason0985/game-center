import {
  activeBots,
  best,
  between,
  type BotLevel,
  type BotMove,
  botAt,
  type BotView,
  pgArray,
  pick,
  type Rng,
  turnArgs,
} from './bot.ts';

const SHIPS = [5, 4, 3, 3, 2];
const row = (cell: number) => Math.floor(cell / 10);
const column = (cell: number) => cell % 10;

/** Felder eines Schiffs oder null, wenn es übers Feld ragt */
function ship(start: number, length: number, vertical: boolean): number[] | null {
  const end = start + (length - 1) * (vertical ? 10 : 1);
  if (end > 99 || (!vertical && row(end) !== row(start))) return null;
  return Array.from({ length }, (_, i) => start + i * (vertical ? 10 : 1));
}

/** Das Schiff und alle Felder rundherum, auch schräg */
export function surroundings(cells: readonly number[]): Set<number> {
  const out = new Set<number>();
  for (const cell of cells) {
    for (let r = row(cell) - 1; r <= row(cell) + 1; r++) {
      for (let c = column(cell) - 1; c <= column(cell) + 1; c++) {
        if (r >= 0 && r < 10 && c >= 0 && c < 10) out.add(r * 10 + c);
      }
    }
  }
  return out;
}

export function randomFleet(rng: Rng): { starts: number[]; vertical: boolean[] } {
  for (;;) {
    const blocked = new Set<number>();
    const starts: number[] = [];
    const vertical: boolean[] = [];
    for (const length of SHIPS) {
      for (let tries = 0; tries < 60; tries++) {
        const start = Math.floor(rng() * 100);
        const down = rng() < 0.5;
        const cells = ship(start, length, down);
        if (!cells || cells.some((c) => blocked.has(c))) continue;
        surroundings(cells).forEach((c) => blocked.add(c));
        starts.push(start);
        vertical.push(down);
        break;
      }
    }
    if (starts.length === SHIPS.length) return { starts, vertical };
  }
}

export function chooseShot(
  level: BotLevel,
  shots: number[],
  hits: number[],
  sunk: number[][],
  rng: Rng,
): number {
  const shot = new Set(shots);
  const done = new Set(sunk.flat());
  const water = new Set(sunk.flatMap((cells) => [...surroundings(cells)]));
  const wounded = hits.filter((c) => !done.has(c));
  const open = Array.from({ length: 100 }, (_, i) => i).filter((c) => !shot.has(c));
  const sensible = open.filter((c) => !water.has(c));

  if (level === 'leicht') {
    const near = sensible.filter((c) =>
      wounded.some((h) => (row(h) === row(c) && Math.abs(h - c) === 1) || Math.abs(h - c) === 10),
    );
    if (near.length && rng() < 0.65) return pick(rng, near);
    return pick(rng, rng() < 0.7 && sensible.length ? sensible : open);
  }

  // Wie viele der noch schwimmenden Schiffe könnten auf jedem Feld liegen?
  const left = [...SHIPS];
  for (const cells of sunk) left.splice(left.indexOf(cells.length), 1);
  const heat = new Array<number>(100).fill(0);
  const isHit = new Set(wounded);
  for (const length of left) {
    for (let start = 0; start < 100; start++) {
      for (const vertical of [false, true]) {
        const cells = ship(start, length, vertical);
        if (!cells || cells.some((c) => water.has(c) || (shot.has(c) && !isHit.has(c)))) continue;
        const covered = cells.filter((c) => isHit.has(c)).length;
        // Ein angeschossenes Schiff geht immer vor
        if (wounded.length && covered === 0) continue;
        const weight = covered ? 12 ** covered : 1;
        for (const cell of cells) if (!shot.has(cell)) heat[cell] += weight;
      }
    }
  }
  const targets = sensible.filter((c) => heat[c] > 0);
  if (targets.length === 0) return pick(rng, sensible.length ? sensible : open);
  if (level === 'mittel' && wounded.length === 0) {
    // Schachbrett: Jedes Schiff ist mindestens zwei Felder lang
    const grid = targets.filter((c) => (row(c) + column(c)) % 2 === 0);
    return pick(rng, grid.length ? grid : targets);
  }
  return best(targets, (c) => heat[c] + rng() * 0.5);
}

export function schiffeMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  if (game.phase === 'place') {
    return activeBots(view)
      .filter((bot) => !bot.player.ready)
      .map((bot) => {
        const fleet = randomFleet(rng);
        return {
          bot: bot.id,
          wait: 1500,
          calls: [
            {
              fn: 'schiffe_place',
              args: {
                p_game_id: game.id,
                p_starts: pgArray(fleet.starts),
                p_vertical: pgArray(fleet.vertical),
              },
            },
          ],
        };
      });
  }
  const bot = botAt(view, game.turn_seat);
  if (!bot) return [];
  const { shots, hits, sunk } = bot.player;
  return [
    {
      bot: bot.id,
      wait: between(rng, 1400, 2200),
      calls: [
        {
          fn: 'schiffe_shoot',
          args: { ...turnArgs(game), p_cell: chooseShot(bot.level, shots, hits, sunk, rng) },
        },
      ],
    },
  ];
}
