import { useEffect, useRef } from 'react';
import type { Message } from '../../types';
import { MessageBubble } from './MessageBubble';

export interface ChatThreadProps {
  messages: Message[];
  senderId: string;
  playingMessageId: string | null;
  activeWordIndex: number | null;
  playbackErrorMessageId: string | null;
  onTogglePlay: (message: Message) => void;
  onRetrySend: (messageId: string) => void;
}

export function ChatThread({
  messages,
  senderId,
  playingMessageId,
  activeWordIndex,
  playbackErrorMessageId,
  onTogglePlay,
  onRetrySend,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  return (
    <div
      className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
      aria-label="Conversation"
    >
      {messages.map((msg) => (
        <MessageBubble
          key={msg.id}
          message={msg}
          isOwn={msg.senderId === senderId}
          isPlaying={playingMessageId === msg.id}
          activeWordIndex={playingMessageId === msg.id ? activeWordIndex : null}
          hasPlaybackError={playbackErrorMessageId === msg.id}
          onTogglePlay={onTogglePlay}
          onRetrySend={onRetrySend}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
