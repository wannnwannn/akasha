import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Bell, Heart, Trophy } from 'lucide-react';
import type { DashboardMode } from '../../utils/listPalette';
import { useLang } from '../../contexts/LangContext';

interface PillTabsProps {
  activeFilter: DashboardMode;
  onChange: (filter: DashboardMode) => void;
  counts: Record<DashboardMode, number>;
  tabsRef: RefObject<(HTMLButtonElement | null)[]>;
}

const CIRCLE_TABS: DashboardMode[] = ['reminders', 'favorites', 'ranking'];
const TEXT_TABS: DashboardMode[] = [
  'watching',
  'planning',
  'completed',
  'on_hold',
];
const ORDERED_TABS: DashboardMode[] = [...CIRCLE_TABS, ...TEXT_TABS];

export const PillTabs = ({
  activeFilter,
  onChange,
  counts,
  tabsRef,
}: PillTabsProps) => {
  const { t } = useLang();
  const containerRef = useRef<HTMLDivElement>(null);
  const localRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
  });

  const labelFor = (mode: DashboardMode): string => {
    switch (mode) {
      case 'reminders':
        return t('status_reminders');
      case 'favorites':
        return t('status_favorites');
      case 'ranking':
        return t('nav_ranking');
      case 'watching':
        return t('status_watching');
      case 'planning':
        return t('status_planning');
      case 'completed':
        return t('status_completed');
      case 'on_hold':
        return t('status_on_hold');
    }
  };

  useEffect(() => {
    const update = () => {
      const idx = ORDERED_TABS.indexOf(activeFilter);
      const el = localRefs.current[idx];
      if (el) {
        setIndicator({
          left: el.offsetLeft,
          width: el.offsetWidth,
          visible: true,
        });
      }
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [activeFilter, counts]);

  return (
    <div
      ref={containerRef}
      className="relative flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
    >
      {indicator.visible && (
        <div
          className="pointer-events-none absolute top-1 bottom-1 rounded-full bg-[#0a0a0a] border border-[#2e2e2e] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            left: indicator.left,
            width: indicator.width,
          }}
        />
      )}

      {ORDERED_TABS.map((mode) => {
        const isActive = activeFilter === mode;
        const idx = ORDERED_TABS.indexOf(mode);
        const count = counts[mode] ?? 0;
        const isCircle = CIRCLE_TABS.includes(mode);

        if (isCircle) {
          return (
            <button
              key={mode}
              type="button"
              ref={(el) => {
                localRefs.current[idx] = el;
                tabsRef.current[idx] = el;
              }}
              onClick={() => onChange(mode)}
              title={`${labelFor(mode)} (${count})`}
              aria-label={labelFor(mode)}
              className={`relative z-10 w-9 h-9 shrink-0 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-[0.94] ${
                isActive
                  ? 'bg-transparent border-transparent text-white'
                  : 'bg-[#0d0d0d] border-[#222222] text-[#a1a1aa] hover:text-white hover:border-[#333333]'
              }`}
            >
              {mode === 'reminders' && <Bell size={15} strokeWidth={2} />}
              {mode === 'favorites' && (
                <Heart
                  size={15}
                  strokeWidth={2}
                  className={isActive ? 'fill-white' : ''}
                />
              )}
              {mode === 'ranking' && <Trophy size={15} strokeWidth={2} />}
              {count > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-bold flex items-center justify-center bg-[#ce4257] text-white border border-[#0a0a0a] tabular-nums">
                  {count}
                </span>
              )}
            </button>
          );
        }

        return (
          <button
            key={mode}
            type="button"
            ref={(el) => {
              localRefs.current[idx] = el;
              tabsRef.current[idx] = el;
            }}
            onClick={() => onChange(mode)}
            className={`relative z-10 shrink-0 h-9 px-4 rounded-full text-xs font-bold whitespace-nowrap transition-colors duration-200 active:scale-[0.97] ${
              isActive
                ? 'text-white'
                : 'bg-[#0d0d0d] border border-[#1e1e1e] text-[#8b8b93] hover:text-white hover:bg-[#161616]'
            }`}
          >
            {labelFor(mode)}
          </button>
        );
      })}
    </div>
  );
};