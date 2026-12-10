import { Platform } from 'react-native';
import type { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { withAuthSuspended } from './appLockAuth';

/**
 * The one way a file leaves the phone: written to the cache directory (never Documents, so iCloud
 * never backs it up), handed to the share sheet, and deleted again on every exit path: a failed
 * write, sharing unavailable, or a share sheet that rejects. Never uploads, never logs contents.
 * @throws when the file cannot be written or shared (the caller shows its fixed error line).
 */
export async function shareCacheFile(
  file: File,
  bytes: string | Uint8Array,
  opts: { mimeType: string; UTI?: string; dialogTitle: string },
): Promise<void> {
  try {
    file.create({ overwrite: true });
    file.write(bytes);
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await withAuthSuspended(() => Sharing.shareAsync(file.uri, opts));
  } catch (e) {
    deleteQuietly(file);
    throw e;
  }
  // Android: shareAsync can resolve before the receiving app has read the file, so it stays until
  // the next cleanup (cold start, next share, data wipe). iOS copies the file while the sheet is up.
  if (Platform.OS !== 'android') deleteQuietly(file);
}

function deleteQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // The next cleanup deletes it.
  }
}
