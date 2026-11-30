/**
 * The widgets of Jannatuk (D80): « Mon jardin » and « Verset du jour », a WidgetKit extension written
 * in Swift and added to the generated Xcode project by @bacons/apple-targets (MIT). Nothing here is
 * React Native: the app writes a snapshot of its state in the shared App Group container
 * (src/data/widgets), the widgets only read it.
 *
 * - Bundle identifier: the app's own, plus `.widgets` (com.omazi.quran.widgets).
 * - App Group: `group.<app id>`, the same as the app's (app.json › ios.entitlements).
 * - iOS 16.4 at least, like the app (iPhone X): every newer feature is behind `#available`.
 *
 * The owner's one-time steps in Apple Developer are in docs/BUILD.md, « Les widgets ».
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'JannatukWidgets',
  displayName: 'Jannatuk',
  bundleIdentifier: '.widgets',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit'],
  colors: {
    // The tint of the widget gallery's buttons: the app's one action colour (tokens › action).
    $accent: { color: '#1F5C45', darkColor: '#2E7A5B' },
  },
  entitlements: {
    'com.apple.security.application-groups': [`group.${config.ios.bundleIdentifier}`],
  },
});
