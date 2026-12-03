import { RETAINED_RECITERS } from '@/domain/audio';
import { reciterSealArtworkSvg } from '@/ui';

import { RECITER_SEALS } from '../reciter-seals';

/**
 * The lock screen's artwork of each voice (D103, finishings of 3 December): the SVG drawn by the
 * code, committed in assets/recitations/seals/, then the PNG made from it by
 * tools/recitation-assets/build.mjs, which writes the SVG's fingerprint in manifest.json.
 *
 *   UPDATE_SEAL_ARTWORK=1 npx jest seal-artwork   writes the SVG files again
 *   node tools/recitation-assets/build.mjs        makes the PNG files and the manifest
 */
// The project compiles without Node's type definitions: the functions needed are typed here.
type Bytes = Uint8Array;
const { existsSync, readFileSync, writeFileSync } = jest.requireActual<{
  existsSync: (path: string) => boolean;
  readFileSync: { (path: string, encoding: 'utf8'): string; (path: string): Bytes };
  writeFileSync: (path: string, data: string) => void;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');
const { createHash } = jest.requireActual<{
  createHash: (algorithm: 'sha256') => {
    update: (data: string | Bytes) => { digest: (encoding: 'hex') => string };
  };
}>('node:crypto');
declare const process: { env: Record<string, string | undefined> };

const FOLDER = resolve(expect.getState().testPath ?? '', '../../../../../assets/recitations/seals');
const sha256 = (data: string | Bytes) => createHash('sha256').update(data).digest('hex');

describe('the seal on the lock screen, as a picture', () => {
  const manifest = JSON.parse(readFileSync(resolve(FOLDER, 'manifest.json'), 'utf8')) as Record<
    string,
    { svgSha256: string; pngSha256: string }
  >;

  it.each(RETAINED_RECITERS.map((reciter) => reciter.id))(
    '%s: SVG and PNG are up to date',
    (id) => {
      const { points, step } = RECITER_SEALS[id];
      const svg = reciterSealArtworkSvg(points, step);
      const svgFile = resolve(FOLDER, `${id}.svg`);
      if (process.env.UPDATE_SEAL_ARTWORK === '1') writeFileSync(svgFile, svg);
      expect(readFileSync(svgFile, 'utf8')).toBe(svg);
      const pngFile = resolve(FOLDER, `${id}.png`);
      expect(existsSync(pngFile)).toBe(true);
      expect(manifest[id]).toEqual({
        svgSha256: sha256(svg),
        pngSha256: sha256(readFileSync(pngFile)),
      });
    },
  );

  it('draws each voice with its own star, on the deep water to the edges', () => {
    const svg = reciterSealArtworkSvg(8, 3);
    expect(svg).toContain('width="600" height="600"');
    expect(svg).toContain('<rect x="-50" y="-50" width="100" height="100" fill="url(#light)"/>');
    expect(svg).not.toBe(reciterSealArtworkSvg(10, 3));
  });
});
