import Foundation

/// The list of « Verset du jour », shipped with the widget (verses-of-the-day.json, built by the
/// app from its own data, D80). Arabic only; the reference and the line « Lire la page » in each
/// language of the app.
struct VerseList: Decodable {
    let status: String
    let verses: [Verse]

    struct Verse: Decodable {
        let key: String
        let text: String
        let words: Int
        let page: Int
        let link: String
        let reference: [String: String]
        let readPage: [String: String]
    }

    static let shipped: VerseList? = {
        guard let url = Bundle.main.url(forResource: "verses-of-the-day", withExtension: "json"),
              let data = try? Data(contentsOf: url)
        else { return nil }
        return try? JSONDecoder().decode(VerseList.self, from: data)
    }()

    /// The verse of a day for a size: the day's number in the year (1 on 1 January), minus one,
    /// modulo the verses short enough for that size. The app's `verseOfTheDay` does the same sum,
    /// and its tests fix the table both agree on (src/features/widgets).
    func verse(on date: Date, maxWords: Int, calendar: Calendar = .gregorianHere) -> Verse? {
        let candidates = verses.filter { $0.words <= maxWords }
        guard !candidates.isEmpty,
              let day = calendar.ordinality(of: .day, in: .year, for: date)
        else { return nil }
        return candidates[(day - 1) % candidates.count]
    }
}

extension VerseList.Verse {
    func referenceText(in language: WidgetLanguage) -> String {
        reference[language.code] ?? reference["fr"] ?? key
    }

    func readPageText(in language: WidgetLanguage) -> String {
        if language.isFemale, let female = readPage["\(language.code)_female"] { return female }
        return readPage[language.code] ?? readPage["fr"] ?? ""
    }
}
