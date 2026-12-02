import WidgetKit

/// One moment of « Mon jardin »: the garden of that day under the sky of that hour.
struct GardenEntry: TimelineEntry {
    let date: Date
    /// Nil before the app has written anything: the widget asks to open the app.
    let snapshot: Snapshot?
    let day: Snapshot.GardenDay?
    let sky: Snapshot.SkySample?
    /// The widget gallery's preview: made-up data, never the person's.
    var isPreview = false
}

/// The program handed to the system (recommandation.md section 6): every hour of the next two
/// days (the sky changes) and every midnight (the gauge empties, the drought moves on). It is
/// read from the snapshot, which holds 21 days: when it runs out the system asks again, and the
/// next program comes from the same snapshot, without the app. The app asks for a new one after
/// each page counted.
struct GardenProvider: TimelineProvider {
    private static let hoursAhead = 48

    func placeholder(in context: Context) -> GardenEntry {
        GardenEntry(date: .now, snapshot: nil, day: nil, sky: nil, isPreview: true)
    }

    func getSnapshot(in context: Context, completion: @escaping (GardenEntry) -> Void) {
        completion(entry(at: .now, snapshot: SharedStore.snapshot(), isPreview: context.isPreview))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<GardenEntry>) -> Void) {
        let snapshot = SharedStore.snapshot()
        let now = Date.now
        guard let snapshot else {
            // Nothing written yet: the app writes, then asks for a new program itself.
            completion(Timeline(entries: [entry(at: now, snapshot: nil)], policy: .never))
            return
        }
        let calendar = Calendar.gregorianHere
        var moments: Set<Date> = [now]
        let hour = calendar.dateInterval(of: .hour, for: now)?.start ?? now
        for offset in 1...Self.hoursAhead {
            if let date = calendar.date(byAdding: .hour, value: offset, to: hour) { moments.insert(date) }
        }
        let midnight = calendar.startOfDay(for: now)
        for offset in 1...2 {
            if let date = calendar.date(byAdding: .day, value: offset, to: midnight) { moments.insert(date) }
        }
        let entries = moments.sorted().map { entry(at: $0, snapshot: snapshot) }
        completion(Timeline(entries: entries, policy: .atEnd))
    }

    private func entry(at date: Date, snapshot: Snapshot?, isPreview: Bool = false) -> GardenEntry {
        GardenEntry(
            date: date,
            snapshot: snapshot,
            day: snapshot?.day(for: date),
            sky: snapshot?.skySample(at: date),
            isPreview: isPreview && snapshot == nil
        )
    }
}
