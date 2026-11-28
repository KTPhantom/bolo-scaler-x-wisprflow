import type { Message } from '../../../types';
import {
  type SpeakOptions,
  type Speaker,
  type SpeechResult,
} from '../types';
import { WebSpeechSpeaker } from '../webspeech/WebSpeechSpeaker';

const TTS_TIMEOUT_MS = 8000;

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export class ProxySpeaker implements Speaker {
  private readonly roomId: string;
  private readonly fallback = new WebSpeechSpeaker(true);

  constructor(roomId: string) {
    this.roomId = roomId;
  }

  async synthesize(opts: SpeakOptions): Promise<SpeechResult> {
    const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);

    try {
      const res = await fetch(`${apiBase}/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-room-id': this.roomId,
        },
        body: JSON.stringify({
          text: opts.text,
          language: opts.language,
          tone: opts.tone,
          voiceId: opts.voiceId,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return this.fallback.synthesize(opts);
      }

      const data = (await res.json()) as {
        audioBase64?: string;
        mime?: string;
        durationMs?: number;
        wordTimings?: Message['wordTimings'];
      };

      if (!data.audioBase64) {
        return this.fallback.synthesize(opts);
      }

      const blob = base64ToBlob(data.audioBase64, data.mime ?? 'audio/mpeg');
      return {
        audio: blob,
        durationMs: data.durationMs ?? 1500,
        wordTimings: data.wordTimings ?? null,
        degraded: false,
      };
    } catch {
      return this.fallback.synthesize(opts);
    } finally {
      clearTimeout(timer);
    }
  }

  async play(
    opts:
      | SpeakOptions
      | {
          audioUrl: string;
          onWordBoundary?: (wordIndex: number) => void;
          wordTimings?: SpeechResult['wordTimings'];
        }
  ): Promise<void> {
    if ('audioUrl' in opts) {
      return this.fallback.play(opts);
    }

    const result = await this.synthesize(opts);
    if (result.audio) {
      const url = URL.createObjectURL(result.audio);
      try {
        await this.fallback.play({
          audioUrl: url,
          wordTimings: result.wordTimings,
          onWordBoundary: opts.onWordBoundary,
        });
      } finally {
        URL.revokeObjectURL(url);
      }
      return;
    }

    return this.fallback.play(opts);
  }

  stop(): void {
    this.fallback.stop();
  }
}
