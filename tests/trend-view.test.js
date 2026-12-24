/**
 * The area's context over time (docs/new-demo/STARTER.md §7 of the demo hub): people in the civil register by month,
 * the pack CityMETER · Administrative Area publishes, read by relative URL with the shared trend module.
 *   file     the address of the page's selection (country, province, district) and the URL of its file · a file that
 *            is not the contract or names another measure is refused
 *   numbers  the file's latest month is this demo's own number of people, for the district, the province and the country
 *   view     the block with the module's pieces, in Thai and in English · nothing for a place the file does not hold
 *   page     the overview and the district carry the section under a heading that calls it the area's context, never
 *            customers, and the source in the one foot line
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readJSON, readText, realModel, text} from './helpers.js';
import {renderOverview, renderDistrict} from '../js/panel.js';
import {registerSummary} from '../js/model.js';
import {buildDistrictProfile} from '../js/profile-model.js';
import {CONTEXT_BASE, MEASURE, contextDoc, contextFile, trendAt, trendBlocks, trendSource, validTrend, provinceOf, defaultChip} from '../js/trend-view.js';
import {CONTEXT} from '../js/dataset.js';

const sample = readJSON('tests/fixtures/context-sample.json');
const doc = contextDoc(sample.json);
const NAMES = {TH: 'ประเทศไทย', CBI: 'ชลบุรี', 'CBI/D/2001': 'อำเภอเมืองชลบุรี'};
const nameOf = at => NAMES[at] || at;
const m = realModel();

test('the address of a selection and the URL of its file', () => {
  const p = m.provinceByAbbr.get('CBI'), d = m.districtByCode.get('2001');
  assert.equal(trendAt(m, {province: -1, district: -1}), 'TH');
  assert.equal(trendAt(m, {province: p.index, district: -1}), 'CBI');
  assert.equal(trendAt(m, {province: p.index, district: d.index}), 'CBI/D/2001');
  assert.equal(CONTEXT_BASE, '../administrativearea/data/trend/population-pack/', 'a relative URL: the demos stand side by side');
  assert.equal(contextFile('TH'), '../administrativearea/data/trend/population-pack/TH.json');
  assert.equal(contextFile('CBI/D/2001'), '../administrativearea/data/trend/population-pack/CBI.json', 'a district reads its province’s file');
  assert.equal(provinceOf(''), 'TH');
  assert.equal(MEASURE.id, 'population'); assert.equal(CONTEXT.measure, 'population');
  assert.ok(CONTEXT.path.startsWith(CONTEXT_BASE));
  assert.ok(validTrend(doc), 'the sample is the contract and names the measure');
  assert.equal(validTrend({...doc, measure: {...doc.measure, id: 'population-age-0-14'}}), false, 'another measure is refused');
  assert.equal(validTrend({...doc, schema: 'something-else/1'}), false, 'another schema is refused');
  assert.equal(contextDoc({...sample.json, docs: {}}), null, 'a pack without the measure gives nothing');
});

test('the file’s latest month is this demo’s own number of people', () => {
  const month = m.meta.people.month;
  const at = key => doc.areas[key].find(p => p[0] === month);
  assert.equal(doc.time.end, month, 'the fixture ends on the month the data build read');
  assert.equal(at('CBI/D/2001')[1], m.districtByCode.get('2001').pop);
  assert.equal(at('CBI')[1], m.provinceByAbbr.get('CBI').pop);
  assert.equal(at('TH')[1], m.country.pop);
  for (const key of ['TH', 'CBI', 'CBI/D/2001']) assert.equal(at(key)[2], 'measured');
});

test('the block: the module’s pieces for a place the file holds, nothing for one it does not', () => {
  const html = trendBlocks(doc, 'CBI/D/2001', {nameOf});
  assert.match(html, /class="trend"/);
  assert.match(html, /data-measure="population"/);
  assert.match(html, /data-trend-chip=/, 'the range chips');
  assert.match(text(html), /อำเภอเมืองชลบุรี/);
  assert.doesNotMatch(text(html), /undefined|NaN|null/);
  assert.match(html, /ดูเป็นตาราง/);
  assert.match(trendBlocks(doc, 'CBI', {nameOf: at => ({TH: 'Thailand', CBI: 'Chon Buri'}[at] || at), lang: 'en'}), /Show as a table/);
  assert.equal(trendBlocks(doc, '', {nameOf}), '', 'no address, no section');
  assert.equal(trendBlocks(doc, 'KKN', {nameOf}), '', 'a place the file does not hold');
  assert.ok(['10y', 'all'].includes(defaultChip(doc, 'CBI')));
  assert.doesNotMatch(html, /forecast|ประมาณการ|คาดการณ์/, 'no projected line');
});

test('the source of the file for the one foot line, in both languages', () => {
  assert.ok(trendSource(doc).startsWith(`${CONTEXT.th}: ${CONTEXT.sourceTh} ผ่าน CityMETER Administrative Area อ่าน `));
  assert.ok(trendSource(doc, 'en').startsWith(`${CONTEXT.en}: ${CONTEXT.sourceEn} via CityMETER Administrative Area, read `));
  assert.match(trendSource(doc), /อ่าน 13 ธ\.ค\. 2569$/);
});

test('the overview and the district carry the section as the area’s context, with one provenance line', () => {
  const html = trendBlocks(doc, 'CBI', {nameOf});
  const base = {asOf: m.meta.registry.asOf, peopleMonth: m.meta.people.month, kindName: () => '', placeName: r => r.name};
  const ctx = {...base, aha: null, summary: {count: 0, areaName: 'ชลบุรี', pop: 1, perCapita: 0}, register: registerSummary([]), ranking: [], metric: 'count', nouns: {child: 'อำเภอ'}, kindMix: []};
  const withTrend = renderOverview({...ctx, trend: {html, source: trendSource(doc)}});
  assert.match(text(withTrend), /บริบทของพื้นที่: คนในทะเบียนราษฎรรายเดือน คน · ไม่ใช่จำนวนลูกค้า/);
  assert.match(withTrend, /id="ctx-trend"/);
  assert.equal((withTrend.match(/class="hint panel-foot"/g) || []).length, 1, 'one foot line');
  assert.match(text(withTrend), /ขอบเขตจังหวัดและอำเภอของ CityMETER · คนในทะเบียนราษฎรรายเดือน: ทะเบียนราษฎร/, 'the file’s source joins the foot line');
  assert.ok(withTrend.indexOf('trend-section') < withTrend.indexOf('panel-foot'));
  const bare = renderOverview(ctx);
  assert.doesNotMatch(bare, /trend-section/, 'no file, no section');
  assert.equal((bare.match(/class="hint panel-foot"/g) || []).length, 1);
  const district = renderDistrict(buildDistrictProfile(m, m.rows, m.districtByCode.get('2001').index), {...base, trend: {html: trendBlocks(doc, 'CBI/D/2001', {nameOf}), source: trendSource(doc)}});
  assert.match(district, /id="ctx-trend"/);
  assert.equal((district.match(/class="hint panel-foot"/g) || []).length, 1);
  // The page loads the file by URL, says so once when it fails, and offers nothing where the site does not carry it.
  const app = readText('js/app.js');
  assert.match(app, /fetchJSON\(file, \{timeout: 90000\}\)/);
  assert.match(app, /if \(e\?\.status !== 404\) partial\('trend'\)/);
  assert.match(readText('js/trend-view.js'), /from '\.\/shell\/trend\.js'/);
  assert.match(readText('index.html'), /trend\.css\?v=/);
  assert.ok(!readText('js/trend-view.js').includes('landometer.com'), 'nothing is read from production');
});
