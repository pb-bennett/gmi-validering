'use client';

import useStore from '@/lib/store';
import {
  useState,
  useMemo,
  useEffect,
  useRef,
  useLayoutEffect,
} from 'react';
import StandardsInfoModal from './StandardsInfoModal';
import AnalysisErrorBoundary, { AnalysisErrorMessage } from './AnalysisErrorBoundary';
import { selectAnalysisActiveResults } from '@/lib/analysis/profileAnalysisHover';
import { positionProfileTooltip } from '@/lib/analysis/profileTooltipPosition.mjs';
import { usePhotoIconTooltip } from './photos/PhotoIconButton';
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  GearSixIcon,
  MountainsIcon,
  XIcon,
} from '@phosphor-icons/react';

const formatNumber = (num, decimals = 2) => {
  if (num === null || num === undefined) return '-';
  return num.toFixed(decimals).replace('.', ',');
};

// Z is required on every vertex of a line; without it the analysis has no profile and no measured values.
const hasProfileZ = (result) =>
  Number.isFinite(result?.details?.startZ) &&
  Number.isFinite(result?.details?.endZ);

export default function InclineAnalysisModal() {
  const isOpen = useStore((state) => state.analysis.isOpen);
  const layerId = useStore((state) => state.analysis.layerId);
  const selectedPipeIndex = useStore(
    (state) => state.analysis.selectedPipeIndex,
  );
  const toggleModal = useStore((state) => state.toggleAnalysisModal);
  const openLayerAnalysis = useStore(
    (state) => state.openLayerAnalysis,
  );
  return (
    <AnalysisErrorBoundary
      resetKey={`${isOpen}:${layerId}:${selectedPipeIndex}`}
      onRetry={() => openLayerAnalysis(layerId, { rerun: true })}
      renderFallback={(retry) => isOpen && (
        <div className="profile-analysis-panel absolute bottom-0 left-0 right-0 z-2000 overflow-y-auto border-t border-gmi-border-strong bg-gmi-surface text-gmi-text">
          <AnalysisErrorMessage kind="profil" title="Profilanalysen kunne ikke vises."
            closeLabel="Lukk analyse" onRetry={retry} onClose={() => toggleModal(false)} />
        </div>
      )}
    >
      <InclineAnalysisPanel />
    </AnalysisErrorBoundary>
  );
}

function InclineAnalysisPanel() {
  const isOpen = useStore((state) => state.analysis.isOpen);
  const toggleModal = useStore((state) => state.toggleAnalysisModal);
  const results = useStore(selectAnalysisActiveResults);
  const layerName = useStore(
    (state) => state.layers[state.analysis.layerId]?.name,
  );
  const selectedPipeIndex = useStore(
    (state) => state.analysis.selectedPipeIndex,
  );
  const analysisLayerId = useStore((state) => state.analysis.layerId);
  const selectPipe = useStore((state) => state.selectAnalysisPipe);
  const openDataInspector = useStore(
    (state) => state.openDataInspector,
  );
  const forceTerrainFetch = useStore(
    (state) => state.forceTerrainFetch,
  );
  const forceLayerTerrainFetch = useStore(
    (state) => state.forceLayerTerrainFetch,
  );
  const selectedTerrainEntry = useStore((state) => {
    if (selectedPipeIndex === null) return null;
    if (analysisLayerId) {
      return (
        state.layers[analysisLayerId]?.terrain?.data?.[
          selectedPipeIndex
        ] || null
      );
    }
    return state.terrain.data[selectedPipeIndex] || null;
  });
  const selectedTerrainStatus =
    selectedPipeIndex === null
      ? 'idle'
      : selectedTerrainEntry?.status || 'idle';
  const selectedTerrainQueued = useStore((state) => {
    if (selectedPipeIndex === null) return false;
    if (analysisLayerId) {
      const queue =
        state.layers[analysisLayerId]?.terrain?.fetchQueue || [];
      return queue.includes(selectedPipeIndex);
    }
    return state.terrain.fetchQueue.includes(selectedPipeIndex);
  });
  const minOvercover = useStore(
    (state) => state.settings.minOvercover,
  );
  const updateSettings = useStore((state) => state.updateSettings);

  useEffect(() => {
    if (!isOpen || selectedPipeIndex === null) return;
    if (selectedTerrainStatus !== 'idle' || selectedTerrainQueued)
      return;

    if (analysisLayerId) {
      forceLayerTerrainFetch(analysisLayerId, selectedPipeIndex);
    } else {
      forceTerrainFetch(selectedPipeIndex);
    }
  }, [
    isOpen,
    selectedPipeIndex,
    selectedTerrainStatus,
    selectedTerrainQueued,
    analysisLayerId,
    forceLayerTerrainFetch,
    forceTerrainFetch,
  ]);

  // DON'T subscribe to terrain.data or layers here - let child components do it
  // This prevents re-rendering the entire list on every terrain update

  // Filters
  const [selectedType, setSelectedType] = useState('ALL');
  const [showWarning, setShowWarning] = useState(true);
  const [showOk, setShowOk] = useState(true);
  const [showStandardsModal, setShowStandardsModal] = useState(false);

  const handleOvercoverChange = (value) => {
    updateSettings({ minOvercover: value });
  };

  // Extract available types
  const availableTypes = useMemo(() => {
    const types = new Set();
    results.forEach((r) => {
      const type = (
        r.attributes.Tema ||
        r.attributes.S_FCODE ||
        'UKJENT'
      ).toUpperCase();
      // Simplify types (e.g. SP_TRYKK -> SP) if needed, but user asked for tabs for OV, SP, AF
      if (type.includes('SP')) types.add('SP');
      else if (type.includes('OV')) types.add('OV');
      else if (type.includes('AF')) types.add('AF');
      else if (type.includes('VL')) types.add('VL');
      else types.add('ANNET');
    });
    return Array.from(types).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      // Type Filter
      if (selectedType !== 'ALL') {
        const type = (
          r.attributes.Tema ||
          r.attributes.S_FCODE ||
          'UKJENT'
        ).toUpperCase();
        let match = false;
        if (selectedType === 'SP' && type.includes('SP'))
          match = true;
        else if (selectedType === 'OV' && type.includes('OV'))
          match = true;
        else if (selectedType === 'AF' && type.includes('AF'))
          match = true;
        else if (selectedType === 'VL' && type.includes('VL'))
          match = true;
        else if (
          selectedType === 'ANNET' &&
          !type.includes('SP') &&
          !type.includes('OV') &&
          !type.includes('AF') &&
          !type.includes('VL')
        )
          match = true;

        if (!match) return false;
      }

      // Status Filter
      if (r.status === 'warning' && !showWarning) return false;
      if (r.status === 'ok' && !showOk) return false;

      return true;
    });
  }, [results, selectedType, showWarning, showOk]);

  const selectedResult = useMemo(() => {
    if (selectedPipeIndex === null) return null;
    return results.find((r) => r.lineIndex === selectedPipeIndex);
  }, [results, selectedPipeIndex]);

  // Auto-select first warning if nothing selected
  useEffect(() => {
    if (isOpen && selectedPipeIndex === null && results.length > 0) {
      const firstWarning = results.find(
        (r) => r.status === 'warning',
      );
      if (firstWarning) {
        selectPipe(firstWarning.lineIndex, analysisLayerId || null);
      } else {
        selectPipe(results[0].lineIndex, analysisLayerId || null);
      }
    }
  }, [
    isOpen,
    results,
    selectedPipeIndex,
    selectPipe,
    analysisLayerId,
  ]);

  if (!isOpen) return null;

  const selectedHasZ = hasProfileZ(selectedResult);

  return (
    <div className="profile-analysis-panel absolute bottom-0 left-0 right-0 z-2000 bg-gmi-surface text-gmi-text shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] flex flex-col border-t border-gmi-border-strong">
      {/* Header */}
      <div className="profile-analysis-header flex-none p-3 border-b border-gmi-border flex justify-between items-center bg-gmi-surface-soft">
        <div>
          <h2 className="text-gmi-heading font-semibold text-gmi-navy flex items-center gap-2">
            Profilanalyse
            <span className="text-gmi-compact font-normal text-gmi-text-subtle">
              {layerName && (
                <span className="mr-1 inline-block max-w-60 truncate align-bottom text-gmi-text" title={layerName}>
                  {layerName}
                </span>
              )}
              ({filteredResults.length} av {results.length} ledninger)
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (selectedPipeIndex === null) return;
              if (analysisLayerId) {
                forceLayerTerrainFetch(
                  analysisLayerId,
                  selectedPipeIndex,
                );
              } else {
                forceTerrainFetch(selectedPipeIndex);
              }
            }}
            disabled={selectedPipeIndex === null}
            className="gmi-compact-button gmi-focus-ring inline-flex items-center gap-1 text-gmi-compact bg-gmi-surface px-2 py-1 border border-gmi-border-strong disabled:opacity-50 disabled:cursor-not-allowed"
            title="Hent terrengdata på nytt for valgt ledning"
          >
            {selectedTerrainStatus === 'loading' ? (
              <span className="inline-flex items-center gap-1">
                <svg
                  className="animate-spin h-3 w-3"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Henter terreng…
              </span>
            ) : (
              <>
                <ArrowClockwiseIcon
                  size={12}
                  weight="regular"
                  aria-hidden="true"
                />
                Oppdater terreng
              </>
            )}
          </button>
          <label className="flex items-center gap-2 text-gmi-compact text-gmi-text">
            <span className="font-medium">Overdekning (m)</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={minOvercover ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                const parsed = parseFloat(
                  String(raw).replace(',', '.'),
                );
                if (!Number.isFinite(parsed)) return;
                handleOvercoverChange(parsed);
              }}
              className="gmi-compact-field w-20 px-2 py-1 text-gmi-compact"
              aria-label="Minstekrav til overdekning"
              title="Minstekrav til overdekning (m)"
            />
          </label>
          <button
            onClick={() => setShowStandardsModal(true)}
            className="gmi-compact-button gmi-focus-ring text-gmi-compact bg-gmi-surface text-gmi-interactive px-2 py-1 border border-gmi-border-strong flex items-center gap-1"
            title="Innstillinger"
          >
            <GearSixIcon size={12} weight="regular" aria-hidden="true" />
            Innstillinger
          </button>
          <button
            onClick={() => toggleModal(false)}
            className="gmi-compact-button gmi-focus-ring p-1.5 text-gmi-text-muted"
            aria-label="Lukk analyse"
          >
            <XIcon size={20} weight="regular" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Sidebar List */}
        <div className="w-80 min-h-0 border-r border-gmi-border flex flex-col bg-gmi-surface-soft flex-none">
          {/* Type Tabs */}
          <div className="flex border-b border-gmi-border overflow-x-auto scrollbar-hide">
            <button
              onClick={() => setSelectedType('ALL')}
              className={`gmi-focus-ring px-3 py-2 text-gmi-compact font-medium whitespace-nowrap border-b-2 ${
                selectedType === 'ALL'
                  ? 'border-gmi-interactive text-gmi-navy'
                  : 'border-transparent text-gmi-text-muted hover:text-gmi-navy'
              }`}
            >
              Alle
            </button>
            {availableTypes.map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className={`gmi-focus-ring px-3 py-2 text-gmi-compact font-medium whitespace-nowrap border-b-2 ${
                  selectedType === type
                    ? 'border-gmi-interactive text-gmi-navy'
                    : 'border-transparent text-gmi-text-muted hover:text-gmi-navy'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Status Checkboxes */}
          <div className="p-2 border-b border-gmi-border flex space-x-3 bg-gmi-surface-soft">
            <label className="flex items-center space-x-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showWarning}
                onChange={(e) => setShowWarning(e.target.checked)}
                className="rounded accent-gmi-interactive focus:ring-gmi-interactive h-3 w-3"
              />
              <span className="text-gmi-compact text-gmi-text">Advarsel</span>
            </label>
            <label className="flex items-center space-x-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showOk}
                onChange={(e) => setShowOk(e.target.checked)}
                className="rounded accent-gmi-interactive focus:ring-gmi-interactive h-3 w-3"
              />
              <span className="text-gmi-compact text-gmi-text">OK</span>
            </label>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredResults.map((res) => (
              <AnalysisResultRow
                key={res.lineIndex}
                result={res}
                analysisLayerId={analysisLayerId}
                isSelected={selectedPipeIndex === res.lineIndex}
                onSelect={() =>
                  selectPipe(res.lineIndex, analysisLayerId || null)
                }
              />
            ))}
          </div>
        </div>

        {/* Main Content - Visualization */}
        <div className="profile-analysis-main flex-1 p-4 overflow-hidden bg-gmi-surface flex flex-col min-h-0">
          {selectedResult ? (
            <div className="profile-analysis-detail gap-4 flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between flex-none bg-gmi-surface-soft border border-gmi-border rounded px-2 py-1 text-gmi-compact">
                <div className="flex items-center gap-2 flex-wrap overflow-hidden">
                  <span className="font-semibold">
                    Ledning #{selectedResult.lineIndex}
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span className="text-gmi-text">
                    {selectedResult.attributes.Nett_type || 'Ukjent'}
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span className="text-gmi-text">
                    {selectedResult.attributes.Dimensjon ||
                      selectedResult.attributes.Dim ||
                      '?'}
                    mm
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span
                    className="text-gmi-text truncate max-w-45"
                    title={
                      selectedResult.attributes.Materiale ||
                      selectedResult.attributes.Mat ||
                      selectedResult.attributes.MATERIALE ||
                      selectedResult.attributes.Rørmateriale ||
                      selectedResult.attributes.Material ||
                      selectedResult.attributes.MAT
                    }
                  >
                    {selectedResult.attributes.Materiale ||
                      selectedResult.attributes.Mat ||
                      selectedResult.attributes.MATERIALE ||
                      selectedResult.attributes.Rørmateriale ||
                      selectedResult.attributes.Material ||
                      selectedResult.attributes.MAT ||
                      '-'}
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span className="text-gmi-text">
                    Fall:{' '}
                    {formatNumber(selectedHasZ ? selectedResult.details.incline : null, 2)}‰
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span className="text-gmi-text">
                    L:{' '}
                    {formatNumber(selectedHasZ ? selectedResult.details.length : null, 2)} m
                  </span>
                  <span className="text-gmi-text-subtle">•</span>
                  <span className="text-gmi-text">
                    ΔZ:{' '}
                    {formatNumber(selectedHasZ ? selectedResult.details.deltaZ : null, 3)} m
                  </span>
                  {(selectedTerrainStatus === 'loading' ||
                    selectedTerrainQueued) && (
                    <span className="text-gmi-text-subtle flex items-center gap-1">
                      <svg
                        className="animate-spin h-3 w-3"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Overdekning:{' '}
                      {selectedTerrainStatus === 'loading'
                        ? 'henter...'
                        : 'venter...'}
                    </span>
                  )}

                  {selectedTerrainStatus === 'done' &&
                    selectedTerrainEntry?.overcover?.hasData &&
                    (() => {
                      const oc = selectedTerrainEntry.overcover;
                      const hasWarning = oc.warnings?.length > 0;
                      return (
                        <span
                          className={`font-semibold ${hasWarning ? 'text-red-700' : 'text-green-700'}`}
                        >
                          Overdekning:{' '}
                          {formatNumber(oc.minOvercover, 2)} m
                        </span>
                      );
                    })()}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      openDataInspector({
                        type: 'line',
                        index: selectedResult.lineIndex,
                        layerId: analysisLayerId || null,
                      })
                    }
                    className="gmi-compact-button gmi-focus-ring shrink-0 whitespace-nowrap px-2 py-1 text-gmi-caption border border-gmi-border-strong bg-gmi-surface text-gmi-interactive"
                  >
                    Inspiser data
                  </button>
                  <StatusBadge status={selectedResult.status} />
                </div>
              </div>

              {/* Cross Section Visualization */}
              <div
                className="profile-analysis-plot border border-gmi-border-strong rounded-lg p-2 bg-gmi-surface shadow-sm flex-1 flex flex-col min-h-0"
              >
                <div className="flex-1 min-h-0 w-full">
                  <PipeProfileVisualization
                    result={selectedResult}
                    analysisLayerId={analysisLayerId}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-gmi-text-subtle text-gmi-heading-sm">
              Velg en ledning fra listen for å se detaljer
            </div>
          )}
        </div>
      </div>

      <StandardsInfoModal
        isOpen={showStandardsModal}
        onClose={() => setShowStandardsModal(false)}
      />
    </div>
  );
}

// A status or terrain symbol whose explanation is in the shared tooltip (hover, or keyboard focus). Icon-only
// symbols carry the explanation as their accessible name; a symbol with visible text keeps it as its name and the
// tooltip becomes its description.
function ProfileSymbol({ tip, label, className, children }) {
  const ref = useRef(null);
  usePhotoIconTooltip(ref, tip, label ?? tip);
  if (!tip) return <span className={className}>{children}</span>;
  return (
    <span ref={ref} tabIndex={0} role={label === undefined ? 'img' : undefined} data-profile-message={tip}
      aria-label={label === undefined ? tip : undefined} className={`gmi-focus-ring ${className}`}>
      {children}
    </span>
  );
}

const STATUS_BADGES = {
  error: ['Feil', 'bg-red-100 text-red-800'],
  warning: ['Advarsel', 'bg-yellow-100 text-yellow-800'],
  ok: ['OK', 'bg-green-100 text-green-800'],
};

function StatusBadge({ status, tip = '' }) {
  const [label, tone] = STATUS_BADGES[status] || STATUS_BADGES.ok;
  return (
    <ProfileSymbol tip={tip} label={label} className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${tone}`}>
      {label}
    </ProfileSymbol>
  );
}

function getStatusColor(status) {
  if (status === 'error') return 'text-red-600';
  if (status === 'warning') return 'text-yellow-600';
  return 'text-green-600';
}

const getColorByFCode = (fcode) => {
  if (!fcode) return '#808080';
  const code = fcode.toUpperCase();
  if (code.includes('VL') || code.includes('VANN')) return '#0101FF';
  if (code.includes('SP') || code.includes('SPILLVANN'))
    return '#02D902';
  if (code.includes('OV') || code.includes('OVERVANN'))
    return '#2a2a2a';
  if (code.includes('AF') || code.includes('FELLES'))
    return '#ff0000';
  return '#808080';
};

function PipeProfileVisualization({ result, analysisLayerId }) {
  const containerRef = useRef(null);
  const [dimensions, setDimensions] = useState({
    width: 0,
    height: 0,
  });
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const transformStartRef = useRef({ x: 0, y: 0 });
  const [tooltip, setTooltip] = useState(null);
  const [profileTarget, setProfileTarget] = useState({ lineIndex: result.lineIndex, layerId: analysisLayerId });
  if (profileTarget.lineIndex !== result.lineIndex || profileTarget.layerId !== analysisLayerId) {
    setProfileTarget({ lineIndex: result.lineIndex, layerId: analysisLayerId });
    setTransform({ x: 0, y: 0, k: 1 });
    setTooltip(null);
  }
  const tooltipRef = useRef(null);
  const [tooltipSize, setTooltipSize] = useState({
    width: 0,
    height: 0,
  });

  const setHoveredAnalysisPoint = useStore(
    (state) => state.setHoveredAnalysisPoint,
  );
  const hoveredPointIndex = useStore(
    (state) => state.analysis.hoveredPointIndex,
  );
  const setHoveredAnalysisSegment = useStore(
    (state) => state.setHoveredAnalysisSegment,
  );
  const setHoveredTerrainPoint = useStore(
    (state) => state.setHoveredTerrainPoint,
  );
  const hoveredSegment = useStore(
    (state) => state.analysis.hoveredSegment,
  );

  // Get terrain data for this line (layer-aware in multi-layer mode)
  const terrainData = useStore((state) =>
    analysisLayerId
      ? state.layers[analysisLayerId]?.terrain?.data?.[
          result.lineIndex
        ]
      : state.terrain.data[result.lineIndex],
  );
  const isQueued = useStore((state) => {
    if (analysisLayerId) {
      const queue =
        state.layers[analysisLayerId]?.terrain?.fetchQueue || [];
      return queue.includes(result.lineIndex);
    }
    return state.terrain.fetchQueue.includes(result.lineIndex);
  });
  const minOvercover = useStore(
    (state) => state.settings.minOvercover,
  );
  const terrainPoints = terrainData?.points;
  const terrainStatus = terrainData?.status || 'idle';
  const isTerrainPending =
    terrainStatus === 'loading' ||
    (terrainStatus === 'idle' && isQueued);
  const overcoverWarnings = terrainData?.overcover?.warnings || [];

  const {
    startZ,
    endZ,
    length,
    profilePoints,
    isDigitizedBackwards,
  } = result.details;

  const hasProfile = hasProfileZ(result);

  // The container is rendered with and without a profile, so its size is always observed.
  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Clear shared hover when the line or its layer changes: a removed plot sends no mouse-leave.
  useEffect(() => {
    setHoveredAnalysisPoint(null);
    setHoveredAnalysisSegment(null);
    setHoveredTerrainPoint(null);
  }, [
    result.lineIndex,
    analysisLayerId,
    setHoveredAnalysisPoint,
    setHoveredAnalysisSegment,
    setHoveredTerrainPoint,
  ]);

  useLayoutEffect(() => {
    if (!tooltipRef.current) return;
    const rect = tooltipRef.current.getBoundingClientRect();
    setTooltipSize({ width: rect.width, height: rect.height });
  }, [tooltip]);

  // Prepare points for visualization (Always Flow Left -> Right)
  const plotPoints = useMemo(() => {
    if (!hasProfile) return [];
    if (profilePoints && profilePoints.length > 0) {
      const points = profilePoints.map((p, i) => ({
        ...p,
        originalIndex: i,
        isVertex: p.isVertex ?? false,
        dist: isDigitizedBackwards ? length - p.dist : p.dist,
      }));
      return isDigitizedBackwards
        ? points.sort((a, b) => a.dist - b.dist)
        : points;
    }
    return [
      {
        dist: 0,
        z: isDigitizedBackwards ? endZ : startZ,
        isVertex: true,
        originalIndex: isDigitizedBackwards ? 1 : 0,
      },
      {
        dist: length,
        z: isDigitizedBackwards ? startZ : endZ,
        isVertex: true,
        originalIndex: isDigitizedBackwards ? 0 : 1,
      },
    ];
  }, [hasProfile, profilePoints, isDigitizedBackwards, length, startZ, endZ]);

  // Prepare terrain plot points (aligned with pipe distance axis)
  const terrainPlotPoints = useMemo(() => {
    if (!terrainPoints || terrainPoints.length === 0) return [];
    const normalized = terrainPoints.map((tp) => ({
      ...tp,
      z: tp.terrainZ ?? tp.z ?? null,
    }));
    // If digitized backwards, flip the distances
    if (isDigitizedBackwards) {
      return normalized
        .map((tp) => ({
          ...tp,
          dist: length - tp.dist,
        }))
        .sort((a, b) => a.dist - b.dist);
    }
    return normalized;
  }, [terrainPoints, isDigitizedBackwards, length]);

  const terrainLinePoints = terrainPlotPoints.filter(
    (p) => p.z !== null && p.z !== undefined,
  );

  // Calculate min/max Z including terrain if available
  const pipeZValues = plotPoints.map((p) => p.z);
  const terrainZValues = terrainLinePoints.map((p) => p.z);
  const allZValues = [...pipeZValues, ...terrainZValues];

  const minZ = Math.min(...allZValues);
  const maxZ = Math.max(...allZValues);
  const zRange = maxZ - minZ || 1;
  const zBuffer = zRange * 0.3;
  const plotMinZ = minZ - zBuffer;
  const plotMaxZ = maxZ + zBuffer;
  const plotZRange = plotMaxZ - plotMinZ;

  // Calculate overcover at each pipe point
  const overcoverData = useMemo(() => {
    if (terrainPlotPoints.length === 0) return [];

    return plotPoints.map((pp) => {
      // Find closest terrain point
      let closestTerrain = null;
      let minDistDiff = Infinity;

      for (const tp of terrainPlotPoints) {
        const diff = Math.abs(tp.dist - pp.dist);
        if (diff < minDistDiff) {
          minDistDiff = diff;
          closestTerrain = tp;
        }
      }

      if (!closestTerrain || closestTerrain.z === null) {
        return { overcover: null, terrainZ: null, warning: false };
      }

      const overcover = closestTerrain.z - pp.z;
      return {
        overcover,
        terrainZ: closestTerrain.z,
        warning: overcover < minOvercover && overcover >= 0,
      };
    });
  }, [plotPoints, terrainPlotPoints, minOvercover]);

  // Use actual container dimensions
  const { width, height } = dimensions;

  const padding = 40;
  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;

  const getX = (dist) => padding + (dist / length) * plotWidth;
  const getY = (z) =>
    height - padding - ((z - plotMinZ) / plotZRange) * plotHeight;

  const getPipeZAtDist = (dist) => {
    if (!plotPoints || plotPoints.length === 0) return null;
    if (dist <= plotPoints[0].dist) return plotPoints[0].z;
    for (let i = 0; i < plotPoints.length - 1; i++) {
      const p1 = plotPoints[i];
      const p2 = plotPoints[i + 1];
      if (dist >= p1.dist && dist <= p2.dist) {
        const span = p2.dist - p1.dist || 1;
        const t = (dist - p1.dist) / span;
        return p1.z + (p2.z - p1.z) * t;
      }
    }
    return plotPoints[plotPoints.length - 1].z;
  };

  const getNearestTerrainPoint = (dist) => {
    if (!terrainLinePoints || terrainLinePoints.length === 0)
      return null;
    let closest = terrainLinePoints[0];
    let minDiff = Math.abs(closest.dist - dist);
    for (let i = 1; i < terrainLinePoints.length; i++) {
      const tp = terrainLinePoints[i];
      const diff = Math.abs(tp.dist - dist);
      if (diff < minDiff) {
        minDiff = diff;
        closest = tp;
      }
    }
    return closest;
  };

  // Derived on each render, without hooks: their inputs change on each render too.
  const vertexOvercoverWarnings = terrainLinePoints.length === 0
    ? []
    : plotPoints
      .filter((p) => p.isVertex)
      .map((p) => {
        const tp = getNearestTerrainPoint(p.dist);
        if (!tp || tp.z === null || tp.z === undefined) return null;
        const overcover = tp.z - p.z;
        return {
          dist: p.dist,
          pipeZ: p.z,
          terrainZ: tp.z,
          overcover,
          warning: overcover < minOvercover && overcover >= 0,
        };
      })
      .filter((w) => w && w.warning);

  const terrainJumpMarkers = [];
  for (let i = 1; i < terrainLinePoints.length; i++) {
    const prev = terrainLinePoints[i - 1];
    const curr = terrainLinePoints[i];
    const dz = curr.z - prev.z;
    if (Math.abs(dz) >= 2) {
      terrainJumpMarkers.push({
        dist: curr.dist,
        z: curr.z,
        dz,
      });
    }
  }

  // Every hook has run: no return above this line may depend on the selected line.
  if (!hasProfile) {
    return (
      <div ref={containerRef} className="w-full h-full">
        <div
          role="status"
          className="h-full flex items-center justify-center rounded bg-gmi-surface-soft p-3 text-center text-gmi-heading-sm text-gmi-text-muted"
        >
          Kan ikke vise profil: ledningen mangler Z-koordinater på ett eller flere punkter.
        </div>
      </div>
    );
  }

  if (width === 0 || height === 0)
    return <div ref={containerRef} className="w-full h-full" />;

  let pathData = `M ${getX(plotPoints[0].dist)} ${getY(
    plotPoints[0].z,
  )}`;
  for (let i = 1; i < plotPoints.length; i++) {
    pathData += ` L ${getX(plotPoints[i].dist)} ${getY(
      plotPoints[i].z,
    )}`;
  }

  const pipeColor = getColorByFCode(
    result.attributes.Tema || result.attributes.S_FCODE,
  );

  // Zoom/Pan Handlers
  const handleWheel = (e) => {
    e.preventDefault();
    const scaleFactor = 1.1;
    const direction = e.deltaY > 0 ? 1 / scaleFactor : scaleFactor;

    let newK = transform.k * direction;
    // Limit zoom
    newK = Math.max(0.5, Math.min(newK, 10));

    // Zoom towards mouse pointer
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calculate new offset to keep mouse point stable
    // (mouseX - x) / k = (mouseX - newX) / newK
    // mouseX - x = (mouseX - newX) * (k / newK)
    // newX = mouseX - (mouseX - x) * (newK / k)

    const newX =
      mouseX - (mouseX - transform.x) * (newK / transform.k);
    const newY =
      mouseY - (mouseY - transform.y) * (newK / transform.k);

    setTransform({ x: newX, y: newY, k: newK });
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    transformStartRef.current = { x: transform.x, y: transform.y };
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setTransform({
        ...transform,
        x: transformStartRef.current.x + dx,
        y: transformStartRef.current.y + dy,
      });
      return;
    }

    if (hoveredSegment || hoveredPointIndex !== null) {
      setHoveredTerrainPoint(null);
      return;
    }
    if (!terrainLinePoints.length) {
      setHoveredTerrainPoint(null);
      return;
    }

    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const plotMouseX = (mouseX - transform.x) / transform.k;
    const clampedX = Math.min(
      Math.max(plotMouseX, padding),
      width - padding,
    );
    const dist = ((clampedX - padding) / plotWidth) * length;
    const tp = getNearestTerrainPoint(dist);
    if (!tp || tp.z === null || tp.z === undefined) {
      setHoveredTerrainPoint(null);
      return;
    }

    const pipeZ = getPipeZAtDist(tp.dist);
    const overcover = pipeZ !== null ? tp.z - pipeZ : null;

    setTooltip({
      x: mouseX,
      y: mouseY,
      type: 'terrain',
      data: {
        dist: tp.dist,
        terrainZ: tp.z,
        pipeZ,
        overcover,
        isVertex: tp.isVertex === true,
        terreng: tp.terreng || null,
      },
    });
    const lineDist = isDigitizedBackwards
      ? length - tp.dist
      : tp.dist;

    setHoveredTerrainPoint({
      dist: tp.dist,
      lineDist,
      terrainZ: tp.z,
      pipeZ,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setHoveredAnalysisPoint(null);
    setHoveredAnalysisSegment(null);
    setHoveredTerrainPoint(null);
    setTooltip(null);
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative overflow-hidden"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      <div className="absolute top-2 right-2 z-10 flex gap-1">
        <button
          onClick={() => setTransform({ x: 0, y: 0, k: 1 })}
          className="gmi-compact-button gmi-focus-ring inline-flex items-center gap-1 bg-gmi-surface border border-gmi-border-strong px-2 py-1 text-gmi-compact shadow"
          title="Nullstill visning"
        >
          <ArrowCounterClockwiseIcon
            size={12}
            weight="regular"
            aria-hidden="true"
          />
          Reset
        </button>
      </div>

      {/* Legend */}
      <div className="absolute top-2 left-2 z-10 bg-gmi-surface/90 border border-gmi-border rounded px-2 py-1.5 text-gmi-compact shadow flex gap-3 items-center">
        <div className="flex items-center gap-1">
          <div
            className="w-4 h-1 rounded"
            style={{ backgroundColor: pipeColor }}
          ></div>
          <span className="text-gmi-text-muted">Ledning</span>
        </div>
        {terrainLinePoints.length > 0 && (
          <div className="flex items-center gap-1">
            <div
              className="w-4 h-0.5 rounded"
              style={{ backgroundColor: '#8B4513', opacity: 0.8 }}
            ></div>
            <span className="text-gmi-text-muted">Terreng</span>
          </div>
        )}
        {(overcoverData.some((oc) => oc.warning) ||
          vertexOvercoverWarnings.length > 0) && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-red-100 border border-red-500 flex items-center justify-center">
              <span className="text-red-500 text-gmi-caption font-bold">
                !
              </span>
            </div>
            <span className="text-red-600">Lav overdekning</span>
          </div>
        )}
        {terrainJumpMarkers.length > 0 && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full bg-yellow-100 border border-yellow-500 flex items-center justify-center">
              <span className="text-yellow-600 text-gmi-caption font-bold">
                !
              </span>
            </div>
            <span className="text-yellow-700">Mulig terrengfeil</span>
          </div>
        )}
      </div>

      {isTerrainPending && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="bg-gmi-surface/95 border border-gmi-border rounded-lg px-5 py-4 shadow-md flex flex-col items-center gap-2">
            <svg
              className="animate-spin h-9 w-9 text-gmi-interactive"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <span className="text-gmi-compact text-gmi-text-muted font-medium">
              {terrainStatus === 'loading'
                ? 'Henter terrengdata...'
                : 'Venter på terrengdata...'}
            </span>
          </div>
        </div>
      )}

      <svg
        width={width}
        height={height}
        className="border border-gmi-border bg-gmi-surface-soft rounded cursor-move"
      >
        <g
          transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}
        >
          {/* Grid lines */}
          <line
            x1={padding}
            y1={padding}
            x2={padding}
            y2={height - padding}
            stroke="#ddd"
            strokeDasharray="4"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={padding}
            y1={height - padding}
            x2={width - padding}
            y2={height - padding}
            stroke="#ddd"
            strokeDasharray="4"
            vectorEffect="non-scaling-stroke"
          />

          {/* Pipe Line */}
          <path
            d={pathData}
            fill="none"
            stroke={pipeColor}
            strokeWidth="6"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* Terrain Line */}
          {terrainLinePoints.length > 0 && (
            <>
              {/* Terrain fill area (between terrain and pipe) */}
              {terrainLinePoints.map((tp, i) => {
                if (i === terrainLinePoints.length - 1) return null;
                const next = terrainLinePoints[i + 1];
                if (
                  tp.z === null ||
                  tp.z === undefined ||
                  next.z === null ||
                  next.z === undefined
                ) {
                  return null;
                }

                const pipeZ1 = getPipeZAtDist(tp.dist);
                const pipeZ2 = getPipeZAtDist(next.dist);
                if (pipeZ1 === null || pipeZ2 === null) return null;

                const midOvercover =
                  (tp.z - pipeZ1 + (next.z - pipeZ2)) / 2;
                const isOk = midOvercover >= minOvercover;
                const fill = isOk
                  ? 'rgba(34, 197, 94, 0.18)'
                  : 'rgba(239, 68, 68, 0.18)';

                const x1 = getX(tp.dist);
                const x2 = getX(next.dist);
                const yT1 = getY(tp.z);
                const yT2 = getY(next.z);
                const yP1 = getY(pipeZ1);
                const yP2 = getY(pipeZ2);

                return (
                  <path
                    key={`terrain-fill-${i}`}
                    d={`M ${x1} ${yT1} L ${x2} ${yT2} L ${x2} ${yP2} L ${x1} ${yP1} Z`}
                    fill={fill}
                  />
                );
              })}
              {/* Terrain surface line */}
              <path
                d={(() => {
                  let terrainPath = `M ${getX(terrainLinePoints[0].dist)} ${getY(terrainLinePoints[0].z)}`;
                  for (let i = 1; i < terrainLinePoints.length; i++) {
                    terrainPath += ` L ${getX(terrainLinePoints[i].dist)} ${getY(terrainLinePoints[i].z)}`;
                  }
                  return terrainPath;
                })()}
                fill="none"
                stroke="#8B4513"
                strokeWidth="2"
                strokeDasharray="6,3"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                opacity="0.8"
              />
            </>
          )}

          {/* Overcover Warning Zones (from analysis) */}
          {vertexOvercoverWarnings.map((w, i) => {
            if (w.pipeZ === null || w.terrainZ === null) return null;
            const x = getX(w.dist);
            const y1 = getY(w.pipeZ);
            const y2 = getY(w.terrainZ);

            return (
              <g key={`overcover-warning-vertex-${w.dist}-${i}`}>
                <line
                  x1={x}
                  y1={y1}
                  x2={x}
                  y2={y2}
                  stroke="#ef4444"
                  strokeWidth={2 / transform.k}
                  strokeDasharray="3,2"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.8"
                />
                <circle
                  cx={x}
                  cy={y2}
                  r={5 / transform.k}
                  fill="#fef2f2"
                  stroke="#ef4444"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={x}
                  y={y2 + 3 / transform.k}
                  textAnchor="middle"
                  fill="#ef4444"
                  style={{
                    fontSize: `${8 / transform.k}px`,
                    fontWeight: 'bold',
                  }}
                >
                  !
                </text>
              </g>
            );
          })}

          {/* Terrain jump markers (probable errors) */}
          {terrainJumpMarkers.map((m, i) => {
            const x = getX(m.dist);
            const y = getY(m.z);
            return (
              <g key={`terrain-jump-${m.dist}-${i}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={6 / transform.k}
                  fill="#fef3c7"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={x}
                  y={y + 3 / transform.k}
                  textAnchor="middle"
                  fill="#b45309"
                  style={{
                    fontSize: `${8 / transform.k}px`,
                    fontWeight: 'bold',
                  }}
                >
                  !
                </text>
              </g>
            );
          })}

          {/* Terrain snap indicator */}
          {tooltip?.type === 'terrain' &&
            tooltip.data?.terrainZ !== null &&
            tooltip.data?.terrainZ !== undefined &&
            tooltip.data?.pipeZ !== null &&
            tooltip.data?.pipeZ !== undefined && (
              <g>
                <line
                  x1={getX(tooltip.data.dist)}
                  y1={getY(tooltip.data.pipeZ)}
                  x2={getX(tooltip.data.dist)}
                  y2={getY(tooltip.data.terrainZ)}
                  stroke="#3b82f6"
                  strokeWidth={2 / transform.k}
                  strokeDasharray="4,2"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.8"
                />
                <circle
                  cx={getX(tooltip.data.dist)}
                  cy={getY(tooltip.data.terrainZ)}
                  r={4 / transform.k}
                  fill="#dbeafe"
                  stroke="#3b82f6"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={getX(tooltip.data.dist)}
                  cy={getY(tooltip.data.pipeZ)}
                  r={4 / transform.k}
                  fill="#dbeafe"
                  stroke="#3b82f6"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            )}

          {/* Segment Hit Areas and Tooltips */}
          {plotPoints.map((p, i) => {
            if (i === plotPoints.length - 1) return null;
            const pNext = plotPoints[i + 1];
            const x1 = getX(p.dist);
            const x2 = getX(pNext.dist);
            const y1 = getY(p.z);
            const y2 = getY(pNext.z);

            const segDrop = p.z - pNext.z;
            const segLen = pNext.dist - p.dist;
            const segInclinePermille =
              segLen > 0 ? (segDrop / segLen) * 1000 : 0;

            const isHovered =
              hoveredSegment &&
              ((hoveredSegment.p1 === p.originalIndex &&
                hoveredSegment.p2 === pNext.originalIndex) ||
                (hoveredSegment.p1 === pNext.originalIndex &&
                  hoveredSegment.p2 === p.originalIndex));

            return (
              <g key={`seg-hit-${i}`}>
                {/* Highlight if hovered */}
                {isHovered && (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="yellow"
                    strokeWidth={12 / transform.k}
                    strokeOpacity={0.5}
                    vectorEffect="non-scaling-stroke"
                  />
                )}

                {/* Invisible Hit Line */}
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="transparent"
                  strokeWidth={20 / transform.k}
                  vectorEffect="non-scaling-stroke"
                  className="cursor-pointer"
                  onMouseEnter={() => {
                    setHoveredAnalysisSegment({
                      p1: p.originalIndex,
                      p2: pNext.originalIndex,
                    });
                  }}
                  onMouseMove={(e) => {
                    const rect =
                      containerRef.current.getBoundingClientRect();
                    setTooltip({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                      type: 'segment',
                      data: {
                        incline: segInclinePermille,
                        length: segLen,
                        drop: segDrop,
                      },
                    });
                  }}
                  onMouseLeave={() => {
                    setHoveredAnalysisSegment(null);
                    setTooltip(null);
                  }}
                />
              </g>
            );
          })}

          {/* Points and Labels */}
          {plotPoints.map((p, i) => {
            const x = getX(p.dist);
            const y = getY(p.z);
            const isHovered = hoveredPointIndex === p.originalIndex;
            const oc = overcoverData[i] || {};

            return (
              <g
                key={i}
                onMouseEnter={() =>
                  setHoveredAnalysisPoint(p.originalIndex)
                }
                onMouseMove={(e) => {
                  if (
                    oc.terrainZ !== null &&
                    oc.terrainZ !== undefined
                  ) {
                    const rect =
                      containerRef.current.getBoundingClientRect();
                    setTooltip({
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                      type: 'point',
                      data: {
                        pipeZ: p.z,
                        terrainZ: oc.terrainZ,
                        overcover: oc.overcover,
                        warning: oc.warning,
                        dist: p.dist,
                      },
                    });
                  }
                }}
                onMouseLeave={() => {
                  setHoveredAnalysisPoint(null);
                  setTooltip(null);
                }}
                className="cursor-pointer"
              >
                {/* Invisible larger target for easier hovering */}
                <circle
                  cx={x}
                  cy={y}
                  r={15 / transform.k}
                  fill="transparent"
                  vectorEffect="non-scaling-stroke"
                />

                <circle
                  cx={x}
                  cy={y}
                  r={(isHovered ? 8 : 5) / transform.k}
                  fill={
                    isHovered
                      ? '#ff0000'
                      : oc.warning
                        ? '#fef2f2'
                        : 'white'
                  }
                  stroke={oc.warning ? '#ef4444' : pipeColor}
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={x}
                  y={y + 14 / transform.k}
                  textAnchor="middle"
                  className={`text-gmi-compact font-bold ${
                    isHovered ? 'fill-red-600' : 'fill-gmi-text'
                  }`}
                  style={{ fontSize: `${12 / transform.k}px` }}
                >
                  {formatNumber(p.z, 2)}
                </text>
                <text
                  x={x}
                  y={height - padding + 20 / transform.k}
                  textAnchor="middle"
                  className="text-gmi-caption fill-gmi-text-subtle"
                  style={{ fontSize: `${10 / transform.k}px` }}
                >
                  {formatNumber(p.dist, 1)}m
                </text>
              </g>
            );
          })}

          {/* Segment Analysis (Incline %) */}
          {plotPoints.map((p, i) => {
            if (i === plotPoints.length - 1) return null;
            const pNext = plotPoints[i + 1];
            const x1 = getX(p.dist);
            const x2 = getX(pNext.dist);
            const y1 = getY(p.z);
            const y2 = getY(pNext.z);

            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;

            const segDrop = p.z - pNext.z;
            const segLen = pNext.dist - p.dist;
            const segInclinePermille =
              segLen > 0 ? (segDrop / segLen) * 1000 : 0;

            let textColor = '#6B7280'; // Default gray

            // Only color code for gravity pipes
            if (result.pipeType !== 'pressure') {
              const minIncline =
                result.details?.minInclineRule?.min ?? 2;
              if (segInclinePermille < 0)
                textColor = '#dc2626'; // Red
              else if (segInclinePermille < minIncline)
                textColor = '#d97706'; // Orange (under krav)
            }

            return (
              <g key={`seg-${i}`}>
                <text
                  x={midX}
                  y={midY + 12 / transform.k}
                  textAnchor="middle"
                  className="text-gmi-caption font-medium"
                  fill={textColor}
                  style={{ fontSize: `${11 / transform.k}px` }}
                >
                  {formatNumber(segInclinePermille, 1)}‰
                </text>
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={padding}
            y={height - 10 / transform.k}
            textAnchor="middle"
            className="text-gmi-caption font-bold fill-gmi-text-subtle"
            style={{ fontSize: `${10 / transform.k}px` }}
          >
            START (Høy)
          </text>
          <text
            x={width - padding}
            y={height - 10 / transform.k}
            textAnchor="middle"
            className="text-gmi-caption font-bold fill-gmi-text-subtle"
            style={{ fontSize: `${10 / transform.k}px` }}
          >
            SLUTT (Lav)
          </text>
        </g>
      </svg>

      {tooltip && (
        <div
          ref={tooltipRef}
          className="absolute z-50 bg-gmi-surface text-gmi-navy text-gmi-compact p-2 rounded shadow-lg pointer-events-none whitespace-nowrap border border-gmi-border-strong"
          style={(() => {
            if (tooltip.type === 'terrain') {
              const anchorX =
                getX(tooltip.data.dist) * transform.k + transform.x;
              const anchorY =
                getY(tooltip.data.terrainZ) * transform.k +
                transform.y;
              return positionProfileTooltip({
                anchorX, anchorY, width, height,
                tooltipWidth: tooltipSize.width,
                tooltipHeight: tooltipSize.height,
                preferSide: true,
              });
            }
            return positionProfileTooltip({
              anchorX: tooltip.x,
              anchorY: tooltip.y,
              width, height,
              tooltipWidth: tooltipSize.width,
              tooltipHeight: tooltipSize.height,
            });
          })()}
        >
          {tooltip.type === 'point' ? (
            <>
              <div className="font-bold mb-1 border-b border-gmi-border pb-1">
                Punkt
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <span className="text-gmi-text-subtle">Avstand:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.dist, 1)}m
                </span>

                <span className="text-gmi-text-subtle">Ledning Z:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.pipeZ, 2)}m
                </span>

                <span className="text-gmi-text-subtle">Terreng Z:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.terrainZ, 2)}m
                </span>

                <span className="text-gmi-text-subtle">Overdekning:</span>
                <span
                  className={`font-mono font-bold ${
                    tooltip.data.warning
                      ? 'text-red-700'
                      : 'text-green-700'
                  }`}
                >
                  {formatNumber(tooltip.data.overcover, 2)}m
                </span>
              </div>
              {tooltip.data.warning && (
                <div className="mt-1 pt-1 border-t border-gmi-border text-red-700 text-gmi-caption">
                  Under minstekrav ({formatNumber(minOvercover, 1)}m)
                </div>
              )}
            </>
          ) : tooltip.type === 'terrain' ? (
            <>
              <div className="font-bold mb-1 border-b border-gmi-border pb-1">
                Terrengpunkt
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <span className="text-gmi-text-subtle">Avstand:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.dist, 1)}m
                </span>

                <span className="text-gmi-text-subtle">Terreng Z:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.terrainZ, 2)}m
                </span>

                <span className="text-gmi-text-subtle">
                  Ledning Z (interp):
                </span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.pipeZ, 2)}m
                </span>

                <span className="text-gmi-text-subtle">Overdekning:</span>
                <span
                  className={`font-mono font-bold ${
                    tooltip.data.overcover !== null &&
                    tooltip.data.overcover < minOvercover
                      ? 'text-red-700'
                      : 'text-green-700'
                  }`}
                >
                  {formatNumber(tooltip.data.overcover, 2)}m
                </span>

                <span className="text-gmi-text-subtle">Punkt:</span>
                <span className="font-mono">
                  {tooltip.data.isVertex ? 'Målt' : 'Interpolert'}
                </span>
              </div>
              {tooltip.data.terreng && (
                <div className="mt-1 pt-1 border-t border-gmi-border text-gmi-caption text-gmi-text-muted">
                  Terrengtype: {tooltip.data.terreng}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="font-bold mb-1 border-b border-gmi-border pb-1">
                Seksjon
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <span className="text-gmi-text-subtle">Fall:</span>
                <span
                  className={`font-mono font-bold ${
                    tooltip.data.incline < 0 &&
                    result.pipeType !== 'pressure'
                      ? 'text-red-700'
                      : 'text-green-700'
                  }`}
                >
                  {formatNumber(tooltip.data.incline, 2)}‰
                </span>

                <span className="text-gmi-text-subtle">Lengde:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.length, 2)}m
                </span>

                <span className="text-gmi-text-subtle">Høydeforskjell:</span>
                <span className="font-mono">
                  {formatNumber(tooltip.data.drop, 3)}m
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AnalysisResultRow({
  result,
  analysisLayerId,
  isSelected,
  onSelect,
}) {
  const terrain = useStore((state) =>
    analysisLayerId
      ? state.layers[analysisLayerId]?.terrain?.data?.[
          result.lineIndex
        ]
      : state.terrain.data[result.lineIndex],
  );
  const isQueued = useStore((state) => {
    if (analysisLayerId) {
      const queue =
        state.layers[analysisLayerId]?.terrain?.fetchQueue || [];
      return queue.includes(result.lineIndex);
    }
    return state.terrain.fetchQueue.includes(result.lineIndex);
  });

  const terrainStatus = terrain?.status || 'idle';
  const isTerrainPending =
    terrainStatus === 'loading' ||
    (terrainStatus === 'idle' && isQueued);
  const hasOvercoverWarning =
    (terrain?.overcover?.warnings?.length || 0) > 0;
  const fcode =
    result.attributes.Tema || result.attributes.S_FCODE || 'Ukjent';
  const typeTextClassByDomainColor = {
    '#0101ff': 'text-blue-700',
    '#02d902': 'text-green-700',
    '#2a2a2a': 'text-gmi-text',
    '#ff0000': 'text-red-700',
    '#808080': 'text-gmi-text-muted',
  };
  const typeTextClass =
    typeTextClassByDomainColor[getColorByFCode(fcode).toLowerCase()] ||
    'text-gmi-text-muted';
  return (
    <div
      onClick={onSelect}
      className={`px-2.5 py-1.5 border-b border-gmi-border cursor-pointer hover:bg-gmi-surface-soft ${
        isSelected ? 'bg-gmi-border border-l-4 border-l-gmi-interactive' : ''
      }`}
    >
      <div className="flex justify-between items-center gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className={`font-bold text-sm ${typeTextClass}`}>
              {fcode}
            </span>
            <span className="text-xs tabular-nums text-gmi-text-subtle">
              ID: {result.lineIndex}
            </span>
          </span>
          <span className="text-xs text-gmi-text">
            {result.attributes.Nett_type
              ? `${result.attributes.Nett_type} - `
              : ''}
            {result.attributes.Dimensjon ||
              result.attributes.Dim ||
              '?'}
            mm
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isTerrainPending && (
            <ProfileSymbol
              className="inline-flex items-center px-1.5 py-0.5 text-[10px] bg-gmi-surface-soft text-gmi-text-muted rounded"
              tip={
                terrainStatus === 'loading'
                  ? 'Henter terrengdata …'
                  : 'Venter på terrengdata …'
              }
            >
              <svg
                className="animate-spin h-3 w-3"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
            </ProfileSymbol>
          )}

          {terrainStatus === 'done' && !hasOvercoverWarning && (
            <ProfileSymbol
              className="inline-flex items-center px-1.5 py-0.5 text-[10px] bg-green-50 text-green-700 rounded"
              tip="Terrengdata OK"
            >
              <MountainsIcon
                size={12}
                weight="regular"
                aria-hidden="true"
              />
            </ProfileSymbol>
          )}

          {hasOvercoverWarning && (
            <ProfileSymbol
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] bg-red-50 text-red-700 rounded font-medium"
              tip={`${terrain.overcover.warnings.length} punkt med lav overdekning`}
            >
              <MountainsIcon
                size={12}
                weight="regular"
                aria-hidden="true"
              />
              {terrain.overcover.warnings.length}
            </ProfileSymbol>
          )}

          <StatusBadge status={result.status} tip={result.message && result.message !== 'OK' ? result.message : ''} />
        </div>
      </div>
    </div>
  );
}
