import { describe, expect, it } from 'vitest';
import { DEMO_PHRASE } from '../../lib/constants';
import { suggestTone } from './suggestTone';

describe('suggestTone', () => {
  it('suggests urgent for the demo phrase', () => {
    const res = suggestTone(DEMO_PHRASE);
    expect(res.tone).toBe('urgent');
    expect(res.reason).toBe("Heard 'jaldi'");
    expect(res.source).toBe('rules');
  });

  it('matches all urgent triggers', () => {
    for (const trigger of [
      'jaldi',
      'urgent',
      'asap',
      'abhi',
      'turant',
      'immediately',
      'right now',
    ]) {
      const res = suggestTone(`Please send this ${trigger}.`);
      expect(res.tone).toBe('urgent');
      expect(res.reason).toBe(`Heard '${trigger}'`);
    }
  });

  it('matches apologetic triggers including Devanagari maaf', () => {
    expect(suggestTone('Sorry yaar, late ho gaya').tone).toBe('apologetic');
    expect(suggestTone('Maaf karna bhai').tone).toBe('apologetic');
    expect(suggestTone('मुझे माफ़ करना, मैं देर से पहुँचूँगा').tone).toBe(
      'apologetic'
    );
  });

  it('matches playful triggers and emojis', () => {
    expect(suggestTone('Haha that was good').tone).toBe('playful');
    expect(suggestTone('Mazaak kar raha tha 😂').tone).toBe('playful');
    expect(suggestTone('Just kidding!').tone).toBe('playful');
  });

  it('matches warm triggers across Hindi, English, and Tamil', () => {
    expect(suggestTone('Thanks yaar!').tone).toBe('warm');
    expect(suggestTone('Shukriya bhai').tone).toBe('warm');
    expect(suggestTone('Nandri!').tone).toBe('warm');
  });

  it('matches serious triggers', () => {
    expect(suggestTone('This is zaroori, we need to talk').tone).toBe('serious');
    expect(suggestTone('Please note the new policy').tone).toBe('serious');
  });

  it('respects rule priority order (urgent beats warm)', () => {
    const res = suggestTone('Thanks, please send it jaldi');
    expect(res.tone).toBe('urgent');
    expect(res.reason).toBe("Heard 'jaldi'");
  });

  it('matches whole words only', () => {
    expect(suggestTone('I am in a lovely mood').tone).toBe('neutral');
  });

  it('upgrades neutral to urgent for trailing !! or ALL CAPS word', () => {
    expect(suggestTone('Call me back!!').tone).toBe('urgent');
    expect(suggestTone('Check the FILE before leaving').tone).toBe('urgent');
  });

  it('defaults to neutral when nothing matches', () => {
    const res = suggestTone('Can you please send the invoice by evening?');
    expect(res.tone).toBe('neutral');
    expect(res.source).toBe('default');
  });
});
