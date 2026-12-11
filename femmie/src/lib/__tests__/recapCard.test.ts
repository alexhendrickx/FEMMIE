import { bandRuns, seasonsOfYear } from '../recap';
import { RECAP_CARD, RECAP_FILE_NAME, bandRects } from '../recapCard';

describe('bandRects', () => {
  it('spans the band edge to edge, in order', () => {
    const days = seasonsOfYear(['2026-01-05', '2026-02-02', '2026-03-02'], 2026, 28);
    const rects = bandRects(bandRuns(days), days.length);
    expect(rects[0].x).toBe(RECAP_CARD.bandX);
    const last = rects[rects.length - 1];
    expect(last.x + last.width).toBeCloseTo(RECAP_CARD.bandX + RECAP_CARD.bandW, 1);
    for (let i = 1; i < rects.length; i++) expect(rects[i].x).toBeGreaterThanOrEqual(rects[i - 1].x);
  });
  it('a leap year has the same width, each day a little thinner', () => {
    const leap = bandRects(bandRuns(Array(366).fill('winter')), 366);
    const plain = bandRects(bandRuns(Array(365).fill('winter')), 365);
    expect(leap).toHaveLength(1);
    expect(leap[0].width).toBeCloseTo(plain[0].width, 1);
  });
  it('no runs, no rectangles', () => {
    expect(bandRects([], 365)).toEqual([]);
  });
});

describe('the recap file', () => {
  it('has a fixed name with no year or date in it', () => {
    expect(RECAP_FILE_NAME).toBe('femmie-recap.png');
    expect(RECAP_FILE_NAME).not.toMatch(/\d/);
  });
});
