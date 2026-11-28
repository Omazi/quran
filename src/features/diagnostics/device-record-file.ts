import { File, Paths } from 'expo-file-system';

import type { RecordFile } from './record-file';

/**
 * The record on the phone: a small file in the app's document folder, written and read
 * synchronously (see record-file.ts). Also the journal of the session (`last-session.json`,
 * session-journal.ts). It stays on the phone; the person is the only one who can
 * send it anywhere.
 */
export function createDeviceRecordFile(name = 'last-closure.json'): RecordFile {
  const open = () => new File(Paths.document, name);
  return {
    read: () => {
      const file = open();
      return file.exists ? file.textSync() : null;
    },
    write: (text) => {
      const file = open();
      if (!file.exists) file.create();
      file.writeSync(text);
    },
    remove: () => {
      const file = open();
      if (file.exists) file.delete();
    },
  };
}
