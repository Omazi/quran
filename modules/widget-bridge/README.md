# widget-bridge

Local Expo module of the app (D80), linked by autolinking like `modules/voice-capture`. One
function, `reload(kind?)`: `WidgetCenter.shared.reloadTimelines(ofKind:)`, called by
`src/data/widgets/app-group-files.ts` once the snapshot of the widgets is written in the App Group.
The widgets themselves are in `targets/widgets` (Swift, WidgetKit). No dependency.
