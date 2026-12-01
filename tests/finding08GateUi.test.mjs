import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gpsPng } from './helpers/photoGpsFixtures.mjs';
import { gmiFile } from './helpers/gmiPhotoFixtures.mjs';
import { exportFixture } from './helpers/photoExportFixtures.mjs';
import { serializePhotoExport } from '../src/lib/photos/export/photoExportXml.mjs';
import { createLayerWithoutPlacement, waitForThumbnails } from './helpers/photoImportWizard.mjs';
import { sourceWizard, clickSourceControl as click, setPhotoFiles, stagePhotoSource, includePhotoSource } from './helpers/photoSourceWorkflow.mjs';

test('finding 08 browser gate', { skip: !chromePath || !process.env.PHOTO_UI_URL, timeout: 180000 }, async () => {
 const dir = await mkdtemp(path.join(tmpdir(), 'finding08-'));
 const photos = ['linked.png','unlinked.png'].map(n=>path.join(dir,n));
 const gmi=path.join(dir,'mixed.gmi'), gml=path.join(dir,'positions.gml');
 await Promise.all(photos.map(p=>writeFile(p,gpsPng())));
 await writeFile(gmi,Buffer.from(await gmiFile([{hyperlink:'h:1(link:"linked.png") '}]).arrayBuffer()));
 const fixture=await exportFixture({names:['unlinked.png']});
 await writeFile(gml,serializePhotoExport(await fixture.plan()));
 try {
  for(const order of ['gmi-first','gml-first']) {
   const browser=await openTestChrome();
   try {
    await browser.send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.clear();'});
    await browser.send('Page.navigate',{url:process.env.PHOTO_UI_URL+'?testmodus=1'});
    await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
    await browser.evaluate('document.querySelector(`button[aria-label="Lukk Om appen"]`).click()');
    await click(browser,'Bilder','document');
    await setPhotoFiles(browser,'input[aria-label="Velg bildefiler"]',photos);
    await waitForThumbnails(browser); await createLayerWithoutPlacement(browser);
    const sources=order==='gmi-first'?[[gmi,'gmi'],[gml,'gml']]:[[gml,'gml'],[gmi,'gmi']];
    for(const [file,kind] of sources) { await stagePhotoSource(browser,file,kind); await includePhotoSource(browser,kind); }
    while(await browser.evaluate(`${sourceWizard}.dataset.step !== '3'`)) await click(browser,'Neste');
    const selection=await browser.evaluate(`(() => {const s=Array.from(${sourceWizard}.querySelectorAll('select')).find(e=>e.getAttribute('aria-label')==='Velg posisjon for unlinked.png'); return s?.selectedOptions[0]?.textContent;})()`);
    console.log(`${order}: ${selection}`);
    assert.match(selection, /^GML:/);
    if (order === 'gmi-first') {
      await click(browser, 'Behold alle gjeldende');
      while (await browser.evaluate(`${sourceWizard}.dataset.step !== '1'`)) await click(browser, 'Tilbake');
      await click(browser, 'Angre', `Array.from(${sourceWizard}.querySelectorAll('section[data-source-id]')).find(card => card.textContent.includes('mixed.gmi'))`);
      while (await browser.evaluate(`${sourceWizard}.dataset.step !== '3'`)) await click(browser, 'Neste');
      assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('[aria-label="Velg posisjon for unlinked.png"]').value`), '',
        'undoing an unrelated draft source preserves an explicit keep');
    }
   } finally {await browser.close();}
  }
 } finally {await rm(dir,{recursive:true,force:true});}
});
