import { CAPTURE_CONFIG } from '../../../lib/constants';
import { LANGUAGE_CODES, type Transcript, type WordResult } from '../../../types';
import {
  TranscriberFailure,
  type TranscribeError,
  type TranscribeOptions,
  type Transcriber,
} from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function mapSpeechError(errorCode: string): TranscribeError {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission_denied';
    case 'no-speech':
      return 'no_speech';
    case 'audio-capture':
      return 'noisy';
    case 'network':
      return 'network';
    default:
      return 'unknown';
  }
}

export class WebSpeechTranscriber implements Transcriber {
  private recognition: SpeechRecognitionInstance | null = null;
  private opts: TranscribeOptions | null = null;
  private startedAt = 0;
  private finalSegments: Array<{
    text: string;
    confidence: number;
    alternatives: string[];
  }> = [];
  private latestInterim = '';
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingError: TranscribeError | null = null;
  private resolveStop: ((transcript: Transcript) => void) | null = null;
  private rejectStop: ((err: TranscriberFailure) => void) | null = null;
  private ended = false;
  private readonly degraded: boolean;

  constructor(degraded = false) {
    this.degraded = degraded;
  }

  start(opts: TranscribeOptions): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.pendingError = 'unsupported';
      this.opts = opts;
      return;
    }

    this.opts = opts;
    this.startedAt = Date.now();
    this.finalSegments = [];
    this.latestInterim = '';
    this.pendingError = null;
    this.ended = false;

    const recognition = new Ctor();
    recognition.lang = LANGUAGE_CODES[opts.language];
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = CAPTURE_CONFIG.maxAlternatives;

    this.resetSilenceTimer();
    this.maxTimer = setTimeout(() => {
      this.recognition?.stop();
    }, opts.maxDurationMs);

    opts.signal.addEventListener(
      'abort',
      () => {
        this.cleanupTimers();
        recognition.abort();
      },
      { once: true }
    );

    recognition.onresult = (event) => {
      this.resetSilenceTimer();
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        const primary = result[0];
        if (!primary) continue;

        if (result.isFinal) {
          const alts: string[] = [];
          for (let a = 1; a < Math.min(result.length, 4); a++) {
            const altText = result[a]?.transcript.trim();
            if (altText && !alts.includes(altText)) {
              alts.push(altText);
            }
          }
          this.finalSegments.push({
            text: primary.transcript.trim(),
            confidence:
              typeof primary.confidence === 'number' && primary.confidence > 0
                ? primary.confidence
                : 0.85,
            alternatives: alts,
          });
        } else {
          interimChunk += primary.transcript;
        }
      }

      this.latestInterim = interimChunk.trim();
      const combined = [
        ...this.finalSegments.map((s) => s.text),
        this.latestInterim,
      ]
        .filter(Boolean)
        .join(' ');
      if (combined) {
        opts.onInterim(combined);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      this.pendingError = mapSpeechError(event.error);
      this.cleanupTimers();
      if (this.rejectStop) {
        const reject = this.rejectStop;
        this.clearStopHandlers();
        reject(new TranscriberFailure(this.pendingError));
      }
    };

    recognition.onend = () => {
      this.ended = true;
      this.cleanupTimers();
      if (this.resolveStop || this.rejectStop) {
        this.finalizeStop();
      }
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch {
      this.pendingError = 'unknown';
    }
  }

  stop(): Promise<Transcript> {
    if (this.pendingError) {
      const code = this.pendingError;
      this.pendingError = null;
      this.cleanupTimers();
      return Promise.reject(new TranscriberFailure(code));
    }

    if (!this.recognition || !this.opts) {
      return Promise.reject(new TranscriberFailure('unsupported'));
    }

    if (this.ended) {
      return new Promise((resolve, reject) => {
        this.resolveStop = resolve;
        this.rejectStop = reject;
        this.finalizeStop();
      });
    }

    return new Promise((resolve, reject) => {
      this.resolveStop = resolve;
      this.rejectStop = reject;
      try {
        this.recognition?.stop();
      } catch {
        this.finalizeStop();
      }
    });
  }

  private finalizeStop(): void {
    const resolve = this.resolveStop;
    const reject = this.rejectStop;
    this.clearStopHandlers();
    this.cleanupTimers();

    if (!resolve || !reject || !this.opts) return;

    if (this.pendingError) {
      reject(new TranscriberFailure(this.pendingError));
      return;
    }

    const durationMs = Math.max(0, Date.now() - this.startedAt);
    const segments = [...this.finalSegments];
    if (segments.length === 0 && this.latestInterim) {
      segments.push({
        text: this.latestInterim,
        confidence: 0.78,
        alternatives: [],
      });
    }

    const fullText = segments
      .map((s) => s.text)
      .filter(Boolean)
      .join(' ')
      .trim();

    if (!fullText) {
      reject(new TranscriberFailure('no_speech'));
      return;
    }

    const words: WordResult[] = [];
    for (const seg of segments) {
      const segWords = seg.text.split(/\s+/).filter(Boolean);
      const altWordsByIdx = seg.alternatives.map((alt) =>
        alt.split(/\s+/).filter(Boolean)
      );
      segWords.forEach((word, idx) => {
        const wordAlts = altWordsByIdx
          .map((altWords) => altWords[idx])
          .filter((w): w is string => Boolean(w) && w !== word)
          .slice(0, CAPTURE_CONFIG.maxAlternatives);
        words.push({
          text: word,
          confidence: seg.confidence,
          alternatives: wordAlts.length > 0 ? wordAlts : undefined,
        });
      });
    }

    const avgConfidence =
      words.length > 0
        ? words.reduce((sum, w) => sum + w.confidence, 0) / words.length
        : 0;

    if (avgConfidence < CAPTURE_CONFIG.noiseConfidenceThreshold) {
      reject(new TranscriberFailure('noisy'));
      return;
    }

    resolve({
      text: fullText,
      words,
      avgConfidence,
      language: this.opts.language,
      durationMs,
      degraded: this.degraded,
    });
  }

  private resetSilenceTimer(): void {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
    }
    if (!this.opts) return;
    this.silenceTimer = setTimeout(() => {
      if (this.finalSegments.length === 0 && !this.latestInterim) {
        this.pendingError = 'no_speech';
      }
      this.recognition?.stop();
    }, this.opts.silenceTimeoutMs);
  }

  private cleanupTimers(): void {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.maxTimer) {
      clearTimeout(this.maxTimer);
      this.maxTimer = null;
    }
  }

  private clearStopHandlers(): void {
    this.resolveStop = null;
    this.rejectStop = null;
  }
}
