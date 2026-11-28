import { CAPTURE_CONFIG } from '../../../lib/constants';
import type { Transcript, WordResult } from '../../../types';
import {
  TranscriberFailure,
  type TranscribeOptions,
  type Transcriber,
} from '../types';
import { WebSpeechTranscriber } from '../webspeech/WebSpeechTranscriber';

const STT_TIMEOUT_MS = 6000;

export class SarvamTranscriber implements Transcriber {
  private readonly roomId: string;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private opts: TranscribeOptions | null = null;
  private fallback: WebSpeechTranscriber | null = null;
  private startedAt = 0;

  constructor(roomId: string) {
    this.roomId = roomId;
  }

  start(opts: TranscribeOptions): void {
    this.opts = opts;
    this.chunks = [];
    this.startedAt = Date.now();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      this.activateFallback(opts);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (opts.signal.aborted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) this.chunks.push(e.data);
        };
        recorder.start(250);
        this.mediaRecorder = recorder;

        opts.signal.addEventListener(
          'abort',
          () => {
            if (recorder.state !== 'inactive') recorder.stop();
            stream.getTracks().forEach((t) => t.stop());
          },
          { once: true }
        );
      })
      .catch(() => {
        this.activateFallback(opts);
      });
  }

  async stop(): Promise<Transcript> {
    if (this.fallback) {
      return this.fallback.stop();
    }

    if (!this.opts) {
      throw new TranscriberFailure('unknown');
    }

    const blob = await this.finishRecording();
    if (!blob || blob.size === 0) {
      throw new TranscriberFailure('no_speech');
    }

    const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
    const form = new FormData();
    form.append('audio', blob, 'speech.webm');
    form.append('language', this.opts.language);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), STT_TIMEOUT_MS);

    try {
      const res = await fetch(`${apiBase}/stt`, {
        method: 'POST',
        headers: { 'x-room-id': this.roomId },
        body: form,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`STT HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        text?: string;
        words?: WordResult[];
        avgConfidence?: number;
        durationMs?: number;
      };

      const text = (data.text ?? '').trim();
      if (!text) {
        throw new TranscriberFailure('no_speech');
      }

      const words: WordResult[] =
        data.words && data.words.length > 0
          ? data.words
          : text.split(/\s+/).map((w) => ({ text: w, confidence: 0.9 }));

      const avgConfidence =
        typeof data.avgConfidence === 'number'
          ? data.avgConfidence
          : words.reduce((s, w) => s + w.confidence, 0) / words.length;

      if (avgConfidence < CAPTURE_CONFIG.noiseConfidenceThreshold) {
        throw new TranscriberFailure('noisy');
      }

      return {
        text,
        words,
        avgConfidence,
        language: this.opts.language,
        durationMs: data.durationMs ?? Date.now() - this.startedAt,
        degraded: false,
      };
    } catch (err) {
      if (err instanceof TranscriberFailure) {
        throw err;
      }
      // Fallback: cannot re-record audio already captured, so report network if proxy fails
      throw new TranscriberFailure('network');
    } finally {
      clearTimeout(timer);
    }
  }

  private activateFallback(opts: TranscribeOptions): void {
    this.fallback = new WebSpeechTranscriber(true);
    this.fallback.start(opts);
  }

  private finishRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const recorder = this.mediaRecorder;
      if (!recorder || recorder.state === 'inactive') {
        resolve(this.chunks.length > 0 ? new Blob(this.chunks) : null);
        return;
      }
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        resolve(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }));
      };
      recorder.stop();
    });
  }
}
