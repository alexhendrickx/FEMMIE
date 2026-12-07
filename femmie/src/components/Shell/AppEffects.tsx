import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { scheduleBedtimeReminder } from '../../utils/notifications';
import { useLogStore } from '../../store/logStore';
import { startBackupWatch } from '../../services/backupAccount';
import { startAutoBackup } from '../../services/backupSync';
import { deleteExportLeftoversQuietly } from '../../services/exportCleanup';

interface AppEffectsProps {
  /** The user tapped the daily reminder notification. */
  onNotificationTap: () => void;
}

/**
 * The effects that belong to the app, not to a tab. Tab scenes stay mounted, so they live here,
 * mounted once by `AppShell` after onboarding: backup watchers, export-file cleanup and the
 * daily reminder. Renders nothing.
 */
export function AppEffects({ onNotificationTap }: AppEffectsProps) {
  const reminderEnabled = useLogStore((s) => s.reminderEnabled);

  // Backup runs on foreground and shortly after a log changes; it does nothing unless
  // the user turned it on in Settings.
  useEffect(() => {
    const stopWatch = startBackupWatch();
    const stopAuto = startAutoBackup();
    return () => {
      stopWatch();
      stopAuto();
    };
  }, []);

  // A killed app can leave a readable export file in the cache; remove it on every cold start.
  useEffect(() => {
    deleteExportLeftoversQuietly();
  }, []);

  // Keep the daily reminder scheduled.
  useEffect(() => {
    if (reminderEnabled) {
      void scheduleBedtimeReminder();
    }
  }, [reminderEnabled]);

  // Open the flow straight away when the user taps the notification (UX decision #11).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(onNotificationTap);
    return () => sub.remove();
  }, [onNotificationTap]);

  return null;
}
