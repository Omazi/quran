/**
 * The widgets of Jannatuk (D80, docs/DECISIONS.md): « Mon jardin » and « Verset du jour ». The
 * app writes, the widgets read: these are the names both sides agree on. The Swift side
 * (targets/widgets/Shared.swift) repeats each of them, and a test checks that it does.
 */

/** The App Group shared by the app and its widget extension: `group.` + the app's identifier. */
export const WIDGET_APP_GROUP = 'group.com.omazi.quran';

/** The folder of the App Group container the widgets read. */
export const WIDGET_FOLDER = 'widgets';
/** The snapshot of the app's state, inside that folder. */
export const WIDGET_SNAPSHOT_FILE = 'snapshot.json';
/** The pictures of the garden, inside that folder (`<name>.webp`). */
export const WIDGET_PICTURE_FOLDER = 'pictures';

/** The version of the snapshot's shape: the widget ignores a snapshot of another version. */
export const WIDGET_SNAPSHOT_SCHEMA = 1;

/** The `kind` of each widget, as WidgetKit names it (`reloadTimelines(ofKind:)`). */
export const WIDGET_KINDS = {
  garden: 'JannatukGarden',
  verse: 'JannatukVerse',
} as const;

/**
 * Days of garden written ahead, today included: today and the 21 days that follow (D80). The
 * widget stays right without the app for three weeks: the drought moves on by itself, day after
 * day, until the dead earth (14 days), and a little beyond.
 */
export const WIDGET_FORECAST_DAYS = 21;

/** The sky of the hour, written hour by hour for as long as the garden days (D80). */
export const WIDGET_SKY_HOURS = (WIDGET_FORECAST_DAYS + 1) * 24;

/**
 * The longest verse each size shows, in words (recommandation.md, « Verset du jour »): a verse is
 * always whole, never cut, so a size only draws among the verses that fit it.
 */
export const VERSE_MAX_WORDS = { small: 6, medium: 12 } as const;

/**
 * The least time between two snapshots written while the person reads (D80): a page counted
 * writes at most once every two minutes; leaving the reader, the goal reached and going to the
 * background write at once.
 */
export const WIDGET_WRITE_INTERVAL_MS = 2 * 60_000;

/** Added to every link a widget opens, so that the app can tell where the person came from. */
export const WIDGET_LINK_SOURCE = 'widget';
