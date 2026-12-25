/**
 * Market and Food Court · English dictionary (draft; Thai is the source text, js/shell/i18n.js). Exact strings first,
 * then patterns for the sentences built from numbers and names. Names are never translated here: provinces and
 * districts come from the data's own English (js/lang.js registerDataNames); a market or a food court reads the
 * registry's own English name, written by the page itself, or stays in Thai.
 *
 * Words: รายการ = a listing (one venue id of the research register: a source observation, never a field-verified
 * place) · ทะเบียนวิจัย = the research register (the CityMETER retail venue registry) · ผ่านกฎนับ = passes the
 * register's count rule · รอตรวจ = waits for a check · ชนิด = the type groups of the page · คนในทะเบียนราษฎร = people
 * in the civil register · อำเภอ and Bangkok's เขต both read “district”.
 */
const n = '([\\d,]+)';
const CHILD = {'จังหวัด': ['province', 'provinces'], 'อำเภอ': ['district', 'districts'], 'เขต': ['district', 'districts'], 'พื้นที่': ['area', 'areas'], 'ช่อง': ['cell', 'cells']};
const child = '(จังหวัด|อำเภอ|เขต|พื้นที่|ช่อง)';
const one = v => String(v).replace(/,/g, '') === '1';
const noun = (word, count) => CHILD[word][one(count) ? 0 : 1];
const listings = count => `${count} ${one(count) ? 'listing' : 'listings'}`;
/** What the finding counts, by the count-status filter (js/model.js SUBJECTS). */
const SUBJECT = {'รายการในทะเบียนวิจัย': 'listings in the research register', 'รายการที่ผ่านกฎนับ': 'listings that pass the count rule', 'รายการที่รอตรวจ': 'listings that wait for a check'};
const subject = `(${Object.keys(SUBJECT).join('|')})`;
const capital = text => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const small = text => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
/** A province, a district (อำเภอ/เขต + its name, or the bare name) or the country, in English; null when unknown. */
function area(th, t) {
  const s = String(th).trim();
  const d = /^(อำเภอ|เขต)(.+)$/.exec(s);
  if (d && t.known(d[2])) return `${t.known(d[2])} District`;
  return t.known(s);
}
/** A unit by the number of the element it stands in: “1 listing”, “17 listings”. */
const unit = (single, many, holder) => element => {
  const figure = (element?.closest?.(holder) || element?.parentElement)?.textContent?.match(/[\d,]+/)?.[0];
  return figure && one(figure) ? single : many;
};
/** The words of a colour ramp's text alternative. */
const rampWords = text => text.replace(/น้อยสุด/g, 'lowest').replace(/ค่ากลาง/g, 'median').replace(/มากสุด/g, 'highest').replace(/ทุกพื้นที่/g, 'every area');

export default {
  exact: {
    // page and header
    'ตลาดและศูนย์อาหาร': 'Markets and food courts',
    'รายการตลาดและศูนย์อาหารในทะเบียนวิจัย เทียบกับจำนวนคนในพื้นที่': 'Market and food court listings in the research register, against the people of each area',
    'รายการตลาดและศูนย์อาหารในทะเบียนวิจัยของ CityMETER — ตลาดสด ตลาดนัด ตลาดกลางสินค้าเกษตร และศูนย์อาหาร ทุกรายการพร้อมสถานะในทะเบียน เทียบกับจำนวนคน ตั้งแต่ระดับประเทศถึงอำเภอ · รายการคือข้อมูลจากแหล่งที่ทะเบียนเก็บไว้ ไม่ใช่การสำรวจตลาดครบทุกแห่ง': 'Market and food court listings in the CityMETER research register — fresh markets, periodic markets, agricultural wholesale markets and food courts, every listing with its status in the register, against the number of people, from the country down to the district · a listing is a record the register keeps from its sources, not a census of every market',
    'กำลังโหลดข้อมูล': 'Loading data',
    'กำลังอ่านข้อมูลตลาด ศูนย์อาหาร และพื้นที่ หากรอนาน เปิดเว็บสาธารณะได้จากลิงก์นี้': 'Reading the markets, food courts and areas. If this takes long, the public site opens from this link.',
    'หน้านี้ต้องใช้ JavaScript เพื่ออ่านข้อมูลและแสดงแผนที่ กรุณาเปิด JavaScript แล้วลองใหม่ หรือเปิดลิงก์เว็บสาธารณะด้านบน': 'This page needs JavaScript to read the data and show the map. Turn JavaScript on and try again, or open the public site from the link above.',
    'โหลดข้อมูลตลาดและศูนย์อาหารไม่สำเร็จ กรุณาลองอีกครั้ง': 'The market and food court data did not load. Please try again.',
    'โหลดข้อมูลไม่สำเร็จ': 'The data did not load',
    'โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้': 'The map did not load. The data, the table and the charts still work.',
    'ลองโหลดแผนที่ใหม่': 'Reload the map',
    'เว็บ Market and Food Court': 'Market and Food Court site',

    // map chrome
    'แผนที่พื้นที่ ตลาด และศูนย์อาหาร': 'Map of areas, markets and food courts',
    'เครื่องมือแผนที่': 'Map tools',
    'ดูทั้งหมด': 'Show all',
    'กรุงเทพฯ': 'Bangkok',
    'พื้นที่': 'Areas',
    'ข้อมูล': 'Data',
    'คำอธิบายแผนที่': 'Map key',
    'พื้นที่บนแผนที่': 'Areas on the map',
    'จังหวัด': 'Provinces',
    'อำเภอ': 'Districts',
    'เขต': 'Districts',
    'อำเภอ / เขต': 'District',
    'จำนวนรายการ': 'Listings',
    'รายการต่อประชากร 10,000 คน': 'Listings per 10,000 people',
    'ต่อ 1 หมื่นคน': 'Per 10,000 people',
    'ตัวเลขบนแผนที่': 'Figure on the map',
    '1 จุด = 1 รายการ': '1 dot = 1 listing',
    'ตำแหน่งยังไม่ยืนยัน': 'Position not verified',
    'นอกโฟกัส': 'Out of focus',
    'อาคารบริบท': 'Context buildings',
    'อาคารของหมุดที่เปิด': 'Building of the open pin',
    'อาคารบนแผนที่': 'Building on the map',
    'อาคารจากแผนที่ฐาน ความสูงเป็นบริบท ไม่ใช่ค่าที่วัด': 'Buildings from the basemap; a height is context, not a measurement',
    'อาคารที่หมุดตั้งอยู่ หลังที่ใกล้หมุดที่สุด หรือทุกหลังของไซต์ที่ตรวจแล้ว วิธีที่พบอยู่ในแผงข้อมูล ความสูงใช้ดูภาพ ไม่ใช่ค่าที่วัด': 'The building the pin stands in, the one nearest to it, or every building of a checked site; the panel says how it was found. Heights are for the picture, not measured',
    'สีตามชนิด': 'Colours by type',
    'อาคารจาก OpenStreetMap ผ่าน OpenFreeMap แสดงจางเป็นบริบทเมื่อซูมถึงระดับเมือง ความสูงเป็นบริบท ไม่ใช่ผลรังวัด และไม่ใช่อาคารของตลาด': 'Buildings from OpenStreetMap via OpenFreeMap, faded as context from city zoom. Heights are context, not a survey, and no building is shown as a market’s own.',
    'สีเดียวกันทั้งสองธีม': 'the same colours in both themes',
    'ไม่มีข้อมูล': 'No data',
    'ไม่มีข้อมูลประชากร': 'No population figure',
    'หมุดสถานที่ ใช้ลูกศรเลือกหมุดถัดไป': 'Place pins; use the arrow keys for the next pin',
    'โฟกัส': 'Focus',

    // control titles (js/navigation.js)
    'ปรับแผนที่ให้เห็นพื้นที่ที่เลือกทั้งหมด': 'Fit the map to the whole selected area',
    'กลับไปดูทั้งประเทศ': 'Back to the whole country',
    'ไปที่กรุงเทพมหานคร': 'Go to Bangkok',
    'สลับมุมมอง 3 มิติ (อาคารทั้งเมือง) กับแผนผัง 2 มิติ': 'Switch between the 3D view (the city’s buildings) and the 2D plan',
    'แสดงหรือซ่อนสีและขอบเขตพื้นที่': 'Show or hide the area colours and outlines',
    'เปิดแผงข้อมูลและตัวกรอง': 'Open the data panel and the filters',
    'เปิดวิธีใช้': 'Open the help',
    'เปิดหรือย่อกราฟเปรียบเทียบพื้นที่': 'Open or close the charts that compare areas',
    'เปิดตารางรายการตามตัวกรอง': 'Open the table of the listings in the filter',
    'ปิดตารางและกลับไปแผนที่': 'Close the table and go back to the map',
    'ค้นหาชื่อ รหัสสถานที่ ชนิด อำเภอ หรือจังหวัด': 'Search a name, a venue id, a type, a district or a province',
    'เลือกชนิด': 'Choose a type',
    'เลือกสถานะในทะเบียน: ทุกรายการ ที่ผ่านกฎนับ หรือที่รอตรวจ': 'Choose a status in the register: every listing, those that pass the count rule, or those that wait for a check',
    'เลือกจังหวัด': 'Choose a province',
    'เลือกอำเภอหรือเขต': 'Choose a district',
    'ดูหน้าก่อนหน้าของตาราง': 'Previous page of the table',
    'ดูหน้าถัดไปของตาราง': 'Next page of the table',
    'เปรียบเทียบส่วนแบ่งของจำนวนรายการกับส่วนแบ่งประชากรของพื้นที่ย่อย': 'Compare each area’s share of the listings with its share of the people',
    'ชนิดในแต่ละพื้นที่ย่อย': 'Types in each area',

    // tray, charts and table
    'เปิดกราฟ': 'Open charts',
    'ย่อกราฟ': 'Close charts',
    'ตาราง': 'Table',
    'มุมมองกราฟ': 'Chart views',
    'รายการเทียบคน': 'Listings against people',
    'ชนิด': 'Types',
    'รายการตามตัวกรอง': 'Listings in the filter',
    'ปิดตาราง': 'Close table',
    'กดชื่อเพื่อดูรายละเอียดและแหล่งข้อมูล': 'Select a name for its details and source',
    'ชื่อ / รหัสสถานที่': 'Name / venue id',
    'สถานะในทะเบียน': 'Status in the register',
    'จุดอ้างอิง': 'Reference point',
    'แหล่งข้อมูล': 'Source',
    'ก่อนหน้า': 'Previous',
    'ถัดไป': 'Next',
    'จุดอยู่นอกจังหวัดของแถว ไม่แสดง': 'Point outside the row’s province; not shown',
    'ยังไม่มีจุดอ้างอิง': 'No reference point yet',
    'ไม่มีลิงก์': 'No link',
    'ไม่แสดงลิงก์': 'Link not shown',
    'แหล่งที่ทะเบียนอ้าง': 'Source the register cites',
    'ไม่พบรายการตามตัวกรอง': 'No listing matches the filter',
    'ยังไม่ระบุจังหวัด': 'Province not stated',
    'ไม่รวมในยอดของพื้นที่': 'not added to area totals',
    'ทะเบียนเขียนว่าอยู่': 'The register writes:',
    'สีเดียวกับแผนที่': 'the map’s colours',
    'ส่วนแบ่งของจำนวนรายการเทียบส่วนแบ่งประชากร': 'share of the listings against share of the people',
    'ส่วนแบ่งของจำนวนรายการเทียบส่วนแบ่งประชากร (ประชากรไม่ครบทุกพื้นที่ จึงแสดงเฉพาะจำนวนรายการ)': 'share of the listings against share of the people (not every area has a population figure, so only the listings are shown)',
    'ประชากร': 'People',
    'ตัวเลข = รายการ': 'figures = listings',
    'สีเข้ม = มากกว่า': 'darker = more',
    '0 = ไม่พบ': '0 = none found',
    'พื้นที่เรียงตามจำนวนรายการเทียบประชากร': 'Areas ranked by listings against people',
    'ชนิดในแต่ละพื้นที่': 'Types in each area',
    'ไม่มีพื้นที่ที่พบรายการในตัวกรองนี้': 'No area has a listing in this filter',
    'ไม่มีพื้นที่ย่อยให้เปรียบเทียบ': 'There is no smaller area to compare',
    'แสดงกราฟไม่ได้ในขณะนี้ โปรดดูข้อมูลเดียวกันในตาราง': 'The chart cannot be shown now. The same data is in the table.',

    // panel
    'กลับไปแผนที่': 'Back to the map',
    'เส้นทางพื้นที่: ประเทศไทย › จังหวัด › อำเภอ/เขต › ตำบล/แขวง': 'Area path: Thailand › province › district › subdistrict',
    'ค้นหาชื่อ ชนิด หรือพื้นที่': 'Search a name, a type or an area',
    'ตัวกรองและพื้นที่': 'Filters and area',
    'ทุกชนิด': 'All types',
    'ทุกรายการ': 'Every listing',
    'ผ่านกฎนับ': 'Passes the count rule',
    'รอตรวจทุกเหตุผล': 'Waits for a check (any reason)',
    'เฉพาะที่ผ่านกฎนับ': 'Only those that pass the count rule',
    'เฉพาะที่รอตรวจ': 'Only those that wait for a check',
    'ทุกจังหวัด': 'All provinces',
    'ทุกอำเภอ': 'All districts',
    'ทุกเขต': 'All districts',
    'เลือกจังหวัดก่อน': 'Choose a province first',
    'ตัวกรองที่ใช้อยู่': 'Filters in use',
    'ล้างทั้งหมด': 'Clear all',
    'ข้อค้นพบแรก': 'First finding',
    'ข้อค้นพบ': 'Finding',
    'ไม่พบรายการตามตัวกรองนี้': 'No listing matches this filter',
    'ไม่มีรายการที่อยู่ในยอดของพื้นที่ตามตัวกรองนี้': 'No listing in this filter is added to an area total',
    'ดูรายการในตาราง': 'See the listings in the table',
    'ซึ่งมีคนแค่': 'which hold only',
    'ซึ่งมีคน': 'which hold',
    'ของประเทศ': 'of the country’s people',
    'ของจังหวัด': 'of the province’s people',
    'รายการ': 'listings',
    'คน': 'people',
    'สัดส่วน': 'share',
    'รายการในทะเบียนวิจัย': 'Listings in the research register',
    'รายการที่ผ่านกฎนับ': 'Listings that pass the count rule',
    'รายการที่รอตรวจ': 'Listings that wait for a check',
    'ผ่านกฎนับของทะเบียน': 'Pass the register’s count rule',
    'ทุกรายการผ่านกฎนับ': 'Every listing passes the count rule',
    'รายการคือข้อมูลจากแหล่งที่ทะเบียนเก็บไว้ ยังไม่ได้ตรวจหน้างาน': 'a listing is a record the register keeps from its sources, not checked on site',
    'สถานะในทะเบียนวิจัย': 'Status in the research register',
    'รายการที่ยังไม่ระบุจังหวัด': 'Listings with no province stated',
    'ชนิด (รายการ)': 'Types (listings)',
    'ไม่มีรายการในตัวกรองนี้': 'No listing in this filter',
    'บริบทของพื้นที่: คนในทะเบียนราษฎรรายเดือน': 'Context of the area: people in the civil register by month',
    'ไม่ใช่จำนวนลูกค้า': 'not a count of customers',
    'ขอบเขตจังหวัดและอำเภอของ CityMETER': 'CityMETER province and district boundaries',
    'กลับ': 'Back',
    'ไม่มีข้อมูลประชากรของพื้นที่นี้ จึงไม่คิดจำนวนต่อคน': 'This area has no population figure, so no figure per person is given',
    'ดูรายการ': 'See the listings',
    'ไม่พบรายการตามตัวกรองนี้ในพื้นที่นี้': 'No listing matches this filter in this area',
    'ขอบเขตพื้นที่': 'Boundary',
    'ขอบเขตอำเภอของกรมแผนที่ทหาร ปี 2562 ตามที่ CityMETER ใช้': 'district boundaries of the Royal Thai Survey Department, 2019, as CityMETER uses them',
    'ดูพื้นที่นี้ใน CityMETER': 'See this area in CityMETER',
    'ชนิดในทะเบียน': 'Type in the register',
    'จุดบนแผนที่': 'Point on the map',
    'สถานะการนับ': 'Count status',
    'รหัสสถานที่': 'Venue id',
    'ยังไม่ได้ตรวจหน้างาน': 'not checked on site',
    'ไม่ใช่ทางเข้า': 'not an entrance',
    'จุดของทะเบียนอยู่คนละจังหวัดกับที่แถวระบุ จึงไม่แสดงบนแผนที่': 'The register’s point lies in another province than the one its row names, so it is not shown on the map',
    'ไม่รวมในยอดของพื้นที่ เพราะอาจนับสถานที่เดียวกันซ้ำ': 'Not added to area totals: it may count the same place twice',
    'ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง': 'Name of the site the register cites',
    'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ': 'Link not shown: the address of that page carries contact details',
    'ทะเบียนยังไม่มีลิงก์แหล่งสาธารณะของรายการนี้': 'The register has no public source link for this listing yet',
    'ไม่มี': 'None',
    'ดูทั้งอำเภอ': 'See the whole district',
    'ดูทั้งเขต': 'See the whole district',
    'ดูเฉพาะชนิดนี้': 'See this type only',
    'แสดงจำนวนรายการต่อประชากร 10,000 คน': 'Showing listings per 10,000 people',
    'แสดงจำนวนรายการ': 'Showing the number of listings',

    // the five groups of the page (js/dataset.js KINDS) and their short names
    'ตลาดสดและตลาดในอาคาร': 'Fresh and covered markets',
    'ตลาดนัด ตลาดกลางคืน และถนนคนเดิน': 'Periodic markets, night markets and walking streets',
    'ตลาดกลางสินค้าเกษตรและตลาดค้าส่ง': 'Agricultural and wholesale markets',
    'ตลาดทั่วไปและตลาดชนิดอื่น': 'General and other markets',
    'ศูนย์อาหาร': 'Food courts',
    'ค้าส่ง': 'Wholesale',
    'ตลาดอื่น': 'Other',
    'ตลาดสด': 'Fresh market',
    'ตลาดนัด': 'Periodic market',

    // the registry's venue types (js/dataset.js TYPE_LABELS)
    'ตลาดในอาคารตามที่แหล่งข้อมูลรายงาน': 'Covered market as its source reports it',
    'ตลาดประเภทที่ 1 ตามใบอนุญาต': 'Type 1 market by its licence',
    'ตลาดกลางคืน': 'Night market',
    'ถนนคนเดิน': 'Walking street',
    'ถนนคนเดินตามรอบ': 'Periodic walking street',
    'ตลาดกลางสินค้าเกษตร': 'Agricultural wholesale market',
    'ตลาดค้าส่งผักและผลไม้': 'Wholesale produce market',
    'ตลาดค้าส่งและค้าปลีก': 'Wholesale and retail market',
    'ตลาดค้าปลีก': 'Retail market',
    'ตลาดน้ำ': 'Floating market',
    'ตลาดริมถนน': 'Street market',
    'ตลาดชุมชน': 'Community market',
    'ตลาดเทศบาล': 'Municipal market',
    'ตลาดเกษตรกร': 'Farmers’ market',
    'กลุ่มตลาดงานฝีมือ': 'Craft market cluster',
    'ตลาด': 'Market',
    'ตลาดที่ทะเบียนยังไม่ระบุชนิด': 'Market with no type in the register yet',
    'ทะเบียนยังไม่ระบุชนิดจากหลักฐาน': 'No type from evidence in the register yet',

    // opening status as the registry groups it (js/dataset.js STATUS)
    'แหล่งข้อมูลระบุว่าเปิดอยู่': 'A source says it is open',
    'อยู่ในรายชื่อของหน่วยงาน': 'On an agency’s list',
    'มีหลักฐานล่าสุดจากแหล่งข้อมูล': 'Recent evidence from a source',
    'เปิดบางส่วน': 'Partly open',
    'อยู่ในทะเบียน รอทวนสถานะเปิด': 'In the register; opening status to be reviewed',
    'ยังยืนยันสถานะเปิดไม่ได้': 'Opening status not confirmed yet',
    'หลักฐานย้อนหลัง รอทวนสถานะปัจจุบัน': 'Past evidence; current status to be reviewed',
    'แหล่งข้อมูลขัดกัน': 'Sources disagree',
    'กำลังจะเปิด': 'Opening soon',
    'ปิดแล้วตามแหล่งข้อมูล': 'Closed, by its source',
    'ทะเบียนยังไม่ระบุสถานะ': 'No status in the register yet',

    // where a point comes from (js/dataset.js POINT_KIND) and how a row passed (BASIS)
    'จุดอ้างอิงที่ทะเบียนวิจัยเลือก': 'Reference point the research register selected',
    'จุดจากแผนที่สาธารณะที่แหล่งทางการลิงก์ไว้': 'Point from a public map an official source links to',
    'จุดในพื้นที่ที่ OpenStreetMap ระบุชื่อสถานที่นี้': 'Point in the area OpenStreetMap names as this place',
    'จุดที่ OpenStreetMap ระบุชื่อสถานที่นี้': 'Point OpenStreetMap names as this place',
    'จุดในอาคารที่ OpenStreetMap ระบุชื่อสถานที่นี้': 'Point in the building OpenStreetMap names as this place',
    'จุดในอาคารที่ผู้ดูแลทะเบียนระบุ': 'Point in the building the register’s keeper identified',
    'จุดที่ทะเบียนบันทึกไว้ แต่ยังไม่ได้เลือกเป็นจุดอ้างอิง': 'Point the register records but has not selected as the reference point',
    'ผ่านกฎตลาดของทะเบียน': 'Passes the register’s market rule',
    'ผ่านกฎศูนย์อาหารของทะเบียน': 'Passes the register’s food-court rule',
    'ผ่านกฎรายประเภทของทะเบียน': 'Passes the register’s rule for its type',
    'ผ่านนิยามด้วยหลักฐานปัจจุบัน': 'Passes the definition on current evidence',
    'ผ่านนิยามด้วยหลักฐานย้อนหลัง': 'Passes the definition on past evidence',
    'โครงการที่ผ่านนิยาม': 'A project that passes the definition',

    // why a listing waits for a check (js/dataset.js WAIT_REASON)
    'อาจซ้ำกับรายการอื่น': 'May duplicate another listing',
    'เป็นพื้นที่ย่อยของสถานที่อื่น': 'A sub-area of another place',
    'เป็นกลุ่มของหลายสถานที่': 'An aggregate of several places',
    'รอทวนขอบเขตการนับ': 'Count scope to be reviewed',
    'เป็นโครงการที่ยังไม่เปิด': 'A project not open yet',

    // help
    'หน้านี้แสดงทุกรายการตลาดและศูนย์อาหารที่ทะเบียนวิจัยของ CityMETER มี พร้อมสถานะของแต่ละรายการ และบอกว่ารายการกระจุกอยู่ที่ไหนเมื่อเทียบกับจำนวนคน เลือกจังหวัดแล้วเจาะลงถึงอำเภอและรายรายการ': 'This page shows every market and food court listing the CityMETER research register holds, each with its status, and says where the listings cluster against the number of people. Choose a province, then go down to a district and to one listing.',
    'ตัวเลขสองตัวแรก': 'The first two figures',
    'ทุกพื้นที่เปิดด้วยตัวเลขสองตัว: จำนวนรายการในทะเบียนวิจัย และจำนวนที่ผ่านกฎนับของทะเบียน · รายการที่เหลือรอตรวจ พร้อมเหตุผลของทะเบียนในหัวข้อ “สถานะในทะเบียนวิจัย”': 'Every area opens with two figures: the listings in the research register, and how many of them pass the register’s count rule · the rest wait for a check, with the register’s reason under “Status in the research register”.',
    'รายการคืออะไร': 'What a listing is',
    'หนึ่งรายการคือหนึ่งระเบียนที่ทะเบียนวิจัยเก็บจากแหล่งข้อมูล ยังไม่ได้ตรวจหน้างาน และไม่ใช่การสำรวจตลาดครบทุกแห่งในประเทศ · สถานะเปิดมาจากแหล่งที่ทะเบียนอ้าง · ตลาดนัดและถนนคนเดินอาจไม่เปิดทุกวัน · ทะเบียนเพิ่งเริ่มเก็บศูนย์อาหาร จำนวนศูนย์อาหารจึงเป็นขั้นต่ำ · จำนวนรายการไม่ใช่จำนวนแผง ผู้มาใช้ หรือยอดขาย': 'One listing is one record the research register keeps from its sources. It has not been checked on site, and the register is not a census of every market in the country · opening status comes from the sources the register cites · periodic markets and walking streets may not open every day · the register has only begun to collect food courts, so their number is a lower bound · a count of listings is not a count of stalls, visitors or sales.',
    'กฎนับของทะเบียน': 'The register’s count rule',
    'ผ่านกฎนับ = ตลาดที่ผ่านกฎตลาด หรือศูนย์อาหารที่ผ่านกฎศูนย์อาหาร (ผู้ขายอย่างน้อย 10 ราย ไม่นับศูนย์อาหารในสถาบัน) ที่มีจุดอ้างอิงที่ทะเบียนเลือก และไม่ใช่พื้นที่ย่อยหรือรายการที่อาจซ้ำ นับแยกจากศูนย์การค้า · “สถานะในทะเบียน” ในตัวกรองเลือกดูเฉพาะที่ผ่านกฎนับ หรือเฉพาะที่รอตรวจตามเหตุผล': 'Passes the count rule = a market that passes the market rule, or a food court that passes the food-court rule (at least 10 vendors; food courts inside institutions are not counted), that has a reference point the register selected and is neither a sub-area nor a possible duplicate; counted apart from shopping centres · “Status in the register” in the filters shows only those that pass the count rule, or only those that wait for a check, by reason.',
    'ยอดของพื้นที่': 'Area totals',
    'สีแผนที่ อันดับ และข้อค้นพบแรกใช้ทุกรายการ ยกเว้นรายการที่ทะเบียนพักไว้ว่าอาจซ้ำกับรายการอื่น เป็นพื้นที่ย่อยของสถานที่อื่น หรือเป็นกลุ่มของหลายสถานที่ ซึ่งยังอยู่ในรายการและตารางพร้อมป้าย · รายการที่ยังไม่มีจุดอ้างอิงอยู่ในยอดของจังหวัดที่แถวระบุ แต่ยังไม่อยู่ในอำเภอใด · รายการที่ยังไม่ระบุจังหวัดอยู่ในยอดของประเทศเท่านั้น': 'The map’s colours, the rankings and the first finding use every listing, except those the register holds as a possible duplicate of another listing, as a sub-area of another place or as an aggregate of several places; these stay in the lists and the table under that label · a listing without a reference point counts in the province its row names and in no district · a listing with no province stated counts for the country only.',
    'บอกว่ารายการส่วนมากที่สุดอยู่ในจังหวัดใด และจังหวัดเหล่านั้นมีคนเป็นสัดส่วนเท่าใดของประเทศ แผนที่โฟกัสพื้นที่เหล่านั้นให้แล้ว · “ดูทุกจังหวัด” เปิดทุกพื้นที่เท่ากัน · เป็นข้อความเกี่ยวกับรายการในทะเบียนวิจัย ไม่ใช่ตลาดทุกแห่ง': 'It says which provinces hold the largest share of the listings, and what share of the country’s people those provinces hold. The map already focuses on them · “See all provinces” opens every area alike · it is a statement about the listings in the research register, not about every market.',
    'เส้นทาง': 'Path',
    'ประเทศไทย › จังหวัด › อำเภอ/เขต › ตำบล/แขวง กดระดับใดก็ได้เพื่อย้อนกลับ กดพื้นที่บนแผนที่เพื่อเจาะลง': 'Thailand › province › district › subdistrict. Select any level to go back; select an area on the map to go down.',
    'สีพื้นที่': 'Area colours',
    '“จำนวนรายการ” ใช้โทนฟ้าถึงน้ำเงิน “ต่อ 1 หมื่นคน” ใช้โทนส้มอมชมพู สีเข้มคือมาก ช่วงตัวเลขอยู่ในคำอธิบายมุมล่าง · พื้นที่นอกโฟกัสเหลือเส้นขอบ · พื้นที่ที่ไม่มีข้อมูลประชากรเป็นสีเทา ไม่ใช่ศูนย์': '“Listings” uses the cyan-to-navy tones and “Per 10,000 people” the salmon-to-rose tones; darker means more, and the key in the lower corner gives the values · areas out of focus keep their outline · an area with no population figure is grey, not zero.',
    'จุดและหมุด': 'Dots and pins',
    '1 จุด = 1 รายการ สีตามชนิด (ดู “สีตามชนิด”) · จุดคือจุดอ้างอิงที่ทะเบียนเลือก ยังไม่ได้ตรวจหน้างาน และไม่ใช่ทางเข้า · วงกลวงคือตำแหน่งที่ทะเบียนบันทึกไว้แต่ยังไม่ยืนยัน · ซูมใกล้จะเห็นชื่อ กดเพื่อดูชนิด สถานะในทะเบียน และแหล่งที่ทะเบียนอ้าง': '1 dot = 1 listing, coloured by type (see “Colours by type”) · a dot is the reference point the register selected, not checked on site and not an entrance · a hollow ring is a position the register records but has not verified · zoom in for names; select one for its type, its status in the register and the source the register cites.',
    'กราฟและตาราง': 'Charts and table',
    '“เปิดกราฟ” เทียบส่วนแบ่งของจำนวนรายการกับส่วนแบ่งประชากร และชนิดของพื้นที่ย่อย · “ตาราง” เปิดทุกรายการตามตัวกรอง พร้อมสถานะและแหล่งข้อมูลของแต่ละรายการ': '“Open charts” compares each area’s share of the listings with its share of the people, and its types · “Table” opens every listing in the filter, with the status and the source of each.',
    'บริบทของพื้นที่': 'Context of the area',
    'กราฟ “คนในทะเบียนราษฎรรายเดือน” มาจาก CityMETER Administrative Area นับคนในทะเบียนราษฎรของพื้นที่ ไม่ใช่ลูกค้าหรือผู้มาใช้ตลาด': 'The chart “People in the civil register by month” comes from CityMETER Administrative Area. It counts the people in the area’s civil register, not customers or visitors of a market.',
    'Tab ไปยังปุ่ม · ลูกศรเลื่อนระหว่างหมุด · Enter เลือก · Escape ปิด': 'Tab to the buttons · arrows move between pins · Enter selects · Escape closes',
  },

  contexts: [
    // one Thai word, two readings: a label of one thing, or the name of a set
    ['.filter-grid label', {'ชนิด': 'Type', 'จังหวัด': 'Province'}],
    ['#district-label', {'อำเภอ': 'District', 'เขต': 'District'}],
    ['th', {'ชนิด': 'Type', 'พื้นที่': 'Area'}],
    ['dt', {'พื้นที่': 'Area'}],
    ['.eyebrow', {'อำเภอ': 'District', 'เขต': 'District'}],
    ['.metric span', {'รายการในทะเบียนวิจัย': unit('listing in the research register', 'listings in the research register', '.metric'),
      'ผ่านกฎนับของทะเบียน': unit('passes the register’s count rule', 'pass the register’s count rule', '.metric'), 'ประชากร': 'people', 'ต่อ 1 หมื่นคน': 'per 10,000 people'}],
    ['.legend-item', {'ประชากร': 'people'}],
    ['.aha-copy', {'รายการ': unit('listing', 'listings', '.aha-copy')}],
    ['.matrix-col', {'ตลาดสด': 'Fresh', 'ตลาดนัด': 'Periodic', 'ศูนย์อาหาร': 'Food court'}],
    ['dd', {'ศูนย์อาหาร': 'Food court'}],
    ['.count-status', {'ผ่านกฎนับ': 'passes the count rule'}],
    ['.map-aha-register span', {'รายการในทะเบียนวิจัย': unit('listing in the research register', 'listings in the research register', 'span'),
      'ผ่านกฎนับ': unit('passes the count rule', 'pass the count rule', 'span'), 'รอตรวจ': unit('waits for a check', 'wait for a check', 'span')}],
  ],

  patterns: [
    // names of areas as the page writes them
    [new RegExp(`^(?:อำเภอ|เขต) · อันดับ ${n} จาก ${n} ใน(.+)$`), (m, t) => { const en = area(m[3], t); return en ? `District · rank ${m[1]} of ${m[2]} in ${en}` : null; }],
    [/^(อำเภอ|เขต)(.+)$/, (m, t) => { const en = t.known(m[2]); return en ? `${en} District` : null; }],
    // the tab title: at most 60 characters with the product, so a district reads under its own name
    [/^ตลาดและศูนย์อาหาร (?:อำเภอ|เขต)?(.+)$/, (m, t) => { const en = t.known(m[1]); return en ? `Markets and food courts, ${en}` : null; }],
    [/^เลือก (.+)$/, (m, t) => `Selected ${t.name(m[1])}`],
    [/^(.+): ([\d,]+) รายการ$/, (m, t) => { const where = t.text(m[1]); return where == null ? null : `${where}: ${listings(m[2])}`; }],

    // the two figures of the register and the line under them
    [new RegExp(`^${n} รายการในทะเบียนวิจัย$`), m => `${listings(m[1])} in the research register`],
    [new RegExp(`^${n} ผ่านกฎนับ$`), m => `${m[1]} ${one(m[1]) ? 'passes' : 'pass'} the count rule`],
    [new RegExp(`^อีก ${n} รายการรอตรวจ$`), m => `${m[1]} more ${one(m[1]) ? 'listing waits' : 'listings wait'} for a check`],
    [new RegExp(`^ทั้ง ${n} รายการรอตรวจ$`), m => (one(m[1]) ? 'The listing waits for a check' : `All ${m[1]} listings wait for a check`)],
    [new RegExp(`^ยอดของพื้นที่ใช้ ${n} รายการ: ไม่รวม ${n} รายการที่อาจซ้ำหรือเป็นส่วนของรายการอื่น$`), m => `Area totals use ${listings(m[1])}: they leave out ${listings(m[2])} that may duplicate or be part of another listing`],
    [new RegExp(`^ในจำนวนนี้ ${n} รายการยังไม่ระบุจังหวัด จึงอยู่ในยอดของประเทศเท่านั้น$`), m => `Of these, ${listings(m[1])} ${one(m[1]) ? 'states' : 'state'} no province, so ${one(m[1]) ? 'it counts' : 'they count'} for the country only`],
    [/^รอตรวจ: (.+)$/, (m, t) => { const why = t.part(m[1]); return why == null ? null : `Waits for a check: ${small(why)}`; }],
    [new RegExp(`^(.+?) ${n} รายการ กดเพื่อดูเฉพาะรายการนี้$`), (m, t) => { const what = t.text(m[1]); return what == null ? null : `${what}: ${listings(m[2])}. Select to see these only`; }],
    [/^รายการที่ยังไม่อยู่ใน(อำเภอ|เขต)ใด$/, () => 'Listings not in any district yet'],
    [/^ยังไม่มีจุดอ้างอิง จึงยังไม่นับเข้า(อำเภอ|เขต)$/, () => 'No reference point yet, so it is not counted in a district'],
    [/^จุดของทะเบียนอยู่คนละจังหวัด จึงยังไม่นับเข้า(อำเภอ|เขต)$/, () => 'The register’s point lies in another province, so it is not counted in a district'],
    [/^ยังระบุ(จังหวัด|อำเภอ|เขต)ของรายการเหล่านี้ไม่ได้$/, m => `These listings cannot be placed in a ${CHILD[m[1]][0]} yet`],

    // the finding
    [new RegExp(`^${n}% ของรายการอยู่ใน(?: ${n} )?(จังหวัด|อำเภอ|เขต)นี้$`), m => `${m[1]}% of the listings are in ${m[2] ? `these ${m[2]} ${noun(m[3], m[2])}` : `this ${noun(m[3], 1)}`}`],
    [new RegExp(`^ของ${subject}(?:ของ(.+?))?อยู่ใน(?: ${n} )?(จังหวัด|อำเภอ|เขต)นี้$`), (m, t) => {
      const where = m[2] ? area(m[2], t) : '';
      if (where == null) return null;
      return `of the ${SUBJECT[m[1]]}${where ? ` of ${where}` : ''} are in ${m[3] ? `these ${m[3]} ${noun(m[4], m[3])}` : `this ${noun(m[4], 1)}`}`;
    }],
    [new RegExp(`^(จังหวัด|อำเภอ|เขต)ที่มี${subject}(ต่อคน)?มากที่สุด$`), m => `${capital(CHILD[m[1]][1])} with the most ${SUBJECT[m[2]]}${m[3] ? ' per person' : ''}`],
    [new RegExp(`^${subject}ในพื้นที่นี้$`), m => `${capital(SUBJECT[m[1]])}, in this area`],
    [new RegExp(`^พบใน ${n} จาก ${n} (จังหวัด|อำเภอ|เขต)$`), m => `found in ${m[1]} of ${m[2]} ${noun(m[3], m[2])}`],
    [new RegExp(`^มีคน(แค่)? ${n}%$`), m => `with ${m[1] ? 'only ' : ''}${m[2]}% of the people`],
    [new RegExp(`^กำลังสำรวจ ${n} (จังหวัด|อำเภอ|เขต)$`), m => `Exploring ${m[1]} ${noun(m[2], m[1])}`],
    [new RegExp(`^โฟกัส ${n} (จังหวัด|อำเภอ|เขต)นี้$`), m => (one(m[1]) ? `Focus on this ${noun(m[2], 1)}` : `Focus on these ${m[1]} ${noun(m[2], m[1])}`)],
    [/^ดูทุก(จังหวัด|อำเภอ|เขต)$/, m => `See all ${CHILD[m[1]][1]}`],
    [/^เปรียบเทียบ(จังหวัด|อำเภอ|เขต|พื้นที่)$/, m => `Compare ${CHILD[m[1]][1]}`],
    [/^เปรียบเทียบใน(.+)$/, (m, t) => { const en = area(m[1], t); return en ? `Compare within ${en}` : null; }],
    [/^ยังไม่มีข้อมูลประชากรครบทุก(จังหวัด|อำเภอ|เขต) จึงไม่เทียบกับจำนวนคน$/, m => `Not every ${CHILD[m[1]][0]} has a population figure yet, so there is no comparison with people`],
    [new RegExp(`^จาก ${n} รายการ$`), m => `of ${listings(m[1])}`],
    [/^ตัวเลขของ(.+)$/, (m, t) => { const en = area(m[1], t); return en ? `Figures for ${en}` : null; }],
    [new RegExp(`^ดูทั้ง ${n} (จังหวัด|อำเภอ|เขต)ในกราฟ$`), m => `See all ${m[1]} ${noun(m[2], m[1])} in the charts`],
    [new RegExp(`^ดูทั้ง ${n} รายการในตาราง$`), m => `See all ${listings(m[1])} in the table`],
    [new RegExp(`^อีก ${n} รายการยังระบุ(จังหวัด|อำเภอ|เขต)ไม่ได้ ดูได้ในตาราง$`), m => `${m[1]} more ${one(m[1]) ? 'listing' : 'listings'} cannot be placed in a ${CHILD[m[2]][0]} yet; ${one(m[1]) ? 'it is' : 'they are'} in the table`],
    [/^รายการอื่นใน(อำเภอ|เขต)เดียวกัน$/, () => 'Other listings in the same district'],

    // rankings and their accessible names
    [new RegExp(`^อันดับ ${n} จาก ${n} ใน(.+)$`), (m, t) => { const en = area(m[3], t); return en ? `rank ${m[1]} of ${m[2]} in ${en}` : null; }],
    [new RegExp(`^อันดับ ${n} ([^:]+?): ([\\d,.<]+) ต่อ 1 หมื่นคน, ${n} รายการ$`), (m, t) => `Rank ${m[1]}, ${t.name(m[2])}: ${m[3]} per 10,000 people, ${listings(m[4])}`],
    [new RegExp(`^อันดับ ${n} ([^:]+?): ไม่มีข้อมูลประชากร, ${n} รายการ$`), (m, t) => `Rank ${m[1]}, ${t.name(m[2])}: no population figure, ${listings(m[3])}`],
    [new RegExp(`^อันดับ ${n} ([^:]+?): ${n} รายการ \\(([\\d,.]+%) ของทั้งหมด(?:, ประชากร ([\\d,.]+%))?\\) กดเพื่อดูพื้นที่นี้$`), (m, t) => `Rank ${m[1]}, ${t.name(m[2])}: ${listings(m[3])} (${m[4]} of all${m[5] ? `, ${m[5]} of the people` : ''}). Select to see this area`],
    [new RegExp(`^อันดับ ${n} ([^:]+?) ${n} รายการ(?: ([\\d,.<]+) ต่อ 1 หมื่นคน)?$`), (m, t) => `Rank ${m[1]}, ${t.name(m[2])}: ${listings(m[3])}${m[4] ? `, ${m[4]} per 10,000 people` : ''}`],
    [new RegExp(`^([^:×]+?) × ([^:]+?): ${n} รายการ กดเพื่อดูพื้นที่นี้$`), (m, t) => { const kind = t.part(m[2]); return kind == null ? null : `${t.name(m[1])} × ${kind}: ${listings(m[3])}. Select to see this area`; }],
    [new RegExp(`^([^:×]+?): ${n} รายการ กดเพื่อดูพื้นที่นี้$`), (m, t) => `${t.name(m[1])}: ${listings(m[2])}. Select to see this area`],
    [/^(.+?): ([\d,.<]+) รายการต่อ 1 หมื่นคน กดเพื่อดูพื้นที่นี้$/, (m, t) => `${t.name(m[1])}: ${m[2]} listings per 10,000 people. Select to see this area`],
    [/^(.+?): ไม่มีข้อมูลประชากร กดเพื่อดูพื้นที่นี้$/, (m, t) => `${t.name(m[1])}: no population figure. Select to see this area`],
    [new RegExp(`^(.+?) × (.+?): ${n} รายการ$`), (m, t) => { const kind = t.part(m[2]); return kind == null ? null : `${t.name(m[1])} × ${kind}: ${listings(m[3])}`; }],
    [new RegExp(`^(.+?) ${n} รายการ \\(([\\d,.]+%)\\) กดเพื่อดูเฉพาะชนิดนี้$`), (m, t) => { const kind = t.part(m[1]); return kind == null ? null : `${kind}: ${listings(m[2])} (${m[3]}). Select to see this type only`; }],

    // units and small figures
    [new RegExp(`^${n} รายการ$`), m => listings(m[1])],
    [/^([\d,.<–-]+) รายการ$/, m => `${m[1]} listings`],
    [/^([\d,.<–-]+) รายการต่อ 1 หมื่นคน$/, m => `${m[1]} listings per 10,000 people`],
    [/^([\d,.<–-]+) ต่อ 1 หมื่นคน$/, m => `${m[1]} per 10,000 people`],
    [/^([\d,.<]+) เทียบ ([\d,.<]+) ต่อ 1 หมื่นคน$/, m => `${m[1]} against ${m[2]} per 10,000 people`],
    [/^คน ([\d,.]+%)$/, m => `people ${m[1]}`],
    [new RegExp(`^${n} ${child}$`), m => `${m[1]} ${noun(m[2], m[1])}`],
    [new RegExp(`^${n} (จังหวัด|อำเภอ|เขต)ที่พบ$`), m => `${m[1]} ${noun(m[2], m[1])} with listings`],
    [new RegExp(`^${n}\\/${n} (จังหวัด|อำเภอ|เขต|พื้นที่) × ${n} ชนิด$`), m => `${m[1]}/${m[2]} ${CHILD[m[3]][1]} × ${m[4]} ${one(m[4]) ? 'type' : 'types'}`],
    [new RegExp(`^${n} รายการในยอดของ(.+)$`), (m, t) => { const en = area(m[2], t); return en ? `${listings(m[1])} in the area totals of ${en}` : null; }],
    [new RegExp(`^${n} รายการใน(.+)$`), (m, t) => { const en = area(m[2], t); return en ? `${listings(m[1])} in ${en}` : null; }],
    [new RegExp(`^${n} รายการในจอ$`), m => `${listings(m[1])} on screen`],
    [new RegExp(`^ชื่อ ${n}\\/${n}$`), m => `names ${m[1]}/${m[2]}`],
    [new RegExp(`^${n} จุดในโฟกัส$`), m => `${m[1]} ${one(m[1]) ? 'point' : 'points'} in focus`],
    [new RegExp(`^${n} รายการตามตัวกรอง$`), m => `${listings(m[1])} in the filter`],
    [/^([\d,.]+) ตร\.กม\.$/, m => `${m[1]} sq km`],
    [/^รหัส(?:อำเภอ|เขต) (\d+)$/, m => `district code ${m[1]}`],

    // the district against its province
    [/^จำนวนรายการต่อคนมากกว่าค่าเฉลี่ยของ(.+) ([\d,.]+) เท่า$/, (m, t) => { const en = area(m[1], t); return en ? `Listings per person: ${m[2]} times the average of ${en}` : null; }],
    [/^จำนวนรายการต่อคนน้อยกว่าค่าเฉลี่ยของ(.+) \(([\d,.]+) เท่า\)$/, (m, t) => { const en = area(m[1], t); return en ? `Listings per person: below the average of ${en} (${m[2]} times)` : null; }],
    [/^จำนวนรายการต่อคนใกล้ค่าเฉลี่ยของ(.+)$/, (m, t) => { const en = area(m[1], t); return en ? `Listings per person: close to the average of ${en}` : null; }],

    // the key
    [/^ไม่มี(จังหวัด|อำเภอ|เขต|พื้นที่)ที่พบรายการในตัวกรองนี้$/, m => `No ${CHILD[m[1]][0]} has a listing in this filter`],
    [/^(จังหวัด|อำเภอ|เขต|พื้นที่)ที่ไม่พบรายการในตัวกรองนี้$/, m => `${capital(CHILD[m[1]][1])} with no listing in this filter`],
    [/^(จังหวัด|อำเภอ|เขต|พื้นที่)ที่ไม่มีข้อมูลประชากร จึงไม่คิดจำนวนต่อคน$/, m => `${capital(CHILD[m[1]][1])} with no population figure, so no figure per person`],
    [/^ไล่สี (\d+) ขั้นของ LDS ตามลำดับค่าของ(จังหวัด|อำเภอ|เขต|พื้นที่)ที่เทียบกัน \((\d+) ขั้นมี(?:จังหวัด|อำเภอ|เขต|พื้นที่)\)$/, m => `${m[1]} LDS colour steps in order of the values of the ${CHILD[m[2]][1]} compared (${m[3]} steps in use)`],
    [/^ไล่สี (\d+) ขั้นของ LDS ตามลำดับค่า: (.+?)( รายการต่อ 1 หมื่นคน| รายการ)?$/, m => `${m[1]} LDS colour steps in order of value: ${rampWords(m[2])}${m[3] ? (m[3].includes('ต่อ') ? ' listings per 10,000 people' : ' listings') : ''}`],
    [/^([\d,]+) (?:แขวง|ตำบล)$/, m => `${m[1]} ${one(m[1]) ? 'subdistrict' : 'subdistricts'}`],
    [/^ขั้นสี (\d+)\/(\d+)$/, m => `colour step ${m[1]}/${m[2]}`],
    [/^ระดับสี \(จำนวนรายการในช่อง ไล่ (\d+) ขั้นตามลำดับค่า\):$/, m => `Colour levels (listings in a cell, ${m[1]} steps in order of value):`],

    // filters
    [/^ค้นหา “(.*)”$/, m => `Search “${m[1]}”`],
    [/^ล้างตัวกรอง (.+)$/, (m, t) => { const what = t.text(m[1]); return what == null ? null : `Clear the filter ${what}`; }],

    // provenance
    [/^ทะเบียนวิจัยสถานที่ค้าปลีกของ CityMETER ณ (.+)$/, (m, t) => `CityMETER retail venue research register as of ${t.date(m[1])}`],
    [/^คนในทะเบียนราษฎร (.+)$/, (m, t) => `people in the civil register, ${t.date(m[1])}`],
    [/^ทะเบียนตรวจ (.+)$/, (m, t) => `checked by the register on ${t.date(m[1])}`],
  ],
};
