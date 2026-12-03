'use client';

import { useState, useEffect, useRef } from 'react';
import { CircleNotchIcon, MapTrifoldIcon, WarningCircleIcon, XIcon, CaretRightIcon } from '@phosphor-icons/react';
import useStore from '@/lib/store';
import useModalDialog, { MODAL_OVERLAY_RESET } from './useModalDialog';

import {
  parseWmsServiceAddress, readSavedWmsAddress, wmsBasicAuthHeader,
  wmsCapabilitiesProxyUrl, WMS_URL_STORAGE_KEY,
} from '@/lib/wmsAddress.mjs';

const ADDRESS_ERRORS = {
  invalid_address: 'Oppgi en gyldig HTTPS-adresse til en Gemini WMS-tjeneste.',
  credentials_in_address: 'Bruk påloggingsfeltene for brukernavn og passord. Fjern påloggingsopplysningene fra WMS-adressen.',
  invalid_parameters: 'WMS-adressen har parametere som ikke støttes. Bruk tjenesteadressen eller en GetCapabilities-lenke uten tilgangsopplysninger.',
};


export default function WmsLayerModal({ isOpen, onClose }) {
  const setCustomWmsConfig = useStore(
    (state) => state.setCustomWmsConfig,
  );
  const customWmsConfig = useStore((state) => state.customWmsConfig);

  const [url, setUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [layers, setLayers] = useState('');
  const [error, setError] = useState(null);
  const [addressError, setAddressError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [availableLayers, setAvailableLayers] = useState([]);
  const [isFetchingLayers, setIsFetchingLayers] = useState(false);
  const [layersError, setLayersError] = useState(null);

  const formRef = useRef(null);
  const modal = useModalDialog(isOpen, onClose, { initialFocus: '#wms-url' });

  useEffect(() => {
    if (!isOpen) return;
    try {
      const saved = readSavedWmsAddress(window.localStorage);
      const active = customWmsConfig?.url;
      setUrl(active ? parseWmsServiceAddress(active).toString() : saved.url);
      setLayers(customWmsConfig?.layers ?? '');
      if (saved.discarded) setAddressError('Den lagrede WMS-adressen kan ikke brukes. Oppgi tjenesteadressen på nytt.');
    } catch {
      setUrl('');
      setAddressError('Kunne ikke lese WMS-adressen. Oppgi tjenesteadressen på nytt.');
    }
  }, [isOpen, customWmsConfig]);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setAddressError(null);
      setError(null);
      setIsLoading(false);
    }
  }, [isOpen]);

  const getAddress = () => {
    if (!url.trim()) {
      setAddressError('Du må oppgi en WMS-URL.');
      return null;
    }
    try {
      const address = parseWmsServiceAddress(url).toString();
      setAddressError(null);
      return address;
    } catch (failure) {
      setAddressError(ADDRESS_ERRORS[failure.code] ?? ADDRESS_ERRORS.invalid_address);
      return null;
    }
  };

  const getAuthHeader = (setMessage) => {
    if (!username.trim() || !password.trim()) {
      setMessage('Du må oppgi brukernavn og passord.');
      return null;
    }
    try {
      return wmsBasicAuthHeader(username.trim(), password);
    } catch {
      setMessage('Gemini WMS bruker Basic-innlogging med tegn fra Latin-1. Brukernavnet kan ikke inneholde kolon, og feltene kan ikke inneholde kontrolltegn.');
      return null;
    }
  };

  const fetchCapabilitiesLayers = async (address, authHeader) => {
    const response = await fetch(wmsCapabilitiesProxyUrl(address), {
      headers: { 'x-wms-auth': authHeader },
    });
    if (!response.ok) throw new Error('WMS layer lookup failed');

    const doc = new DOMParser().parseFromString(await response.text(), 'text/xml');
    const names = Array.from(doc.querySelectorAll('Layer > Name'))
      .map((node) => node.textContent)
      .filter(Boolean);
    return Array.from(new Set(names));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const address = getAddress();
    if (!address) return;
    const authHeader = getAuthHeader(setError);
    if (!authHeader) return;

    setIsLoading(true);
    try {
      let resolvedLayers = layers.trim();
      if (!resolvedLayers) {
        setShowAdvanced(true);
        const available = await fetchCapabilitiesLayers(address, authHeader);
        if (available.length === 0) {
          setError('Fant ingen WMS-lag. Sjekk tilgang og URL.');
          return;
        }
        if (available.length > 1) setAvailableLayers(available);
        resolvedLayers = available.join(',');
        setLayers(resolvedLayers);
      }

      try {
        localStorage.setItem(WMS_URL_STORAGE_KEY, address);
      } catch {
        setError('Kunne ikke lagre WMS-adressen i nettleseren.');
        return;
      }
      setCustomWmsConfig({
        url: address,
        username: username.trim(),
        password,
        layers: resolvedLayers,
        opacity: customWmsConfig?.opacity ?? 1,
        enabled: true,
      });
      onClose();
    } catch {
      setError('Kunne ikke hente WMS-lag. Sjekk URL og tilgang.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveWms = () => {
    let storageError = false;
    try {
      localStorage.removeItem(WMS_URL_STORAGE_KEY);
    } catch {
      storageError = true;
    }
    setCustomWmsConfig(null);
    setUrl('');
    setUsername('');
    setPassword('');
    setLayers('');
    if (storageError) {
      setError('WMS er koblet fra. Kunne ikke fjerne den lagrede WMS-adressen fra nettleseren.');
    } else {
      onClose();
    }
  };


  const toggleLayerSelection = (layerName) => {
    const current = layers
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean);
    const next = new Set(current);
    if (next.has(layerName)) {
      next.delete(layerName);
    } else {
      next.add(layerName);
    }
    setLayers(Array.from(next).join(','));
  };

  const handleFetchLayers = async () => {
    setLayersError(null);
    const address = getAddress();
    if (!address) return;
    const authHeader = getAuthHeader(setLayersError);
    if (!authHeader) return;
    setIsFetchingLayers(true);

    try {
      const unique = await fetchCapabilitiesLayers(address, authHeader);
      if (unique.length === 0) {
        setLayersError('Fant ingen lag i GetCapabilities');
      }
      setAvailableLayers(unique);
    } catch {
      setLayersError('Kunne ikke hente lagliste. Sjekk URL og tilgang.');
    } finally {
      setIsFetchingLayers(false);
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      {...modal}
      aria-labelledby="wms-dialog-title"
      className={`fixed inset-0 z-[10002] flex items-center justify-center bg-gmi-ink/60 ${MODAL_OVERLAY_RESET}`}
      onClick={onClose}
    >
      <div
        className="gmi-elevated-surface rounded-2xl w-[min(calc(100vw-2rem),620px)] flex max-h-[calc(100dvh-2rem)] flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-none items-center justify-between p-4 border-b border-gmi-border">
          <div className="flex items-center gap-2">
            <MapTrifoldIcon size={20} weight="regular" aria-hidden="true" className="text-gmi-interactive" />
            <h2 id="wms-dialog-title" className="text-gmi-title font-semibold text-gmi-navy">
              Legg til Gemini WMS
            </h2>
          </div>
          <button
            onClick={onClose}
            className="gmi-compact-button gmi-focus-ring p-1"
            aria-label="Lukk Gemini WMS"
          >
            <XIcon size={20} weight="regular" aria-hidden="true" className="text-gmi-text-subtle" />
          </button>
        </div>

        {/* Body */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4"
        >
          {/* Security notice */}
          <div data-validation-tone="warning" className="gmi-validation-panel rounded-lg border p-3">
            <div className="flex items-start gap-2">
              <WarningCircleIcon size={16} weight="regular" aria-hidden="true" className="gmi-validation-accent mt-0.5 shrink-0" />
              <div className="text-gmi-compact">
                <strong>Sikkerhet:</strong> URL-en lagres lokalt i
                nettleseren din for enklere bruk. Brukernavn og
                passord lagres <strong>ikke</strong> – du må oppgi dem
                på nytt hver gang du åpner siden. Bruk gjerne
                passordbehandleren i nettleseren din.
              </div>
            </div>
          </div>

          {/* URL Input */}
          <div>
            <label
              htmlFor="wms-url"
              className="block text-gmi-heading-sm font-medium text-gmi-text mb-1"
            >
              WMS URL
            </label>
            <input
              type="url"
              id="wms-url"
              name="url"
              autoComplete="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setAddressError(null);
              }}
              aria-invalid={Boolean(addressError)}
              aria-describedby={addressError ? 'wms-address-error' : undefined}
              placeholder="https://eksempel.geminisuite.com/portal/api/proxy/map/wms"
              className="gmi-compact-field w-full px-3 py-2 text-gmi-heading-sm"
              required
            />
          </div>

          {/* Username Input */}
          <div>
            <label
              htmlFor="wms-username"
              className="block text-gmi-heading-sm font-medium text-gmi-text mb-1"
            >
              Brukernavn
            </label>
            <input
              type="text"
              id="wms-username"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ditt brukernavn"
              className="gmi-compact-field w-full px-3 py-2 text-gmi-heading-sm"
              required
            />
          </div>

          {/* Password Input */}
          <div>
            <label
              htmlFor="wms-password"
              className="block text-gmi-heading-sm font-medium text-gmi-text mb-1"
            >
              Passord
            </label>
            <input
              type="password"
              id="wms-password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ditt passord"
              className="gmi-compact-field w-full px-3 py-2 text-gmi-heading-sm"
              required
            />
          </div>

          {/* Advanced options toggle */}
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            aria-expanded={showAdvanced}
            className="gmi-focus-ring rounded-lg flex items-center gap-1 text-gmi-heading-sm text-gmi-interactive hover:underline"
          >
            <CaretRightIcon
              size={12}
              weight="regular"
              aria-hidden="true"
              className={`transition-transform ${showAdvanced ? 'rotate-90' : ''}`}
            />
            Avanserte innstillinger
          </button>

          {/* Advanced options */}
          {showAdvanced && (
            <div className="pl-4 border-l-2 border-gmi-border">
              <div>
                <label
                  htmlFor="wms-layers"
                  className="block text-gmi-heading-sm font-medium text-gmi-text mb-1"
                >
                  WMS-lag (valgfritt)
                </label>
                <input
                  type="text"
                  id="wms-layers"
                  name="layers"
                  value={layers}
                  onChange={(e) => setLayers(e.target.value)}
                  placeholder="f.eks. va_ledninger,va_kummer"
                  className="gmi-compact-field w-full px-3 py-2 text-gmi-heading-sm"
                />
                <p className="mt-1 text-gmi-compact text-gmi-text-subtle">
                  Kommaseparert liste over lag. Står feltet tomt, brukes alle
                  lagene tjenesten tilbyr.
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleFetchLayers}
                    disabled={isFetchingLayers}
                    className="gmi-compact-button gmi-focus-ring inline-flex h-[var(--gmi-control,32px)] items-center justify-center gap-2 whitespace-nowrap border border-gmi-border-strong bg-gmi-surface px-3 text-gmi-compact font-medium disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isFetchingLayers
                      ? 'Henter lag...'
                      : 'Hent lagliste'}
                  </button>
                  {layersError && (
                    <span data-validation-tone="error" className="text-gmi-compact text-[color:var(--validation-text)]">
                      {layersError}
                    </span>
                  )}
                </div>

                {availableLayers.length > 0 && (
                  <div className="gmi-elevated-surface mt-3 max-h-40 overflow-auto rounded-lg bg-gmi-surface-soft">
                    <div className="border-b border-gmi-border bg-gmi-surface-soft px-2 py-1 text-gmi-compact text-gmi-text-muted">
                      Klikk for å velge lag
                    </div>
                    <ul className="divide-y divide-gmi-border">
                      {availableLayers.map((layerName) => {
                        const isSelected = layers
                          .split(',')
                          .map((l) => l.trim())
                          .includes(layerName);
                        return (
                          <li key={layerName}>
                            <button
                              type="button"
                              onClick={() =>
                                toggleLayerSelection(layerName)
                              }
                              className={`gmi-focus-ring w-full rounded-lg px-2 py-1 text-left text-gmi-compact ${
                                isSelected
                                  ? 'gmi-selected-control'
                                  : 'text-gmi-text hover:bg-gmi-surface-soft'
                              }`}
                            >
                              {layerName}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error message */}
          {(addressError || error) && (
            <div role="alert" data-validation-tone="error" className="gmi-validation-panel rounded-lg border p-3">
              <p id={addressError ? 'wms-address-error' : undefined} className="text-gmi-heading-sm">{addressError || error}</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2">
            {customWmsConfig ? (
              <button
                type="button"
                onClick={handleRemoveWms}
                data-validation-tone="error"
                className="gmi-compact-button gmi-focus-ring inline-flex h-[calc(var(--gmi-control,32px)+4px)] items-center justify-center whitespace-nowrap px-3 text-gmi-heading-sm text-[color:var(--validation-text)] hover:bg-[color:var(--validation-bg)]"
              >
                Fjern WMS
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="gmi-compact-button gmi-focus-ring inline-flex h-[calc(var(--gmi-control,32px)+4px)] items-center justify-center gap-2 whitespace-nowrap border border-gmi-border-strong bg-gmi-surface px-4 text-gmi-heading-sm font-medium"
              >
                Avbryt
              </button>
              <button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className="gmi-primary-control gmi-focus-ring inline-flex h-[calc(var(--gmi-control,32px)+4px)] items-center justify-center gap-2 whitespace-nowrap px-4 text-gmi-heading-sm"
              >
                {isLoading && (
                  <CircleNotchIcon size={16} weight="regular" aria-hidden="true" className="motion-safe:animate-spin" />
                )}
                {customWmsConfig ? 'Oppdater' : 'Legg til'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
