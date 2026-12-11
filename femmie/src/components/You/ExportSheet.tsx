import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import { hasExportableData, type ExportKind } from '../../lib/exportData';
import { useLogStore } from '../../store/logStore';
import { exportData } from '../../services/dataExport';
import { Button, LinkButton } from '../common/Button';
import { Sheet } from '../common/Sheet';
import { ErrorLine, Notice } from '../Backup/ui';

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

/** The confirm sheet for "Export my data". A `Sheet` over the You tab; the OS share sheet does the rest. */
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
    <Sheet visible={visible} onClose={close} title={EXPORT_COPY.title} locked={busy}>
      <Notice>{EXPORT_COPY.warning}</Notice>
      <Text style={styles.body}>{EXPORT_COPY.body}</Text>
      <Text style={styles.body}>{EXPORT_COPY.included}</Text>
      {!hasData ? <Text style={styles.hint}>{EXPORT_COPY.empty}</Text> : null}
      <ErrorLine>{error}</ErrorLine>
      <View style={styles.actions}>
        <Button label="Export as JSON" onPress={() => void run('json')} disabled={!hasData || busy} />
        <Button
          label="Export as CSV"
          variant="secondary"
          onPress={() => void run('csv')}
          disabled={!hasData}
          busy={busy}
        />
        <LinkButton label="Cancel" onPress={close} disabled={busy} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, color: colors.textSecondary },
  hint: { fontSize: fontSize.small, color: colors.textSecondary },
  actions: { gap: spacing.md, marginTop: spacing.sm },
});
