import { LOCAL_ROOM_ID } from '../../lib/constants';
import { SarvamTranscriber } from './sarvam/SarvamTranscriber';
import type { Transcriber } from './types';
import { WebSpeechTranscriber } from './webspeech/WebSpeechTranscriber';

export function getTranscriber(roomId = LOCAL_ROOM_ID): Transcriber {
  const tier = import.meta.env.VITE_VOICE_TIER ?? 'v0';
  if (tier === 'v1') {
    return new SarvamTranscriber(roomId);
  }
  return new WebSpeechTranscriber(false);
}
