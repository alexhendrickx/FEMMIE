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
 * in `AppShell` after onboarding: backup watchers, export-file cleanup and the daily reminder.
 * Renders nothing. With app lock on, the lock gate unmounts the shell on every shield (app
 * switcher, Control Centre), so these effects run again on each return; that is harmless.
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

  // A killed app can leave a readable export file in the cache; remove it whenever the shell mounts.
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
