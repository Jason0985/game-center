import { TestBed } from '@angular/core/testing';
import { ChipFinal } from './chip-final';

describe('ChipFinal', () => {
  const player = (seat: number, balance: number, extra = {}) => ({
    user_id: `u${seat}`,
    seat,
    state: 'active' as const,
    name: ['Mia', 'Ben', 'Eva'][seat],
    balance,
    start_balance: 1000 as number | null,
    refilled: 0,
    ...extra,
  });

  it('ordnet nach Gewinn ohne Auffüllen und nennt die Runden wie das Spiel', () => {
    const fixture = TestBed.createComponent(ChipFinal);
    fixture.componentRef.setInput('userId', 'u0');
    fixture.componentRef.setInput('roundLabel', ['Dreh', 'Drehs']);
    fixture.componentRef.setInput('game', {
      seat_count: 3,
      round_no: 2,
      start_money: 500,
      // Mia: 500 Chips nach einer Pleite zählen nicht; Ben: altes Spiel ohne eigenen Startstand
      players: [
        player(0, 505, { refilled: 500 }),
        player(1, 600, { start_balance: null }),
        player(2, 9000, { state: 'left' }),
      ],
    });
    fixture.detectChanges();

    const final = fixture.componentInstance;
    expect(final.ranking().map((row) => [row.player.name, row.rank])).toEqual([
      ['Ben', 1],
      ['Mia', 2],
      ['Eva', null],
    ]);
    expect(final.profit(final.game().players[0])).toBe(-995);
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('1 Dreh');
    expect(text).toContain('Ben gewinnt!');
  });
});
