import { useLang } from '../../contexts/LangContext';

const TMDB_LOGO_URL =
  'https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg';

export const Footer = () => {
  const { t } = useLang();

  return (
    <footer className="w-full mt-auto pt-8 pb-6 px-4 text-center text-xs text-[var(--text-muted)] space-y-3">
      <p>
        © {new Date().getFullYear()} Akasha Tracker. {t('auth_copyright')}
      </p>
      <div className="flex justify-center items-center opacity-60 grayscale">
        <img
          src={TMDB_LOGO_URL}
          alt="TMDB"
          className="h-3"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      </div>
      <p className="opacity-70 text-[10px] max-w-md mx-auto">
        {t('tmdb_disclaimer')}
      </p>
      <a
        href="/legal.html"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block underline hover:text-[var(--text-main)] transition-colors"
      >
        {t('auth_legal')}
      </a>
    </footer>
  );
};