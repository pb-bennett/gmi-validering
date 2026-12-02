// Batch 1 (U1/U2/U6/U7): size tokens, the two size tiers, the native-control guard, token-based recipes, the shared
// history control and the shared Norwegian count helper. Static contract; computed values are checked in the browser
// suites (shellAccessibilityUi, gmiBatchInspectorUi, photoWorkspaceEditUi).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { plural } from '../src/lib/norwegianCount.mjs';
import { photoCount, placementCount } from '../src/lib/photos/photoCompletion.mjs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const globals = read('src/app/globals.css');
const agents = read('AGENTS.md');
const LARGE = '@media (min-width: 1600px) and (min-height: 860px)';

const block = (source, start) => {
  const open = source.indexOf('{', source.indexOf(start));
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error(`unclosed block: ${start}`);
};
const declarations = (css) => Object.fromEntries([...css.matchAll(/(--gmi-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const STANDARD = {
  '--gmi-font-table': '10px', '--gmi-font-caption': '11px', '--gmi-font-compact': '12px', '--gmi-font-body': '13px',
  '--gmi-font-heading-sm': '14px', '--gmi-font-heading': '16px', '--gmi-font-title': '18px',
  '--gmi-control-dense': '24px', '--gmi-control-compact': '28px', '--gmi-control': '32px', '--gmi-control-footer': '40px', '--gmi-map-control': '36px',
  '--gmi-icon-step': '0px', '--gmi-icon-dense': 'calc(14px + var(--gmi-icon-step))', '--gmi-icon': 'calc(16px + var(--gmi-icon-step))',
  '--gmi-icon-close': 'calc(20px + var(--gmi-icon-step))',
  '--gmi-wizard-standard-width': 'min(1120px, 100vw - 32px)', '--gmi-wizard-standard-height': 'min(800px, 100dvh - 32px)',
  '--gmi-wizard-wide-width': 'min(1440px, 100vw - 32px)', '--gmi-wizard-wide-height': 'min(900px, 100dvh - 32px)',
  '--gmi-wizard-complete-width': 'min(560px, 100vw - 32px)', '--gmi-wizard-complete-max-height': 'min(640px, 100dvh - 64px)',
  // Batch 2 (D12): workspace space tokens.
  '--gmi-sidebar-default': '380px', '--gmi-edit-inspector-width': 'clamp(380px, 32vw, 600px)', '--gmi-photo-inspector-width': 'clamp(380px, 30vw, 560px)',
};
const LARGE_VALUES = {
  '--gmi-font-table': '11px', '--gmi-font-caption': '12px', '--gmi-font-compact': '14px', '--gmi-font-body': '15px',
  '--gmi-font-heading-sm': '16px', '--gmi-font-heading': '18px', '--gmi-font-title': '20px',
  '--gmi-control-dense': '28px', '--gmi-control-compact': '32px', '--gmi-control': '36px', '--gmi-control-footer': '44px', '--gmi-map-control': '40px',
  '--gmi-icon-step': '2px',
  '--gmi-wizard-standard-width': 'min(1280px, 100vw - 32px)', '--gmi-wizard-standard-height': 'min(920px, 100dvh - 32px)',
  '--gmi-wizard-wide-width': 'min(1600px, 100vw - 32px)', '--gmi-wizard-wide-height': 'min(1040px, 100dvh - 32px)',
  '--gmi-wizard-complete-width': 'min(640px, 100vw - 32px)',
  '--gmi-sidebar-default': '440px', '--gmi-edit-inspector-width': 'clamp(400px, 30vw, 680px)', '--gmi-photo-inspector-width': 'clamp(400px, 30vw, 680px)',
};

test('Standard tokens carry the approved D3 values and the Large tier changes only tokens', () => {
  const standard = declarations(block(globals, '/* Size tokens'));
  assert.deepEqual(standard, STANDARD);
  assert.equal(globals.split(LARGE).length - 1, 1, 'one Large-tier switch point');
  const large = block(globals, LARGE);
  assert.match(large, /^\s*:root \{[^}]*\}\s*$/, 'the Large block holds only :root token overrides');
  assert.deepEqual(declarations(large), LARGE_VALUES);
  for (const name of Object.keys(LARGE_VALUES)) assert(name in STANDARD, `${name} has a Standard value`);
  assert.doesNotMatch(globals, /html\s*\{[^}]*font-size/, 'the root font size is not changed');
});

test('type-size utilities map to the tokens without shadowing the colour utilities', () => {
  for (const name of ['table', 'caption', 'compact', 'body', 'heading-sm', 'heading', 'title'])
    assert.match(globals, new RegExp(`--text-gmi-${name}: var\\(--gmi-font-${name}\\);`));
  assert.doesNotMatch(globals, /--text-gmi-(text|ink|navy|surface|border|interactive)\b/);
});

test('D10 guard: zero-specificity teal accent and focus in the base layer', () => {
  const base = [...globals.matchAll(/@layer base \{/g)].map((m) => block(globals.slice(m.index), '@layer base'));
  const guard = base.find((css) => css.includes('accent-color'));
  assert(guard, 'guard lives in @layer base, so module rules, .gmi-focus-ring and accent utilities still win');
  assert.match(guard, /:where\(input\[type='checkbox'\], input\[type='radio'\], input\[type='range'\]\) \{\s*accent-color: var\(--gmi-interactive\);/);
  assert.match(guard, /:where\(input\[type='checkbox'\]:focus-visible, input\[type='radio'\]:focus-visible\) \{\s*outline: 2px solid var\(--gmi-interactive\);\s*outline-offset: 2px;/);
  for (const selector of guard.matchAll(/^\s*([^{}\n]+)\{/gm)) assert.match(selector[1].trim(), /^:where\(.*\)$/, 'every guard selector has zero specificity');
  const inspector = read('src/components/gmi-edit/GmiBatchInspector.js');
  for (const label of ['Tillat manuelt utvalg', 'Erstatt tidligere rettinger'])
    assert.match(inspector, new RegExp(`<input type="checkbox" className="accent-gmi-interactive gmi-focus-ring"[\\s\\S]*?/>${label}`));
  assert.match(read('src/components/gmi-edit/gmiEdit.css'), /\.gmi-batch-inspector :is\(input, select\):focus-visible:not\(\.gmi-focus-ring\)/, 'no double focus indicator');
});

test('shared recipes take their size from tokens; Standard equals the former px values', () => {
  const rule = (selector) => {
    const at = globals.indexOf(`${selector} {`);
    assert(at >= 0, selector);
    return globals.slice(at, globals.indexOf('}', at));
  };
  assert.match(rule('.photo-icon-button'), /width: var\(--gmi-control\); height: var\(--gmi-control\)/); // 32px
  assert.match(rule('.photo-icon-button.gmi-workspace-close'), /width: var\(--gmi-control\); height: var\(--gmi-control\)/); // 32px
  assert.match(rule('.photo-icon-button.gmi-map-toolbar-icon-button'), /width: var\(--gmi-map-control\); height: var\(--gmi-map-control\)/); // 36px
  assert.match(rule('.photo-icon-button.gmi-map-services-trigger'), /width: calc\(var\(--gmi-control\) - 2px\)/); // 30px
  assert.match(rule('.photo-icon-button.layer-card-icon-button'), /width: calc\(var\(--gmi-control-dense\) - 2px\)/); // 22px
  assert.match(rule('.photo-icon-tooltip'), /font-size: var\(--gmi-font-compact\); line-height: calc\(var\(--gmi-font-compact\) \+ 4px\)/); // 12/16px
  assert.match(rule('.gmi-history-button'), /height: var\(--gmi-control-compact\);[^}]*font-size: var\(--gmi-font-compact\)/);
  assert.match(globals, /\.gmi-street-view \{[^}]*left: calc\(14px \+ var\(--gmi-map-control\)\)/); // 50px
  const workspace = read('src/components/photos/photoWorkspace.css');
  assert.doesNotMatch(workspace, /^\.photo-icon-button \{/m, 'the icon-button base lives once, in globals.css');
  assert.match(read('src/components/gmi-edit/gmiEdit.css'), /\.gmi-bar-button \{[^}]*height: var\(--gmi-control-dense\);[^}]*font-size: var\(--gmi-font-caption\)/);
  assert.match(read('src/components/photos/PhotoIconButton.js'), /calc\(\$\{size\}px \+ var\(--gmi-icon-step, 0px\)\)/);
});

test('one wizard footer button rule replaces the per-wizard duplicates', () => {
  // Batch 2 (deliberate update, U4): the FOTO completion hub and the hyperlink review footer join the shared rule.
  assert.match(globals, /:is\(\.delivery-wizard, \.photo-positioning-wizard, \.photo-import-wizard, \.photo-completion-dialog\) \.photo-import-footer button, \.photo-link-review > footer button \{[^}]*height: var\(--gmi-control-footer\); min-height: var\(--gmi-control-footer\)/);
  for (const file of ['src/components/delivery/deliveryWizard.css', 'src/components/photos/photoPositioningWizard.css', 'src/components/photos/photoCollectionPanel.css'])
    assert.doesNotMatch(read(file), /\.photo-import-footer >? ?button \{[^}]*height: 40px/, file);
});

test('labelled history controls replace the icon-only pairs in Rettinger and FOTO', () => {
  const button = read('src/components/GmiHistoryButton.js');
  assert.match(button, /undo: ArrowUUpLeftIcon, redo: ArrowUUpRightIcon/);
  assert.match(button, /undo: 'Angre', redo: 'Gjør om'/);
  assert.match(button, /aria-disabled=\{unavailable \|\| undefined\}/);
  assert.match(button, /usePhotoIconTooltip\(ref, tooltip, label\)/);
  const rettinger = read('src/components/gmi-edit/GmiEditWorkspace.js');
  assert.doesNotMatch(rettinger, /ArrowArc(Left|Right)Icon/);
  assert.match(rettinger, /<GmiHistoryButton direction="undo" label="Angre siste retting"/);
  assert.match(rettinger, /<GmiHistoryButton direction="redo" label="Gjør om retting"/);
  assert.doesNotMatch(rettinger, /title=\{editable \?/, 'the disabled download explains itself with the shared tooltip');
  const foto = read('src/components/photos/PhotoEditCommandBar.js');
  assert.match(foto, /<GmiHistoryButton direction="undo"[^>]*keyshortcuts="Control\+Z"/);
  assert.match(foto, /<GmiHistoryButton direction="redo"[^>]*keyshortcuts="Control\+Shift\+Z Control\+Y"/);
});

const sources = (dir) => readdirSync(dir).flatMap((name) => {
  const file = path.join(dir, name);
  return statSync(file).isDirectory() ? sources(file) : /\.(m?js)$/.test(name) ? [file] : [];
});

test('Norwegian counts: one shared helper, singular for 1, no «(r)»/«(er)» suffixes', () => {
  assert.equal(plural(1, 'bilde', 'bilder'), '1 bilde');
  assert.equal(plural(0, 'bilde', 'bilder'), '0 bilder');
  assert.equal(plural(2, 'referanse', 'referanser'), '2 referanser');
  assert.equal(`1 av ${photoCount(1)}`, '1 av 1 bilde');
  assert.equal(placementCount(1), '1 plassering');
  const root = new URL('../src/', import.meta.url);
  for (const file of sources(root.pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
    const text = readFileSync(file, 'utf8');
    if (path.basename(file) !== 'norwegianCount.mjs') assert.doesNotMatch(text, /const plural = \(count, one, many\)/, `${file}: use src/lib/norwegianCount.mjs`);
    assert.doesNotMatch(text, /[a-zæøå]\((r|er)\)[\s.'`<]/, `${file}: write the singular and plural out`);
  }
  assert.doesNotMatch(read('src/lib/photos/photoCaptureTimeInput.mjs'), /Legacy og AsBuilt/);
  assert.doesNotMatch(read('src/components/photos/PhotoCaptureMetadataDialog.js'), /Legacy og AsBuilt/);
});

test('AGENTS.md records the approved tier switch point and the size tokens', () => {
  assert(agents.includes('`(min-width: 1600px) and (min-height: 860px)`'));
  for (const token of ['--gmi-font-caption', '--gmi-control-footer', '--gmi-icon-step', '--gmi-wizard-standard-*', 'GmiHistoryButton', 'src/lib/norwegianCount.mjs', 'Behold uendret'])
    assert(agents.includes(token), token);
  assert.doesNotMatch(agents, /There is no global rule yet/);
});

// Batch 2 (U3a–U3d, U4, U5): module migration, wizard frames, completion frames and workspace space.
test('wizard frames: two fixed-height sizes, no per-step override, compact completion state', () => {
  assert.match(globals, /\.photo-collection-dialog \{\s*width: var\(--gmi-wizard-wide-width\);\s*max-width: none;\s*height: var\(--gmi-wizard-wide-height\);\s*max-height: none;/);
  assert.match(globals, /\.photo-collection-dialog\.photo-positioning-wizard, \.photo-collection-dialog\.photo-export-wizard \{ width: var\(--gmi-wizard-standard-width\); height: var\(--gmi-wizard-standard-height\); \}/);
  assert.match(read('src/components/photos/photoHyperlinkReview.css'), /\.photo-link-review \{[^}]*width: var\(--gmi-wizard-wide-width\); height: var\(--gmi-wizard-wide-height\);/);
  assert.doesNotMatch(read('src/components/delivery/deliveryWizard.css'), /data-delivery-step=package\][^{]*\{[^}]*height/, 'Pakke no longer changes the frame');
  assert.doesNotMatch(read('src/components/photos/photoExportWizard.css'), /photo-export-wizard \{[^}]*(max-width|height):/);
  assert.match(globals, /\.photo-collection-dialog\.photo-collection-dialog\[data-saved\], \.photo-link-review\.photo-link-review\[data-receipt\] \{ width: var\(--gmi-wizard-complete-width\); height: fit-content; max-height: var\(--gmi-wizard-complete-max-height\); \}/);
  const review = read('src/components/photos/PhotoHyperlinkReviewDialog.js');
  assert.match(review, /data-receipt=\{receipt \? '' : undefined\}/);
  assert.match(review, /className=\{primary\} onClick=\{onClose\} data-link-receipt-close>Lukk<\/button>/, 'one primary «Lukk» on the receipt');
});

test('workspace space follows the tier: sidebar default and inspector widths are tokens', () => {
  const page = read('src/app/page.js');
  assert.match(page, /getPropertyValue\('--gmi-sidebar-default'\)/);
  assert.match(page, /if \(sidebarResizedRef\.current\) return;/, 'a user-dragged width is kept');
  assert.match(read('src/components/gmi-edit/gmiEdit.css'), /\.gmi-edit-inspector \{ width: var\(--gmi-edit-inspector-width\);/);
  assert.match(read('src/components/photos/photoWorkspace.css'), /\.photo-workspace-inspector \{ width: var\(--gmi-photo-inspector-width\);/);
});

test('migrated modules use size tokens: no px font sizes or arbitrary text sizes outside the listed exemptions', () => {
  const root = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  // Exempt: the logo (BrandWordmark), the AppInfo hero display numeral, chart and 3D marks (inline SVG/recharts
  // font sizes), and map marker badges drawn with the font shorthand.
  const JS_EXEMPT = new Set(['BrandWordmark.js']);
  for (const file of sources(root)) {
    if (JS_EXEMPT.has(path.basename(file))) continue;
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /(?<![\w:-])text-\[\d+(\.\d+)?px\]/, `${file}: use text-gmi-*`);
    assert.doesNotMatch(text, /(?<![\w:\-[])text-(xs|sm|base|lg|xl)(?![\w\-/])/, `${file}: use text-gmi-*`);
  }
  const cssFiles = (dir) => readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? cssFiles(file) : name.endsWith('.css') ? [file] : [];
  });
  const CSS_EXEMPT = /\.photo-import-outcome|\.photo-import-figures dd/;
  for (const file of cssFiles(root)) {
    const text = readFileSync(file, 'utf8');
    for (const rule of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      if (CSS_EXEMPT.test(rule[1])) continue;
      assert.doesNotMatch(rule[2], /font-size:\s*[\d.]+(px|rem)/, `${file}: ${rule[1].trim()}`);
    }
  }
  assert.doesNotMatch(read('src/components/photos/photoPositioningWizard.css'), /content: '[▸▾]'/, 'carets are Phosphor icons');
  assert.doesNotMatch(read('src/components/LayerManager.js'), /title="Juster opasitet/, 'no native title on the WMS opacity range');
});

test('Testmodus moves into «Mer» when the pane is too narrow for it beside the view switcher', async () => {
  const { isTestModeInline, MAP_TOOLBAR_TEST_MODE_INLINE_WIDTH } = await import('../src/lib/workspace/mapPanePresentation.mjs');
  assert.equal(MAP_TOOLBAR_TEST_MODE_INLINE_WIDTH, 1600);
  assert.equal(isTestModeInline(1366 - 380), false, '1366×768 with the default sidebar');
  assert.equal(isTestModeInline(2560 - 440), true, '2560×1440 with the Large sidebar');
});
