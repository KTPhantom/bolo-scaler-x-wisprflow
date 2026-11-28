import type { Language, Tone, ToneSuggestion } from '../../types';

interface ToneRule {
  tone: Exclude<Tone, 'neutral'>;
  triggers: string[];
  emojis?: string[];
}

const TONE_RULES: ToneRule[] = [
  {
    tone: 'urgent',
    triggers: [
      'jaldi',
      'urgent',
      'asap',
      'abhi',
      'turant',
      'immediately',
      'right now',
    ],
  },
  {
    tone: 'apologetic',
    triggers: ['sorry yaar', 'sorry', 'maaf', 'maafi', 'my bad', 'माफ़'],
  },
  {
    tone: 'playful',
    triggers: ['haha', 'lol', 'hehe', 'just kidding', 'mazaak'],
    emojis: ['😂', '😜'],
  },
  {
    tone: 'warm',
    triggers: [
      'thank you',
      'thanks',
      'shukriya',
      'dhanyavaad',
      'nandri',
      'miss you',
      'love',
    ],
  },
  {
    tone: 'serious',
    triggers: [
      'important',
      'zaroori',
      'need to talk',
      'please note',
      'complaint',
    ],
  },
];

const VALID_TONES = new Set<Tone>([
  'neutral',
  'warm',
  'playful',
  'serious',
  'urgent',
  'apologetic',
]);

function normalizeForWordMatch(text: string): string {
  // Replace punctuation with spaces while preserving Unicode letters, marks, and numbers
  const stripped = text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ` ${stripped} `;
}

function hasAllCapsWord(text: string): boolean {
  const tokens = text.split(/\s+/);
  return tokens.some((token) => {
    const lettersOnly = token.replace(/[^A-Za-z]/g, '');
    return lettersOnly.length >= 2 && lettersOnly === lettersOnly.toUpperCase();
  });
}

export function suggestTone(text: string): ToneSuggestion {
  const trimmed = text.trim();
  if (!trimmed) {
    return { tone: 'neutral', reason: 'Default tone', source: 'default' };
  }

  const padded = normalizeForWordMatch(trimmed);

  for (const rule of TONE_RULES) {
    if (rule.emojis) {
      for (const emoji of rule.emojis) {
        if (trimmed.includes(emoji)) {
          return {
            tone: rule.tone,
            reason: `Heard '${emoji}'`,
            source: 'rules',
          };
        }
      }
    }

    for (const trigger of rule.triggers) {
      if (padded.includes(` ${trigger} `)) {
        return {
          tone: rule.tone,
          reason: `Heard '${trigger}'`,
          source: 'rules',
        };
      }
    }
  }

  if (trimmed.endsWith('!!')) {
    return {
      tone: 'urgent',
      reason: "Heard '!!'",
      source: 'rules',
    };
  }

  if (hasAllCapsWord(trimmed)) {
    return {
      tone: 'urgent',
      reason: "Heard 'CAPS'",
      source: 'rules',
    };
  }

  return {
    tone: 'neutral',
    reason: 'Default tone',
    source: 'default',
  };
}

export async function suggestToneAsync(
  text: string,
  language: Language,
  roomId: string
): Promise<ToneSuggestion> {
  const tier = import.meta.env.VITE_VOICE_TIER ?? 'v0';
  if (tier !== 'v1') {
    return suggestTone(text);
  }

  const apiBase = import.meta.env.VITE_API_BASE ?? '/api';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${apiBase}/tone`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-room-id': roomId,
      },
      body: JSON.stringify({ text, language }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return suggestTone(text);
    }
    const data = (await res.json()) as { tone?: unknown; reason?: unknown };
    if (
      typeof data.tone === 'string' &&
      VALID_TONES.has(data.tone as Tone)
    ) {
      return {
        tone: data.tone as Tone,
        reason:
          typeof data.reason === 'string' && data.reason.trim()
            ? data.reason
            : `Suggested ${data.tone}`,
        source: 'llm',
      };
    }
    return suggestTone(text);
  } catch {
    return suggestTone(text);
  } finally {
    clearTimeout(timeout);
  }
}
