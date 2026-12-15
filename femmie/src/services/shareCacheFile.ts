import { AppState, Platform } from 'react-native';
import type { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { withAuthSuspended } from './appLockAuth';

/**
 * The one way a file leaves the phone: written to the cache directory (never Documents, so iCloud
 * never backs it up), handed to the share sheet, and deleted again on every exit path: a failed
 * write, sharing unavailable, a share sheet that rejects, and after a share (on Android shortly after). Never uploads, never logs contents.
 * @throws when the file cannot be written or shared (the caller shows its fixed error line).
 */
export async function shareCacheFile(
  file: File,
  bytes: string | Uint8Array,
  opts: { mimeType: string; UTI?: string; dialogTitle: string },
): Promise<void> {
  // A delete still pending for this path would remove the new file while the receiving app reads it.
  pendingDeletes.get(file.uri)?.();
  try {
    file.create({ overwrite: true });
    file.write(bytes);
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await withAuthSuspended(() => Sharing.shareAsync(file.uri, opts));
  } catch (e) {
    deleteQuietly(file);
    throw e;
  }
  // iOS copies the file while the sheet is up, so it goes now. Android: shareAsync can resolve before
  // the receiving app has read the file, so it goes on her next return to Femmie or after
  // ANDROID_SHARE_GRACE_MS, whichever comes first (D-051). Cold start, the next share and a wipe
  // still clean up anything a killed app left behind.
  if (Platform.OS !== 'android') deleteQuietly(file);
  else deleteSoon(file);
}

/** How long a receiving Android app gets to read the shared file while Femmie stays open. */
export const ANDROID_SHARE_GRACE_MS = 60_000;

/** One cancel function per path with a delete still waiting. */
const pendingDeletes = new Map<string, () => void>();

function deleteSoon(file: File): void {
  pendingDeletes.get(file.uri)?.();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    pendingDeletes.delete(file.uri);
    clearTimeout(timer);
    sub.remove();
    deleteQuietly(file);
  };
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') finish();
  });
  const timer = setTimeout(finish, ANDROID_SHARE_GRACE_MS);
  pendingDeletes.set(file.uri, () => {
    done = true;
    clearTimeout(timer);
    sub.remove();
    pendingDeletes.delete(file.uri);
  });
}

function deleteQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // The next cleanup deletes it.
  }
}
