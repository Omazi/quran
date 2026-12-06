import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { GARDEN_PICTURE_PIXELS } from '@/features/garden';
import {
  AppText,
  getWritingDirection,
  introV2Shapes as V,
  radius,
  useColorValues,
  useColors,
  useElevation,
  voiceStoryLayout as L,
} from '@/ui';

import { FOUNTAIN, INTRO_V2_MOTION, REVIVAL_ELLIPSE, STORY_MOTION } from '../config';
import { DROUGHT_PICTURES } from '../drought-pictures';
import { earthAt, turnAt } from '../first-drop';
import { gardenToCome } from '../gardens-to-come';
import { introBase, introRise, introWater } from '../intro-pictures';
import type { PreviewStage } from '../preview-stage';
import { GROWS_FROM, type StageCaption, type StageGarden } from '../pages';
import { archipelagoLayout, gardenCaptionTop, type ArchipelagoLayout } from '../stage-layout';
import { gardenScene, parallaxShift } from '../story-clock';
import {
  captionOpacity,
  gardenLayerLook,
  gardenLook,
  gardenPresence,
  revivalLook,
  clamp,
  easeOut,
  smooth,
  springT,
  waterFlow,
} from '../story-math';
import type { FirstDrop } from '../use-first-drop';
import { IntroPicture } from './intro-picture';
import { PhysicalPlace } from './physical-place';
import { isNear, type StageProps } from './stage-props';
import { RELEASE_AFTER_MS, useLingering, useSteadyLayers, type SteadyPlan } from './steady-layers';

/**
 * The pictures of each garden of the story (the prototype's `GS`): dry, still water, flowing. A
 * base is the name of a level picture, or the asset of a drought picture (drought-pictures.ts).
 * All at the introduction's size (intro-pictures.ts, D66).
 */
interface StagePictures {
  readonly base: string | number;
  readonly still?: string;
  readonly flowing?: string;
}

const STORY_PICTURES: Readonly<Record<Exclude<StageGarden, 'preview'>, StagePictures>> = {
  g0: { base: 'h00-f0' },
  g8: { base: 'h08-f0', still: 'h08-f0-w1', flowing: 'h08-f0-w2' },
  g20: { base: 'h20-f0', still: 'h20-f0-w1', flowing: 'h20-f0-w2' },
  g30: { base: 'h30-f0', still: 'h30-f0-w1', flowing: 'h30-f0-w2' },
  g40: { base: 'h40-f0', still: 'h40-f0-w1', flowing: 'h40-f0-w2' },
  g60: { base: 'h60-f0', still: 'h60-f0-w1', flowing: 'h60-f0-w2' },
  // The drought: the real 3D garden drying in a dimming light, then dead (owner, 27 November).
  d3: { base: DROUGHT_PICTURES.d3 },
  d6: { base: DROUGHT_PICTURES.d6 },
  d10: { base: DROUGHT_PICTURES.d10 },
  d14: { base: DROUGHT_PICTURES.d14 },
};

/** The asset of a picture's base: a level picture by name, or a drought picture's asset. */
function assetOfBase(base: string | number): number | undefined {
  // A name is a string; an asset is what `require` gave (a number, an object on the web).
  return typeof base === 'string' ? introBase(base) : base;
}

/** What a stage garden adds alone (tools/garden-pictures/rise-layers.py): its hizb. */
const RISE_HIZB: Readonly<Partial<Record<StageGarden, number>>> = {
  g8: 8,
  g20: 20,
  g30: 30,
  g40: 40,
  g60: 60,
};

/** The layers of the garden, bottom to top: each new stage lies over the one it grows from. */
const LAYER_ORDER = [
  // The six gardens to come of page 3 (D81): drawn behind the garden, outside its box.
  'isle:2',
  'isle:3',
  'isle:4',
  'isle:5',
  'isle:6',
  'isle:7',
  'g0',
  'rise:g8',
  'g8',
  'rise:g20',
  'g20',
  'rise:g30',
  'g30',
  'rise:g40',
  'g40',
  'rise:g60',
  'g60',
  'd3',
  'd6',
  'd10',
  'd14',
  'revival',
  'preview',
] as const;

type LayerKey = (typeof LAYER_ORDER)[number];

/** The six gardens to come, levels 2 to 7 (D81). */
const ISLE_KEYS = LAYER_ORDER.filter((key) => key.startsWith('isle:'));

function isIsle(key: LayerKey): boolean {
  return key.startsWith('isle:');
}

/**
 * The gardens to come are wanted while the scene rests around the complete garden (its page and
 * its two neighbours), not on a walk that passes it: a walk through the growing garden already
 * mounts the most pictures the stage ever holds (D66). Left behind, they stay mounted out of sight
 * until the pages rest (D69).
 */
function addIsles(
  keys: Set<LayerKey>,
  gardens: readonly (StageGarden | null)[],
  from: number,
  to: number,
) {
  const complete = gardens.indexOf('g60');
  if (complete >= 0 && from <= complete && complete <= to && to - from <= 2) {
    for (const key of ISLE_KEYS) keys.add(key);
  }
}

/** The picture of the preview garden at a stage: the garden with its water flowing. */
function previewPictures(stage: PreviewStage): StagePictures {
  const base = `h${String(stage).padStart(2, '0')}-f0`;
  return stage === 0 ? { base } : { base, flowing: `${base}-w2` };
}

/**
 * The layers the pages around `pageIndex` may show, within `reach` pages: their pictures are
 * decoded ahead (`useDecodedAhead`), so that nothing is decoded for the first time during a swipe
 * (motion spec §0.5).
 */
function layersNear(
  gardens: readonly (StageGarden | null)[],
  pageIndex: number,
  reach: number,
): Set<LayerKey> {
  const keys = new Set<LayerKey>();
  for (let page = pageIndex - reach; page <= pageIndex + reach; page += 1) {
    const garden = gardens[page];
    if (garden === undefined || garden === null) continue;
    keys.add(garden);
    if (RISE_HIZB[garden] !== undefined) keys.add(`rise:${garden}` as LayerKey);
  }
  if (keys.has('d14') && keys.has('g60')) keys.add('revival');
  return keys;
}

/**
 * The layers the scene shows on its way from the page of the story `from` to the page `to`
 * (story-clock.ts, `sceneSpan`): their gardens, and what each one adds to the one before it on
 * the way. At rest that is the page's garden and its two neighbours'; while the scene walks, the
 * gardens of its walk and no more.
 */
export function layersOfSpan(
  gardens: readonly (StageGarden | null)[],
  from: number,
  to: number,
): Set<LayerKey> {
  const keys = new Set<LayerKey>();
  for (let page = from; page <= to; page += 1) {
    const garden = gardens[page];
    if (garden === undefined || garden === null || garden === 'preview') continue;
    keys.add(garden);
    // What it adds rises only on the way from the garden it grows from.
    if (page > from && GROWS_FROM[garden] === gardens[page - 1]) {
      keys.add(`rise:${garden}` as LayerKey);
    }
  }
  if (keys.has('d14') && keys.has('g60')) keys.add('revival');
  addIsles(keys, gardens, from, to);
  return keys;
}

/**
 * The most image views the garden mounts in one frame, and the most it lets go (D69): one garden,
 * its earth and its two waters. The CI's flicks mounted up to 12 in one frame and let 19 go.
 */
export const MAX_PICTURE_MOUNTS_PER_FRAME = 3;

/**
 * The most distinct pictures the stage keeps mounted when the scene needs fewer (D69): 21, about
 * 40 MB decoded, the most a single walk mounted already (D66's budget). Near their pages the
 * friends' gardens and the garden of the goal take their share of it (`OTHER_PICTURES`).
 */
export const KEPT_PICTURES = 21;

/**
 * The pictures of the stage that are not the story's garden: the friends' three gardens and their
 * water, and the goal's garden fading over the one before (two stacks of two).
 */
const OTHER_PICTURES = { friends: 3, preview: 4 } as const;

/**
 * Whether the friends' gardens and the garden of the goal may stay mounted past their pages (D69):
 * only while what the story's garden needs now leaves room for them within `KEPT_PICTURES`.
 */
export function othersMayLinger(
  gardens: readonly (StageGarden | null)[],
  span: readonly [number, number],
  pageIndex: number,
  marks: { readonly recognition: number },
): boolean {
  const needs = new Set<number>();
  if (pageIndex < marks.recognition) {
    for (const key of layersOfSpan(gardens, span[0], span[1])) {
      for (const asset of layerAssets(key)) needs.add(asset);
    }
  }
  return needs.size + OTHER_PICTURES.friends + OTHER_PICTURES.preview <= KEPT_PICTURES;
}

/** The pages of the story where each layer shows (its garden's pages; the revival's page). */
function layerPages(gardens: readonly (StageGarden | null)[]): Map<LayerKey, number[]> {
  const pages = new Map<LayerKey, number[]>();
  const add = (key: LayerKey, page: number) => pages.set(key, [...(pages.get(key) ?? []), page]);
  gardens.forEach((garden, page) => {
    if (garden === null || garden === 'preview') return;
    add(garden, page);
    if (RISE_HIZB[garden] !== undefined) add(`rise:${garden}` as LayerKey, page);
  });
  const revival = gardens.lastIndexOf('g60');
  if (revival >= 0) add('revival', revival);
  const complete = gardens.indexOf('g60');
  if (complete >= 0) for (const key of ISLE_KEYS) add(key, complete);
  return pages;
}

/**
 * Where the scene is, as React knows it: the end of the pages it walks through (`span`) away from
 * the page chosen (`goal`), or that page once it rests there (the span is then the page and its
 * neighbours). From React state only: the layers are planned during render (steady-layers.ts).
 */
export function sceneEstimate(span: readonly [number, number], goal: number): number {
  const [from, to] = span;
  if (Math.abs(goal - from) === Math.abs(to - goal)) return goal;
  return Math.abs(goal - from) > Math.abs(to - goal) ? from : to;
}

/**
 * How the garden's layers come and go while the pages are flicked (steady-layers.ts, D69): a few
 * native views per frame, the nearest to the scene first, kept until the pages rest.
 */
function steadyPlan(
  gardens: readonly (StageGarden | null)[],
  scene: number,
  keep: number,
): SteadyPlan<LayerKey> {
  const pages = layerPages(gardens);
  return {
    assetsOf: layerAssets,
    distanceOf: (key) =>
      Math.min(99, ...(pages.get(key) ?? []).map((page) => Math.abs(page - scene))),
    perFrame: MAX_PICTURE_MOUNTS_PER_FRAME,
    keep,
    releaseAfterMs: RELEASE_AFTER_MS,
  };
}

/** The pictures of the gardens three pages around the page shown are decoded ahead. */
const DECODED_REACH = 3;

/** The picture files of a layer of the story (the rise pictures and the three of a garden). */
function layerAssets(key: LayerKey): number[] {
  if (key === 'preview') return [];
  if (isIsle(key)) return [gardenToCome(Number(key.slice('isle:'.length)))];
  if (key === 'revival') return layerAssets('g60');
  if (key.startsWith('rise:')) {
    const hizb = RISE_HIZB[key.slice('rise:'.length) as StageGarden];
    const asset = hizb === undefined ? undefined : introRise(hizb);
    return asset === undefined ? [] : [asset];
  }
  const pictures = STORY_PICTURES[key as Exclude<StageGarden, 'preview'>];
  return [
    assetOfBase(pictures.base),
    pictures.still === undefined ? undefined : introWater(pictures.still),
    pictures.flowing === undefined ? undefined : introWater(pictures.flowing),
  ].filter((asset): asset is number => asset !== undefined);
}

/**
 * The distinct picture files the garden holds mounted while the scene rests on the story page
 * `from`, or walks from it to the page `to` (story-clock.ts, `sceneSpan`): what its decoded memory
 * is made of (each 828 × 577, about 1.9 MB decoded: intro-pictures.ts).
 */
export function mountedGardenPictures(
  gardens: readonly (StageGarden | null)[],
  from: number,
  to = from,
): Set<number> {
  const last = gardens.length - 1;
  const first = from === to ? Math.max(0, from - 1) : Math.min(from, to);
  const end = from === to ? Math.min(last, to + 1) : Math.max(from, to);
  const assets = new Set<number>();
  for (const key of layersOfSpan(gardens, first, end)) {
    for (const asset of layerAssets(key)) assets.add(asset);
  }
  return assets;
}

/**
 * Whether the pictures about to mount are decoded ahead with `Image.loadAsync`. Not on iOS (D57):
 * expo-image 58 decodes there for the shared reference only, through the disk cache
 * (`ImageLoader.swift`: "This loader uses only the disk cache"), while the views keep their own
 * decoded copy (`ImageView.swift`: through SDWebImage's memory cache for a bundled file of a
 * release build, whose path `UIImage(named:)` does not find: D66). The copy decoded ahead
 * was never the one shown: a second 3.8 MB per picture, up to 21 at once (about 80 MB) on the way
 * through the growing garden, kept until Hermes collected their references. On iOS the layers
 * mounted at opacity 0 a page of the story around the one shown (`sceneSpan`) are what is ready
 * before a swipe; the further gardens of a walk mount when the page is chosen, a few tenths of a
 * second before the scene reaches them.
 */
export const DECODES_AHEAD = Platform.OS !== 'ios';

/**
 * Decodes ahead the pictures of the layers about to mount (`Image.loadAsync`) and keeps them
 * decoded while they are near; the ones left behind are let go (memory: a decoded picture is
 * about 4 MB, the story has some thirty). Not on iOS (`DECODES_AHEAD`).
 */
function useDecodedAhead(gardens: readonly (StageGarden | null)[], pageIndex: number): void {
  const decoded = useRef(new Map<number, unknown>());
  useEffect(() => {
    if (!DECODES_AHEAD) return;
    const wanted = new Set<number>();
    for (const key of layersNear(gardens, pageIndex, DECODED_REACH)) {
      for (const asset of layerAssets(key)) wanted.add(asset);
    }
    const kept = decoded.current;
    for (const asset of [...kept.keys()]) if (!wanted.has(asset)) kept.delete(asset);
    if (typeof Image.loadAsync !== 'function') return;
    for (const asset of wanted) {
      if (kept.has(asset)) continue;
      kept.set(asset, null);
      Image.loadAsync(asset).then(
        (ref) => {
          if (kept.has(asset)) kept.set(asset, ref);
        },
        // A picture that cannot be decoded ahead is decoded when it mounts, as before.
        () => kept.delete(asset),
      );
    }
  }, [gardens, pageIndex]);
}

export interface GardenStageProps extends StageProps {
  /** The stage of the garden a month from now, from the chosen goal. */
  readonly previewStage: PreviewStage;
  /** The pages of the story the scene is on or walks through now: their pictures are mounted. */
  readonly span: readonly [number, number];
  /**
   * The first drop (first-drop.ts): when this opening has it, the earth of the first page comes
   * out of the night by it, and not by the usual arrival of a first page.
   */
  readonly firstDrop: FirstDrop;
  /**
   * What the first page draws on the garden's own picture, moved and turned with it (the plan
   * traced on the earth, the light of the impact): it receives what the garden shows.
   */
  readonly renderOnEarth?: (scene: SharedValue<number>) => React.ReactNode;
  /** Counts the touches that skip the moment playing (D113): the step back ends at once. */
  readonly skips: SharedValue<number>;
}

/**
 * The garden of the story (`#garden`): pictures of the shipped garden, laid one over the other and
 * shown, risen and faded by the scene (pages.ts, story-math.ts, story-clock.ts): what the garden
 * becomes is played on the scene's clock, never by the finger. Under the finger the whole garden
 * only moves: it comes and goes with its page, drifts a little as the pages pass (its parallax)
 * and turns a few degrees per page (the camera walking around it), with transforms only; the
 * drought is the 3D garden drying (drought-pictures.ts), and the rings of the returning water are
 * drawn on the picture, so they turn with it.
 * No GL in the pager (owner's decision): pictures only. Decorative: each page describes its garden
 * to screen readers.
 */
export function GardenStage(props: GardenStageProps) {
  const { position, linked, pager, engine, layout, pages, marks, pageIndex, reducedMotion } = props;
  const { previewStage, span, veil, firstDrop, renderOnEarth, skips } = props;
  const gardens = useMemo(() => pages.map((page) => page.garden), [pages]);
  const preview = {
    lift: layout.previewLift,
    goalScale: layout.goalScale,
    remindersScale: layout.remindersScale,
  };
  // Past the voice page the story's garden is two pages away and hidden: nothing of it is needed.
  // On the short track (D113) the goal's garden covers it on the last page: nothing either.
  const isPastStory = marks.hasFeatures ? pageIndex >= marks.recognition : pageIndex >= marks.goal;
  const near = isPastStory ? new Set<LayerKey>() : layersOfSpan(gardens, span[0], span[1]);
  // The garden of the goal, near its pages, kept a moment after (D69); let go after the friends'
  // gardens (onboarding-screen.tsx), not in the same frame. On the short track it is the page
  // after the drought: ready from there, for the water that comes back on the way to it.
  const mayLinger = othersMayLinger(gardens, span, pageIndex, marks);
  const showPreview = useLingering(
    marks.hasFeatures ? pageIndex >= marks.friends - 1 : pageIndex >= marks.dead,
    1.5 * RELEASE_AFTER_MS,
    mayLinger,
  );
  const hasFriends = useLingering(isNear(pageIndex, marks.friends), RELEASE_AFTER_MS, mayLinger);
  const keep =
    KEPT_PICTURES -
    (showPreview ? OTHER_PICTURES.preview : 0) -
    (hasFriends ? OTHER_PICTURES.friends : 0);
  const scene = sceneEstimate(span, pageIndex);
  const plan = useMemo(() => steadyPlan(gardens, scene, keep), [gardens, scene, keep]);
  // What is mounted: what the scene needs, brought in and let go a few pictures per frame (D69).
  const mounted = new Set(
    useSteadyLayers(
      LAYER_ORDER.filter((key) => key !== 'preview' && near.has(key)),
      plan,
    ),
  );
  useDecodedAhead(gardens, pageIndex);
  const box = layout.garden;
  const isRightToLeft = getWritingDirection() === 'rtl';
  // Page 3 (D81): the camera steps back, the gardens to come stand behind the complete one.
  const archipelago = useMemo(
    () => archipelagoLayout(layout, isRightToLeft),
    [layout, isRightToLeft],
  );
  const { complete } = marks;
  // Opened on page 3 (the screen check, Réglages › Présentation on that page): already there.
  const [startsArrived] = useState(pageIndex === complete);
  // The gardens to come appear once the scene is on the complete garden; on the short track the
  // camera also waits for the growth to end before it steps back (D113).
  const onComplete = useCompleteArrival({
    position,
    complete,
    startsArrived,
    reducedMotion,
    waitsForGrowth: !marks.hasFeatures,
    skips,
  });
  // What the pictures show: the scene, held on the revival while the garden is away.
  const shown = useDerivedValue(() => gardenScene(position.get(), linked.get(), marks));
  const look = useAnimatedStyle(() => {
    const garden = gardenLook(linked.get(), pages, marks, preview, reducedMotion);
    const translateX = parallaxShift(
      pager.get(),
      STORY_MOTION.gardenDepth,
      layout.width,
      isRightToLeft,
      reducedMotion,
    );
    // The first page arrives on the 0.9 s spring (motion spec §2): opacity, 14 points, 97 %.
    // With the first drop, the earth comes out of the night at its place instead (first-drop.ts).
    const arrival =
      reducedMotion || firstDrop.plays
        ? 1
        : springT(engine.introMs.get() / 1000, STORY_MOTION.introResponseS);
    const earth = firstDrop.plays
      ? earthAt(firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get())
      : 1;
    // The camera keeps straight while the mirage is masked on the picture, then takes its turn.
    const turn =
      garden.turn *
      (firstDrop.plays ? turnAt(firstDrop.t.get(), firstDrop.plan, firstDrop.skip.get()) : 1);
    // How far the camera has stepped back for the gardens to come (D81), under the finger like
    // its turn: whole on page 3, none a page of the story away. With Reduce Motion it is set at
    // the middle of the turn, while the words cross-fade (no travel).
    const back = steppedBack(linked.get(), complete, reducedMotion) * onComplete.settle.get();
    const translateY =
      garden.translateY + (1 - arrival) * L.introGardenRise + back * archipelago.main.dy;
    const scale =
      garden.scale *
      (L.introGardenScale + (1 - L.introGardenScale) * arrival) *
      (1 + (archipelago.main.scale - 1) * back);
    const shiftX = back * archipelago.main.dx;
    // Out of sight for the instant the scene is set on a far page's state (story-clock.ts).
    const opacity = garden.opacity * arrival * earth * veil.get();
    // A 3D transform makes the picture's mask expensive: dropped when the camera is straight
    // (the revival, the only page that masks the garden, is straight; motion spec §0.7).
    // Still with "reduce motion": no drift, and no transform for it.
    if (reducedMotion) {
      return shiftX === 0
        ? { opacity, transform: [{ translateY }, { scale }] }
        : { opacity, transform: [{ translateX: shiftX }, { translateY }, { scale }] };
    }
    if (Math.abs(turn) < 0.01) {
      return {
        opacity,
        transform: [{ translateX: translateX + shiftX }, { translateY }, { scale }],
      };
    }
    return {
      opacity,
      transform: [
        { translateX: translateX + shiftX },
        { translateY },
        { scale },
        { perspective: STORY_MOTION.perspective },
        { rotateY: `${turn}deg` },
      ],
    };
  });
  return (
    <>
      {/* The gardens to come stand behind the garden, outside its plane (it must stay alone). */}
      <Archipelago
        mounted={ISLE_KEYS.filter((key) => mounted.has(key))}
        archipelago={archipelago}
        position={position}
        linked={linked}
        pager={pager}
        veil={veil}
        complete={complete}
        width={layout.width}
        height={layout.height}
        appear={onComplete.appear}
        settle={onComplete.settle}
        reducedMotion={reducedMotion}
      />
      {/* A plane for the garden alone. On iOS, a view turned in 3D shares the depth of its
          siblings: on the side the garden turns away from, the sky was drawn over the garden and
          over its siblings, even those far from it (iOS photos of 27 November 2026, pages 1 to 9:
          half a garden, "atuk" or "Jann", the caption and the verse cut at the garden's axis). A
          parent that is really drawn (`collapsable={false}`) flattens its only child into it. */}
      <View
        style={StyleSheet.absoluteFill}
        collapsable={false}
        pointerEvents="none"
        testID="onboarding-garden-plane"
      >
        <Animated.View
          style={[
            styles.garden,
            { left: box.left, top: box.top, width: box.width, height: box.height },
            look,
          ]}
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          testID="onboarding-garden"
        >
          {LAYER_ORDER.filter((key) => !isIsle(key) && (mounted.has(key) || key === 'preview')).map(
            (key) => (
              <GardenLayer
                key={key}
                layer={key}
                box={box}
                gardens={gardens}
                position={shown}
                level={engine.level}
                reducedMotion={reducedMotion}
                previewStage={previewStage}
                showPreview={showPreview}
              />
            ),
          )}
          {mounted.has('revival') && !reducedMotion ? (
            <RevivalRings gardens={gardens} position={shown} box={box} />
          ) : null}
          {renderOnEarth?.(shown)}
        </Animated.View>
      </View>
    </>
  );
}

/**
 * How far the camera has stepped back for the gardens to come (D81), from where the pages are:
 * whole on page 3, none a page of the story away. With Reduce Motion it is set at the middle of
 * the turn, while the words cross-fade (no travel).
 */
function steppedBack(linked: number, complete: number, reducedMotion: boolean): number {
  'worklet';
  const away = Math.abs(linked - complete);
  return reducedMotion ? (away < 0.5 ? 1 : 0) : smooth(1 - away);
}

/** How long the six gardens to come take to appear, the last one's stagger included. */
function isleTotalMs(): number {
  const m = INTRO_V2_MOTION;
  return m.islesDelayMs + m.isleMs + (ISLE_KEYS.length - 1) * m.isleStaggerMs;
}

/**
 * Once the scene is on the complete garden, the gardens to come appear (`appear`, 0 to 1 over
 * their stagger), and on the short track (D113: « il pousse seul jusqu'au bout, puis recule ») the
 * camera steps back only then, in 0.5 s (`settle`; always 1 on the long story, where it steps back
 * under the finger). A touch ends both at once (« un toucher saute le mouvement en cours »). With
 * Reduce Motion: a crossfade for the gardens, the camera set at once.
 */
function useCompleteArrival({
  position,
  complete,
  startsArrived,
  reducedMotion,
  waitsForGrowth,
  skips,
}: {
  position: SharedValue<number>;
  complete: number;
  startsArrived: boolean;
  reducedMotion: boolean;
  waitsForGrowth: boolean;
  skips: SharedValue<number>;
}): { appear: SharedValue<number>; settle: SharedValue<number> } {
  const m = INTRO_V2_MOTION;
  const total = isleTotalMs();
  const appear = useSharedValue(startsArrived ? 1 : 0);
  const settle = useSharedValue(!waitsForGrowth || startsArrived ? 1 : 0);
  useAnimatedReaction(
    () => Math.abs(position.get() - complete) < m.arrivedWithin,
    (arrived, was) => {
      if (was === null || arrived === was) return;
      if (!arrived) {
        appear.set(0);
        if (waitsForGrowth) settle.set(0);
        return;
      }
      appear.set(
        withTiming(1, {
          duration: reducedMotion ? m.reducedFadeMs : total,
          easing: Easing.linear,
        }),
      );
      if (waitsForGrowth) {
        settle.set(
          reducedMotion
            ? 1
            : withTiming(1, { duration: m.stepBackMs, easing: Easing.bezier(...m.stepBackCurve) }),
        );
      }
    },
  );
  useAnimatedReaction(
    () => skips.get(),
    (now, before) => {
      if (before === null || now === before) return;
      if (Math.abs(position.get() - complete) >= m.arrivedWithin) return;
      appear.set(1);
      settle.set(1);
    },
  );
  return { appear, settle };
}

/**
 * Page 3, « Une khatma, un nouveau jardin. » (D81; présentation v2): the six gardens to come, in
 * their own colours, far behind the complete one, paler the further they are, and a dotted path
 * between them. Once the scene has arrived on the complete garden they appear from the nearest
 * to the farthest (`INTRO_V2_MOTION`); they leave as the camera comes back, under the finger.
 * Mounted a few per frame with the garden's layers (D69). Decorative: the page says it in words.
 */
function Archipelago({
  mounted,
  archipelago,
  position,
  linked,
  pager,
  veil,
  complete,
  width,
  height,
  appear,
  settle,
  reducedMotion,
}: {
  mounted: readonly LayerKey[];
  archipelago: ArchipelagoLayout;
  position: SharedValue<number>;
  linked: SharedValue<number>;
  pager: SharedValue<number>;
  veil: SharedValue<number>;
  complete: number;
  width: number;
  height: number;
  /** How far the gardens to come have appeared (`useCompleteArrival`). */
  appear: SharedValue<number>;
  /** How far the camera has stepped back after the growth (1 on the long story). */
  settle: SharedValue<number>;
  reducedMotion: boolean;
}) {
  const values = useColorValues();
  const isRightToLeft = getWritingDirection() === 'rtl';
  const total = isleTotalMs();
  const trail = useAnimatedStyle(() => ({
    opacity:
      clamp(appear.get() * 2 - 1) *
      steppedBack(linked.get(), complete, reducedMotion) *
      settle.get() *
      veil.get() *
      V.trailOpacity,
  }));
  const drift = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: parallaxShift(
          pager.get(),
          STORY_MOTION.gardenDepth,
          width,
          isRightToLeft,
          reducedMotion,
        ),
      },
    ],
  }));
  if (mounted.length === 0) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, drift]} testID="onboarding-gardens-to-come">
      <Animated.View style={[StyleSheet.absoluteFill, trail]}>
        <Svg width={width} height={height}>
          <Path
            d={archipelago.trail}
            fill="none"
            stroke={values.goldLight}
            strokeWidth={V.trailWidth}
            strokeLinecap="round"
            strokeDasharray={[V.trailDash, V.trailGap]}
          />
        </Svg>
      </Animated.View>
      {/* The farthest first, so that the nearer ones lie over them. */}
      {[...mounted].reverse().map((key) => {
        const index = ISLE_KEYS.indexOf(key);
        const place = archipelago.isles[index];
        if (place === undefined) return null;
        return (
          <Isle
            key={key}
            asset={gardenToCome(Number(key.slice('isle:'.length)))}
            index={index}
            place={place}
            appear={appear}
            settle={settle}
            total={total}
            linked={linked}
            veil={veil}
            complete={complete}
            reducedMotion={reducedMotion}
            stageWidth={width}
          />
        );
      })}
    </Animated.View>
  );
}

function Isle({
  asset,
  index,
  place,
  appear,
  settle,
  total,
  linked,
  veil,
  complete,
  reducedMotion,
  stageWidth,
}: {
  asset: number;
  index: number;
  stageWidth: number;
  place: ArchipelagoLayout['isles'][number];
  appear: SharedValue<number>;
  settle: SharedValue<number>;
  total: number;
  linked: SharedValue<number>;
  veil: SharedValue<number>;
  complete: number;
  reducedMotion: boolean;
}) {
  const m = INTRO_V2_MOTION;
  const style = useAnimatedStyle(() => {
    const shown = reducedMotion
      ? appear.get()
      : easeOut(
          clamp((appear.get() * total - m.islesDelayMs - index * m.isleStaggerMs) / m.isleMs),
        );
    return {
      opacity:
        shown *
        steppedBack(linked.get(), complete, reducedMotion) *
        settle.get() *
        veil.get() *
        (1 - place.far * V.isleFade),
      transform: [{ translateY: reducedMotion ? 0 : (1 - shown) * V.isleRise }],
    };
  });
  // Mirrored once in right to left, under its path (`PhysicalPlace`, D122).
  return (
    <PhysicalPlace
      centre={place.left + place.width / 2}
      top={place.top}
      height={place.height}
      stageWidth={stageWidth}
      testID={`onboarding-garden-to-come-${index + 2}`}
    >
      <Animated.View
        style={[{ width: place.width, height: place.height }, style]}
        testID={`onboarding-garden-to-come-${index + 2}`}
      >
        <IntroPicture asset={asset} />
      </Animated.View>
    </PhysicalPlace>
  );
}

interface GardenLayerProps {
  readonly layer: LayerKey;
  readonly box: { readonly width: number; readonly height: number };
  readonly gardens: readonly (StageGarden | null)[];
  readonly position: SharedValue<number>;
  readonly level: SharedValue<number>;
  readonly reducedMotion: boolean;
  readonly previewStage: PreviewStage;
  readonly showPreview: boolean;
}

function GardenLayer({
  layer,
  box,
  gardens,
  position,
  level,
  reducedMotion,
  previewStage,
  showPreview,
}: GardenLayerProps) {
  const isRise = layer.startsWith('rise:');
  const style = useAnimatedStyle(() => {
    const look = gardenLayerLook(layer, gardens, position.get(), L.riseTravel, reducedMotion);
    return {
      opacity: look.opacity,
      transform: [{ translateY: look.translateY }, { scaleY: look.scaleY }],
    };
  });
  let content: React.ReactNode = null;
  if (layer === 'preview') {
    content = showPreview ? <PreviewPictures stage={previewStage} level={level} /> : null;
  } else if (layer === 'revival') {
    content = (
      <RevivalPictures
        gardens={gardens}
        position={position}
        level={level}
        reducedMotion={reducedMotion}
        box={box}
      />
    );
  } else if (isRise) {
    const hizb = RISE_HIZB[layer.slice('rise:'.length) as StageGarden];
    const asset = hizb === undefined ? undefined : introRise(hizb);
    content = asset === undefined ? null : <IntroPicture asset={asset} />;
  } else {
    // The keys left once the preview, the revival and the rise layers are handled: story gardens.
    content = (
      <Pictures pictures={STORY_PICTURES[layer as Exclude<StageGarden, 'preview'>]} level={level} />
    );
  }
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, isRise && styles.fromGround, style]}
      testID={`onboarding-garden-${layer}`}
    >
      {content}
    </Animated.View>
  );
}

/** A garden picture with its water: still water always, flowing water as loud as the voice. */
function Pictures({
  pictures,
  level,
  isAlwaysFlowing = false,
}: {
  pictures: StagePictures;
  level: SharedValue<number>;
  /** The preview garden's water always flows: it is the garden as it will be (`pv`). */
  isAlwaysFlowing?: boolean;
}) {
  const flow = useAnimatedStyle(() => ({ opacity: isAlwaysFlowing ? 1 : waterFlow(level.get()) }));
  const base = assetOfBase(pictures.base);
  const still = pictures.still === undefined ? undefined : introWater(pictures.still);
  const flowing = pictures.flowing === undefined ? undefined : introWater(pictures.flowing);
  return (
    <>
      {base === undefined ? null : <IntroPicture asset={base} />}
      {still === undefined ? null : <IntroPicture asset={still} />}
      {flowing === undefined ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, flow]}>
          <IntroPicture asset={flowing} />
        </Animated.View>
      )}
    </>
  );
}

/**
 * The garden of the chosen goal: when the goal changes, the new garden fades in over the old one
 * (the prototype's two stacks, 450 ms), then the old one goes.
 */
function PreviewPictures({ stage, level }: { stage: PreviewStage; level: SharedValue<number> }) {
  const [shown, setShown] = useState<readonly PreviewStage[]>([stage]);
  // A new goal: its garden comes over the one shown (adjusting state as the prop changes).
  const latest = shown[shown.length - 1];
  if (latest !== stage) setShown(latest === undefined ? [stage] : [latest, stage]);
  useEffect(() => {
    if (shown.length < 2) return undefined;
    const timer = setTimeout(
      () => setShown((current) => current.slice(-1)),
      STORY_MOTION.previewFadeMs,
    );
    return () => clearTimeout(timer);
  }, [shown]);
  return (
    <>
      {shown.map((item, index) => (
        <FadingIn key={item} isNew={index > 0}>
          <Pictures pictures={previewPictures(item)} level={level} isAlwaysFlowing />
        </FadingIn>
      ))}
    </>
  );
}

function FadingIn({ isNew, children }: { isNew: boolean; children: React.ReactNode }) {
  const opacity = useSharedValue(isNew ? 0 : 1);
  useEffect(() => {
    opacity.set(
      withTiming(1, { duration: STORY_MOTION.previewFadeMs, easing: Easing.out(Easing.quad) }),
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** The revival's ellipse in the garden's box: its centre and its radii once it covers everything. */
function revivalEllipse(box: { width: number; height: number }) {
  const reach = STORY_MOTION.revivalReach * STORY_MOTION.revivalOvershoot;
  return {
    cx: box.width * REVIVAL_ELLIPSE.cxShare,
    cy: box.height * REVIVAL_ELLIPSE.cyShare,
    rx: box.width * REVIVAL_ELLIPSE.rxShare * reach,
    ry: box.height * REVIVAL_ELLIPSE.ryShare * reach,
  };
}

/**
 * The revival: the complete garden seen through an ellipse that grows from the fountain, over the
 * dead earth (motion spec §5). Transforms only: the mask is a round view squashed to the ellipse
 * and scaled up, and the picture inside it is scaled by the inverse, so it stays in place.
 */
function RevivalPictures({
  gardens,
  position,
  level,
  reducedMotion,
  box,
}: {
  gardens: readonly (StageGarden | null)[];
  position: SharedValue<number>;
  level: SharedValue<number>;
  reducedMotion: boolean;
  box: { width: number; height: number };
}) {
  const { cx, cy, rx, ry } = revivalEllipse(box);
  const squash = ry / rx;
  const reachOf = (pos: number) => {
    'worklet';
    const look = revivalLook(gardens, pos, reducedMotion);
    if (look === null) return null;
    return Math.max(0.02, look.reach / (STORY_MOTION.revivalReach * STORY_MOTION.revivalOvershoot));
  };
  const mask = useAnimatedStyle(() => {
    const scale = reachOf(position.get());
    if (scale === null) return { opacity: 0, transform: [{ scaleX: 1 }, { scaleY: squash }] };
    return { opacity: 1, transform: [{ scaleX: scale }, { scaleY: scale * squash }] };
  });
  const inner = useAnimatedStyle(() => {
    const scale = reachOf(position.get()) ?? 1;
    return { transform: [{ scaleX: 1 / scale }, { scaleY: 1 / (scale * squash) }] };
  });
  return (
    <Animated.View
      style={[
        styles.revivalMask,
        { left: cx - rx, top: cy - rx, width: 2 * rx, height: 2 * rx, borderRadius: rx },
        mask,
      ]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: rx - cx,
            top: rx - cy,
            width: box.width,
            height: box.height,
            transformOrigin: [cx, cy, 0],
          },
          inner,
        ]}
      >
        <Pictures pictures={STORY_PICTURES.g60} level={level} />
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The two rings of water that leave the fountain ahead of the green (motion spec §5): round views
 * squashed to the fountain's ellipse and scaled up, transform and opacity only.
 */
function RevivalRings({
  gardens,
  position,
  box,
}: {
  gardens: readonly (StageGarden | null)[];
  position: SharedValue<number>;
  box: { width: number; height: number };
}) {
  const colors = useColorValues();
  return (
    <>
      <Ring gardens={gardens} position={position} box={box} color={colors.revivalRing} which={1} />
      <Ring
        gardens={gardens}
        position={position}
        box={box}
        color={colors.revivalRingSoft}
        which={2}
      />
    </>
  );
}

function Ring({
  gardens,
  position,
  box,
  color,
  which,
}: {
  gardens: readonly (StageGarden | null)[];
  position: SharedValue<number>;
  box: { width: number; height: number };
  color: string;
  which: 1 | 2;
}) {
  const kx = box.width / GARDEN_PICTURE_PIXELS.width;
  const ky = box.height / GARDEN_PICTURE_PIXELS.height;
  const rx = FOUNTAIN.rx * kx;
  const squash = (FOUNTAIN.ry * ky) / rx;
  const style = useAnimatedStyle(() => {
    const look = revivalLook(gardens, position.get(), false);
    if (look === null) return { opacity: 0, transform: [{ scaleX: 0 }, { scaleY: 0 }] };
    const scale = which === 1 ? look.ring : look.ring2;
    return {
      opacity: which === 1 ? look.ringOpacity : look.ring2Opacity,
      transform: [{ scaleX: scale }, { scaleY: scale * squash }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.ring,
        {
          left: FOUNTAIN.cx * kx - rx,
          top: FOUNTAIN.cy * ky - rx,
          width: 2 * rx,
          height: 2 * rx,
          borderRadius: rx,
          borderWidth: (which === 1 ? L.ringWidth : L.ringSoftWidth) * kx,
          borderColor: color,
        },
        style,
      ]}
    />
  );
}

/** The caption over the garden (`.cap`), one per distinct words, fading as the pages pass. */
export function StageCaptions({
  position,
  linked,
  pager,
  veil,
  layout,
  pages,
  marks,
  reducedMotion,
  previewHizb,
}: StageProps & { previewHizb: number }) {
  const { t } = useTranslation('onboarding');
  const isRightToLeft = getWritingDirection() === 'rtl';
  // The captions count with the scene (as the garden's pictures do) and drift with the garden.
  const shown = useDerivedValue(() => gardenScene(position.get(), linked.get(), marks));
  const drift = useAnimatedStyle(() => ({
    opacity: veil.get(),
    transform: [
      {
        translateX: parallaxShift(
          pager.get(),
          STORY_MOTION.gardenDepth,
          layout.width,
          isRightToLeft,
          reducedMotion,
        ),
      },
    ],
  }));
  const captions = useMemo(() => {
    const byWords = new Map<
      string,
      { words: string; pages: number[]; isDry: boolean; isPreview: boolean; isGarden: boolean }
    >();
    pages.forEach((page, index) => {
      if (page.caption === null) return;
      const words = captionWords(page.caption, t, previewHizb);
      const entry = byWords.get(words) ?? {
        words,
        pages: [],
        isDry: page.isDry,
        isPreview: page.caption.kind === 'preview',
        isGarden: page.caption.kind === 'garden',
      };
      entry.pages.push(index);
      byWords.set(words, entry);
    });
    return [...byWords.values()];
  }, [pages, t, previewHizb]);
  // « Jardin 1 sur 7 » hangs at the top of the front garden, which steps back (D122).
  const frontCaptionTop = useMemo(
    () => gardenCaptionTop(layout, archipelagoLayout(layout, isRightToLeft)),
    [layout, isRightToLeft],
  );
  return (
    <Animated.View style={[StyleSheet.absoluteFill, drift]} pointerEvents="none">
      {captions.map((caption) => (
        <Caption
          key={caption.words}
          words={caption.words}
          pagesOf={caption.pages}
          pageCount={pages.length}
          isDry={caption.isDry}
          top={
            caption.isGarden
              ? frontCaptionTop
              : layout.garden.top + L.captionTop + (caption.isPreview ? layout.previewLift - 2 : 0)
          }
          position={shown}
          linked={linked}
          marks={marks}
        />
      ))}
    </Animated.View>
  );
}

function captionWords(
  caption: StageCaption,
  t: TFunction<'onboarding'>,
  previewHizb: number,
): string {
  switch (caption.kind) {
    case 'hizb':
      return t('captions.hizb', { hizb: caption.hizb });
    case 'garden':
      return t('captions.garden', { garden: caption.garden, total: caption.total });
    case 'drought':
      return t('captions.drought', { count: caption.days });
    case 'revival':
      return t('captions.revival');
    case 'preview':
      return t('captions.preview', { hizb: previewHizb });
  }
}

function Caption({
  words,
  pagesOf,
  pageCount,
  isDry,
  top,
  position,
  linked,
  marks,
}: {
  words: string;
  pagesOf: readonly number[];
  pageCount: number;
  isDry: boolean;
  top: number;
  /** What the garden shows (the scene), and where the pages are: the caption leaves with the garden. */
  position: SharedValue<number>;
  linked: SharedValue<number>;
  marks: StageProps['marks'];
}) {
  const colors = useColors();
  const shadow = useElevation('card');
  const style = useAnimatedStyle(() => ({
    opacity:
      captionOpacity(pagesOf, pageCount, position.get()) * gardenPresence(linked.get(), marks),
  }));
  return (
    <Animated.View
      style={[
        styles.caption,
        { top, backgroundColor: colors.pillSurface, boxShadow: shadow },
        style,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[styles.captionDot, { backgroundColor: isDry ? colors.thirstIcon : colors.water }]}
      />
      <AppText variant="subheadEmphasized" color="heading" numberOfLines={1}>
        {words}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  garden: { position: 'absolute', transformOrigin: 'top' },
  fromGround: { transformOrigin: 'bottom' },
  revivalMask: { position: 'absolute', overflow: 'hidden' },
  ring: { position: 'absolute' },
  caption: {
    position: 'absolute',
    start: L.captionStart,
    minHeight: L.captionHeight,
    paddingHorizontal: L.captionPadding,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: L.captionGap,
  },
  captionDot: { width: L.captionDot, height: L.captionDot, borderRadius: L.captionDot / 2 },
});
