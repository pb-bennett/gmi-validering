'use client';

import { useEffect, useRef } from 'react';
import { attachPhotoIconTooltip } from './photoIconTooltip';

export function usePhotoIconTooltip(ref, text, label, tone) {
  const handle = useRef(null);
  useEffect(() => {
    handle.current = attachPhotoIconTooltip(ref.current);
    return () => { handle.current?.destroy(); handle.current = null; };
  }, [ref]);
  useEffect(() => { handle.current?.update({ text, label, tone }); }, [text, label, tone]);
}

// `size` is the Standard-tier icon size; the Large tier adds --gmi-icon-step (globals.css), so call sites keep one value.
// A recipe whose glyph scales with its container (map controls) sets --gmi-icon-glyph on the button instead.
export const tieredIconStyle = (size) => {
  const length = `var(--gmi-icon-glyph, calc(${size}px + var(--gmi-icon-step, 0px)))`;
  return { width: length, height: length };
};

// A button that keeps its own classes and footprint but uses the shared tooltip instead of a native title: icon-only
// controls outside the PhotoIconButton recipe, and controls whose unavailable state is explained. `tooltip` defaults to
// the accessible name; an empty tooltip shows nothing. A tooltip that differs from the name becomes its description.
export function TooltipButton({ tooltip, tooltipTone, buttonRef, children, ...rest }) {
  const ownRef = useRef(null);
  const ref = buttonRef || ownRef;
  const label = rest['aria-label'];
  const text = tooltip === undefined ? label : tooltip;
  usePhotoIconTooltip(ref, text, label, tooltipTone);
  return <button ref={ref} type="button" data-icon-tooltip={text || undefined} {...rest}>{children}</button>;
}

// Every icon-only control in the FOTO workspace: aria-label, hover/focus tooltip, no native title.
// Unavailable controls stay focusable (aria-disabled) so the tooltip can explain why; clicks are no-ops.
export default function PhotoIconButton({ icon: Icon, label, tooltip = label, onClick, pressed, expanded, controls,
  unavailable = false, keyshortcuts, size = 16, className = '', children, buttonRef, tooltipTone, ...rest }) {
  const ownRef = useRef(null);
  const ref = buttonRef || ownRef;
  usePhotoIconTooltip(ref, tooltip, label, tooltipTone);
  return <button ref={ref} type="button" aria-label={label} aria-pressed={pressed} aria-expanded={expanded} aria-controls={controls}
    aria-disabled={unavailable || undefined} aria-keyshortcuts={keyshortcuts} data-icon-tooltip={tooltip}
    className={`photo-icon-button gmi-compact-button gmi-focus-ring${unavailable ? ' photo-icon-button-unavailable' : ''}${className ? ` ${className}` : ''}`}
    onClick={(event) => { if (unavailable) { event.preventDefault(); return; } onClick?.(event); }} {...rest}>
    <Icon size={size} weight="regular" aria-hidden="true" style={tieredIconStyle(size)} />
    {children}
  </button>;
}
