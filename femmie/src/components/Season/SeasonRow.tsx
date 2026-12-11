import React from 'react';
import { SEASON_SHEET_COPY, seasonRowLabel, type SeasonId } from '../../lib/season';
import { seasonTile } from '../../theme/seasons';
import { Card } from '../common/Card';
import { SettingsRow } from '../common/SettingsRow';

interface Props {
  season: SeasonId;
  /** A season she has not seen on the card yet. */
  dot: boolean;
  onPress: () => void;
  /** Layout only (margins). */
  style?: React.ComponentProps<typeof Card>['style'];
}

/** The Today row "Your season: Winter": a grouped card with one `SettingsRow` in the season's colour. */
export function SeasonRow({ season, dot, onPress, style }: Props) {
  return (
    <Card variant="grouped" style={style}>
      <SettingsRow
        icon="leaf"
        tile="tileGrey"
        tileFill={seasonTile(season)}
        label={seasonRowLabel(season)}
        hint={SEASON_SHEET_COPY.rowHint}
        onPress={onPress}
        dot={dot}
      />
    </Card>
  );
}
