import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../../data/categories';
import {
  DEFAULT_RANGE,
  RANGE_OPTIONS,
  buildReportModel,
  localDate,
  reportPreview,
  reportRange,
  type RangeKind,
} from '../../lib/doctorReport';
import { hasExportableData } from '../../lib/exportData';
import { createDoctorReport } from '../../services/doctorReport';
import { useLogStore } from '../../store/logStore';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';
import { Button, LinkButton } from '../common/Button';
import { OptionCard } from '../common/OptionCard';
import { Sheet } from '../common/Sheet';
import { ErrorLine, Notice } from '../Backup/ui';

export const DOCTOR_REPORT_COPY = {
  title: 'Doctor report',
  body: 'A PDF of your periods, cycle lengths, and what you logged. It is created on this phone and never sent to Femmie.',
  warning:
    'The file is not encrypted. Anyone who gets it can read your cycle data. Share it only with people and places you trust.',
  included:
    'Included: period dates, cycle lengths, your expected range, and the flow and symptoms you logged in this range. Not included: your name, email, backup or keys.',
  create: 'Create PDF',
  creating: 'Creating...',
  error: "Couldn't create the PDF. Try again.",
} as const;

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** The confirm sheet for "Doctor report": a range, a preview line, then the OS share sheet. The range is not remembered. */
export function DoctorReportSheet({ visible, onClose }: Props) {
  const logs = useLogStore((s) => s.logs);
  const cycleLengthPref = useLogStore((s) => s.cycleLengthPref);
  const [kind, setKind] = useState<RangeKind>(DEFAULT_RANGE);
  const [busy, setBusy] = useState(false);
  // State updates are async, so a fast double tap would pass `busy`; the ref closes that gap.
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const hasData = hasExportableData(logs);
  const preview = useMemo(() => {
    if (!visible) return '';
    const today = localDate(new Date());
    return reportPreview(buildReportModel(logs, CATEGORIES, reportRange(kind, today), today, cycleLengthPref), hasData);
  }, [visible, logs, kind, cycleLengthPref, hasData]);

  const run = async () => {
    if (inFlight.current || busy || !hasData) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await createDoctorReport(kind);
    } catch {
      setError(DOCTOR_REPORT_COPY.error);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setKind(DEFAULT_RANGE);
    setError(null);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title={DOCTOR_REPORT_COPY.title} locked={busy}>
      <Text style={styles.body}>{DOCTOR_REPORT_COPY.body}</Text>
      <View style={styles.chips}>
        {RANGE_OPTIONS.map((o) => (
          <OptionCard
            key={o.kind}
            variant="chip"
            label={o.label}
            selected={o.kind === kind}
            onPress={() => !busy && setKind(o.kind)}
          />
        ))}
      </View>
      <Text style={styles.hint}>{preview}</Text>
      <Notice>{DOCTOR_REPORT_COPY.warning}</Notice>
      <Text style={styles.body}>{DOCTOR_REPORT_COPY.included}</Text>
      <ErrorLine>{error}</ErrorLine>
      <View style={styles.actions}>
        <Button
          label={busy ? DOCTOR_REPORT_COPY.creating : DOCTOR_REPORT_COPY.create}
          onPress={() => void run()}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.md, marginTop: spacing.sm },
});
