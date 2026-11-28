import type { Language, Tone } from '../types';

export const STRINGS = {
  'mic.label': 'Hold to speak',
  listening: 'Listening... speak naturally, mixing languages is fine.',
  'review.title': 'Review before sending',
  'review.status':
    "Got it, {seconds} seconds, {language}. Tone looks {tone}. Change it if that's not how you meant it.",
  'review.preview': 'Play preview',
  'review.send': 'Send',
  'review.again': 'Speak again',
  'demo.button': 'Use demo phrase',
  'err.noise':
    'Too much background noise. Move somewhere quieter or hold the phone closer, then try again.',
  'err.retry': 'Try again',
  'err.wrongLang':
    'Sounded like a different language? Try Hindi, English or Tamil',
  'err.noSpeech': "I didn't hear anything. Hold the mic to try again.",
  'err.unsupported':
    'Voice input works best in Chrome. Allow the microphone or use the demo phrase.',
  'err.playback': "Couldn't play audio.",
  'net.reconnecting': 'Reconnecting...',
  'send.failed': "Couldn't send. Tap to retry.",
} as const;

export const LANGUAGE_LABELS: Record<Language, string> = {
  hinglish: 'Hinglish',
  hi: 'Hindi',
  en: 'English',
  ta: 'Tamil',
};

export const TONE_LABELS: Record<Tone, string> = {
  neutral: 'Neutral',
  warm: 'Warm',
  playful: 'Playful',
  serious: 'Serious',
  urgent: 'Urgent',
  apologetic: 'Apologetic',
};

export const APP_STRINGS = {
  appName: 'Bolo',
  tagline: 'Speak once. Tone stays.',
  localRoomLabel: 'Local demo',
  roomJoinTitle: 'Two-person room',
  roomCreateBtn: 'Create room',
  roomJoinBtn: 'Join room',
  roomCodePlaceholder: '6-char code',
  namePlaceholder: 'Your name',
  roomLeaveBtn: 'Leave room',
  playAudio: 'Play',
  stopAudio: 'Stop',
  degradedHint: 'Using device voice fallback',
  editHint: 'Tap an underlined word for alternatives, or edit below.',
  alternativesTitle: 'Did you mean:',
  close: 'Close',
} as const;

export function formatReviewStatus(params: {
  seconds: number;
  language: Language;
  tone: Tone;
}): string {
  const sec = Math.max(1, Math.round(params.seconds));
  return STRINGS['review.status']
    .replace('{seconds}', String(sec))
    .replace('{language}', LANGUAGE_LABELS[params.language])
    .replace('{tone}', TONE_LABELS[params.tone]);
}
