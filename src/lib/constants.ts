import type { Message, Tone } from '../types';

export const CAPTURE_CONFIG = {
  maxDurationMs: 60_000,
  minUsefulSpeechMs: 500,
  silenceTimeoutMs: 8_000,
  noiseConfidenceThreshold: 0.5,
  unclearWordConfidenceThreshold: 0.6,
  wrongLangUnclearRatio: 0.5,
  maxAlternatives: 3,
} as const;

export const DEMO_PHRASE =
  'Bhai kal ki meeting shaam 5 baje shift ho gayi, please jaldi confirm karna.';

export const TONE_ORDER: Tone[] = [
  'neutral',
  'warm',
  'playful',
  'serious',
  'urgent',
  'apologetic',
];

export const TONE_BADGE_CLASSES: Record<
  Tone,
  { bg: string; text: string; border: string; activeBg: string }
> = {
  neutral: {
    bg: 'bg-slate-100',
    text: 'text-slate-800',
    border: 'border-slate-300',
    activeBg: 'bg-slate-800 text-white border-slate-800',
  },
  warm: {
    bg: 'bg-amber-100',
    text: 'text-amber-900',
    border: 'border-amber-300',
    activeBg: 'bg-amber-600 text-white border-amber-600',
  },
  playful: {
    bg: 'bg-pink-100',
    text: 'text-pink-900',
    border: 'border-pink-300',
    activeBg: 'bg-pink-600 text-white border-pink-600',
  },
  serious: {
    bg: 'bg-slate-200',
    text: 'text-slate-900',
    border: 'border-slate-400',
    activeBg: 'bg-slate-900 text-white border-slate-900',
  },
  urgent: {
    bg: 'bg-red-100',
    text: 'text-red-900',
    border: 'border-red-300',
    activeBg: 'bg-red-600 text-white border-red-600',
  },
  apologetic: {
    bg: 'bg-blue-100',
    text: 'text-blue-900',
    border: 'border-blue-300',
    activeBg: 'bg-blue-600 text-white border-blue-600',
  },
};

export const LOCAL_ROOM_ID = 'local-demo-room';

export function createSeedMessages(localSenderId: string): Message[] {
  const now = Date.now();
  return [
    {
      id: 'seed-1',
      roomId: LOCAL_ROOM_ID,
      senderId: localSenderId,
      text: 'Kal milte hain?',
      language: 'hinglish',
      tone: 'neutral',
      audioPath: null,
      durationMs: 1400,
      wordTimings: [
        { text: 'Kal', startMs: 0, endMs: 400 },
        { text: 'milte', startMs: 420, endMs: 850 },
        { text: 'hain?', startMs: 880, endMs: 1400 },
      ],
      avgConfidence: 0.94,
      createdAt: new Date(now - 120_000).toISOString(),
      status: 'sent',
    },
    {
      id: 'seed-2',
      roomId: LOCAL_ROOM_ID,
      senderId: 'peer-demo',
      text: 'Haan, shaam 5 baje theek rahega. Thanks yaar!',
      language: 'hinglish',
      tone: 'warm',
      audioPath: null,
      durationMs: 2800,
      wordTimings: [
        { text: 'Haan,', startMs: 0, endMs: 350 },
        { text: 'shaam', startMs: 370, endMs: 750 },
        { text: '5', startMs: 770, endMs: 1050 },
        { text: 'baje', startMs: 1070, endMs: 1400 },
        { text: 'theek', startMs: 1420, endMs: 1750 },
        { text: 'rahega.', startMs: 1770, endMs: 2150 },
        { text: 'Thanks', startMs: 2170, endMs: 2500 },
        { text: 'yaar!', startMs: 2520, endMs: 2800 },
      ],
      avgConfidence: 0.96,
      createdAt: new Date(now - 60_000).toISOString(),
      status: 'sent',
    },
  ];
}
