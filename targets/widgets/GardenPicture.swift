import SwiftUI
import WidgetKit

/// The person's garden: its dry picture, the water over it, at night in the night light; in the
/// tinted and clear appearances, in the person's tint. Nothing when the app left no picture: the
/// sky alone, never a broken image.
struct GardenPicture: View {
    /// What to draw: a picture the app left, or the bare earth shipped with the widget (before
    /// the app has ever been opened, recommandation.md section 5).
    enum Source {
        case shared(Snapshot.Picture?)
        case bareEarth
    }

    let source: Source
    let night: Double
    /// The width it is drawn at, in points: the pictures are decoded at no more pixels than that.
    let width: CGFloat
    /// The bare earth: the plan of the garden in gold over it (mockup, `PLAN`).
    var showsPlan = false

    @Environment(\.displayScale) private var displayScale

    var body: some View {
        if let base = loadBase() {
            ZStack {
                layer(base)
                if let file = waterFile, let water = load(file) {
                    layer(water)
                }
                if showsPlan {
                    GardenPlan()
                        .stroke(Palette.planGold.lightColor, lineWidth: 1.5)
                        .widgetAccentable()
                }
            }
            .aspectRatio(Self.aspectRatio, contentMode: .fit)
            .frame(width: width)
            .accessibilityHidden(true)
        }
    }

    /// Every garden picture is 1170 × 816 pixels (`GARDEN_PICTURE_PIXELS`).
    static let aspectRatio: CGFloat = 1170 / 816

    private var waterFile: String? {
        if case .shared(let picture) = source { return picture?.waterFile }
        return nil
    }

    private func loadBase() -> CGImage? {
        switch source {
        case .shared(let picture):
            return picture.flatMap { load($0.baseFile) }
        case .bareEarth:
            guard let url = Bundle.main.url(forResource: "bare-earth", withExtension: "webp"),
                  let image = SharedStore.downsampled(url: url, maxPixels: width * displayScale)
            else { return nil }
            return NightLight.apply(image, night: night)
        }
    }

    private func load(_ file: String) -> CGImage? {
        guard let image = SharedStore.image(file: file, maxPixels: width * displayScale) else { return nil }
        return NightLight.apply(image, night: night)
    }

    private func layer(_ image: CGImage) -> some View {
        Image(decorative: image, scale: displayScale)
            .resizable()
            .accentedDesaturated()
            .aspectRatio(contentMode: .fit)
    }
}

/// The plan of the garden on the bare earth, in the pictures' own measures (mockup `PLAN`, a
/// viewBox of 1170 × 816): its diamond, its two paths and its basin.
struct GardenPlan: Shape {
    func path(in rect: CGRect) -> Path {
        let sx = rect.width / 1170, sy = rect.height / 816
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: rect.minX + x * sx, y: rect.minY + y * sy) }
        var path = Path()
        path.addLines([p(585, 150), p(1010, 408), p(585, 666), p(160, 408), p(585, 150)])
        path.move(to: p(372, 279)); path.addLine(to: p(798, 537))
        path.move(to: p(798, 279)); path.addLine(to: p(372, 537))
        path.addLines([p(585, 356), p(671, 408), p(585, 460), p(499, 408), p(585, 356)])
        return path
    }
}
