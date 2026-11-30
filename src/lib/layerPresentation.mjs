const SURVEY_TYPES = new Set(['GMI', 'SOSI', 'KOF']);

export function getLayerType(layer) {
  if (layer?.type === 'FOTO') return 'FOTO';
  for (const format of [layer?.file?.format, layer?.data?.format]) {
    const type = typeof format === 'string' ? format.toUpperCase() : null;
    if (SURVEY_TYPES.has(type)) return type;
  }
  return null; // Never guess a survey format from a filename.
}

// Presentation seam only. Photo layers never enter survey selectors or feature pipelines.
// Photo imports are newest-first; the existing authoritative survey order is unchanged.
export function getWorkspaceLayerEntries(surveyLayers, surveyOrder, photoLayers) {
  const gmiIds = new Set(surveyOrder.filter((id) => getLayerType(surveyLayers[id]) === 'GMI'));
  const photosBySource = new Map();
  const independent = [];
  for (const layer of photoLayers) {
    const entry = { id: layer.id, kind: 'photo', layer };
    const sourceId = layer.sourceGmiLayerId;
    if (!gmiIds.has(sourceId)) {
      independent.push(entry);
      continue;
    }
    if (!photosBySource.has(sourceId)) photosBySource.set(sourceId, []);
    photosBySource.get(sourceId).push({ ...entry, associated: true });
  }
  return [
    ...independent,
    ...surveyOrder.filter((id) => surveyLayers[id]).flatMap((id) => [
      { id, kind: 'survey', layer: surveyLayers[id] },
      ...(photosBySource.get(id) || []),
    ]),
  ];
}
