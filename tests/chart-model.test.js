import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel} from './helpers.js';
import {buildRankingModel, buildMatrixModel} from '../js/chart-model.js';
import {NO_SELECTION} from '../js/hierarchy.js';
import {filterRows, inTotals, KIND_ORDER} from '../js/model.js';

const m = realModel();
const totals = inTotals(m.rows);

test('ranking: the listings and the people of the compared children; shares of the area’s own total', () => {
  const r = buildRankingModel(m, totals, NO_SELECTION, 'count');
  assert.equal(r.level, 'province');
  assert.equal(r.children.length, 77);
  assert.equal(r.total, 4346);
  assert.equal(r.unplaced, 25, 'listings without a province are in the total and in no child');
  assert.ok(Math.abs(r.children.reduce((s, c) => s + c.placeShare, 0) - ((4346 - 25) / 4346) * 100) < 1e-9);
  assert.ok(Math.abs(r.children.reduce((s, c) => s + c.popShare, 0) - 100) < 1e-9);
  assert.equal(r.popComplete, true);
  assert.equal(r.children[0].key, 'BKK'); assert.equal(r.children[0].rank, 1);
  const capita = buildRankingModel(m, totals, NO_SELECTION, 'capita');
  assert.equal(capita.metric, 'capita');
  for (let i = 1; i < capita.children.length; i++) assert.ok(capita.children[i - 1].perCapita >= capita.children[i].perCapita);
  const cbi = buildRankingModel(m, totals, {province: m.provinceByAbbr.get('CBI').index, district: -1}, 'count');
  assert.equal(cbi.level, 'district'); assert.equal(cbi.children.length, 11); assert.equal(cbi.withPlaces, 9); assert.equal(cbi.unplaced, 17);
});

test('matrix: children × the groups of the page; every listing of a shown child is counted once', () => {
  const sel = {province: m.provinceByAbbr.get('BKK').index, district: -1};
  const x = buildMatrixModel(m, totals, sel, {areaLimit: 60});
  assert.equal(x.level, 'district');
  for (const a of x.areas) assert.equal(x.cells.filter(c => c.areaIndex === a.index).reduce((s, c) => s + c.count, 0), a.count, a.name);
  assert.ok(x.cols.length <= KIND_ORDER.length && x.cols.every(c => c.count > 0));
  assert.deepEqual(x.cols.map(c => c.id), KIND_ORDER.filter(k => x.cols.some(c => c.id === k)), 'groups in legend order');
  const top12 = buildMatrixModel(m, totals, sel);
  assert.equal(top12.areas.length, 12); assert.equal(top12.totalAreas, x.areas.length);
  const empty = buildMatrixModel(m, filterRows(m.rows, {search: 'zzzz-none'}), sel);
  assert.equal(empty.areas.length, 0);
});
