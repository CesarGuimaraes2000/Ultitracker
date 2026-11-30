import { useEffect, useRef, useState } from 'react';
import OBR from '@owlbear-rodeo/sdk';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { CLOCK_POPOVER_ID, LS_CLOCKS_KEY } from '../constants/keys';
import {
  CLOCK_BAR_DIMENSIONS,
  CLOCK_BUTTON_SPRITES,
  CLOCK_COLORS,
  DEFAULT_CLOCK_COLOR,
  DEFAULT_CLOCK_SIZE,
  MAX_CLOCK_SIZE,
  MIN_CLOCK_SIZE,
  clampClockSize,
  getClockBarSrc,
  getClockColorOption,
} from '../constants/clocks';
import { createClockOnScene } from '../obr/sceneClocks';
import type { ClockColorId, LocalClock } from '../types/clock';
import { PixelSprite } from './PixelSprite';

function readLocalClocks(): LocalClock[] {
  try {
    const raw = localStorage.getItem(LS_CLOCKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is LocalClock =>
        typeof c === 'object' &&
        c !== null &&
        typeof (c as LocalClock).id === 'string' &&
        typeof (c as LocalClock).size === 'number',
    );
  } catch {
    return [];
  }
}

export function ClockCreator() {
  const [size, setSize] = useState(DEFAULT_CLOCK_SIZE);
  const [colorId, setColorId] = useState<ClockColorId>(DEFAULT_CLOCK_COLOR);
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [localClocks, setLocalClocks] = useState<LocalClock[]>(() =>
    OBR.isAvailable ? [] : readLocalClocks(),
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const isObr = OBR.isAvailable;

  useEffect(() => {
    if (!OBR.isAvailable) return;
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const syncHeight = () => {
      if (!OBR.isReady) return;
      const desired = Math.min(460, Math.max(260, Math.ceil(el.scrollHeight)));
      void OBR.popover.setHeight(CLOCK_POPOVER_ID, desired);
    };

    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    OBR.onReady(syncHeight);

    return () => observer.disconnect();
  }, []);

  const persistLocalClocks = (next: LocalClock[]) => {
    setLocalClocks(next);
    try {
      localStorage.setItem(LS_CLOCKS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors in preview mode
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const clamped = clampClockSize(size);
      const trimmedTitle = title.trim();

      if (OBR.isAvailable) {
        if (OBR.isReady) {
          await createClockOnScene({
            size: clamped,
            colorId,
            title: trimmedTitle,
          });
        }
      } else {
        const nextClock: LocalClock = {
          id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          size: clamped,
          count: 0,
          colorId,
          title: trimmedTitle,
        };
        persistLocalClocks([...localClocks, nextClock]);
      }

      setTitle('');
    } finally {
      setCreating(false);
    }
  };

  const stepLocalClock = (id: string, delta: 1 | -1) => {
    persistLocalClocks(
      localClocks.map((clock) =>
        clock.id === id
          ? {
              ...clock,
              count: Math.max(0, Math.min(clock.size, clock.count + delta)),
            }
          : clock,
      ),
    );
  };

  const removeLocalClock = (id: string) => {
    persistLocalClocks(localClocks.filter((clock) => clock.id !== id));
  };

  const grooveLeftPct =
    ((CLOCK_BAR_DIMENSIONS.grooveX * CLOCK_BAR_DIMENSIONS.scale) /
      CLOCK_BAR_DIMENSIONS.width) *
    100;
  const grooveTopPct =
    ((CLOCK_BAR_DIMENSIONS.grooveY * CLOCK_BAR_DIMENSIONS.scale) /
      CLOCK_BAR_DIMENSIONS.height) *
    100;
  const grooveWidthPct =
    ((CLOCK_BAR_DIMENSIONS.grooveW * CLOCK_BAR_DIMENSIONS.scale) /
      CLOCK_BAR_DIMENSIONS.width) *
    100;
  const grooveHeightPct =
    ((CLOCK_BAR_DIMENSIONS.grooveH * CLOCK_BAR_DIMENSIONS.scale) /
      CLOCK_BAR_DIMENSIONS.height) *
    100;

  return (
    <div
      ref={containerRef}
      className="flex w-full flex-col gap-3 p-4 text-[var(--obr-text-primary)]"
    >
      <form onSubmit={handleCreate} className="flex flex-col gap-3">
        {/* Optional Clock Title */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="clock-title-input"
            className="text-xs font-normal text-[var(--obr-text-secondary)]"
          >
            Name (Optional)
          </label>
          <input
            id="clock-title-input"
            type="text"
            maxLength={40}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Ritual Progress"
            className="h-10 w-full rounded-xl border border-[var(--obr-border)] bg-transparent px-3 text-sm text-[var(--obr-text-primary)] placeholder:text-[var(--obr-text-disabled)] outline-none transition-colors focus:border-[var(--obr-primary)]"
          />
        </div>

        {/* Segments (1..20) */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="clock-size-input"
            className="text-xs font-normal text-[var(--obr-text-secondary)]"
          >
            Segments
          </label>
          <div className="flex h-11 items-center justify-between rounded-xl border border-[var(--obr-border)] px-2 transition-colors focus-within:border-[var(--obr-primary)]">
            <button
              type="button"
              onClick={() => setSize(clampClockSize(size - 1))}
              disabled={size <= MIN_CLOCK_SIZE}
              aria-label="Decrease Segments"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--obr-text-secondary)] transition hover:bg-[var(--obr-surface)] hover:text-[var(--obr-text-primary)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              id="clock-size-input"
              type="number"
              min={MIN_CLOCK_SIZE}
              max={MAX_CLOCK_SIZE}
              value={size}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (e.target.value === '') return;
                setSize(clampClockSize(parsed));
              }}
              aria-label="Segments"
              className="w-12 bg-transparent text-center text-sm font-medium text-[var(--obr-text-primary)] outline-none"
            />
            <button
              type="button"
              onClick={() => setSize(clampClockSize(size + 1))}
              disabled={size >= MAX_CLOCK_SIZE}
              aria-label="Increase Segments"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--obr-text-secondary)] transition hover:bg-[var(--obr-surface)] hover:text-[var(--obr-text-primary)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Color Swatches (matches Aura extension style) */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-normal text-[var(--obr-text-secondary)]">
            Color
          </span>
          <div className="grid grid-cols-5 place-items-center gap-2 py-0.5">
            {CLOCK_COLORS.map((option) => {
              const selected = option.id === colorId;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setColorId(option.id)}
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={selected}
                  style={{ backgroundColor: option.swatch }}
                  className={`rounded-full transition-transform ${
                    selected
                      ? 'h-8 w-8 ring-2 ring-[var(--obr-text-primary)] ring-offset-2 ring-offset-[var(--obr-bg-paper)]'
                      : 'h-6 w-6 opacity-90 hover:scale-110 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="mt-0.5 flex h-9 w-full items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--obr-primary)_50%,transparent)] text-[13px] font-medium uppercase tracking-wider text-[var(--obr-primary)] transition hover:border-[var(--obr-primary)] hover:bg-[color-mix(in_srgb,var(--obr-primary)_10%,transparent)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {creating ? 'Creating...' : 'Create Clock'}
        </button>
      </form>

      {/* Standalone Browser Preview */}
      {!isObr && localClocks.length > 0 && (
        <section className="flex flex-col gap-3 rounded-xl border border-[var(--obr-border)] bg-[var(--obr-surface)] p-3">
          {localClocks.map((clock) => {
            const color = getClockColorOption(clock.colorId);
            const fillPct = (clock.count / clock.size) * grooveWidthPct;

            return (
              <div key={clock.id} className="flex flex-col items-center gap-1.5">
                {clock.title && (
                  <span className="rounded-md bg-[#14162b]/90 px-2 py-0.5 text-xs font-semibold text-white">
                    {clock.title}
                  </span>
                )}

                <div className="relative w-full max-w-[210px]">
                  <img
                    src={getClockBarSrc(clock.size)}
                    alt={`Clock ${clock.count}/${clock.size}`}
                    draggable={false}
                    style={{ imageRendering: 'pixelated' }}
                    className="block w-full select-none"
                  />
                  {clock.count > 0 && (
                    <img
                      src={color.fillSrc}
                      alt=""
                      draggable={false}
                      style={{
                        imageRendering: 'pixelated',
                        left: `${grooveLeftPct}%`,
                        top: `${grooveTopPct}%`,
                        width: `${fillPct}%`,
                        height: `${grooveHeightPct}%`,
                      }}
                      className="pointer-events-none absolute select-none object-fill"
                    />
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => stepLocalClock(clock.id, -1)}
                    aria-label="Decrease Clock"
                    className="p-0.5 transition active:scale-95"
                  >
                    <PixelSprite
                      src={CLOCK_BUTTON_SPRITES.minus.src}
                      alt="Minus"
                      boxClassName="w-6 h-6"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLocalClock(clock.id, 1)}
                    aria-label="Increase Clock"
                    className="p-0.5 transition active:scale-95"
                  >
                    <PixelSprite
                      src={CLOCK_BUTTON_SPRITES.plus.src}
                      alt="Plus"
                      boxClassName="w-6 h-6"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLocalClock(clock.id)}
                    aria-label="Remove Clock"
                    className="rounded-lg p-1 text-[var(--obr-text-secondary)] hover:bg-[var(--obr-surface-hover)] hover:text-[var(--obr-text-primary)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
