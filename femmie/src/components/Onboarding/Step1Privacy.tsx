import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing, fontSize } from '../../theme/tokens';
import { Button, LinkButton } from '../common/Button';
import { Icon } from '../common/Icon';
import type { IconName } from '../../types/icons';

interface Props {
  onNext: () => void;
  /** D-007: a reinstall or a new phone brings its logs back instead of answering questions. */
  onRestore: () => void;
}

const PROMISES: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: 'Encrypted on your device. Only you can read it.' },
  { icon: 'block', text: 'No ads and no trackers. We never sell your data.' },
  { icon: 'trash', text: 'You can delete your data, on your phone and in your backup.' },
];

export function Step1Privacy({ onNext, onRestore }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <Text style={styles.eyebrow}>Welcome to</Text>
        <Text style={styles.title}>Femmie</Text>
        <Text style={styles.subtitle}>Private by design.</Text>
      </View>

      <View style={styles.promises}>
        {PROMISES.map(({ icon, text }) => (
          <View key={icon} style={styles.row}>
            <View style={styles.icon}>
              <Icon name={icon} size={24} color={colors.link} />
            </View>
            <Text style={styles.rowText}>{text}</Text>
          </View>
        ))}
      </View>

      <View>
        <Button label="Sounds good →" onPress={onNext} accessibilityLabel="Continue" shadow />
        <LinkButton label="Restore from backup" onPress={onRestore} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.xxxl,
    justifyContent: 'space-between',
  },
  top: {
    marginTop: spacing.xxl,
  },
  eyebrow: {
    fontSize: fontSize.small,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fontSize.row,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  promises: {
    gap: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  icon: {
    marginTop: 1,
  },
  rowText: {
    flex: 1,
    fontSize: fontSize.body,
    color: colors.text,
    lineHeight: 22,
  },
});
