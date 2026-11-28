import { describe, expect, it } from 'vitest';
import { TONE_ORDER } from '../../lib/constants';
import { TONE_PROFILES } from './toneProfiles';

describe('TONE_PROFILES', () => {
  it('defines profiles for all six tones', () => {
    for (const tone of TONE_ORDER) {
      expect(TONE_PROFILES[tone]).toBeDefined();
      expect(TONE_PROFILES[tone].rate).toBeGreaterThan(0);
      expect(TONE_PROFILES[tone].pitch).toBeGreaterThan(0);
      expect(TONE_PROFILES[tone].volume).toBeGreaterThan(0);
    }
  });

  it('speaks urgent faster than neutral', () => {
    expect(TONE_PROFILES.urgent.rate).toBeGreaterThan(TONE_PROFILES.neutral.rate);
  });
});
