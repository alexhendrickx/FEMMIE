import React, { useMemo, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, Text, View, useColorScheme } from 'react-native';
import type Svg from 'react-native-svg';
import { extractPeriodStarts } from '../../lib/cycle';
import { RECAP_COPY, canShareBand, recapCardLabel, recapSummary, seasonsOfYear } from '../../lib/recap';
import { RECAP_H, RECAP_W } from '../../lib/recapCard';
import { SEASON_COPY, SEASON_IDS } from '../../lib/season';
import { captureSvgPng, shareRecapImage } from '../../services/seasonShare';
import { useLogStore } from '../../store/logStore';
import { colors } from '../../theme/colors';
import { seasonColors, type SeasonScheme } from '../../theme/seasons';
import { fontSize, radius, spacing } from '../../theme/tokens';
import { ErrorLine } from '../Backup/ui';
import { Button, LinkButton } from '../common/Button';
import { Card } from '../common/Card';
import { DoctorReportSheet } from '../You/DoctorReportSheet';
import { RecapCard } from './RecapCard';

const PREVIEW_WIDTH = 200;

interface Props {
  year: number;
}

/**
 * "Your year in seasons": the recap screen pushed on the You stack. The numbers below the card are
 * for her alone and stay on this screen; the card she can share has the year, the season band and
 * one line, no counts (D-048). She sees the exact image before it leaves the phone. The only link out
 * is the doctor report at the end. Derived from the log store: nothing of its own is stored or logged.
 */
export function RecapScreen({ year }: Props) {
  const logs = useLogStore((s) => s.logs);
  const cycleLengthPref = useLogStore((s) => s.cycleLengthPref);
  const scheme: SeasonScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const capture = useRef<Svg>(null);
  // State updates are async, so a fast double tap would pass `busy`; the ref closes that gap.
  const inFlight = useRef(false);

  const days = useMemo(
    () => seasonsOfYear(extractPeriodStarts(Object.values(logs)), year, cycleLengthPref),
    [logs, year, cycleLengthPref],
  );
  const summary = useMemo(() => recapSummary(logs, year, cycleLengthPref), [logs, year, cycleLengthPref]);

  const share = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await shareRecapImage(await captureSvgPng(capture.current));
    } catch {
      setError(RECAP_COPY.error);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  // One point is `ratio` pixels, so a card of 1080 / ratio points is a 1080 px wide image.
  const captureWidth = RECAP_W / PixelRatio.get();
  const shareable = canShareBand(days, year);
  const seasonRows = SEASON_IDS.filter((s) => summary.seasonDays[s] > 0);

  return (
    <View style={styles.screen}>
      <View style={styles.preview} accessible accessibilityRole="image" accessibilityLabel={recapCardLabel(year)}>
        <RecapCard year={year} days={days} scheme={scheme} width={PREVIEW_WIDTH} idPrefix="p" />
      </View>
      <ErrorLine>{error}</ErrorLine>
      {shareable ? (
        <>
          <Button label={RECAP_COPY.share} onPress={() => void share()} busy={busy} />
          <Text style={styles.hint}>{RECAP_COPY.shareNote}</Text>
          <Text style={styles.hint}>{RECAP_COPY.outside}</Text>
        </>
      ) : null}

      <Card style={styles.numbers}>
        <Text style={styles.heading}>{RECAP_COPY.private}</Text>
        <Line label="Days logged" value={String(summary.loggedDays)} />
        <Line label="Periods" value={String(summary.cycles)} />
        {seasonRows.map((s) => (
          <Line
            key={s}
            label={SEASON_COPY[s].name}
            value={`${summary.seasonDays[s]} ${summary.seasonDays[s] === 1 ? 'day' : 'days'}`}
            dot={seasonColors(s, scheme).ring}
          />
        ))}
      </Card>

      <LinkButton label={RECAP_COPY.report} onPress={() => setReportOpen(true)} />
      <DoctorReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} />

      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[styles.offscreen, { width: captureWidth, height: (captureWidth * RECAP_H) / RECAP_W }]}
      >
        <RecapCard ref={capture} year={year} days={days} scheme={scheme} width={captureWidth} idPrefix="c" />
      </View>
    </View>
  );
}

function Line({ label, value, dot }: { label: string; value: string; dot?: string }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${value}`}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={styles.lineValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  preview: { alignSelf: 'center', borderRadius: radius.panel, overflow: 'hidden' },
  hint: { fontSize: fontSize.small, color: colors.textSecondary, textAlign: 'center' },
  numbers: { gap: spacing.sm },
  heading: { fontSize: fontSize.small, color: colors.textSecondary },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: radius.sm },
  lineLabel: { flex: 1, fontSize: fontSize.body, color: colors.text },
  lineValue: { fontSize: fontSize.body, color: colors.textSecondary },
  offscreen: { position: 'absolute', left: -5000, top: 0 },
});
