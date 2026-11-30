import SwiftUI
import WidgetKit

/// The pages of the day as water: one segment per page of the goal (up to ten, then one bar), the
/// app's water ring laid flat (mockup `.wat.cut`). It fills from the leading edge, so it turns
/// round in Arabic. Its words are beside it: the gauge itself is hidden from VoiceOver.
struct WaterGauge: View {
    let read: Int
    let goal: Int
    let fill: Color
    let track: Color
    var height: CGFloat = 6
    var gap: CGFloat = 3

    private static let mostSegments = 10

    var body: some View {
        HStack(spacing: gap) {
            if goal > 0 && goal <= Self.mostSegments {
                ForEach(0..<goal, id: \.self) { index in
                    Capsule().fill(index < read ? fill : track)
                        .widgetAccentable(index < read)
                }
            } else {
                GeometryReader { proxy in
                    ZStack(alignment: .leading) {
                        Capsule().fill(track)
                        Capsule().fill(fill)
                            .frame(width: proxy.size.width * fraction)
                            .widgetAccentable()
                    }
                }
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }

    private var fraction: CGFloat {
        goal <= 0 ? 0 : min(1, CGFloat(read) / CGFloat(goal))
    }
}
