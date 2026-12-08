import { useRef } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useCompetingGestures,
  usePanGesture,
  type PanGestureEvent,
} from 'react-native-gesture-handler';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

import { getWritingDirection } from '../direction';
import { canalColors, canalShape } from '../tokens';
import { useAppearance, useColorValues } from '../use-colors';
import { AppText } from './app-text';

/** One slab of the canal: a day (or a month), its pages, and what is written under it. */
export interface CanalSlot {
  readonly key: string;
  /** Pages read: the width of the water. */
  readonly pages: number;
  /** A day after today: no water, never held. */
  readonly isFuture: boolean;
  /** The letter of the day under the slab (« L »), or nothing for a slab left unlabelled. */
  readonly caption?: string;
  /** The pages written under the letter (« 10 »), or nothing. */
  readonly value?: string;
}

export interface WaterCanalProps {
  readonly slots: readonly CanalSlot[];
  /** The width the canal is drawn at: the width of the page between its margins. */
  readonly width: number;
  /** The slab of today: the water stops at its drop. Null when today is past the canal's end. */
  readonly todayIndex: number | null;
  /** The best day, marked with the gold star; null when nothing was read. */
  readonly bestIndex: number | null;
  /** The slab held (the finger on it, or VoiceOver on it); null: today, as at rest. */
  readonly selectedIndex: number | null;
  /** Called each time the finger reaches another slab, and with null when it lifts. */
  readonly onSelect: (index: number | null) => void;
  readonly accessibilityLabel: string;
  /** What VoiceOver says of the slab held, or of today. */
  readonly accessibilityValue: string;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

/** The slab under a point of the canal, counted from the leading edge (the right in Arabic). */
export function slotAt(x: number, width: number, count: number, isRightToLeft: boolean): number {
  if (count <= 0 || width <= 0) return 0;
  const fromLeft = Math.floor((x / width) * count);
  const clamped = Math.max(0, Math.min(count - 1, fromLeft));
  return isRightToLeft ? count - 1 - clamped : clamped;
}

/**
 * Half the width of each day's water: the fullest day fills the channel between its banks, a day
 * with a page keeps at least a thread, a day without a page has none (the mockup's `half`).
 */
export function waterHalfWidths(pages: readonly number[]): number[] {
  const most = Math.max(0, ...pages);
  const inner = canalShape.height - 2 * canalShape.coping;
  return pages.map((count) =>
    count <= 0 || most <= 0
      ? 0
      : Math.max(
          canalShape.minHalfWidth,
          Math.pow(count / most, canalShape.widthExponent) * (inner / 2 - 1),
        ),
  );
}

/** The eight-pointed star of the badges, as a path around a centre. */
function starPath(cx: number, cy: number, radius: number): string {
  const points = 16;
  let path = '';
  for (let index = 0; index < points; index += 1) {
    const angle = (Math.PI / 8) * index - Math.PI / 2;
    const r = index % 2 === 0 ? radius : radius * canalShape.starInner;
    path += `${index === 0 ? 'M' : 'L'}${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }
  return `${path}Z`;
}

/**
 * The outline of the water from the start of the canal to `end`: each slab flat between its joints,
 * flowing smoothly into the next (the mockup's `canal`), mirrored by `toX` in Arabic.
 */
function waterPath(
  halves: readonly number[],
  column: number,
  end: number,
  toX: (x: number) => number,
): { readonly outline: string; readonly surface: string } {
  const centre = canalShape.height / 2;
  const points: [number, number][] = [];
  halves.forEach((half, index) => {
    const start = column * index;
    points.push(
      [start + canalShape.slabInset, half],
      [start + column - canalShape.slabInset, half],
    );
  });
  const lastIndex = Math.max(0, Math.min(halves.length - 1, Math.floor(end / column)));
  const kept = points.filter(([x]) => x <= end + 1);
  kept.push([end, halves[lastIndex] ?? 0]);
  const first = kept[0] ?? [0, 0];
  let surface = `M${toX(0)},${centre - first[1]}`;
  kept.forEach(([x, half], index) => {
    const previous = kept[index - 1];
    if (previous === undefined) return;
    const middle = (previous[0] + x) / 2;
    surface += ` C${toX(middle)},${centre - previous[1]} ${toX(middle)},${centre - half} ${toX(x)},${centre - half}`;
  });
  const back = [...kept].reverse();
  const last = back[0] ?? [0, 0];
  let bottom = ` L${toX(last[0])},${centre + last[1]}`;
  back.forEach(([x, half], index) => {
    const previous = back[index - 1];
    if (previous === undefined) return;
    const middle = (previous[0] + x) / 2;
    bottom += ` C${toX(middle)},${centre + previous[1]} ${toX(middle)},${centre + half} ${toX(x)},${centre + half}`;
  });
  return { outline: `${surface}${bottom} L${toX(0)},${centre + first[1]} Z`, surface };
}

/**
 * The lecture of a period as water in a piece of the garden's stone canal, seen from above (D134,
 * maquette « La semaine au jardin », `proto/riviere.js` › `canal`): fine stone banks and no frame,
 * both ends fading into the paper so that it does not read as a gauge; one slab per day, its water
 * wider with the day's pages; today open up to its drop; the best day's gold star above; under each
 * slab its letter and its pages. A chart made for its subject (charts.md › Marks), every value
 * written under it without a touch (charts.md › Best practices: don't require interaction).
 *
 * The finger resting on it holds the day under it and follows it as it slides, the whole canal
 * being the target (charts.md › Make it easy for everyone to interact with a chart; Stocks); it
 * lets go when the finger lifts. A slide along the canal takes it at once; a move across it stays
 * the page's scroll. For VoiceOver the canal is one adjustable element whose value is the day
 * said, moved a day at a time (charts.md › Make an interactive chart easy to navigate;
 * voiceover.md › Make charts … fully accessible); its letters and pages are hidden (charts.md ›
 * Hide visible text labels for axes and ticks). Mirrored in Arabic (right-to-left.md › Flip
 * controls that show progress). Nothing moves on its own: Reduce Motion has nothing to stop.
 */
export function WaterCanal({
  slots,
  width,
  todayIndex,
  bestIndex,
  selectedIndex,
  onSelect,
  accessibilityLabel,
  accessibilityValue,
  accessibilityHint,
  testID,
}: WaterCanalProps) {
  const appearance = useAppearance();
  const values = useColorValues();
  const colors = canalColors[appearance];
  const isRightToLeft = getWritingDirection() === 'rtl';
  const count = slots.length;
  const column = count === 0 ? 0 : width / count;
  const toX = (x: number) => (isRightToLeft ? width - x : x);
  const centreOf = (index: number) => toX(column * index + column / 2);
  const halves = waterHalfWidths(slots.map((slot) => (slot.isFuture ? 0 : slot.pages)));
  // The water runs to the middle of today; a canal wholly past runs to its end.
  const end = todayIndex === null ? width : column * todayIndex + column / 2;
  const water = waterPath(halves, column, end, toX);
  const lastHeld = todayIndex ?? count - 1;
  const { height, coping, starRoom } = canalShape;
  const centre = height / 2;
  const dropHalf = todayIndex === null ? 0 : (halves[todayIndex] ?? 0);
  const id = testID ?? 'canal';

  // The finger: the day under it, never one still to come; once per slab reached.
  // Kept across renders: the screen renders again at each day reached, while the finger stays.
  const held = useRef<number | null>(null);
  const hold = (x: number) => {
    const index = Math.min(lastHeld, slotAt(x, width, count, isRightToLeft));
    if (index === held.current) return;
    held.current = index;
    onSelect(index);
  };
  const release = () => {
    // A touch that never held a day (a scroll that went across the canal) says nothing.
    if (held.current === null) return;
    held.current = null;
    onSelect(null);
  };
  const onMove = (event: PanGestureEvent) => hold(event.x);
  const onLift = () => release();
  // Both gestures run on the JavaScript side (`runOnJS`): each calls the screen, no worklet.
  const slide = usePanGesture({
    testID: `${id}-slide`,
    runOnJS: true,
    enabled: count > 0,
    maxPointers: 1,
    activeOffsetX: [-canalShape.slideActivation, canalShape.slideActivation],
    failOffsetY: [-canalShape.scrollFail, canalShape.scrollFail],
    onActivate: onMove,
    onUpdate: onMove,
    onFinalize: onLift,
  });
  const rest = usePanGesture({
    testID: `${id}-hold`,
    runOnJS: true,
    enabled: count > 0,
    maxPointers: 1,
    activateAfterLongPress: canalShape.holdMs,
    onActivate: onMove,
    onUpdate: onMove,
    onFinalize: onLift,
  });
  const gesture = useCompetingGestures(slide, rest);

  const adjust = (event: AccessibilityActionEvent) => {
    const from = selectedIndex ?? lastHeld;
    const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
    onSelect(Math.max(0, Math.min(lastHeld, from + step)));
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: accessibilityValue }}
      accessibilityHint={accessibilityHint}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={adjust}
      testID={testID}
    >
      {/* Its own root, as the pager has: the canal works wherever it is placed. */}
      <GestureHandlerRootView>
        <GestureDetector gesture={gesture}>
          <View style={{ width }}>
            <Svg width={width} height={height + starRoom}>
              <G transform={`translate(0 ${starRoom})`}>
                <Defs>
                  <LinearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.water1} />
                    <Stop offset="0.18" stopColor={colors.water2} />
                    <Stop offset="0.7" stopColor={colors.water3} />
                    <Stop offset="1" stopColor={colors.water4} />
                  </LinearGradient>
                  <LinearGradient id={`${id}-stone`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.stoneHigh} />
                    <Stop offset="1" stopColor={colors.stone} />
                  </LinearGradient>
                  <LinearGradient id={`${id}-ends`} x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor={colors.drop} stopOpacity={0} />
                    <Stop offset={canalShape.edgeFade} stopColor={colors.drop} stopOpacity={1} />
                    <Stop
                      offset={1 - canalShape.edgeFade}
                      stopColor={colors.drop}
                      stopOpacity={1}
                    />
                    <Stop offset="1" stopColor={colors.drop} stopOpacity={0} />
                  </LinearGradient>
                  <Mask id={`${id}-fade`} testID={`${id}-fade`}>
                    <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-ends)`} />
                  </Mask>
                </Defs>
                <G mask={`url(#${id}-fade)`}>
                  <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-stone)`} />
                  <Rect
                    x={0}
                    y={coping}
                    width={width}
                    height={height - 2 * coping}
                    fill={colors.sand}
                  />
                  <Rect x={0} y={coping} width={width} height={1} fill={colors.sandLow} />
                  {/* The thread of water under every day up to today: the channel is never dry. */}
                  <Line
                    x1={toX(0)}
                    y1={centre}
                    x2={toX(end)}
                    y2={centre}
                    stroke={values.waterLight}
                    strokeWidth={canalShape.threadWidth}
                  />
                  <Path d={water.outline} fill={`url(#${id}-water)`} testID={`${id}-water`} />
                  <Path
                    d={water.surface}
                    fill="none"
                    stroke={colors.water1}
                    strokeWidth={canalShape.threadWidth}
                  />
                  <Line x1={0} y1={0.5} x2={width} y2={0.5} stroke={colors.stoneHigh} />
                  <Line
                    x1={0}
                    y1={coping - 0.5}
                    x2={width}
                    y2={coping - 0.5}
                    stroke={colors.stoneLow}
                  />
                  <Line
                    x1={0}
                    y1={height - coping + 0.5}
                    x2={width}
                    y2={height - coping + 0.5}
                    stroke={colors.stoneHigh}
                  />
                  <Line
                    x1={0}
                    y1={height - 0.5}
                    x2={width}
                    y2={height - 0.5}
                    stroke={colors.stoneLow}
                  />
                  {slots.slice(1).map((slot, index) => {
                    const x = toX(column * (index + 1));
                    return (
                      <G key={slot.key}>
                        <Line x1={x} y1={0} x2={x} y2={coping} stroke={colors.joint} />
                        <Line
                          x1={x}
                          y1={height - coping}
                          x2={x}
                          y2={height}
                          stroke={colors.joint}
                        />
                      </G>
                    );
                  })}
                </G>
                {todayIndex === null ? null : (
                  <>
                    <Circle
                      cx={toX(end)}
                      cy={centre}
                      r={Math.max(canalShape.dropReach, dropHalf) * 2.2}
                      fill={values.waterGlow}
                      opacity={0.5}
                    />
                    <Circle
                      cx={toX(end)}
                      cy={centre}
                      r={Math.max(canalShape.dropReach, dropHalf + 0.6)}
                      fill={colors.drop}
                      testID={`${id}-drop`}
                    />
                  </>
                )}
                {selectedIndex === null && bestIndex !== null ? (
                  <Path
                    d={starPath(centreOf(bestIndex), -canalShape.starLift, canalShape.starReach)}
                    fill={values.goldLine}
                    testID={`${id}-star`}
                  />
                ) : null}
                {selectedIndex === null
                  ? null
                  : slots.map((slot, index) =>
                      index === selectedIndex ? null : (
                        <Rect
                          key={slot.key}
                          x={isRightToLeft ? width - column * (index + 1) : column * index}
                          y={0}
                          width={column}
                          height={height}
                          fill={values.canvas}
                          opacity={canalShape.dimOpacity}
                          testID={`${id}-dim-${index}`}
                        />
                      ),
                    )}
              </G>
            </Svg>
            <View
              style={styles.captions}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {slots.map((slot, index) => {
                const isHeld = selectedIndex === index;
                const isToday = selectedIndex === null && index === todayIndex;
                const isBest = selectedIndex === null && index === bestIndex;
                const color = isHeld || isToday ? 'water' : isBest ? 'goldInk' : undefined;
                return (
                  <View
                    key={slot.key}
                    style={[
                      styles.caption,
                      selectedIndex !== null && !isHeld
                        ? { opacity: canalShape.dimCaptionOpacity }
                        : null,
                    ]}
                    testID={`${id}-caption-${index}`}
                  >
                    {slot.caption === undefined ? null : (
                      <AppText
                        variant="caption"
                        color={color ?? 'ink3'}
                        align="center"
                        numberOfLines={1}
                      >
                        {slot.caption}
                      </AppText>
                    )}
                    {slot.value === undefined ? null : (
                      <AppText
                        variant="subheadEmphasized"
                        color={color ?? 'ink'}
                        align="center"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={styles.figures}
                      >
                        {slot.value}
                      </AppText>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </View>
  );
}

const styles = StyleSheet.create({
  captions: { flexDirection: 'row', marginTop: canalShape.captionGap },
  caption: { flex: 1, alignItems: 'center' },
  figures: { fontVariant: ['tabular-nums'] },
});
