import {
  activeBotsOf,
  best,
  between,
  type BotLevel,
  type BotMove,
  type BotView,
  pick,
  type Rng,
  type Row,
  shuffle,
  sum,
} from './bot.ts';
import { CATEGORY, CLUES, VAGUE } from './clues.ts';

/** Gleiche Schreibweise für Vergleiche: klein, ohne Satzzeichen */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-zäöüß0-9 ]/g, '')
    .trim();

/** Meinen zwei Hinweise dasselbe? „Bienen“ und „Biene“, „gelbe Farbe“ und „gelb“ */
function same(a: string, b: string): boolean {
  const [x, y] = [plain(a), plain(b)];
  if (!x || !y) return false;
  if (x === y) return true;
  const stem = (w: string) => (w.length > 4 ? w.slice(0, Math.max(4, w.length - 2)) : w);
  return x
    .split(' ')
    .some((p) => y.split(' ').some((q) => p.length > 2 && q.length > 2 && stem(p) === stem(q)));
}

const matches = (word: string, clue: string) => (CLUES.get(word) ?? []).some((c) => same(c, clue));

/** Wie gut passt ein Wort zu allem, was bisher gesagt wurde? */
export const fitScore = (word: string, clues: string[]): number =>
  clues.filter((clue) => matches(word, clue) || same(word, clue)).length;

function chooseClue(view: Row, level: BotLevel, rng: Rng): string {
  const { me } = view;
  const said: string[] = view.clues.map((c: Row) => c.clue);
  const fresh = (list: string[]) => list.filter((c) => !said.some((s) => same(s, c)));
  const vague = () => {
    const general = [...(VAGUE[view.category ?? ''] ?? []), ...(view.category ? [] : VAGUE[''])];
    const list = fresh(general);
    return pick(rng, list.length ? list : VAGUE['']);
  };

  if (!me.imposter) {
    const known = fresh(CLUES.get(me.word) ?? []);
    if (!known.length) return vague();
    if (level !== 'schwer') return pick(rng, known);
    // Nicht zu deutlich: lieber ein Hinweis, der auch zu anderen Wörtern passt
    const others = [...CLUES.keys()].filter(
      (w) => w !== me.word && CATEGORY.get(w) === CATEGORY.get(me.word),
    );
    return best(shuffle(rng, known), (c) =>
      Math.min(2, others.filter((w) => matches(w, c)).length),
    );
  }

  // Imposter: aus den Hinweisen der anderen aufs Wort schließen und mitschwimmen
  if (level === 'leicht') return vague();
  const heard = [...said, ...(me.hint ? [me.hint] : [])];
  if (!heard.length) return vague();
  const words = [...CLUES.keys()].filter(
    (w) => !view.category || CATEGORY.get(w) === view.category,
  );
  const guess = best(shuffle(rng, words), (w) => fitScore(w, heard));
  const list = fresh(CLUES.get(guess) ?? []);
  if (fitScore(guess, heard) === 0 || !list.length) return vague();
  if (rng() < (level === 'mittel' ? 0.6 : 0.35)) return vague();
  return pick(rng, list);
}

function chooseVote(view: Row, level: BotLevel, rng: Rng): number {
  const { me } = view;
  const others = view.players.filter((p: Row) => p.state === 'active' && p.seat !== me.seat);
  if (level === 'leicht' && rng() < 0.5) return pick<Row>(rng, others).seat;
  const generic = Object.values(VAGUE).flat();
  /** 0 = passt zum Wort, 1 = sagt gar nichts. Einfälle, die der Bot nicht kennt, sind normal */
  const doubt = (clue: string): number => {
    if (generic.some((g) => same(g, clue))) return 1;
    // Selbst Imposter: Das Wort kennt er nicht, also zählt nur, wer herumdruckst
    if (me.imposter) return 0;
    if (matches(me.word, clue) || same(me.word, clue)) return 0;
    return [...CLUES.keys()].some((word) => matches(word, clue)) ? 0.8 : 0.35;
  };
  const suspicion = (p: Row): number => {
    const clues: Row[] = view.clues.filter((c: Row) => c.seat === p.seat);
    const noise = rng() * (level === 'schwer' ? 0.7 : 1.1);
    return sum(clues.map((c) => doubt(c.clue))) / Math.max(1, clues.length) + noise;
  };
  return best(shuffle<Row>(rng, others), suspicion).seat;
}

function chooseGuess(view: Row, level: BotLevel, rng: Rng): number {
  const options = shuffle<Row>(rng, view.guess_options);
  // Auch ein guter Imposter liegt mal daneben
  if (rng() < { leicht: 0.9, mittel: 0.75, schwer: 0.55 }[level]) return options[0].id;
  // Eigene Hinweise sagen nichts über das Wort
  const heard = view.clues.filter((c: Row) => c.seat !== view.me.seat).map((c: Row) => c.clue);
  if (view.me.hint) heard.push(view.me.hint);
  return best(options, (o) => fitScore(o.word, heard)).id;
}

export function imposterMoves(view: BotView, rng: Rng): BotMove[] {
  return activeBotsOf(view).flatMap(({ id, level, own }, i): BotMove[] => {
    const { me } = own;
    const game = { p_game_id: own.id };
    const turn = { ...game, p_waiting_since: own.waiting_since };
    const move = (wait: number, fn: string, args: Row): BotMove[] => [
      { bot: id, wait, calls: [{ fn, args }] },
    ];
    const player = own.players.find((p: Row) => p.seat === me.seat);
    switch (own.phase) {
      case 'reveal':
        return player.seen ? [] : move(1500, 'imposter_seen', game);
      case 'clues':
        if (own.turn_seat !== me.seat) return [];
        return move(between(rng, 3500, 6000), 'imposter_clue', {
          ...turn,
          p_clue: chooseClue(own, level, rng),
        });
      case 'vote':
        if (me.vote_seat !== null) return [];
        return move(4000 + i * 700, 'imposter_vote', {
          ...game,
          p_seat: chooseVote(own, level, rng),
        });
      case 'guess':
        if (own.turn_seat !== me.seat) return [];
        return move(between(rng, 5000, 7000), 'imposter_guess', {
          ...turn,
          p_word_id: chooseGuess(own, level, rng),
        });
      default:
        return [];
    }
  });
}
