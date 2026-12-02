import SwiftUI

/// The line at the top of « Mon jardin »: the streak with the water's waves, « Premier jour » with
/// a sprout, the days without water (no symbol: the words carry it, in every appearance), the
/// pause. SF Symbols only (sf-symbols skill).
struct TopLine: View {
    let day: Snapshot.GardenDay
    let look: SkyLook

    var body: some View {
        HStack(spacing: 4) {
            if let symbol {
                Image(systemName: symbol)
                    .imageScale(.small)
                    .widgetAccentable()
            }
            Text(day.text.top)
                .monospacedDigit()
        }
        .font(Typography.caption)
        .foregroundStyle(isDrought ? look.drought : look.inkSecondary)
        .lineLimit(1)
        .minimumScaleFactor(0.85)
    }

    private var isDrought: Bool { day.kind == .dry || day.kind == .dead }

    private var symbol: String? {
        switch day.kind {
        case .start: return "leaf"
        case .paused: return "pause"
        case .dry, .dead: return nil
        case .growing, .done: return day.text.top == day.text.hizb ? nil : "water.waves"
        }
    }
}

/// « Objectif atteint » with its check, or the pages of the day.
struct GaugeTitle: View {
    let day: Snapshot.GardenDay
    let look: SkyLook
    let font: Font

    var body: some View {
        HStack(spacing: 4) {
            if day.kind == .done {
                Image(systemName: "checkmark")
                    .fontWeight(.bold)
                    .foregroundStyle(look.check)
                    .widgetAccentable()
            }
            Text(day.text.gauge)
                .monospacedDigit()
        }
        .font(font)
        .foregroundStyle(look.ink)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
    }
}
