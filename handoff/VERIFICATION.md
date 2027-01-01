# Verification record — Market and Food Court 0.1.15 (2027-01-01)

**Release 0.1.15 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.1.14 (2027-01-01, cache tag `20270101-r4`):** citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.1.13 (2027-01-01, cache tag `20270101-r1`):** citymeter-shell 0.14.0. Where the page is published its register arrives in parts: the whole country at once, with every point to about a kilometre, and the exact point and the sources of a place when a reader looks at its province. A place opens on its exact point as before, and every count, name and link is the same. The line under the answer that says use is counted also names the page of terms of use of the data. This demo's own tests pass.

**Release 0.1.12 (2026-12-31, cache tag `20261231-r7`):** citymeter-shell 0.13.0. The section of the neighbourhoods says what stands round the places of this kind more than round other businesses of the same district, and what customers told those who asked them. The registered people to December 2030 on a neighbourhood are the middle of the projection, no longer the low end of its range. An open neighbourhood stands clear of the legend, and its card on a phone keeps the count and the buttons. This demo's own tests pass.

**Release 0.1.11 (2026-12-31, cache tag `20261231-r5`):** citymeter-shell 0.12.0: how much the page is used is counted in totals, without knowing who; a line under the answer says what is counted and turns it off. No data file changes. This demo's own tests pass.

**Release 0.1.10 (2026-12-31, cache tag `20261231-r1`):** citymeter-shell 0.11.0: a name typed opens what it means, every view has a short link to send, a place can be kept and set beside another, and the market section says its findings as cards with the people who live round a point and shows the neighbourhoods where this kind of business gathers. No data file changes. This demo's own tests pass.

**Release 0.1.9 (2026-12-26, cache tag `20261226-r1`):** citymeter-shell 0.10.1: the dataset picker lists Non-bank, in Location. No data file changes. This demo's own tests pass.

**Release 0.1.8 (2026-12-26, cache tag `20261225-r9`):** citymeter-shell 0.10.0: a district opens into its subdistricts, with the markets and food courts of each, while the rate per 10,000 people stays at the district; Read an area by the people who come, not only by those who live there: visitors, rooms by price, the places around, and the hours of the week likely to be busy, with the opportunities, obstacles and risks; the national map keeps the colour of every province; a flat first map uses the room beside the key, so the area is drawn larger; when a source is waiting for its next round the page says so under its sources, with the date its data reaches; when the main source of an answer is two rounds late, the page keeps the figures and stops giving the answer and the ranking; the last Thai words of the English page are in English. The whole test suite passes on this release. The data files are those of release 0.1.7; everything below was recorded for that release unless it says otherwise.

**Release 0.1.7 (2026-12-25, cache tag `20261225-r8`):** no link to GitHub on the page or in the documents it opens. No data file changes; this demo's own tests pass. The record of release 0.1.6 follows.

**Release 0.1.6 (2026-12-25, cache tag `20261225-r7`):** citymeter-shell 0.9.0: the 3D scene has the look of its family (`js/look.js` → `js/shell/scene.js`): the opened place opaque and round-cornered among solid neighbours, a modelled height never above what a footprint of that size can have; the basemap's flat building footprints lie beneath the data colours, no longer above them; `js/shell/market.js` with `market.css` (reading the market) and `js/shell/freshness.js` (sources in their rounds) are in the shell, not used by this page yet. The whole test suite passes on this release. The data files are those of release 0.1.5; everything below was recorded for that release unless it says otherwise.

**Release 0.1.5 (2026-12-25, cache tag `20261225-r6`):** citymeter-shell 0.8.2: the dataset picker also lists Road Accessibility, in Living. No page module, data file or asset changes; this demo's own tests pass. The record of release 0.1.4 follows.

**Release 0.1.4 (2026-12-25, cache tag `20261225-r5`):** citymeter-shell 0.8.1: the dataset picker also lists Resident, in Living. No page module, data file or asset changes; this demo's own tests pass. The record of release 0.1.3 follows.

**Release 0.1.3 (2026-12-25, cache tag `20261225-r4`):** citymeter-shell 0.8.0 (23 files in `js/shell/`, `subareas.css` and the shared test; the page does not use the new parts yet). `npm test`: 201 pass, 0 fail. The data files and the page are those of release 0.1.2; everything below was recorded for that release unless it says otherwise.

**Release 0.1.2 (2026-12-25, cache tag `20261225-r3`):** citymeter-shell 0.7.8 (25 files; the picker lists 47 demos) and a market's whole site in 3D. `npm test`: 181 pass, 0 fail. The data files are those of release 0.1.1; everything below was recorded for that release unless it says otherwise.

Sections 1 to 7 were checked on a local copy of this tree; what was checked on the live page is in section 8. A local
result is not evidence about a live page. The page has no entry in the family menu yet.
Each level is reported by itself; none of them is a blanket statement about accessibility or the design system.

Release under test: version `0.1.1` · cache tag `20261225-r2` · data built on 2026-12-25 from the registry as of 2026-12-14.
Release 0.1.1 changes one rule: no map label for an area at zero (`js/hierarchy.js` `labelItems`). The data files are those
of 0.1.0, byte for byte.

## 1. Inputs and receipts

Every input is a file a sibling demo already publishes, read from its git objects at a pinned commit (never from a
working tree, never from a private file).

| Input | Repository and commit | On `origin/main` | Files rehashed | Result |
|---|---|---|---|---|
| Retail venue registry (`data/venues.json`, `data/details/`) and district polygons | `montri-th/shoppingcenter` @ `35d9c2c7c77e` | yes (its head on the day) | 335 | all SHA-256 match `PINS` |
| Province outlines, population pack by month | `montri-th/administrativearea` @ `a04c864630cc` | yes (its head on the day) | 79 | all match |
| Thai district names by code | `montri-th/company` @ `3dec8ab1cbcd` | yes (two commits behind its head; the file is unchanged since) | 1 | matches |

- `data/venues.json` SHA-256 `806ea784cfe90ba335bed1f6bff202776bfa69e167f7c7bd265c4054cd798693`; registry rows 11,686, qualified rows 6,708.
- Further runs of `scripts/build-data.py` with the same inputs and date (four in all, two of them into a scratch folder) give byte-identical files: all 81 under `data/`.
- Output SHA-256: `data/markets.json` `f32f74643145f8bc9e37c07a3ba9efdfeb17015c1b6052e69bc8e405c09957dd` · `data/areas.json` `7cd3d2a523c153c212a36c6dbef8dddcd6a228776f1238662828b969488cbce9`.

## 2. Data reconciliation

An independent script (not the builder) recounted the registry file with the registry's own columns.

| Figure | Recount | Builder | Catalogue of CityMETER · Shopping Center | Difference |
|---|---|---|---|---|
| Listings selected (`group = market`, or `ownerRule = food_court`) | 4,361 (4,360 + 1) | 4,361 | — | 0 |
| Pass the count rule (`countable` · `status = supply` · `located`) | 4,084 (4,083 markets + 1 food court) | 4,084 | 4,084 | 0 |
| Markets without a reference point | 262 | 262 | 262 | 0 |
| Wholesale markets among those that pass (the registry's venue type) | 195 | 195 | 195 | 0 |
| Food courts | 1 | 1 | 1 | 0 |
| Provinces · districts with a listing that passes | 77 · 623 | 77 · 623 | 77 · 623 | 0 |

- Waiting, by the registry's reason: no reference point 262 · possible duplicate of another row 11 · sub-area of another place 3 · aggregate of several places 1 = 277.
- Six rows with `ownerRule = market` sit in other groups of the registry and are not in this dataset (in `data/build-report.json`, `marketRuleRowsShownInOtherGroups`).
- No row is withheld for rights: the registry file has no per-row outside-use field, and CityMETER · Shopping Center already publishes these rows as a research snapshot.

## 3. Showing every listing

| Rule | Checked by | Result |
|---|---|---|
| Every listing is in the default view | `tests/show-all.test.js`, `tests/data.test.js` | 4,361 rows in the file and in the view: 4,336 with a province, 25 without (national list and table, labelled “ยังไม่ระบุจังหวัด / province not stated”) |
| Each listing carries its count status and reason, and the reader can filter by it | `tests/show-all.test.js`, `tests/model.test.js`, `tests/panel.test.js` | passes the count rule 4,084 · waits for a check 277, by reason |
| The opening figures give both numbers; nothing reads as a count of every market | `tests/show-all.test.js`, `tests/panel.test.js` | “4,361 รายการในทะเบียนวิจัย · 4,084 ผ่านกฎนับของทะเบียน”, then “อีก 277 รายการรอตรวจ” |
| A possible duplicate, a sub-area and an aggregate stay visible but out of area totals | `tests/show-all.test.js`, `tests/hierarchy.test.js` | 15 rows out of totals; area totals use 4,346 |
| Points | `tests/data.test.js`, `tests/show-all.test.js`, `tests/pins.test.js` | drawn 4,091 (registry 4,036 · official map 15 · OSM area 26 · OSM POI 13 · OSM building 1); not drawn: no coordinates 262, point outside the row's province by more than 2 km 8; refused by status 0 |
| A recorded but unselected point carries the “ตำแหน่งยังไม่ยืนยัน / position not verified” cue | `tests/show-all.test.js`, `tests/map-style.test.js`, `tests/pins.test.js` | the cue (a hollow ring, no new colour, no opacity) is built and tested; this registry file records no unselected point (0), so no row shows it today |
| Nothing that must stay out is in the tree | `tests/publication-hygiene.test.js`, `tests/data.test.js` | no telephone number, street address, postcode, personal or operator name, researcher note, opening-hours text; source links are https, none into the research workspace |
| A link's own text counts as published text | `tests/publication-hygiene.test.js` (every text file, raw and percent-decoded; every link's end), `tests/data.test.js`, `tests/panel.test.js` | 31 source links are withheld and the row names the site only: 23 whose address ends with a telephone number, 4 LINE account pages, 4 with a personal account handle. 1,824 rows keep a public link; 2,506 have none in the registry. The test fails on the earlier data file and passes on this one; a separate sweep in another language finds no telephone pattern in any file (`data/areas.json` and `data/geo/` included) |

## 4. Unit tests

`npm test` (Node 22.23.5): **174 passed, 0 failed, 0 skipped**, 24 files. `tests/shell.test.js` is the family's test with
stand-in fixture ids (65 tests), carried byte for byte and never edited here.

## 5. The hub's checker for a new demo

`check-new-demo.mjs <tree> --family <the family's current shell>`:

```
PASS files        14 files
PASS shell        24 files of citymeter-shell 0.7.7
PASS discovery    robots noindex, nofollow
PASS languages    citymeter:languages = th en
PASS versions     versions {"package":"0.1.1","designIntent":"0.1.1","brief":"0.1.1"} · cache tags in index.html 20261225-r2 · releaseTag 20261225-r2 · delivery.cacheTag ?v=20261225-r2
PASS identity     citymeter-market-food-court · Market and Food Court · https://montri-th.github.io/marketfoodcourt/ · citymeter-marketfoodcourt-theme
PASS trend        uses ./shell/trend.js · own files 0 · context sets population
PASS trend-files  no file of its own
PASS hygiene      no spreadsheet, no private id
PASS budget       173 files on the portal · budget 250 · assets/js/vendor/ and root .css count twice
all 10 checks pass
```

## 6. Rendered harness (local)

Conditions: headless Chrome for Testing 158 (software WebGL) driven by Playwright 1.63, the tree served by a local static
server beside a copy of CityMETER · Administrative Area (for the area-context panel, same bytes as the pinned commit),
MapLibre GL JS 5.6.2 supplied from a local copy, and an empty basemap: the tile host was not reached, so **basemap
tiles, labels and context buildings were not rendered**. Every other outside request was blocked.

The four views, after the last change of release 0.1.0:

| View | Ready (ms) | Console errors | Failed requests | Words without English | Thai left on the English page | Clipped or off-screen text |
|---|---|---|---|---|---|---|
| Thai · desktop 1440×900 · light | 1,909 | 0 | 0 | 0 | — | 0 |
| English · desktop 1440×900 · dark | 1,217 | 0 | 0 | 0 | 0 | 0 |
| Thai · phone 393×740 · light | 1,395 | 0 | 0 | 0 | — | 0 |
| English · phone 393×740 · dark | 1,471 | 0 | 0 | 0 | 0 | 0 |

Each of the four screenshots was looked at: the header and product name, the two opening figures with the number that
waits, the first finding (20% of the listings in three provinces that hold 13% of the people: 865 of 4,346), the legend
with its 41-sample ramp and ticks 11 · 37 · 482, the comparison tray, and on a phone the finding card with the three
figures of the register.

Thirty-five further states in the same harness (province, district, single listings of each kind: passes the rule, no
point, no province, possible duplicate, aggregate, point in another province, the food court; the three charts; the
table under each status filter; filters open; an empty search; help; explicit focus; the phone sheet, a phone listing
and the phone table): all ready in 0.9–3.3 s, **0 console errors, 0 failed requests, 0 words without English, 0 Thai
left on an English page, 0 clipped or off-screen text, no horizontal overflow**. Twelve of them were looked at on the pass
before the last change, which altered one line of the single-listing view; that view (a listing whose point lies in
another province) was looked at again on the final pass.

After these shots a rule was added: a source link whose own text carries a contact detail is withheld (section 3). It
changes the source line of 31 listings and the table's source cell, and nothing on the four views, which were not
rendered again. Five shots of the changed line (one listing in English and Thai, on a phone, and the table in both
languages): ready 0.9–2.1 s, 0 console errors, 0 failed requests, 0 words without English; all five were looked at —
the site's name, “ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง”, the reason, no link.

Release 0.1.1, two views in the same harness: a search that leaves one listing (Thai, dark, 1440×900) shows one label,
“จันทบุรี 1”, and none at zero, while the legend keeps its zero swatch; the English phone view. Both: 0 console errors,
0 failed requests, 0 words without English; the first was looked at. The other views above were not rendered again.

Flags the harness raises that come with the demo kind (the same in CityMETER · Grocery, not changed here): the inline
area links inside a sentence are 20–25 px high (a text link, not a button); the numbers inside the type matrix are 11 px;
the phone data button keeps a hidden label of size 0.

## 7. Not checked

- The family menu on every page: this demo is not in it yet.
- Real basemap tiles, map labels and context buildings; 3D mode on real buildings; pins at street zoom over a real
  basemap.
- A real phone or a real desktop browser other than headless Chrome; Safari and Firefox.
- Keyboard order, focus visibility, screen-reader output and reduced motion beyond what the family's tests assert.
- Zoom at 200%.
- The design system's own package checker was not run on this tree; colours come from the sibling's theme files and
  the scales are asserted by `tests/scales.test.js` (41 samples, the same HEX on light and dark, no opacity).
- The English wording is a draft translation; nobody outside this build has read it.
- No listing was checked on site. The opening status of 3,958 of the 4,084 listings that pass the count rule still
  reads “waiting for review” in the registry.
- `scripts/build-handoff.mjs` (the hash manifest and the bundle) was not run for this release.

## 8. Live

- Release 0.1.0 was published on GitHub Pages on 2026-12-25 (commit `36b3d2e`): 207 of 207 served files equal the repository
  byte for byte (01:14, Asia/Bangkok). Looked at in Chrome: the page loads with the base map, 4,361 · 4,084 · 277 show, no
  English text missing.
- Release 0.1.1: the byte check and the walk of the live page are recorded with the next change of this file, because a
  file cannot record the check of its own commit.
