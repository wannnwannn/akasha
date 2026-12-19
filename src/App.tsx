import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';
import { LangContext } from './contexts/LangContext';
import type { Lang } from './contexts/LangContext';
import type { DetailItem, LibraryItem } from './types/media';
import type { UserData } from './types/user';
import i18n from './locales/i18n';
import { useTheme } from './hooks/useTheme';
import { useLibrary } from './hooks/useLibrary';
import { useFilters } from './hooks/useFilters';
import { Navbar } from './components/layout/Navbar';
import type { MainTab } from './components/layout/Navbar';
import { AuthScreen } from './components/features/AuthScreen';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { DiscoverySearch } from './components/features/DiscoverySearch';
import { ProfileScreen } from './components/features/ProfileScreen';
import { RankingScreen } from './components/features/RankingScreen';
import { DetailModal } from './components/modals/DetailModal';
import { PersistentPlayer } from './components/features/PersistentPlayer';
import { AkashaWrapped } from './components/features/AkashaWrapped';
import { SharedMediaScreen } from './components/screens/SharedMediaScreen';

const MAIN_TABS: MainTab[] = ['dashboard', 'search', 'ranking', 'profile'];

export default function App() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  const [user, setUser] = useState<UserData | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [lang, setLang] = useState<Lang>(() =>
    i18n.language === 'en' ? 'en' : 'fr'
  );

  const [currentTab, setCurrentTab] = useState<MainTab>('dashboard');
  const [pageDirection, setPageDirection] = useState<'left' | 'right'>('right');

  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const [selectedMedia, setSelectedMedia] = useState<DetailItem | null>(null);
  const [sharedItem, setSharedItem] = useState<DetailItem | null>(null);
  const [showAuthForShare, setShowAuthForShare] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    userLibrary,
    isLibraryLoading,
    lastInteractedId,
    fetchLibrary,
    safeUpdate,
    updateProgress,
    handleToggleFavorite,
    handleDeleteAccount,
  } = useLibrary(user);

  const {
    activeFilter,
    changeFilter,
    filterDirection,
    formatFilter,
    setFormatFilter,
    tagFilter,
    setTagFilter,
    rankingTagFilter,
    setRankingTagFilter,
    allUserTags,
    tabsRef,
    indicatorStyle,
    filteredLibrary,
  } = useFilters(userLibrary);

  const handleSetLang = useCallback((nextLang: Lang) => {
    void i18n.changeLanguage(nextLang);
    setLang(nextLang);
    try {
      window.localStorage.setItem('akasha_lang', nextLang);
    } catch {
      // ignore
    }
  }, []);

  const handleToggleLang = useCallback(() => {
    const nextLang: Lang = lang === 'fr' ? 'en' : 'fr';
    handleSetLang(nextLang);
  }, [lang, handleSetLang]);

  const changeTab = useCallback(
    (newTab: MainTab) => {
      if (newTab === currentTab) return;
      const currIdx = MAIN_TABS.indexOf(currentTab);
      const newIdx = MAIN_TABS.indexOf(newTab);
      setPageDirection(newIdx > currIdx ? 'right' : 'left');
      setCurrentTab(newTab);
    },
    [currentTab]
  );

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const params = new URLSearchParams(window.location.search);
    const shareData = params.get('share');

    if (shareData) {
      try {
        const decoded = JSON.parse(
          decodeURIComponent(atob(shareData))
        ) as DetailItem;
        if (decoded && decoded.title) {
          setSharedItem(decoded);
          window.history.replaceState(
            {},
            document.title,
            window.location.pathname
          );
        }
      } catch {
        console.error('Lien de partage invalide');
      }
    }

    const importId = params.get('import');
    const pathMatch = window.location.pathname.match(/^\/s\/([a-zA-Z0-9]+)$/);
    const shortCode = importId || (pathMatch ? pathMatch[1] : null);

    if (shortCode) {
      void (async () => {
        const { data, error } = await supabase
          .from('shared_links')
          .select('media_data')
          .eq('id', shortCode)
          .single();

        if (error) {
          console.error(
            'Impossible de récupérer le lien partagé :',
            error.message
          );
          return;
        }

        if (data?.media_data) {
          setSharedItem(data.media_data as DetailItem);
        }
      })();
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setUser((session?.user as unknown as UserData) ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser((session?.user as unknown as UserData) ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setIsResettingPassword(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user && sharedItem) {
      setSelectedMedia(sharedItem);
      setSharedItem(null);
      setShowAuthForShare(false);
    }
  }, [user, sharedItem]);

  const activePlayerItem = useMemo(
    () => userLibrary.find((i) => i.id === lastInteractedId) ?? null,
    [userLibrary, lastInteractedId]
  );

  const selectedTrackedItem = useMemo(() => {
    if (!selectedMedia) return undefined;
    const selectedMediaId =
      'media_id' in selectedMedia ? selectedMedia.media_id : selectedMedia.id;
    return userLibrary.find(
      (i) =>
        String(i.media_id) === String(selectedMediaId) &&
        String(i.source) === String(selectedMedia.source)
    );
  }, [selectedMedia, userLibrary]);

  const handleSWRUpdate = useCallback(
    (id: string, updates: Partial<LibraryItem>) => {
      void safeUpdate(id, updates);
    },
    [safeUpdate]
  );

  const handleUpdateProgress = useCallback(
    (item: LibraryItem, delta: number) => {
      void updateProgress(item, delta);
    },
    [updateProgress]
  );

  const handleToggleFavoriteProp = useCallback(
    (id: string, currentFav: boolean) => {
      void handleToggleFavorite(id, currentFav);
    },
    [handleToggleFavorite]
  );

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    setSelectedMedia(null);
  }, []);

  const confirmDeleteAccount = useCallback(async () => {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await handleDeleteAccount();
    setIsDeleting(false);

    if (!result.ok) {
      setDeleteError(result.errorMessage || t('erreur'));
      return;
    }

    setShowDeleteConfirm(false);
    setSelectedMedia(null);
  }, [handleDeleteAccount, t]);

  if (authLoading) {
    return (
      <div
        className={`${theme} min-h-screen bg-[var(--bg-base)] flex items-center justify-center`}
      >
        <Loader2 className="animate-spin text-[var(--primary)]" size={40} />
      </div>
    );
  }

  return (
    <LangContext.Provider value={{ lang, setLang: handleSetLang, t }}>
      {!user ? (
        sharedItem && !showAuthForShare ? (
          <SharedMediaScreen
            item={sharedItem}
            onJoin={() => setShowAuthForShare(true)}
            theme={theme}
          />
        ) : (
          <div className={theme}>
            <AuthScreen
              onLogin={setUser}
              isResettingPassword={isResettingPassword}
              setIsResettingPassword={setIsResettingPassword}
            />
          </div>
        )
      ) : (
        <div
          className={`${theme} min-h-screen bg-[var(--bg-base)] text-[var(--text-main)] font-sans pb-28 sm:pb-12 flex flex-col relative transition-colors duration-300`}
        >
          <Navbar
            currentTab={currentTab}
            onChangeTab={changeTab}
            theme={theme}
            onToggleTheme={toggleTheme}
            onToggleLang={handleToggleLang}
          />

          <main className="max-w-7xl mx-auto px-4 py-6 sm:pt-28 flex-grow w-full">
            <div
              key={currentTab}
              className={`w-full ${
                pageDirection === 'right'
                  ? 'animate-page-right'
                  : 'animate-page-left'
              }`}
            >
              {currentTab === 'dashboard' && (
                <DashboardScreen
                  userLibrary={userLibrary}
                  isLibraryLoading={isLibraryLoading}
                  activeFilter={activeFilter}
                  changeFilter={changeFilter}
                  filterDirection={filterDirection}
                  formatFilter={formatFilter}
                  setFormatFilter={setFormatFilter}
                  tagFilter={tagFilter}
                  setTagFilter={setTagFilter}
                  allUserTags={allUserTags}
                  tabsRef={tabsRef}
                  indicatorStyle={indicatorStyle}
                  filteredLibrary={filteredLibrary}
                  updateProgress={handleUpdateProgress}
                  onLibraryUpdate={handleSWRUpdate}
                  setSelectedMedia={(m) => setSelectedMedia(m)}
                  onToggleFavorite={handleToggleFavoriteProp}
                />
              )}

              {currentTab === 'search' && (
                <DiscoverySearch
                  user={user}
                  fetchLibrary={fetchLibrary}
                  userLibrary={userLibrary}
                  setSelectedMedia={(m) => setSelectedMedia(m)}
                  onToggleFavorite={handleToggleFavoriteProp}
                />
              )}

              {currentTab === 'profile' && (
                <ProfileScreen
                  user={user}
                  library={userLibrary}
                  onLogout={handleLogout}
                  onDelete={() => setShowDeleteConfirm(true)}
                  theme={theme}
                  toggleTheme={toggleTheme}
                  onOpenRanking={() => changeTab('ranking')}
                  fetchLibrary={fetchLibrary}
                  onOpenWrapped={(year) => setWrappedYear(year)}
                />
              )}

              {currentTab === 'ranking' && (
                <RankingScreen
                  items={userLibrary}
                  onUpdate={handleSWRUpdate}
                  onSelect={(m) => setSelectedMedia(m)}
                  allUserTags={allUserTags}
                  rankingTagFilter={rankingTagFilter}
                  setRankingTagFilter={setRankingTagFilter}
                />
              )}
            </div>
          </main>

          {currentTab !== 'profile' &&
            currentTab !== 'ranking' &&
            activePlayerItem && (
              <PersistentPlayer
                item={activePlayerItem}
                onUpdate={handleUpdateProgress}
              />
            )}

          {selectedMedia && (
            <DetailModal
              item={selectedMedia}
              onClose={() => setSelectedMedia(null)}
              trackedItem={selectedTrackedItem}
              onLibraryUpdate={handleSWRUpdate}
              user={user}
              fetchLibrary={fetchLibrary}
              userLibrary={userLibrary}
            />
          )}

          {wrappedYear !== null && (
            <AkashaWrapped
              library={userLibrary}
              year={wrappedYear}
              onClose={() => setWrappedYear(null)}
            />
          )}

          {showDeleteConfirm && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 mobile-blur-fix"
              onClick={() => {
                if (!isDeleting) setShowDeleteConfirm(false);
              }}
            >
              <div
                className="bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-2xl max-w-sm w-full p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-black text-[var(--text-main)] mb-2">
                  {t('profile.actions.delete')}
                </h3>
                <p className="text-sm text-[var(--text-muted)] mb-4">
                  {t('attention-cette-action-detruira-toutes-vos-donnees')}
                </p>
                {deleteError && (
                  <p className="text-xs text-red-500 mb-3">{deleteError}</p>
                )}
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-4 py-2 rounded-xl text-sm font-bold bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-main)]"
                  >
                    {t('non')}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => void confirmDeleteAccount()}
                    className="px-4 py-2 rounded-xl text-sm font-bold bg-red-500 hover:bg-red-600 text-white shadow-md disabled:opacity-50 flex items-center gap-2"
                  >
                    {isDeleting && (
                      <Loader2 size={16} className="animate-spin" />
                    )}
                    {t('oui')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </LangContext.Provider>
  );
}