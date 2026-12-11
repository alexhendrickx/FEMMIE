import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { ENDORSEMENT, SEASON_COPY, type SeasonId } from '../../lib/season';
import { CARD_H, CARD_RING, CARD_TEXT, CARD_W, GRAIN, cardLayout } from '../../lib/seasonCard';
import { seasonColors, type SeasonScheme } from '../../theme/seasons';

interface Props {
  season: SeasonId;
  scheme: SeasonScheme;
  showName: boolean;
  showMood: boolean;
  /** Width in points; the height keeps 9:16. The preview and the capture draw the same card. */
  width: number;
  /** Keeps gradient ids apart when two cards are on screen. */
  idPrefix: string;
}

/**
 * The season card: one SVG of 1080 x 1920 units (9:16), scaled to `width`. It carries a season name, a
 * mood line, a ring and the endorsement line, and no number and no date. Plain hex from `theme/seasons`
 * because it is turned into an image. The ref reaches `toDataURL` for the share (`services/seasonShare`).
 */
export const SeasonCard = React.forwardRef<Svg, Props>(function SeasonCard(
  { season, scheme, showName, showMood, width, idPrefix },
  ref,
) {
  const c = seasonColors(season, scheme);
  const copy = SEASON_COPY[season];
  const layout = cardLayout(copy.name, { showName, showMood });
  const bg = `${idPrefix}bg`;
  const ring = `${idPrefix}ring`;
  const glow = `${idPrefix}glow`;

  return (
    <Svg ref={ref} width={width} height={(width * CARD_H) / CARD_W} viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
      <Defs>
        <LinearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.a} />
          <Stop offset="1" stopColor={c.b} />
        </LinearGradient>
        <LinearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.ring} />
          <Stop offset="1" stopColor={c.ring2} />
        </LinearGradient>
        <RadialGradient id={glow} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={c.ring2} stopOpacity={0.55} />
          <Stop offset="1" stopColor={c.ring2} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={CARD_W} height={CARD_H} fill={`url(#${bg})`} />
      <Circle cx={CARD_RING.cx} cy={CARD_RING.cy} r={CARD_RING.glowR} fill={`url(#${glow})`} />
      <Path
        d={CARD_RING.path}
        stroke={`url(#${ring})`}
        strokeWidth={CARD_RING.stroke}
        strokeLinecap="round"
        fill="none"
      />
      {GRAIN.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={c.text} fillOpacity={d.o} />
      ))}
      <SvgText
        x={CARD_W / 2}
        y={CARD_TEXT.brandY}
        fontSize={CARD_TEXT.brandSize}
        letterSpacing={CARD_TEXT.brandSpacing}
        fontWeight="600"
        fill={c.secondary}
        textAnchor="middle"
      >
        FEMMIE
      </SvgText>
      {showName ? (
        <SvgText
          x={CARD_W / 2}
          y={layout.nameY}
          fontSize={layout.nameSize}
          fontWeight="700"
          fontFamily="System"
          fill={c.text}
          textAnchor="middle"
        >
          {copy.name}
        </SvgText>
      ) : null}
      {showMood ? (
        <SvgText
          x={CARD_W / 2}
          y={layout.moodY}
          fontSize={CARD_TEXT.moodSize}
          fontFamily="System"
          fill={c.secondary}
          textAnchor="middle"
        >
          {copy.mood}
        </SvgText>
      ) : null}
      <SvgText
        x={CARD_W / 2}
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

/** What a screen reader says for the card. */
export function seasonCardLabel(season: SeasonId, showName: boolean, showMood: boolean): string {
  const copy = SEASON_COPY[season];
  const parts = [showName ? copy.name : null, showMood ? copy.mood : null].filter(Boolean);
  return `Season card${parts.length ? `: ${parts.join('. ')}` : ''}`;
}
