import { AlertCircle, Pause, Play, RotateCw } from 'lucide-react';
import { TONE_BADGE_CLASSES } from '../../lib/constants';
import { APP_STRINGS, STRINGS, TONE_LABELS } from '../../lib/strings';
import { formatDuration } from '../../lib/utils';
import type { Message } from '../../types';

export interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  isPlaying: boolean;
  activeWordIndex: number | null;
  hasPlaybackError: boolean;
  onTogglePlay: (message: Message) => void;
  onRetrySend: (messageId: string) => void;
}

export function MessageBubble({
  message,
  isOwn,
  isPlaying,
  activeWordIndex,
  hasPlaybackError,
  onTogglePlay,
  onRetrySend,
}: MessageBubbleProps) {
  const badge = TONE_BADGE_CLASSES[message.tone];
  const words = message.text.split(/\s+/).filter(Boolean);

  return (
    <div
      className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
      data-testid={`message-${message.id}`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${
          isOwn
            ? 'rounded-br-sm bg-slate-900 text-white'
            : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text} ${badge.border}`}
          >
            {TONE_LABELS[message.tone]}
          </span>
          {message.status === 'sending' && (
            <span className="text-[11px] opacity-70">Sending...</span>
          )}
        </div>

        <p className="text-[15px] leading-relaxed">
          {words.map((word, idx) => {
            const isHighlighted = isPlaying && activeWordIndex === idx;
            return (
              <span
                key={`${message.id}-w-${idx}`}
                className={
                  isHighlighted
                    ? isOwn
                      ? 'rounded bg-amber-400 px-0.5 text-slate-950'
                      : 'rounded bg-amber-200 px-0.5 text-slate-950'
                    : undefined
                }
              >
                {word}
                {idx < words.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </p>

        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePlay(message)}
            aria-label={
              isPlaying
                ? `${APP_STRINGS.stopAudio} (${TONE_LABELS[message.tone]})`
                : `${APP_STRINGS.playAudio} (${TONE_LABELS[message.tone]})`
            }
            className={`inline-flex min-h-[48px] min-w-[48px] items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              isOwn
                ? 'bg-slate-800 text-white hover:bg-slate-700'
                : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
            }`}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isPlaying ? APP_STRINGS.stopAudio : APP_STRINGS.playAudio}</span>
            <span className="text-xs opacity-75">
              {formatDuration(message.durationMs)}
            </span>
          </button>
        </div>

        {hasPlaybackError && (
          <p
            role="status"
            className={`mt-2 flex items-center gap-1.5 text-xs ${
              isOwn ? 'text-red-300' : 'text-red-700'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{STRINGS['err.playback']}</span>
          </p>
        )}
      </div>

      {message.status === 'failed' && (
        <button
          type="button"
          onClick={() => onRetrySend(message.id)}
          className="mt-1 inline-flex min-h-[48px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-red-700 hover:bg-red-50"
        >
          <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{STRINGS['send.failed']}</span>
        </button>
      )}
    </div>
  );
}
