/** A `#rrggbb` colour with an opacity, as `#rrggbbaa`: for the web's CSS filters and gradients. */
export function colorWithOpacity(hex: string, opacity: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) throw new TypeError(`Not a #rrggbb colour: ${hex}`);
  const alpha = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
  return `${hex}${alpha.toString(16).padStart(2, '0')}`;
}
