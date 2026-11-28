# ARCHITECTURE.md — Bolo

## 1. Goals and constraints

**Goal.** A working voice-first chat where speaking is the main input, the written text is always kept, and the sender's tone travels with it.

**Constraints**
- Built by a small team in a hackathon window: choose boring, fast-to-ship parts.
- Languages: Hindi, Indian English, Hinglish (mixed), Tamil.
- Must still demo when a vendor API fails or the browser lacks speech support.
- Vendor keys never reach the browser.
- No overclaiming on privacy (see section 9).

## 2. System overview

```mermaid
flowchart LR
  subgraph Client["Client (React PWA, mobile-first)"]
    CAP[Capture<br/>mic + live transcript]
    REV[Review card<br/>edit text, pick tone]
    TONE[Tone engine<br/>suggestTone]
    CHAT[Chat thread]
    PLAY[Playback<br/>tap to play, word highlight]
    ADP[Voice adapters<br/>transcribe / speak]
  end

  subgraph Edge["Serverless proxy (/api)"]
    STT[/stt/]
    TTS[/tts/]
    TON[/tone/]
  end

  subgraph Vendors
    WS[Browser Web Speech API]
    SAR[Sarvam STT/TTS]
    ELV[ElevenLabs TTS]
    LLM[LLM tone classifier]
  end

  subgraph Supabase
    RT[(Realtime channel per room)]
    DB[(Postgres: messages)]
    ST[(Storage: audio)]
  end

  CAP --> ADP --> WS
  ADP --> STT --> SAR
  CAP --> TONE --> REV
  TONE -.v1.-> TON --> LLM
  REV --> ADP
  ADP --> TTS --> ELV
  TTS --> SAR
  REV -->|Send| CHAT
  CHAT --> DB
  CHAT --> ST
  CHAT <--> RT
  RT --> PLAY
  ST --> PLAY
```

## 3. Components

| Component | Responsibility | Notes |
|---|---|---|
| **Capture** | Hold-to-speak, mic permission, live (interim) transcript, silence timeout, confidence per word | Calls `transcribe()` only |
| **Tone engine** | `suggestTone(text, meta)` returns one of six tones plus a reason | v0 keyword rules, v1 LLM via `/api/tone` |
| **Review card** | Editable transcript, tone chips, preview, Send / Speak again | The user-control gate: nothing leaves without Send |
| **Voice adapters** | One interface per capability, several implementations behind it | `transcribe(lang)`, `speak(text, tone)` |
| **Chat** | Thread UI, optimistic send, realtime receive | Supabase Realtime per room |
| **Playback** | Tap-to-play, never autoplay, word-level highlight | Uses stored audio if present, else `speechSynthesis` |
| **Proxy (`/api`)** | Holds vendor keys, rate limits, forwards STT/TTS/tone calls | Stateless, no message storage |
| **Supabase** | Realtime delivery, message rows, audio files | Row-level rules limit access to room members |

## 4. Sender flow

1. User holds the mic. Capture starts `transcribe(lang)`. Interim words stream into the UI.
2. User releases. Final transcript plus per-word confidence arrives.
3. Tone engine runs on the final text and returns a suggestion.
4. Review card opens. User can edit text, change tone, preview audio via `speak(text, tone)`.
5. User taps **Send**. Client:
   - generates the audio once (if the voice provider is not the browser) by calling `speak()`,
   - uploads the audio blob to Supabase Storage,
   - inserts the message row (text, tone, language, audio path, duration),
   - Realtime fans it out to the room.

Audio is generated **once, on the sender's side**, then reused by every viewer. This is the main cost control.

## 5. Receiver flow

1. Realtime event delivers the message row. Bubble renders text and tone badge immediately.
2. If an audio path exists, the play button shows duration. Nothing plays until tapped.
3. On tap: fetch audio from Storage and play, highlighting words by timing data. If audio is missing or fails, fall back to `speechSynthesis` using tone profile, and if that fails show "Couldn't play audio" and keep the text.

## 6. Provider strategy (tiers)

| Tier | Speech to text | Text to speech | Tone | When |
|---|---|---|---|---|
| **v0 (demo-safe)** | Browser Web Speech API | `speechSynthesis` with rate/pitch per tone | Keyword rules | Always available, zero cost |
| **v1 (quality)** | Sarvam speech-to-text for Indian languages and code-mixed speech | ElevenLabs or Sarvam text-to-speech | LLM classifier | Enable per user or per env flag |

Selection is a config value, not a code change. If the chosen provider errors or times out, the adapter falls back one tier and tells the UI via a `degraded: true` flag. Check current model names, language support and pricing in each vendor's docs before enabling v1.

## 7. Data and storage

- **messages** (Postgres): id, room_id, sender_id, text, language, tone, audio_path, duration_ms, word_timings (jsonb), avg_confidence, created_at.
- **rooms**: id, code (6 characters), created_at. Two people join by code.
- **audio** (Storage bucket, private): `rooms/{room_id}/{message_id}.mp3`, short-lived signed URLs.
- Prototype identity: a client-generated user id plus display name. No accounts.
- Retention: delete rooms and audio automatically after 7 days in the prototype.

Full field types are in `TECH_SPEC.md`.

## 8. Failure and degradation

| Failure | Behavior |
|---|---|
| Mic denied / `SpeechRecognition` missing | Show Chrome hint and the **Use demo phrase** button |
| Noise or confidence below 0.5 | Show noise message, keep partial text, offer Try again |
| Vendor STT error or timeout (over 6 s) | Fall back to browser STT, set `degraded` |
| Vendor TTS error or timeout (over 8 s) | Fall back to `speechSynthesis`, then to text only |
| Tone classifier error | Fall back to keyword rules, then Neutral |
| Realtime disconnect | Queue sends locally, retry with backoff, show "Reconnecting..." |

Exact strings live in `TECH_SPEC.md` section 8.

## 9. Privacy and security (honest version)

- **Not end-to-end encrypted in the prototype.** Messages pass through Supabase, and text sent for voice or tone goes to the proxy and then to the vendor.
- Vendors see the text they voice or classify. Check each vendor's data-retention terms and prefer zero-retention settings.
- Keys are server-side only. The proxy rate-limits per room and never stores message text.
- No voice cloning in the prototype: stock voices only. Cloning, if added later, must be the user's own voice, with explicit consent and verification.
- Roadmap to real E2EE: Signal protocol via an existing library (do not write custom crypto), with audio generated on the sender's device before encryption. Even then, the voice vendor still sees the text it voices, so the claim would be "encrypted between users", not "no third party ever sees it".

## 10. Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| Web app (PWA), not native | Fastest to build and demo on any phone | Weaker mic and background behavior than native |
| Supabase for realtime and storage | One service covers delivery, rows and files | Vendor lock-in, acceptable for a prototype |
| Adapters around every voice vendor | Swap providers, degrade gracefully | Slightly more code up front |
| User picks the final tone | The AI never decides intent for the sender | One extra tap per message |
| Tap-to-play, never autoplay | Respects public spaces, saves cost | Less "magic" in the demo |
| Generate audio once on send | Cuts cost, enables preview | Sender waits a moment before the message sends |
| Stand-alone app first | Controls the whole experience | Network effect is hard (see roadmap in `IMPLEMENTATION_PLAN.md`) |
