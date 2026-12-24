import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel} from './helpers.js';
import {NO_SELECTION, normalizeSelection, levelOf, CHILD_LEVEL, currentArea, parentSelection, areaRows, childrenOf, areaKey, levelNouns, summarizeChildren, rankChildren,
  ahaSize, buildAha, buildDistrictInsight} from '../js/hierarchy.js';
import {filterRows, inTotals, perCapita} from '../js/model.js';

const m = realModel();
const totals = inTotals(m.rows);
const province = abbr => m.provinceByAbbr.get(abbr).index;
const district = code => m.districtByCode.get(code).index;

test('a selection is consistent: a district implies its province, and levels go ประเทศไทย › จังหวัด › อำเภอ/เขต', () => {
  assert.deepEqual(normalizeSelection(m, {}), {province: -1, district: -1});
  assert.deepEqual(normalizeSelection(m, {district: district('5001')}), {province: province('CMI'), district: district('5001')});
  assert.deepEqual(normalizeSelection(m, {province: 999}), {province: -1, district: -1});
  assert.deepEqual(normalizeSelection(m, {province: province('BKK'), district: district('5001')}), {province: province('CMI'), district: district('5001')}, 'the district decides');
  assert.deepEqual([levelOf(NO_SELECTION), levelOf({province: 3, district: -1}), levelOf({province: 3, district: 9})], ['country', 'province', 'district']);
  assert.deepEqual(CHILD_LEVEL, {country: 'province', province: 'district', district: null});
  assert.deepEqual(parentSelection({province: 3, district: 9}), {province: 3, district: -1});
  assert.deepEqual(parentSelection({province: 3, district: -1}), {province: -1, district: -1});
  assert.equal(currentArea(m, NO_SELECTION).code, 'TH');
  assert.equal(childrenOf(m, NO_SELECTION).length, 77);
  assert.equal(childrenOf(m, {province: province('BKK'), district: -1}).length, 50);
  assert.equal(childrenOf(m, {province: province('CMI'), district: district('5001')}).length, 0);
  assert.equal(areaKey(m.provinces[province('CMI')]), 'CMI'); assert.equal(areaKey(m.districts[district('5001')]), '5001');
  assert.deepEqual(levelNouns(m, NO_SELECTION), {child: 'จังหวัด', area: 'ประเทศ', areaName: 'ประเทศไทย'});
  assert.equal(levelNouns(m, {province: province('BKK'), district: -1}).child, 'เขต');
  assert.equal(levelNouns(m, {province: province('CMI'), district: district('5001')}).areaName, 'อำเภอเมืองเชียงใหม่');
});

test('rows of an area: a listing without a point is in its province and in no district; without a province, the country only', () => {
  assert.equal(areaRows(m.rows, NO_SELECTION).length, 4361);
  const cbi = {province: province('CBI'), district: -1};
  const inProvince = areaRows(m.rows, cbi);
  assert.equal(inProvince.length, 185);
  const inDistricts = childrenOf(m, cbi).reduce((s, d) => s + areaRows(m.rows, {province: cbi.province, district: d.index}).length, 0);
  assert.equal(inProvince.length - inDistricts, inProvince.filter(r => r.d < 0).length);
  assert.equal(inProvince.filter(r => r.d < 0).length, 17);
  assert.equal(m.provinces.reduce((s, p) => s + areaRows(m.rows, {province: p.index, district: -1}).length, 0), 4361 - 25);
});

test('children of an area: every child is returned with its listings in totals, its people and its figure per person', () => {
  const provinces = summarizeChildren(m, totals, NO_SELECTION);
  assert.equal(provinces.length, 77);
  assert.equal(provinces.reduce((s, c) => s + c.count, 0), 4346 - 25, 'the 25 listings without a province are in no province');
  assert.ok(provinces.every(c => c.count > 0), 'every province has a listing');
  for (const c of provinces) assert.equal(c.perCapita, perCapita(c.count, c.pop));
  const byCount = rankChildren(provinces, 'count');
  assert.deepEqual(byCount.slice(0, 3).map(c => [c.key, c.count]), [['BKK', 482], ['CMI', 198], ['CBI', 185]]);
  const byCapita = rankChildren(provinces, 'capita');
  assert.ok(byCapita[0].perCapita >= byCapita[1].perCapita);
  const districts = summarizeChildren(m, totals, {province: province('CBI'), district: -1});
  assert.equal(districts.length, 11);
  assert.equal(districts.filter(c => c.count === 0).length, 2, 'a district with no listing is a measured zero, not missing');
  assert.equal(summarizeChildren(m, totals, {province: province('CBI'), district: district('2001')}).length, 0, 'a district is the leaf');
  assert.deepEqual([ahaSize(77), ahaSize(11), ahaSize(8), ahaSize(4), ahaSize(3), ahaSize(1)], [3, 3, 2, 2, 1, 1]);
});

test('the first finding: the share of the listings held by the top children against their share of the people', () => {
  const a = buildAha(m, totals, NO_SELECTION);
  assert.equal(a.level, 'country'); assert.equal(a.childLevel, 'province');
  assert.equal(a.total, 4346, 'listings in area totals: a possible duplicate, a sub-area or an aggregate is not counted');
  assert.deepEqual(a.top.map(t => t.key), ['BKK', 'CMI', 'CBI']);
  assert.equal(a.topCount, 482 + 198 + 185);
  assert.equal(Math.round(a.share), 20);
  assert.equal(a.popComplete, true);
  assert.equal(Math.round(a.popShare), 13);
  assert.equal(a.comparison, 'less');
  assert.equal(a.withPlaces, 77);
  assert.equal(a.unplaced, 25, 'the listings whose row names no province');
  assert.equal(a.missingPopulation, 0);
  const province77 = buildAha(m, totals, {province: province('CBI'), district: -1});
  assert.equal(province77.total, 185);
  assert.equal(province77.top.length, 3);
  assert.equal(province77.unplaced, 17, 'the listings of the province without a point');
  assert.equal(buildAha(m, totals, {province: province('CBI'), district: district('2001')}), null, 'a district has no finding of its own');
  // Under a filter the finding is computed again from the rows in view.
  const counted = buildAha(m, inTotals(filterRows(m.rows, {cohort: 'counted'})), NO_SELECTION);
  assert.equal(counted.total, 4084);
  assert.equal(counted.unplaced, 0, 'every listing that passes the count rule has a province');
  const duplicates = buildAha(m, inTotals(filterRows(m.rows, {cohort: 'duplicate_hold'})), NO_SELECTION);
  assert.equal(duplicates.total, 0); assert.equal(duplicates.top.length, 0, 'possible duplicates make no area total and no finding');
});

test('a district against its province: its listings per 10,000 people, the ratio and its rank', () => {
  const sel = {province: province('CMI'), district: district('5001')};
  const i = buildDistrictInsight(m, totals, sel);
  assert.equal(i.district.code, '5001');
  assert.equal(i.count, totals.filter(r => r.d === sel.district).length);
  assert.equal(i.provinceCount, totals.filter(r => r.p === sel.province).length);
  assert.equal(i.perCapita, perCapita(i.count, i.district.pop));
  assert.ok(Math.abs(i.ratio - i.perCapita / i.provincePerCapita) < 1e-12);
  assert.equal(i.rank, 1); assert.equal(i.siblings, 25);
  assert.equal(buildDistrictInsight(m, totals, NO_SELECTION), null);
});
