/**
 * Reading panel views as HTML strings. Pure: no DOM access, no map.
 *
 * Every actionable element carries data-action (and data-id / data-value) and the app binds one delegated click
 * handler. Actions:
 *   select-area (data-level, data-index) · select-place · filter-kind · set-cohort · back · explore-top · clear-focus
 *   open-charts · open-table · clear-filter · set-metric
 *
 * The page shows every listing of the research register (at the owner's request), so the words carry the honesty:
 * the unit is รายการ = one listing in the research register (a source observation, never a field-verified place); the
 * first two figures of every area are the listings and how many of them pass the registry's count rule; every
 * listing reads its count status (“ผ่านกฎนับ” or “รอตรวจ: <reason>”). An area total leaves out the listings the
 * registry holds as a possible duplicate, a sub-area or an aggregate of other rows, and says how many.
 * ประชากร = people in the civil register; ต่อ 1 หมื่นคน = listings per 10,000 people. Missing is never zero. Metric
 * tiles and section headings carry pictograms (js/navigation.js PICTOGRAM_CONTRACT); the text is the meaning.
 * English is js/lang-en.js, keyed by these words.
 */
import {safeURL, withNoun, districtNoun, countLabel} from './model.js';
import {formatMetric} from './scales.js';
import {DATASET, COUNT_STATUS, UNVERIFIED_LABEL} from './dataset.js';
import {buildingWords} from './shell/venue-campus.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const DEC1 = new Intl.NumberFormat('th-TH', {minimumFractionDigits: 1, maximumFractionDigits: 1});
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const num = n => (Number.isFinite(n) ? NUMBER.format(n) : '—');
const pct = n => `${NUMBER.format(Math.round(n))}%`;
const pop = n => (Number.isFinite(n) && n > 0 ? NUMBER.format(n) : '—');
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export function link(url, label, cls = 'source-link') {
  const u = safeURL(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(label)}</a>` : '';
}

/** 2026-12-14 → 14 ธ.ค. 2569 · 2026-11 → พ.ย. 2569 (Thai pages read the Buddhist era; the English page converts it). */
export function thaiDate(iso) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso || '');
  if (!m) return iso || '';
  return `${m[3] ? `${Number(m[3])} ` : ''}${MONTHS[Number(m[2]) - 1]} ${Number(m[1]) + 543}`;
}

export function statusPill(status) {
  if (!status) return '';
  return `<span class="status-pill tone-${esc(status.tone)}">${esc(status.label)}</span>`;
}
/** A listing's count status as a pill: it passes the count rule (plain), or it waits for a check (with the reason). */
export const countPill = r => `<span class="status-pill count-pill ${r.counted ? 'is-counted' : 'tone-pending'}">${esc(countLabel(r))}</span>`;

/** Metric tile with a pictogram (decorative); `display` overrides the formatted value. */
export function metricTile(value, label, kind = '', display = null) {
  return `<div class="metric${kind ? ` metric-${kind}` : ' metric-plain'}"><i class="metric-symbol pictogram pic-${esc(kind || 'plain')}" aria-hidden="true"></i><strong class="data-number">${esc(display ?? num(value))}</strong><span>${esc(label)}</span></div>`;
}
/** Section heading with a pictogram. */
export const heading = (kind, text, id = '') => `<h3${id ? ` id="${esc(id)}"` : ''}><i class="pictogram pic-${esc(kind)}" aria-hidden="true"></i>${esc(text)}</h3>`;

const areaButton = (a, label = a.name) => `<button type="button" class="link-button" data-action="select-area" data-level="${esc(a.level)}" data-index="${a.index}">${esc(label)}</button>`;
const swatch = kind => `<i class="category-swatch kind-${esc(kind)}" aria-hidden="true"></i>`;

/** Group bars (fixed legend order). */
export function kindBars(mix) {
  if (!mix.length) return '<p class="hint">ไม่มีรายการในตัวกรองนี้</p>';
  const max = Math.max(1, ...mix.map(t => t.count));
  return `<ul class="mix-list" aria-label="ชนิด (รายการ)">${mix.map(t => `
    <li><button type="button" class="mix-button" data-action="filter-kind" data-value="${esc(t.id)}" aria-label="${esc(t.th)} ${num(t.count)} รายการ (${pct(t.share * 100)}) กดเพื่อดูเฉพาะชนิดนี้">
      <span class="mix-label">${swatch(t.id)}${esc(t.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill kind-${esc(t.id)}" style="width:${Math.max(2, Math.round((t.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number" aria-hidden="true">${num(t.count)}<small>${pct(t.share * 100)}</small></span></button></li>`).join('')}</ul>`;
}

/** Metric switch (map + rankings): จำนวนรายการ | ต่อ 1 หมื่นคน. */
export function metricSwitch(metric) {
  return `<div class="metric-switch" role="group" aria-label="ตัวเลขบนแผนที่">
    <button type="button" data-action="set-metric" data-value="count" aria-pressed="${metric === 'count'}">จำนวนรายการ</button>
    <button type="button" data-action="set-metric" data-value="capita" aria-pressed="${metric === 'capita'}">ต่อ 1 หมื่นคน</button></div>`;
}

/** The name a listing reads under on this page (ctx.placeName: the registry's English name on an English page). */
const nameOf = (r, ctx) => (typeof ctx?.placeName === 'function' ? ctx.placeName(r) : r.name);
const kindOf = (r, ctx) => (typeof ctx?.kindName === 'function' ? ctx.kindName(r) : '');

/** One listing as a list row: its name, its group and its count status (every listing carries its status). */
function placeRow(r, ctx) {
  return `<li><button type="button" class="place-row" data-action="select-place" data-id="${esc(r.key)}">${swatch(r.kind)}<span class="place-name"><span>${esc(nameOf(r, ctx))}</span><small><span>${esc(kindOf(r, ctx))}</span> · <span class="count-status${r.counted ? '' : ' is-waiting'}">${esc(countLabel(r))}</span></small></span></button></li>`;
}

/**
 * The one provenance line of a screen: dataset · source and date · people and month · boundary, then the source of the
 * area context when it shows. ctx = {asOf, peopleMonth, trend}
 */
export function footLine(ctx) {
  const trend = ctx.trend?.html ? ` · ${esc(ctx.trend.source)}` : '';
  return `<p class="hint panel-foot">${esc(DATASET.footName)} · ทะเบียนวิจัยสถานที่ค้าปลีกของ CityMETER ณ ${esc(thaiDate(ctx.asOf))} · คนในทะเบียนราษฎร ${esc(thaiDate(ctx.peopleMonth))} · ขอบเขตจังหวัดและอำเภอของ CityMETER${trend}</p>`;
}

/** The area's context over time (js/trend-view.js composes the reading; its source joins the foot line). */
const trendSection = ctx => (ctx.trend?.html
  ? `<section class="panel-section trend-section" id="ctx-trend"><div class="section-heading">${heading('population', 'บริบทของพื้นที่: คนในทะเบียนราษฎรรายเดือน')}<span class="hint">คน · ไม่ใช่จำนวนลูกค้า</span></div>${ctx.trend.html}</section>`
  : '');

/**
 * The two figures every area opens with, side by side: the listings the research register holds there and how many of
 * them pass its count rule; then the people and the listings per 10,000 people. Under them one line says how many
 * wait for a check and what a listing is. reg = js/model.js registerSummary of the rows in view.
 */
export function registerFigures(reg, summary, {compact = false} = {}) {
  const waiting = !reg.waiting ? 'ทุกรายการผ่านกฎนับ' : reg.counted ? `อีก ${num(reg.waiting)} รายการรอตรวจ` : `ทั้ง ${num(reg.waiting)} รายการรอตรวจ`;
  return `<section class="register" aria-label="ตัวเลขของ${esc(summary.areaName)}"><div class="metrics register-figures${compact ? ' compact' : ''}">
    ${metricTile(reg.listed, 'รายการในทะเบียนวิจัย', 'store')}
    ${metricTile(reg.counted, 'ผ่านกฎนับของทะเบียน', 'type')}
    ${summary.people === false ? '' : `${metricTile(summary.pop, 'ประชากร', 'population', pop(summary.pop))}
    ${metricTile(summary.perCapita, 'ต่อ 1 หมื่นคน', 'capita', formatMetric(summary.perCapita, 'capita'))}`}
  </div>
  <p class="hint register-note">${waiting} · รายการคือข้อมูลจากแหล่งที่ทะเบียนเก็บไว้ ยังไม่ได้ตรวจหน้างาน</p></section>`;
}

/**
 * The register's own status of the listings in view: those that pass the count rule, then those that wait, by the
 * registry's reason. Each line filters the page to it; a reason whose listings stay out of area totals says so.
 */
function statusSection(ctx) {
  const reg = ctx.register;
  if (!reg?.listed) return '';
  const line = (value, label, count, note = '') => `<li><button type="button" class="status-row" data-action="set-cohort" data-value="${esc(value)}" aria-label="${esc(label)} ${num(count)} รายการ กดเพื่อดูเฉพาะรายการนี้">
      <span class="status-label">${esc(label)}${note ? `<small>${esc(note)}</small>` : ''}</span><b class="data-number">${num(count)}</b></button></li>`;
  const rows = [reg.counted ? line('counted', COUNT_STATUS.counted, reg.counted) : '',
    ...reg.reasons.map(x => line(x.reason, `${COUNT_STATUS.waiting}: ${x.label}`, x.count, x.inTotals ? '' : 'ไม่รวมในยอดของพื้นที่'))].join('');
  // What an area total uses, when it leaves a listing out, and the listings that name no province.
  const held = reg.outOfTotals ? `<p class="hint status-note">ยอดของพื้นที่ใช้ ${num(reg.inTotals)} รายการ: ไม่รวม ${num(reg.outOfTotals)} รายการที่อาจซ้ำหรือเป็นส่วนของรายการอื่น</p>` : '';
  const noProvince = reg.noProvince ? `<p class="hint status-note">ในจำนวนนี้ ${num(reg.noProvince)} รายการยังไม่ระบุจังหวัด จึงอยู่ในยอดของประเทศเท่านั้น</p>` : '';
  return `<section class="panel-section status-section" aria-labelledby="status-title"><div class="section-heading">${heading('type', 'สถานะในทะเบียนวิจัย', 'status-title')}<span class="hint">${num(reg.listed)} รายการ</span></div>
    <ul class="status-list">${rows}</ul>${held}${noProvince}</section>`;
}

/**
 * The listings of the area that stand in none of its children: a row without a reference point (no district), or a row
 * whose registry row names no province (the country only). They are on no map, so the panel lists them.
 * ctx.unplaced = {rows, total, title, more}
 */
function unplacedSection(ctx) {
  const u = ctx.unplaced;
  if (!u?.total) return '';
  return `<section class="panel-section unplaced-section"><div class="section-heading">${heading('store', u.title)}<span class="hint">${num(u.total)} รายการ</span></div>
    <ul class="place-list">${u.rows.map(r => placeRow(r, ctx)).join('')}</ul>
    ${u.total > u.rows.length ? '<button type="button" class="btn quiet more" data-action="open-table">ดูรายการในตาราง</button>' : ''}</section>`;
}

/* ---------- Overview (country · province) ---------- */

/**
 * ctx = {aha, focusMode ('auto'|'explicit'|'none'), focusNames, metric, summary {count, withPlaces, childCount, pop,
 *        perCapita, areaName, focusCount}, register (js/model.js registerSummary of the listings in view),
 *        ranking [{area,index,level,name,count,perCapita,fill}], kindMix, unplaced {rows,total,title},
 *        nouns {child, area, areaName, childPictogram}, asOf, peopleMonth, trend, placeName(row), otherName(row), kindName(row),
 *        subject (what the rows are under the count-status filter on view: js/model.js SUBJECTS)}
 * `summary.count` and every share count the listings that enter area totals.
 */
export function renderOverview(ctx) {
  const {aha, focusMode = 'auto', metric, summary, ranking = [], nouns, register} = ctx;
  const subject = ctx.subject || 'รายการในทะเบียนวิจัย';
  let ahaHTML;
  if (!register?.listed) {
    ahaHTML = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p><h2>ไม่พบรายการตามตัวกรองนี้</h2>
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">ล้างตัวกรอง</button></div></section>`;
  } else if (aha && aha.top.length) {
    const k = aha.top.length;
    const where = aha.level === 'country' ? '' : `ของ${esc(aha.nouns.areaName)}`;
    const childThis = `${esc(aha.nouns.child)}นี้`;
    const headline = `ของ${esc(subject)}${where}อยู่ใน${k > 1 ? ` ${num(k)} ` : ''}${childThis}`;
    const compare = aha.popShare == null
      ? `<p class="aha-compare">ยังไม่มีข้อมูลประชากรครบ${esc(withNoun('ทุก', aha.nouns.child))} จึงไม่เทียบกับจำนวนคน</p>`
      : `<p class="aha-compare">ซึ่งมีคน${aha.comparison === 'less' ? 'แค่' : ''} <strong class="data-number">${pct(aha.popShare)}</strong> ของ${esc(aha.nouns.area)}</p>`;
    const bars = aha.popShare == null ? '' : `<div class="aha-bars" aria-hidden="true">
        <span class="aha-bar"><span class="aha-bar-label">รายการ</span><span class="aha-bar-track"><span class="aha-bar-fill stores" style="width:${Math.max(2, aha.share)}%"></span></span><b class="data-number">${pct(aha.share)}</b></span>
        <span class="aha-bar"><span class="aha-bar-label">คน</span><span class="aha-bar-track"><span class="aha-bar-fill people" style="width:${Math.max(2, aha.popShare)}%"></span></span><b class="data-number">${pct(aha.popShare)}</b></span></div>`;
    const names = aha.top.map(t => areaButton(t.area, t.name)).join(' · ');
    const toggle = focusMode === 'none'
      ? `<button type="button" data-action="explore-top" class="btn primary">โฟกัส ${num(k)} ${childThis}</button>`
      : `<button type="button" data-action="clear-focus" class="btn">${esc(withNoun('ดูทุก', aha.nouns.child))}</button>`;
    if (focusMode === 'explicit') {
      ahaHTML = `<section class="aha is-focused" aria-label="ข้อค้นพบ"><p class="eyebrow">กำลังสำรวจ ${num(ctx.focusNames.length)} ${esc(aha.nouns.child)}</p>
        <h2>${ctx.focusNames.map(a => areaButton(a.area, a.name)).join(' · ')}</h2>
        <p class="aha-copy"><strong class="data-number">${num(summary.focusCount)}</strong> รายการ</p>
        <div class="aha-actions">${toggle}<button type="button" data-action="open-charts" class="btn quiet">${esc(withNoun('เปรียบเทียบ', aha.nouns.child))}</button></div></section>`;
    } else {
      ahaHTML = `<section class="aha${focusMode === 'auto' ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p>
        <h2><span class="aha-number data-number">${pct(aha.share)}</span><span class="aha-headline">${headline}</span></h2>
        ${compare}${bars}
        <p class="aha-copy">${names}<br><strong class="data-number">${num(aha.topCount)}</strong> จาก ${num(aha.total)} รายการ</p>
        <div class="aha-actions">${toggle}<button type="button" data-action="open-charts" class="btn quiet">${esc(withNoun('เปรียบเทียบ', aha.nouns.child))}</button></div></section>`;
    }
  } else {
    // Listings in view, none of them in an area total (a filter on possible duplicates, a province where every listing waits).
    ahaHTML = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p><h2>${num(register.listed)} รายการ</h2>
      <p class="aha-copy">${summary.count ? `${esc(nouns.child) ? `ยังระบุ${esc(nouns.child)}ของรายการเหล่านี้ไม่ได้` : ''}` : 'ไม่มีรายการที่อยู่ในยอดของพื้นที่ตามตัวกรองนี้'}</p>
      <div class="aha-actions"><button type="button" class="btn" data-action="open-table">ดูรายการในตาราง</button></div></section>`;
  }
  const figures = register?.listed ? registerFigures(register, summary) : '';
  const rankTitle = metric === 'capita' ? `${nouns.child}ที่มี${subject}ต่อคนมากที่สุด` : `${nouns.child}ที่มี${subject}มากที่สุด`;
  const top = ranking.slice(0, 10);
  const max = Math.max(metric === 'capita' ? 0.1 : 1, ...top.map(a => (metric === 'capita' ? a.perCapita ?? 0 : a.count)));
  const unplaced = aha?.unplaced > 0 ? `<p class="hint rank-note">อีก ${num(aha.unplaced)} รายการยังระบุ${esc(nouns.child)}ไม่ได้ ดูได้ในตาราง</p>` : '';
  const rankList = top.length && summary.count ? `<section class="panel-section" aria-labelledby="rank-title">
    <div class="section-heading">${heading(nouns.childPictogram || 'area', rankTitle, 'rank-title')}<span class="hint">พบใน ${num(summary.withPlaces)} จาก ${num(summary.childCount)} ${esc(nouns.child)}</span></div>
    ${metricSwitch(metric)}
    <ol class="rank-list">${top.map((a, i) => {
      const value = metric === 'capita' ? a.perCapita : a.count;
      const shown = metric === 'capita' ? formatMetric(a.perCapita, 'capita') : num(a.count);
      return `<li><button type="button" class="rank-row${a.quiet ? ' is-quiet' : ''}" data-action="select-area" data-level="${esc(a.level)}" data-index="${a.index}"
        aria-label="อันดับ ${i + 1} ${esc(a.name)} ${num(a.count)} รายการ${a.perCapita == null ? '' : ` ${formatMetric(a.perCapita, 'capita')} ต่อ 1 หมื่นคน`}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(a.name)}<small>${metric === 'capita' ? `${num(a.count)} รายการ` : (a.perCapita == null ? 'ไม่มีข้อมูลประชากร' : `${formatMetric(a.perCapita, 'capita')} ต่อ 1 หมื่นคน`)}</small></span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${value == null ? 0 : Math.max(3, Math.round((value / max) * 100))}%;background:${esc(a.fill || 'var(--scale-count-3)')}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${esc(shown)}</span></button></li>`;
    }).join('')}</ol>
    ${ranking.length > top.length ? `<button type="button" class="btn quiet more" data-action="open-charts">ดูทั้ง ${num(ranking.length)} ${esc(nouns.child)}ในกราฟ</button>` : ''}
    ${unplaced}
  </section>` : '';
  const kinds = ctx.kindMix?.length ? `<section class="panel-section"><div class="section-heading">${heading('type', 'ชนิด')}<span class="hint">รายการ · สัดส่วน</span></div>${kindBars(ctx.kindMix)}</section>` : '';
  return `${figures}${ahaHTML}${statusSection(ctx)}${rankList}${unplacedSection(ctx)}${kinds}${trendSection(ctx)}${footLine(ctx)}`;
}

/* ---------- District (อำเภอ / เขต): the leaf of the hierarchy ---------- */

export function renderDistrict(p, ctx = {}) {
  if (!p) return '';
  const ins = p.insight;
  // `p.sub` (js/sublevel.js#subView): the same reading for a subdistrict, whose people the page does not know.
  const sub = p.sub || null, noun = sub ? sub.word : districtNoun(p.province);
  let compare = '';
  if (ins?.ratio != null && Number.isFinite(ins.ratio)) {
    const r = ins.ratio;
    const word = r >= 1.15 ? `มากกว่าค่าเฉลี่ยของ${esc(p.province.name)} ${DEC1.format(r)} เท่า` : r <= 0.87 ? `น้อยกว่าค่าเฉลี่ยของ${esc(p.province.name)} (${DEC1.format(r)} เท่า)` : `ใกล้ค่าเฉลี่ยของ${esc(p.province.name)}`;
    compare = `<p class="unit-compare">จำนวนรายการต่อคน${word}<small>${formatMetric(p.perCapita, 'capita')} เทียบ ${formatMetric(ins.provincePerCapita, 'capita')} ต่อ 1 หมื่นคน</small></p>`;
  } else if (!p.pop && !sub) compare = '<p class="unit-compare is-muted">ไม่มีข้อมูลประชากรของพื้นที่นี้ จึงไม่คิดจำนวนต่อคน</p>';
  const shown = p.places.slice(0, 12);
  const places = p.places.length ? `<section class="panel-section"><div class="section-heading">${heading('store', `${ctx.subject || 'รายการในทะเบียนวิจัย'}ในพื้นที่นี้`)}<span class="hint">${num(p.places.length)} รายการ</span></div>
    <ul class="place-list">${shown.map(r => placeRow(r, ctx)).join('')}</ul>
    ${p.places.length > shown.length ? `<button type="button" class="btn quiet more" data-action="open-table">ดูทั้ง ${num(p.places.length)} รายการในตาราง</button>` : ''}</section>`
    : '<section class="panel-section"><p class="hint">ไม่พบรายการตามตัวกรองนี้ในพื้นที่นี้</p></section>';
  const summary = {areaName: `${noun}${p.name}`, pop: p.pop, perCapita: p.perCapita, people: !sub};
  return `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${sub ? `<span>${esc(noun)}</span>${sub.rank ? ` · <span>${esc(sub.rank)}</span>` : ''}` : `${esc(noun)}${ins?.rank ? ` · อันดับ ${num(ins.rank)} จาก ${num(ins.siblings)} ใน${esc(p.province.name)}` : ''}`}</p>
      <h2>${esc(noun)}${esc(p.name)}</h2><p class="subtle">${sub ? `${areaButton(p.over, sub.over)} · ` : ''}${areaButton(p.province)}</p>
      ${p.register.listed ? registerFigures(p.register, summary, {compact: true}) : ''}
      ${sub?.note || ''}${compare}
      <div class="detail-actions"><button type="button" class="btn" data-action="open-table">ดูรายการ</button><button type="button" class="btn quiet" data-action="open-charts">เปรียบเทียบใน${esc(p.province.name)}</button></div>
    </section>${ctx.subareas || ''}
    ${places}
    ${statusSection({register: p.register})}
    ${p.kindMix.length ? `<section class="panel-section"><div class="section-heading">${heading('type', 'ชนิด')}<span class="hint">รายการ · สัดส่วน</span></div>${kindBars(p.kindMix)}</section>` : ''}
    ${trendSection(ctx)}
    <section class="panel-section boundary"><div class="section-heading"><h3>ขอบเขตพื้นที่</h3><span class="hint">${p.areaKm2 ? `${DEC1.format(p.areaKm2)} ตร.กม.` : ''}</span></div>
      <p class="subtle">${sub ? esc(sub.boundary) : `รหัส${esc(noun)} ${esc(p.district.code)} · ขอบเขตอำเภอของกรมแผนที่ทหาร ปี 2562 ตามที่ CityMETER ใช้`}</p>
      <p class="links">${link(sub ? sub.href : p.production, 'ดูพื้นที่นี้ใน CityMETER')}</p>
    </section>
    ${footLine(ctx)}`;
}

/* ---------- One listing (a market or a food court) ---------- */

/**
 * The line that says which building on the map is the open listing's, in the page's language: how it was found and how far
 * it is from the pin, in the words every demo uses (js/shell/venue-campus.js buildingWords). Pure.
 *   state       what the shared finder knows of the listing (stateOf); undefined while the map's tiles are not read
 *   unverified  the listing's point is one the registry has not selected · far: the map is not close enough to read buildings
 */
export function buildingLine(state, {lang = 'th', foodcourt = false, unverified = false, far = false, mapFailed = false} = {}) {
  const en = lang === 'en';
  if (mapFailed) return en ? 'The map did not load' : 'โหลดแผนที่ไม่สำเร็จ';
  if (!state) return far ? (en ? 'Zoom in to read the buildings of the map' : 'ซูมเข้าใกล้เพื่ออ่านอาคารจากแผนที่') : en ? 'Reading the buildings of the map…' : 'กำลังอ่านอาคารจากแผนที่…';
  const words = buildingWords(state, {lang, unit: foodcourt ? (en ? 'food court' : 'ศูนย์อาหาร') : en ? 'market' : 'ตลาด'});
  const more = state.complete === false ? (en ? ' · reading more of the map' : ' · กำลังอ่านแผนที่เพิ่ม') : '';
  const note = unverified && state.how !== 'none' ? (en ? ' · the pin’s position is not verified' : ' · ตำแหน่งหมุดยังไม่ยืนยัน') : '';
  return `${words}${more}${note}`;
}

export function renderPlace(d, ctx = {}) {
  if (!d) return '';
  const r = d.row;
  const noun = d.province ? districtNoun(d.province) : 'อำเภอ';
  // The district a listing without a drawn point writes: the registry's own words, shown and never counted, with the reason
  // no district counts it (no reference point yet, or a point in another province than the row's).
  const written = d.districtAsWritten ? `<br><span class="hint">ทะเบียนเขียนว่าอยู่ <span>${esc(noun)}${esc(d.districtAsWritten)}</span></span><br><span class="hint">${d.pointConflict ? 'จุดของทะเบียนอยู่คนละจังหวัด' : 'ยังไม่มีจุดอ้างอิง'} จึงยังไม่นับเข้า${esc(noun)}</span>` : '';
  const area = d.province
    ? `${[d.district ? areaButton(d.district, `${noun}${d.district.name}`) : '', areaButton(d.province)].filter(Boolean).join(' · ')}${written}`
    : '<span class="hint">ยังไม่ระบุจังหวัด</span>';
  const coords = d.located
    ? `<span class="data-number">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</span>${d.unverified ? ` <span class="status-pill tone-pending">${esc(UNVERIFIED_LABEL)}</span>` : ''}<br><span class="hint">${esc(d.pointLabel)} · ยังไม่ได้ตรวจหน้างาน · ไม่ใช่ทางเข้า</span>`
    : d.pointConflict ? '<span class="hint">จุดของทะเบียนอยู่คนละจังหวัดกับที่แถวระบุ จึงไม่แสดงบนแผนที่</span>'
      : '<span class="hint">ยังไม่มีจุดอ้างอิง</span>';
  const rule = `<span>${esc(d.countLabel)}</span>${d.inTotal ? '' : '<br><span class="hint">ไม่รวมในยอดของพื้นที่ เพราะอาจนับสถานที่เดียวกันซ้ำ</span>'}${d.basis ? `<br><span class="hint">${esc(d.basis)}</span>` : ''}`;
  // A source whose link's own text carries a contact detail is named by its site only (scripts/build-data.py link_contact).
  const source = link(r.source, 'แหล่งที่ทะเบียนอ้าง')
    || (r.sourceSite ? `<span class="source-site" translate="no">${esc(r.sourceSite)}</span><br><span class="hint">ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง</span><br><span class="hint">ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ</span>`
      : '<span class="hint">ทะเบียนยังไม่มีลิงก์แหล่งสาธารณะของรายการนี้</span>');
  const other = typeof ctx.otherName === 'function' ? ctx.otherName(r) : (r.nameEn || '');
  const nearbyTitle = d.district ? `รายการอื่นใน${noun}เดียวกัน` : '';
  const nearby = d.district ? `<section class="panel-section"><div class="section-heading">${heading('store', nearbyTitle)}<span class="hint">${num(d.nearby.length)} รายการ</span></div>
      ${d.nearby.length ? `<ul class="place-list">${d.nearby.slice(0, 10).map(s => placeRow(s, ctx)).join('')}</ul>` : '<p class="hint">ไม่มี</p>'}
      <div class="detail-actions">${d.nearby.length > 10 ? `<button type="button" class="btn quiet" data-action="select-area" data-level="district" data-index="${d.district.index}">ดูทั้ง${esc(noun)}</button>` : ''}<button type="button" class="btn quiet" data-action="filter-kind" data-value="${esc(r.kind)}">ดูเฉพาะชนิดนี้</button></div>
    </section>` : '';
  return `<section class="detail-head store">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${swatch(r.kind)} ${esc(d.kind?.th || '')}</p>
      <h2 class="place-title">${esc(nameOf(r, ctx))}</h2>
      ${other ? `<p class="subtle place-en" translate="no">${esc(other)}</p>` : ''}
      <p class="store-status">${countPill(r)}${statusPill(d.status)}</p>
      <dl class="facts">
        ${r.typeLabel ? `<dt>ชนิดในทะเบียน</dt><dd>${esc(r.typeLabel)}</dd>` : ''}
        <dt>พื้นที่</dt><dd>${area}</dd>
        <dt>จุดบนแผนที่</dt><dd>${coords}</dd>
        ${d.located ? `<dt>อาคารบนแผนที่</dt><dd><span id="place-building" data-i18n-skip aria-live="polite">${esc(ctx.building || '')}</span><br><span class="hint">อาคารจากแผนที่ฐาน ความสูงเป็นบริบท ไม่ใช่ค่าที่วัด</span></dd>` : ''}
        <dt>สถานะการนับ</dt><dd>${rule}</dd>
        <dt>แหล่งข้อมูล</dt><dd>${source}${r.checked ? `<br><span class="hint">ทะเบียนตรวจ ${esc(thaiDate(r.checked))}</span>` : ''}</dd>
        <dt>รหัสสถานที่</dt><dd><span class="data-number id-text">${esc(r.id)}</span></dd>
      </dl>
      ${ctx.production ? `<p class="links">${link(ctx.production, 'ดูพื้นที่นี้ใน CityMETER')}</p>` : ''}
    </section>
    ${nearby}
    ${footLine(ctx)}`;
}

/* ---------- Active filter chips ---------- */

export function renderFilterChips(values, labels) {
  const chips = [];
  const push = (key, text) => chips.push(`<li><button type="button" class="filter-chip" data-action="clear-filter" data-id="${esc(key)}" aria-label="ล้างตัวกรอง ${esc(text)}"><span>${esc(text)}</span><i aria-hidden="true">×</i></button></li>`);
  if (values.search) push('search', `ค้นหา “${values.search}”`);
  if (values.kind) push('kind', labels.kind[values.kind] || values.kind);
  if (values.cohort) push('cohort', labels.cohort[values.cohort] || values.cohort);
  return chips.length ? `<ul class="filter-chips" aria-label="ตัวกรองที่ใช้อยู่">${chips.join('')}<li><button type="button" class="filter-chip clear-all" data-action="clear-filter" data-id="all">ล้างทั้งหมด</button></li></ul>` : '';
}
