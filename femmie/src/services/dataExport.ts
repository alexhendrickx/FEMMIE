import { File, Paths } from 'expo-file-system';
import { CATEGORIES } from '../data/categories';
import { buildExportCsv, buildExportJson, exportFileName, type ExportKind } from '../lib/exportData';
import { useLogStore } from '../store/logStore';
import { isLockOn } from '../store/appLockStore';
import { authenticate, withAuthSuspended } from './appLockAuth';
import { deleteExportLeftoversQuietly } from './exportCleanup';
import { shareCacheFile } from './shareCacheFile';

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
 * share sheet and deletes the file when the sheet closes, whatever the outcome (iOS; see `shareCacheFile`).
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

  // Suspended for the whole write-and-share, so the share sheet never opens over the lock screen.
  await withAuthSuspended(() =>
    shareCacheFile(new File(Paths.cache, exportFileName(kind, now)), content, {
      ...TYPES[kind],
      dialogTitle: 'Export your data',
    }),
  );
  return 'shared';
}
