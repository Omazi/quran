/**
 * PREVIEW ONLY: the states of the garden's portrait (D133) one by one, to photograph them on the
 * web next to the mockup « La semaine au jardin » (`?portraitPreview=week-glow`). Development and
 * test builds only (`portrait-preview.ts`): a published build does not contain this file. Its
 * words are for the developers, in French, not in the locale files.
 */

import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { GARDEN_CATALOG } from '@/domain/garden';
import { AppText, SkyGradient, spacing } from '@/ui';

import { GardenPortrait, type GardenPortraitProps } from '../garden-portrait';
import { skyStateAt } from '../sky/sky-state';

/** The six things the mockup's week made grow: hizb 19 to 24. */
const WEEK = GARDEN_CATALOG.slice(18, 24).map((element) => element.id);
const FOUNTAIN = 'fountain';
const BASE = { variant: 'fountain-courtyard', hizbDone: 24, hour: 10.5 } as const;

export const PORTRAIT_PREVIEW_STATES: Readonly<
  Record<string, { readonly label: string; readonly props: Omit<GardenPortraitProps, 'testID'> }>
> = {
  day: { label: 'Jour, 10 h 30, sans lueur', props: BASE },
  'week-glow': { label: 'La semaine : six lueurs', props: { ...BASE, glow: WEEK } },
  night: { label: 'Nuit, 21 h 30, six lueurs', props: { ...BASE, hour: 21.5, glow: WEEK } },
  word: {
    label: 'Un mot touché : la fontaine',
    props: { ...BASE, glow: WEEK, focus: FOUNTAIN },
  },
  tuesday: {
    label: 'Le doigt sur mardi : la fontaine arrive',
    props: { ...BASE, hizbDone: 20, focus: FOUNTAIN },
  },
  'tuesday-night': {
    label: 'Mardi, la nuit',
    props: { ...BASE, hizbDone: 20, hour: 21.5, focus: FOUNTAIN },
  },
  growing: {
    label: 'Un soir où le figuier pousse (5 pages)',
    props: { ...BASE, hizbDone: 20, pagesInHizb: 5 },
  },
  first: { label: 'Premier jour : la terre nue', props: { ...BASE, hizbDone: 0 } },
};

/** The state asked for in the address (web), or every state one under the other. */
function stateInAddress(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('portraitPreview');
}

/** The finger on the week: seven evenings a second, three times over (`?portraitPreview=scrub`). */
function Scrub() {
  const [index, setIndex] = useState(0);
  const evenings = [18, 19, 20, 21, 22, 23, 24];
  useEffect(() => {
    const record = globalThis as { portraitShown?: number[]; portraitAsked?: number[] };
    record.portraitShown = [];
    record.portraitAsked = [];
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      if (step >= evenings.length * 3) clearInterval(timer);
      setIndex(step % evenings.length);
      record.portraitAsked?.push(evenings[step % evenings.length] ?? 0);
    }, 1000 / evenings.length);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hizbDone = evenings[index] ?? 24;
  return (
    <Frame label={`Glisser : mardi… soir ${hizbDone}`} hour={BASE.hour}>
      <GardenPortrait
        {...BASE}
        hizbDone={hizbDone}
        glow={[GARDEN_CATALOG[hizbDone - 1]?.id ?? FOUNTAIN]}
        onShown={() => (globalThis as { portraitShown?: number[] }).portraitShown?.push(hizbDone)}
        testID="portrait-scrub"
      />
    </Frame>
  );
}

function Frame({
  label,
  hour,
  children,
}: {
  label: string;
  hour: number;
  children: React.ReactNode;
}) {
  const sky = skyStateAt(hour);
  return (
    <View style={styles.frame}>
      <SkyGradient top={sky.top} mid={sky.mid} low={sky.low} bottom={sky.low} />
      <View style={styles.label}>
        <AppText variant="footnote">{label}</AppText>
      </View>
      {children}
    </View>
  );
}

export function PortraitPreview() {
  const asked = stateInAddress();
  if (asked === 'scrub') return <Scrub />;
  const names =
    asked !== null && asked in PORTRAIT_PREVIEW_STATES
      ? [asked]
      : Object.keys(PORTRAIT_PREVIEW_STATES);
  return (
    <ScrollView>
      {names.map((name) => {
        const state = PORTRAIT_PREVIEW_STATES[name];
        if (state === undefined) return null;
        return (
          <Frame key={name} label={state.label} hour={state.props.hour ?? BASE.hour}>
            <GardenPortrait {...state.props} testID={`portrait-${name}`} />
          </Frame>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  frame: { paddingVertical: spacing.xl, overflow: 'hidden' },
  label: { paddingHorizontal: spacing.lg },
});
