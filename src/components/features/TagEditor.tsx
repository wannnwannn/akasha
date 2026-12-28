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
              className="flex items-center gap-1.5 bg-[#1A1A1A] border border-[#2A2A2A] text-white px-2 py-0.5 rounded-sm text-[11px] font-semibold"
            >
              {tag}
              <X
                size={11}
                className="cursor-pointer text-[#8b8b93] hover:text-white transition-colors"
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
          className="w-full bg-[#0A0A0A] border border-[#222222] text-white text-xs rounded-sm px-3 py-2 focus:outline-none focus:border-[#444444] transition-colors placeholder:text-[#555555]"
        />

        {showDropdown && (inputValue || availableTags.length > 0) && (
          <div
            className="absolute z-50 left-0 right-0 top-full mt-1 bg-[#0D0D0D] border border-[#222222] rounded-sm shadow-2xl overflow-hidden max-h-40 overflow-y-auto custom-scrollbar"
            onMouseDown={(e) => e.preventDefault()}
          >
            {canCreateTag && (
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs text-white hover:bg-[#1A1A1A] cursor-pointer font-bold border-b border-[#222222] flex items-center gap-1.5"
                onClick={() => addTag(inputValue)}
              >
                <Plus size={12} /> {t('creer-le-tag')}: {trimmedInput}
              </button>
            )}

            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="w-full text-left px-3 py-2 text-xs text-[#a1a1aa] hover:bg-[#1A1A1A] hover:text-white cursor-pointer transition-colors"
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