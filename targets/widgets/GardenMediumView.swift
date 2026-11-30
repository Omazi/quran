import SwiftUI

/// « Mon jardin », medium (mockup `.j-m`, renders/01): the garden on the leading side; on the
/// trailing side what the day says, the pages in the title's serif, their water, where to resume
/// and the button. The button opens the reader; the rest of the widget opens the garden.
struct GardenMediumView: View {
    let snapshot: Snapshot
    let day: Snapshot.GardenDay
    let look: SkyLook
    let language: WidgetLanguage

    @Environment(\.dynamicTypeSize) private var typeSize

    private var isDrought: Bool { day.kind == .dry || day.kind == .dead }

    var body: some View {
        GardenCard(
            look: look,
            picture: .shared(snapshot.picture(named: day.picture)),
            isBare: day.isBare,
            placement: (0.53, 0.0, 0.16)
        ) {
            HStack(alignment: .top, spacing: 0) {
                VStack(alignment: .leading) {
                    if !isDrought { TopLine(day: day, look: look) }
                    Spacer(minLength: 0)
                }
                Spacer(minLength: 8)
                column
                    .frame(width: 136)
            }
        }
        .widgetURL(URL(string: snapshot.homeLink))
    }

    private var column: some View {
        VStack(alignment: .leading, spacing: 0) {
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 0) {
                caption
                Text(day.text.pages)
                    .font(Typography.title(language))
                    .foregroundStyle(look.ink)
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                WaterGauge(read: day.pagesRead, goal: day.goalPages, fill: look.waterFill, track: look.waterTrack)
                    .padding(.vertical, 7)
                if !typeSize.isAccessibilitySize {
                    Text(day.text.resume)
                        .font(Typography.caption)
                        .foregroundStyle(look.inkSecondary)
                        .lineLimit(1)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(day.text.label)
            ReadButton(title: day.text.action, detail: nil, link: day.readLink, colour: look.action)
                .padding(.top, 9)
            Spacer(minLength: 0)
        }
    }

    @ViewBuilder
    private var caption: some View {
        if day.kind == .done {
            GaugeTitle(day: day, look: look, font: Typography.caption)
        } else {
            Text(day.text.caption)
                .font(Typography.caption)
                .foregroundStyle(isDrought ? look.drought : look.inkSecondary)
                .lineLimit(1)
        }
    }
}
