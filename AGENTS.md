# AGENTS.md — Bolo

Instructions for AI coding agents (Claude Code, Cursor, Codex, Bolt, Lovable) working in this repo. Read this file first, then `ARCHITECTURE.md`, `TECH_SPEC.md` and `IMPLEMENTATION_PLAN.md`.

## 1. What Bolo is

Bolo is a voice-first chat app for India. A person **speaks** a message in Hindi, Hinglish, Indian English or Tamil. Bolo turns it into clean text, suggests a **tone**, lets the sender confirm or change that tone, and sends text plus tone. The receiver reads the text, or taps play to hear it in a voice that carries the tone.

The one rule behind every decision: **voice is the main input, not a feature added on top.** If a change makes typing the primary path, it is wrong.

## 2. Commands

```bash
npm install          # install dependencies
npm run dev          # start dev server (Vite) on http://localhost:5173
npm run typecheck    # tsc --noEmit, must pass before any commit
npm run lint         # eslint, must pass before any commit
npm run test         # vitest unit tests
npm run build        # production build
```

Always run `typecheck`, `lint` and `test` before saying a task is done.

## 3. Stack (do not change without asking)

- React 18 + TypeScript (strict) + Vite
- Tailwind CSS (core utilities only)
- Zustand for client state
- Supabase for realtime messaging and audio storage (see `ARCHITECTURE.md`)
- One serverless proxy (`/api`) that holds all vendor API keys
- Voice vendors behind adapters: browser Web Speech API (default), Sarvam, ElevenLabs

## 4. Repo layout

```
src/
  app/            app shell, routes
  features/
    capture/      microphone + speech-to-text (STT) flow
    review/       review card: transcript edit, tone chips, preview
    chat/         thread, bubbles, send, receive
    playback/     tap-to-play, word highlight
  voice/
    adapters/     transcribe.ts, speak.ts (+ webspeech/, sarvam/, elevenlabs/)
    tone/         suggestTone.ts, toneProfiles.ts
  lib/            supabase client, utils, constants (strings, tones)
  types/          shared types (Message, Tone, Language)
api/              serverless proxy (stt, tts, tone)
docs/             the four planning docs
```

## 5. Hard rules

**Do**
- Keep every user-facing string in `src/lib/strings.ts`. Exact copy is specified in `TECH_SPEC.md` section 8.
- Call voice vendors only through `transcribe()` and `speak()` adapters.
- Make every failure state show its specified message. No silent failures, no blank screens.
- Keep the sender in control: nothing is sent until the user taps Send. Audio never autoplays.
- Keep tap targets at least 48px. Design for 390px width first.
- Write a unit test for every new function in `voice/tone/` and for every adapter.

**Do not**
- Never put an API key in client code, the repo, logs or screenshots. Keys live in server environment variables only.
- Never translate or "correct" a user's mixed-language sentence.
- Never auto-send, auto-play, or change the tone after the user confirmed it.
- Never add login, payments, group chats or any feature not in `IMPLEMENTATION_PLAN.md` without asking first.
- Never log message text or audio to the console in production builds.
- Never claim end-to-end encryption in UI copy or docs. It is a roadmap item (see `ARCHITECTURE.md` section 9).

## 6. Conventions

- File names: `kebab-case.ts` for modules, `PascalCase.tsx` for components.
- One component per file. Props typed with an interface named `<Component>Props`.
- Prefer small pure functions. Side effects live in adapters and hooks.
- Commits: `type(scope): message`, e.g. `feat(capture): add hold-to-speak button`.
- If a requirement is unclear, ask or write the assumption in the PR description. Do not guess silently.

## 7. Agent roles (for multi-agent workflows)

| Role | Owns | Does not touch |
|---|---|---|
| **Frontend agent** | `features/*`, `app/`, Tailwind styling, strings | adapters, `api/` |
| **Voice agent** | `voice/adapters`, `voice/tone`, browser-support fallbacks | UI layout |
| **Backend agent** | `api/` proxy, Supabase schema, storage rules | feature UI |
| **QA agent** | tests, the noise/accent/mixed-language test matrix, demo script | production code except to fix failing tests |

Hand off through the types in `src/types/` and the interfaces in `TECH_SPEC.md`. Do not edit another role's files without a note in the PR.

## 8. Definition of done

A task is done when:
1. It matches the acceptance test for its phase in `IMPLEMENTATION_PLAN.md`.
2. `typecheck`, `lint`, `test` pass.
3. Every failure state in scope shows its exact message.
4. The demo phrase flow still works end to end on a phone-sized screen.
5. No secrets, no leftover `console.log` of user content.

## 9. Demo phrase (use for every manual test)

> "Bhai kal ki meeting shaam 5 baje shift ho gayi, please jaldi confirm karna."

Expected: transcript matches, suggested tone is **Urgent**, receiver hears it faster than Neutral.
