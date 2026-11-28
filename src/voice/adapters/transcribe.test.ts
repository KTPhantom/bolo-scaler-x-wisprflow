import { afterEach, describe, expect, it } from 'vitest';
import { getTranscriber } from './transcribe';
import { TranscriberFailure } from './types';
import { WebSpeechTranscriber } from './webspeech/WebSpeechTranscriber';

describe('transcribe adapter', () => {
  afterEach(() => {
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    delete (window as unknown as { webkitSpeechRecognition?: unknown })
      .webkitSpeechRecognition;
  });

  it('returns WebSpeechTranscriber in default v0 tier', () => {
    const transcriber = getTranscriber();
    expect(transcriber).toBeInstanceOf(WebSpeechTranscriber);
  });

  it('rejects with unsupported when SpeechRecognition is missing', async () => {
    const transcriber = new WebSpeechTranscriber();
    const controller = new AbortController();
    transcriber.start({
      language: 'hinglish',
      onInterim: () => {},
      signal: controller.signal,
      silenceTimeoutMs: 8000,
      maxDurationMs: 60000,
    });

    await expect(transcriber.stop()).rejects.toThrowError(TranscriberFailure);
    await expect(transcriber.stop()).rejects.toMatchObject({
      code: 'unsupported',
    });
  });

  it('collects final transcript with confidence and alternatives', async () => {
    class MockSpeechRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult: ((ev: unknown) => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      onend: (() => void) | null = null;

      start() {
        this.onresult?.({
          resultIndex: 0,
          results: {
            length: 1,
            0: {
              isFinal: true,
              length: 2,
              0: { transcript: 'Kal milte hain', confidence: 0.92 },
              1: { transcript: 'Kal milte hai', confidence: 0.7 },
            },
          },
        });
      }

      stop() {
        this.onend?.();
      }

      abort() {}
    }

    (
      window as unknown as { SpeechRecognition: typeof MockSpeechRecognition }
    ).SpeechRecognition = MockSpeechRecognition;

    const transcriber = new WebSpeechTranscriber();
    const controller = new AbortController();
    transcriber.start({
      language: 'hinglish',
      onInterim: () => {},
      signal: controller.signal,
      silenceTimeoutMs: 8000,
      maxDurationMs: 60000,
    });

    const result = await transcriber.stop();
    expect(result.text).toBe('Kal milte hain');
    expect(result.avgConfidence).toBeCloseTo(0.92, 2);
    expect(result.words).toHaveLength(3);
    expect(result.words[2]?.alternatives).toEqual(['hai']);
    expect(result.degraded).toBe(false);
  });

  it('rejects with noisy when avgConfidence is below 0.5', async () => {
    class NoisyMockSpeechRecognition {
      onresult: ((ev: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        this.onresult?.({
          resultIndex: 0,
          results: {
            length: 1,
            0: {
              isFinal: true,
              length: 1,
              0: { transcript: 'mumble', confidence: 0.3 },
            },
          },
        });
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }

    (
      window as unknown as {
        SpeechRecognition: typeof NoisyMockSpeechRecognition;
      }
    ).SpeechRecognition = NoisyMockSpeechRecognition;

    const transcriber = new WebSpeechTranscriber();
    transcriber.start({
      language: 'hinglish',
      onInterim: () => {},
      signal: new AbortController().signal,
      silenceTimeoutMs: 8000,
      maxDurationMs: 60000,
    });

    await expect(transcriber.stop()).rejects.toMatchObject({ code: 'noisy' });
  });
});
