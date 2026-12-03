import assert from 'node:assert/strict';

export async function assertPhotoDialogLayout(browser, label) {
  const geometry = await browser.evaluate(`(() => {
    const dialog = document.querySelector('.photo-collection-dialog[open]');
    const body = dialog.querySelector('.photo-collection-body');
    const style = getComputedStyle(dialog);
    return {
      label: ${JSON.stringify(label)}, viewport: { width: innerWidth, height: innerHeight },
      dialog: dialog.getBoundingClientRect().toJSON(),
      computed: { width: style.width, maxWidth: style.maxWidth, height: style.height, margin: style.margin },
      body: body.getBoundingClientRect().toJSON(), display: getComputedStyle(body).display,
      columns: getComputedStyle(body).gridTemplateColumns,
      gallery: dialog.querySelector('.photo-collection-gallery').getBoundingClientRect().toJSON(),
      inspector: dialog.querySelector('.photo-collection-inspector')?.getBoundingClientRect().toJSON()
    };
  })()`);
  const { viewport, dialog, body, gallery, inspector } = geometry;
  const narrow = viewport.width <= 700;
  // The accepted wide wizard frame (Batch 2, D5): --gmi-wizard-wide-* with --gmi-wizard-margin-x/-y, Standard and
  // Large tier (designTokensContract owns the token values). Below 701 px the frame keeps its 0.5rem viewport inset.
  const large = viewport.width >= 1600 && viewport.height >= 860;
  const marginX = large ? Math.max(24, viewport.width * 0.04) : 16;
  const marginY = large ? Math.max(16, viewport.height * 0.04) : 16;
  const expectedWidth = narrow ? viewport.width - 16 : Math.min(large ? 1600 : 1440, viewport.width - 2 * marginX);
  const expectedHeight = narrow ? viewport.height - 16 : Math.min(large ? 1040 : 900, viewport.height - 2 * marginY);
  const context = `${label}: ${JSON.stringify(geometry)}`;
  // Bounds-only assertions miss a shrink-to-fit dialog at (0,0).
  assert(Math.abs(dialog.width - expectedWidth) <= 2, context);
  assert(Math.abs(dialog.height - expectedHeight) <= 2, context);
  assert(Math.abs(dialog.left - (viewport.width - dialog.width) / 2) <= 2, context);
  assert(Math.abs(dialog.top - (viewport.height - dialog.height) / 2) <= 2, context);
  assert(dialog.right <= viewport.width && dialog.bottom <= viewport.height, context);
  assert.equal(geometry.display, 'grid', context);
  if (!inspector) { assert(gallery.width > 0 && gallery.height > 0, context); return geometry; }
  assert(gallery.width > 0 && gallery.height > 0 && inspector.width > 0 && inspector.height > 0, context);
  if (narrow) {
    assert(Math.abs(gallery.left - inspector.left) <= 2 && Math.abs(gallery.width - inspector.width) <= 2, context);
    assert(Math.abs(gallery.bottom - inspector.top) <= 2, context);
  } else {
    assert(Math.abs(gallery.top - inspector.top) <= 2, context);
    assert(Math.abs(gallery.right - inspector.left) <= 2, context);
    assert(Math.abs(gallery.width / body.width - 0.42) < 0.01, context);
    assert(Math.abs(inspector.width / body.width - 0.58) < 0.01, context);
  }
  return geometry;
}
