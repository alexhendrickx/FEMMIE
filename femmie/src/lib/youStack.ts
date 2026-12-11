/**
 * The You tab's navigation state: a list of routes (`You` list, then Health, Privacy or Settings,
 * then Backup steps on top of Settings). The native stack renders it; the system pop and the
 * screens change it only through these functions. Pure: no react-native, so jest runs it.
 */
import type { BackupStep } from './backupFlow';

export type YouView = 'health' | 'privacy' | 'settings';

export type YouRoute =
  | { key: string; title: string; kind: 'list' }
  | { key: string; title: string; kind: YouView }
  | { key: string; title: string; kind: 'step'; step: BackupStep }
  | { key: string; title: string; kind: 'recap'; year: number };

export interface YouStack {
  routes: readonly YouRoute[];
  /** Counts routes made so far, so a step's key is never reused (a finished flow replaces its steps). */
  serial: number;
}

const VIEW_TITLES: Record<YouView, string> = { health: 'Health', privacy: 'Privacy', settings: 'Settings' };

export const BACKUP_TITLE = 'Backup';

export const initialYouStack: YouStack = {
  routes: [{ key: 'list', title: 'You', kind: 'list' }],
  serial: 0,
};

/** Opens Health, Privacy or Settings from the list. Anything but the bare list is left alone. */
export function openView(stack: YouStack, view: YouView): YouStack {
  if (stack.routes.length !== 1) return stack;
  return { ...stack, routes: [stack.routes[0], { key: view, title: VIEW_TITLES[view], kind: view }] };
}

const stepRoute = (step: BackupStep, serial: number): YouRoute => ({
  key: `step-${serial}-${step.kind}`,
  title: BACKUP_TITLE,
  kind: 'step',
  step,
});

/** The routes up to and including Settings, or `null` when Settings is not open. */
function belowSteps(stack: YouStack): readonly YouRoute[] | null {
  const i = stack.routes.findIndex((r) => r.kind === 'settings');
  return i === -1 ? null : stack.routes.slice(0, i + 1);
}

/** From Settings: the first Backup step. */
export function openBackup(stack: YouStack, step: BackupStep): YouStack {
  const base = belowSteps(stack);
  if (!base) return stack;
  return { routes: [...base, stepRoute(step, stack.serial)], serial: stack.serial + 1 };
}

/** A step the user can come back from. */
export function pushStep(stack: YouStack, step: BackupStep): YouStack {
  if (!stack.routes.some((r) => r.kind === 'step')) return stack;
  return { routes: [...stack.routes, stepRoute(step, stack.serial)], serial: stack.serial + 1 };
}

/**
 * A flow finished: its steps are replaced, so back never returns to a filled form. With no next
 * step the flow is over and Settings is on top again.
 */
export function finishSteps(stack: YouStack, next: BackupStep | null): YouStack {
  const base = belowSteps(stack);
  if (!base) return stack;
  if (!next) return { ...stack, routes: base };
  return { routes: [...base, stepRoute(next, stack.serial)], serial: stack.serial + 1 };
}

export const RECAP_TITLE = 'Your year';

/**
 * Opens the yearly recap on top of the You list or on top of Settings (both rows lead here). A recap
 * already open is replaced; from Health, Privacy or a Backup step nothing opens.
 */
export function openRecap(stack: YouStack, year: number): YouStack {
  const base = stack.routes.filter((r) => r.kind !== 'recap');
  if (!base.every((r) => r.kind === 'list' || r.kind === 'settings')) return stack;
  return { ...stack, routes: [...base, { key: `recap-${year}`, title: RECAP_TITLE, kind: 'recap', year }] };
}

/** Whether the top route is a Backup step (the only place a busy lock can apply). */
export function topIsStep(stack: YouStack): boolean {
  return stack.routes[stack.routes.length - 1].kind === 'step';
}

/**
 * The key of the route whose back button and edge swipe are locked, or `null`. Only a Backup step
 * on top can lock, and only while it reports busy; a busy report never carries to another route.
 */
export function lockedKey(stack: YouStack, busy: boolean): string | null {
  return busy && topIsStep(stack) ? stack.routes[stack.routes.length - 1].key : null;
}
