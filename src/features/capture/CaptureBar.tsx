import { AlertTriangle, Mic, Sparkles } from 'lucide-react';
import { STRINGS } from '../../lib/strings';
import type { CaptureState } from '../../store/useBoloStore';
import type { Language } from '../../types';
import type { TranscribeError } from '../../voice/adapters/types';
import { LanguageChips } from './LanguageChips';

export interface CaptureBarProps {
  language: Language;
  captureState: CaptureState;
  interimText: string;
  captureError: TranscribeError | null;
  onSelectLanguage: (lang: Language) => void;
  onStartCapture: () => void;
  onStopCapture: () => void;
  onClearError: () => void;
  onUseDemoPhrase: () => void;
}

function getErrorCopy(error: TranscribeError): string {
  switch (error) {
    case 'noisy':
      return STRINGS['err.noise'];
    case 'no_speech':
      return STRINGS['err.noSpeech'];
    case 'permission_denied':
    case 'unsupported':
    case 'network':
    case 'unknown':
      return STRINGS['err.unsupported'];
  }
}

export function CaptureBar({
  language,
  captureState,
  interimText,
  captureError,
  onSelectLanguage,
  onStartCapture,
  onStopCapture,
  onClearError,
  onUseDemoPhrase,
}: CaptureBarProps) {
  const isListening = captureState === 'listening';
  const isProcessing = captureState === 'processing';

  return (
    <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3">
      {captureError && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p className="flex-1 leading-snug">{getErrorCopy(captureError)}</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClearError}
              className="min-h-[48px] rounded-lg border border-amber-400 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100"
            >
              {STRINGS['err.retry']}
            </button>
            <button
              type="button"
              onClick={onUseDemoPhrase}
              className="min-h-[48px] rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {STRINGS['demo.button']}
            </button>
          </div>
        </div>
      )}

      {isListening && (
        <div className="mb-3 rounded-xl bg-slate-900 px-3.5 py-2.5 text-white">
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <span className="inline-block h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            <span>{STRINGS.listening}</span>
          </div>
          {interimText && (
            <p className="mt-1.5 text-sm font-medium leading-snug text-white">
              {interimText}
            </p>
          )}
        </div>
      )}

      <LanguageChips
        selected={language}
        disabled={isListening || isProcessing}
        onSelect={onSelectLanguage}
      />

      <div className="mt-3 flex items-center gap-2">
        <div className="relative flex-1">
          {isListening && (
            <span
              aria-hidden="true"
              className="animate-pulse-ring pointer-events-none absolute inset-0 rounded-2xl bg-red-500/30"
            />
          )}
          <button
            type="button"
            disabled={isProcessing}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onStartCapture();
            }}
            onPointerUp={() => {
              onStopCapture();
            }}
            onPointerCancel={() => {
              onStopCapture();
            }}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                onStartCapture();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                onStopCapture();
              }
            }}
            aria-label={STRINGS['mic.label']}
            className={`relative flex min-h-[56px] w-full select-none items-center justify-center gap-2.5 rounded-2xl px-4 text-base font-semibold shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-60 ${
              isListening
                ? 'bg-red-600 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800 active:bg-slate-700'
            }`}
          >
            <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {isListening
                ? 'Release to review'
                : isProcessing
                  ? 'Processing...'
                  : STRINGS['mic.label']}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onUseDemoPhrase}
          disabled={isListening || isProcessing}
          aria-label={STRINGS['demo.button']}
          title={STRINGS['demo.button']}
          className="inline-flex min-h-[56px] shrink-0 items-center gap-1.5 rounded-2xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <span className="hidden min-[360px]:inline">{STRINGS['demo.button']}</span>
        </button>
      </div>
    </div>
  );
}
