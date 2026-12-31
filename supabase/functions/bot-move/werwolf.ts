import {
  activeBotsOf,
  best,
  between,
  type BotCall,
  type BotLevel,
  type BotMove,
  type BotView,
  pick,
  seededRng,
  type Rng,
  type Row,
  shuffle,
} from './bot.ts';

/** Verdacht gegen einen Mitspieler aus Sicht dieses Bots: hoch = eher Werwolf */
export function suspicion(own: Row, seat: number, level: BotLevel): number {
  const role = (s: number) => own.players.find((p: Row) => p.seat === s)?.role;
  let points = 0;
  for (const event of own.events as Row[]) {
    const { payload } = event;
    if (event.kind === 'seer' && payload.seat === seat) points += payload.wolf ? 100 : -100;
    // Wer einen Werwolf mit rausgewählt hat, ist wohl keiner; wer Unschuldige wählt, vielleicht
    if (level === 'leicht' || !payload?.votes) continue;
    const chosen = payload.votes[seat];
    if (chosen === undefined || chosen === null || chosen < 0 || chosen === own.me.seat) continue;
    const was = role(chosen);
    if (was === 'wolf') points -= level === 'schwer' ? 4 : 2;
    else if (was) points += level === 'schwer' ? 2 : 1;
  }
  return points;
}

/**
 * Was im Chat über einen Mitspieler gesagt wurde: „Ben ist ein Werwolf“ belastet ihn, „Ben ist
 * unschuldig“ entlastet ihn. Eigene Zeilen und die von Toten zählen nicht.
 */
export function rumour(view: BotView, own: Row, target: Row): number {
  const name = (view.extra?.names?.[target.user_id] ?? '').toLowerCase();
  if (!name) return 0;
  let points = 0;
  for (const { user_id, body } of (view.extra.chat ?? []) as { user_id: string; body: string }[]) {
    const speaker = own.players.find((p: Row) => p.user_id === user_id);
    const text = body.toLowerCase();
    if (!speaker?.alive || speaker.seat === own.me.seat || speaker.seat === target.seat) continue;
    if (!text.includes(name)) continue;
    if (/unschuldig|kein|nicht|vertrau|dorfbewohner/.test(text)) points -= 1.5;
    else if (/gesehen|seher/.test(text)) points += 3;
    else if (/wolf|verdächtig|böse|raus|verdacht/.test(text)) points += 1.5;
  }
  return Math.max(-3, Math.min(5, points));
}

const REASONS = [
  'Ich hab da so ein Gefühl.',
  'Das ist mir zu ruhig.',
  'Meine Sensoren schlagen aus.',
  'Berechnung abgeschlossen.',
  'Der Vollmond verrät alles.',
];

export function werwolfMoves(view: BotView, rng: Rng): BotMove[] {
  const bots = activeBotsOf(view);
  // Lebt kein Mensch mehr, spielen die Bots zügig zu Ende
  const people = bots[0]?.own.players.some(
    (p: Row) => p.alive && p.state === 'active' && !view.bots[p.user_id],
  );
  const pace = (ms: number) => (people ? ms : Math.round(ms * 0.35));

  return bots.flatMap(({ id, level, own }, i): BotMove[] => {
    const { me } = own;
    const alive: Row[] = own.players.filter((p: Row) => p.alive && p.seat !== me.seat);
    const game = { p_game_id: own.id };
    const move = (wait: number, ...calls: BotCall[]): BotMove[] => [
      { bot: id, wait: pace(wait), calls },
    ];
    const suspect = (list: Row[]) =>
      best(
        shuffle(rng, list),
        (p) => suspicion(own, p.seat, level) + rng() * (level === 'schwer' ? 1 : 2),
      );

    switch (own.phase) {
      case 'night': {
        if (!me.alive) return [];
        const wait = between(rng, 4000, 6500);
        if (me.role === 'wolf' && me.target_seat === null) {
          const prey = alive.filter((p) => p.role !== 'wolf');
          if (!prey.length) return [];
          // Einem Rudelmitglied folgen, sonst gemeinsam (gleicher Zufall) aussuchen
          const pack = alive.find((p) => p.role === 'wolf' && p.target_seat !== null);
          const shared = seededRng(`${own.id}${own.day_no}`);
          const target =
            pack?.target_seat ??
            (level === 'schwer'
              ? // Wer gegen Werwölfe stimmt, ist gefährlich
                best(shuffle(shared, prey), (p) => -suspicion(own, p.seat, level)).seat
              : pick(shared, prey).seat);
          return move(wait, { fn: 'werwolf_night', args: { ...game, p_seat: target } });
        }
        if (me.role === 'seer' && !me.acted) {
          const seen = new Set(
            own.events.filter((e: Row) => e.kind === 'seer').map((e: Row) => e.payload.seat),
          );
          const fresh = alive.filter((p) => !seen.has(p.seat));
          const target =
            level === 'leicht' ? pick(rng, alive) : suspect(fresh.length ? fresh : alive);
          return move(wait, { fn: 'werwolf_night', args: { ...game, p_seat: target.seat } });
        }
        return [];
      }
      case 'witch': {
        if (me.role !== 'witch' || !me.alive) return [];
        const { victim_seat: victim, heal_used, poison_used } = own.witch;
        const heal =
          !heal_used &&
          victim !== null &&
          (victim === me.seat || rng() < (level === 'leicht' ? 0.4 : own.day_no > 1 ? 0.8 : 0.55));
        const target = suspect(alive.filter((p) => p.seat !== victim));
        const sure = target ? suspicion(own, target.seat, level) : 0;
        const poison =
          !poison_used &&
          !heal &&
          target &&
          (level === 'leicht' ? rng() < 0.25 : sure >= 2 || (own.day_no >= 3 && rng() < 0.4));
        return move(between(rng, 4000, 6000), {
          fn: 'werwolf_witch',
          args: {
            ...game,
            p_waiting_since: own.waiting_since,
            p_heal: heal,
            p_poison: poison ? target.seat : null,
          },
        });
      }
      case 'day': {
        if (!me.alive || me.target_seat !== null) return [];
        const found = own.events.findLast(
          (e: Row) =>
            e.kind === 'seer' && e.payload.wolf && alive.some((p) => p.seat === e.payload.seat),
        );
        const targets = me.role === 'wolf' ? alive.filter((p) => p.role !== 'wolf') : alive;
        const votes = (seat: number) => alive.filter((p) => p.target_seat === seat).length;
        // Stimmen sind offen: Wer viele bekommt, zieht weitere an
        const pull = level === 'leicht' ? 0.3 : 1.1;
        const target = best(
          shuffle(rng, targets.length ? targets : alive),
          (p) =>
            suspicion(own, p.seat, level) +
            rumour(view, own, p) * (level === 'leicht' ? 0.4 : 1) +
            votes(p.seat) * pull +
            rng() * 2,
        );
        const vote: BotCall = { fn: 'werwolf_vote', args: { ...game, p_seat: target.seat } };
        const name = view.extra?.names?.[target.user_id];
        const say = (body: string): BotCall => ({
          fn: 'lobby_send_message',
          args: { p_lobby_id: view.game.lobby_id, p_body: body, p_game_key: 'werwolf' },
        });
        // Die Seherin meldet sich zuerst, damit die anderen mitziehen können
        if (found && level !== 'leicht' && name) {
          return move(5000, say(`Ich habe es gesehen: ${name} ist ein Werwolf!`), vote);
        }
        const wait = 9000 + i * 1600;
        // Ein guter Werwolf lenkt den Verdacht auch mal selbst
        if (me.role === 'wolf' && level === 'schwer' && name && rng() < 0.3) {
          return move(wait - 3000, say(`${name} ist doch verdächtig still heute.`), vote);
        }
        if (people && name && rng() < 0.3)
          return move(wait, say(`${name}? ${pick(rng, REASONS)}`), vote);
        return move(wait, vote);
      }
      case 'hunter':
        if (own.hunter_seat !== me.seat || !alive.length) return [];
        return move(between(rng, 4000, 5500), {
          fn: 'werwolf_shoot',
          args: { ...game, p_waiting_since: own.waiting_since, p_seat: suspect(alive).seat },
        });
      default:
        return [];
    }
  });
}
