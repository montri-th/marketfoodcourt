/**
 * CityMETER · Market and Food Court — what belongs to this dataset. Everything else in js/ is the code of the demo kind
 * (“many points”: CityMETER · Grocery 0.5.2, docs/new-demo/STARTER.md of the demo hub) and reads its words from here.
 * Thai is the source text; the English page is translated from it (js/lang-en.js).
 */

/** Identity. `key` is the dataset's name in the address (`d=`), a proposal until the dataset registry declares a product dataset id. */
export const DATASET = Object.freeze({
  key: 'marketFoodCourt',
  nameEn: 'Market and Food Court',
  nameTh: 'ตลาดและศูนย์อาหาร',
  registryId: 'research.TH.market_food_court',
  group: 'Location',
  footName: 'CityMETER Market and Food Court',
  repository: 'https://github.com/montri-th/marketfoodcourt',
});

/**
 * Groups of the page (at most six), in legend order. scripts/build-data.py puts a row in a group from the registry's own
 * venue type (TYPE_KIND there; ids must match). `series` is the entry of the LDS categorical series
 * landometer-series-10-v8 (assets/theme.css); the label always travels with the colour.
 */
export const KINDS = Object.freeze([
  {id: 'fresh', th: 'ตลาดสดและตลาดในอาคาร', short: 'ตลาดสด', series: 7},
  {id: 'periodic', th: 'ตลาดนัด ตลาดกลางคืน และถนนคนเดิน', short: 'ตลาดนัด', series: 3},
  {id: 'wholesale', th: 'ตลาดกลางสินค้าเกษตรและตลาดค้าส่ง', short: 'ค้าส่ง', series: 8},
  {id: 'general', th: 'ตลาดทั่วไปและตลาดชนิดอื่น', short: 'ตลาดอื่น', series: 4},
  {id: 'foodcourt', th: 'ศูนย์อาหาร', short: 'ศูนย์อาหาร', series: 1},
]);

/**
 * The registry's venue types that have a reading of their own on the place panel (the common ones; a type without an
 * entry shows its group only). The words are the registry's own types, said in Thai.
 */
export const TYPE_LABELS = Object.freeze({
  covered_market_source_reported: 'ตลาดในอาคารตามที่แหล่งข้อมูลรายงาน',
  fresh_market: 'ตลาดสด',
  licensed_type_1_market: 'ตลาดประเภทที่ 1 ตามใบอนุญาต',
  night_market: 'ตลาดกลางคืน',
  periodic_market: 'ตลาดนัด',
  walking_street_market: 'ถนนคนเดิน',
  periodic_walking_street_market: 'ถนนคนเดินตามรอบ',
  agricultural_wholesale_market: 'ตลาดกลางสินค้าเกษตร',
  wholesale_produce_market: 'ตลาดค้าส่งผักและผลไม้',
  mixed_wholesale_retail_market: 'ตลาดค้าส่งและค้าปลีก',
  retail_market: 'ตลาดค้าปลีก',
  floating_market: 'ตลาดน้ำ',
  street_market: 'ตลาดริมถนน',
  community_market: 'ตลาดชุมชน',
  municipal_market: 'ตลาดเทศบาล',
  farmers_market: 'ตลาดเกษตรกร',
  craft_retail_market_cluster: 'กลุ่มตลาดงานฝีมือ',
  market: 'ตลาด',
  marketplace: 'ตลาด',
  market_unspecified: 'ตลาดที่ทะเบียนยังไม่ระบุชนิด',
  unclassified: 'ทะเบียนยังไม่ระบุชนิดจากหลักฐาน',
  food_court: 'ศูนย์อาหาร',
});

/** Opening status as the registry groups it (operation_group): sourced, never a field check. [label, tone]. */
export const STATUS = Object.freeze({
  operating_source_evidence: ['แหล่งข้อมูลระบุว่าเปิดอยู่', 'listed'],
  official_listing_not_field_verified: ['อยู่ในรายชื่อของหน่วยงาน', 'listed'],
  recent_source_evidence_current_operation_separate: ['มีหลักฐานล่าสุดจากแหล่งข้อมูล', 'listed'],
  partially_operating: ['เปิดบางส่วน', 'listed'],
  needs_review: ['อยู่ในทะเบียน รอทวนสถานะเปิด', 'neutral'],
  current_operation_unconfirmed: ['ยังยืนยันสถานะเปิดไม่ได้', 'neutral'],
  historical_primary_current_reverification_pending: ['หลักฐานย้อนหลัง รอทวนสถานะปัจจุบัน', 'neutral'],
  operation_conflict: ['แหล่งข้อมูลขัดกัน', 'neutral'],
  future_project: ['กำลังจะเปิด', 'neutral'],
  closed_source_evidence: ['ปิดแล้วตามแหล่งข้อมูล', 'neutral'],
  unspecified: ['ทะเบียนยังไม่ระบุสถานะ', 'neutral'],
});

/**
 * Where a drawn point comes from (the registry's point status). Always a reference point of the place, never an
 * entrance, and none is field verified. `unselected` is a point the registry records but has not selected for the
 * row: it is drawn with the “position not verified” cue (js/places-layer.js, js/pins.js).
 */
export const POINT_KIND = Object.freeze({
  registry: 'จุดอ้างอิงที่ทะเบียนวิจัยเลือก',
  official_map: 'จุดจากแผนที่สาธารณะที่แหล่งทางการลิงก์ไว้',
  osm_area: 'จุดในพื้นที่ที่ OpenStreetMap ระบุชื่อสถานที่นี้',
  osm_poi: 'จุดที่ OpenStreetMap ระบุชื่อสถานที่นี้',
  osm_building: 'จุดในอาคารที่ OpenStreetMap ระบุชื่อสถานที่นี้',
  identified_building: 'จุดในอาคารที่ผู้ดูแลทะเบียนระบุ',
  unselected: 'จุดที่ทะเบียนบันทึกไว้ แต่ยังไม่ได้เลือกเป็นจุดอ้างอิง',
});
/** The point kind that carries the “position not verified” cue and label. */
export const UNVERIFIED_POINT = 'unselected';
export const UNVERIFIED_LABEL = 'ตำแหน่งยังไม่ยืนยัน';

/** How a row passed the registry's definition (its tier). */
export const BASIS = Object.freeze({
  owner: 'ผ่านกฎรายประเภทของทะเบียน',
  supported: 'ผ่านนิยามด้วยหลักฐานปัจจุบัน',
  historical: 'ผ่านนิยามด้วยหลักฐานย้อนหลัง',
  planned: 'โครงการที่ผ่านนิยาม',
});

/** A listing's count status: it passes the registry's count rule, or it waits for a check (with a reason below). */
export const COUNT_STATUS = Object.freeze({counted: 'ผ่านกฎนับ', waiting: 'รอตรวจ'});

/**
 * Why a listing waits for a check (it does not pass the count rule yet), in the registry's own terms. The first is in
 * area totals; a listing under one of OUT_OF_TOTALS is another listed place seen twice and is never added into a total.
 */
export const WAIT_REASON = Object.freeze({
  no_reference_point: 'ยังไม่มีจุดอ้างอิง',
  duplicate_hold: 'อาจซ้ำกับรายการอื่น',
  component: 'เป็นพื้นที่ย่อยของสถานที่อื่น',
  context: 'เป็นกลุ่มของหลายสถานที่',
  count_review: 'รอทวนขอบเขตการนับ',
  planned: 'เป็นโครงการที่ยังไม่เปิด',
  closed: 'ปิดแล้วตามแหล่งข้อมูล',
});
export const OUT_OF_TOTALS = Object.freeze(['duplicate_hold', 'component', 'context', 'count_review']);

/** The area context the overview reads from CityMETER · Administrative Area (js/trend-view.js): people in the civil register. */
export const CONTEXT = Object.freeze({
  kind: 'pack', measure: 'population', path: '../administrativearea/data/trend/population-pack/<CODE>.json',
  th: 'คนในทะเบียนราษฎรรายเดือน', en: 'People in the civil register by month',
  sourceTh: 'ทะเบียนราษฎร (CityMETER production)', sourceEn: 'civil register (CityMETER production)',
});
