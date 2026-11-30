import SwiftUI

/// « Mon jardin », large (mockup `.j-l`, renders/02): the streak and the hizb, the garden under its
/// sky, what grows, the day's pages and water, and the button with the place to resume.
///
/// The mockup's line « Mostapha et Taghread ont arrosé aujourd’hui » needs the friends' data
/// (Proches, a later widget): until then the line says what grows, as the mockup does without an
/// account.
struct GardenLargeView: View {
    let snapshot: Snapshot
    let day: Snapshot.GardenDay
    let look: SkyLook
    let language: WidgetLanguage

    var body: some View {
        GardenCard(
            look: look,
            picture: .shared(snapshot.picture(named: day.picture)),
            isBare: day.isBare,
            placement: (0.8, 0.1, 0.1)
        ) {
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    TopLine(day: day, look: look)
                    Spacer(minLength: 8)
                    if day.text.top != day.text.hizb {
                        Text(day.text.hizb)
                            .font(Typography.caption)
                            .foregroundStyle(look.inkSecondary)
                            .monospacedDigit()
                            .lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
                VStack(alignment: .leading, spacing: 0) {
                    if !day.text.note.isEmpty {
                        Label(day.text.note, systemImage: "leaf")
                            .font(Typography.caption)
                            .foregroundStyle(look.inkSecondary)
                            .lineLimit(1)
                    }
                    HStack(alignment: .firstTextBaseline) {
                        Text(day.text.today)
                            .font(Typography.heading)
                            .foregroundStyle(look.ink)
                        Spacer(minLength: 8)
                        GaugeTitle(day: day, look: look, font: .subheadline.weight(.medium))
                    }
                    .padding(.top, 9)
                    WaterGauge(read: day.pagesRead, goal: day.goalPages, fill: look.waterFill, track: look.waterTrack)
                        .padding(.top, 6)
                        .padding(.bottom, 12)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(day.text.label)
                ReadButton(
                    title: day.text.action,
                    detail: day.text.resume,
                    link: day.readLink,
                    colour: look.action,
                    minHeight: 44
                )
            }
        }
        .widgetURL(URL(string: snapshot.homeLink))
    }
}
