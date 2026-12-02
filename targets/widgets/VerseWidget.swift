import SwiftUI
import WidgetKit

struct VerseEntry: TimelineEntry {
    let date: Date
    let language: WidgetLanguage
}

/// One entry per midnight, a week ahead: the widget needs neither the app nor the network
/// (recommandation.md section 6).
struct VerseProvider: TimelineProvider {
    private static let daysAhead = 7

    func placeholder(in context: Context) -> VerseEntry {
        VerseEntry(date: .now, language: WidgetLanguage(snapshot: nil))
    }

    func getSnapshot(in context: Context, completion: @escaping (VerseEntry) -> Void) {
        completion(VerseEntry(date: .now, language: WidgetLanguage(snapshot: SharedStore.snapshot())))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<VerseEntry>) -> Void) {
        let language = WidgetLanguage(snapshot: SharedStore.snapshot())
        let calendar = Calendar.gregorianHere
        let midnight = calendar.startOfDay(for: .now)
        var entries = [VerseEntry(date: .now, language: language)]
        for offset in 1...Self.daysAhead {
            if let date = calendar.date(byAdding: .day, value: offset, to: midnight) {
                entries.append(VerseEntry(date: date, language: language))
            }
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

/// « Verset du jour » (D80): small and medium, on paper (mockup `.v-s`, `.v-m`, renders/01 and 03).
struct VerseWidget: Widget {
    var body: some WidgetConfiguration {
        let language = WidgetLanguage(snapshot: SharedStore.snapshot())
        return StaticConfiguration(kind: Shared.verseKind, provider: VerseProvider()) { entry in
            VerseWidgetView(entry: entry)
        }
        .configurationDisplayName(language.text("gallery.verseName"))
        .description(language.text("gallery.verseDescription"))
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct VerseWidgetView: View {
    let entry: VerseEntry

    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    private var isMedium: Bool { family == .systemMedium }

    var body: some View {
        let language = entry.language
        let maxWords = isMedium ? Shared.verseMaxWordsMedium : Shared.verseMaxWordsSmall
        let verse = VerseList.shipped?.verse(on: entry.date, maxWords: maxWords)
        VStack(alignment: isMedium ? .leading : .center, spacing: 0) {
            Label(language.text("verse.kicker"), systemImage: "sparkle")
                .font(.caption.weight(.semibold))
                .textCase(language.isRightToLeft ? nil : .uppercase)
                .foregroundStyle(Palette.ornament.color(scheme))
                .widgetAccentable()
                .lineLimit(1)
            if let verse {
                // The verse exactly as the app's data gives it (adjusted for the font only), whole.
                Text(verse.text)
                    .font(Typography.verse(size: 22))
                    .foregroundStyle(Palette.ink.color(scheme))
                    .multilineTextAlignment(.center)
                    .lineSpacing(6)
                    .minimumScaleFactor(0.6)
                    .environment(\.layoutDirection, .rightToLeft)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                footer(verse, language: language)
            }
        }
        .accessibilityElement(children: .combine)
        .speaking(language)
        .widgetBackground { Palette.paper.color(scheme) }
        .widgetURL(verse.flatMap { URL(string: $0.link) })
    }

    @ViewBuilder
    private func footer(_ verse: VerseList.Verse, language: WidgetLanguage) -> some View {
        let reference = Text(verse.referenceText(in: language))
            .font(.caption.weight(.medium))
            .foregroundStyle(Palette.inkSecondary.color(scheme))
        if isMedium {
            HStack {
                reference
                Spacer(minLength: 8)
                Label(verse.readPageText(in: language), systemImage: "book")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Palette.action.color(scheme))
                    .widgetAccentable()
            }
            .lineLimit(1)
        } else {
            reference.lineLimit(1)
        }
    }
}
