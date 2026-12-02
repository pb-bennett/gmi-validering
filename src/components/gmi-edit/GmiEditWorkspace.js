'use client';

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, DownloadSimpleIcon, TableIcon, TrashIcon, XIcon } from '@phosphor-icons/react';
import useStore from '@/lib/store';
import { gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import {
  describeGmiEditStatus, gmiChangeSetCells, gmiChangeSetDependents, gmiEditDownloadState, gmiEditMessage,
  gmiChangeSetTableScope, gmiObjectKey, gmiObjectFocusIntent, scopeToTableTab, summarizeGmiEditCounts, GMI_EDIT_TABLE_VIEWS,
} from '@/lib/gmiEditView.mjs';
import { isGmiHyperlinkTransferSet } from '@/lib/gmi-edit/index.mjs';
import PhotoIconButton, { usePhotoIconTooltip } from '@/components/photos/PhotoIconButton';
import GmiHistoryButton from '@/components/GmiHistoryButton';
import useGmiEditLayer from './useGmiEditLayer';
import GmiObjectEditor from './GmiObjectEditor';
import GmiChangeList from './GmiChangeList';
import GmiExportDialog from './GmiExportDialog';
import GmiConfirmDialog from './GmiConfirmDialog';
import GmiBatchInspector from './GmiBatchInspector';
import GmiChangeSetDetail from './GmiChangeSetDetail';
import { gmiSelectionTargets, gmiIndividualSelection } from '@/lib/gmiBatchInspectorView.mjs';
import { gmiValidatorReturnTarget } from '@/lib/gmiValidatorEditing.mjs';
import GmiFullValidation from './GmiFullValidation';
import GmiLayerFilters from './GmiLayerFilters';
import './gmiEdit.css';

export const GMI_EDIT_INSPECTOR_ROOT_ID = 'gmi-edit-inspector-root';

// Unavailable stays focusable (aria-disabled) so the shared tooltip, not a native title, can explain why.
function DownloadRevisedButton({ editable, onOpen }) {
  const ref = useRef(null);
  usePhotoIconTooltip(ref, editable ? '' : 'Filen kan ikke lastes ned som revidert GMI fordi den ikke kan rettes sikkert.', 'Last ned revidert GMI');
  return <button ref={ref} type="button" className="gmi-primary-control gmi-focus-ring gmi-edit-download" aria-disabled={!editable || undefined}
    onClick={(event) => { if (!editable) { event.preventDefault(); return; } onOpen(); }}>
    <DownloadSimpleIcon size={16} aria-hidden="true" /> Last ned revidert GMI
  </button>;
}

function tableFeatureId(layerId, target) {
  return `${scopeToTableTab(target.scope)}-${layerId}-${target.sourceIndex}`;
}

/**
 * Rettinger: individual corrections of one imported GMI survey layer.
 * Left panel (this component): layer and session status, filters, change
 * list, undo/redo and the revised-GMI download. The object editor is
 * portalled into the right inspector slot rendered by the page.
 */
export default function GmiEditWorkspace({ layerId, inspectorRoot = null, onExit, onGuardChange, onDraftChange, effective, configs, onConfigCommit }) {
  // Opted out of the React Compiler: it turns optional chains on nullable session views (`view?.x`)
  // into non-optional memo dependencies and crashes before a session exists. Derived values are
  // memoized explicitly per published editing revision instead.
  'use no memo';
  const { layer, status, descriptor, view, openError, retry } = useGmiEditLayer(layerId, { autoOpen: true });
  const closeWorkspace = useStore((state) => state.closeGmiEditWorkspace);
  const setHighlightedFeature = useStore((state) => state.setHighlightedFeature);
  const viewObjectInMap = useStore((state) => state.viewObjectInMap);
  const openLayerDataTable = useStore((state) => state.openLayerDataTable);
  const setLayerDataTableTab = useStore((state) => state.setLayerDataTableTab);
  const tableOpenOnLayer = useStore((state) => state.ui.layerDataTable?.isOpen && state.ui.layerDataTable?.layerId === layerId);

  const [tab, setTab] = useState('filter');
  const [selected, setSelected] = useState(null);
  const [activeChangeSetId, setActiveChangeSetId] = useState(null);
  const [pending, setPending] = useState(null);   // { title, body, confirmLabel, run }
  const [exportOpen, setExportOpen] = useState(false);
  const [notice, setNotice] = useState(null);   // { tone, text, redoOperation?, undoOperation? }
  const [softFocusNotice, setSoftFocusNotice] = useState(null);
  const noticeRef = useRef(null), focusNotice = useRef(false);
  const [formRevision, setFormRevision] = useState(0);
  const handoff = useStore((state) => state.gmiEditWorkspace?.layerId === layerId ? state.gmiEditWorkspace.handoff : null);
  const [batchInspector, setBatchInspector] = useState(handoff?.mode === 'batch');
  const batchHighlightId = useRef(null);
  const selection = useStore((state) => state.gmiEditSelection);
  const [individualBinding, setIndividualBinding] = useState(null);
  const individual = gmiIndividualSelection(view, selection, selected, individualBinding);
  const individualStatus = useRef(null);
  useEffect(() => { if (individualBinding) individualStatus.current?.focus(); }, [individualBinding]);
  // A history entry shown in the right inspector (read-only ChangeSet details).
  const [detailId, setDetailId] = useState(null);
  const closeBatchInspector = useCallback(() => {
    // A map or zoom interaction may have highlighted another object since the batch table click.
    if (batchHighlightId.current && useStore.getState().ui.highlightedFeatureId === batchHighlightId.current) {
      setHighlightedFeature(null);
    }
    batchHighlightId.current = null;
    setBatchInspector(false);
  }, [setHighlightedFeature]);
  const objectDirtyRef = useRef(false), batchDirtyRef = useRef(false), batchResetRef = useRef(null);
  const dirtyRef = useRef(false);
  const onDirtyChange = useCallback((dirty) => { objectDirtyRef.current = dirty; dirtyRef.current = dirty || batchDirtyRef.current; if (!dirty) setSoftFocusNotice(null); onDraftChange?.(dirtyRef.current); }, [onDraftChange]);
  const onBatchDirtyChange = useCallback((dirty) => { batchDirtyRef.current = dirty; dirtyRef.current = dirty || objectDirtyRef.current; onDraftChange?.(dirtyRef.current); }, [onDraftChange]);
  const registerBatchReset = useCallback((reset) => { batchResetRef.current = reset; }, []);

  // The Data Table owns geometry. Preserve its explicit per-layer choice; a fresh layer defaults to lines.
  const enterObjectTable = useEffectEvent(() => {
    if (!layer || handoff) return; // H3 already committed table, geometry and reveal atomically.
    const storedTab = useStore.getState().ui.layerDataTable?.activeTabByLayer?.[layerId];
    openLayerDataTable(layerId);
    setLayerDataTableTab(layerId, storedTab || (layer.data?.lines?.length ? 'ledninger' : 'punkter'));
  });
  useEffect(() => { enterObjectTable(); }, [layerId]);
  // Also covers temporary workspace unmounts, e.g. opening FOTO through the page guard.
  const mountGeneration = useRef({ generation: 0 });
  useEffect(() => {
    const lifecycle = mountGeneration.current, generation = ++lifecycle.generation;
    return () => queueMicrotask(() => {
      // Strict Mode replays effects without leaving the workspace.
      if (lifecycle.generation !== generation) return;
      if (useStore.getState().gmiEditSelection?.binding.layerId === layerId) useStore.setState({ gmiEditSelection: null });
      useStore.setState({ gmiBatchInspectorRequest: null, gmiBatchTableReview: null, gmiEditTableExpanded: false, gmiBatchInspectorLayerId: null, gmiEditColumnFocus: null });
    });
  }, [layerId]);
  // The Data Table shows a batch-mode indicator instead of «Rediger valgte» while this is open.
  useEffect(() => {
    if (!batchInspector) return undefined;
    useStore.setState({ gmiBatchInspectorLayerId: layerId });
    return () => { if (useStore.getState().gmiBatchInspectorLayerId === layerId) useStore.setState({ gmiBatchInspectorLayerId: null }); };
  }, [batchInspector, layerId]);

  const presentation = describeGmiEditStatus(descriptor);
  const editable = presentation.editable && Boolean(view);
  const selectedKey = selected ? gmiObjectKey(selected.scope, selected.sourceIndex) : null;
  const selectedObject = selected ? (selected.scope === 'line' ? layer?.data?.lines : layer?.data?.points)?.[selected.sourceIndex] ?? null : null;

  /** Guard unsubmitted object and batch values before running the requested action. */
  const guard = useCallback((run) => {
    const objectDirty = objectDirtyRef.current;
    const batchDirty = batchDirtyRef.current;
    if (!objectDirty && !batchDirty) { run(); return; }
    const bothDirty = objectDirty && batchDirty;
    const what = bothDirty ? 'objektet og masseendringen' : objectDirty ? 'objektet' : 'masseendringen';
    setPending({
      title: bothDirty ? 'Forkaste begge utkastene?' : 'Forkaste endringer i skjemaet?',
      body: <p>Du har skrevet inn verdier for {what} som ikke er lagt til som retting. Går du videre, forkastes de. Rettinger som allerede er lagt til, beholdes.</p>,
      confirmLabel: bothDirty ? 'Forkast begge utkastene' : 'Forkast skjemaet',
      // The next action can be cancelled by the staged-corrections guard, leaving
      // this workspace mounted. Reset the editor's local form even in that case.
      run: () => { batchResetRef.current?.(); onDirtyChange(false); onBatchDirtyChange(false); setFormRevision((revision) => revision + 1); run(); },
    });
  }, [onDirtyChange, onBatchDirtyChange]);

  useEffect(() => {
    useStore.setState({ gmiEditWorkspaceGuard: guard });
    return () => { if (useStore.getState().gmiEditWorkspaceGuard === guard) useStore.setState({ gmiEditWorkspaceGuard: null }); };
  }, [guard]);
  // Also handles a new handoff while this workspace is already mounted.
  const enterHandoff = useEffectEvent(() => {
    if (!handoff) return;
    setIndividualBinding(null);
    setBatchInspector(handoff.mode === 'batch'); batchHighlightId.current = null;
    setSelected(handoff.focus); setActiveChangeSetId(null); setDetailId(null); setNotice(null);
    setFormRevision((revision) => revision + 1);
  });
  useEffect(() => { enterHandoff(); }, [handoff]);
  const handoffError = useStore((state) => state.gmiEditHandoffError);

  const highlight = useCallback((target) => {
    setHighlightedFeature(tableFeatureId(layerId, target));
  }, [layerId, setHighlightedFeature]);

  const syncObjectTable = useCallback((target) => {
    const state = useStore.getState();
    const table = state.ui.layerDataTable;
    // A Validator inspection pins its own geometry. An explicit selection in
    // Rettinger returns the open table to this layer's ordinary object browser.
    if (table?.isOpen && (table.layerId !== layerId || state.objectTableInspection)) openLayerDataTable(layerId);
    setLayerDataTableTab(layerId, scopeToTableTab(target.scope));
  }, [layerId, openLayerDataTable, setLayerDataTableTab]);

  const select = useCallback((target, changeSetId = null, { individual = false, soft = false, toggleActive = false } = {}) => {
    const sameObject = selected && target.scope === selected.scope && target.sourceIndex === selected.sourceIndex;
    const intent = gmiObjectFocusIntent({ soft, batchInspector: batchInspector && !individual, dirty: dirtyRef.current, sameObject: sameObject && !individual });
    if (intent === 'membership') return;
    if (intent === 'retain') {
      setSoftFocusNotice('Objektet er valgt, men ikke åpnet. Legg til eller forkast rettingen du arbeider med først.');
      return;
    }
    setSoftFocusNotice(null);
    if (intent === 'inspect') {
      const objects = target.scope === 'line' ? layer?.data?.lines : layer?.data?.points;
      if (!objects?.[target.sourceIndex]) return;
      const featureId = tableFeatureId(layerId, target);
      const active = useStore.getState().ui.highlightedFeatureId;
      batchHighlightId.current = toggleActive && active === featureId ? null : featureId;
      setHighlightedFeature(batchHighlightId.current);
      syncObjectTable(target);
      return;
    }
    // Choosing an object always returns the inspector from ChangeSet details to the editor.
    if (!individual && selected && target.scope === selected.scope && target.sourceIndex === selected.sourceIndex) {
      setActiveChangeSetId(changeSetId); setDetailId(null); highlight(target); syncObjectTable(target); return;
    }
    const accept = () => {
      if (individual) {
        const current = useStore.getState().gmiEditSelection;
        const itinerary = gmiIndividualSelection(view, current, target);
        if (!itinerary.ok || itinerary.index < 0) return;
        closeBatchInspector(); setIndividualBinding(current.binding);
      }
      setSelected(target); setActiveChangeSetId(changeSetId); setDetailId(null); highlight(target);
      syncObjectTable(target);
    };
    if (intent === 'focus') accept(); else guard(accept);
  }, [guard, highlight, selected, syncObjectTable, batchInspector, layer, layerId, setHighlightedFeature, view, closeBatchInspector]);

  const editIndividually = () => {
    const itinerary = gmiIndividualSelection(view, useStore.getState().gmiEditSelection, null);
    if (itinerary.ok) select(itinerary.targets[0], null, { individual: true });
  };
  const returnToSelection = () => guard(() => {
    setIndividualBinding(null); setDetailId(null); setBatchInspector(true);
  });
  const stepSelection = (offset) => guard(() => {
    const live = gmiIndividualSelection(view, useStore.getState().gmiEditSelection, selected, individualBinding);
    if (live.ok && live.index >= 0 && live.targets[live.index + offset]) select(live.targets[live.index + offset]);
  });

  const onBatchRequest = useEffectEvent((request) => {
    if (!request || request.layerId !== layerId) return;
    useStore.setState({ gmiBatchInspectorRequest: null });
    if (request.mode === 'individual') { if (view) editIndividually(); return; }
    if (batchInspector || !view) return;
    guard(() => {
      // Re-read after the draft confirmation; its scope may have changed.
      const selection = useStore.getState().gmiEditSelection;
      const result = gmiSelectionTargets(view, selection);
      if (!result.ok && result.code !== 'line-only') return;
      setBatchInspector(true);
      setIndividualBinding(null);
      useStore.getState().changeGmiEditSelection(layerId, { type: 'show-only', value: true }, selection.binding);
      syncObjectTable({ scope: selection.scope });
    });
  });
  useEffect(() => useStore.subscribe((state, previous) => {
    if (state.gmiBatchInspectorRequest !== previous.gmiBatchInspectorRequest) onBatchRequest(state.gmiBatchInspectorRequest);
  }), []);

  // Row clicks in the Data Table arrive as one-shot store requests.
  const onObjectRequest = useEffectEvent((request) => {
    if (!request || request.layerId !== layerId) return;
    useStore.getState().clearGmiEditObjectRequest(request);
    select({ scope: request.scope, sourceIndex: request.sourceIndex }, null, { soft: request.soft === true, toggleActive: !request.soft });
  });
  useEffect(() => useStore.subscribe((state, previous) => {
    if (state.gmiEditObjectRequest !== previous.gmiEditObjectRequest) onObjectRequest(state.gmiEditObjectRequest);
  }), []);

  const locate = () => {
    const coordinates = selectedObject?.coordinates;
    const vertex = coordinates?.length ? (selected.scope === 'point' ? coordinates[0] : coordinates[Math.floor(coordinates.length / 2)]) : null;
    if (!vertex || vertex.x === undefined || vertex.y === undefined) { setNotice({ tone: 'warning', text: 'Objektet har ingen koordinater som kan vises.' }); return; }
    const tableTab = scopeToTableTab(selected.scope);
    viewObjectInMap(`${tableTab}-${layerId}-${selected.sourceIndex}`, [vertex.y, vertex.x], 20, {
      layerId, objectType: selected.scope === 'line' ? 'pipe' : 'point',
      lineIndex: selected.scope === 'line' ? selected.sourceIndex : undefined, pointIndex: selected.scope === 'point' ? selected.sourceIndex : undefined,
    });
  };

  const exit = () => guard(() => { closeWorkspace(); onExit?.(); });

  // Page-level actions that would unmount this workspace (global reset, opening FOTO) go through the same
  // draft guard and dialog. Only the boolean "draft exists" leaves this component; the draft itself stays in the editor.
  useEffect(() => {
    onGuardChange?.(guard);
    return () => onGuardChange?.(null);
  }, [onGuardChange, guard]);

  const runTransition = (result, text, extra = null) => {
    if (!result.ok) { setNotice({ tone: 'error', text: gmiEditMessage(result.code) }); return false; }
    setNotice({ tone: 'ok', text, ...extra });
    return true;
  };
  const undoOperation = view?.undo;
  const redoOperation = view?.redo.at(-1);
  const operationLabel = (operation) => operation.kind === 'discard-all' ? 'alle rettinger' : operation.changeSet.label || operation.changeSet.id;
  const historyLabel = (action, operation) => `${action}${operation.kind === 'stage' ? '' : ' forkasting'}: ${operationLabel(operation)}`;
  const firstObjectOf = (changeSet) => {
    const cell = changeSet ? gmiChangeSetCells(changeSet)[0] : null;
    return cell ? { scope: cell.scope, sourceIndex: cell.sourceIndex } : null;
  };
  const undo = ({ reveal = true } = {}) => {
    const ok = runTransition(gmiEditSessions.undo(view.handle), historyLabel('Angret', undoOperation), { redoOperation: undoOperation });
    const target = firstObjectOf(undoOperation.changeSet);
    if (ok && target && reveal) select(target, undoOperation.kind === 'discard' ? undoOperation.changeSet.id : null);
    return ok;
  };
  /** Open one history entry's details in the right inspector (through the draft guard). */
  const showChangeSet = (id) => {
    if (detailId === id && !batchInspector) { setDetailId(null); return; }
    guard(() => {
      closeBatchInspector(); setDetailId(id); setActiveChangeSetId(id);
      // Batch 1B.4B: explicit navigation shows the entry's geometry (a transfer's points); a mixed entry keeps the tab.
      const scope = gmiChangeSetTableScope(view?.changeSets.find((entry) => entry.id === id));
      if (scope) syncObjectTable({ scope });
    }, batchInspector ? 'masseendringen' : 'objektet');
  };
  /** Review a correction in the Data Table: Foreslått, its geometry, edited fields in focus. */
  const showProposed = (changeSet) => {
    const state = useStore.getState(), table = state.ui.layerDataTable;
    if (!table?.isOpen || table.layerId !== layerId || state.objectTableInspection) openLayerDataTable(layerId);
    // A hyperlink transfer has no ordinary cells; its S_HYPERLINK cells are shown the same way (Batch 1B.2B).
    const cells = gmiChangeSetCells(changeSet);
    if (cells[0]) setLayerDataTableTab(layerId, scopeToTableTab(cells[0].scope));
    useStore.getState().setGmiEditTableView(layerId, GMI_EDIT_TABLE_VIEWS.PROPOSED);
    const scope = cells[0]?.scope;
    if (scope) useStore.getState().requestLayerTableReveal(layerId,
      cells.filter((cell) => cell.scope === scope), [...new Set(cells.map((cell) => cell.field))]);
  };
  // H4: only an active ChangeSet that touches objects handed off from the Validator has rule context.
  const validatorCheck = (changeSet) => view?.changeSets.includes(changeSet) && gmiValidatorReturnTarget(layerId, handoff, { changeSet })
    ? () => useStore.getState().openGmiValidatorFromRettinger(layerId, { changeSet }) : null;
  const renderChangeSet = (changeSet, variant) => {
    const index = view.changeSets.findIndex((entry) => entry.id === changeSet.id);
    // A staged batch's «Angre» unmounts with its details: keyboard focus continues on the undo notice («Gjør om»).
    return <GmiChangeSetDetail key={changeSet.id} layerId={layerId} changeSet={changeSet} number={index + 1} effective={view.effective}
      downloadState={gmiEditDownloadState(status) === 'downloaded' ? 'downloaded' : 'unsaved'} editable={editable}
      isLast={undoOperation?.kind === 'stage' && undoOperation.changeSet === changeSet} variant={variant}
      onSelectObject={(target, id) => select(target, id)} onShowProposed={showProposed}
      onCheckInValidator={variant === 'staged' ? validatorCheck(changeSet) : null}
      onUndo={() => { if (undo({ reveal: false }) && variant === 'staged') focusNotice.current = true; }} renderDiscard={renderDiscard} onClose={variant === 'history' ? () => setDetailId(null) : undefined} />;
  };
  const redo = () => {
    const target = firstObjectOf(redoOperation.changeSet);
    if (runTransition(gmiEditSessions.redo(view.handle), historyLabel('Gjort om', redoOperation)) && target) {
      select(target, redoOperation.kind === 'stage' ? redoOperation.changeSet.id : null);
    }
  };
  /** Contextual «Gjør om» (notice, Endringer): the footer redo, then keep keyboard focus on the result. */
  const redoInContext = () => { focusNotice.current = true; redo(); };
  useEffect(() => {
    if (!focusNotice.current) return;
    focusNotice.current = false; noticeRef.current?.focus();
  }, [notice]);
  // S5/T2: after a successful stage the Data Table shows Foreslått, unless the user chose Original.
  const showStagedResult = () => useStore.getState().showGmiEditProposedAfterStage(layerId);
  const discard = (id) => {
    const label = view.changeSets.find((entry) => entry.id === id)?.label || id;
    const dependents = gmiChangeSetDependents(view.changeSets, id);
    const perform = () => {
      const result = gmiEditSessions.discard(view.handle, id);
      runTransition(result, `Forkastet: ${label}${dependents.length ? '. Senere rettinger er beholdt; kontroller dem.' : ''}`, { undoOperation: result.session?.undo.at(-1) });
      if (activeChangeSetId === id) setActiveChangeSetId(null);
      if (detailId === id) setDetailId(null);
    };
    if (!dependents.length) { perform(); return; }
    setPending({
      title: 'Forkaste en tidligere retting?',
      body: <>
        <p>«{label}» kan være forutsetningen for senere rettinger. De blir <strong>ikke</strong> forkastet automatisk:</p>
        <ul className="gmi-edit-unsaved-layers">{dependents.map((entry) => <li key={entry.id}>{entry.label || entry.id}
          {entry.reasons.includes('same-object') ? ' – retter samme objekt' : ''}{entry.reasons.includes('conflict') ? ' – erstattet verdier fra denne' : ''}
          {entry.reasons.includes('eligibility') ? ' – utvalget ble beregnet med denne rettingen' : ''}</li>)}</ul>
        <p>For eksempel kan en SDR-retting bygge på en rettet Material-verdi. Kontroller de senere rettingene etterpå.</p>
      </>,
      confirmLabel: 'Forkast likevel',
      run: perform,
    });
  };
  const renderDiscard = (changeSet) => {
    const label = `Forkast ${changeSet.label || changeSet.id}`;
    const laterTransfer = isGmiHyperlinkTransferSet(changeSet) &&
      view.changeSets.slice(view.changeSets.indexOf(changeSet) + 1).some(isGmiHyperlinkTransferSet);
    if (laterTransfer) return <PhotoIconButton icon={TrashIcon} size={14} label={label}
      tooltip={gmiEditMessage('transfer-set-has-later-transfers')} unavailable />;
    return <button type="button" className="gmi-edit-icon-text gmi-focus-ring" aria-label={label} onClick={() => discard(changeSet.id)}>
      <TrashIcon size={14} weight="regular" aria-hidden="true" /> Forkast
    </button>;
  };
  const movedLinks = view?.changeSets.findLast(isGmiHyperlinkTransferSet)?.transfers.length || 0;
  const discardAll = () => setPending({
    title: 'Forkaste alle rettinger?',
    body: <p>{view.changeSets.length === 1 ? 'Rettingen' : `Alle ${view.changeSets.length} rettinger`} for laget fjernes{status?.unsaved ? ', og de er ikke lastet ned' : ''}.{movedLinks > 0 && ` Forkastingen omfatter ${movedLinks} ${movedLinks === 1 ? 'flyttet bildelenke' : 'flyttede bildelenker'}.`} Du kan angre forkastingen.</p>,
    confirmLabel: 'Forkast alle',
    run: () => {
      const result = gmiEditSessions.discardAll(view.handle);
      runTransition(result, 'Alle rettinger er forkastet.', { undoOperation: result.session?.undo.at(-1) });
      setActiveChangeSetId(null);
    },
  });

  if (!layer) return null;
  // Undone/discarded entries close their details automatically.
  const detailChangeSet = detailId ? view?.changeSets.find((changeSet) => changeSet.id === detailId) || null : null;
  const counts = summarizeGmiEditCounts(status);
  const downloadState = gmiEditDownloadState(status);
  const noticeRedo = editable && redoOperation && notice?.redoOperation === redoOperation;
  const noticeUndo = editable && undoOperation && notice?.undoOperation === undoOperation;
  const problem = openError && descriptor?.state !== 'editable' && descriptor?.state !== 'read-only' && descriptor?.state !== 'error' ? gmiEditMessage(openError) : null;

  return <section className="gmi-edit-workspace" aria-label="Rettinger" data-gmi-edit-state={descriptor?.state || 'none'}>
    <header className="gmi-edit-header">
      <div className="gmi-edit-title-row">
        <div className="min-w-0">
          <p className="gmi-edit-kicker">Rettinger</p>
          <h1 title={layer.name}>{layer.name}</h1>
        </div>
        <PhotoIconButton icon={XIcon} size={18} label="Lukk Rettinger" onClick={exit} className="gmi-workspace-close" data-workspace-close="rettinger" />
      </div>
      <p className="gmi-edit-status-line">
        <span className="gmi-edit-status-pill" data-tone={presentation.tone} data-gmi-edit-status>{presentation.label}</span>
        {counts && <span data-gmi-edit-counts>{counts}</span>}
        {downloadState === 'unsaved' && <span className="gmi-edit-download-pill" data-download-state="unsaved">Ikke lastet ned</span>}
        {downloadState === 'downloaded' && <span className="gmi-edit-download-pill" data-download-state="downloaded">Lastet ned</span>}
      </p>
      {presentation.message && <div className="gmi-edit-message" data-tone={presentation.tone} role={presentation.tone === 'error' ? 'alert' : 'status'}>
        <p>{presentation.message}</p>
        {(descriptor?.state === 'error' || descriptor?.state === 'invalidated') && <button type="button" className="gmi-edit-link" onClick={retry}>Åpne filen på nytt</button>}
      </div>}
      {problem && <p className="gmi-edit-message" data-tone="error" role="alert">{problem}</p>}
      {softFocusNotice && <p className="gmi-edit-message" data-gmi-soft-focus-notice role="status">{softFocusNotice}</p>}
      {notice && <p ref={noticeRef} tabIndex={-1} className="gmi-edit-message gmi-edit-notice" data-tone={notice.tone} role="status">{notice.text}
        {noticeRedo && <>{' '}<button type="button" className="gmi-edit-link gmi-focus-ring" data-gmi-context-redo="notice" onClick={redoInContext}>Gjør om</button></>}
        {noticeUndo && <>{' '}<button type="button" className="gmi-edit-link gmi-focus-ring" data-gmi-context-undo="notice" onClick={() => {
          focusNotice.current = true; undo();
        }}>Angre</button></>}</p>}
    </header>
    <GmiFullValidation view={view} layerId={layerId} guard={guard} effective={effective} />
    <div className="gmi-edit-tabs" role="tablist" aria-label="Rettinger">
      <button type="button" role="tab" aria-selected={tab === 'filter'} className="gmi-focus-ring" onClick={() => setTab('filter')}>Filter</button>
      <button type="button" role="tab" aria-selected={tab === 'changes'} className="gmi-focus-ring" onClick={() => setTab('changes')}>
        Endringer{view?.changeSets.length ? ` (${view.changeSets.length})` : ''}
      </button>
      {!tableOpenOnLayer && <PhotoIconButton icon={TableIcon} size={16} label="Åpne datatabell" className="gmi-edit-tab-tool" onClick={() => openLayerDataTable(layerId)} />}
    </div>
    <div className="gmi-edit-body">
      {tab === 'filter' ? <GmiLayerFilters layerId={layerId} layer={layer} status={status} effective={effective} />
        : <GmiChangeList changeSets={view?.changeSets || []} redoCount={view?.redo.length || 0} effective={view?.effective}
          redoLabel={redoOperation ? historyLabel('Gjør om', redoOperation) : null} onRedo={editable && view?.summary.canRedo ? redoInContext : undefined} activeChangeSetId={activeChangeSetId}
          detailChangeSetId={batchInspector ? null : detailChangeSet?.id || null} editable={editable} onSelectObject={(target, id) => select(target, id)}
          renderDiscard={renderDiscard} onShowDetail={view ? showChangeSet : undefined} />}
    </div>
    <footer className="gmi-edit-footer">
      <div className="gmi-edit-history">
        <GmiHistoryButton direction="undo" label="Angre siste retting" tooltip={view?.summary.canUndo ? historyLabel('Angre', undoOperation) : 'Ingenting å angre'}
          unavailable={!editable || !view?.summary.canUndo} onClick={undo} />
        <GmiHistoryButton direction="redo" label="Gjør om retting" tooltip={view?.summary.canRedo ? historyLabel('Gjør om', redoOperation) : 'Ingenting å gjøre om'}
          unavailable={!editable || !view?.summary.canRedo} onClick={redo} />
        {editable && view.changeSets.length > 0 && <button type="button" className="gmi-edit-link gmi-focus-ring" onClick={discardAll}>Forkast alle</button>}
      </div>
      <DownloadRevisedButton editable={editable} onOpen={() => guard(() => setExportOpen(true))} />
    </footer>
    {inspectorRoot && createPortal(batchInspector && view ? <GmiBatchInspector key={`batch:${formRevision}`} view={view} onDirtyChange={onBatchDirtyChange} registerReset={registerBatchReset}
      onClose={closeBatchInspector} onRequestClose={() => guard(closeBatchInspector)}
      renderChangeSet={(changeSet) => renderChangeSet(changeSet, 'staged')}
      onStaged={(changeSet) => { setTab('changes'); setActiveChangeSetId(changeSet.id); setNotice(null); showStagedResult(); }} />
      : detailChangeSet && view ? <div className="gmi-edit-editor">{renderChangeSet(detailChangeSet, 'history')}</div>
      : <>{individualBinding && <nav className="gmi-individual-selection" aria-label="Rett én og én" data-gmi-individual-selection>
        <button type="button" className="gmi-edit-link gmi-focus-ring" data-gmi-individual-back onClick={returnToSelection}><ArrowLeftIcon size={14} weight="regular" aria-hidden="true" /> Tilbake til utvalget</button>
        <p ref={individualStatus} tabIndex={-1} className="gmi-focus-ring" role="status">{individual.ok && individual.index >= 0 ? `Objekt ${individual.index + 1} av ${individual.targets.length} i utvalget`
          : 'Objektet er ikke lenger i et gyldig utvalg. Gå tilbake til utvalget.'}</p>
        <div className="gmi-edit-history">
          <button type="button" className="gmi-compact-button gmi-focus-ring border border-gmi-border-strong px-2 py-1" disabled={!individual.ok || individual.index <= 0}
            data-gmi-individual-step="previous" onClick={() => stepSelection(-1)}><CaretLeftIcon size={14} weight="regular" aria-hidden="true" /> Forrige</button>
          <button type="button" className="gmi-compact-button gmi-focus-ring border border-gmi-border-strong px-2 py-1" disabled={!individual.ok || individual.index < 0 || individual.index >= individual.targets.length - 1}
            data-gmi-individual-step="next" onClick={() => stepSelection(1)}>Neste <CaretRightIcon size={14} weight="regular" aria-hidden="true" /></button>
        </div>
      </nav>}<GmiObjectEditor key={`${selectedKey}:${view?.handle.sessionId || descriptor?.state}:${formRevision}`} view={view} status={descriptor}
      object={selectedObject} scope={selected?.scope} sourceIndex={selected?.sourceIndex} onDirtyChange={onDirtyChange} onLocate={locate} onStaged={showStagedResult}
      validatorCheck={validatorCheck} onShowChangeSet={(id) => { setTab('changes'); setActiveChangeSetId(id); }} /></>, inspectorRoot)}
    {exportOpen && view && <GmiExportDialog layerId={layerId} configs={configs} onConfigCommit={onConfigCommit} onClose={() => setExportOpen(false)} />}
    {handoffError && <p role="alert">{handoffError}</p>}
    {pending && <GmiConfirmDialog title={pending.title} confirmLabel={pending.confirmLabel} testId="workspace"
      onCancel={() => setPending(null)} onConfirm={() => { const run = pending.run; setPending(null); run(); }}>{pending.body}</GmiConfirmDialog>}
  </section>;
}
