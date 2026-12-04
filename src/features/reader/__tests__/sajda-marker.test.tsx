/**
 * The marker of a verse of prostration in the margin (D104): a gold diamond on the thread at the
 * line of the verse, the word « سجدة » under it, and its words for VoiceOver in each language.
 */

import { render, screen } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { SajdaMarker } from '../sajda-marker';

afterEach(resetDeviceConditions);

describe('the marker of a verse of prostration', () => {
  it('has the words « Verset de prosternation » for VoiceOver in French', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await render(<SajdaMarker verse={{ surah: 16, verse: 50 }} y={120} />);
    const marker = screen.getByTestId('sajda-marker-16-50');
    expect(marker.props.accessibilityLabel).toBe('Verset de prosternation');
    expect(screen.getByTestId('sajda-marker-16-50-glyph')).toHaveTextContent('سجدة');
  });

  it('has « Verse of prostration » for VoiceOver in English', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('en');
    await render(<SajdaMarker verse={{ surah: 16, verse: 50 }} y={120} />);
    expect(screen.getByTestId('sajda-marker-16-50').props.accessibilityLabel).toBe(
      'Verse of prostration',
    );
  });

  it('has « آية سجدة » for VoiceOver in Arabic, with the word in the margin', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('ar');
    await render(<SajdaMarker verse={{ surah: 16, verse: 50 }} y={120} />);
    expect(screen.getByTestId('sajda-marker-16-50').props.accessibilityLabel).toBe('آية سجدة');
    expect(screen.getByTestId('sajda-marker-16-50-glyph')).toHaveTextContent('سجدة');
  });

  it('never takes a touch: it is a label, not a button', async () => {
    await showLanguage('fr');
    await render(<SajdaMarker verse={{ surah: 16, verse: 50 }} y={120} />);
    const marker = screen.getByTestId('sajda-marker-16-50');
    expect(marker.props.pointerEvents).toBe('none');
    expect(marker.props.accessibilityRole).toBe('text');
  });
});
