/**
 * One release, said the same way everywhere: the product id, the version and the cache tag; the names and addresses of
 * this demo and none of the demo it was built from; the machine brief's figures equal to the data's own.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {readJSON, readText} from './helpers.js';
import {DATASET, KINDS, CONTEXT} from '../js/dataset.js';

const pkg = readJSON('package.json'), intent = readJSON('design-intent.json'), brief = readJSON('handoff/product-brief.json');
const html = readText('index.html'), markets = readJSON('data/markets.json');
const sha = rel => createHash('sha256').update(fs.readFileSync(new URL(`../${rel}`, import.meta.url))).digest('hex');

test('one product id, one version and one cache tag', () => {
  assert.equal(pkg.name, 'citymeter-market-food-court');
  assert.equal(brief.productId, pkg.name);
  assert.match(readText('scripts/build-handoff.mjs'), /productId: 'citymeter-market-food-court'/);
  assert.match(pkg.version, /^0\.1\.\d+$/);
  assert.equal(brief.releases.at(-1).version, pkg.version, 'the newest release of the brief is the version of the package');
  for (const r of brief.releases.slice(1)) assert.ok(readText('AGENTS.md').includes(`Release ${r.version} (${r.date}): ${r.note}.`), `AGENTS.md names release ${r.version}`);
  assert.equal(intent.productVersion, pkg.version); assert.equal(brief.productVersion, pkg.version);
  const tags = [...new Set([...html.matchAll(/\?v=([0-9]{8}-r[0-9]+)/g)].map(x => x[1]))];
  assert.equal(tags.length, 1);
  assert.equal(brief.releaseTag, tags[0]); assert.equal(brief.delivery.cacheTag, `?v=${tags[0]}`);
  assert.equal(tags[0].slice(0, 8), brief.updatedOn.replaceAll('-', ''), 'the tag carries the day of the release');
  assert.equal(intent.updatedOn, brief.updatedOn);
  assert.equal(brief.data.builtOn, markets.meta.builtOn);
});

test('the names and addresses are this demo’s own, in every spot a machine or a reader meets', () => {
  const live = 'https://montri-th.github.io/marketfoodcourt/', repo = 'https://github.com/montri-th/marketfoodcourt';
  assert.equal(brief.repository, repo); assert.equal(brief.liveUrl, live); assert.equal(DATASET.repository, repo);
  assert.match(html, /<title>Market and Food Court · CityMETER<\/title>/);
  assert.match(html, /<meta property="og:title" content="Market and Food Court · CityMETER">/);
  assert.match(html, new RegExp(`<meta property="og:url" content="${live}">`));
  assert.match(html, /<span class="product-name">Market and Food Court<\/span>/);
  assert.match(html, /<h1 id="dataset-title" tabindex="-1">Market and Food Court<\/h1>/);
  assert.match(html, /id="help-public-site">เว็บ Market and Food Court<\/a>/);
  assert.match(html, new RegExp(`data-public="${live}" data-name="Market and Food Court" data-theme-key="citymeter-marketfoodcourt-theme"`));
  assert.match(readText('js/app.js'), /const THEME_KEY = 'citymeter-marketfoodcourt-theme';/);
  assert.match(readText('scripts/verify-live.mjs'), new RegExp(`opt\\('--base', '${live}'\\)`));
  const manifest = readJSON('site.webmanifest');
  assert.equal(manifest.name, 'Market and Food Court · CityMETER'); assert.equal(manifest.short_name, 'Market and Food Court');
  assert.equal(DATASET.nameEn, 'Market and Food Court'); assert.equal(DATASET.nameTh, 'ตลาดและศูนย์อาหาร');
  assert.equal(DATASET.key, 'marketFoodCourt'); assert.equal(DATASET.registryId, 'research.TH.market_food_court'); assert.equal(DATASET.group, 'Location');
  assert.equal(markets.meta.registryId, DATASET.registryId);
  // Nothing of the demo this one was built from is left where a machine reads an identity.
  const other = [...new Set([...html.matchAll(/montri-th\.github\.io\/([A-Za-z0-9_-]+)|github\.com\/montri-th\/([A-Za-z0-9_-]+)/g)].map(x => x[1] || x[2]))];
  assert.deepEqual(other, ['marketfoodcourt']);
  for (const file of ['package.json', 'site.webmanifest', 'index.html', 'scripts/build-handoff.mjs', 'scripts/verify-live.mjs', 'js/app.js', 'js/model.js', 'js/panel.js'])
    assert.doesNotMatch(readText(file), /citymeter-grocery|montri-th\.github\.io\/grocery|data\/grocery\.json/, file);
  assert.equal(brief.builtFrom.commit, 'e83e5eb91681b3d3cb9d2267a8dbc3ac19f733d5', 'the kind’s origin is named once, as an origin');
});

test('the page says Thai and English, stays out of search engines, and names the registry’s group', () => {
  assert.match(html, /<meta name="citymeter:languages" content="th en">/);
  assert.deepEqual(brief.languages, ['th', 'en']);
  assert.equal((html.match(/<meta name="robots" content="noindex, nofollow">/g) || []).length, 1);
  assert.match(html, /<p class="eyebrow">CITYMETER · LOCATION<\/p>/);
  assert.equal(brief.registry.datasetGroup, 'Location');
  assert.equal(brief.published, undefined); assert.equal(brief.publication.record, 'handoff/VERIFICATION.md', 'what is live is said in one place, the verification record');
});

test('the machine brief carries the data’s own figures and receipts', () => {
  const c = markets.meta.counts, show = brief.showEveryListing;
  assert.deepEqual(show.headline, {listings: c.rows, passCountRule: c.counted, waiting: c.waiting, waitingByReason: c.waitingByReason});
  assert.equal(show.areaTotals.inTotals, c.inTotals); assert.equal(show.areaTotals.leftOut, c.outOfTotals);
  assert.equal(show.withoutProvince.count, c.withoutProvince);
  assert.deepEqual(show.points.byKind, c.points.byKind);
  assert.equal(show.points.recordedButNotSelected, c.points.unselected);
  assert.deepEqual(brief.data.counts, c);
  assert.deepEqual(brief.data.catalog, markets.meta.catalog);
  for (const [path, hash] of Object.entries(brief.data.files)) assert.equal(hash, sha(path), path);
  const report = readJSON('data/build-report.json');
  for (const [name, input] of Object.entries(brief.data.inputs)) { assert.equal(input.commit, report.inputs[name].commit); assert.deepEqual(input.files, report.inputs[name].files); }
  assert.equal(brief.data.receiptMatches, true);
  assert.deepEqual(brief.firstAha.defaultSnapshot, {provinces: ['BKK', 'CMI', 'CBI'], names: ['กรุงเทพมหานคร', 'เชียงใหม่', 'ชลบุรี'], listings: 865, total: 4346, sharePct: 20, populationSharePct: 13});
  assert.equal(brief.shell.version, readJSON('js/shell/manifest.json').version);
  assert.equal(brief.areaContext.measure, CONTEXT.measure); assert.equal(brief.areaContext.path, CONTEXT.path);
  assert.match(brief.request, /At the owner's request/);
});

test('the documents a reader and an agent start from are there, and say the two numbers and the request', () => {
  for (const file of ['AGENTS.md', 'DATA_METHOD.md', 'PRODUCT_STATEMENT.md', 'README.md', 'llms.txt', 'handoff/README.md', 'handoff/VERIFICATION.md', 'handoff/product-brief.json', 'design-intent.json'])
    assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), file);
  for (const file of ['DATA_METHOD.md', 'README.md', 'PRODUCT_STATEMENT.md']) {
    const doc = readText(file);
    assert.match(doc, /4,361/, `${file}: the listings`); assert.match(doc, /4,084/, `${file}: those that pass the count rule`);
    assert.match(doc, /ตามที่เจ้าของขอ/, `${file}: showing every listing is at the owner's request`);
    assert.match(doc, /ผ่านกฎนับ/);
  }
  assert.match(readText('DATA_METHOD.md'), /`countable`[^\n]*`status = supply`[^\n]*`located`/, 'the count rule is stated');
  assert.match(readText('llms.txt'), /4,361 listings, of which 4,084 pass the register's count rule and 277 wait for a check/);
  assert.equal(KINDS.length, 5);
  assert.equal(intent.honestLabels.unit.startsWith('รายการในทะเบียนวิจัย / listing in the research register'), true);
});
