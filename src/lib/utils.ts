import type { WordTiming } from '../types';

export function formatDuration(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function estimateWordTimings(text: string, rate = 1.0): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const baseMsPerWord = Math.round(360 / Math.max(0.5, rate));
  let cursor = 0;
  return words.map((word) => {
    const duration = Math.max(180, Math.round((word.length / 5) * baseMsPerWord));
    const timing: WordTiming = {
      text: word,
      startMs: cursor,
      endMs: cursor + duration,
    };
    cursor += duration + 30;
    return timing;
  });
}

export function getOrCreateClientId(): string {
  const key = 'bolo_client_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `user-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return `user-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)] ?? 'A';
  }
  return code;
}

export function logEvent(
  event: string,
  meta: Record<string, string | number | boolean | undefined>
): void {
  if (import.meta.env.DEV) {
    // Only non-content telemetry per TECH_SPEC.md section 13
    console.info(`[bolo:${event}]`, meta);
  }
}
