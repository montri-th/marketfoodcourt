/**
 * Place dots — every filtered row that has a drawn reference point as one WebGL circle (no aggregation, no
 * clustering, the registry's coordinates unchanged).
 *
 *  - focus dots: rows of the focused part (the current area, its top-k children, the open district) in the colour of
 *    their group (marketfoodcourt.css --kind-*, LDS categorical series), drawn from zoom 7.5 up to zoom 14; from
 *    there the HTML pins of js/pins.js (names, keyboard tour, leader lines) take over for the rows in view;
 *  - context dots: every other filtered row, small and quiet (a foundation grey, never a data colour), at every zoom;
 *  - a selected ring for the open place;
 *  - a point the registry records but has not selected for its row (row.unverified, “ตำแหน่งยังไม่ยืนยัน / position not
 *    verified”) is a hollow ring: the surface colour inside, the group's colour as the outline — a shape cue, no new
 *    colour and no opacity on a data colour. The registry's selected reference points are filled dots.
 * The country view reads as a choropleth first: the focus dots start at zoom 7.5 (a hard switch — a data colour is
 * never drawn at partial opacity). Focus changes only swap filter expressions (no data upload).
 */
import {KIND_ORDER} from './model.js';

export const PLACE_LAYERS = Object.freeze({source: 'places', context: 'places-context', focus: 'places-focus', selected: 'places-selected'});
export const DOT_DETAIL_ZOOM = 14;
export const DOT_MIN_ZOOM = 7.5;
const KIND_VAR = Object.fromEntries(KIND_ORDER.map(k => [k, `--kind-${k}`]));
// The light-theme fills of the series each group uses (assets/theme.css), for a document without computed styles.
const FALLBACK = {fresh: '#49C0BC', periodic: '#EAC578', wholesale: '#6196D1', general: '#BECE7E', foodcourt: '#D88381'};

function cssVar(name, fallback) {
  const value = typeof getComputedStyle === 'function' && typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return value || fallback;
}

/** Resolve the group colours from CSS (var() chains resolve in computed style). */
export function kindColors() {
  return Object.fromEntries(KIND_ORDER.map(k => [k, cssVar(KIND_VAR[k], FALLBACK[k])]));
}

/** GeoJSON for the rows (only what the expressions need). A row without a drawn point has no feature. */
export function placeFeatures(rows) {
  const features = [];
  for (const r of rows) {
    if (!Number.isFinite(r.lon) || !Number.isFinite(r.lat)) continue;
    features.push({type: 'Feature', geometry: {type: 'Point', coordinates: [r.lon, r.lat]}, properties: {k: r.key, t: r.kind, p: r.p, d: r.d, u: r.unverified ? 1 : 0}});
  }
  return {type: 'FeatureCollection', features};
}

/** A feature whose position is not verified (properties.u, set by placeFeatures). */
export const UNVERIFIED = Object.freeze(['==', ['get', 'u'], 1]);
/**
 * The colours of a dot by the cue: a selected reference point is filled with `fill` and outlined with `stroke`; a
 * position not verified is hollow — `surface` inside and `fill` as the outline.
 */
export const cuePaint = ({fill, stroke, surface}) => ({
  'circle-color': ['case', UNVERIFIED, surface, fill],
  'circle-stroke-color': ['case', UNVERIFIED, fill, stroke],
});
/** The outline's width by zoom: `stops` = [zoom, width of a filled dot, width of a hollow ring, …]. */
export const cueStroke = stops => ['interpolate', ['linear'], ['zoom'], ...Array.from({length: stops.length / 3}, (_, i) => [stops[i * 3], ['case', UNVERIFIED, stops[i * 3 + 2], stops[i * 3 + 1]]]).flat()];

/**
 * Focus expression for the circle filters.
 * focus = {level: 'all'|'province'|'district'|'none', ids: number[]}
 */
export function focusExpression(focus = {level: 'all'}) {
  const ids = ['literal', focus.ids || []];
  switch (focus.level) {
    case 'province': return ['in', ['get', 'p'], ids];
    case 'district': return ['in', ['get', 'd'], ids];
    case 'none': return ['any'];
    default: return ['all'];
  }
}

export function installPlacesLayer(map, {onSelect, beforeId} = {}) {
  const before = beforeId && map.getLayer(beforeId) ? beforeId : undefined;
  map.addSource(PLACE_LAYERS.source, {type: 'geojson', data: {type: 'FeatureCollection', features: []}, promoteId: 'k'});
  let focusExpr = focusExpression({level: 'all'}), selectedKey = '';
  const kindColor = colors => ['match', ['get', 't'], ...KIND_ORDER.flatMap(k => [k, colors[k]]), cssVar('--text-muted', '#7B877D')];
  const focusPaint = () => cuePaint({fill: kindColor(kindColors()), stroke: cssVar('--map-marker-stroke', '#182327'), surface: cssVar('--surface-card', '#FCFCFA')});
  const contextPaint = () => cuePaint({fill: cssVar('--text-disabled', '#A7B3A9'), stroke: cssVar('--text-disabled', '#A7B3A9'), surface: cssVar('--surface-card', '#FCFCFA')});
  map.addLayer({
    id: PLACE_LAYERS.context, type: 'circle', source: PLACE_LAYERS.source, filter: ['!', focusExpr],
    paint: {
      ...contextPaint(),
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 0.8, 10, 1.6, 13, 2.4, 16, 3],
      'circle-stroke-width': cueStroke([7, 0, 0.6, 13, 0, 1]),
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 8, 0.75],
      'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 8, 0.75],
    },
  }, before);
  map.addLayer({
    id: PLACE_LAYERS.focus, type: 'circle', source: PLACE_LAYERS.source, minzoom: DOT_MIN_ZOOM, maxzoom: DOT_DETAIL_ZOOM, filter: focusExpr,
    paint: {
      ...focusPaint(),
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 7.5, 1.8, 9, 2.4, 11, 3.2, 13, 4, 14, 4.4],
      'circle-stroke-width': cueStroke([7.5, 0.3, 1.2, 10, 0.5, 1.4, 13, 0.9, 1.8]),
    },
  }, before);
  map.addLayer({
    id: PLACE_LAYERS.selected, type: 'circle', source: PLACE_LAYERS.source, filter: ['==', ['get', 'k'], ''],
    paint: {
      'circle-color': 'transparent', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 5, 14, 9],
      'circle-stroke-color': cssVar('--map-selected-stroke', '#176B82'), 'circle-stroke-width': 2.5,
    },
  });
  const clickable = [PLACE_LAYERS.focus, PLACE_LAYERS.context];
  const onClick = e => {
    if (e.originalEvent?.__citymeterHandled) return;
    const f = map.queryRenderedFeatures(e.point, {layers: clickable.filter(id => map.getLayer(id))})[0];
    if (!f) return;
    if (e.originalEvent) e.originalEvent.__citymeterHandled = true;
    onSelect?.(f.properties.k);
  };
  // Registered before the area click so a dot wins over the area under it.
  map.on('click', onClick);
  const onMove = e => {
    const over = map.getZoom() >= 8 && map.queryRenderedFeatures(e.point, {layers: clickable.filter(id => map.getLayer(id))}).length > 0;
    map.__citymeterPointer = over;
    map.getCanvas().style.cursor = over ? 'pointer' : (map.getCanvas().style.cursor === 'pointer' ? '' : map.getCanvas().style.cursor);
  };
  map.on('mousemove', onMove);

  function update(rows) { map.getSource(PLACE_LAYERS.source)?.setData(placeFeatures(rows)); }
  function setFocus(focus) {
    focusExpr = focusExpression(focus);
    if (map.getLayer(PLACE_LAYERS.focus)) map.setFilter(PLACE_LAYERS.focus, focusExpr);
    if (map.getLayer(PLACE_LAYERS.context)) map.setFilter(PLACE_LAYERS.context, ['!', focusExpr]);
  }
  function select(key = '') {
    selectedKey = key || '';
    if (map.getLayer(PLACE_LAYERS.selected)) map.setFilter(PLACE_LAYERS.selected, ['==', ['get', 'k'], selectedKey]);
  }
  function retheme() {
    for (const [id, paint] of [[PLACE_LAYERS.focus, focusPaint()], [PLACE_LAYERS.context, contextPaint()]]) {
      if (map.getLayer(id)) for (const [property, value] of Object.entries(paint)) map.setPaintProperty(id, property, value);
    }
    if (map.getLayer(PLACE_LAYERS.selected)) map.setPaintProperty(PLACE_LAYERS.selected, 'circle-stroke-color', cssVar('--map-selected-stroke', '#176B82'));
  }
  function dispose() {
    map.off('click', onClick); map.off('mousemove', onMove);
    for (const id of [PLACE_LAYERS.selected, PLACE_LAYERS.focus, PLACE_LAYERS.context]) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(PLACE_LAYERS.source)) map.removeSource(PLACE_LAYERS.source);
  }
  return {update, setFocus, select, retheme, dispose, selected: () => selectedKey};
}
