import {
  INTERFACE_AUDIO_MODE,
  RECITATION_AUDIO_MODE,
  createRecitationAudioSession,
  type AudioModeForRecitations,
} from '../recitation-audio-session';

function fakeAudio(fails = false) {
  const modes: AudioModeForRecitations[] = [];
  return {
    modes,
    module: {
      setAudioModeAsync: async (mode: AudioModeForRecitations) => {
        modes.push(mode);
        if (fails) throw new Error('busy');
      },
    },
  };
}

describe('the audio session of a recitation', () => {
  it('plays in the background, with the silent switch on, without mixing', () => {
    expect(RECITATION_AUDIO_MODE).toEqual({
      playsInSilentMode: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
      shouldPlayInBackground: true,
    });
  });

  it('is taken once, then given back to the interface sounds once', async () => {
    const audio = fakeAudio();
    const session = createRecitationAudioSession(() => audio.module);
    await session.claim();
    await session.claim();
    await session.release();
    await session.release();
    expect(audio.modes).toEqual([RECITATION_AUDIO_MODE, INTERFACE_AUDIO_MODE]);
  });

  it('a refused change of session is not an error', async () => {
    const audio = fakeAudio(true);
    const session = createRecitationAudioSession(() => audio.module);
    await expect(session.claim()).resolves.toBeUndefined();
  });
});
