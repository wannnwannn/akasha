import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useLang } from '../../contexts/LangContext';

interface TagEditorProps {
  currentTags: string[];
  allTags: string[];
  onTagsChange: (tags: string[]) => void;
}

export const TagEditor = ({
  currentTags,
  allTags,
  onTagsChange,
}: TagEditorProps) => {
  const { t } = useLang();
  const [inputValue, setInputValue] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmedInput = inputValue.trim();

  const availableTags = allTags.filter(
    (tag) =>
      !currentTags.includes(tag) &&
      tag.toLowerCase().includes(inputValue.toLowerCase())
  );

  const addTag = (tag: string) => {
    const trimmed = tag.trim();
    if (trimmed && !currentTags.includes(trimmed)) {
      onTagsChange([...currentTags, trimmed]);
    }
    setInputValue('');
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  const removeTag = (tag: string) => {
    onTagsChange(currentTags.filter((item) => item !== tag));
  };

  const canCreateTag =
    trimmedInput.length > 0 &&
    !allTags.includes(trimmedInput) &&
    !currentTags.includes(trimmedInput);

  return (
    <div className="relative flex flex-col gap-2">
      {currentTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {currentTags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1.5 bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-main)] px-2.5 py-1 rounded-none text-xs font-medium normal-case not-italic"
            >
              {tag}
              <X
                size={12}
                className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                onClick={() => removeTag(tag)}
              />
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          placeholder={t('ajouter-ou-chercher-un-tag')}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onBlur={() => setShowDropdown(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag(inputValue);
            }
          }}
          className="w-full h-11 min-h-[44px] bg-[var(--glass-bg)] border border-[var(--card-border)] text-[var(--text-main)] text-sm font-medium rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[var(--primary)]/60 transition-colors placeholder:text-[var(--text-muted)]"
        />

        {showDropdown && (inputValue || availableTags.length > 0) && (
          <div
            className="absolute z-50 left-0 right-0 top-full mt-1.5 bg-[var(--panel-bg)] border border-[var(--card-border)] rounded-xl shadow-[0_8px_24px_var(--shadow-color)] overflow-hidden max-h-44 overflow-y-auto custom-scrollbar"
            onMouseDown={(e) => e.preventDefault()}
          >
            {canCreateTag && (
              <button
                type="button"
                className="w-full text-left px-3.5 py-2.5 text-xs text-[var(--primary-text)] hover:bg-[var(--glass-bg)] cursor-pointer font-semibold border-b border-[var(--card-border)] flex items-center gap-1.5"
                onClick={() => addTag(inputValue)}
              >
                <Plus size={12} /> {t('creer-le-tag')}: {trimmedInput}
              </button>
            )}

            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="w-full text-left px-3.5 py-2.5 text-xs text-[var(--text-main)] hover:bg-[var(--glass-bg)] cursor-pointer transition-colors"
                onClick={() => addTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};