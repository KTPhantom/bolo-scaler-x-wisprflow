import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { generateRoomCode } from './utils';
import type { Language, Message, Tone } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

interface MessageRow {
  id: string;
  room_id: string;
  sender_id: string;
  text: string;
  language: Language;
  tone: Tone;
  audio_path: string | null;
  duration_ms: number;
  word_timings: Message['wordTimings'];
  avg_confidence: number;
  created_at: string;
}

function rowToMessage(row: MessageRow): Message {
  return {
    id: row.id,
    roomId: row.room_id,
    senderId: row.sender_id,
    text: row.text,
    language: row.language,
    tone: row.tone,
    audioPath: row.audio_path,
    durationMs: row.duration_ms,
    wordTimings: row.word_timings,
    avgConfidence: row.avg_confidence,
    createdAt: row.created_at,
    status: 'sent',
  };
}

export async function createRoom(): Promise<{ id: string; code: string }> {
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }
  const code = generateRoomCode();
  const { data, error } = await supabase
    .from('rooms')
    .insert({ code })
    .select('id, code')
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to create room');
  }
  return { id: data.id as string, code: data.code as string };
}

export async function joinRoomByCode(
  code: string
): Promise<{ id: string; code: string }> {
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }
  const normalized = code.trim().toUpperCase();
  const { data, error } = await supabase
    .from('rooms')
    .select('id, code')
    .eq('code', normalized)
    .single();
  if (error || !data) {
    throw new Error('Room not found');
  }
  return { id: data.id as string, code: data.code as string };
}

export async function fetchRoomMessages(roomId: string): Promise<Message[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });
  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to fetch messages');
  }
  return (data as MessageRow[]).map(rowToMessage);
}

export async function uploadRoomAudio(
  roomId: string,
  messageId: string,
  audio: Blob
): Promise<string | null> {
  if (!supabase) return null;
  const path = `rooms/${roomId}/${messageId}.mp3`;
  const { error } = await supabase.storage
    .from('audio')
    .upload(path, audio, { contentType: audio.type || 'audio/mpeg', upsert: true });
  if (error) {
    return null;
  }
  return path;
}

export async function getSignedAudioUrl(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from('audio')
    .createSignedUrl(path, 600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function insertMessageRow(msg: Message): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('messages').insert({
    id: msg.id,
    room_id: msg.roomId,
    sender_id: msg.senderId,
    text: msg.text,
    language: msg.language,
    tone: msg.tone,
    audio_path: msg.audioPath,
    duration_ms: msg.durationMs,
    word_timings: msg.wordTimings,
    avg_confidence: msg.avgConfidence,
    created_at: msg.createdAt,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export function subscribeToRoom(
  roomId: string,
  onInsert: (msg: Message) => void,
  onStatusChange: (status: 'connected' | 'reconnecting') => void
): () => void {
  if (!supabase) return () => {};
  const channel: RealtimeChannel = supabase
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        const row = payload.new as MessageRow;
        onInsert(rowToMessage(row));
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onStatusChange('connected');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onStatusChange('reconnecting');
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
