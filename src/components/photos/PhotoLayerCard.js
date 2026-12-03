'use client';

import { useId, useState } from 'react';
import { ImageIcon, PencilSimpleIcon, TrashIcon, XIcon } from '@phosphor-icons/react';
import PhotoIconButton from './PhotoIconButton';
import { photoSession } from '@/lib/photos/photoSession.mjs';
import LayerTypeBadge from '../LayerTypeBadge';
import GmiConfirmDialog from '../gmi-edit/GmiConfirmDialog';
import useModalDialog from '../useModalDialog';
import useStore from '@/lib/store';
import { plural } from '@/lib/norwegianCount.mjs';

function RenamePhotoLayerDialog({ layer, onClose }) {
  const [name, setName] = useState(layer.name);
  const id = useId();
  const modal = useModalDialog(true, onClose, { initialFocus: 'input' });
  return (
    <dialog {...modal} aria-labelledby={id}
      className="gmi-elevated-surface m-auto max-h-[calc(100dvh-3rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-2xl bg-gmi-surface p-4 text-gmi-heading-sm text-gmi-text backdrop:bg-gmi-ink/40">
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (photoSession.renameLayer(layer.id, name)) onClose();
      }}>
        <div className="flex items-center justify-between gap-2">
          <h2 id={id} className="font-semibold text-gmi-navy">Endre navn på fotolag</h2>
          <PhotoIconButton icon={XIcon} size={20} label="Lukk navneendring" className="gmi-workspace-close" onClick={onClose} />
        </div>
        <label className="grid gap-1">
          Lagnavn
          <input className="gmi-compact-field gmi-focus-ring w-full px-2 py-1.5" value={name} required
            onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="gmi-compact-button gmi-focus-ring border border-gmi-border-strong px-3 py-1.5" onClick={onClose}>Avbryt</button>
          <button type="submit" className="gmi-primary-control gmi-focus-ring px-3 py-1.5" disabled={!name.trim()}>Lagre</button>
        </div>
      </form>
    </dialog>
  );
}

export default function PhotoLayerCard({ layer, associated, onOpen }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [renaming, setRenaming] = useState(false);
  // Batch 1B.2B: a layer holding an active Rettinger hyperlink transfer cannot be removed (the session refuses it too).
  // Re-read on every Rettinger publication.
  useStore((state) => state.gmiEditStatus);
  const transferLock = photoSession.getHyperlinkTransferLock(layer.id, []);
  return (
    <section className="border-b-2 border-gmi-border py-1" aria-label={`Fotokartlag ${layer.name}`}>
      <div className={`layer-card-header${associated ? ' ml-3 border-l border-gmi-border-strong' : ''}`}>
        <input type="checkbox" checked={layer.visible} onChange={(event) => photoSession.setLayerVisibility(layer.id, event.target.checked)}
          aria-label={`Vis lag ${layer.name}`} title="Vis eller skjul bilder med gjeldende posisjon på kartet"
          className="layer-card-toggle h-3.5 w-3.5 shrink-0 accent-gmi-interactive" />
        <span className="layer-card-swatch w-2 shrink-0" aria-hidden="true" />
        <div className="layer-card-title flex items-center gap-1.5"><LayerTypeBadge layer={layer} /><span className="truncate text-gmi-compact font-medium" title={layer.name}>{layer.name}</span></div>
        <p className="layer-card-meta text-gmi-caption text-gmi-text-subtle">{plural(layer.assetCount ?? layer.photoCount, 'bilde', 'bilder')}{layer.assetCount < layer.photoCount ? ` · ${plural(layer.photoCount, 'plassering', 'plasseringer')}` : ''} · {layer.placedCount} plassert · {layer.unplacedCount} uplassert</p>
        {/* Compact icon action like the other layer-card actions; the card's own label names the layer. */}
        <div className="layer-card-actions">
        <PhotoIconButton icon={ImageIcon} size={14} label="Åpne FOTO" data-photo-layer-open={layer.id}
          className="layer-card-icon-button" onClick={(event) => onOpen(layer.id, event.currentTarget)} />
        <PhotoIconButton icon={PencilSimpleIcon} size={14} label={`Endre navn på fotolag ${layer.name}`}
          tooltip="Endre navn" aria-haspopup="dialog" className="layer-card-icon-button" onClick={(event) => {
            event.currentTarget.focus();
            setRenaming(true);
          }} />
        <PhotoIconButton icon={TrashIcon} size={14} label={`Fjern fotokartlag ${layer.name}`} tooltip={transferLock ? transferLock.layerText : 'Fjern fotokartlag'}
          unavailable={Boolean(transferLock)} aria-haspopup={transferLock ? undefined : 'dialog'} className="layer-card-icon-button layer-card-icon-button-destructive"
          onClick={() => { if ((layer.assetCount ?? layer.photoCount) > 0) setConfirmRemove(true); else photoSession.deleteLayer(layer.id); }} />
        </div>
      </div>
      {renaming && <RenamePhotoLayerDialog layer={layer} onClose={() => setRenaming(false)} />}
      {/* DD2: a FOTO layer with photographs is removed only after the application's confirmation dialog. */}
      {confirmRemove && <GmiConfirmDialog title="Fjerne fotolaget?" confirmLabel="Fjern" testId="photo-layer-remove"
        onCancel={() => setConfirmRemove(false)} onConfirm={() => { setConfirmRemove(false); photoSession.deleteLayer(layer.id); }}>
        <p>Fjerne «{layer.name}» og {layer.assetCount ?? layer.photoCount} {(layer.assetCount ?? layer.photoCount) === 1 ? 'bilde' : 'bilder'}{layer.assetCount < layer.photoCount ? ` med ${layer.photoCount} plasseringer` : ''} fra økten? Posisjoner, opptakstider og andre opplysninger i laget forsvinner. Originalfilene på disken beholdes.</p>
      </GmiConfirmDialog>}
    </section>
  );
}
