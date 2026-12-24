import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_LABELS, MAX_PINS, LABEL_MIN_ZOOM, separatePins, placeNameLabels, labelWidth, isSourceVisible} from '../js/pins.js';

const desktop = {left: 12, right: 1012, top: 78, bottom: 658};
const repeated = (count, x = 512, y = 368) => Array.from({length: count}, (_, i) => ({id: `pos-${String(i).padStart(4, '0')}`, x, y}));
const markBox = p => ({left: p.x - p.spacing / 2, right: p.x + p.spacing / 2, top: p.y - p.spacing / 2, bottom: p.y + p.spacing / 2});
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
function assertEveryPinPresent(input, output) {
  assert.equal(output.length, input.length, 'no visible listing may disappear or become an aggregate');
  assert.deepEqual(output.map(p => p.id).sort(), input.map(p => p.id).sort());
  assert.equal(new Set(output.map(p => p.id)).size, input.length);
}
function assertLocalSlots(pins, bounds, maxOffset) {
  for (const pin of pins) {
    const box = markBox(pin);
    assert.ok(box.left >= bounds.left - 1e-8 && box.right <= bounds.right + 1e-8);
    assert.ok(box.top >= bounds.top - 1e-8 && box.bottom <= bounds.bottom + 1e-8);
    assert.ok(Math.hypot(pin.x - pin.anchorX, pin.y - pin.anchorY) <= maxOffset + 1e-8, `${pin.id} must stay near its own source anchor`);
    for (const obstacle of bounds.exclusions || []) assert.equal(overlaps(box, obstacle), false);
  }
  for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
    const pitch = Math.min(pins[i].spacing, pins[j].spacing);
    assert.ok(Math.abs(pins[i].x - pins[j].x) + 1e-8 >= pitch || Math.abs(pins[i].y - pins[j].y) + 1e-8 >= pitch, `${pins[i].id} and ${pins[j].id} must remain separate local slots`);
  }
}
const named = (id, x, y, label = `ตลาด ${id}`) => ({id, x, y, anchorX: x, anchorY: y, spacing: 8, label});

test('55 co-located listings retain separate identities within a local source-distance cap', () => {
  const input = repeated(55), output = separatePins(input, desktop, 8, {maxOffset: 36, minSpacing: .5});
  assertEveryPinPresent(input, output);
  assertLocalSlots(output, desktop, 36);
  assert.ok(output.every(p => p.anchorX === 512 && p.anchorY === 368));
});

test('dense corner and narrow layouts reduce pitch without spreading across the viewport', () => {
  const bounds = {left: 10, right: 434, top: 10, bottom: 300, exclusions: [{left: 180, right: 190, top: 150, bottom: 250}]};
  for (const input of [repeated(562, 200, 220), repeated(55, 11, 11)]) {
    const output = separatePins(input, bounds, 8, {maxOffset: 24, minSpacing: .125});
    assertEveryPinPresent(input, output);
    assertLocalSlots(output, bounds, 24);
    assert.ok(output.every(p => p.spacing < 8));
  }
});

test('placement is deterministic and leaves the registry’s coordinates untouched', () => {
  const input = Object.freeze(repeated(30, 200, 200).map(p => Object.freeze({...p, longitude: 100.54321, latitude: 13.75432})));
  const before = JSON.stringify(input), options = {maxOffset: 24, minSpacing: .5};
  const output = separatePins(input, desktop, 8, options);
  assert.deepEqual(separatePins(input, desktop, 8, options), output);
  assert.deepEqual(separatePins([...input].reverse(), desktop, 8, options), output);
  assert.equal(JSON.stringify(input), before);
  for (const pin of output) { assert.equal(pin.anchorX, 200); assert.equal(pin.anchorY, 200); assert.equal(pin.longitude, 100.54321); assert.equal(pin.latitude, 13.75432); }
  assertEveryPinPresent(input, output); assertLocalSlots(output, desktop, 24);
});

test('source anchors behind panels, UI or outside the usable map are not pulled into view', () => {
  const bounds = {left: 5, right: 995, top: 5, bottom: 400, exclusions: [{left: 5, right: 300, top: 5, bottom: 70}]};
  const source = [{id: 'visible', x: 400, y: 200}, {id: 'under-chart', x: 400, y: 600}, {id: 'under-toolbar', x: 100, y: 40}, {id: 'off-map', x: -50, y: 200}];
  const before = JSON.stringify(source), visible = source.filter(point => isSourceVisible(point, bounds));
  assert.deepEqual(visible.map(p => p.id), ['visible']);
  const output = separatePins(visible, bounds, 8, {maxOffset: 24});
  assert.deepEqual(output.map(p => p.id), ['visible']); assert.equal(output[0].x, 400); assert.equal(output[0].y, 200);
  assert.equal(JSON.stringify(source), before);
  assert.throws(() => separatePins([source[1]], bounds, 8, {maxOffset: 24, minSpacing: .5}), /too small for individual pins/);
  assert.equal(separatePins([], desktop).length, 0);
});

test('names are optional labels: capped, clear of every other mark, label and UI obstacle, the selected listing first', () => {
  assert.equal(MAX_LABELS, 120); assert.equal(MAX_PINS, 450); assert.equal(LABEL_MIN_ZOOM, 14);
  const bounds = {left: 0, right: 1800, top: 0, bottom: 1800, exclusions: [{left: 0, right: 400, top: 0, bottom: 60}]};
  const points = Array.from({length: 200}, (_, i) => named(`p${String(i).padStart(3, '0')}`, 120 + (i % 14) * 120, 120 + Math.floor(i / 14) * 110));
  const before = JSON.stringify(points);
  const labels = placeNameLabels(points, bounds, {areaFraction: 1});
  assert.ok(labels.size > 0 && labels.size <= MAX_LABELS, 'never more than the cap');
  assert.equal(JSON.stringify(points), before, 'a label never moves a point');
  const boxes = [...labels.values()].map(l => l.box);
  for (let i = 0; i < boxes.length; i++) {
    assert.ok(boxes[i].left >= bounds.left && boxes[i].right <= bounds.right && boxes[i].top >= bounds.top && boxes[i].bottom <= bounds.bottom);
    for (const obstacle of bounds.exclusions) assert.equal(overlaps(boxes[i], obstacle), false, 'a label clears the UI');
    for (let j = i + 1; j < boxes.length; j++) assert.equal(overlaps(boxes[i], boxes[j]), false, 'labels never overlap');
  }
  for (const [id, label] of labels) for (const q of points.filter(p => p.id !== id)) assert.equal(overlaps(label.box, markBox(q)), false, 'a label never hides another listing');
  // The selected listing gets its name before the others, even far from the centre.
  const few = placeNameLabels(points, bounds, {limit: 1, areaFraction: 1, selectedId: 'p199'});
  assert.deepEqual([...few.keys()], ['p199']);
  assert.equal(placeNameLabels(points, bounds, {areaFraction: 0}).size, 0, 'no room, no labels — the dots stay');
  assert.equal(placeNameLabels(points.map(p => ({...p, label: ''})), bounds, {areaFraction: 1}).size, 0);
});

test('a label is as wide as its name needs: Thai marks above and below a letter take no width', () => {
  assert.equal(labelWidth(''), 56);
  assert.equal(labelWidth('ตลาด'), 56, 'a short name keeps the least width');
  assert.equal(labelWidth('ก่ำ'), labelWidth('กำ'), 'a tone mark takes no width');
  assert.ok(labelWidth('ตลาดสดเทศบาลเมืองชลบุรี') > labelWidth('ตลาดสด'));
  assert.equal(labelWidth('x'.repeat(200)), 168, 'a long name is cut at the most width');
});
