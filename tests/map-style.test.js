import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMapStyle, basemapPalette, SOURCE_ID, DATA_FILL_BEFORE, MASSING_BEFORE, FIRST_LINE_LAYER, FIRST_LABEL_LAYER} from '../js/map-style.js';
import {presetFor, CAMERA, DEFAULT_FOV} from '../js/camera.js';
import {focusExpression, placeFeatures, kindColors, PLACE_LAYERS, DOT_DETAIL_ZOOM, DOT_MIN_ZOOM} from '../js/places-layer.js';
import {FILL_MAX_ZOOM, LABEL_MAX_ZOOM, AREA_LAYERS, bboxOfFeature} from '../js/area-layers.js';
import {LABEL_MIN_ZOOM} from '../js/pins.js';
import {KIND_ORDER} from '../js/model.js';
import {realModel, readText} from './helpers.js';

test('generated basemap is a well-formed MapLibre style with the anchor layers the app inserts before', () => {
  for (const theme of ['light', 'dark']) {
    const style = buildMapStyle(theme);
    assert.equal(style.version, 8);
    assert.ok(style.sources[SOURCE_ID]?.url, 'OpenFreeMap TileJSON source');
    assert.ok(style.glyphs.includes('{fontstack}'));
    const ids = style.layers.map(l => l.id);
    assert.equal(new Set(ids).size, ids.length, 'layer ids are unique');
    for (const l of style.layers) if (l.type !== 'background') { assert.equal(l.source, SOURCE_ID); assert.ok(l['source-layer'], `${l.id} names a source-layer`); }
    assert.ok(ids.includes(DATA_FILL_BEFORE) && ids.includes(MASSING_BEFORE));
    const firstLine = style.layers.find(l => l.type === 'line');
    assert.equal(firstLine.id, FIRST_LINE_LAYER, 'data fills sit beneath every line layer');
    const firstSymbol = style.layers.find(l => l.type === 'symbol');
    assert.equal(firstSymbol.id, FIRST_LABEL_LAYER, 'massing sits beneath every label');
    assert.ok(ids.indexOf('building') < ids.indexOf(FIRST_LINE_LAYER), 'the flat footprints lie beneath the data fill');
    assert.ok(style.sky && style.light, 'sky/fog quiets the distance; light shades the massing');
    assert.ok(!ids.some(id => /poi|housenumber|boundary/.test(id)), 'no POI, house numbers or admin boundaries');
  }
  const light = basemapPalette('light'), dark = basemapPalette('dark');
  assert.notEqual(light.ground, dark.ground);
  assert.equal(light.ground, '#EEF1EE', 'ground = LDS surface.alt (light)');
  assert.equal(dark.ground, '#11191D', 'ground = LDS surface.canvas (dark)');
});

test('place dots: one feature per listing that has a drawn point, focus swaps filters only, group colours fall back to the LDS series', () => {
  const m = realModel();
  const fc = placeFeatures(m.rows);
  assert.equal(fc.features.length, 4091, 'a listing without a point, or with a point outside its row’s province, has no dot');
  assert.equal(fc.features.length, m.rows.filter(r => r.lon !== null).length);
  assert.equal(new Set(fc.features.map(f => f.properties.k)).size, fc.features.length, 'one dot per venue id');
  const f = fc.features[0], r = m.rowByKey.get(f.properties.k);
  assert.deepEqual(f.geometry.coordinates, [r.lon, r.lat], 'the registry’s coordinates, unchanged');
  assert.deepEqual(Object.keys(f.properties), ['k', 't', 'p', 'd', 'u']);
  assert.deepEqual(focusExpression({level: 'all'}), ['all']);
  assert.deepEqual(focusExpression({level: 'none'}), ['any']);
  assert.deepEqual(focusExpression({level: 'province', ids: [0, 10]}), ['in', ['get', 'p'], ['literal', [0, 10]]]);
  assert.deepEqual(focusExpression({level: 'district', ids: [7]}), ['in', ['get', 'd'], ['literal', [7]]]);
  assert.deepEqual(Object.keys(kindColors()), KIND_ORDER);
  assert.equal(kindColors().fresh, '#49C0BC', 'outside a browser the fallback is series 7 (light)');
  assert.equal(DOT_DETAIL_ZOOM, 14, 'HTML pins with names take over at street level');
  assert.equal(LABEL_MIN_ZOOM, DOT_DETAIL_ZOOM);
  assert.ok(DOT_MIN_ZOOM < DOT_DETAIL_ZOOM);
  assert.equal(PLACE_LAYERS.focus, 'places-focus');
  // The groups' colours are the LDS categorical series, stated once (marketfoodcourt.css) and read by dots, pins and bars.
  const css = readText('marketfoodcourt.css');
  for (const [kind, series] of [['fresh', 7], ['periodic', 3], ['wholesale', 8], ['general', 4], ['foodcourt', 1]]) assert.ok(css.includes(`--kind-${kind}: var(--series-${series}-fill);`), kind);
  assert.doesNotMatch(readText('js/places-layer.js'), /'circle-opacity': 0\.\d|fill-opacity/, 'no fixed opacity on a data colour');
});

test('area layers: fill zoom windows widen with each level and every layer has a hit layer', () => {
  assert.ok(FILL_MAX_ZOOM.province < FILL_MAX_ZOOM.district);
  for (const level of ['province', 'district']) {
    assert.ok(LABEL_MAX_ZOOM[level] > FILL_MAX_ZOOM[level]);
    assert.ok(AREA_LAYERS[level].hit && AREA_LAYERS[level].fill && AREA_LAYERS[level].selected);
  }
  assert.deepEqual(Object.keys(AREA_LAYERS), ['province', 'district']);
  assert.deepEqual(bboxOfFeature({geometry: {type: 'Polygon', coordinates: [[[100, 13], [101, 13], [101, 14], [100, 13]]]}}), [100, 13, 101, 14]);
});

test('camera presets: 2D plan, 3D city overview and the upright-vertical model close-up', () => {
  assert.equal(presetFor({view3d: false, mode: 'detail'}), 'plan');
  assert.equal(presetFor({view3d: true, mode: 'overview'}), 'city');
  assert.equal(presetFor({view3d: true, mode: 'detail'}), 'model');
  assert.equal(CAMERA.plan.pitch, 0);
  assert.ok(CAMERA.model.fov < DEFAULT_FOV / 2, 'narrow field of view ≈ axonometric');
});
