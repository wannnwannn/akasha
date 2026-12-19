import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, PenTool } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { YOUTUBE_API_KEY } from '../../config/env';
import type { LibraryItem } from '../../types/media';
import type { UserData } from '../../types/user';
import { useDebounce } from '../../utils/useDebounce';
import { useLang } from '../../contexts/LangContext';
import { FORMAT_OPTIONS, STATUS_OPTIONS } from '../../constants/options';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { CustomSelect } from '../ui/CustomSelect';
import { TagEditor } from '../ui/TagEditor';

interface ManualAddFormProps {
  user: UserData;
  fetchLibrary: () => void | Promise<void>;
  userLibrary?: LibraryItem[];
}

const YOUTUBE_URL_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([^"&?\s]{11})/;

const parseYtDuration = (duration: string): number => {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  return hours * 60 + minutes;
};

export const ManualAddForm = ({
  user,
  fetchLibrary,
  userLibrary = [],
}: ManualAddFormProps) => {
  const { t } = useLang();

  const [title, setTitle] = useState('');
  const [type, setType] = useState('movie');
  const [status, setStatus] = useState('watching');
  const [totalEpisodes, setTotalEpisodes] = useState('');
  const [runtime, setRuntime] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [youtubeUrl, setYoutubeUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingYT, setIsFetchingYT] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const debouncedYoutubeUrl = useDebounce(youtubeUrl, 600);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    userLibrary.forEach((item) => {
      if (item.tags) item.tags.forEach((tag) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  }, [userLibrary]);

  useEffect(() => {
    if (!debouncedYoutubeUrl) return;

    const match = debouncedYoutubeUrl.match(YOUTUBE_URL_REGEX);
    if (!match || !match[1]) return;

    const videoId = match[1];
    setCoverUrl(`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`);
    setType('youtube');

    if (!YOUTUBE_API_KEY) return;

    let cancelled = false;
    const fetchYoutube = async () => {
      setIsFetchingYT(true);
      try {
        const res = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?id=${videoId}&part=snippet,contentDetails&key=${YOUTUBE_API_KEY}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.items && data.items.length > 0) {
          const video = data.items[0];
          setTitle(video.snippet?.title || '');
          const durationMins = parseYtDuration(
            video.contentDetails?.duration || ''
          );
          if (durationMins > 0) setRuntime(durationMins.toString());
        }
      } catch (e) {
        console.error('Erreur API YouTube', e);
      } finally {
        if (!cancelled) setIsFetchingYT(false);
      }
    };

    void fetchYoutube();
    return () => {
      cancelled = true;
    };
  }, [debouncedYoutubeUrl]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t('le-titre-est-obligatoire'));
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    const payload = {
      user_id: user.id,
      media_id: `manual_${Date.now()}`,
      source: 'manual',
      title: title.trim(),
      type,
      status,
      cover_url: coverUrl.trim() || null,
      total_episodes: parseInt(totalEpisodes, 10) || null,
      runtime: parseInt(runtime, 10) || null,
      progress: 0,
      description: t('ajoute-manuellement'),
      year: new Date().getFullYear().toString(),
      tags,
      custom_link: youtubeUrl.trim() || null,
    };

    const { error: dbError } = await supabase
      .from('user_media')
      .insert([payload]);

    setIsSubmitting(false);

    if (dbError) {
      setError(dbError.message);
      return;
    }

    await fetchLibrary();
    setTitle('');
    setTotalEpisodes('');
    setRuntime('');
    setCoverUrl('');
    setTags([]);
    setYoutubeUrl('');
    setSuccess(t('serie-ajoutee-a-votre-liste'));
    window.setTimeout(() => setSuccess(''), 3000);
  };

  return (
    <div className="bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-3xl p-6 sm:p-8 shadow-xl mt-8 mx-auto w-full max-w-2xl text-left">
      <h2 className="text-xl font-black text-[var(--text-main)] mb-2 flex items-center gap-2">
        <PenTool className="text-[var(--primary)]" />{' '}
        {t('vous-ne-trouvez-pas-votre-bonheur')}
      </h2>
      <p className="text-sm text-[var(--text-muted)] mb-6">
        {t(
          'ajoutez-manuellement-loeuvre-a-votre-bibliotheque-si-elle-nexiste-pas-dans-nos-bases-de-donnees'
        )}
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 text-red-500 text-sm font-bold rounded-xl border border-red-500/30">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 p-3 bg-emerald-500/10 text-emerald-500 text-sm font-bold rounded-xl border border-emerald-500/30 text-center">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-4 border border-[var(--border-color)] bg-[var(--panel-bg-alt)] rounded-xl relative">
          {isFetchingYT && (
            <div className="absolute top-4 right-4">
              <Loader2 className="animate-spin text-red-500" size={16} />
            </div>
          )}
          <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
            {t('import-rapide-youtube')}
          </label>
          <Input
            type="url"
            placeholder={t('coller-une-url-youtube')}
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
          />
          <p className="text-[10px] text-[var(--text-muted)] mt-1">
            {t(
              'genere-automatiquement-la-miniature-le-titre-et-la-duree'
            )}
          </p>
        </div>

        <div>
          <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
            {t('titre-de-loeuvre')}
          </label>
          <Input
            required
            type="text"
            placeholder={t('ex-le-seigneur-des-anneaux')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
              {t('type')}
            </label>
            <CustomSelect
              value={type}
              onChange={setType}
              options={FORMAT_OPTIONS.filter((o) => o.value !== 'all')}
              className="bg-[var(--bg-base)]"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
              {t('statut')}
            </label>
            <CustomSelect
              value={status}
              onChange={setStatus}
              options={STATUS_OPTIONS.filter((o) => o.value !== '')}
              className="bg-[var(--bg-base)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
              {t('total-episodes-pages')}
            </label>
            <Input
              type="number"
              min="1"
              placeholder={t('optionnel')}
              value={totalEpisodes}
              onChange={(e) => setTotalEpisodes(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
              {t('duree-minutes')}
            </label>
            <Input
              type="number"
              min="1"
              placeholder={t('optionnel')}
              value={runtime}
              onChange={(e) => setRuntime(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
            {t('tags-listes-personnalisees')}
          </label>
          <TagEditor
            currentTags={tags}
            allTags={allTags}
            onTagsChange={setTags}
          />
        </div>

        <div>
          <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1 block">
            {t('lien-de-limage-cover-url')}
          </label>
          <Input
            type="url"
            placeholder="https://..."
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
          />
        </div>

        <div className="pt-4">
          <Button
            type="submit"
            className="w-full !py-3.5"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin" />
            ) : (
              t('ajouter-manuellement')
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};