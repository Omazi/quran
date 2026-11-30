import SwiftUI

/// A colour of the app's tokens in the light and the dark appearance (Generated.swift).
struct Tone {
    let light: UInt32
    let dark: UInt32

    func color(_ scheme: ColorScheme) -> Color {
        Color(hex: scheme == .dark ? dark : light)
    }

    var lightColor: Color { Color(hex: light) }
    var darkColor: Color { Color(hex: dark) }
}

/// The four stops of a sky of the tokens (top, 46 %, 82 %, bottom), in both appearances.
struct SkyStops {
    let light: [UInt32]
    let dark: [UInt32]
}

extension Color {
    /// A colour written `0xRRGGBB`, as the tokens give it.
    init(hex: UInt32) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }

    /// A colour written `#rrggbb`, as the snapshot gives the sky; clear when it is not one.
    init(hexString: String) {
        let digits = hexString.hasPrefix("#") ? String(hexString.dropFirst()) : hexString
        self.init(hex: UInt32(digits, radix: 16) ?? 0)
    }
}
