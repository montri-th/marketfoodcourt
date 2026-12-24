import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel} from './helpers.js';
import {kindMix, productionURL, byName, buildDistrictProfile, buildPlaceDetail} from '../js/profile-model.js';
import {filterRows, inTotals, perCapita, KIND_ORDER, PRODUCTION} from '../js/model.js';

const m = realModel();

test('the group mix counts the rows given, in legend order, and leaves an empty group out', () => {
  const mix = kindMix(m, inTotals(m.rows));
  assert.deepEqual(mix.map(t => t.id), KIND_ORDER);
  assert.equal(mix.reduce((s, t) => s + t.count, 0), 4346);
  assert.ok(Math.abs(mix.reduce((s, t) => s + t.share, 0) - 1) < 1e-12);
  assert.deepEqual(kindMix(m, m.rows.filter(r => r.kind === 'wholesale')).map(t => t.id), ['wholesale']);
  assert.deepEqual(kindMix(m, []), []);
});

test('a district: totals from the listings that enter area totals, the list from every listing, the register’s account', () => {
  // A district that holds a listing the registry keeps out of area totals (a possible duplicate).
  const held = m.rows.find(r => !r.inTotal && r.d >= 0);
  const p = buildDistrictProfile(m, m.rows, held.d);
  const own = m.rows.filter(r => r.d === held.d);
  assert.equal(p.places.length, own.length, 'the list shows every listing');
  assert.ok(p.places.includes(held));
  assert.equal(p.count, own.filter(r => r.inTotal).length, 'the total leaves the held listing out');
  assert.ok(p.count < p.places.length);
  assert.equal(p.perCapita, perCapita(p.count, p.district.pop));
  assert.equal(p.register.listed, own.length);
  assert.equal(p.register.counted, own.filter(r => r.counted).length);
  assert.equal(p.register.outOfTotals, own.length - p.count);
  assert.equal(p.kindMix.reduce((s, t) => s + t.count, 0), p.count);
  assert.deepEqual(p.places, [...own].sort(byName), 'by name in Thai order');
  assert.equal(p.insight.count, p.count);
  assert.equal(p.production, `${PRODUCTION}/${m.provinces[p.district.p].abbr}/D/${p.district.code}`);
  assert.equal(buildDistrictProfile(m, m.rows, 99999), null);
  // Under a filter the profile follows the rows in view.
  const counted = buildDistrictProfile(m, filterRows(m.rows, {cohort: 'counted'}), held.d);
  assert.equal(counted.places.length, own.filter(r => r.counted).length);
  assert.equal(counted.register.waiting, 0);
});

test('one listing: its area, its words and the other listings of its district', () => {
  const r = m.rows.find(x => x.counted && x.d >= 0 && x.nameEn);
  const d = buildPlaceDetail(m, r, m.rows);
  assert.equal(d.row, r); assert.equal(d.district, m.districts[r.d]); assert.equal(d.province, m.provinces[r.p]);
  assert.equal(d.countLabel, 'ผ่านกฎนับ'); assert.equal(d.inTotal, true); assert.equal(d.located, true); assert.equal(d.unverified, false);
  assert.equal(d.districtAsWritten, '', 'a listing with a point reads its district from the point');
  assert.ok(!d.nearby.includes(r));
  assert.equal(d.nearby.length, m.rows.filter(x => x.d === r.d).length - 1);
  // No point: the province its row names, the district it writes as words, no neighbours.
  const noPoint = m.rows.find(x => x.reason === 'no_reference_point' && x.dLabel);
  const n = buildPlaceDetail(m, noPoint, m.rows);
  assert.equal(n.district, null); assert.equal(n.located, false); assert.equal(n.districtAsWritten, noPoint.dLabel);
  assert.equal(n.countLabel, 'รอตรวจ: ยังไม่มีจุดอ้างอิง'); assert.equal(n.inTotal, true); assert.deepEqual(n.nearby, []);
  // A point outside the province the row names: not located, flagged.
  const conflict = m.rows.find(x => x.flags & 1);
  const c = buildPlaceDetail(m, conflict, m.rows);
  assert.equal(c.pointConflict, true); assert.equal(c.located, false); assert.equal(c.countLabel, 'ผ่านกฎนับ');
  assert.equal(buildPlaceDetail(m, null, m.rows), null);
});

test('the production page of an area names the place alone', () => {
  assert.equal(productionURL(m, {}), PRODUCTION);
  assert.equal(productionURL(m, {province: m.provinceByAbbr.get('CMI').index}), `${PRODUCTION}/CMI`);
  assert.equal(productionURL(m, {district: m.districtByCode.get('5001').index}), `${PRODUCTION}/CMI/D/5001`);
});
