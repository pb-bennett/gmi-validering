'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { GearSixIcon, PlugsConnectedIcon, PlugsIcon, PlusIcon } from '@phosphor-icons/react';
import useStore from '@/lib/store';
import { readGeminiConnection } from '@/lib/gemini-wfs/geminiConnection.mjs';
import useGeminiSession from './gemini-wfs/useGeminiSession';
import PhotoIconButton from './photos/PhotoIconButton';

export default function MapServicesControl({ onOpenWfs, onOpenWms }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const id = useId();
  const session = useGeminiSession();
  const wmsConfigured = useStore((state) => Boolean(state.customWmsConfig));
  const WmsIcon = wmsConfigured ? GearSixIcon : PlusIcon;
  const wfsState = session.connectionStatus === 'connected' ? 'Tilkoblet'
    : session.connectionStatus === 'credentials-required' ? 'Krever tilgang'
    : open && (session.connection || readGeminiConnection()) ? 'Konfigurert' : null;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [open]);

  const choose = (openDialog) => {
    // The modal captures the durable trigger as its focus return target.
    trigger.current?.focus();
    setOpen(false);
    openDialog();
  };
  const optionClass = 'gmi-compact-button gmi-focus-ring grid w-full grid-cols-[16px_1fr] items-start gap-2 px-2 py-1.5 text-left';

  return <div ref={root} className="relative" onBlur={(event) => {
    if (open && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <PhotoIconButton icon={PlugsConnectedIcon} label="Karttjenester" tooltip={open ? '' : 'Karttjenester'}
      buttonRef={trigger} expanded={open} controls={id} onClick={() => setOpen((value) => !value)} className="gmi-map-services-trigger shadow backdrop-blur" />
    <div id={id} hidden={!open} role="group" aria-label="Karttjenester"
      className="gmi-elevated-surface absolute bottom-full left-0 mb-2 w-60 rounded-xl p-1.5">
      <button type="button" className={optionClass} aria-label="Åpne Gemini WFS" aria-describedby={`${id}-wfs`}
        onClick={() => choose(onOpenWfs)}>
        <PlugsIcon size={16} weight="regular" aria-hidden="true" className="mt-0.5" />
        <span><span className="block text-gmi-compact font-semibold text-gmi-navy">Gemini WFS</span>
          <span id={`${id}-wfs`} className="block text-gmi-caption text-gmi-text-muted">Hent VA-data fra Gemini{wfsState && ` · ${wfsState}`}</span></span>
      </button>
      <button type="button" className={optionClass} aria-label={wmsConfigured ? 'Endre WMS-innstillinger' : 'Legg til Gemini WMS'}
        aria-describedby={`${id}-wms`} onClick={() => choose(onOpenWms)}>
        <WmsIcon size={16} weight="regular" aria-hidden="true" className="mt-0.5" />
        <span><span className="block text-gmi-compact font-semibold text-gmi-navy">WMS</span>
          <span id={`${id}-wms`} className="block text-gmi-caption text-gmi-text-muted">{wmsConfigured ? 'Konfigurert · Endre innstillinger' : 'Legg til karttjeneste'}</span></span>
      </button>
    </div>
  </div>;
}
