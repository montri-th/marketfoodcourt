/**
 * The reading panel (js/panel.js): pure HTML strings. What is tested is what the reader is told — the two opening
 * figures, the register's status of the listings, each listing's own status, and one provenance line per view.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel, text} from './helpers.js';
import {renderOverview, renderDistrict, renderPlace, renderFilterChips, registerFigures, metricTile, kindBars, metricSwitch, footLine, thaiDate, link, esc, num, countPill} from '../js/panel.js';
import {filterRows, inTotals, registerSummary, subjectOf, COHORT_CHIPS} from '../js/model.js';
import {NO_SELECTION, areaRows, buildAha, summarizeChildren, rankChildren, levelNouns, currentArea} from '../js/hierarchy.js';
import {kindMix, buildDistrictProfile, buildPlaceDetail, byName} from '../js/profile-model.js';

const m = realModel();
const base = {asOf: m.meta.registry.asOf, peopleMonth: m.meta.people.month, kindName: r => m.kindById.get(r.kind).th, placeName: r => r.name, otherName: r => r.nameEn};

/** The overview's context as js/app.js builds it, for a selection and filters. */
function overviewCtx(sel = NO_SELECTION, filters = {}, extra = {}) {
  const filtered = filterRows(m.rows, filters), totals = inTotals(filtered), scope = areaRows(filtered, sel);
  const aha = buildAha(m, totals, sel), nouns = levelNouns(m, sel), area = currentArea(m, sel), count = areaRows(totals, sel).length;
  const unplaced = scope.filter(r => (sel.province < 0 ? r.p < 0 : r.d < 0));
  return {...base, aha, focusMode: 'auto', focusNames: [], metric: 'count', subject: subjectOf(filters.cohort || ''),
    summary: {count, pop: area.pop, perCapita: (count / area.pop) * 1e4, areaName: nouns.areaName, withPlaces: aha.withPlaces, childCount: aha.children.length, focusCount: aha.topCount},
    register: registerSummary(scope),
    unplaced: unplaced.length ? {total: unplaced.length, title: sel.province < 0 ? 'รายการที่ยังไม่ระบุจังหวัด' : 'รายการที่ยังไม่อยู่ในอำเภอใด', rows: [...unplaced].sort(byName).slice(0, 8)} : null,
    ranking: rankChildren(summarizeChildren(m, totals, sel), 'count'), nouns: {...nouns, childPictogram: 'province'}, kindMix: kindMix(m, areaRows(totals, sel)), trend: null, ...extra};
}

test('the country opens with the two figures of the register, then the finding about its listings', () => {
  const html = renderOverview(overviewCtx()), words = text(html);
  assert.ok(html.indexOf('register-figures') < html.indexOf('class="aha'), 'the figures stand before the finding');
  assert.match(words, /^4,361 รายการในทะเบียนวิจัย 4,084 ผ่านกฎนับของทะเบียน/);
  assert.match(words, /อีก 277 รายการรอตรวจ · รายการคือข้อมูลจากแหล่งที่ทะเบียนเก็บไว้ ยังไม่ได้ตรวจหน้างาน/);
  assert.match(words, /ข้อค้นพบแรก 20% ของรายการในทะเบียนวิจัยอยู่ใน 3 จังหวัดนี้ ซึ่งมีคนแค่ 13% ของประเทศ/);
  assert.match(words, /กรุงเทพมหานคร · เชียงใหม่ · ชลบุรี 865 จาก 4,346 รายการ/);
  assert.doesNotMatch(words, /ของตลาดและศูนย์อาหารอยู่ใน|ประเทศไทยมี/, 'never a claim about every market');
  // The register's own status of the listings, each line a filter.
  assert.match(words, /สถานะในทะเบียนวิจัย 4,361 รายการ ผ่านกฎนับ 4,084 รอตรวจ: ยังไม่มีจุดอ้างอิง 262 รอตรวจ: อาจซ้ำกับรายการอื่น ไม่รวมในยอดของพื้นที่ 11 รอตรวจ: เป็นพื้นที่ย่อยของสถานที่อื่น ไม่รวมในยอดของพื้นที่ 3 รอตรวจ: เป็นกลุ่มของหลายสถานที่ ไม่รวมในยอดของพื้นที่ 1/);
  assert.match(words, /ยอดของพื้นที่ใช้ 4,346 รายการ: ไม่รวม 15 รายการที่อาจซ้ำหรือเป็นส่วนของรายการอื่น/);
  assert.match(words, /ในจำนวนนี้ 25 รายการยังไม่ระบุจังหวัด จึงอยู่ในยอดของประเทศเท่านั้น/);
  assert.deepEqual([...html.matchAll(/data-action="set-cohort" data-value="([^"]+)"/g)].map(x => x[1]), ['counted', 'no_reference_point', 'duplicate_hold', 'component', 'context']);
  // The listings on no province are listed here, each with its status.
  assert.match(words, /รายการที่ยังไม่ระบุจังหวัด 25 รายการ/);
  assert.match(words, /อีก 25 รายการยังระบุจังหวัดไม่ได้ ดูได้ในตาราง/);
  assert.match(words, /จังหวัดที่มีรายการในทะเบียนวิจัยมากที่สุด พบใน 77 จาก 77 จังหวัด/);
  assert.equal((html.match(/class="hint panel-foot"/g) || []).length, 1, 'one provenance line');
  assert.match(words, /CityMETER Market and Food Court · ทะเบียนวิจัยสถานที่ค้าปลีกของ CityMETER ณ 14 ธ\.ค\. 2569 · คนในทะเบียนราษฎร พ\.ย\. 2569 · ขอบเขตจังหวัดและอำเภอของ CityMETER$/, 'dataset · source · date · boundary');
});

test('a province: its own two figures, and the listings without a point listed because no district holds them', () => {
  const sel = {province: m.provinceByAbbr.get('CBI').index, district: -1};
  const words = text(renderOverview(overviewCtx(sel)));
  assert.match(words, /^185 รายการในทะเบียนวิจัย 168 ผ่านกฎนับของทะเบียน/);
  assert.match(words, /อีก 17 รายการรอตรวจ/);
  assert.match(words, /72% ของรายการในทะเบียนวิจัยของชลบุรีอยู่ใน 3 อำเภอนี้/);
  assert.match(words, /รายการที่ยังไม่อยู่ในอำเภอใด 17 รายการ/);
  assert.match(words, /รอตรวจ: ยังไม่มีจุดอ้างอิง/);
  assert.match(words, /อีก 17 รายการยังระบุอำเภอไม่ได้ ดูได้ในตาราง/);
});

test('under a count-status filter the words follow the rows in view', () => {
  const counted = text(renderOverview(overviewCtx(NO_SELECTION, {cohort: 'counted'})));
  assert.match(counted, /^4,084 รายการในทะเบียนวิจัย 4,084 ผ่านกฎนับของทะเบียน/);
  assert.match(counted, /ทุกรายการผ่านกฎนับ/);
  assert.match(counted, /ของรายการที่ผ่านกฎนับอยู่ใน 3 จังหวัดนี้/);
  const waiting = text(renderOverview(overviewCtx(NO_SELECTION, {cohort: 'waiting'})));
  assert.match(waiting, /^277 รายการในทะเบียนวิจัย 0 ผ่านกฎนับของทะเบียน/);
  assert.match(waiting, /ทั้ง 277 รายการรอตรวจ/);
  assert.match(waiting, /ของรายการที่รอตรวจอยู่ใน 3 จังหวัดนี้/);
  // Possible duplicates alone: listed, and no area total, no finding and no ranking is made of them.
  const dup = renderOverview(overviewCtx(NO_SELECTION, {cohort: 'duplicate_hold'}));
  assert.match(text(dup), /ข้อค้นพบแรก 11 รายการ ไม่มีรายการที่อยู่ในยอดของพื้นที่ตามตัวกรองนี้/);
  assert.doesNotMatch(dup, /rank-list/);
  const none = renderOverview(overviewCtx(NO_SELECTION, {search: 'zzzz-none'}));
  assert.match(text(none), /ไม่พบรายการตามตัวกรองนี้/);
  assert.match(none, /data-action="clear-filter" data-id="all"/);
  assert.doesNotMatch(none, /register-figures/);
});

test('a district: the same two figures, every listing with its status, its place in the province', () => {
  const p = buildDistrictProfile(m, m.rows, m.districtByCode.get('5001').index);
  const html = renderDistrict(p, base), words = text(html);
  assert.match(words, /อำเภอ · อันดับ 1 จาก 25 ในเชียงใหม่ อำเภอเมืองเชียงใหม่ เชียงใหม่ 85 รายการในทะเบียนวิจัย 83 ผ่านกฎนับของทะเบียน/);
  assert.match(words, /อีก 2 รายการรอตรวจ/);
  assert.match(words, /รายการในทะเบียนวิจัยในพื้นที่นี้ 85 รายการ/);
  assert.equal((html.match(/class="place-row"/g) || []).length, 12, 'the first twelve, the rest in the table');
  assert.match(words, /ดูทั้ง 85 รายการในตาราง/);
  assert.equal((html.match(/class="count-status/g) || []).length, 12, 'every listing in the list carries its status');
  assert.match(words, /จำนวนรายการต่อคนมากกว่าค่าเฉลี่ยของเชียงใหม่/);
  assert.match(words, /รหัสอำเภอ 5001 · ขอบเขตอำเภอของกรมแผนที่ทหาร ปี 2562 ตามที่ CityMETER ใช้/);
  assert.equal((html.match(/class="hint panel-foot"/g) || []).length, 1);
  assert.equal(renderDistrict(null), '');
});

test('one listing: count status first, the opening status by source, the point as a reference point, the source', () => {
  const counted = m.rowByKey.get('SC-000383');
  const html = renderPlace(buildPlaceDetail(m, counted, m.rows), {...base, production: 'https://landometer.com/v3/citymeter/BKK/D/1030'});
  const words = text(html);
  assert.ok(html.indexOf('count-pill') < html.indexOf('tone-neutral'), 'the count status stands before the opening status');
  assert.match(html, /<span class="status-pill count-pill is-counted">ผ่านกฎนับ<\/span>/);
  assert.match(words, /จุดบนแผนที่ 13\.\d{5}, 100\.\d{5} จุดอ้างอิงที่ทะเบียนวิจัยเลือก · ยังไม่ได้ตรวจหน้างาน · ไม่ใช่ทางเข้า/);
  assert.match(words, /สถานะการนับ ผ่านกฎนับ ผ่านกฎตลาดของทะเบียน/);
  assert.match(words, /รหัสสถานที่ SC-000383/);
  assert.match(html, /<p class="subtle place-en" translate="no">Talat Pla Lan Re<\/p>/, 'the name in the other language stays as its source writes it');
  // A listing without a point: its province, the district its row writes as the registry's words, no coordinates.
  const noPoint = m.rows.find(r => r.reason === 'no_reference_point' && r.dLabel && r.source);
  const n = renderPlace(buildPlaceDetail(m, noPoint, m.rows), base);
  assert.match(n, /<span class="status-pill count-pill tone-pending">รอตรวจ: ยังไม่มีจุดอ้างอิง<\/span>/);
  assert.match(text(n), new RegExp(`ทะเบียนเขียนว่าอยู่ (อำเภอ|เขต)${noPoint.dLabel} ยังไม่มีจุดอ้างอิง จึงยังไม่นับเข้า(อำเภอ|เขต)`));
  assert.match(text(n), /จุดบนแผนที่ ยังไม่มีจุดอ้างอิง/);
  assert.match(n, /<a class="source-link" href="https:\/\/[^"]+" target="_blank" rel="noopener">แหล่งที่ทะเบียนอ้าง<\/a>/);
  assert.doesNotMatch(n, /data-number">\d+\.\d{5},/);
  // A point outside the province the row names is said, not drawn.
  const conflict = m.rows.find(r => r.flags & 1 && r.dLabel);
  const c = text(renderPlace(buildPlaceDetail(m, conflict, m.rows), base));
  assert.match(c, /จุดของทะเบียนอยู่คนละจังหวัดกับที่แถวระบุ จึงไม่แสดงบนแผนที่/);
  assert.match(c, new RegExp(`ทะเบียนเขียนว่าอยู่ (อำเภอ|เขต)${conflict.dLabel} จุดของทะเบียนอยู่คนละจังหวัด จึงยังไม่นับเข้า(อำเภอ|เขต)`), 'and the reason no district counts it is the point, not a missing point');
  assert.doesNotMatch(c, /ยังไม่มีจุดอ้างอิง จึง/);
  // A source whose link is withheld is named by its site, with the reason and without a link.
  const siteOnly = m.rows.find(r => r.sourceSite);
  const s = renderPlace(buildPlaceDetail(m, siteOnly, m.rows), base);
  assert.match(s, new RegExp(`<span class="source-site" translate="no">${siteOnly.sourceSite.replaceAll('.', '\\.')}</span>`));
  assert.match(text(s), /ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ/);
  assert.doesNotMatch(s, /class="source-link"/);
  assert.equal(renderPlace(null), '');
});

test('small pieces: tiles, bars, the metric switch, chips, dates, links and escaping', () => {
  assert.match(metricTile(4361, 'รายการในทะเบียนวิจัย', 'store'), /<strong class="data-number">4,361<\/strong><span>รายการในทะเบียนวิจัย<\/span>/);
  assert.match(metricTile(null, 'ประชากร', 'population'), /—/, 'missing is a dash, never zero');
  assert.match(kindBars([]), /ไม่มีรายการในตัวกรองนี้/);
  assert.match(kindBars(kindMix(m, inTotals(m.rows))), /aria-label="ชนิด \(รายการ\)"/);
  assert.match(metricSwitch('capita'), /data-value="capita" aria-pressed="true">ต่อ 1 หมื่นคน</);
  assert.match(metricSwitch('count'), /data-value="count" aria-pressed="true">จำนวนรายการ</);
  assert.equal(renderFilterChips({search: '', kind: '', cohort: ''}, {kind: {}, cohort: {}}), '');
  const chips = renderFilterChips({search: 'นัด', kind: 'periodic', cohort: 'no_reference_point'}, {kind: {periodic: 'ตลาดนัด'}, cohort: COHORT_CHIPS});
  assert.match(text(chips), /ค้นหา “นัด” × ตลาดนัด × รอตรวจ: ยังไม่มีจุดอ้างอิง × ล้างทั้งหมด/);
  assert.equal(thaiDate('2026-12-14'), '14 ธ.ค. 2569'); assert.equal(thaiDate('2026-11'), 'พ.ย. 2569'); assert.equal(thaiDate(''), '');
  assert.equal(link('http://example.org', 'x'), ''); assert.equal(link('javascript:1', 'x'), '');
  assert.equal(esc('<b>"&\'</b>'), '&lt;b&gt;&quot;&amp;&#39;&lt;/b&gt;');
  assert.equal(num(4361), '4,361'); assert.equal(num(null), '—');
  assert.match(countPill({counted: false, reason: 'component'}), /tone-pending">รอตรวจ: เป็นพื้นที่ย่อยของสถานที่อื่น</);
  assert.match(footLine({asOf: '2026-12-14', peopleMonth: '2026-11', trend: {html: '<p>x</p>', source: 'ที่มาของกราฟ'}}), / · ที่มาของกราฟ<\/p>$/);
  // A name with markup in it is escaped wherever it is written.
  const evil = {...m.rows[0], name: '<img src=x onerror=1>', nameEn: ''};
  assert.doesNotMatch(renderPlace(buildPlaceDetail(m, evil, m.rows), base), /<img src=x/);
});
