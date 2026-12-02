import SwiftUI

/// « Mon jardin », small (mockup `.j-s`, renders/01): the line of the streak, the garden under the
/// sky, the pages of the day and their water. A touch opens the reader on the page to resume.
struct GardenSmallView: View {
    let day: Snapshot.GardenDay
    let picture: Snapshot.Picture?
    let look: SkyLook
    let language: WidgetLanguage

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        GardenCard(look: look, picture: .shared(picture), isBare: day.isBare, placement: (0.77, 0.11, 0.2)) {
            VStack(alignment: .leading, spacing: 0) {
                // At the largest sizes the gauge and the pages stay; the streak goes (recommandation.md § 9).
                if !typeSize.isAccessibilitySize {
                    TopLine(day: day, look: look)
                }
                Spacer(minLength: 0)
                VStack(alignment: .leading, spacing: 5) {
                    GaugeTitle(day: day, look: look, font: Typography.heading)
                    WaterGauge(read: day.pagesRead, goal: day.goalPages, fill: look.waterFill, track: look.waterTrack)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(day.text.label)
        .widgetURL(URL(string: day.readLink))
    }
}
