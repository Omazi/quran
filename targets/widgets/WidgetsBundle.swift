import SwiftUI
import WidgetKit

/// The widgets of Jannatuk (D80). « Proches » and « Khatma partagée » come later, with the
/// accounts: no half-finished widget in the gallery (owner's rule).
@main
struct WidgetsBundle: WidgetBundle {
    var body: some Widget {
        GardenWidget()
        VerseWidget()
    }
}
