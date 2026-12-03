'use client';

import { startTransition, useCallback, useState, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useReducer } from 'react';
import dynamic from 'next/dynamic';
import { ChartBarIcon, EnvelopeSimpleIcon, ImagesIcon, InfoIcon, WarningCircleIcon, XIcon } from '@phosphor-icons/react';
import FileUpload from '@/components/FileUpload';
import useModalDialog, { MODAL_OVERLAY_RESET } from '@/components/useModalDialog';
import GlobalFileDrop from '@/components/GlobalFileDrop';
import { photoPositionDeliveryLines } from '@/lib/photos/photoPositionDeliveryPresentation.mjs';
import PhotoImportWizard from '@/components/photos/PhotoImportWizard';
import usePhotoSession from '@/components/photos/usePhotoSession';
import { photoSession } from '@/lib/photos/photoSession.mjs';
import { loadedGmiSources } from '@/lib/photos/loadedGmiSource.mjs';
import { emptyPhotoWorkspace, photoWorkspaceReducer } from '@/lib/photos/photoWorkspaceState.mjs';
import { photoWorkspaceView } from '@/lib/photos/photoWorkspaceView.mjs';
import { canRedoPhotoEdit, canUndoPhotoEdit, changedPhotoIds, effectivePhoto, emptyPhotoEditState, photoEditChanges, photoEditIsActive,
  photoEditReducer } from '@/lib/photos/photoEditSession.mjs';
import { isPhotoPosition } from '@/lib/photos/photoSpatial.mjs';
import { photoStackMembers } from '@/lib/photos/photoStacks.mjs';
import { applyPhotoDeliveryChoice, photoDeliveryStatusText, photoDeliveryToggleTarget, photoDeliveryWithProposals, photoPositionDeliveryEffect, togglePhotoDelivery } from '@/lib/photos/photoDeliveryChoice.mjs';
import { gmiObjectContext } from '@/lib/photos/photoImportOutcome.mjs';
import { photoExportConfigFor, reconcilePhotoExportConfig, updatePhotoExportConfig } from '@/lib/photos/photoExportConfig.mjs';
import { createPhotoExportFlow, photoExportFlowFilter, photoExportFlowIsLive, photoExportFlowProgress } from '@/lib/photos/photoExportFlow.mjs';
import { ignoreFollowUpClick } from '@/components/photos/photoFollowUpClick';
import PhotoWorkspaceCollection from '@/components/photos/PhotoWorkspaceCollection';
import PhotoPositioningWizard from '@/components/photos/PhotoPositioningWizard';
import PhotoWorkspaceInspector from '@/components/photos/PhotoWorkspaceInspector';
import PhotoWorkspaceViewer from '@/components/photos/PhotoWorkspaceViewer';
import PhotoCaptureMetadataDialog from '@/components/photos/PhotoCaptureMetadataDialog';
import PhotoSourcesInfoDialog from '@/components/photos/PhotoSourcesInfoDialog';
import PhotoHyperlinkReviewDialog from '@/components/photos/PhotoHyperlinkReviewDialog';
import PhotoExportWizard from '@/components/photos/PhotoExportWizard';
import PhotoCompletionDialog from '@/components/photos/PhotoCompletionDialog';
import PhotoWorkspaceToast from '@/components/photos/PhotoWorkspaceToast';
import PhotoEditCommandBar from '@/components/photos/PhotoEditCommandBar';
import PhotoEditBoundaryDialog from '@/components/photos/PhotoEditBoundaryDialog';
import usePhotoMapDisplayPreference from '@/components/photos/usePhotoMapDisplayPreference';
import usePhotoHyperlinkTransfers from '@/components/photos/usePhotoHyperlinkTransfers';
import { PHOTO_HYPERLINK_TRANSFER_ACTIVE, PHOTO_HYPERLINK_TRANSFER_LOCK_TEXT, applyPhotoHyperlinkTransfer, photoHyperlinkTransferLinkLayer } from '@/lib/photos/photoHyperlinkTransferScope.mjs';
import DataDisplayModal from '@/components/DataDisplayModal';
import ZValidationModal from '@/components/ZValidationModal';
import InclineAnalysisModal from '@/components/InclineAnalysisModal';
import FieldValidationSidebar from '@/components/FieldValidationSidebar';
import useGmiEditLayer from '@/components/gmi-edit/useGmiEditLayer';
import useEffectiveGmiProposal from '@/components/validation-v2/useEffectiveGmiProposal';
import GmiEditWorkspace, { GMI_EDIT_INSPECTOR_ROOT_ID } from '@/components/gmi-edit/GmiEditWorkspace';
import GmiConfirmDialog, { UnsavedGmiLayers } from '@/components/gmi-edit/GmiConfirmDialog';
import { gmiEditRemovalBlock, gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import { syncEffectiveGmiProposalConfigs } from '@/lib/delivery/effectiveGmiProposal.mjs';
import { GMI_VALIDATOR_DATASET_BY } from '@/lib/gmiValidatorEditing.mjs';
import { createSessionLossGuard, sessionLossState } from '@/lib/sessionLoss.mjs';
import MapView from '@/components/MapView';
import Sidebar from '@/components/Sidebar';
import LayerDataTable from '@/components/LayerDataTable';
import MapPaneToolbar, { MapPhotoToggleBar } from '@/components/MapPaneToolbar';
import { MapPanePresentationProvider } from '@/components/MapPanePresentationProvider';
import { forgetPhotoVisibilityWithoutPhotos, reconcileWorkspacePhotoOverride, workspacePhotosSuppressed, workspacePhotoToggleAvailable, toggleWorkspacePhotoOverride } from '@/lib/workspace/rettingerPhotoVisibility.mjs';
import TerrainFetcher from '@/components/TerrainFetcher';
import WmsLayerModal from '@/components/WmsLayerModal';
import MapServicesControl from '@/components/MapServicesControl';
import GeminiConnectionModal from '@/components/gemini-wfs/GeminiConnectionModal';
import ShareQrModal from '@/components/ShareQrModal';
import StatsModal from '@/components/StatsModal';
import AppInfoModal from '@/components/AppInfoModal';
import { TestModeActivation } from '@/components/TestModeControl';
import { CURRENT_APP_VERSION, LATEST_ANNOUNCED_RELEASE } from '@/data/appReleases.mjs';
import { decideAutomaticAppInfo } from '@/lib/appInfoState.mjs';
import WorkspaceShell from '@/components/WorkspaceShell';
import BrandWordmark from '@/components/BrandWordmark';
import { VALIDATION_V2_DOCKED_FIELD_DETAIL_WIDTH_REM } from '@/components/validation-v2/fieldDetailLayout';
import { getTerrainStats } from '@/lib/analysis/terrain';
import TestModeControl from '@/components/TestModeControl';
import useStore, { persistedStorageAtLoad } from '@/lib/store';
import { photoCount } from '@/lib/photos/photoCompletion.mjs';

const DEV_RUNTIME_SNAPSHOTS_KEY = 'gmi:dev:runtime:snapshots';
const DEV_RUNTIME_EVENTS_KEY = 'gmi:dev:runtime:events';
const DEV_RUNTIME_MAX_ITEMS = 120;
// Saved FOTO edits that moved GMI placements away from their GMI point and so now go to GML.
const photoTransferNote = (result) => [
  result?.transferIds?.length && ` · ${result.transferIds.length} ${result.transferIds.length === 1 ? 'plassering' : 'plasseringer'} overføres til GML`,
  result?.restoredIds?.length && ` · ${result.restoredIds.length} ${result.restoredIds.length === 1 ? 'plassering' : 'plasseringer'} leveres i GMI igjen`,
].filter(Boolean).join('');
const PUBLIC_REPO_URL =
  'https://github.com/pb-bennett/gmi-validering';

function appendDevRuntimeItem(key, item) {
  if (typeof window === 'undefined') return;

  try {
    const raw = window.localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list)
      ? [...list.slice(-(DEV_RUNTIME_MAX_ITEMS - 1)), item]
      : [item];
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage failures in diagnostics path
  }
}

// Dynamic import for 3D viewer to prevent SSR issues with Three.js
const Viewer3D = dynamic(() => import('@/components/3D/Viewer3D'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full text-gmi-text-subtle">
      Laster 3D …
    </div>
  ),
});

export default function Home() {
  const { photoLayers, sourceReviews, sourceWorkflowDrafts, photos: importDraftPhotos } = usePhotoSession();
  const hasPhotoLayers = photoLayers.length > 0;
  const hasSurveyData = useStore((state) => Boolean(state.data) || state.layerOrder.length > 0);
  const parsingStatus = useStore((state) => state.parsing.status);
  const parsingError = useStore((state) => state.parsing.error);
  const restoreParsing = useStore((state) => state.restoreParsing);
  const resetAll = useStore((state) => state.resetAll);
  const updateLastActive = useStore(
    (state) => state.updateLastActive,
  );
  const analysisStateOpen = useStore((state) => state.analysis.isOpen);
  const layerDataTableOpen = useStore(
    (state) => state.ui.layerDataTable?.isOpen,
  );
  const fieldValidationOpen = useStore(
    (state) => state.ui.fieldValidationOpen,
  );
  const viewer3DOpen = useStore((state) => state.ui.viewer3DOpen);
  const activeViewTab = useStore((state) => state.ui.activeViewTab);
  const [sidebarWidth, setSidebarWidth] = useState(380);
  // D12: the default width comes from --gmi-sidebar-default (Standard 380px, Large 440px) and follows the size tier
  // until the user drags the sidebar edge; from then on the user's width is kept.
  const sidebarResizedRef = useRef(false);
  const resizeSidebar = useCallback((width) => {
    sidebarResizedRef.current = true;
    setSidebarWidth(width);
  }, []);
  useLayoutEffect(() => {
    const applyDefaultWidth = () => {
      if (sidebarResizedRef.current) return;
      const width = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gmi-sidebar-default'));
      if (Number.isFinite(width) && width > 0) setSidebarWidth(width);
    };
    applyDefaultWidth();
    window.addEventListener('resize', applyDefaultWidth);
    return () => window.removeEventListener('resize', applyDefaultWidth);
  }, []);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [dockedInspectorOpen, setDockedInspectorOpen] = useState(false);
  const openDataInspector = useStore(
    (state) => state.openDataInspector,
  );
  const closeDataInspector = useStore(
    (state) => state.closeDataInspector,
  );
  const [zoomLevel, setZoomLevel] = useState(13);
  const inspectorWidthPx = VALIDATION_V2_DOCKED_FIELD_DETAIL_WIDTH_REM * 16;
  const canDockInspector =
    viewportWidth - sidebarWidth >= 480 + inspectorWidthPx;

  useEffect(() => {
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    updateViewportWidth();
    window.addEventListener('resize', updateViewportWidth);
    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  // State for "Add Layer" modal
  const [showAddLayerModal, setShowAddLayerModal] = useState(false);

  // State for WMS layer modal
  const [showWmsModal, setShowWmsModal] = useState(false);
  const [geminiDialog, setGeminiDialog] = useState(null);

  // State for stats modal
  const [showStats, setShowStats] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAppInfo, setShowAppInfo] = useState(false);
  const [photoImport, setPhotoImport] = useState(null);
  const surveyLayers = useStore((state) => state.layers);
  // Loaded layers keep the workspace open while another file is read, also when that file fails.
  const hasSurveyLayers = useStore((state) => state.layerOrder.length > 0);
  const surveyWorkspaceReady = parsingStatus === 'done' || hasSurveyLayers;
  const gmiEditLayerId = useStore((state) => state.gmiEditWorkspace?.layerId ?? null);
  const gmiEditTableExpanded = useStore((state) => state.gmiEditTableExpanded);
  // A pending global reset that would discard GMI corrections: { layers } until the user confirms or cancels.
  const [resetConfirm, setResetConfirm] = useState(null);
  // The right-hand inspector slot of Rettinger; the workspace portals its object editor into it.
  const [gmiEditInspector, setGmiEditInspector] = useState(null);
  // Unsubmitted Rettinger form values: the workspace owns the draft and its confirmation dialog; the page only
  // learns whether one exists and asks the workspace's guard before anything that would unmount it.
  const gmiEditGuardRef = useRef(null);
  const registerGmiEditGuard = useCallback((guard) => { gmiEditGuardRef.current = guard; }, []);
  const [gmiEditDraft, setGmiEditDraft] = useState(false);
  const [photoWorkspace, dispatchPhotoWorkspace] = useReducer(photoWorkspaceReducer, emptyPhotoWorkspace);
  const photoLinkReviewRequest = useStore((state) => state.gmiPhotoReviewRequest);
  const closePhotoLinkReview = useCallback(() => useStore.setState({ gmiPhotoReviewRequest: null }), []);
  // Staged Edit-mode values and undo/redo live here, never in photoSession; the session only holds the ticket.
  const [photoEdit, dispatchPhotoEdit] = useReducer(photoEditReducer, emptyPhotoEditState);
  const photoEditTicketRef = useRef(null);
  const photoEditStateRef = useRef(photoEdit);
  useEffect(() => { photoEditStateRef.current = photoEdit; });
  const photoMapCenterRef = useRef(null);
  const [photoMapDisplay, setPhotoMapDisplay] = usePhotoMapDisplayPreference();
  const [photoNotice, setPhotoNotice] = useState(null);
  const [photoDialog, setPhotoDialog] = useState(null);
  // Transient per-layer export choices, shared by Fullfør opplysninger and the export dialog. Never persisted.
  const [photoExportConfigs, setPhotoExportConfigs] = useState(() => new Map());
  useLayoutEffect(() => syncEffectiveGmiProposalConfigs(gmiEditSessions, photoExportConfigs), [photoExportConfigs]);
  // One handoff from Fullfør opplysninger to the map or the positioning wizard. Never persisted. The ref lets a Save/Discard
  // continuation, created before the boundary dialog opened, see what is current when it runs.
  const [photoExportFlow, setPhotoExportFlow] = useState(null);
  const photoExportFlowRef = useRef(null);
  const [photoCompletionEntry, setPhotoCompletionEntry] = useState(null);
  // One trip from the export wizard to the hub and back. It outlives the handoffs above, so it is kept apart from them:
  // a trip to the map ends the handoff when it comes back to the hub, and this only when the hub goes back to export.
  const [photoExportReturn, setPhotoExportReturn] = useState(null);
  const [photoExportResumed, setPhotoExportResumed] = useState(false);
  const [photoExportDraft, setPhotoExportDraft] = useState(null);
  const photoToolOpenerRef = useRef(null);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [photoBoundary, setPhotoBoundary] = useState(null);
  // Non-drag move for crowded places: the next map click moves the selected placed photo. Bound to one occurrence.
  const [photoClickMoveId, setPhotoClickMoveId] = useState(null);
  const [photoAnnouncement, setPhotoAnnouncement] = useState('');
  const [photoDeliveryAnnouncement, setPhotoDeliveryAnnouncement] = useState('');
  const [photoPanRequest, setPhotoPanRequest] = useState(null);
  const [photoFitRequest, setPhotoFitRequest] = useState(null);
  const photoFitSerial = useRef(0);
  const requestPhotoFit = (layerId) => setPhotoFitRequest({ layerId, token: ++photoFitSerial.current });
  const onPhotoFitHandled = useCallback((token) => {
    setPhotoFitRequest((request) => request?.token === token ? null : request);
  }, []);
  const notifyPhoto = (text, tone = 'success', action = null) => setPhotoNotice({ id: `${Date.now()}-${Math.random()}`, text, tone, action });
  const dismissPhotoNotice = (id) => setPhotoNotice((notice) => notice?.id === id ? null : notice);
  const workspaceLayer = photoLayers.find((layer) => layer.id === photoWorkspace.layerId);
  // Rettinger (GMI field corrections) is a sibling of the FOTO and Validator workspaces; FOTO wins if both are requested.
  const gmiEditActive = !workspaceLayer && Boolean(gmiEditLayerId && surveyLayers[gmiEditLayerId]);
  const tableSurveyId = useStore((state) => state.ui.layerDataTable?.isOpen ? state.ui.layerDataTable.layerId : null);
  const deliveryLayerId = gmiEditActive ? gmiEditLayerId : !workspaceLayer && !fieldValidationOpen ? tableSurveyId : null;
  const { view: deliveryEditView } = useGmiEditLayer(deliveryLayerId);
  const effectiveDelivery = useEffectiveGmiProposal(deliveryEditView?.handle, deliveryEditView?.session, photoExportConfigs);
  const fotoSurveyIds = [...new Set(workspaceLayer?.spatialSources.filter((source) =>
    source.loadedBinding && loadedGmiSources.isLive(source.loadedBinding)).map((source) => source.loadedBinding.layerId))];
  const { view: fotoDeliveryView } = useGmiEditLayer(fotoSurveyIds.length === 1 ? fotoSurveyIds[0] : null, { autoOpen: true });
  const fotoProposal = useEffectiveGmiProposal(fotoDeliveryView?.handle, fotoDeliveryView?.session, photoExportConfigs);
  const validatorActive = !workspaceLayer && !gmiEditActive && fieldValidationOpen;
  // Navigation ends the read-only review and discards its component-local proposals.
  useEffect(() => { closePhotoLinkReview(); }, [photoWorkspace.layerId, gmiEditLayerId, fieldValidationOpen, activeViewTab, closePhotoLinkReview]);
  // B1.2: main-map analysis (Profilanalyse: modal, split map, selected-pipe styling, profile points and zoom) is
  // suspended in FOTO, Validator and Rettinger. Its store state is kept, so it returns with the main map.
  const mainMapAnalysisSuspended = Boolean(workspaceLayer) || gmiEditActive || validatorActive;
  const analysisOpen = analysisStateOpen && !mainMapAnalysisSuspended;
  // Batch 2C: an import error the dialog has stated is dismissed with the dialog, rather than repeated as a workspace
  // notice. An error that arrives while the dialog is closed (a window drop) still gets the notice.
  const closeAddLayer = useCallback(() => {
    setShowAddLayerModal(false);
    if (useStore.getState().parsing.status === 'error') restoreParsing();
  }, [restoreParsing]);
  const addLayerModal = useModalDialog(showAddLayerModal, closeAddLayer,
    { initialFocus: '[data-file-picker]', returnFocus: '[data-add-file]' });
  const primaryViewHeight = analysisOpen
    ? 'var(--profile-map-height, 55%)'
    : '100%';
  // Rettinger visits are tied to the edited layer. A Validator visit spans
  // survey layer changes. Reconcile during render so entry starts hidden.
  const photoVisitKey = gmiEditActive ? `rettinger:${gmiEditLayerId}` : validatorActive ? 'validator' : null;
  // A8.1: one visibility state for the map toolbar «Vis bilder» control in the main map, Validator, Rettinger and FOTO.
  const [workspacePhotoState, setWorkspacePhotoState] = useState(() => reconcileWorkspacePhotoOverride(null, photoVisitKey));
  const workspacePhotosOverride = forgetPhotoVisibilityWithoutPhotos(reconcileWorkspacePhotoOverride(workspacePhotoState, photoVisitKey), photoLayers);
  if (workspacePhotosOverride !== workspacePhotoState) setWorkspacePhotoState(workspacePhotosOverride);
  const workspacePhotosHidden = workspacePhotosSuppressed(workspacePhotosOverride);
  const workspacePhotoToggle = workspacePhotoToggleAvailable(photoLayers, workspaceLayer?.id) ? {
    shown: !workspacePhotosHidden,
    onToggle: () => setWorkspacePhotoState((state) => toggleWorkspacePhotoOverride(reconcileWorkspacePhotoOverride(state, photoVisitKey))),
  } : null;
  // Runs `action` now, or after the Rettinger draft dialog when unsubmitted form values exist. Cancel = nothing happens.
  const guardGmiEditDraft = (action) => {
    const guard = gmiEditActive ? gmiEditGuardRef.current : null;
    if (guard) guard(action); else action();
  };
  // Batch 1B.2B: active Rettinger hyperlink transfers per FOTO layer (verified proposed view and lock), refreshed on every
  // FOTO and Rettinger publication. The workspace shows the proposed owner and position as a presentation overlay;
  // the session's accepted records are never changed by it.
  const photoTransfers = usePhotoHyperlinkTransfers(photoLayers);
  const workspaceTransfer = photoTransfers.get(photoWorkspace.layerId) || null;
  // photoLayers is a new array on every publish, so every derived photo list follows the session snapshot.
  const workspacePhotos = useMemo(() => photoLayers.some((layer) => layer.id === photoWorkspace.layerId)
    ? applyPhotoHyperlinkTransfer(photoSession.getLayerPhotos(photoWorkspace.layerId), workspaceTransfer?.presentation)
      .map((photo) => fotoDeliveryView ? photoSession.projectPhotoOrigin(workspaceLayer, photo) : photo) : [],
  [photoLayers, photoWorkspace.layerId, workspaceLayer, workspaceTransfer, fotoDeliveryView]);
  const workspaceLinks = useMemo(() => {
    const layer = photoHyperlinkTransferLinkLayer(workspaceLayer, workspaceTransfer?.transfers);
    if (!layer) return null;
    const source = fotoProposal?.photoLayerId === layer.id ? fotoProposal.getLinkSource?.() : null;
    return { ...layer, spatialSources: layer.spatialSources.map((item) => item.id === source?.id
      ? { ...item, objectsByKey: source.objectsByKey, references: source.references, associationLedger: source.associationLedger }
      : fotoDeliveryView ? photoSession.projectGmiSource(item) : item) };
  }, [workspaceLayer, workspaceTransfer, fotoProposal, fotoDeliveryView]);
  const photoEditing = Boolean(workspaceLayer) && photoWorkspace.mode === 'edit' && photoEditIsActive(photoEdit);
  const effectiveWorkspacePhotos = useMemo(() => photoEditing ? workspacePhotos.map((photo) => effectivePhoto(photo, photoEdit)) : workspacePhotos,
    [photoEditing, workspacePhotos, photoEdit]);
  const changedIds = useMemo(() => new Set(photoEditing ? changedPhotoIds(photoEdit) : []), [photoEditing, photoEdit]);
  // Roadmap D: one consolidated answer to «would a reload or reset lose work?», from the existing owners.
  const gmiEditStatuses = useStore((state) => state.gmiEditStatus);
  const sessionLoss = useMemo(() => sessionLossState({
    surveyLayers: Object.keys(surveyLayers || {}).length, photoLayers, importPhotos: importDraftPhotos.length,
    wizardChanges: Object.values(sourceWorkflowDrafts || {}).reduce((sum, draft) => sum + draft.ops.length, 0),
    photoEdits: changedIds.size, rettingerLayers: Object.values(gmiEditStatuses || {}).filter((status) => status?.unsaved).length,
  }), [surveyLayers, photoLayers, importDraftPhotos, sourceWorkflowDrafts, changedIds, gmiEditStatuses]);
  // The native warning on reload and tab close, attached only while the session holds something meaningful.
  const sessionLossGuard = useRef(null);
  useEffect(() => {
    const guard = createSessionLossGuard(window);
    sessionLossGuard.current = guard;
    return () => { guard.dispose(); sessionLossGuard.current = null; };
  }, []);
  useEffect(() => { sessionLossGuard.current?.update(sessionLoss.meaningful); }, [sessionLoss.meaningful]);
  // Combined-delivery decisions (M8) are read from the session like the photos, on every publish.
  // The transfer lock is part of the entries (transferLocked), so a Rettinger undo/redo refreshes them too.
  const workspaceDelivery = useMemo(() => {
    void workspaceTransfer;   // refresh signal: the lock follows the Rettinger history
    return photoLayers.some((layer) => layer.id === photoWorkspace.layerId) ? photoSession.getLayerDelivery(photoWorkspace.layerId) : null;
  }, [photoLayers, photoWorkspace.layerId, workspaceTransfer]);
  const workspaceView = useMemo(() => photoWorkspaceView(effectiveWorkspacePhotos, photoWorkspace, { changedIds, delivery: workspaceDelivery }),
    [effectiveWorkspacePhotos, photoWorkspace, changedIds, workspaceDelivery]);
  // Unsaved moves away from the originating GMI point propose GML. Shown on pills, markers and the inspector, and
  // committed only by Save together with the position (the session re-derives it); filters use saved choices.
  // B1.1: a move back to the GMI object proposes the GMI default again for an automatic GML transfer.
  // Batch 2C: an unsaved rotation proposes GML like a move away, because a GMI hyperlink cannot carry the direction.
  const shownDelivery = useMemo(() => {
    if (!photoEditing || !workspaceDelivery) return workspaceDelivery;
    const proposed = new Set(), restored = new Set();
    for (const photo of effectiveWorkspacePhotos) {
      if (!photo.staged?.position && !photo.staged?.direction) continue;
      const effect = photoPositionDeliveryEffect(photo, workspaceDelivery.byPhotoId[photo.id],
        photo.staged.position ? photo.spatial.current?.position : null, { rotated: photo.staged.direction });
      if (effect === 'transfer') proposed.add(photo.id);
      else if (effect === 'restore') restored.add(photo.id);
    }
    return photoDeliveryWithProposals(workspaceDelivery, proposed, restored);
  }, [photoEditing, workspaceDelivery, effectiveWorkspacePhotos]);
  const activeWorkspacePhoto = effectiveWorkspacePhotos.find((photo) => photo.id === photoWorkspace.activePhotoId);
  const activeSiblings = activeWorkspacePhoto ? effectiveWorkspacePhotos.filter((photo) => photo.assetId === activeWorkspacePhoto.assetId) : [];
  // Batch 1B.2B: Edit mode offers no placement or rotation handle for a photograph an active transfer protects.
  const activeTransferLocked = Boolean(activeWorkspacePhoto?.hyperlinkTransfer?.locked);
  const editablePhoto = activeTransferLocked ? null : activeWorkspacePhoto || null;
  // List delivery pills and the inspector toggle: every change is one occurrence's M8 decision,
  // written at once through the session. Nothing is exported or changed in the GMI or photographs here.
  const reportDeliveryChange = (photoId, result) => {
    if (!result?.ok) { notifyPhoto(result?.reason || result?.message || 'Valget kunne ikke lagres fordi utvalget er endret. Prøv igjen.', 'error'); return; }
    const photo = workspacePhotos.find((item) => item.id === photoId);
    const name = photo ? `${photo.originalFilename}${photo.occurrence?.object ? ` · ${gmiObjectContext(photo.occurrence.object)}` : ''}` : 'Plasseringen';
    const entry = workspaceLayer ? photoSession.getLayerDelivery(workspaceLayer.id)?.byPhotoId[photoId] : null;
    setPhotoDeliveryAnnouncement(`${name}: ${photoDeliveryStatusText(entry) || 'endret'}`);
  };
  const toggleWorkspaceDelivery = (photoId) => {
    if (!workspaceLayer) return;
    // A proposed GML continues the cycle from GML: the next click is an explicit choice that replaces the proposal.
    const proposed = shownDelivery?.byPhotoId[photoId];
    reportDeliveryChange(photoId, proposed?.proposed
      ? applyPhotoDeliveryChoice(photoSession, workspaceLayer.id, photoId, photoDeliveryToggleTarget(proposed))
      : togglePhotoDelivery(photoSession, workspaceLayer.id, photoId));
  };
  const [photoSourceWorkflow, setPhotoSourceWorkflow] = useState(null);
  const sourceWorkflowLayer = photoLayers.find((layer) => layer.id === photoSourceWorkflow?.layerId);
  const [photoLocateRequest, setPhotoLocateRequest] = useState(null);
  const photoTriggerRef = useRef(null);

  const changePhotoExportFlow = (flow) => { photoExportFlowRef.current = flow; setPhotoExportFlow(flow); };
  const closePhotoExportFlow = () => {
    const flow = photoExportFlowRef.current;
    if (!flow) return null;
    changePhotoExportFlow(null);
    if (!photoExportFlowIsLive(flow, photoSession.getSnapshot().photoLayers)) return null;
    dispatchPhotoWorkspace({ type: 'filter', filter: { ...flow.restore.filter, work: null } });
    if (flow.restore.activePhotoId) dispatchPhotoWorkspace({ type: 'active', photoId: flow.restore.activePhotoId });
    return flow;
  };
  const endPhotoExportTrip = () => { closePhotoExportFlow(); setPhotoExportReturn(null); setPhotoExportDraft(null); };
  // Runs after the Save/Discard boundary is settled. The hub then reads canonical photos when it mounts, so a saved
  // value counts and a discarded one never did. With the layer gone there is nothing to come back to.
  const returnToPhotoCompletion = () => {
    const flow = closePhotoExportFlow();
    if (!flow) return;
    setPhotoCompletionEntry({ task: flow.task, selections: flow.restore.selections });
    setPhotoDialog('complete');
    ignoreFollowUpClick();
  };
  const endPhotoEditSession = () => {
    const ticket = photoEditTicketRef.current;
    photoEditTicketRef.current = null;
    if (ticket) photoSession.endPhotoEdits(ticket);
    dispatchPhotoEdit({ type: 'end' });
    dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' });
  };
  const enterPhotoEditMode = (photoId = photoWorkspace.activePhotoId) => {
    if (!workspaceLayer || photoWorkspace.mode === 'edit') return false;
    // A8.1: editing always shows the photos; the global «Vis bilder» choice is kept and applies again afterwards.
    const hidden = workspacePhotosHidden;
    const ticket = photoSession.beginPhotoEdits(workspaceLayer.id);
    if (!ticket) return false;
    photoEditTicketRef.current = ticket;
    setPhotoClickMoveId(null);
    dispatchPhotoEdit({ type: 'start', ticket });
    dispatchPhotoWorkspace({ type: 'mode', mode: 'edit' });
    // The command bar appears over the map: make sure the selected photo is not hidden underneath it.
    if (photoId) setPhotoPanRequest({ layerId: workspaceLayer.id, photoId, at: Date.now() });
    if (hidden) notifyPhoto('Bildene vises mens du redigerer', 'info');
    return true;
  };
  // A commit that failed, other than by conflict. `ticket` may still be registered, as after an invalid change, and the
  // session holds automatic metadata for the layer until it is released. A ticket that has already ended is a no-op.
  const abandonPhotoEdits = (ticket) => {
    photoEditTicketRef.current = ticket;
    endPhotoEditSession();
    setPhotoBoundary(null);
    endPhotoExportTrip();
    notifyPhoto('Redigeringen ble avsluttet fordi fotolaget ble endret.', 'error');
  };
  // One commit for the whole session: every change is validated before anything is written.
  const savePhotoEdits = (then = null) => {
    const ticket = photoEditTicketRef.current;
    const changes = photoEditChanges(photoEdit);
    // The commit's own publish ends the registration; the subscriber must not treat it as an external end.
    photoEditTicketRef.current = null;
    const result = photoSession.applyPhotoEdits(ticket, changes);
    if (result.ok) {
      dispatchPhotoEdit({ type: 'end' });
      dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' });
      setPhotoBoundary(null);
      if (changes.length) notifyPhoto(`Endringer lagret for ${changes.length} ${changes.length === 1 ? 'bilde' : 'bilder'}${photoTransferNote(result)}`);
      then?.();
      return;
    }
    if (result.error === 'edit-conflict') {
      photoEditTicketRef.current = ticket;
      setPhotoBoundary({ variant: 'conflict', staleIds: result.staleIds, then });
      return;
    }
    // Batch 1B.2B: nothing was written and the session stays open; the staged change on the transferred photo can be undone.
    if (result.error === PHOTO_HYPERLINK_TRANSFER_ACTIVE) {
      photoEditTicketRef.current = ticket;
      setPhotoBoundary(null);
      notifyPhoto(result.message, 'error');
      return;
    }
    abandonPhotoEdits(ticket);
  };
  const discardPhotoEdits = (then = null) => { endPhotoEditSession(); setPhotoBoundary(null); then?.(); };
  // The single unsaved-changes boundary: every action that leaves Edit mode or opens a photo-data tool.
  // Going anywhere else ends a handoff from Fullfør opplysninger, but only once the boundary has been passed:
  // choosing Fortsett redigering leaves the handoff as it was. The way back to export ends with a live handoff, and not
  // otherwise: the hub's own step to the map comes through here too, before any handoff exists.
  const requestWorkspaceAction = (action = () => {}, { keepFlow = false } = {}) => {
    const run = keepFlow ? action : () => { if (closePhotoExportFlow()) { setPhotoExportReturn(null); setPhotoExportDraft(null); } action(); };
    if (photoWorkspace.mode === 'remove') dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' });
    if (photoWorkspace.mode !== 'edit') { run(); return; }
    if (!changedPhotoIds(photoEdit).length) { endPhotoEditSession(); run(); return; }
    setPhotoBoundary({ variant: 'boundary', then: run });
  };
  // Every way out of Edit mode: without a handoff the return is a no-op, so ordinary editing behaves as before.
  const leavePhotoEditMode = () => requestWorkspaceAction(returnToPhotoCompletion, { keepFlow: true });
  const stagePhotoEdit = (photoId, field, value, coalesceKey = null) => {
    // Batch 1B.2B: a transferred photograph's position and direction stay as the Rettinger transfer recorded them.
    const lock = workspaceLayer ? photoSession.getHyperlinkTransferLock(workspaceLayer.id, [photoId]) : null;
    if (lock?.photoIds.length) { notifyPhoto(lock.text, 'error'); return; }
    dispatchPhotoEdit({ type: 'stage', photoId, field, value, coalesceKey, at: Date.now() });
  };
  const selectWorkspacePhoto = (photoId, { pan = false } = {}) => {
    dispatchPhotoWorkspace({ type: 'active', photoId });
    if (pan && workspaceLayer) setPhotoPanRequest({ layerId: workspaceLayer.id, photoId, at: Date.now() });
  };
  // Undo/redo select the affected occurrence and announce; selection itself is never history.
  const travelPhotoEdit = (direction) => {
    const entry = (direction === 'undo' ? photoEdit.past : photoEdit.future).at(-1);
    if (!entry) return;
    dispatchPhotoEdit({ type: direction });
    selectWorkspacePhoto(entry.photoId, { pan: true });
    const filename = workspacePhotos.find((photo) => photo.id === entry.photoId)?.originalFilename || 'bildet';
    const what = entry.field === 'position' ? `flytting av ${filename}` : `retning for ${filename}`;
    setPhotoAnnouncement(`${direction === 'undo' ? 'Angret' : 'Gjorde om'} ${what}`);
  };
  const openPhotoSources = (context = {}) => {
    if (!workspaceLayer) return;
    requestWorkspaceAction(() => setPhotoSourceWorkflow({ layerId: workspaceLayer.id, ...context }));
  };
  const beginNewPhotoImport = (opener) => {
    setPhotoSourceWorkflow(null);
    photoSession.beginImport();
    photoTriggerRef.current = opener;
    setPhotoImport({ kind: 'new', targetLayerId: null });
  };
  const openPhotos = (event) => {
    const opener = event.currentTarget;
    requestWorkspaceAction(() => beginNewPhotoImport(opener));
  };
  const openLoadedGmiPhotos = (layerId, event) => {
    const ticket = loadedGmiSources.begin(layerId);
    if (!ticket) return;
    setPhotoSourceWorkflow(null);
    photoTriggerRef.current = event.currentTarget;
    setPhotoImport({ kind: 'gmi-layer', gmiLayerId: layerId, targetLayerId: null });
    void photoSession.beginLoadedGmiImport({ binding: ticket.binding,
      read: () => loadedGmiSources.read(ticket), isLive: loadedGmiSources.isLive });
  };
  const enterPhotoLayer = (id, opener, photoId, { fit = false } = {}) => {
    const layer = photoSession.getLayer(id);
    if (!layer) return;
    if (opener) photoTriggerRef.current = opener;
    closeDataInspector();
    setPhotoDialog(null);
    setPhotoViewerOpen(false);
    changePhotoExportFlow(null);
    setPhotoExportReturn(null);
    setPhotoExportDraft(null);
    dispatchPhotoWorkspace({ type: 'enter', layerId: id, photoId, photoIds: layer.photoIds });
    useStore.getState().setActiveViewTab('map');
    if (fit) requestPhotoFit(id);
    else setPhotoFitRequest(null);
  };
  const openPhotoLayer = (id, opener, photoId = null, options) => guardGmiEditDraft(() => {
    if (id !== photoWorkspace.layerId) requestWorkspaceAction(() => enterPhotoLayer(id, opener, photoId, options));
    else enterPhotoLayer(id, opener, photoId, options);
  });
  const leavePhotoWorkspace = (then) => requestWorkspaceAction(() => {
    setPhotoSourceWorkflow(null);
    setPhotoFitRequest(null);
    setPhotoDialog(null);
    setPhotoExportReturn(null);
    setPhotoNotice(null);
    setPhotoViewerOpen(false);
    dispatchPhotoWorkspace({ type: 'exit' });
    then();
  });
  const exitPhotoWorkspace = () => leavePhotoWorkspace(() => { if (photoTriggerRef.current?.isConnected) photoTriggerRef.current.focus(); });
  // Batch 1B.4A «Kontroller i Validator» after a saved hyperlink transfer: the existing Validator navigation on the
  // actual Foreslått dataset of that GMI layer, focused on the point S_HYPERLINK (attachmentLink) rule. Validator runs
  // on the current proposed revision; nothing is marked corrected. FOTO is left through its own workspace boundary.
  const inspectPhotoTransferInValidator = (layerId) => guardGmiEditDraft(() => {
    const open = () => useStore.getState().openGmiValidator(layerId, 'proposed', 'attachmentLink', 'point', { by: GMI_VALIDATOR_DATASET_BY.USER });
    closePhotoLinkReview();
    if (workspaceLayer) leavePhotoWorkspace(open); else open();
  });
  const addPhotosToLayer = (opener) => requestWorkspaceAction(() => {
    if (!photoSession.beginImport(workspaceLayer?.id)) return;
    photoTriggerRef.current = opener;
    setPhotoImport({ kind: 'append', targetLayerId: workspaceLayer.id });
  });
  const changePhotoExportConfig = (layerId, patch) => setPhotoExportConfigs((configs) => updatePhotoExportConfig(configs, layerId, patch));
  const openCompletePhotoDetails = (opener) => requestWorkspaceAction(() => { photoToolOpenerRef.current = opener; setPhotoExportReturn(null); setPhotoExportDraft(null); setPhotoCompletionEntry(null); setPhotoDialog('complete'); });
  // Swap, never stack. The wizard unmounts and takes its plan with it, so what comes back is always Leveranse, recalculated.
  const openCompletionFromExport = (draft) => requestWorkspaceAction(() => {
    setPhotoExportDraft(draft);
    setPhotoExportReturn({ layerId: workspaceLayer.id });
    setPhotoCompletionEntry(null);
    setPhotoDialog('complete');
    ignoreFollowUpClick();
  });
  const openExportFromCompletion = ({ resumed }) => {
    if (!resumed && !completionFromExport) setPhotoExportDraft(null);
    setPhotoExportReturn(null);
    setPhotoExportResumed(resumed);
    setPhotoDialog('export');
    ignoreFollowUpClick();
  };
  // Swap, never stack: the hub closes and Edit mode takes over. The hub is open, so the boundary has nothing to ask here.
  const openPhotoCompletionMap = ({ task, scope, photoIds, focusId, selections }) => requestWorkspaceAction(() => {
    const flow = createPhotoExportFlow({ layerId: workspaceLayer.id, task, scope, workIds: photoIds, focusId, photos: workspacePhotos, workspace: photoWorkspace, selections });
    if (!flow || !enterPhotoEditMode(flow.focusId)) return;
    changePhotoExportFlow(flow);
    setPhotoDialog(null);
    dispatchPhotoWorkspace({ type: 'filter', filter: photoExportFlowFilter(flow) });
    dispatchPhotoWorkspace({ type: 'active', photoId: flow.focusId });
    ignoreFollowUpClick();
  });
  const openPhotoCompletionSources = ({ selections }) => requestWorkspaceAction(() => {
    changePhotoExportFlow(createPhotoExportFlow({ layerId: workspaceLayer.id, task: 'placement', route: 'positioning', workspace: photoWorkspace, selections }));
    setPhotoDialog(null);
    setPhotoSourceWorkflow({ layerId: workspaceLayer.id });
    ignoreFollowUpClick();
  });
  // The wizard keeps its own transaction. Whatever it ended with, applied or cancelled, is already canonical here.
  const closePhotoSources = () => { setPhotoSourceWorkflow(null); returnToPhotoCompletion(); };
  const runWorkspaceTool = (tool, opener) => {
    if (tool === 'add') addPhotosToLayer(opener);
    else if (tool === 'edit') { if (photoWorkspace.mode !== 'edit') requestWorkspaceAction(enterPhotoEditMode); }
    else if (tool === 'sources') openPhotoSources();
    else if (tool === 'info') requestWorkspaceAction(() => setPhotoDialog('info'));
    else if (tool === 'hyperlink-review') requestWorkspaceAction(() => {
      photoToolOpenerRef.current = opener;
      useStore.setState({ gmiPhotoReviewRequest: { kind: 'foto-photo-links', photoLayerId: workspaceLayer.id } });
    });
    // During a handoff this is the way back, so the task it came from is not lost.
    else if (tool === 'complete') { if (photoExportFlow) leavePhotoEditMode(); else openCompletePhotoDetails(opener); }
    else if (tool === 'export') requestWorkspaceAction(() => { photoToolOpenerRef.current = opener; setPhotoExportReturn(null); setPhotoExportDraft(null); setPhotoExportResumed(false); setPhotoDialog('export'); });
    else if (tool === 'remove') requestWorkspaceAction(() => dispatchPhotoWorkspace({ type: 'mode', mode: 'remove' }));
  };
  const closePhotos = () => {
    photoSession.cancelImport();
    setPhotoImport(null);
  };
  const locatePhoto = (request) => {
    if (!photoSession.getLayer(request.layerId)?.photoIds.includes(request.photoId)) return;
    setPhotoFitRequest(null);
    setPhotoLocateRequest({ ...request, kind: 'photo' });
    useStore.getState().setActiveViewTab('map');
  };
  const onPhotoFlowInvalid = useEffectEvent(endPhotoExportTrip);
  useEffect(() => photoSession.subscribe(() => {
    if (photoExportFlowRef.current && !photoExportFlowIsLive(photoExportFlowRef.current, photoSession.getSnapshot().photoLayers)) onPhotoFlowInvalid();
    setPhotoExportReturn((trip) => trip && !photoSession.getLayer(trip.layerId) ? null : trip);
    setPhotoLocateRequest((request) => request && !photoSession.getLayer(request.layerId)?.photoIds.includes(request.photoId) ? null : request);
    setPhotoFitRequest((request) => request && !photoSession.getLayer(request.layerId) ? null : request);
    setPhotoSourceWorkflow((workflow) => workflow && !photoSession.getLayer(workflow.layerId) ? null : workflow);
    dispatchPhotoWorkspace({ type: 'reconcile', layers: photoSession.getSnapshot().photoLayers });
    setPhotoExportConfigs((configs) => reconcilePhotoExportConfig(configs, photoSession.getSnapshot().photoLayers.map((layer) => layer.id)));
    const ticket = photoEditTicketRef.current;
    if (!ticket) return;
    if (!photoSession.photoEditsAreLive(ticket)) {
      photoEditTicketRef.current = null;
      dispatchPhotoEdit({ type: 'end' });
      dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' });
      setPhotoBoundary(null);
      onPhotoFlowInvalid();
      setPhotoNotice({ id: `${Date.now()}`, text: 'Redigeringen ble avsluttet fordi fotolaget ble endret.', tone: 'error', action: null });
      return;
    }
    const live = photoSession.getLayer(ticket.layerId).photoIds;
    const dropped = changedPhotoIds(photoEditStateRef.current).filter((id) => !live.includes(id)).length;
    dispatchPhotoEdit({ type: 'reconcile', livePhotoIds: live });
    if (dropped) setPhotoNotice({ id: `${Date.now()}`, text: `${dropped} ${dropped === 1 ? 'endring ble' : 'endringer ble'} fjernet fordi bildet ikke lenger finnes.`, tone: 'error', action: null });
  }), []);
  useEffect(() => photoSession.subscribe(() => {
    if (photoImport?.targetLayerId && !photoSession.getLayer(photoImport.targetLayerId)) setPhotoImport(null);
  }), [photoImport]);
  const completePhotoImport = (result) => {
    const append = Boolean(result.append);
    setPhotoImport(null);
    useStore.getState().toggleFieldValidation(false);
    openPhotoLayer(result.layer.id, null, null, { fit: !append && result.outcome.placed > 0 });
    const receipt = `${append ? `${photoCount(result.addedCount)} er lagt til.` : 'Fotolaget er opprettet.'} ${result.outcome.placed} av ${photoCount(result.outcome.total)} er plassert.`;
    const delivery = photoPositionDeliveryLines(result.delivery, true).map(({ text }) => text.endsWith('.') ? text : `${text}.`);
    notifyPhoto([receipt, ...delivery].join(' '));
  };
  const onPhotoPositionsApplied = ({ layerId, initialPlacement, acceptedIds }) => {
    if (layerId === workspaceLayer?.id && initialPlacement && acceptedIds.length) requestPhotoFit(layerId);
  };
  // Edit mode keyboard: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y; Escape after tooltips, gestures and menus.
  const onPhotoWorkspaceKey = useEffectEvent((event) => {
    if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
    const typing = event.target?.closest?.('input, textarea, select, [contenteditable="true"]');
    const key = event.key?.toLowerCase();
    if (photoEditing && (event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || (key === 'y' && event.ctrlKey))) {
      if (typing) return;
      event.preventDefault();
      travelPhotoEdit(key === 'z' && !event.shiftKey ? 'undo' : 'redo');
      return;
    }
    if (event.key !== 'Escape') return;
    if (photoEditing) { event.preventDefault(); leavePhotoEditMode(); }
    else if (photoWorkspace.mode === 'remove') { event.preventDefault(); dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' }); }
  });
  const photoKeysActive = Boolean(workspaceLayer) && photoWorkspace.mode !== 'browse';
  useEffect(() => {
    if (!photoKeysActive) return undefined;
    const listener = (event) => onPhotoWorkspaceKey(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, [photoKeysActive]);
  // Edit mode: the selected occurrence's exact-coordinate stack (as drawn on the map) for click cycling and its badge.
  const photoEditStackIds = useMemo(() => photoEditing && activeWorkspacePhoto
    ? photoStackMembers(effectiveWorkspacePhotos.filter((photo) => workspaceView.visibleIds.has(photo.id)), activeWorkspacePhoto).map((photo) => photo.id) : [],
  [photoEditing, activeWorkspacePhoto, effectiveWorkspacePhotos, workspaceView]);
  const photoClickMove = photoEditing && Boolean(activeWorkspacePhoto) && photoClickMoveId === activeWorkspacePhoto.id;
  const photoEditConnectors = useMemo(() => photoEditing ? effectiveWorkspacePhotos.filter((photo) => photo.staged?.position
    && isPhotoPosition(photo.saved?.current?.position) && workspaceView.visibleIds.has(photo.id)).map((photo) => ({ photoId: photo.id, positions: [
    [photo.saved.current.position.latitude, photo.saved.current.position.longitude],
    [photo.spatial.current.position.latitude, photo.spatial.current.position.longitude]] })) : [], [photoEditing, effectiveWorkspacePhotos, workspaceView]);
  const completionFromExport = Boolean(workspaceLayer) && photoExportReturn?.layerId === workspaceLayer.id;
  const photoFlowBar = photoEditing && photoExportFlow?.route === 'edit' ? { progress: photoExportFlowProgress(photoExportFlow, effectiveWorkspacePhotos, photoWorkspace.activePhotoId),
    onSelect: (photoId) => {
      selectWorkspacePhoto(photoId, { pan: true });
      setPhotoAnnouncement(`Valgte ${effectiveWorkspacePhotos.find((photo) => photo.id === photoId)?.originalFilename || 'bildet'}`);
    } } : null;
  // GMI layers loaded in the app can be used as photo sources by both wizards (import and source positioning).
  const loadedGmiLayers = Object.values(surveyLayers).filter((layer) => loadedGmiSources.available(layer.id))
    .map((layer) => ({ id: layer.id, name: layer.name || layer.file?.name || layer.id }));
  const loadedGmiInput = (layerId) => {
    const ticket = loadedGmiSources.begin(layerId);
    return ticket ? { binding: ticket.binding, read: () => loadedGmiSources.read(ticket), isLive: loadedGmiSources.isLive } : null;
  };
  const attachLoadedGmi = (layerId) => {
    const ticket = loadedGmiSources.begin(layerId);
    if (ticket) void photoSession.setDraftGmiSource({ binding: ticket.binding, read: () => loadedGmiSources.read(ticket), isLive: loadedGmiSources.isLive });
  };
  // The page owns the session; ordinary dialog/workspace mounts do not clear it.
  useEffect(() => () => photoSession.clear(), []);
  const [appInfoInitialTab, setAppInfoInitialTab] = useState('about');
  const appInfoTriggerRef = useRef(null);
  const appInfoAutoCheckedRef = useRef(false);

  // Decide and claim the first info popup. Whether this is a returning visitor comes from the store's
  // snapshot taken before it wrote its persisted key (persistedStorageAtLoad), not from the key now.
  useEffect(() => {
    if (appInfoAutoCheckedRef.current) return;
    appInfoAutoCheckedRef.current = true;

    let storage = null;
    try {
      storage = window.localStorage;
    } catch {
      // The info modal remains usable when browser storage is unavailable.
    }

    const decision = decideAutomaticAppInfo({
      storage,
      latestAnnouncedRelease: LATEST_ANNOUNCED_RELEASE,
      legacyStoragePresent: persistedStorageAtLoad,
    });
    if (!decision.open) return;

    startTransition(() => {
      setAppInfoInitialTab(decision.tab);
      setShowAppInfo(true);
    });
  }, []);

  // Session heartbeat: update lastActive timestamp
  useEffect(() => {
    // Update immediately on mount
    updateLastActive();

    // Update every minute while active
    const interval = setInterval(updateLastActive, 60 * 1000);

    // Update on tab focus/visibility
    const handleActivity = () => {
      if (document.visibilityState === 'visible') {
        updateLastActive();
      }
    };

    document.addEventListener('visibilitychange', handleActivity);
    window.addEventListener('focus', handleActivity);
    window.addEventListener('click', handleActivity); // Optional: track clicks too

    return () => {
      clearInterval(interval);
      document.removeEventListener(
        'visibilitychange',
        handleActivity,
      );
      window.removeEventListener('focus', handleActivity);
      window.removeEventListener('click', handleActivity);
    };
  }, [updateLastActive]);

  // Dev-only persistent breadcrumbs for crashes/OOM (survive renderer restarts)
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;

    const captureSnapshot = (reason = 'interval') => {
      const state = useStore.getState();
      const terrainStats = getTerrainStats();
      const heap =
        typeof performance !== 'undefined' && performance.memory
          ? {
              used: performance.memory.usedJSHeapSize,
              total: performance.memory.totalJSHeapSize,
              limit: performance.memory.jsHeapSizeLimit,
            }
          : null;

      const layerIds = state.layerOrder || [];
      let layerQueueTotal = 0;
      for (const layerId of layerIds) {
        layerQueueTotal +=
          state.layers[layerId]?.terrain?.fetchQueue?.length || 0;
      }

      appendDevRuntimeItem(DEV_RUNTIME_SNAPSHOTS_KEY, {
        ts: new Date().toISOString(),
        reason,
        parsingStatus: state.parsing?.status,
        activeViewTab: state.ui?.activeViewTab,
        analysisOpen: !!state.analysis?.isOpen,
        layerCount: layerIds.length,
        baseQueue: state.terrain?.fetchQueue?.length || 0,
        layerQueueTotal,
        terrainCacheSize: terrainStats.cacheSize,
        terrainCacheLimit: terrainStats.cacheLimit,
        terrainCacheEvictions: terrainStats.cacheEvictions,
        terrainApiQueue: terrainStats.requestQueueLength,
        terrainApiQueueMax: terrainStats.maxRequestQueueLength,
        heap,
      });
    };

    const onError = (event) => {
      appendDevRuntimeItem(DEV_RUNTIME_EVENTS_KEY, {
        ts: new Date().toISOString(),
        type: 'error',
        message: event?.message || 'Unknown error',
        source: event?.filename || null,
        line: event?.lineno || null,
        column: event?.colno || null,
      });
      captureSnapshot('window-error');
    };

    const onUnhandledRejection = (event) => {
      const reason = event?.reason;
      appendDevRuntimeItem(DEV_RUNTIME_EVENTS_KEY, {
        ts: new Date().toISOString(),
        type: 'unhandledrejection',
        message:
          reason?.message ||
          (typeof reason === 'string'
            ? reason
            : 'Unhandled rejection'),
      });
      captureSnapshot('unhandled-rejection');
    };

    captureSnapshot('mount');
    const interval = setInterval(
      () => captureSnapshot('interval'),
      5000,
    );

    window.addEventListener('error', onError);
    window.addEventListener(
      'unhandledrejection',
      onUnhandledRejection,
    );

    return () => {
      clearInterval(interval);
      window.removeEventListener('error', onError);
      window.removeEventListener(
        'unhandledrejection',
        onUnhandledRejection,
      );
      captureSnapshot('unmount');
    };
  }, []);

  // The GMI decision comes first: a reset that would discard unsaved corrections is refused before any FOTO or page
  // state is touched, so cancelling leaves everything exactly as it was. Only an explicit confirmation discards.
  // User-initiated reset: unsubmitted Rettinger form values are decided first, then staged corrections (handleReset).
  // D: an empty session resets at once; otherwise one confirmation lists what would be lost. Staged Rettinger keep their
  // stronger discard path inside the same dialog. Cancelling leaves everything exactly as it was.
  const requestReset = () => guardGmiEditDraft(() => {
    const blocked = gmiEditRemovalBlock(null);
    if (blocked || sessionLoss.meaningful) { setResetConfirm({ layers: blocked?.layers || [], items: sessionLoss.items }); return; }
    handleReset();
  });
  const handleReset = ({ discardGmiEdits = false } = {}) => {
    const blocked = gmiEditRemovalBlock(null, { discardGmiEdits });
    if (blocked) { setResetConfirm({ layers: blocked.layers }); return; }
    setResetConfirm(null);
    setPhotoImport(null);
    setPhotoLocateRequest(null);
    setPhotoFitRequest(null);
    // An explicit global reset: staged edits are lost with the whole photo session.
    if (photoEditTicketRef.current) endPhotoEditSession();
    changePhotoExportFlow(null);
    setPhotoExportReturn(null);
    setPhotoDialog(null); setPhotoBoundary(null); setPhotoNotice(null); setPhotoViewerOpen(false);
    dispatchPhotoWorkspace({ type: 'exit' });
    closeDataInspector();
    resetAll({ discardGmiEdits });
  };

  const openAppInfo = (tab = 'about', opener = null) => {
    if (opener) {
      appInfoTriggerRef.current = opener;
      opener.focus();
    }
    setAppInfoInitialTab(tab);
    setShowAppInfo(true);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-gmi-surface-soft">
      {/* A window drop adds a layer, which resets table and view state: refused while a Rettinger form has unsubmitted values. */}
      <GlobalFileDrop enabled={parsingStatus !== 'parsing' && !photoImport && !photoLinkReviewRequest && !workspaceLayer && !(gmiEditActive && gmiEditDraft)} />
      <TestModeActivation />
      {photoLinkReviewRequest && <PhotoHyperlinkReviewDialog request={photoLinkReviewRequest} onClose={closePhotoLinkReview}
        openerRef={photoLinkReviewRequest.kind === 'foto-photo-links' ? photoToolOpenerRef : undefined} onInspectInValidator={inspectPhotoTransferInValidator} />}
      {photoImport && <PhotoImportWizard context={photoImport} onClose={closePhotos} onComplete={completePhotoImport} openerRef={photoTriggerRef}
        loadedSources={loadedGmiLayers} onLoadedSource={attachLoadedGmi} />}
      {sourceWorkflowLayer && !photoImport && <PhotoPositioningWizard layer={sourceWorkflowLayer}
        linkLayer={workspaceLinks?.id === sourceWorkflowLayer.id ? workspaceLinks : null}
        photos={photoSession.getLayerPhotos(sourceWorkflowLayer.id)} review={sourceReviews[sourceWorkflowLayer.id]} draft={sourceWorkflowDrafts?.[sourceWorkflowLayer.id] || null}
        initialSourceId={photoSourceWorkflow.sourceId} focusedPhotoId={photoSourceWorkflow.photoId}
        loadedSources={loadedGmiLayers} loadedSourceInput={loadedGmiInput} onApplied={onPhotoPositionsApplied} onClose={closePhotoSources} />}
      {workspaceLayer && !photoImport && photoDialog === 'info' && <PhotoSourcesInfoDialog layer={workspaceLinks} photos={workspacePhotos}
        onClose={() => setPhotoDialog(null)} onOpenSources={() => { setPhotoDialog(null); openPhotoSources(); }} />}
      {workspaceLayer && !photoImport && photoDialog === 'export' && <PhotoExportWizard key={workspaceLayer.id} layer={workspaceLayer}
        configs={photoExportConfigs} draft={photoExportDraft} onConfigCommit={changePhotoExportConfig} openerRef={photoToolOpenerRef}
        resumed={photoExportResumed} onOpenCompletion={openCompletionFromExport} onClose={() => { setPhotoExportDraft(null); setPhotoDialog(null); }} />}
      {workspaceLayer && !photoImport && photoDialog === 'complete' && <PhotoCompletionDialog key={workspaceLayer.id} layer={workspaceLayer} photos={workspacePhotos}
        config={(completionFromExport ? photoExportDraft?.configs.get(workspaceLayer.id) : null) ?? photoExportConfigFor(photoExportConfigs, workspaceLayer.id)}
        onConfigChange={(patch) => {
          if (!completionFromExport) changePhotoExportConfig(workspaceLayer.id, patch);
          else setPhotoExportDraft((draft) => {
            const configs = new Map(draft.configs);
            configs.set(workspaceLayer.id, { ...(configs.get(workspaceLayer.id) ?? photoExportConfigFor(photoExportConfigs, workspaceLayer.id)), ...patch });
            return { ...draft, configs };
          });
        }} openerRef={photoToolOpenerRef}
        entry={photoCompletionEntry} fromExport={completionFromExport} onOpenMap={openPhotoCompletionMap} onOpenSources={openPhotoCompletionSources}
        onOpenExport={() => openExportFromCompletion({ resumed: false })} onClose={completionFromExport ? () => openExportFromCompletion({ resumed: true }) : () => setPhotoDialog(null)} />}
      {workspaceLayer && !photoImport && photoViewerOpen && activeWorkspacePhoto?.dimensions && <PhotoWorkspaceViewer photo={activeWorkspacePhoto}
        photos={effectiveWorkspacePhotos} assetSequence={workspaceView.assetSequence} onClose={() => setPhotoViewerOpen(false)}
        onSelect={(photoId) => selectWorkspacePhoto(photoId, { pan: true })} />}
      {workspaceLayer && !photoImport && photoDialog === 'metadata' && activeWorkspacePhoto && <PhotoCaptureMetadataDialog key={activeWorkspacePhoto.assetId}
        photo={workspacePhotos.find((photo) => photo.id === activeWorkspacePhoto.id)} layerId={workspaceLayer.id} occurrenceCount={activeSiblings.length}
        onClose={() => setPhotoDialog(null)} onSaved={(text) => notifyPhoto(text)} />}
      {photoBoundary && photoEditing && <PhotoEditBoundaryDialog variant={photoBoundary.variant} changedCount={changedIds.size} staleCount={photoBoundary.staleIds?.length || 0}
        onContinue={() => setPhotoBoundary(null)} onDiscard={() => discardPhotoEdits(photoBoundary.then)}
        onSave={() => {
          if (photoBoundary.variant === 'conflict') {
            // Drop only the conflicting occurrences, then retry the same session for the rest.
            const stale = photoBoundary.staleIds, then = photoBoundary.then;
            const changes = photoEditChanges(photoEdit).filter((change) => !stale.includes(change.photoId));
            dispatchPhotoEdit({ type: 'drop', photoIds: stale });
            const ticket = photoEditTicketRef.current;
            photoEditTicketRef.current = null;
            const result = photoSession.applyPhotoEdits(ticket, changes);
            if (result.ok) {
              dispatchPhotoEdit({ type: 'end' }); dispatchPhotoWorkspace({ type: 'mode', mode: 'browse' }); setPhotoBoundary(null);
              notifyPhoto(`Endringer lagret for ${changes.length} ${changes.length === 1 ? 'bilde' : 'bilder'}${photoTransferNote(result)}`);
              then?.();
            } else if (result.error === 'edit-conflict') { photoEditTicketRef.current = ticket; setPhotoBoundary({ variant: 'conflict', staleIds: result.staleIds, then }); }
            else abandonPhotoEdits(ticket);
          } else savePhotoEdits(photoBoundary.then);
        }} />}
      {resetConfirm && <GmiConfirmDialog title={resetConfirm.layers.length ? 'Nullstille og forkaste rettinger?' : 'Nullstille økten?'}
        confirmLabel={resetConfirm.layers.length ? 'Forkast rettinger og nullstill' : 'Nullstill'} testId="reset"
        onCancel={() => setResetConfirm(null)} onConfirm={() => handleReset({ discardGmiEdits: resetConfirm.layers.length > 0 })}>
        {resetConfirm.items?.length > 0 && <p data-reset-loss>Dette forsvinner fra økten: {resetConfirm.items.map((item) => item.text).join(' · ')}.</p>}
        {resetConfirm.layers.length > 0 ? <>
          <p>Disse GMI-lagene har rettinger som ikke er lastet ned som revidert GMI:</p>
          <UnsavedGmiLayers layers={resetConfirm.layers} names={Object.fromEntries(Object.values(surveyLayers).map((layer) => [layer.id, layer.name]))} />
          <p>Nullstiller du, fjernes alle lag og rettingene forkastes. Velg «Avbryt» for å beholde alt og laste ned først.</p>
        </> : <p>Originalfilene på disken beholdes, men må lastes inn på nytt.</p>}
      </GmiConfirmDialog>}
      {/* Floating Stats Button */}
      {!workspaceLayer && !(layerDataTableOpen || dockedInspectorOpen || analysisOpen) && (
      <button
        type="button"
        className={`statistics-button${parsingStatus === 'done' ? ' statistics-button--workspace' : ''} gmi-compact-button gmi-focus-ring`}
        onClick={() => setShowStats(true)}
        aria-label="Vis bruksstatistikk"
      >
        <ChartBarIcon size={parsingStatus === 'done' ? 15 : 16} weight="regular" aria-hidden="true" />
        <span>Statistikk</span>
      </button>
      )}

      {/* Stats Modal */}
      <StatsModal
        isOpen={showStats}
        onClose={() => setShowStats(false)}
      />
      <AppInfoModal
        isOpen={showAppInfo}
        initialTab={appInfoInitialTab}
        onClose={() => setShowAppInfo(false)}
        openerRef={appInfoTriggerRef}
      />

      {/* Initial Upload Screen */}
      {parsingStatus !== 'done' && !hasPhotoLayers && !hasSurveyLayers && (
        <div className="flex-1 flex items-center justify-center overflow-y-auto py-6">
          <div className="my-auto max-w-xl w-full px-4">
            <div className="text-center mb-8">
              <BrandWordmark large />
              <p className="mt-2 text-gmi-text-muted">
                Åpne og valider GMI-filer
              </p>
              <div className="mt-4 flex justify-center empty:hidden">
                <TestModeControl />
              </div>
            </div>

            {/* Error Display */}
            {parsingStatus === 'error' && parsingError && (
              <div role="alert" data-validation-tone="error" className="gmi-validation-panel mb-6 rounded-xl border p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <WarningCircleIcon size={24} weight="regular" aria-hidden="true" className="gmi-validation-accent mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-gmi-heading-sm font-semibold">
                      Feil ved lasting av fil
                    </h3>
                    <p className="mt-1 text-gmi-heading-sm">
                      {parsingError}
                    </p>
                    <button
                      type="button"
                      onClick={() => requestReset()}
                      className="gmi-focus-ring mt-3 rounded text-gmi-heading-sm font-medium underline hover:decoration-2"
                    >
                      Prøv igjen med en annen fil
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-gmi-border bg-gmi-surface p-6 shadow-sm">
              <FileUpload />
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={openPhotos}
                  aria-haspopup="dialog"
                  className="gmi-compact-button gmi-focus-ring inline-flex min-h-[calc(var(--gmi-control,32px)+4px)] items-center gap-1.5 border border-gmi-border-strong bg-gmi-surface px-3 py-1.5 text-gmi-compact font-medium"
                >
                  <ImagesIcon size={15} aria-hidden="true" />Bilder
                </button>
                <button
                  ref={appInfoTriggerRef}
                  type="button"
                  onClick={(event) => openAppInfo('about', event.currentTarget)}
                  aria-haspopup="dialog"
                  aria-label={`Om appen, versjon ${CURRENT_APP_VERSION}`}
                  title="Informasjon om appen og versjonshistorikk"
                  className="gmi-compact-button gmi-focus-ring inline-flex min-h-[calc(var(--gmi-control,32px)+4px)] items-center gap-1.5 border border-gmi-border-strong bg-gmi-surface px-3 py-1.5 text-gmi-compact font-medium"
                >
                  <InfoIcon size={15} weight="regular" aria-hidden="true" />
                  <span className="whitespace-nowrap">Om appen · v{CURRENT_APP_VERSION}</span>
                </button>
                <button
                  type="button"
                  onClick={(event) => openAppInfo('contact', event.currentTarget)}
                  aria-haspopup="dialog"
                  className="gmi-compact-button gmi-focus-ring inline-flex min-h-[calc(var(--gmi-control,32px)+4px)] items-center gap-1.5 border border-gmi-border-strong bg-gmi-surface px-3 py-1.5 text-gmi-compact font-medium"
                >
                  <EnvelopeSimpleIcon size={15} weight="regular" aria-hidden="true" />
                  <span className="whitespace-nowrap">Kontakt</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main App Layout (Sidebar + Map) */}
      {(surveyWorkspaceReady || hasPhotoLayers) && (
        <>
          {/* Background terrain fetcher - runs in background */}
          <TerrainFetcher />

          <WorkspaceShell
            sidebarWidth={sidebarWidth}
            photoWorkspace={Boolean(workspaceLayer)}
            onOpenAppInfo={(event) => openAppInfo('about', event.currentTarget)}
            appInfoTriggerRef={appInfoTriggerRef}
            sidebar={workspaceLayer ? <PhotoWorkspaceCollection key={workspaceLayer.id} layer={workspaceLayer} photos={effectiveWorkspacePhotos}
              view={workspaceView} workspace={photoWorkspace} dispatch={dispatchPhotoWorkspace} editing={photoEditing} changedIds={changedIds}
              delivery={shownDelivery} deliveryAnnouncement={photoDeliveryAnnouncement} onToggleDelivery={toggleWorkspaceDelivery}
              onExit={exitPhotoWorkspace} onTool={runWorkspaceTool} onSelect={(photoId, options = { pan: true }) => selectWorkspacePhoto(photoId, options)} />
              : gmiEditActive ? <GmiEditWorkspace key={gmiEditLayerId} layerId={gmiEditLayerId} inspectorRoot={gmiEditInspector}
                effective={effectiveDelivery} configs={photoExportConfigs} onConfigCommit={changePhotoExportConfig}
                onGuardChange={registerGmiEditGuard} onDraftChange={setGmiEditDraft} /> : fieldValidationOpen ? (
              <FieldValidationSidebar
                sidebarWidth={sidebarWidth}
                canDockInspector={canDockInspector}
                onDockedInspectorChange={setDockedInspectorOpen}
                photoExportConfigs={photoExportConfigs}
                onDeliveryScope={changePhotoExportConfig}
                onOpenContact={(event) => openAppInfo('contact', event.currentTarget)}
              />
            ) : (
              <Sidebar
                onOpenPhotoLayer={openPhotoLayer}
                onAddGmiPhotos={openLoadedGmiPhotos}
                onOpenGemini={() => setGeminiDialog({})}
                hasPhotoLayers={hasPhotoLayers}
                onAddFile={() => setShowAddLayerModal(true)}
                onAddPhotos={openPhotos}
                onOpenContact={(event) => openAppInfo('contact', event.currentTarget)}
                width={sidebarWidth}
                onWidthChange={resizeSidebar}
              />
            )}
            bottomDockOpen={!workspaceLayer && layerDataTableOpen}
            bottomDock={<LayerDataTable deliveryLayerId={deliveryLayerId} effective={effectiveDelivery} />}
            expandedTable={gmiEditActive && gmiEditTableExpanded}
            primary={(
              <div className={`flex h-full min-h-0 min-w-0 flex-1${workspaceLayer ? ' photo-workspace-primary' : ''}`}>
                <MapPanePresentationProvider analysisOpen={analysisOpen} workspaceActive={Boolean(gmiEditLayerId || fieldValidationOpen)} className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
                {(hasSurveyLayers || hasPhotoLayers) && !showAddLayerModal && parsingStatus === 'error' && parsingError && (
                  <div role="alert" data-import-error="workspace" data-validation-tone="error"
                    className="absolute inset-x-3 top-16 z-[2100] flex items-start gap-3 rounded-lg border border-gmi-border-strong bg-gmi-surface p-3 text-gmi-heading-sm text-gmi-text shadow-lg">
                    <span className="gmi-validation-dot mt-1.5 size-2 shrink-0 rounded-full" data-validation-tone="error" aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words">Feil ved lasting av fil: {parsingError}<span className="block text-gmi-compact text-gmi-text-muted">Lagene som er åpne, er beholdt.</span></span>
                    {!workspaceLayer && (
                      <button type="button" onClick={() => guardGmiEditDraft(() => setShowAddLayerModal(true))}
                        className="gmi-compact-button gmi-focus-ring shrink-0 border border-gmi-border-strong bg-gmi-surface px-2 py-1 text-gmi-compact font-medium">Prøv igjen</button>
                    )}
                    <button type="button" onClick={() => restoreParsing()} aria-label="Lukk feilmelding"
                      className="gmi-compact-button gmi-focus-ring shrink-0 p-1 text-gmi-text-muted">
                      <XIcon size={16} weight="regular" aria-hidden="true" />
                    </button>
                  </div>
                )}
                {!workspaceLayer && <MapPaneToolbar
                  onReset={() => requestReset()}
                  onShare={() => setShowShareModal(true)}
                  showShare={surveyWorkspaceReady}
                  photoToggle={workspacePhotoToggle}
                />}
                {workspaceLayer && workspacePhotoToggle && <MapPhotoToggleBar photoToggle={workspacePhotoToggle} editing={photoEditing} />}
                <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
            {/* Show Map view when activeViewTab is 'map' or 3D viewer is not open */}
            {(workspaceLayer || !viewer3DOpen || activeViewTab === 'map') && (
              <>
                {/* Map fills the upper row, or leaves room for profile analysis */}
                <div
                  className="relative"
                  style={{
                    height: workspaceLayer ? '100%' : primaryViewHeight,
                    transition: 'height 0.2s ease',
                  }}
                >
                  <MapView onZoomChange={setZoomLevel} onOpenPhoto={(layerId, photoId, opener) => openPhotoLayer(layerId, opener, photoId)}
                    photoWorkspace={workspaceLayer ? { layerId: workspaceLayer.id, photoId: photoWorkspace.activePhotoId, activeAssetId: activeWorkspacePhoto?.assetId || null,
                      photos: effectiveWorkspacePhotos, visibleIds: workspaceView.visibleIds, displayMode: photoMapDisplay, onDisplayModeChange: setPhotoMapDisplay,
                      colourMode: photoWorkspace.colourMode, onColourModeChange: (value) => dispatchPhotoWorkspace({ type: 'map-colour', value }),
                      delivery: shownDelivery, onToggleDelivery: toggleWorkspaceDelivery,
                      onEditPlacement: () => runWorkspaceTool('edit'),
                      zoom: zoomLevel, editing: photoEditing, hiddenPhotoId: photoEditing && editablePhoto ? photoWorkspace.activePhotoId : null,
                      // A8/A8.1: photos hidden with the map toolbar «Vis bilder» control; the selection and an open preview
                      // survive until shown again. Editing always shows them.
                      hidden: workspacePhotosHidden && !photoEditing } : null}
                    onSelectPhoto={(photoId) => selectWorkspacePhoto(photoId)} photoPanRequest={photoPanRequest}
                    photoFitRequest={photoFitRequest?.layerId === workspaceLayer?.id ? photoFitRequest : null} onPhotoFitHandled={onPhotoFitHandled}
                    photoEdit={photoEditing ? { photo: editablePhoto, connectors: photoEditConnectors, onStage: stagePhotoEdit,
                      onAnnounce: setPhotoAnnouncement, centerRef: photoMapCenterRef, stackIds: photoEditStackIds,
                      clickMove: photoClickMove, onClickMoveEnd: () => setPhotoClickMoveId(null) } : null}
                    photoDisplay={{ mode: photoMapDisplay, onChange: setPhotoMapDisplay, zoom: zoomLevel, suppressed: workspacePhotosHidden }}
                    analysisSuspended={mainMapAnalysisSuspended}
                    photoLocateRequest={photoLocateRequest} onPhotoLocateHandled={() => setPhotoLocateRequest(null)} />
                  {photoEditing && <div className="photo-edit-command-anchor">
                    <PhotoEditCommandBar photo={editablePhoto} lockedText={activeTransferLocked ? PHOTO_HYPERLINK_TRANSFER_LOCK_TEXT : null} siblingCount={activeSiblings.length} changedCount={changedIds.size}
                      canUndo={canUndoPhotoEdit(photoEdit)} canRedo={canRedoPhotoEdit(photoEdit)} onUndo={() => travelPhotoEdit('undo')} onRedo={() => travelPhotoEdit('redo')}
                      onSave={() => savePhotoEdits(returnToPhotoCompletion)} onDiscard={() => setPhotoBoundary({ variant: 'discard', then: returnToPhotoCompletion })} onExit={leavePhotoEditMode}
                      onStage={stagePhotoEdit} onMapCenter={() => photoMapCenterRef.current?.()} announcement={photoAnnouncement}
                      clickMove={photoClickMove} onClickMove={(active) => setPhotoClickMoveId(active ? activeWorkspacePhoto?.id || null : null)}
                      stackCount={photoEditStackIds.length} flow={photoFlowBar} />
                  </div>}
                  {workspaceLayer && photoNotice && <div className="photo-workspace-toast-anchor">
                    <PhotoWorkspaceToast key={photoNotice.id} notice={photoNotice} onDismiss={dismissPhotoNotice} />
                  </div>}
                  {hasPhotoLayers && !hasSurveyData && !photoEditing && photoLayers.every((layer) => layer.placedCount === 0) && (
                    <div className="pointer-events-none absolute bottom-16 left-3 right-3 rounded-lg border border-gmi-border bg-gmi-surface/95 p-3 text-center text-gmi-compact text-gmi-text-muted">
                      {workspaceLayer ? 'Bildene er uplassert. Bruk «Verktøy» → «Koble og posisjoner bilder…» for GMI, GML eller EXIF GPS, eller plasser dem med «Juster plassering og retning».' : 'Bildene er uplassert. Åpne FOTO for å kontrollere og bruke posisjoner.'}
                    </div>
                  )}

                  <div className="absolute bottom-4 left-4 z-[1000] flex items-end gap-2">
                    <div data-map-zoom className="rounded border border-gmi-border bg-gmi-surface/90 px-3 py-2 font-mono text-gmi-heading-sm text-gmi-text shadow backdrop-blur">
                      Zoom: {zoomLevel}
                    </div>
                    <div className="flex items-center gap-1">
                      <MapServicesControl onOpenWfs={() => setGeminiDialog({})} onOpenWms={() => setShowWmsModal(true)} />
                      {/* In the row, so it can never cover its neighbours. Hidden while a table, analysis or workspace owns the data. */}
                      {!workspaceLayer && !gmiEditActive && !analysisOpen && !fieldValidationOpen && surveyWorkspaceReady && (
                        <button
                          type="button"
                          onClick={() => openDataInspector(null)}
                          className="gmi-compact-button gmi-focus-ring ml-1 px-2 py-1.5 shadow text-gmi-compact font-medium border border-gmi-border bg-gmi-surface/90 backdrop-blur"
                        >
                          Inspiser data
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              </>
            )}

            {/* Show 3D view when viewer is open and activeViewTab is '3d' */}
            {!workspaceLayer && viewer3DOpen && activeViewTab === '3d' && (
              <div
                className="relative"
                style={{
                  height: primaryViewHeight,
                  transition: 'height 0.2s ease',
                }}
              >
                <Viewer3D />
              </div>
            )}

            {/* Profile analysis modal - overlays both 2D and 3D views */}
            {!mainMapAnalysisSuspended && <InclineAnalysisModal />}
            {/* Høydekontroll stays beside the map it navigates, below its toolbar and above the «Statistikk» button. */}
            {!workspaceLayer && (
              <div className={`pointer-events-none absolute inset-x-0 top-0 z-[1350] flex items-start justify-end px-2 pt-14 ${layerDataTableOpen || dockedInspectorOpen || analysisOpen ? 'pb-2' : 'pb-20'}`}
                style={{ height: primaryViewHeight }}>
                <ZValidationModal />
              </div>
            )}
          </div>
                </MapPanePresentationProvider>
          {workspaceLayer ? <aside className="photo-workspace-inspector" aria-label="Bildeinspektør">
            {!photoImport && <PhotoWorkspaceInspector key={activeWorkspacePhoto?.assetId || 'empty'} photo={activeWorkspacePhoto} layer={workspaceLayer}
              siblings={activeSiblings} editing={photoEditing} delivery={shownDelivery} onDeliveryResult={reportDeliveryChange}
              linkLayer={workspaceLinks} proposal={fotoProposal}
              onSelect={(photoId) => selectWorkspacePhoto(photoId, { pan: true })} onLocate={locatePhoto}
              onEditMetadata={() => requestWorkspaceAction(() => setPhotoDialog('metadata'))} onOpenViewer={() => setPhotoViewerOpen(true)} />}
          </aside> : gmiEditActive ? <aside id={GMI_EDIT_INSPECTOR_ROOT_ID} key={gmiEditLayerId} ref={setGmiEditInspector} className="gmi-edit-inspector" aria-label="Objektinspektør" />
            : <div id="validation-v2-field-inspector-root" className="contents" />}
        </div>
            )}
          />
        </>
      )}

      {/* Data Inspector Modal */}
      <DataDisplayModal />

      {/* Add Layer Modal */}
      {showAddLayerModal && (
        <dialog
          {...addLayerModal}
          aria-labelledby="add-layer-title"
          className={`fixed inset-0 z-[10001] flex items-center justify-center bg-gmi-ink/50 ${MODAL_OVERLAY_RESET}`}
          onClick={closeAddLayer}
        >
          <div
            className="mx-4 max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-gmi-border bg-gmi-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="add-layer-title" className="text-gmi-title font-bold text-gmi-navy">
                Legg til nytt lag
              </h2>
              <button
                type="button"
                onClick={closeAddLayer}
                aria-label="Lukk legg til lag"
                className="gmi-focus-ring rounded-lg p-1 text-gmi-text-subtle transition-colors hover:bg-gmi-surface-soft hover:text-gmi-navy"
              >
                <XIcon size={24} weight="regular" aria-hidden="true" />
              </button>
            </div>
            {parsingStatus === 'error' && parsingError && (
              <div role="alert" data-import-error="dialog" data-validation-tone="error" className="gmi-validation-panel mb-4 rounded-lg border p-3 text-gmi-heading-sm">
                <p className="font-semibold">Feil ved lasting av fil</p>
                <p className="break-words">{parsingError}</p>
                <p>Lagene som er åpne, er beholdt. Velg filen på nytt eller en annen fil.</p>
              </div>
            )}
            <FileUpload
              isAddingLayer={true}
              onComplete={closeAddLayer}
            />
          </div>
        </dialog>
      )}

      {/* WMS Layer Modal */}
      {geminiDialog && <GeminiConnectionModal onClose={() => setGeminiDialog(null)} />}
      <WmsLayerModal
        isOpen={showWmsModal}
        onClose={() => setShowWmsModal(false)}
      />

      <ShareQrModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        repoUrl={PUBLIC_REPO_URL}
      />
    </div>
  );
}
