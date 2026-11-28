# Bolo — Voice-first chat for India

> **Speak once. Tone stays.**

Bolo is a voice-first chat prototype built for the Scaler Hackathon. A person **speaks** a message in Hindi, Hinglish, Indian English, or Tamil. Bolo turns it into clean text, suggests a **tone**, lets the sender confirm or change that tone, and sends text + tone. The receiver reads the text, or taps play to hear it in a voice that carries the tone.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Open on a phone (Chrome on Android is the primary target). Use **"Use demo phrase"** if mic is unavailable.

## Demo phrase

> *Bhai kal ki meeting shaam 5 baje shift ho gayi, please jaldi confirm karna.*

Expected: transcript matches, suggested tone is **Urgent**, preview plays faster than Neutral.

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Start dev server on http://localhost:5173 |
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests |

## Setup — env vars

Copy `.env.example` to `.env.local` and fill in values:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Phase 4+ | Realtime two-device rooms |
| `VITE_SUPABASE_ANON_KEY` | Phase 4+ | Supabase auth |
| `VITE_VOICE_TIER` | No (default `v0`) | `v0` = browser only, `v1` = Sarvam + ElevenLabs |
| `VITE_API_BASE` | No (default `/api`) | Serverless proxy base URL |
| `SARVAM_API_KEY` | v1 only | Sarvam STT/TTS |
| `ELEVENLABS_API_KEY` | v1 only | ElevenLabs TTS |
| `LLM_API_KEY` | v1 only | OpenAI-compatible LLM for tone |
| `SUPABASE_SERVICE_ROLE_KEY` | Phase 4+ | Server-side Supabase |

## Two-device rooms (Phase 4)

1. Run the SQL in `supabase/schema.sql` on your Supabase project.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.
3. Tap the **Local demo** button in the top-right → **Create room** → share the 6-char code with the other device.

## Architecture summary

- **Phase 0–3 (complete):** Hold-to-speak, live transcript, tone suggestion (keyword rules), review card, all failure states, local demo with seed messages — a fully demoable prototype.
- **Phase 4:** Supabase Realtime for two-person rooms.
- **Phase 5:** Sarvam STT / ElevenLabs TTS via serverless proxy (`/api`).
- **Phase 6:** Polish, PWA install, demo rehearsal.

See [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`TECH_SPEC.md`](docs/TECH_SPEC.md) for the full spec.

## Project structure

```
src/
  app/              App shell
  features/
    capture/        Mic button, language chips, error states
    review/         Review card: edit, tone chips, preview, send
    chat/           Thread, message bubbles, play button
    room/           Room create/join modal
  voice/
    adapters/       transcribe.ts, speak.ts (WebSpeech + Sarvam/ElevenLabs)
    tone/           suggestTone.ts, toneProfiles.ts
  store/            Zustand global store (useBoloStore)
  lib/              supabase.ts, strings.ts, constants.ts, utils.ts
  types/            Message, Tone, Language, etc.
api/                Serverless proxy (stt.ts, tts.ts, tone.ts)
supabase/           schema.sql
```
