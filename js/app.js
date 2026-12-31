/**
 * CityMETER · Market and Food Court — application orchestration.
 *
 * The page shows every listing of the research register (at the owner's request): the ones that pass the registry's
 * count rule and the ones that wait for a check, each under its status. One committed selection drives everything:
 *   filters  — search · kind (the five groups of the page) · cohort ('' every listing, 'counted' those that pass the
 *              count rule, 'waiting' those that wait, or one reason) (js/model.js filterRows)
 *   sel      — {province, district}: ประเทศไทย › จังหวัด › อำเภอ/เขต; sub, the open ตำบล/แขวง of that district (js/sublevel.js)
 *   panel    — overview (country/province) | district | sub | place, with a back stack
 *   metric   — count | capita (places per 10,000 people in the civil register)
 *   focus    — auto (top-k children of the Aha), explicit (?focus=a,b,c) or none (?focus=all)
 *
 * Row scopes, named consistently:
 *   filtered  — all rows after the filters (the places layer draws every one that has a point; non-focus = quiet)
 *   totals    — the filtered rows that enter area totals: every listing but a possible duplicate, a sub-area or an
 *               aggregate of other rows (the colours, the rankings, the finding, the figure per person)
 *   scopeRows — filtered rows inside the selected area (the two opening figures, the lists and the table)
 *   rows      — the focused part: scopeRows narrowed by the focus (pins, the map's status line)
 *
 * The first Aha (“กระจุกเทียบคน”, the question of the demo kind) is recomputed at every level: the share of the area's
 * listings held by its top children against their share of the people (js/hierarchy.js buildAha) — a statement about
 * the research register, never about every market.
 *
 * Map: generated paper basemap (map-style.js) on OpenFreeMap tiles; area choropleth (area-layers.js) with the LDS
 * count / density.capita families; every drawn reference point a WebGL dot (places-layer.js), HTML pins with names
 * from zoom 14 (pins.js); two-tier city massing in 3D as context (massing.js); camera presets (camera.js). A point is
 * the registry's reference point of the place, not field verified and never an entrance; a point the registry records
 * but has not selected carries the “position not verified” cue. An opened listing is seen from above with its building in the
 * colour of the open place (js/shell/venue-campus.js installPlaceBuildings: every building of the checked site its id has in
 * CityMETER · Shopping Center, else the building its point stands in, else the nearest within 25 m, else none, said on the
 * card); every other building is context. The scene's numbers are those of its family (js/look.js).
 *
 * URL state (own names, inside): search, kind, cohort, province, district, areas, metric, view, place, view3d, t —
 * written in the shared grammar d · at · e · m · f.* · focus · view · v3d · t by citymeter-shell (js/shell/url.js), one
 * browser history entry per level (the back button goes up a level), restored on load. Core data first; the map
 * (MapLibre from a CDN), province outlines, district outlines and the area's context are independent and retryable.
 */
import {registerDataNames, say, placeName, otherName} from './lang.js';
import {buildModel, filterRows, inTotals, registerSummary, hasPoint, districtNoun, perCapita, withNoun, statusOf, countLabel, subjectOf, COHORTS, COHORT_CHIPS, FLAG_POINT_CONFLICT} from './model.js';
import {NO_SELECTION, normalizeSelection, levelOf, parentSelection, areaRows, childrenOf, summarizeChildren, rankChildren, buildAha, levelNouns, areaKey, CHILD_LEVEL, labelItems} from './hierarchy.js';
import {buildScale, classify, formatMetric, METRICS} from './scales.js';
import {rampHTML} from './ramp-legend.js';
import {renderInsightChart} from './charts.js';
import {loadMapLibrary} from './vendors.js';
import {installPlacePins, LABEL_MIN_ZOOM, MAX_PINS} from './pins.js';
import {installPlacesLayer, PLACE_LAYERS} from './places-layer.js';
import {installAreaLayers, installAreaLabels, FILL_MAX_ZOOM, LABEL_MAX_ZOOM, firstLineLayerId} from './area-layers.js';
import {kindMix, buildDistrictProfile, buildPlaceDetail, productionURL, byName} from './profile-model.js';
import {renderOverview, renderDistrict, renderPlace, buildingLine, renderFilterChips, link, esc, num, thaiDate} from './panel.js';
import {buildMapStyle, basemapPalette, TILEJSON_URL, MASSING_BEFORE} from './map-style.js';
import {installMassing, outerRings} from './massing.js';
import {installPlaceBuildings, CAMPUS_MIN_ZOOM, PIN_TOLERANCE_M} from './shell/venue-campus.js';
import {presetFor, applyPreset, fitPitched} from './camera.js';
import {fitBuilding, screenBounds} from './shell/camera.js';
import {LOOK} from './look.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, PRODUCTION_DATASET} from './breadcrumb.js';
import {createCodec, createNavigator, parseTime} from './shell/url.js';
import {createSubLevel, districtOfCode, provinceOfCode, fitArea} from './sublevel.js';
import {openParts, refill} from './shell/parts.js';
import {buildListingModel, buildSubProfile, levelClasses} from './listing-level.js';
import {LANG} from './shell/i18n.js';
import {contextDoc, contextFile, trendAt, trendBlocks, trendSource, validTrend} from './trend-view.js';
import {guardRetainedTiles, mapBudget, budgetPixelRatio, reloadOnContextLoss} from './shell/maplibre-guard.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import {zoneOpen, watchZone} from './shell/zones.js';
import {installLitPlaces} from './shell/lit-places.js';
import * as FIND from './find.js';
import {createMarket} from './shell/market.js';
import {pageFreshness} from './shell/fresh-line.js';
import {fetchJSON, ensureProvinceGeo, provinceGeoNow} from './geo-store.js';
import {DATASET, UNVERIFIED_LABEL} from './dataset.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)
freshness.ready.then(() => { if (state.aha) renderMapAha(); });

const $ = id => document.getElementById(id);
const FIELDS = ['search', 'kind', 'cohort'];
const THEME_KEY = 'citymeter-marketfoodcourt-theme';
const THAILAND = [97.34, 5.61, 105.64, 20.46];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
const animate = () => !reduced();
const announce = text => { $('announcement').textContent = text; };
const theme = () => document.documentElement.dataset.theme;

const state = {
  model: null, provinceGeo: null,
  filters: {search: '', kind: '', cohort: ''}, filtered: [], totals: [], filterKey: null,
  // The open subdistrict (a code; '' without one) and the subdistricts of the open district (js/sublevel.js).
  sel: {...NO_SELECTION}, sub: '', subLevel: null, metric: 'count',
  focusKeys: [], autoFocus: true, focus: {level: 'all', ids: []},
  panel: {mode: 'overview', id: ''}, history: [],
  scopeRows: [], rows: [], aha: null, compare: null,
  view: 'ranking', page: 0, view3d: true, showAreas: true,
  map: null, loaded: false, mapTheme: '', tileTemplate: '', initialCameraDone: false, lastPreset: '', pendingFit: false,
  pins: null, places: null, areas: null, labels: null, massing: null, popup: null, placesDirty: true,
  // The open listing's buildings (the shared finder and its layer) and its frame: {key, times, moved}.
  buildings: null, placeFit: null,
  // People in the area over time: Administrative Area's population file of the province, loaded the first time a
  // view shows it; the range chip the reader chose; `t`, the period the address names (Christian era).
  trend: {docs: new Map(), loading: new Set(), failed: new Set()}, trendChip: '', t: '',
};

/* ---------- small helpers ---------- */
const M = () => state.model;
const level = () => levelOf(state.sel);
const province = () => (state.sel.province >= 0 ? M().provinces[state.sel.province] : null);
const districtLabel = d => `${districtNoun(M().provinces[d.p])}${d.name}`;
const rowByKey = key => M().rowByKey.get(key) || null;
const kindLabel = r => M().kindById.get(r.kind)?.th || '';
/** What a pin or a popup says after the name: the group, the count status, and the cue of a position not verified. */
const pinWords = r => [kindLabel(r), countLabel(r), r.unverified ? UNVERIFIED_LABEL : ''].filter(Boolean).map(say).join(' · ');
const bottomSpace = () => $('insights').getBoundingClientRect().height + 12;
const sheetOffset = () => (mobilePortrait() ? [0, -Math.round(window.innerHeight * 0.2)] : [0, 0]);
const focusMode = () => (state.focusKeys.length ? 'explicit' : state.autoFocus ? 'auto' : 'none');
/** The area whose children the map and the charts compare: at district level, the district's province. */
const compareSelection = () => (level() === 'district' ? parentSelection(state.sel) : state.sel);
/** Where a row is, for the table: อำเภอ/เขต · จังหวัด (a row whose registry row names no province says so). */
const areaText = r => (r.p < 0 ? 'ยังไม่ระบุจังหวัด' : [r.d >= 0 ? districtLabel(M().districts[r.d]) : '', M().provinces[r.p].name].filter(Boolean).join(' · '));
const cameraPreset = () => presetFor({view3d: state.view3d, mode: state.panel.mode === 'overview' ? 'overview' : 'detail'});
const cancelPendingFit = () => { state.pendingFit = false; };
/** What the rows on view are, by the count-status filter: always listings of the research register. */
const subject = () => subjectOf(state.filters.cohort);

/* ---------- address (citymeter-shell, js/shell/url.js) ---------- */
// The page keeps its own parameter names inside (saveURL / restoreFromURL); the shell writes them in the shared
// grammar d · at · e · m · f.* · focus · view · v3d · t, and opening an area or a place adds one browser history
// entry, so the back button goes up a level. `at` is the deepest level only: a province (CMI) or a district
// (CMI/D/5001); the province comes back from the model. The `e` kind `place` carries the registry's venue id.
const nav = createNavigator(createCodec({
  dataset: DATASET.key, levels: ['P', 'D', 'S'], place: {province: 'province', D: 'district', S: 'sub'},
  items: {place: 'place'}, filters: FIELDS,
  rename: {metric: 'm', areas: 'focus', view: 'view', view3d: 'v3d'},
  provinceOf: (code, kind) => {
    const m = state.model;
    if (kind === 'S') return provinceOfCode(code);
    if (!m || kind !== 'D') return '';
    const d = m.districtByCode.get(code);
    return d ? m.provinces[d.p].abbr : '';
  },
}), {onPop: restoreFromHistory});
function saveURL() {
  const p = new URLSearchParams(), f = state.filters, m = M();
  for (const k of FIELDS) if (f[k]) p.set(k, f[k]);
  // Only the deepest level goes in the address (`at` is one production path); restoreFromURL rebuilds the province.
  if (state.sub) p.set('sub', state.sub);
  else if (state.sel.district >= 0) p.set('district', m.districts[state.sel.district].code);
  else if (state.sel.province >= 0) p.set('province', m.provinces[state.sel.province].abbr);
  if (state.focusKeys.length) p.set('areas', state.focusKeys.join(','));
  else if (!state.autoFocus) p.set('areas', 'all');
  if (state.metric !== 'count') p.set('metric', state.metric);
  if (state.t) p.set('t', state.t);
  if (state.view !== 'ranking') p.set('view', state.view);
  if (state.panel.mode === 'place') p.set('place', state.panel.id);
  if (!state.view3d) p.set('view3d', '0');
  nav.commit(p, {replace: Boolean(state.fell)});
  state.fell = false;
}

function restoreFromURL() {
  const p = nav.read(), m = M();
  for (const k of FIELDS) if (p.has(k)) state.filters[k] = p.get(k) || '';
  if (state.filters.kind && !m.kindById.has(state.filters.kind)) state.filters.kind = '';
  // A count-status choice the data does not hold (an old link, a reason with no listing) reads as every listing.
  if (!Object.hasOwn(COHORTS, state.filters.cohort) || ![...$('cohort').options].some(o => o.value === state.filters.cohort)) state.filters.cohort = '';
  const sel = {...NO_SELECTION};
  const prov = m.provinceByAbbr.get((p.get('province') || '').toUpperCase()) || m.provinceByCode.get(p.get('province') || '');
  if (prov) sel.province = prov.index;
  const dist = m.districtByCode.get(p.get('district') || '');
  if (dist) sel.district = dist.index;
  // A subdistrict names its district by its code; whether there is one is known once the outlines are read (openLevel).
  const code = p.get('sub') || '', over = /^\d{6}$/.test(code) ? m.districtByCode.get(districtOfCode(code)) : null;
  if (over) sel.district = over.index;
  state.sub = over ? code : '';
  state.sel = normalizeSelection(m, sel);
  state.metric = p.get('metric') === 'capita' ? 'capita' : 'count';
  state.t = p.get('t') && parseTime(p.get('t')) ? p.get('t') : '';
  if (['ranking', 'mix'].includes(p.get('view'))) state.view = p.get('view');
  const areas = p.get('areas') || '';
  if (areas === 'all') { state.autoFocus = false; state.focusKeys = []; }
  else state.focusKeys = [...new Set(areas.split(',').filter(Boolean))].slice(0, 3);
  state.view3d = p.get('view3d') !== '0';
  const place = rowByKey(p.get('place') || '');
  if (place) {
    // A link to a listing opens it whatever its status: a count-status filter that would hide it is dropped.
    if (state.filters.cohort && !filterRows([place], {cohort: state.filters.cohort}).length) state.filters.cohort = '';
    state.panel = {mode: 'place', id: place.key};
    state.sel = placeSelection(place);
    state.sub = '';
  } else if (state.sub) state.panel = {mode: 'sub', id: state.sub};
  else if (state.sel.district >= 0) state.panel = {mode: 'district', id: state.sel.district};
  for (const k of FIELDS) $(k).value = state.filters[k];
}

/* ---------- theme ---------- */
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) {
    cancelPendingFit();
    state.loaded = false;
    state.places?.dispose(); state.places = null;
    subs.dispose();
    state.areas?.dispose(); state.areas = null;
    state.buildings?.dispose(); state.buildings = null;
    state.massing?.dispose(); state.massing = null;
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
  if (state.model) drawChart();
}

/* ---------- อำเภอ/เขต → ตำบล/แขวง (js/sublevel.js, js/listing-level.js, js/shell/subareas.js) ---------- */
const subs = createSubLevel({
  fetchJSON: outlineJSON, lang: LANG, dataset: PRODUCTION_DATASET, index: () => ({}), buildModel: buildListingModel,
  pointOf: r => (hasPoint(r) ? [r.lon, r.lat] : null),
  opens: metric => metric === 'count',
  words: {
    count: {th: 'รายการ', en: ['listing', 'listings'], none: ['รายการ', 'listings']},
  },
  onRead: onOutlines, onFail: (code, error) => { partial('subareas'); console.warn('Subdistrict outlines unavailable', code, error); onOutlines(code); },
});
/** The code of the open district; '' without one. */
const openDistrict = () => (state.sel.district >= 0 ? M().districts[state.sel.district].code : '');
/** The open subdistrict as an area of the level ({name, bbox, feature …}); null without one, or while the outlines are read. */
const openSub = () => (state.sub && state.subLevel?.index.byId.get(state.sub)) || null;
/** The names a subdistrict stands under, in both languages: its district and its province. */
const namesAbove = () => { const d = M().districts[state.sel.district], p = province(); return {district: {th: districtLabel(d), en: d.nameEn || d.name}, province: {th: p.name, en: p.nameEn || p.name}}; };
/**
 * The subdistricts of the open district under the filters (state.subLevel; null while the outlines of its province are
 * read). A code the outlines do not hold, outlines that did not arrive, or the figure per person (no people are known
 * below a district) opens the district instead, and the address is rewritten without a step of its own (state.fell).
 */
function openLevel() {
  const district = openDistrict();
  if (state.sub && districtOfCode(state.sub) !== district) state.sub = '';
  state.subLevel = subs.open(district, state.totals, state.metric);
  if (state.sub && !subs.holds(state.sub, state.metric)) { state.sub = ''; state.fell = true; }
}
/** The outlines of a province arrived (or did not): the open district is read again; a subdistrict that waited for them is framed. */
function onOutlines(code) {
  if (!state.model || !onOutlines.ready || province()?.abbr !== code) return;
  update({fit: Boolean(state.sub) && !state.subLevel && state.panel.mode === 'sub'});
}
/** Open a subdistrict (a press on the map, a chip, the list, a crumb): the district's own panel and camera, one level down. */
function selectSub(code, opts) {
  const d = M().districtByCode.get(districtOfCode(code));
  if (d) selectArea({district: d.index, sub: code}, opts);
}
/** The subdistricts in the panel of the open district; under the figure per person, the way to the one that opens them. */
function subareasHTML() {
  if (state.subLevel) return subs.listHtml(state.subLevel, {names: namesAbove()});
  const word = subs.wordOf(openDistrict());
  return state.metric === 'capita' && word ? `<section class="panel-section"><p class="links"><button type="button" class="btn quiet" data-action="set-metric" data-value="count">${LANG === 'en' ? 'See subdistricts by number of listings' : `ดูราย${word}ด้วยจำนวนรายการ`}</button></p></section>` : '';
}

/* ---------- selection ---------- */
/** The finest area of a place: its district, else its province, else the country. */
function placeSelection(r) {
  return normalizeSelection(M(), r.d >= 0 ? {district: r.d} : r.p >= 0 ? {province: r.p} : {});
}

function computeFocus() {
  const lvl = level(), m = M();
  if (lvl === 'district') return {level: 'district', ids: [state.sel.district]};
  const childLevel = CHILD_LEVEL[lvl];
  const children = childrenOf(m, state.sel);
  if (state.focusKeys.length) {
    const ids = children.filter(c => state.focusKeys.includes(areaKey(c))).map(c => c.index);
    if (ids.length) return {level: childLevel, ids, mode: 'explicit'};
  }
  if (state.autoFocus && !zoneOpen() && state.aha?.top.length) return {level: childLevel, ids: state.aha.top.map(t => t.index), mode: 'auto'};
  // No focus: the whole current area carries detail.
  if (lvl === 'country') return {level: 'all', ids: []};
  return {level: 'province', ids: [state.sel.province]};
}

function rowInFocus(r, focus) {
  switch (focus.level) {
    case 'province': return focus.ids.includes(r.p);
    case 'district': return focus.ids.includes(r.d);
    case 'none': return false;
    default: return true;
  }
}

// ---- the register arrives in parts (js/shell/parts.js): the exact points of a province come when it is looked into ----
/** The provinces of some records, and of what stands round them. */
const partsOf = rows => [...rows.map(r => (r && r.p >= 0 ? M().provinces[r.p].abbr : '')), ...state.parts.near(rows.map(r => [r?.lon, r?.lat]))];
/** A place opens with its exact point, and those round it: their parts are read first. True while they are on their way. */
function waitFor(rows, again) {
  if (!state.parts || state.parts.whole || state.parts.has(partsOf(rows))) return false;
  $('panel').setAttribute('aria-busy', 'true');
  state.parts.need(partsOf(rows)).then(() => { $('panel').removeAttribute('aria-busy'); again(); });
  return true;
}
/** What the view looks into: the open province. The map asks for what it shows by itself (parts.follow). */
const lookInto = () => (!state.parts || state.parts.whole ? null : state.parts.need([province()?.abbr]));
const openRows = () => (state.panel.mode === 'place' ? [rowByKey(state.panel.id)].filter(Boolean) : []);
const LATE = Object.freeze(['lon', 'lat', 'source', 'sourceSite', 'checked']);
/** Parts have come: the same markets say their points and their sources exactly now. The view, the panel and the camera stay as they are. */
function onParts([rows]) {
  refill(M().rows, buildModel(state.raw, state.rawAreas).rows, LATE, r => r.key);
  drawAgain();
}
function drawAgain() {
  if (!state.started || !state.loaded) return;
  updatePins();
  updateSpatialLayers();
}
/** The outlines of a province are read after its places are here in full, so its subdistricts are counted once and rightly. */
async function outlineJSON(resource, options) { await state.parts?.need([/([A-Z]{3})\.json$/.exec(resource)?.[1]]); return fetchJSON(resource, options); }
/** The longest the page waits, at its start, for the exact points of what it opens on. */
const PART_WAIT_MS = 2500;
const forParts = asked => Promise.race([asked, new Promise(resolve => setTimeout(resolve, PART_WAIT_MS))]);

function update({fit = false} = {}) {
  const m = M();
  const fkey = JSON.stringify(state.filters);
  if (fkey !== state.filterKey) { cancelPendingFit(); state.filtered = filterRows(m.rows, state.filters); state.totals = inTotals(state.filtered); state.filterKey = fkey; state.placesDirty = true; }
  state.sel = normalizeSelection(m, state.sel);
  // A focus key list only applies at the level it was chosen for.
  const children = childrenOf(m, state.sel);
  if (state.focusKeys.length && !state.focusKeys.every(k => children.some(c => areaKey(c) === k))) state.focusKeys = [];
  openLevel();
  state.scopeRows = areaRows(state.filtered, state.sel);
  if (openSub()) state.scopeRows = state.scopeRows.filter(r => subs.placeOf(r).code === state.sub);
  state.aha = level() === 'district' ? null : buildAha(m, state.totals, state.sel);
  state.focus = computeFocus();
  const inFocus = state.focus.level === 'all' ? null : r => rowInFocus(r, state.focus);
  state.rows = inFocus && level() !== 'district' ? state.scopeRows.filter(inFocus) : state.scopeRows;
  state.page = 0;
  // Keep the panel honest: a place that left the filtered scope falls back to its area.
  if (state.panel.mode === 'place' && !state.filtered.some(r => r.key === state.panel.id)) { state.panel = areaPanel(); state.history = []; }
  if (['district', 'sub'].includes(state.panel.mode) && state.sel.district < 0) state.panel = {mode: 'overview', id: ''};
  if (state.panel.mode === 'overview' && state.sel.district >= 0) state.panel = {mode: 'district', id: state.sel.district};
  if (['district', 'sub'].includes(state.panel.mode)) state.panel = areaPanel();

  $('result-count').textContent = num(state.scopeRows.length);
  const active = FIELDS.filter(k => state.filters[k]).length;
  $('filter-count').textContent = active ? String(active) : '';
  $('filter-chips').innerHTML = renderFilterChips(state.filters, {kind: Object.fromEntries(m.kinds.map(k => [k.id, k.th])), cohort: COHORT_CHIPS});
  syncAreaSelects();
  renderPanel();
  renderLegend();
  if (state.loaded) {
    updateSpatialLayers();
    if (fit) fitCurrent();
    state.lastPreset = cameraPreset();
  }
  drawChart();
  renderTable();
  lookInto();
  saveURL();
  ensureGeometry();
  announce(`${breadcrumbText(currentCrumbs())}: ${num(state.scopeRows.length)} รายการ`);
}

/** The panel for the current area (used when a place falls out of scope). */
function areaPanel() { return state.sub ? {mode: 'sub', id: state.sub} : state.sel.district >= 0 ? {mode: 'district', id: state.sel.district} : {mode: 'overview', id: ''}; }

/* ---------- geometry on demand ---------- */
function ensureGeometry() {
  const p = province();
  if (!p || provinceGeoNow(p.code)) return;
  ensureProvinceGeo(p.code).then(() => {
    if (state.loaded) updateSpatialLayers();
    if (state.pendingFit) { state.pendingFit = false; fitCurrent(); }
  }).catch(e => { console.warn('District outlines unavailable', e); partial('districts'); });
}

/* ---------- breadcrumb ---------- */
function currentCrumbs() {
  const r = state.panel.mode === 'place' ? rowByKey(state.panel.id) : null;
  return buildBreadcrumb(M(), state.sel, r ? subs.crumbOf(r, state.metric) : subs.crumb(state.sub));
}
function renderCrumbs() {
  const crumbs = currentCrumbs();
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  // Tab title: what the view shows, then the product, ≤ 60 characters (LDS FAVICON-01, js/shell/title.js).
  const r = state.panel.mode === 'place' ? rowByKey(state.panel.id) : null;
  const place = crumbs[crumbs.length - 1].label;
  document.title = pageTitle(r ? placeName(r) || place : `${DATASET.nameTh} ${place}`);
  return crumbs;
}

/* ---------- panel ---------- */
function areaSummary(sel = state.sel) {
  const m = M(), lvl = levelOf(sel);
  const area = lvl === 'district' ? m.districts[sel.district] : lvl === 'province' ? m.provinces[sel.province] : m.country;
  const rows = areaRows(state.totals, sel);
  const pop = Number.isFinite(area.pop) && area.pop > 0 ? area.pop : null;
  return {count: rows.length, pop, perCapita: perCapita(rows.length, pop),
    areaName: lvl === 'country' ? 'ประเทศไทย' : lvl === 'district' ? districtLabel(area) : area.name};
}

/** Children of the compared area with their 41-sample colours and focus flags (map, labels, panel ranking). */
function comparisonModel() {
  const m = M(), cmpSel = compareSelection();
  const summary = summarizeChildren(m, state.totals, cmpSel);
  const value = c => (state.metric === 'capita' ? c.perCapita : c.count);
  const classes = buildScale(summary.map(value), {metric: state.metric});
  const childLevel = CHILD_LEVEL[levelOf(cmpSel)];
  const focusIds = new Set(state.focus.level === childLevel ? state.focus.ids : []);
  const anyFocus = focusIds.size > 0;
  const everyArea = state.focus.mode !== 'explicit' && state.sel.district < 0;
  const ranked = rankChildren(summary, state.metric);
  const rank = new Map(ranked.map((c, i) => [c.index, i + 1]));
  const items = summary.map(c => {
    const cls = classify(value(c), classes);
    const focused = !anyFocus || focusIds.has(c.index);
    const coloured = focused || everyArea;      // the areas a page picks itself get a strong outline, never the only colour
    return {...c, cls, fill: cls.fill, state: cls.state, rank: rank.get(c.index), focused, coloured, quiet: !focused, selected: c.level === 'district' && c.index === state.sel.district};
  });
  const byIndex = new Map(items.map(i => [i.index, i]));
  return {cmpSel, childLevel, classes, items, ranked: ranked.map(c => byIndex.get(c.index)), anyFocus};
}

/**
 * The listings of the open area that stand in none of its children, so on no district or province of the map: in a
 * province, a listing without a drawn reference point; for the country, a listing whose registry row names no
 * province. The panel lists the first of them by name; the table holds them all.
 */
function unplacedListings() {
  const lvl = level();
  if (lvl === 'district') return null;
  const rows = state.scopeRows.filter(r => (lvl === 'country' ? r.p < 0 : r.d < 0));
  if (!rows.length) return null;
  const title = lvl === 'country' ? 'รายการที่ยังไม่ระบุจังหวัด' : `รายการที่ยังไม่อยู่ใน${districtNoun(province())}ใด`;
  return {total: rows.length, title, rows: [...rows].sort(byName).slice(0, 8)};
}

/* ---------- people in the area over time ---------- */
/** The name a trend file's area reads under, in the page's language: the country, the province, the district. */
function trendName(at) {
  const m = M(), en = LANG === 'en';
  if (at === 'TH') return en ? 'Thailand' : 'ประเทศไทย';
  const [code, , district] = at.split('/');
  if (!district) { const p = m.provinceByAbbr.get(code); return (en ? p?.nameEn : p?.name) || code; }
  const d = m.districtByCode.get(district);
  if (!d) return at;
  return en && d.nameEn ? `${d.nameEn} District` : districtLabel(d);
}
/**
 * The reading for the country, a province or a district, with the source for the panel's foot line: the area's people
 * whatever the filters, because the file counts people, never places. Starts the load it still needs.
 */
function trendCtx() {
  const at = trendAt(M(), state.sel);
  if (!at) return null;
  const file = contextFile(at);
  const doc = state.trend.docs.get(file);
  if (!doc) { loadTrend(file); return null; }
  const html = trendBlocks(doc, at, {chip: state.trendChip, t: state.t, nameOf: trendName, lang: LANG});
  return html ? {html, source: trendSource(doc, LANG)} : null;
}
/** Fetch one file once; a failure is said once (`trend`) and the views go on without the section. */
function loadTrend(file) {
  const t = state.trend;
  if (t.docs.has(file) || t.loading.has(file) || t.failed.has(file)) return;
  t.loading.add(file);
  fetchJSON(file, {timeout: 90000})
    .then(json => {
      const doc = contextDoc(json);   // the population pack of the place holds five measures
      if (!validTrend(doc)) throw new Error(`Invalid trend file ${file}`);
      t.docs.set(file, doc);
      if (state.model) renderPanel();
    })
    // A 404 is a site that does not carry the shared file (a site that publishes only some of the demos): the section is
    // not offered there, nothing is missing. Any other failure is said once.
    .catch(e => { t.failed.add(file); if (e?.status !== 404) partial('trend'); console.warn('trend', e); })
    .finally(() => t.loading.delete(file));
}
/** A range chip: redraw the reading with that range and keep the keyboard on the chip pressed. */
function setTrendChip(chip) {
  state.trendChip = chip;
  renderPanel();
  document.querySelector(`#panel-view [data-trend-chip="${CSS.escape(chip)}"]`)?.focus({preventScroll: true});
}

// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one, or the market that is open.
const market = createMarket({fetchJSON, dataset: 'marketfoodcourt'});
function marketView() {
  if (state.panel.mode === 'sub') return {code: `${provinceOfCode(state.sub)}/S/${state.sub}`};
  const {mode, id} = state.panel, m = M(), r = mode === 'place' && rowByKey(id);
  if (r) return hasPoint(r) ? {lon: r.lon, lat: r.lat, province: m.provinces[r.p]?.abbr || '', district: m.districts[r.d]?.code || ''} : {code: r.p >= 0 ? trendAt(m, {province: r.p, district: r.d}) : ''};
  return {code: trendAt(m, state.sel)};
}

function renderPanel() {
  const view = $('panel-view'), m = M(), mode = state.panel.mode;
  renderCrumbs();
  state.compare = comparisonModel();
  const base = {asOf: m.meta?.registry?.asOf || '', peopleMonth: m.meta?.people?.month || '', kindName: kindLabel, placeName, otherName, subject: subject()};
  let html = '';
  if (mode === 'district') {
    const p = buildDistrictProfile(m, state.filtered, state.panel.id);
    if (p) html = renderDistrict(p, {...base, trend: trendCtx(), subareas: subareasHTML()});
  } else if (mode === 'sub') {
    // The district's own panel over the listings of one subdistrict (js/sublevel.js#subView says what differs).
    html = openSub() ? renderDistrict({...buildSubProfile(m, state.subLevel, state.sub, state.scopeRows), sub: subs.view(state.subLevel, state.sub, {names: namesAbove()})}, {...base, trend: null}) : subs.waitingHtml(openDistrict());
  } else if (mode === 'place') {
    const r = rowByKey(state.panel.id);
    const d = buildPlaceDetail(m, r, state.filtered);
    if (d) html = renderPlace(d, {...base, building: hasPoint(r) ? buildingText(r) : '', trend: null, production: r.p >= 0 ? productionURL(m, {province: r.p, district: r.d}) : ''});
  }
  if (!html) {
    const nouns = levelNouns(m, state.sel);
    const summary = areaSummary();
    const focusNames = state.focus.mode === 'explicit' ? state.compare.items.filter(i => state.focus.ids.includes(i.index)).map(i => ({area: i.area, name: i.name})) : [];
    html = renderOverview({
      ...base, aha: state.aha, focusMode: focusMode(), focusNames, metric: state.metric,
      summary: {...summary, withPlaces: state.aha?.withPlaces ?? 0, childCount: state.aha?.children.length ?? 0, focusCount: inTotals(state.rows).length},
      register: registerSummary(state.scopeRows), unplaced: unplacedListings(),
      ranking: state.compare.ranked, nouns: {...nouns, childPictogram: {province: 'province', district: 'district'}[state.compare.childLevel] || 'area'},
      kindMix: kindMix(m, areaRows(state.totals, state.sel)), trend: trendCtx(),
    });
    renderMapAha();
  } else {
    $('map-aha').hidden = true;
  }
  view.innerHTML = html;
  market.mount(view, marketView(), {fold: '#ctx-trend'});
  view.dataset.mode = mode;
  const key = `${mode}:${state.panel.id}:${state.sel.province}:${state.sel.district}`;
  if (key !== renderPanel.lastKey) $('panel').scrollTop = 0;
  renderPanel.lastKey = key;
}

function renderMapAha() {
  const el = $('map-aha'), a = state.aha;
  if (!a || !a.top.length) { el.hidden = true; return; }
  el.hidden = $('panel').classList.contains('is-open');
  // On a phone this card is the first screen: the place, then the two figures of the register, then the finding.
  const reg = registerSummary(state.scopeRows);
  const crumb = `<p class="map-aha-crumb">${esc(breadcrumbText(currentCrumbs()))}</p><p class="map-aha-register"><span><b class="data-number">${num(reg.listed)}</b> รายการในทะเบียนวิจัย</span><span><b class="data-number">${num(reg.counted)}</b> ผ่านกฎนับ</span>${reg.waiting ? `<span><b class="data-number">${num(reg.waiting)}</b> รอตรวจ</span>` : ''}</p>`;
  const childThis = `${a.nouns.child}นี้`;
  const compare = a.popShare == null || !freshness.usable('area-people') ? '' : ` · มีคน${a.comparison === 'less' ? 'แค่' : ''} ${Math.round(a.popShare)}%`;
  el.innerHTML = focusMode() === 'explicit'
    ? `<div>${crumb}<h2>กำลังสำรวจ ${num(state.focus.ids.length)} ${esc(a.nouns.child)}</h2><p>${num(inTotals(state.rows).length)} รายการ</p></div><button type="button" class="btn" data-action="clear-focus">${esc(withNoun('ดูทุก', a.nouns.child))}</button>`
    : `<div>${crumb}<h2>${num(Math.round(a.share))}% ของรายการอยู่ใน${a.top.length > 1 ? ` ${num(a.top.length)} ` : ''}${esc(childThis)}</h2><p>${a.top.map(t => esc(t.name)).join(' · ')}${esc(compare)}</p></div>${focusMode() === 'auto'
      ? `<button type="button" class="btn" data-action="clear-focus">${esc(withNoun('ดูทุก', a.nouns.child))}</button>`
      : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>'}`;
}

/* ---------- navigation ---------- */
function pushHistory() { state.history.push({panel: {...state.panel}, sel: {...state.sel}, sub: state.sub, focusKeys: [...state.focusKeys], autoFocus: state.autoFocus}); if (state.history.length > 30) state.history.shift(); }

function goBack() {
  cancelPendingFit();
  // Every level change is a browser history entry (citymeter-shell): go up the way the browser's button does.
  if (nav.canGoBack()) { nav.back(); return; }
  const previous = state.history.pop();
  if (!previous) {
    if (state.panel.mode === 'place') { state.panel = areaPanel(); state.popup?.remove(); state.popup = null; update({fit: true}); return; }
    selectArea(state.sub ? state.sel : parentSelection(state.sel), {push: false});
    return;
  }
  state.panel = previous.panel; state.sel = previous.sel; state.sub = previous.sub || ''; state.focusKeys = previous.focusKeys; state.autoFocus = previous.autoFocus;
  state.popup?.remove(); state.popup = null;
  update({fit: true});
}

/** Drill to an area selection (country/province/district). */
function selectArea(sel, {push = true, fromMap = false} = {}) {
  cancelPendingFit();
  const next = normalizeSelection(M(), sel);
  if (push) pushHistory();
  state.sel = next;
  state.sub = sel.sub || '';
  state.focusKeys = [];
  state.autoFocus = true;
  state.panel = areaPanel();
  state.popup?.remove(); state.popup = null;
  update({fit: true});
  if (!fromMap && next.district >= 0) openMobilePanel();
}

function selectAreaByLevel(lvl, index, opts) {
  if (lvl === 'province') selectArea({province: index}, opts);
  else if (lvl === 'district') selectArea({district: index}, opts);
}

function selectPlace(key, {fly = true, showPopup = false, fromPin = false} = {}) {
  const r = rowByKey(key);
  if (!r) return;
  if (waitFor([r], () => selectPlace(key, {fly, showPopup, fromPin}))) return;
  cancelPendingFit();
  if (!(state.panel.mode === 'place' && state.panel.id === key)) pushHistory();
  state.panel = {mode: 'place', id: key};
  state.sel = placeSelection(r);
  state.sub = '';
  state.focusKeys = [];
  update();
  if (state.loaded) {
    // An opened listing is framed from above, wherever it was opened from (a pin, a list, a link).
    if (hasPoint(r) || fly || cameraPreset() !== state.lastPreset) fitCurrent();
    state.lastPreset = cameraPreset();
    state.popup?.remove(); state.popup = null;
    if (showPopup && hasPoint(r) && !mobilePortrait()) {
      const wrap = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p');
      h.textContent = placeName(r);
      p.textContent = pinWords(r);
      wrap.append(h, p);
      state.popup = new maplibregl.Popup({maxWidth: '280px', offset: 14, closeButton: true}).setLngLat([r.lon, r.lat]).setDOMContent(wrap).addTo(state.map);
    }
  }
  if (!fromPin || mobilePortrait()) openMobilePanel();
  announce(`เลือก ${placeName(r)}`);
}

function exploreTop() { state.autoFocus = true; state.focusKeys = []; update({fit: true}); closeMobilePanel(); }
function clearFocus() { state.autoFocus = false; state.focusKeys = []; update({fit: true}); }

function clearFilter(key) {
  if (key === 'all') { for (const k of FIELDS) { state.filters[k] = ''; $(k).value = ''; } }
  else { state.filters[key] = ''; $(key).value = ''; }
  if (state.panel.mode === 'place') state.panel = areaPanel();
  update({fit: false});
}

function setFilter(key, value) {
  state.filters[key] = value;
  $(key).value = value;
  if (state.panel.mode === 'place') { state.panel = areaPanel(); state.history = []; }
  update({fit: false});
}

function setMetric(metric) {
  if (!['count', 'capita'].includes(metric) || metric === state.metric) return;
  state.metric = metric;
  update();
  announce(metric === 'capita' ? 'แสดงจำนวนรายการต่อประชากร 10,000 คน' : 'แสดงจำนวนรายการ');
}

function openTable() {
  $('results').hidden = false;
  closeMobilePanel();
  $('toggle-table').focus({preventScroll: true});
}

function onPanelAction(event) {
  const chip = event.target.closest('[data-trend-chip]');
  if (chip) { setTrendChip(chip.dataset.trendChip); return; }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action, id, value, level: lvl, index} = target.dataset;
  switch (action) {
    case 'select-area': selectAreaByLevel(lvl, Number(index)); break;
    case 'select-sub': case 'crumb-sub': selectSub(id); break;
    case 'select-place': selectPlace(id); break;
    case 'filter-kind': setFilter('kind', value); break;
    case 'set-cohort': setFilter('cohort', value); openTable(); break;
    case 'back': goBack(); break;
    case 'explore-top': exploreTop(); break;
    case 'clear-focus': clearFocus(); break;
    case 'set-metric': setMetric(value); break;
    case 'open-charts': openInsights(true); closeMobilePanel(); break;
    case 'open-table': openTable(); break;
    case 'clear-filter': clearFilter(id); break;
    case 'crumb-country': selectArea({...NO_SELECTION}); break;
    case 'crumb-province': { const p = M().provinceByAbbr.get(id); if (p) selectArea({province: p.index}); break; }
    case 'crumb-area': { const d = M().districtByCode.get(id); if (d) selectArea({district: d.index}); break; }
    case 'crumb-expand': { const ol = target.closest('.crumbs'); ol.classList.add('is-expanded'); target.setAttribute('aria-expanded', 'true'); ol.querySelector('.crumb:not(.crumb-more)')?.focus({preventScroll: true}); break; }
    default: break;
  }
}

/* ---------- area selects (filter panel) ---------- */
function fillSelect(id, items, placeholder) {
  const s = $(id);
  s.replaceChildren();
  const o = document.createElement('option'); o.value = ''; o.textContent = placeholder; s.append(o);
  for (const [value, label] of items) { const x = document.createElement('option'); x.value = value; x.textContent = label; s.append(x); }
}
function syncAreaSelects() {
  const m = M(), p = province();
  $('province').value = p ? p.abbr : '';
  const dKey = `${state.sel.province}`;
  if ($('district').dataset.for !== dKey) {
    fillSelect('district', p ? m.districtsOf[p.index].map(i => [m.districts[i].code, m.districts[i].name]).sort((a, b) => a[1].localeCompare(b[1], 'th')) : [], p ? `ทุก${districtNoun(p)}` : 'เลือกจังหวัดก่อน');
    $('district').dataset.for = dKey;
  }
  $('district').disabled = !p;
  $('district').value = state.sel.district >= 0 ? m.districts[state.sel.district].code : '';
  $('district-label').textContent = p ? districtNoun(p) : 'อำเภอ / เขต';
}

/* ---------- legend ---------- */
function renderLegend() {
  // The open district is read by its subdistricts: their word, their scale, and the hatch where one is not known.
  const sub = state.showAreas ? state.subLevel : null, key = sub && subs.key(sub, 'จำนวนรายการ', namesAbove());
  const c = sub ? {...state.compare, classes: levelClasses(sub)} : state.compare;
  const steps = $('legend-steps');
  const nounOf = {province: 'จังหวัด', district: districtNoun(province())};
  const noun = sub ? subs.word(sub) : nounOf[c?.childLevel] || 'พื้นที่';
  $('legend-title').textContent = `${noun} · ${METRICS[state.metric].legend}`;
  if (!c || !c.classes.classes.length) steps.innerHTML = `<span class="hint">${esc(withNoun('ไม่มี', noun))}ที่พบรายการในตัวกรองนี้</span>`;
  else {
    steps.innerHTML = rampHTML(c.classes, {unit: state.metric === 'capita' ? 'รายการต่อ 1 หมื่นคน' : 'รายการ', what: noun}) +
      (c.classes.zeroCount ? `<span class="legend-step" title="${esc(noun)}ที่ไม่พบรายการในตัวกรองนี้"><i class="legend-zero" aria-hidden="true"></i>0</span>` : '') +
      (c.classes.noDataCount ? `<span class="legend-step" title="${esc(noun)}ที่ไม่มีข้อมูลประชากร จึงไม่คิดจำนวนต่อคน"><i class="legend-nodata" aria-hidden="true"></i>ไม่มีข้อมูล</span>` : '');
    $('legend-areas').title = `${METRICS[state.metric].legend} · ไล่สี 41 ขั้นของ LDS ตามลำดับค่าของ${noun}ที่เทียบกัน (${c.classes.classCount} ขั้นมี${noun}) · สีเดียวกันทั้งสองธีม`;
  }
  for (const b of document.querySelectorAll('#legend-metric [data-value]')) b.setAttribute('aria-pressed', String(b.dataset.value === state.metric));
  document.querySelector('.map-panel').classList.toggle('is-3d', state.view3d);
  document.querySelector('.map-panel').classList.toggle('metric-capita', state.metric === 'capita');
  if (key) { $('legend-title').textContent = key.name; $('legend-areas').title = key.title; steps.insertAdjacentHTML('beforeend', key.hatch); }
}

/* ---------- charts ---------- */
let chartDispose = null;
function drawChart() {
  if (!state.model) return;
  chartDispose?.(); chartDispose = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === state.view));
  $('chart').setAttribute('aria-labelledby', 'tab-' + state.view);
  const c = state.compare || comparisonModel();
  const nounOf = {province: 'จังหวัด', district: districtNoun(province())};
  $('insight-title').textContent = withNoun('เปรียบเทียบ', nounOf[c.childLevel] || 'พื้นที่');
  $('chart-scope').textContent = `${num(areaRows(state.totals, c.cmpSel).length)} รายการในยอดของ${levelNouns(M(), c.cmpSel).areaName}`;
  if ($('insight-content').hidden) return;
  chartDispose = renderInsightChart({elementId: 'chart', view: state.view, theme: theme(), model: M(), rows: state.totals, compareSel: c.cmpSel, metric: state.metric,
    selectedIndex: state.sel.district >= 0 ? state.sel.district : -1, childNoun: nounOf[c.childLevel]}, selection => {
    if (selection.type === 'area') selectAreaByLevel(selection.level, selection.index, {fromMap: true});
  });
}

function openInsights(open) {
  $('insight-content').hidden = !open;
  $('insights').classList.toggle('is-collapsed', !open);
  $('toggle-insights').setAttribute('aria-expanded', String(open));
  $('toggle-insights').textContent = open ? 'ย่อกราฟ' : 'เปิดกราฟ';
  requestAnimationFrame(() => { syncBottomPanel(); drawChart(); });
}

function syncBottomPanel() {
  document.documentElement.style.setProperty('--bottom-panel-height', `${$('insights').getBoundingClientRect().height}px`);
  state.pins?.layout();
  state.labels?.layout();
}

/* ---------- table ---------- */
function renderTable() {
  const m = M(), pageSize = 25, start = state.page * pageSize, rs = state.scopeRows.slice(start, start + pageSize);
  $('result-rows').innerHTML = rs.map(r => {
    const kind = m.kindById.get(r.kind), status = statusOf(r);
    const point = hasPoint(r) ? `<small class="data-number">${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</small>${r.unverified ? `<small>${esc(UNVERIFIED_LABEL)}</small>` : ''}` : `<span class="hint">${r.flags & FLAG_POINT_CONFLICT ? 'จุดอยู่นอกจังหวัดของแถว ไม่แสดง' : 'ยังไม่มีจุดอ้างอิง'}</span>`;
    const written = r.d < 0 && r.dLabel ? `<small>ทะเบียนเขียนว่าอยู่ <span>${esc(districtNoun(m.provinces[r.p]))}${esc(r.dLabel)}</span></small>` : '';
    return `<tr><td><button type="button" class="row-name" data-id="${esc(r.key)}">${esc(placeName(r))}</button><small class="data-number id-text">${esc(r.id)}</small></td>
      <td><span class="kind-cell"><i class="category-swatch kind-${esc(r.kind)}" aria-hidden="true"></i><span>${esc(kind?.th || '')}</span></span>${r.typeLabel && r.typeLabel !== kind?.th ? `<small>${esc(r.typeLabel)}</small>` : ''}</td>
      <td>${esc(areaText(r))}${written}</td>
      <td><span class="count-status${r.counted ? '' : ' is-waiting'}">${esc(countLabel(r))}</span>${r.inTotal ? '' : '<small>ไม่รวมในยอดของพื้นที่</small>'}<small>${esc(status.label)}</small></td>
      <td>${point}</td>
      <td class="links">${link(r.source, 'แหล่งที่ทะเบียนอ้าง') || (r.sourceSite ? `<span class="source-site" translate="no">${esc(r.sourceSite)}</span><small>ไม่แสดงลิงก์</small>` : '<span class="hint">ไม่มีลิงก์</span>')}${r.checked ? `<small>${esc(thaiDate(r.checked))}</small>` : ''}</td></tr>`;
  }).join('') || '<tr><td colspan="6">ไม่พบรายการตามตัวกรอง</td></tr>';
  $('page-label').textContent = state.scopeRows.length ? `${num(start + 1)}–${num(Math.min(start + pageSize, state.scopeRows.length))} / ${num(state.scopeRows.length)}` : '0';
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = start + pageSize >= state.scopeRows.length;
  for (const b of $('result-rows').querySelectorAll('[data-id]')) b.onclick = () => { selectPlace(b.dataset.id); $('panel').scrollTop = 0; };
}

/* ---------- map ---------- */
function cameraPadding() {
  const height = $('map').clientHeight, panel = $('insights').getBoundingClientRect().height;
  const edge = Math.min(48, Math.max(12, (height - panel) / 6));
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const aha = $('map-aha'), legend = $('map-legend');
  const chromeTop = !aha.hidden && aha.offsetHeight ? aha.getBoundingClientRect().top : legend.offsetHeight ? legend.getBoundingClientRect().top : null;
  let bottom = chromeTop != null ? height - (chromeTop - mapTop) + 12 : panel + edge;
  if (mobilePortrait() && $('panel').classList.contains('is-open')) bottom = Math.max(bottom, Math.round(window.innerHeight * 0.64) - (window.innerHeight - height - mapTop) + 8);
  return {top: Math.max(edge, toolbar.bottom - mapTop + 12), left: edge, right: edge, bottom: Math.min(height * 0.7, bottom)};
}
function pitchedPadding() {
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  return {top: Math.round(toolbar.bottom - mapTop + 12), bottom: Math.round($('insights').getBoundingClientRect().height + 40), left: 24, right: 24};
}

/** Bounding box of the current area: district, province, or the country. */
function currentBBox() {
  const m = M(), lvl = level(), sub = openSub();
  if (sub) return sub.bbox;
  if (lvl === 'district') return m.districts[state.sel.district].bbox;
  if (lvl === 'province') return m.provinces[state.sel.province].bbox;
  return THAILAND;
}

/** The outline of the open subdistrict or district; null without one. */
const currentFeature = () => openSub()?.feature || (level() === 'district' && province() ? provinceGeoNow(province().code)?.districts.get(M().districts[state.sel.district].code) : null) || (openDistrict() ? subs.outline(openDistrict()) : null);
/** Outline vertices of the open district (thinned to ≤ 400), so a pitched fit frames the shape, not its bounding box. */
function currentOutline() {
  if (level() !== 'district') return null;
  const f = currentFeature();
  if (!f?.geometry) return null;
  const pts = [];
  const walk = v => { if (typeof v[0] === 'number') pts.push([v[0], v[1]]); else v.forEach(walk); };
  walk(f.geometry.coordinates);
  const step = Math.max(1, Math.ceil(pts.length / 400));
  return pts.filter((_, i) => i % step === 0);
}

function fitBBox(bbox, {instant = false, points = null, feature = null} = {}) {
  if (!state.loaded || !bbox) return;
  const wide = bbox[2] - bbox[0] > 0.3 || bbox[3] - bbox[1] > 0.3;
  const preset = wide || mobilePortrait() ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan';
  const b = new maplibregl.LngLatBounds([bbox[0], bbox[1]], [bbox[2], bbox[3]]);
  fitArea(state.map, b, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), key: pitched ? $('map-legend') : null, feature, maxZoom: 16, minZoom: 4, animate: animate() && !instant,
    shift: mobilePortrait() ? -0.08 : null, points: pitched && points?.length ? points : null});
}

function fitCurrent({instant = false} = {}) {
  if (!state.loaded) return;
  if (state.panel.mode === 'place') {
    // The open place from above; a place without a drawn point shows its area.
    const r = openPlace();
    if (r) { fitOpenPlace(r, {instant}); return; }
  }
  state.placeFit = null;
  fitBBox(currentBBox(), {instant, points: currentOutline(), feature: currentFeature()});
}

/** Area features for the two choropleth layers at the current selection. */
function areaLayerModel() {
  const m = M(), lvl = level(), c = state.compare, show = state.showAreas;
  const byChild = new Map(c.items.map(i => [i.index, i]));
  const g = province() ? provinceGeoNow(province().code) : null;
  const provinces = (state.provinceGeo?.features || []).map(f => {
    const p = m.provinceByCode.get(String(f.id ?? f.properties?.code));
    if (!p) return null;
    const item = c.childLevel === 'province' ? byChild.get(p.index) : null;
    return {feature: f, index: p.index, key: p.code, name: p.name,
      fill: item?.fill, filled: show && item ? item.coloured : false, zero: item?.state === 'measured_zero',
      quiet: item ? item.quiet : true, selected: p.index === state.sel.province, outlined: true};
  }).filter(Boolean);
  const districts = g && lvl !== 'country' ? m.districtsOf[state.sel.province].map(i => {
    const d = m.districts[i], f = g.districts.get(d.code);
    if (!f) return null;
    // The open district gives way to its subdistricts (js/sublevel.js): neither its fill nor its selection stroke is drawn.
    const item = c.childLevel === 'district' ? byChild.get(i) : null, under = Boolean(state.subLevel) && i === state.sel.district;
    return {feature: f, index: i, key: d.code, name: d.name, fill: item?.fill, filled: !under && (show && item ? item.coloured : false), zero: !under && item?.state === 'measured_zero',
      quiet: item ? item.quiet : i !== state.sel.district, selected: i === state.sel.district && !under, outlined: true};
  }).filter(Boolean) : [];
  return {province: provinces, district: districts};
}

/** The labels of the compared areas: areas with a listing in the rows on view, and the selected area (js/hierarchy.js labelItems). */
function labelModel() {
  const c = state.compare;
  return labelItems(c.items).map(i => {
    const value = state.metric === 'capita' ? (i.perCapita == null ? '—' : formatMetric(i.perCapita, 'capita')) : num(i.count);
    const valueText = state.metric === 'capita' ? (i.perCapita == null ? 'ไม่มีข้อมูลประชากร' : `${formatMetric(i.perCapita, 'capita')} รายการต่อ 1 หมื่นคน`) : `${num(i.count)} รายการ`;
    return {index: i.index, level: i.level, key: i.key, name: i.name, center: i.area.label || null, valueLabel: value, aria: `${i.name}: ${valueText} กดเพื่อดูพื้นที่นี้`,
      state: i.state, quiet: i.quiet, selected: i.selected, rank: i.rank};
  }).filter(x => !state.subLevel || x.level === 'province');      // inside a district the chips of its subdistricts carry the names and the figures (js/sublevel.js)
}

function updatePins() {
  if (!state.pins || !state.map) return;
  const map = state.map;
  if (map.getZoom() < LABEL_MIN_ZOOM) { state.pins.update([]); return; }
  const b = map.getBounds(), padX = (b.getEast() - b.getWest()) * 0.15, padY = (b.getNorth() - b.getSouth()) * 0.15;
  const w = b.getWest() - padX, e = b.getEast() + padX, s = b.getSouth() - padY, n = b.getNorth() + padY;
  const c = map.getCenter();
  const focusRows = state.focus.level === 'all' ? state.filtered : state.filtered.filter(r => rowInFocus(r, state.focus));
  let inView = focusRows.filter(r => hasPoint(r) && r.lon >= w && r.lon <= e && r.lat >= s && r.lat <= n);
  if (inView.length > MAX_PINS) inView = inView.map(r => [r, (r.lon - c.lng) ** 2 + (r.lat - c.lat) ** 2]).sort((a, z) => a[1] - z[1]).slice(0, MAX_PINS).map(x => x[0]);
  const selected = state.panel.mode === 'place' ? rowByKey(state.panel.id) : null;
  if (selected && hasPoint(selected) && !inView.includes(selected)) inView.push(selected);
  state.pins.update(inView);
  state.pins.select(selected?.key || '');
}

/** A square (a closed ring) reaching `metres` each way round a point. */
function squareRound(lon, lat, metres) {
  const dy = metres / 110574, dx = metres / (111320 * Math.cos((lat * Math.PI) / 180));
  return [[lon - dx, lat - dy], [lon + dx, lat - dy], [lon + dx, lat + dy], [lon - dx, lat + dy], [lon - dx, lat - dy]];
}

/** The rounded city model is drawn for one compact part only: around the open place, or the open district when it is small. */
function massingInput() {
  const m = M(), r = openPlace();
  if (r) return {regions: [LOOK.around([[r.lon, r.lat], ...(state.buildings?.rings() || []).flat()])], anchors: [[r.lon, r.lat]]};
  if (state.sel.district >= 0) {
    const sub = openSub(), district = sub || m.districts[state.sel.district], b = district.bbox;
    const f = sub ? sub.feature : provinceGeoNow(m.provinces[district.p].code)?.districts.get(district.code);
    if (f && b && b[2] - b[0] < 0.08 && b[3] - b[1] < 0.08) return {regions: outerRings(f), anchors: district.label ? [district.label] : []};
    return {regions: [], anchors: district.label ? [district.label] : []};
  }
  return {regions: [], anchors: []};
}

/** The places whose buildings are coloured: those that pass the filters, while none is open. The grey buildings leave them out. */
const litPlaces = v => (openPlace() ? [] : state.filtered.filter(r => r.lon >= v.west && r.lon <= v.east && r.lat >= v.south && r.lat <= v.north && hasPoint(r)).map(r => ({id: r.key, lon: r.lon, lat: r.lat, province: M().provinces[r.p]?.abbr || ''})));
const litRings = () => state.lit?.rings() || [];
function updateSpatialLayers() {
  if (!state.loaded) return;
  state.lit?.update();
  if (state.placesDirty) { state.places?.update(state.filtered); state.placesDirty = false; }
  state.places?.setFocus(state.focus);
  state.areas?.update(areaLayerModel());
  subs.draw({level: state.subLevel, selected: state.sub, visible: state.showAreas, chips: state.panel.mode !== 'place'});
  const childLevel = state.compare.childLevel;
  state.labels?.update(state.showAreas ? labelModel() : [], {minZoom: 0, maxZoom: LABEL_MAX_ZOOM[childLevel] ?? 16, detailZoom: FILL_MAX_ZOOM[childLevel] ?? 14.5});
  updatePins();
  state.buildings?.update({places: placesForBuildings()});
  syncOpenPlace();
  updateMassing();
}

/* ---------- the open listing on the map: its building, its frame, its neighbours (js/look.js) ---------- */

/** The open listing, when it has a point on the map. */
const openPlace = () => { const r = state.panel.mode === 'place' ? rowByKey(state.panel.id) : null; return r && hasPoint(r) ? r : null; };
/**
 * The open listing as the shared finder reads it (js/shell/venue-campus.js installPlaceBuildings): every building of the
 * checked site its own id has (a market of several buildings), else the building its point stands in, else the nearest one
 * within the shared reach, else none. Never by a name, and a food court in a mall is not the whole mall.
 */
function placesForBuildings() {
  const r = openPlace();
  return r ? [{id: r.key, siteId: r.key, lon: r.lon, lat: r.lat, province: M().provinces[r.p]?.abbr || '', rowIds: [r.key], label: placeName(r)}] : [];
}
/** Which building is the open listing's and how it was found, in the page's language (js/panel.js buildingLine). */
const buildingText = r => buildingLine(state.buildings?.stateOf(r.key), {lang: LANG, foodcourt: r.kind === 'foodcourt', unverified: r.unverified,
  far: Boolean(state.map) && state.map.getZoom() < CAMPUS_MIN_ZOOM, mapFailed: !$('map-failure').hidden});
/** The marker of the open listing stands on the roof of the building its point is in; elsewhere it keeps its point. */
function roofOf(r) {
  if (!state.view3d || openPlace()?.key !== r.key) return null;
  const s = state.buildings?.stateOf(r.key);
  return s && ['inside', 'site'].includes(s.how) && s.distanceM <= PIN_TOLERANCE_M ? state.buildings.anchorOf(r.key) : null;
}
/** What follows the building of the open listing: its line on the card, and the ring round its point, which would lie on the ground under a marker on the roof. */
function syncOpenPlace() {
  const r = openPlace(), el = $('place-building');
  state.places?.select(r && !roofOf(r) ? r.key : '');
  if (r && el) { const text = buildingText(r); if (el.textContent !== text) el.textContent = text; }
}
/** The free part of the map in its own pixels: under the toolbar, above the tray, the key's strip or a phone's sheet. */
function freeBox() {
  const el = $('map'), pad = mobilePortrait() || !state.view3d ? cameraPadding() : pitchedPadding();
  return {left: pad.left, top: pad.top, right: el.clientWidth - pad.right, bottom: el.clientHeight - pad.bottom};
}
/** What the camera frames of the open listing: its lit buildings with their roofs, else a square of the ground round its point. */
function openPoints(r) {
  const lit = (state.buildings?.features() || []).flatMap(f => f.geometry.coordinates[0].flatMap(([x, y]) => [[x, y, 0], [x, y, state.view3d ? f.properties.display_height_m : 0]]));
  return lit.length ? lit : squareRound(r.lon, r.lat, 60).map(([x, y]) => [x, y, 0]);
}
/**
 * The camera of an opened listing, wherever it was opened from: from above, with the preset and the closest zoom of its
 * family; a market larger than that view is fitted to the free part of the map with a margin.
 */
function fitOpenPlace(r, {instant = false} = {}) {
  if (state.framing) return;
  const preset = state.view3d ? LOOK.cameraOnOpen('point') : 'plan';
  state.placeFit = state.placeFit?.key === r.key ? {...state.placeFit, times: state.placeFit.times + 1} : {key: r.key, times: 1, moved: false};
  // The fit tries several cameras. Each may draw the buildings anew for its zoom, and that must not ask for another fit.
  state.framing = true;
  try { fitBuilding(state.map, openPoints(r), {box: freeBox(), preset, bearing: state.view3d ? LOOK.open.bearing : 0, maxZoom: LOOK.open.zoom, minZoom: 13, fill: 0.86, animate: animate() && !instant}); } finally { state.framing = false; }
}
/**
 * The buildings of the open listing are read after the camera has gone to its point: it moves again only when a part of
 * them stands outside the free part of the map, at most twice, and never after the reader has moved the map.
 */
function refitOpenPlace() {
  const r = openPlace(), fit = state.placeFit;
  if (state.framing || !r || !state.loaded || fit?.key !== r.key || fit.moved || fit.times > 2) return;
  if (state.map.isMoving()) { state.map.once('moveend', refitOpenPlace); return; }
  if (!state.buildings?.features().length) return;
  const box = freeBox(), b = screenBounds(state.map, openPoints(r));
  if (!b || b.minX < box.left || b.maxX > box.right || b.minY < box.top || b.maxY > box.bottom) fitOpenPlace(r);
}
/** The finder found, lost or finished a building of the open listing: the card, the neighbours, the marker and the frame follow. */
function onBuildings() {
  syncOpenPlace();
  updateMassing();
  state.pins?.layout();
  refitOpenPlace();
}
/**
 * The grey buildings are context: the neighbours of the open listing (LOOK.around) or of a compact open district are
 * solid and rounded like its own buildings, which are left out of them, and one that hides them from the camera is see-through.
 */
function updateMassing() {
  if (!state.massing || !state.map) return;
  const r = openPlace(), lit = r ? state.buildings?.features() || [] : [], {regions, anchors} = massingInput();
  $('legend-site').hidden = !lit.length;
  state.massing.setScene(lit.length && state.view3d ? 'ground' : 'default', lit.map(f => ({ring: f.geometry.coordinates[0], height: f.properties.display_height_m})));
  state.massing.update({regions, hosts: r ? state.buildings?.rings() || [] : litRings(), anchors, enabled: true, city: state.view3d, zoom: state.map.getZoom(), latitude: state.map.getCenter().lat})?.catch(e => console.warn('Massing', e));
}

function installSpatialLayers() {
  const map = state.map;
  state.loaded = true;
  state.parts.follow(state.map);
  // MapLibre 5.6.2 can throw in its tile cover when a pitched camera zooms out through 13–14 (js/shell/maplibre-guard.js).
  guardRetainedTiles(map, maplibregl.getVersion?.());
  const palette = basemapPalette(theme());
  // Places first: their click handler must win over the area under a dot.
  state.places = installPlacesLayer(map, {onSelect: key => selectPlace(key, {fly: false, showPopup: true, fromPin: true})});
  // While nothing is open, the places of a close view stand in their buildings (js/shell/lit-places.js).
  try { state.lit = installLitPlaces(map, {places: litPlaces, fetchJSON, scene: LOOK, beforeId: MASSING_BEFORE, onChange: () => updateSpatialLayers(), onSelect: ({id}) => selectPlace(id, {fly: false, showPopup: true, fromPin: true}), legend: document.querySelector('#map-legend .legend-marks')}); }
  catch (e) { state.lit = null; console.warn('Place buildings unavailable', e); }
  // The open listing's building first, then the grey tiers over it, all before the first label layer: a see-through building
  // writes its depth, so what is drawn after it and stands behind it would be lost (js/shell/scene.js). A modelled height is
  // believed here: a market also stands in a mall or a tower.
  state.buildings = installPlaceBuildings(map, {fetchJSON, beforeId: MASSING_BEFORE, scene: LOOK, modelMaxM: null, locateSites: false, onChange: onBuildings,
    onError: e => console.warn('Buildings unavailable', e?.message || e),
    colors: () => { const c = getComputedStyle(document.documentElement), of = name => c.getPropertyValue(name).trim(); return {fill: of(LOOK.tokens.place), near: of(LOOK.tokens.edge)}; }});
  state.massing = installMassing(map, {
    beforeId: MASSING_BEFORE, colors: {quiet: palette.massingQuiet, focus: palette.massingFocus, ground: palette.ground},
    tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : ''),
    onResult: result => { $('map-status').dataset.massing = `${result.features || 0}`; },
  });
  // The subdistricts of the open district (js/sublevel.js): under the roads, their outlines under the dots; a press on one
  // wins over the district under it, never over a dot, and a press inside the open one changes nothing.
  try {
    subs.install(map, {container: $('map'), beforeId: firstLineLayerId(map), lineBeforeId: PLACE_LAYERS.context, accept: event => !event.originalEvent?.__citymeterHandled,
      onPick: (code, event) => { if (event?.originalEvent) event.originalEvent.__citymeterHandled = true; if (code !== state.sub) selectSub(code, {fromMap: true}); }});
  } catch (e) { console.warn('Subdistricts unavailable', e); }
  state.areas = installAreaLayers(map, {linesBefore: PLACE_LAYERS.context, onSelect: (lvl, index) => selectAreaByLevel(lvl, index, {fromMap: true})});
  state.placesDirty = true;
  updateSpatialLayers();
  if (!state.initialCameraDone) { state.initialCameraDone = true; fitCurrent({instant: true}); }
}

/**
 * The map's attribution (OpenStreetMap, OpenMapTiles, CityMETER) must stay readable. On a phone:
 * - the live heights of the attribution and of the key are --attrib-height and --legend-height on .map-panel;
 * - where the key would stand over the attribution — open on load until the map is first moved, or folded to its
 *   button on a narrow screen — the key and the finding stand above it (.is-key-lifted);
 * - where the strip of map between the toolbar and the tray cannot hold the finding, the key and the attribution
 *   together (the chart open), the finding gives way (.is-crowded): the panel states it too.
 * Measured once a frame, outside the observer's own callback: hiding the finding changes a size it observes.
 */
function trackAttribution(map) {
  const panel = map.getContainer().closest('.map-panel');
  if (!panel || typeof ResizeObserver !== 'function') return null;
  const attribution = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  const legend = $('map-legend'), aha = $('map-aha'), tray = $('insights'), toolbar = panel.querySelector('.map-toolbar');
  let ahaHeight = 0, frame = 0;
  const set = () => {
    frame = 0;
    const phone = mobilePortrait();
    const a = attribution?.getClientRects().length ? attribution.getBoundingClientRect() : null;
    const k = legend?.getClientRects().length ? legend.getBoundingClientRect() : null;
    const attribHeight = a ? Math.ceil(a.height) : 0, legendHeight = k ? Math.ceil(k.height) : 0;
    panel.style.setProperty('--attrib-height', `${attribHeight}px`);
    panel.style.setProperty('--legend-height', `${legendHeight}px`);
    const lifted = phone && Boolean(a && k) && k.right > a.left - 4;        // side by side they need no lift
    panel.classList.toggle('is-key-lifted', lifted);
    if (!aha || !tray || !toolbar) return;
    if (aha.offsetHeight) ahaHeight = aha.offsetHeight;                      // kept while the finding is out of the way
    const room = tray.getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom;
    const need = 8 + ahaHeight + 8 + legendHeight + (lifted ? attribHeight + 14 : 8);
    panel.classList.toggle('is-crowded', phone && ahaHeight > 0 && need > room);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(set); };
  const observer = new ResizeObserver(schedule);
  for (const element of [attribution, legend, aha, tray, toolbar]) if (element) observer.observe(element);
  window.addEventListener('resize', schedule);
  set();
  return observer;
}

/** The map's status line: what is drawn at this zoom, in the page's counting unit. */
function mapStatus(stats = null) {
  const z = state.map ? state.map.getZoom() : 0;
  $('map-status').textContent = stats && z >= LABEL_MIN_ZOOM
    ? `${num(stats.visiblePins)} รายการในจอ · ชื่อ ${num(stats.visibleLabels)}/${num(stats.labelLimit)}`
    : `${num(state.rows.filter(hasPoint).length)} จุดในโฟกัส · ${num(state.filtered.length)} รายการตามตัวกรอง`;
}

function initMap() {
  if (!window.maplibregl) throw new Error('Map library is unavailable');
  try {
    state.mapTheme = theme();
    state.map = new maplibregl.Map({container: 'map', pixelRatio: budgetPixelRatio(mapBudget()), maxTileCacheZoomLevels: mapBudget().cacheZoomLevels, bounds: THAILAND, fitBoundsOptions: {padding: 24}, pitch: 0, maxPitch: 85, attributionControl: {compact: true}, style: buildMapStyle(state.mapTheme)});
    state.map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
    state.attribObserver = trackAttribution(state.map);
    state.labels = installAreaLabels(state.map, $('map'), {onSelect: (lvl, index) => selectAreaByLevel(lvl, index, {fromMap: true}), reservedBottom: bottomSpace, hostLabel: say('พื้นที่บนแผนที่')});
    state.pins = installPlacePins(state.map, $('map'), {
      reservedBottom: bottomSpace, nameOf: placeName, kindOf: pinWords, roofOf,
      onSelect: r => selectPlace(r.key, {fly: false, showPopup: true, fromPin: true}),
      onLayout: stats => mapStatus(stats),
    });
    let pinTimer = 0;
    state.map.on('moveend', () => { clearTimeout(pinTimer); pinTimer = setTimeout(() => { updatePins(); if (state.loaded) { updateMassingOnMove(); syncOpenPlace(); } }, 80); });
    state.map.on('zoomend', () => { if (state.map.getZoom() < LABEL_MIN_ZOOM) mapStatus(); });
    state.map.on('style.load', installSpatialLayers);
    state.map.on('dragstart', cancelPendingFit);
    state.map.on('movestart', e => { if (e.originalEvent && state.placeFit) state.placeFit.moved = true; });
    state.map.on('error', e => console.warn('Map resource', e.error?.message || e));
    // A lost WebGL context (a phone under memory pressure): say so and reload once, lean (js/shell/maplibre-guard.js).
    reloadOnContextLoss(state.map);
    // The same TileJSON MapLibre reads gives the tile template for the focus massing decoder.
    fetch(TILEJSON_URL).then(r => r.json()).then(j => { state.tileTemplate = j.tiles?.[0] || ''; if (state.loaded) updateSpatialLayers(); }).catch(e => { partial('basemap'); console.warn('TileJSON', e); });
  } catch (e) {
    state.loaded = false; state.initialCameraDone = false;
    for (const cleanup of [() => state.pins?.dispose(), () => state.labels?.dispose(), () => state.places?.dispose(), () => state.areas?.dispose(), () => state.buildings?.dispose(), () => state.massing?.dispose(), () => state.map?.remove()]) { try { cleanup(); } catch (err) { console.warn('Map cleanup', err); } }
    state.map = null; state.pins = null; state.labels = null; state.places = null; state.areas = null; state.massing = null; state.buildings = null;
    throw e;
  }
}
function updateMassingOnMove() {
  state.massing?.update({zoom: state.map.getZoom(), latitude: state.map.getCenter().lat})?.catch(() => {});
}

async function startMap() {
  const el = $('map-failure');
  // The places in view are drawn on their exact points: they come while the map's own code does.
  const near = lookInto();
  try { await loadMapLibrary(); await forParts(near); el.hidden = true; initMap(); }
  catch (e) {
    el.hidden = false;
    el.innerHTML = `<p>โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้</p><p class="hint" translate="no">${esc(e.message || '')}</p><button type="button" class="btn">ลองโหลดแผนที่ใหม่</button>`;
    el.querySelector('button').onclick = event => { event.target.disabled = true; startMap(); };
    console.warn(e);
  }
}

function toggle3d() {
  cancelPendingFit();
  state.view3d = !state.view3d;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  renderLegend();
  updateSpatialLayers();
  if (state.map) {
    applyPreset(state.map, state.view3d && state.map.getZoom() >= 11 ? cameraPreset() : 'plan', {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  saveURL();
}

/* ---------- mobile sheet ---------- */
function openMobilePanel() {
  if (!mobilePortrait()) return;
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
  $('map-aha').hidden = true;
}
function closeMobilePanel() {
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
  if (mobilePortrait()) {
    $('mobile-panel').focus({preventScroll: true});
    if (state.panel.mode === 'overview') renderPanel();
    if (wasOpen && state.loaded) fitCurrent();
    updateSpatialLayers();
  }
}

/* ---------- data loading ---------- */
function validProvinceFrames(value) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  return value.features.every(f => f?.type === 'Feature' && (f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon') && M().provinceByCode.has(String(f.id ?? f.properties?.code)));
}

/** Browser back / forward (citymeter-shell): show the level the restored address names. */
function restoreFromHistory() {
  cancelPendingFit();
  for (const k of FIELDS) state.filters[k] = '';
  Object.assign(state, {sel: {...NO_SELECTION}, sub: '', metric: 'count', view: 'ranking', focusKeys: [], autoFocus: true, panel: {mode: 'overview', id: ''}, history: [], t: ''});
  restoreFromURL();
  if (waitFor(openRows(), restoreFromHistory)) return;
  state.popup?.remove(); state.popup = null;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  update({fit: true});
}

function wireEvents() {
  for (const type of ['mousedown', 'touchstart', 'wheel']) $('map').addEventListener(type, cancelPendingFit, {capture: true, passive: true});
  let timer;
  for (const f of FIELDS) $(f).addEventListener(f === 'search' ? 'input' : 'change', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.filters[f] = $(f).value.trim ? $(f).value.trim() : $(f).value;
      if (state.panel.mode === 'place') { state.panel = areaPanel(); state.history = []; }
      update({fit: false});
    }, f === 'search' ? 200 : 0);
  });
  $('province').addEventListener('change', () => { const p = M().provinceByAbbr.get($('province').value); selectArea(p ? {province: p.index} : {...NO_SELECTION}); });
  $('district').addEventListener('change', () => { const d = M().districtByCode.get($('district').value); selectArea(d ? {district: d.index} : {province: state.sel.province}); });
  $('filters').addEventListener('reset', () => setTimeout(() => { for (const k of FIELDS) state.filters[k] = ''; selectArea({...NO_SELECTION}); }, 0));
  $('filters').addEventListener('submit', e => e.preventDefault());
  for (const id of ['panel-view', 'filter-chips', 'map-aha', 'crumbs', 'legend-metric']) $(id).addEventListener('click', onPanelAction);

  const tabs = [...document.querySelectorAll('[data-view]')];
  tabs.forEach((b, i) => {
    b.onclick = () => { state.view = b.dataset.view; drawChart(); saveURL(); };
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  });

  $('fit-map').onclick = () => fitCurrent();
  $('country-map').onclick = () => selectArea({...NO_SELECTION});
  $('bangkok-map').onclick = () => { const p = M().provinceByCode.get('10'); if (p) selectArea({province: p.index}); };
  $('toggle-3d').onclick = toggle3d;
  $('toggle-areas').onclick = () => { state.showAreas = !state.showAreas; $('toggle-areas').setAttribute('aria-pressed', String(state.showAreas)); updateSpatialLayers(); };
  $('mobile-panel').onclick = () => { $('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel(); };
  $('close-mobile-panel').onclick = closeMobilePanel;
  document.querySelector('.skip').onclick = () => { openMobilePanel(); $('dataset-title').focus(); };
  $('toggle-insights').onclick = () => openInsights($('insight-content').hidden);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncBottomPanel).observe($('insights')); else window.addEventListener('resize', syncBottomPanel);
  $('open-table').onclick = openTable;
  $('toggle-table').onclick = () => { $('results').hidden = true; $('open-table').focus(); };
  $('prev-page').onclick = () => { state.page--; renderTable(); };
  $('next-page').onclick = () => { state.page++; renderTable(); };
  $('theme').onchange = applyTheme;
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  const onColorChange = () => { if ($('theme').value === 'auto') applyTheme(); };
  if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorChange); else colorMedia.addListener(onColorChange);
  matchMedia('(max-width: 760px) and (orientation: portrait)').addEventListener?.('change', () => { if (!mobilePortrait()) $('panel').classList.remove('is-open'); renderPanel(); });
}

/**
 * A part of the data that did not load is said on the page (citymeter-shell, js/shell/launch.js `citymeter:partial`):
 * what is missing and what that does to the result on screen, with a reload that keeps the address. The words live
 * here, by part: [Thai name, Thai effect, English name, English effect].
 */
const PARTIAL = {
  'parts': ['จุดละเอียดของบางจังหวัด', 'จุดของจังหวัดนั้นอาจคลาดได้ราวหนึ่งกิโลเมตร ชื่อและจำนวนยังใช้ได้', 'Exact points of some provinces', 'Points there may be off by about a kilometre; names and counts still hold'],
  'data/geo/provinces.json': ['กรอบจังหวัด', 'แผนที่ไม่แสดงขอบและสีของจังหวัด ตัวเลขในแผงและตารางยังครบ', 'Province outlines', 'The map shows no province outlines or colours; the figures in the panel and the table are complete'],
  'subareas': ['ขอบเขตแขวง/ตำบล', 'หน้านี้แสดงได้ถึงระดับเขต/อำเภอ ตัวเลขของเขต/อำเภอยังครบ', 'Subdistrict outlines', 'The page goes down to districts only; the figures of a district are complete'],
  'districts': ['ขอบเขตอำเภอของจังหวัดที่เปิด', 'แผนที่ไม่แสดงขอบและสีของอำเภอ ตัวเลขในแผงและตารางยังครบ', 'District outlines of the open province', 'The map shows no district outlines or colours; the figures in the panel and the table are complete'],
  'basemap': ['แผนที่ฐาน', 'ถนน แหล่งน้ำ และอาคารพื้นหลังอาจไม่แสดง ข้อมูลในแผงและตารางยังใช้ได้', 'Basemap', 'Roads, water and background buildings may be missing; the panel and the table still work'],
  'trend': ['คนในทะเบียนราษฎรรายเดือนของพื้นที่', 'ไม่แสดงบริบทของพื้นที่ตามเวลา จำนวนรายการและประชากรในแผงยังครบ', 'People in the civil register by month for the area', 'The area’s context over time is not shown; the counts of listings and the number of people in the panel are complete'],
};
function partial(key) {
  const words = PARTIAL[key];
  if (!words || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: words[0], effect: words[1], labelEn: words[2], effectEn: words[3]}}));
}

async function init() {
  try {
    const resources = ['data/markets.json', 'data/areas.json', 'data/geo/provinces.json'];
    const results = await Promise.allSettled(resources.map(r => fetchJSON(r)));
    for (const i of [0, 1]) if (results[i].status === 'rejected') throw results[i].reason;
    // A file that did not load is said on the page.
    resources.forEach((r, i) => { if (results[i].status === 'rejected') partial(r); });
    [state.raw, state.rawAreas] = [results[0].value, results[1].value];
    state.parts = openParts(state.raw, {fetchJSON, onChange: onParts, onError: e => { partial('parts'); console.warn('Part of the register unavailable', e?.message || e); }});
    state.model = buildModel(results[0].value, results[1].value);
    registerDataNames(state.model);
    if (results[2].status === 'fulfilled' && validProvinceFrames(results[2].value)) state.provinceGeo = results[2].value;
    else {
      state.provinceGeo = {type: 'FeatureCollection', features: []};
      if (results[2].status === 'fulfilled') partial(resources[2]);
      console.warn('Province frames unavailable', results[2].reason || 'invalid');
    }

    const m = state.model;
    fillSelect('kind', m.kinds.map(k => [k.id, k.th]), 'ทุกชนิด');
    // The count-status choices: every listing, those that pass the count rule, those that wait, then each reason the data holds.
    const reasons = registerSummary(m.rows).reasons.map(x => x.reason);
    fillSelect('cohort', ['counted', 'waiting', ...reasons].map(id => [id, COHORTS[id]]), COHORTS['']);
    fillSelect('province', [...m.provinces].sort((a, b) => a.name.localeCompare(b.name, 'th')).map(p => [p.abbr, p.name]), 'ทุกจังหวัด');
    $('category-items').innerHTML = m.kinds.map(k => `<span><i class="category-swatch kind-${esc(k.id)}" aria-hidden="true"></i>${esc(k.th)}</span>`).join('');
    // The key names the cue of a position not verified only when the data holds such a point.
    $('legend-unverified').hidden = !m.rows.some(r => r.unverified);

    restoreFromURL();
    // A link to a place opens on its exact point: its part is waited for a moment, never longer.
    if (openRows().length) await forParts(state.parts.need(partsOf(openRows())));
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    applyTheme();
    wireEvents();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: () => state.model});
    // A neighbourhood of this kind lies over the view: every shop it counts is on the map, whatever the page put in focus by itself.
    watchZone(() => { update(); });
    // A link to a district or a subdistrict waits a moment for the outlines of its province, so the page opens on it.
    if (state.sel.district >= 0) await Promise.race([subs.ensure(openDistrict()), new Promise(resolve => setTimeout(resolve, 2500))]);
    onOutlines.ready = true;
    update();
    if (state.panel.mode !== 'overview') openMobilePanel();
    state.started = true;
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: 'โหลดข้อมูลตลาดและศูนย์อาหารไม่สำเร็จ กรุณาลองอีกครั้ง', resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

// Developer hook for live tuning in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, update, fitCurrent, updateSpatialLayers, applyPreset: (name, opts) => state.map && applyPreset(state.map, name, opts), fitPitched: (b, opts) => state.map && fitPitched(state.map, b, opts), cameraPadding, buildMapStyle, selectArea, selectPlace, setFilter, setMetric, openInsights};

init();
