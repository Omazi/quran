// The names, colours and words the widgets share with the app (D80).
// Generated from the app by `npm run widgets:build` (src/features/widgets/swift-sources.ts):
// do not edit by hand. A test checks that it matches the app.

import SwiftUI

enum Shared {
    static let appGroup = "group.com.omazi.quran"
    static let folder = "widgets"
    static let snapshotFile = "snapshot.json"
    static let pictureFolder = "pictures"
    static let snapshotSchema = 1
    static let gardenKind = "JannatukGarden"
    static let verseKind = "JannatukVerse"
    static let verseMaxWordsSmall = 6
    static let verseMaxWordsMedium = 12
}

enum Palette {
    /// tokens › palette.heading
    static let ink = Tone(light: 0x1D2A23, dark: 0xF1EADB, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.muted
    static let inkSecondary = Tone(light: 0x4B5650, dark: 0xB5AEA0, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.earth
    static let skyInkSecondaryDay = Tone(light: 0x1D2A23, dark: 0xF1EADB, lightOpacity: 1, darkOpacity: 1)
    /// tokens › appColors.paper
    static let paper = Tone(light: 0xFBF7EC, dark: 0x1D1A16, lightOpacity: 1, darkOpacity: 1)
    /// tokens › appColors.ornament
    static let ornament = Tone(light: 0x86590F, dark: 0xD9A441, lightOpacity: 1, darkOpacity: 1)
    /// tokens › appColors.ornamentLine
    static let ornamentLine = Tone(light: 0xCE9A3C, dark: 0xD9A441, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.action
    static let action = Tone(light: 0x1F5C45, dark: 0x2E7A5B, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.onAction
    static let onAction = Tone(light: 0xFFFFFF, dark: 0xFFFFFF, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.water
    static let water = Tone(light: 0x17606F, dark: 0x6CCAD8, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.waterFill
    static let waterFill = Tone(light: 0x3FA7B5, dark: 0x4FB8C6, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.waterHighlight
    static let waterHighlight = Tone(light: 0x8BE3EE, dark: 0x8BE3EE, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.waterTrack
    static let waterTrack = Tone(light: 0x1D6B7B, dark: 0x6CCAD8, lightOpacity: 0.16, darkOpacity: 0.18)
    /// tokens › palette.drought
    static let drought = Tone(light: 0x7F4D18, dark: 0xE8B27A, lightOpacity: 1, darkOpacity: 1)
    /// tokens › palette.planGold
    static let planGold = Tone(light: 0xF6DC9C, dark: 0xF6DC9C, lightOpacity: 1, darkOpacity: 1)
}

enum Skies {
    /// tokens › storySkies.thirst
    static let thirst = SkyStops(light: [0x9DADC1, 0xD6CDC4, 0xEBDDC8, 0xEBDECB], dark: [0x26292D, 0x2F2E2B, 0x383530, 0x353330])
    /// tokens › storySkies.ash
    static let ash = SkyStops(light: [0xAEB5BE, 0xD6CEC5, 0xE4DDCF, 0xE9E0D2], dark: [0x1C1C1E, 0x232220, 0x282624, 0x262422])
    /// tokens › skyKeyframes 12:30 and 0:00
    static let fallback = SkyStops(light: [0x61A1D7, 0x9CC6E9, 0xF3EEE4, 0xF3EEE4], dark: [0x0A0F24, 0x151B3B, 0x2A2B4C, 0x2A2B4C])
}

enum NativeStrings {
    static let table: [String: [String: String]] = [
        "fr": [
            "gallery.gardenName": "Mon jardin",
            "gallery.gardenDescription": "Vois ton jardin sous le ciel de l’heure, tes pages du jour et ta série. Reprends ta lecture d’un geste.",
            "gallery.verseName": "Verset du jour",
            "gallery.verseDescription": "Lis un verset court chaque jour, dans l’écriture du mushaf.",
            "empty.title": "Ouvre Jannatuk",
            "empty.text": "pour créer ton jardin",
            "verse.kicker": "Verset du jour",
        ],
        "en": [
            "gallery.gardenName": "My Garden",
            "gallery.gardenDescription": "See your garden under the sky of the hour, today’s pages and your streak. Pick up your reading in one tap.",
            "gallery.verseName": "Verse of the Day",
            "gallery.verseDescription": "Read a short verse each day, in the script of the mushaf.",
            "empty.title": "Open Jannatuk",
            "empty.text": "to create your garden",
            "verse.kicker": "Verse of the Day",
        ],
        "ar": [
            "gallery.gardenName": "حديقتي",
            "gallery.gardenDescription": "شاهد حديقتك تحت سماء الساعة، وصفحات يومك وأيامك المتتالية. تابع قراءتك بلمسة.",
            "gallery.verseName": "آية اليوم",
            "gallery.verseDescription": "اقرأ آية قصيرة كل يوم، برسم المصحف.",
            "empty.title": "افتح جنتك",
            "empty.title_female": "افتحي جنتك",
            "empty.text": "لتُنشئ حديقتك",
            "empty.text_female": "لتُنشئي حديقتك",
            "verse.kicker": "آية اليوم",
        ],
    ]
}
