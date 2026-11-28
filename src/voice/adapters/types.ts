import type { Language, Message, Tone, Transcript } from '../../types';

export interface TranscribeOptions {
  language: Language;
  onInterim: (partial: string) => void;
  signal: AbortSignal;
  silenceTimeoutMs: number; // 8000
  maxDurationMs: number; // 60000
}

export type TranscribeError =
  | 'permission_denied'
  | 'unsupported'
  | 'no_speech'
  | 'noisy'
  | 'network'
  | 'unknown';

export class TranscriberFailure extends Error {
  readonly code: TranscribeError;

  constructor(code: TranscribeError, message?: string) {
    super(message ?? code);
    this.name = 'TranscriberFailure';
    this.code = code;
  }
}

export interface Transcriber {
  start(opts: TranscribeOptions): void;
  stop(): Promise<Transcript>; // resolves with final result
}

export interface SpeakOptions {
  text: string;
  language: Language;
  tone: Tone;
  voiceId?: string;
  onWordBoundary?: (wordIndex: number) => void;
}

export interface SpeechResult {
  audio: Blob | null; // null when played live via speechSynthesis
  durationMs: number;
  wordTimings: Message['wordTimings'];
  degraded: boolean;
}

export type SpeakErrorCode = 'unsupported' | 'network' | 'playback_failed';

export class SpeakFailure extends Error {
  readonly code: SpeakErrorCode;

  constructor(code: SpeakErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'SpeakFailure';
    this.code = code;
  }
}

export interface Speaker {
  synthesize(opts: SpeakOptions): Promise<SpeechResult>; // for send/preview
  play(
    opts:
      | SpeakOptions
      | { audioUrl: string; onWordBoundary?: (wordIndex: number) => void; wordTimings?: Message['wordTimings'] }
  ): Promise<void>;
  stop(): void;
}
