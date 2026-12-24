/**
 * The address of a view (js/app.js restoreFromURL / saveURL, run here from the shipped source): the page keeps its own
 * parameter names inside and citymeter-shell writes them in the shared grammar d · at · e · m · f.* · focus · view · v3d · t.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {realModel, readText} from './helpers.js';
import {NO_SELECTION, normalizeSelection, areaRows} from '../js/hierarchy.js';
import {filterRows, hasPoint, COHORTS} from '../js/model.js';
import {createCodec, serialize, parseTime} from '../js/shell/url.js';
import {DATASET} from '../js/dataset.js';

const app = readText('js/app.js');
function productionFunction(start, end) {
  const a = app.indexOf(start), b = app.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return app.slice(a, b);
}
const FIELDS = ['search', 'kind', 'cohort'];
const OPTIONS = ['', 'counted', 'waiting', 'no_reference_point', 'duplicate_hold', 'component', 'context'];

function restore(search, model = realModel()) {
  const state = {filters: {search: '', kind: '', cohort: ''}, sel: {...NO_SELECTION}, panel: {mode: 'overview', id: ''}, view: 'ranking', metric: 'count', focusKeys: [], autoFocus: true, view3d: true, t: ''};
  const inputs = new Map(FIELDS.map(id => [id, {options: id === 'cohort' ? OPTIONS.map(value => ({value})) : []}]));
  const context = vm.createContext({state, nav: {read: () => new URLSearchParams(search)}, URLSearchParams, M: () => model, COHORTS, Object, Set,
    NO_SELECTION, normalizeSelection, filterRows, hasPoint, parseTime, FIELDS, rowByKey: key => model.rowByKey.get(key) || null, $: id => inputs.get(id)});
  vm.runInContext([
    productionFunction('function restoreFromURL()', '/* ---------- theme ---------- */'),
    productionFunction('function placeSelection(', 'function computeFocus()'),
    'restoreFromURL();',
  ].join('\n'), context, {filename: 'production-app-url-restore.js'});
  return state;
}

test('a link to an area restores the area; the deepest level names its province', () => {
  const m = realModel();
  const province = restore('?province=CMI');
  assert.equal(m.provinces[province.sel.province].abbr, 'CMI'); assert.equal(province.sel.district, -1); assert.equal(province.panel.mode, 'overview');
  const district = restore('?district=5001');
  assert.equal(m.districts[district.sel.district].code, '5001'); assert.equal(m.provinces[district.sel.province].abbr, 'CMI');
  assert.equal(district.panel.mode, 'district');
  const wrong = restore('?province=BKK&district=5001');
  assert.equal(m.provinces[wrong.sel.province].abbr, 'CMI', 'the district decides its province');
  assert.deepEqual(restore('?province=NOPE&district=0000').sel, {province: -1, district: -1});
});

test('filters, metric, view and focus come back; an unknown value reads as the default', () => {
  const s = restore('?search=ตลาดนัด&kind=periodic&cohort=waiting&metric=capita&view=mix&areas=CMI,KKN&view3d=0&t=2024');
  assert.deepEqual(s.filters, {search: 'ตลาดนัด', kind: 'periodic', cohort: 'waiting'});
  assert.equal(s.metric, 'capita'); assert.equal(s.view, 'mix'); assert.equal(s.view3d, false); assert.equal(s.t, '2024');
  assert.deepEqual([...s.focusKeys], ['CMI', 'KKN']);
  assert.equal(restore('?areas=all').autoFocus, false);
  const bad = restore('?kind=shoes&cohort=review&metric=sales&view=pie&t=someday');
  assert.deepEqual(bad.filters, {search: '', kind: '', cohort: ''}, 'an unknown group or count status is every listing');
  assert.equal(bad.metric, 'count'); assert.equal(bad.view, 'ranking'); assert.equal(bad.t, '');
  assert.equal(restore('?cohort=planned').filters.cohort, '', 'a reason the data holds no listing for is not offered');
  for (const id of OPTIONS) assert.equal(restore(`?cohort=${id}`).filters.cohort, id);
});

test('a link to a listing opens it whatever its status, in its finest area', () => {
  const m = realModel(), before = JSON.stringify(m.rows);
  const counted = m.rows.find(r => r.counted && r.d >= 0);
  const a = restore(`?place=${counted.id}`);
  assert.equal(a.panel.mode, 'place'); assert.equal(a.panel.id, counted.id);
  assert.deepEqual(a.sel, {province: counted.p, district: counted.d});
  // A listing that waits for a check, without a point: its province, no district.
  const waiting = m.rows.find(r => r.reason === 'no_reference_point' && r.p >= 0);
  const b = restore(`?place=${waiting.id}`);
  assert.equal(b.panel.id, waiting.id); assert.deepEqual(b.sel, {province: waiting.p, district: -1});
  assert.equal(b.filters.cohort, '', 'the default view already shows it');
  // A count-status filter that would hide the listing is dropped; one that shows it stays.
  assert.equal(restore(`?place=${waiting.id}&cohort=counted`).filters.cohort, '');
  assert.equal(restore(`?place=${waiting.id}&cohort=waiting`).filters.cohort, 'waiting');
  assert.equal(restore(`?place=${counted.id}&cohort=duplicate_hold`).filters.cohort, '');
  // A listing whose row names no province opens for the country.
  const nowhere = m.rows.find(r => r.p < 0);
  assert.deepEqual(restore(`?place=${nowhere.id}`).sel, {province: -1, district: -1});
  assert.equal(restore('?place=SC-NOT-A-ROW').panel.mode, 'overview');
  assert.ok(areaRows(m.rows, a.sel).includes(counted));
  assert.equal(JSON.stringify(m.rows), before, 'restoring a link never changes a row');
});

test('the shell writes the page’s own names in the shared grammar, and reads them back', () => {
  const m = realModel();
  const codec = createCodec({dataset: DATASET.key, levels: ['P', 'D'], place: {province: 'province', D: 'district'}, items: {place: 'place'}, filters: FIELDS,
    rename: {metric: 'm', areas: 'focus', view: 'view', view3d: 'v3d'},
    provinceOf: (code, kind) => (kind === 'D' ? m.provinces[m.districtByCode.get(code).p].abbr : '')});
  assert.equal(serialize(codec.encode(new URLSearchParams('district=5001&cohort=waiting&metric=capita'))), 'd=marketFoodCourt&at=CMI/D/5001&m=capita&f.cohort=waiting');
  assert.equal(serialize(codec.encode(new URLSearchParams('place=SC-000383'))), 'd=marketFoodCourt&e=place:SC-000383');
  const {own: back} = codec.decode(new URLSearchParams('at=CMI/D/5001&f.cohort=counted&e=place:SC-000383&focus=all&v3d=0'));
  assert.equal(back.get('district'), '5001'); assert.equal(back.get('cohort'), 'counted'); assert.equal(back.get('place'), 'SC-000383');
  assert.equal(back.get('areas'), 'all'); assert.equal(back.get('view3d'), '0');
  assert.equal(DATASET.key, 'marketFoodCourt');
  // saveURL writes only the deepest level and nothing for a default.
  let saved = null;
  const state = {filters: {search: '', kind: '', cohort: ''}, sel: {province: m.provinceByAbbr.get('CMI').index, district: m.districtByCode.get('5001').index}, focusKeys: [], autoFocus: true,
    metric: 'count', t: '', view: 'ranking', panel: {mode: 'district', id: 0}, view3d: true};
  const context = vm.createContext({state, M: () => m, URLSearchParams, FIELDS, nav: {commit(p) { saved = p.toString(); }}});
  vm.runInContext(productionFunction('function saveURL()', 'function restoreFromURL()') + '\nsaveURL();', context);
  assert.equal(saved, 'district=5001');
});
