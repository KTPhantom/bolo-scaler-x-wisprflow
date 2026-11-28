export type Language = 'hinglish' | 'hi' | 'en' | 'ta';

export const LANGUAGE_CODES: Record<Language, string> = {
  hinglish: 'hi-IN', // default; Hindi recognizer, English words kept as spoken
  hi: 'hi-IN',
  en: 'en-IN',
  ta: 'ta-IN',
};

export type Tone =
  | 'neutral'
  | 'warm'
  | 'playful'
  | 'serious'
  | 'urgent'
  | 'apologetic';

export interface WordResult {
  text: string;
  confidence: number; // 0..1
  startMs?: number;
  endMs?: number;
  alternatives?: string[]; // up to 3
}

export interface Transcript {
  text: string;
  words: WordResult[];
  avgConfidence: number;
  language: Language;
  durationMs: number;
  degraded: boolean; // true if a fallback provider was used
}

export interface ToneSuggestion {
  tone: Tone;
  reason: string; // e.g. "Heard 'jaldi'"
  source: 'rules' | 'llm' | 'default';
}

export interface WordTiming {
  text: string;
  startMs: number;
  endMs: number;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  text: string;
  language: Language;
  tone: Tone;
  audioPath: string | null;
  durationMs: number;
  wordTimings: WordTiming[] | null;
  avgConfidence: number;
  createdAt: string; // ISO 8601
  status: 'sending' | 'sent' | 'failed';
}
