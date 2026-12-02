import { useState } from 'react';
import { recordBackupConsent } from '../../store/backupStore';

/**
 * The consent switch of a form that turns backup on from this phone. It always starts
 * off, so each turn-on is a fresh, explicit choice. `record` writes the consent to the
 * encrypted local store just before the call that uploads, and returns an undo for when
 * that call fails.
 */
export function useConsentSwitch() {
  const [on, setOn] = useState(false);
  return { on, setOn, record: recordBackupConsent };
}
