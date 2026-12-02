import SwiftUI
import WidgetKit

/// « Lire »: a link that opens the reader on the page to resume (works from iOS 16; no App Intent).
/// The one action colour of the app, a capsule (brand-spec.md › une seule couleur d'action).
struct ReadButton: View {
    let title: String
    let detail: String?
    let link: String
    let colour: Color
    var minHeight: CGFloat = 36

    var body: some View {
        if let url = URL(string: link) {
            Link(destination: url) {
                HStack(spacing: 6) {
                    Image(systemName: "drop.fill")
                        .imageScale(.small)
                    Text(title)
                        .fontWeight(.semibold)
                    if let detail {
                        Text(verbatim: "· \(detail)")
                            .fontWeight(.medium)
                            .opacity(0.82)
                    }
                }
                .font(.subheadline)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .foregroundStyle(Palette.onAction.lightColor)
                .frame(maxWidth: .infinity, minHeight: minHeight)
                .background(colour, in: Capsule())
            }
            .widgetAccentable()
        }
    }
}
