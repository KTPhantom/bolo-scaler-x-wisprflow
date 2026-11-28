import type { Tone } from '../../types';

export interface SpeechProfile {
  rate: number;
  pitch: number;
  volume: number;
}

export const TONE_PROFILES: Record<Tone, SpeechProfile> = {
  neutral: { rate: 1.0, pitch: 1.0, volume: 1.0 },
  warm: { rate: 0.95, pitch: 1.1, volume: 1.0 },
  playful: { rate: 1.1, pitch: 1.15, volume: 1.0 },
  serious: { rate: 0.9, pitch: 0.9, volume: 1.0 },
  urgent: { rate: 1.2, pitch: 1.05, volume: 1.0 },
  apologetic: { rate: 0.92, pitch: 0.95, volume: 0.9 },
};
