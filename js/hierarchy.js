/**
 * Area hierarchy and the first Aha — ประเทศไทย › จังหวัด › อำเภอ/เขต.
 *
 * A selection is {province, district} (indexes, -1 = not chosen). The current area's children are compared at
 * every level:
 *   country  → 77 provinces
 *   province → its districts (อำเภอ; เขต in Bangkok)
 *   district → leaf: the district profile compares it with its province instead.
 *
 * What is counted: the rows the caller passes. For an area total, a colour, a ranking or the finding the app passes
 * the listings that enter area totals (js/model.js inTotals: every listing but a possible duplicate, a sub-area or an
 * aggregate of other rows); for a list it passes every listing.
 *
 * Membership is the registry's own: a listing's district is the district its selected reference point lies in
 * (point-in-polygon on the full-resolution district polygons, computed by the registry's publisher), its province the
 * one its row names or that district's. A listing without a drawn point has a province and no district: it counts in
 * the province and in no district; a listing whose row names no province counts for the country only (`unplaced`
 * below says how many), never as a zero of an area.
 *
 * The Aha (“รายการกระจุกเทียบคน”, the question of the demo kind): the share of the area's listings held by its top-k
 * children (k = 3 when there are at least nine children, 2 from four, else 1) against those children's share of the
 * people of all children. The comparison with people is shown only when every child has a number of people;
 * otherwise it is absent, never estimated. It is a statement about the research register, never about every market.
 */
import {perCapita, districtNoun} from './model.js';

export const NO_SELECTION = Object.freeze({province: -1, district: -1});

/** Make a selection consistent: a district implies its province. */
export function normalizeSelection(model, sel = {}) {
  let {province = -1, district = -1} = sel;
  if (district >= 0 && model.districts[district]) province = model.districts[district].p;
  else district = -1;
  if (!(province >= 0 && model.provinces[province])) province = -1;
  if (province < 0) district = -1;
  return {province, district};
}

export function levelOf(sel) {
  if (sel.district >= 0) return 'district';
  if (sel.province >= 0) return 'province';
  return 'country';
}

export const CHILD_LEVEL = Object.freeze({country: 'province', province: 'district', district: null});

export function currentArea(model, sel) {
  const level = levelOf(sel);
  if (level === 'district') return model.districts[sel.district];
  if (level === 'province') return model.provinces[sel.province];
  return model.country;
}

export function parentSelection(sel) {
  return levelOf(sel) === 'district' ? {...sel, district: -1} : {...NO_SELECTION};
}

/** Rows inside the selected area (a row without a province is in the country only). */
export function areaRows(rows, sel) {
  if (sel.district >= 0) return rows.filter(r => r.d === sel.district);
  if (sel.province >= 0) return rows.filter(r => r.p === sel.province);
  return rows;
}

/** Area objects of the child level (empty at district level). */
export function childrenOf(model, sel) {
  const level = levelOf(sel);
  if (level === 'country') return model.provinces;
  if (level === 'province') return model.districtsOf[sel.province].map(i => model.districts[i]);
  return [];
}

/** Key used in URLs and geometry ids: province abbreviation, district code. */
export const areaKey = area => (area ? (area.level === 'province' ? area.abbr : area.code) : '');

/** Nouns for copy at the current level: what the children are called and what the area is called. */
export function levelNouns(model, sel) {
  const level = levelOf(sel);
  const province = sel.province >= 0 ? model.provinces[sel.province] : null;
  if (level === 'country') return {child: 'จังหวัด', area: 'ประเทศ', areaName: 'ประเทศไทย'};
  if (level === 'province') return {child: districtNoun(province), area: 'จังหวัด', areaName: province.name};
  const d = model.districts[sel.district];
  return {child: '', area: districtNoun(province), areaName: `${districtNoun(province)}${d.name}`};
}

/** The child index a row counts for at a child level (-1 when the row has none). */
const rowChild = (row, childLevel) => (childLevel === 'province' ? row.p : childLevel === 'district' ? row.d : -1);

/**
 * Per-child summary of `rows` (already filtered; any area). Every child is returned, including measured zeros, with
 * its people and its places per 10,000 people.
 */
export function summarizeChildren(model, rows, sel) {
  const childLevel = CHILD_LEVEL[levelOf(sel)];
  const children = childrenOf(model, sel);
  if (!childLevel) return [];
  const acc = new Map(children.map(c => [c.index, 0]));
  for (const r of areaRows(rows, sel)) {
    const ci = rowChild(r, childLevel);
    if (acc.has(ci)) acc.set(ci, acc.get(ci) + 1);
  }
  return children.map(c => {
    const count = acc.get(c.index);
    const pop = Number.isFinite(c.pop) && c.pop > 0 ? c.pop : null;
    return {area: c, index: c.index, level: childLevel, key: areaKey(c), name: c.name, count, pop, perCapita: perCapita(count, pop)};
  });
}

/** Ranking by the chosen metric; ties by count then name. Children without a value sort last. */
export function rankChildren(summary, metric = 'count') {
  const value = s => (metric === 'capita' ? (s.perCapita ?? -1) : s.count);
  return [...summary].sort((a, b) => value(b) - value(a) || b.count - a.count || a.name.localeCompare(b.name, 'th') || String(a.key).localeCompare(String(b.key)));
}

/**
 * The compared areas that get a label on the map, in the order the labels claim their room: an area with at least one
 * listing in the rows on view (search and every other filter applied), and the selected area whatever its count. An
 * area at zero keeps its zero colour on the map, its swatch in the legend and its line in the charts' readings, but no
 * label: a map of “0” badges says nothing (0.1.1, at the owner's request). The test is on the count of listings for
 * both measures — an area with listings and no number of people keeps its label. Order: the selected area, then the
 * areas in focus, then by rank of the measure on view.
 */
export function labelItems(items) {
  return items.filter(i => i.selected || i.count > 0)
    .sort((a, b) => Number(Boolean(b.selected)) - Number(Boolean(a.selected)) || Number(!b.quiet) - Number(!a.quiet) || (a.rank ?? 1e9) - (b.rank ?? 1e9));
}

/** How many top children the Aha names: 3 with ≥ 9 children, 2 with ≥ 4, else 1. */
export const ahaSize = n => (n >= 9 ? 3 : n >= 4 ? 2 : 1);

/**
 * The Aha for the current area. Returns null at district level.
 * {level, childLevel, area, nouns, total, children (by count), top, k, topCount, share, unplaced,
 *  popComplete, popShare, populationTotal, populationTop, comparison: 'less'|'more'|'equal'|null}
 */
export function buildAha(model, rows, sel) {
  const level = levelOf(sel), childLevel = CHILD_LEVEL[level];
  if (!childLevel) return null;
  const scoped = areaRows(rows, sel);
  const children = rankChildren(summarizeChildren(model, rows, sel), 'count');
  const withPlaces = children.filter(c => c.count > 0);
  const k = Math.min(ahaSize(children.length), withPlaces.length);
  const top = withPlaces.slice(0, k);
  const topCount = top.reduce((s, c) => s + c.count, 0);
  const total = scoped.length;
  const share = total ? (topCount / total) * 100 : 0;
  const popComplete = children.length > 0 && children.every(c => c.pop != null);
  const populationTotal = popComplete ? children.reduce((s, c) => s + c.pop, 0) : null;
  const populationTop = popComplete ? top.reduce((s, c) => s + c.pop, 0) : null;
  const popShare = popComplete && populationTotal > 0 ? (populationTop / populationTotal) * 100 : null;
  const comparison = popShare == null ? null : Math.round(popShare) < Math.round(share) ? 'less' : Math.round(popShare) > Math.round(share) ? 'more' : 'equal';
  return {level, childLevel, area: currentArea(model, sel), nouns: levelNouns(model, sel), total,
    children, top, k, topCount, share, popComplete, popShare, populationTotal, populationTop, comparison,
    withPlaces: withPlaces.length, unplaced: total - children.reduce((s, c) => s + c.count, 0),
    missingPopulation: children.filter(c => c.pop == null).length};
}

/**
 * Leaf insight for one district: its places per 10,000 people against its province (the province's places over the
 * province's people), and its rank among the province's districts by count.
 */
export function buildDistrictInsight(model, rows, sel) {
  if (sel.district < 0) return null;
  const district = model.districts[sel.district], province = model.provinces[district.p];
  const own = rows.filter(r => r.d === district.index);
  const provinceRows = rows.filter(r => r.p === district.p);
  const districtPerCapita = perCapita(own.length, district.pop);
  const provincePerCapita = perCapita(provinceRows.length, province.pop);
  const siblings = rankChildren(summarizeChildren(model, rows, {province: district.p, district: -1}), 'count');
  const rank = siblings.findIndex(s => s.index === district.index) + 1;
  const ratio = districtPerCapita != null && provincePerCapita ? districtPerCapita / provincePerCapita : null;
  return {district, province, count: own.length, pop: district.pop || null, perCapita: districtPerCapita,
    provinceCount: provinceRows.length, provincePerCapita, ratio, rank: rank || null, siblings: siblings.length};
}
