'use client';

import React, { useMemo, useRef, useState } from 'react';
import useStore from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import LayerPanel from './LayerPanel';
import PhotoLayerCard from './photos/PhotoLayerCard';
import LayerTypeBadge from './LayerTypeBadge';
import { tieredIconStyle } from './photos/PhotoIconButton';
import GeminiReferenceCard from './gemini-wfs/GeminiReferenceCard';
import usePhotoSession from './photos/usePhotoSession';
import { photoSession } from '@/lib/photos/photoSession.mjs';
import { getWorkspaceLayerEntries } from '@/lib/layerPresentation.mjs';
import fieldsData from '@/data/fields.json';
import { CaretDownIcon, ImagesIcon, PlusIcon } from '@phosphor-icons/react';

/**
 * LayerManager - Manages multiple file layers
 *
 * Shows a list of layers with:
 * - Show/Hide all buttons
 * - Add file button
 * - Expandable LayerPanel for each layer
 */
export default function LayerManager({ onAddFile, onAddPhotos, onOpenPhotoLayer, onAddGmiPhotos, onOpenGemini }) {
  const { photoLayers } = usePhotoSession();
  const layers = useStore((state) => state.layers);
  const layerOrder = useStore(
    useShallow((state) => state.layerOrder),
  );
  const showAllLayers = useStore((state) => state.showAllLayers);
  const hideAllLayers = useStore((state) => state.hideAllLayers);
  const mapOverlayVisibility = useStore(
    (state) => state.ui.mapOverlayVisibility,
  );
  const setMapOverlayVisibility = useStore(
    (state) => state.setMapOverlayVisibility,
  );
  const setCustomWmsConfig = useStore(
    (state) => state.setCustomWmsConfig,
  );
  const customWmsConfig = useStore((state) => state.customWmsConfig);
  const [isWmsExpanded, setIsWmsExpanded] = useState(false);

  // Build code lookups for tema labels
  const codeLookups = useMemo(() => {
    const punktField = fieldsData.find(
      (f) => f.fieldKey === 'Tema_punkt',
    );
    const ledField = fieldsData.find(
      (f) => f.fieldKey === 'Tema_led',
    );

    const punktMap = new Map(
      punktField?.acceptableValues?.map((v) => [v.value, v.label]) ||
        [],
    );
    const ledMap = new Map(
      ledField?.acceptableValues?.map((v) => [v.value, v.label]) ||
        [],
    );

    return { punktMap, ledMap };
  }, []);

  // Calculate visibility stats
  const entries = getWorkspaceLayerEntries(layers, layerOrder, photoLayers);
  const visibleCount = entries.filter((entry) => entry.layer.visible).length;
  const totalCount = entries.length;

  if (totalCount === 0) {
    return (
      <div className="p-3 text-center">
        <p className="mb-3 text-gmi-heading-sm text-gmi-text-muted">
          Ingen filer er åpnet ennå.
        </p>
        <button
          type="button"
          data-add-file
          onClick={onAddFile}
          className="gmi-primary-control gmi-focus-ring px-4 py-2 text-gmi-heading-sm font-medium"
        >
          Åpne fil
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Layer controls header */}
      <div
        className="flex items-center justify-between border-b border-gmi-border bg-gmi-surface px-3 py-2"
      >
        <div className="flex items-center gap-2">
          <span
            className="text-gmi-compact font-semibold text-gmi-navy"
          >
            Lag
          </span>
          <span className="text-gmi-caption text-gmi-text-subtle">
            ({visibleCount}/{totalCount} synlige)
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => { showAllLayers(); photoSession.setAllLayersVisible(true); }}
            className="gmi-focus-ring rounded-lg px-2 py-1 text-gmi-caption font-medium text-gmi-interactive transition-colors hover:bg-gmi-surface-soft hover:text-gmi-navy"
            title="Vis alle lag"
          >
            Vis alle
          </button>
          <button
            onClick={() => { hideAllLayers(); photoSession.setAllLayersVisible(false); }}
            className="gmi-focus-ring rounded-lg px-2 py-1 text-gmi-caption font-medium text-gmi-interactive transition-colors hover:bg-gmi-surface-soft hover:text-gmi-navy"
            title="Skjul alle lag"
          >
            Skjul alle
          </button>
        </div>
      </div>

      {/* Layer list */}
      <div className="flex-1 overflow-y-auto overflow-x-visible pb-6">
        {entries.map((entry) => entry.kind === 'photo' ? (
          <PhotoLayerCard key={entry.id} layer={entry.layer} associated={entry.associated} onOpen={onOpenPhotoLayer} />
        ) : (
          <LayerPanel
            key={entry.id}
            layerId={entry.id}
            codeLookups={codeLookups}
            onAddGmiPhotos={onAddGmiPhotos}
          />
        ))}

        <GeminiReferenceCard onOpenConnection={onOpenGemini} />

        {customWmsConfig?.url && (
          <div className="py-1">
            <div className="border-b-2 border-gmi-border">
              {/* V01: the shared layer-card header (no highlight colour: the swatch slot only keeps the alignment). */}
              <div className="layer-card-header hover:bg-gmi-surface-soft">
                <input
                  type="checkbox"
                  checked={mapOverlayVisibility?.geminiWms !== false}
                  onChange={() =>
                    setMapOverlayVisibility(
                      'geminiWms',
                      mapOverlayVisibility?.geminiWms === false,
                    )
                  }
                  className="layer-card-toggle h-3.5 w-3.5 rounded border-gmi-border-strong accent-gmi-interactive text-gmi-interactive focus:ring-gmi-interactive"
                  aria-label="Vis lag Gemini WMS"
                />
                <span className="layer-card-swatch w-2 shrink-0" aria-hidden="true" />
                <div className="layer-card-title flex items-center gap-1.5">
                  <LayerTypeBadge type="WMS" />
                  <span className="truncate text-gmi-compact font-medium text-gmi-text">
                    Gemini WMS
                  </span>
                </div>
                <p className="layer-card-meta text-gmi-caption text-gmi-text-subtle">
                  Eksternt WMS-lag
                </p>
                <div className="layer-card-actions">
                <button
                  type="button"
                  onClick={() => setIsWmsExpanded((prev) => !prev)}
                  aria-expanded={isWmsExpanded}
                  className="photo-icon-button layer-card-icon-button gmi-focus-ring"
                  title={
                    isWmsExpanded
                      ? 'Skjul innstillinger'
                      : 'Vis innstillinger'
                  }
                  aria-label={
                    isWmsExpanded
                      ? 'Skjul innstillinger'
                      : 'Vis innstillinger'
                  }
                >
                  <CaretDownIcon
                    size={14}
                    weight="regular"
                    aria-hidden="true"
                    style={tieredIconStyle(14)}
                    className={`transition-transform ${isWmsExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
                </div>
              </div>

              {isWmsExpanded && (
                <div className="px-2 pb-2">
                  <div className="ml-5 border-l border-gmi-border pl-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-gmi-caption text-gmi-text-muted">
                        Opasitet
                      </span>
                      <span className="font-mono text-gmi-caption text-gmi-text-subtle">
                        {Math.round(
                          (customWmsConfig?.opacity ?? 1) * 100,
                        )}
                        %
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={Math.round(
                        (customWmsConfig?.opacity ?? 1) * 100,
                      )}
                      onChange={(e) => {
                        const nextOpacity =
                          Number(e.target.value) / 100;
                        setCustomWmsConfig({
                          ...customWmsConfig,
                          opacity: nextOpacity,
                        });
                      }}
                      className="gmi-focus-ring h-1.5 w-full accent-gmi-interactive"
                      aria-label="Opasitet for Gemini WMS"
                      aria-valuetext={`${Math.round((customWmsConfig?.opacity ?? 1) * 100)} %`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Two different imports: an ordinary survey file, or photos into a NEW FOTO layer.
          Appending to an existing FOTO layer stays in that layer's workspace (Verktøy → Legg til bilder…). */}
      <div
        className="layer-manager-add-actions border-t border-gmi-border bg-gmi-surface px-3 py-2"
      >
        <button
          type="button"
          data-add-file
          onClick={onAddFile}
          className="gmi-compact-button gmi-focus-ring flex min-w-0 flex-1 items-center justify-center gap-1.5 border border-gmi-border-strong bg-gmi-surface px-2 py-2 text-gmi-compact font-medium"
        >
          <PlusIcon size={16} weight="regular" aria-hidden="true" className="shrink-0" />
          <span className="truncate">Legg til fil</span>
        </button>
        {onAddPhotos && <button
          type="button"
          onClick={(event) => onAddPhotos(event)}
          aria-haspopup="dialog"
          className="gmi-compact-button gmi-focus-ring flex min-w-0 flex-1 items-center justify-center gap-1.5 border border-gmi-border-strong bg-gmi-surface px-2 py-2 text-gmi-compact font-medium"
        >
          <ImagesIcon size={16} weight="regular" aria-hidden="true" className="shrink-0" />
          <span className="truncate">Legg til bilder</span>
        </button>}
      </div>
    </div>
  );
}
