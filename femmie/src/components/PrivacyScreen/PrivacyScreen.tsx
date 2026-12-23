import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WipeConfirmSheet } from './WipeConfirmSheet';
import { AccountDeletionError, deleteAccountAndData, deleteFromPhoneOnly } from '../../services/accountDeletion';
import { isEncryptionReady } from '../../services/encryption';
import { useBackupStore } from '../../store/backupStore';
import { useAuth } from '../../context/AuthContext';
import { BACKUP_DIALOGS } from '../../lib/backupStatus';
import { encryptionPillLabel, privacyCopy, privacyState, wipeSheetBody } from '../../lib/privacyCopy';
import { colors, withAlpha } from '../../theme/colors';
import { spacing, fontSize, radius } from '../../theme/tokens';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { SectionLabel } from '../common/SectionLabel';
import { Icon } from '../common/Icon';
import type { IconName } from '../../types/icons';

export function PrivacyScreen() {
  const { session } = useAuth();
  const backupEnabled = useBackupStore((s) => s.enabled);
  const backupEmail = useBackupStore((s) => s.email);
  const keyReady = isEncryptionReady();
  const state = privacyState({
    enabled: backupEnabled,
    hasSession: session !== null,
    email: backupEmail,
  });
  const copy = privacyCopy(state);
  const backupKnown = state !== 'none';

  const [wipeSheetOpen, setWipeSheetOpen] = useState(false);
  const [wiping, setWiping] = useState(false);

  // A device step failed after the data was meant to go: say what is left and how to remove it.
  const alertPartialWipe = (accountGone: boolean) =>
    Alert.alert(
      accountGone ? BACKUP_DIALOGS.partialWipeAccountTitle : BACKUP_DIALOGS.partialWipeTitle,
      accountGone ? BACKUP_DIALOGS.partialWipeAccountBody : BACKUP_DIALOGS.partialWipeBody,
    );

  // D-008: the server can't be reached, but erasing this phone must always be possible.
  const wipePhoneOnly = useCallback(async () => {
    setWiping(true);
    try {
      await deleteFromPhoneOnly();
    } catch {
      alertPartialWipe(false);
    } finally {
      setWiping(false);
    }
  }, []);

  const handleWipeConfirm = useCallback(
    async function handleWipeConfirm(): Promise<void> {
      setWipeSheetOpen(false);
      setWiping(true);
      const signedIn = session !== null;
      try {
        const result = await deleteAccountAndData(signedIn);
        if (result === 'login_kept') {
          Alert.alert(BACKUP_DIALOGS.loginKeptTitle, BACKUP_DIALOGS.loginKeptBody);
        }
      } catch (e) {
        if (e instanceof AccountDeletionError) {
          Alert.alert(BACKUP_DIALOGS.deleteUnreachableTitle, BACKUP_DIALOGS.deleteUnreachableBody, [
            { text: BACKUP_DIALOGS.tryAgain, onPress: () => void handleWipeConfirm() },
            { text: BACKUP_DIALOGS.deletePhoneOnly, style: 'destructive', onPress: () => void wipePhoneOnly() },
            { text: BACKUP_DIALOGS.cancel, style: 'cancel' },
          ]);
        } else {
          alertPartialWipe(signedIn);
        }
      } finally {
        setWiping(false);
      }
    },
    [session, wipePhoneOnly],
  );

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
      {/* Header */}
      <Text style={styles.title}>Your privacy</Text>
      <Text style={styles.intro}>
        Femmie is built around one principle: your data belongs to you. Here&apos;s exactly what we store, where it
        lives, and how to remove it.
      </Text>

      {/* What we store */}
      <Section title="What Femmie stores">
        {copy.stores.map((row) => (
          <InfoRow key={row.label} icon={row.icon} label={row.label} desc={row.desc} />
        ))}
      </Section>

      {/* Where it lives */}
      <Section title="Where it lives">
        {copy.where.map((row) => (
          <InfoRow key={row.label} icon={row.icon} label={row.label} desc={row.desc} />
        ))}
        {/* Encryption status pill */}
        <View style={[styles.pill, keyReady ? styles.pillGreen : styles.pillGrey]}>
          <Icon name={keyReady ? 'lock' : 'warning'} size={14} color={colors.textSecondary} />
          <Text style={styles.pillText}>{encryptionPillLabel(keyReady)}</Text>
        </View>
      </Section>

      {/* What the server can see */}
      <Section title={copy.serverSees.title}>
        {copy.serverSees.lines.map((line) => (
          <Text key={line} style={styles.wipeText}>
            {line}
          </Text>
        ))}
      </Section>

      {/* Legal access */}
      <Section title="Legal access to your data">
        <Text style={styles.legalText}>{copy.legal}</Text>
      </Section>

      {/* Wipe */}
      <Section title="Delete your data">
        <Text style={styles.wipeText}>{copy.deleteText}</Text>
        <Button
          label={wiping ? 'Deleting…' : 'Delete all my data'}
          variant="danger"
          onPress={() => setWipeSheetOpen(true)}
          disabled={wiping}
          accessibilityLabel="Delete all my data"
        />
      </Section>

      <WipeConfirmSheet
        visible={wipeSheetOpen}
        body={wipeSheetBody({ signedIn: session !== null, backupKnown })}
        onConfirm={() => void handleWipeConfirm()}
        onCancel={() => setWipeSheetOpen(false)}
      />
    </ScrollView>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionLabel style={styles.sectionTitle}>{title}</SectionLabel>
      <Card>{children}</Card>
    </View>
  );
}

function InfoRow({ icon, label, desc }: { icon: IconName; label: string; desc: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Icon name={icon} size={22} color={colors.textSecondary} />
      </View>
      <View style={styles.infoText}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoDesc}>{desc}</Text>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: 60,
  },
  title: {
    fontSize: fontSize.heading,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  intro: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.xxxl,
  },
  section: {
    marginBottom: spacing.xxxl,
  },
  sectionTitle: {
    marginBottom: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  infoIcon: {
    marginTop: 1,
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    fontSize: fontSize.small,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  infoDesc: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.panel,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  pillGreen: {
    backgroundColor: withAlpha('success', 0.125),
  },
  pillGrey: {
    backgroundColor: colors.border,
  },
  pillText: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  // Legal
  legalText: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  bold: {
    fontWeight: '700',
    color: colors.text,
  },
  // Wipe
  wipeText: {
    fontSize: fontSize.small,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
