import { LANGUAGE_LABELS } from '../../lib/strings';
import type { Language } from '../../types';

export interface LanguageChipsProps {
  selected: Language;
  disabled?: boolean;
  onSelect: (lang: Language) => void;
}

const LANGUAGES: Language[] = ['hinglish', 'hi', 'en', 'ta'];

export function LanguageChips({
  selected,
  disabled = false,
  onSelect,
}: LanguageChipsProps) {
  return (
    <div
      className="flex items-center justify-center gap-1.5"
      role="group"
      aria-label="Speech language"
    >
      {LANGUAGES.map((lang) => {
        const isSelected = lang === selected;
        return (
          <button
            key={lang}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(lang)}
            aria-pressed={isSelected}
            className={`min-h-[48px] rounded-full px-3.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50 ${
              isSelected
                ? 'bg-slate-900 text-white'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            {LANGUAGE_LABELS[lang]}
          </button>
        );
      })}
    </div>
  );
}
