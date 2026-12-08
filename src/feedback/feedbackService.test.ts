import { describe, expect, it, vi } from 'vitest';
import { createFeedbackService } from './feedbackService';

/** Stands in for the Web Audio API, recording the tones it is asked to play. */
function fakeAudio(state: AudioContextState = 'running') {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const node = () => ({ connect: vi.fn((next: unknown) => next) });
  const gains: { gain: ReturnType<typeof param> }[] = [];
  const oscillators: { type: string; frequency: ReturnType<typeof param> }[] = [];
  const context = {
    state,
    currentTime: 0,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: () => {
      const gain = { ...node(), gain: param() };
      gains.push(gain);
      return gain;
    },
    createOscillator: () => {
      const oscillator = {
        ...node(),
        type: 'sine',
        frequency: param(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(oscillator);
      return oscillator;
    },
  };
  const createAudioContext = vi.fn(() => context as unknown as AudioContext);
  return { createAudioContext, context, gains, oscillators };
}

const ON = { sound: true, volume: 1, haptics: true };

describe('feedbackService', () => {
  it('plays nothing while sound and haptics are off, as they are at first', () => {
    const audio = fakeAudio();
    const vibrate = vi.fn(() => true);
    const service = createFeedbackService({
      createAudioContext: audio.createAudioContext,
      vibrate,
    });

    service.play('unlock');
    expect(audio.createAudioContext).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('plays each cue as its own tones, at the chosen volume', () => {
    const audio = fakeAudio();
    const service = createFeedbackService({ createAudioContext: audio.createAudioContext });
    service.configure({ ...ON, volume: 0.5 });

    service.play('unlock');
    expect(audio.oscillators.map((oscillator) => oscillator.type)).toEqual([
      'triangle',
      'triangle',
    ]);
    // The first gain is the cue's output, set from the volume.
    expect(audio.gains[0]?.gain.value).toBeCloseTo(0.15);

    service.play('treeComplete');
    expect(audio.oscillators).toHaveLength(6);
    // One audio context, made on the first sound and kept.
    expect(audio.createAudioContext).toHaveBeenCalledTimes(1);
  });

  it('resumes audio the browser has suspended', () => {
    const audio = fakeAudio('suspended');
    const service = createFeedbackService({ createAudioContext: audio.createAudioContext });
    service.configure(ON);
    service.play('error');
    expect(audio.context.resume).toHaveBeenCalled();
  });

  it('plays no sound at zero volume', () => {
    const audio = fakeAudio();
    const service = createFeedbackService({ createAudioContext: audio.createAudioContext });
    service.configure({ ...ON, volume: 0 });
    service.play('unlock');
    expect(audio.createAudioContext).not.toHaveBeenCalled();
  });

  it('vibrates with each cue’s own pattern', () => {
    const vibrate = vi.fn(() => true);
    const service = createFeedbackService({ vibrate });
    service.configure({ sound: false, volume: 1, haptics: true });

    service.play('error');
    service.play('unlock');
    expect(vibrate.mock.calls).toEqual([[[40, 30, 40]], [[15]]]);
  });

  it('knows whether the device can vibrate', () => {
    expect(createFeedbackService({ vibrate: () => true }).canVibrate).toBe(true);
    expect(createFeedbackService({}).canVibrate).toBe(false);
  });

  it('stays quiet where the browser has no Web Audio', () => {
    const service = createFeedbackService({});
    service.configure(ON);
    expect(() => service.play('unlock')).not.toThrow();
  });
});
