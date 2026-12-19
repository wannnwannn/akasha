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
        className={`${className} flex items-center justify-center bg-[var(--bg-base)]`}
        aria-label={alt}
      >
        <BookOpen className="text-[var(--text-muted)]" size={32} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onLoad={() => setIsLoaded(true)}
      onError={() => setHasError(true)}
      className={`${className} transition-all duration-500 ease-in-out ${
        isLoaded ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
};