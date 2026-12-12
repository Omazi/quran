// Written by tools/launch-clouds/make_clouds.py: do not edit by hand.

/** The clouds of the entrance, baked at these thresholds of their opening (D149). */
export const CLOUD_THRESHOLDS: readonly number[] = [
  -0.12, -0.0467, 0.0267, 0.1, 0.1733, 0.2467, 0.32, 0.3933, 0.4667, 0.54, 0.6133, 0.6867, 0.76,
  0.8333, 0.9067, 0.98,
];

/** The width of the edge of a cloud that opens, in the units of the thresholds. */
export const CLOUD_EDGE = 0.12;

/** The size the clouds were drawn at, in points (the mockup's screen). */
export const CLOUD_SIZE = { width: 402, height: 874 } as const;

/** One picture per threshold, by the theme of the sky. */
export const CLOUD_FRAMES = {
  day: [
    require('../../../assets/images/launch/clouds/day-00.webp') as number,
    require('../../../assets/images/launch/clouds/day-01.webp') as number,
    require('../../../assets/images/launch/clouds/day-02.webp') as number,
    require('../../../assets/images/launch/clouds/day-03.webp') as number,
    require('../../../assets/images/launch/clouds/day-04.webp') as number,
    require('../../../assets/images/launch/clouds/day-05.webp') as number,
    require('../../../assets/images/launch/clouds/day-06.webp') as number,
    require('../../../assets/images/launch/clouds/day-07.webp') as number,
    require('../../../assets/images/launch/clouds/day-08.webp') as number,
    require('../../../assets/images/launch/clouds/day-09.webp') as number,
    require('../../../assets/images/launch/clouds/day-10.webp') as number,
    require('../../../assets/images/launch/clouds/day-11.webp') as number,
    require('../../../assets/images/launch/clouds/day-12.webp') as number,
    require('../../../assets/images/launch/clouds/day-13.webp') as number,
    require('../../../assets/images/launch/clouds/day-14.webp') as number,
    require('../../../assets/images/launch/clouds/day-15.webp') as number,
  ],
  night: [
    require('../../../assets/images/launch/clouds/night-00.webp') as number,
    require('../../../assets/images/launch/clouds/night-01.webp') as number,
    require('../../../assets/images/launch/clouds/night-02.webp') as number,
    require('../../../assets/images/launch/clouds/night-03.webp') as number,
    require('../../../assets/images/launch/clouds/night-04.webp') as number,
    require('../../../assets/images/launch/clouds/night-05.webp') as number,
    require('../../../assets/images/launch/clouds/night-06.webp') as number,
    require('../../../assets/images/launch/clouds/night-07.webp') as number,
    require('../../../assets/images/launch/clouds/night-08.webp') as number,
    require('../../../assets/images/launch/clouds/night-09.webp') as number,
    require('../../../assets/images/launch/clouds/night-10.webp') as number,
    require('../../../assets/images/launch/clouds/night-11.webp') as number,
    require('../../../assets/images/launch/clouds/night-12.webp') as number,
    require('../../../assets/images/launch/clouds/night-13.webp') as number,
    require('../../../assets/images/launch/clouds/night-14.webp') as number,
    require('../../../assets/images/launch/clouds/night-15.webp') as number,
  ],
} as const;
