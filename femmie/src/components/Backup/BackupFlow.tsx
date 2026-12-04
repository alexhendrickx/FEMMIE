import React, { useCallback, useState } from 'react';
import type { BackupStep } from '../../lib/backupFlow';
import { CantUnlockStep } from './CantUnlockStep';
import { EnableBackupStep } from './EnableBackupStep';
import { RecoveryCodeEntryStep } from './RecoveryCodeEntryStep';
import { RecoveryCodeStep } from './RecoveryCodeStep';
import { RestoredStep, SignInStep } from './SignInStep';

interface Props {
  initial: BackupStep;
  /** Leave the flow (back to Settings). */
  onExit: () => void;
  /** S8 "Not now". Defaults to `onExit`; onboarding sends it to the welcome step (D-013). */
  onNotNow?: () => void;
  /** True while a call is running, so the sheet can lock its Back and Close buttons. */
  onBusyChange: (busy: boolean) => void;
}

/**
 * Hosts one Backup step at a time. `go` pushes a step the user can come back from;
 * `finish` replaces the history after a flow completed, so Back never returns to a form;
 * with no next step it leaves the flow.
 */
export function BackupFlow({ initial, onExit, onNotNow, onBusyChange }: Props) {
  const [stack, setStack] = useState<BackupStep[]>([initial]);
  const step = stack[stack.length - 1];

  const go = useCallback((next: BackupStep) => setStack((s) => [...s, next]), []);
  const finish = useCallback(
    (next: BackupStep | null) => (next ? setStack([next]) : onExit()),
    [onExit],
  );
  const back = useCallback(
    () => (stack.length > 1 ? setStack((s) => s.slice(0, -1)) : onExit()),
    [stack.length, onExit],
  );
  const key = `${stack.length}-${step.kind}`;

  switch (step.kind) {
    case 'enable':
      return (
        <EnableBackupStep
          key={key}
          mode="enable"
          onNext={finish}
          onHaveBackup={() => go({ kind: 'signIn' })}
          onBusyChange={onBusyChange}
        />
      );
    case 'finish':
      return <EnableBackupStep key={key} mode="finish" onNext={finish} onBusyChange={onBusyChange} />;
    case 'replace':
      return (
        <EnableBackupStep
          key={key}
          mode="replace"
          submitLabel={step.label}
          onNext={finish}
          onBack={back}
          onBusyChange={onBusyChange}
        />
      );
    case 'signIn':
      return <SignInStep key={key} onNext={finish} onBusyChange={onBusyChange} />;
    case 'recoveryEntry':
      return (
        <RecoveryCodeEntryStep
          key={key}
          onNext={finish}
          onBack={back}
          onNoCode={() => go({ kind: 'cantUnlock' })}
          onBusyChange={onBusyChange}
        />
      );
    case 'cantUnlock':
      return (
        <CantUnlockStep
          key={key}
          onBack={back}
          onReplace={(label) => go({ kind: 'replace', label })}
          onLeave={onNotNow ?? onExit}
        />
      );
    case 'recoveryCode':
      return <RecoveryCodeStep key={key} code={step.code} onDone={onExit} />;
    case 'restored':
      return <RestoredStep key={key} days={step.days} onDone={onExit} />;
  }
}
