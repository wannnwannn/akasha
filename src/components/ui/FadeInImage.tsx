import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface FadeInImageProps {
  src: string;
  alt?: string;
  className?: string;
}

export const FadeInImage = ({ src, alt = '', className = '' }: FadeInImageProps) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-[var(--surface-3)]`}
        aria-label={alt}
      >
        <BookOpen className="text-[var(--text-faint)]" size={24} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onLoad={() => setIsLoaded(true)}
      onError={() => setHasError(true)}
      className={`${className} transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
      }`}
    />
  );
};