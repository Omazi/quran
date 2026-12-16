// Written by tools/ground-bed/make_bed.py: do not edit by hand.

/**
 * The light and the shade of the lake bed's tiles, worked out for the camera at rest and the moon
 * on the right (D165): grey levels the flat ground lays as luminance masks.
 */
export const BED_MASKS = {
  bare: {
    lit: require('../../../../assets/images/ground/bare-lit.png') as number,
    shade: require('../../../../assets/images/ground/bare-shade.png') as number,
  },
  dry: {
    lit: require('../../../../assets/images/ground/dry-lit.png') as number,
    shade: require('../../../../assets/images/ground/dry-shade.png') as number,
  },
} as const;
