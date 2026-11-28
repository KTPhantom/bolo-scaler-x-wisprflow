import { estimateWordTimings } from '../../../lib/utils';
import { LANGUAGE_CODES } from '../../../types';
import { TONE_PROFILES } from '../../tone/toneProfiles';
import {
  SpeakFailure,
  type SpeakOptions,
  type Speaker,
  type SpeechResult,
} from '../types';

export class WebSpeechSpeaker implements Speaker {
  private currentAudio: HTMLAudioElement | null = null;
  private wordTimers: ReturnType<typeof setTimeout>[] = [];
  private readonly degraded: boolean;

  constructor(degraded = false) {
    this.degraded = degraded;
  }

  async synthesize(opts: SpeakOptions): Promise<SpeechResult> {
    const profile = TONE_PROFILES[opts.tone];
    const wordTimings = estimateWordTimings(opts.text, profile.rate);
    const lastWord = wordTimings[wordTimings.length - 1];
    const durationMs = lastWord ? lastWord.endMs : 800;

    return {
      audio: null,
      durationMs,
      wordTimings,
      degraded: this.degraded,
    };
  }

  play(
    opts:
      | SpeakOptions
      | {
          audioUrl: string;
          onWordBoundary?: (wordIndex: number) => void;
          wordTimings?: SpeechResult['wordTimings'];
        }
  ): Promise<void> {
    this.stop();

    if ('audioUrl' in opts) {
      return this.playAudioUrl(opts.audioUrl, opts.wordTimings, opts.onWordBoundary);
    }

    return this.playSpeechSynthesis(opts);
  }

  stop(): void {
    this.clearWordTimers();
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private playAudioUrl(
    audioUrl: string,
    wordTimings?: SpeechResult['wordTimings'],
    onWordBoundary?: (wordIndex: number) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof Audio === 'undefined') {
        reject(new SpeakFailure('unsupported'));
        return;
      }
      const audio = new Audio(audioUrl);
      this.currentAudio = audio;

      if (wordTimings && onWordBoundary) {
        wordTimings.forEach((wt, idx) => {
          const timer = setTimeout(() => {
            onWordBoundary(idx);
          }, wt.startMs);
          this.wordTimers.push(timer);
        });
      }

      audio.onended = () => {
        this.clearWordTimers();
        this.currentAudio = null;
        resolve();
      };
      audio.onerror = () => {
        this.clearWordTimers();
        this.currentAudio = null;
        reject(new SpeakFailure('playback_failed'));
      };
      audio.play().catch(() => {
        this.clearWordTimers();
        this.currentAudio = null;
        reject(new SpeakFailure('playback_failed'));
      });
    });
  }

  private playSpeechSynthesis(opts: SpeakOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        typeof SpeechSynthesisUtterance === 'undefined'
      ) {
        reject(new SpeakFailure('unsupported'));
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const profile = TONE_PROFILES[opts.tone];
      const utterance = new SpeechSynthesisUtterance(opts.text);
      utterance.lang = LANGUAGE_CODES[opts.language];
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
      utterance.volume = profile.volume;

      const timings = estimateWordTimings(opts.text, profile.rate);
      if (opts.onWordBoundary) {
        const cb = opts.onWordBoundary;
        timings.forEach((wt, idx) => {
          const timer = setTimeout(() => cb(idx), wt.startMs);
          this.wordTimers.push(timer);
        });
      }

      utterance.onend = () => {
        this.clearWordTimers();
        resolve();
      };
      utterance.onerror = () => {
        this.clearWordTimers();
        reject(new SpeakFailure('playback_failed'));
      };

      try {
        synth.speak(utterance);
      } catch {
        this.clearWordTimers();
        reject(new SpeakFailure('playback_failed'));
      }
    });
  }

  private clearWordTimers(): void {
    for (const timer of this.wordTimers) {
      clearTimeout(timer);
    }
    this.wordTimers = [];
  }
}
