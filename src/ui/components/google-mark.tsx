import Svg, { Path } from 'react-native-svg';

/** The four colours of Google's "G", fixed by its branding (they never follow the appearance). */
const GOOGLE_BLUE = '#4285F4';
const GOOGLE_GREEN = '#34A853';
const GOOGLE_YELLOW = '#FBBC05';
const GOOGLE_RED = '#EA4335';

export interface GoogleMarkProps {
  /** Width and height, in points: the size of the label's text. */
  size: number;
}

/**
 * Google's "G", in "Continuer avec Google" only: Google's sign-in branding asks for its logo, in
 * its colours, at the leading end of the button (as the account mockup draws it). It is a brand
 * mark, not an illustration; VoiceOver reads the button's label.
 */
export function GoogleMark({ size }: GoogleMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={GOOGLE_BLUE}
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z"
      />
      <Path
        fill={GOOGLE_GREEN}
        d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
      />
      <Path
        fill={GOOGLE_YELLOW}
        d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"
      />
      <Path
        fill={GOOGLE_RED}
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z"
      />
    </Svg>
  );
}
