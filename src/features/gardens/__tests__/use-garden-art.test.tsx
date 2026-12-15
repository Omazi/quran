import { act, renderHook } from '@testing-library/react-native';

import type { GardenArtFiles, GardenModelFiles } from '@/data/garden-art';
import { LEVEL_1_ART } from '@/features/garden';

import { useGardenArt } from '../use-garden-art';

const MODEL_KEY = 'level-3-model-2d1c3791';

function modelOf(level: number): GardenModelFiles {
  return { level, modelKey: MODEL_KEY, modelBytes: async () => new ArrayBuffer(4) };
}

function packOf(level: number): GardenArtFiles {
  return {
    ...modelOf(level),
    revision: '5f3579e7',
    index: {
      level,
      style: 'waterside-orchard',
      size: { width: 1170, height: 816 },
      base: ['h00-f0'],
      water: [],
      sprites: {},
    },
    uri: (path) => `file:///${level}/${path}`,
  };
}

/** A load the test ends: `resolve` or `reject`. */
function pending<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const load = jest.fn(
    () =>
      new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      }),
  );
  return { load, resolve: (value: T) => resolve(value), reject: (e: Error) => reject(e) };
}

const never = <T,>() => jest.fn(() => new Promise<T>(() => undefined));
const noPack = () => jest.fn(async () => null);

describe('useGardenArt (D162: never another garden in the place of the right one)', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('draws the first garden with the art in the app, without loading anything', async () => {
    const loadModel = jest.fn();
    const { result } = await renderHook(() => useGardenArt('fountain-courtyard', { loadModel }));
    expect(result.current).toEqual({ status: 'ready', art: LEVEL_1_ART, hasPictures: true });
    expect(loadModel).not.toHaveBeenCalled();
  });

  it('draws a friend who hides their level (null) with the first garden', async () => {
    const { result } = await renderHook(() => useGardenArt(null, { loadModel: jest.fn() }));
    expect(result.current.art).toBe(LEVEL_1_ART);
  });

  it('gives no art at all while the garden of a level is not there: never the first garden', async () => {
    const model = pending<GardenModelFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        need: 'model',
        loadModel: model.load,
        installedPack: noPack(),
      }),
    );
    expect(result.current).toEqual({ status: 'loading', art: null });
    expect(model.load).toHaveBeenCalledWith(3);
  });

  it('gives the 3D garden of the level as soon as its model is there', async () => {
    const model = pending<GardenModelFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        need: 'model',
        loadModel: model.load,
        installedPack: noPack(),
      }),
    );
    await act(async () => model.resolve(modelOf(3)));
    expect(result.current.status).toBe('ready');
    if (result.current.status !== 'ready') return;
    expect(result.current.hasPictures).toBe(false);
    expect(result.current.art).not.toBe(LEVEL_1_ART);
    expect(result.current.art.modelKey).toBe(MODEL_KEY);
    expect(result.current.art.images.base.size).toBe(0);
    expect(result.current.art.base('h00-f0')).toBeUndefined();
  });

  it('takes the pictures of a pack already on the phone, without downloading the model', async () => {
    const loadModel = jest.fn();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        need: 'model',
        loadModel,
        installedPack: jest.fn(async () => packOf(3)),
      }),
    );
    await act(async () => undefined);
    expect(result.current.status === 'ready' && result.current.hasPictures).toBe(true);
    expect(loadModel).not.toHaveBeenCalled();
  });

  it('says when the garden cannot come, and tries again when asked', async () => {
    const first = pending<GardenModelFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('night-garden', {
        need: 'model',
        loadModel: first.load,
        installedPack: noPack(),
      }),
    );
    await act(async () => first.reject(new Error('offline')));
    expect(result.current.status).toBe('unavailable');
    expect(result.current.art).toBeNull();
    if (result.current.status !== 'unavailable') return;
    const retry = result.current.retry;
    await act(async () => retry());
    expect(result.current.status).toBe('loading');
    expect(first.load).toHaveBeenCalledTimes(2);
    await act(async () => first.resolve(modelOf(7)));
    expect(result.current.status).toBe('ready');
  });

  it('for a thumbnail: its pictures alone, never the model', async () => {
    const loadModel = jest.fn();
    const pack = pending<GardenArtFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', { need: 'pictures', loadModel, loadPack: pack.load }),
    );
    expect(result.current.status).toBe('loading');
    await act(async () => pack.resolve(packOf(3)));
    expect(result.current.status === 'ready' && result.current.hasPictures).toBe(true);
    expect(loadModel).not.toHaveBeenCalled();
  });

  it('for a card: the pictures already on the phone, or none, without downloading anything', async () => {
    const loadPack = jest.fn();
    const loadModel = jest.fn();
    const absent = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        need: 'pictures-on-device',
        loadPack,
        loadModel,
        installedPack: noPack(),
      }),
    );
    await act(async () => undefined);
    expect(absent.result.current.status).toBe('unavailable');
    const present = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        need: 'pictures-on-device',
        loadPack,
        loadModel,
        installedPack: jest.fn(async () => packOf(3)),
      }),
    );
    await act(async () => undefined);
    expect(present.result.current.status === 'ready' && present.result.current.hasPictures).toBe(
      true,
    );
    expect(loadPack).not.toHaveBeenCalled();
    expect(loadModel).not.toHaveBeenCalled();
  });

  it('for both: the 3D garden first, its pictures once its pack is there', async () => {
    const model = pending<GardenModelFiles>();
    const pack = pending<GardenArtFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', { loadModel: model.load, loadPack: pack.load }),
    );
    expect(result.current.status).toBe('loading');
    await act(async () => model.resolve(modelOf(3)));
    expect(result.current.status === 'ready' && !result.current.hasPictures).toBe(true);
    const modelArt = result.current.art;
    await act(async () => pack.resolve(packOf(3)));
    expect(result.current.status === 'ready' && result.current.hasPictures).toBe(true);
    // The same model: the 3D garden on the screen is not read again.
    expect(result.current.art?.modelKey).toBe(modelArt?.modelKey);
    expect(result.current.art?.key).toBe('level-3-5f3579e7');
  });

  it('for both: keeps the 3D garden when its pack cannot come', async () => {
    const model = pending<GardenModelFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', {
        loadModel: model.load,
        loadPack: jest.fn(() => Promise.reject(new Error('offline'))),
      }),
    );
    await act(async () => model.resolve(modelOf(3)));
    expect(result.current.status === 'ready' && !result.current.hasPictures).toBe(true);
  });

  it('forgets the art of a level for another level: never the garden of the level before', async () => {
    const { result, rerender } = await renderHook(
      ({ style }: { style: 'oasis' | 'waterside-orchard' }) =>
        useGardenArt(style, {
          need: 'model',
          loadModel: style === 'oasis' ? jest.fn(async () => modelOf(2)) : never(),
          installedPack: noPack(),
        }),
      { initialProps: { style: 'oasis' } },
    );
    await act(async () => undefined);
    expect(result.current.status).toBe('ready');
    await rerender({ style: 'waterside-orchard' });
    expect(result.current).toEqual({ status: 'loading', art: null });
  });

  it('for a thumbnail: the thumbnails of the app at once, nothing loaded (D163)', async () => {
    const loadModel = jest.fn();
    const loadPack = jest.fn();
    const installedPack = jest.fn();
    const { result } = await renderHook(() =>
      useGardenArt('mountain-garden', { need: 'thumbnail', loadModel, loadPack, installedPack }),
    );
    expect(result.current.status === 'ready' && result.current.hasPictures).toBe(true);
    expect(result.current.art?.key).toBe('level-4-thumbs');
    expect([loadModel, loadPack, installedPack].map((load) => load.mock.calls.length)).toEqual([
      0, 0, 0,
    ]);
  });

  it('gives the thumbnails as pictures while only the model is there (D163: the shared image)', async () => {
    const model = pending<GardenModelFiles>();
    const { result } = await renderHook(() =>
      useGardenArt('waterside-orchard', { loadModel: model.load, loadPack: never() }),
    );
    await act(async () => model.resolve(modelOf(3)));
    expect(result.current.status === 'ready' && result.current.pictureArt?.key).toBe(
      'level-3-thumbs',
    );
  });
});
