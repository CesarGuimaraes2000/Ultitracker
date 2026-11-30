import { useEffect, useState } from 'react';
import OBR, { type Theme } from '@owlbear-rodeo/sdk';
import { ClockCreator } from './components/ClockCreator';
import { InitiativeTracker } from './components/InitiativeTracker';

type PopoverView = 'initiative' | 'clocks';

function readInitialView(): PopoverView {
  const view = new URLSearchParams(window.location.search).get('view');
  return view === 'clocks' ? 'clocks' : 'initiative';
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement.style;
  const isLight = theme.mode === 'LIGHT';

  root.setProperty('--obr-primary', theme.primary.main);
  root.setProperty('--obr-bg-paper', theme.background.paper);
  root.setProperty('--obr-bg-default', theme.background.default);
  root.setProperty('--obr-text-primary', theme.text.primary);
  root.setProperty('--obr-text-secondary', theme.text.secondary);
  root.setProperty('--obr-text-disabled', theme.text.disabled);
  root.setProperty(
    '--obr-border',
    isLight ? 'rgba(0, 0, 0, 0.23)' : 'rgba(255, 255, 255, 0.23)',
  );
  root.setProperty(
    '--obr-surface',
    isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.06)',
  );
  root.setProperty(
    '--obr-surface-hover',
    isLight ? 'rgba(0, 0, 0, 0.09)' : 'rgba(255, 255, 255, 0.1)',
  );
}

export function App() {
  const [view, setView] = useState<PopoverView>(readInitialView);

  useEffect(() => {
    document.body.classList.toggle('in-obr', OBR.isAvailable);

    if (!OBR.isAvailable) return;

    let cancelled = false;
    let unsubscribeTheme: (() => void) | undefined;

    OBR.onReady(async () => {
      if (cancelled) return;
      try {
        const theme = await OBR.theme.getTheme();
        if (!cancelled) applyTheme(theme);
      } catch (err) {
        console.error('[UltiTracker] Failed to read OBR theme:', err);
      }
      unsubscribeTheme = OBR.theme.onChange(applyTheme);
    });

    return () => {
      cancelled = true;
      unsubscribeTheme?.();
    };
  }, []);

  if (OBR.isAvailable) {
    return (
      <main className="h-full w-full">
        {view === 'clocks' ? <ClockCreator /> : <InitiativeTracker />}
      </main>
    );
  }

  return (
    <main className="flex min-h-full w-full flex-col items-center justify-center gap-3 p-4">
      <div className="inline-flex rounded-xl border border-[var(--obr-border)] bg-[var(--obr-bg-paper)] p-1">
        <button
          type="button"
          onClick={() => setView('initiative')}
          className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
            view === 'initiative'
              ? 'bg-[color-mix(in_srgb,var(--obr-primary)_22%,transparent)] text-[var(--obr-text-primary)]'
              : 'text-[var(--obr-text-secondary)] hover:text-[var(--obr-text-primary)]'
          }`}
        >
          Initiative
        </button>
        <button
          type="button"
          onClick={() => setView('clocks')}
          className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
            view === 'clocks'
              ? 'bg-[color-mix(in_srgb,var(--obr-primary)_22%,transparent)] text-[var(--obr-text-primary)]'
              : 'text-[var(--obr-text-secondary)] hover:text-[var(--obr-text-primary)]'
          }`}
        >
          Clocks
        </button>
      </div>
      <div className="w-full max-w-[280px] rounded-2xl bg-[var(--obr-bg-paper)] shadow-2xl">
        {view === 'clocks' ? <ClockCreator /> : <InitiativeTracker />}
      </div>
    </main>
  );
}
