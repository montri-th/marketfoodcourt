import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel} from './helpers.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, PRODUCTION_DATASET} from '../js/breadcrumb.js';
import {normalizeSelection, NO_SELECTION} from '../js/hierarchy.js';

const m = realModel();

test('crumbs follow ประเทศไทย › จังหวัด › อำเภอ/เขต with the production keys of each place', () => {
  assert.equal(breadcrumbText(buildBreadcrumb(m, NO_SELECTION)), 'ประเทศไทย');
  const cbi = buildBreadcrumb(m, normalizeSelection(m, {district: m.districtByCode.get('2001').index}));
  assert.equal(breadcrumbText(cbi), 'ประเทศไทย › ชลบุรี › อำเภอเมืองชลบุรี');
  assert.deepEqual(cbi.map(c => c.action), ['crumb-country', 'crumb-province', 'crumb-area']);
  assert.equal(cbi[1].id, 'CBI'); assert.equal(cbi[2].id, '2001');
  assert.equal(cbi.at(-1).current, true);
  const bkk = buildBreadcrumb(m, normalizeSelection(m, {district: m.districtByCode.get('1039').index}));
  assert.equal(bkk[2].label, 'เขตวัฒนา', 'เขต in Bangkok');
  // The dataset has no page of its own on production: the links name the place and carry no dataset.
  assert.equal(PRODUCTION_DATASET, '');
  assert.equal(bkk[2].href, 'https://landometer.com/v3/citymeter/BKK/D/1039');
  assert.equal(bkk[1].href, 'https://landometer.com/v3/citymeter/BKK');
});

test('rendered crumbs: the current level is aria-current; three levels never fold', () => {
  const html = renderBreadcrumb(buildBreadcrumb(m, normalizeSelection(m, {district: m.districtByCode.get('2001').index})));
  assert.match(html, /aria-current="location">อำเภอเมืองชลบุรี</);
  assert.match(html, /data-action="crumb-province" data-id="CBI"/);
  assert.ok(!html.includes('crumb-more'));
  assert.ok(!renderBreadcrumb(buildBreadcrumb(m, {province: 0, district: -1})).includes('crumb-more'));
});
