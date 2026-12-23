import { Directory, File, Paths } from 'expo-file-system';
import { REPORT_FILE_PREFIX } from '../lib/doctorReport';
import { RECAP_FILE_NAME } from '../lib/recapCard';
import { CARD_FILE_NAME } from '../lib/seasonCard';

/** Every export file starts with this, so cleanup never touches anything else in the cache. */
export const EXPORT_FILE_PREFIX = 'femmie-export-';

/** What cleanup may delete: an export file, a doctor report, or the season card or recap image (fixed names, see `lib/seasonCard` and `lib/recapCard`). */
const isLeftover = (name: string) =>
  name.startsWith(EXPORT_FILE_PREFIX) ||
  name.startsWith(REPORT_FILE_PREFIX) ||
  name === CARD_FILE_NAME ||
  name === RECAP_FILE_NAME;

/**
 * Deletes readable export files, doctor reports and the season card image left in the cache (the app was killed while the share sheet was
 * open, or Android kept the file for the receiving app). Runs at cold start, before each export
 * and in the data wipe. Tries every file, then throws if the cache could not be listed or a file
 * could not be deleted: the wipe reports that, the other callers ignore it.
 */
export function deleteExportLeftovers(): void {
  let failed = false;
  for (const item of Paths.cache.list()) {
    if (!(item instanceof File) || !isLeftover(item.name)) continue;
    try {
      item.delete();
    } catch {
      failed = true;
    }
  }
  // expo-print's own plaintext PDFs live in `<cache>/Print/`; the directory holds nothing else of ours.
  try {
    const printDir = new Directory(Paths.cache, 'Print');
    if (printDir.exists) printDir.delete();
  } catch {
    failed = true;
  }
  if (failed) throw new Error('export leftovers could not be deleted');
}

/** Best-effort variant for cold start and the next export: a failure must not block either. */
export function deleteExportLeftoversQuietly(): void {
  try {
    deleteExportLeftovers();
  } catch {
    // The wipe and the next launch try again.
  }
}
