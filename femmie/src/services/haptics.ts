import * as Haptics from 'expo-haptics';

/**
 * Haptic feedback for the daily log (D-039). Fire and forget: a device without a haptic engine
 * (a simulator, some Android phones) must never break a tap, so failures are swallowed.
 * The haptic is not an animation, so it still fires under Reduce Motion.
 */
export function hapticSelect(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

export function hapticSuccess(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
