'use client';

import { useMemo } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react';
import { FCODE_COLORS, LEGEND_ITEMS, getLegendSvg } from './MapInner';
import { LINE_LEGEND_ITEMS, getLineLegendSwatchStyle } from '@/lib/map/lineStyle.mjs';
import useStore from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import { useMapPanePresentation } from './MapPanePresentationProvider';
import usePhotoSession from './photos/usePhotoSession';
import { PhotoMapDisplayModes, photoDeliveryLegendItems } from './photos/PhotoMapDisplayCard';
import { photoThumbnailsVisible } from '@/lib/photos/photoMarkerPresentation.mjs';

/**
 * MapLegend — Floating legend overlay for the map
 *
 * Displays infrastructure type symbols with their meanings.
 * Can be collapsed/expanded by the user.
 * Only shows symbols that are present in the current data.
 * In multi-layer mode, merges categories from all visible layers.
 */
export default function MapLegend({ photoDisplay = null }) {
  const { photoLayers } = usePhotoSession();
  // Photo display modes belong with the other map display controls, not in another floating panel.
  // They follow effective visibility: hidden while Rettinger suppresses the markers.
  const showPhotoModes = Boolean(photoDisplay) && !photoDisplay.suppressed && photoLayers.some((layer) => layer.visible && layer.placedCount > 0);
  const { legendCollapsed: isCollapsed, toggleLegend } = useMapPanePresentation();
  const data = useStore((state) => state.data);
  const layers = useStore((state) => state.layers);
  const layerOrder = useStore(
    useShallow((state) => state.layerOrder),
  );
  const isMultiLayerMode = layerOrder && layerOrder.length > 0;

  // Get categories that are actually present in the data (merged from all visible layers)
  const presentCategories = useMemo(() => {
    const categories = new Set();

    if (isMultiLayerMode) {
      // Collect categories from all visible layers
      for (const layerId of layerOrder) {
        const layer = layers[layerId];
        if (!layer || !layer.visible || !layer.data) continue;

        // Check points in this layer
        if (layer.data.points) {
          layer.data.points.forEach((point) => {
            const fcode = point.attributes?.S_FCODE;
            if (fcode) {
              categories.add(fcode);
            }
          });
        }

        // Check lines in this layer
        if (layer.data.lines) {
          layer.data.lines.forEach((line) => {
            const fcode = line.attributes?.S_FCODE;
            if (fcode) {
              categories.add(fcode);
            }
          });
        }
      }
    } else {
      // Legacy single-data mode
      if (!data) return categories;

      // Check points
      if (data.points) {
        data.points.forEach((point) => {
          const fcode = point.attributes?.S_FCODE;
          if (fcode) {
            categories.add(fcode);
          }
        });
      }

      // Check lines
      if (data.lines) {
        data.lines.forEach((line) => {
          const fcode = line.attributes?.S_FCODE;
          if (fcode) {
            categories.add(fcode);
          }
        });
      }
    }

    return categories;
  }, [data, isMultiLayerMode, layers, layerOrder]);

  // Filter legend items to only show those present in data
  const visibleLegendItems = useMemo(() => {
    if (presentCategories.size === 0) return [];

    return LEGEND_ITEMS.filter((item) => {
      // Check if any S_FCODE in the data matches this category
      for (const fcode of presentCategories) {
        const fcodeStr = String(fcode).toUpperCase();

        // Check category matches
        if (
          item.category === 'water' &&
          (fcodeStr.includes('VL') || fcodeStr.includes('VANN'))
        )
          return true;
        if (
          item.category === 'wastewater' &&
          (fcodeStr.includes('SP') || fcodeStr.includes('SPILLVANN'))
        )
          return true;
        if (
          item.category === 'stormwater' &&
          (fcodeStr.includes('OV') || fcodeStr.includes('OVERVANN'))
        )
          return true;
        if (
          item.category === 'drainage' &&
          (fcodeStr.includes('DR') || fcodeStr.includes('DREN'))
        )
          return true;
        if (item.category === 'manhole' && fcodeStr.includes('KUM'))
          return true;
        if (
          item.category === 'sls_slu' &&
          (fcodeStr === 'SLS' || fcodeStr === 'SLU')
        )
          return true;
        if (
          item.category === 'san' &&
          (fcodeStr === 'SAN' || fcodeStr.includes('SAN'))
        )
          return true;
        if (item.category === 'div' && fcodeStr === 'DIV')
          return true;
        if (
          item.category === 'anboring' &&
          (fcodeStr === 'ANB' || fcodeStr.includes('ANBORING'))
        )
          return true;
        if (item.category === 'grokonstr' && fcodeStr === 'GRØKONSTR')
          return true;
        if (item.category === 'krn' && fcodeStr === 'KRN')
          return true;
        if (item.category === 'grn' && fcodeStr === 'GRN')
          return true;
        if (item.category === 'lok' && fcodeStr === 'LOK')
          return true;
      }
      return false;
    });
  }, [presentCategories]);

  // Don't show legend if no data or no visible items
  const hasData = isMultiLayerMode
    ? layerOrder.some((id) => layers[id]?.visible && layers[id]?.data)
    : !!data;
  const hasVisibleLegend = hasData && visibleLegendItems.length > 0;

  if (!hasVisibleLegend && !showPhotoModes) {
    return null;
  }

  return (
    <div
      className="gmi-elevated-surface absolute bottom-20 right-4 z-1000 overflow-hidden rounded-lg text-gmi-text"
      style={{
        maxWidth: '200px',
      }}
    >
      {/* Header with collapse toggle */}
      <button
        onClick={toggleLegend}
        className="gmi-focus-ring flex w-full items-center justify-between border-b border-gmi-border bg-gmi-surface-soft px-3 py-2 text-left transition-colors hover:bg-gmi-border"
        aria-expanded={!isCollapsed}
      >
        <span
          className="text-gmi-heading-sm font-semibold text-gmi-navy"
        >
          Tegnforklaring
        </span>
        <CaretDownIcon
          size={16}
          weight="regular"
          aria-hidden="true"
          className={`text-gmi-text-muted transition-transform ${isCollapsed ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Legend items */}
      {!isCollapsed && (
        <div className="max-h-80 overflow-y-auto p-2">
          {showPhotoModes && <section aria-label="Bilder på kartet" className={`photo-map-legend-photos px-1${hasVisibleLegend ? ' mb-3 border-b border-gmi-border pb-2' : ''}`} data-legend-photos>
            <div className="mb-1.5 text-gmi-compact font-semibold text-gmi-text-muted">Bilder</div>
            <PhotoMapDisplayModes mode={photoDisplay.mode} onModeChange={photoDisplay.onChange} zoom={photoDisplay.zoom} />
            {/* Main-map photo markers are always coloured by delivery choice, like the FOTO default. */}
            <ul className="photo-map-display-legend" aria-label="Leveringsvalg">
              {photoDeliveryLegendItems({ thumbnails: photoThumbnailsVisible(photoDisplay.mode, photoDisplay.zoom), keys: ['gmi', 'gml', 'excluded', 'mixed'] })}
            </ul>
          </section>}
          {hasVisibleLegend && <>
          <div className="mb-2 px-1 text-gmi-compact font-semibold text-gmi-text-muted">
            Punktsymboler
          </div>
          <div className="space-y-1">
            {visibleLegendItems.map((item) => (
              <div
                key={item.category}
                className="flex items-center gap-2 rounded px-1 py-0.5"
              >
                <div
                  className="shrink-0"
                  dangerouslySetInnerHTML={{
                    __html: getLegendSvg(
                      item.category,
                      item.color,
                      18,
                    ),
                  }}
                />
                <span className="truncate text-gmi-compact text-gmi-text" title={item.label}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          {/* Line legend */}
          <div className="mt-3 mb-2 border-t border-gmi-border px-1 pt-2 text-gmi-compact font-semibold text-gmi-text-muted">
            Linjer
          </div>
          <div className="space-y-1">
            {LINE_LEGEND_ITEMS.map(({ fcode, label }) => (
              <div key={fcode} className="flex items-center gap-2 px-1 py-0.5">
                <div
                  className="w-5 h-0.5 shrink-0"
                  style={getLineLegendSwatchStyle(fcode, (code) => FCODE_COLORS[code])}
                />
                <span className="text-gmi-compact text-gmi-text">{label}</span>
              </div>
            ))}
          </div>

          {/* Highlight indicator */}
          <div className="mt-3 mb-2 border-t border-gmi-border px-1 pt-2 text-gmi-compact font-semibold text-gmi-text-muted">
            Markering
          </div>
          <div className="flex items-center gap-2 px-1 py-0.5">
            <div className="w-4 h-4 border-2 border-[#00FFFF] rounded-full bg-white shrink-0"></div>
            <span className="text-gmi-compact text-gmi-text">
              Markert objekt
            </span>
          </div>
          </>}
        </div>
      )}
    </div>
  );
}
