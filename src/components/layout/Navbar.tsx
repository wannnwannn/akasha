import {
  Languages,
  Library,
  Moon,
  Search,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import { useLang } from '../../contexts/LangContext';
import { AkashaLogo } from '../ui/AkashaLogo';

export type MainTab = 'dashboard' | 'search' | 'profile' | 'ranking';

interface NavbarProps {
  currentTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onToggleLang: () => void;
}

export const Navbar = ({
  currentTab,
  onChangeTab,
  theme,
  onToggleTheme,
  onToggleLang,
}: NavbarProps) => {
  const { t } = useLang();

  const tabClass = (tab: MainTab) =>
    `flex flex-col items-center gap-1 transition-all ${
      currentTab === tab
        ? 'text-[var(--primary)] scale-110'
        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
    }`;

  const strokeFor = (tab: MainTab) => (currentTab === tab ? 3 : 2);

  return (
    <nav className="fixed bottom-4 inset-x-6 mx-auto sm:mx-0 max-w-[250px] sm:max-w-none sm:top-6 sm:bottom-auto sm:left-1/2 sm:-translate-x-1/2 z-50 sm:w-auto px-6 py-3 sm:py-3 bg-[var(--panel-bg)]/95 backdrop-blur-xl border sm:border border-[var(--border-color)] rounded-3xl sm:rounded-full flex justify-between sm:justify-center items-center sm:gap-12 shadow-2xl">
      <button
        type="button"
        onClick={onToggleLang}
        className="hidden sm:flex flex-col items-center gap-1 text-[var(--text-muted)] hover:text-[var(--primary)] transition-all mr-2"
        title={t('changer-la-langue')}
      >
        <Languages size={22} />
      </button>

      <div className="hidden sm:flex items-center gap-2 pr-4 border-r border-[var(--border-color)]">
        <AkashaLogo size={24} className="text-[var(--primary)]" />
        <span className="font-black tracking-widest text-[var(--text-main)] mt-0.5">
          AKASHA
        </span>
      </div>

      <button
        type="button"
        onClick={() => onChangeTab('dashboard')}
        className={tabClass('dashboard')}
        title={t('nav_library')}
      >
        <Library size={24} strokeWidth={strokeFor('dashboard')} />
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('search')}
        className={tabClass('search')}
        title={t('nav_explore')}
      >
        <Search size={24} strokeWidth={strokeFor('search')} />
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('ranking')}
        className={tabClass('ranking')}
        title={t('nav_ranking')}
      >
        <Trophy size={24} strokeWidth={strokeFor('ranking')} />
      </button>

      <button
        type="button"
        onClick={() => onChangeTab('profile')}
        className={tabClass('profile')}
        title={t('nav_profile')}
      >
        <User size={24} strokeWidth={strokeFor('profile')} />
      </button>

      <div className="hidden sm:block w-px h-6 bg-[var(--border-color)] mx-2" />

      <button
        type="button"
        onClick={onToggleTheme}
        className="hidden sm:flex flex-col items-center gap-1 text-[var(--text-muted)] hover:text-[var(--primary)] transition-all"
        title={t('changer-le-theme')}
      >
        {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
      </button>
    </nav>
  );
};