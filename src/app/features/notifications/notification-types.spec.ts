import { notificationLook, routeAlertLook } from './notification-types';

describe('Routen-Check-Mitteilungen: Farbe nach Lage', () => {
  it('ist grün, wenn die Strecke frei ist', () => {
    expect(
      routeAlertLook(
        'Arbeit (Hinweg): frei, 25 Min.',
        'Keine Staus oder Sperrungen auf der Strecke.',
      ),
    ).toEqual({
      tone: 'success',
      icon: 'check_circle',
    });
    expect(
      routeAlertLook(
        'DHBW (Rückweg): frei, 18 Min.',
        'Letzte Vorlesung bis 15:45 (Recht). 1 Baustelle auf dem Weg',
      ).tone,
    ).toBe('success');
  });

  it('ist orange bei Stau und etwas Verzögerung', () => {
    expect(routeAlertLook('Arbeit (Hinweg): +8 Min., 33 Min.', 'Stau A5 (+8 Min.)').tone).toBe(
      'alert',
    );
    expect(routeAlertLook('Stau auf Arbeit (Hinweg)', 'Stau A5 – stockender Verkehr').tone).toBe(
      'alert',
    );
  });

  it('ist rot bei Sperrung oder großer Verzögerung', () => {
    expect(routeAlertLook('Sperrung auf Arbeit (Rückweg)', 'Sperrung A661').tone).toBe('error');
    expect(routeAlertLook('Arbeit (Hinweg): +22 Min., 50 Min.', 'Stau A5 (+22 Min.)').tone).toBe(
      'error',
    );
    expect(routeAlertLook('Arbeit (Hinweg): 1 Störung', 'Sperrung A3 Anschlussstelle X').tone).toBe(
      'error',
    );
  });

  it('lässt andere Mitteilungen wie sie sind', () => {
    expect(
      notificationLook({ type: 'system_alert', title: 'x (Hinweg): frei', message: '' }).tone,
    ).toBe('alert');
    expect(
      notificationLook({ type: 'route_alert', title: 'A (Hinweg): frei, 5 Min.', message: '' })
        .label,
    ).toBe('Route');
  });
});
