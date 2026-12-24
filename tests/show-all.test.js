/**
 * The page shows the data as completely as the research register holds it (at the owner's request). What that means
 * here, each as a test:
 *   1  every listing with a province is in the default view; a listing without one stays in the national list and the
 *      table under “ยังไม่ระบุจังหวัด”
 *   2  a listing the registry holds as a possible duplicate, a sub-area or an aggregate of other rows is shown under that
 *      label and is in no area total
 *   3  the headline gives both numbers side by side — the listings in the research register and how many pass its count
 *      rule — and nothing reads as a count of every market in the country
 *   4  every listing carries its status: passes the count rule, or waits for a check with the registry's reason
 *   5  a point the registry records but has not selected carries the cue of a position not verified (the registry file
 *      read for this release holds none: the cue is tested on a row made for the test)
 *   6  nothing that must stay out is in the tree: no contact field, no address, and no row a source forbids
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readJSON, readText, realModel, rawRows, text} from './helpers.js';
import {buildModel, filterRows, inTotals, registerSummary, countLabel, COHORTS, subjectOf} from '../js/model.js';
import {OUT_OF_TOTALS, WAIT_REASON, UNVERIFIED_POINT, UNVERIFIED_LABEL, POINT_KIND} from '../js/dataset.js';
import {NO_SELECTION, areaRows, summarizeChildren, buildAha} from '../js/hierarchy.js';
import {buildPlaceDetail} from '../js/profile-model.js';
import {placeFeatures, cuePaint, cueStroke, UNVERIFIED} from '../js/places-layer.js';
import {renderOverview, renderPlace, registerFigures} from '../js/panel.js';

const m = realModel();
const markets = readJSON('data/markets.json');
const N = 4361, M = 4084;

test('1 · the default view holds every listing: with a province in its province, without one for the country only', () => {
  const view = filterRows(m.rows, {});
  assert.equal(view.length, N, 'no listing sits behind a switch');
  assert.equal(view.length, m.rows.length);
  const withProvince = view.filter(r => r.p >= 0);
  assert.equal(withProvince.length, 4336);
  assert.equal(m.provinces.reduce((s, p) => s + areaRows(view, {province: p.index, district: -1}).length, 0), withProvince.length, 'each is in the list of exactly one province');
  const none = view.filter(r => r.p < 0);
  assert.equal(none.length, 25);
  assert.ok(none.every(r => areaRows(view, NO_SELECTION).includes(r)), 'the national list keeps them');
  assert.ok(none.every(r => !r.counted && r.reason === 'no_reference_point' && r.d < 0));
  assert.match(text(renderPlace(buildPlaceDetail(m, none[0], view))), /พื้นที่ ยังไม่ระบุจังหวัด/);
  assert.match(readText('js/app.js'), /r\.p < 0 \? 'ยังไม่ระบุจังหวัด'/, 'the table says so too');
  // A listing without a reference point is in its province's list and total, and in no district.
  const noPoint = view.filter(r => r.reason === 'no_reference_point' && r.p >= 0);
  assert.equal(noPoint.length, 237);
  assert.ok(noPoint.every(r => r.inTotal && r.d < 0 && r.lon === null));
});

test('2 · a possible duplicate, a sub-area or an aggregate is listed under its label and is in no area total', () => {
  const held = m.rows.filter(r => OUT_OF_TOTALS.includes(r.reason));
  assert.equal(held.length, 15);
  assert.deepEqual(m.rows.filter(r => !r.inTotal), held, 'exactly the rows the registry holds stay out of totals');
  assert.deepEqual(markets.meta.totals.outOfTotals, [...OUT_OF_TOTALS].sort());
  const totals = inTotals(m.rows);
  assert.equal(totals.length, N - 15);
  // No area total counts one of them, at any level.
  assert.equal(buildAha(m, totals, NO_SELECTION).total, 4346);
  for (const r of held) {
    const province = summarizeChildren(m, totals, NO_SELECTION).find(c => c.index === r.p);
    assert.equal(province.count, m.rows.filter(x => x.p === r.p && x.inTotal).length);
    assert.ok(areaRows(m.rows, {province: r.p, district: -1}).includes(r), `${r.id} is still in its province's list`);
    const page = text(renderPlace(buildPlaceDetail(m, r, m.rows)));
    assert.match(page, new RegExp(`รอตรวจ: ${WAIT_REASON[r.reason]}`), `${r.id} reads its label`);
    assert.match(page, /ไม่รวมในยอดของพื้นที่ เพราะอาจนับสถานที่เดียวกันซ้ำ/);
  }
  const reg = registerSummary(m.rows);
  assert.deepEqual(reg.reasons.filter(x => !x.inTotals).map(x => [x.reason, x.count]), [['duplicate_hold', 11], ['component', 3], ['context', 1]]);
  assert.equal(reg.inTotals, 4346); assert.equal(reg.outOfTotals, 15);
});

test('3 · the headline gives both numbers side by side, and nothing reads as a count of every market', () => {
  const reg = registerSummary(m.rows);
  assert.deepEqual([reg.listed, reg.counted, reg.waiting], [N, M, N - M]);
  const figures = registerFigures(reg, {areaName: 'ประเทศไทย', pop: m.country.pop, perCapita: 0.7});
  const tiles = [...figures.matchAll(/<strong class="data-number">([^<]*)<\/strong><span>([^<]*)<\/span>/g)].map(x => `${x[1]} ${x[2]}`);
  assert.deepEqual(tiles.slice(0, 2), ['4,361 รายการในทะเบียนวิจัย', '4,084 ผ่านกฎนับของทะเบียน'], 'the first two figures, side by side');
  assert.match(text(figures), /อีก 277 รายการรอตรวจ · รายการคือข้อมูลจากแหล่งที่ทะเบียนเก็บไว้ ยังไม่ได้ตรวจหน้างาน/);
  // The same two figures stand on the map's finding card, which is a phone's first screen.
  assert.match(readText('js/app.js'), /class="map-aha-register"><span><b class="data-number">\$\{num\(reg\.listed\)\}<\/b> รายการในทะเบียนวิจัย<\/span><span><b class="data-number">\$\{num\(reg\.counted\)\}<\/b> ผ่านกฎนับ<\/span>\$\{reg\.waiting \? `<span><b class="data-number">\$\{num\(reg\.waiting\)\}<\/b> รอตรวจ<\/span>` : ''\}<\/p>/, 'and how many wait');
  // The finding is about the listings of the register.
  assert.equal(subjectOf(''), 'รายการในทะเบียนวิจัย');
  const html = readText('index.html');
  const description = html.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.match(description, /^รายการตลาดและศูนย์อาหารในทะเบียนวิจัยของ CityMETER/);
  assert.match(description, /ไม่ใช่การสำรวจตลาดครบทุกแห่ง/);
  for (const words of [description, html.match(/<meta property="og:description" content="([^"]*)"/)[1], readJSON('package.json').description, readJSON('site.webmanifest').description]) {
    assert.doesNotMatch(words, /\d[\d,]{2,}/, 'no figure in a description');
    assert.doesNotMatch(words, /ทั่วไทย|ทั่วประเทศ|มีตลาด|ทุกตลาด|all markets|across Thailand/i);
  }
});

test('4 · every listing carries its status: it passes the count rule, or it waits with the registry’s reason', () => {
  for (const r of m.rows) {
    const label = countLabel(r);
    if (r.counted) assert.equal(label, 'ผ่านกฎนับ');
    else assert.equal(label, `รอตรวจ: ${WAIT_REASON[r.reason]}`, r.id);
  }
  // The reader can filter by it: each choice is a set of the default view, and the sets add up.
  const by = cohort => filterRows(m.rows, {cohort}).length;
  assert.equal(by('counted') + by('waiting'), N);
  assert.equal(by('counted'), M);
  assert.equal(Object.keys(WAIT_REASON).reduce((s, id) => s + by(id), 0), by('waiting'));
  for (const id of ['counted', 'waiting', ...Object.keys(WAIT_REASON)]) assert.ok(COHORTS[id], `the filter names ${id}`);
  // No listing is called open, verified, official or current on the strength of being listed.
  const pending = m.rows.filter(r => r.status === 'needs_review');
  assert.equal(pending.length, 3968);
  const page = text(renderPlace(buildPlaceDetail(m, pending.find(r => r.counted), m.rows)));
  assert.match(page, /อยู่ในทะเบียน รอทวนสถานะเปิด/);
  assert.doesNotMatch(page, /เปิดอยู่|เปิดบริการ|ยืนยันแล้ว|ตรวจแล้ว|ทางการ/);
  assert.match(page, /ยังไม่ได้ตรวจหน้างาน · ไม่ใช่ทางเข้า/);
});

test('5 · a point the registry records but has not selected carries the cue of a position not verified', () => {
  assert.equal(markets.meta.counts.points.unselected, 0, 'the registry file of this release holds no such point');
  assert.equal(m.rows.filter(r => r.unverified).length, 0);
  assert.ok(m.rows.filter(r => r.lon !== null).every(r => r.point && r.point !== UNVERIFIED_POINT), 'every drawn point is one the registry selected');
  // A row made for the test: the same file with one listing given an unselected point.
  const copy = structuredClone(markets), F = Object.fromEntries(copy.fields.map((f, i) => [f, i]));
  const row = copy.rows.find(r => r[F.lon] === null && r[F.p] >= 0);
  const province = readJSON('data/areas.json').provinces.rows[row[F.p]];
  [row[F.lon], row[F.lat]] = province[7];
  row[F.point] = copy.pointKinds.indexOf(UNVERIFIED_POINT);
  const model = buildModel(copy, readJSON('data/areas.json'));
  const r = model.rowByKey.get(row[F.id]);
  assert.equal(r.unverified, true);
  assert.equal(r.d, -1, 'an unverified position gives no district');
  const feature = placeFeatures([r]).features[0];
  assert.equal(feature.properties.u, 1);
  assert.equal(placeFeatures([m.rows.find(x => x.lon !== null)]).features[0].properties.u, 0);
  // The cue is a shape: hollow inside, the group's own colour as the outline, a wider line — no new colour, no opacity.
  const paint = cuePaint({fill: '#49C0BC', stroke: '#182327', surface: '#FCFCFA'});
  assert.deepEqual(paint['circle-color'], ['case', UNVERIFIED, '#FCFCFA', '#49C0BC']);
  assert.deepEqual(paint['circle-stroke-color'], ['case', UNVERIFIED, '#49C0BC', '#182327']);
  assert.deepEqual(cueStroke([10, 0.5, 1.4]), ['interpolate', ['linear'], ['zoom'], 10, ['case', UNVERIFIED, 1.4, 0.5]]);
  const page = renderPlace(buildPlaceDetail(model, r, model.rows));
  assert.match(page, new RegExp(`<span class="status-pill tone-pending">${UNVERIFIED_LABEL}</span>`));
  assert.match(text(page), new RegExp(POINT_KIND[UNVERIFIED_POINT]));
  assert.equal(UNVERIFIED_LABEL, 'ตำแหน่งยังไม่ยืนยัน');
  assert.match(readText('js/pins.js'), /classList\.toggle\('is-unverified', Boolean\(row\.unverified\)\)/);
  assert.match(readText('marketfoodcourt.css'), /\.store-pin\.is-unverified \.pin-dot \{ background: var\(--surface-card\); border: 2px solid var\(--pin-fill\);/);
  assert.match(readText('index.html'), /id="legend-unverified" hidden><i class="legend-unverified" aria-hidden="true"><\/i>ตำแหน่งยังไม่ยืนยัน</, 'the key names the cue when the data holds one');
});

test('6 · what stays out is nowhere in the data: no contact field, no address, no point outside the row’s province', () => {
  const rows = rawRows(markets);
  assert.ok(!markets.fields.some(f => /phone|tel|address|postcode|operator|owner|hours|email|line|note|size/i.test(f)));
  for (const r of rows) {
    for (const value of [r.name, r.nameEn, r.dLabel]) {
      assert.doesNotMatch(value, /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)/, `${r.id}: no telephone number`);
      assert.doesNotMatch(value, /[\w.+-]+@[\w-]+\.[\w.-]+/, `${r.id}: no e-mail address`);
      assert.doesNotMatch(value, /(?<!\d)[1-9]\d{4}\s*$/, `${r.id}: no postcode`);
      assert.doesNotMatch(value, /\d{1,4}(?:\/\d{1,4})?\s*(?:หมู่ที่|หมู่|ม\.)\s*\d/, `${r.id}: no house number`);
    }
    assert.ok(r.source === '' || (/^https:\/\//.test(r.source) && !/(docs|drive|sheets)\.google\.com|googleusercontent/.test(r.source)), `${r.id}: a public https source or none`);
  }
  assert.deepEqual(readJSON('data/build-report.json').unselectedPoints, {drawn: 0, refusedByStatus: [], outsideRowProvince: [], rowWithoutProvince: []});
  assert.match(markets.meta.view.en, /at the owner’s request/);
});
