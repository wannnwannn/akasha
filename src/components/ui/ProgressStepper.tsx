import { Minus, Plus } from 'lucide-react';

interface ProgressStepperProps {
  progress: number;
  totalEpisodes: number | null;
  onIncrement: () => void;
  onDecrement: () => void;
  compact?: boolean;
}

export const ProgressStepper = ({
  progress,
  totalEpisodes,
  onIncrement,
  onDecrement,
  compact = false,
}: ProgressStepperProps) => {
  const pct = totalEpisodes
    ? Math.min(100, (progress / totalEpisodes) * 100)
    : 0;

  const canDec = progress > 0;
  const canInc = totalEpisodes === null || progress < totalEpisodes;

  return (
    <div
      className="flex items-center gap-2.5 w-full"
      onClick={(e) => e.stopPropagation()}
    >
      <span
        className={`font-mono tabular-nums font-bold text-[var(--text-muted)] shrink-0 ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        {progress}/{totalEpisodes ?? '?'}
      </span>

      <div className="flex-1 h-1.5 bg-[var(--surface-3)] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${pct}%`,
            backgroundColor: 'var(--list-accent)',
          }}
        />
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onDecrement}
          disabled={!canDec}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-35 transition-all active:scale-90"
        >
          <Minus size={14} strokeWidth={2.75} />
        </button>
        <button
          type="button"
          onClick={onIncrement}
          disabled={!canInc}
          className="w-9 h-7 flex items-center justify-center rounded-lg bg-[var(--surface-1)] hover:bg-[var(--list-accent-soft)] border text-[var(--text-main)] disabled:opacity-35 transition-all active:scale-90"
          style={{ borderColor: 'var(--list-accent)' }}
        >
          <Plus size={15} strokeWidth={2.75} />
        </button>
      </div>
    </div>
  );
};