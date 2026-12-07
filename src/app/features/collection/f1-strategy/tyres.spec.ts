import { compoundTyres } from './tyres';
import trackData from './tracks.json';

describe('compoundTyres', () => {
  it('liest eine Spanne, weichste zuerst', () => {
    expect(compoundTyres('C3-C5')).toEqual([
      { compound: 'C5', kind: 'soft', label: 'Soft', temperature: '75–85 °C' },
      { compound: 'C4', kind: 'medium', label: 'Medium', temperature: '75–95 °C' },
      { compound: 'C3', kind: 'hard', label: 'Hard', temperature: '85–95 °C' },
    ]);
  });

  it('liest eine Liste', () => {
    expect(compoundTyres('C1, C3, C4').map((t) => `${t.compound} ${t.kind}`)).toEqual([
      'C4 soft',
      'C3 medium',
      'C1 hard',
    ]);
  });

  it('kennt jede Strecke', () => {
    for (const track of trackData.tracks) expect(compoundTyres(track.compounds)).toHaveLength(3);
  });
});
