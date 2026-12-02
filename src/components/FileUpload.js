'use client';

import { useState, useCallback, useEffect, useId, useRef } from 'react';
import useStore from '@/lib/store';
import CrsChoiceDialog from './CrsChoiceDialog';
import { getDatasetCoordinate } from '@/lib/tracking/datasetCoordinate';
import { GMIParser } from '@/lib/parsing/gmiParser';
import { SOSIParser } from '@/lib/parsing/sosiParser';
import { KOFParser } from '@/lib/parsing/kofParser';
import { decodeGmiBytes } from '@/lib/parsing/gmiDecoding';
import { createGmiPhotoSource } from '@/lib/photos/gmiPhotoSource.mjs';
import { hasFileDrag, surveyFileDragAccepted, surveyFileDropAccepted } from '@/lib/fileDragState.mjs';
import { isSupportedSurveyFileName, surveyFileExtension, unsupportedSurveyFileMessage, UNRECOGNISED_TEXT_FILE_MESSAGE } from '@/lib/parsing/surveyFileType.mjs';
import {
  classifyCrs,
} from '@/lib/telemetry/classifiers.mjs';
import {
  buildLegacyTrackRequestBody,
  completeSuccessfulUpload,
  isTestModeEnabled,
} from '@/lib/telemetry/uploadTelemetry.mjs';
import { isTestModeActivatedFromLocation } from '@/lib/testModeActivation.mjs';

export function useFileLoader({ onComplete } = {}) {
  const setFile = useStore((state) => state.setFile);
  const startParsing = useStore((state) => state.startParsing);
  const setParsingDone = useStore((state) => state.setParsingDone);
  const setParsingError = useStore((state) => state.setParsingError);
  const setData = useStore((state) => state.setData);
  const clearData = useStore((state) => state.clearData);
  const addLayer = useStore((state) => state.addLayer);
  const removeLayer = useStore((state) => state.removeLayer);
  const restoreParsing = useStore((state) => state.restoreParsing);
  const hydrated = useStore((state) => state.hydrated === true);

  // The explicit CRS choice for a file without one. Resolves to an EPSG code, or null when the import is cancelled.
  const [crsRequest, setCrsRequest] = useState(null);
  const pendingCrsRef = useRef(null);
  const requestCrs = useCallback(
    (fileName, invalid) =>
      new Promise((resolve) => {
        const request = { fileName, invalid, resolve };
        pendingCrsRef.current = request;
        setCrsRequest(request);
      }),
    [],
  );
  const settleCrs = (epsg) => {
    pendingCrsRef.current?.resolve(epsg);
    pendingCrsRef.current = null;
    setCrsRequest(null);
  };
  // An unmounted importer never leaves an import half done.
  useEffect(() => () => {
    pendingCrsRef.current?.resolve(null);
    pendingCrsRef.current = null;
  }, []);

  const trackUploadSuccess = async (datasetCoord) => {
    try {
      await fetch('/api/track', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildLegacyTrackRequestBody(datasetCoord)),
        keepalive: true,
      });
    } catch {
      // Best-effort only; tracking should never block file parsing.
    }
  };

  const isQuotaExceededError = (err) => {
    const name = err?.name;
    const msg = String(err?.message || '');
    return (
      name === 'QuotaExceededError' ||
      msg.includes('QuotaExceededError') ||
      msg.includes('exceeded the quota') ||
      msg.includes('exceeded')
    );
  };

  const decodeSnippet = (arrayBuffer) => {
    try {
      const bytes = new Uint8Array(arrayBuffer);
      const slice = bytes.slice(0, 2000);
      // Best-effort: for sniffing only.
      return decodeGmiBytes(slice);
    } catch {
      return '';
    }
  };

  const decodeAll = (arrayBuffer) => {
    try {
      return decodeGmiBytes(new Uint8Array(arrayBuffer));
    } catch {
      return '';
    }
  };

  // Only names that passed isSupportedSurveyFileName reach this. A .txt is sniffed; unrecognised content is null.
  const detectFormat = (fileName, content) => {
    const ext = surveyFileExtension(fileName);
    if (ext === 'gmi') return 'GMI';
    if (ext === 'sos' || ext === 'sosi') return 'SOSI';
    if (ext === 'kof') return 'KOF';

    const head =
      content instanceof ArrayBuffer
        ? decodeSnippet(content)
        : (content || '').slice(0, 2000);
    if (head.includes('[GMIFILE_ASCII]')) return 'GMI';
    if (head.includes('HODE') || head.includes('.HODE'))
      return 'SOSI';

    return null;
  };

  const handleFile = useCallback(
    (file) => {
      if (!file) return;

      // Batch 2C: an unsupported file type is refused before anything is read, with its own message. File and layer
      // state are untouched; only the import error is set (dismissed or replaced like any other import error).
      if (!isSupportedSurveyFileName(file.name)) {
        setParsingError(unsupportedSurveyFileMessage(file.name));
        return;
      }

      const ext = surveyFileExtension(file.name);
      const preferArrayBuffer = ext !== 'kof';

      // What a cancelled or failed import returns to: an added file never costs the workspace it was added to.
      const {
        parsing: previousParsing,
        file: previousFile,
        data: previousData,
        layerOrder: previousLayerOrder,
      } = useStore.getState();
      const addingToWorkspace = previousLayerOrder.length > 0;
      let addedLayerId = null;

      // Update file metadata in store
      setFile({
        name: file.name,
        size: file.size,
        lastModified: file.lastModified,
        type: file.type,
        format: null,
      });

      startParsing();

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const content = e.target.result;

          if (content instanceof ArrayBuffer) {
            if (content.byteLength === 0) {
              throw new Error('Filen er tom. Velg en gyldig fil.');
            }
          } else {
            // Basic validation before parsing
            if (!content || content.trim().length === 0) {
              throw new Error('Filen er tom. Velg en gyldig fil.');
            }
          }

          const format = detectFormat(file.name, content);
          if (!format) throw new Error(UNRECOGNISED_TEXT_FILE_MESSAGE);

          // Update file metadata with detected format (shown in Oversikt)
          setFile({
            name: file.name,
            size: file.size,
            lastModified: file.lastModified,
            type: file.type,
            format,
          });

          let parsedData;
          let gmiPhotoEvidence = null;
          if (format === 'SOSI') {
            // Pass raw bytes so sosijs can detect and decode charset correctly.
            const parser = new SOSIParser(
              content instanceof ArrayBuffer ? content : content,
            );
            parsedData = parser.parse();
          } else if (format === 'KOF') {
            const kofText =
              content instanceof ArrayBuffer
                ? decodeAll(content)
                : content;
            const parser = new KOFParser(kofText);
            parsedData = parser.parse();
          } else {
            const gmiText =
              content instanceof ArrayBuffer
                ? decodeAll(content)
                : content;
            const parser = new GMIParser(gmiText);
            parsedData = parser.toObject();
            if (!parser.errors.length) gmiPhotoEvidence = createGmiPhotoSource(parser);
          }

          if (parsedData?.errors?.length > 0) {
            throw new Error(parsedData.errors[0]);
          }

          // Check if parsing yielded any data
          if (
            parsedData.points.length === 0 &&
            parsedData.lines.length === 0
          ) {
            throw new Error(
              'Ingen objekter funnet i filen. Kontroller at filen inneholder gyldige data.',
            );
          }

          let crs = classifyCrs({
            header: parsedData?.header || {},
            sourceFormat: format,
            sourceCrs: parsedData?.crsContext || null,
          });
          if (crs.crsStatus === 'missing' || crs.crsStatus === 'invalid') {
            const selectedEpsg = await requestCrs(
              file.name,
              crs.crsStatus === 'invalid',
            );
            if (selectedEpsg === null) {
              setFile(previousFile);
              restoreParsing(previousParsing);
              return;
            }
            crs = classifyCrs({
              header: parsedData?.header || {},
              sourceFormat: format,
              sourceCrs: crs,
              userChoice: selectedEpsg,
            });
            parsedData = {
              ...parsedData,
              header: {
                ...(parsedData.header || {}),
                COSYS_EPSG: selectedEpsg,
                COSYS: `UTM ${selectedEpsg === 25832 ? '32' : '33'}`,
              },
              crsContext: crs,
            };
          } else {
            parsedData = { ...parsedData, crsContext: crs };
          }

          const { warningSummary, ...parsedDataForApp } = parsedData;

          // Create file metadata object
          const fileMeta = {
            name: file.name,
            size: file.size,
            lastModified: file.lastModified,
            type: file.type,
            format,
          };

          // Always use layer system - add file as a new layer
          addedLayerId = addLayer({ file: fileMeta, data: parsedDataForApp,
            sourceInput: gmiPhotoEvidence ? { file, evidence: gmiPhotoEvidence } : null });

          // Also set legacy data/file state for backward compatibility
          setFile(fileMeta);
          setData(parsedDataForApp, { layerId: addedLayerId });
          setParsingDone();

          const datasetCoord = getDatasetCoordinate(parsedDataForApp);

          void completeSuccessfulUpload({
            telemetryInput: {
              parsedData: parsedDataForApp,
              fileName: file.name,
              fileSize: file.size,
              crs,
              datasetCoord,
              warningSummary,
            },
            datasetCoord,
            trackUploadSuccess,
            onComplete,
            testMode: isTestModeEnabled(useStore.getState().settings),
            urlTestMode: isTestModeActivatedFromLocation(),
            hydrated,
          });
        } catch (error) {
          console.error('Parsing failed');

          // Best effort: a file that failed leaves nothing of itself behind in the workspace.
          try {
            if (addedLayerId) removeLayer(addedLayerId);
          } catch {}
          if (addingToWorkspace) {
            try {
              useStore.setState({ file: previousFile, data: previousData });
            } catch {}
          }

          // Exceptionally large files can cause Zustand persist/localStorage to exceed quota.
          // In that case, avoid getting stuck in a loop of failing writes and show a simple message.
          if (isQuotaExceededError(error)) {
            const quotaMessage =
              'Filen er for stor til å lastes inn i appen. Prøv med en annen fil.';

            // Best effort: clear oversized data from state before setting the error.
            try {
              if (!addingToWorkspace) clearData();
            } catch {}

            // Best effort: clear persisted key (may already be too large).
            try {
              if (
                typeof window !== 'undefined' &&
                window.localStorage
              ) {
                window.localStorage.removeItem(
                  'gmi-validator-storage',
                );
              }
            } catch {}

            try {
              setParsingError(quotaMessage);
            } catch {
              // Last-resort fallback if persistence keeps throwing.
              if (typeof window !== 'undefined' && window.alert) {
                window.alert(quotaMessage);
              }
            }

            return;
          }

          // Provide user-friendly Norwegian error message
          const userMessage =
            error.message.startsWith('Ugyldig') ||
            error.message.startsWith('Feil') ||
            error.message.startsWith('Ingen') ||
            error.message.startsWith('Innholdet') ||
            error.message.startsWith('Filen')
              ? error.message
              : `Kunne ikke lese filen: ${error.message}`;
          setParsingError(userMessage);
        }
      };
      reader.onerror = () => {
        if (addingToWorkspace) setFile(previousFile);
        setParsingError(
          'Kunne ikke lese filen. Kontroller at filen er tilgjengelig og prøv igjen.',
        );
      };

      // Decode GMI from its actual bytes with the shared production decoder.
      if (preferArrayBuffer) {
        reader.readAsArrayBuffer(file);
      } else {
        reader.readAsText(file, 'ISO-8859-1');
      }
    },
    [
      setFile,
      startParsing,
      setData,
      setParsingDone,
      setParsingError,
      clearData,
      addLayer,
      removeLayer,
      restoreParsing,
      requestCrs,
      onComplete,
      hydrated,
    ],
  );

  // Every caller renders this: it is the only place a pending CRS choice can be answered.
  const crsDialog = crsRequest && (
    <CrsChoiceDialog
      fileName={crsRequest.fileName}
      invalid={crsRequest.invalid}
      onCancel={() => settleCrs(null)}
      onConfirm={settleCrs}
    />
  );

  return { handleFile, crsDialog };
}

export default function FileUpload({
  onComplete,
  isAddingLayer = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);
  const formatsId = useId();
  const { handleFile, crsDialog } = useFileLoader({ onComplete });

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(hasFileDrag(e) && surveyFileDragAccepted(e.dataTransfer));
  }, []);

  const onDragLeave = useCallback((e) => {
    e.preventDefault();
    // Moving between the zone's own children is not leaving it.
    if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);

      if (surveyFileDropAccepted(e.dataTransfer)) {
        handleFile(e.dataTransfer.files[0]);
      }
    },
    [handleFile],
  );

  const onInputChange = useCallback(
    (e) => {
      if (e.target.files && e.target.files.length > 0) {
        const file = e.target.files[0];
        // The same file can be chosen again after a cancelled or failed import.
        e.target.value = '';
        handleFile(file);
      }
    },
    [handleFile],
  );

  return (
    <>
    {crsDialog}
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`
        border-2 border-dashed rounded-xl p-12 text-center transition-colors
        ${
          isDragging
            ? 'border-gmi-interactive bg-gmi-cyan-soft'
            : 'border-gmi-border-strong bg-gmi-surface-soft hover:border-gmi-interactive'
        }
      `}
    >
      <div className="flex flex-col items-center justify-center gap-4">
        <svg
          aria-hidden="true"
          className={`w-12 h-12 ${
            isDragging ? 'text-gmi-interactive' : 'text-gmi-text-subtle'
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>

        <div className="text-gmi-title font-medium text-gmi-navy">
          {isDragging ? 'Slipp filen her' : 'Dra og slipp fil her'}
        </div>

        <div className="text-gmi-heading-sm text-gmi-text-subtle">eller</div>

        <button
          type="button"
          data-file-picker
          aria-describedby={formatsId}
          onClick={() => inputRef.current?.click()}
          className="gmi-primary-control gmi-focus-ring cursor-pointer px-6 py-2"
        >
          Velg fil
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".gmi,.sos,.sosi,.kof,.txt"
          onChange={onInputChange}
        />

        <p id={formatsId} className="mt-2 text-gmi-compact text-gmi-text-subtle">
          Støtter .gmi, .sos/.sosi og .kof
        </p>
      </div>
    </div>
    </>
  );
}
