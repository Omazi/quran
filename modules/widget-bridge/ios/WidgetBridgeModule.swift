import ExpoModulesCore
import WidgetKit

/// After the app has written the widgets' snapshot in the App Group (src/data/widgets), it asks
/// WidgetKit to draw them again (D80). A request made while the app is in front does not count
/// against the widgets' daily budget of reloads (WidgetKit documentation, « Keeping a widget up to
/// date »; to be measured on a phone).
public class WidgetBridgeModule: Module {
    public func definition() -> ModuleDefinition {
        Name("WidgetBridge")

        Function("reload") { (kind: String?) in
            if let kind {
                WidgetCenter.shared.reloadTimelines(ofKind: kind)
            } else {
                WidgetCenter.shared.reloadAllTimelines()
            }
        }
    }
}
