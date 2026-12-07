import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, radius } from '../../theme/tokens';
import { Button } from '../common/Button';
import { Sheet } from '../common/Sheet';

interface WipeConfirmSheetProps {
  visible: boolean;
  /** From `wipeSheetBody`: says what this wipe really erases. */
  body: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function WipeConfirmSheet({ visible, body, onConfirm, onCancel }: WipeConfirmSheetProps) {
  return (
    <Sheet visible={visible} onClose={onCancel} title="Delete everything?">
      <Text style={styles.body}>{body}</Text>
      {/* Solid red on purpose: the one destructive confirm. Button's `danger` is an outline. */}
      <TouchableOpacity style={styles.confirmBtn} onPress={onConfirm} accessibilityRole="button">
        <Text style={styles.confirmBtnText}>Delete everything</Text>
      </TouchableOpacity>
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: fontSize.body, color: colors.textSecondary, lineHeight: 21 },
  confirmBtn: {
    backgroundColor: colors.danger,
    borderRadius: radius.control,
    minHeight: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmBtnText: { color: colors.textLight, fontSize: fontSize.body, fontWeight: '700' },
});
