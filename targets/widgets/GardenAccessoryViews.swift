import SwiftUI
import WidgetKit

// « Mon jardin » on the Lock Screen (renders/24 to 27): it informs, it is no launcher
// (widgets.md › Mobile). White and greys only: the system draws it in its vibrant material
// (widgets.md › Vibrant), so the drought is told by its words and the empty gauge, never a colour.

/// Beside the date: « 3 pages sur 5 », « Objectif atteint », « 3 jours sans eau ».
struct GardenInlineView: View {
    let day: Snapshot.GardenDay

    var body: some View {
        Group {
            switch day.kind {
            case .dry, .dead: Text(day.text.top)
            case .done: Label(day.text.gauge, systemImage: "checkmark")
            default: Label(day.text.gauge, systemImage: "drop.fill")
            }
        }
        .widgetBackground(padding: 0) { Color.clear }
        .widgetURL(URL(string: day.readLink))
    }
}

/// The pages of the day around their number; a check once the goal is reached.
struct GardenCircularView: View {
    let day: Snapshot.GardenDay

    var body: some View {
        Gauge(value: Double(min(day.pagesRead, day.goalPages)), in: 0...Double(max(day.goalPages, 1))) {
            Text(day.text.ofGoal)
        } currentValueLabel: {
            if day.kind == .done {
                Image(systemName: "checkmark")
                    .fontWeight(.bold)
            } else {
                Text(String(day.pagesRead))
            }
        }
        .gaugeStyle(.accessoryCircular)
        .widgetBackground(padding: 0) { AccessoryWidgetBackground() }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(day.text.label)
        .widgetURL(URL(string: day.readLink))
    }
}

/// The pages of the day, their water, the streak (or the pages, in a drought).
struct GardenRectangularView: View {
    let day: Snapshot.GardenDay

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 5) {
                switch day.kind {
                case .dry, .dead:
                    EmptyView()
                case .done:
                    Image(systemName: "checkmark").fontWeight(.bold)
                default:
                    Image(systemName: "drop.fill")
                }
                Text(day.kind == .dry || day.kind == .dead ? day.text.top : day.text.gauge)
                    .monospacedDigit()
            }
            .font(.headline)
            .widgetAccentable()
            WaterGauge(read: day.pagesRead, goal: day.goalPages, fill: .primary, track: Color.secondary.opacity(0.5))
            Text(day.text.lockDetail)
                .font(.subheadline.weight(.medium))
                .foregroundStyle(.secondary)
                .monospacedDigit()
        }
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetBackground(padding: 0) { Color.clear }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(day.text.label)
        .widgetURL(URL(string: day.readLink))
    }
}
