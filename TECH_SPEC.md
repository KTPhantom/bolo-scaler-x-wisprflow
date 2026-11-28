# TECH_SPEC.md — Bolo

Precise behavior for the prototype. If this file and another doc disagree, this file wins.

## 1. Scope

In: hold-to-speak capture, live transcript, review card, tone suggestion and override, send, receive, tap-to-play, all failure states, two-person rooms.
Out: login, groups, payments, voice cloning, end-to-end encryption, push notifications, message editing after send.

## 2. Core types (`src/types/`)

```ts
export type Language = 'hinglish' | 'hi' | 'en' | 'ta';

export const LANGUAGE_CODES: Record<Language, string> = {
  hinglish: 'hi-IN', // default; Hindi recognizer, English words kept as spoken
  hi: 'hi-IN',
  en: 'en-IN',
  ta: 'ta-IN',
};

export type Tone =
  | 'neutral' | 'warm' | 'playful' | 'serious' | 'urgent' | 'apologetic';

export interface WordResult {
  text: string;
  confidence: number;   // 0..1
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
  degraded: boolean;     // true if a fallback provider was used
}

export interface ToneSuggestion {
  tone: Tone;
  reason: string;        // e.g. "Heard 'jaldi'"
  source: 'rules' | 'llm' | 'default';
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
  wordTimings: { text: string; startMs: number; endMs: number }[] | null;
  avgConfidence: number;
  createdAt: string;     // ISO 8601
  status: 'sending' | 'sent' | 'failed';
}
```

## 3. Adapter interfaces (`src/voice/adapters/`)

```ts
export interface TranscribeOptions {
  language: Language;
  onInterim: (partial: string) => void;
  signal: AbortSignal;
  silenceTimeoutMs: number; // 8000
  maxDurationMs: number;    // 60000
}

export type TranscribeError =
  | 'permission_denied' | 'unsupported' | 'no_speech'
  | 'noisy' | 'network' | 'unknown';

export interface Transcriber {
  start(opts: TranscribeOptions): void;
  stop(): Promise<Transcript>;       // resolves with final result
}

export interface SpeakOptions {
  text: string;
  language: Language;
  tone: Tone;
  voiceId?: string;
}

export interface SpeechResult {
  audio: Blob | null;          // null when played live via speechSynthesis
  durationMs: number;
  wordTimings: Message['wordTimings'];
  degraded: boolean;
}

export interface Speaker {
  synthesize(opts: SpeakOptions): Promise<SpeechResult>; // for send/preview
  play(opts: SpeakOptions | { audioUrl: string }): Promise<void>;
  stop(): void;
}

export function getTranscriber(): Transcriber; // picks provider by config, with fallback
export function getSpeaker(): Speaker;
```

Rules
- `getTranscriber()` and `getSpeaker()` read `VITE_VOICE_TIER` (`v0` or `v1`). On provider error or timeout, they fall back one tier and set `degraded`.
- Adapters never throw raw vendor errors. They map to `TranscribeError` or a typed `SpeakError`.

## 4. Tone specification

### 4.1 Suggestion rules (v0, `suggestTone.ts`)

Evaluate in order; first match wins. Lowercase the text, match whole words, ignore punctuation.

| Tone | Triggers (examples) |
|---|---|
| urgent | jaldi, urgent, asap, abhi, turant, immediately, "right now" |
| apologetic | sorry, maaf, maafi, "my bad", sorry yaar |
| playful | haha, lol, hehe, 😂, 😜, "just kidding", mazaak |
| warm | thanks, thank you, shukriya, dhanyavaad, nandri, love, miss you |
| serious | important, zaroori, "need to talk", "please note", complaint |
| neutral | default when nothing matches |

Output `reason` as `Heard '<trigger>'`. A message with a trailing `!!` or all caps word upgrades neutral to urgent.

v1: `POST /api/tone` returns one of the six labels as strict JSON. Any invalid output falls back to v0 rules.

### 4.2 Speech profile per tone (`toneProfiles.ts`)

Used for `speechSynthesis` (v0). Vendor voices (v1) use their own style controls where available.

| Tone | rate | pitch | volume |
|---|---|---|---|
| neutral | 1.0 | 1.0 | 1.0 |
| warm | 0.95 | 1.1 | 1.0 |
| playful | 1.1 | 1.15 | 1.0 |
| serious | 0.9 | 0.9 | 1.0 |
| urgent | 1.2 | 1.05 | 1.0 |
| apologetic | 0.92 | 0.95 | 0.9 |

### 4.3 Tone badge colors

neutral gray, warm saffron, playful pink, serious slate, urgent red, apologetic blue. Always show the tone **name** as text too. Never rely on color alone.

## 5. Capture and confidence thresholds

| Setting | Value |
|---|---|
| Max recording length | 60 s |
| Minimum useful speech | 0.5 s |
| Silence timeout (no speech) | 8 s |
| Noise / low confidence | `avgConfidence < 0.5` or empty result |
| Unclear word | `confidence < 0.6` (amber underline, tap for up to 3 alternatives) |
| Wrong-language hint | more than 50% of words below 0.6 |
| Interim updates | on |
| Alternatives requested | 3 |

## 6. Proxy API (`/api`)

All endpoints: JSON in/out except where noted, `x-room-id` header required, per-room rate limit 30 requests per minute, request timeout 8 s, no message text stored or logged.

### `POST /api/stt`
Request: `multipart/form-data` with `audio` (webm/ogg) and `language`.
Response `200`:
```json
{ "text": "string", "words": [{"text":"string","confidence":0.0,"startMs":0,"endMs":0}], "avgConfidence": 0.0, "durationMs": 0 }
```

### `POST /api/tts`
Request: `{ "text": "string", "language": "hinglish|hi|en|ta", "tone": "warm", "voiceId": "optional" }`
Response `200`: `{ "audioBase64": "string", "mime": "audio/mpeg", "durationMs": 0, "wordTimings": [...] | null }`

### `POST /api/tone`
Request: `{ "text": "string", "language": "string" }`
Response `200`: `{ "tone": "urgent", "reason": "string" }`

### Errors (all endpoints)
```json
{ "error": { "code": "rate_limited|upstream_timeout|upstream_error|bad_request", "message": "string" } }
```
HTTP: 400 bad_request, 429 rate_limited, 502 upstream_error, 504 upstream_timeout.

## 7. Data schema (Supabase / Postgres)

```sql
create table rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (char_length(code) = 6),
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  sender_id text not null,
  text text not null check (char_length(text) between 1 and 2000),
  language text not null check (language in ('hinglish','hi','en','ta')),
  tone text not null check (tone in ('neutral','warm','playful','serious','urgent','apologetic')),
  audio_path text,
  duration_ms int not null default 0,
  word_timings jsonb,
  avg_confidence real not null default 0,
  created_at timestamptz not null default now()
);

create index messages_room_created on messages (room_id, created_at);
```

- Row-level security on. Members can read and insert only for rooms they joined (match on room id carried in the session or a signed room token).
- Storage bucket `audio` is private. Reads use signed URLs valid for 10 minutes.
- Scheduled job deletes rooms older than 7 days (cascade removes messages) and their audio.

## 8. Exact UI copy (`src/lib/strings.ts`)

| Key | Text |
|---|---|
| `mic.label` | Hold to speak |
| `listening` | Listening... speak naturally, mixing languages is fine. |
| `review.title` | Review before sending |
| `review.status` | Got it, {seconds} seconds, {language}. Tone looks {tone}. Change it if that's not how you meant it. |
| `review.preview` | Play preview |
| `review.send` | Send |
| `review.again` | Speak again |
| `demo.button` | Use demo phrase |
| `err.noise` | Too much background noise. Move somewhere quieter or hold the phone closer, then try again. |
| `err.retry` | Try again |
| `err.wrongLang` | Sounded like a different language? Try Hindi, English or Tamil |
| `err.noSpeech` | I didn't hear anything. Hold the mic to try again. |
| `err.unsupported` | Voice input works best in Chrome. Allow the microphone or use the demo phrase. |
| `err.playback` | Couldn't play audio. |
| `net.reconnecting` | Reconnecting... |
| `send.failed` | Couldn't send. Tap to retry. |

Demo phrase: `Bhai kal ki meeting shaam 5 baje shift ho gayi, please jaldi confirm karna.`

Seed messages: outgoing `Kal milte hain?` (neutral); incoming `Haan, shaam 5 baje theek rahega. Thanks yaar!` (warm).

## 9. Browser and device support

| Platform | Speech to text | Notes |
|---|---|---|
| Chrome (Android, desktop) | Web Speech API | Primary target, needs mic permission and network |
| Safari / iOS | Limited or inconsistent | Use v1 STT via proxy or the demo phrase button |
| Firefox | Not supported | Show `err.unsupported` |

Test on a mid-range Android phone over a 4G connection. Design for 390 px width, scale up gracefully.

## 10. Performance budgets

| Metric | Target |
|---|---|
| First interim word after speech starts | under 1.5 s |
| Review card visible after release | under 500 ms |
| Send (v0) | under 1.5 s |
| Send (v1, includes TTS) | under 6 s |
| Tap-to-play start | under 1 s |
| JS bundle (gzipped) | under 250 kB |

## 11. Environment variables

Server only (never in client code, never committed):
`SARVAM_API_KEY`, `ELEVENLABS_API_KEY`, `LLM_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

Client (public by design):
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VOICE_TIER` (`v0` or `v1`), `VITE_API_BASE`

Provide `.env.example` with names only and empty values.

## 12. Accessibility

- Every message is readable as text; audio is optional.
- Buttons have text labels or `aria-label`. Tone is announced as text.
- Contrast ratio at least 4.5:1 for text. Tap targets at least 48 px.
- Respect `prefers-reduced-motion` (stop waveform pulse and slide-up animation).

## 13. Observability (no content)

Log only: event name, language, tone, durations, provider used, `degraded`, error code. Never log message text, transcripts or audio.

## 14. Test matrix

Run each row on v0 and v1. Record pass/fail and the transcript.

| Case | Input | Expected |
|---|---|---|
| Hinglish, quiet | Demo phrase | Text matches, tone urgent |
| Hindi | "मुझे माफ़ करना, मैं देर से पहुँचूँगा" | Devanagari text, tone apologetic if "माफ़" is matched, else neutral |
| English, Indian accent | "Can you please send the invoice by evening?" | Text matches, tone neutral |
| Tamil | "நாளை சந்திக்கலாம்" | Tamil text, neutral |
| Mixed Tamil and English | Tamil sentence with English nouns | English words stay English, nothing translated |
| Background noise (fan, street) | Demo phrase at 50% volume noise | Either correct text or `err.noise`, never garbage sent silently |
| Silence | No speech for 8 s | `err.noSpeech` |
| Mic denied | Block permission | `err.unsupported` plus demo button works |
| Offline TTS vendor | Block `/api/tts` | Falls back to `speechSynthesis`, message still sends |
| Realtime drop | Toggle airplane mode while sending | `net.reconnecting`, message sends on reconnect |
| Tone override | Change urgent to warm | Sent message carries warm, playback uses warm profile |
