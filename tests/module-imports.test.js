import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readText} from './helpers.js';

/*
 * A module imported under two specifiers is loaded twice, and right after a deploy the untagged copy can come from the
 * browser cache while the tagged copy is fresh — a missing export then stops the whole app. Every module therefore has
 * one bare specifier across js/*.js, and index.html gives each of them the release's one cache tag in its import map.
 */
const dir = new URL('../js/', import.meta.url);
const own = fs.readdirSync(dir).filter(name => name.endsWith('.js'));
const shell = fs.readdirSync(new URL('shell/', dir)).filter(name => name.endsWith('.js'));

test('every module is imported under one bare specifier across js/*.js, and every import exists', () => {
  const specs = new Map();
  for (const f of own) {
    const src = readText(`js/${f}`);
    for (const m of src.matchAll(/^\s*import\s[^;]*?from\s+'(\.\/[^']+)'/gm)) {
      const base = m[1].replace(/\?.*$/, '');
      if (!specs.has(base)) specs.set(base, new Set());
      specs.get(base).add(m[1]);
      assert.ok(fs.existsSync(new URL(base, dir)), `${f} imports ${base}`);
    }
  }
  assert.deepEqual([...specs].filter(([, set]) => set.size > 1).map(([base, set]) => `${base}: ${[...set].join(' | ')}`), []);
  assert.deepEqual([...specs.keys()].filter(base => /\?/.test([...specs.get(base)][0])), [], 'no cache tag inside a module: the import map carries it');
});

test('the import map of index.html lists every module of js/ and js/shell/ under the one cache tag', () => {
  const html = readText('index.html');
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const tags = [...new Set([...html.matchAll(/\?v=([0-9]{8}-r[0-9]+)/g)].map(x => x[1]))];
  assert.equal(tags.length, 1, 'one cache tag in the page');
  const want = [...own.map(f => `./js/${f}`), ...shell.filter(f => f !== 'launch.js').map(f => `./js/shell/${f}`)].sort();
  assert.deepEqual(Object.keys(map).sort(), want);
  for (const [bare, tagged] of Object.entries(map)) assert.equal(tagged, `${bare}?v=${tags[0]}`);
  assert.match(html, new RegExp(`<script type="module" src="js/app\\.js\\?v=${tags[0]}"></script>`));
  assert.match(html, new RegExp(`<script src="js/shell/launch\\.js\\?v=${tags[0]}"`));
  for (const css of ['assets/lds/build-kit/fonts.css', 'assets/theme.css', 'styles.css', 'navigation.css', 'trend.css', 'marketfoodcourt.css']) assert.ok(html.includes(`href="${css}?v=${tags[0]}"`), css);
});

test('no file of the sibling’s dataset is left in js/, and none is referenced', () => {
  for (const gone of ['brand-logos.js', 'retail-refresh.js', 'spatial-layer.js', 'spatial-store.js', 'stores-layer.js', 'venue-level.js', 'venue-logos.js', 'venue-xray.js']) assert.ok(!own.includes(gone), gone);
  for (const f of own) assert.doesNotMatch(readText(`js/${f}`), /stores-layer|brand-logos|venue-logos|retail-refresh|data\/grocery\.json/, f);
});
