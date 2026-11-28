import { waitFor } from '@testing-library/react-native';

import { deviceGravity } from '../device-gravity';

type Listener = (measurement: { accelerationIncludingGravity: unknown }) => void;

interface MockMotion {
  isAvailableAsync: jest.Mock<Promise<boolean>, []>;
  setUpdateInterval: jest.Mock;
  listener: Listener | null;
  remove: jest.Mock;
  addListener: jest.Mock<{ remove: jest.Mock }, [Listener]>;
}

const mockMotion: MockMotion = {
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  setUpdateInterval: jest.fn(),
  listener: null as Listener | null,
  remove: jest.fn(),
  addListener: jest.fn((listener: Listener): { remove: jest.Mock } => {
    mockMotion.listener = listener;
    return { remove: mockMotion.remove };
  }),
};
// Not `{ virtual: true }`: expo-sensors is installed. Jest keeps one resolver per worker, and its
// cache of module ids is shared by the test files of that worker; once another file had loaded
// the real expo-sensors (any test that starts the living garden can), a virtual mock got a
// different id, the real module answered, and both tests failed. That is why they failed on
// GitHub (several files per worker) and passed alone here. Reproduced with a file that watches
// first, in the same worker.
jest.mock('expo-sensors', () => ({ DeviceMotion: mockMotion }));

describe('gravity from the mockMotion sensors', () => {
  it('asks at most the rate it is given, passes gravity on, and stops', async () => {
    const samples: unknown[] = [];
    const stop = deviceGravity.watch((gravity) => samples.push(gravity), 33);
    // The sensor answers asynchronously (isAvailableAsync): wait for it instead of counting ticks.
    await waitFor(() => expect(mockMotion.setUpdateInterval).toHaveBeenCalledWith(33));
    mockMotion.listener?.({ accelerationIncludingGravity: { x: 1, y: -9, z: 0 } });
    mockMotion.listener?.({ accelerationIncludingGravity: null });
    expect(samples).toEqual([{ x: 1, y: -9, z: 0 }]);
    stop();
    expect(mockMotion.remove).toHaveBeenCalledTimes(1);
  });

  it('starts nothing when stopped before the sensor answered', async () => {
    mockMotion.addListener.mockClear();
    const stop = deviceGravity.watch(() => undefined, 33);
    stop();
    await waitFor(() => expect(mockMotion.isAvailableAsync).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20)); // let the sensor's answer arrive, then check it is ignored
    expect(mockMotion.addListener).not.toHaveBeenCalled();
  });
});
