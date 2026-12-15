import React, { useRef, useState } from 'react';
import { PixelRatio, Platform, StyleSheet, Text, View, useColorScheme } from 'react-native';
import type Svg from 'react-native-svg';
import { SEASON_SHEET_COPY, type SeasonId } from '../../lib/season';
import { CARD_H, CARD_W, canShareCard } from '../../lib/seasonCard';
import { captureSvgPng, shareSeasonImage } from '../../services/seasonShare';
import { colors } from '../../theme/colors';
import type { SeasonScheme } from '../../theme/seasons';
import { fontSize, radius, spacing } from '../../theme/tokens';
import { Button, LinkButton } from '../common/Button';
import { Card } from '../common/Card';
import { Sheet } from '../common/Sheet';
import { SettingsRow } from '../common/SettingsRow';
import { ErrorLine } from '../Backup/ui';
import { SeasonCard, seasonCardLabel } from './SeasonCard';

const PREVIEW_WIDTH = 150;

interface Props {
  visible: boolean;
  onClose: () => void;
  season: SeasonId;
}

/**
 * "Share your season": a `Sheet` over Today. She sees the exact card that would leave the phone,
 * switches the season name and the mood line off, and "Share..." draws it at full size on the phone
 * and opens the OS share sheet. The choices are not remembered (specs/season-card.md). The full-size
 * card is mounted off screen only while the sheet is open, so cancelling renders and writes nothing.
 */
export function SeasonSheet({ visible, onClose, season }: Props) {
  const system: SeasonScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [showName, setShowName] = useState(true);
  const [showMood, setShowMood] = useState(true);
  const [darkChoice, setDarkChoice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const capture = useRef<Svg>(null);

  // Android stays light until it has a dark mode (D-046): the switch is for iOS.
  const darkAvailable = Platform.OS === 'ios';
  const scheme: SeasonScheme = darkAvailable && (darkChoice ?? system === 'dark') ? 'dark' : 'light';
  const canShare = canShareCard({ showName, showMood });

  const close = () => {
    if (busy) return;
    setShowName(true);
    setShowMood(true);
    setDarkChoice(null);
    setError(null);
    onClose();
  };

  const share = async () => {
    if (busy || !canShare) return;
    setBusy(true);
    setError(null);
    try {
      await shareSeasonImage(await captureSvgPng(capture.current));
    } catch {
      setError(SEASON_SHEET_COPY.error);
    } finally {
      setBusy(false);
    }
  };

  const cardProps = { season, scheme, showName, showMood };
  // One point is `ratio` pixels, so a card of 1080 / ratio points is a 1080 px wide image.
  const captureWidth = CARD_W / PixelRatio.get();

  return (
    <>
      <Sheet visible={visible} onClose={close} title={SEASON_SHEET_COPY.title} locked={busy}>
        <View
          style={styles.preview}
          accessible
          accessibilityRole="image"
          accessibilityLabel={seasonCardLabel(season, showName, showMood)}
        >
          <SeasonCard {...cardProps} width={PREVIEW_WIDTH} idPrefix="p" />
        </View>
        <Card variant="grouped">
          <SettingsRow
            icon="text"
            tile="tileIndigo"
            label={SEASON_SHEET_COPY.showName}
            hint={SEASON_SHEET_COPY.nameHint}
            value={showName}
            onValueChange={setShowName}
          />
          <SettingsRow
            icon="quote"
            tile="tileBlue"
            label={SEASON_SHEET_COPY.showMood}
            value={showMood}
            onValueChange={setShowMood}
          />
          {darkAvailable ? (
            <SettingsRow
              icon="sleep"
              tile="tileGrey"
              label={SEASON_SHEET_COPY.darkCard}
              value={scheme === 'dark'}
              onValueChange={setDarkChoice}
            />
          ) : null}
        </Card>
        {!canShare ? <Text style={styles.hint}>{SEASON_SHEET_COPY.chooseOne}</Text> : null}
        <ErrorLine>{error}</ErrorLine>
        <View style={styles.actions}>
          <Button label={SEASON_SHEET_COPY.share} onPress={() => void share()} disabled={!canShare} busy={busy} />
          <LinkButton label={SEASON_SHEET_COPY.cancel} onPress={close} disabled={busy} />
        </View>
        <Text style={styles.hint}>{SEASON_SHEET_COPY.note}</Text>
        <Text style={styles.hint}>{SEASON_SHEET_COPY.outside}</Text>
      </Sheet>
      {visible ? (
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.offscreen, { width: captureWidth, height: (captureWidth * CARD_H) / CARD_W }]}
        >
          <SeasonCard ref={capture} {...cardProps} width={captureWidth} idPrefix="c" />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  preview: { alignSelf: 'center', borderRadius: radius.panel, overflow: 'hidden' },
  hint: { fontSize: fontSize.small, color: colors.textSecondary, textAlign: 'center' },
  actions: { gap: spacing.md },
  offscreen: { position: 'absolute', left: -5000, top: 0 },
});
