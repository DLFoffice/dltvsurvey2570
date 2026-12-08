/* =====================================================================
 * config.js — ตั้งค่าระบบและข้อคำถามทั้งหมดของแบบสำรวจ
 * ---------------------------------------------------------------------
 * 1) ใส่ URL ของ Google Apps Script Web App ที่ API_URL
 *    (ถ้าเว้นว่างไว้ ระบบจะทำงานใน "โหมดทดลอง" เก็บข้อมูลไว้ในเบราว์เซอร์)
 * 2) แก้ไข/เพิ่มข้อคำถามได้ใน SURVEY_STEPS ด้านล่าง
 * 3) กฎการจัดกลุ่มอยู่ใน classify.js (โรงเรียนไม่ได้เลือกกลุ่มเอง)
 * ===================================================================== */

window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxHjLx7KbP5xHHkdzINe1eFY2Qs-xMfz2dM9-IZ4j0Ndc2KlG-Q2IRtBDqlpagKV2gwJg/exec', // เช่น 'https://script.google.com/macros/s/AKfycb.../exec'
  TITLE: 'แบบสำรวจโรงเรียนที่ใช้ DLTV',
  SUBTITLE: 'มูลนิธิการศึกษาทางไกลผ่านดาวเทียม ในพระบรมราชูปถัมภ์',
  YEAR: '2569',
  VERSION: '2.0.0',
  AUTO_ADVANCE: true,              // เลือกคำตอบแล้วเลื่อนไปข้อถัดไป / ขั้นถัดไปอัตโนมัติ
  SHOW_GROUP_TO_RESPONDENT: false  // false = ไม่แสดงรหัสกลุ่มให้โรงเรียนเห็น (กันการเลือกตอบเพื่อให้ได้กลุ่มที่ต้องการ)
};

/* โครงสร้างกลุ่ม (ตามผังความคิด) — ใช้แสดงผลในแดชบอร์ด */
window.GROUPING = {
  usageTypes: {
    A: { short: 'ใช้ DLTV 100%', label: 'ใช้ DLTV 100% ทุกคาบ ทุกวิชา ทุกชั้น' },
    B: { short: 'ใช้บางส่วน', label: 'ใช้ DLTV บางคาบ บางวิชา บางชั้น' },
    C: { short: 'ใช้เป็นสื่อการเรียนรู้', label: 'ใช้ DLTV เป็นสื่อการเรียนรู้ (ครูปลายทางสอนเอง)' }
  },
  otherTypes: { N: { short: 'ไม่ได้ใช้ DLTV', label: 'ไม่ได้ใช้ DLTV (นอกกลุ่ม 84)' } },
  teacherClass: { '1': 'ครูครบชั้น', '2': 'ครูไม่ครบชั้น' },
  teacherMajor: { '1': 'ครูครบทุกวิชาเอก', '2': 'ครูไม่ครบทุกวิชาเอก' },
  locations: {
    '1': 'พื้นที่ราบ', '2': 'ภูเขา', '3': 'เกาะ หรือ stand alone พื้นที่ราบ', '4': 'พื้นที่เสี่ยงภัย',
    '5': 'พื้นที่ทุรกันดาร', '6': 'พื้นที่ชายแดน', '7': 'พื้นที่ชนกลุ่มน้อย'
  }
};

/* ตัวเลือกที่ใช้ซ้ำ */
const PROVINCES = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];

const LEVELS = ['อนุบาล 1','อนุบาล 2','อนุบาล 3','ป.1','ป.2','ป.3','ป.4','ป.5','ป.6','ม.1','ม.2','ม.3'];
const SUBJECTS = ['ภาษาไทย','คณิตศาสตร์','วิทยาศาสตร์และเทคโนโลยี','สังคมศึกษา ศาสนา และวัฒนธรรม','ประวัติศาสตร์','สุขศึกษาและพลศึกษา','ศิลปะ','การงานอาชีพ','ภาษาอังกฤษ','ปฐมวัย (อนุบาล)'];
const DLTV_SHARE = [
  { value: '100', label: 'ทุกคาบ (100%)' }, { value: '75', label: '75–99% ของคาบ' }, { value: '50', label: '50–74% ของคาบ' },
  { value: '25', label: '25–49% ของคาบ' }, { value: '1', label: '1–24% ของคาบ' }, { value: '0', label: 'ไม่ได้เรียนจาก DLTV เต็มคาบ' }
];

/* ---------------------------------------------------------------------
 * ชนิดข้อคำถาม (type)
 *  text | number | tel | email | textarea | select | radio | checkbox | cards | likert | heading
 *  gradeMatrix : ตารางรายชั้นเรียน (แถวมาจากข้อ rowsFrom)
 *  numberGrid  : ตารางกรอกจำนวน (เช่น จำนวนครูแยกวิชาเอก)
 * ตัวเลือกเสริม
 *  showIf: { questionId: ['ค่า'] }  แสดงเมื่อคำตอบตรงเงื่อนไข
 *     ใช้ค่าที่ระบบคำนวณได้ด้วย: _type (A/B/C/N) _tc _tm _loc
 *  other: true → มีช่อง "อื่น ๆ (ระบุ)"   exclusive: 'ค่า' → ตัวเลือกที่เลือกแล้วล้างข้ออื่น (เช่น "ไม่มี")
 * ------------------------------------------------------------------- */
const opt = (arr) => arr.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
const T_LIVE = { _type: ['A', 'B'] };
const T_DLTV = { _type: ['A', 'B', 'C'] };

window.SURVEY_STEPS = [
  {
    id: 'school', title: 'ข้อมูลโรงเรียน', subtitle: 'ข้อมูลพื้นฐานของโรงเรียน ผู้ตอบ และผู้รับรอง', icon: 'school',
    questions: [
      { id: 'schoolName', type: 'text', label: 'ชื่อโรงเรียน', placeholder: 'เช่น โรงเรียนบ้านดอยสูง', required: true, half: true },
      { id: 'schoolCode', type: 'text', label: 'รหัสโรงเรียน', placeholder: 'ตัวเลข 8 หรือ 10 หลัก', required: true, pattern: '^(\\d{8}|\\d{10})$', patternMsg: 'กรุณากรอกตัวเลข 8 หรือ 10 หลัก', inputmode: 'numeric', half: true, help: 'ใช้ตรวจสอบการส่งซ้ำ หากส่งใหม่ ข้อมูลเดิมจะถูกแทนที่' },
      { id: 'area', type: 'text', label: 'สำนักงานเขตพื้นที่การศึกษา', placeholder: 'เช่น สพป.เชียงใหม่ เขต 5', required: true, half: true },
      { id: 'province', type: 'select', label: 'จังหวัด', options: opt(PROVINCES), required: true, half: true },
      { id: 'district', type: 'text', label: 'อำเภอ', required: true, half: true },
      { id: 'subdistrict', type: 'text', label: 'ตำบล', half: true },
      { id: 'levels', type: 'checkbox', label: 'ระดับชั้นที่เปิดสอน', options: opt(LEVELS), required: true, compact: true, help: 'ขั้นถัดไปจะถามข้อมูลของแต่ละชั้นที่เลือก' },
      { id: 'h_respondent', type: 'heading', label: 'ข้อมูลผู้ตอบแบบสำรวจ' },
      { id: 'respondentName', type: 'text', label: 'ชื่อ–นามสกุลผู้ตอบ', required: true, half: true },
      { id: 'respondentRole', type: 'select', label: 'ตำแหน่ง', options: opt(['ผู้อำนวยการโรงเรียน','รองผู้อำนวยการ','ครูผู้รับผิดชอบ DLTV','ครู','ครูอัตราจ้าง','อื่น ๆ']), required: true, half: true },
      { id: 'phone', type: 'tel', label: 'เบอร์โทรศัพท์', placeholder: '08x-xxx-xxxx', required: true, pattern: '^0\\d{8,9}$', patternMsg: 'กรุณากรอกเบอร์โทร 9–10 หลัก ขึ้นต้นด้วย 0', inputmode: 'tel', half: true },
      { id: 'email', type: 'email', label: 'อีเมล', placeholder: 'name@example.com', half: true },
      { id: 'h_certifier', type: 'heading', label: 'ผู้รับรองข้อมูล', help: 'ผู้อำนวยการโรงเรียน หรือผู้ปฏิบัติหน้าที่แทน ชื่อจะปรากฏในเอกสารยืนยัน (PDF) สำหรับลงนาม' },
      { id: 'certifierName', type: 'text', label: 'ชื่อ–นามสกุลผู้รับรอง', placeholder: 'เช่น นายสมศักดิ์ รักเรียน', required: true },
      { id: 'certifierPosition', type: 'radio', label: 'ตำแหน่งผู้รับรอง', required: true, other: true,
        options: opt(['ผู้อำนวยการโรงเรียน','รักษาการในตำแหน่งผู้อำนวยการโรงเรียน','รองผู้อำนวยการโรงเรียน ปฏิบัติหน้าที่แทน','ครู ปฏิบัติหน้าที่ผู้อำนวยการโรงเรียน']) }
    ]
  },
  {
    id: 'classes', title: 'ชั้นเรียนและการใช้ DLTV', subtitle: 'ข้อมูลจริงของแต่ละชั้นที่เปิดสอนในปีการศึกษานี้', icon: 'tv',
    questions: [
      {
        id: 'grades', type: 'gradeMatrix', rowsFrom: 'levels', label: 'ข้อมูลรายชั้นเรียน', required: true,
        help: '“เรียนจาก DLTV เต็มคาบ” หมายถึง เปิดการออกอากาศหรือคลิปของครูต้นทางให้นักเรียนเรียนตลอดคาบ โดยครูต้นทางเป็นผู้สอนหลัก',
        cols: [
          { id: 'students', type: 'number', label: 'นักเรียน (คน)', min: 0, required: true },
          { id: 'rooms', type: 'number', label: 'จำนวนห้อง', min: 1, required: true, default: '1' },
          { id: 'dltv', type: 'select', label: 'สัดส่วนคาบที่เรียนจาก DLTV เต็มคาบ', options: DLTV_SHARE, required: true, wide: true },
          { id: 'combined', type: 'toggle', label: 'เรียนรวมกับชั้นอื่น (ควบชั้น)' },
          { id: 'materials', type: 'toggle', label: 'ครูนำสื่อ DLTV ไปประกอบการสอนเอง' }
        ]
      }
    ]
  },
  {
    id: 'teachers', title: 'บุคลากรครู', subtitle: 'จำนวนครูผู้สอนจริงในปีการศึกษานี้', icon: 'users',
    questions: [
      {
        id: 'majors', type: 'numberGrid', label: 'จำนวนครูผู้สอน แยกตามวิชาเอกที่จบ', required: true, minTotal: 1, totalLabel: 'ครูผู้สอนทั้งหมด',
        help: 'นับเฉพาะครูที่สอนจริง (รวมพนักงานราชการและครูอัตราจ้าง) ไม่รวมผู้บริหาร · นับครู 1 คนต่อวิชาเอกหลัก 1 วิชา',
        rows: [
          { id: 'early', label: 'ปฐมวัย' }, { id: 'thai', label: 'ภาษาไทย' }, { id: 'math', label: 'คณิตศาสตร์' },
          { id: 'science', label: 'วิทยาศาสตร์ / คอมพิวเตอร์ / เทคโนโลยี' }, { id: 'social', label: 'สังคมศึกษา' },
          { id: 'health', label: 'สุขศึกษาและพลศึกษา' }, { id: 'art', label: 'ศิลปะ / ดนตรี / นาฏศิลป์' },
          { id: 'career', label: 'การงานอาชีพ / เกษตร' }, { id: 'english', label: 'ภาษาอังกฤษ' },
          { id: 'other', label: 'สาขาอื่น ๆ (ไม่ตรงกลุ่มสาระ)' }
        ]
      },
      { id: 'contractTeachers', type: 'number', label: 'ในจำนวนนี้ เป็นครูอัตราจ้าง / ครูจ้างสอน (คน)', min: 0, required: true, half: true },
      { id: 'adminTeaches', type: 'radio', label: 'ผู้บริหารร่วมสอนด้วยหรือไม่', required: true, options: opt(['ไม่ได้สอน','สอนบางวิชา','สอนประจำชั้น']) },
      { id: 'outOfField', type: 'radio', label: 'ครูต้องสอนวิชาที่ไม่ตรงวิชาเอกหรือไม่', required: true, options: opt(['ไม่มี','มีบางคน','มีเกือบทุกคน']) }
    ]
  },
  {
    id: 'area', title: 'ที่ตั้งและสภาพพื้นที่', subtitle: 'ข้อมูลข้อเท็จจริงเกี่ยวกับที่ตั้งและการเดินทาง', icon: 'map',
    questions: [
      {
        id: 'terrain', type: 'cards', layout: 'grid', label: 'สภาพภูมิประเทศที่ตั้งโรงเรียน', required: true,
        options: [
          { value: 'flat', icon: 'plain', label: 'พื้นที่ราบ', desc: 'มีชุมชน/โรงเรียนอื่นใกล้เคียง' },
          { value: 'standalone', icon: 'school', label: 'ราบ แต่ตั้งโดดเดี่ยว', desc: 'stand alone ห่างชุมชน/โรงเรียนอื่น' },
          { value: 'mountain', icon: 'mountain', label: 'ภูเขา / พื้นที่สูง' },
          { value: 'island', icon: 'island', label: 'เกาะ' }
        ]
      },
      { id: 'distanceKm', type: 'number', label: 'ระยะทางจากโรงเรียนถึงตัวอำเภอ (กม.)', min: 0, required: true, half: true },
      { id: 'travelTime', type: 'radio', label: 'เวลาเดินทางจากโรงเรียนถึงตัวอำเภอ (ฤดูปกติ)', required: true,
        options: [{ value: 'lt30', label: 'น้อยกว่า 30 นาที' }, { value: '30to60', label: '30 นาที – 1 ชั่วโมง' }, { value: '60to120', label: '1–2 ชั่วโมง' }, { value: 'gt120', label: 'มากกว่า 2 ชั่วโมง' }] },
      { id: 'roadRain', type: 'radio', label: 'สภาพการเดินทางในฤดูฝน', required: true,
        options: [{ value: 'normal', label: 'เข้าออกได้ตามปกติ' }, { value: 'hard', label: 'เดินทางลำบาก (ทางดิน ลื่น ต้องใช้เวลามากขึ้น)' }, { value: 'cut', label: 'บางช่วงเข้าออกไม่ได้' }] },
      { id: 'electricity', type: 'radio', label: 'ระบบไฟฟ้าของโรงเรียน', required: true,
        options: [{ value: 'grid', label: 'ไฟฟ้าจากการไฟฟ้า ใช้ได้ปกติ' }, { value: 'grid_unstable', label: 'ไฟฟ้าจากการไฟฟ้า แต่ดับบ่อย' }, { value: 'alt', label: 'โซลาร์เซลล์ / ไฟฟ้าทางเลือกเท่านั้น' }, { value: 'none', label: 'ไม่มีไฟฟ้า' }] },
      { id: 'borderDist', type: 'radio', label: 'ระยะห่างจากแนวชายแดนประเทศเพื่อนบ้าน (โดยประมาณ)', required: true,
        options: [{ value: 'le5', label: 'ไม่เกิน 5 กม.' }, { value: '6to20', label: '6–20 กม.' }, { value: '21to50', label: '21–50 กม.' }, { value: 'gt50', label: 'มากกว่า 50 กม. / ไม่ใช่พื้นที่ชายแดน' }] },
      { id: 'ethnicPct', type: 'number', label: 'ร้อยละของนักเรียนที่เป็นกลุ่มชาติพันธุ์ หรือใช้ภาษาแม่ที่ไม่ใช่ภาษาไทย (%)', min: 0, max: 100, required: true, half: true },
      { id: 'ethnicGroups', type: 'text', label: 'กลุ่มชาติพันธุ์ / ภาษาแม่ที่พบ (ถ้ามี)', placeholder: 'เช่น กะเหรี่ยง ม้ง มลายู', half: true },
      { id: 'hazards', type: 'checkbox', label: 'ภัยหรือสถานการณ์ที่กระทบโรงเรียนในปีที่ผ่านมา', required: true, exclusive: 'none',
        options: [{ value: 'flood', label: 'น้ำท่วม' }, { value: 'landslide', label: 'ดินโคลนถล่ม' }, { value: 'storm', label: 'วาตภัย / พายุ' }, { value: 'fire', label: 'ไฟป่า / หมอกควัน' }, { value: 'unrest', label: 'สถานการณ์ความไม่สงบ / ความมั่นคง' }, { value: 'none', label: 'ไม่มี' }] },
      { id: 'closureDays', type: 'number', label: 'ปีการศึกษาที่ผ่านมา ต้องปิดเรียนเพราะภัยธรรมชาติข้างต้นรวมกี่วัน', min: 0, required: true, half: true, showIf: { hazards: ['flood', 'landslide', 'storm', 'fire'] } }
    ]
  },
  {
    id: 'teaching', title: 'การจัดการเรียนการสอน', subtitle: 'รูปแบบ วิธีการสอน และการจัดการชั้นเรียนของโรงเรียน', icon: 'play',
    questions: [
      { id: 'h_org', type: 'heading', label: 'รูปแบบการจัดชั้นเรียนและวิธีการสอน' },
      { id: 'classOrg', type: 'checkbox', label: 'การจัดชั้นเรียนที่ใช้อยู่', required: true, other: true,
        options: opt(['แยกชั้น 1 ห้อง 1 ชั้น','สอนควบ 2 ชั้นในห้องเดียว','สอนควบ 3 ชั้นขึ้นไปในห้องเดียว','คละชั้นเฉพาะบางวิชา (เช่น พละ ศิลปะ)','จัดกลุ่มตามระดับความสามารถ']) },
      { id: 'teachingMethods', type: 'checkbox', label: 'วิธีการสอนที่ครูในโรงเรียนใช้บ่อย', required: true, other: true,
        options: opt(['บรรยาย / อธิบาย','สาธิต / ทดลอง','กิจกรรมกลุ่ม / Active Learning','โครงงาน / ปัญหาเป็นฐาน','เพื่อนช่วยเพื่อน / พี่สอนน้อง','สอนเสริมรายบุคคล','ใช้แท็บเล็ต / สื่อดิจิทัล','ใบงาน / แบบฝึกหัด','เรียนรู้จากชุมชน / ภูมิปัญญาท้องถิ่น','ใช้ภาษาแม่ช่วยสอน (ทวิภาษา)']) },
      { id: 'assessment', type: 'checkbox', label: 'วิธีวัดและประเมินผลที่ใช้', required: true, other: true,
        options: opt(['ใบงาน / แบบฝึกจาก DLTV','แบบทดสอบที่ครูสร้างเอง','ชิ้นงาน / โครงงาน','สังเกตพฤติกรรม','แบบทดสอบออนไลน์']) },
      { id: 'helpers', type: 'checkbox', label: 'ผู้ที่ช่วยจัดการเรียนการสอนนอกจากครู', required: true, exclusive: 'ไม่มี',
        options: opt(['ผู้ปกครอง / อาสาสมัครในชุมชน','นักเรียนรุ่นพี่ / พี่เลี้ยง','นักศึกษาฝึกสอน','เจ้าหน้าที่ / ภารโรง','ไม่มี']) },
      { id: 'remedial', type: 'radio', label: 'การสอนซ่อมเสริมนักเรียนที่เรียนไม่ทัน', required: true, options: opt(['ทุกวัน','2–3 ครั้งต่อสัปดาห์','นาน ๆ ครั้ง','ไม่มี']) },

      // ---- A, B: เรียนจาก DLTV เต็มคาบ ----
      { id: 'h_live', type: 'heading', label: 'การจัดการเรียนเมื่อนักเรียนเรียนจาก DLTV เต็มคาบ', showIf: T_LIVE },
      { id: 'live_before', type: 'checkbox', label: 'ก่อนเริ่มคาบ ครูปลายทางทำอะไรบ้าง', required: true, other: true, showIf: T_LIVE,
        options: opt(['ศึกษาแผนการสอน/เนื้อหาล่วงหน้า','เตรียมใบงานและอุปกรณ์กิจกรรม','ตรวจสอบอุปกรณ์และสัญญาณ','ทบทวนบทเรียนเดิมกับนักเรียน','ไม่ได้เตรียมการ']) },
      { id: 'live_during', type: 'checkbox', label: 'ระหว่างออกอากาศ ครูปลายทางทำอะไรบ้าง', required: true, other: true, showIf: T_LIVE,
        options: opt(['กำกับดูแลความเรียบร้อย','หยุด/ย้อนคลิปเพื่ออธิบายเพิ่ม','ทำกิจกรรมตามครูต้นทาง','ช่วยนักเรียนเป็นรายบุคคล','แปล/อธิบายด้วยภาษาถิ่น','ดูแลหลายชั้นพร้อมกัน']) },
      { id: 'live_after', type: 'checkbox', label: 'หลังจบคาบ ครูปลายทางทำอะไรบ้าง', required: true, other: true, showIf: T_LIVE,
        options: opt(['ทบทวน/สรุปบทเรียน','ตรวจใบงาน/แบบฝึกหัด','สอนซ่อมเสริมนักเรียนที่ไม่เข้าใจ','มอบหมายการบ้าน','ไม่ได้ดำเนินการต่อ']) },
      { id: 'live_multigrade', type: 'radio', label: 'เมื่อหลายชั้นต้องเรียนจาก DLTV พร้อมกัน จัดการอย่างไร', required: true, other: true, showIf: T_LIVE,
        options: opt(['แยกห้อง ห้องละ 1 จอ','ห้องเดียวหลายจอ ใช้หูฟัง','ชั้นหนึ่งดูสด อีกชั้นดูย้อนหลัง','สลับเวลาเรียนของแต่ละชั้น','ไม่มีกรณีนี้']) },
      { id: 'live_schedule', type: 'radio', label: 'ตารางเรียนตรงกับเวลาออกอากาศหรือไม่', required: true, showIf: T_LIVE,
        options: opt(['ตรงทั้งหมด ดูสดตามเวลา','ส่วนใหญ่ดูสด บางวิชาดูย้อนหลัง','ดูย้อนหลังเป็นส่วนใหญ่']) },

      // ---- B: แบ่งการสอน ----
      { id: 'h_B', type: 'heading', label: 'การแบ่งการสอนระหว่าง DLTV กับครูในโรงเรียน', showIf: { _type: ['B'] } },
      { id: 'B_subjectsDLTV', type: 'checkbox', label: 'วิชาที่ให้นักเรียนเรียนจาก DLTV เต็มคาบ', required: true, compact: true, showIf: { _type: ['B'] }, options: opt(SUBJECTS) },
      { id: 'B_subjectsTeacher', type: 'checkbox', label: 'วิชาที่ครูในโรงเรียนสอนเอง', required: true, compact: true, showIf: { _type: ['B'] }, options: opt(SUBJECTS) },
      { id: 'B_criteria', type: 'checkbox', label: 'เกณฑ์ที่ใช้ตัดสินว่าวิชาใดเรียนจาก DLTV', required: true, other: true, showIf: { _type: ['B'] },
        options: opt(['ไม่มีครูตรงวิชาเอก','ครูไม่พอต้องสอนควบชั้น','เนื้อหายาก ครูต้นทางสอนได้ดีกว่า','เวลาออกอากาศตรงกับตาราง','ครูต้องการเวลาทำงานอื่น']) },

      // ---- C: ใช้สื่อประกอบการสอน ----
      { id: 'h_C', type: 'heading', label: 'การนำสื่อ DLTV ไปประกอบการสอน', showIf: { _type: ['C'] } },
      { id: 'C_materials', type: 'checkbox', label: 'สื่อที่นำไปใช้', required: true, other: true, showIf: { _type: ['C'] },
        options: opt(['บางช่วงของคลิปการสอน','ใบงาน','ใบความรู้','แบบฝึกหัด','สไลด์ของครูต้นทาง','แผนการจัดการเรียนรู้','แบบทดสอบ']) },
      { id: 'C_steps', type: 'checkbox', label: 'ขั้นการสอนที่ใช้คลิป DLTV', required: true, showIf: { _type: ['C'] },
        options: opt(['ขั้นนำเข้าสู่บทเรียน','ขั้นสอน/อธิบายเนื้อหา','ขั้นกิจกรรม/ทดลอง','ขั้นสรุป','ขั้นประเมินผล','ไม่ได้ใช้คลิป']) },
      { id: 'C_adapt', type: 'checkbox', label: 'ครูปรับสื่อ DLTV ก่อนใช้อย่างไร', required: true, other: true, showIf: { _type: ['C'] },
        options: opt(['ใช้ตามต้นฉบับ','ตัด/ย่อคลิปให้สั้นลง','อธิบายเพิ่มด้วยภาษาถิ่น','ปรับใบงานให้ง่ายหรือยากขึ้น','ผสมกับสื่อที่ครูทำเอง']) },
      { id: 'C_subjects', type: 'checkbox', label: 'วิชาที่ใช้สื่อ DLTV', required: true, compact: true, showIf: { _type: ['C'] }, options: opt(SUBJECTS) },
      { id: 'C_freq', type: 'radio', label: 'ความถี่ในการใช้สื่อ DLTV', required: true, showIf: { _type: ['C'] },
        options: opt(['ทุกวัน','3–4 วัน/สัปดาห์','1–2 วัน/สัปดาห์','นาน ๆ ครั้ง']) },

      // ---- N: ไม่ได้ใช้ ----
      { id: 'h_N', type: 'heading', label: 'การจัดการเรียนการสอนโดยไม่ใช้ DLTV', showIf: { _type: ['N'] } },
      { id: 'N_reason', type: 'checkbox', label: 'เหตุผลที่ไม่ได้ใช้ DLTV', required: true, other: true, showIf: { _type: ['N'] },
        options: opt(['ไม่มีอุปกรณ์รับชม','สัญญาณ/อินเทอร์เน็ตไม่พร้อม','ครูครบ สอนเองได้','เนื้อหาไม่ตรงกับบริบท','ไม่ทราบวิธีใช้']) },
      { id: 'N_interest', type: 'radio', label: 'สนใจนำ DLTV มาใช้หรือไม่', required: true, showIf: { _type: ['N'] }, options: opt(['สนใจ','อาจจะ','ไม่สนใจ']) },

      // ---- ความพร้อม ----
      { id: 'h_infra', type: 'heading', label: 'ความพร้อมในการใช้ DLTV', showIf: T_DLTV },
      { id: 'channels', type: 'checkbox', label: 'ช่องทางที่ใช้รับชม DLTV', required: true, other: true, showIf: T_DLTV,
        options: opt(['ทีวีผ่านจานดาวเทียม','เว็บไซต์ dltv.ac.th','แอปพลิเคชัน DLTV','YouTube','ดาวน์โหลดไฟล์ไว้ล่วงหน้า']) },
      { id: 'internet', type: 'radio', label: 'สภาพอินเทอร์เน็ตของโรงเรียน', required: true, options: opt(['ไม่มีอินเทอร์เน็ต','มี แต่ไม่เสถียร','มี และใช้งานได้ดี']) },
      { id: 'equipment', type: 'radio', label: 'ความพร้อมของอุปกรณ์รับชม (ทีวี / จาน / กล่อง)', required: true, showIf: T_DLTV,
        options: opt(['พร้อมครบทุกห้องเรียน','มีแต่ไม่ครบทุกห้อง','มีแต่ชำรุดบางส่วน','ไม่พร้อมใช้งาน']) },
      { id: 'dayStory', type: 'textarea', label: 'เล่าตัวอย่างการจัดการเรียนการสอนใน 1 วันของโรงเรียน (ไม่บังคับ)', placeholder: 'เช่น 08.30 ป.1–2 เรียนภาษาไทยจาก DLTV ห้องเดียวกัน ครูสมศรีดูแล…' }
    ]
  },
  {
    id: 'opinion', title: 'ความคิดเห็น', subtitle: 'ความพึงพอใจ ปัญหา และข้อเสนอแนะ', icon: 'chat',
    questions: [
      {
        id: 'satisfaction', type: 'likert', label: 'ระดับความพึงพอใจต่อ DLTV', required: true, showIf: T_DLTV,
        scale: ['น้อยที่สุด', 'น้อย', 'ปานกลาง', 'มาก', 'มากที่สุด'],
        rows: [
          { id: 'quality', label: 'คุณภาพภาพและเสียงของการออกอากาศ' },
          { id: 'curriculum', label: 'ความสอดคล้องของเนื้อหากับหลักสูตร' },
          { id: 'pace', label: 'ความเหมาะสมของจังหวะ/ความเร็วในการสอน' },
          { id: 'engaging', label: 'ความน่าสนใจของสื่อและกิจกรรม' },
          { id: 'access', label: 'ความสะดวกในการเข้าถึงใบงานและแผนการสอน' },
          { id: 'outcome', label: 'ผลต่อผลสัมฤทธิ์ทางการเรียนของนักเรียน' },
          { id: 'overall', label: 'ความพึงพอใจโดยรวม' }
        ]
      },
      { id: 'problems', type: 'checkbox', label: 'ปัญหาที่พบในการจัดการเรียนการสอน', required: true, other: true, exclusive: 'ไม่พบปัญหา',
        options: opt(['สัญญาณขาดหาย/ไม่ชัด','ไฟฟ้าดับบ่อย','อุปกรณ์ชำรุด','อินเทอร์เน็ตไม่เสถียร','การสอนเร็วเกินไป','ตารางออกอากาศไม่ตรงกับโรงเรียน','นักเรียนขาดสมาธิ','ครูไม่พอดูแลหลายชั้น','ขาดงบประมาณซ่อมบำรุง','ไม่พบปัญหา']) },
      { id: 'needs', type: 'checkbox', label: 'สิ่งที่โรงเรียนต้องการได้รับการสนับสนุน', other: true,
        options: opt(['อุปกรณ์รับชม (ทีวี/จาน/กล่อง)','อินเทอร์เน็ต','การอบรมครูปลายทาง','คู่มือการสอนควบชั้นด้วย DLTV','สื่อแบบออฟไลน์ (USB/ไฟล์)','งบประมาณซ่อมบำรุง']) },
      { id: 'suggestion', type: 'textarea', label: 'ข้อเสนอแนะเพิ่มเติม', placeholder: 'พิมพ์ข้อเสนอแนะ หรือเรื่องที่อยากให้ DLTV พัฒนา' }
    ]
  }
];
