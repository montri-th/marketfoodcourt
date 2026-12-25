/**
 * Place pins at street level: one HTML marker per row in view, never aggregated (below zoom 14 the WebGL dots of
 * js/places-layer.js carry the rows).
 *
 * The registry's reference points are projected every frame; co-located points receive a bounded screen-space slot
 * near their own anchor (separatePins) and a leader line joins the hovered/selected pin back to its point. Names are
 * an optional label layer capped at MAX_LABELS and placed only where they clear every other pin, label and UI
 * obstacle (placeNameLabels). A hidden name never hides a pin: the dot in its group's colour always remains.
 */
import {hasPoint} from './model.js';
import {projectPoint} from './camera.js';

export const MAX_LABELS = 120;
/** Names (and full-size pins) only from this zoom: the 3D overview stays calm. */
export const LABEL_MIN_ZOOM = 14;
/** At most this many HTML pins at once (the rows nearest the view centre). */
export const MAX_PINS = 450;
const intersects = (a, b, gap = 0) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
const inside = (p, b) => p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom;
const pointBox = (x, y, size) => ({left: x - size / 2, right: x + size / 2, top: y - size / 2, bottom: y + size / 2});

export const isSourceVisible = (point, bounds) => inside(point, bounds) && !(bounds.exclusions || []).some(b => inside(point, b));

/**
 * Compact display-only slots. A strict source-distance cap replaces any
 * viewport-wide fan. The caller supplies only unobscured source anchors.
 */
export function separatePins(points, bounds, spacing = 8, {minSpacing = 0.5, maxOffset = 36} = {}) {
  if (!points.length) return [];
  const sorted = [...points].sort((a, b) => a.id.localeCompare(b.id));
  for (let pitch = spacing; pitch >= minSpacing; pitch = pitch > 2 ? pitch - 1 : pitch / 2) {
    const offsets = [], used = new Map(), placed = [];
    const ring = Math.ceil(maxOffset / pitch);
    for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) {
      const x = dx * pitch, y = dy * pitch, d = x * x + y * y;
      if (d <= maxOffset * maxOffset + 0.001) offsets.push({x, y, d});
    }
    offsets.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    const collision = (x, y) => {
      const cx = Math.floor(x / pitch), cy = Math.floor(y / pitch);
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) {
        for (const q of used.get(`${a},${b}`) || []) if (Math.abs(x - q.x) < pitch - 0.001 && Math.abs(y - q.y) < pitch - 0.001) return true;
      }
      return false;
    };
    for (const p of sorted) {
      let found = null;
      for (const o of offsets) {
        const x = p.x + o.x, y = p.y + o.y, box = pointBox(x, y, pitch);
        if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom ||
            (bounds.exclusions || []).some(b => intersects(box, b)) || collision(x, y)) continue;
        found = {...p, x, y, anchorX: p.x, anchorY: p.y, spacing: pitch};
        break;
      }
      if (!found) break;
      placed.push(found);
      const key = `${Math.floor(found.x / pitch)},${Math.floor(found.y / pitch)}`;
      if (!used.has(key)) used.set(key, []);
      used.get(key).push(found);
    }
    if (placed.length === sorted.length) return placed;
  }
  throw new Error('Local viewport is too small for individual pins');
}

/** The width a name needs as a one-line label (12 px text; Thai combining marks take no width), within 56–168 px. */
export function labelWidth(name) {
  const cells = [...String(name || '')].filter(c => !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)).length;
  return Math.max(56, Math.min(168, Math.round(cells * 7.2) + 16));
}

/**
 * Optional name labels. The selected place first, then the places nearest the view centre; a label is accepted only
 * when it clears every other mark, UI obstacle and accepted label. Returns Map<id, {x, y, width, height, box}>.
 */
export function placeNameLabels(points, bounds, {limit = MAX_LABELS, height = 22, maxOffset = 64, selectedId = '', areaFraction = 0.12} = {}) {
  const result = new Map(), labels = [];
  const cx = (bounds.left + bounds.right) / 2, cy = (bounds.top + bounds.bottom) / 2;
  const budget = Math.min(MAX_LABELS, Math.max(0, limit), Math.floor(((bounds.right - bounds.left) * (bounds.bottom - bounds.top) * areaFraction) / (110 * height)));
  const candidates = points.filter(p => p.label).sort((a, b) =>
    Number(b.id === selectedId) - Number(a.id === selectedId) ||
    ((a.anchorX - cx) ** 2 + (a.anchorY - cy) ** 2) - ((b.anchorX - cx) ** 2 + (b.anchorY - cy) ** 2) ||
    a.id.localeCompare(b.id));
  for (const p of candidates) {
    if (result.size >= budget) break;
    const width = p.labelWidth || labelWidth(p.label);
    const offsets = [[0, -height / 2 - 8], [0, height / 2 + 8], [width / 2 + 8, 0], [-width / 2 - 8, 0], [width / 2 + 8, -height / 2 - 8], [-width / 2 - 8, -height / 2 - 8], [width / 2 + 8, height / 2 + 8], [-width / 2 - 8, height / 2 + 8], [0, -height - 14], [0, height + 14]];
    for (const [dx, dy] of offsets) {
      if (Math.abs(dy) > maxOffset) continue;
      const x = p.anchorX + dx, y = p.anchorY + dy;
      const box = {left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2};
      if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom ||
          (bounds.exclusions || []).some(b => intersects(box, b, 5)) || labels.some(b => intersects(box, b, 6)) ||
          points.some(q => q.id !== p.id && intersects(box, pointBox(q.x, q.y, Math.max(3, q.spacing)), 3))) continue;
      labels.push(box);
      result.set(p.id, {x, y, width, height, box});
      break;
    }
  }
  return result;
}

/**
 * Mount the pin overlay on a MapLibre map container.
 * options.reservedBottom(): px at the bottom of the map that overlays cover.
 * options.onSelect(row): called when a pin is activated.
 * options.onLayout(stats): visible pin/label counts after each layout.
 * options.nameOf(row): the name a pin shows (the registry's English name on an English page, when it has one).
 * options.kindOf(row): what follows the name in the pin's accessible name (the group, the count status, the cue of a
 *   position not verified).
 * options.roofOf(row): [lon, lat, metres] when the marker stands on the roof of the building its point is in (the open
 *   listing), else null. Only the drawn marker moves: the listing keeps its own point.
 */
export function installPlacePins(map, container, {onSelect, onLayout, reservedBottom = () => 90, nameOf = r => r.name, kindOf = () => '', roofOf = () => null} = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'store-pin-overlay';
  overlay.setAttribute('aria-label', 'หมุดสถานที่ ใช้ลูกศรเลือกหมุดถัดไป');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('pin-leaders');
  svg.setAttribute('aria-hidden', 'true');
  const leader = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  const anchor = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  anchor.setAttribute('r', '3');
  svg.append(leader, anchor);
  overlay.append(svg);
  container.append(overlay);

  let entries = [], frame = 0, activeId = '', selectedId = '', hoveredId = '';
  const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); };

  function layout() {
    const width = container.clientWidth, height = container.clientHeight;
    const panel = container.closest('.map-panel'), rect = container.getBoundingClientRect();
    panel.classList.toggle('is-tight', height < 480);
    const obstacle = e => { const b = e.getBoundingClientRect(); return {left: b.left - rect.left - 3, right: b.right - rect.left + 3, top: b.top - rect.top - 3, bottom: b.bottom - rect.top + 3}; };
    const blockers = [...panel.querySelectorAll('.map-toolbar button, .area-label:not([hidden]), .map-legend, .map-status, .map-aha, .maplibregl-ctrl-top-right, .maplibregl-ctrl-bottom-right, .maplibregl-ctrl-bottom-left')]
      .filter(e => e.offsetWidth && e.offsetHeight).map(obstacle);
    const bounds = {left: 5, right: width - 5, top: 5, bottom: Math.max(6, height - reservedBottom()), exclusions: blockers};
    const zoom = map.getZoom();
    // Quiet overview: tiny marks below z12, small marks to z14, full detail (size + names) beyond.
    overlay.classList.toggle('is-overview', zoom < 12);
    overlay.classList.toggle('is-midzoom', zoom >= 12 && zoom < 14);
    const projected = [];
    for (const e of entries) {
      const roof = roofOf(e.row);
      const p = roof ? projectPoint(map, roof) : map.project([e.row.lon, e.row.lat]);
      const visible = Number.isFinite(p.x) && Number.isFinite(p.y) && isSourceVisible(p, bounds);
      e.button.hidden = !visible;
      e.label.hidden = true;
      if (visible) projected.push({id: e.row.key, x: p.x, y: p.y, entry: e, label: e.context ? '' : e.name, labelWidth: e.labelWidth});
    }
    const pitch = zoom >= 13 ? 9 : zoom >= 11 ? 5 : zoom >= 8 ? 3 : 1.5;
    const maxOffset = zoom >= 13 ? 40 : zoom >= 11 ? 24 : zoom >= 8 ? 14 : 8;
    let placed;
    try { placed = separatePins(projected, bounds, pitch, {minSpacing: 0.125, maxOffset}); }
    catch { placed = projected.map(p => ({...p, anchorX: p.x, anchorY: p.y, spacing: 1})); }
    const labels = zoom >= LABEL_MIN_ZOOM ? placeNameLabels(placed, bounds, {selectedId}) : new Map();
    const ids = placed.filter(p => !p.entry.context).map(p => p.id);
    if (!ids.includes(activeId)) activeId = ids[0] || '';
    for (const p of placed) {
      const {button, label} = p.entry;
      button.style.left = `${p.x}px`;
      button.style.top = `${p.y}px`;
      button.style.setProperty('--pin-size', `${Math.max(0.5, Math.min(9, p.spacing - 0.75))}px`);
      button.tabIndex = !p.entry.context && p.id === activeId ? 0 : -1;
      button.dataset.displaced = String(Math.hypot(p.x - p.anchorX, p.y - p.anchorY) > 2);
      const l = labels.get(p.id);
      button.classList.toggle('has-label', !!l);
      if (l) {
        label.hidden = false;
        label.style.left = `${l.x - p.x}px`;
        label.style.top = `${l.y - p.y}px`;
        label.style.width = `${l.width}px`;
        label.style.height = `${l.height}px`;
      }
    }
    const focus = placed.find(p => p.id === (hoveredId || selectedId));
    svg.style.display = focus ? '' : 'none';
    if (focus) {
      for (const [k, v] of Object.entries({x1: focus.anchorX, y1: focus.anchorY, x2: focus.x, y2: focus.y})) leader.setAttribute(k, v);
      anchor.setAttribute('cx', focus.anchorX);
      anchor.setAttribute('cy', focus.anchorY);
    }
    const focusCount = placed.filter(p => !p.entry.context).length;
    overlay.dataset.visiblePins = String(focusCount);
    overlay.dataset.contextPins = String(placed.length - focusCount);
    overlay.dataset.visibleLabels = String(labels.size);
    overlay.dataset.labelLimit = String(MAX_LABELS);
    onLayout?.({visiblePins: focusCount, contextPins: placed.length - focusCount, visibleLabels: labels.size, labelLimit: MAX_LABELS, zoom});
  }

  /**
   * rows = the focused selection (full detail: group colour, name, keyboard).
   * contextRows = the rest of the filtered scope, drawn as quiet context dots:
   * one per place, no name, not in the tab order, still clickable.
   */
  function update(rows, {contextRows = []} = {}) {
    for (const e of entries) e.button.remove();
    entries = [];
    const focusIds = new Set(rows.map(r => r.key));
    const all = [...rows.filter(hasPoint), ...contextRows.filter(r => hasPoint(r) && !focusIds.has(r.key)).map(r => ({...r, __context: true}))];
    for (const row of all) {
      const button = document.createElement('button'), label = document.createElement('span'), dot = document.createElement('span');
      const name = nameOf(row);
      button.type = 'button';
      button.className = `store-pin${row.__context ? ' is-context' : ''}`;
      button.dataset.placeId = row.key;
      button.dataset.kind = row.kind;
      // A point the registry records but has not selected: a hollow ring in the group's colour (marketfoodcourt.css).
      button.classList.toggle('is-unverified', Boolean(row.unverified));
      const kind = kindOf(row);
      const text = kind ? `${name} · ${kind}` : name;
      button.setAttribute('aria-label', text);
      button.title = text;
      dot.className = 'pin-dot';
      dot.setAttribute('aria-hidden', 'true');
      label.className = 'pin-name-label';
      label.hidden = true;
      label.setAttribute('aria-hidden', 'true');
      label.setAttribute('translate', 'no');
      if (!row.__context) label.textContent = name;
      button.append(dot, label);
      overlay.append(button);
      button.classList.toggle('is-selected', selectedId === row.key);
      if (row.__context) {
        // Quiet context: perceivable on the map, outside the keyboard tour.
        button.setAttribute('aria-hidden', 'true');
        button.onclick = () => { select(row.key); onSelect?.(row); };
        entries.push({row, button, label, name: '', labelWidth: 0, context: true});
        continue;
      }
      button.onclick = () => { select(row.key); onSelect?.(row); };
      button.onmouseenter = () => { hoveredId = row.key; schedule(); };
      button.onmouseleave = () => { hoveredId = ''; schedule(); };
      button.onfocus = () => { activeId = row.key; hoveredId = row.key; for (const e of entries) e.button.tabIndex = e.row.key === activeId ? 0 : -1; schedule(); };
      button.onblur = () => { hoveredId = ''; schedule(); };
      button.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const visible = entries.filter(e => !e.button.hidden && !e.context), i = visible.findIndex(e => e.row.key === row.key);
        const j = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 : (i + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + visible.length) % visible.length;
        visible[j]?.button.focus();
      };
      entries.push({row, button, label, name, labelWidth: labelWidth(name)});
    }
    schedule();
  }

  function select(id) {
    selectedId = id;
    for (const e of entries) e.button.classList.toggle('is-selected', e.row.key === id);
    schedule();
  }

  map.on('move', schedule);
  map.on('resize', schedule);
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  resize?.observe(container);
  return {
    update, select, layout: schedule,
    dispose() { cancelAnimationFrame(frame); map.off('move', schedule); map.off('resize', schedule); resize?.disconnect(); overlay.remove(); },
  };
}
