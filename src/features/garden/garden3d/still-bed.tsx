import { memo, useId, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image,
  LinearGradient,
  Mask,
  Pattern,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { BED_MASKS } from './bed-masks.generated';
import type { FrameAnchor } from './camera-rig';

import type { Affine, BedScene } from './ground-bed';
import { stillBedDrawing, type DrawnColumn, type DrawnStop } from './still-bed-drawing';

export interface StillBedProps {
  /** The bed of the home at rest (`bedSceneOf`), whose horizon is this box's top. */
  readonly scene: BedScene;
  /** The frame the scene was made for (the stage frame of the garden at rest). */
  readonly frame: FrameAnchor;
  /**
   * Only within this polygon, in points of the view (`wallBelowBed`): the bed laid over the still
   * picture where the island's wall is under the bed's level.
   */
  readonly clip?: readonly (readonly [number, number])[];
  readonly testID?: string;
}

function matrixOf(t: Affine): string {
  return `matrix(${t.a} ${t.b} ${t.c} ${t.d} ${t.e} ${t.f})`;
}

function stopsOf(stops: readonly DrawnStop[]) {
  return stops.map((stop) => (
    <Stop
      key={stop.offset}
      offset={stop.offset}
      stopColor={stop.color}
      stopOpacity={stop.opacity}
    />
  ));
}

function Column({ id, column }: { id: string; column: DrawnColumn }) {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={column.height}>
      {stopsOf(column.stops)}
    </LinearGradient>
  );
}

/**
 * The lake's bed laid flat (D165, maquette « sol-nuit », direction A): what the home shows under
 * its still picture before the 3D garden, and under the 3D garden as its net (D159). The same
 * layers as the 3D bed (`bedColorAt`), from the same description: the profile from the horizon
 * down, the glow under the moon, the light and the shade of the relief (the masks baked by
 * tools/ground-bed/make_bed.py, as patterns in the tile's frame mapped to the screen), the
 * island's contact shadow, the haze. Fills its box, whose top is the horizon. Decorative.
 */
export const StillBed = memo(function StillBed({
  scene,
  frame,
  clip,
  testID = 'still-bed',
}: StillBedProps) {
  const drawing = useMemo(() => stillBedDrawing(scene, frame), [scene, frame]);
  // Each drawing names its own gradients: on the web they are elements of one page.
  const key = useId().replace(/[^A-Za-z0-9]/g, '');
  const id = (name: string) => `bed-${name}-${key}`;
  const url = (name: string) => `url(#${id(name)})`;
  const { width, height, tile, glow, light, shade, contact } = drawing;
  const masks = BED_MASKS[scene.kind];
  const box = { x: 0, y: 0, width, height };
  const ellipse = `translate(${glow.cx} ${glow.cy}) scale(${glow.rx} ${glow.ry}) translate(${-glow.cx} ${-glow.cy})`;
  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      <Defs>
        {clip === undefined ? null : (
          <ClipPath id={id('clip')}>
            <Polygon points={clip.map(([x, y]) => `${x},${y - scene.horizonY}`).join(' ')} />
          </ClipPath>
        )}
        <Column id={id('base')} column={drawing.base} />
        <Column id={id('haze')} column={drawing.haze} />
        <Column id={id('light-fade')} column={light.fade} />
        <Column id={id('shade-fade')} column={shade.fade} />
        <RadialGradient
          id={id('glow')}
          gradientUnits="userSpaceOnUse"
          cx={glow.cx}
          cy={glow.cy}
          r={1}
          gradientTransform={ellipse}
        >
          {stopsOf(glow.stops)}
        </RadialGradient>
        <RadialGradient
          id={id('dim')}
          gradientUnits="userSpaceOnUse"
          cx={glow.cx}
          cy={glow.cy}
          r={1}
          gradientTransform={ellipse}
        >
          {stopsOf(light.dim)}
        </RadialGradient>
        <Pattern
          id={id('lit')}
          patternUnits="userSpaceOnUse"
          width={tile.size}
          height={tile.size}
          patternTransform={matrixOf(tile.transform)}
        >
          <Image href={masks.lit} width={tile.size} height={tile.size} preserveAspectRatio="none" />
        </Pattern>
        <Pattern
          id={id('shade')}
          patternUnits="userSpaceOnUse"
          width={tile.size}
          height={tile.size}
          patternTransform={matrixOf(tile.transform)}
        >
          <Image
            href={masks.shade}
            width={tile.size}
            height={tile.size}
            preserveAspectRatio="none"
          />
        </Pattern>
        <Mask id={id('lit-mask')} maskUnits="userSpaceOnUse" {...box}>
          <Rect {...box} fill={url('lit')} />
          <Rect {...box} fill={url('light-fade')} />
          <Rect {...box} fill={url('dim')} />
        </Mask>
        <Mask id={id('shade-mask')} maskUnits="userSpaceOnUse" {...box}>
          <Rect {...box} fill={url('shade')} />
          <Rect {...box} fill={url('shade-fade')} />
        </Mask>
        {contact.pieces.map((piece, index) =>
          piece.kind === 'inside' ? null : piece.kind === 'edge' ? (
            <LinearGradient
              key={index}
              id={id(`contact-${index}`)}
              gradientUnits="userSpaceOnUse"
              x1={piece.from[0]}
              y1={piece.from[1]}
              x2={piece.to[0]}
              y2={piece.to[1]}
            >
              {stopsOf(contact.stops)}
            </LinearGradient>
          ) : (
            <RadialGradient
              key={index}
              id={id(`contact-${index}`)}
              gradientUnits="userSpaceOnUse"
              cx={piece.cx}
              cy={piece.cy}
              r={contact.reach}
            >
              {stopsOf(contact.stops)}
            </RadialGradient>
          ),
        )}
      </Defs>
      <G clipPath={clip === undefined ? undefined : url('clip')}>
        <Rect {...box} fill={url('base')} />
        <Rect {...box} fill={url('glow')} />
        <Rect
          {...box}
          fill={light.color}
          opacity={light.opacity}
          mask={url('lit-mask')}
          testID="still-bed-light"
        />
        <Rect
          {...box}
          fill={shade.color}
          opacity={shade.opacity}
          mask={url('shade-mask')}
          testID="still-bed-shade"
        />
        <G transform={matrixOf(contact.transform)}>
          {contact.pieces.map((piece, index) => (
            <Rect
              key={index}
              x={piece.x}
              y={piece.y}
              width={piece.width}
              height={piece.height}
              fill={piece.kind === 'inside' ? contact.color : url(`contact-${index}`)}
              opacity={piece.kind === 'inside' ? (contact.stops[0]?.opacity ?? 0) : undefined}
            />
          ))}
        </G>
        <Rect {...box} fill={url('haze')} />
      </G>
    </Svg>
  );
});
