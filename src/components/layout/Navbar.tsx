import {
  Languages,
  Library,
  Moon,
  Search,
  Sun,
  User,
} from 'lucide-react';
import { useLang } from '../../contexts/LangContext';
import { AkashaLogo } from '../ui/AkashaLogo';

export type MainTab = 'dashboard' | 'search' | 'profile';

interface NavbarProps {
  currentTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onToggleLang: () => void;
  isScrolled?: boolean;
}

export const Navbar = ({
  currentTab,
  onChangeTab,
  theme,
  onToggleTheme,
  onToggleLang,
  isScrolled = false,
}: NavbarProps) => {
  const { t } = useLang();

  const desktopTabClass = (tab: MainTab) =>
    `relative flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 active:scale-[0.97] ${
      currentTab === tab
        ? 'bg-[var(--surface-2)] text-[var(--text-main)] border border-[var(--border-color)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent hover:bg-[var(--surface-2)]'
    }`;

  return (
    <header
      className={`hidden md:flex fixed top-0 inset-x-0 h-[var(--navbar-height)] z-40 transition-[background-color,backdrop-filter] duration-200 ${
        isScrolled ? 'backdrop-blur-md' : ''
      }`}
      style={{
        backgroundColor: isScrolled
          ? 'color-mix(in srgb, var(--bg-base) 96%, transparent)'
          : 'transparent',
      }}
    >
      <div className="akasha-container flex items-center justify-between">
        <button
          type="button"
          onClick={() => onChangeTab('dashboard')}
          className="flex items-center gap-2.5 active:scale-[0.98] transition-transform"
        >
          <AkashaLogo size={20} className="text-[var(--primary)]" />
          <span className="font-black tracking-[0.2em] text-xs text-[var(--text-main)]">
            AKASHA
          </span>
        </button>

        <nav className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeTab('dashboard')}
            className={desktopTabClass('dashboard')}
          >
            <Library
              size={14}
              strokeWidth={currentTab === 'dashboard' ? 2.5 : 1.8}
            />
            <span>{t('nav_library')}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('search')}
            className={desktopTabClass('search')}
          >
            <Search
              size={14}
              strokeWidth={currentTab === 'search' ? 2.5 : 1.8}
            />
            <span>{t('nav_explore')}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('profile')}
            className={desktopTabClass('profile')}
          >
            <User
              size={14}
              strokeWidth={currentTab === 'profile' ? 2.5 : 1.8}
            />
            <span>{t('nav_profile')}</span>
          </button>
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLang}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--surface-2)] transition-colors active:scale-[0.94]"
            title={t('changer-la-langue')}
          >
            <Languages size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--surface-2)] transition-colors active:scale-[0.94]"
            title={t('changer-le-theme')}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
};

interface MobileBottomNavProps {
  currentTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
}

export const MobileBottomNav = ({
  currentTab,
  onChangeTab,
}: MobileBottomNavProps) => {
  const { t } = useLang();

  const mobileTabClass = (tab: MainTab) =>
    `relative w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-[0.94] ${
      currentTab === tab
        ? 'text-[var(--primary-contrast)] bg-[var(--primary)]'
        : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--surface-3)]'
    }`;

  return (
    <nav className="akasha-navbar-pill px-3 py-2 border border-[var(--border-color)] rounded-full flex items-center gap-2 shadow-[0_8px_24px_var(--shadow-color)]">
      <button
        type="button"
        onClick={() => onChangeTab('dashboard')}
        className={mobileTabClass('dashboard')}
        aria-label={t('nav_library')}
      >
        <Library
          size={19}
          strokeWidth={currentTab === 'dashboard' ? 2.5 : 1.8}
        />
      </button>
      <button
        type="button"
        onClick={() => onChangeTab('search')}
        className={mobileTabClass('search')}
        aria-label={t('nav_explore')}
      >
        <Search
          size={19}
          strokeWidth={currentTab === 'search' ? 2.5 : 1.8}
        />
      </button>
      <button
        type="button"
        onClick={() => onChangeTab('profile')}
        className={mobileTabClass('profile')}
        aria-label={t('nav_profile')}
      >
        <User
          size={19}
          strokeWidth={currentTab === 'profile' ? 2.5 : 1.8}
        />
      </button>
    </nav>
  );
};