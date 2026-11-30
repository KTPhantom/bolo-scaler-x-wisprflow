# Bolo — Voice-first chat for India

> **Speak once. Tone stays.**

Bolo is a voice-first chat app built for the Scaler × WisprFlow Hackathon. A person **speaks** a message in Hindi, Hinglish, Indian English, or Tamil. Bolo turns it into clean text, suggests a **tone** (Urgent, Warm, Playful…), lets the sender confirm or change it, and sends text + tone. The receiver reads the text, or taps play to hear it in a voice that carries the tone.

---

## 🐳 Start with Docker (one command, no keys needed)

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Chrome.

> The app runs in browser-only mode (v0) by default — **no API keys required**. Voice input uses the browser's built-in Web Speech API. Tap **"Use demo phrase"** if mic is unavailable or you're on a non-Chrome browser.

---

## 💻 Local development

```bash
npm install
npm run dev        # http://localhost:5173
```

## Commands

| Command | Description |
|---|---|
| `docker compose up --build` | Build image and start on http://localhost:3000 |
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests (22 tests) |

---

## ⚙️ Environment variables

Copy `.env.example` → `.env.local` for local dev. **All variables are optional** — the app starts and runs fully in v0 mode without any of them set.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_VOICE_TIER` | No | `v0` | `v0` = browser only · `v1` = Sarvam + ElevenLabs |
| `VITE_API_BASE` | No | `/api` | Serverless proxy base URL |
| `VITE_SUPABASE_URL` | No | — | Two-device rooms (Phase 4) |
| `VITE_SUPABASE_ANON_KEY` | No | — | Two-device rooms (Phase 4) |
| `SARVAM_API_KEY` | v1 only | — | Sarvam STT/TTS (server-side) |
| `ELEVENLABS_API_KEY` | v1 only | — | ElevenLabs TTS (server-side) |
| `LLM_API_KEY` | v1 only | — | LLM tone classifier (server-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | Phase 4+ | — | Supabase admin (server-side) |

> Server-only keys (`SARVAM_API_KEY`, etc.) are **never** in client code or the git repo.

---

## Demo phrase

> *Bhai kal ki meeting shaam 5 baje shift ho gayi, please jaldi confirm karna.*

Expected: transcript matches, suggested tone is **Urgent**, preview plays faster than Neutral.

---

## Two-device rooms (Phase 4)

1. Create a Supabase project → run `supabase/schema.sql`
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`
3. Tap the **Local demo** button → **Create room** → share the 6-char code

---

## Project structure

```
src/
  app/              App shell
  features/
    capture/        Mic button, language chips, all error states
    review/         Review card: edit transcript, tone chips, preview, send
    chat/           Thread, message bubbles, word-highlighted playback
    room/           Room create/join modal (Phase 4)
  voice/
    adapters/       transcribe.ts + speak.ts (WebSpeech v0 / Sarvam+ElevenLabs v1)
    tone/           suggestTone.ts (keyword rules + LLM async), toneProfiles.ts
  store/            Zustand global state machine (useBoloStore.ts)
  lib/              supabase.ts, strings.ts, constants.ts, utils.ts
  types/            Message, Tone, Language, WordResult, Transcript…
api/                Serverless proxy: stt.ts, tts.ts, tone.ts (keys server-side only)
supabase/           schema.sql (Postgres tables + RLS + storage bucket)
Dockerfile          Multi-stage build (Node → nginx on port 3000)
docker-compose.yml  One-command startup
nginx.conf          SPA fallback config for nginx
```

---

## Architecture

See [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`TECH_SPEC.md`](TECH_SPEC.md) for the full design spec.

**Prototype phases:**
- ✅ Phase 0–3: Hold-to-speak, live transcript, tone suggestion, review card, all failure states, local demo
- 🔧 Phase 4: Supabase Realtime rooms (needs `VITE_SUPABASE_URL`)
- 🔧 Phase 5: Vendor voices via proxy (needs `VITE_VOICE_TIER=v1` + keys)
