/**
 * Pure view models for the reading panel: the group mix the overview shows, the district profile and one place's
 * detail. No DOM, no map. Every function works on the committed filtered rows the app passes in.
 *
 * Counting rules (shared with hierarchy.js and chart-model.js):
 * - รายการ = one listing (venue id) of the research register; a listing counts once
 * - an area total leaves out a listing the registry holds as a possible duplicate, a sub-area or an aggregate of other
 *   rows (row.inTotal false); a list shows it under that label
 * - a district's listings are those whose selected reference point lies in it (the registry's own membership)
 * - people are the people in the civil register of the month the data names; missing stays missing
 */
import {KIND_ORDER, perCapita, hasPoint, statusOf, pointLabel, basisLabel, reasonLabel, countLabel, inTotals, registerSummary, FLAG_POINT_CONFLICT, PRODUCTION} from './model.js';
import {buildDistrictInsight} from './hierarchy.js';

/** Group mix of the rows given (pass the rows of an area total), in the fixed legend order; a group with none is left out. */
export function kindMix(model, rows) {
  const counts = new Map(KIND_ORDER.map(k => [k, 0]));
  for (const r of rows) counts.set(r.kind, (counts.get(r.kind) || 0) + 1);
  return KIND_ORDER.map((id, i) => ({id, index: i, th: model.kindById.get(id)?.th || id, count: counts.get(id) || 0, share: rows.length ? (counts.get(id) || 0) / rows.length : 0}))
    .filter(t => t.count > 0);
}

/** The CityMETER production page of an area (a district opens its province and district there). */
export function productionURL(model, {province = -1, district = -1} = {}) {
  const d = district >= 0 ? model.districts[district] : null;
  const p = model.provinces[d ? d.p : province];
  if (!p) return PRODUCTION;
  return d ? `${PRODUCTION}/${p.abbr}/D/${d.code}` : `${PRODUCTION}/${p.abbr}`;
}

/** Places sorted for a list: by name in Thai order, the id as the last key. */
export const byName = (a, b) => a.name.localeCompare(b.name, 'th') || a.id.localeCompare(b.id);

/**
 * District profile (the leaf of the hierarchy): its numbers, its place in the province, its groups and its listings.
 * `rows` are the filtered rows of the whole country: the total, the figure per person, the rank and the groups count
 * the listings that enter area totals; `places` lists every listing whose point lies in the district, and `register`
 * says how many of them pass the count rule and how many wait, by reason.
 */
export function buildDistrictProfile(model, rows, districtIndex) {
  const district = model.districts[districtIndex];
  if (!district) return null;
  const province = model.provinces[district.p];
  const own = rows.filter(r => r.d === districtIndex), ownTotals = inTotals(own);
  const insight = buildDistrictInsight(model, inTotals(rows), {province: district.p, district: districtIndex});
  return {district, province, name: district.name, nameEn: district.nameEn || '', count: ownTotals.length, register: registerSummary(own),
    pop: Number.isFinite(district.pop) && district.pop > 0 ? district.pop : null, perCapita: perCapita(ownTotals.length, district.pop),
    areaKm2: district.areaKm2 || null, insight, kindMix: kindMix(model, ownTotals), places: [...own].sort(byName),
    production: productionURL(model, {district: districtIndex})};
}

/** One listing: the row with its area, its words (count status first) and the other listings of its district. */
export function buildPlaceDetail(model, row, rows) {
  if (!row) return null;
  const district = row.d >= 0 ? model.districts[row.d] : null;
  const province = row.p >= 0 ? model.provinces[row.p] : null;
  const kind = model.kindById.get(row.kind);
  const nearby = district ? rows.filter(r => r.d === row.d && r.key !== row.key).sort(byName) : [];
  return {row, kind, district, province, status: statusOf(row), pointLabel: pointLabel(row), basis: basisLabel(row), reason: reasonLabel(row),
    countLabel: countLabel(row), inTotal: row.inTotal, unverified: Boolean(row.unverified), districtAsWritten: district ? '' : row.dLabel || '',
    pointConflict: Boolean(row.flags & FLAG_POINT_CONFLICT), located: hasPoint(row),
    nearby, sameKindInDistrict: nearby.filter(r => r.kind === row.kind).length,
    inProvince: province ? rows.filter(r => r.p === row.p).length : null};
}
