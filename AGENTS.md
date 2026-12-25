# CityMETER Market and Food Court — rules for whoever changes this repository

Started 2026-12-24 (release 0.1.0), at the owner's request for a demo web of every dataset of the dataset registry.

Release 0.1.1 (2026-12-25): no map label for an area at zero: a label only for an area that holds a listing under the current filters, or for the selected area.

Release 0.1.2 (2026-12-25): citymeter-shell 0.7.8: the dataset picker lists this demo and the six others that joined with it; a market's whole site in 3D.

Release 0.1.3 (2026-12-25): citymeter-shell 0.8.0: `installPlaceBuildings` and `buildingWords` in `js/shell/venue-campus.js` (a pin and its 3D building), `js/shell/subareas.js` and `subareas.css` (province → district → subdistrict); this page does not use them yet.

Release 0.1.4 (2026-12-25): citymeter-shell 0.8.1: the dataset picker also lists Resident, in Living.

Release 0.1.5 (2026-12-25): citymeter-shell 0.8.2: the dataset picker also lists Road Accessibility, in Living.

Release 0.1.6 (2026-12-25): citymeter-shell 0.9.0: the 3D scene has the look of its family (`js/look.js` → `js/shell/scene.js`): the opened place opaque and round-cornered among solid neighbours, a modelled height never above what a footprint of that size can have; the basemap's flat building footprints lie beneath the data colours, no longer above them; `js/shell/market.js` with `market.css` (reading the market) and `js/shell/freshness.js` (sources in their rounds) are in the shell, not used by this page yet.

Release 0.1.7 (2026-12-25): no link to GitHub on the page or in the documents it opens.

This repository is the “many points” kind of the CityMETER demo family: the code of CityMETER · Grocery 0.5.2 (montri-th/grocery @ e83e5eb) carried to markets and food courts with the demo hub's recipe (montri-th/CityMETER `docs/new-demo/STARTER.md`): the same layout, camera, panels, map code and family rules. Read the AGENTS.md of Grocery for the history behind each rule. What belongs to this dataset is in `js/dataset.js`, `scripts/build-data.py`, `data/` and the documents; everything else in `js/` is the kind's code and should stay the same in every demo of the kind.

## Family rules

- LDS 0.9.7 (v0.9.7-owner.1, standalone-0.9.7-r1, color-srgb-10, SHA-256 d3085cbc…5432d96) and the map-first CityMETER layout. Colours come only from `assets/theme.css` and `js/scales.js`; never approximate a value by eye.
- Colour scales always use all 41 LDS samples. `js/scales.js` takes the LDS `count` and `density.capita` LUTs unchanged and gives a value the sample of its rank among the values being read. The same HEX on both themes; no opacity on a data colour; zero is a measured fact, never a level; missing is never zero.
- Aha first: the first paint says what share of the listings the top three provinces hold against their share of the people, and focuses them. Snapshot numbers in the handoff are fixtures, never UI constants.
- Focus + quiet: detail only for the focused part; the rest stays visible but quiet.
- One dot is one registry row; never aggregate or cluster listings.
- Secondary items (credits, labels, counters, badges, the legend) never cover or pull attention from the content.
- Every page is bilingual TH/EN (`<meta name="citymeter:languages" content="th en">`, `js/lang.js`, `js/lang-en.js`). Thai is the source text. Names come from the data's own English (provinces, districts, the registry's English name of a place); a name without one stays as its source writes it. `tests/english.test.js` runs the dictionary over the page and the panel without a browser; before a release also walk the English page and read `window.__citymeterI18n.missing`.
- Discovery: every page carries `<meta name="robots" content="noindex, nofollow">`; no robots.txt block, no sitemap, no canonical to landometer.com (`tests/discovery-and-group.test.js`).
- Area for Thai readers is ไร่ or ตร.กม., never hectares.
- Every figure carries dataset · source · date · boundary: each view ends with exactly one provenance line (`js/panel.js` `footLine`), which also names the source of the area context when it shows.
- Map labels (0.1.1): under the current filters, the search included, an area gets a label only when it holds a listing, or when it is the selected area. An area at zero keeps its zero colour on the map, its swatch in the legend and its line in the charts; it gets no label (`js/hierarchy.js` `labelItems`, `tests/hierarchy.test.js`).
- Charts: matrix cells are equal in size; only the number and its colour carry meaning. No CSV download control. No decorative brackets or coloured left rails. Visible focus everywhere.
- Review actual Thai and English at desktop and 393 px in light and dark before claiming a change is done; local renders are not proof of a live release — run `npm run verify:live` and look at the live page.
- Anything that needs editing in the research register is done there by the research team, then published by CityMETER · Shopping Center and rebuilt here with `scripts/build-data.py`; never patch `data/` by hand.
- Public files, commits and pull requests never quote the owner (write “at the owner's request”), never carry a sheet or Drive id, a production API address, a production area id, a credential or a person's data (`tests/publication-hygiene.test.js`).

## This dataset

- There is no research sheet of its own behind this dataset. Its records are the rows of the CityMETER retail venue registry (the research register behind CityMETER · Shopping Center) that the registry reads as a market (display group `market`) or accepts as a food court (`ownerRule` food_court). `scripts/build-data.py` reads them exactly as Shopping Center publishes them (`data/venues.json`, `data/details/`), from a clone at a pinned commit, and stops when a file's SHA-256 differs from its receipt (`PINS`). Nothing is fetched from the web and no private file is read. The receipts are in `data/build-report.json` `inputs`.
- **Show every listing** (at the owner's request, 24 Dec 2026): the page shows the data as completely as the registry holds it. The default view holds every row; nothing sits behind a switch because the registry has not finished checking it. Honesty is in the labels:
  - the unit is **รายการในทะเบียนวิจัย / listing in the research register** — a source observation, never a field-verified place. Never write “Thailand has N markets”; never call a listing open, verified, official or current unless the registry's own status says so for that row;
  - every area opens with two figures side by side: the listings, and how many of them pass the registry's count rule (`js/panel.js` `registerFigures`, and the map's finding card on a phone, which also says how many wait);
  - every listing reads its count status — ผ่านกฎนับ, or รอตรวจ with the registry's reason (`js/dataset.js` `WAIT_REASON`) — in lists, the table, the pin's accessible name and its own panel; the reader filters by it (`f.cohort`).
- The registry's count rule (cohort 0): `countable` · `status = supply` · `located` (a reference point the registry selected), one count per venue id. It must reproduce the dataset catalogue's figure; `data/build-report.json` `difference` says by how much it differs (0 in this release).
- Area totals, the map's colours, the rankings and the first finding count every listing **except** a row the registry holds as a possible duplicate, a sub-area or an aggregate of other rows (`OUT_OF_TOTALS`): it stays in the lists and the table under that label and is never added into a total (`row.inTotal`, `js/model.js` `inTotals`). The registry file names no parent for these rows, so they cannot be shown under one.
- Areas: a row's province is the one its own province column names (an exact official province name), else the province its reference point lies in. A district is the registry's own membership of the selected point, by code. A row without a point is in its province's list and total and in no district; the district its row writes is shown as the registry's words (`dLabel`) and never counted. A row without a province is in the country's list and total only, labelled “ยังไม่ระบุจังหวัด”. Never join by a name, by distance or by a near spelling.
- Points: a reference point of the place — not field verified, never an entrance. A point the registry selected is a filled dot. A point the registry records but has not selected is drawn as a hollow ring in the group's colour with the label “ตำแหน่งยังไม่ยืนยัน / position not verified” (point kind `unselected`; the registry file of this release holds none). A point more than 2 km outside the province its row names is not published or drawn. A point whose status says held, withheld, rejected, wrong or in conflict is never drawn.
- Groups of the page (`js/dataset.js` `KINDS`, at most six: the categorical series) come from the registry's own venue type through `TYPE_KIND` in `scripts/build-data.py`. A type the tables do not hold goes to `general` and is listed in the build report; a new group needs the table, the Thai and English labels and a rebuild — never a relabel in the page.
- Not published, whatever else changes: telephone numbers, street addresses, postcodes, personal names, operator names, researcher notes, opening-hours text, size estimates, links into the research workspace, record ids of the production service. A name that carries an address or a person's name is cut (`clean_name`, `FLAG_NAME_CUT`). A link's own text counts as published text: a source link whose address, percent-decoded, carries a telephone number, an e-mail address, a LINE id or a personal account handle is withheld, and the row names the site only (`sourceSite`; `link_contact` in `scripts/build-data.py`; the rows are counted in `data/build-report.json` `sourceLinksWithheld`; `tests/publication-hygiene.test.js` reads every published file for a telephone number, decoded links too).
- Area context (`js/trend-view.js`, STARTER §7): the overview and the district show “คนในทะเบียนราษฎรรายเดือน” of the country, the province or the district, read by relative URL from CityMETER · Administrative Area. It is context for the area — never a number of customers, never a figure about a market. This dataset has no series of its own: only 127 rows carry a year of opening, so do not invent a history.
- `marketFoodCourt` (the `d` of the address) is this repository's proposal; production has no dataset of this kind yet, so crumbs carry no `d`.

## Shared shell

- `js/shell/` is citymeter-shell (`js/shell/manifest.json` names the version), the same bytes as in every other demo. Never edit it in one repository: change it in every repository that carries it and rebuild `js/shell/manifest.json` from the bytes (`tests/shell.test.js`, the family's test, checks each hash). `navigation.css`, `trend.css` and the control font are shared bytes too.
- Every optional file has an entry in `PARTIAL` (`js/app.js`) and its failure calls `partial(key)`.
- On the CityMETER Pages site the modules are also served from a versioned path with a one-year cache: never give a module an address relative to the page; keep data fetches relative (`data/…`, `../administrativearea/data/trend/…`). That site sends a Content-Security-Policy: a new outside host must be added there first.
- Since release 0.1.0 this page carries citymeter-shell 0.7.7.
- Since release 0.1.2 (citymeter-shell 0.7.8, 2026-12-25, at the owner's request) the dataset picker of every demo lists this one and the six others that joined with it — Land: Condominium, Shophouse for Rent, Shophouse for Sale; Location: Market and Food Court; Living: Arts and Edutainment, Park, Temple — and the shell carries `js/shell/venue-campus.js` (a mall's whole campus in 3D).
- The look of the 3D scene is that of its family, open grounds (`js/look.js`, `js/shell/scene.js`): never type a scene number in a page file. An opened listing is seen from above with its building opaque and rounded in the active-layer colour, among solid neighbours; a grey building that hides it is see-through (`js/massing.js` `hidersOf`). The building comes from the shared finder (`js/shell/venue-campus.js` `installPlaceBuildings`, `js/app.js` `placesForBuildings`), never from a name: every building of the checked site the listing's id has in CityMETER · Shopping Center, else the one its point stands in, else the nearest within 25 m, else none; the card says which, with the distance (`js/panel.js` `buildingLine`).
- Since release 0.1.3 (citymeter-shell 0.8.0, 2026-12-25): `installPlaceBuildings` and `buildingWords` in `js/shell/venue-campus.js` (a pin and its 3D building), `js/shell/subareas.js` and `subareas.css` (province → district → subdistrict); this page does not use them yet.
- Since release 0.1.4 (citymeter-shell 0.8.1, 2026-12-25, at the owner's request) the dataset picker also lists Resident, in Living.
- Since release 0.1.5 (citymeter-shell 0.8.2, 2026-12-25, at the owner's request) the dataset picker also lists Road Accessibility, in Living.
- Since release 0.1.6 (citymeter-shell 0.9.0, 2026-12-25): the 3D scene has the look of its family (`js/look.js` → `js/shell/scene.js`): the opened place opaque and round-cornered among solid neighbours, a modelled height never above what a footprint of that size can have; the basemap's flat building footprints lie beneath the data colours, no longer above them; `js/shell/market.js` with `market.css` (reading the market) and `js/shell/freshness.js` (sources in their rounds) are in the shell, not used by this page yet.
- Since release 0.1.7 (2026-12-25, at the owner's request) the page and the documents it opens have no link to GitHub: a source kept there is named in words, `safeURL` refuses its address, and `tests/no-github-link.test.js` keeps it so.

## Release

- One cache tag `?v=YYYYMMDD-rN` on every entry of `index.html` (and through its import map on every module), together with `package.json` version, `design-intent.json` and `handoff/product-brief.json` (`productVersion`, `releaseTag`, `delivery.cacheTag`). A new module must be added to the import map (`tests/module-imports.test.js`, `tests/release.test.js`).
- `npm test`, then `node <hub>/scripts/check-new-demo.mjs . --family <another demo>` (files, shell, discovery, languages, versions, identity, trend, trend-files, hygiene, budget — at most 250 files on the portal).
- A merge into `main` publishes: it needs the owner's approval each time. The demo joins the family menu in the family sync of its round, never on its own.
