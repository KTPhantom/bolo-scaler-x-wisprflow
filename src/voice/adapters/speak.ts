import { LOCAL_ROOM_ID } from '../../lib/constants';
import { ProxySpeaker } from './sarvam/ProxySpeaker';
import type { Speaker } from './types';
import { WebSpeechSpeaker } from './webspeech/WebSpeechSpeaker';

export function getSpeaker(roomId = LOCAL_ROOM_ID): Speaker {
  const tier = import.meta.env.VITE_VOICE_TIER ?? 'v0';
  if (tier === 'v1') {
    return new ProxySpeaker(roomId);
  }
  return new WebSpeechSpeaker(false);
}
