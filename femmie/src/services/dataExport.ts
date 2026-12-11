import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { CATEGORIES } from '../data/categories';
import { buildExportCsv, buildExportJson, exportFileName, type ExportKind } from '../lib/exportData';
import { useLogStore } from '../store/logStore';
import { isLockOn } from '../store/appLockStore';
import { authenticate, withAuthSuspended } from './appLockAuth';
import { deleteExportLeftoversQuietly } from './exportCleanup';

/**
 * Decrypted data goes out as a file the user chooses where to send. The only impure export file.
 * Never uploads, never logs contents: errors surface as one fixed string in the sheet.
 */
export type ExportOutcome = 'shared' | 'cancelled';

const TYPES: Record<ExportKind, { mimeType: string; UTI: string }> = {
  json: { mimeType: 'application/json', UTI: 'public.json' },
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
};

/**
 * Builds the file in the cache directory (not Documents, so iCloud never backs it up), opens the
 * share sheet and deletes the file when the sheet closes, whatever the outcome (iOS; see below).
 * With the app lock on, the OS prompt comes first; a cancelled prompt builds nothing.
 * @throws when the file cannot be written or shared (the caller shows the fixed error line).
 */
export async function exportData(kind: ExportKind): Promise<ExportOutcome> {
  if (isLockOn() && (await authenticate('Export your data')) !== 'success') {
    return 'cancelled';
  }
  deleteExportLeftoversQuietly();

  const { logs, cycleLengthPref } = useLogStore.getState();
  const now = new Date();
  const content =
    kind === 'json' ? buildExportJson({ logs, cycleLengthPref }, now) : buildExportCsv(logs, CATEGORIES);

  const file = new File(Paths.cache, exportFileName(kind, now));
  try {
    file.create({ overwrite: true });
    file.write(content);
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await withAuthSuspended(() =>
      Sharing.shareAsync(file.uri, { ...TYPES[kind], dialogTitle: 'Export your data' }),
    );
    return 'shared';
  } finally {
    // Android: shareAsync can resolve before the receiving app has read the file, so deleting
    // now could hand it an empty or missing file. The file stays until the next cleanup (cold
    // start, next export, data wipe). iOS copies the file while the sheet is up, so it goes now.
    if (Platform.OS !== 'android') {
      try {
        if (file.exists) file.delete();
      } catch {
        // The next cleanup deletes it.
      }
    }
  }
}
