'use client';

import { useEffect, useState } from 'react';
import { effectiveGmiProposalOptions, watchEffectiveGmiProposal } from '@/lib/delivery/effectiveGmiProposal.mjs';
import { gmiEditSessions } from '@/lib/gmiEditSessions.mjs';
import { photoSession } from '@/lib/photos/photoSession.mjs';

export default function useEffectiveGmiProposal(handle, session, configs) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!handle || !session) return undefined;
    return watchEffectiveGmiProposal({
      registry: gmiEditSessions, handle, session, photoSession,
      ...effectiveGmiProposalOptions(configs, handle.layerId),
      onChange: (proposal) => setState({ handle, session, proposal }),
    });
  }, [handle, session, configs]);
  const matches = state && state.handle === handle && state.session === session;
  // The page-level hooks stay mounted even when their survey is no longer selected.
  if (state && !matches) setState(null);
  const proposal = matches ? state.proposal : null;
  return proposal?.status === 'verified' && !proposal.isLive() ? null : proposal;
}
