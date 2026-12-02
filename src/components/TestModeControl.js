'use client';

import { useEffect, useState } from 'react';
import useStore from '@/lib/store';
import { isTestModeEnabled } from '@/lib/telemetry/uploadTelemetry.mjs';
import { isTestModeActivation } from '@/lib/testModeActivation.mjs';
import { GearSixIcon } from '@phosphor-icons/react';
import DevDiagnosticsPanel from './DevDiagnosticsPanel';

export function TestModeActivation() {
  const hydrated = useStore((state) => state.hydrated === true);
  const updateSettings = useStore((state) => state.updateSettings);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    if (!isTestModeActivation(params)) return;

    updateSettings({ testMode: true });
    params.delete('testmodus');
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, [hydrated, updateSettings]);

  return null;
}

export default function TestModeControl() {
  const testMode = useStore((state) => isTestModeEnabled(state.settings));
  const hydrated = useStore((state) => state.hydrated === true);
  const updateSettings = useStore((state) => state.updateSettings);
  const [developerToolsOpen, setDeveloperToolsOpen] = useState(false);

  if (!hydrated || !testMode) return null;

  return (
    <div className="relative flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-950 shadow-sm">
      <span
        className="text-gmi-compact font-semibold"
        title="Testmodus er aktiv – opplastinger registreres ikke i bruksstatistikken."
      >
        Testmodus
      </span>
      <button
        type="button"
        onClick={() => setDeveloperToolsOpen((open) => !open)}
        aria-expanded={developerToolsOpen}
        className="gmi-compact-button gmi-focus-ring flex shrink-0 items-center gap-1 border border-gmi-border-strong bg-gmi-surface px-2 py-1 text-gmi-caption font-semibold"
      >
        <GearSixIcon aria-hidden="true" size={13} weight="regular" />
        Utviklerverktøy
      </button>
      <span className="sr-only">
        Testmodus er aktiv – opplastinger registreres ikke i bruksstatistikken.
      </span>
      <button
        type="button"
        onClick={() => updateSettings({ testMode: false })}
        aria-label="Slå av testmodus"
        className="gmi-compact-button gmi-focus-ring shrink-0 border border-gmi-border-strong bg-gmi-surface px-2 py-1 text-gmi-caption font-semibold"
      >
        Slå av testmodus
      </button>
      <DevDiagnosticsPanel isOpen={developerToolsOpen} />
    </div>
  );
}
