/**
 * The App Group container the app shares with its widgets (D80): the app writes the snapshot and
 * the garden's pictures there, then asks WidgetKit to draw the widgets again. The widgets only
 * read. Nothing leaves the phone, and nothing in it is private beyond what the home screen shows.
 *
 * - Files: expo-file-system (`Paths.appleSharedContainers`, which reads the app's App Group
 *   entitlement). Without it (Android, the web, a build without the entitlement) there is no
 *   container, and the writer does nothing.
 * - Redraw: the app's own native module `WidgetBridge` (modules/widget-bridge), which calls
 *   `WidgetCenter.shared.reloadTimelines(ofKind:)`. Read as an optional native module, so that
 *   no screen fails where it is absent (Android, the web, Expo Go).
 */
import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';

/** A picture to put in the container: its file name there, and where the app has it now. */
export interface WidgetPictureCopy {
  readonly file: string;
  readonly sourceUri: string;
}

export interface WidgetFiles {
  /** Whether this phone and this build have the container. */
  isAvailable(): boolean;
  /**
   * Writes the snapshot (whole or not at all: written aside, then moved over the old one) and the
   * pictures it names, then removes the pictures no snapshot names any more.
   */
  write(snapshotJson: string, pictures: readonly WidgetPictureCopy[]): Promise<void>;
  /** Asks WidgetKit to draw these widgets again (or all of them). */
  reload(kind?: string): void;
}

interface NativeWidgetBridge {
  reload(kind: string | null): void;
}

export interface AppGroupNames {
  readonly group: string;
  readonly folder: string;
  readonly snapshotFile: string;
  readonly pictureFolder: string;
}

/** A file name the app made: letters, digits, dashes and one extension, nothing that climbs out. */
const SAFE_FILE = /^[A-Za-z0-9][A-Za-z0-9-]*\.(webp|json)$/;

export function createAppGroupFiles(names: AppGroupNames): WidgetFiles {
  const container = (): Directory | null => Paths.appleSharedContainers?.[names.group] ?? null;
  return {
    isAvailable: () => container() !== null,
    async write(snapshotJson, pictures) {
      const root = container();
      if (root === null) return;
      const folder = new Directory(root, names.folder);
      const pictureFolder = new Directory(folder, names.pictureFolder);
      if (!pictureFolder.exists) pictureFolder.create({ intermediates: true });

      const wanted = new Set<string>();
      for (const picture of pictures) {
        if (!SAFE_FILE.test(picture.file))
          throw new RangeError(`Unexpected picture name: ${picture.file}`);
        wanted.add(picture.file);
        const target = new File(pictureFolder, picture.file);
        // A name is one picture of one garden art: a file already there is the same picture.
        if (!target.exists) await new File(picture.sourceUri).copy(target);
      }

      const aside = new File(folder, `${names.snapshotFile}.new`);
      if (aside.exists) aside.delete();
      aside.create();
      await aside.write(snapshotJson);
      await aside.move(new File(folder, names.snapshotFile), { overwrite: true });

      for (const entry of pictureFolder.list()) {
        if (entry instanceof File && !wanted.has(entry.name)) entry.delete();
      }
    },
    reload(kind) {
      requireOptionalNativeModule<NativeWidgetBridge>('WidgetBridge')?.reload(kind ?? null);
    },
  };
}
