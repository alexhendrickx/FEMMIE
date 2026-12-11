import React, { useState } from 'react';
import { Modal, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, MIN_TAP_TARGET, spacing } from '../../theme/tokens';
import { hasExportableData, type ExportKind } from '../../lib/exportData';
import { useLogStore } from '../../store/logStore';
import { exportData } from '../../services/dataExport';
import { PrimaryButton } from '../common/PrimaryButton';
import { Button, ErrorLine, LinkButton, Notice } from '../Backup/ui';

export const EXPORT_COPY = {
  title: 'Export your data',
  warning:
    'The file is not encrypted. Anyone who gets it can read your cycle data. Share it only with people and places you trust.',
  body: 'It is created on this phone and never sent to Femmie.',
  included: 'Included: your daily logs and your cycle length. Not included: your backup, your account and your keys.',
  empty: 'Nothing to export yet.',
  error: "Couldn't create the file. Try again.",
} as const;

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** The confirm sheet for "Export my data". A pageSheet like YouSheet; the OS share sheet does the rest. */
export function ExportSheet({ visible, onClose }: Props) {
  const hasData = useLogStore((s) => hasExportableData(s.logs));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: ExportKind) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await exportData(kind);
    } catch {
      setError(EXPORT_COPY.error);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text style={styles.headerTitle} accessibilityRole="header">
            {EXPORT_COPY.title}
          </Text>
          <TouchableOpacity
            onPress={close}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.headerSpacer}
          >
            <Text style={styles.headerAction}>×</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Notice>{EXPORT_COPY.warning}</Notice>
          <Text style={styles.body}>{EXPORT_COPY.body}</Text>
          <Text style={styles.body}>{EXPORT_COPY.included}</Text>
          {!hasData ? <Text style={styles.hint}>{EXPORT_COPY.empty}</Text> : null}
          <ErrorLine>{error}</ErrorLine>
          <View style={styles.actions}>
            <PrimaryButton label="Export as JSON" onPress={() => void run('json')} disabled={!hasData || busy} />
            <Button
              label="Export as CSV"
              variant="secondary"
              onPress={() => void run('csv')}
              disabled={!hasData}
              busy={busy}
            />
            <LinkButton label="Cancel" onPress={close} disabled={busy} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerSpacer: { width: MIN_TAP_TARGET, alignItems: 'flex-end' },
  headerAction: { fontSize: fontSize.button, fontWeight: '600', color: colors.periodConfirmed },
  headerTitle: { fontSize: fontSize.button, fontWeight: '700', color: colors.text },
  content: { padding: spacing.xl, gap: spacing.lg },
  body: { fontSize: fontSize.body, color: colors.textSecondary },
  hint: { fontSize: fontSize.small, color: colors.textSecondary },
  actions: { gap: spacing.md, marginTop: spacing.sm },
});
