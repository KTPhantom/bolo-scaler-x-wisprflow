import { describe, expect, it, vi } from 'vitest';
import { getSpeaker } from './speak';
import { ProxySpeaker } from './sarvam/ProxySpeaker';
import { WebSpeechSpeaker } from './webspeech/WebSpeechSpeaker';

describe('speak adapter', () => {
  it('returns WebSpeechSpeaker in default v0 tier', () => {
    const speaker = getSpeaker();
    expect(speaker).toBeInstanceOf(WebSpeechSpeaker);
  });

  it('synthesizes word timings and faster duration for urgent tone', async () => {
    const speaker = new WebSpeechSpeaker();
    const neutral = await speaker.synthesize({
      text: 'Please confirm this soon',
      language: 'en',
      tone: 'neutral',
    });
    const urgent = await speaker.synthesize({
      text: 'Please confirm this soon',
      language: 'en',
      tone: 'urgent',
    });

    expect(neutral.audio).toBeNull();
    expect(neutral.wordTimings).toHaveLength(4);
    expect(urgent.durationMs).toBeLessThan(neutral.durationMs);
  });

  it('falls back to WebSpeechSpeaker with degraded=true when /api/tts fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchMock);

    const speaker = new ProxySpeaker('room-1');
    const result = await speaker.synthesize({
      text: 'Hello there',
      language: 'en',
      tone: 'warm',
    });

    expect(result.degraded).toBe(true);
    expect(result.audio).toBeNull();
    expect(result.wordTimings).toHaveLength(2);

    vi.unstubAllGlobals();
  });
});
