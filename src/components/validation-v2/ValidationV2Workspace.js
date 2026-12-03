'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { XIcon, FunnelIcon, ArrowsDownUpIcon, ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import PhotoIconButton from '@/components/photos/PhotoIconButton';
import useStore from '@/lib/store';
import { loadedGmiSources } from '@/lib/photos/loadedGmiSource.mjs';
import { preparePhotoLinkReviewHandoff } from '@/lib/photos/photoHyperlinkReview.mjs';
import { deliveryMessage } from '@/lib/delivery/deliveryWizard.mjs';
import { validateGmiDataset } from '@/lib/gmi-edit/index.mjs';
import { gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import useGmiEditLayer from '@/components/gmi-edit/useGmiEditLayer';
import { getDatasetRevision } from '@/lib/validation-v2/datasetRevision';
import { createValidationV2ViewController } from '@/lib/validation-v2/validationViewController';
import {
  createValidationV2Input,
  getValidationV2GeometrySelection,
  isCurrentValidationV2Result,
  isGmiLayer,
} from '@/lib/validation-v2/uiIntegration';
import {
  ValidationV2SortMode,
  ValidationV2StatusFilter,
  createValidationV2PresentationState,
  getValidationV2PresentationRules,
  getValidationV2RulePresentations,
  getValidationV2SortModeLabel,
  getValidationV2StatusFilterLabel,
  reduceValidationV2PresentationState,
} from '@/lib/validation-v2/resultPresentation';
import { composeFieldInformation } from '@/lib/validation-v2/registry/fieldInformation';
import { ValidationV2DiagnosticType, getValidationV2DependencyPresentation, getValidationV2DiagnosticPresentation } from '@/lib/validation-v2/diagnostics';
import { buildValidatorFieldInspectionRequest } from '@/lib/validation-v2/tableInspection';
import ValidationV2RuleList from './ValidationV2RuleList';
import ValidationV2FieldInfoModal from './ValidationV2FieldInfoModal';
import ValidationV2FieldInspector from './ValidationV2FieldInspector';
import useEffectiveGmiProposal from './useEffectiveGmiProposal';
import usePhotoSession from '@/components/photos/usePhotoSession';
import { committedDeliveryPhotoLayer } from '@/lib/photos/photoExportConfig.mjs';

const EMPTY_RULE_RESULTS = Object.freeze([]);

function getVisibleExpansionKeys(ruleResults, geometryScope, options) {
  return getValidationV2PresentationRules(ruleResults, geometryScope, options)
    .map((presentation) => presentation.expansionKey);
}

function UnknownFields({ diagnostics }) {
  if (diagnostics.length === 0) return null;
  const unknownCount = diagnostics.filter(
    (diagnostic) => diagnostic.classification === 'UNKNOWN_SOURCE_FIELD',
  ).length;
  return (
    <details className="mt-2 border-t border-gmi-border pt-2 text-gmi-caption">
      <summary className="cursor-pointer font-medium text-gmi-text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-gmi-interactive">
        Andre felt i datasettet · {diagnostics.length}
      </summary>
      <div className="mt-1 text-gmi-text-subtle">
        {unknownCount} ukjente · {diagnostics.length - unknownCount} kjente, men ikke støttede
      </div>
    </details>
  );
}

export default function ValidationV2Workspace({ sidebarWidth, canDockInspector, onDockedInspectorChange, photoExportConfigs, onDeliveryScope }) {
  'use no memo';
  const referenceDate = useStore((state) => state.gmiValidatorReferenceDate);
  const datasetPreferences = useStore((state) => state.gmiValidatorDatasets);
  const focus = useStore((state) => state.gmiValidatorFocus);
  const [correctionError, setCorrectionError] = useState(null);
  const layers = useStore((state) => state.layers);
  const layerOrder = useStore((state) => state.layerOrder);
  const toggleFieldValidation = useStore((state) => state.toggleFieldValidation);
  const openObjectTable = useStore((state) => state.openObjectTable);
  const closeValidatorOwnedObjectTable = useStore((state) => state.closeValidatorOwnedObjectTable);
  const inspection = useStore((state) => state.objectTableInspection);
  const inspectionTable = useStore((state) => state.ui.layerDataTable);
  const expandedLayerId = useStore((state) => state.ui.expandedLayerId);
  const availableLayerIds = useMemo(
    () => layerOrder.filter((layerId) => layers[layerId]?.data),
    [layerOrder, layers],
  );
  const preferredLayerId = focus?.layerId || expandedLayerId;
  const initialLayerId = availableLayerIds.includes(preferredLayerId)
    ? preferredLayerId
    : availableLayerIds[0] || '';
  const [controller] = useState(() =>
    createValidationV2ViewController((input) => validateGmiDataset(input.dataset, { layerId: input.layerId, referenceDate: input.referenceDate }))
  );
  const [requestedLayerId, setRequestedLayerId] = useState(initialLayerId);
  const [viewState, setViewState] = useState(() => controller.selectLayer(layers[initialLayerId]));
  const [runTarget, setRunTarget] = useState(null);
  const [runError, setRunError] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [selectedValidatorField, setSelectedValidatorField] = useState(null);
  const [activeFieldTab, setActiveFieldTab] = useState('result');
  const [inspectorHost, setInspectorHost] = useState(null);
  const fieldInfoOpenerRef = useRef(null);
  const [presentationState, dispatchPresentation] = useReducer(
    reduceValidationV2PresentationState,
    undefined,
    createValidationV2PresentationState,
  );

  const selectedLayerId = availableLayerIds.includes(requestedLayerId)
    ? requestedLayerId
    : availableLayerIds[0] || '';
  const importedLayer = layers[selectedLayerId];
  const { view: editView, descriptor } = useGmiEditLayer(selectedLayerId, {
    autoOpen: isGmiLayer(importedLayer),
  });
  const proposed = useMemo(() => {
    if (!editView) return null;
    try { return gmiEditSessions.proposed(editView.handle); }
    catch { return { ok: false }; }
  }, [editView]);
  const wantsProposed = datasetPreferences[selectedLayerId] === 'proposed';
  const effective = useEffectiveGmiProposal(wantsProposed ? editView?.handle : null, editView?.session, photoExportConfigs);
  const { photoLayers } = usePhotoSession();
  const scopeLayers = editView ? photoLayers.filter((layer) => layer.spatialSources.some(({ loadedBinding }) =>
    loadedBinding?.inputId === editView.handle.inputId && loadedGmiSources.isLive(loadedBinding))) : [];
  const scopeId = committedDeliveryPhotoLayer(photoExportConfigs, selectedLayerId);
  const effectiveBasis = effective?.status === 'verified' ? effective.basis : null;
  const proposedDataset = effectiveBasis ? effective.dataset : proposed?.dataset;
  const datasetKind = wantsProposed && proposed?.ok ? 'proposed' : 'original';
  const datasetLabel = datasetKind === 'proposed' ? 'Foreslått' : 'Original';
  const selectedLayer = useMemo(() => datasetKind === 'proposed' ? { ...importedLayer, data: proposedDataset } : importedLayer,
    [importedLayer, datasetKind, proposedDataset]);
  const selectedRevision = selectedLayer?.data
    ? getDatasetRevision(selectedLayer.data)
    : null;
  const isCurrentResult = isCurrentValidationV2Result(
    viewState.result,
    selectedLayerId,
    selectedRevision,
  );
  const isCurrentRun = isCurrentValidationV2Result(
    runTarget,
    selectedLayerId,
    selectedRevision,
  );
  const result = isCurrentResult && viewState.result.runContext.referenceDate === referenceDate ? viewState.result : null;
  const isGmi = isGmiLayer(selectedLayer);
  const pointCount = selectedLayer?.data?.points?.length || 0;
  const lineCount = selectedLayer?.data?.lines?.length || 0;
  const activeGeometry = viewState.geometryTab;
  const workspaceIdentity = JSON.stringify({
    layer: selectedLayerId,
    geometry: activeGeometry,
  });
  const dockedInspectorVisible = Boolean(
    canDockInspector && inspectorHost && selectedValidatorField &&
    selectedValidatorField.layerId === selectedLayerId &&
    selectedValidatorField.datasetRevision === selectedRevision &&
    selectedValidatorField.geometryScope === activeGeometry
  );
  const previousWorkspaceIdentityRef = useRef(workspaceIdentity);
  const previousDatasetRef = useRef(null);
  const geometryView = result ? viewState.geometryView : null;
  const activeRuleResults = geometryView?.ruleResults || EMPTY_RULE_RESULTS;
  const geometrySummary = geometryView?.summary || null;
  const searchPresentations = useMemo(
    () => getValidationV2PresentationRules(activeRuleResults, activeGeometry, {
      searchQuery: presentationState.searchQuery,
      statusFilter: ValidationV2StatusFilter.ALL,
      sortMode: presentationState.sortMode,
    }),
    [activeRuleResults, activeGeometry, presentationState.searchQuery, presentationState.sortMode],
  );
  const visiblePresentations = useMemo(
    () => getValidationV2PresentationRules(activeRuleResults, activeGeometry, presentationState),
    [activeRuleResults, activeGeometry, presentationState],
  );
  const attentionCount = searchPresentations.filter((presentation) =>
    presentation.status.enum !== 'PASS'
  ).length;
  const filtersActive = presentationState.searchQuery !== '' ||
    presentationState.statusFilter !== ValidationV2StatusFilter.ALL;
  const presentationStateIsDefault = !filtersActive &&
    presentationState.sortMode === ValidationV2SortMode.ATTENTION;

  useEffect(() => {
    setInspectorHost(document.getElementById('validation-v2-field-inspector-root'));
  }, []);

  useEffect(() => () => closeValidatorOwnedObjectTable(), [closeValidatorOwnedObjectTable]);

  // At modal widths the object table must become reachable after «Vis N objekter».
  // Reopening the same field still permits another diagnostic without dropping its selection.
  useEffect(() => {
    if (!canDockInspector && inspection?.selectionContext) setSelectedValidatorField(null);
  }, [canDockInspector, inspection?.selectionContext]);

  useEffect(() => {
    onDockedInspectorChange?.(dockedInspectorVisible);
    return () => onDockedInspectorChange?.(false);
  }, [dockedInspectorVisible, onDockedInspectorChange]);

  useEffect(() => {
    if (previousWorkspaceIdentityRef.current === workspaceIdentity) return;
    previousWorkspaceIdentityRef.current = workspaceIdentity;
    closeValidatorOwnedObjectTable();
    setSelectedValidatorField(null);
    setActiveFieldTab('result');
  }, [workspaceIdentity, closeValidatorOwnedObjectTable]);

  useEffect(() => {
    if (!filterPanelOpen && !openMenu) return undefined;
    const closeMenus = (event) => {
      if (!event.target.closest('[data-validation-v2-controls]')) {
        setFilterPanelOpen(false);
        setOpenMenu(null);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setFilterPanelOpen(false);
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', closeMenus);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenus);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [filterPanelOpen, openMenu]);

  const updateSearch = (event) => {
    const searchQuery = event.target.value;
    dispatchPresentation({
      type: 'SET_SEARCH',
      searchQuery,
      visibleExpansionKeys: getVisibleExpansionKeys(activeRuleResults, activeGeometry, {
        searchQuery,
        statusFilter: presentationState.statusFilter,
        sortMode: presentationState.sortMode,
      }),
    });
  };

  const updateStatusFilter = (event) => {
    const statusFilter = event.target.value;
    dispatchPresentation({
      type: 'SET_STATUS_FILTER',
      statusFilter,
      visibleExpansionKeys: getVisibleExpansionKeys(activeRuleResults, activeGeometry, {
        searchQuery: presentationState.searchQuery,
        statusFilter,
        sortMode: presentationState.sortMode,
      }),
    });
  };

  const chooseStatusFilter = (statusFilter) => {
    updateStatusFilter({ target: { value: statusFilter } });
  };

  const chooseSortMode = (sortMode) => {
    dispatchPresentation({ type: 'SET_SORT', sortMode });
    setOpenMenu(null);
  };

  const resetPresentation = () => {
    dispatchPresentation({ type: 'RESET_PRESENTATION' });
    setFilterPanelOpen(false);
    setOpenMenu(null);
  };

  const openFieldInfo = (presentation, opener) => {
    const inspectedField = selectedValidatorField?.field.canonicalFieldId || inspection?.selectionContext?.canonicalFieldId;
    if (inspectedField !== presentation.rule.canonicalFieldId) closeValidatorOwnedObjectTable();
    fieldInfoOpenerRef.current = opener;
    setSelectedValidatorField({
      field: composeFieldInformation({
        canonicalFieldId: presentation.rule.canonicalFieldId,
        geometryScope: activeGeometry,
        rule: presentation.rule,
      }),
      rule: presentation.rule,
      rules: presentation.rules,
      geometryScope: activeGeometry,
      layerId: selectedLayerId,
      datasetRevision: selectedRevision,
    });
  };

  const closeFieldInspector = () => {
    closeValidatorOwnedObjectTable();
    setSelectedValidatorField(null);
    requestAnimationFrame(() => fieldInfoOpenerRef.current?.focus());
  };

  const closeValidator = () => {
    closeValidatorOwnedObjectTable();
    toggleFieldValidation(false);
  };

  const openDiagnosticObjects = useCallback((diagnostic) => {
    if (!diagnostic?.hasCompleteExactObjectRefs || !selectedLayerId || !selectedRevision || !selectedValidatorField || !result) return;
    const geometryScope = diagnostic.field.geometryScope;
    const objects = geometryScope === 'point' ? selectedLayer?.data?.points : selectedLayer?.data?.lines;
    const inspectionRequest = buildValidatorFieldInspectionRequest({
      layerId: selectedLayerId,
      datasetRevision: selectedRevision,
      geometryScope,
      objects,
      rules: selectedValidatorField.rules,
      result,
      diagnostic,
      fieldLabel: diagnostic.field.displayName,
      datasetKind,
    });
    if (!inspectionRequest) return;
    // A prerequisite-blocked result is presented as Sjekk; it is never a Feil.
    const isDependencyNote = diagnostic.type === ValidationV2DiagnosticType.DEPENDENCY_UNRESOLVED;
    openObjectTable({
      ...inspectionRequest,
      ...(datasetKind === 'proposed' ? { editBasis: { layerId: selectedLayerId, session: editView.session, datasetRevision: selectedRevision, effectiveBasis } } : {}),
      context: {
        title: `${datasetLabel} · ${diagnostic.field.displayName}`,
        reason: isDependencyNote
          ? getValidationV2DependencyPresentation(diagnostic).summary
          : getValidationV2DiagnosticPresentation(diagnostic).summary,
        status: isDependencyNote ? 'CHECK' : diagnostic.state,
        source: 'validation-v2-diagnostic',
      },
    });
  }, [openObjectTable, selectedLayerId, selectedRevision, selectedValidatorField, result, selectedLayer, datasetKind, datasetLabel, editView, effectiveBasis]);

  const selectLayer = (event) => {
    setRequestedLayerId(event.target.value);
  };

  // Presentation updates do not trigger validation. A new revision within the
  // same layer can reuse the view, but any object inspection needs new refs.
  useEffect(() => {
    const previousDataset = previousDatasetRef.current;
    previousDatasetRef.current = { layerId: selectedLayerId, revision: selectedRevision };
    const layerChanged = previousDataset?.layerId !== selectedLayerId;
    const datasetChanged = !layerChanged && previousDataset.revision !== selectedRevision;
    closeValidatorOwnedObjectTable();
    setRunError(false);
    if (datasetChanged) {
      controller.selectDataset(selectedLayer, activeGeometry);
    } else {
      setViewState(controller.selectLayer(selectedLayer));
      setSelectedValidatorField(null);
      setActiveFieldTab('result');
      dispatchPresentation({ type: layerChanged ? 'LAYER_CHANGED' : 'NEW_RESULT' });
    }

    const input = createValidationV2Input(selectedLayer);
    if (!input) {
      setRunTarget(null);
      return;
    }
    setRunTarget({ layerId: input.layerId, datasetRevision: input.datasetRevision });
    try {
      const nextView = controller.run({ ...input, referenceDate });
      setViewState(nextView);
      if (datasetChanged) {
        const { geometryTab, geometryView } = nextView;
        const presentations = getValidationV2RulePresentations(geometryView.ruleResults, geometryTab);
        dispatchPresentation({ type: 'DATASET_CHANGED', expansionKeys: presentations.map(({ expansionKey }) => expansionKey) });
        setSelectedValidatorField((selection) => {
          if (selection?.layerId !== selectedLayerId || selection.geometryScope !== geometryTab) return null;
          const { canonicalFieldId } = selection.field;
          const rules = geometryView.ruleResults.map((entry) => entry.rule).filter((rule) => rule.canonicalFieldId === canonicalFieldId);
          const rule = rules.find(({ ruleId }) => ruleId === selection.rule.ruleId);
          return rule ? {
            ...selection,
            field: composeFieldInformation({ canonicalFieldId, geometryScope: geometryTab, rule }),
            rule,
            rules,
            datasetRevision: input.datasetRevision,
          } : null;
        });
      }
    } catch (error) {
      console.error('Validator could not run', error);
      setViewState(controller.clearResult());
      setRunError(true);
      if (datasetChanged) {
        dispatchPresentation({ type: 'DATASET_CHANGED', expansionKeys: [] });
        setSelectedValidatorField(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLayerId, selectedRevision, isGmi, referenceDate]);

  const changeDataset = (event) => {
    closeValidatorOwnedObjectTable();
    useStore.getState().setGmiValidatorDataset(selectedLayerId, event.target.value);
  };
  const photoLinkHandoff = (presentation) => {
    const ticket = loadedGmiSources.begin(selectedLayerId);
    return preparePhotoLinkReviewHandoff({ layer: importedLayer, binding: ticket?.binding,
      dataset: selectedLayer.data, datasetKind, run: result, ruleIds: presentation.rules.map((rule) => rule.ruleId),
      session: datasetKind === 'proposed' ? editView?.session : null });
  };
  const canReviewPhotoLinks = (presentation) => activeGeometry === 'point' && presentation.rules.some((rule) => rule.canonicalFieldId === 'attachmentLink')
    && result?.ruleResults.some((entry) => presentation.rules.some((rule) => rule.ruleId === entry.rule.ruleId)
      && entry.findings.some((finding) => finding.reasonCode === 'APPLICABILITY_UNEXPECTED_VALUE' && finding.objectRef?.geometryScope === 'point'));
  const reviewPhotoLinks = (presentation) => {
    const handoff = photoLinkHandoff(presentation);
    if (!handoff.ok) { setCorrectionError(handoff.message); return; }
    const reviewPhotoLayerId = effectiveBasis ? effective.photoLayerId : scopeId;
    useStore.setState({ gmiPhotoReviewRequest: { ...handoff.request,
      ...(effectiveBasis ? { effectiveBasis } : {}), ...(reviewPhotoLayerId ? { photoLayerId: reviewPhotoLayerId } : {}) } });
  };
  // A request for a layer only is fulfilled once that layer is selected; it must not steer a later visit.
  useEffect(() => {
    if (focus && !focus.ruleId && focus.layerId === selectedLayerId) useStore.setState({ gmiValidatorFocus: null });
  }, [focus, selectedLayerId]);

  useEffect(() => {
    if (!result || focus?.layerId !== selectedLayerId || !focus.ruleId) return;
    // A requested geometry is searched first: the same field can have rules for points and lines (H4 return).
    const scopes = focus.geometryScope === 'point' ? ['point', 'line'] : ['line', 'point'];
    const presentation = scopes.flatMap((scope) => getValidationV2PresentationRules(result.ruleResults, scope, createValidationV2PresentationState()))
      .find((entry) => entry.rules.some((rule) => rule.ruleId === focus.ruleId || rule.canonicalFieldId === focus.ruleId));
    if (presentation) {
      const geometryScope = focus.geometryScope || (presentation.rule.geometryScopes.includes('line') ? 'line' : 'point');
      if (activeGeometry !== geometryScope) { setViewState(controller.selectGeometry(geometryScope)); return; }
      setSelectedValidatorField({ field: composeFieldInformation({ canonicalFieldId: presentation.rule.canonicalFieldId, geometryScope, rule: presentation.rule }),
        rule: presentation.rule, rules: presentation.rules, geometryScope, layerId: selectedLayerId, datasetRevision: selectedRevision });
    }
    useStore.setState({ gmiValidatorFocus: null });
  }, [result, focus, selectedLayerId, selectedRevision, controller, activeGeometry]);

  const selectGeometry = (scope) => {
    closeValidatorOwnedObjectTable();
    setSelectedValidatorField(null);
    setActiveFieldTab('result');
    dispatchPresentation({ type: 'GEOMETRY_CHANGED' });
    setViewState(controller.selectGeometry(getValidationV2GeometrySelection(selectedLayer, scope)));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-gmi-surface-soft">
      <div className="flex-none border-b border-gmi-border bg-gmi-surface px-2 py-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-gmi-heading-sm font-bold text-gmi-navy">Validator · {datasetLabel}</h2>
          <PhotoIconButton icon={XIcon} size={18} label="Lukk Validator" onClick={closeValidator} className="gmi-workspace-close" data-workspace-close="validator" />
        </div>
        <div className="mt-2 grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-1.5">
          <label className="text-gmi-caption font-medium text-gmi-text" htmlFor="validation-v2-layer">Lag</label>
          <select
            id="validation-v2-layer"
            value={selectedLayerId}
            onChange={selectLayer}
            disabled={availableLayerIds.length === 0}
            className="gmi-compact-field min-w-0 flex-1 px-1.5 py-1 text-gmi-compact disabled:cursor-default disabled:opacity-60"
          >
            {availableLayerIds.length === 0 && <option value="">Ingen lag tilgjengelig</option>}
            {availableLayerIds.map((layerId) => (
              <option key={layerId} value={layerId}>{layers[layerId].name || layerId}</option>
            ))}
          </select>
        </div>
        {isGmi && <div className="mt-2 text-gmi-caption" data-validator-dataset={datasetKind}>
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-1.5"><label htmlFor="validation-v2-dataset" className="text-gmi-caption font-medium text-gmi-text">Datasett</label><select id="validation-v2-dataset" aria-label="Datasett i Validator" className="gmi-compact-field min-w-0 w-full px-1.5 py-1 text-gmi-compact" value={datasetKind} onChange={changeDataset}>
            <option value="original">Original</option><option value="proposed" disabled={!proposed?.ok}>Foreslått</option>
          </select></div>
          <div className="mt-2 grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-1.5"><label htmlFor="validation-v2-date" className="text-gmi-caption font-medium text-gmi-text" title="Datoen kontrollen regnes mot, for eksempel alder på datafangst og fremtidige datoer. Ikke filens opprettelses- eller innmålingsdato.">Kontrolldato</label><input id="validation-v2-date" type="date" aria-label="Kontrolldato" value={referenceDate} onChange={(event) => { if (event.target.value) useStore.getState().setGmiValidatorReferenceDate(event.target.value); }} className="gmi-compact-field min-w-0 w-full px-1.5 py-1 text-gmi-compact" /></div>
          {datasetKind === 'proposed' ? <>
            {scopeLayers.length > 1 && <label className="mt-1 grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-1.5">
              Fotolag<select className="gmi-compact-field min-w-0 px-1.5 py-1 text-gmi-compact" value={scopeLayers.some(({ id }) => id === scopeId) ? scopeId : ''}
                onChange={(event) => onDeliveryScope?.(event.target.value, { deliverySurveyId: selectedLayerId })}>
                <option value="" disabled>Velg fotolag</option>
                {scopeLayers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>}
            <p role="status" className="mt-1 rounded border border-gmi-border p-1">{effectiveBasis
              ? 'Foreslått GMI for samlet levering.' : effective?.status === 'blocked'
                ? 'Viser bare rettinger. Leveringsvalgene er lagret. Løs leveringshindringene i FOTO.'
                : effective?.status === 'pending' ? 'Viser bare rettinger mens FOTO-valgene kontrolleres …'
                  : 'Du kontrollerer den foreslåtte kopien. Originalleveransen er uendret.'}</p>
            {effective?.status === 'blocked' && <ul aria-label="Leveringshindringer" tabIndex={0}
              className="gmi-focus-ring mt-1 max-h-24 overflow-y-auto break-words text-gmi-text-muted">
              {[...new Set(effective.errors.map((item) => [item.objectLabel, item.filename, deliveryMessage(item)].filter(Boolean).join(' · ')))]
                .map((message) => <li key={message}>{message}</li>)}
            </ul>}
          </> : !proposed?.ok && <p className="mt-1 text-gmi-text-subtle">{descriptor?.state === 'unloaded' || descriptor?.state === 'loading'
            ? 'Leser grunnlaget for Foreslått …' : 'Foreslått er utilgjengelig. Den foreslåtte kopien kunne ikke verifiseres.'}</p>}
          {correctionError && <p role="alert">{correctionError}</p>}
        </div>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {!selectedLayer && <p className="text-gmi-compact text-gmi-text-muted">Velg et lag for å starte.</p>}
        {selectedLayer && !isGmi && (
          <p className="text-gmi-compact text-gmi-text">Validator støtter foreløpig bare GMI-data.</p>
        )}
        {selectedLayer && isGmi && (
          <>
            <div className="flex gap-1 border-b border-gmi-border" role="tablist" aria-label="Geometri">
              {[
                ['point', 'Punkter', pointCount],
                ['line', 'Ledninger', lineCount],
              ].map(([scope, label, count]) => (
                <button
                  key={scope}
                  type="button"
                  role="tab"
                  aria-selected={activeGeometry === scope}
                  aria-controls="validation-v2-geometry-panel"
                  onClick={() => selectGeometry(scope)}
                  className={`gmi-compact-button gmi-focus-ring flex-1 px-2 py-1.5 text-gmi-compact font-medium ${activeGeometry === scope ? 'gmi-selected-control' : 'text-gmi-text-subtle hover:text-gmi-navy'}`}
                >
                  {label} {count}
                </button>
              ))}
            </div>

            {!result && (
              <p className="py-3 text-gmi-caption text-gmi-text-subtle">
                Kontrollerer…
              </p>
            )}
            {result && geometrySummary && (
              <div id="validation-v2-geometry-panel" role="tabpanel" className="py-2 text-gmi-caption text-gmi-text-muted">
                <div className="mb-2">
                  {datasetLabel} · {geometrySummary.objectCount} {activeGeometry === 'point' ? 'punkter' : 'ledninger'} · {geometrySummary.failCount} feil · {(geometrySummary.checkCount || 0) + geometrySummary.indeterminateCount} sjekk
                </div>
                {geometryView.schemaFindings.some((finding) => finding.reasonCode === 'SCHEMA_TEMA_SFCODE_COEXISTENCE') && (
                  <div role="status" data-validation-tone="warning" className="gmi-validation-panel mb-2 rounded border px-2 py-1.5">
                    <strong>Sjekk:</strong> Både Tema og S_FCODE finnes i skjemaet. Feltene beskriver samme identitet, og sameksistensen bør kontrolleres.
                  </div>
                )}
                <div className="relative mb-2" data-validation-v2-controls>
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      aria-expanded={filterPanelOpen}
                      aria-controls="validation-v2-filter-panel"
                      aria-label={filterPanelOpen ? 'Lukk filtre' : 'Åpne filtre'}
                      title={filterPanelOpen ? 'Lukk filtre' : 'Åpne filtre'}
                      onClick={() => {
                        setFilterPanelOpen((open) => !open);
                        setOpenMenu(null);
                      }}
                      className={`gmi-compact-button gmi-focus-ring relative inline-flex h-[var(--gmi-control,32px)] w-[var(--gmi-control,32px)] items-center justify-center border ${filtersActive ? 'gmi-selected-control' : 'gmi-elevated-surface'}`}
                    >
                      <FunnelIcon aria-hidden="true" size={16} weight="regular" />
                      {filtersActive && <span aria-hidden="true" className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-gmi-interactive" />}
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        aria-expanded={openMenu === 'sort'}
                        aria-controls="validation-v2-sort-menu"
                        aria-label={`Sorter: ${getValidationV2SortModeLabel(presentationState.sortMode)}`}
                        title={`Sorter: ${getValidationV2SortModeLabel(presentationState.sortMode)}`}
                        onClick={() => {
                          setOpenMenu((menu) => menu === 'sort' ? null : 'sort');
                          setFilterPanelOpen(false);
                        }}
                        className="gmi-elevated-surface gmi-compact-button gmi-focus-ring inline-flex h-[var(--gmi-control,32px)] w-[var(--gmi-control,32px)] items-center justify-center"
                      >
                        <ArrowsDownUpIcon aria-hidden="true" size={16} weight="regular" />
                      </button>
                      {openMenu === 'sort' && (
                        <div id="validation-v2-sort-menu" role="menu" className="gmi-elevated-surface absolute right-0 z-20 mt-1 min-w-52 rounded-lg p-1 shadow-lg">
                          {[
                            [ValidationV2SortMode.ATTENTION, 'Status – krever oppmerksomhet'],
                            [ValidationV2SortMode.NAME_ASC, 'Navn A–Å'],
                            [ValidationV2SortMode.NAME_DESC, 'Navn Å–A'],
                            [ValidationV2SortMode.REGISTRY, 'Instruksrekkefølge'],
                          ].map(([sortMode, label]) => (
                            <button
                              key={sortMode}
                              type="button"
                              role="menuitemradio"
                              aria-checked={presentationState.sortMode === sortMode}
                              onClick={() => chooseSortMode(sortMode)}
                              className={`gmi-compact-button gmi-focus-ring block min-h-[calc(var(--gmi-control,32px)+4px)] w-full px-2 text-left text-gmi-compact ${presentationState.sortMode === sortMode ? 'gmi-selected-control font-semibold' : 'text-gmi-text'}`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Nullstill filter og sortering"
                      title="Nullstill filter og sortering"
                      disabled={presentationStateIsDefault}
                      onClick={resetPresentation}
                      className="gmi-elevated-surface gmi-compact-button gmi-focus-ring inline-flex h-[var(--gmi-control,32px)] w-[var(--gmi-control,32px)] items-center justify-center disabled:cursor-default disabled:opacity-40"
                    >
                      <ArrowCounterClockwiseIcon aria-hidden="true" size={16} weight="regular" />
                    </button>
                  </div>
                  {filterPanelOpen && (
                    <div id="validation-v2-filter-panel" className="gmi-elevated-surface mt-1 rounded-lg p-1.5">
                      <label className="block">
                        <span className="sr-only">Søk i kontroller</span>
                        <input
                          type="search"
                          value={presentationState.searchQuery}
                          onChange={updateSearch}
                          placeholder="Søk i kontroller"
                          aria-label="Søk i kontroller"
                          className="gmi-compact-field min-h-[calc(var(--gmi-control,32px)+4px)] w-full px-2 text-gmi-compact placeholder:text-gmi-text-subtle"
                        />
                      </label>
                      <div className="mt-1 grid grid-cols-2 gap-1" role="group" aria-label="Statusfilter">
                        {[
                          [ValidationV2StatusFilter.ALL, `Alle ${searchPresentations.length}`],
                          [ValidationV2StatusFilter.ATTENTION, `Krever oppmerksomhet ${attentionCount}`],
                          [ValidationV2StatusFilter.FAIL, 'Feil'],
                          [ValidationV2StatusFilter.CHECK, 'Sjekk'],
                          [ValidationV2StatusFilter.PASS, getValidationV2StatusFilterLabel(ValidationV2StatusFilter.PASS)],
                        ].map(([filter, label]) => (
                          <button
                            key={filter}
                            type="button"
                            aria-pressed={presentationState.statusFilter === filter}
                            onClick={() => chooseStatusFilter(filter)}
                            className={`gmi-compact-button gmi-focus-ring min-h-[var(--gmi-control,32px)] min-w-0 px-1.5 text-left text-gmi-caption ${presentationState.statusFilter === filter ? 'gmi-selected-control font-semibold' : 'text-gmi-text'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <ValidationV2RuleList
                  presentations={visiblePresentations}
                  expandedRuleKey={presentationState.expandedRuleKey}
                  onToggle={(expansionKey) => dispatchPresentation({ type: 'TOGGLE_RULE', expansionKey })}
                  onInfo={openFieldInfo}
                  canReviewPhotoLinks={canReviewPhotoLinks}
                  onReviewPhotoLinks={reviewPhotoLinks}
                />
                <UnknownFields diagnostics={result.sourceFieldDiagnostics} />
              </div>
            )}
            {runError && isCurrentRun && (
              <div data-validation-tone="error" className="gmi-validation-panel mt-2 rounded-lg border px-2 py-2 text-gmi-compact shadow-sm">
                Validator kunne ikke kjøres for dette laget. Prøv å laste inn datasettet på nytt.
              </div>
            )}
          </>
        )}
      </div>
      {selectedValidatorField &&
        selectedValidatorField.layerId === selectedLayerId &&
        selectedValidatorField.datasetRevision === selectedRevision &&
        selectedValidatorField.geometryScope === activeGeometry && (
          canDockInspector ? (
            inspectorHost && createPortal(
              <ValidationV2FieldInspector
                field={selectedValidatorField.field}
                datasetLabel={datasetLabel}
                rule={selectedValidatorField.rule}
                rules={selectedValidatorField.rules}
                geometryScope={selectedValidatorField.geometryScope}
                layerId={selectedValidatorField.layerId}
                dataset={selectedLayer?.data}
                result={result}
                activeTab={activeFieldTab}
                onTabChange={setActiveFieldTab}
                onOpenObjects={openDiagnosticObjects}
                onClose={closeFieldInspector}
              />,
              inspectorHost,
            )
          ) : (
            <ValidationV2FieldInfoModal
              isOpen
              field={selectedValidatorField.field}
                datasetLabel={datasetLabel}
              rule={selectedValidatorField.rule}
              rules={selectedValidatorField.rules}
              geometryScope={selectedValidatorField.geometryScope}
              layerId={selectedValidatorField.layerId}
              dataset={selectedLayer?.data}
              result={result}
              activeTab={activeFieldTab}
              onTabChange={setActiveFieldTab}
              onOpenObjects={openDiagnosticObjects}
              onClose={closeFieldInspector}
            />
          )
        )}
    </div>
  );
}
