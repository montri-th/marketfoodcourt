/**
 * Publication hygiene: the research workspace stays internal. No sheet, document, deck or Drive file id may stand in the
 * tree, in a link or bare, and no spreadsheet file either; a source is named by its repository, commit and SHA-256
 * (data/markets.json `meta.registry`, data/build-report.json `inputs`). The repository's own files (the shared shell
 * apart, which is the family's) name no production API address and none of the words kept for internal work. The data
 * carries no contact detail, and no published file carries a telephone number — in the text of a link either, read the
 * way the address bar shows it (percent-decoded). A source whose link would carry one is named by its site only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const LINK = /(?:docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/|drive\.google\.com\/(?:file\/d\/|drive\/folders\/|open\?id=))[A-Za-z0-9_-]{20,}/;
const bareId = text => [...text.matchAll(/['"`](1[A-Za-z0-9_-]{32,43})['"`]/g)].some(m => /[A-Z]/.test(m[1]) && /[a-z]/.test(m[1]));
// Built from pieces so this file does not hold the words it looks for.
const WORDS = ['lando' + 'meter\\.com/api', 'city' + 'meter-pages-deploy', 'sso-city' + 'meter', 'yo' + 'lk'];
const INTERNAL = new RegExp([...WORDS, 'mon' + 'tri(?!-th)'].join('|'), 'i');
// A source's own words (a market's name, a link) may hold a name that is also a person's: the rows are checked for the other words only.
const INTERNAL_IN_ROWS = new RegExp(WORDS.join('|'), 'i');
const TEXT = /\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/;
// Thai telephone numbers, the forms scripts/build-data.py refuses in a link's own text (LINK_PHONE, LINK_PHONE_END): with
// separators anywhere in a text; without separators only at the end of a link's path, of a query value or of its fragment.
const SEP = '[-\\s.\\u2010-\\u2015]', EDGE = '(?<![0-9A-Za-z])';
const PHONE_ANYWHERE = new RegExp([
  `${EDGE}\\(?02\\)?${SEP}\\d{3}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}\\(?0[3-9]\\d\\)?${SEP}\\d{3}${SEP}\\d{3,4}(?!\\d)`,
  `${EDGE}0${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}0[689]${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  `${EDGE}(?:02${SEP}\\d{7}|0[3-9]\\d${SEP}\\d{6,7})(?!\\d)`,
  `\\+66${SEP}?\\d{1,2}(?:${SEP}?\\d{3,4}){2}(?!\\d)`,
  '\\+66\\d{8,9}(?!\\d)',
  '(?<![A-Za-z])[Tt][Ee][Ll]:\\+?[\\d\\-]{6,}',
].join('|'));
const PHONE_AT_END = new RegExp(`${EDGE}(?:0[2-9]\\d{7,8}|66[2-9]\\d{7,8})(?=/?$|\\.[A-Za-z]{2,5}$)`);
const LINK_IN_TEXT = /https?:\/\/[^\s"'<>\\)\]}]+/g;
const LINE_HOST = /(^|\.)(line\.me|lin\.ee)$/, HANDLE = /\/@(?!-?\d+\.\d+,)[^/?#]+/, EMAIL_IN_LINK = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const thaiDigits = s => s.replace(/[๐-๙]/g, d => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));
/** A text as the address bar shows it: percent-decoded (three rounds, run by run), Thai digits as ASCII digits, zero-width characters removed. */
function decoded(text) {
  let s = text;
  for (let i = 0; i < 3; i++) {
    const d = s.replace(/(?:%[0-9A-Fa-f]{2})+/g, run => { try { return decodeURIComponent(run); } catch { return run; } });
    if (d === s) break;
    s = d;
  }
  return thaiDigits(s).replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, '');
}
const phoneIn = text => PHONE_ANYWHERE.exec(thaiDigits(text)) || PHONE_ANYWHERE.exec(decoded(text));
const afterHost = link => decoded(link.replace(/^https?:\/\/[^/?#]+/, ''));
const phoneAtLinkEnd = link => afterHost(link).split(/[?#&]/).map(piece => PHONE_AT_END.exec(piece)).find(Boolean);
const hostOf = link => link.replace(/^https?:\/\//, '').split(/[/?#]/)[0].toLowerCase();

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}
const rel = p => relative(ROOT, p).split('\\').join('/');

test('no sheet, document or Drive file id and no spreadsheet file in the tree', () => {
  for (const p of files(ROOT)) {
    assert.ok(!/\.(xlsx|xls|ods|csv)$/i.test(rel(p)), `${rel(p)}: no spreadsheet file`);
    if (!TEXT.test(rel(p)) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    assert.ok(!LINK.test(text), `${rel(p)}: a link with a Google file id`);
    assert.ok(!bareId(text), `${rel(p)}: a bare Google file id`);
  }
});

test('the patterns catch an id and pass a placeholder or a hash', () => {
  assert.ok(LINK.test(`https://docs.google.com/spreadsheets/d/1${'aB_'.repeat(14)}/edit`));
  assert.ok(!LINK.test('https://drive.google.com/file/d/private/view'));
  assert.ok(bareId(`'1${'aB_'.repeat(14)}x'`));
  assert.ok(!bareId(`'${'0f'.repeat(32)}'`));
});

test('the repository’s own files name no production API address and no internal word', () => {
  for (const p of files(ROOT)) {
    const r = rel(p);
    if (r.startsWith('js/shell/') || r === 'tests/shell.test.js' || r.startsWith('assets/lds/')) continue;   // the family's shared bytes
    if (!TEXT.test(r) || statSync(p).size > 20e6) continue;
    const hit = readFileSync(p, 'utf8').match(r === 'data/markets.json' ? INTERNAL_IN_ROWS : INTERNAL);
    assert.ok(!hit, `${r}: ${hit?.[0]}`);
  }
});

test('no production area id stands in the repository’s own files', () => {
  const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  for (const p of files(ROOT)) {
    const r = rel(p);
    if (r.startsWith('js/shell/') || r.startsWith('assets/lds/') || !TEXT.test(r) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    if (r === 'data/markets.json') {
      // A source link may carry an id of its own site; the rows carry registry venue ids only.
      const {rows, fields} = JSON.parse(text), id = fields.indexOf('id');
      assert.ok(rows.every(x => !UUID.test(x[id])), 'venue ids are SC-/VN- ids');
      continue;
    }
    if (r === 'tests/shell.test.js') {
      // The family's shell test, in the copy with stand-in ids: none of its ids is an area of production.
      for (const id of text.match(new RegExp(UUID.source, 'gi')) || []) assert.match(id, /^00100010-0001-4000-8000-0{11}\d$/, `${r}: ${id}`);
      continue;
    }
    assert.ok(!UUID.test(text), `${r}: ${text.match(UUID)?.[0]}`);
  }
});

test('the data names its source by repository, commit and hash, without a link into a workspace, and carries no contact detail', () => {
  const markets = JSON.parse(readFileSync(join(ROOT, 'data/markets.json'), 'utf8'));
  const {registry} = markets.meta;
  assert.equal(registry.repository, 'montri-th/shoppingcenter');
  assert.match(registry.commit, /^[0-9a-f]{40}$/);
  assert.match(registry.venuesSha256, /^[0-9a-f]{64}$/);
  assert.equal(registry.url, undefined);
  const F = Object.fromEntries(markets.fields.map((f, i) => [f, i]));
  const PHONE = /(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)/, EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  for (const row of markets.rows) {
    for (const f of ['name', 'nameEn', 'dLabel']) { assert.doesNotMatch(row[F[f]], PHONE, `${row[F.id]} ${f}`); assert.doesNotMatch(row[F[f]], EMAIL, `${row[F.id]} ${f}`); }
    const source = row[F.source];
    if (source) { assert.match(source, /^https:\/\/[^\s]+$/, row[F.id]); assert.doesNotMatch(new URL(source).hostname, /(^|\.)(docs|drive|sheets)\.google\.com$|googleusercontent\.com$/, row[F.id]); assert.equal(new URL(source).username, ''); }
  }
  const report = readFileSync(join(ROOT, 'data/build-report.json'), 'utf8');
  assert.doesNotMatch(report, /\/home\/|\/Users\/|[A-Z]:\\\\/, 'no path of the machine that built the data');
});

test('no telephone number in any published file, in the text of a link either', () => {
  for (const p of files(ROOT)) {
    const r = rel(p);
    if (!TEXT.test(r) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    const hit = phoneIn(text);
    assert.ok(!hit, `${r}: a telephone number (${hit?.[0].replace(/\d/g, '#')})`);
    for (const link of text.match(LINK_IN_TEXT) || []) assert.ok(!phoneAtLinkEnd(link), `${r}: a link to ${hostOf(link)} ends with a telephone number`);
  }
});

test('the telephone patterns catch the Thai forms, encoded ones too, and pass ids, dates, hashes and coordinates', () => {
  const d = (n, digit = '0') => digit.repeat(n);   // digits are made here, so that this file holds no number of its own
  const mobile = `08${d(1, '1')}-${d(3)}-${d(4)}`, bangkok = `02-${d(3)}-${d(4)}`, province = `05${d(1, '3')}-${d(3)}-${d(3)}`;
  const forms = [mobile, bangkok, province, mobile.replaceAll('-', ' '), `0-2${d(3)}-${d(4)}`, `08-1${d(3)}-${d(4)}`, `081-${d(7)}`, `02-${d(7)}`,
    `+66 81 ${d(3)} ${d(4)}`, `+6681${d(7)}`, `(02) ${d(3)} ${d(4)}`, thaiDigits(mobile).replace(/0/g, '๐')];
  for (const n of forms) assert.ok(phoneIn(`ตลาด ${n}`), n.replace(/[\d๐-๙]/g, '#'));
  const name = encodeURIComponent('ตลาดนัด');
  assert.ok(phoneIn(`https://example.org/${name}-${mobile}`), 'at the end of an encoded address');
  assert.ok(phoneIn(`https://example.org/${name}_12-${bangkok}`), 'after another number');
  assert.ok(phoneIn(`https://example.org/x?q=${mobile.replaceAll('-', '%20')}`), 'with encoded spaces');
  assert.ok(phoneIn(`https://example.org/x?q=${mobile.replaceAll('-', '%252D')}`), 'encoded twice');
  assert.ok(phoneAtLinkEnd(`https://example.org/${name}-08${d(8)}`), 'without separators at the end of a path');
  assert.ok(phoneAtLinkEnd(`https://example.org/x?tel=08${d(8)}&y=1`), 'at the end of a query value');
  assert.ok(phoneAtLinkEnd(`https://example.org/p/66${d(1, '8')}${d(8)}.html`), 'country code, before a file ending');
  assert.ok(!phoneAtLinkEnd(`https://example.org/newsdetail/00${d(8, '5')}`), 'a document number is not a telephone number');
  assert.ok(!phoneAtLinkEnd(`https://example.org/p/A00${d(6, '1')}`));
  for (const ok of ['2026-12-14T07:24:57+00:00', '0001-4000-8000-0000', 'SC-000256', 'VN-0926e609666762', '13.86080, 100.70917',
    'id=3175:2024-04-24-08-35-55', 'ITA Data/23-11-63.pdf', '806ea784cfe90ba335bed1f6bff202776bfa69e167f7c7bd265c4054cd798693', '65,627,487', '1440×900', '0.9–3.3 s'])
    assert.ok(!phoneIn(ok), ok);
});

test('a link whose own text carries a contact detail is withheld: the row names the site only', () => {
  const markets = JSON.parse(readFileSync(join(ROOT, 'data/markets.json'), 'utf8'));
  const F = Object.fromEntries(markets.fields.map((f, i) => [f, i]));
  let siteOnly = 0;
  for (const row of markets.rows) {
    const id = row[F.id], source = row[F.source], site = row[F.sourceSite];
    assert.ok(!(source && site), `${id}: a site's name stands in place of a link, never beside one`);
    if (site) { siteOnly++; assert.match(site, /^[a-z0-9.-]+$/, id); assert.ok(!phoneIn(site), id); }
    if (!source) continue;
    assert.ok(!phoneIn(source) && !phoneAtLinkEnd(source), `${id}: telephone number in the link`);
    assert.doesNotMatch(hostOf(source), LINE_HOST, `${id}: a LINE account page is a LINE id`);
    assert.doesNotMatch(afterHost(source).split(/[?#]/)[0], HANDLE, `${id}: a personal account handle`);
    assert.doesNotMatch(afterHost(source), EMAIL_IN_LINK, `${id}: an e-mail address`);
  }
  const report = JSON.parse(readFileSync(join(ROOT, 'data/build-report.json'), 'utf8')).sourceLinksWithheld;
  assert.equal(report.rows, siteOnly);
  assert.equal(markets.meta.counts.sourceSiteOnly, siteOnly);
  assert.doesNotMatch(JSON.stringify(report), /https?:/, 'the report names ids and sites, never the link');
});
