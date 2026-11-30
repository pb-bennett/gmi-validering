'use client';

import { useEffect, useState } from 'react';
import { watchEffectiveGmiProposal } from '@/lib/delivery/effectiveGmiProposal.mjs';
import { gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import { committedDeliveryPhotoLayer, DEFAULT_PHOTO_EXPORT_CONFIG, photoExportConfigFor } from '@/lib/photos/photoExportConfig.mjs';
import { photoSession } from '@/lib/photos/photoSession.mjs';

export default function useEffectiveGmiProposal(handle, session, configs) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!handle || !session) return undefined;
    return watchEffectiveGmiProposal({
      registry: gmiEditSessions, handle, session, photoSession,
      preferredLayerId: committedDeliveryPhotoLayer(configs, handle.layerId),
      configFor: (photoLayerId) => configs ? photoExportConfigFor(configs, photoLayerId) : DEFAULT_PHOTO_EXPORT_CONFIG,
      onChange: (proposal) => setState({ session, configs, proposal }),
    });
  }, [handle, session, configs]);
  const proposal = handle && state?.session === session && state?.configs === configs ? state?.proposal : null;
  return proposal?.status === 'verified' && !proposal.isLive() ? null : proposal;
}
