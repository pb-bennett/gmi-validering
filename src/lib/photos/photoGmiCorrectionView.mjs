import { createGmiPhotoSource } from './gmiPhotoSource.mjs';
import { photoHyperlinkTransferPresentedPhotos } from './photoHyperlinkTransferScope.mjs';
import { activeGmiHyperlinkTransferSet } from '../gmi-edit/session.mjs';

/** Project object labels from verified Rettinger bytes. Reference evidence and imported source identity keep their owners. */
export function bindPhotoGmiCorrectionView(photoSession, registry) {
  const documents = new WeakMap();
  photoSession.setGmiCorrectionView((binding) => {
    const handle = registry.getHandle(binding?.layerId);
    if (!handle || handle.inputId !== binding.inputId) return null;
    const resolved = registry.resolve(handle);
    if (!resolved.ok) return null;
    return {
      revision: resolved.session,
      moveOwner: activeGmiHyperlinkTransferSet(resolved.session)?.photo.layerId,
      objects() {
        const proposed = registry.proposed(handle);
        if (!proposed.ok || proposed.identical) return null;
        if (!documents.has(proposed.document)) {
          documents.set(proposed.document, createGmiPhotoSource(proposed.document.parser).objectsByKey);
        }
        return documents.get(proposed.document);
      },
    };
  }, (layerId) => photoHyperlinkTransferPresentedPhotos({ registry, photoSession, photoLayerId: layerId }));
}
