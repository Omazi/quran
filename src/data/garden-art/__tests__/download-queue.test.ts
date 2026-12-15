import { createDownloadQueue } from '../download-queue';

/** A job that ends when the test says so. */
function deferred(name: string, log: string[]) {
  let end: () => void = () => undefined;
  const job = () =>
    new Promise<string>((resolve) => {
      log.push(`start ${name}`);
      end = () => resolve(name);
    });
  return { job, end: () => end() };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('createDownloadQueue', () => {
  it('downloads one file at a time', async () => {
    const log: string[] = [];
    const queue = createDownloadQueue();
    const a = deferred('pack 2', log);
    const b = deferred('pack 3', log);
    const first = queue.run('pack', a.job);
    const second = queue.run('pack', b.job);
    await flush();
    expect(log).toEqual(['start pack 2']);
    a.end();
    await expect(first).resolves.toBe('pack 2');
    await flush();
    expect(log).toEqual(['start pack 2', 'start pack 3']);
    b.end();
    await expect(second).resolves.toBe('pack 3');
  });

  it('lets a model asked for go before the packs that wait (the 3D garden first)', async () => {
    const log: string[] = [];
    const queue = createDownloadQueue();
    const running = deferred('pack 2', log);
    const waiting = deferred('pack 3', log);
    const model = deferred('model 4', log);
    void queue.run('pack', running.job);
    void queue.run('pack', waiting.job);
    void queue.run('model', model.job);
    await flush();
    running.end();
    await flush();
    expect(log).toEqual(['start pack 2', 'start model 4']);
    model.end();
    await flush();
    expect(log).toEqual(['start pack 2', 'start model 4', 'start pack 3']);
  });

  it('goes on after a download that failed', async () => {
    const queue = createDownloadQueue();
    const failed = queue.run('model', async () => {
      throw new Error('offline');
    });
    const next = queue.run('model', async () => 'next');
    await expect(failed).rejects.toThrow('offline');
    await expect(next).resolves.toBe('next');
  });
});
