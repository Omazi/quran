/**
 * The downloads of the level gardens, one at a time (D162): a friend's page asked for the pack of
 * its level while the badges below asked for two others, and the three shared the network; the
 * garden on the screen waited for all. A model (what the 3D garden needs) goes before the packs
 * that wait (pictures): the garden on the screen comes first.
 */
export type DownloadKind = 'model' | 'pack';

export interface DownloadQueue {
  /** Runs `job` once the downloads before it are done; its result, or its error. */
  run<T>(kind: DownloadKind, job: () => Promise<T>): Promise<T>;
}

export function createDownloadQueue(): DownloadQueue {
  const waiting: { kind: DownloadKind; start: () => void }[] = [];
  let isBusy = false;

  const next = () => {
    if (isBusy) return;
    const at = waiting.findIndex((item) => item.kind === 'model');
    const [item] = waiting.splice(at === -1 ? 0 : at, 1);
    if (item === undefined) return;
    isBusy = true;
    item.start();
  };

  return {
    run<T>(kind: DownloadKind, job: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        waiting.push({
          kind,
          start: () => {
            job()
              .then(resolve, reject)
              .finally(() => {
                isBusy = false;
                next();
              });
          },
        });
        next();
      });
    },
  };
}
