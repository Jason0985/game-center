const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
const K = { ground: P("#99EBAA", "#042F12"), ink: P("#04270F", "#E7F7E9"), soft: P("#225530", "#AAC4B0"), box: P("#7CDD93", "#0D401E"), accent: P("#005725", "#86DF9A"), onAccent: P("#FFFFFF", "#042F12"), open: P("#E6FAEA", "#1C5C30"), taken: P("#7CDD93", "#0D401E") };
// SYSTEM, from parts.js
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
// DATES
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};

// THE GAME. You are X, the phone is O. Who starts changes with each game.
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const EMPTY = ["", "", "", "", "", "", "", "", ""];
const winOf = b => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]) ?? null;
const pick = b => {   // win, else block, else mostly the center, else mostly a corner: good, but beatable
  const free = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
  const finish = mark => free.find(i => { const t = [...b]; t[i] = mark; return winOf(t); });
  let m = finish("o");
  if (m === undefined) m = finish("x");
  if (m === undefined && !b[4] && Math.random() < 0.75) m = 4;
  if (m === undefined) { const corners = [0, 2, 6, 8].filter(i => !b[i]), pool = corners.length && Math.random() < 0.6 ? corners : free; m = pool[Math.floor(Math.random() * pool.length)]; }
  return m;
};
const settle = ctx => {   // ends the game if someone has 3 in a row or the board is full
  const s = ctx.state, line = winOf(s.board), full = s.board.every(Boolean);
  if (!line && !full) return false;
  const r = line ? (s.board[line[0]] === "x" ? "you" : "phone") : "draw";
  s.over = r; s.line = line;
  if (r === "you") s.you++; else if (r === "phone") s.phone++; else s.draws++;
  s.games = [{ r, at: ctx.now }, ...s.games].slice(0, 12);
  const day = String(dayOf(ctx.now, ctx.timeZone)), log = { ...s.days };
  log[day] = [(log[day]?.[0] ?? 0) + (r === "you" ? 1 : 0), (log[day]?.[1] ?? 0) + (r === "phone" ? 1 : 0), (log[day]?.[2] ?? 0) + (r === "draw" ? 1 : 0)];
  s.days = Object.fromEntries(Object.entries(log).sort((a, b) => b[0] - a[0]).slice(0, 60));
  return true;
};

widget = {
  initialState: { board: EMPTY, over: null, line: null, you: 0, phone: 0, draws: 0, n: 0, games: [], days: {} },
  actions: {
    play(ctx, a) {
      const s = ctx.state;
      if (s.over || s.board[a.i]) return;
      s.board = s.board.map((v, i) => (i === a.i ? "x" : v));
      if (settle(ctx)) return;
      const m = pick(s.board);
      s.board = s.board.map((v, i) => (i === m ? "o" : v));
      settle(ctx);
    },
    newGame(ctx) {
      const s = ctx.state;
      s.n++; s.over = null; s.line = null; s.board = [...EMPTY];
      if (s.n % 2 === 1) { const m = pick(s.board); s.board = s.board.map((v, i) => (i === m ? "o" : v)); }
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, E = edge(ctx), fs = ctx.fontScale, flat = H < 160;
    const status = s.over === "you" ? "You won" : s.over === "phone" ? "You lost" : s.over === "draw" ? "Draw" : "Your turn";
    const fitZ = room => (status.length * 0.58 * 17 * fs <= room ? 17 : 15);
    const restart = size => disc("arrowCounterClockwise", "New game", action("newGame"), s.over ? K.accent : K.box, s.over ? K.onAccent : K.ink, M, size);
    // A mark: X as 2 strokes, O as a ring, drawn to fit the cell
    const mark = (v, c, color) => Canvas(M.size(c).semantics({ contentDescription: v === "x" ? "You" : "Phone" }), { viewport: [100, 100] }, d => {
      const w = Math.max(4, Math.round(c * 0.11));
      if (v === "x") { d.drawLine({ color, start: Offset(30, 30), end: Offset(70, 70), strokeWidth: w, cap: StrokeCap.Round }); d.drawLine({ color, start: Offset(70, 30), end: Offset(30, 70), strokeWidth: w, cap: StrokeCap.Round }); }
      else d.drawCircle({ color, radius: 22, center: Offset(50, 50), style: Stroke({ width: w }) });
    });
    const cell = (i, c) => {
      const v = s.board[i], lit = s.line?.includes(i), where = "Row " + (Math.floor(i / 3) + 1) + ", column " + (i % 3 + 1);
      const m = M.size(c).clip(RoundedCornerShape(Math.min(14, c / 4))).background(lit ? K.accent : v ? K.taken : K.open);
      return v ? Box(m, { contentAlignment: Alignment.Center }, mark(v, c, lit ? K.onAccent : v === "x" ? K.ink : K.accent))
        : Box(m.clickable(action("play", { i }), { enabled: !s.over }).semantics({ contentDescription: where + ", empty" }));
    };
    const board = (side, gap = side < 95 ? 2 : side < 125 ? 3 : 6) => { const c = Math.floor((side - 2 * gap) / 3);
      return Column(M.size(3 * c + 2 * gap), { verticalArrangement: Arrangement.spacedBy(gap) }, [0, 1, 2].map(r => Row({ horizontalArrangement: Arrangement.spacedBy(gap) }, [0, 1, 2].map(k => cell(r * 3 + k, c))))); };
    const score = draws => Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) },
      Icon("x", M.size(20), { tint: K.ink, bold: true, contentDescription: "You" }), say(s.you, 15, FontWeight.SemiBold, K.ink, M, { fontFeatureSettings: "tnum" }), Spacer(M.width(6)),
      Icon("circle", M.size(20), { tint: K.accent, bold: true, contentDescription: "Phone" }), say(s.phone, 15, FontWeight.SemiBold, K.ink, M, { fontFeatureSettings: "tnum" }),
      draws ? say("· Draws " + s.draws, 15, FontWeight.Normal, K.soft, M.padding({ start: 6 }).weight(1, false)) : null);
    const root = c => Surface({ color: K.ground, contentColor: K.ink }, c);

    if (f === "wide") {   // the board at the start, the game's words beside it
      const side = Math.min(H - 16, Math.round(W * 0.5)), room = W - side - 16 - E - 8, labelled = !flat && room >= 130;
      return root(Row(M.fillMaxSize(), { verticalAlignment: middle },
        Box(M.padding(8), board(side)),
        Column(M.weight(1).fillMaxHeight().padding({ start: 8, end: 8, top: flat ? 8 : 12, bottom: flat ? 8 : 16 }),
          labelled ? Row(M.fillMaxWidth().height(40), { verticalAlignment: middle }, say("Tic-tac-toe", 15, FontWeight.Normal, K.soft, M.weight(1)), restart(40))
            : Row(M.fillMaxWidth().heightIn({ min: flat ? 32 : 40 }), { verticalAlignment: middle }, say(status, 17, FontWeight.Bold, K.ink, M.weight(1), { maxLines: 2 }), restart(flat ? 32 : 40)),
          labelled ? say(status, heroSize(status, room, 34), FontWeight.Bold, K.ink, M, { maxLines: 2 }) : null,
          Spacer(M.weight(1)), score(!flat && room >= 150))));
    }
    if (f === "small") {
      const side = Math.min(W - 16, H - (E - 6) - 8 - 38 * fs);
      return root(Column(M.fillMaxSize().padding({ horizontal: 8, top: E - 6, bottom: 8 }),
        Row(M.fillMaxWidth().heightIn({ min: 32 }).padding({ start: E - 8 }), { verticalAlignment: middle }, say(status, fitZ(W - 16 - (E - 8) - 36), FontWeight.Bold, K.ink, M.weight(1), { maxLines: 2 }), restart(32)),
        Box(M.weight(1).fillMaxWidth(), { contentAlignment: Alignment.Center }, board(side))));
    }
    // tall and large: the words on top, the board in the middle, the score at the foot
    const big = f === "large", high = !big && H >= 380, hist = big && H >= 480, heroZ = big || high ? heroSize(status, W - 2 * E - (big ? 48 : 0), 34) : 20;
    const fixed = 12 + 40 + (big || high ? (1.2 * heroZ + 4) * fs : 0) + 12 + (high ? 3 * 32 + 16 : 28) * fs + 16 + (hist ? 64 * fs : 0);
    const side = Math.max(80, Math.min(W - 16, H - fixed));
    const last = s.games.slice(0, 6);
    // tall with room: the 3 counts as rows under the board
    const stat = (icon, tint, name, n) => Row(M.fillMaxWidth().height(32 * Math.min(fs, 1.3)), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) },
      icon ? Icon(icon, M.size(20), { tint, bold: true }) : Box(M.size(20)), say(name, 15, FontWeight.Normal, K.soft, M.weight(1)), say(n, 15, FontWeight.SemiBold, K.ink, M, { fontFeatureSettings: "tnum" }));
    return root(Column(M.fillMaxSize().padding({ horizontal: 8, top: 12, bottom: 16 }),
      Row(M.fillMaxWidth().height(40).padding({ start: E - 8 }), { verticalAlignment: middle },
        big || high ? say("Tic-tac-toe", 15, FontWeight.Normal, K.soft, M.weight(1)) : say(status, fitZ(W - 16 - (E - 8) - 36), FontWeight.Bold, K.ink, M.weight(1), { maxLines: 2 }), restart(big ? 40 : 32)),
      big || high ? say(status, heroZ, FontWeight.Bold, K.ink, M.padding({ start: E - 8, top: 4 }), { maxLines: 2 }) : null,
      high ? Spacer(M.weight(1)) : null,
      Box((high ? M : M.weight(1)).fillMaxWidth().padding({ vertical: 6 }), { contentAlignment: Alignment.Center }, board(side)),
      high ? Spacer(M.weight(1)) : null,
      high ? Column(M.padding({ start: E - 8, end: E - 8 }), stat("x", K.ink, "You", s.you), stat("circle", K.accent, "Phone", s.phone), stat(null, K.ink, "Draws", s.draws))
        : Box(M.padding({ start: E - 8, end: E - 8 }), score(big || W >= 200)),
      hist ? Column(M.fillMaxWidth().padding({ start: E - 8, end: E - 8, top: 12 }), { verticalArrangement: Arrangement.spacedBy(6) },
        say(last.length ? "Last games" : "3 in a row wins", 13, FontWeight.Normal, K.soft),
        last.length ? Row(M.fillMaxWidth().height(36), { horizontalArrangement: Arrangement.spacedBy(6) }, Array.from({ length: 6 }, (_, i) => { const g = last[i];
          return Box(M.weight(1).fillMaxHeight().alpha(g ? 1 : 0).background(g?.r === "you" ? K.accent : K.box, RoundedCornerShape(12)), { contentAlignment: Alignment.Center },
            say(g ? (g.r === "you" ? "Won" : g.r === "phone" ? "Lost" : "Draw") : " ", 13, FontWeight.SemiBold, g?.r === "you" ? K.onAccent : K.ink)); }))
          : say("You are X · you start", 15, FontWeight.SemiBold, K.ink, M.height(36), { maxLines: 2 })) : null));
  },
};
