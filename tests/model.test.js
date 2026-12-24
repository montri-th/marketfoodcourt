import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel, readJSON} from './helpers.js';
import {buildModel, filterRows, inTotals, registerSummary, perCapita, hasPoint, statusOf, pointLabel, basisLabel, reasonLabel, countLabel, safeURL, withNoun, districtNoun,
  KIND_ORDER, COHORTS, COHORT_CHIPS, SUBJECTS, subjectOf, FLAG_POINT_CONFLICT, FLAG_KIND_LEGACY} from '../js/model.js';
import {KINDS, STATUS, POINT_KIND, WAIT_REASON, TYPE_LABELS} from '../js/dataset.js';

const m = realModel();

test('the model reads every row as a listing with direct links to its areas, and never changes a row', () => {
  const markets = readJSON('data/markets.json');
  assert.equal(m.rows.length, markets.rows.length);
  assert.equal(m.provinces.length, 77); assert.equal(m.districts.length, 928);
  assert.equal(m.districtsOf.reduce((s, list) => s + list.length, 0), 928);
  assert.deepEqual(KIND_ORDER, markets.kinds, 'the page groups are the builder’s, in legend order');
  assert.equal(KINDS.length, 5);
  for (const r of m.rows) {
    assert.equal(m.rowByKey.get(r.key), r);
    if (r.d >= 0) assert.equal(m.districts[r.d].p, r.p, `${r.id}: its district is in its province`);
    assert.equal(r.counted, r.reason === '');
    assert.equal(typeof r.inTotal, 'boolean');
  }
  const before = JSON.stringify(m.rows);
  filterRows(m.rows, {search: 'ตลาด', kind: 'fresh', cohort: 'counted'});
  inTotals(m.rows); registerSummary(m.rows);
  assert.equal(JSON.stringify(m.rows), before);
  const bkk = m.provinceByCode.get('10');
  assert.equal(bkk.abbr, 'BKK'); assert.equal(m.provinceByAbbr.get('BKK'), bkk);
  assert.equal(districtNoun(bkk), 'เขต'); assert.equal(districtNoun(m.provinceByAbbr.get('CMI')), 'อำเภอ');
  assert.equal(withNoun('ทุก', 'อำเภอ'), 'ทุกอำเภอ');
});

test('filters: search over names, ids, groups and areas; group; count status and reason', () => {
  assert.equal(filterRows(m.rows, {}).length, 4361, 'the default view is every listing');
  assert.equal(filterRows(m.rows, {cohort: 'counted'}).length, 4084);
  assert.equal(filterRows(m.rows, {cohort: 'waiting'}).length, 277);
  assert.equal(filterRows(m.rows, {cohort: 'no_reference_point'}).length, 262);
  assert.equal(filterRows(m.rows, {cohort: 'duplicate_hold'}).length, 11);
  assert.equal(filterRows(m.rows, {cohort: 'planned'}).length, 0, 'a reason the file holds no row for');
  for (const kind of KIND_ORDER) assert.ok(filterRows(m.rows, {kind}).every(r => r.kind === kind));
  assert.equal(KIND_ORDER.reduce((s, kind) => s + filterRows(m.rows, {kind}).length, 0), 4361);
  assert.equal(filterRows(m.rows, {kind: 'foodcourt'}).length, 1, 'the registry accepts one food court so far');
  const one = m.rows.find(r => r.d >= 0 && r.nameEn);
  assert.ok(filterRows(m.rows, {search: one.id}).includes(one), 'by venue id');
  assert.ok(filterRows(m.rows, {search: one.nameEn.toUpperCase()}).includes(one), 'by English name, any case');
  assert.ok(filterRows(m.rows, {search: `${m.districts[one.d].name} ${m.provinces[one.p].name}`}).includes(one), 'by district and province, every word');
  const written = m.rows.find(r => r.dLabel);
  assert.ok(filterRows(m.rows, {search: written.dLabel}).includes(written), 'by the district a listing without a point writes');
  assert.equal(filterRows(m.rows, {search: 'zzzz-none'}).length, 0);
  assert.equal(COHORTS[''], 'ทุกรายการ');
  assert.equal(COHORTS.no_reference_point, 'รอตรวจ: ยังไม่มีจุดอ้างอิง');
  assert.equal(COHORT_CHIPS.counted, 'เฉพาะที่ผ่านกฎนับ');
  assert.deepEqual([subjectOf(''), subjectOf('counted'), subjectOf('waiting'), subjectOf('duplicate_hold'), subjectOf('nonsense')],
    [SUBJECTS[''], SUBJECTS.counted, SUBJECTS.waiting, SUBJECTS.waiting, SUBJECTS['']]);
});

test('the register’s account of a set of rows: listed, passing, waiting by reason, in totals, without a province', () => {
  const all = registerSummary(m.rows);
  assert.deepEqual({listed: all.listed, counted: all.counted, waiting: all.waiting, inTotals: all.inTotals, outOfTotals: all.outOfTotals, noProvince: all.noProvince},
    {listed: 4361, counted: 4084, waiting: 277, inTotals: 4346, outOfTotals: 15, noProvince: 25});
  assert.deepEqual(all.reasons.map(x => [x.reason, x.count, x.inTotals]), [['no_reference_point', 262, true], ['duplicate_hold', 11, false], ['component', 3, false], ['context', 1, false]]);
  assert.ok(all.reasons.every(x => x.label === WAIT_REASON[x.reason]));
  const empty = registerSummary([]);
  assert.deepEqual([empty.listed, empty.counted, empty.waiting, empty.reasons.length], [0, 0, 0, 0]);
  const cbi = registerSummary(m.rows.filter(r => r.p === m.provinceByAbbr.get('CBI').index));
  assert.equal(cbi.listed, cbi.counted + cbi.waiting);
  assert.equal(cbi.noProvince, 0);
});

test('words of a row: opening status by source, the point, the rule it passed, its count status', () => {
  for (const r of m.rows) {
    assert.ok(STATUS[r.status], `${r.id}: status ${r.status} has words`);
    assert.ok(statusOf(r).label && ['listed', 'neutral'].includes(statusOf(r).tone));
    if (hasPoint(r)) assert.ok(pointLabel(r), `${r.id}: point ${r.point}`); else assert.equal(pointLabel(r), '');
    assert.ok(basisLabel(r), r.id);
    assert.equal(reasonLabel(r), r.counted ? '' : WAIT_REASON[r.reason]);
    assert.ok(countLabel(r).startsWith(r.counted ? 'ผ่านกฎนับ' : 'รอตรวจ: '));
  }
  assert.equal(statusOf({status: 'something-new'}).label, STATUS.unspecified[0]);
  // A status is “listed” only where the registry's own group says a source lists the place as operating.
  assert.deepEqual(Object.entries(STATUS).filter(([, v]) => v[1] === 'listed').map(([k]) => k),
    ['operating_source_evidence', 'official_listing_not_field_verified', 'recent_source_evidence_current_operation_separate', 'partially_operating']);
  assert.equal(statusOf({status: 'needs_review'}).tone, 'neutral');
  assert.ok(Object.keys(POINT_KIND).includes('unselected'));
  const food = m.rows.find(r => r.kind === 'foodcourt');
  assert.equal(basisLabel(food), 'ผ่านกฎศูนย์อาหารของทะเบียน');
  assert.equal(TYPE_LABELS[food.type], 'ศูนย์อาหาร');
  assert.equal(m.rows.filter(r => r.flags & FLAG_POINT_CONFLICT).length, 8);
  assert.ok(m.rows.filter(r => r.flags & FLAG_KIND_LEGACY).every(r => r.type === 'unclassified'));
});

test('per 10,000 people is absent without people, and a link is shown only when it is https', () => {
  assert.equal(perCapita(5, 10000), 5);
  assert.equal(perCapita(0, 10000), 0, 'a measured zero');
  assert.equal(perCapita(5, null), null); assert.equal(perCapita(5, 0), null);
  assert.equal(safeURL('https://example.org/a?b=1'), 'https://example.org/a?b=1');
  assert.equal(safeURL('http://example.org/'), ''); assert.equal(safeURL('javascript:alert(1)'), ''); assert.equal(safeURL('not a url'), '');
  assert.equal(hasPoint({lat: 13.7, lon: 100.5}), true);
  assert.equal(hasPoint({lat: null, lon: null}), false);
  assert.equal(hasPoint({lat: 48.8, lon: 2.3}), false, 'a point outside Thailand is never drawn');
});
