export const MapToolbarMode = Object.freeze({
  NORMAL: 'normal',
  CONSTRAINED: 'constrained',
  NARROW: 'narrow',
});

export const MAP_TOOLBAR_NARROW_WIDTH = 580;
export const MAP_TOOLBAR_CONSTRAINED_WIDTH = 860;
export const MAP_LEGEND_COMPACT_WIDTH = 1100;
// Testmodus adds a wide group to the right cluster; below this pane width it would reach the centred view switcher
// (1366×768 with the default sidebar), so it moves into «Mer» instead.
export const MAP_TOOLBAR_TEST_MODE_INLINE_WIDTH = 1600;

export function getMapToolbarMode(width) {
  if (width < MAP_TOOLBAR_NARROW_WIDTH) return MapToolbarMode.NARROW;
  if (width < MAP_TOOLBAR_CONSTRAINED_WIDTH) return MapToolbarMode.CONSTRAINED;
  return MapToolbarMode.NORMAL;
}

export function isTestModeInline(width) {
  return width >= MAP_TOOLBAR_TEST_MODE_INLINE_WIDTH;
}

export function isMapLegendCompact(width) {
  return width < MAP_LEGEND_COMPACT_WIDTH;
}

export function isMapPaneConstrained(width) {
  return getMapToolbarMode(width) !== MapToolbarMode.NORMAL;
}

export function createMapPanePresentationState() {
  return {
    mode: null,
    legendCompact: null,
    testModeInline: null,
    legendCollapsed: false,
  };
}

export function didProfileAnalysisOpen(wasOpen, isOpen) {
  return !wasOpen && isOpen;
}

export function reduceMapPanePresentation(state, action) {
  if (action.type === 'workspace-changed') {
    if (Boolean(state.workspaceActive) === action.active) return state;
    return action.active
      ? { ...state, workspaceActive: true, previousLegendCollapsed: state.legendCollapsed, legendCollapsed: true }
      : { ...state, workspaceActive: false, legendCollapsed: state.previousLegendCollapsed };
  }
  if (action.type === 'profile-opened') {
    return state.legendCollapsed ? state : { ...state, legendCollapsed: true };
  }

  if (action.type === 'legend-toggled') {
    return { ...state, legendCollapsed: !state.legendCollapsed };
  }

  if (
    action.type !== 'pane-measured' ||
    (state.mode === action.mode && state.legendCompact === action.legendCompact
      && state.testModeInline === (action.testModeInline ?? state.testModeInline))
  ) return state;

  const enteringLegendCompact = action.legendCompact && state.legendCompact !== true;
  return {
    ...state,
    mode: action.mode,
    legendCompact: action.legendCompact,
    testModeInline: action.testModeInline ?? state.testModeInline,
    legendCollapsed: enteringLegendCompact ? true : state.legendCollapsed,
  };
}

export function getActiveBottomSurface({
  layerDataTableOpen,
  analysisOpen,
  otherBottomSurface = null,
}) {
  if (otherBottomSurface) return otherBottomSurface;
  if (layerDataTableOpen) return 'layer-table';
  if (analysisOpen) return 'profile-analysis';
  return null;
}

export function mapOwnsWorkspaceBottomRight({
  rightSurfaceOpen = false,
  bottomSurface = null,
}) {
  return rightSurfaceOpen === false && bottomSurface === null;
}
