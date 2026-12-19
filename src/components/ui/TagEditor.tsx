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
              className="flex items-center gap-1 bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 px-2 py-1 rounded-md text-xs font-bold"
            >
              {tag}
              <X
                size={12}
                className="cursor-pointer hover:text-red-500"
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
          className="w-full bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)] text-sm rounded-xl px-4 py-2 focus:outline-none focus:border-[var(--primary)] transition-all placeholder:text-[var(--text-muted)]"
        />

        {showDropdown && (inputValue || availableTags.length > 0) && (
          <div
            className="absolute z-50 left-0 right-0 top-full mt-1 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-xl shadow-2xl overflow-hidden max-h-40 overflow-y-auto custom-scrollbar"
            onMouseDown={(e) => e.preventDefault()}
          >
            {canCreateTag && (
              <button
                type="button"
                className="w-full text-left px-4 py-2 text-sm text-[var(--primary)] hover:bg-[var(--primary)]/10 cursor-pointer font-bold border-b border-[var(--border-color)]"
                onClick={() => addTag(inputValue)}
              >
                <Plus size={14} className="inline mr-1" /> {t('creer-le-tag')}:{' '}
                {trimmedInput}
              </button>
            )}

            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="w-full text-left px-4 py-2 text-sm text-[var(--text-main)] hover:bg-[var(--border-color)] cursor-pointer"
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