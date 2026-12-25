/**
 * The listings one level under the open district (js/sublevel.js says who stands where): how many an area total counts, in
 * the page's own colours (js/scales.js), and what the district panel reads for one subdistrict (js/panel.js#renderDistrict).
 * Pure: no DOM, no map. People are not read here: the register of people the page carries stops at districts, so a
 * subdistrict has no figure per person, and the page says none.
 */
import {buildScale, classify} from './scales.js';
import {inTotals, registerSummary} from './model.js';
import {kindMix, byName} from './profile-model.js';

/** Listings per area with their colour: the model js/sublevel.js, the map and its key read. `rows`: those an area total counts. */
export function buildListingModel(rows, index, {metric = 'count'} = {}) {
  const n = new Map(index.areas.map(a => [a.id, 0]));
  for (const r of rows) if (n.has(r.area)) n.set(r.area, n.get(r.area) + 1);
  const classes = buildScale([...n.values()], {metric});
  return {classes, zeroCount: 0, noDataCount: 0, areas: index.areas.map(a => { const x = classify(n.get(a.id), classes); return {id: a.id, name: a.name, value: n.get(a.id), fill: x.fill, state: x.state}; })};
}

/** The key of the map while a level is open: the scale of the subdistricts; a zero is named only where one is known (js/sublevel.js). */
export const levelClasses = level => ({...level.model.classes, zeroCount: level.model.zeroCount, noDataCount: 0});

/**
 * One subdistrict in the shape of js/profile-model.js#buildDistrictProfile. `rows`: the filtered listings that stand in it,
 * those the register holds back from totals too; `over`: its district, one press up.
 */
export function buildSubProfile(model, level, code, rows) {
  const a = level.index.byId.get(code), over = model.districtByCode.get(level.district), own = inTotals(rows);
  return {district: {code, name: a.name}, over, province: model.provinces[over.p], name: a.name, nameEn: a.nameEn || '', count: own.length, register: registerSummary(rows), pop: null, perCapita: null,
    areaKm2: a.km2, insight: null, kindMix: kindMix(model, own), places: [...rows].sort(byName), production: ''};
}
