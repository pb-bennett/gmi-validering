import assert from 'node:assert/strict';

/** Inspect the actual cells: sticky surfaces must be opaque, including during real pointer hover. */
export async function assertTableRowFill(browser, rowExpression, { selected, active, hover = true }) {
  const inspect = () => browser.evaluate(`(() => {
    const row = ${rowExpression}, style = getComputedStyle(row);
    const color = token => { const e = document.createElement('span'); e.style.color = style.getPropertyValue(token); document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
    return { selected: row.getAttribute('aria-selected'), active: row.getAttribute('aria-current'),
      checked: row.querySelector('input[type=checkbox]')?.checked, height: row.getBoundingClientRect().height,
      accent: row.querySelector('input') && getComputedStyle(row.querySelector('input')).accentColor,
      teal: color('--gmi-interactive'), activeFill: color('--gmi-table-active-fill'), selectedFill: color('--gmi-cyan-soft'),
      baseFill: color('--gmi-surface'),
      statusFills: Object.fromEntries(['error', 'warning', 'success'].map(tone => [tone, color('--gmi-validation-' + tone + '-bg')])),
      cells: [...row.children].map(e => ({ bg: getComputedStyle(e).backgroundColor,
        sticky: getComputedStyle(e).position === 'sticky', width: e.getBoundingClientRect().width,
        tone: e.dataset.validationTone || null, statusStyle: e.style.backgroundColor || null })),
      bar: [...row.children].some(e => getComputedStyle(e).boxShadow.includes('inset')) };
  })()`);
  const check = async () => {
    const state = await inspect();
    assert.equal(state.selected, String(selected));
    assert.equal(state.active, active ? 'true' : null);
    assert.equal(state.checked, selected);
    assert.equal(state.height, 28);
    assert.equal(state.cells[0].width, 32);
    assert.equal(state.accent, state.teal);
    assert(state.cells.some(c => c.sticky));
    assert(state.cells.some(c => !c.sticky));
    for (const cell of state.cells) {
      if (cell.statusStyle || cell.tone) {
        assert(Object.hasOwn(state.statusFills, cell.tone), 'contextual cell has an approved severity');
        assert.equal(cell.bg, state.statusFills[cell.tone], 'contextual cell keeps its opaque severity fill');
      } else {
        assert.equal(cell.bg, active ? state.activeFill : selected ? state.selectedFill : state.baseFill);
      }
    }
    if (active) {
      assert.notEqual(state.activeFill, state.selectedFill, 'active fill distinguishes unchecked and selection-only rows');
      assert(state.bar, 'active object keeps its inset marker');
    }
  };
  await check();
  if (!hover) return;
  const points = await browser.evaluate(`(() => { const r = ${rowExpression}, g = r.closest('[role=grid]').getBoundingClientRect(); return [...r.children].map(e => { const b = e.getBoundingClientRect(); return { x: b.x + b.width/2, y: b.y + b.height/2 }; }).filter(p => p.x > g.left && p.x < g.right); })()`);
  for (const point of points) {
    await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
    await check();
  }
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
}
