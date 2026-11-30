import SwiftUI
import WidgetKit

/// « Mon jardin » (D80): small, medium, large; Lock Screen circle, rectangle and line; StandBy.
struct GardenWidget: Widget {
    var body: some WidgetConfiguration {
        let language = WidgetLanguage(snapshot: SharedStore.snapshot())
        return StaticConfiguration(kind: Shared.gardenKind, provider: GardenProvider()) { entry in
            GardenWidgetView(entry: entry)
        }
        .configurationDisplayName(language.text("gallery.gardenName"))
        .description(language.text("gallery.gardenDescription"))
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge,
            .accessoryCircular, .accessoryRectangular, .accessoryInline,
        ])
    }
}

struct GardenWidgetView: View {
    let entry: GardenEntry

    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var renderingMode
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let language = WidgetLanguage(snapshot: entry.snapshot)
        Group {
            if let snapshot = entry.snapshot, let day = entry.day {
                content(snapshot: snapshot, day: day, language: language)
            } else {
                GardenEmptyView(language: language, family: family)
            }
        }
        .speaking(language)
    }

    @ViewBuilder
    private func content(snapshot: Snapshot, day: Snapshot.GardenDay, language: WidgetLanguage) -> some View {
        let look = SkyLook(day: day, sample: entry.sky, scheme: scheme)
        let picture = snapshot.picture(named: day.picture)
        switch family {
        case .accessoryInline:
            GardenInlineView(day: day)
        case .accessoryCircular:
            GardenCircularView(day: day)
        case .accessoryRectangular:
            GardenRectangularView(day: day)
        case .systemMedium:
            GardenMediumView(snapshot: snapshot, day: day, look: look, language: language)
        case .systemLarge:
            GardenLargeView(snapshot: snapshot, day: day, look: look, language: language)
        default:
            BackgroundShown { showsBackground in
                // StandBy: the small widget without its background, outside the tinted and clear
                // appearances (where the background goes too, but the layout stays).
                if !showsBackground && renderingMode != .accented {
                    GardenStandByView(day: day, picture: picture, language: language)
                } else {
                    GardenSmallView(day: day, picture: picture, look: look, language: language)
                }
            }
        }
    }
}
