import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  Animated,
  AppState,
  Easing,
  PixelRatio,
  Platform,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type HostInstance,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';

import type { GardenState } from '@/domain/garden';
import { noteNative } from '@/features/diagnostics';
import { useGenderedTranslation } from '@/features/gender';
import { isEntranceShown, onEntranceGone } from '@/features/launch/launch-session';
import { getHandle, publishHandle } from '@/features/screen-check/handles';
import { Pill, entranceLook, spacing, useReducedMotion, type IconSymbol } from '@/ui';

import { GARDEN_PICTURE_ASPECT_RATIO } from '../config';
import { LEVEL_1_ART, type GardenArt } from '../garden-art';
import { gardenStage, type GardenStage } from '../garden-picture';
import type { GrowthSegment } from '../growth-motion';
import { GardenScene, type GardenSceneTint } from '../garden-scene';
import { gardenSceneLabel } from '../garden-words';
import { deviceGravity } from '@/data/motion';

import type { GardenLife } from '../living/life-rules';
import { gravityTilt, TILT } from '../living/tilt';
import { GROUND_CHECK_HANDLE, type GroundCheckRequest } from './ground-check';
import type { SkyState } from '../sky/sky-state';
import { useGardenPictureSequence } from '../use-garden-picture';
import { DEFAULT_ORBIT } from './camera-rig';
import { GARDEN_3D } from './config';
import { EarthPlanPicture } from './earth-plan-picture';
import {
  GardenSurface,
  type GardenAnchorListener,
  type GlideDropListener,
  type GrowthMoment,
} from './garden-surface';
import type { GroundShown, GrowthRingPlace, WaterMood } from './garden-three';
import { projectGardenPoint } from './project-point';
import type { GrowthRingLook } from './life-three';
import type { FrameScheduler } from './orbit-controller';
import { stageFrameFor, stagePictureRect, type StageFraming, type StageRoom } from './stage-frame';
import { useGardenGestures, type GardenHold, type GardenPull } from './use-garden-gestures';
import { useGardenHint } from './use-garden-hint';
import { useGardenModel } from './use-garden-model';
import { useGrowthPlayback } from './use-growth-playback';
import { useLaunchLanding } from './use-launch-landing';
import { groundGlideMs, isHorizonAtRest, type GroundMove } from './ground-follow';
import { bedSceneOf } from './ground-bed';
import { lakeLookOf } from './lake-look';
import { landingPoints } from './launch-landing';
import { StillBed } from './still-bed';
import { wallBelowBed } from './still-bed-drawing';
import { StillLake } from './still-lake';

/**
 * Where the first-time hint goes: over the bottom of the garden, in a row under it, or nowhere
 * (the home garden carries no word: VoiceOver keeps its actions).
 */
export type GardenHintPlacement = 'overlay' | 'below' | 'none';

/**
 * The home garden (maquette-wow, validated on 27 November 2026): full screen under the sky, alive,
 * lit by the hour, with the return glide.
 */
export interface LivingGarden {
  /** The sky of the hour: its light on the garden, its lights behind it. */
  readonly sky: SkyState;
  /** What lives in it (`gardenLifeOf`). */
  readonly life: GardenLife;
  /**
   * The plant grows during the return glide: the sound and the haptic, by what the moment is (a
   * page, the first water, water coming back, an element finished: `GrowthMoment`, D111).
   */
  readonly onGrow?: (moment: GrowthMoment) => void;
  /** The return glide starts or ends. */
  readonly onGlideChange?: (isGliding: boolean) => void;
  /**
   * Given what the screen over the garden can ask of it (null when the garden goes): a touch on
   * what floats over the garden stops the glide; the line of what grows looks at the plant.
   */
  readonly onControlsReady?: (controls: GardenControls | null) => void;
  /**
   * The room the layout leaves the garden, in points from the top of the screen: under the header
   * and the friend line, over the « Aujourd'hui » block. The whole island fits in it, 16 points
   * from every edge (`stageFrameFor`, « l'île entière »). Null until measured: the whole view.
   */
  readonly room?: StageRoom | null;
  /**
   * How the garden rests in that room: the whole island (default), or `close`, the home garden of
   * the award redesign (D90), big and past the screen's sides. Contemplating shows the whole island
   * either way.
   */
  readonly framing?: StageFraming;
  /**
   * The room of the contemplated garden: under the safe area, over the signature. Null until
   * measured: the whole view.
   */
  readonly contemplateRoom?: StageRoom | null;
  /** v3: arrived at the growing plant, the drop falls on it; the plant grows when it lands. */
  readonly beforeGrow?: GlideDropListener;
  /** v3: holding the garden contemplates it (`useGardenGestures`). */
  readonly hold?: GardenHold;
  /** Contemplated, a pull down leaves (`GardenPull`, rapport 4.17). */
  readonly pull?: GardenPull;
  /**
   * v3: the same thing for VoiceOver and Switch Control, a named action on the garden
   * (gestures.md › Give people more than one way to interact): its label and what it does.
   */
  readonly contemplateAction?: { readonly label: string; readonly onActivate: () => void };
  /**
   * Told where the growing plant and the fountain stand on screen whenever the camera, the frame
   * or the plant moves them, so that the ring of light on what grows stays on it (D90).
   */
  readonly onAnchors?: GardenAnchorListener;
  /**
   * The plan of the garden traced in gold on the earth (rapport 4.5), in the 3D garden and over
   * the still picture alike: which of its loops (`earthPlanShown`, D111: a trace stays on what
   * has not grown yet and goes when the thing is there), or none.
   */
  readonly plan?: readonly boolean[] | null;
  /**
   * The ring of light on the growing plant (D90): opening (default), standing still with Reduce
   * Motion, or hidden (a garden that fades).
   */
  readonly growthRing?: GrowthRingLook;
  /**
   * Where that ring is: on what grows (default), or on the basin, where the first drop will fall
   * (day one, and the young garden that waits for water: D111).
   */
  readonly growthRingPlace?: GrowthRingPlace;
  /**
   * The water of the day (D111, presentation only): calm before the day's first page, running
   * after it (default), golden once the day's goal is reached.
   */
  readonly waterMood?: WaterMood;
  /**
   * The place the island rests in (D142, maquette « accueil v2 »): the lake when the garden has
   * its water, the dry earth when it thirsts, the bare earth before its first water. None by
   * default: a garden that is not the home's keeps the sky under it.
   */
  readonly ground?: GroundShown;
  /**
   * Where the screen draws the sun across its width, as a share of it (D142): the lake lays the
   * sun's own path under it. Null or absent: no path.
   */
  readonly sunPlace?: number | null;
  /**
   * Where the screen draws the sun or the moon, in points: the entrance draws them there too as
   * it comes down (D149).
   */
  readonly skyBody?: { readonly x: number; readonly y: number } | null;
  /** Puts VoiceOver's focus on the screen's title once the entrance is gone (D149). */
  readonly focusTitle?: () => void;
  /**
   * Whether the entrance of the day's first opening lands on this garden (D149,
   * `publishLaunchLanding`). True by default for the home garden; a screen that lands the entrance
   * on another picture (the first moment of the first day, D150) says false and publishes its own.
   */
  readonly landsLaunch?: boolean;
  /**
   * The first day told by the home (D150): the garden neither turns, zooms nor is held (the
   * story's own gestures are around it), a new stage shows at once instead of walking there step
   * by step (D26), and a new room is reached by a glide (the goal's sheet rising under it).
   */
  readonly tellsStory?: boolean;
  /**
   * The home's flat ground stays under its 3D garden once the 3D has drawn (D159), as the first
   * day's does (D152): where the GL does not draw its lake or its earth, as the simulator's did
   * for one to three minutes, the flat ground is seen, not the sky's gradient. Only the home
   * says it. The iOS check says no for the hair's guard, which photographs what the GL draws alone
   * (`-screenCheckHairGuard`, D164).
   */
  readonly keepsFlatGround?: boolean;
  /**
   * D162: whether a drag that starts vertically tilts the garden at once. True by default (the
   * home, full screen, nothing scrolls under it); false on a page that scrolls (a friend's), where
   * a vertical drag scrolls the page and a sideways one turns the garden (gestures.md › Best
   * practices: no unique gesture for a standard action like scrolling a long view).
   */
  readonly ownsVerticalDrag?: boolean;
  /**
   * D162: the name under which the iOS check reads whether this garden is at rest. The home's by
   * default; a friend's page has its own, under the home that stays mounted behind it.
   */
  readonly restHandle?: string;
}

export interface GardenView3DProps {
  /** The garden to show, exactly as the garden module describes it. */
  state: GardenState;
  hintPlacement?: GardenHintPlacement;
  /**
   * Takes all the height its parent gives instead of the picture's own proportions. The garden
   * is then centred in it, and what a zoom shows beyond the picture dissolves at the edges.
   */
  fill?: boolean;
  /**
   * The person's own garden: the plant of the hizb in progress grows on screen from where it was
   * last seen, once (owner, 25 November 2026). Off for a friend's garden, shown as it is.
   */
  playsGrowth?: boolean;
  /**
   * The screen is in front: false while the reader is pushed over it or another tab is chosen. A
   * growth waits for it, and the GL context is let go until it comes back (D52, D57).
   */
  isActive?: boolean;
  /** The garden's art: level 1 by default, or a downloaded level garden (D46). */
  art?: GardenArt;
  /** A colour cast on the still picture (the night's, D149). */
  tint?: GardenSceneTint | null;
  /**
   * D162: what stands in for the still picture until the 3D garden has taken its place, for an
   * art whose pictures are not on the device (a level garden whose model alone is there). Never
   * another garden's picture.
   */
  still?: ReactNode;
  /** What VoiceOver says of the scene, in place of the words of the garden's state (home, D112). */
  label?: string;
  /** The home garden, full screen and alive; absent, the still garden of the pictures. */
  living?: LivingGarden;
  testID?: string;
}

/** What the home screen can ask of its garden. */
export interface GardenControls {
  /**
   * Stops the return glide (the plant takes its size, the camera comes back) or the passage to a
   * friend's garden (nothing opens).
   */
  readonly interrupt: () => void;
  /** Goes to look at the growing plant, or comes back from it. */
  readonly lookAtGrowth: () => void;
  /** Turns a quarter with a wave of light, then calls `onDone` (the friend's garden opens). */
  readonly passToFriend: (onDone: () => void) => void;
  /** Back from the friend's garden: the camera where it was. */
  readonly comeBackFromFriend: () => void;
  /** v3: contemplates the garden (bigger, turning very slowly), or comes back from it. */
  readonly contemplate: (isOn: boolean) => void;
  /** A wave of light crosses the gold plan from the basin (the first goal reached, D111). */
  readonly wavePlan: () => void;
  /** D150: a stage shown in place of the state's (the thread of time), or null for its own. */
  readonly previewStage: (stage: GardenStage | null) => void;
  /** D150: plays a growth in place, without the camera's glide (the first water of day one). */
  readonly playInPlace: (
    segments: readonly GrowthSegment[],
    maxMs: number,
    onPlayed: () => void,
  ) => void;
  /** D150: whether the 3D garden is drawn (not before the entrance is gone, D149). */
  readonly isDrawn: () => boolean;
  /** D150: back at day one: the story's stage and the water it played in place go. */
  readonly endStory: () => void;
  /** D150: the lake spreads over the bare earth from the island (a fade with Reduce Motion). */
  readonly spreadGround: (ms: number, ease: (t: number) => number, onDone: () => void) => void;
}

/**
 * What the iOS check gives the home garden to photograph a moment (`screen-check/rest-signal.tsx`,
 * D117): a clock it can stop, and where to tell that the moment plays. Published only in the
 * check's build, and only for a launch that asks to see a moment: undefined everywhere else.
 */
interface GardenCheck {
  readonly frames: FrameScheduler;
  readonly onMoment: (moment: GrowthMoment) => void;
}

/** Whether the app is in the foreground: the living garden stops in the background. */
function useAppIsActive(isWatched: boolean): boolean {
  const [isActive, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    if (!isWatched) return undefined;
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, [isWatched]);
  return isActive;
}

/** A share as a percentage for a style, three decimals (`66.667%`). */
function percent(share: number): `${number}%` {
  return `${Math.round(share * 100_000) / 1000}%`;
}

/**
 * Where the GL view sits (D52): the whole garden view, or, on a screen of more than
 * `GARDEN_3D.maxPixelRatio` pixels per point, a smaller view at its centre scaled up to fill it.
 * expo-gl sizes its buffers from the GL view's own frame, which the scale of its parent does not
 * change: the buffers are those of the smaller view. Centred, so that a right-to-left layout
 * (which swaps left and right) places it the same.
 */
export function glFrameStyle(pixelRatio: number): ViewStyle {
  const share = Math.min(1, GARDEN_3D.maxPixelRatio / pixelRatio);
  if (share >= 1) return StyleSheet.absoluteFill;
  const margin = percent((1 - share) / 2);
  return {
    position: 'absolute',
    top: margin,
    left: margin,
    width: percent(share),
    height: percent(share),
    transform: [{ scale: 1 / share }],
  };
}

/** The circular arrow of the mockup's hint (visite.png). Both exist on iOS 16. */
const TURN_SYMBOL: IconSymbol = { ios: 'arrow.clockwise', android: 'rotate_right' };

/**
 * The garden in 3D (decision D40): the level-1 garden of the pictures, which turns under the
 * finger and zooms with a pinch (visite.png: « Glisse pour tourner, pince pour zoomer »). At rest
 * it is the picture: same models, same camera, same light, same stage for the same state.
 *
 * - **Never a blank box** (loading.md › Show something as soon as possible): the picture
 *   (`GardenScene`) is shown while the model loads and until the view has a size, and stays if
 *   the GL view or the model fails; the 3D garden fades in over it once its first frame is
 *   really drawn (a frame into an empty buffer is not one). If GL never draws, the picture stays.
 * - **The stage follows the state** as the pictures do: one step at a time, drying slower than
 *   reviving (D26), at once with Reduce Motion.
 * - **VoiceOver** reads one image, described in words as the picture is (voiceover.md ›
 *   Descriptions), with actions to turn it and to go back to the start (› Make charts and other
 *   infographics fully accessible: interactions available to VoiceOver too; gestures.md › Give
 *   people more than one way to interact).
 * - **A first-time hint**, gone after the first turn or zoom on any garden, for good (onboarding.md
 *   › context-specific tips, near the area they refer to). Hidden from VoiceOver, which has the
 *   actions instead.
 * - **The plant of the hizb in progress grows with its pages** (owner, 25 November 2026): a
 *   sprout from the first counted page, then a young tree, its branches, its leaves. On the
 *   person's own garden the growth since it was last seen plays once when the garden comes into
 *   view, in the render loop (no React render per frame); with Reduce Motion it is shown at once.
 * - **Drawn only when something changes**: a gesture, a glide, a new stage, a growth. Idle, it
 *   costs nothing.
 */
export function GardenView3D({
  state,
  hintPlacement = 'overlay',
  fill = false,
  playsGrowth = false,
  isActive = true,
  art = LEVEL_1_ART,
  tint = null,
  still,
  label,
  living,
  testID = 'garden-3d',
}: GardenView3DProps) {
  const isLiving = living !== undefined;
  const isAppActive = useAppIsActive(isLiving);
  const isShown = isActive && isAppActive;

  const { t } = useGenderedTranslation('garden');
  const isMotionReduced = useReducedMotion();
  // The home garden starts its 3D once the entrance of the day is gone (D149): its still picture,
  // the same garden at rest, is what the entrance comes down onto and what stays meanwhile.
  const waitsForEntrance = useWaitsForEntrance(isLiving);
  const modelStatus = useGardenModel(art, !waitsForEntrance);
  const hint = useGardenHint();
  const [isReady, setReady] = useState(false);
  const [hasFailed, setFailed] = useState(false);
  // The GL view is made once the view has a size: a context made at 0 by 0 draws nothing.
  const [viewSize, setViewSize] = useState<{ width: number; height: number } | null>(null);
  const hasSize = viewSize !== null;
  const containerRef = useRef<HostInstance>(null);
  const [windowOffset, setWindowOffset] = useState<{ x: number; y: number } | null>(null);
  const [reveal] = useState(() => new Animated.Value(0));
  // The 3D garden has taken the picture's place, whole (the end of the fade): the check waits.
  const isRevealed = useRef(false);
  // The still picture and its ground stay under the 3D garden until its fade has ended: removed
  // at its first frame, they left the sky alone for the fade's 0.2 s (seen on the first day's
  // arrival, D150: the ground under the still picture is drawn since D149).
  const [isRevealDone, setRevealDone] = useState(false);
  // The home is contemplated (its frame is the contemplated screen's), and its camera is where the
  // flat ground's horizon is the rest's (D159).
  const [isContemplating, setContemplating] = useState(false);
  const [isCameraAtRest, setCameraAtRest] = useState(true);
  // The check's clock for the home garden, when it photographs a moment (none in any other build).
  const [check] = useState(() => (isLiving ? getHandle<GardenCheck>('garden-check') : undefined));
  // The check reads the ground at each photograph of the home garden (D153), and holds the first
  // frame for the hair's guard (D164): only in its build, where its rest signal opened this handle
  // before the garden mounted.
  const [groundCheck] = useState(() =>
    isLiving ? getHandle<GroundCheckRequest>(GROUND_CHECK_HANDLE) : undefined,
  );
  const [surface] = useState(
    () =>
      new GardenSurface({
        anchor: isLiving ? 'stage' : fill ? 'center' : 'bottom',
        living: isLiving,
        glides: isLiving,
        restsOnReturn: isLiving,
        onReady: () => setReady(true),
        onFail: (error) => {
          console.warn('The 3D garden stopped; the picture stays.', error);
          setFailed(true);
        },
        note: noteNative,
        pixelRatio: () => Math.min(PixelRatio.get(), GARDEN_3D.maxPixelRatio),
        frames: check?.frames,
        diagnosesGround: groundCheck !== undefined,
        holdsFirstFrame: groundCheck?.holdsFirstFrame,
      }),
  );

  // The same stage as the pictures, walked step by step when the state jumps (D26).
  const target = gardenStage(state);
  const targetKey = `${target.count}-${target.water}-${target.foliage}`;
  // A new object only when the stage changes, so that a walk is not restarted by a render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const targetPicture = useMemo(() => ({ stage: target }), [targetKey]);
  const tellsStory = living?.tellsStory === true;
  const { picture } = useGardenPictureSequence(
    targetPicture,
    art.images,
    tellsStory ? { fadeMs: 0 } : undefined,
  );
  const stage = picture?.stage ?? target;

  useEffect(() => surface.setStage(stage), [stage, surface]);
  // The plant of the hizb in progress, growing with its pages: played in the render loop.
  const playback = useGrowthPlayback(surface, state, {
    remembers: playsGrowth,
    isActive: isShown,
    isReady: isReady && !hasFailed,
    isMotionReduced,
  });
  useEffect(() => surface.setMotionReduced(isMotionReduced), [isMotionReduced, surface]);
  useEffect(() => surface.setActive(isShown), [isShown, surface]);
  // Every garden lets its GL go while its screen is not in front (D52 for the home, D57 for the
  // still gardens): its buffers, its shadow map and its programs are the largest part of the
  // app's memory. A friend's page stays mounted in its tab when another tab is chosen, and its
  // context stayed with it (iPhone 13 closure of 29 November 2026). Back in front, the picture
  // shows until the first frame of a new context.
  const keepsGl = isActive;
  useLayoutEffect(() => {
    if (!keepsGl) return undefined;
    // In the commit that removes the GL view, as the surface's own dispose.
    return () => {
      surface.detach();
      setReady(false);
      reveal.setValue(0);
      isRevealed.current = false;
      setRevealDone(false);
    };
  }, [keepsGl, surface, reveal]);
  // The light follows the phone (owner, 27 November 2026): the sensor runs only while the living
  // garden is seen and motion is not reduced, at most 30 samples a second, outside React.
  const followsTilt = isLiving && isShown && !isMotionReduced;
  useEffect(() => {
    if (!followsTilt) return undefined;
    noteNative('motion sensor: on');
    const stop = deviceGravity.watch(
      (gravity) => surface.setTiltSample(gravityTilt(gravity)),
      TILT.sampleMs,
    );
    return () => {
      stop();
      surface.setTiltSample(null);
      noteNative('motion sensor: off');
    };
  }, [followsTilt, surface]);
  const sky = living?.sky;
  useEffect(() => {
    if (sky !== undefined) surface.setSky(sky);
  }, [sky, surface]);
  const life = living?.life;
  useEffect(() => {
    if (life !== undefined) surface.setLife(life);
  }, [life, surface]);
  // The loops of the plan as a text: a new array with the same loops changes nothing.
  const planKey = (living?.plan ?? []).map((isShown) => (isShown ? '1' : '0')).join('');
  const plan = useMemo(() => [...planKey].map((mark) => mark === '1'), [planKey]);
  const showsPlan = plan.includes(true);
  useEffect(() => surface.setPlan(plan), [plan, surface]);
  const growthRing = living?.growthRing ?? 'pulse';
  useEffect(() => surface.setGrowthRingLook(growthRing), [growthRing, surface]);
  const growthRingPlace = living?.growthRingPlace ?? 'growth';
  useEffect(() => surface.setGrowthRingPlace(growthRingPlace), [growthRingPlace, surface]);
  const waterMood = living?.waterMood ?? 'running';
  useEffect(() => surface.setWaterMood(waterMood), [waterMood, surface]);
  const ground = living?.ground ?? 'none';
  useEffect(() => surface.setGround(ground), [ground, surface]);
  const sunPlace = living?.sunPlace ?? null;
  useEffect(() => surface.setSunPlace(sunPlace), [sunPlace, surface]);
  // The frame of the garden for this view (« l'île entière »): the whole island in the room the
  // layout leaves it, or in its own view for a garden on its own (a friend's, a badge's, a band).
  // The still picture is laid in the same box, so that the 3D garden replaces it without a jump.
  const room = living?.room ?? null;
  const roomTop = room?.top ?? null;
  const roomBottom = room?.bottom ?? null;
  const framing = living?.framing ?? 'island';
  const stageFrame = useMemo(() => {
    if (viewSize === null) return null;
    const measured =
      roomTop === null || roomBottom === null ? null : { top: roomTop, bottom: roomBottom };
    const frame = stageFrameFor(viewSize, measured, { fades: !isLiving, framing });
    return { frame, picture: stagePictureRect(viewSize, frame) };
  }, [isLiving, viewSize, roomTop, roomBottom, framing]);
  // The way the garden rests changed (the whole island, then the close garden: D111): the frame
  // glides there if the garden is seen; a room measured again moves it at once, as before.
  const framed = useRef(framing);
  useEffect(() => {
    if (stageFrame === null) return;
    const changed = framed.current !== framing;
    framed.current = framing;
    surface.setAnchor(stageFrame.frame, changed || tellsStory);
  }, [stageFrame, framing, surface, tellsStory]);
  const contemplateTop = living?.contemplateRoom?.top ?? null;
  const contemplateBottom = living?.contemplateRoom?.bottom ?? null;
  // The frame of the contemplated garden: the surface goes there, and so does the flat ground.
  const contemplateFrame = useMemo(() => {
    if (!isLiving || viewSize === null) return null;
    const measured =
      contemplateTop === null || contemplateBottom === null
        ? null
        : { top: contemplateTop, bottom: contemplateBottom };
    return stageFrameFor(viewSize, measured);
  }, [isLiving, viewSize, contemplateTop, contemplateBottom]);
  useEffect(() => {
    if (contemplateFrame !== null) surface.setContemplateAnchor(contemplateFrame);
  }, [contemplateFrame, surface]);
  // Whether the camera's horizon is the rest's, for the flat ground (D159): read every `pollMs`
  // while that ground is kept and seen (no event tells of every move: the double tap's zoom
  // tells nothing), never in the render loop. A few numbers of the controller; the state changes
  // only when the answer does.
  const checkCamera = useCallback(
    () => setCameraAtRest(isHorizonAtRest(surface.controller.orbit)),
    [surface],
  );
  const onGrow = living?.onGrow;
  const onGlideChange = living?.onGlideChange;
  const beforeGrow = living?.beforeGrow;
  useEffect(() => {
    // The check is told of the moment that plays, on the frame it does (it holds its clock then).
    const grows =
      check === undefined
        ? onGrow
        : (moment: GrowthMoment) => {
            check.onMoment(moment);
            onGrow?.(moment);
          };
    surface.setGlideListeners({ onGrow: grows, onGlideChange, beforeGrow });
  }, [onGrow, onGlideChange, beforeGrow, surface, check]);
  const onControlsReady = living?.onControlsReady;
  useEffect(() => {
    if (onControlsReady === undefined) return undefined;
    onControlsReady({
      interrupt: () => {
        surface.interruptGlide();
        surface.cancelPassage();
      },
      lookAtGrowth: () => surface.lookAtGrowth(),
      passToFriend: (onDone) => surface.passToFriend(onDone),
      comeBackFromFriend: () => surface.comeBackFromFriend(),
      // The flat ground goes to the contemplated frame's horizon with the surface (D159).
      contemplate: (isOn) => {
        surface.contemplate(isOn);
        setContemplating(surface.isContemplating);
      },
      wavePlan: () => surface.wavePlan(),
      previewStage: (stage) => surface.previewStage(stage),
      playInPlace: (segments, maxMs, onPlayed) => surface.playInPlace(segments, maxMs, onPlayed),
      spreadGround: (ms, ease, onDone) => surface.spreadGround(ms, ease, onDone),
      endStory: () => surface.endStory(),
      isDrawn: () => surface.isDrawn,
    });
    return () => onControlsReady(null);
  }, [onControlsReady, surface]);
  const onAnchors = living?.onAnchors;
  useEffect(() => {
    surface.setAnchorListener(onAnchors);
    return () => surface.setAnchorListener(undefined);
  }, [onAnchors, surface]);
  useEffect(() => surface.setOnUse(hint.retire), [hint.retire, surface]);
  // In the commit that removes the GL view, not after it (a passive effect runs later): from
  // then on no frame, gesture event or layout can draw into the context that leaves with it.
  useLayoutEffect(() => () => surface.dispose(), [surface]);

  // The iOS check's automatic run turns and zooms the garden through its controller; nothing in
  // any other build (the handle is only kept when the check opened it).
  useEffect(() => publishHandle('garden-controller', surface.controller), [surface]);
  // The iOS check photographs the home garden at rest, when the garden says so and not after a
  // wait (D117): its first frame really on the screen and the fade over it done, or its picture
  // for good; the growth to play known; nothing gliding, growing or fading. Same rule: nothing
  // is kept in any other build.
  const settled = useRef({ isReady: false, hasPicture: false, isLoaded: false });
  useEffect(() => {
    settled.current = {
      isReady: isReady && !hasFailed,
      hasPicture: hasFailed || modelStatus.status === 'failed',
      isLoaded: playback.isLoaded,
    };
  });
  const restHandle = living?.restHandle ?? 'home-garden-rest';
  useEffect(() => {
    if (!isLiving) return undefined;
    return publishHandle(restHandle, {
      isAtRest: () => {
        const now = settled.current;
        if (now.hasPicture) return true;
        return now.isReady && now.isLoaded && isRevealed.current && surface.isAtRest;
      },
      settle: () => surface.settle(),
      diagnose: () => surface.diagnoseGround(),
      // D155: what keeps the garden from rest, written when the check's word is long in coming.
      whyNotAtRest: () => {
        const now = settled.current;
        const said = (name: string, value: boolean) => `${name}:${value ? 'yes' : 'no'}`;
        return [
          said('picture', now.hasPicture),
          said('ready', now.isReady),
          said('loaded', now.isLoaded),
          said('revealed', isRevealed.current),
          said('still', surface.isAtRest),
        ].join(',');
      },
      // D162: the check photographs a friend's garden turned, as a finger or VoiceOver turns it.
      turnBy: (angle: number) => surface.controller.turnBy(angle),
    });
  }, [isLiving, surface, restHandle]);

  const gesture = useGardenGestures(
    surface.controller,
    isReady && !hasFailed && !tellsStory,
    testID,
    isLiving && living?.ownsVerticalDrag !== false,
    living?.hold,
    living?.pull,
  );
  const contemplateAction = living?.contemplateAction;
  const model = modelStatus.status === 'ready' ? modelStatus.model : null;

  const onContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      if (model !== null) surface.attach(gl, model);
    },
    [model, surface],
  );

  useEffect(() => {
    if (!isReady) return undefined;
    const fade = Animated.timing(reveal, {
      toValue: 1,
      duration: GARDEN_3D.revealMs,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start(({ finished }) => {
      if (finished) {
        isRevealed.current = true;
        setRevealDone(true);
      }
    });
    return () => fade.stop();
  }, [isReady, reveal]);

  const resizeFrame = useRef<number | null>(null);
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      // Where the view lies in the window: the entrance lands on it in the window's points.
      containerRef.current?.measureInWindow((x, y) =>
        setWindowOffset((was) => (was !== null && was.x === x && was.y === y ? was : { x, y })),
      );
      if (width > 0 && height > 0) {
        setViewSize((size) =>
          size !== null && size.width === width && size.height === height
            ? size
            : { width, height },
        );
      }
      // expo-gl resizes its drawing buffer with the view: draw at the new size next frame.
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current);
      resizeFrame.current = requestAnimationFrame(() => {
        resizeFrame.current = null;
        surface.setSize({ width, height });
      });
    },
    [surface],
  );
  useEffect(
    () => () => {
      if (resizeFrame.current !== null) cancelAnimationFrame(resizeFrame.current);
    },
    [],
  );

  const onAccessibilityAction = useCallback(
    (event: AccessibilityActionEvent) => {
      const turn = GARDEN_3D.accessibilityTurn;
      if (event.nativeEvent.actionName === 'turnLeft') surface.controller.turnBy(-turn);
      else if (event.nativeEvent.actionName === 'turnRight') surface.controller.turnBy(turn);
      else if (event.nativeEvent.actionName === 'reset') surface.controller.reset();
      else if (event.nativeEvent.actionName === 'contemplate') contemplateAction?.onActivate();
    },
    [surface, contemplateAction],
  );

  // The still picture at night, before the 3D garden: the day's picture under the night's cast
  // (D149, the mockup's « teint de nuit »), the same in the entrance that comes down onto it.
  const night = living?.sky.night ?? 0;
  const stillTint = useMemo<GardenSceneTint | null>(
    () =>
      tint ??
      (night > 0
        ? { color: entranceLook.nightCast.color, opacity: entranceLook.nightCast.opacity * night }
        : null),
    [tint, night],
  );
  useLaunchLanding({
    isLanding: isLiving && living?.landsLaunch !== false,
    state,
    art,
    tint: stillTint,
    label,
    sky: living?.sky ?? null,
    ground: living?.ground ?? 'none',
    skyBody: living?.skyBody,
    focusTitle: living?.focusTitle,
    stage: stageFrame,
    view: viewSize,
    offset: windowOffset,
    isRoomMeasured: roomTop !== null && roomBottom !== null,
  });

  // The ground the still home garden rests on until its 3D fades over it (D149): the lake, or the
  // earth, from the horizon of the camera at rest. The entrance comes down onto exactly this.
  const livingSky = living?.sky ?? null;
  const livingGround = living?.ground ?? 'none';
  const livingSkyBodyX = living?.skyBody?.x ?? null;
  // The frame the horizon is of: the garden's, or the contemplated one's while it is contemplated
  // (D159: the surface goes to that frame, `GardenSurface.contemplate`).
  const isOnContemplatedFrame = isContemplating && contemplateFrame !== null;
  const groundFrame = isOnContemplatedFrame ? contemplateFrame : (stageFrame?.frame ?? null);
  const stillGround = useMemo(() => {
    if (!isLiving || livingSky === null || livingGround === 'none') return null;
    if (groundFrame === null || viewSize === null) return null;
    const { horizonY } = landingPoints(groundFrame, viewSize, { x: 0, y: 0 });
    // The lake's bed when the water is not there (D165): the same as the 3D bed draws, its light
    // from the side the screen draws the moon on (the trailing end until the header is laid out,
    // as the 3D garden's `setSunPlace(null)`).
    const bed =
      livingGround === 'lake'
        ? null
        : bedSceneOf({
            kind: livingGround,
            sky: livingSky,
            frame: groundFrame,
            view: viewSize,
            bodyX: livingSkyBodyX ?? viewSize.width,
          });
    const lake = livingGround === 'lake' ? lakeLookOf(livingSky) : null;
    return {
      horizonY,
      width: viewSize.width,
      depth: Math.max(0, viewSize.height - horizonY),
      far: lake?.far ?? bed?.look.far ?? livingSky.low,
      near: lake?.near ?? bed?.look.near ?? livingSky.low,
      skyLow: livingSky.low,
      isNight: livingSky.night >= 0.5,
      isWater: lake !== null,
      bed,
      frame: groundFrame,
    };
  }, [isLiving, livingSky, livingGround, livingSkyBodyX, groundFrame, viewSize]);

  const shows3D = model !== null && !hasFailed && hasSize && keepsGl && !waitsForEntrance;
  const isInteractive = shows3D && isReady;
  // The still picture until the 3D garden has taken its place, whole.
  const showsStill = !(isInteractive && isRevealDone);
  // The first day's ground stays drawn under its 3D while the story is told (D152): on the iOS
  // simulator the GL view drew the island and not the lake or the earth around it (moments 2
  // and 3, the goal's sky in a cut). Of the kind the moment says; it follows the 3D's glide.
  // The home's stays too (D159), where its camera's horizon is known (`ground-follow.ts`): the
  // same net, for the lake the GL did not draw on the home of the mature garden.
  const keepsHomeGround = living?.keepsFlatGround === true && !tellsStory;
  const keepsGround = tellsStory || keepsHomeGround;
  const groundGlide = useGroundGlide(
    stillGround?.horizonY ?? null,
    { framing, isContemplating: isOnContemplatedFrame },
    { glides: keepsGround && isReady && !isMotionReduced && isShown, tellsStory },
  );
  // The camera is read while the home's ground is kept and seen: every `pollMs`.
  const looksAtCamera = keepsHomeGround && isRevealDone && isShown;
  useEffect(() => {
    if (!looksAtCamera) return undefined;
    const timer = setInterval(checkCamera, GARDEN_3D.groundFollow.pollMs);
    return () => clearInterval(timer);
  }, [looksAtCamera, checkCamera]);
  const showsGround = showsStill || tellsStory || (keepsHomeGround && isCameraAtRest);
  const accessibilityActions = [
    ...(isInteractive
      ? [
          { name: 'turnLeft', label: t('view3d.turnLeft') },
          { name: 'turnRight', label: t('view3d.turnRight') },
          { name: 'reset', label: t('view3d.reset') },
        ]
      : []),
    // Contemplating needs no 3D: the still picture can be contemplated too.
    ...(contemplateAction === undefined
      ? []
      : [{ name: 'contemplate', label: contemplateAction.label }]),
  ];
  // Until the 3D garden draws its first frame (or for good, if it cannot), the still picture is
  // what shows: the same camera at rest, in the same frame (D40). The home callout is pinned to its
  // fountain, where nothing grows on screen, so that it shows at once and not only after a GL
  // frame (the iOS simulator's photographs of 29 November 2026 showed no callout at all). From the
  // first frame on, the surface tells where the plant and the fountain really are.
  const pictureFrame = stageFrame?.frame ?? null;
  useEffect(() => {
    if (onAnchors === undefined || isInteractive || pictureFrame === null || viewSize === null) {
      return;
    }
    onAnchors({
      growth: null,
      centre: projectGardenPoint(DEFAULT_ORBIT, pictureFrame, viewSize, GARDEN_3D.centreAnchor),
    });
    // A frame already drawn whose news this would cover tells it again.
    surface.retellAnchors();
  }, [onAnchors, isInteractive, pictureFrame, viewSize, surface]);
  const showsHint = hint.isShown && isInteractive && hintPlacement !== 'none';
  const hintPill = (
    <View
      style={[styles.hint, hintPlacement === 'overlay' ? styles.hintOverlay : styles.hintBelow]}
      // VoiceOver has the actions and their hint instead.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID={`${testID}-hint`}
    >
      <Pill
        symbol={TURN_SYMBOL}
        symbolColor="label"
        label={t('view3d.hint')}
        accessibilityLabel={t('view3d.hint')}
      />
    </View>
  );

  return (
    <View style={[styles.container, (fill || isLiving) && styles.fill]}>
      <View
        ref={containerRef}
        style={fill || isLiving ? styles.fill : styles.band}
        onLayout={onLayout}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label ?? gardenSceneLabel(state, t)}
        accessibilityHint={isInteractive ? t('view3d.accessibilityHint') : undefined}
        accessibilityActions={accessibilityActions.length > 0 ? accessibilityActions : undefined}
        onAccessibilityAction={onAccessibilityAction}
        testID={testID}
      >
        {stillGround === null || !showsGround ? null : (
          <View
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
          >
            <Animated.View
              style={[
                styles.stillGround,
                { top: stillGround.horizonY, transform: [{ translateY: groundGlide }] },
              ]}
              testID={`${testID}-still-ground`}
            >
              {stillGround.bed === null ? (
                <StillLake
                  width={stillGround.width}
                  depth={stillGround.depth}
                  far={stillGround.far}
                  near={stillGround.near}
                  skyLow={stillGround.skyLow}
                  isNight={stillGround.isNight}
                  isWater={stillGround.isWater}
                />
              ) : (
                <StillBed scene={stillGround.bed} frame={stillGround.frame} />
              )}
              {/* Under the box, in the colour its foot ends in: where the horizon glides down the
                  box is lifted, and no band of sky may show under it (D159). */}
              <View
                style={[
                  styles.stillGroundFoot,
                  { height: viewSize?.height ?? 0, backgroundColor: stillGround.near },
                ]}
                testID={`${testID}-still-ground-foot`}
              />
            </Animated.View>
          </View>
        )}
        {showsStill ? (
          <View
            style={StyleSheet.absoluteFill}
            // The scene is described once, by this view.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
          >
            {still !== undefined ? (
              still
            ) : stageFrame !== null ? (
              <View
                style={[
                  styles.stagePicture,
                  // Centred: the same inset on both sides, so the box is the same in Arabic.
                  {
                    left: stageFrame.picture.left,
                    right: stageFrame.picture.left,
                    top: stageFrame.picture.top,
                    height: stageFrame.picture.height,
                  },
                ]}
              >
                <GardenScene
                  state={state}
                  size="fill"
                  anchor="center"
                  art={art}
                  tint={stillTint}
                  label={label}
                />
              </View>
            ) : (
              <GardenScene
                state={state}
                size={fill || isLiving ? 'fill' : 'band'}
                anchor={fill || isLiving ? 'center' : 'bottom'}
                art={art}
                tint={stillTint}
                label={label}
              />
            )}
            {stageFrame !== null && showsPlan && viewSize !== null ? (
              <EarthPlanPicture frame={stageFrame.frame} view={viewSize} shown={plan} />
            ) : null}
            {/* The island's wall under the bed's level is the bed's (D165): the picture shows the
                island down to its foot, the 3D bed hides what is under it. */}
            {stillGround === null || stillGround.bed === null || viewSize === null ? null : (
              <Animated.View
                style={[
                  styles.stillGround,
                  { top: stillGround.horizonY, transform: [{ translateY: groundGlide }] },
                ]}
              >
                <StillBed
                  scene={stillGround.bed}
                  frame={stillGround.frame}
                  clip={wallBelowBed(stillGround.frame, viewSize)}
                  testID={`${testID}-still-wall`}
                />
              </Animated.View>
            )}
          </View>
        ) : null}
        {shows3D ? (
          // The screens around have no gesture root of their own (the reader has its own too).
          <GestureHandlerRootView style={StyleSheet.absoluteFill}>
            <GestureDetector gesture={gesture}>
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: reveal }]}>
                <View
                  style={glFrameStyle(PixelRatio.get())}
                  collapsable={false}
                  testID={`${testID}-gl-frame`}
                >
                  <GLView
                    style={StyleSheet.absoluteFill}
                    onContextCreate={onContextCreate}
                    testID={`${testID}-gl`}
                  />
                </View>
              </Animated.View>
            </GestureDetector>
          </GestureHandlerRootView>
        ) : null}
        {showsHint && hintPlacement === 'overlay' ? hintPill : null}
      </View>
      {showsHint && hintPlacement === 'below' ? hintPill : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch' },
  fill: { flex: 1 },
  band: { alignSelf: 'stretch', aspectRatio: GARDEN_PICTURE_ASPECT_RATIO },
  hint: { alignItems: 'center' },
  hintOverlay: { position: 'absolute', start: 0, end: 0, bottom: spacing.sm },
  // The same air under the hint as above it: what follows must not touch it.
  hintBelow: { paddingVertical: spacing.sm },
  stagePicture: { position: 'absolute' },
  stillGround: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  stillGroundFoot: { position: 'absolute', left: 0, right: 0, top: '100%' },
});

/**
 * The still ground's horizon follows the 3D frame when it glides to a new frame (D152: the story's
 * close framing, then the goal's whole island; D159: the home's two ways of resting, and its
 * contemplation): from where it was, on the frame's own curve and time (`groundGlideMs`,
 * `glide.easeInOut`). At once when the 3D does not glide.
 */
function useGroundGlide(
  horizonY: number | null,
  move: GroundMove,
  can: { readonly glides: boolean; readonly tellsStory: boolean },
): Animated.Value {
  const [shift] = useState(() => new Animated.Value(0));
  const last = useRef<{ horizonY: number | null; move: GroundMove }>({ horizonY: null, move });
  const { framing, isContemplating } = move;
  const { glides, tellsStory } = can;
  useEffect(() => {
    const was = last.current;
    const now = { framing, isContemplating };
    last.current = { horizonY, move: now };
    const ms =
      horizonY === null || was.horizonY === null || was.horizonY === horizonY
        ? 0
        : groundGlideMs(was.move, now, { glides, tellsStory });
    if (ms <= 0 || horizonY === null || was.horizonY === null) {
      shift.setValue(0);
      return undefined;
    }
    shift.setValue(was.horizonY - horizonY);
    const { x1, y1, x2, y2 } = GARDEN_3D.glide.easeInOut;
    const run = Animated.timing(shift, {
      toValue: 0,
      duration: ms,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: Platform.OS !== 'web',
    });
    run.start();
    return () => run.stop();
  }, [horizonY, framing, isContemplating, glides, tellsStory, shift]);
  return shift;
}

/** Whether a living garden still waits for the entrance of the day to be gone (D149). */
function useWaitsForEntrance(isLiving: boolean): boolean {
  const isShown = useSyncExternalStore(onEntranceGone, isEntranceShown, isEntranceShown);
  return isLiving && isShown;
}
