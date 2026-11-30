'use client';

import DeliveryWizard from '@/components/delivery/DeliveryWizard';

// Preserve FOTO's config owner and completion journey. M9 supplies every export.
export default function PhotoExportWizard({ layer, configs, draft, onConfigCommit, openerRef, resumed = false, onOpenCompletion, onClose }) {
  return <DeliveryWizard initialPhotoLayerId={layer.id}
    initialSurveyLayerId={configs.get(layer.id)?.deliverySurveyId || ''} configs={configs} draft={draft} onConfigCommit={onConfigCommit}
    openerRef={openerRef} resumed={resumed} onOpenCompletion={onOpenCompletion} onClose={onClose} />;
}
