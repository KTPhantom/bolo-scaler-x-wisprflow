import { useState } from 'react';
import { Users, WifiOff } from 'lucide-react';
import { CaptureBar } from '../features/capture/CaptureBar';
import { ChatThread } from '../features/chat/ChatThread';
import { ReviewCard } from '../features/review/ReviewCard';
import { RoomModal } from '../features/room/RoomModal';
import { APP_STRINGS, STRINGS } from '../lib/strings';
import { useBoloStore } from '../store/useBoloStore';

export function App() {
  const [roomModalOpen, setRoomModalOpen] = useState(false);

  const {
    senderId,
    roomCode,
    connectionState,
    language,
    captureState,
    interimText,
    captureError,
    showWrongLangHint,
    transcript,
    reviewOpen,
    editedText,
    selectedTone,
    toneSuggestion,
    isPreviewPlaying,
    isSending,
    messages,
    playingMessageId,
    activeWordIndex,
    playbackErrorMessageId,
    setLanguage,
    startCapture,
    stopCapture,
    clearCaptureError,
    useDemoPhrase,
    setEditedText,
    replaceTranscriptWord,
    setSelectedTone,
    playPreview,
    speakAgain,
    sendMessage,
    retrySendMessage,
    togglePlayMessage,
    createAndJoinRoom,
    joinRoom,
    leaveRoom,
  } = useBoloStore();

  return (
    <div className="flex min-h-dvh w-full justify-center bg-slate-200 sm:py-4">
      <main className="flex h-dvh w-full max-w-[390px] flex-col overflow-hidden bg-slate-50 shadow-xl sm:h-[calc(100dvh-2rem)] sm:rounded-3xl sm:border sm:border-slate-300">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              {APP_STRINGS.appName}
            </h1>
            <p className="text-[11px] text-slate-500">{APP_STRINGS.tagline}</p>
          </div>

          <button
            type="button"
            onClick={() => setRoomModalOpen(true)}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <Users className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>{roomCode ?? APP_STRINGS.localRoomLabel}</span>
          </button>
        </header>

        {connectionState === 'reconnecting' && (
          <div
            role="status"
            className="flex items-center justify-center gap-1.5 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950"
          >
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{STRINGS['net.reconnecting']}</span>
          </div>
        )}

        <ChatThread
          messages={messages}
          senderId={senderId}
          playingMessageId={playingMessageId}
          activeWordIndex={activeWordIndex}
          playbackErrorMessageId={playbackErrorMessageId}
          onTogglePlay={togglePlayMessage}
          onRetrySend={retrySendMessage}
        />

        <CaptureBar
          language={language}
          captureState={captureState}
          interimText={interimText}
          captureError={captureError}
          onSelectLanguage={setLanguage}
          onStartCapture={startCapture}
          onStopCapture={stopCapture}
          onClearError={clearCaptureError}
          onUseDemoPhrase={useDemoPhrase}
        />

        {reviewOpen && transcript && (
          <ReviewCard
            transcript={transcript}
            editedText={editedText}
            selectedTone={selectedTone}
            toneSuggestion={toneSuggestion}
            language={language}
            showWrongLangHint={showWrongLangHint}
            isPreviewPlaying={isPreviewPlaying}
            isSending={isSending}
            onChangeText={setEditedText}
            onReplaceWord={replaceTranscriptWord}
            onSelectTone={setSelectedTone}
            onTogglePreview={playPreview}
            onSpeakAgain={speakAgain}
            onSend={sendMessage}
          />
        )}

        {roomModalOpen && (
          <RoomModal
            currentRoomCode={roomCode}
            onCreateRoom={createAndJoinRoom}
            onJoinRoom={joinRoom}
            onLeaveRoom={leaveRoom}
            onClose={() => setRoomModalOpen(false)}
          />
        )}
      </main>
    </div>
  );
}
