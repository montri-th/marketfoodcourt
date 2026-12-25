/**
 * Breadcrumb — ประเทศไทย › จังหวัด › อำเภอ/เขต › ตำบล/แขวง — the CityMETER production hierarchy, through the shared shell
 * (js/shell/breadcrumb.js). Every crumb carries the production deep link of its place
 * `/v3/citymeter/{province}[/D/{district}]`; this dataset has no page of its own on production yet (the dataset
 * registry gives it no product dataset id), so the links name the place alone and carry no `d`. A market or a
 * food court is the panel heading, never a crumb.
 */
import {districtNoun} from './model.js';
import {levelWord} from './shell/subareas.js';
import {buildBreadcrumb as shellBreadcrumb, renderBreadcrumb, breadcrumbText} from './shell/breadcrumb.js';

/** Production dataset code (`?d=`) of the crumbs' links: none until production carries this dataset. */
export const PRODUCTION_DATASET = '';

/** Pure model. sel = {province, district} indexes (-1 for none); sub = the open subdistrict (js/sublevel.js#crumb) or null. */
export function buildBreadcrumb(model, sel = {}, sub = null) {
  const p = sel.province >= 0 ? model.provinces[sel.province] : null;
  const d = sel.district >= 0 ? model.districts[sel.district] : null;
  const code = p?.abbr || '';
  return shellBreadcrumb({
    province: code,
    area: d ? {id: d.code, name: d.name, province: code} : null,
    sub: d && sub?.district === d.code ? sub : null,
  }, {dataset: PRODUCTION_DATASET, provinceByCode: c => (p && c === p.abbr ? {code: p.abbr, th: p.name} : null), areaWord: () => districtNoun(p), subWord: c => levelWord('S', c)});
}

export {renderBreadcrumb, breadcrumbText};
