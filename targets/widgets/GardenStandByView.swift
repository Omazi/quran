import SwiftUI
import WidgetKit

/// « Mon jardin » in StandBy (renders/28, 29): the small widget without its background, scaled up
/// by the system. The text grows, the garden stays small beside it (widgets.md › StandBy and
/// CarPlay: few rich images; deviation written in D80). At night the system tints it all red.
struct GardenStandByView: View {
    let day: Snapshot.GardenDay
    let picture: Snapshot.Picture?
    let language: WidgetLanguage

    @Environment(\.colorScheme) private var scheme

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top, spacing: 4) {
                GardenPicture(source: .shared(picture), night: 0, width: 82, showsPlan: day.isBare)
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 0) {
                    Text(day.text.standbyCount)
                        .font(.footnote.weight(.semibold))
                        .monospacedDigit()
                    if !day.text.standbyUnit.isEmpty {
                        Text(day.text.standbyUnit)
                            .font(.caption2.weight(.medium))
                            .foregroundStyle(.secondary)
                    }
                }
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 0)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(String(day.pagesRead))
                    .font(Typography.bigNumber(language))
                Text(day.text.standbyPages)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.secondary)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            WaterGauge(
                read: day.pagesRead,
                goal: day.goalPages,
                fill: Palette.waterFill.color(scheme),
                track: Color.secondary.opacity(0.3),
                height: 6
            )
            .padding(.top, 4)
        }
        .foregroundStyle(.primary)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground { Color.clear }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(day.text.label)
        .widgetURL(URL(string: day.readLink))
    }
}
