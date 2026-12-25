/**
 * The in-memory model of CityMETER · Market and Food Court.
 *
 * Inputs (scripts/build-data.py):
 *   data/markets.json — one row per venue id of the CityMETER retail venue registry (the research register) that the
 *                        registry reads as a market or accepts as a food court: fields [id, name, nameEn, kind, type,
 *                        p, d, lon, lat, point, status, basis, cohort, reason, total, flags, source, checked, dLabel,
 *                        sourceSite]. `sourceSite` is the host of a source whose link is not published because the
 *                        link's own text carries a contact detail: the page names the site and shows no link.
 *                        `cohort` 0 passes the registry's count rule; 1 waits for a check, with the registry's reason.
 *                        `total` 0 is a row the registry holds as a possible duplicate, a sub-area or an aggregate of
 *                        other rows: listed under that label, never added into an area total.
 *   data/areas.json   — country → 77 provinces → 928 districts (อำเภอ; เขต in Bangkok) with the people in the civil
 *                        register of one month (the denominator of “per 10,000 people”).
 *
 * The page shows every row (at the owner's request): the unit is รายการ = one listing in the research register, a
 * source observation and never a field-verified place. Nothing here mutates a row after the model is built; filters
 * return new arrays. A row's province is the one its registry row names, or where its reference point lies (-1 when
 * the row names none); its district is the registry's own membership of its selected point (`d` is -1 for a row
 * without a drawn point; `dLabel` is the district such a row writes, as text). Missing is never zero.
 */
import {KINDS, TYPE_LABELS, STATUS, POINT_KIND, BASIS, WAIT_REASON, COUNT_STATUS, OUT_OF_TOTALS, UNVERIFIED_POINT} from './dataset.js';

export {KINDS};
export const KIND_ORDER = Object.freeze(KINDS.map(k => k.id));
const KIND_BY_ID = new Map(KINDS.map(k => [k.id, k]));
export const kindById = id => KIND_BY_ID.get(id) || null;
/** The row's point lies in another province than the one the row names (more than 2 km outside): it is not drawn. */
export const FLAG_POINT_CONFLICT = 1;
/** A street address or a person's name was cut from the name the registry carries. */
export const FLAG_NAME_CUT = 2;
/** The page group comes from the registry's older type column (its evidence type is still unclassified). */
export const FLAG_KIND_LEGACY = 4;
/**
 * The count-status filter (`f.cohort` in the address): '' = every listing (the default view), 'counted' = those that
 * pass the registry's count rule, 'waiting' = those that wait for a check, or one reason id of WAIT_REASON.
 */
export const COHORTS = Object.freeze({'': 'ทุกรายการ', counted: COUNT_STATUS.counted, waiting: `${COUNT_STATUS.waiting}ทุกเหตุผล`,
  ...Object.fromEntries(Object.entries(WAIT_REASON).map(([id, th]) => [id, `${COUNT_STATUS.waiting}: ${th}`]))});
/** What the finding and the rankings count under each choice: always listings of the research register. */
export const SUBJECTS = Object.freeze({'': 'รายการในทะเบียนวิจัย', counted: 'รายการที่ผ่านกฎนับ', waiting: 'รายการที่รอตรวจ'});
export const subjectOf = cohort => SUBJECTS[cohort] ?? (Object.hasOwn(WAIT_REASON, cohort) ? SUBJECTS.waiting : SUBJECTS['']);
/** The same choice as a filter chip (the default has no chip). */
export const COHORT_CHIPS = Object.freeze({counted: `เฉพาะที่${COUNT_STATUS.counted}`, waiting: `เฉพาะที่${COUNT_STATUS.waiting}`,
  ...Object.fromEntries(Object.entries(WAIT_REASON).map(([id, th]) => [id, `${COUNT_STATUS.waiting}: ${th}`]))});
/** The CityMETER production site (a crumb names the same place there; this dataset has no page of its own on it). */
export const PRODUCTION = 'https://landometer.com/v3/citymeter';

const lower = v => String(v ?? '').toLocaleLowerCase('th');
const OUT_OF_TOTAL_SET = new Set(OUT_OF_TOTALS);

function table(block) {
  const {fields, rows} = block;
  return rows.map(r => Object.fromEntries(fields.map((f, i) => [f, r[i]])));
}

/** Thai join of a word and an area noun: an abbreviation gets a space, a word does not ("ทุกอำเภอ"). */
export const withNoun = (word, noun) => (/\.$/.test(noun || '') ? `${word} ${noun}` : `${word}${noun}`);
/** District noun: เขต in Bangkok, อำเภอ elsewhere. */
export const districtNoun = province => (province?.code === '10' ? 'เขต' : 'อำเภอ');

/**
 * Build the model. Returns plain objects with direct index links: row.k (kind index), row.p / row.d (province and
 * district indexes, -1 when the row has none).
 */
export function buildModel(markets, areas) {
  const provinces = table(areas.provinces).map((p, i) => ({...p, index: i, level: 'province'}));
  const districts = table(areas.districts).map((d, i) => ({...d, index: i, level: 'district'}));
  const districtsOf = provinces.map(() => []);
  for (const d of districts) districtsOf[d.p].push(d.index);
  const kinds = markets.kinds.map((id, i) => ({...(KIND_BY_ID.get(id) || {id, th: id, short: id, series: 9}), index: i}));
  const F = Object.fromEntries(markets.fields.map((f, i) => [f, i]));
  const rows = markets.rows.map(r => {
    const kind = kinds[r[F.kind]], type = markets.types[r[F.type]];
    const status = markets.statuses[r[F.status]], reason = r[F.reason] >= 0 ? markets.reasons[r[F.reason]] : '';
    const row = {
      key: r[F.id], id: r[F.id], name: r[F.name], nameEn: r[F.nameEn] || '', k: kind.index, kind: kind.id, type,
      typeLabel: TYPE_LABELS[type] || '', p: r[F.p], d: r[F.d], lon: r[F.lon], lat: r[F.lat],
      point: r[F.point] >= 0 ? markets.pointKinds[r[F.point]] : '', status, basis: markets.bases[r[F.basis]],
      counted: r[F.cohort] === 0, reason, inTotal: r[F.total] !== 0, flags: r[F.flags] || 0, source: r[F.source] || '',
      checked: r[F.checked] || '', dLabel: r[F.dLabel] || '', sourceSite: r[F.sourceSite] || '',
    };
    row.unverified = row.point === UNVERIFIED_POINT;
    row.area = row.d >= 0 ? districts[row.d].code : '';                     // the official code of its district (js/sublevel.js)
    row.text = lower([row.name, row.nameEn, row.id, kind.th, row.typeLabel, row.d >= 0 ? districts[row.d].name : row.dLabel, row.d >= 0 ? districts[row.d].nameEn : '',
      row.p >= 0 ? provinces[row.p].name : '', row.p >= 0 ? provinces[row.p].nameEn : ''].join(' '));
    return row;
  });
  const index = (list, key) => new Map(list.map(x => [x[key], x]));
  return {meta: markets.meta, areasMeta: areas.meta, kinds, rows, country: {...areas.country, level: 'country'}, provinces, districts, districtsOf,
    rowByKey: index(rows, 'key'), provinceByCode: index(provinces, 'code'), provinceByAbbr: index(provinces, 'abbr'),
    districtByCode: index(districts, 'code'), kindById: index(kinds, 'id')};
}

/** A reference point the page may draw: published coordinates inside Thailand's bounding box. */
export const hasPoint = r => Number.isFinite(r?.lat) && Number.isFinite(r?.lon) && r.lat >= 5 && r.lat <= 21 && r.lon >= 97 && r.lon <= 106;

/**
 * Shared non-geographic filter used by the map, counters, charts, panel and table.
 * f.search (name, id, kind, district, province), f.kind (kind id), f.cohort ('' every listing · 'counted' ·
 * 'waiting' · a reason id).
 */
export function filterRows(rows, f = {}) {
  const q = lower(f.search || '').trim();
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];
  const cohort = f.cohort || '';
  return rows.filter(r => {
    if (cohort === 'counted' ? !r.counted : cohort === 'waiting' ? r.counted : cohort ? r.reason !== cohort : false) return false;
    if (f.kind && r.kind !== f.kind) return false;
    return !terms.length || terms.every(t => r.text.includes(t));
  });
}

/** The rows an area total counts: every listing but a possible duplicate, a sub-area or an aggregate of other rows. */
export const inTotals = rows => rows.filter(r => r.inTotal);

/**
 * The register's own account of a set of rows: how many are listed, how many pass the count rule, how many wait and
 * why (reasons in the registry's order, each with whether it enters area totals), and how many name no province.
 */
export function registerSummary(rows) {
  const counts = new Map();
  let counted = 0, total = 0, noProvince = 0;
  for (const r of rows) {
    if (r.counted) counted++; else counts.set(r.reason, (counts.get(r.reason) || 0) + 1);
    if (r.inTotal) total++;
    if (r.p < 0) noProvince++;
  }
  const reasons = Object.keys(WAIT_REASON).filter(id => counts.has(id))
    .map(id => ({reason: id, label: WAIT_REASON[id], count: counts.get(id), inTotals: !OUT_OF_TOTAL_SET.has(id)}));
  return {listed: rows.length, counted, waiting: rows.length - counted, reasons, inTotals: total, outOfTotals: rows.length - total, noProvince};
}

/** Places per 10,000 people in the register; null when the number of people is unknown (never zero). */
export function perCapita(count, pop) {
  return Number.isFinite(pop) && pop > 0 ? (count / pop) * 10000 : null;
}

/**
 * Words of a row for the page: its opening status by source, where its point comes from, how it passed the registry's
 * definition, why it waits for a check, and its count status in one phrase (“ผ่านกฎนับ” or “รอตรวจ: <reason>”).
 */
export const statusOf = r => { const s = STATUS[r?.status] || STATUS.unspecified; return {label: s[0], tone: s[1]}; };
export const pointLabel = r => POINT_KIND[r?.point] || '';
export const basisLabel = r => (r?.basis === 'owner' ? (r.kind === 'foodcourt' ? 'ผ่านกฎศูนย์อาหารของทะเบียน' : 'ผ่านกฎตลาดของทะเบียน') : BASIS[r?.basis] || '');
export const reasonLabel = r => WAIT_REASON[r?.reason] || '';
export const countLabel = r => (r?.counted ? COUNT_STATUS.counted : `${COUNT_STATUS.waiting}: ${reasonLabel(r) || r?.reason || ''}`);

export const safeURL = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && !/(^|\.)github(usercontent)?\.com$/.test(u.hostname) ? u.href : ''; }
  catch { return ''; }
};
