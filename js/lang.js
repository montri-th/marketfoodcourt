/**
 * Market and Food Court · page language (citymeter-shell, js/shell/i18n.js). js/app.js imports this module first, so
 * an English page is translated before anything renders. The fixed words are in js/lang-en.js. Names are never
 * translated here: provinces and districts read the English their own sources carry (data/areas.json nameEn), a
 * market or a food court reads the registry's own English name when it has one (data/markets.json nameEn) and stays
 * in Thai when it has none.
 */
import {LANG, registerDictionary, registerNames, keepThai, startTranslation, translate} from './shell/i18n.js';
import DEMO_EN from './lang-en.js';

const THAI = /[ก-ฺเ-๎]/;

if (LANG === 'en') {
  registerDictionary(DEMO_EN);
  startTranslation();
  // The English is a draft until reviewed: the help dialog says so.
  const note = () => {
    const intro = document.querySelector('.usage-dialog .help-intro');
    if (!intro || document.getElementById('draft-english-note')) return;
    const p = document.createElement('p');
    p.id = 'draft-english-note';
    p.className = 'help-intro';
    p.textContent = 'English is a draft translation from the Thai. A listing reads the English name the research register carries; a name without one stays in Thai. The product statement and the data method are in Thai.';
    intro.after(p);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', note, {once: true}); else note();
}

/** A phrase of this page in the page's language: on an English page its English (the Thai itself when it has none). */
export const say = th => (LANG === 'en' ? translate(th) ?? th : th);

/** Whether a row carries an English name of its own. */
export const hasEnglishName = r => Boolean(r?.nameEn) && !THAI.test(r.nameEn);

/** The name of a place in the page's language: the registry's own English name on an English page, when it has one. */
export const placeName = r => (LANG === 'en' && hasEnglishName(r) ? r.nameEn : r?.name || '');

/** The same place in the other language, for the line under the heading ('' when the registry has no English name). */
export const otherName = r => (hasEnglishName(r) ? (LANG === 'en' ? r.name : r.nameEn) : '');

/**
 * Register the names the data carries (English page only): every province and district has an English name of its
 * source; a place without an English name keeps its Thai name (it counts as done and is listed in thaiNames).
 * A place's English name is never put in the dictionary — two places can share one Thai name — so the page writes
 * it itself (placeName).
 */
export function registerDataNames(model) {
  if (LANG !== 'en' || !model) return;
  registerNames([...model.provinces, ...model.districts].map(a => [a.name, a.nameEn]).filter(([th, en]) => th && en));
  keepThai(model.rows.filter(r => !hasEnglishName(r) && THAI.test(r.name || '')).map(r => r.name));
}
