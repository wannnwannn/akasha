import { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  Clock,
  PlayCircle,
  Share,
} from 'lucide-react';
import type { DetailItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { revalidateMediaDetails } from '../../services/revalidate';
import { getNormalizedTotal } from '../../utils/progress';
import {
  getStatusColorClasses,
  mapStatusToLabel,
} from '../../utils/statusLabel';
import { TypeBadge } from '../ui/TypeBadge';
import { Button } from '../ui/Button';
import { AkashaLogo } from '../ui/AkashaLogo';
import { Footer } from '../layout/Footer';

interface SharedMediaScreenProps {
  item: DetailItem;
  onJoin: () => void;
  theme: string;
}

export const SharedMediaScreen = ({
  item,
  onJoin,
  theme,
}: SharedMediaScreenProps) => {
  const { lang, t } = useLang();
  const [localData, setLocalData] = useState<DetailItem>(item);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const checkAndRevalidate = async () => {
      const freshData = await revalidateMediaDetails(item, lang);
      if (!cancelled && freshData) {
        setLocalData((prev) => ({ ...prev, ...freshData } as DetailItem));
      }
    };

    void checkAndRevalidate();
    return () => {
      cancelled = true;
    };
  }, [item, lang]);

  const title = String(localData.title || '');
  const cover = 'cover' in localData ? localData.cover : localData.cover_url;
  const description = String(
    localData.description || t('description-en-cours-de-chargement')
  );
  const year = String(localData.year || t('annee-inconnue'));
  const prodStatusLabel = mapStatusToLabel(localData.prod_status, t);
  const statusColor = getStatusColorClasses(localData.prod_status);
  const normalizedTotal = getNormalizedTotal(localData);
  const source = String(localData.source || '');
  const type = String(localData.type || 'movie');

  return (
    <div
      className={`${theme} min-h-screen bg-[var(--bg-base)] flex flex-col p-4 sm:p-6 overflow-y-auto custom-scrollbar`}
    >
      <div className="flex-1 flex items-center justify-center">
        <div className="max-w-xl w-full bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden text-center animate-in fade-in zoom-in-95 duration-500">
          <h1 className="text-sm font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center justify-center gap-2 mb-6">
            <Share size={16} /> {t('on-vous-a-recommande-cette-oeuvre')}
          </h1>

          <div className="w-40 sm:w-48 aspect-[2/3] relative rounded-xl overflow-hidden shadow-2xl shadow-black/50 border border-[var(--border-color)] mx-auto mb-6">
            {cover ? (
              <img
                src={String(cover)}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <BookOpen
                className="text-[var(--text-muted)] m-auto h-full"
                size={40}
              />
            )}
            <div className="absolute top-2 left-2">
              <TypeBadge type={type} />
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-[var(--text-main)] mb-3 leading-tight tracking-tight">
            {title}
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            {type !== 'book' && (
              <span
                className={`text-[10px] uppercase tracking-widest font-black px-2.5 py-1 rounded-md ${statusColor}`}
              >
                {prodStatusLabel}
              </span>
            )}

            {(normalizedTotal || type !== 'book') && (
              <span className="text-xs font-bold text-[var(--text-main)] bg-[var(--bg-base)] px-3 py-1 rounded-md flex items-center gap-1.5 border border-[var(--border-color)]">
                {normalizedTotal
                  ? `${String(normalizedTotal)} ${
                      type === 'book'
                        ? t('pages_short')
                        : t('episodes_short')
                    }`
                  : `? ${t('episodes_short')}`}

                {type !== 'book' && localData.runtime && (
                  <span className="flex items-center gap-1 text-[var(--text-muted)] ml-1 border-l border-[var(--border-color)] pl-2">
                    <Clock size={12} /> {localData.runtime}m
                  </span>
                )}
              </span>
            )}

            <span className="text-xs font-bold text-[var(--text-muted)] bg-[var(--bg-base)] px-3 py-1 rounded-md border border-[var(--border-color)]">
              {year} • {source.toUpperCase()}
            </span>
          </div>

          {localData.creator && (
            <p className="text-sm font-bold text-[var(--primary)] mb-4">
              {t('par')} {String(localData.creator)}
            </p>
          )}

          {localData.genres &&
            Array.isArray(localData.genres) &&
            localData.genres.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 mb-4">
                {localData.genres.map((genre: string) => (
                  <span
                    key={String(genre)}
                    className="text-[10px] uppercase tracking-wider bg-[var(--panel-bg-alt)] text-[var(--text-main)] border border-[var(--border-color)] px-3 py-1 rounded-full font-bold"
                  >
                    {String(genre)}
                  </span>
                ))}
              </div>
            )}

          <div className="flex flex-wrap justify-center gap-2 mb-6">
            <button
              type="button"
              onClick={() =>
                window.open(
                  `https://www.google.com/search?q=${encodeURIComponent(
                    title + ' trailer'
                  )}`,
                  '_blank'
                )
              }
              className="flex items-center gap-1.5 text-xs font-bold bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-[var(--text-main)] px-3 py-2 rounded-lg transition-colors shadow-sm"
            >
              <PlayCircle size={14} /> {t('bande-annonce')}
            </button>

            <button
              type="button"
              onClick={() =>
                window.open(
                  `https://www.google.com/search?q=${encodeURIComponent(
                    title + ' date de sortie'
                  )}`,
                  '_blank'
                )
              }
              className="flex items-center gap-1.5 text-xs font-bold bg-[var(--bg-base)] border border-[var(--border-color)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-[var(--text-main)] px-3 py-2 rounded-lg transition-colors shadow-sm"
            >
              <CalendarIcon size={14} /> {t('date-de-sortie')}
            </button>
          </div>

          <div className="mb-8 bg-[var(--bg-base)] p-4 rounded-xl border border-[var(--border-color)] text-left">
            <div
              className={`text-sm text-[var(--text-muted)] leading-relaxed ${
                !showFullDesc ? 'line-clamp-4' : ''
              }`}
            >
              {description}
            </div>
            {description.length > 200 && (
              <button
                type="button"
                onClick={() => setShowFullDesc((v) => !v)}
                className="text-xs font-bold text-[var(--primary)] hover:text-[var(--primary-hover)] mt-2 transition-colors"
              >
                {showFullDesc ? t('voir-moins') : t('voir-plus')}
              </button>
            )}
          </div>

          <div className="bg-gradient-to-br from-[var(--primary)] to-rose-600 rounded-2xl p-6 sm:p-8 text-white text-center shadow-lg transform transition-transform hover:scale-[1.02]">
            <div className="flex items-center justify-center gap-3 mb-4">
              <AkashaLogo size={36} className="text-white drop-shadow-md" />
              <h3 className="font-black text-2xl tracking-tight">
                {t('rejoignez-akasha')}
              </h3>
            </div>
            <p className="text-sm font-medium mb-6 text-white/90 max-w-sm mx-auto">
              {t(
                'ne-perdez-plus-le-fil-de-vos-series-animes-et-livres-preferes-sauvegardez-votre-progression-et-organisez-votre-bibliotheque-culturelle-gratuitement'
              )}
            </p>
            <Button
              onClick={onJoin}
              className="w-full bg-white !text-[var(--primary)] hover:!text-rose-700 hover:bg-gray-100 !py-4 shadow-xl text-base font-black border-0"
            >
              {t('creer-un-compte-ou-se-connecter')}
            </Button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};