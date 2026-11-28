# IMPLEMENTATION_PLAN.md — Bolo

Build order for the Round 2 prototype. Each phase ends with a test you can run on a phone. Do not start a phase until the previous acceptance test passes.

> Timeline note: the hackathon listing says it runs until 13 Dec 2026, but your Round 2 deadline may be earlier. Check your dashboard, then count back from it. The phases below are sized in work blocks (about half a day each for one person), not calendar dates.

## Priorities

1. **Must have (the demo):** hold to speak, live transcript, review card with tone, send, receive, tap to play, all failure messages.
2. **Should have:** two real devices in one room, vendor voices (v1), word highlight.
3. **Could have:** polish, installable PWA, small analytics for the impact pilot.

Cut from the bottom if time runs short. Never cut the failure states: the evaluation weighs them heavily.

---

## Phase 0 — Setup (1 block)

**Tasks**
- Create Vite + React + TypeScript + Tailwind project, strict TS, ESLint, Vitest.
- Add `AGENTS.md` and the other docs under `docs/`.
- Add `src/lib/strings.ts` with every string from `TECH_SPEC.md` section 8.
- Add `src/types/` from `TECH_SPEC.md` section 2.
- Create `.env.example` (names only).
- Set up deploy (Vercel or Netlify) so every push gives a phone-testable URL.

**Acceptance:** `npm run dev` shows an empty mobile layout; the deployed URL opens on your phone; `typecheck`, `lint`, `test` pass.

---

## Phase 1 — Capture and live transcript (2 blocks)

**Tasks**
- `transcribe()` adapter, Web Speech implementation, with the typed errors.
- Hold-to-speak button with pulsing waveform and `listening` status.
- Language chips (Hinglish default, Hindi, English, Tamil) mapped to language codes.
- Interim words appear as the user speaks.
- Silence timeout (8 s) and max length (60 s).
- Per-word confidence and up to 3 alternatives stored.

**Acceptance:** speak the demo phrase on a phone in Chrome; words appear live; releasing the mic produces a final transcript object with `avgConfidence`.

---

## Phase 2 — Tone and the review card (2 blocks)

**Tasks**
- `suggestTone()` with the rules table and unit tests for every trigger and for the default.
- `toneProfiles.ts` with the speech profile table.
- Review card: editable transcript, six tone chips with the suggestion pre-selected, status line, Play preview, Send, Speak again.
- `speak()` adapter, `speechSynthesis` implementation using tone profiles.
- Amber underline for words below 0.6, tap for alternatives, tap-to-edit.

**Acceptance:** the demo phrase suggests **Urgent** and the preview plays faster than **Neutral**; changing the tone changes the preview; editing text works with the keyboard.

---

## Phase 3 — Chat thread and failure states (2 blocks)

**Tasks**
- Chat thread UI with bubbles, tone badges (text plus color), play button with duration.
- Seed messages from `TECH_SPEC.md` section 8.
- Local-only send first: Send adds a bubble; play uses `speechSynthesis` with word highlight.
- Implement every failure state with its exact copy: noise, wrong-language hint, no speech, mic denied or unsupported, playback failure.
- **Use demo phrase** button.

**Acceptance:** run the first eight rows of the test matrix (`TECH_SPEC.md` section 14) with the network on. Each failure shows its exact message and nothing crashes. This phase alone is a complete, demoable prototype. **Freeze a deployable build here.**

---

## Phase 4 — Two people, real delivery (2 blocks)

**Tasks**
- Supabase project: tables, RLS, private `audio` bucket, cleanup job.
- Room create/join by 6-character code, display name, client-generated user id.
- Realtime subscribe per room; optimistic send; failed-send retry.
- Reconnect handling with `net.reconnecting`.

**Acceptance:** two phones join the same room; a message spoken on one appears on the other within about 2 seconds with the right tone badge; airplane-mode test passes.

---

## Phase 5 — Vendor voices and the proxy (2 blocks)

**Tasks**
- Serverless proxy: `/api/stt`, `/api/tts`, `/api/tone` with rate limiting and timeouts. Keys only in server env vars.
- Sarvam STT adapter for better Hindi, Tamil and mixed speech.
- ElevenLabs or Sarvam TTS adapter; generate audio once on send, upload to Storage, store path and timings.
- Tone classifier via LLM with strict JSON output and fallback to rules.
- Provider fallback chain and the `degraded` flag.

**Acceptance:** with `VITE_VOICE_TIER=v1`, the demo phrase sends with vendor audio; blocking `/api/tts` falls back to `speechSynthesis` without losing the message; no key appears in the browser network tab or bundle.

---

## Phase 6 — Polish and demo prep (1–2 blocks)

**Tasks**
- Visual pass: spacing, 48 px targets, reduced-motion, contrast check.
- Performance budgets check on a mid-range Android phone.
- Install-to-home-screen manifest.
- Rehearse the demo script below three times, including one deliberate failure.
- Record a backup screen video in case live voice fails on stage.

**Acceptance:** the full demo script runs twice in a row with no surprises.

---

## Demo script (2 minutes)

1. **Problem (15 s).** "Text loses tone. Voice notes can't be searched or played in a meeting."
2. **Speak (30 s).** Hold the mic and say the demo phrase. Show live words.
3. **Review (20 s).** Show the transcript, the suggested **Urgent** tone, change it once, preview the audio.
4. **Send and receive (25 s).** Send. On the second phone, the text appears first; tap play and hear it.
5. **Failure (25 s).** Speak in noise or stay silent. Show the exact recovery message and the edit path.
6. **Close (5 s).** "You speak once. They choose to read or listen. The tone never gets lost."

## Pilot plan (for the impact claim)

Four weeks, about 100 users. Track, without storing content: share of messages sent by voice, time to send, how often users change the suggested tone, clarification messages per 100 chats compared with plain text, and week-four retention. Targets from the Impact submission: clarifications down 30%, send time under 15 seconds, 40% week-four retention. These are proposed targets, not results.

## Roadmap after the hackathon

1. **Distribution wedge:** shareable message cards (text plus tap-to-play audio) that can be sent through existing apps by link, so receivers do not need an account. This addresses the network-effect problem.
2. **Real E2EE** with the Signal protocol via an existing library, audio generated on the sender's device first.
3. **Own-voice cloning** with consent and verification.
4. **Business plan:** free for people, paid for businesses (support teams, sellers) who want expressive, searchable customer messages.

## Risk register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Web Speech handles Hinglish unevenly | High | Medium | Demo phrase button, Sarvam STT in Phase 5, show the wrong-language hint |
| Wrong tone suggestions feel fake | Medium | High | User always confirms; track override rate; improve rules, then LLM |
| Vendor API fails during the demo | Medium | High | Fallback chain, backup screen recording, rehearsed offline path |
| Safari/iOS speech support | Medium | Medium | Demo on Android Chrome; v1 STT via proxy for iOS later |
| Cost of TTS at scale | Medium | Medium | Generate once on send, cache, make voicing optional per message |
| Scope creep | High | High | Freeze at the end of Phase 3, list "could haves" last |
| Privacy overclaim | Low | High | Never say "end-to-end encrypted" until it is true |

## Definition of done for the prototype

- Phases 0–3 pass their acceptance tests (the minimum shippable demo).
- Phase 4 passes on two real phones, or a recorded video shows it.
- Every failure state from the test matrix shows its exact copy.
- No keys in the repo or bundle. Docs match the code.
