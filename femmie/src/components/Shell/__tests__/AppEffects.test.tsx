import React from 'react';
import renderer, { act } from 'react-test-renderer';

const mockWatchStop = jest.fn();
const mockAutoStop = jest.fn();
const mockRemove = jest.fn();
let mockListener: (() => void) | null = null;
let mockReminder = false;

jest.mock('../../../services/backupAccount', () => ({ startBackupWatch: jest.fn(() => mockWatchStop) }));
jest.mock('../../../services/backupSync', () => ({ startAutoBackup: jest.fn(() => mockAutoStop) }));
jest.mock('../../../services/exportCleanup', () => ({ deleteExportLeftoversQuietly: jest.fn() }));
jest.mock('../../../utils/notifications', () => ({ scheduleBedtimeReminder: jest.fn(async () => undefined) }));
jest.mock('expo-notifications', () => ({
  addNotificationResponseReceivedListener: jest.fn((cb: () => void) => {
    mockListener = cb;
    return { remove: mockRemove };
  }),
}));
jest.mock('../../../store/logStore', () => ({
  useLogStore: (selector: (s: { reminderEnabled: boolean }) => unknown) => selector({ reminderEnabled: mockReminder }),
}));

import { AppEffects } from '../AppEffects';
import { startBackupWatch } from '../../../services/backupAccount';
import { startAutoBackup } from '../../../services/backupSync';
import { deleteExportLeftoversQuietly } from '../../../services/exportCleanup';
import { scheduleBedtimeReminder } from '../../../utils/notifications';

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
    mockListener?.();
    expect(onTap).toHaveBeenCalledTimes(1);
  });
});
