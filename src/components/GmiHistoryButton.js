'use client';

import { useRef } from 'react';
import { ArrowUUpLeftIcon, ArrowUUpRightIcon } from '@phosphor-icons/react';
import { usePhotoIconTooltip } from './photos/PhotoIconButton';

const ICONS = Object.freeze({ undo: ArrowUUpLeftIcon, redo: ArrowUUpRightIcon });
const TEXT = Object.freeze({ undo: 'Angre', redo: 'Gjør om' });

// Labelled history control (D7), shared by Rettinger and FOTO: visible «Angre» / «Gjør om» with one icon pair app-wide.
// The accessible name may name the operation more fully but always contains the visible text. The tooltip names the
// operation. Unavailable stays focusable (aria-disabled) so the shared tooltip can explain why; clicks are no-ops.
export default function GmiHistoryButton({ direction, label = TEXT[direction], tooltip = label, unavailable = false, keyshortcuts, onClick, className = '' }) {
  const ref = useRef(null);
  usePhotoIconTooltip(ref, tooltip, label);
  const Icon = ICONS[direction];
  return <button ref={ref} type="button" aria-label={label} aria-disabled={unavailable || undefined} aria-keyshortcuts={keyshortcuts}
    data-icon-tooltip={tooltip} data-history={direction}
    className={`gmi-history-button gmi-compact-button gmi-focus-ring${className ? ` ${className}` : ''}`}
    onClick={(event) => { if (unavailable) { event.preventDefault(); return; } onClick?.(event); }}>
    <Icon weight="regular" aria-hidden="true" />{TEXT[direction]}
  </button>;
}
