/**
 * English (js/lang-en.js on citymeter-shell's js/shell/i18n.js): Thai is the source text and the English page is
 * translated from it in the browser. Here the same dictionary is run without a browser over the text of index.html and
 * of the panel's views, so that a Thai phrase added to the page without its English fails `npm test`. Names of places
 * are not translated: they read the English their own source carries or stay as written.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {realModel, readText} from './helpers.js';
import {registerDictionary, registerNames, keepThai, translate, languagesOf} from '../js/shell/i18n.js';
import EN from '../js/lang-en.js';
import {renderOverview, renderDistrict, renderPlace, renderFilterChips} from '../js/panel.js';
import {filterRows, inTotals, registerSummary, subjectOf, COHORTS, COHORT_CHIPS, countLabel} from '../js/model.js';
import {KINDS, STATUS, POINT_KIND, BASIS, WAIT_REASON, TYPE_LABELS, UNVERIFIED_LABEL} from '../js/dataset.js';
import {NO_SELECTION, areaRows, buildAha, summarizeChildren, rankChildren, levelNouns, currentArea} from '../js/hierarchy.js';
import {kindMix, buildDistrictProfile, buildPlaceDetail, byName} from '../js/profile-model.js';

const m = realModel();
registerDictionary(EN);
registerNames([...m.provinces, ...m.districts].map(a => [a.name, a.nameEn]).filter(([th, en]) => th && en));
keepThai(m.rows.map(r => r.name));
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E4E]/;
const names = new Set(m.rows.map(r => r.name));
const unescape = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** The Thai texts a reader meets in an HTML string: text nodes and the attributes a screen reader speaks. */
function thaiTexts(html) {
  const out = new Set();
  const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<([a-z0-9]+)[^>]*translate="no"[^>]*>[^<]*<\/\1>/g, '');
  for (const x of visible.matchAll(/>([^<]+)</g)) { const t = unescape(x[1]).replace(/\s+/g, ' ').trim(); if (THAI.test(t)) out.add(t); }
  for (const x of visible.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]+)"/g)) if (THAI.test(x[1])) out.add(unescape(x[1]));
  return [...out].filter(t => !names.has(t));
}
function untranslated(html) {
  return thaiTexts(html).filter(t => { const en = translate(t); return en == null || THAI.test(en); });
}

test('the page declares Thai and English, and every Thai text of index.html has its English', () => {
  const html = readText('index.html');
  assert.match(html, /<meta name="citymeter:languages" content="th en">/);
  assert.match(html, /<html lang="th">/, 'Thai is the source text');
  assert.deepEqual(untranslated(html.slice(html.indexOf('<body>'))), []);
  assert.ok(thaiTexts(html.slice(html.indexOf('<body>'))).length > 60);
  // The words the page head carries for other sites.
  for (const tag of [/<meta name="description" content="([^"]*)"/, /<meta property="og:description" content="([^"]*)"/]) assert.ok(translate(html.match(tag)[1]), 'the description has its English');
});

test('every word of the dataset’s vocabulary has its English', () => {
  const words = [...KINDS.flatMap(k => [k.th, k.short]), ...Object.values(STATUS).map(s => s[0]), ...Object.values(POINT_KIND), ...Object.values(BASIS),
    ...Object.values(WAIT_REASON), ...Object.values(TYPE_LABELS), ...Object.values(COHORTS), ...Object.values(COHORT_CHIPS), UNVERIFIED_LABEL,
    subjectOf(''), subjectOf('counted'), subjectOf('waiting'), 'ผ่านกฎตลาดของทะเบียน', 'ผ่านกฎศูนย์อาหารของทะเบียน'];
  for (const th of words) { const en = translate(th); assert.ok(en && !THAI.test(en), `${th} → ${en}`); }
  for (const r of m.rows.slice(0, 400)) assert.ok(!THAI.test(translate(countLabel(r))), countLabel(r));
  assert.equal(translate('รอตรวจ: ยังไม่มีจุดอ้างอิง'), 'Waits for a check: no reference point yet');
  assert.equal(translate('4,361 รายการ'), '4,361 listings'); assert.equal(translate('1 รายการ'), '1 listing');
  assert.equal(translate('อีก 277 รายการรอตรวจ'), '277 more listings wait for a check');
  assert.equal(translate('ของรายการในทะเบียนวิจัยอยู่ใน 3 จังหวัดนี้'), 'of the listings in the research register are in these 3 provinces');
  assert.equal(translate('20% ของรายการอยู่ใน 3 จังหวัดนี้'), '20% of the listings are in these 3 provinces');
});

/** The overview as js/app.js builds it. */
function overview(sel, filters = {}) {
  const filtered = filterRows(m.rows, filters), totals = inTotals(filtered), scope = areaRows(filtered, sel);
  const aha = buildAha(m, totals, sel), nouns = levelNouns(m, sel), area = currentArea(m, sel), count = areaRows(totals, sel).length;
  const unplaced = scope.filter(r => (sel.province < 0 ? r.p < 0 : r.d < 0));
  const ranked = rankChildren(summarizeChildren(m, totals, sel), 'count');
  return renderOverview({asOf: m.meta.registry.asOf, peopleMonth: m.meta.people.month, kindName: r => m.kindById.get(r.kind).th, placeName: r => r.name, otherName: r => r.nameEn,
    aha, focusMode: 'auto', focusNames: [], metric: 'count', subject: subjectOf(filters.cohort || ''),
    summary: {count, pop: area.pop, perCapita: (count / area.pop) * 1e4, areaName: nouns.areaName, withPlaces: aha.withPlaces, childCount: aha.children.length, focusCount: 1},
    register: registerSummary(scope),
    unplaced: unplaced.length ? {total: unplaced.length, title: sel.province < 0 ? 'รายการที่ยังไม่ระบุจังหวัด' : `รายการที่ยังไม่อยู่ใน${nouns.child}ใด`, rows: [...unplaced].sort(byName).slice(0, 8)} : null,
    ranking: ranked, nouns: {...nouns, childPictogram: 'province'}, kindMix: kindMix(m, areaRows(totals, sel)), trend: null});
}

test('the panel’s views read in English: the country, provinces, a district and listings of every status', () => {
  const base = {asOf: m.meta.registry.asOf, peopleMonth: m.meta.people.month, kindName: r => m.kindById.get(r.kind).th, placeName: r => r.name, otherName: r => r.nameEn};
  const views = {
    country: overview(NO_SELECTION),
    'country, counted': overview(NO_SELECTION, {cohort: 'counted'}),
    'country, waiting': overview(NO_SELECTION, {cohort: 'waiting'}),
    'country, possible duplicates': overview(NO_SELECTION, {cohort: 'duplicate_hold'}),
    'country, nothing found': overview(NO_SELECTION, {search: 'zzzz-none'}),
    'Chon Buri': overview({province: m.provinceByAbbr.get('CBI').index, district: -1}),
    Bangkok: overview({province: m.provinceByAbbr.get('BKK').index, district: -1}),
    'Mueang Chiang Mai': renderDistrict(buildDistrictProfile(m, m.rows, m.districtByCode.get('5001').index), base),
    'a Bangkok district': renderDistrict(buildDistrictProfile(m, m.rows, m.districtByCode.get('1030').index), base),
    chips: renderFilterChips({search: 'talat', kind: 'periodic', cohort: 'component'}, {kind: Object.fromEntries(KINDS.map(k => [k.id, k.th])), cohort: COHORT_CHIPS}),
  };
  // One listing of each count status, each point kind and each opening status the data holds.
  const one = new Map();
  for (const r of m.rows) for (const key of [`reason ${r.reason || 'counted'}`, `point ${r.point || 'none'}`, `status ${r.status}`, `basis ${r.basis}`, r.p < 0 ? 'no province' : '', r.flags & 1 ? 'conflict' : '', r.dLabel ? 'district as written' : '', r.sourceSite ? 'site named, link withheld' : ''])
    if (key && !one.has(key)) one.set(key, r);
  for (const [key, r] of one) views[`listing · ${key}`] = renderPlace(buildPlaceDetail(m, r, m.rows), {...base, production: 'https://landometer.com/v3/citymeter'});
  for (const [name, html] of Object.entries(views)) assert.deepEqual(untranslated(html), [], name);
  assert.ok(one.size >= 16, 'the listings cover every status the data holds');
});

test('the words js/app.js and the charts write themselves have their English', () => {
  const said = ['ประเทศไทย: 4,361 รายการ', 'เลือก Talat Pla Lan Re', 'แสดงจำนวนรายการต่อประชากร 10,000 คน', 'แสดงจำนวนรายการ', '813 จุดในโฟกัส', '4,361 รายการตามตัวกรอง', '5 รายการในจอ', 'ชื่อ 5/120',
    '4,346 รายการในยอดของประเทศไทย', '185 รายการในยอดของชลบุรี', '12 รายการในยอดของเขตบางรัก', 'เปรียบเทียบจังหวัด', 'เปรียบเทียบอำเภอ', 'จังหวัด · จำนวนรายการ', 'อำเภอ · รายการต่อประชากร 10,000 คน', 'ยังไม่ระบุจังหวัด', 'จุดอยู่นอกจังหวัดของแถว ไม่แสดง',
    'ไม่รวมในยอดของพื้นที่', 'ไม่แสดงลิงก์', 'ทะเบียนเขียนว่าอยู่', 'เชียงใหม่: 198 รายการ กดเพื่อดูพื้นที่นี้', 'เชียงใหม่: 1.1 รายการต่อ 1 หมื่นคน กดเพื่อดูพื้นที่นี้', 'เชียงใหม่: ไม่มีข้อมูลประชากร กดเพื่อดูพื้นที่นี้',
    '77 จังหวัด · รายการต่อประชากร 10,000 คน · สีเดียวกับแผนที่', '77 จังหวัดที่พบ · ส่วนแบ่งของจำนวนรายการเทียบส่วนแบ่งประชากร', 'อันดับ 1 กรุงเทพมหานคร: 482 รายการ (11.1% ของทั้งหมด, ประชากร 8.3%) กดเพื่อดูพื้นที่นี้',
    'อันดับ 2 เชียงใหม่: 1.1 ต่อ 1 หมื่นคน, 198 รายการ', 'กรุงเทพมหานคร × ตลาดสดและตลาดในอาคาร: 12 รายการ กดเพื่อดูพื้นที่นี้', '12/50 เขต × 4 ชนิด · ตัวเลข = รายการ · สีเข้ม = มากกว่า',
    'ระดับสี (จำนวนรายการในช่อง ไล่ 41 ขั้นตามลำดับค่า):', 'ไล่สี 41 ขั้นของ LDS ตามลำดับค่า: น้อยสุด 11 · ค่ากลาง 37 · มากสุด 482 รายการ', 'จังหวัดที่ไม่มีข้อมูลประชากร จึงไม่คิดจำนวนต่อคน',
    'ไม่มีจังหวัดที่พบรายการในตัวกรองนี้', 'รายการที่ยังไม่อยู่ในอำเภอใด', 'รายการที่ยังไม่อยู่ในเขตใด', 'กำลังสำรวจ 2 จังหวัด', 'โฟกัส', 'ตลาดและศูนย์อาหาร ประเทศไทย', 'ตลาดและศูนย์อาหาร อำเภอเมืองเชียงใหม่',
    'โหลดข้อมูลตลาดและศูนย์อาหารไม่สำเร็จ กรุณาลองอีกครั้ง', 'โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้', 'ลองโหลดแผนที่ใหม่', 'ไม่พบรายการตามตัวกรอง', 'ตำแหน่งยังไม่ยืนยัน'];
  for (const th of said) { const en = translate(th); assert.ok(en && !THAI.test(en), `${th} → ${en}`); }
  assert.deepEqual(languagesOf({querySelector: () => ({getAttribute: () => 'th en'})}), ['th', 'en']);
});
