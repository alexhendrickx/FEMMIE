import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, radius, spacing } from '../../theme/tokens';

interface Props {
  visible: boolean;
  /** Swipe down and the Android back button. */
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

/**
 * The one modal sheet: the iOS page sheet with a handle, top corners of `radius.sheet`, a title and
 * a scrolling body. Export and the delete confirmation use it. The screen puts its buttons in the body.
 */
export function Sheet({ visible, onClose, title, children }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <ScrollView contentContainerStyle={styles.body}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.sheetHandle,
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  body: { gap: spacing.lg, paddingBottom: spacing.xxl },
});
