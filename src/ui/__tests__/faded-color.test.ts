/**
 * The wake of a recitation keeps a share of the light of the word being said (D146): one role,
 * one light, and the share applied to it here (`fadedColor`).
 */
import { fadedColor, palette } from '../tokens';

describe('a colour faded to a share of its alpha', () => {
  it('takes down the alpha of a colour written with one', () => {
    expect(fadedColor('rgba(230, 174, 56, 0.5)', 0.4)).toBe('rgba(230, 174, 56, 0.2)');
  });

  it('gives a colour written without an alpha the share itself', () => {
    expect(fadedColor('rgb(230, 174, 56)', 0.15)).toBe('rgba(230, 174, 56, 0.15)');
  });

  it('fades a colour written in hexadecimal, with or without its alpha', () => {
    expect(fadedColor('#E6AE38', 0.5)).toBe('#E6AE3880');
    expect(fadedColor('#E6AE3880', 0.5)).toBe('#E6AE3840');
  });

  it('keeps the share inside its bounds, so no value is ever out of range', () => {
    expect(fadedColor('#E6AE38', 2)).toBe('#E6AE38ff');
    expect(fadedColor('#E6AE38', -1)).toBe('#E6AE3800');
  });

  it('gives back untouched what it cannot read: a role never turns into a broken value', () => {
    expect(fadedColor('transparent', 0.4)).toBe('transparent');
  });

  it('reads the light of the word recited in both appearances', () => {
    expect(fadedColor(palette.followNowLight.light, 0.4)).toBe('rgba(230, 174, 56, 0.4)');
    expect(fadedColor(palette.followNowLight.dark, 0.4)).toBe('rgba(247, 214, 140, 0.312)');
  });
});
