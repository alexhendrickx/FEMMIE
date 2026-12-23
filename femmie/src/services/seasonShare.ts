import { File, Paths } from 'expo-file-system';
import { fromBase64 } from '../lib/bytes';
import { pngMetadataFindings } from '../lib/pngMetadata';
import { RECAP_FILE_NAME } from '../lib/recapCard';
import { CARD_FILE_NAME } from '../lib/seasonCard';
import { deleteExportLeftoversQuietly } from './exportCleanup';
import { shareCacheFile } from './shareCacheFile';

/**
 * The season card and the yearly recap leave the phone as a PNG the user chooses where to send (specs/season-card.md).
 * The image is drawn on the phone, written to the cache directory under a fixed name with no date,
 * shared, and deleted when the sheet closes. Never uploads, never logs: a failure surfaces as one
 * fixed line in the sheet. A PNG that carries personal metadata is refused, not shared.
 */
export type SeasonShareOutcome = 'shared';

/**
 * @param base64 the PNG from `Svg.toDataURL` (no `data:` prefix).
 * @throws when the image is empty or carries metadata, or the file cannot be written or shared.
 */
export function shareSeasonImage(base64: string): Promise<SeasonShareOutcome> {
  return shareCardPng(base64, CARD_FILE_NAME, 'Share your season');
}

/** The yearly recap card takes the same path: a fixed name with no year in it, the same metadata gate. */
export function shareRecapImage(base64: string): Promise<SeasonShareOutcome> {
  return shareCardPng(base64, RECAP_FILE_NAME, 'Share your year');
}

async function shareCardPng(base64: string, fileName: string, dialogTitle: string): Promise<SeasonShareOutcome> {
  const bytes = fromBase64(base64);
  if (bytes.length === 0 || pngMetadataFindings(bytes).length > 0) throw new Error('card image refused');

  deleteExportLeftoversQuietly();
  await shareCacheFile(new File(Paths.cache, fileName), bytes, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle,
  });
  return 'shared';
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
