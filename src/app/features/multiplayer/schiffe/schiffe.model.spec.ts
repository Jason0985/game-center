import { describe, expect, it } from 'vitest';
import {
  cellName,
  cellsOf,
  fits,
  fleetState,
  randomFleet,
  rotateShip,
  SHIP_LENGTHS,
  shipAt,
  waterAround,
} from './schiffe.model';

describe('Schiffe versenken', () => {
  it('benennt Felder', () => {
    expect([cellName(0), cellName(61), cellName(99)]).toEqual(['A1', 'B7', 'J10']);
  });

  it('erlaubt keine Berührung, auch nicht über Eck', () => {
    const ship = { start: 0, vertical: false, length: 3 };
    expect(fits({ start: 10, vertical: false, length: 2 }, [ship])).toBe(false);
    expect(fits({ start: 13, vertical: false, length: 2 }, [ship])).toBe(false);
    expect(fits({ start: 4, vertical: true, length: 2 }, [ship])).toBe(true);
    // Zeilenende und nächster Zeilenanfang sind keine Nachbarn
    expect(
      fits({ start: 20, vertical: true, length: 2 }, [{ start: 8, vertical: false, length: 2 }]),
    ).toBe(true);
  });

  it('hält Schiffe beim Ziehen auf dem Feld', () => {
    const ship = { start: 0, vertical: false, length: 4 };
    expect(shipAt(ship, 9, -3).start).toBe(6);
    expect(shipAt({ ...ship, vertical: true }, 12, 9).start).toBe(69);
  });

  it('würfelt gültige Aufstellungen und dreht nur gültig', () => {
    for (let i = 0; i < 200; i++) {
      const fleet = randomFleet();
      expect(fleet.map((ship) => ship.length)).toEqual([...SHIP_LENGTHS]);
      fleet.forEach((ship, index) => {
        const others = fleet.filter((_, k) => k !== index);
        expect(fits(ship, others)).toBe(true);
        const turned = rotateShip(fleet, index);
        if (turned) {
          expect(turned.vertical).toBe(!ship.vertical);
          expect(fits(turned, others)).toBe(true);
          expect(Math.max(...cellsOf(turned))).toBeLessThan(100);
        }
      });
    }
  });

  it('markiert das Wasser um ein Schiff', () => {
    expect(waterAround([0, 1]).sort((a, b) => a - b)).toEqual([2, 10, 11, 12]);
    expect(waterAround([44])).toHaveLength(8);
  });

  it('zählt versenkte Schiffe je Länge', () => {
    expect(fleetState([[1, 2, 3]]).map((ship) => ship.sunk)).toEqual([
      false,
      false,
      true,
      false,
      false,
    ]);
  });
});
