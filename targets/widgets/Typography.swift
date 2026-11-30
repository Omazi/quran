import SwiftUI

/// The widget's type (widgets.md › Displaying text in widgets): the system font and its text
/// styles everywhere, so that Dynamic Type scales them; Fraunces for the one large line of the
/// mockup (the pages of the day), Amiri Quran for the verse. Arabic takes the system's Arabic face
/// for that line: Fraunces has no Arabic letters. Nothing under 11 points.
enum Typography {
    static let caption = Font.caption.weight(.medium)
    static let heading = Font.subheadline.weight(.semibold)

    static func title(_ language: WidgetLanguage) -> Font {
        language.isRightToLeft
            ? .title3.weight(.bold)
            : .custom("Fraunces-SemiBold", size: 21, relativeTo: .title3)
    }

    static func bigNumber(_ language: WidgetLanguage) -> Font {
        language.isRightToLeft
            ? .system(size: 42, weight: .bold).monospacedDigit()
            : .custom("Fraunces-SemiBold", size: 42, relativeTo: .largeTitle)
    }

    static func verse(size: CGFloat) -> Font {
        .custom("AmiriQuran-Regular", size: size, relativeTo: .title2)
    }
}
