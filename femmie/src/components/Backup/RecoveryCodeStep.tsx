import React, { useState } from 'react';
import { Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { confirmRecoveryCode } from '../../services/backupAccount';
import { RECOVERY_CODE_COPY } from '../../lib/backupStatus';
import { colors } from '../../theme/colors';
import { radius, spacing, fontSize } from '../../theme/tokens';
import { Lead, Screen, Title, monoFont } from './ui';
import { Button } from '../common/Button';

interface Props {
  code: string;
  onDone: () => void;
}

/** S4. The code lives in this component's props only; nothing here stores or logs it. */
export function RecoveryCodeStep({ code, onDone }: Props) {
  const [saved, setSaved] = useState(false);
  const groups = code.split('-');

  const share = async () => {
    try {
      await Share.share({ message: code });
    } catch {
      // The user closed the sheet or sharing is unavailable; the code is still on screen.
    }
  };

  const done = () => {
    confirmRecoveryCode();
    onDone();
  };

  return (
    <Screen>
      <Title>{RECOVERY_CODE_COPY.title}</Title>
      <Lead>{RECOVERY_CODE_COPY.body}</Lead>
      <View style={styles.codeBox} accessible accessibilityLabel={`Recovery code ${groups.join(' ')}`}>
        {groups.map((group, i) => (
          <Text key={`${i}-${group}`} style={styles.group} selectable>
            {group}
          </Text>
        ))}
      </View>
      <Button label={RECOVERY_CODE_COPY.share} onPress={() => void share()} variant="secondary" />
      <Text style={styles.hint}>{RECOVERY_CODE_COPY.hint}</Text>
      <TouchableOpacity
        style={styles.checkRow}
        onPress={() => setSaved((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityLabel={RECOVERY_CODE_COPY.checkbox}
        accessibilityState={{ checked: saved }}
      >
        <View style={[styles.box, saved && styles.boxOn]}>
          {saved ? <Text style={styles.tick}>{'✓'}</Text> : null}
        </View>
        <Text style={styles.checkLabel}>{RECOVERY_CODE_COPY.checkbox}</Text>
      </TouchableOpacity>
      <Button label={RECOVERY_CODE_COPY.done} onPress={done} disabled={!saved} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  group: {
    width: '33.33%',
    textAlign: 'center',
    fontFamily: monoFont,
    fontSize: fontSize.title,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.text,
  },
  hint: { fontSize: fontSize.small, lineHeight: 18, color: colors.textSecondary },
  checkRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.periodConfirmed, borderColor: colors.periodConfirmed },
  tick: { fontSize: fontSize.small, fontWeight: '700', color: colors.textLight },
  checkLabel: { fontSize: fontSize.body, color: colors.text },
});
