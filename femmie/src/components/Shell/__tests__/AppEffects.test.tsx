import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { AppEffects } from '../AppEffects';
import { resetHandledNotifications } from '../../../lib/notificationTap';
import { startBackupWatch } from '../../../services/backupAccount';
import { startAutoBackup } from '../../../services/backupSync';
import { deleteExportLeftoversQuietly } from '../../../services/exportCleanup';
import { scheduleBedtimeReminder } from '../../../utils/notifications';
const mockWatchStop = jest.fn();
const mockAutoStop = jest.fn();
const mockRemove = jest.fn();
type Response = { notification: { date: number; request: { identifier: string } } };
let mockListener: ((r: Response) => void) | null = null;
let mockLast: Response | null = null;
const response = (date: number): Response => ({
  notification: { date, request: { identifier: 'femmie-bedtime-reminder' } },
});
let mockReminder = false;

jest.mock('../../../services/backupAccount', () => ({ startBackupWatch: jest.fn(() => mockWatchStop) }));
jest.mock('../../../services/backupSync', () => ({ startAutoBackup: jest.fn(() => mockAutoStop) }));
jest.mock('../../../services/exportCleanup', () => ({ deleteExportLeftoversQuietly: jest.fn() }));
jest.mock('../../../utils/notifications', () => ({ scheduleBedtimeReminder: jest.fn(async () => undefined) }));
jest.mock('expo-notifications', () => ({
  getLastNotificationResponse: jest.fn(() => mockLast),
  addNotificationResponseReceivedListener: jest.fn((cb: (r: Response) => void) => {
    mockListener = cb;
    return { remove: mockRemove };
  }),
}));
jest.mock('../../../store/logStore', () => ({
  useLogStore: (selector: (s: { reminderEnabled: boolean }) => unknown) => selector({ reminderEnabled: mockReminder }),
}));

function mount(onTap: () => void = jest.fn()): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<AppEffects onNotificationTap={onTap} />);
  });
  return tree;
}

describe('AppEffects', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListener = null;
    mockLast = null;
    resetHandledNotifications();
    mockReminder = false;
  });

  it('starts the backup watchers and the export cleanup once, and stops the watchers on unmount', () => {
    const tree = mount();
    expect(startBackupWatch).toHaveBeenCalledTimes(1);
    expect(startAutoBackup).toHaveBeenCalledTimes(1);
    expect(deleteExportLeftoversQuietly).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
    expect(mockWatchStop).toHaveBeenCalledTimes(1);
    expect(mockAutoStop).toHaveBeenCalledTimes(1);
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it('schedules the reminder only when it is on', () => {
    mount();
    expect(scheduleBedtimeReminder).not.toHaveBeenCalled();
    mockReminder = true;
    mount();
    expect(scheduleBedtimeReminder).toHaveBeenCalledTimes(1);
  });

  it('calls onNotificationTap when the reminder notification is tapped', () => {
    const onTap = jest.fn();
    mount(onTap);
    mockListener?.(response(1));
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('opens once for the response that launched the app, and not again when the shell remounts', () => {
    mockLast = response(1);
    const onTap = jest.fn();
    const first = mount(onTap);
    expect(onTap).toHaveBeenCalledTimes(1);
    act(() => first.unmount());
    mount(onTap);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('does not reopen for a live tap the shell already handled, after a remount', () => {
    const onTap = jest.fn();
    const first = mount(onTap);
    mockListener?.(response(5));
    mockListener?.(response(5));
    expect(onTap).toHaveBeenCalledTimes(1);
    mockLast = response(5);
    act(() => first.unmount());
    mount(onTap);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('opens again for a new notification', () => {
    mockLast = response(1);
    const onTap = jest.fn();
    const first = mount(onTap);
    act(() => first.unmount());
    mockLast = response(2);
    mount(onTap);
    expect(onTap).toHaveBeenCalledTimes(2);
  });
});
