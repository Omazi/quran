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
 * The colour roles of the design system (D74, the complete redesign validated on 29 November 2026:
 * /home/claude/gen/ui-complet, `design-system.jpg` and `prototype/css/tokens.css`). Three grounds,
 * one water: every screen is on the sky (the garden is there), on paper (one reads, one chooses) or
 * in the deep water (the app listens); every progress is water; one green acts; gold is ink and
 * reward, never a button. One role, one value (color.md › Best practices: use colour consistently),
 * a light and a dark value each (dark-mode.md › Dark Mode colors: the warm dusk the owner chose).
 * 58 roles (51 of D74, five of D88: the thread's glow and notches, the glass's lit rim, the word
 * said and the ink of the word awaited; two of D91: the listening bar's dark red), 60 since D106 (the
 * colour audit: `inkFaint` and `goldOnSky`, one warm black at night), where the palette had 165.
 * Text roles keep 4.5:1 on the grounds they are drawn on (accessibility.md › Vision), checked in
 * `palette.test.ts`.
 */
export const colorRoles = {
  // --- Grounds ---------------------------------------------------------------------------------
  /** The page under the cards (Papier). */
  canvas: { light: '#F4F0E6', dark: '#171512' },
  /** The reading surface: the mushaf page, a verse card. */
  paper: { light: '#FBF7EC', dark: '#1D1A16' },
  /**
   * A card, a group of rows: a warm white, never pure white (ui-award, `--card`, 30 November 2026),
   * so that a card sits on the paper instead of glaring on it.
   */
  card: { light: '#FFFDF8', dark: '#24211C' },
  /** A field, a track, a well inside a card: 1.10:1 on the page, so that a field is seen (D106). */
  inset: { light: '#EBE5D5', dark: '#2E2A24' },
  /** The deep water: the app listens (launch, first night, listening). Always dark. */
  deep: { light: '#0B3C44', dark: '#0B3C44' },
  deep2: { light: '#072C33', dark: '#072C33' },
  // --- Words -----------------------------------------------------------------------------------
  /** Titles and text: green-black. */
  ink: { light: '#1D2A23', dark: '#F1EADB' },
  /** Secondary text, the titles of a group: 6.7:1 on canvas, 7.3:1 on a card at night. */
  ink2: { light: '#4B5650', dark: '#B5AEA0' },
  /**
   * Notes, the footers of a group, the third level of words (D106): 4.8:1 on canvas, 5.4:1 on a
   * card; never on `inset`, where it falls under 4.5:1.
   */
  ink3: { light: '#626B65', dark: '#9A9386' },
  /** Chevrons, padlocks, glyphs switched off (the `ink3` of before D106): never a word. */
  inkFaint: { light: '#8C948F', dark: '#6F695F' },
  /** Words on the deep water. */
  onDeep: { light: '#F6FBF9', dark: '#F6FBF9' },
  /** Secondary words on the deep water: 8.6:1. */
  onDeep2: { light: '#BFD6D3', dark: '#BFD6D3' },
  // --- Action: one forest green, one filled button per screen ------------------------------
  action: { light: '#1F5C45', dark: '#2E7A5B' },
  onAction: { light: '#FFFFFF', dark: '#FFFFFF' },
  /** Green words and symbols. */
  actionInk: { light: '#1F5C45', dark: '#86D2AC' },
  /** The quiet button. */
  actionTonal: { light: '#E2ECE5', dark: '#1F382D' },
  /** The filled button while pressed. */
  actionPress: { light: '#17493A', dark: '#256349' },
  // --- Water: the progress of reading, and only that ---------------------------------------
  /** Water in words: 5.2:1 on canvas. */
  water: { light: '#17606F', dark: '#6CCAD8' },
  /** Water as a shape (the gauge's fill). */
  waterFill: { light: '#3FA7B5', dark: '#4FB8C6' },
  /** The lit lip of the water. */
  waterLight: { light: '#8BE3EE', dark: '#8BE3EE' },
  /** The empty channel. */
  waterTrack: { light: 'rgba(29, 107, 123, 0.16)', dark: 'rgba(108, 202, 216, 0.18)' },
  /**
   * The soft light the water gives around it (ui-award `--water-glow`): the thread, its bead, the
   * falling drop. Was a decor value (`.bead`, 0.7) until D88 folded it into this role.
   */
  waterGlow: { light: 'rgba(96, 214, 228, 0.55)', dark: 'rgba(96, 214, 228, 0.55)' },
  /** A notch of the thread, one per step (ui-award `.fil .n`): a decoration beside the words. */
  threadNotch: { light: 'rgba(24, 38, 31, 0.28)', dark: 'rgba(255, 255, 255, 0.4)' },
  // --- Gold: ink and reward, never a button -------------------------------------------------
  /** Gold words on paper: 5.3:1. */
  goldInk: { light: '#86590F', dark: '#D9A441' },
  /**
   * Gold words on a sky (the khatma's sunset, the dead garden's dawn; D106): 5.4:1 on the low
   * sunset, where `goldInk` reaches only 4.2:1. The value of `memorialDoneInk`.
   */
  goldOnSky: { light: '#6E4A12', dark: '#F6E2B8' },
  /** Ornament lines: a decoration that carries no information. */
  goldLine: { light: '#CE9A3C', dark: '#D9A441' },
  /** Gold ink on the night and on the deep water. */
  goldLight: { light: '#F3DCA2', dark: '#F3DCA2' },
  /** The three golds of the medallion, light to deep. */
  goldA: { light: '#F1D388', dark: '#F1D388' },
  goldB: { light: '#C7A05A', dark: '#C7A05A' },
  goldC: { light: '#9D7526', dark: '#9D7526' },
  // --- States ----------------------------------------------------------------------------------
  /** Drought, in words. */
  thirst: { light: '#7F4D18', dark: '#E8B27A' },
  thirstFill: { light: '#FBEBD3', dark: '#33261A' },
  /** Error, removal. */
  danger: { light: '#A8322A', dark: '#FF9C8F' },
  dangerFill: { light: 'rgba(168, 50, 42, 0.08)', dark: 'rgba(255, 156, 143, 0.10)' },
  /** Success. */
  ok: { light: '#1F6B4A', dark: '#63C794' },
  // --- Lines and veils -----------------------------------------------------------------------
  hairline: { light: 'rgba(29, 42, 35, 0.10)', dark: 'rgba(241, 234, 219, 0.11)' },
  hairlineStrong: { light: 'rgba(29, 42, 35, 0.18)', dark: 'rgba(241, 234, 219, 0.2)' },
  scrim: { light: 'rgba(22, 28, 24, 0.38)', dark: 'rgba(0, 0, 0, 0.56)' },
  // --- Glass: the navigation layer only (liquid-glass.md › Review checklist) ----------------
  /** Bars, the garden's bubble, the mini player. */
  glass: { light: 'rgba(255, 253, 248, 0.74)', dark: 'rgba(26, 28, 34, 0.66)' },
  glassStrong: { light: 'rgba(255, 253, 248, 0.88)', dark: 'rgba(26, 28, 34, 0.86)' },
  /** The faint edge all around the glass (ui-award `--glass-rim-low`). */
  glassEdge: { light: 'rgba(255, 255, 255, 0.28)', dark: 'rgba(255, 255, 255, 0.06)' },
  /** The lit rim along the top of the glass (ui-award `--glass-rim`): where the light falls. */
  glassRim: { light: 'rgba(255, 255, 255, 0.85)', dark: 'rgba(255, 255, 255, 0.22)' },
  /** Words on the glass. */
  glassInk: { light: '#1D2A23', dark: '#F1EADB' },
  glassInk2: { light: '#4A554F', dark: '#B9C0BB' },
  /** A well on the glass: a field, a round button. */
  glassWell: { light: 'rgba(29, 42, 35, 0.07)', dark: 'rgba(241, 234, 219, 0.09)' },
  // --- People ----------------------------------------------------------------------------------
  /**
   * The person's own colour, then those of friends: five tints taken from the garden and its skies
   * (D106), white initials at 5.4:1 or more on each. Leaf.
   */
  avatar1: { light: '#2F6F56', dark: '#2F6F56' },
  /** Water. */
  avatar2: { light: '#256F80', dark: '#256F80' },
  /** Clay. */
  avatar3: { light: '#9A5A1E', dark: '#9A5A1E' },
  /** Fig. */
  avatar4: { light: '#7A4A6B', dark: '#7A4A6B' },
  /** Dusk. */
  avatar5: { light: '#4B5A8A', dark: '#4B5A8A' },
  // --- Reading aids ----------------------------------------------------------------------------
  /**
   * A word said right turns green (ui-award `--said`, « tes mots verdissent »): 7.6:1 on paper.
   * The green of words, never a button's fill.
   */
  followSaid: { light: '#1F5C45', dark: '#86D2AC' },
  /** The word being listened for: a pool of light behind it (ui-award `--now-fill`). */
  followNow: { light: '#F1DFB4', dark: '#4A3D20' },
  /**
   * The light the word being recited lies in (D146, mockup `lecteur-v2`, planche 2 A): a warm,
   * round, borderless pool. It is laid by the text engine itself, as the word's own shadow, so it
   * has no edge and nothing cuts the signs of the Uthmani (`verse-words.tsx`). The alpha is part
   * of the role: the wake of the words said just before takes a share of it.
   */
  followNowLight: { light: 'rgba(230, 174, 56, 1)', dark: 'rgba(247, 214, 140, 0.78)' },
  /**
   * The word being listened for, its ink in that light (ui-award `--now-ink`; D146 mockup): the
   * ink does not change colour, it is only a shade denser than the page's.
   */
  followNowInk: { light: '#11201A', dark: '#FFF7E8' },
  /**
   * The word to say again, and behind it (ui-award `--miss`): red and always underlined, never
   * the colour alone.
   */
  followMiss: { light: '#A8322A', dark: '#FF9C8F' },
  followMissFill: { light: '#F8DEDC', dark: '#4A2522' },
  /** Words still to come. */
  followNext: { light: '#B4B1AA', dark: '#5F5B53' },
  /**
   * The listening bar while a word waits to be said again (ui-award `.listenbar.warn`): a dark
   * red, from its top to its bottom. White words on it (7.9:1); the word itself in `goldLight`.
   */
  followMissBar: { light: '#8E3229', dark: '#7E2B24' },
  followMissBarDeep: { light: '#6B211B', dark: '#5C1C17' },
  /**
   * The water thread in the margin of the mushaf page, and its track (D146, mockup `lecteur-v2`,
   * planche 1): the same water at 46 %, without its glow, on a track tinted with the page's ink.
   * It still tells the page's time; it no longer calls out beside the Quran. Only the reader's
   * page is quiet this way: everywhere else the thread keeps its full colour (`waterFill`).
   */
  threadOnPage: { light: 'rgba(63, 167, 181, 0.46)', dark: 'rgba(79, 184, 198, 0.42)' },
  threadTrackOnPage: { light: 'rgba(29, 42, 35, 0.06)', dark: 'rgba(241, 234, 219, 0.07)' },
  /** The phonetic line, and its sounds to take care of. */
  phon: { light: '#45504A', dark: '#C9C2B2' },
  phonHard: { light: '#7C5109', dark: '#DCAE55' },
} as const satisfies Record<string, ColorPair>;

export type ColorRoleName = keyof typeof colorRoles;

/**
 * The roles that change over the night sky and over the deep water (design-system.jpg, the
 * columns "Sur le ciel de nuit" and "Sur l'eau profonde"). A role not listed keeps its value.
 */
export const onNightSkyColors = {
  ink: '#FFFFFF',
  ink2: '#EDF0F6',
  glass: 'rgba(22, 24, 38, 0.6)',
  glassInk: '#F4F1E6',
  action: '#2E7A5B',
  actionInk: '#8FD9B4',
  water: '#7FD6E2',
  actionTonal: 'rgba(255, 255, 255, 0.14)',
} as const satisfies Partial<Record<ColorRoleName, string>>;

export const onDeepColors = {
  ink: '#F6FBF9',
  ink2: '#BFD6D3',
  glass: 'rgba(255, 255, 255, 0.1)',
  glassInk: '#F6FBF9',
  actionInk: '#9BE3C0',
  canvas: '#0B3C44',
  goldInk: '#F3DCA2',
} as const satisfies Partial<Record<ColorRoleName, string>>;

/**
 * Values that belong to one scene or one brand, not to a role: the sun and the sky of a screen,
 * the first launch's night page, the medallions, the listening bar, Google's and Apple's sign-in
 * buttons. The redesign leaves them outside the roles too (rapport, section 4: « une soixantaine
 * de valeurs de décor »); each is to be folded into a role, or kept as a picture's value, when its
 * screen is rebuilt. This list only shrinks (`token-guard.test.ts`).
 */
export const decorColors = {
  /** The top of the sky over a page, which fades into `canvas` (accueil.png, visite.png, y = 0). */
  skyTop: { light: '#FBE3C6', dark: '#2A2219' },
  /** Colour of the soft shadows drawn with React Native's shadow props (the page, round buttons). */
  shadow: { light: '#50391A', dark: '#000000' },
  /**
   * The home's water button (v3 `.water-cta`), half water: until the day's gauge and the button
   * part (redesign, chapter 4).
   */
  actionWater: { light: '#1F7A86', dark: '#1F7A86' },
  actionWaterTop: { light: '#2A818C', dark: '#2A818C' },
  actionWaterDeep: { light: '#1B6D79', dark: '#1B6D79' },
  /** The rim of a garden's card in "Mes jardins" (v3: white at 22 %, 60 % for the one in progress). */
  skyCardRim: { light: 'rgba(255, 255, 255, 0.22)', dark: 'rgba(255, 255, 255, 0.22)' },
  skyCardRimCurrent: { light: 'rgba(255, 255, 255, 0.6)', dark: 'rgba(255, 255, 255, 0.6)' },
  /** The light on the lip of that water (the mockup's white at 32 %). */
  actionWaterLip: { light: 'rgba(255, 255, 255, 0.32)', dark: 'rgba(255, 255, 255, 0.32)' },
  /** The black capsule of "Continuer avec Apple" (bienvenue.png), white at night, and its label. */
  contrastButton: { light: '#000000', dark: '#FFFFFF' },
  onContrastButton: { light: '#FFFFFF', dark: '#000000' },
  thirstIcon: { light: '#C98A3A', dark: '#E6A957' },

  // --- The mushaf page's frame (mushaf.png) ---------------------------------------------------
  /** The double frame of the page: its outer rule, its inner rule, the band between them. */
  frameOuter: { light: '#E5CEA0', dark: '#7A6234' },
  frameInner: { light: '#EBDAB5', dark: '#5C4C2E' },
  frameBand: { light: '#F2EAD6', dark: '#2A251C' },
  /** The listening bar at the bottom: a green from its start to its end, and what it carries. */
  followBarStart: { light: '#19715D', dark: '#155E4E' },
  followBarEnd: { light: '#0B4A3D', dark: '#08362D' },
  onFollowBarSecondary: { light: '#E4EFEB', dark: '#D6E6E1' },
  /**
   * The recognition story of the first launch (maquette-wow MOTION-SPEC.md §3): the button's
   * pulsing ring (the rosette's heart colour) and the demonstration's finger, a soft white touch.
   */
  tapRing: { light: '#8FE0EAB3', dark: '#8FE0EAB3' },
  tapFinger: { light: '#FFFFFFD9', dark: '#FFFFFFD9' },
  followBarControl: { light: '#FFFFFF2E', dark: '#FFFFFF29' },
  /** The chosen segment on that track: white by day, a lighter glass at night (`.seg-thumb`). */
  glassThumb: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.14)' },
  /**
   * The leader of the home callout and the ring of its dot (home design B, approved on 29 November
   * 2026: a white thread from the plant to the glass). A decoration beside the words, never a word.
   */
  calloutLeader: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.86)' },

  // --- « La page reliée » (D148, mockup `lecteur-v3/mushaf`, `proto/pageA.py`) ---------------
  /**
   * The surround the sheets of the reader lie on, from its top to its foot: a warm stone by day,
   * almost black at night, so that the ivory sheet reads as an object laid on a table.
   */
  readerSurround: { light: '#D8CDB6', dark: '#0B0907' },
  readerSurroundDeep: { light: '#C6B99E', dark: '#070605' },
  /** The leather binding at the foot of the reader, from its top to its foot: dark in both. */
  readerLeather: { light: '#2B2118', dark: '#120E0A' },
  readerLeatherDeep: { light: '#1E1710', dark: '#0A0806' },

  // --- The launch (the app icon's layers; app.json's expo-splash-screen colours) --------------
  /** The deep water behind the mark, a step deeper at night: `app.json` has the same two values. */
  launchWater: { light: '#0B3C44', dark: '#072C33' },
  launchDrops: { light: '#8FE0EA', dark: '#8FE0EA' },
  launchLeaf: { light: '#8FDB6B', dark: '#8FDB6B' },
  /** The light at the nib while the ink is fresh, and the ring of light the first drop sends. */
  dawnLight: { light: '#FFF0C8', dark: '#FFF0C8' },
  /** The plan of the garden traced on the bare earth (`#plan`), and the tint of the mirage. */
  planGold: { light: '#F6DC9C', dark: '#F6DC9C' },
  /**
   * The sentence of a page set on a sky of the day (`storySkies`): `muted` reaches 2:1 only on the
   * rose of the dawn. A deeper ink by day (the maquette's `--ink-soft`, a step darker: 5.1:1 at
   * least), the high-contrast secondary at night (5.4:1 at least). Checked sky by sky.
   */
  skyBody: { light: '#2A362F', dark: '#CDD3CF' },

  // --- The glass over the home garden (maquette-wow, `.glass`, validated 27 November 2026) ---
  /**
   * The tint of the glass drawn by the app where the system's Liquid Glass is not available: warm
   * white by day, blue-black at night. Its opacity is not fixed: it is raised hour by hour until
   * every word on it reaches its contrast over the sky (`glassVeilMinimum`, src/features/home).
   */
  glassVeil: { light: '#FFFDF8', dark: '#181920' },
  /** The glass with Reduce Transparency on: opaque (liquid-glass.md › Review checklist, 5). */
  glassOpaque: { light: '#F7F4EE', dark: '#1E2027' },
  glassHighlight: { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(255, 255, 255, 0.16)' },
  /** The quiet button on the glass ("Reconnaître", `.btn.glassy`): more glass. */
  glassTonal: { light: 'rgba(255, 255, 255, 0.55)', dark: 'rgba(255, 255, 255, 0.12)' },
  /**
   * The page dots of the first launch (`.pc`): the other pages' dots (ink at 22 %) and the
   * translucent capsule under them where the system's glass is not available. The current dot is
   * `ink`.
   */
  pageDot: { light: 'rgba(29, 42, 35, 0.22)', dark: 'rgba(255, 255, 255, 0.35)' },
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
  voiceGrey: { light: '#A8A094', dark: '#6E675D' },
  /**
   * The mushaf page of the voice page, paper laid on the deep water in both appearances (ui-award
   * `intro-6` `.pcard`, D98: « la page de papier posée sur l'eau profonde, les mots dits en vert :
   * exactement ce que fait le lecteur »): its two creams, its gold rules and marks (gold ink on
   * paper, 5.3:1), the ink of the words to come, the green of a word said (`followSaid`, 7.6:1), the
   * red of the word to read again (`followMiss`), and the three pills under a word: the light of
   * the word said, the word to read again, the word read again.
   */
  storyPageTop: { light: '#FFFDF6', dark: '#FFFDF6' },
  storyPageBottom: { light: '#F5ECD8', dark: '#F5ECD8' },
  storyPageRule: { light: 'rgba(201, 154, 69, 0.5)', dark: 'rgba(201, 154, 69, 0.5)' },
  storyPageRuleSoft: { light: 'rgba(201, 154, 69, 0.28)', dark: 'rgba(201, 154, 69, 0.28)' },
  storyPageGold: { light: '#86590F', dark: '#86590F' },
  storyPageInk: { light: '#18261F', dark: '#18261F' },
  storyPageSaid: { light: '#1F5C45', dark: '#1F5C45' },
  storyPageReread: { light: '#A8322A', dark: '#A8322A' },
  storyPillRead: { light: 'rgba(241, 223, 180, 0.95)', dark: 'rgba(241, 223, 180, 0.95)' },
  storyPillReread: { light: 'rgba(168, 50, 42, 0.12)', dark: 'rgba(168, 50, 42, 0.12)' },
  storyPillRereadEdge: { light: 'rgba(168, 50, 42, 0.85)', dark: 'rgba(168, 50, 42, 0.85)' },
  storyPillFixed: { light: 'rgba(31, 92, 69, 0.14)', dark: 'rgba(31, 92, 69, 0.14)' },
  /** The verse inside the card of the passage found (`.found .q`), light on the dusk sky. */
  foundVerseBack: { light: '#F3EAD5', dark: '#F3EAD5' },
  /** The encouragement that travels to a thirsty friend (`.heart`) and its word (`.enc`). */
  heart: { light: '#E0577D', dark: '#E0577D' },
  encouraged: { light: '#C2456A', dark: '#F08AA8' },
  /** The drought drawn on the garden: the cracks of the earth, the rings of the water's return. */
  crack: { light: 'rgba(88, 58, 32, 0.5)', dark: 'rgba(88, 58, 32, 0.5)' },
  revivalRing: { light: '#DFFBFF', dark: '#DFFBFF' },
  revivalRingSoft: { light: '#8FE0EA', dark: '#8FE0EA' },
  meterFair: { light: '#B7791F', dark: '#E8B65C' },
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
  memorialFreeEdge: { light: 'rgba(29, 42, 35, 0.3)', dark: 'rgba(241, 234, 219, 0.32)' },
  memorialMine: { light: 'rgba(31, 92, 69, 0.12)', dark: 'rgba(127, 204, 166, 0.14)' },
  /**
   * Secondary words over the sky of a garden (the date, the earth's line) and over the memorial
   * card: warmer and deeper than `ink2`, which misses 4.5:1 on the dead garden's sky and on the
   * memorial card's gradient (`mockup-pieces.test.tsx`). To fold into a role with the veil under
   * the titles, set hour by hour (redesign, section 4).
   */
  dateLabel: { light: '#5C5245', dark: '#B4A893' },
  earthSecondary: { light: '#615B51', dark: '#B3AA9C' },
  memorialSoftInk: { light: '#4E4A4F', dark: '#D6D0C6' },
} as const satisfies Record<string, ColorPair>;

export type DecorColorName = keyof typeof decorColors;

/**
 * The names the palette had before D74, each pointing at the role that replaces it. They keep the
 * screens compiling while they move to the role names; a migrated name leaves this list
 * (`token-guard.test.ts` holds its length to a ceiling that only goes down).
 */
export const deprecatedColorAliases = {
  /** @deprecated D74: use `canvas`. */
  pageGround: 'canvas',
  /** @deprecated D74: use `card`. */
  surface: 'card',
  /** @deprecated D74: use `paper`. */
  surfaceInset: 'paper',
  /** @deprecated D74: use `hairline`. */
  surfaceInsetBorder: 'hairline',
  /** @deprecated D74: use `card`. */
  understandSheet: 'card',
  /** @deprecated D74: use `paper`. */
  understandChoice: 'paper',
  /** @deprecated D74: use `hairline`. */
  understandChoiceEdge: 'hairline',
  /** @deprecated D74: use `hairline`. */
  understandHairline: 'hairline',
  /** @deprecated D74: use `inset`. */
  field: 'inset',
  /** @deprecated D74: use `inset`. */
  track: 'inset',
  /** @deprecated D74: use `hairline`. */
  divider: 'hairline',
  /** @deprecated D74: use `hairlineStrong`. */
  outline: 'hairlineStrong',
  /** @deprecated D74: use `card`. */
  pillSurface: 'card',
  /** @deprecated D74: use `paper`. */
  bar: 'paper',
  /** @deprecated D74: use `hairline`. */
  barEdge: 'hairline',
  /** @deprecated D74: use `ink`. */
  heading: 'ink',
  /** @deprecated D74: use `ink2`. */
  muted: 'ink2',
  /** @deprecated D74: use `danger`. */
  destructiveText: 'danger',
  /** @deprecated D74: use `actionPress`. */
  actionDry: 'actionPress',
  /** @deprecated D74: use `actionInk`. */
  actionTint: 'actionInk',
  /** @deprecated D74: use `hairlineStrong`. */
  dotEmpty: 'hairlineStrong',
  /** @deprecated D74: use `thirstFill`. */
  thirstSurface: 'thirstFill',
  /** @deprecated D74: use `thirst`. */
  thirstSecondary: 'thirst',
  /** @deprecated D74: use `thirst`. */
  drought: 'thirst',
  /** @deprecated D74: use `ink`. */
  earth: 'ink',
  /** @deprecated D74: use `goldB`. */
  gold: 'goldB',
  /** @deprecated D74: use `goldC`. */
  goldDeep: 'goldC',
  /** @deprecated D74: use `goldLine`. */
  followFrame: 'goldLine',
  /** @deprecated D74: use `followMiss`. */
  followRereadInk: 'followMiss',
  /** @deprecated D74: use `followMissFill`. */
  followRereadBack: 'followMissFill',
  /** @deprecated D74: use `followNext`. */
  followUpcomingInk: 'followNext',
  /** @deprecated D74: use `followNow`. */
  followCurrentBack: 'followNow',
  /** @deprecated D74: use `phon`. */
  phoneticInk: 'phon',
  /** @deprecated D74: use `phonHard`. */
  phoneticHard: 'phonHard',
  /** @deprecated D74: use `onAction`. */
  onFollowBar: 'onAction',
  /** @deprecated D74: use `glassWell`. */
  glassTrack: 'glassWell',
  /** @deprecated D74: use `glassWell`. */
  threadTrack: 'glassWell',
  /** @deprecated D74: use `waterLight`. */
  waterHighlight: 'waterLight',
  /** @deprecated D74: use `onDeep`. */
  launchWord: 'onDeep',
  /** @deprecated D74: use `hairline`. */
  glassDivider: 'hairline',
  /** @deprecated D74: use `ink`. */
  pageDotCurrent: 'ink',
  /** @deprecated D74: use `water`. */
  voiceWater: 'water',
  /** @deprecated D74: use `goldLine`. */
  voiceGold: 'goldLine',
  /** @deprecated D74: use `goldLine`. */
  versePill: 'goldLine',
  /** @deprecated D74: use `danger`. */
  accountError: 'danger',
  /** @deprecated D74: use `dangerFill`. */
  accountErrorFill: 'dangerFill',
  /** @deprecated D74: use `glassWell`. */
  glassField: 'glassWell',
  /** @deprecated D74: use `hairline`. */
  glassFieldEdge: 'hairline',
  /** @deprecated D74: use `hairline`. */
  meterOff: 'hairline',
  /** @deprecated D74: use `ok`. */
  meterStrong: 'ok',
  /** @deprecated D74: use `goldInk`. */
  memorialCheck: 'goldInk',
  // The app colours of the first charter (`appColors`).
  /** @deprecated D74: use `water` (water is progress; the one action colour is `action`). */
  accent: 'water',
  /** @deprecated D74: use `ok`. */
  growth: 'ok',
  /** @deprecated D74: use `ink2`. */
  inkSecondary: 'ink2',
  /** @deprecated D74: use `goldInk`. */
  ornament: 'goldInk',
  /** @deprecated D74: use `goldLine`. */
  ornamentLine: 'goldLine',
} as const satisfies Record<string, ColorRoleName>;

export type DeprecatedColorAlias = keyof typeof deprecatedColorAliases;

type ResolvedAliases<Aliases extends Record<string, ColorRoleName>> = {
  readonly [Name in keyof Aliases]: (typeof colorRoles)[Aliases[Name]];
};

function resolveAliases<Aliases extends Record<string, ColorRoleName>>(
  aliases: Aliases,
): ResolvedAliases<Aliases> {
  const entries = Object.entries(aliases).map(([name, role]) => [name, colorRoles[role]]);
  return Object.fromEntries(entries) as ResolvedAliases<Aliases>;
}

const resolvedAliases = resolveAliases(deprecatedColorAliases);

/**
 * Every colour a feature can name, through `useColors()`: the roles, the decor values, and the
 * deprecated names of before D74 (same value as their role).
 */
export const palette = {
  ...colorRoles,
  ...decorColors,
  ...resolvedAliases,
} as const;

/**
 * The colours of the first charter, by their old names. Kept for the code that still reads them;
 * `onAccent` and `accentStrong` are values of their own (the label on the water's chip, the star of
 * the listening rosette, D29).
 */
export const appColors = {
  accent: resolvedAliases.accent,
  onAccent: { light: '#FFFFFF', dark: '#000000' },
  growth: resolvedAliases.growth,
  paper: colorRoles.paper,
  ink: colorRoles.ink,
  inkSecondary: resolvedAliases.inkSecondary,
  ornament: resolvedAliases.ornament,
  ornamentLine: resolvedAliases.ornamentLine,
  /**
   * Water at its high-contrast value in both appearances, whatever the contrast setting: the
   * star at the heart of the listening rosette (D29).
   */
  accentStrong: { light: '#0A4F59', dark: '#8FE0EA' },
} as const satisfies Record<string, ColorPair>;

/**
 * The colours of the leaves that fall from the drying garden on the first launch (the prototype's
 * `LEAF`): autumn ochres and browns, the same in both appearances. Decoration only.
 */
export const droughtLeafColors = ['#C9A13B', '#B5652E', '#9E7A3A', '#D68634', '#8F843E'] as const;

/**
 * High-contrast values of the roles that carry words and actions (color.md › Best practices: a
 * value for Increase Contrast for each custom colour that carries meaning).
 */
export const highContrastRoles = {
  ink2: { light: '#454D48', dark: '#D3CCBD' },
  /** Notes step up to the secondary level, and glyphs to the notes' (D106). */
  ink3: { light: '#4B5650', dark: '#B5AEA0' },
  inkFaint: { light: '#626B65', dark: '#9A9386' },
  action: { light: '#16443A', dark: '#1F5A43' },
  actionInk: { light: '#16443A', dark: '#A6E0C2' },
  water: { light: '#18525F', dark: '#9BE0EA' },
  thirst: { light: '#663E14', dark: '#F5CB9E' },
  ok: { light: '#164F36', dark: '#8FE0B4' },
  goldInk: { light: '#6A470F', dark: '#EBC272' },
  /** A line asked to stand out takes the gold of words. */
  goldLine: { light: '#6A470F', dark: '#EBC272' },
  /** The words said, as the green of words. */
  followSaid: { light: '#16443A', dark: '#A6E0C2' },
  followMiss: { light: '#8A241D', dark: '#FFC2BA' },
} as const satisfies Partial<Record<ColorRoleName, ColorPair>>;

/** The role a palette name stands for: itself, or the role its deprecated alias points at. */
export function roleOf(name: string): string {
  return (deprecatedColorAliases as Readonly<Record<string, string>>)[name] ?? name;
}

/** A colour written as `rgb(…)` or `rgba(…)`, with or without its alpha. */
const RGB_COLOR = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/i;
/** A colour written as `#RRGGBB` or `#RRGGBBAA`. */
const HEX_COLOR = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

/**
 * The same colour with its alpha taken down to `share` of itself. The wake of a recitation keeps
 * a share of the light of the word being said (D146), and the one light is one role: the share is
 * applied here instead of a second and a third colour being written down. A colour this cannot
 * read comes back untouched, so a role can never turn into a broken value.
 */
export function fadedColor(color: string, share: number): string {
  const clamped = Math.min(1, Math.max(0, share));
  const rgb = RGB_COLOR.exec(color);
  if (rgb !== null) {
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]);
    return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${Number((alpha * clamped).toFixed(4))})`;
  }
  const hex = HEX_COLOR.exec(color);
  if (hex === null) return color;
  const alpha = hex[2] === undefined ? 1 : parseInt(hex[2], 16) / 255;
  const faded = Math.round(alpha * clamped * 255);
  return `#${hex[1]}${faded.toString(16).padStart(2, '0')}`;
}

/** The high-contrast value of any palette or app colour name, through its role. */
export function highContrastOf(name: string): ColorPair | undefined {
  return (highContrastRoles as Readonly<Record<string, ColorPair>>)[roleOf(name)];
}

type HighContrastAliases = {
  readonly [
    Name in keyof typeof deprecatedColorAliases as (typeof deprecatedColorAliases)[Name] extends keyof typeof highContrastRoles
      ? Name
      : never
  ]: ColorPair;
};

/** High-contrast values by palette name: the roles', and their deprecated aliases'. */
export const highContrastPalette = {
  ...highContrastRoles,
  ...(Object.fromEntries(
    Object.keys(deprecatedColorAliases)
      .map((name) => [name, highContrastOf(name)] as const)
      .filter((entry): entry is readonly [string, ColorPair] => entry[1] !== undefined),
  ) as HighContrastAliases),
};

/** The avatar colours of friends, in the order they are given. */
export const avatarRoles = [
  'avatar2',
  'avatar3',
  'avatar4',
  'avatar1',
  'avatar5',
] as const satisfies readonly ColorRoleName[];

/** How many colours a friend's avatar can take (`Avatar`). */
export const avatarColorCount = avatarRoles.length;

/** One stop of a gradient: where it sits, from 0 (top) to 1 (bottom), and its colour. */
export type GradientStop = readonly [offset: number, color: string];

/**
 * The gradients behind the garden, sampled down the left edge of each mockup. The light end of
 * each runs into the canvas under it. Dark values are a dusk of the same hues.
 */
export const backdropGradients = {
  /**
   * A khatma completed (ui-award `khatma`, `K.SKIES.gold`, D91): the golden hour, from a violet
   * height to the warm cream where the words lie. A moment of light, the same at night: its words
   * stay dark ink on the cream (the screen keeps the light appearance, SKILLS.md deviation).
   */
  khatmaGold: {
    light: [
      [0, '#33296A'],
      [0.17, '#7A4F88'],
      [0.34, '#D98C74'],
      [0.5, '#F6BE83'],
      [0.76, '#FFE2AE'],
      [1, '#FFEFD0'],
    ],
    dark: [
      [0, '#33296A'],
      [0.17, '#7A4F88'],
      [0.34, '#D98C74'],
      [0.5, '#F6BE83'],
      [0.76, '#FFE2AE'],
      [1, '#FFEFD0'],
    ],
  },
  /**
   * A friend's card in the Proches tab (ui-award `friends`, D94, `.fcard .bg`): the sky of their
   * garden, blue while it is watered, a grey of dust from three days without water. Drawn across
   * the card from its leading top to the garden. At night, the sky of the evening (audit A to Z,
   * board `07-proches`, D109: `.fc.ok .skyc` and `.fc.dry .skyc` in the dark), its words light:
   * no card of full day left on the warm black (audit 41; dark-mode.md › Dark Mode colors).
   */
  friendWatered: {
    light: [
      [0, '#6FAEE0'],
      [0.55, '#B9DBF0'],
      [1, '#F1EBDB'],
    ],
    dark: [
      [0, '#1D2748'],
      [0.55, '#2F3A62'],
      [1, '#4E4C6C'],
    ],
  },
  friendThirsty: {
    light: [
      [0, '#98A9B5'],
      [0.55, '#C9CBC6'],
      [1, '#E6DCC8'],
    ],
    dark: [
      [0, '#2A2D36'],
      [0.55, '#3B3B40'],
      [1, '#4D463E'],
    ],
  },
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
   * The reader's page: since D148 (« la page reliée », `proto/pageA.py`, `.feuille`) the sheet of
   * ivory by day and of warm brown vellum at night, from its head to its foot. Its ends are
   * `paper`'s two values' neighbours, so the text keeps its contrast.
   */
  readerPage: {
    light: [
      [0, '#FCF8EE'],
      [1, '#F6F0E0'],
    ],
    dark: [
      [0, '#211C16'],
      [1, '#1A1611'],
    ],
  },
  /**
   * The light the reader's page holds (D146, mockup `lecteur-v2`, planche 1): a wide warm halo
   * over the reading line, so the paper stops being flat and the word recited can lie *in* a
   * light instead of being painted over. Drawn as a radial gradient whose shape is
   * `readerShapes.pageGlow`; the stops below are its centre, its middle and its edge.
   */
  readerPageGlow: {
    light: [
      [0, 'rgba(255, 250, 235, 1)'],
      [0.46, 'rgba(255, 248, 230, 0.55)'],
      [0.8, 'rgba(250, 243, 227, 0)'],
    ],
    dark: [
      [0, 'rgba(104, 86, 56, 0.4)'],
      [0.46, 'rgba(84, 69, 45, 0.19)'],
      [0.82, 'rgba(0, 0, 0, 0)'],
    ],
  },
  /** The same page, a hair darker towards its edges (`readerShapes.pageEdgeShade`). */
  readerPageEdge: {
    light: [
      [0.52, 'rgba(120, 96, 52, 0)'],
      [1, 'rgba(120, 96, 52, 0.055)'],
    ],
    dark: [
      [0.5, 'rgba(0, 0, 0, 0)'],
      [1, 'rgba(0, 0, 0, 0.3)'],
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
   * The tail of the deep water's curtain of the first launch (motion spec §4; D98): under the
   * deep water, half a screen that fades it into the sky it uncovers, the same in both appearances.
   */
  duskTail: {
    light: [
      [0, 'rgba(7, 44, 51, 1)'],
      [0.3, 'rgba(7, 44, 51, 0.82)'],
      [0.68, 'rgba(7, 44, 51, 0.35)'],
      [1, 'rgba(7, 44, 51, 0)'],
    ],
    dark: [
      [0, 'rgba(7, 44, 51, 1)'],
      [0.3, 'rgba(7, 44, 51, 0.82)'],
      [0.68, 'rgba(7, 44, 51, 0.35)'],
      [1, 'rgba(7, 44, 51, 0)'],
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
  /**
   * The still twilight of the shared khatma (ui-award `memorial`, `K.SKIES.dusk`, D94): a deep
   * violet that lets the ring of thirty and its gold read, with light words, at every hour.
   */
  twilight: { top: '#141A40', mid: '#463D72', low: '#66507E' },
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
 * its hue, so that the pages still differ. The widgets draw these (thirst, ash); the presentation
 * lays one night over the four skies of the day instead (`introNightSkies`, D110).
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

/**
 * The night of the presentation in the dark appearance (D110; audit A to Z, defect 5 and mockup
 * `intro-04` dark: #14182F, #262640, #3E3240): its four skies of the day had four grounds — blue
 * green, brown, flat grey — that said four things. One night from the same top, its foot a little
 * warmer as the garden dries (the morning cool, the ash the mockup's dusk), so that the crossfade
 * still breathes. The two dawns keep their own low light, already a night's.
 */
export const introNightSkies = {
  morning: { top: '#14182F', mid: '#232741', low: '#30334A', bottom: '#353650' },
  afternoon: { top: '#14182F', mid: '#252640', low: '#363046', bottom: '#3B3249' },
  thirst: { top: '#14182F', mid: '#262640', low: '#37303F', bottom: '#3D3242' },
  ash: { top: '#14182F', mid: '#262640', low: '#39313E', bottom: '#3E3240' },
} as const satisfies Partial<Record<StorySkyName, StorySky>>;

/**
 * The sky of the first launch's page « Lis avec tes proches » (D81; présentation v2, page 8; ui-
 * complet 2.9: « trois jardins sous un ciel », the friends' gardens on a sky instead of white
 * cards): by day the home sky's golden hour (`skyKeyframes` at 17:36), at night (the dark
 * appearance) the home sky's night. Its bottom repeats its low colour.
 */
export const togetherSky = {
  light: { top: '#6B82B8', mid: '#E6B790', low: '#FFDAA2', bottom: '#FFDAA2' },
  dark: { top: '#0A0F24', mid: '#151B3B', low: '#2A2B4C', bottom: '#2A2B4C' },
} as const satisfies Record<'light' | 'dark', StorySky>;

/** Where the stops of a sky's gradient are, top to bottom (`SkyGradient`). */
export const STORY_SKY_STOPS = [0, 0.46, 0.82, 1] as const;

/**
 * The account's dawn (ui-award `account`, D98: « le ciel d'aube de la page 1, la terre et son
 * plan »): the bare earth a little wider than the screen (the mockup's island runs just past both
 * edges), its top this far under the safe area, the app's name above it.
 */
export const accountDawnShapes = {
  earthWidthShare: 1.15,
  earthBelowTop: 100,
  brandTop: 4,
} as const;

/** The one light of a sky of the presentation: where its sun stands, its tint, its halo's reach. */
export interface StorySun {
  /** The centre, as shares of the screen (mirrored in right to left: it keeps off the title). */
  readonly x: number;
  readonly y: number;
  /** The warm white of its halo and of its disc's rim. */
  readonly tint: string;
  /** How far its halo reaches: a share of `storySunShape.haloReach` (the mockup's `--k`). */
  readonly halo: number;
}

/**
 * The sun of each sky of the presentation (ui-award `K.SKIES`, D98: « une seule lumière »): the one
 * light of a page, where the mockup puts it. Dawn low at the start, morning high at the end, the
 * dry sky's pale sun with a short halo, the golden hour low at the end with the widest halo. The
 * golden afternoon and the dawn that comes back are between the mockup's own (judgment: it shows
 * neither). By night (the dark appearance) the same suns, their halos only (`storySunShape`).
 */
export const storySuns = {
  dawn: { x: 0.1, y: 0.665, tint: '#FFE3C4', halo: 1.05 },
  morning: { x: 0.8, y: 0.225, tint: '#FFF8E6', halo: 1.1 },
  afternoon: { x: 0.82, y: 0.3, tint: '#FFEFCF', halo: 1.35 },
  thirst: { x: 0.8, y: 0.27, tint: '#FFF6E4', halo: 0.55 },
  ash: { x: 0.8, y: 0.27, tint: '#FFF6E4', halo: 0.55 },
  dawnAgain: { x: 0.14, y: 0.62, tint: '#FFE3C4', halo: 1.05 },
  together: { x: 0.86, y: 0.7, tint: '#FFE9B4', halo: 1.7 },
} as const satisfies Record<StorySkyName | 'together', StorySun>;

export type StorySunName = keyof typeof storySuns;

/**
 * How a sun of the presentation is drawn (ui-award `.sky .sun i` and `.sky .sun b`): a halo of
 * 170 points of reach at `halo` 1, its opacity falling as `skyLightShapes.halo`; a disc of 19
 * points, white to its tint at its rim, with its glow. By night the disc is not drawn and the halo
 * keeps `nightHalo` of its light: the words over the night skies are light, and stay at 4.5:1
 * even over its centre (the dawn sun is under the first page's sentence).
 */
export const storySunShape = {
  /**
   * The disc's edge stays this far above the words of its page (D122: the dawn's sun touched the
   * first page's title; the mockup `apres-page1-fr.jpg` keeps it well above).
   */
  aboveWords: 16,
  haloReach: 170,
  disc: 19,
  discWhiteUntil: 0.55,
  glowReach: 45,
  glowAlpha: 0.55,
  nightHalo: 0.15,
} as const;

/**
 * Sizes of the first drop (maquette « La première goutte », `css/first.css` and `js/first.js`, at
 * 1 point per pixel on an iPhone 13): the basmala in gold ink (34 points where there is room
 * between the app's name and the earth, never under 20), the drop that hangs 13 points under its
 * ink, the light at the nib, the plan of the garden (its lines, their glow, its beds and its basin
 * in the garden's own measures: the earth is 18.6 across).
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
  /**
   * The ring of thirty around the garden of the shared khatma (ui-award `memorial`, `ring30`,
   * D94): 330 across on a 393-point screen (84 % of its width), a juz read 7 wide, the others 5.5,
   * 9 points of sky between two arcs; the garden inside it, 262 wide (79 % of the ring).
   */
  sceneRingShare: 0.84,
  sceneRingMost: 330,
  sceneRingStroke: 5.5,
  sceneRingDoneStroke: 7,
  sceneRingGap: 9,
  sceneGardenShare: 0.79,
  /** A mark of the legend: a short bar under the ring, a square under the grid. */
  legendBar: { width: 14, height: 5 },
  legendSquare: 14,
  /** « Choisis ta part » (ui-award `memorial-choose`, `.grid30`): six columns of square cells. */
  gridColumns: 6,
  gridCellLeast: 50,
  /** The initial of who reads a part, at the trailing bottom corner of its cell. */
  cellBadgeOffset: 3,
} as const;

/**
 * The soft shadow under a card and under the floating label of the garden (accueil.png): a CSS
 * box shadow, which React Native draws on every platform. None at night: a card is told by its
 * lighter surface there (dark-mode.md › Dark Mode colors).
 */
export const elevation = {
  card: { light: '0px 6px 20px rgba(60, 48, 24, 0.07)', dark: 'none' },
  /** Under a friend's card of sky (ui-award `.fcard`, D94): a long soft shadow pulled in. */
  skyCard: {
    light: '0px 14px 30px -14px rgba(40, 50, 70, 0.4)',
    dark: '0px 14px 30px -14px rgba(0, 0, 0, 0.6)',
  },
  /**
   * Under the glass that floats over a scene (ui-award `.glass`, D88): a soft shadow that lifts it,
   * pulled in by its spread so that it never smudges past the corners, and a short one close under
   * it. `glassNight` and `glassDeep`: the same, under the night glass and the deep water's glass.
   */
  glass: {
    light: '0px 12px 28px -8px rgba(30, 42, 54, 0.16), 0px 2px 5px -1px rgba(20, 30, 40, 0.08)',
    dark: '0px 12px 28px -8px rgba(0, 0, 0, 0.4), 0px 2px 5px -1px rgba(0, 0, 0, 0.2)',
  },
  glassNight: {
    light: '0px 12px 28px -8px rgba(0, 0, 0, 0.42), 0px 2px 5px -1px rgba(0, 0, 0, 0.2)',
    dark: '0px 12px 28px -8px rgba(0, 0, 0, 0.42), 0px 2px 5px -1px rgba(0, 0, 0, 0.2)',
  },
  glassDeep: {
    light: '0px 12px 28px -8px rgba(0, 10, 12, 0.5), 0px 2px 5px -1px rgba(0, 10, 12, 0.24)',
    dark: '0px 12px 28px -8px rgba(0, 10, 12, 0.5), 0px 2px 5px -1px rgba(0, 10, 12, 0.24)',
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
  /** The shade under light words at the top of a dark sky (ui-award: 0.26), never thinner. */
  titleShade: { light: 0.26, dark: 0.26 },
  /** The foot of the home screen, under the day's reading and the buttons (rapport 4.1). */
  foot: { light: 0, dark: 0 },
  /** The one panel of the account flow (docs/design/compte `--panel`: .86 by day, .84 at night). */
  accountPanel: { light: 0.86, dark: 0.84 },
  /** « Lire pour un défunt »: its glass card (`.glass.thick`: .72 by day, .66 at night) and chip. */
  memorialCard: { light: 0.72, dark: 0.66 },
  memorialChip: { light: 0.52, dark: 0.42 },
  /** The card of the next garden on the khatma's golden sky (ui-award `.next.glass.strong`). */
  khatmaNext: { light: 0.86, dark: 0.86 },
} as const;

/**
 * The three glasses of the app (ui-award `.glass`, `.glass.night`, `.glass.deep`; D88). `sky`: the
 * glass of the appearance in force, its values are the roles (`glassVeil`, `glassRim`, …). `night`
 * and `deep`: over the night sky and over the deep water the glass is dark whatever the phone's
 * appearance, and takes the colour of what it lies on. Where the system draws the glass (iOS 26),
 * only the rim and the shadow are the app's; the tint is for the glass the app draws.
 */
export const glassTones = {
  night: {
    veil: '#14182C',
    veilLeast: 0.46,
    opaque: '#181C30',
    rim: 'rgba(255, 255, 255, 0.26)',
    edge: 'rgba(255, 255, 255, 0.08)',
    highlight: 'rgba(255, 255, 255, 0.14)',
    ink: '#F4F1EA',
    ink2: '#C6CAD6',
    well: 'rgba(255, 255, 255, 0.12)',
  },
  deep: {
    veil: '#08343C',
    veilLeast: 0.5,
    opaque: '#0A3038',
    rim: 'rgba(190, 240, 240, 0.3)',
    edge: 'rgba(190, 240, 240, 0.09)',
    highlight: 'rgba(190, 240, 240, 0.14)',
    ink: '#F6FBF9',
    ink2: '#BFD6D3',
    well: 'rgba(190, 240, 240, 0.13)',
  },
} as const;

export type GlassTone = 'sky' | keyof typeof glassTones;

/**
 * The veil under a floating bar (D106; audit-az mockup, kit.css `.edge-fade` and lecteur.html
 * `.fade`): what scrolls dies out in the colour of its own ground before it passes under the glass,
 * instead of mixing its letters with the bar's (audit 27 and 75). Its height from the bottom of the
 * screen, and where the ground becomes solid, as a share of that height.
 */
export const edgeVeils = {
  /** Under the tab bar of a tab on paper: 132 points, solid from 62 %. */
  tabBar: { height: 132, solidFrom: 0.62 },
  /** Under the reader's bottom bar: 150 points, solid from 58 %. */
  readerBar: { height: 150, solidFrom: 0.58 },
} as const;

export type EdgeVeilBar = keyof typeof edgeVeils;

/**
 * How far a dark sky melts into the page under it (D106; couleurs.md, « les ciels en sombre se
 * fondent dans la page sur 150 points au lieu de 50 »): no band where the sky ends.
 */
export const skyFadeLength = 150;

/**
 * The scroll edge's shade behind the date and the title over a sky whose words are light (dawn,
 * sunset, night; ui-award `.on-sky-light .veil-top`): a deep blue, never black, so that the sky
 * keeps its colour under it. Its least opacity is `glassVeilMinimum.titleShade`.
 */
export const scrollEdgeShade = '#14163C';

/**
 * The share of a scroll edge veil that keeps its full opacity, from its edge (`ScrollEdgeVeil`):
 * past it, the veil fades to nothing. Words that need the veil lie within it (D137).
 */
export const scrollEdgeVeilSolid = 0.62;

/** Width of the launch mark in points: the `imageWidth` the native launch screen used (app.json). */
export const launchMarkWidth = 180;

/**
 * A QR code: dark modules on a light ground in both appearances. Scanners are made for that
 * contrast (a code drawn light on dark is not read by every camera), so it does not follow the
 * dark appearance, as a code on a Wallet pass does not. SKILLS.md, deviation 56.
 */
export const qrCodeColors = { module: '#000000', ground: '#FFFFFF' } as const;

/** High-contrast values of the first charter's colours, by their old names (through their roles). */
export const highContrastAppColors = {
  accent: highContrastPalette.accent,
  growth: highContrastPalette.growth,
  ornament: highContrastPalette.ornament,
  ornamentLine: highContrastPalette.ornamentLine,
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
  | 'waterTrack'
  | 'dotEmpty'
  | 'pillSurface'
  | 'thirstSurface'
  | 'scrim'
  | 'action'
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
  // The surfaces, lines and shapes of the D74 roles.
  | 'card'
  | 'inset'
  | 'deep'
  | 'deep2'
  | 'actionPress'
  | 'waterLight'
  | 'goldLine'
  | 'goldA'
  | 'goldB'
  | 'goldC'
  | 'thirstFill'
  | 'dangerFill'
  | 'hairline'
  | 'hairlineStrong'
  | 'glass'
  | 'glassStrong'
  | 'glassWell'
  | 'followNow'
  | 'followNowLight'
  | 'followMissFill'
  | 'followMissBar'
  | 'followMissBarDeep'
  | 'threadOnPage'
  | 'threadTrackOnPage'
  | 'avatar1'
  | 'avatar2'
  | 'avatar3'
  | 'avatar4'
  | 'avatar5'
>;

/**
 * The roles a text may take: those of an icon, without `warning`. Orange colours an icon or the
 * fill of a gauge; the word beside it stays in a label colour, where it is readable.
 */
export type TextColorRole = Exclude<
  IconColorRole,
  'warning' | 'waterFill' | 'thirstIcon' | 'orbRays' | 'inkFaint'
>;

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
   * no glyph in it: Arabic titles take Amiri Bold (`quranTitle`, `arabicTitleStyles`, D106).
   */
  display: 'FrauncesSemiBold',
  /**
   * Quran text: Amiri Quran (D53), always through `quranDisplayText` (quran-display.ts), which
   * draws the publisher's signs with the code points this font knows.
   */
  quran: 'AmiriQuran',
  /** Arabic titles: surah names, and the titles of the interface in Arabic (D106). */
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
 * The titles' fonts by their PostScript names, for SwiftUI (`Font.custom`), which does not know the
 * names given to them in `appFonts`: the title of `MenuPicker` (D134). A SwiftUI text takes the
 * line of its font, so the Arabic one needs no room of `AmiriBoldText` (that is React Native's).
 */
export const swiftUITitleFonts = { latin: 'Fraunces-SemiBold', arabic: 'Amiri-Bold' } as const;

/**
 * Regular, medium (the caption), semibold and bold only: light weights are hard to read at small sizes
 * (typography.md › Ensuring legibility).
 */
export type FontWeightToken = '400' | '500' | '600' | '700';

export interface TextStyleToken {
  /** Omitted for San Francisco, the platform font. */
  readonly fontFamily?: string;
  /** Size in points at the default text size. */
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: FontWeightToken;
  /**
   * Tracking in points, for the bundled title font only: the larger the text, the tighter
   * (typography.md › Specifications › Tracking values). San Francisco applies its own tracking table. Never applied to
   * Arabic, whose letters join (`AppText` drops it in Arabic).
   */
  readonly letterSpacing?: number;
}

/** A tracking given in em, as the design system writes it, in points for a size. */
function tracking(fontSize: number, em: number): number {
  return Math.round(fontSize * em * 100) / 100;
}

/**
 * The thirteen text styles of the design system (D74, plus `hero` since D97; design-system.jpg « La typographie »): Fraunces
 * for the four titles, San Francisco for the rest, each with its size, leading, weight and
 * tracking at the default ("Large") text size (typography.md › Specifications). Every style
 * follows Dynamic Type through its Apple ramp (`appleTextStyles`), except `tab`: a bar does not
 * grow, the system's Large Content Viewer takes over (typography.md › Supporting Dynamic Type).
 * Emphasis is the style at semibold (`AppText`'s `emphasized`), not another style.
 */
const designTextStyles = {
  /**
   * The one figure a moment shows, alone above its words (« 15 / 15 » at the end of a recital;
   * ui-award `memorize-end.jpg`, owner's choice D97): the display font at 64 points, set solid and
   * tracked tighter than the display title (the larger, the tighter). It follows Dynamic Type on
   * the large-title ramp like the display title; the row that holds it wraps rather than overflow
   * at the largest sizes (typography.md › Custom fonts: what you owe back).
   */
  hero: {
    fontFamily: fontFamily.display,
    fontSize: 64,
    lineHeight: 68,
    fontWeight: '600',
    letterSpacing: tracking(64, -0.025),
  },
  /** The one word a moment says ("Khatma terminée", "Prêt quand tu l'es"). */
  display: {
    fontFamily: fontFamily.display,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '600',
    letterSpacing: tracking(40, -0.022),
  },
  /** Screen title ("Ton jardin"). */
  largeTitle: {
    fontFamily: fontFamily.display,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: tracking(34, -0.02),
  },
  /** The message of a screen or of a sheet ("Ton jardin est prêt."). */
  title1: {
    fontFamily: fontFamily.display,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: tracking(28, -0.016),
  },
  /** Title of a page or of a group ("Ses jardins"). */
  title2: {
    fontFamily: fontFamily.display,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: tracking(22, -0.01),
  },
  /** A figure read first ("16 837 versets lus"), the value of a card. */
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  /** Important label, the label of a button ("Lire et arroser"). */
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 23, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  /** Secondary text ("Hizb 25 : 3 pages sur 10"). */
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  /** Notes ("Dimanche 29 novembre"). */
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** The smallest words read ("pages du jour"): medium. */
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  /** The labels of a tab bar: 11 points, fixed. */
  tab: { fontSize: 11, lineHeight: 13, fontWeight: '500' },
} as const satisfies Record<string, TextStyleToken>;

export type DesignTextStyleName = keyof typeof designTextStyles;

/**
 * The height Amiri Bold asks for one line, in em (D122): its `hhea` ascender and descender, 1124
 * and 634 for 1000 units. iOS draws a line no taller than its line height and cuts what stands
 * above it: with 1.2 to 1.3 em the dots and hamzas of a title's first line were cut on the iPhone
 * (« اقرأ » read « اقرا »), until the room of the ink came (D123, D125). An Arabic title takes this
 * line at the accessibility sizes (`arabicTitleStyle`, D127).
 */
export const AMIRI_BOLD_LINE_EM = 1.758;

/** A line height for Amiri Bold at this size: what the font asks, in whole points. */
function amiriBoldLine(fontSize: number): number {
  return Math.ceil(fontSize * AMIRI_BOLD_LINE_EM);
}

/**
 * The four titles when they are Arabic (D106, owner's answer 2 of 4 December 2026): Amiri Bold, the
 * face that already writes the surah names, bundled and under the SIL Open Font License
 * (node_modules/@expo-google-fonts/amiri/LICENSE_FONT, compliance/THIRD_PARTY_NOTICES.md). Amiri's
 * naskh has a smaller eye than Fraunces, so each title goes one step up (audit-az mockup, kit.css:
 * 43, 35 and 27 points; the display title keeps its 40). Their line is the validated mockup's
 * (kit.css: 1.3, 1.2 for the large title; D127), shorter than the font (1.758 em): no letter is
 * cut, since every text in Amiri Bold gets the room of its ink above and below (`useAmiriBoldRoom`,
 * D125), and on an iPhone it sits where the mockup puts it (D127). Measured before going back to
 * it (D127): at this line two lines of a real title never touch, at any useful width from 320 to
 * 430 points and at every standard text size; at the accessibility sizes they can, on narrow
 * widths, and the title takes the font's line there (`arabicTitleStyle`). No tracking: Arabic
 * letters join. Same Dynamic Type ramps as the Latin titles, which scale the line with the size.
 * The hero figure stays in the display font: it writes figures, which Fraunces draws.
 */
export const arabicTitleStyles = {
  display: { fontFamily: fontFamily.quranTitle, fontSize: 40, lineHeight: 52, fontWeight: '700' },
  largeTitle: {
    fontFamily: fontFamily.quranTitle,
    fontSize: 43,
    lineHeight: 52,
    fontWeight: '700',
  },
  title1: { fontFamily: fontFamily.quranTitle, fontSize: 35, lineHeight: 46, fontWeight: '700' },
  title2: { fontFamily: fontFamily.quranTitle, fontSize: 27, lineHeight: 35, fontWeight: '700' },
} as const satisfies Partial<Record<DesignTextStyleName, TextStyleToken>>;

/**
 * The smallest accessibility text size (AX1), as React Native reports it on iOS: its text size
 * factor for `UIContentSizeCategoryAccessibilityMedium` (RCTAccessibilityManager.mm; xxxLarge, the
 * largest standard size, is 1.353). typography skill › The Dynamic Type ladder: at the
 * accessibility sizes, relax the layout.
 */
export const ACCESSIBILITY_FONT_SCALE = 1.786;

/**
 * An Arabic title's style at the person's text size factor (`useWindowDimensions().fontScale`):
 * the mockup's line, and the font's own line (D122) from the accessibility sizes on, where two
 * lines of « هل تقرأ العربية؟ » or « صفحة واحدة تكفي لتحيا من جديد. » touched on narrow widths at
 * the mockup's line (D127, measured with the font).
 */
export function arabicTitleStyle(
  name: keyof typeof arabicTitleStyles,
  fontScale: number,
): TextStyleToken & { readonly fontFamily: string; readonly lineHeight: number } {
  const style = arabicTitleStyles[name];
  if (fontScale < ACCESSIBILITY_FONT_SCALE) return style;
  return { ...style, lineHeight: amiriBoldLine(style.fontSize) };
}

export type ArabicTitleStyleName = keyof typeof arabicTitleStyles;

/** The names of the thirteen styles, in the design system's order. */
export const designTextStyleNames = Object.keys(designTextStyles) as DesignTextStyleName[];

/** A style at semibold: the design system's `.em`, for a short phrase that leads. */
function emphasized<Style extends TextStyleToken>(style: Style): Style & { fontWeight: '600' } {
  return { ...style, fontWeight: '600' };
}

/**
 * The twelve styles, and the names used before D74, each pointing at the style that replaces it
 * (with emphasis where it had it). A migrated name leaves this list.
 */
export const textStyles = {
  ...designTextStyles,
  /** @deprecated D74: use `display` (was the system serif at 36, regular). */
  displayTitle: designTextStyles.display,
  /** @deprecated D74: use `title3` (was 24 bold). */
  figure: designTextStyles.title3,
  /** @deprecated D74: use `headline` (was Fraunces at 16). Kept as it was until the reader's pill is rebuilt. */
  pillTitle: { fontFamily: fontFamily.display, fontSize: 16, lineHeight: 20, fontWeight: '600' },
  /** @deprecated D74: use `subhead` with `emphasized`. */
  subheadEmphasized: emphasized(designTextStyles.subhead),
  /** @deprecated D74: use `footnote` with `emphasized`. */
  footnoteEmphasized: emphasized(designTextStyles.footnote),
  /** @deprecated D74: use `callout` with `emphasized` (the old callout was semibold). */
  calloutEmphasized: emphasized(designTextStyles.callout),
  /** @deprecated D74: use `display` (was 40 on 46). */
  memorialName: designTextStyles.display,
  /** @deprecated D74: use `title3` (was 21 on 26). */
  cellNumber: designTextStyles.title3,
} as const satisfies Record<string, TextStyleToken>;

export type TextStyleName = keyof typeof textStyles;

/** Apple's name of each text style, as React Native and SwiftUI spell it. */
export type AppleTextStyle = NonNullable<TextProps['dynamicTypeRamp']>;

/**
 * The Dynamic Type ramp of each style. With it, iOS scales a text the way Apple's tables do
 * (a large title grows less than a footnote), not by one factor for all styles.
 */
export const appleTextStyles = {
  hero: 'largeTitle',
  display: 'largeTitle',
  largeTitle: 'largeTitle',
  title1: 'title1',
  title2: 'title2',
  title3: 'title3',
  headline: 'headline',
  body: 'body',
  callout: 'callout',
  subhead: 'subheadline',
  footnote: 'footnote',
  caption: 'caption1',
  tab: 'caption2',
  displayTitle: 'largeTitle',
  figure: 'title3',
  pillTitle: 'callout',
  subheadEmphasized: 'subheadline',
  footnoteEmphasized: 'footnote',
  calloutEmphasized: 'callout',
  memorialName: 'largeTitle',
  cellNumber: 'title3',
} as const satisfies Record<TextStyleName, AppleTextStyle>;

/** Styles whose size never follows Dynamic Type (`tab`). */
export const fixedSizeTextStyles: ReadonlySet<TextStyleName> = new Set(['tab']);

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
   * The simple script of the reader's scroll (D41): Amiri Regular a size below the Uthmani (audit A
   * à Z, défaut 25; owner's decision of 4 December 2026, question 6: 23.5 instead of 26), on a line
   * of 2.2 (the mockup's `.page.simple`: 23.5, line 2.2). Amiri Regular has no kashida in the
   * reader's justification: at 26 points a line held four or five words and justifying it opened
   * wide holes; a size below, more words share each line and the spaces stay even. « Aa » still
   * scales it freely.
   */
  verseSimple: {
    fontFamily: fontFamily.quranSimple,
    fontSize: 23.5,
    lineHeight: 52,
    ramp: 'title1',
  },
  /**
   * The text of a sheet of the mushaf in the reader (D148, « la page reliée », `proto/pageA.py`:
   * Amiri Quran at 19.5 points on a line of 2.52 em): smaller than a verse read alone, so that a
   * justified line holds the 17 to 18 em of a printed mushaf between the rules of its jadwal. « Aa »
   * and Dynamic Type still scale it; the frame and the margins hold at every size.
   */
  mushafPage: { fontFamily: fontFamily.quran, fontSize: 19.5, lineHeight: 49, ramp: 'title1' },
  /**
   * The simple script on the same sheet: the proportion of `verseSimple` to `verse` (23.5 to 26),
   * on its own lighter line (2.33 em: Amiri Regular carries fewer stacked signs).
   */
  mushafPageSimple: {
    fontFamily: fontFamily.quranSimple,
    fontSize: 17.5,
    lineHeight: 41,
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
  /** A word to say again, alone in its chip, on the recap of a recitation (ui-award `.words-again`). */
  reviewWord: { fontFamily: fontFamily.quran, fontSize: 24, lineHeight: 44, ramp: 'title2' },
  /** The verse of the presentation of « Lire pour un défunt », in gold over the dawn. */
  memorialIntroVerse: {
    fontFamily: fontFamily.quran,
    fontSize: 30,
    lineHeight: 46,
    ramp: 'title1',
  },
  // « Reconnaître » on the deep water (D89, `work/award-listen`): the award mockup's sizes.
  /** The passage found, written in gold under the seal (`.found .verse .q`: 30, line 2.2). */
  listenedVerse: { fontFamily: fontFamily.quran, fontSize: 30, lineHeight: 64, ramp: 'title1' },
  /** The words heard while it listens, in gold under the title (`.listen .heard`: 28, line 2). */
  heardWords: { fontFamily: fontFamily.quran, fontSize: 28, lineHeight: 56, ramp: 'title2' },
  /**
   * A reciter's Arabic name (D103, `.rc .ra`, `.pn-name .a`, `.dl-hero .a`, `.playbar .tx b`):
   * Amiri bold, the face of the Arabic titles, never the Quran's. Under the seal on the wall, in
   * the bar, in the downloads, large in the player.
   */
  reciterName: {
    fontFamily: fontFamily.quranTitle,
    fontSize: 19,
    lineHeight: 26,
    ramp: 'headline',
  },
  reciterNameBar: {
    fontFamily: fontFamily.quranTitle,
    fontSize: 18,
    lineHeight: 24,
    ramp: 'headline',
  },
  reciterNameHero: {
    fontFamily: fontFamily.quranTitle,
    fontSize: 24,
    lineHeight: 34,
    ramp: 'title2',
  },
  reciterNameLarge: {
    fontFamily: fontFamily.quranTitle,
    fontSize: 30,
    lineHeight: 44,
    ramp: 'title1',
  },
} as const satisfies Record<string, QuranTextStyleToken>;

export type QuranTextStyleName = keyof typeof quranTextStyles;

/** Smallest text size the interface may use (typography.md › Ensuring legibility). */
export const MINIMUM_FONT_SIZE = 11;

// ---------------------------------------------------------------------------------------------
// Spacing, shapes, targets
// ---------------------------------------------------------------------------------------------

/**
 * Space in 4-point steps on an 8-point grid (design-system.jpg, « L'espace »; layout.md ›
 * Best practices: consistent spacing). `s1`…`s12` are the redesign's names (D74, `--s1`…`--s12`);
 * `xs`…`xxl` are the names the code already uses, with the same values.
 */
export const spacing = {
  none: 0,
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s8: 32,
  s12: 48,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export type SpacingToken = keyof typeof spacing;

export const radius = {
  /** A field, a chip, a small tile. */
  s: 12,
  /** A card. */
  m: 20,
  /** A sheet, a hero card. */
  l: 28,
  /** Half of any height: a capsule, a circle, a button. */
  full: 999,
  /** @deprecated D74: use `s` (was 8). */
  sm: 12,
  /** @deprecated D74: use `s`. */
  md: 12,
  /** @deprecated D74: use `s` (was 16). */
  lg: 12,
  /** @deprecated D74: use `m` (was 24). */
  xl: 20,
  /** @deprecated D74: use `l` (was 30). */
  glassPanel: 28,
  /** @deprecated D74: use `l` (was 32). */
  homeDock: 28,
  /** @deprecated D74: use `l`. */
  gardenCard: 28,
  /** @deprecated D74: use `l` (was 38). */
  accountPanel: 28,
  /** @deprecated D74: use `s`. */
  homeCallout: 12,
} as const;

/**
 * The four radii of the design system (design-system.jpg, « Quatre rayons »: 12, 20, 28, capsule).
 * Nested shapes: the inner radius is the outer one less the margin between them.
 */
export const RADII = [radius.s, radius.m, radius.l, radius.full] as const;

/**
 * The Proches tab of the award redesign (ui-award `friends`, `friend`, `friend-add`, `group`, and
 * the list at scale of /home/claude/gen/invitations, validated on 1 December 2026; D94).
 */
export const friendShapes = {
  /**
   * A friend's card of sky (`.fcard`): 156 high at the default text size (it grows with it), 16
   * by 18 inside, the garden picture 250 wide past its trailing edge by 58 and 8 above its top,
   * the words on the leading 55 % (72 % at large text sizes, where they may run over the garden).
   */
  card: {
    least: 156,
    paddingVertical: 16,
    paddingHorizontal: 18,
    gardenWidth: 250,
    gardenOverhang: 58,
    gardenLift: 8,
    words: '55%',
    wordsLarge: '72%',
  },
  /** The row of a friend from seven friends (66 high, a picture of 52). */
  row: { least: 66, picture: 52 },
  /** The cards pinned above the rows slide in a row: each takes 82 % of the width. */
  carouselShare: 0.82,
  /** A filter of the list: 36 high, its touch area grown to 44 around it. */
  filter: 36,
  /** The index at the trailing edge, from thirty friends: 22 wide, a letter every 16 points. */
  index: { width: 22, letter: 16 },
  /** « Mon code » in large (`.codebox`): a cell per character, 36 × 48, 10 between the groups. */
  code: { cell: 36, cellHeight: 48, groupGap: 10 },
  /** The QR code of « Ajouter un proche » (`.qr`): 172 across, 14 of white around it. */
  qr: 172,
  qrPadding: 14,
  /**
   * The heart that rises (`friend-encourage`, 2.2 s): it leaves the button, rises for 55 % of the
   * time while it grows by half, then two rings of light open at the fountain, 0.2 apart.
   */
  heart: {
    duration: 2200,
    rise: 0.55,
    growth: 0.5,
    ringDelay: 0.2,
    ringWidth: 320,
    ringHeight: 170,
  },
  /** The message after an encouragement from a row stays this long (VoiceOver also hears it). */
  toastMs: 3000,
} as const;

/**
 * Sizes of the pieces of the validated mockups, measured on them at 1 point per pixel
 * (docs/design/accueil.png is 390 points wide). Each grows with the text it sits beside where
 * it holds text; the shapes keep their size.
 */
export const pieceSizes = {
  /**
   * The next garden's picture on the card of « Khatma terminée » (audit A to Z `khatma.html`,
   * `.next img`: 62 points; D110): small, so that the card's two lines fit beside it.
   */
  khatmaNextPicture: 64,
  /**
   * « Le fil d'eau », the one progress of the app (ui-award `.fil`, D88): a channel 5 points thick
   * (3 when `thin`, in a bar or a widget), a notch 1.5 × 8 between two steps, and at the water's
   * leading end a spark of light 22 × 11 (16 × 9 when thin). Standing, the channel is 3 wide and its
   * spark 9 × 16. A count longer than `gaugeMostSteps` has no notches: they would be closer than a
   * finger can tell.
   */
  thread: {
    thickness: 5,
    thinThickness: 3,
    standingThickness: 3,
    notchWidth: 1.5,
    notchLength: 8,
    spark: { length: 22, thickness: 11 },
    thinSpark: { length: 16, thickness: 9 },
    standingSpark: { length: 16, thickness: 9 },
    /** The water's glow around the fill (`box-shadow: 0 0 10px`). */
    glow: 10,
  },
  /**
   * The water gauge, the one progress of the design system (D74, `.water`): 6 points high, the
   * lit lip of the water 1.5 points at the top of the fill; counted, 3 points between steps. A
   * count longer than `gaugeMostSteps` is drawn continuous: its steps would be thinner than the
   * gaps between them.
   */
  gaugeHeight: 6,
  gaugeLip: 1.5,
  gaugeStepGap: 3,
  gaugeMostSteps: 12,
  /** @deprecated D74: use `gaugeHeight`. */
  segmentHeight: 6,
  /** The ring of the day's watering. */
  ringLarge: 60,
  ringLargeStroke: 6,
  /** The ring of what grows, in the home panel (maquette-wow `.ring`: 52 across, 4.5 wide). */
  ringPanel: 52,
  ringPanelStroke: 4.5,
  /**
   * The home streak on glass, on the title's line (rapport ui-complet 4.1, `.hm-pill`: 32 high);
   * its row keeps the 44-point target height around it.
   */
  streakPill: 32,
  /**
   * The friend line on glass under the home title (audit A à Z, défaut 20; avant-apres
   * `.friends`: 36 high); its row keeps the 44-point target height around it.
   */
  friendsPill: 36,
  /** The ring that closes under the finger holding the home garden (4.13), and its line. */
  holdRing: 64,
  holdRingStroke: 3,
  /** The small ring of growth on the line under the garden (maquettes 2026-11-26, 1A: 40, 3.6). */
  ringSmall: 40,
  ringSmallStroke: 3.5,
  /** The ring of water in the reader's leather binding (D148, mockup `.anneau`: 26, 3). */
  ringMini: 26,
  ringMiniStroke: 3,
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
  /**
   * The main button (D74, design-system.jpg « Tailles des commandes »): 54 points high, the full
   * width less the screen margins, at the bottom, one per screen (buttons.md › Mobile: above the
   * 44-point minimum).
   */
  actionHeight: 54,
  /** The compact button: the 44-point minimum. */
  actionCompactHeight: 44,
  /** A text field, and a row of a list: 52 points at least. */
  fieldHeight: 52,
  rowHeight: 52,
  /** The round glass button (back, close, the actions at the top): 44 points (`GlassRoundButton`). */
  roundButton: 44,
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
    /**
     * The sky across the card, from the corner of its words to the corner of its garden (award
     * mockup `gardens.jpg`: 120 degrees), mirrored in Arabic (D95).
     */
    skyAngle: { leftToRight: 120, rightToLeft: 240 },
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
  /** A sheet's corners: the sheet radius of the design system (D74; was 32). */
  sheetRadius: radius.l,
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
  choiceRadius: radius.m,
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
   * « Mes jardins » as a path (audit A to Z, board `10-mes-jardins`, D109; mes-jardins.html): the
   * column of the path (`.it` starts 44 points in, its node 29 wide), the cards of the gardens
   * earned and in progress (128 high, was 176), the rows of the gardens to come (56 high, a swatch
   * of 40 with corners of 12), and the gap between them. Seven gardens on one screen.
   */
  gardenPath: {
    column: 44,
    node: 29,
    doneStar: 27,
    nowDot: 17,
    nowHalo: 4,
    aheadDot: 9,
    aheadRing: 1.5,
    cardHeight: 128,
    cardTop: 13,
    cardInset: 16,
    /** The words of a card: « Khatma 1, le 3 novembre 2026 » holds on one line (audit 61). */
    wordsWidth: 240,
    /**
     * The room the words leave at the card's end, where the picture rises (the top of the earned
     * garden, 80 points from the card's end): the words wrap before it (bug 14, D121).
     */
    wordsEndRoom: 80,
    rowHeight: 56,
    swatch: 40,
    swatchRadius: 12,
    cardGap: 10,
    rowGap: 8,
    /** The share button in the card, 12 from its corner (44 to touch, not the mockup's 38). */
    shareInset: 12,
    /** The garden earned (`width: 172`, 8 lower than `top: 42`, so the date stays clear of it)
     * and the garden growing (`top: 8; width: 230`). */
    earnedPicture: 172,
    earnedPictureEnd: -40,
    earnedPictureTop: 50,
    growingPicture: 230,
    growingPictureEnd: -44,
    growingPictureTop: 8,
    /** The fil d'eau of the garden growing, 16 from the card's bottom corner. */
    bar: 132,
  },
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
  /** A shortcut of the Quran tab (refonte 6.1, `.qr-quick .tile`): the tile, 44 points. */
  shortcutTile: 44,
  /** The eight-pointed medal that holds a surah's number (refonte 6.1, `.medal svg`: 44). */
  surahMedal: 44,
  /** The round mark above an empty state (refonte 13.9, the bookmark disc: 56). */
  emptyMark: 56,
  /** The golden edge of « Reprendre la lecture » (refonte 6.1, `.qr-resume`: gold-line at 45 %). */
  heroEdgeOpacity: 0.45,
  /** « Reprendre »: the first line of the page fades over this share of it, from its end (D95). */
  resumeLineFade: 0.34,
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
  /**
   * The water columns of the profile (audit-az `05-profil.jpg`, D108: across the whole width):
   * their height at most, the widest a column grows in its share of the width (`.colm i`: 30), the
   * radius of its foot on the baseline (its head is round), the least a day with some reading
   * rises (and the blur of the best day's glow), the stub that stands for a day without reading,
   * and the opacity of the days other than the best and today.
   */
  columnsHeight: 94,
  columnMaxWidth: 30,
  columnFoot: 4,
  columnWidth: 14,
  columnStub: 4,
  columnPast: 0.55,
} as const;

export const layout = {
  /**
   * The scroll edge veil at the top of the home garden: the status bar, the date, the title and
   * the friends chip (maquette-wow: down to 180 points), and its fade.
   */
  homeHeaderVeil: 240,
  /**
   * The profile's sky (D95): once scrolled past this, the paper is under the status bar, whose
   * words then follow the phone again.
   */
  profileSkyHeight: 220,
  /**
   * Margin between the screen edge and its content: 20 points, everywhere (D74, design-system.jpg
   * « Marge d'écran : 20, partout »; was 16). Titles, cards and the main button share it.
   */
  screenMargin: spacing.s5,
  /**
   * Where the large title of a tab starts (Coran, Proches, Profil), as the validated mockup puts
   * all three (maquette-wow, `.tp-head`: 20 points from the edge, 12 under the status bar): its
   * distance to the leading edge, and to the safe area above it.
   */
  tabTitle: { inset: spacing.s5, top: 12 },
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
  /** Smallest width and height of anything that can be touched. */
  touchTarget: Platform.select(touchTargets),
  /** Outline of a default (non-iOS) control. */
  outlineWidth: 1,
  /** The lit line along the top of the glass (ui-award `inset 0 1px 0.5px var(--glass-rim)`). */
  litRimWidth: 1,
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
/**
 * The verse frame and the commentary block of the sheet of a verse (« Comprendre », D99; maquette
 * comprendre-ecouter `.matn`, `.gloss`): the Quran on paper inside a double gold rule (a 1-point
 * rule, then 4 points of paper, then a hairline at 55 % of the gold); the words of people beside a
 * 2-point rule on their start edge, 12 points from it.
 */
/**
 * Listening to a reciter (D103; maquette comprendre-ecouter, part Écouter, `ce.css`). The seal of a
 * reciter is a star drawn in one line ({points / step}), gold on paper, on the deep water for the
 * player's picture: never a photograph of a person (owner's decision).
 */
export const recitationShapes = {
  /** The seal's sizes: the bar (`.playbar`), the wall of reciters, the downloads, the player. */
  seal: { bar: 46, wall: 62, hero: 64, art: 132 },
  /** The seal's drawing, in a box of ±50 (`seal()` of s-ce.js). */
  sealView: 50,
  sealRing: 45,
  sealRingInner: 40.5,
  sealStar: 37,
  sealInnerStar: 17,
  sealDot: 3.2,
  sealStroke: { ring: 0.9, ringInner: 0.5, star: 1.5, innerStar: 1, deepStar: 1.3 },
  sealRingOpacity: 0.55,
  sealRingInnerOpacity: 0.5,
  /** The dots of the inner ring: a dash of 0.6, a gap of 3. */
  sealRingDash: [0.6, 3],
  /**
   * The paper of the seal: the card warmed by a third of light gold at its rim; at night only a
   * trace of it, the mockup's dark seal being nearly the card (`#2A2A22` to `#1C1C16`).
   */
  sealGroundGold: { light: 0.34, dark: 0.08 },
  /** Its light comes from above the middle (`radial-gradient(circle at 50% 35%)`), in shares of 50. */
  sealLight: { paperY: -0.3, deepY: -0.4, reach: 1.3, deepMiddle: 0.55 },
  /** The fine gold edge of the paper seal. */
  sealEdge: 0.5,
  sealEdgeOpacity: 0.6,
  /** On the deep water the star is drawn smaller in a square with rounded corners (30 %). */
  deepSealScale: 0.74,
  deepSealCorner: 0.3,
  /**
   * The seal as the lock screen's artwork (D103, finishings of 3 December): a square picture of
   * this many pixels, the deep water to its edges (the system rounds the corners itself).
   */
  artworkPixels: 600,
  /** The reciter chosen: a ring of the action green around the seal, and the check. */
  chosenRingGap: 2.5,
  chosenRing: 2.5,
  chosenCheck: 22,
  /** The listening bar (`.playbar`): 68 points, its round buttons 44, the badge of the repeats. */
  barHeight: 68,
  barButton: 44,
  repeatBadge: 17,
  /** The player's controls (`.pn-ctl`): previous and next, and the play in the middle. */
  playerButton: 52,
  playerMainButton: 76,
  playerControlsGap: 30,
  /** The choices of « Répéter » (`.chips b`): at least 52 wide, 44 high. */
  chipMinWidth: 52,
  chipHeight: 44,
  /** The column of a surah's number in the downloads (`.dl .sno`). */
  surahNumberWidth: 26,
  /** The wall of reciters: three seals to a row, two at a large text size. */
  wallColumns: 3,
  wallColumnsLargeText: 2,
  /** From this text size the wall has two seals to a row (the mockup's note: typography). */
  wallLargeTextScale: 1.3,
  /** The listening sheet rests at the system's large height only (sheets.md › Mobile). */
  sheetDetents: [1],
} as const;

export const verseSheetShapes = {
  frameRule: 1,
  frameInnerGap: 4,
  frameInnerRule: 0.5,
  frameInnerRuleOpacity: 0.55,
  commentaryRule: 2,
  /**
   * The sheet's two resting heights, as fractions of the screen: the system's medium (about half)
   * and large (sheets.md › Mobile). Expo Router takes numbers only, not the names.
   */
  detents: [0.5, 1],
} as const;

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
  pillRadius: radius.full,
  /**
   * The light of the reader's page and the shade at its edges (D146, mockup `lecteur-v2`,
   * `proto/reader.py`): two ellipses over the whole screen, given as shares of it — the radii
   * across and down, then the centre, as `deepWaterScene` writes them. The halo is wide and high
   * up, over the reading line; the shade is a wider ellipse that only begins past half the
   * screen.
   */
  pageGlow: { radii: { x: 1.18, y: 0.44 }, centre: { x: 0.5, y: 0.27 } },
  pageEdgeShade: { radii: { x: 1.5, y: 0.92 }, centre: { x: 0.5, y: 0.42 } },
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
    large: { fontFamily: fontFamily.quranTitle, fontSize: 28, lineHeight: 40 },
    row: { fontFamily: fontFamily.quranTitle, fontSize: 20, lineHeight: 30 },
  },
  /**
   * The glass controls of the reader (maquette-wow, `.rd-top`, `.rd-bar`): a round button and the
   * title pill, 44 points; the bottom bar (below, D91), its segmented choice 44 with 3
   * inside, its microphone 44; their distance to the screen's sides and the gap between them.
   */
  glassControl: 44,
  /**
   * The bottom bar of the award redesign (ui-award `.readbar`, D91): 64 points, 8 inside, its two
   * named capsules 48 (more than the 44 of a touch), on one line at the default text size.
   */
  glassBarHeight: 64,
  glassBarPadding: 8,
  glassBarButton: 48,
  /** How far the controls slide toward their edge as they step aside while the page is read. */
  barsAway: 12,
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
  /**
   * A marker of the mushaf's margin on the thread (D95): the width its fraction « ¼ » may take,
   * centred on the thread (the margin is 34 points), and the air between the diamond and it.
   */
  marginGlyphWidth: 24,
  marginGlyphGap: 2,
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
  /**
   * « La page reliée » (D148, validated mockup `lecteur-v3/mushaf`, `proto/pageA.py`): each page of
   * the mushaf is a sheet of ivory laid on a darker surround, framed by a jadwal of gold, crowned by
   * an illuminated band, with its folio under the frame and its gilt edge beside it; the controls
   * live in the head margin and in the leather binding at the bottom. Values of the mockup, in
   * points of a 393-point iPhone.
   */
  mushaf: {
    /** The sheet: its distance to the screen's sides, its margin round the frame, its foot. */
    sheetSide: 9,
    sheetMargin: 22,
    sheetFoot: 40,
    /** Between two sheets of the stack, the surround shows this much. */
    sheetGap: 14,
    /** The light on the surround: an ellipse from the top of the screen, in shares of it. */
    surroundLight: { x: 1.3, y: 0.8 },
    /** The shadow the sheet casts on the surround below it: a soft fall and a contact line. */
    sheetShadowFall: 14,
    sheetShadowContact: 3,
    sheetShadowOpacity: 0.3,
    sheetShadowContactOpacity: 0.22,
    /** The jadwal: its gold rule, the fainter inner rule inside it, its thickened corners. */
    jadwalRule: 1.3,
    jadwalInnerInset: 3.4,
    jadwalInnerRule: 0.7,
    jadwalInnerOpacity: 0.42,
    jadwalCorner: 13,
    /** From the rule to the text across, and the air above the first line and below the last. */
    jadwalTextInset: 10,
    jadwalTextTop: 16,
    jadwalTextBottom: 12,
    /** The illuminated band: its height, its lozenges, its fading rules, the wash of gold. */
    bandHeight: 36,
    bandRule: 0.9,
    bandLozenge: 7,
    bandLozengeOpacity: 0.85,
    bandFillet: 52,
    bandFilletWeight: 1,
    bandFilletOpacity: 0.55,
    bandWash: 0.12,
    /** The surah's name in the band, at the default text size: a share of the Quran text. */
    bandNameScale: 1.13,
    /** The folio under the frame: its distance to the frame, its tracking in em, its lozenge. */
    folioGap: 15,
    folioTracking: 0.17,
    folioLozenge: 5,
    folioLozengeOpacity: 0.45,
    /** The gilt edge of the book, beside the sheet: its width, its gap, its stripes of pages. */
    edgeWidth: 6,
    edgeGap: 1,
    edgeStripe: 0.8,
    edgeStripeStep: 3.2,
    edgeGoldOpacity: 0.62,
    edgePaperOpacity: 0.55,
    /** The head margin's row of bare glyphs, and the fade of the text that passes under it. */
    headRow: 44,
    headFade: 12,
    /** The leather binding: its row above the home indicator, its rules of gold. */
    bindingRow: 52,
    bindingRule: 1.1,
    bindingRuleOpacity: 0.52,
    bindingInnerRuleInset: 16,
    bindingInnerRuleTop: 5,
    bindingInnerRuleOpacity: 0.22,
    bindingShadow: 14,
    /** « Réciter » on the leather: a rule of gold round a faint wash (deviation 541). */
    reciteRule: 1,
    reciteRuleOpacity: 0.62,
    reciteWash: 0.07,
  },
  /** The soft shadow of the mockups: its opacity, blur radius and drop. */
  shadowOpacity: 0.1,
  shadowRadius: 10,
  shadowOffsetY: 2,
} as const;

/** A spring as the design system writes it: a damping ratio and a response, in seconds. */
export interface SpringToken {
  readonly dampingRatio: number;
  readonly responseS: number;
}

/**
 * Motion (D74, design-system.jpg « Le mouvement »): three curves, three springs, five durations,
 * one gravity, in this one place. What follows the finger follows it 1:1 and can be caught at any
 * moment; on release a spring takes the finger's speed (gestures › Interruptibility). Nothing
 * loops. With Reduce Motion, slides become fades of 0.2 s (apple-design › Reduced motion &
 * accessibility). Features name these; a value of their own is a listed exception.
 */
export const motion = {
  curves: {
    /** What enters and leaves, presses (animate › Easing: ease-out). */
    out: [0.23, 1, 0.32, 1],
    /** What moves or morphs on screen (animate › Easing: ease-in-out). */
    inOut: [0.77, 0, 0.175, 1],
    /** Sheets, pushed pages, the pager: iOS's own drawer curve, 0.5 s. */
    sheet: [0.32, 0.72, 0, 1],
  },
  springs: {
    /** The interface: critically damped, quick. */
    interface: { dampingRatio: 1, responseS: 0.35 },
    /** A sheet. */
    sheet: { dampingRatio: 0.86, responseS: 0.5 },
    /** After a fling: a little bounce, because the gesture carried momentum. */
    fling: { dampingRatio: 0.8, responseS: 0.4 },
  },
  durationsMs: {
    press: 120,
    small: 200,
    standard: 280,
    sheet: 500,
    /** The garden that grows. */
    story: 2100,
  },
  /** Reduce Motion: a slide becomes a fade of this long. */
  reducedFadeMs: 200,
  /** The one gravity of what falls (the drop), in points per second squared. */
  gravity: 600,
  /** How long the drop hangs before it falls. */
  dropHoldMs: 240,
} as const satisfies {
  curves: Record<string, readonly [number, number, number, number]>;
  springs: Record<string, SpringToken>;
  durationsMs: Record<string, number>;
  reducedFadeMs: number;
  gravity: number;
  dropHoldMs: number;
};

export type MotionCurveName = keyof typeof motion.curves;
export type MotionSpringName = keyof typeof motion.springs;

/**
 * A spring of the design system as Reanimated takes it (mass 1): stiffness (2π / response)² and
 * damping 2 × ratio × 2π / response.
 */
export function springConfig(spring: SpringToken): {
  mass: number;
  stiffness: number;
  damping: number;
} {
  const omega = (2 * Math.PI) / spring.responseS;
  return {
    mass: 1,
    stiffness: Math.round(omega * omega * 100) / 100,
    damping: Math.round(2 * spring.dampingRatio * omega * 100) / 100,
  };
}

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
   * The page indicator under the pages: since D98 the line of water (`ProgressThread`, thin,
   * between the words' margins), centred in a row 22 pt high, 8 pt above the bottom inset; the
   * swipe hint above it, its arrow nudged 6 pt towards where the page goes.
   */
  indicatorHeight: 22,
  indicatorFromBottom: 8,
  hintAboveIndicator: 14,
  hintHeight: 32,
  hintNudge: 6,
  /**
   * The app's mark at the top (D81: the calligraphy of the icon, `BrandMark`, instead of the word
   * « Jannatuk »; ui-complet chapter 1, change 1): its square, for what must stay under it.
   */
  brandHeight: 36,
  /** The recited line right under the mark (ui-complet chapter 2, change 1), then the garden. */
  verseBelowBrand: 0,
  gardenBelowVerse: 4,
  /** The words: at least this far under the garden (the thread no longer sits between them). */
  copyBelowGarden: 24,
  /**
   * And at most this far (D110; audit A to Z, defect 4, mockup `intro-04`: the island about 44
   * points above the title, where 128 to 220 points of sky were empty): the garden comes down
   * into the gap, the words stay where they are.
   */
  gardenAboveCopy: 40,
  /** And never above 66 % of the height: their band of sky (`SKY_TEXT_BANDS`). */
  copyTopShare: 0.66,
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
  /**
   * The last page on its sheet of glass (ui-award `intro-11`, D98): the garden a month from now as
   * large as the story's at most, going this far under the glass, so that the glass floats over a
   * scene (liquid-glass.md › Where the material belongs); the sheet's inner margins.
   */
  /**
   * On a short screen whose words do not fit above the indicator, the story's garden gives way
   * first, down to this share of its size (D122: at 320 points wide page 3's words ran under its
   * hint).
   */
  gardenGiveWayMin: 0.6,
  setupPreviewMax: 1,
  setupGardenUnderSheet: 48,
  setupSheetPadding: 20,
  /**
   * The sheet as the validated mockup measures it (D122; `presentation-courte` proto, app.css
   * `.sheet`, `apres-page4-fr.jpg`: 527 points tall at 393 wide; it was 90 taller): its bottom 30
   * points from the screen's edge (never closer to the bottom inset than the account's sheet), its
   * top never over the garden's caption, 8 points under it; inside, 20 points above, 18 on the
   * sides and below; the lead 3 under the title; the result 9 under the duration, 11 inside; «
   * Me le rappeler » on a row of 31, 12 above and 8 below; the moments 44 tall, 8 apart; the note
   * 9 under them; the button 14 under the note.
   */
  setupSheetFromEdge: 30,
  setupSheetBelowCaption: 8,
  setupSheetPaddingSide: 18,
  setupSheetPaddingBottom: 18,
  setupLeadGap: 3,
  setupCaptionBelow: 7,
  setupResultGap: 9,
  setupResultPadding: 11,
  setupRemindAbove: 12,
  setupRemindBelow: 8,
  setupRemindHeight: 31,
  setupChoiceHeight: 44,
  setupChoiceGap: 8,
  setupNoteGap: 9,
  setupFinishGap: 14,
  /** The settings: choice buttons, their corners and gaps; the result and list cards. */
  choiceHeight: 54,
  choiceSmallHeight: 48,
  /** The outline of a chosen toggle on the last page (D81: outlined in ink, not filled). */
  choiceOutline: 1.5,
  choiceRadius: radius.m,
  choiceGap: 10,
  choiceIconGap: 8,
  choicePadding: 12,
  cardPadding: 16,
  rollGap: 4,
  leadGap: 8,
  panelGap: 14,
  notificationGap: 11,
  notificationPadding: 11,
  cardRadius: radius.m,
  listRadius: 20,
  rowMinHeight: 50,
  notificationIcon: 38,
  notificationIconRadius: 9,
  notificationRadius: radius.m,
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
  pagePillRadius: radius.s,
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
  foundRadius: radius.l,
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
  friendCardRadius: radius.m,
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
 * What the « présentation v2 » adds to the first launch (D81, approved by the owner on 30 November
 * 2026), measured on its mockup at 393 points wide (`js/s-intro-v2.js`, `css/v2.css`): the six
 * gardens to come of page 3, the two gardens and the group's week of page 8, the shared khatma of
 * page 9. Positions are the mockup's, in its points; the screen scales them to the phone.
 */
/**
 * The first day told by the home (D150, `gen/entree-v3/jardin/proto/scene.js` › `introChrome`):
 * the thread of time at the foot (a line of water 4 points high, its knob 26 points, a ring of
 * water light 5 points around it, two notches at a third and two thirds), the gold dot before
 * « Touche la terre. », and the room between the thread and its marks.
 */
export const firstDayShapes = {
  threadHeight: 4,
  knob: 26,
  knobRing: 5,
  notchWidth: 2,
  notchHeight: 10,
  notches: [1 / 3, 2 / 3],
  hintDot: 7,
  marksGap: 6,
  /** VoiceOver's step on the thread, in hizb (60 steps one by one would be too many). */
  adjustStep: 5,
  /**
   * The least foot veil under the story's instruction and its thread (D150), measured on the web
   * render: the dawn's bare earth (#73685E) needs 0.24 of the light glass for the title's ink at
   * 4.5:1, the lake and the dry earth of Dark Mode (#A79379) 0.52 of the dark one; with room.
   */
  footVeil: { light: 0.3, dark: 0.6 },
} as const;

export const introV2Shapes = {
  /** The mockup's width, and the width of a story garden in it (`gdn` 368). */
  mockWidth: 393,
  storyGardenWidth: 368,
  /** Page 3: the complete garden in front, 300 points wide, 12 to the start, its top at 392. */
  mainWidth: 300,
  mainShift: -12,
  mainTop: 392,
  /** The gardens to come, levels 2 to 7: centre from the middle, top and width (`ISLES`). */
  isles: [
    { x: 104, top: 318, width: 150 },
    { x: -86, top: 272, width: 124 },
    { x: 66, top: 232, width: 104 },
    { x: -48, top: 204, width: 84 },
    { x: 84, top: 182, width: 68 },
    { x: 18, top: 166, width: 54 },
  ],
  /** The highest stays this far under the recited line, the front garden this far above the words. */
  islesBelowVerse: 8,
  mainAboveCopy: 12,
  /** The further a garden, the paler: up to 26 % lighter (`.v2-isle.shown`). */
  isleFade: 0.26,
  /** Each rises 14 points as it appears (`v2rise`). */
  isleRise: 14,
  /** The dotted path between them (`.v2-trail`): its line, its dash and gap, its opacity. */
  trailWidth: 1.6,
  trailDash: 1,
  trailGap: 7,
  trailOpacity: 0.9,
  /** Page 8: your garden and a friend's (`A`, `B`): centre from the middle, top, width. */
  friendYou: { x: -74, top: 0, width: 212 },
  friendOther: { x: 86, top: 76, width: 186 },
  /** From your garden's top to the bottom of the friend's (76 + 186 / 1.434), chips apart. */
  friendsHeight: 206,
  /** A garden's chip hangs this far under the garden's picture. */
  chipBelowGarden: 2,
  /**
   * The friend's chip stays this far under yours (D122): the gardens shrink with a short screen,
   * their chips do not, and « Mostapha » covered « Toi » on an iPhone SE.
   */
  chipsApart: 6,
  /** The week's card: above the words, its rows (`.v2-week`, `.v2-rk`). */
  weekAboveCopy: 22,
  weekRow: 44,
  weekPaddingTop: 12,
  weekPaddingHorizontal: 10,
  weekPaddingBottom: 8,
  weekRankWidth: 12,
  weekRowGap: 10,
  /** Page 9: the garden's share of the width (smaller in large text), the grid of 30 parts. */
  memorialGardenShare: 0.74,
  memorialGardenShareLarge: 0.54,
  partsColumns: 10,
  partsGap: 5,
  partsPadding: 14,
  partsKey: 11,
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
  /** The invocation, in Amiri Bold (drawn by `AmiriBoldText`, D123). */
  dua: { fontFamily: fontFamily.quranTitle, fontSize: 84, lineHeight: 104 },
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

/**
 * The picture of a contemplated garden (rapport ui-complet 4.19, `.sh-card`): the same portrait
 * 1080 × 1350 as a badge's card, the sky of the hour from top to bottom, the whole garden across,
 * and its signature at the foot (the mark, whose garden, which hizb). In design units, one pixel
 * of the picture each (`cardUnit`); never scaled by the text size: it is an image people post.
 */
export const gardenShareShape = {
  gardenWidth: 940,
  gardenTop: 230,
  markSize: 150,
  nameSize: 64,
  nameLineHeight: 78,
  hizbSize: 38,
  hizbLineHeight: 48,
  signatureBottom: 120,
  signatureGap: 14,
  sideInset: 72,
} as const;

// --- « La page enluminée », the launch of every opening (D140, replacing D76's water) -----------
// A block of its own, owned by src/features/launch: the values of the validated mockup
// (gen/accueil-v2/proto/lancement3.js, level 2, `T`, `R`, `frame`), read nowhere else. Every length
// is in points of the mockup's iPhone (393 × 852); `scaleFor` (src/features/launch) shrinks the
// page on a narrower or shorter screen as the mockup's small screen does (375 × 667: 0.9).
/**
 * The strokes that give the wet band of the water's edge back to the paper
 * (`launchPage.wetEdge.fade`): `count` strokes of that same line, the first reaching all of the
 * band and the last only its outer end. Each one takes the same share of the veil away, so the
 * ramp has no step of more than `1 / count` and shows no stairs; their depths are spaced along
 * the mockup's own veil, which leaves `1 - s ** power` of paper at a share `s` of the band.
 */
function wetFadeSteps(count: number, power: number): { depth: number; opacity: number }[] {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return Array.from({ length: count }, (_, index) => {
    const rank = count - index;
    return {
      depth: round((rank / count) ** (1 / power)),
      opacity: round(rank === count ? 0.5 / count : 1 / (rank + 0.5)),
    };
  });
}

export const launchPage = {
  /**
   * The page: the native launch screen's flat colour (`app.json`, expo-splash-screen) and the
   * first frame of the overlay, then the same paper lit at its heart (`pageHi`) and darker at its
   * edges (`pageLo`), as the mockup's radial gradient (130 % × 80 % at 50 % 40 %).
   */
  paper: { light: '#F4F0E6', dark: '#171512' },
  paperHi: { light: '#FBF8F0', dark: '#221F1A' },
  paperLo: { light: '#EAE3D2', dark: '#100E0C' },
  paperLight: { cx: 0.5, cy: 0.4, rxOfWidth: 1.3, ryOfHeight: 0.8, hiAt: 0, paperAt: 0.55 },
  /** The name: the app's ink (13:1 on the paper, 15:1 on the warm black), its leaf, its dots. */
  ink: { light: '#1D2A23', dark: '#F1EADB' },
  leaf: { light: '#2F7356', dark: '#86D2AC' },
  dots: { light: '#2E8C9E', dark: '#6CCAD8' },
  /** The second tone of the medallion, the water's blue: the band, and the rays (lit). */
  blue: { light: '#1F6F80', dark: '#2B6E7C' },
  blueLit: { light: '#3C93A3', dark: '#4FA9B8' },
  /** The ground inside the medallion, a hair lighter than the page. */
  field: { light: '#F8F4EA', dark: '#1E1B17' },
  /** The matte gold, light to deep along the diagonal of each shape (the mockup's `gm`). */
  gold: {
    light: ['#9C6F22', '#E2C178', '#B98A3A', '#F3DFA6', '#A57A2C'],
    dark: ['#8C6420', '#D9B062', '#B08236', '#F0D69A', '#9A6E25'],
  },
  goldStops: [0, 0.3, 0.52, 0.7, 1],
  /**
   * The grain: fibres of the paper over the whole page, specks in the matte gold of the rim. A
   * tile computed once (`launch-grain.ts`) in place of the mockup's turbulence filters, which
   * react-native-svg does not draw reliably.
   */
  grain: {
    fibre: { light: '#5A472A', dark: '#5A472A' },
    fibreOpacity: { light: 0.035, dark: 0.03 },
    fibreTile: 120,
    fibreCount: 70,
    fibreLength: [5, 22],
    fibreWidth: [0.5, 1.1],
    speck: '#402B0D',
    speckOpacity: 0.32,
    speckTile: 28,
    speckCount: 22,
    speckSize: [0.35, 0.85],
    seed: 4,
  },
  /** The light at the nib, gold, white at its heart (the mockup's 9-point blur and 2.4 core). */
  nibLight: '#E9C77C',
  nibCore: '#FFFFFF',
  nibRadius: 11,
  /** The falling dot of the jim, a drop of water, deeper than on the old water so it reads on paper. */
  waterDrop: {
    centre: { cx: 0.38, cy: 0.32, r: 0.8 },
    stops: [
      { at: 0, color: '#FFFFFF' },
      { at: 0.22, color: '#B5EEF5' },
      { at: 0.6, color: '#3FA7B5' },
      { at: 1, color: '#17606F' },
    ],
  },
  /**
   * The edge of the water that drinks the page (D139, 3: an edge of water on paper, not a circle;
   * D140, second round: a light that wins the paper, never a drawn contour). The mockup's opening
   * is a soft veil, clear to paper over the last 42 % of its ellipse: the page here is cut along
   * the edge's line and that band is drawn back over it, inward, in many weak strokes of the same
   * line (`wetFadeSteps`), from the widest and faintest to the narrowest and strongest.
   */
  wetEdge: {
    /** The band, inward from the line: a share of the opening, never more than `max` points. */
    band: { share: 0.42, max: 112 },
    /**
     * The paper fading into the water: `depth` is how far in a stroke reaches, as a share of the
     * band; `opacity` its own. Twenty of them, none worth more than a twentieth of the veil: six
     * stronger ones showed their stairs around the fountain on the warm black (owner's reading of
     * the plates, 10 December 2026), and twenty cost the same to draw as three.
     */
    fade: wetFadeSteps(20, 3),
    /** The water soaking the wet paper: a wide, weak tint under the fade; never a line. */
    soak: {
      color: { light: '#3FA7B5', dark: '#4FA9B8' },
      wide: { depth: 0.9, opacity: 0.06 },
      near: { depth: 0.5, opacity: 0.07 },
    },
  },
  /**
   * The shape of that edge: an ellipse wider than tall (the mockup's opening, 0.62 × 0.52 of the
   * width), irregular by five waves of the paper's fibres (`harmonics`: wave count, share of the
   * radius, phase), which creep a little as the water spreads (`creep`, radians over the opening).
   * `points`: how finely it is drawn. `from`: its size at the impact, in points. `growth`: the
   * edge's size follows the opening to this power, so that the page is seen drinking the drop at
   * 1.00 s, as the mockup's key picture shows it, before the water takes the screen.
   */
  wetShape: {
    aspect: 1.19,
    growth: 1.6,
    harmonics: [
      [3, 0.07, 0.4],
      [5, 0.045, 1.9],
      [8, 0.03, 4.1],
      [13, 0.018, 2.6],
      [21, 0.01, 5.3],
    ],
    creep: 0.9,
    points: 72,
    from: 8,
    margin: 12,
  },
  /** The iPhone the mockup draws (393 × 852); a screen under `compactHeight` is the small one. */
  design: { width: 393, height: 852, compactHeight: 740, smallestScale: 0.8 },
  /** The heart of the medallion, as a share of the screen's height (tall, small screen). */
  centreShare: { tall: 0.445, compact: 0.45 },
  /**
   * The medallion (the mockup's `R`, `lvl=2`): the tips of the rays, the scalloped rim (16 lobes
   * between `rimIn + lobeIn` and `rim + lobeOut`), the band of water from `band` to `rimIn` with two
   * gold ribbons crossing 16 times, the eight-pointed star of the mushaf and its inner circle.
   */
  medallion: {
    rays: 192,
    rim: 170,
    rimIn: 152,
    band: 136,
    star: 132,
    lobes: 16,
    lobeIn: 6,
    lobeOut: 9,
    rayCount: 32,
    rayFrom: 12,
    rayShort: 9,
    rayWidth: { long: 1.1, short: 0.8 },
    rayOpacity: 0.85,
    rayTip: { out: 3.5, size: 2.1 },
    rimLine: 0.7,
    rimLineOpacity: 0.7,
    ribbonCrossings: 16,
    ribbonAmplitude: 0.32,
    ribbonWidth: 2.2,
    ribbonSteps: 320,
    beadSize: 1.6,
    fieldLine: 1.4,
    starInner: 0.765,
    starOuterLine: { inset: 3, width: 1.6 },
    starInnerLine: { inset: 9, width: 0.7, opacity: 0.8 },
    heart: 0.69,
    heartOpacity: 0.95,
    heartLine: 0.6,
    heartLineOpacity: 0.7,
  },
  /**
   * The name in the medallion: 194 points wide, its middle (with its leaf, on the icon's canvas)
   * at the heart, 6 points low. The jim's drop falls `fall` points.
   */
  name: { width: 194, middle: { x: 486, y: 488 }, lower: 6 },
  /**
   * The gold rule of the page that follows the screen's corners, its inner hairline, and a small
   * eight-pointed star at the middle of each side (`fleuron`). The small screen has square corners.
   */
  frame: {
    inset: { tall: 14, compact: 10 },
    corner: { tall: 42, compact: 10 },
    band: 5,
    outer: 1.6,
    inner: 0.8,
    fleuron: 8,
    fleuronLine: 0.8,
  },
} as const;

/**
 * The notifications as the app shows them (D100, gen/notifications renders `settings.png` and
 * `ask.png`): a notification drawn as iOS does, its icon, corners and padding; the preview at the
 * top of Réglages › Notifications, the sky of its hour with the garden; the screen before the
 * system's alert, its garden and its panel.
 */
export const notificationShapes = {
  /** The notification: the app's icon at the leading edge, as the first launch draws it. */
  icon: voiceStoryLayout.notificationIcon,
  iconRadius: voiceStoryLayout.notificationIconRadius,
  padding: spacing.s3,
  gap: spacing.s3,
  radius: radius.m,
  /** The preview of the settings: its corners, the height of its sky above the notification. */
  previewRadius: radius.l,
  previewSky: 120,
  /** The garden of the preview: its width, as a share of the card, at the trailing side. */
  previewGardenShare: 0.62,
  /**
   * The screen before the alert (renders/ask.png): its side margin, narrower than a page's so the
   * title holds on one line; the notification a little further in; the garden's width as a share
   * of the room between them; the panel.
   */
  askMargin: spacing.s3,
  askTopInset: spacing.s1,
  askGardenShare: 1,
  askPanelRadius: radius.l,
  askPanelPadding: spacing.s5,
  askGap: spacing.s4,
} as const;

/**
 * The profile's canal (D134, maquette « La semaine au jardin », `proto/riviere.js` › `canal`): a
 * piece of the garden's stone channel seen from above, one slab per day, its water wider with the
 * pages of the day. Its stones, its sand and its four waters, by day and at night (the values of the
 * validated mockup); the water's light is `waterLight` and its glow `waterGlow`.
 */
export const canalColors = {
  light: {
    stone: '#EADFC9',
    stoneHigh: '#F6EEDD',
    stoneLow: '#CDBE9C',
    joint: 'rgba(120, 96, 60, 0.28)',
    sand: '#E2D3B3',
    sandLow: '#D6C39C',
    water1: '#8BE3EE',
    water2: '#4CB6C4',
    water3: '#2F93A2',
    water4: '#22788A',
    drop: '#FFFFFF',
  },
  dark: {
    stone: '#4A443B',
    stoneHigh: '#5C554A',
    stoneLow: '#332F29',
    joint: 'rgba(0, 0, 0, 0.35)',
    sand: '#3A342C',
    sandLow: '#2F2A23',
    water1: '#A6EEF6',
    water2: '#56C2CF',
    water3: '#2E8E9C',
    water4: '#1D6A78',
    drop: '#FFFFFF',
  },
} as const;

/** The canal's measures, in points, as the mockup draws it at 353 points wide. */
export const canalShape = {
  /** The channel from one bank to the other, and each bank's coping. */
  height: 28,
  coping: 4,
  /** Room above the channel for the gold star of the best day. */
  starRoom: 12,
  starReach: 5.6,
  /** The star's inner points, as a share of its outer radius (the eight-pointed star). */
  starInner: 0.74,
  starLift: 8,
  /** The water of a slab stays flat this far from its joints, then flows into the next. */
  slabInset: 6,
  /** The narrowest water of a day with a page, and how the width follows the pages. */
  minHalfWidth: 0.9,
  widthExponent: 1.15,
  /** The drop at the end of today's water, and the thread of the water under every day. */
  dropReach: 2.6,
  threadWidth: 1.3,
  /** Both ends fade into the paper over this share of the width: a piece of canal, not a gauge. */
  edgeFade: 0.05,
  /** The other slabs, under the paper, while a day is held. */
  dimOpacity: 0.62,
  /** The letters and pages of the other days while a day is held. */
  dimCaptionOpacity: 0.4,
  /** Space between the canal and its row of days. */
  captionGap: 7,
  /** How long the finger rests before a day is held without a slide. */
  holdMs: 180,
  /** A slide along the canal takes the day at once; a move across it is the page's scroll. */
  slideActivation: 6,
  scrollFail: 10,
} as const;

/** The pop-up button of a choice written as a title (`MenuPicker`, the profile's period, D134). */
export const menuPickerShape = {
  /** Between the title and its chevrons, and the chevrons' size (the mockup: 4 and 17 points). */
  chevronGap: 4,
  chevronSize: 13,
  /** The menu of the default implementation: under its title, its width, its column of checks. */
  gap: 4,
  minWidth: 220,
  checkWidth: 20,
} as const;

/**
 * The profile « La semaine au jardin » (D134, `proto/profil.css` of the validated mockup): its
 * rhythm between blocks, the garden's portrait, the words that light an element, the band of the
 * seven gardens.
 */
export const profileShapes = {
  /**
   * The name beside the settings button, as the mockup lays it (`.who`: 34 under the button's top,
   * 76 from the trailing edge, so the button keeps its own column).
   */
  nameTop: 34,
  nameEndRoom: 56,
  /** The portrait's box: the whole width, this share of it high (367 of 393, the mockup's `.hero`). */
  portraitHeightShare: 0.934,
  /**
   * The box rises under the name, as the mockup lays it (`.hero` 50 points under the bar's top,
   * the name at 38): its top is empty sky, the island sits in its lower part.
   */
  portraitRise: 58,
  /** How far the period's title rises into the foot of the portrait's box (its shadow, then sky). */
  portraitOverlap: 44,
  /** The mockup's rhythm: the canal under the sentence, the line under the canal, the figure… */
  canalTop: spacing.s5,
  dayLineTop: spacing.s3,
  sumTop: 26,
  sumBottom: 18,
  factsTop: spacing.s4,
  factsRowGap: 10,
  factsColumnGap: spacing.s4,
  sourceTop: 18,
  /** The gold rule of the source: its width, its opacity, the words' distance from it. */
  sourceRuleWidth: 2,
  sourceRuleOpacity: 0.7,
  sourceInset: 14,
  /** « Tes jardins » after the source, the band under its title, the switch under the band. */
  bandTop: 34,
  bandHeight: 176,
  bandHeightStacked: 236,
  bandGap: 5,
  stripWidth: 26,
  stripNumberBottom: 10,
  bandNoteTop: 10,
  showLevelTop: 22,
  /** The current garden's picture in its tile: wider than the tile, sunk at its foot. */
  bandPictureShare: 1.12,
  bandPictureSink: 0.14,
  /** The space between two words of the sentence of new things, laid out word by word. */
  wordSpace: 4,
  /** The first day: the canal under the words, the button under the canal. */
  firstCanalTop: 22,
  firstButtonTop: 18,
} as const;

/** The wash behind a touched word of the sentence of new things (`.story .nw.on`). */
export const profileColors = {
  wordWash: { light: 'rgba(243, 210, 122, 0.42)', dark: 'rgba(217, 164, 65, 0.28)' },
} as const;
