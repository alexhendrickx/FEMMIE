import React from 'react';
import Svg, { Circle, ClipPath, Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { ENDORSEMENT, type SeasonId } from '../../lib/season';
import { RECAP_COPY, bandRuns, blurByMonth } from '../../lib/recap';
import { RECAP_CARD, RECAP_H, RECAP_W, bandRects } from '../../lib/recapCard';
import { CARD_TEXT, GRAIN } from '../../lib/seasonCard';
import { seasonColors, type SeasonScheme } from '../../theme/seasons';

interface Props {
  year: number;
  /** One entry per day of the year (index 0 is 1 January); null for a day before her first period. */
  days: readonly (SeasonId | null)[];
  scheme: SeasonScheme;
  /** Width in points; the height keeps 9:16. The preview and the capture draw the same card. */
  width: number;
  /** Keeps gradient ids apart when two cards are on screen. */
  idPrefix: string;
}

/**
 * The yearly recap card: one SVG of 1080 x 1920 units (9:16), scaled to `width`. It carries the year,
 * a band of the seasons she lived, one line and the endorsement line, and no count and no other date
 * (D-048). Plain hex from `theme/seasons` because it is turned into an image. The ref reaches
 * `toDataURL` for the share (`services/seasonShare`).
 */
export const RecapCard = React.forwardRef<Svg, Props>(function RecapCard({ year, days, scheme, width, idPrefix }, ref) {
  const c = seasonColors('between', scheme);
  const rects = bandRects(bandRuns(blurByMonth(days, year)), days.length);
  const bg = `${idPrefix}bg`;
  const clip = `${idPrefix}clip`;
  const { bandX, bandY, bandW, bandH, bandRadius } = RECAP_CARD;

  return (
    <Svg ref={ref} width={width} height={(width * RECAP_H) / RECAP_W} viewBox={`0 0 ${RECAP_W} ${RECAP_H}`}>
      <Defs>
        <LinearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.a} />
          <Stop offset="1" stopColor={c.b} />
        </LinearGradient>
        <ClipPath id={clip}>
          <Rect x={bandX} y={bandY} width={bandW} height={bandH} rx={bandRadius} />
        </ClipPath>
      </Defs>
      <Rect width={RECAP_W} height={RECAP_H} fill={`url(#${bg})`} />
      {GRAIN.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={c.text} fillOpacity={d.o} />
      ))}
      <SvgText
        x={RECAP_W / 2}
        y={CARD_TEXT.brandY}
        fontSize={CARD_TEXT.brandSize}
        letterSpacing={CARD_TEXT.brandSpacing}
        fontWeight="600"
        fill={c.secondary}
        textAnchor="middle"
      >
        FEMMIE
      </SvgText>
      <SvgText
        x={RECAP_W / 2}
        y={RECAP_CARD.yearY}
        fontSize={RECAP_CARD.yearSize}
        fontWeight="700"
        fontFamily="System"
        fill={c.text}
        textAnchor="middle"
      >
        {String(year)}
      </SvgText>
      <Rect x={bandX} y={bandY} width={bandW} height={bandH} rx={bandRadius} fill={c.secondary} fillOpacity={0.18} />
      {rects.map((r, i) =>
        r.season ? (
          <Rect
            key={i}
            x={r.x}
            y={bandY}
            width={r.width}
            height={bandH}
            fill={seasonColors(r.season, scheme).ring}
            clipPath={`url(#${clip})`}
          />
        ) : null,
      )}
      <SvgText
        x={RECAP_W / 2}
        y={RECAP_CARD.lineY}
        fontSize={RECAP_CARD.lineSize}
        fontFamily="System"
        fill={c.secondary}
        textAnchor="middle"
      >
        {RECAP_COPY.cardLine}
      </SvgText>
      <SvgText
        x={RECAP_W / 2}
        y={CARD_TEXT.endorsementY}
        fontSize={CARD_TEXT.endorsementSize}
        fill={c.secondary}
        textAnchor="middle"
      >
        {ENDORSEMENT}
      </SvgText>
    </Svg>
  );
});
