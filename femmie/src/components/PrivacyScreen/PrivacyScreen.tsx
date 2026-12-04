import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WipeConfirmSheet } from './WipeConfirmSheet';
import { AccountDeletionError, deleteAccountAndData, deleteFromPhoneOnly } from '../../services/accountDeletion';
import { isEncryptionReady } from '../../services/encryption';
import { useBackupStore } from '../../store/backupStore';
import { useAuth } from '../../context/AuthContext';
import { BACKUP_DIALOGS } from '../../lib/backupStatus';
import {
  encryptionPillLabel,
  privacyCopy,
  privacyState,
  wipeSheetBody,
} from '../../lib/privacyCopy';
import { colors } from '../../theme/colors';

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

  const handleWipeConfirm = useCallback(async () => {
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
  }, [session, wipePhoneOnly]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* Header */}
      <Text style={styles.title}>Your privacy</Text>
      <Text style={styles.intro}>
        Femmie is built around one principle: your data belongs to you. Here's exactly what we
        store, where it lives, and how to remove it.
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
        <TouchableOpacity
          style={[styles.wipeBtn, wiping && styles.wipeBtnDisabled]}
          onPress={() => setWipeSheetOpen(true)}
          disabled={wiping}
          accessibilityRole="button"
          accessibilityLabel="Delete all my data"
        >
          <Text style={styles.wipeBtnText}>{wiping ? 'Deleting…' : 'Delete all my data'}</Text>
        </TouchableOpacity>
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
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function InfoRow({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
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
    padding: 20,
    paddingBottom: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  intro: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 28,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    gap: 14,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  infoIcon: {
    fontSize: 20,
    marginTop: 1,
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  infoDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pillGreen: {
    backgroundColor: '#4CAF8020',
  },
  pillGrey: {
    backgroundColor: colors.border,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  // Legal
  legalText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  bold: {
    fontWeight: '700',
    color: colors.text,
  },
  // Wipe
  wipeText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  wipeBtn: {
    borderWidth: 1.5,
    borderColor: colors.danger,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  wipeBtnDisabled: {
    opacity: 0.5,
  },
  wipeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
});
