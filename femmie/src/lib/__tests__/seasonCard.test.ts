import { CARD_FILE_NAME, CARD_H, CARD_W, GRAIN, GRAIN_COUNT, canShareCard, cardLayout, grainDots } from '../seasonCard';
import { SEASON_COPY, SEASON_IDS } from '../season';

describe('grain', () => {
  it('is the same in every render', () => {
    expect(grainDots(GRAIN_COUNT)).toEqual(GRAIN);
  });
  it('stays inside the card', () => {
    expect(GRAIN.filter((d) => d.x < 0 || d.x > CARD_W || d.y < 0 || d.y > CARD_H)).toEqual([]);
  });
});

describe('cardLayout', () => {
  it('puts the name above the mood line when both show', () => {
    const l = cardLayout('Winter', { showName: true, showMood: true });
    expect(l.nameY).toBeLessThan(l.moodY);
  });
  it('centres a single line in the same slot', () => {
    const name = cardLayout('Winter', { showName: true, showMood: false });
    const mood = cardLayout('Winter', { showName: false, showMood: true });
    expect(name.nameY).toBe(mood.moodY);
  });
  it('shrinks only the long name so it fits 1080 px', () => {
    const sizes = SEASON_IDS.map((s) => cardLayout(SEASON_COPY[s].name, { showName: true, showMood: true }).nameSize);
    expect(sizes.slice(0, 4)).toEqual([150, 150, 150, 150]);
    // About 0.55 em per glyph on average for the system font.
    expect(sizes[4] * 0.55 * SEASON_COPY.between.name.length).toBeLessThan(CARD_W - 100);
  });
});

describe('sharing', () => {
  it('needs the name or the mood line', () => {
    expect(canShareCard({ showName: false, showMood: false })).toBe(false);
    expect(canShareCard({ showName: true, showMood: false })).toBe(true);
    expect(canShareCard({ showName: false, showMood: true })).toBe(true);
  });
  it('names the file with no date and no digit', () => {
    expect(CARD_FILE_NAME).toBe('femmie-season.png');
    expect(/\d/.test(CARD_FILE_NAME)).toBe(false);
  });
});
