/**
 * The rosette of the tab bar (D89): a fifth trigger at the trailing end, the system's search tab
 * (`role="search"`, expo-router 58), that opens « Reconnaître » instead of being selected.
 */
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { forgetOpenedInApp, wasOpenedInApp } from '../in-app-open';

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
let mockIsFocused = false;

jest.mock('expo-router', () => ({
  router: mockRouter,
  useIsFocused: () => mockIsFocused,
  // The layout asks where it is, to keep the first day on the home screen (D150).
  usePathname: () => '/',
  Redirect: () => null,
}));

/** Every trigger the layout declares, with its props and its children. */
const mockTriggers: Record<string, unknown>[] = [];

jest.mock('expo-router/native-tabs', () => {
  const Trigger = (props: Record<string, unknown>) => {
    mockTriggers.push(props);
    return null;
  };
  const Nothing = () => null;
  Trigger.Icon = Nothing;
  Trigger.Label = Nothing;
  Trigger.Badge = Nothing;
  const NativeTabs = ({ children }: { children: ReactNode }) => <>{children}</>;
  NativeTabs.Trigger = Trigger;
  return { NativeTabs };
});
jest.mock('@/features/home', () => ({
  useIsContemplating: () => false,
  // The launch hides the tab bar while the paper is on the screen (D140); here the app is
  // already open.
  useLaunchHidesTabBar: () => false,
}));
jest.mock('@/features/diagnostics', () => ({
  DiagnosticBoundary: ({ children }: { children: ReactNode }) => <>{children}</>,
  ErrorBoundary: () => null,
}));

afterEach(async () => {
  mockTriggers.length = 0;
  mockIsFocused = false;
  forgetOpenedInApp();
  jest.clearAllMocks();
  await resetDeviceConditions();
});

async function renderTabs() {
  await showLanguage('fr');
  // The layout is a route: loaded as the router loads it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: TabsLayout } = require('@/app/(tabs)/_layout') as {
    default: () => ReactNode;
  };
  await render(
    <AppStoreProvider store={createTestAppStore({ settings: { onboardingCompleted: true } })}>
      <TabsLayout />
    </AppStoreProvider>,
  );
}

function recognizeTrigger(): Record<string, unknown> {
  const trigger = mockTriggers.find((props) => props.name === 'recognize');
  if (trigger === undefined) throw new Error('no recognize trigger');
  return trigger;
}

describe('the rosette of the tab bar (D89)', () => {
  it('is the fifth trigger, the last, the system search tab, never selected', async () => {
    await renderTabs();
    expect(mockTriggers.map((props) => props.name)).toEqual([
      'index',
      'quran',
      'friends',
      'profile',
      'recognize',
    ]);
    const trigger = recognizeTrigger();
    expect(trigger.role).toBe('search');
    expect(trigger.disabled).toBe(true);
    expect(trigger.disableAutomaticSearchActivation).toBe(true);
    expect(trigger.accessibilityLabel).toBe('Reconnaître un passage');
  });

  it('opens the listening on a tap, the microphone allowed to start at once', async () => {
    await renderTabs();
    const { listeners } = recognizeTrigger() as {
      listeners: { tabPress: (event: { data: { isPrevented: boolean } }) => void };
    };
    listeners.tabPress({ data: { isPrevented: true } });
    expect(mockRouter.push).toHaveBeenCalledWith('/listening');
    expect(wasOpenedInApp('listening')).toBe(true);
  });

  it('a press the system let through is left to the tab itself, never opened twice', async () => {
    await renderTabs();
    const { listeners } = recognizeTrigger() as {
      listeners: { tabPress: (event: { data: { isPrevented: boolean } }) => void };
    };
    listeners.tabPress({ data: { isPrevented: false } });
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe('the tab itself, should it ever be shown', () => {
  it('brings the garden back and opens the listening', async () => {
    mockIsFocused = true;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: RecognizeTab } = require('@/app/(tabs)/recognize') as {
      default: () => ReactNode;
    };
    await render(<RecognizeTab />);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/');
    expect(mockRouter.push).toHaveBeenCalledWith('/listening');
  });

  it('does nothing while another tab is shown', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: RecognizeTab } = require('@/app/(tabs)/recognize') as {
      default: () => ReactNode;
    };
    await render(<RecognizeTab />);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
