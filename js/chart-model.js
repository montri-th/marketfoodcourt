/**
 * Chart models for the bottom tray — the children of the compared area (77 provinces, a province's districts; at
 * district level the district's siblings). Pure: no DOM.
 *
 *  ranking — per child: listings, share of the area's listings, share of the children's people, listings per 10,000 people;
 *  matrix  — children × the groups of the page (counts of listings).
 * The app passes the listings that enter area totals (js/model.js inTotals). Shares use the same counting as the Aha
 * (hierarchy.js); shares of people are given only when every child has a number of people.
 */
import {KIND_ORDER} from './model.js';
import {summarizeChildren, rankChildren, areaRows, CHILD_LEVEL, levelOf} from './hierarchy.js';

export function buildRankingModel(model, rows, compareSel, metric = 'count') {
  const summary = summarizeChildren(model, rows, compareSel);
  const total = areaRows(rows, compareSel).length;
  const popComplete = summary.length > 0 && summary.every(c => c.pop != null);
  const popTotal = popComplete ? summary.reduce((s, c) => s + c.pop, 0) : null;
  const children = rankChildren(summary, metric).map((c, i) => ({
    ...c, rank: i + 1,
    placeShare: total ? (c.count / total) * 100 : 0,
    popShare: popComplete && popTotal ? (c.pop / popTotal) * 100 : null,
  }));
  return {level: CHILD_LEVEL[levelOf(compareSel)], children, total, popComplete, popTotal, metric,
    withPlaces: children.filter(c => c.count > 0).length, unplaced: total - children.reduce((s, c) => s + c.count, 0)};
}

/** children × groups matrix of counts of places (groups in legend order; a group with no place in the area is left out). */
export function buildMatrixModel(model, rows, compareSel, {areaLimit = 12} = {}) {
  const level = CHILD_LEVEL[levelOf(compareSel)];
  const scoped = areaRows(rows, compareSel);
  const ranked = rankChildren(summarizeChildren(model, rows, compareSel), 'count').filter(c => c.count > 0);
  const areas = ranked.slice(0, areaLimit);
  const ids = new Set(areas.map(a => a.index));
  const cols = KIND_ORDER.map(k => ({id: k, key: k, name: model.kindById.get(k)?.th || k, short: model.kindById.get(k)?.short || k, count: scoped.filter(r => r.kind === k).length})).filter(c => c.count > 0);
  const childOf = r => (level === 'province' ? r.p : r.d);
  const cell = new Map();
  for (const r of scoped) {
    const ci = childOf(r);
    if (!ids.has(ci)) continue;
    const k = `${ci}|${r.kind}`;
    cell.set(k, (cell.get(k) || 0) + 1);
  }
  const cells = areas.flatMap(a => cols.map(c => ({areaIndex: a.index, areaName: a.name, columnId: c.id, columnName: c.name, count: cell.get(`${a.index}|${c.id}`) || 0})));
  return {level, areas, cols, cells, totalAreas: ranked.length, totalColumns: cols.length};
}
