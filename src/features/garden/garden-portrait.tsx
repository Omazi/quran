import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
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
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { GARDEN_STYLES, type GardenStyleId } from '@/domain/levels';
import { noteNative } from '@/features/diagnostics';
import { publishHandle } from '@/features/screen-check/handles';
import { screenCheckClock } from '@/features/screen-check/pinned-clock';
import { useSunMoment } from '@/features/sky-clock';
import { motion } from '@/ui';

import { LEVEL_1_ART, type GardenArt } from './garden-art';
import { GardenScene } from './garden-scene';
import { GARDEN_3D } from './garden3d/config';
import { glFrameStyle } from './garden3d/garden-view-3d';
import { stagePictureRect } from './garden3d/stage-frame';
import { useGardenModel } from './garden3d/use-garden-model';
import { PORTRAIT } from './portrait/config';
import {
  PORTRAIT_ASPECT_RATIO,
  portraitFrameFor,
  portraitRequest,
  portraitScene,
  type PortraitThirst,
} from './portrait/portrait-state';
import { PortraitSurface } from './portrait/portrait-surface';
import { skyHourAt } from './sky/sky-state';

/**
 * Which garden a person has: the style of their level (`GardenStyleId`), the same value the home
 * screen chooses its garden by (`useGardenArt(progression.styleId)`).
 */
export type GardenVariantId = GardenStyleId;

export interface GardenPortraitProps {
  /** The level's garden (the same type the home screen chooses its garden by). */
  readonly variant: GardenVariantId;
  /** The garden as it was with this many hizb finished (0: the bare earth). */
  readonly hizbDone: number;
  /** The pages read in the hizb in progress that evening (the element that grows); 0 by default. */
  readonly pagesInHizb?: number;
  /** The hour whose sky and light are taken; by default the hour now (`skyHourAt`). */
  readonly hour?: number;
  /** The elements in the gold glow (those come in the period): ids of the catalogue. */
  readonly glow?: readonly string[];
  /** One element lit, the rest of the garden dimmed (a word touched, or the day under the finger). */
  readonly focus?: string | null;
  /**
   * The garden's thirst now (D142): its water and its days without reading, as the garden module
   * gives them. The portrait then shows the thirst the home shows. Absent: the evening is shown
   * watered, as a past evening of the band is.
   */
  readonly thirst?: PortraitThirst | null;
  /** Called when the image asked for is on the screen. */
  readonly onShown?: () => void;
  /**
   * Its place and size. With no size it takes the width it is given and its own proportions
   * (`PORTRAIT_ASPECT_RATIO`); with a width and a height, that box.
   */
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  /**
   * Added to the contract (D133): the art of `variant` when it is not the level-1 garden that
   * ships with the app (`useGardenArt(styleId).art`, from `@/features/gardens`). Absent: level 1.
   */
  readonly art?: GardenArt;
  /**
   * Added to the contract (D133): false while the portrait's screen is not in front (another tab,
   * a pushed page). Its GL context is let go meanwhile (D52, D57). True by default.
   */
  readonly isActive?: boolean;
}

const NO_GLOW: readonly string[] = [];
const systemClock = screenCheckClock ?? (() => new Date());
const FADE_EASING = Easing.bezier(...motion.curves.out);

/** The hour of the mockup's day now, on the real sun (D51), as the home's sky. */
function useHourNow(): number {
  const { instant, place } = useSunMoment(systemClock);
  return useMemo(() => skyHourAt(instant, place), [instant, place]);
}

/** Whether the app is not in the background: iOS refuses the GPU there. */
function useAppIsAwake(): boolean {
  const [isAwake, setAwake] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setAwake(state !== 'background'),
    );
    return () => subscription.remove();
  }, []);
  return isAwake;
}

/**
 * The GL view, kept from taking the screen down with it: expo-gl's view throws in a browser
 * without WebGL (« Browser does not support WebGL », seen on the web export of D133). The portrait
 * then keeps its picture, as when the scene fails.
 */
class GlBoundary extends Component<{ onFail: (error: unknown) => void; children: ReactNode }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.onFail(error);
  }

  override render(): ReactNode {
    return this.state.hasFailed ? null : this.props.children;
  }
}

/**
 * The garden's portrait on the profile (D133, mockup « La semaine au jardin », 8 December 2026):
 * the whole island, three-quarter, at the home's angle, on its shadow, in the light of the hour,
 * as one still image per state. A new state (another evening, page, hour, glow or touched element)
 * fades in over 0.15 s (`PORTRAIT.fadeMs`); a finger running over the week asks faster than that,
 * and the last request wins.
 *
 * - **Never an empty frame** (loading.md › Show something as soon as possible): the still picture
 *   of the same state (the pictures of `garden-images`, without glow) shows until the 3D image is
 *   drawn, and for good without GL (a browser without WebGL, the tests, a phone that refuses).
 *   It lies exactly where the 3D garden draws the island, so the 3D image fades in over it.
 * - **The scene of the home**, not a copy (`PortraitSurface`): the same model, shaders and light,
 *   stopped, without a render loop. Its GL context is let go while the screen is not in front or
 *   the app is in the background, as the home's (D52, D57).
 * - **Decorative for VoiceOver** (voiceover.md › Exclude purely decorative images): the screen's
 *   words say what the garden shows.
 * - **Reduce Motion**: the same fade, nothing else (motion.md › Make motion optional; the plant
 *   that grows is shown at its size, never in motion).
 */
export function GardenPortrait({
  variant,
  hizbDone,
  pagesInHizb = 0,
  hour,
  glow = NO_GLOW,
  focus = null,
  thirst = null,
  onShown,
  style,
  testID = 'garden-portrait',
  art: givenArt,
  isActive = true,
}: GardenPortraitProps) {
  const art = givenArt ?? LEVEL_1_ART;
  const lacksArt = givenArt === undefined && variant !== GARDEN_STYLES[0];
  useEffect(() => {
    // The level-1 garden stands in, as on the home while a level's pack is not on the phone.
    if (lacksArt && __DEV__) console.warn(`GardenPortrait: no art given for ${variant}.`);
  }, [lacksArt, variant]);
  const hourNow = useHourNow();
  const shownHour = hour ?? hourNow;
  // The glow as a value: a new array with the same ids is the same image.
  const glowKey = [...glow].sort().join(',');
  const request = useMemo(
    () =>
      portraitRequest({
        hizbDone,
        pagesInHizb,
        hour: shownHour,
        glow: glowKey === '' ? [] : glowKey.split(','),
        focus,
        thirst,
      }),
    [hizbDone, pagesInHizb, shownHour, glowKey, focus, thirst],
  );
  // The still picture that stands in until the 3D image is there takes the same thirst, so that
  // nothing greens for an instant before drying (D142).
  const { state } = useMemo(
    () => portraitScene(hizbDone, pagesInHizb, undefined, thirst),
    [hizbDone, pagesInHizb, thirst],
  );

  const isAwake = useAppIsAwake();
  const keepsGl = isActive && isAwake;
  const modelStatus = useGardenModel(art);
  const [isReady, setReady] = useState(false);
  const [isRevealed, setRevealed] = useState(false);
  const [hasFailed, setFailed] = useState(false);
  const [viewSize, setViewSize] = useState<{ width: number; height: number } | null>(null);
  const [reveal] = useState(() => new Animated.Value(0));
  const onShownRef = useRef(onShown);
  useEffect(() => {
    onShownRef.current = onShown;
  });
  const isRevealedRef = useRef(false);
  const [surface] = useState(
    () =>
      new PortraitSurface({
        onReady: () => setReady(true),
        onFail: (error) => {
          console.warn('The garden portrait stopped; its picture stays.', error);
          setFailed(true);
        },
        note: noteNative,
        pixelRatio: () => Math.min(PixelRatio.get(), GARDEN_3D.maxPixelRatio),
      }),
  );

  useEffect(() => {
    // Once the 3D image covers the picture, its fades say when an image is shown.
    surface.setShownListener(() => {
      if (isRevealedRef.current) onShownRef.current?.();
    });
    return () => surface.setShownListener(undefined);
  }, [surface]);
  useEffect(() => surface.request(request), [request, surface]);
  const model = modelStatus.status === 'ready' ? modelStatus.model : null;
  const shows3D = model !== null && !hasFailed && viewSize !== null && keepsGl;
  // In the commit that removes the GL view, whatever removes it: its screen is no longer in
  // front, it failed, or its garden changed under it (a level garden's placeholder gives way to
  // its pack, `useGardenArt`: another model, another GL view). No frame can reach a context that
  // leaves with its view, and the 3D image is no longer on the screen: the picture shows again
  // until the next context has drawn. Kept across a change of garden, « revealed » hid the
  // picture over a view that had drawn nothing, and told the check the portrait was at rest:
  // it was photographed empty (simulator, 8 December 2026, « Oasis »).
  useLayoutEffect(() => {
    if (!shows3D) return undefined;
    return () => {
      surface.detach();
      setReady(false);
      setRevealed(false);
      isRevealedRef.current = false;
      reveal.setValue(0);
    };
  }, [shows3D, model, surface, reveal]);
  useLayoutEffect(() => () => surface.dispose(), [surface]);

  // The 3D image fades in over the picture (a fade, also with Reduce Motion); the picture goes
  // once it is covered.
  useEffect(() => {
    if (!isReady) return undefined;
    const fade = Animated.timing(reveal, {
      toValue: 1,
      duration: PORTRAIT.fadeMs,
      easing: FADE_EASING,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start(({ finished }) => {
      if (!finished) return;
      isRevealedRef.current = true;
      setRevealed(true);
      onShownRef.current?.();
    });
    return () => fade.stop();
  }, [isReady, reveal]);

  // The picture says it is shown once its own fade is over.
  useEffect(() => {
    if (isRevealedRef.current) return undefined;
    const timer = setTimeout(() => {
      if (!isRevealedRef.current) onShownRef.current?.();
    }, PORTRAIT.fadeMs);
    return () => clearTimeout(timer);
  }, [request.key]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      if (!(width > 0 && height > 0)) return;
      setViewSize((size) =>
        size !== null && size.width === width && size.height === height ? size : { width, height },
      );
      surface.setSize({ width, height });
    },
    [surface],
  );

  const onGlFail = useCallback((error: unknown) => {
    console.warn('The garden portrait has no GL here; its picture stays.', error);
    setFailed(true);
  }, []);

  // For the check's photograph (D117, as the home garden): at rest once the 3D image asked for
  // is whole on the screen, or on the picture when the 3D garden cannot come. In the app people
  // have, publishing keeps nothing (`handles.ts`).
  const staysOnPicture = hasFailed || modelStatus.status === 'failed';
  const staysOnPictureRef = useRef(staysOnPicture);
  useEffect(() => {
    staysOnPictureRef.current = staysOnPicture;
  });
  useEffect(
    () =>
      publishHandle('garden-portrait-rest', {
        isAtRest: () => staysOnPictureRef.current || (isRevealedRef.current && surface.isAtRest),
        settle: () => surface.settle(),
      }),
    [surface],
  );

  const onContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      if (model !== null) surface.attach(gl, model);
    },
    [model, surface],
  );

  const pictureRect = useMemo(
    () => (viewSize === null ? null : stagePictureRect(viewSize, portraitFrameFor(viewSize))),
    [viewSize],
  );
  const showsPicture = !(shows3D && isRevealed);
  const picture = (
    <GardenScene state={state} size="fill" anchor="center" art={art} fadeMs={PORTRAIT.fadeMs} />
  );

  // A screen that gives both a width and a height gives the box: the portrait's own proportions
  // step aside. With all three, the phone's layout engine (Yoga) works the width out again from
  // the height and the proportions, whatever width was asked: the island left the screen on one
  // side (simulator, 8 December 2026). A browser ignores the proportions there; the phone does not.
  const given = StyleSheet.flatten(style);
  const givesBox = given?.width !== undefined && given.height !== undefined;

  return (
    <View
      style={[givesBox ? styles.box : styles.root, style]}
      onLayout={onLayout}
      pointerEvents="none"
      // A decorative image: the screen's words say what it shows.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    >
      {showsPicture ? (
        pictureRect === null ? (
          picture
        ) : (
          <View
            style={[
              styles.picture,
              // Centred: the same inset on both sides, the same box in Arabic.
              {
                left: pictureRect.left,
                right: pictureRect.left,
                top: pictureRect.top,
                height: pictureRect.height,
              },
            ]}
            testID={`${testID}-picture`}
          >
            {picture}
          </View>
        )
      ) : null}
      {shows3D ? (
        <GlBoundary onFail={onGlFail}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: reveal }]}>
            <View style={glFrameStyle(PixelRatio.get())} collapsable={false}>
              <GLView
                style={StyleSheet.absoluteFill}
                onContextCreate={onContextCreate}
                testID={`${testID}-gl`}
              />
            </View>
          </Animated.View>
        </GlBoundary>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', aspectRatio: PORTRAIT_ASPECT_RATIO },
  box: { alignSelf: 'stretch' },
  picture: { position: 'absolute' },
});
