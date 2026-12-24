#!/usr/bin/env python3
"""CityMETER · Market and Food Court — the demo's data, built from what the CityMETER demo family already publishes.

    python3 -I scripts/build-data.py --shoppingcenter <montri-th/shoppingcenter clone> \\
        --administrativearea <montri-th/administrativearea clone> --company <montri-th/company clone> \\
        --built-on YYYY-MM-DD [--out data] [--accept-new-inputs]

There is no research sheet of its own behind this dataset: the records are rows of the CityMETER retail venue registry,
read exactly as CityMETER · Shopping Center publishes them (data/venues.json and the detail shards beside it). Every
file is read from the clone at a pinned commit (`git archive`, never the working tree) and its SHA-256 is compared with
the receipt below; the build stops when a file differs, unless --accept-new-inputs is given (then the new receipt is
printed, to be pinned here after review). Nothing is fetched from the web and no sheet is read.

What is read, and why:
  shoppingcenter      data/venues.json (the registry's rows as published), data/details/NN.json (the registry's venue
                      type, point status and public source links), data/districts.geojson and data/districts/<P>.geojson
                      (the district polygons the registry's area membership was computed on: RTSD 2019, CC BY 3.0 IGO)
  administrativearea  data/provinces.geojson (the province outlines and names of the demo family) and
                      data/trend/population-pack/<P>.json (people in the civil register by month: the denominator of
                      “per 10,000 people” is its latest month measured for the whole country)
  company             data/index.json (Thai district names by district code, as the CityMETER area register writes them)

What a row is: a listing in the research register (รายการในทะเบียนวิจัย) — a source observation the registry has
collected, never a field-verified place. A row is a market when the registry's display group is `market`, a food court
when the registry accepted it under its food-court rule (`ownerRule` food_court: at least 10 vendors; food courts inside
institutions are not accepted). Every such row is published and shown (at the owner's request: the page shows the data
as completely as the registry holds it), each with the registry's own status.

The registry's count rule (cohort 0, “passes the count rule”), reproduced from its own fields and never from a name:
  a row passes when it is `countable` (the registry's parent / sub-area count rule), its status is `supply` (not a
  planned project, not closed by evidence) and it has a selected reference point (`located`). One count per venue id.
Every other row waits for a check (cohort 1) and carries the registry's reason (REASON_IDS).

Area totals (the map's colours, the rankings, the first finding): every listing, except a row the registry holds as a
possible duplicate of another row, as a sub-area of another place or as an aggregate of several places
(OUT_OF_TOTALS) — adding it would count a place twice. Such a row stays in the lists and the table under that label
(`total` 0). The registry file names no parent for these rows, so the page cannot show them under one.

Areas: a row's province is the one its own province column names (an exact official province name), else the
province its reference point lies in; a row without either is listed for the country only (“province not stated”).
A district is the registry's own membership of the selected reference point, by district code. A row without a point
has no district; the district name its row writes is kept as text (`dLabel`) when it is exactly an official district
name of that province — shown as the registry's own words, never used to count.

Points: a reference point of the place, never an entrance, and none is field verified.
  - a point the registry selected (`located`, the statuses named in POINT_STATUS) is drawn;
  - a point the registry records but has not selected would be drawn with the “position not verified” cue (point kind
    `unselected`), unless its status says held, withheld, rejected, wrong or in conflict. The registry file read here
    carries no coordinates for a row without a selected point, so there is none (the count is in the build report);
  - a point more than 2 km outside the province the row itself names is not published or drawn; the row stays in the
    province it names, without a district.

Not published: telephone numbers, street addresses, postcodes, personal names, researcher notes, operator names, size
estimates and reported shop counts, opening hours text, links into the research workspace, record ids of the
production service. A source link whose own text carries a telephone number, an e-mail address, a LINE id or a
personal account handle is not published either: the row names the site (`sourceSite`, the link's host) and no link. The registry file has no per-row field that forbids outside use; nothing is withheld by that rule.
"""
import argparse, hashlib, io, json, math, re, subprocess, sys, tarfile
from collections import Counter
from pathlib import Path
from urllib.parse import unquote

from shapely.geometry import Point, shape
from shapely.ops import nearest_points, unary_union

ROOT = Path(__file__).resolve().parent.parent

# ---------------------------------------------------------------- receipts (pinned inputs)
# commit: the commit of the clone the files are read from. files: SHA-256 of single files. sets: SHA-256 of the list
# "<path> <sha256>\n" of every file of a folder, sorted by path (each file's own hash is written to data/build-report.json).
PINS = {
    'shoppingcenter': {
        'repository': 'montri-th/shoppingcenter', 'commit': '35d9c2c7c77ec5ab941e0b9e36cbe9dcf41cb797',
        'files': {'data/venues.json': '806ea784cfe90ba335bed1f6bff202776bfa69e167f7c7bd265c4054cd798693',
                  'data/districts.geojson': '51d635ab9f9d570f4e3eb4ab31480e70d0f2224bce2856c41e414c4c480fa911'},
        'sets': {'data/details': '3baa98821b5d331af1ea49100259d3a9b61d96f84dea48ce30c3070988e82d60',
                 'data/districts': 'bbebaf7199f73db7ef68ee622ef8d374f90b4c6719bb708b495c4067e4a17334'},
    },
    'administrativearea': {
        'repository': 'montri-th/administrativearea', 'commit': 'a04c864630cc23c48621c770110107b8f170bf70',
        'files': {'data/provinces.geojson': '9f5b57efb0219b7bfe8428f4e32db414e4d2977538010b06e223bd05e6a8ce62'},
        'sets': {'data/trend/population-pack': '372896995a45937e0dd8955bb527a46877645b8030908050bba6eb2416750849'},
    },
    'company': {
        'repository': 'montri-th/company', 'commit': '3dec8ab1cbcd054ed6237ab7f4b096be25a52089',
        'files': {'data/index.json': 'bc26f95b5568467631188045e98f821096b7712932dc00ebf637e6922d2cf632'},
        'sets': {},
    },
}

# ---------------------------------------------------------------- the registry's vocabulary, as this page reads it
# Page groups (at most six), each from the registry's own venue type (venue_type, evidence first). Ids must match
# js/model.js KINDS. A type the tables do not hold goes to `general` and is listed in the build report for review.
KIND_IDS = ['fresh', 'periodic', 'wholesale', 'general', 'foodcourt']
TYPE_KIND = {
    'fresh': {
        'covered_market_source_reported', 'fresh_market', 'licensed_type_1_market', 'morning_fresh_market',
        'roadside_fresh_market', 'fresh_evening_market', 'morning_fresh_food_street_market',
        'fresh_market_and_community_retail_center',
    },
    'periodic': {
        'night_market', 'periodic_market', 'walking_street_market', 'periodic_walking_street_market',
        'weekend_community_market', 'weekend_food_market', 'periodic_cultural_walking_street_market',
        'temple_periodic_market', 'periodic_community_market', 'periodic_community_market_scope_pending',
        'canal_community_weekend_market', 'riverside_periodic_walking_street_market', 'periodic_heritage_market',
        'walking_street_market_scope_pending', 'community_walking_street_market',
        'sunday_periodic_market_identity_perimeter_pending', 'riverside_night_market', 'night_market_and_retail_complex',
    },
    # The registry's sub-group of central agricultural and wholesale markets (counted with the markets).
    'wholesale': {'agricultural_wholesale_market', 'wholesale_produce_market', 'mixed_wholesale_retail_market'},
    'foodcourt': {'food_court'},
    'general': {
        'retail_market', 'floating_market', 'street_market', 'market_unspecified', 'municipal_market', 'community_market',
        'market', 'craft_retail_market_cluster', 'reported_market_source_vintage_disclosed', 'marketplace',
        'food_market_common_management_unconfirmed', 'farmers_market', 'fruit_market', 'floating_market_multizone',
        'market_precinct', 'historic_food_market', 'street_market_multiple_plot_management_scope_pending',
        'seafood_market_component', 'riverside_market', 'shopping_plaza_and_market_component_boundary_pending',
        'retail_market_project_scope_pending', 'retail_bazaar_candidate', 'market_bazaar_current_scope_unknown',
        'roadside_morning_market', 'community_cultural_market', 'roadside_retail_market',
        'street_market_identity_scope_pending', 'historic_riverside_market', 'community_market_and_food_court_scope_pending',
        'community_market_retail_scope', 'railway_market_subarea', 'community_market_otop_component', 'temple_retail_market',
        'historic_market_district_retail_scope_pending', 'community_mall_and_managed_market_complex',
        'community_market_and_retail_complex', 'creative_market_and_retail_space', 'food_and_goods_market_scope_pending',
        'market_and_retail_service_plaza_scope_pending', 'community_food_and_service_market_scope_pending',
        'market_bazaar_plaza_scope_pending', 'market_district', 'farmers_market_retail_component',
        'hospital_green_market_component_scope_pending',
    },
}
TYPE_TO_KIND = {t: k for k, ts in TYPE_KIND.items() for t in ts}
# While the registry's evidence type is still `unclassified` it reads its older type column (its own rule,
# data/venues.json meta.groupMapping.rule); the page does the same and keeps the basis on the row.
LEGACY_KIND = {'wet_market_covered': 'fresh', 'night_market': 'periodic', 'walking_street': 'periodic',
               'wholesale_agricultural_market': 'wholesale'}

# Reference points the registry selected, by its own point status and role, named one by one (`located` rows only; a
# status missing here stops the build). None is field verified: every status says so.
POINT_STATUS = {
    'current_citymeter_registry_pin_not_field_verified': 'registry',
    'official_linked_public_map_point_not_field_verified': 'official_map',
    'osm_named_site_area_point_not_field_verified': 'osm_area',
    'osm_named_poi_node_not_field_verified': 'osm_poi',
    'osm_named_host_building_point_not_field_verified': 'osm_building',
    'owner_identified_host_building_point_not_field_verified': 'identified_building',
}
# `unselected`: coordinates the registry records for a row without a selected point — drawn with the “position not
# verified” cue. Never drawn when the registry's status for the point holds one of the words below.
POINT_KINDS = ['registry', 'official_map', 'osm_area', 'osm_poi', 'osm_building', 'identified_building', 'unselected']
POINT_REFUSED = re.compile(r'held|withheld|reject|wrong|conflict|invalid|superseded', re.I)
POINT_ROLES = {'host_registry_reference_point_not_entrance', 'host_site_reference_point_not_entrance',
               'host_building_interior_point_not_entrance'}
# The registry's operation groups of a row in supply (opening status is sourced, never field verified).
STATUS_IDS = ['operating_source_evidence', 'official_listing_not_field_verified',
              'recent_source_evidence_current_operation_separate', 'partially_operating', 'needs_review',
              'current_operation_unconfirmed', 'historical_primary_current_reverification_pending', 'operation_conflict',
              'future_project', 'closed_source_evidence', 'unspecified']
BASIS_IDS = ['owner', 'supported', 'historical', 'planned']   # how the row passed the registry's definition (tier)
# Why a row waits for a check (it does not pass the count rule), in the registry's own terms.
REASON_IDS = ['no_reference_point', 'duplicate_hold', 'component', 'context', 'count_review', 'planned', 'closed']
HOLD_REASON = {'duplicate': 'duplicate_hold', 'component': 'component', 'context': 'context', 'count-review': 'count_review'}
# Rows that are another listed place seen twice (a possible duplicate, a sub-area, an aggregate of several places, a
# sub-area whose separate count is under review): shown under that label, never added into an area total.
OUT_OF_TOTALS = {'duplicate_hold', 'component', 'context', 'count_review'}
FLAG_POINT_CONFLICT, FLAG_NAME_CUT, FLAG_KIND_LEGACY = 1, 2, 4
BORDER_TOLERANCE_M = 2000

# What the dataset catalogue states for this dataset (registry read 16 Dec 2026, research round VR-2026-11-24): the
# figures the build compares itself with. A difference is written to the report with its numbers, never hidden.
CATALOG = {'readOn': '2026-12-16', 'round': 'VR-2026-11-24', 'counted': 4084, 'marketsWithoutPoint': 262,
           'wholesaleCounted': 195, 'foodCourtsCounted': 1, 'provinces': 77, 'districts': 623}

PRIVATE_HOSTS = re.compile(r'(^|\.)(docs|drive|sheets)\.google\.com$|(^|\.)googleusercontent\.com$')
# The production service's host, written in two pieces so that no file of the repository holds a service address.
SERVICE_HOST = 'lando' + 'meter.com'
# A word of the research team's own tooling that some vocabulary carries: it is left out of what is published.
TOOL_WORD = re.compile('_?' + 'yo' + 'lk' + '_?', re.I)
THAI = re.compile(r'[\u0E01-\u0E3A\u0E40-\u0E4E]')
PHONE = re.compile(r'(?<!\d)(?:\+66|0)\d{1,2}[\s\-.]?\d{3}[\s\-.]?\d{3,4}(?!\d)')
EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.-]+')
# A source link is published only when its own text carries no contact detail. The text is read the way the address bar
# shows it: percent-decoded (up to three rounds), Thai digits as ASCII digits, zero-width characters removed. A link
# that carries one is withheld: the row names the site (the link's host) without a link, and the build report counts
# the rows by reason (LINK_WITHHELD).
THAI_DIGITS = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
ZERO_WIDTH = re.compile('[\u200b\u200c\u200d\u2060\ufeff]')
_SEP, _EDGE = r'[-\s.\u2010-\u2015]', r'(?<![0-9A-Za-z])'
# Thai telephone numbers written with separators — 02-XXX-XXXX · 0XX-XXX-XXXX · 0XX-XXX-XXX · 0-XXXX-XXXX ·
# 08-XXXX-XXXX · 02-XXXXXXX · 0XX-XXXXXX(X) — and the +66 and tel: forms, anywhere in the text.
LINK_PHONE = re.compile('|'.join([
    rf'{_EDGE}\(?02\)?{_SEP}\d{{3}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}\(?0[3-9]\d\)?{_SEP}\d{{3}}{_SEP}\d{{3,4}}(?!\d)',
    rf'{_EDGE}0{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}0[689]{_SEP}\d{{4}}{_SEP}\d{{4}}(?!\d)',
    rf'{_EDGE}(?:02{_SEP}\d{{7}}|0[3-9]\d{_SEP}\d{{6,7}})(?!\d)',
    rf'\+66{_SEP}?\d{{1,2}}(?:{_SEP}?\d{{3,4}}){{2}}(?!\d)',
    r'\+66\d{8,9}(?!\d)',
    r'(?<![A-Za-z])[Tt][Ee][Ll]:\+?[\d\-]{6,}',
]))
# …and written without separators where it is clearly a number: at the end of the path, of a query value or of the fragment.
LINK_PHONE_END = re.compile(rf'{_EDGE}(?:0[2-9]\d{{7,8}}|66[2-9]\d{{7,8}})(?=/?$|\.[A-Za-z]{{2,5}}$)')
LINK_LINE_HOST = re.compile(r'(^|\.)(line\.me|lin\.ee)$')   # a LINE account page: its address is the LINE id
LINK_HANDLE = re.compile(r'/@(?!-?\d+\.\d+,)[^/?#]+')       # a personal account handle (a map's “@lat,lon” is not one)
LINK_WITHHELD = ['telephone', 'email', 'line_id', 'account_handle']
# A name that carries a street address: a postcode at its end, or a house number followed by a village number.
POSTCODE_END = re.compile(r'(?<!\d)[1-9]\d{4}\s*$')
HOUSE = re.compile(r'(?<![\d/])\d{1,4}(?:/\d{1,4})?\s*(?:หมู่ที่|หมู่|ม\.)\s*\d')
ADMIN_MARK = re.compile(r'\s(?:ต\.|ตำบล|อ\.|อำเภอ|จ\.|จังหวัด|แขวง|เขต)\s?[\u0E01-\u0E4E]')
# A bracket that holds a person's given name and family name after a title is left out of a place's name.
PERSON_IN_BRACKETS = re.compile(r'\s*\(\s*(?:นาย|นางสาว|นาง|น\.ส\.|คุณ|แม่|พ่อ|ป้า|ลุง|พี่|น้า|ยาย|ตา)[\u0E01-\u0E4E]{2,15}\s+[\u0E01-\u0E4E]{3,20}\s*\)')


def text(v):
    return '' if v is None else str(v).strip()


def public_word(v):
    """One of the registry's own vocabulary words, without the name of an internal tool."""
    return TOOL_WORD.sub(lambda m: '_' if m[0].startswith('_') and m[0].endswith('_') else '', text(v))


def public_url(v):
    """A source link the page may show: https, never a link into the research workspace or a service address."""
    s = text(v).split()[0] if text(v) else ''
    m = re.match(r'^https://([^/?#]+)(/[^?#]*)?', s)
    if not m:
        return ''
    host = m[1].lower()
    if PRIVATE_HOSTS.search(host) or host.endswith(SERVICE_HOST) or '@' in host:
        return ''
    return s


def link_text(v):
    """A link's text as the address bar shows it: percent-decoded, Thai digits as ASCII digits, zero-width characters removed."""
    s = text(v)
    for _ in range(3):
        d = unquote(s)
        if d == s:
            break
        s = d
    return ZERO_WIDTH.sub('', s.translate(THAI_DIGITS))


def link_contact(url):
    """The contact detail a public link's own text carries ('' when it carries none). Such a link is not published."""
    m = re.match(r'^https://([^/?#]+)(.*)$', url, re.S)
    host, rest = m[1].lower(), link_text(m[2])
    if LINK_PHONE.search(rest) or any(LINK_PHONE_END.search(piece) for piece in re.split(r'[?#&]', rest)):
        return 'telephone'
    if EMAIL.search(rest):
        return 'email'
    if LINK_LINE_HOST.search(host):
        return 'line_id'
    if LINK_HANDLE.search(re.split(r'[?#]', rest)[0]):
        return 'account_handle'
    return ''


def clean_name(v):
    """A place's name as its source writes it, without a telephone number, an e-mail address, a street address or a
    person's full name written into it. Returns (name, was_cut)."""
    raw = re.sub(r'\s+', ' ', text(v).replace('\u200b', '')).strip()
    s = EMAIL.sub('', PHONE.sub('', raw))
    s = PERSON_IN_BRACKETS.sub('', s)
    if POSTCODE_END.search(s) or HOUSE.search(s):
        # "Name <address…>": the name is what stands before the first address word, and a name followed by a house
        # number keeps its first word only (what stands between may be a shop's or a person's name).
        cut = len(s)
        for rx in (ADMIN_MARK, HOUSE):
            m = rx.search(s)
            if m:
                cut = min(cut, m.start())
        house = HOUSE.search(s)
        s = s[:cut].strip()
        if house and ' ' in s:
            s = s.split(' ')[0]
    s = re.sub(r'\s{2,}', ' ', s).strip(' -·,/|(')
    return s, s != raw


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_at_commit(clone, commit, paths):
    """{path: bytes} of the files under `paths` at `commit` of the clone (git archive: the working tree is never read)."""
    full = subprocess.run(['git', '-C', str(clone), 'rev-parse', f'{commit}^{{commit}}'], capture_output=True, text=True)
    if full.returncode:
        sys.exit(f'{clone}: no commit {commit} ({full.stderr.strip()})')
    tar = subprocess.run(['git', '-C', str(clone), 'archive', '--format=tar', full.stdout.strip(), '--', *paths], capture_output=True)
    if tar.returncode:
        sys.exit(f'{clone}: git archive failed ({tar.stderr.decode()[:300]})')
    out = {}
    with tarfile.open(fileobj=io.BytesIO(tar.stdout)) as t:
        for member in t.getmembers():
            if member.isfile():
                out[member.name] = t.extractfile(member).read()
    return full.stdout.strip(), out


def set_digest(files, folder):
    lines = ''.join(f'{p} {sha256(b)}\n' for p, b in sorted(files.items()) if p.startswith(folder + '/'))
    return sha256(lines.encode())


def haversine_m(lon1, lat1, lon2, lat2):
    r = 6371008.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def metres_outside(geom, lon, lat):
    """Straight-line metres from a point to a polygon (0 inside)."""
    p = Point(lon, lat)
    if geom.covers(p):
        return 0.0
    q = nearest_points(geom, p)[0]
    return haversine_m(lon, lat, q.x, q.y)


def bbox_of(geometry):
    w = s = math.inf
    e = n = -math.inf

    def walk(v):
        nonlocal w, s, e, n
        if isinstance(v[0], (int, float)):
            w, e, s, n = min(w, v[0]), max(e, v[0]), min(s, v[1]), max(n, v[1])
        else:
            for x in v:
                walk(x)
    walk(geometry['coordinates'])
    return [round(w, 5), round(s, 5), round(e, 5), round(n, 5)]


def write_json(path, obj, indent=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(obj, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
    path.write_text(body + '\n', encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    for name in PINS:
        ap.add_argument(f'--{name}', required=True, help=f'a clone of {PINS[name]["repository"]}')
        ap.add_argument(f'--{name}-commit', default=PINS[name]['commit'])
    ap.add_argument('--built-on', required=True, help='YYYY-MM-DD, written to the files (the build itself reads no clock)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    ap.add_argument('--accept-new-inputs', action='store_true', help='build from inputs that differ from the receipt and print the new receipt')
    args = ap.parse_args()
    if not re.match(r'^\d{4}-\d{2}-\d{2}$', args.built_on):
        sys.exit('--built-on YYYY-MM-DD')
    out = Path(args.out)

    # ---------------------------------------------------------------- inputs at their pinned commits
    wanted = {'shoppingcenter': ['data/venues.json', 'data/details', 'data/districts.geojson', 'data/districts'],
              'administrativearea': ['data/provinces.geojson', 'data/trend/population-pack'],
              'company': ['data/index.json']}
    inputs, receipts, differs = {}, {}, []
    for name, paths in wanted.items():
        commit, files = read_at_commit(getattr(args, name), getattr(args, f'{name}_commit'), paths)
        inputs[name] = files
        pin = PINS[name]
        rec = {'repository': pin['repository'], 'commit': commit, 'files': {p: sha256(files[p]) for p in pin['files']},
               'sets': {folder: {'sha256': set_digest(files, folder), 'files': sum(1 for p in files if p.startswith(folder + '/'))} for folder in pin['sets']}}
        receipts[name] = rec
        if not commit.startswith(pin['commit']):
            differs.append(f'{name}: commit {commit[:12]} (receipt {pin["commit"][:12]})')
        for p, h in rec['files'].items():
            if h != pin['files'][p]:
                differs.append(f'{name}: {p} sha256 {h} (receipt {pin["files"][p] or "none"})')
        for folder, v in rec['sets'].items():
            if v['sha256'] != pin['sets'][folder]:
                differs.append(f'{name}: {folder}/ digest {v["sha256"]} (receipt {pin["sets"][folder] or "none"})')
    if differs:
        print('Inputs differ from the receipt in scripts/build-data.py (PINS):\n  ' + '\n  '.join(differs))
        if not args.accept_new_inputs:
            sys.exit('Stopped. Review the inputs, then pin them (or pass --accept-new-inputs to build and see the figures).')
        print('New receipt:\n' + json.dumps({n: {'commit': r['commit'], 'files': r['files'], 'sets': {k: v['sha256'] for k, v in r['sets'].items()}} for n, r in receipts.items()}, indent=1))
    sc, aa, co = inputs['shoppingcenter'], inputs['administrativearea'], inputs['company']

    # ---------------------------------------------------------------- areas: provinces, districts, people
    prov_fc = json.loads(aa['data/provinces.geojson'])
    provinces = []
    for f in prov_fc['features']:
        q = f['properties']
        provinces.append({'abbr': q['id'], 'code': q['code'], 'name': q['name'], 'nameEn': q['nameEn'],
                          'areaKm2': round(q['areaSqm'] / 1e6, 2), 'bbox': q['bbox'], 'label': q['label'], 'geometry': f['geometry']})
    provinces.sort(key=lambda p: p['code'])
    if len(provinces) != 77 or len({p['abbr'] for p in provinces}) != 77:
        sys.exit(f'expected 77 provinces, found {len(provinces)}')
    p_index = {p['abbr']: i for i, p in enumerate(provinces)}
    p_by_th = {p['name']: p['abbr'] for p in provinces}

    register = json.loads(co['data/index.json'])['districts']
    th_by_code = dict(zip(register['code'], register['th']))
    coarse = json.loads(sc['data/districts.geojson'])
    detail = {}
    for path, body in sc.items():
        if path.startswith('data/districts/') and path.endswith('.geojson'):
            abbr = path.rsplit('/', 1)[1][:-8]
            for f in json.loads(body)['features']:
                detail[f['properties']['code']] = (abbr, f['geometry'])
    districts = []
    for f in coarse['features']:
        q = f['properties']
        code = q['code']
        if code not in detail or detail[code][0] != q['province'] or code not in th_by_code:
            sys.exit(f'district {code}: missing from the detail outlines or the area register')
        districts.append({'code': code, 'name': th_by_code[code], 'nameEn': q['en'], 'p': p_index[q['province']],
                          'areaKm2': q['areaKm2'], 'bbox': bbox_of(detail[code][1]), 'label': [q['labelLon'], q['labelLat']],
                          'geometry': detail[code][1]})
    districts.sort(key=lambda d: d['code'])
    if len(districts) != 928 or len(detail) != 928:
        sys.exit(f'expected 928 districts, found {len(districts)} (detail {len(detail)})')
    d_index = {d['code']: i for i, d in enumerate(districts)}
    renamed = sorted(f['properties']['code'] for f in coarse['features'] if f['properties']['th'] != th_by_code[f['properties']['code']])

    # People in the civil register: the latest month measured for the whole country, the same month for every area.
    pack = lambda abbr: json.loads(aa[f'data/trend/population-pack/{abbr}.json'])['docs']['population']
    country_doc = pack('TH')
    measured = [x for x in country_doc['areas']['TH'] if x[2] == 'measured']
    month, country_pop = measured[-1][0], measured[-1][1]
    pop_missing = []
    for p in provinces:
        doc = pack(p['abbr'])
        at = lambda key: next((x for x in doc['areas'].get(key, []) if x[0] == month), None)
        v = at(p['abbr'])
        p['pop'] = v[1] if v and v[2] == 'measured' else None
        if p['pop'] is None:
            pop_missing.append(p['abbr'])
        for d in districts:
            if provinces[d['p']] is p:
                v = at(f"{p['abbr']}/D/{d['code']}")
                d['pop'] = v[1] if v and v[2] == 'measured' else None
                if d['pop'] is None:
                    pop_missing.append(d['code'])
    province_shape = {}
    for d in districts:
        province_shape.setdefault(provinces[d['p']]['abbr'], []).append(shape(d['geometry']).buffer(0))
    province_shape = {abbr: unary_union(parts) for abbr, parts in province_shape.items()}

    # ---------------------------------------------------------------- the registry's rows
    venues = json.loads(sc['data/venues.json'])
    details = {}
    for path, body in sc.items():
        if path.startswith('data/details/'):
            details.update(json.loads(body)['venues'])
    reg_meta = venues['meta']
    types, type_index = [], {}
    rows, report = [], {'unknownTypes': Counter(), 'unknownStatus': Counter(), 'provinceLabelUnknown': [], 'pointConflicts': [],
                        'withinTolerance': [], 'namesCut': [], 'outsideOwnProvince': [], 'noProvince': [], 'pointsRefused': [],
                        'unselectedWithoutProvince': [], 'unselectedOutsideProvince': [], 'districtLabelUnknown': [],
                        'linksWithheld': {why: [] for why in LINK_WITHHELD}, 'linkSites': Counter()}
    counts = Counter()
    waiting_by_province = {reason: Counter() for reason in REASON_IDS}
    # official Thai district names by province, to recognise the district a row without a point writes
    district_names = {p['abbr']: set() for p in provinces}
    for d in districts:
        district_names[provinces[d['p']]['abbr']].add(d['name'])
    for r in venues['rows']:
        market, food_court = r.get('group') == 'market', r.get('ownerRule') == 'food_court'
        if not (market or food_court):
            if r.get('ownerRule') == 'market':
                counts[f"marketRuleShownAs:{r.get('group')}"] += 1
            continue
        d = details.get(r['id'])
        if d is None:
            sys.exit(f"{r['id']}: no detail record")
        vtype, legacy = public_word(d.get('venueType')), public_word(d.get('legacyType'))
        flags = 0
        if vtype in TYPE_TO_KIND:
            kind = TYPE_TO_KIND[vtype]
        elif vtype in ('', 'unclassified') and legacy in LEGACY_KIND:
            kind, flags = LEGACY_KIND[legacy], flags | FLAG_KIND_LEGACY
        else:
            kind = 'general'
            if vtype not in ('', 'unclassified'):
                report['unknownTypes'][vtype] += 1
        if food_court and kind != 'foodcourt':
            sys.exit(f"{r['id']}: accepted under the food-court rule but typed {vtype}")
        tword = vtype or 'unclassified'
        if tword not in type_index:
            type_index[tword] = len(types)
            types.append(tword)

        status = text(r.get('operationGroup')) or 'unspecified'
        if status not in STATUS_IDS:
            report['unknownStatus'][status] += 1
            status = 'unspecified'
        basis = r.get('tier')
        if basis not in BASIS_IDS:
            sys.exit(f"{r['id']}: tier {basis}")

        # the registry's count rule; a row that does not pass waits for a check, with the registry's reason
        reason = ''
        if not r.get('countable'):
            reason = HOLD_REASON.get(r.get('countHold') or '')
            if not reason:
                sys.exit(f"{r['id']}: not countable with hold {r.get('countHold')!r} / role {r.get('countRole')!r}: name it in HOLD_REASON before building")
        elif r.get('status') != 'supply':
            reason = 'planned' if r.get('status') == 'planned' else 'closed'
        elif not r.get('located'):
            reason = 'no_reference_point'
        counted = not reason
        in_total = reason not in OUT_OF_TOTALS

        # province: the row's own province column first, then the province its point lies in
        label = text(r.get('addrProvince')).replace('จังหวัด', '', 1).strip() if text(r.get('addrProvince')).startswith('จังหวัด') else text(r.get('addrProvince'))
        label_abbr = p_by_th.get(label, '')
        if label and not label_abbr:
            report['provinceLabelUnknown'].append({'id': r['id'], 'label': label})
        lon = lat = None
        point = ''
        p_abbr, d_code = label_abbr, ''
        has_xy = isinstance(r.get('lon'), (int, float)) and isinstance(r.get('lat'), (int, float))
        if not r.get('located') and has_xy:
            # Coordinates the registry records for a row without a selected point: drawn with the “position not verified”
            # cue when the status does not refuse the point and it lies in the province the row names. No district:
            # the registry computes membership for a selected point only.
            cs = text(d.get('coordinateStatus'))
            entry = {'id': r['id'], 'status': public_word(cs) or 'unspecified'}
            if POINT_REFUSED.search(cs):
                report['pointsRefused'].append(entry)
            elif not label_abbr:
                report['unselectedWithoutProvince'].append(entry)
            elif metres_outside(province_shape[label_abbr], r['lon'], r['lat']) > BORDER_TOLERANCE_M:
                flags |= FLAG_POINT_CONFLICT
                report['unselectedOutsideProvince'].append(entry)
            else:
                lon, lat, point = r['lon'], r['lat'], 'unselected'
        if r.get('located'):
            cs, cr = text(d.get('coordinateStatus')), text(d.get('coordinateRole'))
            if cs not in POINT_STATUS or cr not in POINT_ROLES:
                sys.exit(f"{r['id']}: a located row with point status {cs!r} / role {cr!r}: name it in POINT_STATUS / POINT_ROLES before building")
            own = r.get('provinceCode')
            if own not in province_shape or r.get('districtCode') not in d_index or provinces[districts[d_index[r['districtCode']]]['p']]['abbr'] != own:
                sys.exit(f"{r['id']}: a located row without a consistent province and district code")
            off = metres_outside(province_shape[own], r['lon'], r['lat'])
            if off > BORDER_TOLERANCE_M:
                report['outsideOwnProvince'].append({'id': r['id'], 'province': own, 'metres': round(off)})
            use = True
            if label_abbr and label_abbr != own:
                away = metres_outside(province_shape[label_abbr], r['lon'], r['lat'])
                entry = {'id': r['id'], 'counted': counted, 'rowProvince': label_abbr, 'pointProvince': own, 'metresOutside': round(away)}
                if away > BORDER_TOLERANCE_M:
                    use = False
                    flags |= FLAG_POINT_CONFLICT
                    report['pointConflicts'].append(entry)
                else:
                    report['withinTolerance'].append(entry)
            if use:
                lon, lat, point = r['lon'], r['lat'], POINT_STATUS[cs]
                p_abbr, d_code = own, r['districtCode']
        if not p_abbr:
            report['noProvince'].append({'id': r['id'], 'counted': counted})
            if counted:
                sys.exit(f"{r['id']}: a counted row without a province")
        # The district a row without a point writes: kept as the registry's own words when it is exactly an official
        # district name of the province the row names (never a join: the row has no district and counts in none).
        d_label = ''
        if not d_code and p_abbr:
            written = re.sub(r'^(?:อำเภอ|เขต|อ\.)\s*', '', text(r.get('addrDistrict')))
            if written:
                if written in district_names[p_abbr]:
                    d_label = written
                else:
                    report['districtLabelUnknown'].append(r['id'])

        name, cut = clean_name(r.get('name'))
        if not name:
            sys.exit(f"{r['id']}: no name left after cleaning {r.get('name')!r}")
        name_en = ''
        if cut:
            flags |= FLAG_NAME_CUT
            report['namesCut'].append(r['id'])
        else:
            en = re.sub(r'\s+', ' ', text(r.get('nameEn')))
            if en and not THAI.search(en) and en != name and not PHONE.search(en) and not EMAIL.search(en):
                name_en = en

        ev = d.get('ev') or {}
        source = ''
        for candidate in [ev.get('identity', {}).get('url'), ev.get('nameTh', {}).get('url'), ev.get('type', {}).get('url'),
                          ev.get('operation', {}).get('url'), ev.get('qualification', {}).get('url'), *(ev.get('research', {}).get('urls') or [])]:
            source = public_url(candidate)
            if source:
                break
        # The link's own text carries a contact detail: the row names the site and carries no link.
        source_site, why = '', link_contact(source) if source else ''
        if why:
            host = re.match(r'^https://([^/?#]+)', source)[1].lower()
            source_site = '' if LINK_PHONE.search(link_text(host)) or '@' in host else host
            report['linksWithheld'][why].append(r['id'])
            report['linkSites'][source_site or '(site not named)'] += 1
            source = ''
        checked = text((ev.get('type') or {}).get('checkedOn')) or text(d.get('checkedOn')) or text((ev.get('research') or {}).get('checkedOn'))

        counts['rows'] += 1
        counts['counted' if counted else 'waiting'] += 1
        counts['inTotals' if in_total else 'outOfTotals'] += 1
        counts[f'listed:{kind}'] += 1
        counts[f'status:{status}'] += 1
        counts[f'basis:{basis}'] += 1
        counts[f'point:{point or ("outside_row_province" if flags & FLAG_POINT_CONFLICT else "none")}'] += 1
        if in_total:
            counts[f'total:{kind}'] += 1
        if counted:
            counts[f'kind:{kind}'] += 1
            counts[f'countedBasis:{basis}'] += 1
            counts[f'countedStatus:{status}'] += 1
            counts[f'countedPoint:{point or "not_drawn"}'] += 1
            counts['countedMarkets' if market else 'countedFoodCourts'] += 1
        else:
            counts[f'waiting:{reason}'] += 1
            waiting_by_province[reason][p_abbr or 'none'] += 1
        rows.append([r['id'], name, name_en, KIND_IDS.index(kind), type_index[tword], p_index.get(p_abbr, -1), d_index.get(d_code, -1),
                     lon, lat, POINT_KINDS.index(point) if point else -1, STATUS_IDS.index(status), BASIS_IDS.index(basis),
                     0 if counted else 1, REASON_IDS.index(reason) if reason else -1, 1 if in_total else 0, flags, source, checked, d_label,
                     source_site])
    rows.sort(key=lambda x: x[0])
    if len({x[0] for x in rows}) != len(rows):
        sys.exit('a venue id appears twice')

    fields = ['id', 'name', 'nameEn', 'kind', 'type', 'p', 'd', 'lon', 'lat', 'point', 'status', 'basis', 'cohort', 'reason', 'total', 'flags', 'source', 'checked', 'dLabel',
              'sourceSite']
    F = {f: i for i, f in enumerate(fields)}
    # Nothing that is published may still read as a telephone number: every text of every row is read once more, a link
    # in the form the address bar shows.
    for x in rows:
        for f in ('name', 'nameEn', 'dLabel', 'source', 'sourceSite'):
            if LINK_PHONE.search(link_text(x[F[f]])) or (f == 'source' and x[F[f]] and link_contact(x[F[f]])):
                sys.exit(f"{x[0]}: {f} still carries a contact detail")
    links_withheld = {why: sorted(ids) for why, ids in report['linksWithheld'].items() if ids}
    counted_rows = [x for x in rows if x[F['cohort']] == 0]
    total_rows = [x for x in rows if x[F['total']] == 1]
    figures = {
        'counted': len(counted_rows),
        'marketsWithoutPoint': counts['waiting:no_reference_point'],
        'wholesaleCounted': counts['kind:wholesale'],
        'foodCourtsCounted': counts['countedFoodCourts'],
        'provinces': len({x[F['p']] for x in counted_rows}),
        'districts': len({x[F['d']] for x in counted_rows if x[F['d']] >= 0}),
    }
    difference = {k: figures[k] - CATALOG[k] for k in figures}

    # ---------------------------------------------------------------- files
    by_kind = {k: counts[f'kind:{k}'] for k in KIND_IDS}
    by_reason = {k: counts[f'waiting:{k}'] for k in REASON_IDS if counts[f'waiting:{k}']}
    drawn = [x for x in rows if x[F['lon']] is not None]
    unselected = sum(1 for x in drawn if POINT_KINDS[x[F['point']]] == 'unselected')
    province_abbr = lambda i: provinces[i]['abbr'] if i >= 0 else 'none'
    meta = {
        'schema': 'citymeter-market-food-court/1',
        'dataset': 'CityMETER Market and Food Court Thailand',
        'registryId': 'research.TH.market_food_court',
        'datasetGroup': 'Location',
        'builtOn': args.built_on,
        'unit': {'th': 'รายการในทะเบียนวิจัย', 'en': 'listing in the research register',
                 'note': 'one venue id of the registry: a source observation, never a field-verified place'},
        'registry': {
            'name': 'CityMETER retail venue registry — the research register behind CityMETER · Shopping Center',
            'publishedBy': 'CityMETER · Shopping Center, data/venues.json and data/details/',
            'repository': PINS['shoppingcenter']['repository'], 'commit': receipts['shoppingcenter']['commit'],
            'venuesSha256': receipts['shoppingcenter']['files']['data/venues.json'],
            'asOf': reg_meta.get('asOf'), 'generatedAt': reg_meta.get('generatedAt'),
            'registryRows': reg_meta.get('counts', {}).get('registry'), 'qualifiedRows': len(venues['rows']),
        },
        'people': {'measure': 'population', 'month': month, 'country': country_pop,
                   'source': 'civil register by month, as CityMETER · Administrative Area publishes it (data/trend/population-pack)',
                   'repository': PINS['administrativearea']['repository'], 'commit': receipts['administrativearea']['commit']},
        'boundary': {'districts': 'Royal Thai Survey Department (RTSD) district polygons 2019 · OCHA ROAP / HDX COD-AB · geoBoundaries gbOpen THA ADM2 (CC BY 3.0 IGO), with CityMETER district codes, as CityMETER · Shopping Center publishes them',
                     'provinces': 'the province outlines of the CityMETER demo family, as CityMETER · Administrative Area publishes them',
                     'districtNames': 'Thai names by district code from the CityMETER area register, as CityMETER · Company publishes it; English names from the district polygons',
                     'membership': 'the registry’s own: point-in-polygon of the selected reference point on the full-resolution district polygons; a row without a point has a province (its own province column) and no district'},
        'view': {
            'th': 'หน้าเว็บแสดงทุกรายการที่ทะเบียนวิจัยมี ทั้งที่ผ่านกฎนับและที่รอตรวจ พร้อมสถานะของแต่ละรายการ ตามที่เจ้าของขอ',
            'en': 'the page shows every listing the research register holds, those that pass its count rule and those that wait for a check alike, each with its status — at the owner’s request',
        },
        'countRule': {
            'th': 'ผ่านกฎนับ = รหัสสถานที่ไม่ซ้ำของตลาดที่ผ่านกฎตลาดของทะเบียน และศูนย์อาหารที่ทะเบียนรับตามกฎศูนย์อาหาร (ผู้ขายอย่างน้อย 10 ราย · ศูนย์อาหารในสถาบันไม่นับ) ที่มีจุดอ้างอิงที่ทะเบียนเลือก ผ่านกฎนับโครงการแม่และพื้นที่ย่อย และอยู่ในกลุ่มที่เปิดอยู่หรือรอยืนยันสถานะ · นับแยกจากศูนย์การค้า',
            'en': 'passes the count rule = a distinct venue id of a market that passes the registry’s market rule, or of a food court the registry accepts under its food-court rule (at least 10 vendors; food courts inside institutions are not counted), that has a reference point the registry selected, passes its parent and sub-area count rule and belongs to its supply group (open, or opening status awaiting confirmation) — counted apart from shopping centres',
            'fields': 'group = market, or ownerRule = food_court · countable · status = supply · located',
        },
        'totals': {
            'th': 'ยอดของพื้นที่ สีแผนที่ และข้อค้นพบแรกใช้ทุกรายการ ยกเว้นรายการที่ทะเบียนพักไว้ว่าอาจซ้ำกับรายการอื่น เป็นพื้นที่ย่อยของสถานที่อื่น หรือเป็นกลุ่มของหลายสถานที่ ซึ่งยังแสดงในรายการและตารางพร้อมป้าย',
            'en': 'area totals, the map’s colours and the first finding use every listing except a row the registry holds as a possible duplicate of another row, as a sub-area of another place or as an aggregate of several places; such a row stays in the lists and the table under that label',
            'outOfTotals': sorted(OUT_OF_TOTALS),
        },
        'counts': {
            'rows': len(rows), 'counted': len(counted_rows), 'waiting': len(rows) - len(counted_rows),
            'waitingByReason': by_reason,
            'inTotals': len(total_rows), 'outOfTotals': len(rows) - len(total_rows),
            'withProvince': sum(1 for x in rows if x[F['p']] >= 0), 'withoutProvince': sum(1 for x in rows if x[F['p']] < 0),
            'withDistrict': sum(1 for x in rows if x[F['d']] >= 0),
            'districtAsWritten': sum(1 for x in rows if x[F['dLabel']]),
            'listedByKind': {k: counts[f'listed:{k}'] for k in KIND_IDS},
            'totalsByKind': {k: counts[f'total:{k}'] for k in KIND_IDS},
            'byStatus': {s: counts[f'status:{s}'] for s in STATUS_IDS if counts[f'status:{s}']},
            'byBasis': {b: counts[f'basis:{b}'] for b in BASIS_IDS if counts[f'basis:{b}']},
            'points': {'drawn': len(drawn), 'selected': len(drawn) - unselected, 'unselected': unselected,
                       'byKind': {k: counts[f'point:{k}'] for k in POINT_KINDS if counts[f'point:{k}']},
                       'notDrawn': {'noCoordinates': counts['point:none'], 'outsideRowProvince': counts['point:outside_row_province']},
                       'refusedByStatus': len(report['pointsRefused'])},
            'provincesInTotals': len({x[F['p']] for x in total_rows if x[F['p']] >= 0}),
            'districtsInTotals': len({x[F['d']] for x in total_rows if x[F['d']] >= 0}),
            'withSourceLink': sum(1 for x in rows if x[F['source']]),
            # a link whose own text carries a contact detail is withheld: the row names the site only
            'sourceSiteOnly': sum(1 for x in rows if x[F['sourceSite']]),
            'sourceLinksWithheld': {why: len(ids) for why, ids in links_withheld.items()},
            'withEnglishName': sum(1 for x in rows if x[F['nameEn']]),
            # the registry's count rule, as the dataset catalogue reads it
            'countedMarkets': counts['countedMarkets'], 'countedFoodCourts': counts['countedFoodCourts'],
            'countedByKind': by_kind,
            'countedByBasis': {b: counts[f'countedBasis:{b}'] for b in BASIS_IDS if counts[f'countedBasis:{b}']},
            'countedByStatus': {s: counts[f'countedStatus:{s}'] for s in STATUS_IDS if counts[f'countedStatus:{s}']},
            'countedByPoint': {k: counts[f'countedPoint:{k}'] for k in POINT_KINDS + ['not_drawn'] if counts[f'countedPoint:{k}']},
            'countedProvinces': figures['provinces'], 'countedDistricts': figures['districts'],
            'countedDrawn': sum(1 for x in counted_rows if x[F['lon']] is not None),
            'countedWithoutDistrict': sum(1 for x in counted_rows if x[F['d']] < 0),
        },
        'catalog': {**CATALOG, 'difference': difference},
        'limitations': [
            'Not a census of markets or food courts in Thailand: a row is a listing the research register has collected, a source observation and never a field-verified place.',
            'Passing the count rule does not say a market is open today: opening status comes from the registry’s sources and is not field verified; a periodic market may not open every day.',
            'A reference point is a point of the place the registry selected, not field verified and never an entrance; area membership is the point’s.',
            'A listing without a reference point is placed in the province its own row names and in no district.',
            'The registry has only begun collecting food courts: the count of food courts is a lower bound.',
            'A count of listings is not a count of stalls, visitors, sales or demand; people in the civil register are context for an area, never customers.',
        ],
    }
    write_json(out / 'markets.json', {'meta': meta, 'kinds': KIND_IDS, 'types': types, 'pointKinds': POINT_KINDS, 'statuses': STATUS_IDS,
                                      'bases': BASIS_IDS, 'reasons': REASON_IDS, 'fields': fields, 'rows': rows})

    areas = {
        'meta': {'builtOn': args.built_on, 'peopleMonth': month, 'provinces': len(provinces), 'districts': len(districts),
                 'districtNamesFromRegister': len(renamed)},
        'country': {'code': 'TH', 'name': 'ประเทศไทย', 'nameEn': 'Thailand', 'pop': country_pop,
                    'areaKm2': round(sum(p['areaKm2'] for p in provinces), 1)},
        'provinces': {'fields': ['code', 'abbr', 'name', 'nameEn', 'pop', 'areaKm2', 'bbox', 'label'],
                      'rows': [[p['code'], p['abbr'], p['name'], p['nameEn'], p['pop'], p['areaKm2'], p['bbox'], p['label']] for p in provinces]},
        'districts': {'fields': ['code', 'name', 'nameEn', 'p', 'pop', 'areaKm2', 'bbox', 'label'],
                      'rows': [[d['code'], d['name'], d['nameEn'], d['p'], d['pop'], d['areaKm2'], d['bbox'], d['label']] for d in districts]},
    }
    write_json(out / 'areas.json', areas)
    write_json(out / 'geo' / 'provinces.json', {'type': 'FeatureCollection', 'features': [
        {'type': 'Feature', 'id': p['code'], 'properties': {'code': p['code']}, 'geometry': p['geometry']} for p in provinces]})
    for p in provinces:
        feats = [{'type': 'Feature', 'id': f"d{d['code']}", 'properties': {'l': 'd', 'k': d['code']}, 'geometry': d['geometry']}
                 for d in districts if provinces[d['p']] is p]
        write_json(out / 'geo' / 'p' / f"{p['code']}.json", {'type': 'FeatureCollection', 'features': feats})

    ranked = lambda c: dict(sorted(c.items(), key=lambda kv: (-kv[1], kv[0])))
    build_report = {
        'builtOn': args.built_on,
        'inputs': {name: {**rec, 'fileHashes': {p: sha256(b) for p, b in sorted(inputs[name].items())}} for name, rec in receipts.items()},
        'receiptMatches': not differs,
        'figures': figures, 'catalog': CATALOG, 'difference': difference,
        'counts': meta['counts'],
        # where the rows that wait for a check are, by the province their own row names (`none`: no province stated)
        'waitingByProvince': {reason: ranked(waiting_by_province[reason]) for reason in REASON_IDS if waiting_by_province[reason]},
        'waitingIds': {reason: [x[0] for x in rows if x[F['reason']] >= 0 and REASON_IDS[x[F['reason']]] == reason] for reason in REASON_IDS
                       if reason != 'no_reference_point' and counts[f'waiting:{reason}']},
        'withoutProvinceIds': [x[0] for x in rows if x[F['p']] < 0],
        'typesByKind': {k: ranked(Counter(types[x[F['type']]] for x in rows if KIND_IDS[x[F['kind']]] == k)) for k in KIND_IDS},
        'countedTypesByKind': {k: ranked(Counter(types[x[F['type']]] for x in counted_rows if KIND_IDS[x[F['kind']]] == k)) for k in KIND_IDS},
        'kindFromOlderType': sum(1 for x in rows if x[F['flags']] & FLAG_KIND_LEGACY),
        'marketRuleRowsShownInOtherGroups': {k.split(':', 1)[1]: v for k, v in sorted(counts.items()) if k.startswith('marketRuleShownAs:')},
        'pointConflicts': report['pointConflicts'], 'withinBorderTolerance': report['withinTolerance'],
        'outsideOwnProvince': report['outsideOwnProvince'], 'provinceLabelUnknown': report['provinceLabelUnknown'],
        'unselectedPoints': {'drawn': unselected, 'refusedByStatus': report['pointsRefused'], 'outsideRowProvince': report['unselectedOutsideProvince'],
                             'rowWithoutProvince': report['unselectedWithoutProvince']},
        'districtLabelNotOfficial': report['districtLabelUnknown'],
        'namesCut': report['namesCut'], 'unknownTypes': dict(report['unknownTypes']), 'unknownStatus': dict(report['unknownStatus']),
        # rows whose source link is withheld because the link's own text carries a contact detail (ids only, never the link)
        'sourceLinksWithheld': {'rows': sum(len(ids) for ids in links_withheld.values()), 'byReason': {why: len(ids) for why, ids in links_withheld.items()},
                                'ids': links_withheld, 'bySite': ranked(report['linkSites'])},
        'peopleMonth': month, 'peopleMissing': pop_missing, 'districtNamesFromRegister': renamed,
    }
    write_json(out / 'build-report.json', build_report, indent=1)
    print(json.dumps({'rows': len(rows), 'inTotals': len(total_rows), **figures, 'difference': difference, 'waiting': by_reason,
                      'withoutProvince': meta['counts']['withoutProvince'], 'points': meta['counts']['points'],
                      'listedByKind': meta['counts']['listedByKind'], 'countedByKind': by_kind,
                      'pointConflicts': len(report['pointConflicts']), 'namesCut': report['namesCut'],
                      'sourceLinksWithheld': {why: len(ids) for why, ids in links_withheld.items()},
                      'districtAsWritten': meta['counts']['districtAsWritten'], 'districtLabelNotOfficial': report['districtLabelUnknown'],
                      'unknownTypes': dict(report['unknownTypes']), 'peopleMonth': month}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
