/**
 * The published data (data/markets.json, data/areas.json, data/geo, data/build-report.json): what scripts/build-data.py
 * wrote from the registry file CityMETER · Shopping Center publishes.
 *   shape     the fields and vocabularies the page reads; one row per venue id; every index points at an area
 *   counts    the register's two numbers and the reasons, counted again from the rows; the dataset catalogue's figures
 *   areas     77 provinces, 928 districts, one month of people; the district outlines by province
 *   points    only inside the row's own province and inside Thailand; a row without a point has no district
 *   receipts  every input a file of a sibling demo at a pinned commit, the receipt matched
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readJSON, rawRows} from './helpers.js';

const markets = readJSON('data/markets.json'), areas = readJSON('data/areas.json'), report = readJSON('data/build-report.json');
const rows = rawRows(markets), meta = markets.meta, counts = meta.counts;
const reasonOf = r => (r.reason >= 0 ? markets.reasons[r.reason] : '');
const tally = (list, key) => list.reduce((acc, x) => { const k = key(x); acc[k] = (acc[k] || 0) + 1; return acc; }, {});

test('shape: the fields and vocabularies the page reads, one row per venue id', () => {
  assert.equal(meta.schema, 'citymeter-market-food-court/1');
  assert.equal(meta.registryId, 'research.TH.market_food_court');
  assert.equal(meta.datasetGroup, 'Location');
  assert.deepEqual(markets.fields, ['id', 'name', 'nameEn', 'kind', 'type', 'p', 'd', 'lon', 'lat', 'point', 'status', 'basis', 'cohort', 'reason', 'total', 'flags', 'source', 'checked', 'dLabel', 'sourceSite'],
    'nothing but these fields is published (no telephone, address, operator, hours or size field)');
  assert.deepEqual(markets.kinds, ['fresh', 'periodic', 'wholesale', 'general', 'foodcourt']);
  assert.deepEqual(markets.reasons, ['no_reference_point', 'duplicate_hold', 'component', 'context', 'count_review', 'planned', 'closed']);
  assert.equal(markets.pointKinds.at(-1), 'unselected');
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
  assert.ok(rows.every(r => /^(SC|VN)-[A-Za-z0-9]+$/.test(r.id)), 'registry venue ids only');
  assert.deepEqual(rows.map(r => r.id), rows.map(r => r.id).sort(), 'rows in id order: a rebuild writes the same bytes');
  for (const r of rows) {
    assert.ok(r.name && r.name.trim() === r.name, r.id);
    assert.ok(markets.kinds[r.kind] && markets.types[r.type] && markets.statuses[r.status] && markets.bases[r.basis], r.id);
    assert.ok(r.p >= -1 && r.p < 77 && r.d >= -1 && r.d < 928, r.id);
    assert.ok([0, 1].includes(r.cohort) && [0, 1].includes(r.total), r.id);
    assert.equal(r.cohort === 0, r.reason === -1, `${r.id}: a row passes the count rule exactly when it carries no reason`);
    assert.ok(r.checked === '' || /^\d{4}-\d{2}-\d{2}$/.test(r.checked), r.id);
  }
  assert.ok(fs.statSync(new URL('../data/markets.json', import.meta.url)).size < 1.5e6, 'one file a phone can load');
});

test('counts: the register’s two numbers and the reasons, counted again from the rows', () => {
  assert.equal(counts.rows, rows.length);
  assert.equal(counts.counted, rows.filter(r => r.cohort === 0).length);
  assert.equal(counts.waiting, rows.length - counts.counted);
  assert.deepEqual(counts.waitingByReason, tally(rows.filter(r => r.cohort === 1), reasonOf));
  assert.equal(counts.inTotals, rows.filter(r => r.total === 1).length);
  assert.equal(counts.outOfTotals, rows.length - counts.inTotals);
  assert.equal(counts.withoutProvince, rows.filter(r => r.p < 0).length);
  assert.equal(counts.withProvince + counts.withoutProvince, rows.length);
  assert.deepEqual(counts.listedByKind, Object.fromEntries(markets.kinds.map((k, i) => [k, rows.filter(r => r.kind === i).length])));
  assert.deepEqual(counts.countedByKind, Object.fromEntries(markets.kinds.map((k, i) => [k, rows.filter(r => r.kind === i && r.cohort === 0).length])));
  // The fixture of this release: the registry file of 14 Dec 2026.
  assert.deepEqual([counts.rows, counts.counted, counts.waiting, counts.inTotals, counts.withoutProvince], [4361, 4084, 277, 4346, 25]);
  assert.deepEqual(counts.waitingByReason, {no_reference_point: 262, duplicate_hold: 11, component: 3, context: 1});
});

test('sources: a public link, or the site’s name where the link’s own text carries a contact detail', () => {
  const linked = rows.filter(r => r.source), siteOnly = rows.filter(r => r.sourceSite), withheld = report.sourceLinksWithheld;
  assert.equal(counts.withSourceLink, linked.length);
  assert.equal(counts.sourceSiteOnly, siteOnly.length);
  assert.ok(siteOnly.every(r => r.source === ''), 'never a link beside the site’s name');
  assert.ok(linked.every(r => /^https:\/\/\S+$/.test(r.source)));
  assert.deepEqual(counts.sourceLinksWithheld, withheld.byReason);
  assert.equal(withheld.rows, siteOnly.length);
  assert.deepEqual(Object.values(withheld.ids).flat().sort(), siteOnly.map(r => r.id).sort());
  assert.deepEqual(withheld.bySite, tally(siteOnly, r => r.sourceSite));
  // The fixture of this release: 23 links end with a telephone number, 4 are LINE account pages, 4 carry a personal account handle.
  assert.deepEqual(withheld.byReason, {telephone: 23, line_id: 4, account_handle: 4});
  assert.deepEqual([linked.length, siteOnly.length, rows.length - linked.length - siteOnly.length], [1824, 31, 2506]);
});

test('the count rule gives the dataset catalogue’s figures, with no difference', () => {
  const c = meta.catalog;
  assert.equal(c.counted, 4084);
  assert.deepEqual(c.difference, {counted: 0, marketsWithoutPoint: 0, wholesaleCounted: 0, foodCourtsCounted: 0, provinces: 0, districts: 0});
  assert.equal(counts.counted, c.counted);
  assert.equal(counts.waitingByReason.no_reference_point, c.marketsWithoutPoint);
  assert.equal(counts.countedByKind.wholesale, c.wholesaleCounted);
  assert.equal(counts.countedFoodCourts, c.foodCourtsCounted);
  assert.equal(counts.countedMarkets + counts.countedFoodCourts, counts.counted);
  const counted = rows.filter(r => r.cohort === 0);
  assert.equal(new Set(counted.map(r => r.p)).size, c.provinces);
  assert.equal(new Set(counted.filter(r => r.d >= 0).map(r => r.d)).size, c.districts);
  assert.match(meta.countRule.fields, /countable · status = supply · located/);
});

test('areas: 77 provinces, 928 districts, one month of people, and the outlines of every province', () => {
  const P = areas.provinces.rows, D = areas.districts.rows;
  assert.equal(P.length, 77); assert.equal(D.length, 928);
  assert.equal(new Set(P.map(p => p[1])).size, 77, 'province abbreviations are unique');
  assert.equal(new Set(D.map(d => d[0])).size, 928, 'district codes are unique');
  for (const d of D) assert.equal(d[0].slice(0, 2), P[d[3]][0], `district ${d[0]} belongs to the province its code names`);
  assert.equal(areas.meta.peopleMonth, meta.people.month);
  assert.match(meta.people.month, /^\d{4}-\d{2}$/);
  assert.equal(areas.country.pop, meta.people.country);
  assert.ok(P.every(p => Number.isInteger(p[4]) && p[4] > 0) && D.every(d => Number.isInteger(d[4]) && d[4] > 0), 'every area has its people (missing would be null, never zero)');
  const frames = readJSON('data/geo/provinces.json');
  assert.deepEqual(frames.features.map(f => f.id).sort(), P.map(p => p[0]).sort());
  for (const p of P) {
    const geo = readJSON(`data/geo/p/${p[0]}.json`);
    assert.deepEqual(geo.features.map(f => f.properties.k).sort(), D.filter(d => P[d[3]] === p).map(d => d[0]).sort(), `outlines of ${p[1]}`);
  }
});

test('points: inside Thailand and in the row’s own province; a row without a point has no district', () => {
  const P = areas.provinces.rows, D = areas.districts.rows;
  const drawn = rows.filter(r => r.lon !== null);
  assert.equal(counts.points.drawn, drawn.length);
  assert.equal(counts.points.drawn, counts.points.selected + counts.points.unselected);
  assert.equal(counts.points.notDrawn.noCoordinates + counts.points.notDrawn.outsideRowProvince + drawn.length, rows.length);
  for (const r of drawn) {
    assert.ok(r.lon >= 97.3 && r.lon <= 105.7 && r.lat >= 5.6 && r.lat <= 20.5, `${r.id} lies in Thailand`);
    assert.ok(r.point >= 0 && r.p >= 0, r.id);
    const [w, s, e, n] = P[r.p][6];
    assert.ok(r.lon >= w - 0.03 && r.lon <= e + 0.03 && r.lat >= s - 0.03 && r.lat <= n + 0.03, `${r.id}: the point is in the box of the row's province (2 km at a border)`);
    if (markets.pointKinds[r.point] !== 'unselected') { assert.ok(r.d >= 0, `${r.id}: a selected point has the registry's district`); assert.equal(D[r.d][3], r.p); }
  }
  for (const r of rows.filter(x => x.lon === null)) {
    assert.equal(r.lat, null); assert.equal(r.point, -1); assert.equal(r.d, -1, `${r.id}: no point, no district`);
  }
  // A row whose point lies outside the province its row names keeps the flag and is not drawn.
  const conflicts = rows.filter(r => r.flags & 1);
  assert.equal(conflicts.length, report.pointConflicts.length);
  assert.equal(conflicts.length, counts.points.notDrawn.outsideRowProvince);
  assert.ok(conflicts.every(r => r.lon === null && r.p >= 0));
  assert.ok(report.pointConflicts.every(c => c.metresOutside > 2000));
  assert.ok(report.withinBorderTolerance.every(c => c.metresOutside <= 2000));
});

test('the district a row without a point writes is the registry’s own words: an official name of its province, never a count', () => {
  const P = areas.provinces.rows, D = areas.districts.rows;
  const written = rows.filter(r => r.dLabel);
  assert.equal(written.length, counts.districtAsWritten);
  for (const r of written) {
    assert.equal(r.d, -1, `${r.id}: written, not joined`);
    assert.ok(D.some(d => d[3] === r.p && d[1] === r.dLabel), `${r.id}: ${r.dLabel} is a district of ${P[r.p][2]}`);
  }
});

test('receipts: every input is a file of a sibling demo at a pinned commit, and the receipt matched', () => {
  assert.equal(report.receiptMatches, true);
  assert.deepEqual(Object.keys(report.inputs), ['shoppingcenter', 'administrativearea', 'company']);
  for (const [name, input] of Object.entries(report.inputs)) {
    assert.equal(input.repository, `montri-th/${name}`);
    assert.match(input.commit, /^[0-9a-f]{40}$/);
    assert.ok(Object.values(input.fileHashes).every(h => /^[0-9a-f]{64}$/.test(h)));
    for (const [path, h] of Object.entries(input.files)) assert.equal(input.fileHashes[path], h);
  }
  assert.equal(meta.registry.commit, report.inputs.shoppingcenter.commit);
  assert.equal(meta.registry.venuesSha256, report.inputs.shoppingcenter.files['data/venues.json']);
  assert.match(meta.registry.asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(report.unknownTypes, {}); assert.deepEqual(report.unknownStatus, {});
  assert.deepEqual(report.provinceLabelUnknown, []); assert.deepEqual(report.peopleMissing, []);
});
