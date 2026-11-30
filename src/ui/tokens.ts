/**
 * Design tokens: the values of the design charter (docs/design/brand-spec.md, section 3).
 *
 * This file is data only. Features never read a colour from here: they call `useColors()`
 * (src/ui/use-colors.ts) or pass a role name to a component of src/ui. Text styles are applied
 * through `AppText`. Spacing, radii and layout values are imported directly.
 */

import { Platform, type TextProps } from 'react-native';

// ---------------------------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------------------------

/** A colour with one value per appearance. */
export interface ColorPair {
  readonly light: string;
  readonly dark: string;
}

/**
 * The colours that belong to the app. One colour, one meaning (color.md › Best practices).
 * `onAccent` is the label drawn on an accent background, `ink` the text drawn on `paper`.
 */
export const appColors = {
  /** Water: the main action of a screen, the selected tab, "watered". */
  accent: { light: '#0E6B78', dark: '#5CC8D6' },
  onAccent: { light: '#FFFFFF', dark: '#000000' },
  /** The garden when it is well, in content only. */
  growth: { light: '#1F6B4A', dark: '#63C794' },
  /** The mushaf page, and nothing else. */
  paper: { light: '#FBF7EC', dark: '#1B1915' },
  ink: { light: '#1C1C1E', dark: '#EFE8D8' },
  /**
   * Secondary text on `paper` (the reader's "Juz · Hizb · Page" line): ink at 65 % over paper,
   * 5.13:1 and 6.73:1, where the system's secondary label reaches only 3.35:1 on paper
   * (accessibility.md › Vision: 4.5:1 for text up to 17 points).
   */
  inkSecondary: { light: '#6A6966', dark: '#A5A094' },
  /** Ornaments of the mushaf, in content only. */
  ornament: { light: '#8F611A', dark: '#D9A441' },
  /**
   * The lines of an ornament drawn thin, never a word or an icon: the gold of the validated
   * listening rosette, #CE9A3C by day (2.36:1 on paper, a decoration that carries no
   * information). At night it is the night ornament. Approved by the owner with D27 and D29.
   */
  ornamentLine: { light: '#CE9A3C', dark: '#D9A441' },
  /**
   * Water at its high-contrast value in both appearances, whatever the contrast setting: the
   * star at the heart of the listening rosette (D29). Equal to `highContrastAppColors.accent`.
   */
  accentStrong: { light: '#0A4F59', dark: '#8FE0EA' },
} as const satisfies Record<string, ColorPair>;

/**
 * The one palette of the app, after the validated mockups (docs/design/accueil.png, soif.png,
 * mort.png, nouveau.png, khatm.png, mushaf.png, visite.png, bienvenue.png, voix.png). Owner's rule
 * of 25 November 2026 (D39): the mockups are the visual reference, and where they differ from
 * Apple's guidelines or the charter, the difference is listed for the owner (SKILLS.md). Values
 * are sampled from the mockups; a text colour is darkened from its sample only when the sample
 * misses 4.5:1 on the surface it sits on (accessibility.md › Vision), its sample noted beside it.
 *
 * One role, one value: the home screen, the Quran tab, the reader, the Proches tab and the
 * voice-following view used to keep their own palettes, which gave the same role slightly
 * different values (three page grounds, three greys of dots, two hairlines). They were merged
 * here on 25 November 2026. The night values are the "dusk" the owner chose: a warm dark sky,
 * warm dark cards (dark-mode.md › Dark Mode colors: dimmer backgrounds, brighter foregrounds).
 */
export const palette = {
  // --- Grounds and surfaces ------------------------------------------------------------------
  /** The page under the cards of every tab (accueil.png #F3F1EC). */
  canvas: { light: '#F3F1EC', dark: '#151716' },
  /** The top of the sky over a page, which fades into `canvas` (accueil.png, visite.png, y = 0). */
  skyTop: { light: '#FBE3C6', dark: '#2A2219' },
  /** The warm ground around the mushaf page, in the reader and while following the voice (mushaf.png). */
  pageGround: { light: '#F3EFE4', dark: '#151716' },
  /** A card, a round button over the page, the watered pill: white by day (accueil.png). */
  surface: { light: '#FFFFFF', dark: '#222725' },
  /** The cream card inside a card ("Al-Kahf · Reprendre page 293"; the verse card of nouveau.png). */
  surfaceInset: { light: '#FBF7EC', dark: '#272319' },
  surfaceInsetBorder: { light: '#EFE4C8', dark: '#3B3425' },
  /**
   * "Comprendre ce passage" (D56, maquette du 28 novembre 2026): the sheet that rises under the
   * passage found, white over the listening paper by day (the app's raised card; SKILLS.md,
   * deviation 203), the mockup's warm night sheet (`--sheet` #24201A) at night.
   */
  understandSheet: { light: '#FFFFFF', dark: '#24201A' },
  /** A choice of that sheet ("Pourquoi elle est descendue"): the cream of a card in a card by
   * day, the mockup's night card (`--card`, white at 4.5 % over the sheet) at night. */
  understandChoice: { light: '#FBF7EC', dark: '#2B2721' },
  /** The mockup's thin gold edge of those choices and cards (`--card-edge`). */
  understandChoiceEdge: { light: 'rgba(143, 97, 26, 0.16)', dark: 'rgba(217, 164, 65, 0.16)' },
  /** The mockup's hairlines (`--hair`): between the facts, around a choice still in review. */
  understandHairline: { light: 'rgba(28, 28, 30, 0.1)', dark: 'rgba(239, 232, 216, 0.1)' },
  /** A text field inside a card (visite.png): the page's ground, set in the white. */
  field: { light: '#F3F1EC', dark: '#2C322F' },
  /** Track of a segmented choice and of the search field on the page (mushaf.png, "Uthmani | Simple"). */
  track: { light: '#EBE8E1', dark: '#0F1110' },
  /** Hairline between two rows of a card. */
  divider: { light: '#EFEAE0', dark: '#333836' },
  /** The thin border of an outlined button ("Continuer avec Google", bienvenue.png). */
  outline: { light: '#D9DCD8', dark: '#3D4441' },
  /** The pill of the streak over the gradient: near white (#FEFAF5). */
  pillSurface: { light: '#FEFAF5', dark: '#262824' },
  /** The bottom bar under the mushaf page (mushaf.png #F9F7EE) and its top hairline. */
  bar: { light: '#F9F7EE', dark: '#1B1E1D' },
  barEdge: { light: '#E2DFD8', dark: '#333836' },
  /** Colour of the soft shadows drawn with React Native's shadow props (the page, round buttons). */
  shadow: { light: '#50391A', dark: '#000000' },
  /** What dims the screen behind a sheet (nouveau.png). */
  scrim: { light: 'rgba(58, 48, 32, 0.42)', dark: 'rgba(0, 0, 0, 0.6)' },

  // --- Words ---------------------------------------------------------------------------------
  /** The serif titles ("Ton jardin", "Jardins voisins", "Proches"): green-black #1D2A23. */
  heading: { light: '#1D2A23', dark: '#F1EADB' },
  /** Secondary text, sampled #6D7771 (4.11:1 on the canvas), darkened to 5.05:1. */
  muted: { light: '#5F6963', dark: '#A9B1AC' },
  /**
   * The date above the title, sampled #8A7B66 (3.38:1 on the gradient), darkened to pass 4.5:1 on
   * every gradient it sits on, the dust of mort.png included (5.18:1).
   */
  dateLabel: { light: '#5C5245', dark: '#B4A893' },
  /** Removing and blocking, in words: 5.44:1 on a card, 5.43:1 at night (the system red is 3.55:1). */
  destructiveText: { light: '#C0392B', dark: '#FF6B5E' },

  // --- Action: forest green, the app's one action colour (owner, 25 November 2026) -----------
  /**
   * Every prominent button: "Lire et arroser", "Nouvelle khatma", "Lire avec elle", the reader's
   * microphone, and the system's prominent button. The label on it, `onAction`: 7.85:1 by day,
   * 5.18:1 at night.
   */
  action: { light: '#1F5C45', dark: '#2E7A5B' },
  onAction: { light: '#FFFFFF', dark: '#FFFFFF' },
  /**
   * The home's "Lire et arroser", which is also the day's gauge (award review, v3, approved on
   * 28 November 2026; plan 1.1): its dry part is the action green darkened by 20 % by day and by
   * 38 % at night (`color-mix(var(--action) 80 %, #06140f)`), the water that fills it `#1F7A86`,
   * drawn as a light-to-deep gradient. White on them, computed: 9.57:1 and 8.88:1 on the dry part,
   * 5.02:1 on the water, 4.55:1 at its lightest top edge (4.5:1 needed). The level itself is only
   * about 2:1 against the dry part: it is never the only carrier, the count "5/8" says it in text.
   */
  actionDry: { light: '#1A4E3A', dark: '#1F533E' },
  actionWater: { light: '#1F7A86', dark: '#1F7A86' },
  actionWaterTop: { light: '#2A818C', dark: '#2A818C' },
  actionWaterDeep: { light: '#1B6D79', dark: '#1B6D79' },
  /** The rim of a garden's card in "Mes jardins" (v3: white at 22 %, 60 % for the one in progress). */
  skyCardRim: { light: 'rgba(255, 255, 255, 0.22)', dark: 'rgba(255, 255, 255, 0.22)' },
  skyCardRimCurrent: { light: 'rgba(255, 255, 255, 0.6)', dark: 'rgba(255, 255, 255, 0.6)' },
  /** The light on the lip of that water (the mockup's white at 32 %). */
  actionWaterLip: { light: 'rgba(255, 255, 255, 0.32)', dark: 'rgba(255, 255, 255, 0.32)' },
  /** Green words and symbols: "Tout voir", the leaf, the filled dots, a link button. */
  actionTint: { light: '#1F5C45', dark: '#7FCCA6' },
  /** The quiet button ("Partager", "Encourager"): pale green #E6EFE9, label `actionTint`. */
  actionTonal: { light: '#E6EFE9', dark: '#213A30' },
  /** The black capsule of "Continuer avec Apple" (bienvenue.png), white at night, and its label. */
  contrastButton: { light: '#000000', dark: '#FFFFFF' },
  onContrastButton: { light: '#FFFFFF', dark: '#000000' },

  // --- Water: only where it means water --------------------------------------------------------
  /** Water in words: "Arrosage du jour", "Arrosé depuis 12 j"; sampled #2B7F93 (3.81:1 on the gradient), darkened to 4.76:1. */
  water: { light: '#236F80', dark: '#6CCAD8' },
  /** Water as a shape: the ring of the day, the drop (#3FA7B5). A graphic beside words. */
  waterFill: { light: '#3FA7B5', dark: '#4FB8C6' },
  /** Behind water: the track of the ring, the tile of a drop (#E3F1F3). */
  waterTrack: { light: '#E3F1F3', dark: '#1D3439' },

  // --- The garden's states -------------------------------------------------------------------
  /** A step not reached yet in a row of dots (#D1D8D4). */
  dotEmpty: { light: '#D1D8D4', dark: '#3A403D' },
  /** Thirst (soif.png): the banner, its title, its text, its symbol. */
  thirstSurface: { light: '#FBEBD3', dark: '#33261A' },
  thirst: { light: '#7A4A16', dark: '#F2C58A' },
  /** Sampled #906536 (4.37:1 on the banner), darkened to 5.21:1. */
  thirstSecondary: { light: '#84592A', dark: '#D9B58A' },
  thirstIcon: { light: '#C98A3A', dark: '#E6A957' },
  /** "À sec depuis 3 j": sampled #A0662A (3.81:1 on the gradient), darkened to 5.18:1. */
  drought: { light: '#85531F', dark: '#E8B27A' },
  /** The dry earth (mort.png): its title #3E3A33 and its text, sampled #6E685D (4.15:1), darkened to 5.05:1. */
  earth: { light: '#3E3A33', dark: '#E6E0D6' },
  earthSecondary: { light: '#615B51', dark: '#B3AA9C' },

  // --- People --------------------------------------------------------------------------------
  /** The avatar of the person, #32785D. */
  avatarSelf: { light: '#32785D', dark: '#2E7A5B' },
  /**
   * Friends' avatars (accueil.png: violet, ochre, blue; then green and rose), the same at night.
   * They only decorate a name written beside them. The initial on them is `onAction`, white.
   */
  avatarViolet: { light: '#7C5CD6', dark: '#7C5CD6' },
  avatarOchre: { light: '#D08A2E', dark: '#D08A2E' },
  avatarBlue: { light: '#2F80C2', dark: '#2F80C2' },
  avatarGreen: { light: '#3E8E6A', dark: '#3E8E6A' },
  avatarRose: { light: '#C4577E', dark: '#C4577E' },

  // --- The mushaf page's frame (mushaf.png) ---------------------------------------------------
  /** The double frame of the page: its outer rule, its inner rule, the band between them. */
  frameOuter: { light: '#E5CEA0', dark: '#7A6234' },
  frameInner: { light: '#EBDAB5', dark: '#5C4C2E' },
  frameBand: { light: '#F2EAD6', dark: '#2A251C' },
  /** The gold of the medallions, the corner points and the cartouche, top to bottom. */
  gold: { light: '#C7A05A', dark: '#B8934A' },
  goldLight: { light: '#F1D388', dark: '#D9B86E' },
  goldDeep: { light: '#9D7526', dark: '#8A6A2E' },

  // --- Following the voice (voix.png); the recognition rosette keeps the charter (D27, D29) ---
  /** The two gold rules of the followed page's frame. */
  followFrame: { light: '#D8BC82', dark: '#8C6F35' },
  /** The word to read again: red ink in a rose pill. */
  followRereadInk: { light: '#B02A22', dark: '#FF8F87' },
  followRereadBack: { light: '#F8DEDC', dark: '#4A2522' },
  /**
   * The words not yet recited: ink at 32 % over the paper (voix.png draws them faint). Full ink
   * when the person asks for more contrast (`useUpcomingInk`).
   */
  followUpcomingInk: { light: '#B4B1AA', dark: '#5F5B53' },
  /** The word just recited. */
  followCurrentBack: { light: '#EAD8B2', dark: '#4D3F22' },
  /**
   * The phonetics under a verse (D58, maquette phonétique `--ph-ink`): quieter than the Arabic,
   * darker than the secondary ink so a line of small Latin text still reads at a glance.
   */
  phoneticInk: { light: '#45504A', dark: '#C9C2B2' },
  /** The sounds French and English lack (ḥ ṣ ḍ ṭ ẓ ‘), in colour (`--ph-hard`): a gold. */
  phoneticHard: { light: '#96651A', dark: '#DCAE55' },
  /** The listening bar at the bottom: a green from its start to its end, and what it carries. */
  followBarStart: { light: '#19715D', dark: '#155E4E' },
  followBarEnd: { light: '#0B4A3D', dark: '#08362D' },
  onFollowBar: { light: '#FFFFFF', dark: '#FFFFFF' },
  onFollowBarSecondary: { light: '#E4EFEB', dark: '#D6E6E1' },
  /**
   * The recognition story of the first launch (maquette-wow MOTION-SPEC.md §3): the button's
   * pulsing ring (the rosette's heart colour) and the demonstration's finger, a soft white touch.
   */
  tapRing: { light: '#8FE0EAB3', dark: '#8FE0EAB3' },
  tapFinger: { light: '#FFFFFFD9', dark: '#FFFFFFD9' },
  followBarControl: { light: '#FFFFFF2E', dark: '#FFFFFF29' },

  // --- The reader's glass and water thread (maquette-wow, 27 November 2026, shots 14-16, 20-22) ---
  /** The track of a segmented choice on the glass: ink at 8 % (`.seg`). */
  glassTrack: { light: 'rgba(28, 28, 30, 0.08)', dark: 'rgba(239, 232, 216, 0.08)' },
  /** The chosen segment on that track: white by day, a lighter glass at night (`.seg-thumb`). */
  glassThumb: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.14)' },
  /**
   * The leader of the home callout and the ring of its dot (home design B, approved on 29 November
   * 2026: a white thread from the plant to the glass). A decoration beside the words, never a word.
   */
  calloutLeader: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.86)' },
  /** The water thread of a page in the margin, before it fills: ink at 7 % (`.thread`). */
  threadTrack: { light: 'rgba(28, 28, 30, 0.07)', dark: 'rgba(239, 232, 216, 0.07)' },
  /** The light that runs down a filling thread (`.thread .fill::before`, #8BE3EE). */
  waterHighlight: { light: '#8BE3EE', dark: '#8BE3EE' },
  /** The glow around the bead of water and the falling drop (`.bead`, rgba(79, 184, 198, .7)). */
  waterGlow: { light: 'rgba(79, 184, 198, 0.7)', dark: 'rgba(79, 184, 198, 0.7)' },

  // --- The launch (the app icon's layers; app.json's expo-splash-screen colours) --------------
  /** The deep water behind the mark, a step deeper at night: `app.json` has the same two values. */
  launchWater: { light: '#0B3C44', dark: '#072C33' },
  /** The calligraphic word, the drops and the leaf of the mark, the same in both appearances. */
  launchWord: { light: '#F6FBF9', dark: '#F6FBF9' },
  launchDrops: { light: '#8FE0EA', dark: '#8FE0EA' },
  launchLeaf: { light: '#8FDB6B', dark: '#8FDB6B' },

  // --- The first drop (first launch, page 1; docs/DECISIONS.md, D61) --------------------------
  /**
   * The gold ink the basmala is written in on the night of the first page, and keeps on the dawn
   * that follows (maquette « La première goutte », `--gold`): 8.9:1 on the launch's water, 4.7:1 at
   * least on the dawn where the line sits (`__tests__/story-skies.test.ts`). The same in both
   * appearances: it is ink on a night and on a dawn, never on paper.
   */
  goldInk: { light: '#F3DCA2', dark: '#F3DCA2' },
  /** The light at the nib while the ink is fresh, and the ring of light the first drop sends. */
  dawnLight: { light: '#FFF0C8', dark: '#FFF0C8' },
  /** The plan of the garden traced on the bare earth (`#plan`), and the tint of the mirage. */
  planGold: { light: '#F6DC9C', dark: '#F6DC9C' },
  /** The sprout left where the first drop fell (`#sprout`): its stem and its two leaves. */
  sproutStem: { light: '#3E8F4E', dark: '#3E8F4E' },
  sproutLeaf: { light: '#6CC267', dark: '#6CC267' },
  sproutLeafLight: { light: '#8FDB6B', dark: '#8FDB6B' },
  /**
   * The sentence of a page set on a sky of the day (`storySkies`): `muted` reaches 2:1 only on the
   * rose of the dawn. A deeper ink by day (the maquette's `--ink-soft`, a step darker: 5.1:1 at
   * least), the high-contrast secondary at night (5.4:1 at least). Checked sky by sky.
   */
  skyBody: { light: '#2A362F', dark: '#CDD3CF' },

  // --- The first launch (docs/design/premier-lancement-prototype.html) -----------------------
  /**
   * The page dots of the first launch (docs/design/premier-lancement-prototype.html, `.pc`): the
   * other pages' dots (ink at 22 %), the current one, and the translucent capsule under them where
   * the system's glass is not available. At night, and over the deep green of the listening page,
   * the prototype's light values.
   */
  // --- The glass over the home garden (maquette-wow, `.glass`, validated 27 November 2026) ---
  /**
   * The tint of the glass drawn by the app where the system's Liquid Glass is not available: warm
   * white by day, blue-black at night. Its opacity is not fixed: it is raised hour by hour until
   * every word on it reaches its contrast over the sky (`glassVeilMinimum`, src/features/home).
   */
  glassVeil: { light: '#FFFDF8', dark: '#181920' },
  /** The glass with Reduce Transparency on: opaque (liquid-glass.md › Review checklist, 5). */
  glassOpaque: { light: '#F7F4EE', dark: '#1E2027' },
  /** The bright rim of the glass, and the light on its upper edge (the mockup's `::after`, `::before`). */
  glassEdge: { light: 'rgba(255, 255, 255, 0.7)', dark: 'rgba(255, 255, 255, 0.22)' },
  glassHighlight: { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(255, 255, 255, 0.16)' },
  /** The hairline between two rows on the glass: the ink at 9 %. */
  glassDivider: { light: 'rgba(29, 42, 35, 0.09)', dark: 'rgba(241, 234, 219, 0.09)' },
  /** The quiet button on the glass ("Reconnaître", `.btn.glassy`): more glass. */
  glassTonal: { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(255, 255, 255, 0.12)' },

  pageDot: { light: 'rgba(29, 42, 35, 0.22)', dark: 'rgba(255, 255, 255, 0.35)' },
  pageDotCurrent: { light: '#1D2A23', dark: '#FFFFFF' },
  pageDotsSurface: { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(255, 255, 255, 0.14)' },
  pageDotsEdge: { light: 'rgba(255, 255, 255, 0.9)', dark: 'rgba(255, 255, 255, 0.22)' },
  /**
   * The sentence over the deep green of the listening page (shazam.png, the prototype's
   * `.copy.light`): the prototype's white at 78 % as a solid value, 5.82:1 on #1F5C45 (`action`),
   * where the words begin. Its title takes `onAction`, the same white.
   */
  onActionSecondary: { light: '#D3E1DC', dark: '#D3E1DC' },
  /** The thin gold lines of the star pattern on that green (shazam.png): a decoration only. */
  patternLine: { light: 'rgba(232, 207, 152, 0.13)', dark: 'rgba(232, 207, 152, 0.1)' },
  /**
   * The rosette drawn on that green, in the card "Quel est ce passage ?" of the Quran tab
   * (maquettes 2026-11-26, 3A): its outer star in pale water and its inside lines in pale gold;
   * its heart takes `onAction`. A decoration beside the words that name the action.
   */
  onActionRosette: { light: '#BFE9EE', dark: '#BFE9EE' },
  onActionRosetteGold: { light: '#E3C27A', dark: '#E3C27A' },
  /** The label of the white capsule on that green ("Reconnaître"): 10.9:1 on white. */
  onActionCapsule: { light: '#123C2D', dark: '#123C2D' },
  /** The white capsule itself, the same in both appearances: it sits on the dark green. */
  actionCapsule: { light: '#FFFFFF', dark: '#FFFFFF' },
  /**
   * The mark "Exemple" on a garden of the demonstration (maquettes 2026-11-26, "friends"): a
   * veil over the garden's sky, and its word in `dateLabel`.
   */
  exampleChip: { light: 'rgba(255, 255, 255, 0.88)', dark: 'rgba(21, 23, 22, 0.78)' },
  /**
   * The golden microphone of the listening page (shazam.png): its light, middle and deep gold,
   * and its rays. A shape beside the words that name it.
   */
  orbLight: { light: '#FAEBC2', dark: '#F3DFA9' },
  orbMiddle: { light: '#D9A441', dark: '#C8963B' },
  orbDeep: { light: '#9C7838', dark: '#86662E' },
  orbRays: { light: '#F2D48B', dark: '#E2C27A' },
  /** The microphone on the gold disc: the prototype's deep green, the same at night. */
  onOrb: { light: '#123C2D', dark: '#123C2D' },
  /**
   * A notification shown in the first launch's reminders page (the prototype's `.notif`): the
   * translucent card of the system's banners, and its bright edge.
   */
  notificationSurface: { light: 'rgba(255, 255, 255, 0.72)', dark: 'rgba(44, 48, 46, 0.78)' },
  notificationEdge: { light: 'rgba(255, 255, 255, 0.9)', dark: 'rgba(255, 255, 255, 0.12)' },

  // --- The first launch, "voix" direction (docs/design/premier-lancement-voix/index.html) ------
  /**
   * The thread of the voice under the garden (the prototype's canvas): water at its centre, gold
   * at its ends, grey when the garden is dry. A decoration beside the words, never a word.
   */
  voiceWater: { light: '#0E6B78', dark: '#5CC8D6' },
  voiceGold: { light: '#CE9A3C', dark: '#D9A441' },
  voiceGrey: { light: '#A8A094', dark: '#6E675D' },
  /** The soft light behind the garden (`.sun`), and the water light of the dusk sky (`.dusk-glow`). */
  storyGlow: { light: 'rgba(255, 250, 240, 0.75)', dark: 'rgba(255, 236, 210, 0.07)' },
  duskGlow: { light: 'rgba(92, 200, 214, 0.12)', dark: 'rgba(92, 200, 214, 0.12)' },
  /**
   * The mushaf page of the voice page, on the dusk sky in both appearances (`.mushaf`): its two
   * greys of night paper, its gold rules, the words still to come, read and just read, the word
   * to read again, and the three pills under a word (just read, to read again, read again).
   */
  nightPageTop: { light: '#221E19', dark: '#221E19' },
  nightPageBottom: { light: '#1B1915', dark: '#1B1915' },
  nightPageRule: { light: 'rgba(217, 164, 65, 0.5)', dark: 'rgba(217, 164, 65, 0.5)' },
  nightPageRuleSoft: { light: 'rgba(217, 164, 65, 0.28)', dark: 'rgba(217, 164, 65, 0.28)' },
  nightPageGold: { light: '#D9A441', dark: '#D9A441' },
  nightPageInk: { light: '#EFE8D8', dark: '#EFE8D8' },
  nightPageCurrent: { light: '#F6DFA4', dark: '#F6DFA4' },
  nightPageReread: { light: '#FF7B72', dark: '#FF7B72' },
  /**
   * The pill under the word being recited, under the garden (`.pill`): its gold, drawn at
   * `voiceStoryLayout.versePillOpacity` (it is made of three pieces under one opacity).
   */
  versePill: { light: '#CE9A3C', dark: '#D9A441' },
  nightPillRead: { light: 'rgba(217, 164, 65, 0.26)', dark: 'rgba(217, 164, 65, 0.26)' },
  nightPillReread: { light: 'rgba(255, 95, 85, 0.16)', dark: 'rgba(255, 95, 85, 0.16)' },
  nightPillRereadEdge: { light: 'rgba(255, 123, 114, 0.9)', dark: 'rgba(255, 123, 114, 0.9)' },
  nightPillFixed: { light: 'rgba(92, 200, 214, 0.22)', dark: 'rgba(92, 200, 214, 0.22)' },
  /** The verse inside the card of the passage found (`.found .q`), light on the dusk sky. */
  foundVerseBack: { light: '#F3EAD5', dark: '#F3EAD5' },
  /** The encouragement that travels to a thirsty friend (`.heart`) and its word (`.enc`). */
  heart: { light: '#E0577D', dark: '#E0577D' },
  encouraged: { light: '#C2456A', dark: '#F08AA8' },
  /** The drought drawn on the garden: the cracks of the earth, the rings of the water's return. */
  crack: { light: 'rgba(88, 58, 32, 0.5)', dark: 'rgba(88, 58, 32, 0.5)' },
  revivalRing: { light: '#DFFBFF', dark: '#DFFBFF' },
  revivalRingSoft: { light: '#8FE0EA', dark: '#8FE0EA' },

  // --- The account (docs/design/compte, validated with the owner's decisions of 28 Nov 2026) ---
  /**
   * The one new colour of the account mockup: an error said in words under its field (`--error`).
   * 6.27:1 on the cream glass by day, 8.6:1 on the dark glass at night. Always with a symbol
   * and words (accessibility.md › Vision).
   */
  accountError: { light: '#A8322A', dark: '#FF9C8F' },
  /** Behind the "no network" box (`--error-fill`): the error at 7 to 9 %. */
  accountErrorFill: { light: 'rgba(168, 50, 42, 0.07)', dark: 'rgba(255, 156, 143, 0.09)' },
  /** A field, the back button and the tonal button on the glass (`--fill`, `--fill-edge`). */
  glassField: { light: 'rgba(29, 42, 35, 0.06)', dark: 'rgba(241, 234, 219, 0.07)' },
  glassFieldEdge: { light: 'rgba(29, 42, 35, 0.11)', dark: 'rgba(241, 234, 219, 0.13)' },
  /** The password gauge (`.meter`): its empty bars, then weak (`accountError`), fair, strong. */
  meterOff: { light: 'rgba(29, 42, 35, 0.12)', dark: 'rgba(241, 234, 219, 0.14)' },
  meterFair: { light: '#B7791F', dark: '#E8B65C' },
  meterStrong: { light: '#2F7D55', dark: '#7FCCA6' },
  /**
   * "Continuer avec Google" as Google's branding asks: white with a grey border by day, its dark
   * theme at night (#131314, border #8E918F, label #E3E3E3).
   */
  googleButton: { light: '#FFFFFF', dark: '#131314' },
  onGoogleButton: { light: '#1F1F1F', dark: '#E3E3E3' },
  googleOutline: { light: '#D5D8D4', dark: '#8E918F' },
  /**
   * « Lire pour un défunt » (docs/design/lire-pour-un-defunt, D59), the mockup's `.tile` values: a
   * juz read to its end in pale gold (its number and check in deep gold), a free juz on a dashed
   * outline, my own juz on a green wash.
   */
  memorialDoneTop: { light: 'rgba(246, 223, 170, 0.85)', dark: 'rgba(217, 164, 65, 0.42)' },
  memorialDoneBottom: { light: 'rgba(232, 199, 132, 0.55)', dark: 'rgba(217, 164, 65, 0.2)' },
  memorialDoneEdge: { light: 'rgba(206, 154, 60, 0.45)', dark: 'rgba(217, 164, 65, 0.45)' },
  memorialDoneInk: { light: '#6E4A12', dark: '#F6E2B8' },
  memorialCheck: { light: '#8F611A', dark: '#F1D18E' },
  memorialFreeEdge: { light: 'rgba(29, 42, 35, 0.3)', dark: 'rgba(241, 234, 219, 0.32)' },
  memorialMine: { light: 'rgba(31, 92, 69, 0.12)', dark: 'rgba(127, 204, 166, 0.14)' },
  /** The text under a verse on the dawn sky (`.sub` of the intro, 4E4A4F): 7.9:1 on its peach. */
  memorialSoftInk: { light: '#4E4A4F', dark: '#D6D0C6' },
} as const satisfies Record<string, ColorPair>;

/**
 * The colours of the leaves that fall from the drying garden on the first launch (the prototype's
 * `LEAF`): autumn ochres and browns, the same in both appearances. Decoration only.
 */
export const droughtLeafColors = ['#C9A13B', '#B5652E', '#9E7A3A', '#D68634', '#8F843E'] as const;

/** High-contrast values of the palette's words and actions (color.md › Best practices). */
export const highContrastPalette = {
  muted: { light: '#454D48', dark: '#CDD3CF' },
  action: { light: '#16443A', dark: '#1F5A43' },
  actionTint: { light: '#16443A', dark: '#A6E0C2' },
  water: { light: '#18525F', dark: '#9BE0EA' },
  drought: { light: '#663E14', dark: '#F5CB9E' },
  thirstSecondary: { light: '#663E14', dark: '#ECCDA8' },
} as const satisfies Partial<Record<keyof typeof palette, ColorPair>>;

/** The avatar colours of friends, in the order they are given. */
export const avatarRoles = [
  'avatarViolet',
  'avatarOchre',
  'avatarBlue',
  'avatarGreen',
  'avatarRose',
] as const satisfies readonly (keyof typeof palette)[];

/** How many colours a friend's avatar can take (`Avatar`, `DottedProgress`). */
export const avatarColorCount = avatarRoles.length;

/** One stop of a gradient: where it sits, from 0 (top) to 1 (bottom), and its colour. */
export type GradientStop = readonly [offset: number, color: string];

/**
 * The gradients behind the garden, sampled down the left edge of each mockup. The light end of
 * each runs into the canvas under it. Dark values are a dusk of the same hues.
 */
export const backdropGradients = {
  /** accueil.png: peach at the top, a misty green under the garden. */
  growing: {
    light: [
      [0, '#FBE3C6'],
      [0.38, '#F7E9D9'],
      [0.74, '#EBECE5'],
      [1, '#E2ECEA'],
    ],
    dark: [
      [0, '#2A2219'],
      [0.5, '#1E1B17'],
      [1, '#151A19'],
    ],
  },
  /**
   * The reader's page (maquette-wow, `.reader`): the cream paper by day, the warm dark page of the
   * dusk at night. Its ends are `paper`'s two values' neighbours, so the text keeps its contrast.
   */
  readerPage: {
    light: [
      [0, '#FBF7EC'],
      [1, '#F6F0E1'],
    ],
    dark: [
      [0, '#221E19'],
      [1, '#1B1915'],
    ],
  },
  /** soif.png: the warmth drained to grey. */
  thirsty: {
    light: [
      [0, '#E6E1D8'],
      [0.55, '#ECE8E1'],
      [1, '#E4E7E5'],
    ],
    dark: [
      [0, '#312C27'],
      [0.55, '#2A2824'],
      [1, '#262826'],
    ],
  },
  /** mort.png: dust. */
  dead: {
    light: [
      [0, '#D9D4CB'],
      [0.6, '#E2DED7'],
      [1, '#E1DFDA'],
    ],
    dark: [
      [0, '#25221D'],
      [0.6, '#201E1A'],
      [1, '#1D1C19'],
    ],
  },
  /**
   * shazam.png and the prototype's listening page: deep green, lighter at the top. The prototype
   * draws it as a radial light from the top corner; a vertical gradient keeps its three values.
   * The same at night, a step darker.
   */
  listening: {
    light: [
      [0, '#1E8069'],
      [0.42, '#1F5C45'],
      [1, '#0E2F24'],
    ],
    dark: [
      [0, '#17644F'],
      [0.42, '#174636'],
      [1, '#0A231B'],
    ],
  },
  /**
   * « Tu lis l'arabe ? » of the first launch (D58, maquette phonétique `.ob-bg`): the peach of the
   * morning fading to the paper of friends. At night, the friends' night.
   */
  readsArabic: {
    light: [
      [0, '#F8E9D8'],
      [0.34, '#F6EFE3'],
      [0.74, '#EEF0E8'],
      [1, '#E9EEE7'],
    ],
    dark: [
      [0, '#26231E'],
      [0.55, '#1D1C19'],
      [1, '#181817'],
    ],
  },
  /** The prototype's page of friends (`.bg.plain`): the peach paled to paper. */
  together: {
    light: [
      [0, '#EFE9DB'],
      [0.55, '#F4F1EA'],
      [1, '#F5F4F1'],
    ],
    dark: [
      [0, '#26231E'],
      [0.55, '#1D1C19'],
      [1, '#181817'],
    ],
  },
  /**
   * The dusk of the voice and listening pages of the first launch (the prototype's `.sky.dusk`, a
   * radial light centred a third of the way down): its vertical section, the same at night.
   */
  dusk: {
    light: [
      [0, '#1D1A16'],
      [0.34, '#2A251F'],
      [0.7, '#12100D'],
      [1, '#0A0907'],
    ],
    dark: [
      [0, '#1D1A16'],
      [0.34, '#2A251F'],
      [0.7, '#12100D'],
      [1, '#0A0907'],
    ],
  },
  /**
   * The tail of the night curtain of the first launch (motion spec §4): under the dusk, half a
   * screen that fades the night into the sky it uncovers, the same in both appearances.
   */
  duskTail: {
    light: [
      [0, 'rgba(10, 9, 7, 1)'],
      [0.3, 'rgba(10, 9, 7, 0.82)'],
      [0.68, 'rgba(10, 9, 7, 0.35)'],
      [1, 'rgba(10, 9, 7, 0)'],
    ],
    dark: [
      [0, 'rgba(10, 9, 7, 1)'],
      [0.3, 'rgba(10, 9, 7, 0.82)'],
      [0.68, 'rgba(10, 9, 7, 0.35)'],
      [1, 'rgba(10, 9, 7, 0)'],
    ],
  },
  /**
   * « Lire pour un défunt », the presentation (`.intro-fade`): the dawn that rises under the words,
   * from clear to the peach of the sky's foot at 40 % (the night's deep blue in Dark Mode).
   */
  memorialFade: {
    light: [
      [0, 'rgba(247, 226, 210, 0)'],
      [0.24, 'rgba(247, 228, 214, 0.86)'],
      [0.4, '#F8E9DC'],
      [1, '#F8E9DC'],
    ],
    dark: [
      [0, 'rgba(34, 31, 62, 0)'],
      [0.24, 'rgba(34, 31, 62, 0.86)'],
      [0.4, '#221F3E'],
      [1, '#221F3E'],
    ],
  },
  /**
   * « Lire pour un défunt », its card in the Coran tab (mockup `01-entree-proches`): lavender to
   * rose to peach, the dawn of its garden; a dusk of the same hues at night.
   */
  memorialCard: {
    light: [
      [0, '#D9D3E8'],
      [0.55, '#EBD6D6'],
      [1, '#F6E3CE'],
    ],
    dark: [
      [0, '#2A2740'],
      [0.55, '#2E2632'],
      [1, '#32291F'],
    ],
  },
  /** khatm.png: a full sunrise. */
  complete: {
    light: [
      [0, '#FFD9A8'],
      [0.25, '#FCE4C0'],
      [0.6, '#F8EEDF'],
      [1, '#F7F2E7'],
    ],
    dark: [
      [0, '#3B2A16'],
      [0.5, '#251F17'],
      [1, '#1A1814'],
    ],
  },
} as const satisfies Record<string, Record<'light' | 'dark', readonly GradientStop[]>>;

export type BackdropName = keyof typeof backdropGradients;

/**
 * The three skies of « Lire pour un défunt » (docs/design/lire-pour-un-defunt, `js/app.js`
 * `MOODS`): dawn, night and dusk, softer than the home sky, never the bright blue of noon (rule of
 * the mockup: « La lumière »). Top, middle and low colours, as `SkyGradient` draws them.
 */
export const memorialSkies = {
  dawn: { top: '#8F96C4', mid: '#DCC4CF', low: '#F7DEC8' },
  night: { top: '#0B1030', mid: '#1B1E44', low: '#3A2F52' },
  dusk: { top: '#565A92', mid: '#CF9A97', low: '#F7C99B' },
} as const;

export type MemorialMood = keyof typeof memorialSkies;

/** A sky of the first launch: its gradient at 0, 46, 82 and 100 % (`SkyGradient`). */
export interface StorySky {
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  readonly bottom: string;
}

/**
 * One sky per page of the garden's story, like a day (maquette « La première goutte », approved by
 * the owner on 29 November 2026; D61): the dawn of the bare earth, the morning of the first water,
 * the golden afternoon of the complete garden, the grey that drains the warmth when the reading
 * stops, the ash of the dead earth, and the dawn that comes back. By day they are the home sky's
 * own hours (`skyKeyframes` at 6:00, 8:25, 16:40, then 16:55 and 17:30 under 62 % and 86 % of an
 * overcast, then 6:40). At night (the dark appearance) the same day in a low light: every sky
 * stays dark enough for light words (4.5:1 at least, `__tests__/story-skies.test.ts`), and keeps
 * its hue, so that the pages still differ.
 */
export const storySkies = {
  dawn: {
    light: { top: '#3D4B79', mid: '#87718F', low: '#E2A893', bottom: '#CB9A92' },
    dark: { top: '#141A38', mid: '#33294A', low: '#5E3B47', bottom: '#4F3445' },
  },
  morning: {
    light: { top: '#7DB0D8', mid: '#CDE0EA', low: '#FBE6CF', bottom: '#F0E4D6' },
    dark: { top: '#10293F', mid: '#1C3B4E', low: '#3A4648', bottom: '#33414A' },
  },
  afternoon: {
    light: { top: '#729BCB', mid: '#D5CEC5', low: '#FDDFB7', bottom: '#F3DBBA' },
    dark: { top: '#172544', mid: '#43373F', low: '#5F432E', bottom: '#523C33' },
  },
  thirst: {
    light: { top: '#9DADC1', mid: '#D6CDC4', low: '#EBDDC8', bottom: '#EBDECB' },
    dark: { top: '#26292D', mid: '#2F2E2B', low: '#383530', bottom: '#353330' },
  },
  ash: {
    light: { top: '#AEB5BE', mid: '#D6CEC5', low: '#E4DDCF', bottom: '#E9E0D2' },
    dark: { top: '#1C1C1E', mid: '#232220', low: '#282624', bottom: '#262422' },
  },
  dawnAgain: {
    light: { top: '#8297C9', mid: '#E7C7CD', low: '#FFE0C5', bottom: '#F9DAC7' },
    dark: { top: '#1A2249', mid: '#44365A', low: '#6B4353', bottom: '#5C3D55' },
  },
} as const satisfies Record<string, Record<'light' | 'dark', StorySky>>;

export type StorySkyName = keyof typeof storySkies;

/** Where the stops of a sky's gradient are, top to bottom (`SkyGradient`). */
export const STORY_SKY_STOPS = [0, 0.46, 0.82, 1] as const;

/**
 * How strong the soft light behind the garden is under each sky (`storyGlow`): whole in the
 * morning, low at dawn, nearly gone under the ash.
 */
export const storySkyGlow: Readonly<Record<StorySkyName, number>> = {
  dawn: 0.35,
  morning: 1,
  afternoon: 0.9,
  thirst: 0.3,
  ash: 0.12,
  dawnAgain: 0.6,
};

/**
 * Sizes of the first drop (maquette « La première goutte », `css/first.css` and `js/first.js`, at
 * 1 point per pixel on an iPhone 13): the basmala in gold ink (34 points where there is room
 * between the app's name and the earth, never under 20), the drop that hangs 13 points under its
 * ink, the light at the nib, the plan of the garden (its lines, their glow, its beds and its basin
 * in the garden's own measures: the earth is 18.6 across), the sprout.
 */
export const firstDropShapes = {
  inkSizeMax: 34,
  inkSizeMin: 20,
  inkBelowName: 8,
  inkSideMargin: 24,
  dropBelowInk: 13,
  dropAboveEarth: 5,
  dropGlow: 34,
  nibGlow: 44,
  ringBand: 0.2,
  planLine: 1.15,
  planGlowLine: 4,
  planGlowOpacity: 0.22,
  earthHalf: 9.3,
  bedFrom: 2.05,
  bedTo: 8.25,
  bedCorner: 0.55,
  basinOuter: 1.55,
  basinInner: 0.62,
  sprout: 34,
  sproutGlowWidth: 60,
  sproutGlowHeight: 26,
  mirageTint: 0.14,
  bloomWidth: 1.16,
  bloomHeight: 0.52,
} as const;

/**
 * The night of the first page before the first drop: the launch's own water (`launchWater`), and
 * the darker edges it takes once the launch has left (the maquette's `#void`: transparent at the
 * centre, 55 % at 62 % of the way, 92 % at the corners).
 */
export const firstNight = {
  edge: '#021014',
  stops: [
    { at: 0, alpha: 0 },
    { at: 0.62, alpha: 0.3 },
    { at: 1, alpha: 0.62 },
  ],
} as const;

/**
 * Measures of « Lire pour un défunt », taken on the mockup at 1 point per pixel (393 wide): the
 * cells of the juz grid (`.tile`: 66 high, corners 16, 8 apart), the ring of the 30 juz on the
 * khatma card (66 across, arcs 3.4 wide, 1.6 degrees apart) and on the completion card (106), the
 * thread of a part (6 high) and of a cell (3 high, 12 from the sides, 5 from the bottom), the
 * name of the deceased (40 on 46), and the glass card's padding.
 */
export const memorialShapes = {
  cellHeight: 66,
  cellRadius: 16,
  cellGap: 8,
  cellTop: 5.5,
  cellBarHeight: 3,
  cellBarInset: 12,
  cellBarBottom: 5,
  cellCheck: 13,
  cellRowGap: 2,
  cellCheckTop: 5,
  cellCheckEnd: 7,
  /** Two initials in one cell overlap by this much; my own cell's word sits this far lower. */
  cellReaderOverlap: 6,
  cellMineTop: 3,
  freeEdge: 1.2,
  selectedEdge: 2.5,
  mineEdge: 2,
  /** A grid cell's text grows with the person's text size up to this factor, then stays. */
  cellMaxTextScale: 1.3,
  ring: 66,
  ringStroke: 3.4,
  ringPad: 3,
  ringGapDegrees: 1.6,
  ringEmblemShare: 0.42,
  completionRing: 106,
  completionRingStroke: 3,
  threadHeight: 6,
  nameSize: 40,
  nameLine: 46,
  cardPadding: 20,
  cardInset: 12,
  /** The three lines of the presentation: 14 between a symbol and its words, 12 between lines. */
  pointGap: 14,
  pointRowGap: 12,
  /**
   * Room under a verse set alone, for the descenders of Amiri Quran that fall below its line (the
   * mockup's `.verse { padding-bottom: 0.34em }`, measured), before its reference.
   */
  verseFoot: 10,
  /** The fade of the dawn under the text of the presentation (`.intro-fade`, 560 high). */
  introFade: 560,
} as const;

/**
 * The soft shadow under a card and under the floating label of the garden (accueil.png): a CSS
 * box shadow, which React Native draws on every platform. None at night: a card is told by its
 * lighter surface there (dark-mode.md › Dark Mode colors).
 */
export const elevation = {
  card: { light: '0px 6px 20px rgba(60, 48, 24, 0.07)', dark: 'none' },
  /** Under the glass over the home garden (the mockup's `--glass-shadow`). */
  glass: {
    light: '0px 10px 34px rgba(60, 46, 24, 0.16), 0px 1px 2px rgba(60, 46, 24, 0.16)',
    dark: '0px 10px 34px rgba(0, 0, 0, 0.35), 0px 1px 2px rgba(0, 0, 0, 0.35)',
  },
  floating: {
    light: '0px 8px 24px rgba(40, 32, 16, 0.14)',
    dark: '0px 8px 24px rgba(0, 0, 0, 0.4)',
  },
  /** The sheet of "Comprendre ce passage", cast upwards (the mockup's `.sheet` and `--shadow`). */
  sheet: {
    light: '0px -18px 50px rgba(60, 46, 24, 0.14)',
    dark: '0px -18px 50px rgba(0, 0, 0, 0.45)',
  },
  /** A choice on that sheet (the mockup's `.tile`, `0 4px 14px var(--shadow)`). */
  choice: {
    light: '0px 4px 14px rgba(60, 46, 24, 0.14)',
    dark: '0px 4px 14px rgba(0, 0, 0, 0.4)',
  },
  /** The thumb of a track, a small white disc (maquette-wow, `.rd-size-track i`). */
  thumb: { light: '0px 2px 8px rgba(0, 0, 0, 0.25)', dark: '0px 2px 8px rgba(0, 0, 0, 0.25)' },
} as const;

/**
/**
 * The launch: the deep water of the app icon and the three colours of its layers (word, drops,
 * leaf), the same in both appearances except the water, which is a step deeper at night. The two
 * water values are those of `app.json` (expo-splash-screen), so that the native launch screen and
 * the animation that takes over from it are one colour, with no flash between them
 * (launching.md › Launch screens). Scripts of the icon: tools/app-icon/make_icon.py. The values
 * are roles of `palette` (`launch…`), read here in the shape the launch animation takes.
 */
export const launchColors = {
  water: palette.launchWater,
  word: palette.launchWord.light,
  drops: palette.launchDrops.light,
  leaf: palette.launchLeaf.light,
} as const;

/**
 * The least opacity of the glass's tint (`glassVeil`) where the app draws the glass: a chip over
 * the sky, the panel at the bottom (the mockup's `--glass-bg` and `--glass-bg-thick`). Over a sky
 * that needs it, the tint is made thicker, never thinner. `header`: the scroll edge behind the
 * date and the title, invisible unless the sky of the hour needs it (status-bars.md › Best
 * practices).
 */
/**
 * What the home callout's glass lies on (home design B, D62): the garden, blurred. Measured on the
 * 3D garden of the web export at 13:00: the shade under the trees, the grass, the sand of the
 * paths, the water of the channels. The callout's tint is made thick enough for its words over
 * each (`calloutVeil` in `useSkyChrome`).
 */
export const gardenUnderGlass = ['#3E5A32', '#7C9A52', '#E8DCC4', '#2E6F86'] as const;

export const glassVeilMinimum = {
  chip: { light: 0.46, dark: 0.34 },
  panel: { light: 0.62, dark: 0.5 },
  header: { light: 0, dark: 0 },
  /** The one panel of the account flow (docs/design/compte `--panel`: .86 by day, .84 at night). */
  accountPanel: { light: 0.86, dark: 0.84 },
  /** « Lire pour un défunt »: its glass card (`.glass.thick`: .72 by day, .66 at night) and chip. */
  memorialCard: { light: 0.72, dark: 0.66 },
  memorialChip: { light: 0.52, dark: 0.42 },
} as const;

/** Width of the launch mark in points: the `imageWidth` the native launch screen used (app.json). */
export const launchMarkWidth = 180;

/**
 * A QR code: dark modules on a light ground in both appearances. Scanners are made for that
 * contrast (a code drawn light on dark is not read by every camera), so it does not follow the
 * dark appearance, as a code on a Wallet pass does not. SKILLS.md, deviation 56.
 */
export const qrCodeColors = { module: '#000000', ground: '#FFFFFF' } as const;

/**
 * The values some app colours take when the person asks the device for more contrast (charter,
 * "Contraste élevé"; color.md › Best practices asks for one per custom colour). The colours the
 * charter does not list keep their standard value: `onAccent` on the stronger accent, and ink on
 * paper, are already far above the minimum.
 */
export const highContrastAppColors = {
  accent: { light: '#0A4F59', dark: '#8FE0EA' },
  growth: { light: '#164F36', dark: '#8FE0B4' },
  ornament: { light: '#6A470F', dark: '#EBC272' },
  /** The ornament's own row of the charter: a line asked to stand out takes the same values. */
  ornamentLine: { light: '#6A470F', dark: '#EBC272' },
} as const satisfies Partial<Record<keyof typeof appColors, ColorPair>>;

/**
 * System roles on iOS: names of UIKit's dynamic colours, resolved by the system. Their values are
 * never written in the app, so they follow Dark Mode and Increase Contrast on their own
 * (color.md › System colors, dark-mode.md › Dark Mode colors).
 */
export const iosSystemColorNames = {
  /** Overall view (color.md › Mobile). */
  background: 'systemBackground',
  /** Groups content inside the overall view. */
  secondaryBackground: 'secondarySystemBackground',
  /** Overall view of a screen that shows a grouped list. */
  groupedBackground: 'systemGroupedBackground',
  /** Groups content inside a grouped screen. */
  secondaryGroupedBackground: 'secondarySystemGroupedBackground',
  label: 'label',
  secondaryLabel: 'secondaryLabel',
  /** Non-essential content only: its contrast is low by design. */
  tertiaryLabel: 'tertiaryLabel',
  separator: 'separator',
  /** Thin shapes such as the track of a bar. */
  fill: 'systemFill',
  /** Thirst and alerts: an icon or the fill of a gauge, never a word, always beside a word. */
  warning: 'systemOrange',
  /** Destructive actions. Graphics and large or bold text. */
  destructive: 'systemRed',
} as const;

export type SystemColorRole = keyof typeof iosSystemColorNames;
export type AppColorRole = keyof typeof appColors;
export type PaletteRole = keyof typeof palette;
export type ColorRole = SystemColorRole | AppColorRole | PaletteRole;

/**
 * The roles an icon may take. A dynamic system colour keeps its meaning (color.md › System
 * colors): backgrounds, separators and fills never colour a foreground, and `paper` is a surface.
 */
export type IconColorRole = Exclude<
  ColorRole,
  | 'background'
  | 'secondaryBackground'
  | 'groupedBackground'
  | 'secondaryGroupedBackground'
  | 'separator'
  | 'fill'
  | 'paper'
  | 'ornamentLine'
  | 'accentStrong'
  | 'canvas'
  | 'surface'
  | 'surfaceInset'
  | 'surfaceInsetBorder'
  | 'actionTonal'
  | 'avatarSelf'
  | 'waterTrack'
  | 'dotEmpty'
  | 'pillSurface'
  | 'thirstSurface'
  | 'scrim'
  | 'action'
  | 'avatarViolet'
  | 'avatarOchre'
  | 'avatarBlue'
  | 'avatarGreen'
  | 'avatarRose'
  | 'skyTop'
  | 'pageGround'
  | 'field'
  | 'track'
  | 'divider'
  | 'outline'
  | 'bar'
  | 'barEdge'
  | 'shadow'
  | 'contrastButton'
  | 'frameOuter'
  | 'frameInner'
  | 'frameBand'
  | 'gold'
  | 'goldLight'
  | 'goldDeep'
  | 'followFrame'
  | 'followRereadBack'
  | 'followCurrentBack'
  | 'followBarStart'
  | 'tapRing'
  | 'tapFinger'
  | 'followBarEnd'
  | 'followBarControl'
  | 'launchWater'
  | 'launchWord'
  | 'launchDrops'
  | 'launchLeaf'
  | 'pageDot'
  | 'pageDotCurrent'
  | 'pageDotsSurface'
  | 'pageDotsEdge'
  | 'patternLine'
  | 'orbLight'
  | 'orbMiddle'
  | 'orbDeep'
  | 'notificationSurface'
  | 'notificationEdge'
  | 'glassTrack'
  | 'glassThumb'
  | 'calloutLeader'
  | 'accountErrorFill'
  | 'glassField'
  | 'glassFieldEdge'
  | 'meterOff'
  | 'googleButton'
  | 'googleOutline'
  | 'threadTrack'
  | 'waterHighlight'
  | 'waterGlow'
  | 'actionDry'
  | 'actionWater'
  | 'actionWaterTop'
  | 'actionWaterDeep'
  | 'actionWaterLip'
  | 'skyCardRim'
  | 'skyCardRimCurrent'
>;

/**
 * The roles a text may take: those of an icon, without `warning`. Orange colours an icon or the
 * fill of a gauge; the word beside it stays in a label colour, where it is readable.
 */
export type TextColorRole = Exclude<
  IconColorRole,
  'warning' | 'waterFill' | 'thirstIcon' | 'orbRays'
>;

/**
 * The colour of a switch that is on, on iOS: the system's own green, kept on purpose while the
 * other controls take the accent (toggles.md › Mobile (iOS, iPadOS)).
 */
export const iosSwitchColorName = 'systemGreen';

/**
 * System roles outside iOS (Android, web): equivalents chosen in JavaScript from the device
 * theme. Provisional until the Android lot.
 *
 * Sources: backgrounds are the surfaces the charter measures its contrasts against; labels and
 * separators are the neutral palette of the SwiftUI Design skill (typography-color.md › Color
 * Palette Structure), as are orange and red. The light orange of that palette reaches only
 * 2.2:1 on white, so it is darkened, hue unchanged, in steps of 1 %: 80 % is the first value
 * above 3:1 on the grouped background #F2F2F7 (3.03:1; 3.38:1 on white).
 */
export const fallbackSystemColors = {
  background: { light: '#FFFFFF', dark: '#000000' },
  secondaryBackground: { light: '#F2F2F7', dark: '#1C1C1E' },
  groupedBackground: { light: '#F2F2F7', dark: '#000000' },
  secondaryGroupedBackground: { light: '#FFFFFF', dark: '#1C1C1E' },
  label: { light: '#000000', dark: '#FFFFFF' },
  secondaryLabel: { light: '#6B6B6B', dark: '#8E8E93' },
  tertiaryLabel: { light: '#999999', dark: '#636366' },
  separator: { light: '#E5E5E5', dark: '#38383A' },
  fill: { light: '#E5E5E5', dark: '#38383A' },
  warning: { light: '#CC7700', dark: '#FF9500' },
  destructive: { light: '#FF3B30', dark: '#FF3B30' },
} as const satisfies Record<SystemColorRole, ColorPair>;

/** WCAG AA thresholds used by Apple's Accessibility Inspector (accessibility.md › Vision). */
export const contrastThresholds = {
  /** Text up to 17 points. */
  text: 4.5,
  /** Text of 18 points or more, bold text, and graphics. */
  largeTextAndGraphics: 3,
} as const;

// ---------------------------------------------------------------------------------------------
// Typography
// ---------------------------------------------------------------------------------------------

/**
 * Font families. The interface uses the system fonts only (typography.md › Using system fonts):
 * San Francisco by default, New York for large titles. React Native maps `ui-serif` to the
 * system serif design on iOS. Bundled fonts are reserved for Quran text (see fonts.ts, D6).
 */
export const fontFamily = {
  /** New York on iOS, the platform serif elsewhere. */
  serif: Platform.select({ ios: 'ui-serif', default: 'serif' }),
  /**
   * The titles: Fraunces SemiBold, bundled (fonts.ts), as in the validated mockups. Arabic has
   * no glyph in it: the system draws Arabic titles in its own font.
   */
  display: 'FrauncesSemiBold',
  /**
   * Quran text: Amiri Quran (D53), always through `quranDisplayText` (quran-display.ts), which
   * draws the publisher's signs with the code points this font knows.
   */
  quran: 'AmiriQuran',
  /** Arabic titles (surah names). */
  quranTitle: 'Amiri_700Bold',
  /**
   * The reader's simple (imla'i) script (D41): Amiri Regular (`simpleScriptFont`). The Uthmani
   * text never uses it: its Quranic signs (open tanwin, waqf signs, the ornate verse mark) are
   * only drawn by `quran`.
   */
  quranSimple: 'Amiri_400Regular',
  /**
   * The Quran font by its PostScript name, for SwiftUI (`Font.custom`), which does not know the
   * name given to it in `appFonts`. expo-font registers the file for the whole process.
   */
  quranPostScript: 'AmiriQuran-Regular',
} as const;

/**
 * Regular, semibold and bold only: light weights are hard to read at small sizes
 * (typography.md › Ensuring legibility).
 */
export type FontWeightToken = '400' | '600' | '700';

export interface TextStyleToken {
  /** Omitted for San Francisco, the platform font. */
  readonly fontFamily?: string;
  /** Size in points at the default text size. */
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: FontWeightToken;
}

/**
 * Apple's text styles kept by the charter, at the default ("Large") text size
 * (typography.md › Specifications). At most four per screen.
 */
export const textStyles = {
  /** Screen title. */
  largeTitle: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 41, fontWeight: '600' },
  /**
   * The one word an immersive screen says ("À l'écoute…"): 36 points in regular weight, as in
   * the prototype the owner validated (D27, D29). Scales as a large title.
   */
  displayTitle: { fontFamily: fontFamily.serif, fontSize: 36, lineHeight: 40, fontWeight: '400' },
  /**
   * A title that is the message of a screen or of a sheet ("Ton jardin est complet", "Deux
   * sources jaillissent dans ton jardin"): Title 1, serif, as in the validated mockups.
   */
  title1: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 34, fontWeight: '600' },
  /** Title of an onboarding page or of a group. */
  title2: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  /** A figure that is read first: the numbers of a completed khatma ("604 pages"). */
  figure: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  /** The value of a card ("5 pages sur 8"): Title 3, emphasized. */
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '700' },
  /** Important label. */
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  /** A name in a card ("Al-Kahf", a friend's name): Callout, emphasized. */
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  /**
   * The title in a glass pill over the reader ("Al-Kahf", maquette-wow `.rd-title .t-s`): the
   * titles' serif at the size of Callout, so that it fits the 44-point pill.
   */
  pillTitle: { fontFamily: fontFamily.display, fontSize: 16, lineHeight: 20, fontWeight: '600' },
  /** Secondary text. */
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  /** A short label that leads ("Arrosage du jour", "24 hizb sur 60"): Subheadline, emphasized. */
  subheadEmphasized: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  /** Notes and captions. */
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /**
   * A short label over a value in the home panel ("Arrosage du jour", maquette-wow `.lbl`: 13
   * points, semibold): Footnote, emphasized.
   */
  footnoteEmphasized: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  /**
   * The name of the person read for, over their garden (lire-pour-un-defunt `.lt` at 40 on 46):
   * the titles' serif, a step above Large Title. Scales as a large title.
   */
  memorialName: { fontFamily: fontFamily.display, fontSize: 40, lineHeight: 46, fontWeight: '600' },
  /** The number of a juz in its cell (lire-pour-un-defunt `.tile .n`: 21 points, semibold). */
  cellNumber: { fontSize: 21, lineHeight: 26, fontWeight: '600' },
  /** The word under it ("Libre", `.tile .st`: 11 points), Caption 2: the smallest size allowed. */
  caption: { fontSize: 11, lineHeight: 13, fontWeight: '400' },
} as const satisfies Record<string, TextStyleToken>;

export type TextStyleName = keyof typeof textStyles;

/** Apple's name of each text style, as React Native and SwiftUI spell it. */
export type AppleTextStyle = NonNullable<TextProps['dynamicTypeRamp']>;

/**
 * The Dynamic Type ramp of each style. With it, iOS scales a text the way Apple's tables do
 * (a large title grows less than a footnote), not by one factor for all styles.
 */
export const appleTextStyles = {
  largeTitle: 'largeTitle',
  displayTitle: 'largeTitle',
  title1: 'title1',
  title2: 'title2',
  figure: 'title2',
  title3: 'title3',
  headline: 'headline',
  body: 'body',
  callout: 'callout',
  pillTitle: 'callout',
  subhead: 'subheadline',
  subheadEmphasized: 'subheadline',
  footnote: 'footnote',
  footnoteEmphasized: 'footnote',
  memorialName: 'largeTitle',
  cellNumber: 'title3',
  caption: 'caption2',
} as const satisfies Record<TextStyleName, AppleTextStyle>;

export interface QuranTextStyleToken {
  readonly fontFamily: string;
  /** Size in points at the default text size. */
  readonly fontSize: number;
  readonly lineHeight: number;
  /** The Dynamic Type ramp the text follows outside the mushaf page. */
  readonly ramp: AppleTextStyle;
}

/**
 * Quran text shown outside the mushaf page: a verse found by listening, the opening words of a
 * place. The reader composes its page like an image and sizes its text itself (D19, reader
 * spec 2); here the text is read on its own, so it follows the person's text size
 * (typography.md › Supporting Dynamic Type). The fonts are the bundled ones (fonts.ts).
 *
 * The Uthmani text is set in Amiri Quran (D53). Its letters are drawn about a tenth larger than
 * those of the King Fahd font it replaces, at the same size: a verse takes 26 points where it took
 * 28 (Title 1), the size of the simple script, also an Amiri, so the two scripts read alike. Line
 * heights: 2.15 em, the line of the validated mockup, which already set the reader in Amiri Quran
 * (maquette-wow, `.pg`: 25 px on 2.15); 26 points on 56 keep the reader's rhythm and the simple
 * script's. The font's own box is 2.45 em because its waqf signs float high above the words: the
 * lines are not that tall, the marks of two lines stay apart (hig/typography.md › loose leading
 * for long passages). Amiri, for a surah's name above its name in the interface's language, at
 * the size of a verse, so that the display title stays the one title.
 */
export const quranTextStyles = {
  /** A verse read on its own. */
  verse: { fontFamily: fontFamily.quran, fontSize: 26, lineHeight: 56, ramp: 'title1' },
  /**
   * The simple script of the reader's scroll (D41): Amiri Regular, the same size and line as the
   * Uthmani text in Amiri Quran, so that switching scripts keeps the letters and the rhythm.
   */
  verseSimple: {
    fontFamily: fontFamily.quranSimple,
    fontSize: 26,
    lineHeight: 56,
    ramp: 'title1',
  },
  /**
   * The passage found, written word by word above the sheet of "Comprendre ce passage" (maquette du
   * 28 novembre 2026, `.vq`: 25 / 48), so that a verse of three lines, its name and its page fit
   * between the seal and the sheet (D56).
   */
  foundVerse: { fontFamily: fontFamily.quran, fontSize: 25, lineHeight: 48, ramp: 'title1' },
  /** The opening words of a verse, in a row that names its place (22 points of the old font). */
  openingWords: { fontFamily: fontFamily.quran, fontSize: 20, lineHeight: 44, ramp: 'title2' },
  /** A surah's Arabic name, as the reader's surah header writes it. */
  surahName: { fontFamily: fontFamily.quranTitle, fontSize: 28, lineHeight: 48, ramp: 'title1' },
  /**
   * A short blessing beside a name (lire-pour-un-defunt `.rahma`: « رَحِمَهُ اللَّهُ » in Amiri at 22
   * points, line 1.5), and a verse of a memorial card (`.verse`: 26 points, line 1.85).
   */
  blessing: { fontFamily: fontFamily.quran, fontSize: 22, lineHeight: 33, ramp: 'title2' },
  memorialVerse: { fontFamily: fontFamily.quran, fontSize: 26, lineHeight: 48, ramp: 'title1' },
  /** The verse of the presentation of « Lire pour un défunt », in gold over the dawn. */
  memorialIntroVerse: {
    fontFamily: fontFamily.quran,
    fontSize: 30,
    lineHeight: 46,
    ramp: 'title1',
  },
} as const satisfies Record<string, QuranTextStyleToken>;

export type QuranTextStyleName = keyof typeof quranTextStyles;

/** Smallest text size the interface may use (typography.md › Ensuring legibility). */
export const MINIMUM_FONT_SIZE = 11;

// ---------------------------------------------------------------------------------------------
// Spacing, shapes, targets
// ---------------------------------------------------------------------------------------------

/** The 8-point grid of the charter. */
export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  /** A card of the validated mockups (accueil.png: about 24 points). */
  xl: 24,
  /** The glass panel over the home garden (maquette-wow `.hm-panel`: 30 points). */
  glassPanel: 30,
  /** The home garden's dock, v3 (`.hm-panel { border-radius: 32px }`): one row and one button row. */
  homeDock: 32,
  /** A garden's card in "Mes jardins", v3 (`.gw-c`: 28 points). */
  gardenCard: 28,
  /** The one glass panel of the account flow (docs/design/compte `.panel`: 38 points). */
  accountPanel: 38,
  /** The callout pinned to the growing plant, home design B (the mockup's box: about 12 points). */
  homeCallout: 12,
  /** Half of any height: a capsule, a circle. */
  full: 999,
} as const;

/**
 * Sizes of the pieces of the validated mockups, measured on them at 1 point per pixel
 * (docs/design/accueil.png is 390 points wide). Each grows with the text it sits beside where
 * it holds text; the shapes keep their size.
 */
export const pieceSizes = {
  /** The bars of the day's watering on the home garden's glass (maquette-wow `.segs`: 6 high). */
  segmentHeight: 6,
  /** The ring of the day's watering. */
  ringLarge: 60,
  ringLargeStroke: 6,
  /** The ring of what grows, in the home panel (maquette-wow `.ring`: 52 across, 4.5 wide). */
  ringPanel: 52,
  ringPanelStroke: 4.5,
  /**
   * The home callout's dot on the plant (design B: a white ring around a green core, 12 across,
   * the core 6) and its leader, 1.5 wide.
   */
  calloutDot: 12,
  calloutDotCore: 6,
  calloutLeader: 1.5,
  /** The small ring of growth on the line under the garden (maquettes 2026-11-26, 1A: 40, 3.6). */
  ringSmall: 40,
  ringSmallStroke: 3.5,
  /** One dot of the 60-step progress, and the least space between two. */
  dot: 4,
  /** The step under way: a small circle, its line (maquettes 2026-11-26, 1A: 7 and 1.6). */
  dotCurrent: 7,
  dotCurrentStroke: 1.5,
  /** The avatar of a friend's page (visite.png). */
  avatarLarge: 48,
  /** The avatar of the header, and of a friend's card. */
  avatarMedium: 36,
  avatarSmall: 24,
  /** The initial in a cell of the juz grid (lire-pour-un-defunt `.tile .av`: 20 across). */
  avatarTiny: 20,
  /** A tile that holds a symbol: in a card, and at the top of a sheet. */
  tileMedium: 36,
  tileLarge: 72,
  /** The main button: a capsule taller than the 44-point minimum. */
  actionHeight: 52,
  /**
   * The home's water gauge button (v3, `.water-cta`): the wave on the water's edge (9 wide), how
   * far the edge stands back from the level so the wave sits on it (7), the drop to label gap (9).
   */
  waterLipWidth: 9,
  waterLipInset: 7,
  waterLabelGap: 9,
  /** Its padding (`padding: 0 20px 0 18px`) and the light on the lip (2 wide, 6 from the ends). */
  waterPadStart: 18,
  waterPadEnd: 20,
  waterShineWidth: 2,
  waterShineInset: 6,
  waterShineEdge: 4,
  /** The round rosette of "Reconnaître" on the home panel (v3, `.reco-round`: 52, mark 28). */
  markInRound: 28,
  /**
   * A garden's card in "Mes jardins", v3 (`.gw-c`): 176 high; its words 20 from the edge, 18
   * from the top, at most 190 wide beside the picture; the picture of an earned or misty garden
   * 190 wide, 10 from the edge, 4 below; the garden in progress 300 wide, 40 past the edge, 70
   * below; the progress bar 104 by 6, 20 from the edges.
   */
  gardenCard: {
    height: 176,
    inset: 20,
    top: 18,
    wordsWidth: 190,
    picture: 190,
    pictureEnd: 10,
    pictureBelow: -4,
    current: 300,
    currentEnd: -40,
    currentBelow: -70,
    bar: 104,
    barHeight: 6,
    gap: 12,
  },
  /** A drawn mark in place of a symbol in a button: the rosette of "Reconnaître" (3C: 24). */
  markInButton: 24,
  /**
   * The card "Quel est ce passage ?" of the Quran tab (maquettes 2026-11-26, 3A): its rosette,
   * the faint stars behind it, and how far they reach past the card's top and trailing edges.
   */
  /** A tile that names one way to add a friend, symbol above word (maquettes, "friends": 68). */
  wayTile: 68,
  recognizeRosette: 100,
  recognizeHalo: 230,
  recognizeHaloTop: -40,
  recognizeHaloEnd: -46,
  /** A friend's card in the row of neighbouring gardens. */
  neighbourCardWidth: 140,
  /** A sheet's corners (nouveau.png), and its margin from the screen's edges. */
  sheetRadius: 32,
  /**
   * "Comprendre ce passage" (D56, maquette du 28 novembre 2026): the surah's cartouche beside its
   * name (`.cart`, 104 x 60, the name at 24) and the smaller one atop a page (`.minihead .cart`,
   * 86 x 52, at 20), the inner rule 4 points inside; a choice (`.tile`, 102 high, corners of 22).
   */
  cartouche: {
    medium: { minWidth: 104, height: 60, paddingHorizontal: 22, fontSize: 24 },
    small: { minWidth: 86, height: 52, paddingHorizontal: 18, fontSize: 20 },
    innerInset: 4,
    innerRuleOpacity: 0.7,
  },
  choiceMinHeight: 102,
  choiceRadius: 22,
  /** The star's radius of that rosette (`.rz`, drawn with r = 34 in a 76 box). */
  inReviewRosette: 34,
  /** The measure of the sentence under it (`.empty p { max-width: 316px }`). */
  inReviewTextWidth: 316,
  /** Distance a sheet must be dragged down to close. */
  sheetDismissDistance: 80,
  /** The grabber at the top of a sheet. */
  grabberWidth: 36,
  grabberHeight: 5,
  /**
   * The account flow (docs/design/compte): the panel's distance to the screen's edges, a field
   * (52 high, as the main button), the password gauge's bars, the star at the top of the first
   * state and the seal of the envelope, the symbol in a field (the eye, the tick).
   */
  accountPanelMargin: 8,
  accountFieldHeight: 52,
  meterBarHeight: 4,
  meterBarMaxWidth: 56,
  accountStar: 44,
  accountEnvelope: 96,
  /** The new garden in the preview of the profile step (`.preview .mini`). */
  accountPreviewGardenWidth: 56,
  accountPreviewGardenHeight: 36,
  /** The envelope symbol (Large Title size) enlarged to fill that square (`.mail-art`). */
  accountEnvelopeScale: 2.2,
  accountSeal: 28,
  /** The ring of a field being typed in or wrong (2), and its resting edge (1). */
  accountFieldRing: 2,
  accountFieldEdge: 1,
  /** The label of a row of the profile group ("Prénom", "Pseudo"), so that both values align. */
  accountRowLabel: 88,
} as const;

/** Comfortable touch target of each platform (accessibility.md › Mobility; 48 dp on Material). */
export const touchTargets = { ios: 44, android: 48, default: 44 } as const;

/**
 * The bar chart of the design system (charts.md; marks after the dataviz skill's mark specs):
 * bars no wider than 24 points, with a 4-point rounded data end and a square foot on the
 * baseline, hairline grid lines.
 */
export const chart = {
  /** Height of the plot area, without its labels. */
  plotHeight: 160,
  barMaxWidth: 24,
  /** Share of its slot a bar takes at most: the rest is air between bars. */
  barSlotShare: '60%',
  barCornerRadius: 4,
} as const;

export const layout = {
  /**
   * The scroll edge veil at the top of the home garden: the status bar, the date, the title and
   * the friends chip (maquette-wow: down to 180 points), and its fade.
   */
  homeHeaderVeil: 240,
  /** Margin between the screen edge and its content. */
  screenMargin: spacing.md,
  /**
   * Where the large title of a tab starts (Coran, Proches, Profil), as the validated mockup puts
   * all three (maquette-wow, `.tp-head`: 20 points from the edge, 12 under the status bar): its
   * distance to the leading edge, and to the safe area above it.
   */
  tabTitle: { inset: spacing.md + spacing.xs, top: 12 },
  /** Space between two controls that have a bezel (accessibility.md › Mobility). */
  controlGap: 12,
  /**
   * The home panel's rows (maquette-wow `.hm-panel` and `.hm-row`): 6 points above the first
   * row, 10 above and below each row.
   */
  panelTopPadding: 6,
  panelRowPadding: 10,
  /**
   * The v3 dock (`.hm-panel { padding: 4px 14px 14px }`, `.hm-row.grow { padding: 10px 2px }`,
   * `.hm-actions { margin-top: 4px }`): 64 points shorter than the panel it replaces.
   */
  dock: { top: 4, sides: 14, bottom: 14, rowSides: 2, actionsTop: 4 },
  /**
   * The callout pinned to the growing plant (home design B, approved on 29 November 2026; the
   * mockup at 1 point per 1.25 pixels): 32 points of leader from the plant to the glass, 12 at the
   * shortest when the room is tight; 12 and 8 points inside the glass, 2 between its lines; 260
   * points wide at most; 8 points kept from the header and from the water button.
   */
  callout: {
    leader: 32,
    leaderMin: 12,
    sides: 12,
    vertical: 8,
    lineGap: 2,
    maxWidth: 260,
    clearance: spacing.sm,
  },
  /** Smallest width and height of anything that can be touched. */
  touchTarget: Platform.select(touchTargets),
  /** Outline of a default (non-iOS) control. */
  outlineWidth: 1,
  /**
   * Above this text scale (the person's text size divided by the default one), controls that sit
   * side by side are stacked instead, so their labels keep whole words
   * (typography.md › Supporting Dynamic Type).
   */
  sideBySideMaxFontScale: 1.35,
} as const;

/**
 * Shapes of the validated mockups for the reader and the Quran tab, measured on
 * docs/design/mushaf.png and accueil.png (390 points wide). Colours in `palette`.
 */
export const readerShapes = {
  /** Height of the sky at the top of the Quran tab, as in accueil.png behind the title. */
  skyHeight: 320,
  /** The round buttons of the reader's bar: 40 points drawn, 44 touched (`layout.touchTarget`). */
  roundButton: 40,
  /** The big microphone of the reader's bottom bar (mushaf.png: 56 points). */
  micButton: 56,
  /** The reader's bar at the default text size, then the row of the watered pill under it. */
  barHeight: 48,
  pillRowHeight: 32,
  /** The watered pill: its height at the default text size, and its fully rounded ends. */
  pillHeight: 30,
  pillRadius: 15,
  /** The page frame: its distance to the screen edges, then its parts, from the outside in. */
  frameInset: 14,
  frameOuterRule: 2,
  frameRuleGap: 3,
  frameInnerRule: 2,
  /** The band of small lozenges above and below the text, between the two rules. */
  frameBand: 6,
  frameBandGap: 2,
  frameMotifWidth: 6,
  frameMotifHeight: 3,
  frameMotifGap: 3,
  /** The gold points at the inner corners of the frame. */
  frameCornerDot: 4,
  /** Air between the inner rule and the text. */
  frameTextInset: { horizontal: 6, vertical: 4 },
  /** The round medallions at both ends of a surah cartouche: diameter, ring, central point. */
  medallion: 20,
  medallionRing: 5,
  medallionDot: 6,
  /** The number of a surah or a hizb, in a small cream medallion at the start of its row. */
  numberBadge: 32,
  /** The two rules of a cartouche and the gap between them. */
  cartoucheRule: 2,
  cartoucheGap: 2,
  /**
   * A surah's Arabic name in gold, in Amiri (`fontFamily.quranTitle`): on the resume card, as the
   * home mockup writes "الكهف", and at the end of a surah row. Sizes at the default text size;
   * they follow it with the Title 2 ramp.
   */
  arabicName: {
    large: { fontSize: 28, lineHeight: 40 },
    row: { fontSize: 20, lineHeight: 30 },
  },
  /**
   * The glass controls of the reader (maquette-wow, `.rd-top`, `.rd-bar`): a round button and the
   * title pill, 44 points; the bottom bar, 56 points with 6 inside, its segmented choice 44 with 3
   * inside, its microphone 44; their distance to the screen's sides and the gap between them.
   */
  glassControl: 44,
  glassBarHeight: 56,
  glassBarPadding: 6,
  glassSegmentPadding: 3,
  glassSideInset: 14,
  /** Below the status bar, the top controls start this far down (the mockup's 56 - 47). */
  glassTopGap: 9,
  /** Above the home indicator, the bottom bar ends this far up (the mockup's 30 - 21). */
  glassBottomGap: 9,
  /** The text size panel under the top controls (`.rd-sizes`): its track's width. */
  sizeTrackWidth: 110,
  sizeThumb: 20,
  /**
   * The text fades under the glass controls (the mockup's mask: transparent to opaque over 48
   * points at the top, 52 at the bottom).
   */
  fadeTop: 48,
  fadeBottom: 52,
  /** The page's margins: the thread's side (34) and the other (26), as in `.rd-scroll`. */
  pageMarginThread: 34,
  pageMarginOther: 26,
  /** The water thread: its width, its distance from the text, its ends' inset; its bead. */
  threadWidth: 3,
  threadFromText: 20,
  threadInset: 10,
  threadBead: 9,
  /** The light that runs down a filling thread: its length. */
  threadHighlight: 26,
  /** The falling drop: the symbol's text style is Title 3 (`.drop`, 18 by 24 points). */
  dropSplash: 4,
  /** The glass pill the drop falls into (`.rd-toast`): height, start inset, gap above the bar. */
  dropPillHeight: 52,
  dropPillLeading: 8,
  dropPillTrailing: 18,
  dropPillGap: 14,
  /** The ornament between two pages: its stars, and the gap around the number (`.pg-mark`). */
  pageMarkStar: 14,
  /**
   * The surah's framed title (`.rd-head .frame`): its smallest height, the inner rule's inset, and
   * the least air between that rule and the ink of any of the 114 titles (the hamza of «الأنعام»,
   * the final mim of «القلم»): the frame grows until it has it (`framedHeight`).
   */
  surahFrameHeight: 54,
  surahFrameInset: 5,
  surahFrameInkGap: 3,
  /** The soft shadow of the mockups: its opacity, blur radius and drop. */
  shadowOpacity: 0.1,
  shadowRadius: 10,
  shadowOffsetY: 2,
} as const;

/** The simulated voice of the first launch's listening page (the rest is onboarding's config). */
export const storyMotion = {
  /** The simulated voice that moves the listening rosette: a level every this long. */
  demoLevelMs: 90,
} as const;

/**
 * The first launch in the "voix" direction the owner chose (docs/design/premier-lancement-voix/
 * index.html, its `layout()`), measured at 390 × 844 points. Distances "from the top" are counted
 * from the safe area's top; shares are of the window's height unless named otherwise. Layout of a
 * scene that changes under the finger: the screen places each piece from these once, then moves
 * it with transforms only.
 */
export const voiceStoryLayout = {
  /** The garden: 106 % of the width, at most 36 % of the height, its picture's proportions. */
  gardenWidthShare: 1.06,
  gardenHeightShare: 0.36,
  /** Its top: at least 52 points, or 13 % of the height. */
  gardenTopMin: 52,
  gardenTopShare: 0.13,
  /** The recited line under it: the gap (at least 14 points, or 2.6 %) and the line's height. */
  verseGapMin: 14,
  verseGapShare: 0.026,
  verseLineHeight: 46,
  /** Amiri Quran (D53): 23 and 21 points read like the 25 and 23 of the prototype's font. */
  verseTextSize: 23,
  verseMarkSize: 21,
  verseWordGapEm: 0.3,
  /**
   * Between two words of the recited line: room for the pill of one (8 points of air on each
   * side) not to touch the next word.
   */
  verseLineGapEm: 0.46,
  /**
   * The pill behind the word being recited: its height, corners, and the air on each side. It
   * holds the ink of every word of Al-Fatiha (owner's iPhone, 28 November 2026: at 32 points the
   * pill cut the signs over and under «يَوۡمِ»): at 23 points the ink goes 29 points over the
   * baseline (the dagger alif of «مَٰلِكِ», 1.26 em) and 17.5 under it (the mim of «ٱلرَّحِيمِ»,
   * 0.76 em), and the pill, centred on the letters, keeps 2.4 and 3.1 points of air around these
   * two, 8 around «يَوۡمِ» (`recited-line.test.tsx` checks it against the font's measures).
   */
  versePillHeight: 52,
  versePillRadius: 15,
  versePillPad: 8,
  versePillOpacity: 0.28,
  /** Its middle is drawn this wide and stretched between its two round ends (transform only). */
  pillBaseWidth: 100,
  /** The thread of the voice under the line: the gap (at least 24 points, or 4 %). */
  waveGapMin: 24,
  waveGapShare: 0.04,
  /** Its bars: how many, the step between two, their longest reach, their width. */
  waveBars: 36,
  waveStep: 7,
  waveReach: 40,
  waveWidth: 3,
  /** The words: at least 40 points under the thread, or 246 points above the bottom. */
  copyBelowWave: 40,
  copyFromBottom: 246,
  margin: spacing.lg,
  copyGap: 10,
  /** The caption over the garden (`.cap`): from the garden's top, from the start edge. */
  captionTop: 4,
  captionStart: 22,
  captionHeight: 30,
  captionPadding: 12,
  captionDot: 6,
  captionGap: 7,
  /** The soft light behind the garden (`.sun`). */
  glowWidth: 560,
  glowHeight: 420,
  duskGlowSize: 520,
  /** The app's name, the page dots on the end edge, and the hint to swipe. */
  brandTop: 16,
  dotsAboveCentre: 50,
  dotsEnd: 9,
  dot: 4,
  dotSmall: 3,
  dotSmaller: 2,
  dotCurrent: 14,
  dotGap: 6,
  dotsTouchWidth: 44,
  hintFromBottom: 74,
  hintGap: 4,
  /**
   * The horizontal page indicator under the pages (maquette-wow MOTION-SPEC.md §4): 6 pt dots,
   * the current page's 20 pt long, 5 pt apart, its row 22 pt high, 8 pt above the bottom inset;
   * the swipe hint above it, its arrow nudged 6 pt towards where the page goes.
   */
  indicatorDot: 6,
  indicatorDotCurrent: 20,
  indicatorGap: 5,
  indicatorHeight: 22,
  indicatorFromBottom: 8,
  hintAboveIndicator: 14,
  hintHeight: 32,
  hintNudge: 6,
  /** The app's name at the top: its line (title 2), for what must stay under it. */
  brandHeight: 30,
  /**
   * The voice page, stacked so that nothing covers anything (owner, 27 November 2026): the mushaf
   * page, 12 pt, the listening pill on its own line, 20 pt, the words, 16 pt, the indicator. The
   * page keeps 8 pt under the name; its text is 17 pt at least, its lines 1.6 to 2.15 em (Amiri
   * Quran, D53); on a short screen its head is compact. The word highlight is 1.45 em high
   * (MOTION-SPEC.md §4).
   */
  /** The garden a month from now shrinks to make room for a settings panel, to a third at most. */
  previewScaleMin: 0.33,
  pageBelowBrand: 8,
  pillGapAbove: 12,
  copyGapAboveWords: 20,
  copyAboveIndicator: 16,
  pageTextMin: 17,
  pageLineEmMin: 1.6,
  pageBottomPadOwn: 18,
  pageHeadTopCompact: 14,
  pageHeadHeightCompact: 34,
  pagePillEm: 1.45,
  /**
   * The recognition page (MOTION-SPEC.md §3): the rosette in its band under the name, the state
   * line under it, then the slot where the button waits and the card rises, then the words.
   */
  listenStateHeight: 32,
  listenGap: 14,
  slotAboveCopy: 20,
  tapButtonHeight: 52,
  tapButtonTop: 18,
  tapRingInset: 6,
  tapFinger: 34,
  tapPaddingStart: 20,
  tapPaddingEnd: 24,
  tapGap: 9,
  /** The card of the passage rises 40 pt into its slot (MOTION-SPEC.md §2). */
  storyCardTravel: 40,
  /** How far each drifting thing travels: the words, the hint's nudge, a rising garden element. */
  copyTravel: 56,
  /** The sentence under a title comes from further down, so it follows the title (motion spec §3). */
  copyTextTravel: 76,
  /** The first page arrives (motion spec §2): the garden rises 14 points from 97 %, the line 10, the title 16, the sentence 20. */
  introGardenRise: 14,
  introGardenScale: 0.97,
  introLineRise: 10,
  introTitleRise: 16,
  introTextRise: 20,
  riseTravel: 26,
  /** The garden above the settings: its top, its scale (share of the height, at most). */
  previewTop: 50,
  goalPreviewShare: 0.27,
  goalPreviewMax: 0.72,
  remindersPreviewShare: 0.205,
  remindersPreviewMax: 0.6,
  goalPanelGap: 14,
  remindersPanelGap: 10,
  /** The settings: choice buttons, their corners and gaps; the result and list cards. */
  choiceHeight: 54,
  choiceSmallHeight: 48,
  choiceRadius: 18,
  choiceGap: 10,
  choiceIconGap: 8,
  choicePadding: 12,
  cardPadding: 16,
  rollGap: 4,
  leadGap: 8,
  panelGap: 14,
  notificationGap: 11,
  notificationPadding: 11,
  cardRadius: 22,
  listRadius: 20,
  rowMinHeight: 50,
  notificationIcon: 38,
  notificationIconRadius: 9,
  notificationRadius: 22,
  rollHeight: 34,
  rollTravel: 14,
  finishHeight: 54,
  finishGap: 24,
  /** The mushaf page of the voice page (`.mushaf`). */
  pageTopMin: 52,
  pageTopShare: 0.088,
  pageInset: 18,
  pageRadius: 20,
  pageFrameInset: 10,
  pageFrameRadius: 12,
  pageFrameGap: 4,
  pageCorner: 18,
  pageHeadTop: 30,
  pageHeadHeight: 46,
  pageHeadWidthShare: 0.78,
  pageHeadTextSize: 21,
  /** Amiri Quran (D53): 22 points read like the prototype's 24; its widest line of Al-Fatiha. */
  pageTextMax: 22,
  /** The text size is the page's width less 72 points, over this many em. */
  pageTextEms: 12.5,
  /** The line of the validated reader mockup in Amiri Quran (maquette-wow, `.pg`). */
  pageLineEm: 2.15,
  pagePadding: 18,
  pageBottomPad: 44,
  pagePillHeight: 36,
  pagePillRadius: 10,
  pagePillPad: 6,
  /** The bar under the page (`.follow`): its height, side insets, how far it overlaps the page. */
  followHeight: 60,
  followInset: 34,
  followOverlap: 30,
  followTextStart: 106,
  followTextEnd: 20,
  followWaveStart: 22,
  followWaveStep: 2.2,
  followWaveReach: 26,
  followWaveWidth: 1.7,
  /** The thread wrapped round the listening rosette (motion spec §7): its bars' width. */
  ringBarWidth: 2.2,
  /** The bar's two lines of state slide 6 points as they swap. */
  subtitleTravel: 6,
  /** The listening page: the rosette's radius (share of width, of height), its place, the card. */
  rosetteWidthShare: 0.27,
  rosetteHeightShare: 0.155,
  rosetteTopShare: 0.34,
  rosetteAboveCopy: 2.9,
  rosetteFoundScale: 0.6,
  /** The room the small rosette takes above the card: its radius and 8 %. */
  rosetteFoundRoom: 1.08,
  rosetteLabelBelow: 1.75,
  rosetteMinTop: 70,
  rosetteAboveCard: 26,
  listenLabelSize: 26,
  foundInset: 18,
  foundRadius: 26,
  foundPadding: 16,
  foundAboveCopy: 30,
  foundRise: 46,
  /** Amiri Quran (D53): 18 points on the reader's 2.15 em read like 19 on 2 of the old font. */
  foundVerseSize: 18,
  foundVerseLineEm: 2.15,
  foundButtonHeight: 46,
  /** The friends' page (`.friends`). */
  friendsInset: 20,
  friendsTopMin: 60,
  friendCardRadius: 22,
  friendGardenHeight: 112,
  friendGardenRadius: 16,
  friendGardenScale: 1.5,
  friendMiddleLift: 14,
  friendsGap: 10,
  khatmaBarHeight: 6,
  heartSize: 30,
  heartArc: 70,
  /** The heart leaves the reciting friend's garden 50 points down its card, lands on the thirsty one's corner. */
  heartStartDrop: 50,
  heartEndInset: 18,
  heartEndDrop: 16,
  /** The friends sit a little above the middle between the preview's top and the words. */
  friendsLift: 10,
  /** The drought: a falling leaf, and a droplet of the voice rising into the garden. */
  /** The cracks and the two rings of the returning water, in picture pixels. */
  crackWidth: 2.8,
  ringWidth: 7,
  ringSoftWidth: 4,
  leafSize: 3.6,
  leafSizeRange: 2.8,
  leafSway: 9,
  dropletSize: 1.1,
  dropletSizeRange: 1.6,
  /** Drawn at these sizes and scaled (transform only), and where a droplet leaves the thread. */
  dropletBox: 6,
  leafBox: 12,
  dropletRise: 10,
} as const;

/**
 * The small measures of the first launch's demonstrations (the prototype's CSS, at 1 point per
 * pixel): the friends' cards, the card of the passage found, the night mushaf page and its bar,
 * and their shadows. Sizes of `voiceStoryLayout`'s pieces, kept apart because they are many.
 */
export const voiceStoryDetails = {
  hairGap: 2,
  /** The voice inside the pill "J'écoute": 12 bars of 2 pt, 3.5 pt apart, a fifth high at rest. */
  pillVoiceWidth: 2,
  pillVoiceGap: 3.5,
  pillVoiceMin: 0.2,
  /** The ring that pulses round the button "Écouter" of the recognition story. */
  tapRingWidth: 1.5,
  friendCardPadding: 7,
  friendCardPaddingBottom: 12,
  friendNameGap: 5,
  friendNameTop: 9,
  friendStatusInset: 4,
  friendStatusMinHeight: 17,
  friendLiveGap: 6,
  friendGardenShift: 2,
  friendGardenOverflow: '-25%',
  khatmaTop: 6,
  khatmaPaddingVertical: 14,
  khatmaGap: 12,
  avatarOverlap: -8,
  youHeight: 28,
  youMinWidth: 32,
  youPadding: 6,
  equalizerBar: 2,
  equalizerHeight: 12,
  pagePillPaddingH: 9,
  pagePillPaddingV: 4,
  verseTop: 8,
  versePaddingH: 12,
  versePaddingV: 6,
  actionsGap: 10,
  actionsTop: 12,
  pageHeadBottom: 6,
  pageLinesTop: 4,
  pageMarkGap: 4,
  pageCornerOffset: 2,
  pageFrameInnerRadius: 9,
  pageRuleWidth: 1,
  pageRuleSoftWidth: 0.6,
  pageStarWidth: 0.9,
  pageStarHeart: 1.6,
  pageStarShare: 0.83,
  pageRereadEdge: 2,
  followTextTop: 11,
  followLineHeight: 20,
  /** The word to read again, in Amiri Quran: 16 points read like the old font's 17 (D53). */
  followWordSize: 16,
} as const;

/** The soft shadows of the first launch's floating pieces on the dusk (`.mushaf`, `.follow`, `.found`). */
export const voiceStoryShadows = {
  page: '0px 34px 70px rgba(0, 0, 0, 0.5)',
  follow: '0px 16px 34px rgba(0, 0, 0, 0.4)',
  found: '0px 30px 60px rgba(0, 0, 0, 0.45)',
} as const;

/** Semibold, for a short emphasised phrase inside a text style (the watered pill). */
export const emphasisWeight: FontWeightToken = '600';

/**
 * States of the default (non-iOS) controls. Material's conventions, outside the design skills:
 * a pressed layer of 10 %, disabled content at 38 %.
 */
export const stateOpacity = {
  pressed: 0.9,
  disabled: 0.38,
  /** A step under way, shown at half strength (accueil.png: the dot of the hizb being read). */
  inProgress: 0.45,
} as const;

/**
 * The image a person shares of a badge (docs/specs/ui-lot1.md is silent on it: owner's decision of
 * 26 November 2026). It is a picture, not a screen: drawn on a fixed 1080 × 1350 grid of design
 * units, always in the light appearance, whatever the device's, and never scaled by the person's
 * text size (typography.md › Supporting Dynamic Type is for text people read in the app). One
 * design unit is one pixel of the finished image: the card multiplies every number below by
 * `1 / PixelRatio.get()` points, so the capture comes out at exactly this size.
 * Portrait 4:5 is the tallest ratio Instagram and WhatsApp keep whole. Colours: `palette` and
 * `appColors` in their light values; fonts: `fontFamily`.
 */
export const shareCardShape = {
  width: 1080,
  height: 1350,
  /** The two gold rules of the frame (the mushaf's frame, mushaf.png), from the edge. */
  frameOuterInset: 40,
  frameOuterWidth: 3,
  frameInnerInset: 56,
  frameInnerWidth: 1.5,
  /**
   * The body (badge to invocation) is centred between these two paddings, so that a card with a
   * name and a card without one both sit evenly above the footer.
   */
  bodyPaddingTop: 96,
  bodyPaddingBottom: 216,
  /** The footer (icon and name of the app) rests this far from the bottom edge. */
  footerBottom: 84,
  /** The badge, with its glow around it. */
  badgeSize: 420,
  glowRadius: 440,
  gardenSize: 38,
  gardenLineHeight: 48,
  titleSize: 76,
  titleLineHeight: 92,
  nameSize: 44,
  nameLineHeight: 56,
  dateSize: 38,
  dateLineHeight: 48,
  figureSize: 72,
  figureLineHeight: 84,
  figureLabelSize: 36,
  figureLabelLineHeight: 46,
  figureDividerWidth: 2,
  figureDividerHeight: 96,
  duaSize: 84,
  duaLineHeight: 104,
  appIconSize: 84,
  appIconRadiusShare: 0.225,
  appNameSize: 48,
  appNameLineHeight: 60,
  /** Gaps between the blocks, from the top of the card. */
  gapBadgeToGarden: 24,
  gapGardenToTitle: 16,
  gapTitleToDate: 12,
  gapDateToFigures: 44,
  gapFiguresToDua: 40,
  footerGap: 24,
  /** Width of the row of figures. */
  figuresWidth: 800,
} as const;

// --- « La goutte d'encre », the launch of every opening (D76) -----------------------------------
// A block of its own, owned by src/features/launch: the values of the approved mockup
// (gen/lancement/index.html, `COLORS`, `MARK`, `RING`), read nowhere else.
export const launchInk = {
  /** The name on the water: 210 points wide (maquette 13.1), its top at 226/852 of the screen. */
  markWidth: 210,
  markTopShare: 226 / 852,
  /**
   * The ink of the name and of its dots, and the light at the nib, in the ripple's rings and where
   * the drop lands: the first drop's gold (8.9:1 on the water, D61) or the icon's white. The owner
   * chooses (`LAUNCH_SETTINGS.ink`).
   */
  ink: { gold: palette.goldInk.light, white: '#FFFFFF' },
  light: { gold: palette.dawnLight.light, white: '#FFFFFF' },
  /** The leaf of the kaf: the app's green (`actionTint` at night), whatever the ink. */
  leaf: palette.actionTint.dark,
  /** The light in the deep water (maquette 13.1, `.g-deep`): an ellipse around the name. */
  pool: { light: '#11505A', dark: '#0C3C45' },
  poolShape: { cx: 0.5, cy: 0.34, rxOfWidth: 0.552, ryOfHeight: 0.322, waterFrom: 0.46 },
  /** The falling dot of the jim is a drop of water (`lWater`): white light to the garden's water. */
  waterDrop: {
    centre: { cx: 0.4, cy: 0.34, r: 0.78 },
    stops: [
      { at: 0, color: '#FFFFFF' },
      { at: 0.22, color: '#D9F7FB' },
      { at: 0.6, color: '#8FE0EA' },
      { at: 1, color: '#3FA9BA' },
    ],
  },
  /** The light at the nib: radius 11 points, white at its heart. */
  nibRadius: 11,
  nibCore: '#FFFFFF',
  /** The ring that follows over the first screen. */
  trailRing: '#FFFFFF',
  /**
   * The rings' line, as a share of their radius: the bright rim of the opening, the swell of water
   * around it, the ring ahead on the water, the ring behind over the first screen.
   */
  ring: { rim: 0.006, crest: 0.07, lead: 0.008, trail: 0.006 },
  /** How much of the hour's sun colour the light of the rings takes (mockup: 0.6). */
  hourLightShare: 0.6,
  /** The light where the drop lands: from 14 to 58 points across its radius. */
  bloom: { from: 14, to: 58 },
} as const;
