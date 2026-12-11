import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { CATEGORIES } from '../data/categories';
import { fromBase64 } from '../lib/bytes';
import { buildReportModel, localDate, reportFileName, reportRange, type RangeKind } from '../lib/doctorReport';
import { renderReportHtml } from '../lib/doctorReportHtml';
import { useLogStore } from '../store/logStore';
import { isLockOn } from '../store/appLockStore';
import { lightColors } from '../theme/colors';
import { authenticate } from './appLockAuth';
import { deleteExportLeftoversQuietly } from './exportCleanup';
import { shareCacheFile } from './shareCacheFile';

/**
 * The doctor report leaves the phone as a PDF the user chooses where to send (specs/doctor-report.md).
 * It is built in memory from the decrypted store, printed on the phone by the OS, written to the cache
 * directory only and deleted when the share sheet closes (see `shareCacheFile`). Never uploads, never
 * logs: a failure surfaces as one fixed line in the sheet.
 */
export type ReportOutcome = 'shared' | 'cancelled';

/** A4 in points at 72 per inch. iOS ignores CSS `@page` margins, so it gets them here; Android reads `@page`. */
const PAGE = { width: 595, height: 842, margins: { left: 40, top: 40, right: 40, bottom: 40 } } as const;

/**
 * With the app lock on, the OS prompt comes first; a cancelled prompt prints nothing.
 * @throws when the PDF cannot be printed, written or shared (the caller shows the fixed error line).
 */
export async function createDoctorReport(kind: RangeKind): Promise<ReportOutcome> {
  if (isLockOn() && (await authenticate('Create your doctor report')) !== 'success') {
    return 'cancelled';
  }
  deleteExportLeftoversQuietly();

  const now = new Date();
  const today = localDate(now);
  const { logs, cycleLengthPref } = useLogStore.getState();
  const model = buildReportModel(logs, CATEGORIES, reportRange(kind, today), today, cycleLengthPref);
  const html = renderReportHtml(model, lightColors);

  // expo-print writes under its own random name; we take the bytes and delete that file straight away.
  const printed = await Print.printToFileAsync({ html, ...PAGE, base64: true });
  try {
    if (!printed.base64) throw new Error('print returned no data');
    await shareCacheFile(new File(Paths.cache, reportFileName(now)), fromBase64(printed.base64), {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'Your doctor report',
    });
  } finally {
    try {
      new File(printed.uri).delete();
    } catch {
      // The next cleanup finds nothing to delete in the report namespace; the OS clears its own temp area.
    }
  }
  return 'shared';
}
