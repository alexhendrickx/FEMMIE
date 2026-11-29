import { useCallback, useEffect, useRef, useState } from 'react';
import { BackupError } from '../../services/backupAccount';
import type { BackupErrorKind } from '../../types/backup';

/** Resolves after the next frame has painted, so a spinner shows before slow work starts. */
function afterPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

/**
 * Runs one backup call at a time for a screen: tracks `busy`, turns a thrown `BackupError`
 * into its `kind`, and never sets state after the screen is gone. Argon2id is slow, so the
 * call starts one frame after `busy` is set. `onBusyChange` lets the host lock its Back button. `run` resolves to the result, or null on error.
 */
export function useBackupAction(onBusyChange?: (busy: boolean) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BackupErrorKind | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const run = useCallback(async <T>(task: () => Promise<T>): Promise<T | null> => {
    setError(null);
    setBusy(true);
    try {
      await afterPaint();
      return await task();
    } catch (e) {
      if (alive.current) setError(e instanceof BackupError ? e.kind : 'unknown');
      return null;
    } finally {
      if (alive.current) setBusy(false);
    }
  }, []);

  return { busy, error, run, clearError: () => setError(null) };
}
