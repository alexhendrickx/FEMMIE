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

interface StepProps {
  step: BackupStep;
  /** Push a step the user can come back from. */
  onGo: (next: BackupStep) => void;
  /** A flow completed: replace the history with `next`, or leave the flow when it is null. */
  onFinish: (next: BackupStep | null) => void;
  /** Leave the flow (back to Settings). */
  onExit: () => void;
  /** S8 "Not now". Defaults to `onExit`. */
  onNotNow?: () => void;
  /** An in-screen back link. Left out in a native stack, where the system back does it. */
  onBack?: () => void;
  onBusyChange: (busy: boolean) => void;
}

/** One Backup step, wired to the host's navigation. The host owns the history. */
export function BackupStepView({ step, onGo, onFinish, onExit, onNotNow, onBack, onBusyChange }: StepProps) {
  switch (step.kind) {
    case 'enable':
      return (
        <EnableBackupStep
          mode="enable"
          onNext={onFinish}
          onHaveBackup={() => onGo({ kind: 'signIn' })}
          onBusyChange={onBusyChange}
        />
      );
    case 'finish':
      return <EnableBackupStep mode="finish" onNext={onFinish} onBusyChange={onBusyChange} />;
    case 'replace':
      return (
        <EnableBackupStep
          mode="replace"
          submitLabel={step.label}
          onNext={onFinish}
          onBack={onBack}
          onBusyChange={onBusyChange}
        />
      );
    case 'signIn':
      return <SignInStep onNext={onFinish} onBusyChange={onBusyChange} />;
    case 'recoveryEntry':
      return (
        <RecoveryCodeEntryStep
          onNext={onFinish}
          onBack={onBack}
          onNoCode={() => onGo({ kind: 'cantUnlock' })}
          onBusyChange={onBusyChange}
        />
      );
    case 'cantUnlock':
      return (
        <CantUnlockStep
          onBack={onBack}
          onReplace={(label) => onGo({ kind: 'replace', label })}
          onLeave={onNotNow ?? onExit}
          onBusyChange={onBusyChange}
        />
      );
    case 'recoveryCode':
      return <RecoveryCodeStep code={step.code} onDone={onExit} />;
    case 'restored':
      return <RestoredStep days={step.days} onDone={onExit} />;
  }
}

/**
 * Hosts the Backup steps with their own history and in-screen back links (onboarding). The You tab
 * does not use this: it pushes each step on its native stack and renders `BackupStepView`.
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

  return (
    <BackupStepView
      key={`${stack.length}-${step.kind}`}
      step={step}
      onGo={go}
      onFinish={finish}
      onExit={onExit}
      onNotNow={onNotNow}
      onBack={back}
      onBusyChange={onBusyChange}
    />
  );
}
