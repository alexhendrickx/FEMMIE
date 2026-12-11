import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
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
    padding: 28,
    justifyContent: 'space-between',
  },
  top: {
    marginTop: 24,
  },
  eyebrow: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: 4,
  },
  title: {
    fontSize: 40,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 17,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  promises: {
    gap: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  icon: {
    marginTop: 1,
  },
  rowText: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    lineHeight: 22,
  },
});
