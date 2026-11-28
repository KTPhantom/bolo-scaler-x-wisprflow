import { create } from 'zustand';
import {
  CAPTURE_CONFIG,
  createSeedMessages,
  DEMO_PHRASE,
  LOCAL_ROOM_ID,
} from '../lib/constants';
import {
  createRoom,
  fetchRoomMessages,
  getSignedAudioUrl,
  insertMessageRow,
  isSupabaseConfigured,
  joinRoomByCode,
  subscribeToRoom,
  uploadRoomAudio,
} from '../lib/supabase';
import { estimateWordTimings, getOrCreateClientId, logEvent } from '../lib/utils';
import type {
  Language,
  Message,
  Tone,
  ToneSuggestion,
  Transcript,
} from '../types';
import { getSpeaker } from '../voice/adapters/speak';
import { getTranscriber } from '../voice/adapters/transcribe';
import {
  TranscriberFailure,
  type TranscribeError,
  type Transcriber,
} from '../voice/adapters/types';
import { suggestTone, suggestToneAsync } from '../voice/tone/suggestTone';
import { TONE_PROFILES } from '../voice/tone/toneProfiles';

export type CaptureState = 'idle' | 'listening' | 'processing' | 'error';

interface BoloState {
  senderId: string;
  displayName: string;
  roomId: string;
  roomCode: string | null;
  connectionState: 'local' | 'connected' | 'reconnecting';
  language: Language;

  captureState: CaptureState;
  interimText: string;
  captureError: TranscribeError | null;
  showWrongLangHint: boolean;

  transcript: Transcript | null;
  reviewOpen: boolean;
  editedText: string;
  selectedTone: Tone;
  toneSuggestion: ToneSuggestion | null;
  isPreviewPlaying: boolean;
  isSending: boolean;

  messages: Message[];
  playingMessageId: string | null;
  activeWordIndex: number | null;
  playbackErrorMessageId: string | null;

  setLanguage: (lang: Language) => void;
  setDisplayName: (name: string) => void;
  startCapture: () => void;
  stopCapture: () => Promise<void>;
  clearCaptureError: () => void;
  useDemoPhrase: () => void;

  setEditedText: (text: string) => void;
  replaceTranscriptWord: (wordIndex: number, replacement: string) => void;
  setSelectedTone: (tone: Tone) => void;
  playPreview: () => Promise<void>;
  stopPreview: () => void;
  speakAgain: () => void;
  sendMessage: () => Promise<void>;
  retrySendMessage: (messageId: string) => Promise<void>;

  togglePlayMessage: (message: Message) => Promise<void>;
  stopPlayback: () => void;

  createAndJoinRoom: () => Promise<string>;
  joinRoom: (code: string) => Promise<void>;
  leaveRoom: () => void;
}

let activeTranscriber: Transcriber | null = null;
let captureAbortController: AbortController | null = null;
let roomUnsubscribe: (() => void) | null = null;

function buildId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const initialSenderId = getOrCreateClientId();

export const useBoloStore = create<BoloState>((set, get) => ({
  senderId: initialSenderId,
  displayName: 'You',
  roomId: LOCAL_ROOM_ID,
  roomCode: null,
  connectionState: 'local',
  language: 'hinglish',

  captureState: 'idle',
  interimText: '',
  captureError: null,
  showWrongLangHint: false,

  transcript: null,
  reviewOpen: false,
  editedText: '',
  selectedTone: 'neutral',
  toneSuggestion: null,
  isPreviewPlaying: false,
  isSending: false,

  messages: createSeedMessages(initialSenderId),
  playingMessageId: null,
  activeWordIndex: null,
  playbackErrorMessageId: null,

  setLanguage: (language) => set({ language, showWrongLangHint: false }),
  setDisplayName: (displayName) => set({ displayName }),

  startCapture: () => {
    const state = get();
    if (state.captureState === 'listening') return;
    get().stopPlayback();

    captureAbortController?.abort();
    captureAbortController = new AbortController();
    const transcriber = getTranscriber(state.roomId);
    activeTranscriber = transcriber;

    set({
      captureState: 'listening',
      interimText: '',
      captureError: null,
      showWrongLangHint: false,
    });

    transcriber.start({
      language: state.language,
      onInterim: (partial) => {
        set({ interimText: partial });
      },
      signal: captureAbortController.signal,
      silenceTimeoutMs: CAPTURE_CONFIG.silenceTimeoutMs,
      maxDurationMs: CAPTURE_CONFIG.maxDurationMs,
    });
  },

  stopCapture: async () => {
    const state = get();
    if (state.captureState !== 'listening' || !activeTranscriber) return;

    set({ captureState: 'processing' });
    const transcriber = activeTranscriber;
    activeTranscriber = null;

    try {
      const transcript = await transcriber.stop();
      const unclearCount = transcript.words.filter(
        (w) => w.confidence < CAPTURE_CONFIG.unclearWordConfidenceThreshold
      ).length;
      const showWrongLangHint =
        transcript.words.length > 0 &&
        unclearCount / transcript.words.length >
          CAPTURE_CONFIG.wrongLangUnclearRatio;

      const initialSuggestion = suggestTone(transcript.text);

      logEvent('capture_complete', {
        language: transcript.language,
        durationMs: transcript.durationMs,
        degraded: transcript.degraded,
        tone: initialSuggestion.tone,
      });

      set({
        captureState: 'idle',
        interimText: '',
        transcript,
        editedText: transcript.text,
        selectedTone: initialSuggestion.tone,
        toneSuggestion: initialSuggestion,
        reviewOpen: true,
        showWrongLangHint,
      });

      // Optionally refine with v1 LLM tone classifier without overwriting if user already changed it
      void suggestToneAsync(transcript.text, transcript.language, state.roomId).then(
        (asyncSuggestion) => {
          const current = get();
          if (
            current.reviewOpen &&
            current.transcript === transcript &&
            current.selectedTone === initialSuggestion.tone &&
            asyncSuggestion.source === 'llm'
          ) {
            set({
              selectedTone: asyncSuggestion.tone,
              toneSuggestion: asyncSuggestion,
            });
          }
        }
      );
    } catch (err) {
      const code: TranscribeError =
        err instanceof TranscriberFailure ? err.code : 'unknown';
      logEvent('capture_error', {
        language: state.language,
        errorCode: code,
      });
      set({
        captureState: 'error',
        interimText: '',
        captureError: code,
      });
    }
  },

  clearCaptureError: () => set({ captureError: null, captureState: 'idle' }),

  useDemoPhrase: () => {
    const { language } = get();
    const words = DEMO_PHRASE.split(/\s+/).map((w) => ({
      text: w,
      confidence: 0.95,
    }));
    const transcript: Transcript = {
      text: DEMO_PHRASE,
      words,
      avgConfidence: 0.95,
      language,
      durationMs: 3200,
      degraded: false,
    };
    const suggestion = suggestTone(DEMO_PHRASE);
    set({
      captureState: 'idle',
      captureError: null,
      interimText: '',
      showWrongLangHint: false,
      transcript,
      editedText: DEMO_PHRASE,
      selectedTone: suggestion.tone,
      toneSuggestion: suggestion,
      reviewOpen: true,
    });
  },

  setEditedText: (editedText) => set({ editedText }),

  replaceTranscriptWord: (wordIndex, replacement) => {
    const { transcript, editedText } = get();
    if (!transcript) return;
    const updatedWords = transcript.words.map((w, idx) =>
      idx === wordIndex ? { ...w, text: replacement, confidence: 1 } : w
    );
    const currentTokens = editedText.trim().split(/\s+/);
    if (wordIndex < currentTokens.length) {
      currentTokens[wordIndex] = replacement;
    }
    const nextText =
      currentTokens.length > 0
        ? currentTokens.join(' ')
        : updatedWords.map((w) => w.text).join(' ');

    set({
      transcript: { ...transcript, words: updatedWords, text: nextText },
      editedText: nextText,
    });
  },

  setSelectedTone: (selectedTone) => set({ selectedTone }),

  playPreview: async () => {
    const { editedText, language, selectedTone, roomId, isPreviewPlaying } = get();
    const speaker = getSpeaker(roomId);
    if (isPreviewPlaying) {
      speaker.stop();
      set({ isPreviewPlaying: false });
      return;
    }

    const text = editedText.trim();
    if (!text) return;

    set({ isPreviewPlaying: true });
    try {
      await speaker.play({ text, language, tone: selectedTone });
    } catch {
      // Preview failure shouldn't block sending
    } finally {
      set({ isPreviewPlaying: false });
    }
  },

  stopPreview: () => {
    getSpeaker(get().roomId).stop();
    set({ isPreviewPlaying: false });
  },

  speakAgain: () => {
    get().stopPreview();
    set({
      reviewOpen: false,
      transcript: null,
      editedText: '',
      toneSuggestion: null,
      showWrongLangHint: false,
    });
  },

  sendMessage: async () => {
    const state = get();
    const text = state.editedText.trim();
    if (!text || state.isSending) return;

    get().stopPreview();
    set({ isSending: true });

    const messageId = buildId();
    const speaker = getSpeaker(state.roomId);
    const profile = TONE_PROFILES[state.selectedTone];
    let durationMs = estimateWordTimings(text, profile.rate).slice(-1)[0]?.endMs ?? 1200;
    let wordTimings = estimateWordTimings(text, profile.rate);
    let audioPath: string | null = null;

    try {
      const synth = await speaker.synthesize({
        text,
        language: state.language,
        tone: state.selectedTone,
      });
      durationMs = synth.durationMs;
      wordTimings = synth.wordTimings ?? wordTimings;

      if (synth.audio && isSupabaseConfigured() && state.roomId !== LOCAL_ROOM_ID) {
        audioPath = await uploadRoomAudio(state.roomId, messageId, synth.audio);
      }
    } catch {
      // Fallback already handled in speaker; proceed with text-only / speechSynthesis
    }

    const newMsg: Message = {
      id: messageId,
      roomId: state.roomId,
      senderId: state.senderId,
      text,
      language: state.language,
      tone: state.selectedTone,
      audioPath,
      durationMs,
      wordTimings,
      avgConfidence: state.transcript?.avgConfidence ?? 0.9,
      createdAt: new Date().toISOString(),
      status: isSupabaseConfigured() && state.roomId !== LOCAL_ROOM_ID ? 'sending' : 'sent',
    };

    set((prev) => ({
      messages: [...prev.messages, newMsg],
      reviewOpen: false,
      transcript: null,
      editedText: '',
      toneSuggestion: null,
      isSending: false,
      showWrongLangHint: false,
    }));

    logEvent('message_send', {
      language: newMsg.language,
      tone: newMsg.tone,
      durationMs: newMsg.durationMs,
    });

    if (isSupabaseConfigured() && state.roomId !== LOCAL_ROOM_ID) {
      try {
        await insertMessageRow(newMsg);
        set((prev) => ({
          messages: prev.messages.map((m) =>
            m.id === newMsg.id ? { ...m, status: 'sent' } : m
          ),
        }));
      } catch {
        set((prev) => ({
          messages: prev.messages.map((m) =>
            m.id === newMsg.id ? { ...m, status: 'failed' } : m
          ),
        }));
      }
    }
  },

  retrySendMessage: async (messageId) => {
    const msg = get().messages.find((m) => m.id === messageId);
    if (!msg) return;

    set((prev) => ({
      messages: prev.messages.map((m) =>
        m.id === messageId ? { ...m, status: 'sending' } : m
      ),
    }));

    try {
      await insertMessageRow(msg);
      set((prev) => ({
        messages: prev.messages.map((m) =>
          m.id === messageId ? { ...m, status: 'sent' } : m
        ),
      }));
    } catch {
      set((prev) => ({
        messages: prev.messages.map((m) =>
          m.id === messageId ? { ...m, status: 'failed' } : m
        ),
      }));
    }
  },

  togglePlayMessage: async (message) => {
    const state = get();
    const speaker = getSpeaker(state.roomId);

    if (state.playingMessageId === message.id) {
      speaker.stop();
      set({ playingMessageId: null, activeWordIndex: null });
      return;
    }

    speaker.stop();
    set({
      playingMessageId: message.id,
      activeWordIndex: 0,
      playbackErrorMessageId: null,
    });

    const onWordBoundary = (idx: number) => {
      if (get().playingMessageId === message.id) {
        set({ activeWordIndex: idx });
      }
    };

    try {
      if (message.audioPath && isSupabaseConfigured()) {
        const signedUrl = await getSignedAudioUrl(message.audioPath);
        if (signedUrl) {
          await speaker.play({
            audioUrl: signedUrl,
            wordTimings: message.wordTimings,
            onWordBoundary,
          });
          set({ playingMessageId: null, activeWordIndex: null });
          return;
        }
      }

      await speaker.play({
        text: message.text,
        language: message.language,
        tone: message.tone,
        onWordBoundary,
      });
      set({ playingMessageId: null, activeWordIndex: null });
    } catch {
      set({
        playingMessageId: null,
        activeWordIndex: null,
        playbackErrorMessageId: message.id,
      });
    }
  },

  stopPlayback: () => {
    getSpeaker(get().roomId).stop();
    set({ playingMessageId: null, activeWordIndex: null });
  },

  createAndJoinRoom: async () => {
    const room = await createRoom();
    roomUnsubscribe?.();
    set({
      roomId: room.id,
      roomCode: room.code,
      connectionState: 'connected',
      messages: [],
    });

    roomUnsubscribe = subscribeToRoom(
      room.id,
      (incoming) => {
        set((prev) => {
          if (prev.messages.some((m) => m.id === incoming.id)) return prev;
          return { messages: [...prev.messages, incoming] };
        });
      },
      (status) => set({ connectionState: status })
    );
    return room.code;
  },

  joinRoom: async (code) => {
    const room = await joinRoomByCode(code);
    roomUnsubscribe?.();
    const existing = await fetchRoomMessages(room.id);
    set({
      roomId: room.id,
      roomCode: room.code,
      connectionState: 'connected',
      messages: existing,
    });

    roomUnsubscribe = subscribeToRoom(
      room.id,
      (incoming) => {
        set((prev) => {
          if (prev.messages.some((m) => m.id === incoming.id)) return prev;
          return { messages: [...prev.messages, incoming] };
        });
      },
      (status) => set({ connectionState: status })
    );
  },

  leaveRoom: () => {
    roomUnsubscribe?.();
    roomUnsubscribe = null;
    set((prev) => ({
      roomId: LOCAL_ROOM_ID,
      roomCode: null,
      connectionState: 'local',
      messages: createSeedMessages(prev.senderId),
    }));
  },
}));
