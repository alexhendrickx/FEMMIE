const mockAuthenticate = jest.fn();
const mockLevel = jest.fn();
jest.mock('expo-local-authentication', () => ({
  authenticateAsync: (...a: unknown[]) => mockAuthenticate(...a),
  getEnrolledLevelAsync: () => mockLevel(),
  hasHardwareAsync: jest.fn(),
  supportedAuthenticationTypesAsync: jest.fn(),
}));

import { authenticate, getEnrolledLevel, isAuthBusy } from '../appLockAuth';

beforeEach(() => {
  mockAuthenticate.mockReset();
  mockLevel.mockReset();
});

describe('authenticate outcome mapping', () => {
  it('success', async () => {
    mockAuthenticate.mockResolvedValue({ success: true });
    await expect(authenticate()).resolves.toBe('success');
  });

  it.each(['user_cancel', 'system_cancel', 'app_cancel'])('%s is cancelled', async (error) => {
    mockAuthenticate.mockResolvedValue({ success: false, error });
    await expect(authenticate()).resolves.toBe('cancelled');
  });

  it.each(['not_enrolled', 'passcode_not_set', 'not_available'])('%s is unavailable', async (error) => {
    mockAuthenticate.mockResolvedValue({ success: false, error });
    await expect(authenticate()).resolves.toBe('unavailable');
  });

  it.each(['authentication_failed', 'lockout', 'timeout', 'unknown'])('%s is error', async (error) => {
    mockAuthenticate.mockResolvedValue({ success: false, error });
    await expect(authenticate()).resolves.toBe('error');
  });

  it('a throwing prompt is error', async () => {
    mockAuthenticate.mockRejectedValue(new Error('boom'));
    await expect(authenticate()).resolves.toBe('error');
  });

  it('is busy during the prompt and released afterwards, also after a throw', async () => {
    let busyDuring = false;
    mockAuthenticate.mockImplementation(async () => {
      busyDuring = isAuthBusy();
      throw new Error('boom');
    });
    await authenticate();
    expect(busyDuring).toBe(true);
    expect(isAuthBusy()).toBe(false);
  });
});

describe('getEnrolledLevel', () => {
  it('returns the OS level', async () => {
    mockLevel.mockResolvedValue(0);
    await expect(getEnrolledLevel()).resolves.toBe(0);
  });
  it('returns null when the read fails, never 0', async () => {
    mockLevel.mockRejectedValue(new Error('x'));
    await expect(getEnrolledLevel()).resolves.toBeNull();
  });
});
