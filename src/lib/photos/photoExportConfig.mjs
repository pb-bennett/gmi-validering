// Export choices for each photo layer, held by the page for the session and never persisted.
export const DEFAULT_PHOTO_EXPORT_CONFIG = Object.freeze({ profile: 'gemini-legacy2019', crs: 'EPSG:25832', context: Object.freeze({}), label: '', labelEdited: false,
  filenameTimestamp: true, filenameRevision: true });

export const photoExportConfigFor = (configs, layerId) => configs.get(layerId) || DEFAULT_PHOTO_EXPORT_CONFIG;

export function updatePhotoExportConfig(configs, layerId, patch) {
  const next = new Map(configs);
  if (patch.deliverySurveyId) {
    for (const [id, config] of next) {
      if (id !== layerId && config.deliverySurveyId === patch.deliverySurveyId) {
        next.set(id, Object.freeze({ ...config, deliverySurveyId: null }));
      }
    }
  }
  return next.set(layerId, Object.freeze({ ...photoExportConfigFor(configs, layerId), ...patch }));
}

export const committedDeliveryPhotoLayer = (configs, surveyId) =>
  configs && [...configs].find(([, config]) => config.deliverySurveyId === surveyId)?.[0];

// Runs on every session publish, so an unchanged set keeps its identity and renders nothing.
export function reconcilePhotoExportConfig(configs, liveLayerIds) {
  const live = new Set(liveLayerIds);
  return [...configs.keys()].every((id) => live.has(id)) ? configs : new Map([...configs].filter(([id]) => live.has(id)));
}
