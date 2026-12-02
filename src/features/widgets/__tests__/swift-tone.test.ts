import { swiftTone } from '../swift-sources';

describe('swiftTone, a colour of the tokens written for the widget', () => {
  it('writes an opaque colour as its hex, at full opacity', () => {
    expect(swiftTone({ light: '#1d6b7b', dark: '#6CCAD8' })).toBe(
      'Tone(light: 0x1D6B7B, dark: 0x6CCAD8, lightOpacity: 1, darkOpacity: 1)',
    );
  });

  it('keeps the transparency of a translucent colour (the water track, D88)', () => {
    expect(
      swiftTone({ light: 'rgba(29, 107, 123, 0.16)', dark: 'rgba(108, 202, 216, 0.18)' }),
    ).toBe('Tone(light: 0x1D6B7B, dark: 0x6CCAD8, lightOpacity: 0.16, darkOpacity: 0.18)');
  });

  it('refuses what it cannot read', () => {
    expect(() => swiftTone({ light: 'teal', dark: '#000000' })).toThrow(RangeError);
  });
});
