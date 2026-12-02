import SwiftUI

/// The language the widgets speak: the app's (written in the snapshot), else the first language of
/// the phone the app supports, else French: the app's own rule (src/i18n, `resolveLanguage`).
struct WidgetLanguage {
    let code: String
    let isFemale: Bool

    static let supported = ["fr", "en", "ar"]

    init(snapshot: Snapshot?) {
        if let language = snapshot?.language, Self.supported.contains(language) {
            code = language
        } else {
            let device = Locale.preferredLanguages.lazy
                .map { String($0.prefix(2)) }
                .first { Self.supported.contains($0) }
            code = device ?? "fr"
        }
        isFemale = snapshot?.gender == "female"
    }

    var isRightToLeft: Bool { code == "ar" }
    var layoutDirection: LayoutDirection { isRightToLeft ? .rightToLeft : .leftToRight }
    var locale: Locale { Locale(identifier: code) }

    /// One of the few words shown without a snapshot (Generated.swift, from the locale files).
    func text(_ key: String) -> String {
        let table = NativeStrings.table[code] ?? NativeStrings.table["fr"] ?? [:]
        if isFemale, let female = table["\(key)_female"] { return female }
        return table[key] ?? NativeStrings.table["fr"]?[key] ?? ""
    }
}

extension View {
    /// The snapshot's language and its writing direction, whatever the phone's.
    func speaking(_ language: WidgetLanguage) -> some View {
        environment(\.layoutDirection, language.layoutDirection)
            .environment(\.locale, language.locale)
    }
}
