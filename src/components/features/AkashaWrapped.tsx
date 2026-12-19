import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Flame,
  Heart,
  Share,
  Tv,
  User,
  X,
} from 'lucide-react';
import type { LibraryItem } from '../../types/media';
import { useLang } from '../../contexts/LangContext';
import { copyTextToClipboard } from '../../lib/clipboard';
import { Button } from '../ui/Button';

interface AkashaWrappedProps {
  library: LibraryItem[];
  year: number;
  onClose: () => void;
}

interface ObsessionInsight {
  title: string;
  cover: string | null;
  hours: number;
}

export const AkashaWrapped = ({
  library,
  year,
  onClose,
}: AkashaWrappedProps) => {
  const { t } = useLang();
  const [currentStep, setCurrentStep] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setShareToast(message);
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(
      () => setShareToast(null),
      2500
    );
  };

  const insights = useMemo(() => {
    let totalMinutes = 0;
    let videoEpisodes = 0;
    let readChapters = 0;
    let favCount = 0;

    const obsessionState: { item: LibraryItem | null; maxTime: number } = {
      item: null,
      maxTime: 0,
    };

    const genreCounts: Record<string, number> = {};
    const typeCounts: Record<string, number> = {
      movie: 0,
      tv: 0,
      anime: 0,
      manga: 0,
      webtoon: 0,
      book: 0,
      youtube: 0,
      manual: 0,
    };
    const creatorCounts: Record<string, number> = {};
    const statusCounts: Record<string, number> = {};
    const rankings: LibraryItem[] = [];

    const yearItems = library.filter((item) => {
      const dateStr = item.updated_at || item.created_at;
      if (!dateStr) return false;
      const date = new Date(dateStr);
      if (Number.isNaN(date.getTime())) return false;
      return date.getFullYear() === year;
    });

    yearItems.forEach((item) => {
      if (item.is_favorite) favCount++;
      if (typeof item.rating === 'number') rankings.push(item);

      typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
      if (item.creator) {
        creatorCounts[item.creator] = (creatorCounts[item.creator] || 0) + 1;
      }
      if (item.prod_status) {
        statusCounts[item.prod_status] =
          (statusCounts[item.prod_status] || 0) + 1;
      }

      if (item.genres && Array.isArray(item.genres)) {
        item.genres.forEach((g) => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
      }

      const rewatches = item.rewatch_count || 0;
      const totalEps = item.total_episodes || item.progress || 0;
      const trueProgress = (item.progress || 0) + rewatches * totalEps;

      const isRead = ['manga', 'webtoon', 'book'].includes(item.type);
      if (isRead) readChapters += trueProgress;
      else videoEpisodes += trueProgress;

      let unitTime = 20;
      if (item.type === 'movie') unitTime = item.runtime || 100;
      else if (item.type === 'tv') unitTime = item.runtime || 45;
      else if (item.type === 'anime') unitTime = item.runtime || 24;
      else if (item.type === 'manga') unitTime = 10;
      else if (item.type === 'webtoon') unitTime = 10;
      else if (item.type === 'book') unitTime = 5;
      else if (item.type === 'youtube') unitTime = item.runtime || 10;

      const timeSpent = trueProgress * unitTime;
      totalMinutes += timeSpent;

      if (timeSpent > obsessionState.maxTime && item.progress > 0) {
        obsessionState.maxTime = timeSpent;
        obsessionState.item = item;
      }
    });

    const topGenres = Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    const topCreator =
      Object.entries(creatorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      t('unknown');

    const favoriteType =
      Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'anime';

    const isOngoingLover =
      (statusCounts['releasing'] || 0) > (statusCounts['completed'] || 0) ||
      (statusCounts['ongoing'] || 0) > (statusCounts['finished'] || 0);

    const top3 = rankings
      .sort((a, b) => (a.rating ?? 999) - (b.rating ?? 999))
      .slice(0, 3);

    let persona = t('electron-libre');
    let personaDesc = t(
      'impossible-de-cerner-ton-algo-tu-navigues-a-vue-doeil-entre-tous-les-formats'
    );

    if (
      favoriteType === 'anime' ||
      favoriteType === 'manga' ||
      favoriteType === 'webtoon'
    ) {
      persona = t('lotaku-originel');
      personaDesc = t(
        'lesthetique-asiatique-est-validee-mais-entre-deux-dramas-ou-webtoons-noublie-pas-de-preparer-ton-sac-pour-ton-voyage-au-japon'
      );
    } else if (favoriteType === 'movie' || favoriteType === 'tv') {
      persona = t('persona_main_character');
      personaDesc = t(
        'tu-consommes-tellement-dinterfaces-et-de-plans-de-camera-que-tu-devrais-serieusement-penser-a-avancer-sur-ton-propre-portfolio-figma-au-lieu-de-binger'
      );
    } else if (favoriteType === 'book') {
      persona = t('erudit-sombre');
      personaDesc = t(
        'le-papier-te-comprend-mieux-que-les-humains-une-vraie-vibe-de-softboy-reclus'
      );
    }

    const obsessionItem = obsessionState.item;
    const maxTimeSpent = obsessionState.maxTime;

    const obsession: ObsessionInsight | null = obsessionItem
      ? {
          title: obsessionItem.title,
          cover: obsessionItem.cover_url,
          hours: Math.round(maxTimeSpent / 60),
        }
      : null;

    return {
      hoursSpent: Math.round(totalMinutes / 60),
      equivalentDays: (totalMinutes / (60 * 24)).toFixed(1),
      videoEpisodes,
      readChapters,
      topGenres,
      favCount,
      topCreator,
      top3,
      isOngoingLover,
      obsession,
      persona,
      personaDesc,
    };
  }, [library, year, t]);

  const handleShare = async (slideTitle: string) => {
    const text = `${t('mon-akasha-wrapped')} ${year} - ${slideTitle} 📸\n${t(
      'jai-passe'
    )} ${insights.hoursSpent}h ${t('sur-mes-oeuvres-cette-annee')}`;

    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: `Akasha Wrapped ${year}`,
          text,
        });
        return;
      } catch {
        // partage annulé ou indisponible
      }
    }

    const copied = await copyTextToClipboard(text);
    if (copied) {
      showToast(t('texte-copie-pour-flex-sur-tes-reseaux'));
    } else {
      showToast(t('erreur'));
    }
  };

  const steps = [
    {
      bg: 'from-indigo-950 via-purple-900 to-black',
      title: 'Lancement',
      render: () => (
        <div className="text-center space-y-6 animate-in fade-in zoom-in-95 duration-700">
          <div className="inline-flex p-4 bg-white/10 rounded-3xl backdrop-blur-md mb-2 border border-white/20 animate-bounce shadow-[0_0_40px_rgba(168,85,247,0.5)]">
            <Flame size={48} className="text-rose-500 fill-rose-500" />
          </div>
          <h2 className="text-4xl sm:text-5xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-purple-400 to-blue-400 uppercase leading-none">
            Akasha
            <br />
            Wrapped {year}
          </h2>
          <p className="text-base font-bold text-indigo-200 max-w-xs mx-auto">
            {t(
              'chargement-de-ton-aura-on-va-voir-si-tas-ete-productif-ou-si-tas-juste-procrastine-toute-lannee-0'
            )}
          </p>
        </div>
      ),
    },
    {
      bg: 'from-rose-950 via-neutral-950 to-black',
      title: 'Screen Time',
      render: () => (
        <div className="text-center space-y-6 animate-in slide-in-from-bottom-8 duration-500">
          <p className="text-xs font-black uppercase tracking-widest text-rose-400">
            {t('la-realite-fait-mal')}
          </p>
          <h3 className="text-3xl font-black text-white">
            {t('temps-de-cerveau-vole')}
          </h3>
          <div className="text-7xl sm:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-rose-500 font-mono tracking-tighter leading-none drop-shadow-[0_0_20px_rgba(244,63,94,0.3)]">
            {insights.hoursSpent}h
          </div>
          <p className="text-sm font-bold text-rose-200 max-w-xs mx-auto leading-relaxed border border-rose-500/20 bg-rose-500/10 p-4 rounded-2xl">
            {t('cest-lequivalent-de')}{' '}
            <span className="text-white underline decoration-rose-500 decoration-2">
              {insights.equivalentDays} {t('jours')}
            </span>{' '}
            non-stop.
          </p>
        </div>
      ),
    },
    {
      bg: 'from-blue-950 via-slate-900 to-black',
      title: 'Régime',
      render: () => (
        <div className="text-center space-y-8 animate-in zoom-in-95 duration-500 w-full max-w-sm">
          <p className="text-xs font-black uppercase tracking-widest text-blue-400">
            {t('ton-regime-alimentaire')}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-500/10 border border-blue-500/30 p-6 rounded-3xl flex flex-col items-center justify-center">
              <Tv size={32} className="text-blue-400 mb-3" />
              <span className="text-4xl font-black text-white mb-1">
                {insights.videoEpisodes}
              </span>
              <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider text-center">
                {t('episodes-films-saignes')}
              </span>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/30 p-6 rounded-3xl flex flex-col items-center justify-center">
              <BookOpen size={32} className="text-emerald-400 mb-3" />
              <span className="text-4xl font-black text-white mb-1">
                {insights.readChapters}
              </span>
              <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider text-center">
                {t('chapitres-livres-finis')}
              </span>
            </div>
          </div>
          <p className="text-sm font-medium text-slate-400 italic">
            {t('ton-ophtalmo-est-en-pls')}
          </p>
        </div>
      ),
    },
    {
      bg: 'from-amber-950 via-neutral-950 to-black',
      title: 'Obsession',
      render: () => (
        <div className="text-center space-y-6 w-full max-w-sm animate-in zoom-in-95 duration-500">
          <p className="text-xs font-black uppercase tracking-widest text-amber-500">
            {t('ton-red-flag-de-lannee')}
          </p>
          <h3 className="text-2xl sm:text-3xl font-black text-white">
            {t('ce-qui-a-detruit-ton-sommeil')}
          </h3>
          {insights.obsession ? (
            <div className="mt-4 bg-gradient-to-t from-black to-white/5 border border-white/10 p-5 rounded-3xl backdrop-blur-sm flex flex-col items-center gap-4 text-center shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
              <div className="w-32 aspect-[2/3] rounded-xl overflow-hidden border border-white/20 shrink-0 bg-neutral-800 shadow-[0_10px_30px_rgba(0,0,0,0.8)]">
                {insights.obsession.cover ? (
                  <img
                    src={insights.obsession.cover}
                    className="w-full h-full object-cover"
                    alt=""
                  />
                ) : (
                  <BookOpen
                    className="text-neutral-500 m-auto h-full"
                    size={24}
                  />
                )}
              </div>
              <div className="min-w-0 w-full">
                <h4 className="font-black text-white text-lg sm:text-xl truncate px-2">
                  {insights.obsession.title}
                </h4>
                <div className="mt-3 inline-flex items-center gap-2 bg-amber-500/20 text-amber-400 font-bold px-4 py-2 rounded-full text-sm border border-amber-500/30">
                  <Clock size={16} /> ~{insights.obsession.hours}{' '}
                  {t('heures-dessus')}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-neutral-400 italic">
              {t(
                'aucune-obsession-detectee-tas-touche-de-lherbe-cette-annee'
              )}
            </p>
          )}
        </div>
      ),
    },
    {
      bg: 'from-teal-950 via-slate-900 to-black',
      title: 'Top 3 & Favs',
      render: () => (
        <div className="text-center space-y-6 w-full max-w-sm animate-in fade-in duration-500">
          <p className="text-xs font-black uppercase tracking-widest text-teal-400">
            Hall of Fame
          </p>
          <div className="flex items-center justify-center gap-2 text-rose-500 font-black text-xl mb-4 bg-rose-500/10 w-fit mx-auto px-4 py-2 rounded-xl border border-rose-500/20">
            <Heart className="fill-rose-500" /> {insights.favCount}{' '}
            {t('coups-de-coeur')}
          </div>

          <div className="space-y-3 text-left bg-white/5 p-5 rounded-3xl border border-white/10 backdrop-blur-md">
            <h4 className="font-black text-white mb-4 text-center">
              {t('ton-top-3-absolu')}
            </h4>
            {insights.top3.length > 0 ? (
              insights.top3.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 bg-black/40 p-3 rounded-xl border border-white/5"
                >
                  <span
                    className={`text-xl font-black ${
                      idx === 0
                        ? 'text-yellow-400'
                        : idx === 1
                        ? 'text-slate-300'
                        : 'text-amber-700'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="w-10 aspect-[2/3] bg-neutral-800 rounded overflow-hidden shrink-0">
                    {item.cover_url ? (
                      <img
                        src={item.cover_url}
                        className="w-full h-full object-cover"
                        alt={item.title}
                      />
                    ) : (
                      <BookOpen
                        className="text-neutral-500 m-auto h-full"
                        size={16}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[10px] text-teal-300 uppercase tracking-widest">
                      {t(`type_${item.type}`)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-center text-neutral-400">
                {t('aucun-classement-fait-cette-annee')}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      bg: 'from-orange-950 via-neutral-950 to-black',
      title: 'Habitudes',
      render: () => (
        <div className="text-center space-y-6 animate-in slide-in-from-right-8 duration-500 max-w-sm w-full">
          <p className="text-xs font-black uppercase tracking-widest text-orange-400">
            {t('tes-habitudes')}
          </p>
          <div className="grid gap-4">
            <div className="bg-gradient-to-br from-white/10 to-transparent border border-white/10 p-6 rounded-3xl backdrop-blur-md text-left">
              <p className="text-[10px] uppercase font-bold text-orange-300 mb-1">
                {t('methode-de-consommation')}
              </p>
              <h4 className="text-xl font-black text-white">
                {insights.isOngoingLover
                  ? t('masochiste-de-lattente')
                  : t('binge-watcher-patient')}
              </h4>
              <p className="text-xs text-slate-400 mt-2">
                {insights.isOngoingLover
                  ? t(
                      'tu-aimes-souffrir-a-attendre-chaque-nouvel-episode-chapitre-semaine-par-semaine'
                    )
                  : t(
                      'tu-attends-que-loeuvre-soit-finie-pour-tout-avaler-dun-coup-smart'
                    )}
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      bg: 'from-fuchsia-950 via-purple-950 to-black',
      title: 'Persona',
      render: () => (
        <div className="text-center space-y-6 max-w-xs mx-auto animate-in zoom-in-95 duration-500">
          <p className="text-xs font-black uppercase tracking-widest text-fuchsia-400">
            {t('ton-aura-finale')}
          </p>
          <div className="w-24 h-24 bg-gradient-to-tr from-fuchsia-500 to-purple-500 rounded-full flex items-center justify-center mx-auto shadow-[0_0_50px_rgba(217,70,239,0.4)] border-4 border-white/20">
            <User size={40} className="text-white" />
          </div>
          <h3 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 to-white leading-tight">
            {insights.persona}
          </h3>
          <p className="text-sm text-fuchsia-200 font-medium leading-relaxed bg-white/5 border border-white/10 p-5 rounded-3xl backdrop-blur-sm shadow-xl">
            {insights.personaDesc}
          </p>
          <div className="pt-6">
            <Button
              variant="secondary"
              onClick={onClose}
              className="w-full bg-white text-purple-950 font-black hover:bg-neutral-200 border-0 shadow-[0_10px_20px_rgba(0,0,0,0.5)] !py-4 rounded-2xl text-lg"
            >
              {t('terminer-le-flex')}
            </Button>
          </div>
        </div>
      ),
    },
  ];

  const next = () => {
    if (currentStep < steps.length - 1) setCurrentStep(currentStep + 1);
    else onClose();
  };

  const prev = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-gradient-to-b ${steps[currentStep].bg} flex flex-col justify-between p-6 select-none transition-colors duration-700`}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (
          target.closest(
            'button, a, input, textarea, select, [data-no-nav]'
          )
        ) {
          return;
        }
        const x = e.clientX;
        if (x < window.innerWidth / 3) prev();
        else if (x > (window.innerWidth * 2) / 3) next();
      }}
    >
      <div className="flex gap-1.5 w-full max-w-md mx-auto pt-2 z-40">
        {steps.map((_, idx) => (
          <div
            key={idx}
            className="h-1.5 flex-1 bg-white/20 rounded-full overflow-hidden"
          >
            <div
              className={`h-full bg-white transition-all duration-300 ${
                idx <= currentStep ? 'w-full' : 'w-0'
              }`}
            />
          </div>
        ))}
      </div>

      <div className="absolute top-10 inset-x-6 flex justify-between items-center z-40 max-w-md mx-auto">
        <button
          type="button"
          onClick={() => void handleShare(steps[currentStep].title)}
          className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors border border-white/20"
        >
          <Share size={14} /> {t('partager')}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="bg-black/50 hover:bg-black/80 backdrop-blur-md text-white px-2 rounded-full transition-colors border border-white/10"
        >
          <X size={20} strokeWidth={3} />
        </button>
      </div>

      <div className="flex items-center justify-center px-4 z-10">
        {steps[currentStep].render()}
      </div>

      <div className="text-center pb-4 z-30 pointer-events-none">
        <p className="text-[10px] uppercase tracking-widest text-white/30 font-bold font-mono">
          {t('ecran')} {currentStep + 1} {t('sur')} {steps.length}{' '}
          {t('appuie-a-droite-pour-avancer')}
        </p>
        <p className="text-xs text-white/20 font-medium mt-1 flex items-center justify-center gap-1">
          {t('screen-pour-flex-sur-tes-reseaux')}
        </p>
      </div>

      {shareToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-black/80 text-white px-4 py-2 rounded-full text-xs font-bold z-50 border border-white/10">
          {shareToast}
        </div>
      )}
    </div>
  );
};