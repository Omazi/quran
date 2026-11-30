import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import type { GardenState } from '@/domain/garden';
import {
  GARDEN_PICTURE_ASPECT_RATIO,
  GardenScene,
  mixHex,
  type GardenArt,
  type GardenSceneTint,
  type SkyState,
} from '@/features/garden';
import { chooseName, type ChooseName } from '@/features/gardens/share/choose-name';
import type { ShareOutcome } from '@/features/gardens/share/share-flow';
import { ShareImageHost } from '@/features/gardens/share/share-image-host';
import { BrandMark } from '@/features/launch';
import { colorValuesFor, fontFamily, gardenShareShape, shareCardShape } from '@/ui';

import { signatureInkOf, signatureKey } from './contemplation';

/** What the picture of a contemplated garden shows. */
export interface GardenShareInput {
  readonly garden: GardenState;
  readonly art?: GardenArt;
  readonly tint: GardenSceneTint | null;
  readonly sky: SkyState;
  /** The hizb shown in the signature (in progress, or the last completed). */
  readonly hizb: number;
}

export interface GardenShareContent extends GardenShareInput {
  /** « Le jardin d’Omar » with the name the person chose to put, « Mon jardin » without. */
  readonly signature: string;
  readonly hizbLine: string;
  readonly label: string;
}

export interface GardenShareOptions {
  /** The person's name in the app; never on the picture unless they say yes, once per share. */
  readonly displayName: string | null;
  readonly askName?: ChooseName;
  readonly notify?: (title: string, message: string) => void;
}

export interface GardenShare {
  readonly share: (input: GardenShareInput) => void;
  readonly isBusy: boolean;
  /** To render once beside the screen: the card, off screen, while a share runs. */
  readonly host: ReactNode;
}

const alertNotify = (title: string, message: string) => Alert.alert(title, message);

/**
 * « Partager » of a contemplated garden (rapport ui-complet 4.19): the signed picture, then the
 * system's share sheet (activity-views.md › Best practices). The picture is made on the phone and
 * deleted after; no network. The name follows the badge's rule (owner, 26 November 2026): asked
 * once per share, none by default. A failure is told in words, never silent (ux-writing ›
 * errors), with the words of the badge's share.
 */
export function useGardenShare({
  displayName,
  askName = chooseName,
  notify = alertNotify,
}: GardenShareOptions): GardenShare {
  const { t } = useTranslation('home');
  const { t: tGardens } = useTranslation('gardens');
  const { t: tCommon } = useTranslation('common');
  const [content, setContent] = useState<GardenShareContent | null>(null);
  const isBusyRef = useRef(false);
  const [isBusy, setIsBusy] = useState(false);
  const setBusy = useCallback((value: boolean) => {
    isBusyRef.current = value;
    setIsBusy(value);
  }, []);

  const share = useCallback(
    (input: GardenShareInput) => {
      if (isBusyRef.current) return;
      setBusy(true);
      const start = async () => {
        let name: string | null = null;
        const known = displayName?.trim() ?? '';
        if (known !== '') {
          const choice = await askName({
            title: tGardens('share.chooseTitle'),
            name: known,
            withLabel: tGardens('share.withName'),
            withoutLabel: tGardens('share.withoutName'),
            cancelLabel: tCommon('actions.cancel'),
          });
          if (choice === 'cancel') {
            setBusy(false);
            return;
          }
          name = choice === 'with' ? known : null;
        }
        const key = signatureKey(name);
        const signature = t(key.key, { name: key.name });
        const hizbLine = t('contemplate.shareHizb', { hizb: input.hizb });
        setContent({
          ...input,
          signature,
          hizbLine,
          label: t('contemplate.shareCardLabel', { name: signature, hizb: input.hizb }),
        });
      };
      start().catch(() => setBusy(false));
    },
    [askName, displayName, setBusy, t, tCommon, tGardens],
  );

  const onFinished = useCallback(
    (outcome: ShareOutcome) => {
      setContent(null);
      setBusy(false);
      if (outcome.status === 'unavailable') {
        notify(tGardens('share.unavailableTitle'), tGardens('share.unavailableMessage'));
      } else if (outcome.status === 'failed') {
        notify(tGardens('share.errorTitle'), tGardens('share.errorMessage'));
      }
    },
    [notify, setBusy, tGardens],
  );

  return {
    share,
    isBusy,
    host:
      content === null ? null : (
        <ShareImageHost
          isContentSettled
          dialogTitle={t('contemplate.shareTitle')}
          onFinished={onFinished}
        >
          {(unit) => <GardenShareCard content={content} unit={unit} />}
        </ShareImageHost>
      ),
  };
}

export interface GardenShareCardProps {
  readonly content: GardenShareContent;
  /** Points per design unit (`cardUnit`). */
  readonly unit: number;
}

/**
 * The signed picture of the garden (rendu 4.19): the sky of the hour, the whole garden, the mark of
 * the app and whose garden it is, in the ink that reads on the foot of that sky (`signatureInkOf`,
 * as the contemplated screen). The garden's still picture, the one the home shows before its 3D
 * garden: a picture of the real garden, never a drawing (charter).
 */
export function GardenShareCard({ content, unit }: GardenShareCardProps) {
  const { sky } = content;
  const bottom = mixHex(sky.low, sky.mid, 0.25);
  const ink = signatureInkOf(bottom, {
    dark: colorValuesFor('light').heading,
    light: colorValuesFor('dark').heading,
  });
  const styles = useMemo(() => cardStyles(unit, ink), [unit, ink]);
  const S = gardenShareShape;
  return (
    <View
      collapsable={false}
      style={[
        styles.card,
        {
          backgroundColor: sky.low,
          backgroundImage: `linear-gradient(180deg, ${sky.top} 0%, ${sky.mid} 46%, ${sky.low} 82%, ${bottom} 100%)`,
        },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={content.label}
      testID="garden-share-card"
    >
      <View style={styles.garden}>
        <GardenScene
          state={content.garden}
          size="fill"
          anchor="center"
          art={content.art}
          tint={content.tint}
        />
      </View>
      <View style={styles.signature}>
        <BrandMark size={S.markSize * unit} ink={ink} />
        <Text allowFontScaling={false} style={styles.name} testID="garden-share-name">
          {content.signature}
        </Text>
        <Text allowFontScaling={false} style={styles.hizb}>
          {content.hizbLine}
        </Text>
      </View>
    </View>
  );
}

function cardStyles(unit: number, ink: string) {
  const S = gardenShareShape;
  const px = (units: number) => units * unit;
  return StyleSheet.create({
    card: {
      width: px(shareCardShape.width),
      height: px(shareCardShape.height),
      overflow: 'hidden',
    },
    garden: {
      position: 'absolute',
      top: px(S.gardenTop),
      left: px((shareCardShape.width - S.gardenWidth) / 2),
      width: px(S.gardenWidth),
      aspectRatio: GARDEN_PICTURE_ASPECT_RATIO,
    },
    signature: {
      position: 'absolute',
      start: px(S.sideInset),
      end: px(S.sideInset),
      bottom: px(S.signatureBottom),
      alignItems: 'center',
      rowGap: px(S.signatureGap),
    },
    name: {
      fontFamily: fontFamily.display,
      fontSize: px(S.nameSize),
      lineHeight: px(S.nameLineHeight),
      color: ink,
      textAlign: 'center',
    },
    hizb: {
      fontSize: px(S.hizbSize),
      lineHeight: px(S.hizbLineHeight),
      color: ink,
      textAlign: 'center',
    },
  });
}
