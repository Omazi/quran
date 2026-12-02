import SwiftUI
import WidgetKit

/// Before the app has ever been opened (renders/30, « Appli jamais ouverte »): the bare earth and
/// its plan under the sky, and what to do: « Ouvre Jannatuk pour créer ton jardin ». An empty state
/// says what will appear and how (ux-writing). On the Lock Screen, the same words, without picture.
struct GardenEmptyView: View {
    let language: WidgetLanguage
    let family: WidgetFamily

    @Environment(\.colorScheme) private var scheme

    var body: some View {
        switch family {
        case .accessoryInline:
            Text(language.text("empty.title"))
                .widgetBackground(padding: 0) { Color.clear }
                .widgetURL(Self.appLink)
        case .accessoryCircular:
            Image(systemName: "leaf")
                .font(.title2)
                .widgetBackground(padding: 0) { AccessoryWidgetBackground() }
                .accessibilityLabel(language.text("empty.title"))
                .widgetURL(Self.appLink)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(language.text("empty.title")).font(.headline)
                Text(language.text("empty.text")).font(.subheadline).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .widgetBackground(padding: 0) { Color.clear }
            .widgetURL(Self.appLink)
        default:
            card
        }
    }

    private var look: SkyLook { SkyLook(day: nil, sample: nil, scheme: scheme) }

    private var card: some View {
        GardenCard(look: look, picture: .bareEarth, isBare: true, placement: (0.71, 0.145, 0.11)) {
            VStack(alignment: .leading, spacing: 1) {
                Spacer(minLength: 0)
                Text(language.text("empty.title"))
                    .font(Typography.heading)
                    .foregroundStyle(look.ink)
                Text(language.text("empty.text"))
                    .font(Typography.caption)
                    .foregroundStyle(look.inkSecondary)
            }
            .lineLimit(2)
            .minimumScaleFactor(0.85)
        }
        .accessibilityElement(children: .combine)
        .widgetURL(Self.appLink)
    }

    static let appLink = URL(string: "quranapp://")
}
