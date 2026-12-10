import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fromBase64 } from '../lib/bytes';
import { pngMetadataFindings } from '../lib/pngMetadata';
import { CARD_FILE_NAME } from '../lib/seasonCard';
import { withAuthSuspended } from './appLockAuth';
import { deleteExportLeftoversQuietly } from './exportCleanup';

/**
 * The season card leaves the phone as a PNG the user chooses where to send (specs/season-card.md).
 * The image is drawn on the phone, written to the cache directory under a fixed name with no date,
 * shared, and deleted when the sheet closes. Never uploads, never logs: a failure surfaces as one
 * fixed line in the sheet. A PNG that carries personal metadata is refused, not shared.
 */
export type SeasonShareOutcome = 'shared';

/**
 * @param base64 the PNG from `Svg.toDataURL` (no `data:` prefix).
 * @throws when the image is empty or carries metadata, or the file cannot be written or shared.
 */
export async function shareSeasonImage(base64: string): Promise<SeasonShareOutcome> {
  const bytes = fromBase64(base64);
  if (bytes.length === 0 || pngMetadataFindings(bytes).length > 0) throw new Error('season image refused');

  deleteExportLeftoversQuietly();
  const file = new File(Paths.cache, CARD_FILE_NAME);
  try {
    file.create({ overwrite: true });
    file.write(bytes);
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await withAuthSuspended(() =>
      Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your season' }),
    );
    return 'shared';
  } finally {
    // Android: shareAsync can resolve before the receiving app has read the file, so it stays until
    // the next cleanup (cold start, next share, data wipe). iOS copies the file while the sheet is up.
    if (Platform.OS !== 'android') {
      try {
        if (file.exists) file.delete();
      } catch {
        // The next cleanup deletes it.
      }
    }
  }
}

/** The part of `react-native-svg`'s `Svg` that makes a PNG on the phone. */
export interface PngSource {
  toDataURL: (callback: (base64: string) => void) => void;
}

const CAPTURE_TIMEOUT_MS = 10000;

/** The PNG of a mounted SVG as base64, drawn by the native layer on this phone. Rejects after 10 s. */
export function captureSvgPng(source: PngSource | null): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!source) {
      reject(new Error('card not ready'));
      return;
    }
    const timer = setTimeout(() => reject(new Error('card timed out')), CAPTURE_TIMEOUT_MS);
    try {
      source.toDataURL((base64) => {
        clearTimeout(timer);
        resolve(base64);
      });
    } catch (e) {
      clearTimeout(timer);
      reject(e);
    }
  });
}
