import SwiftUI

/// The sky a garden widget is drawn under, and the colours of the words over it: dark words on a
/// day sky, light words on a night sky (mockup board.css, `.w` and `.w.night`). The colours of the
/// hour come from the app (`skyStateAt`, D51); the drought's skies from the tokens.
struct SkyLook {
    let stops: [Color]
    let isNight: Bool
    /// How much night it is, 0 to 1: the garden's night light.
    let night: Double

    init(day: Snapshot.GardenDay?, sample: Snapshot.SkySample?, scheme: ColorScheme) {
        let colours = sample.map { scheme == .dark ? $0.dark : $0.light }
        night = sample?.night ?? 0
        let hourIsNight = colours?.night ?? (scheme == .dark)
        // By day a drought pales the sky (mockup: « le ciel pâlit »); the night stays the night.
        if let day, day.sky != .hour, !hourIsNight {
            let sky = day.sky == .ash ? Skies.ash : Skies.thirst
            stops = (scheme == .dark ? sky.dark : sky.light).map(Color.init(hex:))
            isNight = scheme == .dark
        } else if let colours {
            stops = [colours.top, colours.mid, colours.low, colours.low].map(Color.init(hexString:))
            isNight = colours.night
        } else {
            // No snapshot yet: the sky of noon, or of the night in the dark appearance.
            stops = (scheme == .dark ? Skies.fallback.dark : Skies.fallback.light).map(Color.init(hex:))
            isNight = scheme == .dark
        }
    }

    var gradient: LinearGradient {
        LinearGradient(
            stops: [
                .init(color: stops[0], location: 0),
                .init(color: stops[1], location: 0.46),
                .init(color: stops[2], location: 0.82),
                .init(color: stops[3], location: 1),
            ],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    var ink: Color { isNight ? Palette.ink.darkColor : Palette.ink.lightColor }
    var inkSecondary: Color { isNight ? Palette.inkSecondary.darkColor : Palette.skyInkSecondaryDay.lightColor }
    var drought: Color { isNight ? Palette.drought.darkColor : Palette.drought.lightColor }
    var check: Color { isNight ? Palette.water.darkColor : Palette.water.lightColor }
    var waterFill: Color { isNight ? Palette.waterFill.darkColor : Palette.waterFill.lightColor }
    var waterTrack: Color { isNight ? Palette.waterTrack.darkColor : Palette.waterTrack.lightColor }
    var action: Color { isNight ? Palette.action.darkColor : Palette.action.lightColor }
}
