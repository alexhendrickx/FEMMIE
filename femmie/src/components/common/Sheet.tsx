import React from 'react';
import { useSheetRegistration } from './NativeStack';

interface Props {
  visible: boolean;
  /** Swipe down (and the Android back button). */
  onClose: () => void;
  title: string;
  /** Busy: the swipe down does nothing, so the caller's own busy rule holds. */
  locked?: boolean;
  children: React.ReactNode;
}

/**
 * The one sheet: a native iOS form sheet sized to its content, with the system grabber, a title and
 * the body (D-045). It is an item of the nearest `NativeStack`, so it presents over the real screen.
 * Export and the delete confirmation use it. The screen puts its buttons in the body. Renders nothing itself.
 */
export function Sheet({ visible, onClose, title, locked = false, children }: Props) {
  useSheetRegistration(visible, { title, locked, onClose, children });
  return null;
}
