// Shared fixtures: the committed data files (the tests run against what the page ships).
import fs from 'node:fs';
import {buildModel} from '../js/model.js';

export const readText = rel => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
export const readJSON = rel => JSON.parse(readText(rel));
let cached = null;
export function realModel() {
  if (!cached) cached = buildModel(readJSON('data/markets.json'), readJSON('data/areas.json'));
  return cached;
}
/** The visible words of an HTML string. */
export const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
/** The rows of data/markets.json as objects by field name. */
export function rawRows(markets = readJSON('data/markets.json')) {
  return markets.rows.map(r => Object.fromEntries(markets.fields.map((f, i) => [f, r[i]])));
}
