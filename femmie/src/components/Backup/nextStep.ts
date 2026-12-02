import { useBackupStore } from '../../store/backupStore';
import { stepAfterFlow, type BackupStep } from '../../lib/backupFlow';
import type { BackupFlowResult } from '../../types/backup';

/** `stepAfterFlow` with the store as it is right after the flow (and its first sync) ended. */
export function nextStep(result: BackupFlowResult): BackupStep | null {
  const { status, enabled } = useBackupStore.getState();
  return stepAfterFlow(result, { status, enabled });
}
