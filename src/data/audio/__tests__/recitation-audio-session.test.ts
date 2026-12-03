import {
  INTERFACE_AUDIO_MODE,
  RECITATION_AUDIO_MODE,
  createRecitationAudioSession,
  type AudioModeForRecitations,
} from '../recitation-audio-session';

function fakeAudio(fails = false) {
  const modes: AudioModeForRecitations[] = [];
  const steps: string[] = [];
  return {
    modes,
    steps,
    module: {
      setAudioModeAsync: async (mode: AudioModeForRecitations) => {
        modes.push(mode);
        steps.push(mode === RECITATION_AUDIO_MODE ? 'recitation mode' : 'interface mode');
        if (fails) throw new Error('busy');
      },
      setIsAudioActiveAsync: async (active: boolean) => {
        steps.push(active ? 'active' : 'inactive');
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

  it('at the end, tells the other apps they may play again, then gives the session back', async () => {
    const audio = fakeAudio();
    const session = createRecitationAudioSession(() => audio.module);
    await session.claim();
    await session.release();
    // Deactivated in the recitation's own mode, so that iOS tells the music it may resume
    // (playing-audio.md › Let other apps know when your app finishes playing temporary audio).
    expect(audio.steps).toEqual(['recitation mode', 'inactive', 'interface mode', 'active']);
  });

  it('leaves the session alone when the microphone took it (D64)', async () => {
    const audio = fakeAudio();
    const session = createRecitationAudioSession(() => audio.module);
    await session.claim();
    await session.release({ notifyOthers: false });
    expect(audio.steps).toEqual(['recitation mode', 'interface mode']);
  });

  it('a refused deactivation still gives the session back', async () => {
    const audio = fakeAudio(true);
    const session = createRecitationAudioSession(() => audio.module);
    await session.claim();
    await expect(session.release()).resolves.toBeUndefined();
    expect(audio.steps.slice(1)).toEqual(['inactive', 'interface mode', 'active']);
  });
});
