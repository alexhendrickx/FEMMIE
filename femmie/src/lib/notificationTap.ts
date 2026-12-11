/**
 * Which reminder taps already opened the daily log. The reminder repeats under one fixed
 * identifier, so a tap is keyed by identifier plus delivery time. The set lives at module scope,
 * not in a component: the lock gate unmounts the shell on every shield, and a ref would forget
 * the tap and reopen the flow on each return from the app switcher. Nothing here is health data.
 */
export interface TapResponse {
  notification: { date: number; request: { identifier: string } };
}

const handled = new Set<string>();

export function notificationKey(response: TapResponse): string {
  return `${response.notification.request.identifier}@${response.notification.date}`;
}

/** True the first time a response is seen, false for every later call with the same one. */
export function claimNotification(response: TapResponse): boolean {
  const key = notificationKey(response);
  if (handled.has(key)) return false;
  handled.add(key);
  return true;
}

/** Test seam. */
export function resetHandledNotifications(): void {
  handled.clear();
}
