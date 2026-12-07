/**
 * Render test for the lock gate (specs/app-lock.md). The real `App` runs with the leaves mocked to
 * sentinels. Locked or shielded, nothing of the shell may be in the tree: no tab bar, no daily log,
 * no health text. An unlocked run is the positive control, so the absence checks cannot pass
 * because the sentinels never render at all.
 */
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { AppState } from 'react-native';
import TabView from 'react-native-bottom-tabs';

let mockLockOn = true;

jest.mock('../store/appLockStore', () => ({
  useAppLockRead: (selector: (s: { hydrated: boolean }) => unknown) => selector({ hydrated: true }),
  useAppLockStore: { getState: () => ({ setEnabled: jest.fn() }) },
  isLockOn: () => mockLockOn,
  settleAppLockReadTimeout: jest.fn(),
}));
jest.mock('../services/appLockAuth', () => ({
  // The OS prompt never answers: the gate stays locked until the test says otherwise.
  authenticate: jest.fn(() => new Promise(() => undefined)),
  getEnrolledLevel: jest.fn(async () => 2),
  getLockInfo: jest.fn(async () => ({ copy: { buttonLabel: 'Unlock' } })),
  isAuthBusy: () => false,
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({ isLoading: false }),
}));
jest.mock('../store/logStore', () => ({
  useLogStore: (selector: (s: object) => unknown) =>
    selector({
      onboardingDone: true,
      completeOnboarding: jest.fn(),
      saveLog: jest.fn(),
      setCycleLengthPref: jest.fn(),
      logs: {},
    }),
  isLogStoreHydrationSettled: () => true,
  onLogStoreHydrationSettled: () => () => undefined,
}));
jest.mock('../components/Onboarding', () => ({ OnboardingScreen: () => null }));
jest.mock('../components/Shell/AppEffects', () => ({ AppEffects: () => null }));
jest.mock('../components/Shell/TodayScreen', () => {
  const { Text } = jest.requireActual('react-native');
  return { TodayScreen: () => <Text>HEALTH-TODAY-SENTINEL</Text> };
});
jest.mock('../components/Calendar', () => ({ CalendarScreen: () => null }));
jest.mock('../components/You', () => ({ YouScreen: () => null }));
jest.mock('../components/DailyFlow', () => {
  const { Text } = jest.requireActual('react-native');
  return { DailyFlow: () => <Text>DAILY-FLOW-SENTINEL</Text> };
});

import App from '../../App';
import { DailyFlow } from '../components/DailyFlow';

type StateListener = (next: string) => void;
let appStateListener: StateListener | null = null;

function mount(): renderer.ReactTestRenderer {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<App />);
  });
  return tree;
}

const shellParts = (tree: renderer.ReactTestRenderer) => ({
  tabViews: tree.root.findAllByType(TabView).length,
  dailyFlows: tree.root.findAllByType(DailyFlow).length,
  text: JSON.stringify(tree.toJSON()),
});

describe('AppLockGate', () => {
  beforeEach(() => {
    mockLockOn = true;
    appStateListener = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, cb: StateListener) => {
      appStateListener = cb;
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);
  });
  afterEach(() => jest.restoreAllMocks());

  it('control: with the lock off the shell renders the tab bar, the daily log and its text', () => {
    mockLockOn = false;
    const parts = shellParts(mount());
    expect(parts.tabViews).toBe(1);
    expect(parts.dailyFlows).toBe(1);
    expect(parts.text).toContain('HEALTH-TODAY-SENTINEL');
    expect(parts.text).toContain('DAILY-FLOW-SENTINEL');
  });

  it('locked on a cold start: no tab bar, no daily log, no health text', () => {
    const tree = mount();
    const parts = shellParts(tree);
    expect(tree.root.findAllByProps({ testID: 'lock-screen' }).length).toBeGreaterThan(0);
    expect(parts.tabViews).toBe(0);
    expect(parts.dailyFlows).toBe(0);
    expect(parts.text).not.toMatch(/SENTINEL/);
  });

  it('shielded in the app switcher: the shell is unmounted, the shield shows', () => {
    mockLockOn = false;
    const tree = mount();
    expect(shellParts(tree).tabViews).toBe(1);
    mockLockOn = true;
    act(() => appStateListener?.('inactive'));
    const parts = shellParts(tree);
    expect(tree.root.findAllByProps({ testID: 'privacy-shield' }).length).toBeGreaterThan(0);
    expect(parts.tabViews).toBe(0);
    expect(parts.dailyFlows).toBe(0);
    expect(parts.text).not.toMatch(/SENTINEL/);
  });
});
