/**
 * Jest setup for the gestures of the reader (zoom of the page).
 *
 * Gesture Handler's own mocks replace its native module and views. Reanimated and Worklets run
 * their web implementation under Jest (the resolver in package.json), which has no UI runtime:
 * Gesture Handler's attempt to bind to that runtime when it loads is skipped here.
 */
require('react-native-gesture-handler/jestSetup');

jest.mock('react-native-worklets', () => ({
  ...jest.requireActual('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));

// The reader's drop follows the list's scroll offset on the UI thread (D65), fed by native scroll
// events that Jest does not have: the reader's tests play the offset themselves.
jest.mock('./src/features/reader/list-scroll-offset', () => ({ useListScrollOffset: jest.fn() }));
