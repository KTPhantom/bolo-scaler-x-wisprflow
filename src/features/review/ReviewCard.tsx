import { useState } from 'react';
import { Mic, Play, Send, Square } from 'lucide-react';
import {
  CAPTURE_CONFIG,
  TONE_BADGE_CLASSES,
  TONE_ORDER,
} from '../../lib/constants';
import {
  APP_STRINGS,
  formatReviewStatus,
  STRINGS,
  TONE_LABELS,
} from '../../lib/strings';
import type { Language, Tone, ToneSuggestion, Transcript } from '../../types';

export interface ReviewCardProps {
  transcript: Transcript;
  editedText: string;
  selectedTone: Tone;
  toneSuggestion: ToneSuggestion | null;
  language: Language;
  showWrongLangHint: boolean;
  isPreviewPlaying: boolean;
  isSending: boolean;
  onChangeText: (text: string) => void;
  onReplaceWord: (wordIndex: number, replacement: string) => void;
  onSelectTone: (tone: Tone) => void;
  onTogglePreview: () => void;
  onSpeakAgain: () => void;
  onSend: () => void;
}

export function ReviewCard({
  transcript,
  editedText,
  selectedTone,
  toneSuggestion,
  language,
  showWrongLangHint,
  isPreviewPlaying,
  isSending,
  onChangeText,
  onReplaceWord,
  onSelectTone,
  onTogglePreview,
  onSpeakAgain,
  onSend,
}: ReviewCardProps) {
  const [activeAltWordIdx, setActiveAltWordIdx] = useState<number | null>(null);

  const unclearWords = transcript.words
    .map((word, index) => ({ word, index }))
    .filter(
      ({ word }) =>
        word.confidence < CAPTURE_CONFIG.unclearWordConfidenceThreshold &&
        word.alternatives &&
        word.alternatives.length > 0
    );

  const activeWord =
    activeAltWordIdx !== null ? transcript.words[activeAltWordIdx] : undefined;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-card-title"
    >
      <div className="w-full max-w-[390px] rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl">
        <div className="mb-2 flex items-center justify-between">
          <h2
            id="review-card-title"
            className="text-base font-bold text-slate-900"
          >
            {STRINGS['review.title']}
          </h2>
          {transcript.degraded && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
              {APP_STRINGS.degradedHint}
            </span>
          )}
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-600">
          {formatReviewStatus({
            seconds: transcript.durationMs / 1000,
            language,
            tone: selectedTone,
          })}
        </p>

        {showWrongLangHint && (
          <p
            role="status"
            className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950"
          >
            {STRINGS['err.wrongLang']}
          </p>
        )}

        {unclearWords.length > 0 && (
          <div className="mb-2">
            <p className="mb-1 text-[11px] text-slate-500">
              {APP_STRINGS.editHint}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {unclearWords.map(({ word, index }) => (
                <button
                  key={`${word.text}-${index}`}
                  type="button"
                  onClick={() =>
                    setActiveAltWordIdx(activeAltWordIdx === index ? null : index)
                  }
                  className="min-h-[48px] rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-medium text-slate-900 underline decoration-amber-500 decoration-2 underline-offset-4"
                >
                  {word.text}
                </button>
              ))}
            </div>
            {activeWord?.alternatives && activeAltWordIdx !== null && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-2">
                <span className="text-[11px] font-medium text-slate-600">
                  {APP_STRINGS.alternativesTitle}
                </span>
                {activeWord.alternatives.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    onClick={() => {
                      onReplaceWord(activeAltWordIdx, alt);
                      setActiveAltWordIdx(null);
                    }}
                    className="min-h-[48px] rounded-lg bg-white px-2.5 text-xs font-semibold text-slate-900 shadow-sm hover:bg-amber-50"
                  >
                    {alt}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <label htmlFor="review-transcript-input" className="sr-only">
          {STRINGS['review.title']}
        </label>
        <textarea
          id="review-transcript-input"
          rows={3}
          value={editedText}
          onChange={(e) => onChangeText(e.target.value)}
          className="w-full rounded-2xl border border-slate-300 bg-slate-50 p-3 text-[15px] leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
        />

        <div className="mt-3">
          {toneSuggestion && (
            <p className="mb-1.5 text-[11px] font-medium text-slate-500">
              Suggested: {TONE_LABELS[toneSuggestion.tone]} ({toneSuggestion.reason})
            </p>
          )}
          <div
            className="grid grid-cols-3 gap-1.5"
            role="radiogroup"
            aria-label="Message tone"
          >
            {TONE_ORDER.map((tone) => {
              const isSelected = tone === selectedTone;
              const style = TONE_BADGE_CLASSES[tone];
              return (
                <button
                  key={tone}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectTone(tone)}
                  className={`min-h-[48px] rounded-xl border px-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                    isSelected
                      ? style.activeBg
                      : `${style.bg} ${style.text} ${style.border}`
                  }`}
                >
                  {TONE_LABELS[tone]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onSpeakAgain}
            disabled={isSending}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>{STRINGS['review.again']}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePreview}
            disabled={!editedText.trim() || isSending}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 px-3 text-xs font-semibold text-slate-900 hover:bg-slate-200 disabled:opacity-50"
          >
            {isPreviewPlaying ? (
              <Square className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isPreviewPlaying ? APP_STRINGS.stopAudio : STRINGS['review.preview']}
            </span>
          </button>

          <button
            type="button"
            onClick={onSend}
            disabled={!editedText.trim() || isSending}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{isSending ? 'Sending...' : STRINGS['review.send']}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
