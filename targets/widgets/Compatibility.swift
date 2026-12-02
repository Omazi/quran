import SwiftUI
import WidgetKit

// iOS 16.4 is the app's floor (the iPhone X): every newer API of WidgetKit goes through here.

extension View {
    /// The widget's background: the container background from iOS 17 (removable, so that StandBy
    /// and the tinted and clear appearances can take it away), a plain background on iOS 16, where
    /// widgets have no content margins of their own: the standard 16 points are added
    /// (widgets.md › Choosing margins and padding).
    /// The Lock Screen's widgets take no margin (`padding: 0`).
    @ViewBuilder
    func widgetBackground<Background: View>(
        padding: CGFloat = 16,
        @ViewBuilder _ background: () -> Background
    ) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget, content: background)
        } else {
            self.padding(padding).background(background())
        }
    }
}

extension Image {
    /// In the tinted and clear appearances the garden takes the person's tint, never its own
    /// colours (widgets.md › Using color): `.accentedDesaturated` where it exists (iOS 18).
    @ViewBuilder
    func accentedDesaturated() -> some View {
        if #available(iOSApplicationExtension 18.0, *) {
            self.widgetAccentedRenderingMode(.accentedDesaturated)
        } else {
            self
        }
    }
}

/// Whether the system shows the widget's background: false in StandBy, on the iPad's Lock Screen,
/// and in the tinted and clear appearances (iOS 17 and later). Always true on iOS 16.
struct BackgroundShown<Content: View>: View {
    let content: (Bool) -> Content

    init(@ViewBuilder content: @escaping (Bool) -> Content) {
        self.content = content
    }

    var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            ModernBackgroundShown(content: content)
        } else {
            content(true)
        }
    }
}

@available(iOSApplicationExtension 17.0, *)
private struct ModernBackgroundShown<Content: View>: View {
    @Environment(\.showsWidgetContainerBackground) private var showsBackground
    let content: (Bool) -> Content

    var body: some View {
        content(showsBackground)
    }
}
