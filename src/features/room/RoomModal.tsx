import { useState } from 'react';
import { X } from 'lucide-react';
import { APP_STRINGS } from '../../lib/strings';
import { isSupabaseConfigured } from '../../lib/supabase';

export interface RoomModalProps {
  currentRoomCode: string | null;
  onCreateRoom: () => Promise<string>;
  onJoinRoom: (code: string) => Promise<void>;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function RoomModal({
  currentRoomCode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}: RoomModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const supabaseReady = isSupabaseConfigured();

  const handleCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      await onCreateRoom();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (codeInput.trim().length !== 6) {
      setError('Enter a 6-character room code');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onJoinRoom(codeInput.trim().toUpperCase());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-[360px] rounded-3xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="room-modal-title" className="text-base font-bold text-slate-900">
            {APP_STRINGS.roomJoinTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={APP_STRINGS.close}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!supabaseReady ? (
          <p className="rounded-xl bg-slate-100 p-3 text-xs leading-relaxed text-slate-700">
            Running in local demo mode. Add{' '}
            <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to enable
            two-device rooms.
          </p>
        ) : currentRoomCode ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-100 p-3 text-center">
              <p className="text-xs text-slate-600">Share this room code:</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-slate-900">
                {currentRoomCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onLeaveRoom();
                onClose();
              }}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {APP_STRINGS.roomLeaveBtn}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleCreate}
              className="min-h-[48px] w-full rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {APP_STRINGS.roomCreateBtn}
            </button>

            <form onSubmit={handleJoin} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder={APP_STRINGS.roomCodePlaceholder}
                aria-label={APP_STRINGS.roomCodePlaceholder}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-3 font-mono text-sm uppercase tracking-widest text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-slate-100 px-4 text-sm font-semibold text-slate-900 hover:bg-slate-200 disabled:opacity-50"
              >
                {APP_STRINGS.roomJoinBtn}
              </button>
            </form>

            {error && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {error}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
