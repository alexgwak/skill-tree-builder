import { DEFAULT_FEEDBACK_SETTINGS, type FeedbackSettings } from './feedbackSettings';
import type { Cue } from './sounds';

/** One tone of a sound, with times in seconds from the sound's start. */
interface Note {
  frequency: number;
  /** Slides to this frequency by the end of the note. */
  to?: number;
  at: number;
  duration: number;
  wave?: OscillatorType;
}

/**
 * Each cue's sound, made in code with the Web Audio API, so there are no audio files.
 * Rising notes for progress, falling ones for re-locking, a low buzz for errors.
 */
const SOUNDS: Record<Cue, Note[]> = {
  unlock: [
    { frequency: 523, at: 0, duration: 0.1, wave: 'triangle' },
    { frequency: 784, at: 0.08, duration: 0.16, wave: 'triangle' },
  ],
  relock: [{ frequency: 440, to: 330, at: 0, duration: 0.18 }],
  cascade: [
    { frequency: 523, at: 0, duration: 0.1 },
    { frequency: 440, at: 0.09, duration: 0.1 },
    { frequency: 349, at: 0.18, duration: 0.18 },
  ],
  error: [
    { frequency: 150, at: 0, duration: 0.08, wave: 'square' },
    { frequency: 150, at: 0.12, duration: 0.1, wave: 'square' },
  ],
  create: [{ frequency: 660, at: 0, duration: 0.08 }],
  connect: [{ frequency: 587, to: 880, at: 0, duration: 0.12, wave: 'triangle' }],
  delete: [{ frequency: 330, to: 196, at: 0, duration: 0.16 }],
  treeComplete: [
    { frequency: 523, at: 0, duration: 0.12, wave: 'triangle' },
    { frequency: 659, at: 0.1, duration: 0.12, wave: 'triangle' },
    { frequency: 784, at: 0.2, duration: 0.12, wave: 'triangle' },
    { frequency: 1047, at: 0.3, duration: 0.35, wave: 'triangle' },
  ],
};

/** Each cue's vibration: on and off times in milliseconds. */
const VIBRATIONS: Record<Cue, number[]> = {
  unlock: [15],
  relock: [10, 40, 10],
  cascade: [10, 30, 10, 30, 10],
  error: [40, 30, 40],
  create: [10],
  connect: [10],
  delete: [20],
  treeComplete: [20, 40, 20, 40, 60],
};

/** How loud full volume is. Short synthesized tones are harsh at full gain. */
const MAX_GAIN = 0.3;
/** Gain can only ramp between values above zero; this one is silent. */
const SILENT = 0.0001;

/** What the service needs from the browser, so tests can stand in for it. */
export interface FeedbackPlatform {
  createAudioContext?: (() => AudioContext) | undefined;
  vibrate?: ((pattern: number[]) => boolean) | undefined;
}

/**
 * Desktop browsers may offer `navigator.vibrate` with nothing to vibrate, so vibration
 * counts as available only on touch screens, which are mostly phones and tablets.
 */
function canVibrate(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  );
}

function browserPlatform(): FeedbackPlatform {
  return {
    createAudioContext: typeof AudioContext === 'function' ? () => new AudioContext() : undefined,
    vibrate: canVibrate() ? (pattern) => navigator.vibrate(pattern) : undefined,
  };
}

export interface FeedbackService {
  /** Whether this device can vibrate. The haptics setting is hidden if it can't. */
  readonly canVibrate: boolean;
  configure: (settings: FeedbackSettings) => void;
  /** Plays a cue's sound and vibration, as far as the settings allow. */
  play: (cue: Cue) => void;
}

/**
 * Plays sounds and vibrations, outside React: components report events, and this only
 * makes noise. Sound and vibration always come with a visible change and an announcement,
 * so they are never the only signal.
 *
 * Browsers only let audio start after the user has interacted with the page. The audio
 * context is created on the first sound, which comes from a user action, such as turning
 * sound on, and is resumed if the browser suspended it.
 */
export function createFeedbackService(
  platform: FeedbackPlatform = browserPlatform(),
): FeedbackService {
  let settings = DEFAULT_FEEDBACK_SETTINGS;
  let context: AudioContext | null = null;

  const playSound = (notes: Note[]) => {
    context ??= platform.createAudioContext?.() ?? null;
    if (!context) {
      return;
    }
    if (context.state === 'suspended') {
      void context.resume();
    }
    const start = context.currentTime;
    const output = context.createGain();
    output.gain.value = settings.volume * MAX_GAIN;
    output.connect(context.destination);

    for (const { frequency, to, at, duration, wave = 'sine' } of notes) {
      const begin = start + at;
      const end = begin + duration;
      const oscillator = context.createOscillator();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, begin);
      if (to) {
        oscillator.frequency.exponentialRampToValueAtTime(to, end);
      }
      // A quick rise and a gentle fall, so notes don't click.
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(SILENT, begin);
      envelope.gain.exponentialRampToValueAtTime(1, begin + 0.01);
      envelope.gain.exponentialRampToValueAtTime(SILENT, end);
      oscillator.connect(envelope).connect(output);
      oscillator.start(begin);
      oscillator.stop(end + 0.02);
    }
  };

  return {
    canVibrate: platform.vibrate !== undefined,
    configure: (next) => {
      settings = next;
    },
    play: (cue) => {
      if (settings.sound && settings.volume > 0) {
        playSound(SOUNDS[cue]);
      }
      if (settings.haptics) {
        platform.vibrate?.(VIBRATIONS[cue]);
      }
    },
  };
}

/** The app's one feedback service. */
export const feedbackService = createFeedbackService();
