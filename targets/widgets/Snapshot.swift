import Foundation

/// What the app leaves in the App Group for « Mon jardin » (src/features/widgets/widget-snapshot.ts).
/// The widget only reads it: every number and every word is the app's.
struct Snapshot: Decodable {
    let schema: Int
    let writtenAt: String
    let language: String
    let gender: String?
    let homeLink: String
    let pictures: [Picture]
    let days: [GardenDay]
    let sky: [SkySample]

    struct Picture: Decodable {
        let name: String
        let baseFile: String
        let waterFile: String?
    }

    struct GardenDay: Decodable {
        let date: String
        let kind: Kind
        let pagesRead: Int
        let goalPages: Int
        let picture: String?
        let isBare: Bool
        let sky: DaySky
        let readLink: String
        let text: Texts
    }

    enum Kind: String, Decodable {
        case start, growing, done, dry, dead, paused
    }

    enum DaySky: String, Decodable {
        case hour, thirst, ash
    }

    struct Texts: Decodable {
        let top: String
        let pages: String
        let gauge: String
        let caption: String
        let today: String
        let resume: String
        let action: String
        let hizb: String
        let note: String
        let lockDetail: String
        let ofGoal: String
        let standbyCount: String
        let standbyUnit: String
        let standbyPages: String
        let label: String
    }

    struct SkySample: Decodable {
        let at: TimeInterval
        let light: SkyColours
        let dark: SkyColours
        let stars: Double
        let night: Double
    }

    struct SkyColours: Decodable {
        let top: String
        let mid: String
        let low: String
        let night: Bool
    }
}

extension Snapshot {
    /// The garden of a calendar day, `yyyy-MM-dd` in the phone's calendar; past the forecast, its last day.
    func day(for date: Date, calendar: Calendar = .gregorianHere) -> GardenDay? {
        let key = Snapshot.dayKey(date, calendar: calendar)
        return days.first { $0.date == key } ?? (key > (days.last?.date ?? "") ? days.last : days.first)
    }

    /// The sky of the hour a moment falls in.
    func skySample(at date: Date) -> SkySample? {
        let seconds = date.timeIntervalSince1970
        return sky.last { $0.at <= seconds } ?? sky.first
    }

    func picture(named name: String?) -> Picture? {
        guard let name else { return nil }
        return pictures.first { $0.name == name }
    }

    static func dayKey(_ date: Date, calendar: Calendar) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}

extension Calendar {
    /// The app's days are Gregorian dates in the phone's time zone, whatever calendar the phone shows.
    static var gregorianHere: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        return calendar
    }
}
