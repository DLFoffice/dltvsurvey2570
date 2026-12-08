/* =====================================================================
 * config.js — ตั้งค่าระบบและข้อคำถามทั้งหมดของแบบสำรวจ
 * ---------------------------------------------------------------------
 * 1) ใส่ URL ของ Google Apps Script Web App ที่ API_URL
 *    (ถ้าเว้นว่างไว้ ระบบจะทำงานใน "โหมดทดลอง" เก็บข้อมูลไว้ในเบราว์เซอร์)
 * 2) แก้ไข/เพิ่มข้อคำถามได้ใน SURVEY_STEPS ด้านล่าง โดยไม่ต้องแตะโค้ดส่วนอื่น
 * ===================================================================== */

window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxHjLx7KbP5xHHkdzINe1eFY2Qs-xMfz2dM9-IZ4j0Ndc2KlG-Q2IRtBDqlpagKV2gwJg/exec', // เช่น 'https://script.google.com/macros/s/AKfycb.../exec'
  TITLE: 'แบบสำรวจโรงเรียนที่ใช้ DLTV',
  SUBTITLE: 'มูลนิธิการศึกษาทางไกลผ่านดาวเทียม ในพระบรมราชูปถัมภ์',
  YEAR: '2569',
  VERSION: '1.1.0',
  AUTO_ADVANCE: true // เลือกคำตอบแล้วเลื่อนไปข้อถัดไป / ขั้นถัดไปอัตโนมัติ
};

/* ---------------------------------------------------------------------
 * โครงสร้างการจัดกลุ่ม (ตามผังความคิด)
 *   ประเภท (A/B/C) × ลักษณะครู (1.1, 1.2, 2.1, 2.2) × ที่ตั้ง (1–7) = 84 กลุ่มย่อย
 *   รหัสกลุ่ม เช่น  A-1.2.3
 * ------------------------------------------------------------------- */
window.GROUPING = {
  usageTypes: {
    A: { short: 'ใช้ DLTV 100%', label: 'ใช้ DLTV 100% ทุกคาบ ทุกวิชา ทุกชั้น' },
    B: { short: 'ใช้บางส่วน', label: 'ใช้ DLTV บางคาบ บางวิชา บางชั้น' },
    C: { short: 'ใช้เป็นสื่อการเรียนรู้', label: 'ใช้ DLTV เป็นสื่อการเรียนรู้ (ครูปลายทางสอนเอง)' }
  },
  teacherClass: { '1': 'ครูครบชั้น', '2': 'ครูไม่ครบชั้น' },
  teacherMajor: { '1': 'ครูครบทุกวิชาเอก', '2': 'ครูไม่ครบทุกวิชาเอก' },
  locations: {
    '1': 'พื้นที่ราบ',
    '2': 'ภูเขา',
    '3': 'เกาะ หรือ stand alone พื้นที่ราบ',
    '4': 'พื้นที่เสี่ยงภัย',
    '5': 'พื้นที่ทุรกันดาร',
    '6': 'พื้นที่ชายแดน',
    '7': 'พื้นที่ชนกลุ่มน้อย'
  }
};

/* ---------------------------------------------------------------------
 * ตัวเลือกที่ใช้ซ้ำ
 * ------------------------------------------------------------------- */
const PROVINCES = ['กรุงเทพมหานคร','กระบี่','กาญจนบุรี','กาฬสินธุ์','กำแพงเพชร','ขอนแก่น','จันทบุรี','ฉะเชิงเทรา','ชลบุรี','ชัยนาท','ชัยภูมิ','ชุมพร','เชียงราย','เชียงใหม่','ตรัง','ตราด','ตาก','นครนายก','นครปฐม','นครพนม','นครราชสีมา','นครศรีธรรมราช','นครสวรรค์','นนทบุรี','นราธิวาส','น่าน','บึงกาฬ','บุรีรัมย์','ปทุมธานี','ประจวบคีรีขันธ์','ปราจีนบุรี','ปัตตานี','พระนครศรีอยุธยา','พะเยา','พังงา','พัทลุง','พิจิตร','พิษณุโลก','เพชรบุรี','เพชรบูรณ์','แพร่','ภูเก็ต','มหาสารคาม','มุกดาหาร','แม่ฮ่องสอน','ยโสธร','ยะลา','ร้อยเอ็ด','ระนอง','ระยอง','ราชบุรี','ลพบุรี','ลำปาง','ลำพูน','เลย','ศรีสะเกษ','สกลนคร','สงขลา','สตูล','สมุทรปราการ','สมุทรสงคราม','สมุทรสาคร','สระแก้ว','สระบุรี','สิงห์บุรี','สุโขทัย','สุพรรณบุรี','สุราษฎร์ธานี','สุรินทร์','หนองคาย','หนองบัวลำภู','อ่างทอง','อำนาจเจริญ','อุดรธานี','อุตรดิตถ์','อุทัยธานี','อุบลราชธานี'];

const LEVELS = ['อนุบาล 1','อนุบาล 2','อนุบาล 3','ป.1','ป.2','ป.3','ป.4','ป.5','ป.6','ม.1','ม.2','ม.3'];

const SUBJECTS = ['ภาษาไทย','คณิตศาสตร์','วิทยาศาสตร์และเทคโนโลยี','สังคมศึกษา ศาสนา และวัฒนธรรม','ประวัติศาสตร์','สุขศึกษาและพลศึกษา','ศิลปะ','การงานอาชีพ','ภาษาอังกฤษ','กิจกรรมพัฒนาผู้เรียน'];

const MAJORS = ['ปฐมวัย','ภาษาไทย','คณิตศาสตร์','วิทยาศาสตร์','คอมพิวเตอร์/เทคโนโลยี','สังคมศึกษา','สุขศึกษาและพลศึกษา','ศิลปะ/ดนตรี','การงานอาชีพ','ภาษาอังกฤษ'];

/* ---------------------------------------------------------------------
 * ข้อคำถาม
 *  type: text | number | tel | email | textarea | select | radio | checkbox | cards | likert | heading (หัวข้อย่อย)
 *  showIf: { questionId: ['ค่า1','ค่า2'] }  → แสดงเมื่อคำตอบตรงกับค่าใดค่าหนึ่ง (ทุกเงื่อนไขต้องเป็นจริง)
 *  stepShowIf: เงื่อนไขระดับขั้นตอน
 *  other: true → มีช่อง "อื่น ๆ (ระบุ)"
 *  optionsFrom: 'questionId' → ใช้คำตอบของข้อนั้นเป็นตัวเลือก
 *  role: ใช้กับข้อจัดกลุ่ม (usageType, teacherClass, teacherMajor, location)
 * ------------------------------------------------------------------- */
const opt = (arr) => arr.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));

window.SURVEY_STEPS = [
  {
    id: 'school',
    title: 'ข้อมูลโรงเรียน',
    subtitle: 'ข้อมูลพื้นฐานของโรงเรียนและผู้ตอบแบบสำรวจ',
    icon: 'school',
    questions: [
      { id: 'schoolName', type: 'text', label: 'ชื่อโรงเรียน', placeholder: 'เช่น โรงเรียนบ้านดอยสูง', required: true, half: true },
      { id: 'schoolCode', type: 'text', label: 'รหัสโรงเรียน', placeholder: 'ตัวเลข 8 หรือ 10 หลัก', required: true, pattern: '^(\\d{8}|\\d{10})$', patternMsg: 'กรุณากรอกตัวเลข 8 หรือ 10 หลัก', inputmode: 'numeric', half: true, help: 'ใช้ตรวจสอบการส่งซ้ำ หากส่งใหม่ ข้อมูลเดิมจะถูกแทนที่' },
      { id: 'area', type: 'text', label: 'สำนักงานเขตพื้นที่การศึกษา', placeholder: 'เช่น สพป.เชียงใหม่ เขต 5', required: true, half: true },
      { id: 'province', type: 'select', label: 'จังหวัด', options: opt(PROVINCES), required: true, half: true },
      { id: 'district', type: 'text', label: 'อำเภอ', placeholder: 'อำเภอ', required: true, half: true },
      { id: 'subdistrict', type: 'text', label: 'ตำบล', placeholder: 'ตำบล', half: true },
      { id: 'levels', type: 'checkbox', label: 'ระดับชั้นที่เปิดสอน', options: opt(LEVELS), required: true, compact: true },
      { id: 'students', type: 'number', label: 'จำนวนนักเรียนทั้งหมด (คน)', min: 0, required: true, third: true },
      { id: 'teachers', type: 'number', label: 'จำนวนครูทั้งหมด (คน)', min: 0, required: true, third: true, help: 'รวมครูอัตราจ้าง' },
      { id: 'classrooms', type: 'number', label: 'จำนวนห้องเรียน (ห้อง)', min: 0, required: true, third: true },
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
    id: 'usage',
    title: 'ลักษณะการใช้ DLTV',
    subtitle: 'เลือกข้อที่ตรงกับการใช้ DLTV ของโรงเรียนมากที่สุด',
    icon: 'tv',
    questions: [
      {
        id: 'usageType', role: 'usageType', type: 'cards', label: 'โรงเรียนใช้ DLTV ในลักษณะใด', required: true, layout: 'stack',
        options: [
          { value: 'A', badge: 'A', label: 'ใช้ DLTV 100%', desc: 'ใช้ทุกคาบ ทุกวิชา ทุกชั้น นักเรียนเรียนกับครูต้นทางผ่าน DLTV เป็นหลัก' },
          { value: 'B', badge: 'B', label: 'ใช้ DLTV บางส่วน', desc: 'ใช้บางคาบ บางวิชา หรือบางชั้น สลับกับครูในโรงเรียนสอนเอง' },
          { value: 'C', badge: 'C', label: 'ใช้ DLTV เป็นสื่อการเรียนรู้', desc: 'ครูปลายทางสอนเอง โดยเลือกบางขั้นการสอนจากเทป หรือนำใบงาน/ใบความรู้/แบบฝึกหัด/สไลด์ของครูต้นทางไปประกอบการสอน' }
        ]
      }
    ]
  },
  {
    id: 'teacher',
    title: 'ลักษณะครู',
    subtitle: 'สภาพอัตรากำลังครูของโรงเรียนในปัจจุบัน',
    icon: 'users',
    questions: [
      {
        id: 'teacherClass', role: 'teacherClass', type: 'cards', label: 'ครูครบชั้นหรือไม่', required: true,
        options: [
          { value: '1', badge: '1', label: 'ครูครบชั้น', desc: 'มีครูประจำชั้นครบทุกชั้นเรียน' },
          { value: '2', badge: '2', label: 'ครูไม่ครบชั้น', desc: 'มีครูน้อยกว่าจำนวนชั้นเรียน ต้องสอนควบชั้น' }
        ]
      },
      {
        id: 'teacherMajor', role: 'teacherMajor', type: 'cards', label: 'ครูครบทุกวิชาเอกหรือไม่', required: true,
        options: [
          { value: '1', badge: '.1', label: 'ครูครบทุกวิชาเอก', desc: 'มีครูตรงวิชาเอกครบทุกกลุ่มสาระ' },
          { value: '2', badge: '.2', label: 'ครูไม่ครบทุกวิชาเอก', desc: 'ขาดครูตรงวิชาเอกในบางกลุ่มสาระ' }
        ]
      },
      { id: 'classesWithoutTeacher', type: 'number', label: 'จำนวนชั้นเรียนที่ไม่มีครูประจำชั้น (ชั้น)', min: 1, required: true, showIf: { teacherClass: ['2'] }, half: true },
      { id: 'combinedTeaching', type: 'radio', label: 'ลักษณะการสอนควบชั้น', options: opt(['ควบ 2 ชั้น','ควบ 3 ชั้น','ควบมากกว่า 3 ชั้น','ไม่มีการควบชั้น (ใช้ DLTV แทน)']), required: true, showIf: { teacherClass: ['2'] } },
      { id: 'missingMajors', type: 'checkbox', label: 'วิชาเอกที่ยังขาดครู', options: opt(MAJORS), other: true, required: true, compact: true, showIf: { teacherMajor: ['2'] } }
    ]
  },
  {
    id: 'location',
    title: 'ลักษณะที่ตั้ง',
    subtitle: 'สภาพพื้นที่ที่ตั้งของโรงเรียน',
    icon: 'map',
    questions: [
      {
        id: 'location', role: 'location', type: 'cards', label: 'ที่ตั้งของโรงเรียนตรงกับลักษณะใดมากที่สุด', required: true, layout: 'grid', help: 'เลือกลักษณะหลักเพียง 1 ข้อ (ใช้จัดกลุ่ม)',
        options: [
          { value: '1', icon: 'plain', label: 'พื้นที่ราบ' },
          { value: '2', icon: 'mountain', label: 'ภูเขา' },
          { value: '3', icon: 'island', label: 'เกาะ หรือ stand alone พื้นที่ราบ' },
          { value: '4', icon: 'alert', label: 'พื้นที่เสี่ยงภัย' },
          { value: '5', icon: 'road', label: 'พื้นที่ทุรกันดาร' },
          { value: '6', icon: 'flag', label: 'พื้นที่ชายแดน' },
          { value: '7', icon: 'people', label: 'พื้นที่ชนกลุ่มน้อย' }
        ]
      },
      { id: 'locationOther', type: 'checkbox', label: 'ลักษณะอื่นที่เกี่ยวข้องด้วย (ถ้ามี)', optionsFromGrouping: 'locations', excludeAnswer: 'location', compact: true, help: 'เลือกได้มากกว่า 1 ข้อ' },
      { id: 'travelTime', type: 'radio', label: 'ระยะเวลาเดินทางจากโรงเรียนถึงตัวอำเภอ', options: opt(['น้อยกว่า 30 นาที','30 นาที – 1 ชั่วโมง','1–2 ชั่วโมง','มากกว่า 2 ชั่วโมง']), required: true },
      { id: 'electricity', type: 'radio', label: 'ระบบไฟฟ้าของโรงเรียน', options: opt(['ไฟฟ้าจากการไฟฟ้า ใช้ได้ปกติ','ไฟฟ้าจากการไฟฟ้า แต่ดับบ่อย','โซลาร์เซลล์/ไฟฟ้าทางเลือก','ไม่มีไฟฟ้า']), required: true }
    ]
  },
  {
    id: 'dltvUse',
    title: 'การใช้ DLTV',
    subtitle: 'ข้อมูลการใช้งานตามประเภทของโรงเรียน',
    icon: 'play',
    questions: [
      { id: 'channels', type: 'checkbox', label: 'ช่องทางที่ใช้รับชม DLTV', options: opt(['ทีวีผ่านจานดาวเทียม','เว็บไซต์ dltv.ac.th','แอปพลิเคชัน DLTV','YouTube','ดาวน์โหลดไฟล์ไว้ล่วงหน้า']), other: true, required: true },
      { id: 'internet', type: 'radio', label: 'สภาพอินเทอร์เน็ตของโรงเรียน', options: opt(['ไม่มีอินเทอร์เน็ต','มี แต่ไม่เสถียร','มี และใช้งานได้ดี']), required: true },
      { id: 'equipment', type: 'radio', label: 'ความพร้อมของอุปกรณ์รับชม (ทีวี / จาน / กล่องรับสัญญาณ)', options: opt(['พร้อมครบทุกห้องเรียน','มีแต่ไม่ครบทุกห้อง','มีแต่ชำรุดบางส่วน','ไม่พร้อมใช้งาน']), required: true },

      // ---------- ประเภท A ----------
      { id: 'A_reason', type: 'checkbox', label: 'เหตุผลที่โรงเรียนใช้ DLTV 100%', options: opt(['ครูไม่เพียงพอ','ครูไม่ตรงวิชาเอก','ต้องการคุณภาพการสอนมาตรฐานเดียวกัน','นโยบายของต้นสังกัด']), other: true, required: true, showIf: { usageType: ['A'] } },
      { id: 'A_role', type: 'checkbox', label: 'บทบาทของครูปลายทางระหว่างการเรียน', options: opt(['ดูแลความเรียบร้อยของนักเรียน','อธิบายเพิ่มเติมเมื่อนักเรียนไม่เข้าใจ','ทำกิจกรรมตามครูต้นทาง','ตรวจใบงาน/แบบฝึกหัด','เตรียมสื่อและใบงานล่วงหน้า']), other: true, required: true, showIf: { usageType: ['A'] } },
      { id: 'A_prep', type: 'radio', label: 'ครูปลายทางศึกษาแผนการสอนล่วงหน้าหรือไม่', options: opt(['ทุกครั้ง','บางครั้ง','ไม่ได้ศึกษาล่วงหน้า']), required: true, showIf: { usageType: ['A'] } },

      // ---------- ประเภท B ----------
      { id: 'B_levels', type: 'checkbox', label: 'ชั้นที่ใช้ DLTV', optionsFrom: 'levels', required: true, compact: true, showIf: { usageType: ['B'] } },
      { id: 'B_subjects', type: 'checkbox', label: 'วิชาที่ใช้ DLTV', options: opt(SUBJECTS), required: true, compact: true, showIf: { usageType: ['B'] } },
      { id: 'B_ratio', type: 'radio', label: 'สัดส่วนคาบที่ใช้ DLTV ต่อสัปดาห์ (โดยประมาณ)', options: opt(['น้อยกว่า 25%','25–50%','51–75%','มากกว่า 75%']), required: true, showIf: { usageType: ['B'] } },
      { id: 'B_reason', type: 'checkbox', label: 'เหตุผลที่เลือกใช้ DLTV เฉพาะบางคาบ/บางวิชา', options: opt(['มีครูตรงวิชาเอกในบางวิชา','ตารางออกอากาศไม่ตรงกับตารางเรียน','เนื้อหาบางวิชาเหมาะกับ DLTV','ปัญหาสัญญาณหรืออุปกรณ์','ความเร็วการสอนไม่เหมาะกับนักเรียน']), other: true, required: true, showIf: { usageType: ['B'] } },

      // ---------- ประเภท C ----------
      { id: 'C_materials', type: 'checkbox', label: 'สื่อหรือส่วนที่นำไปใช้ประกอบการสอน', options: opt(['บางขั้นการสอนจากเทปบันทึกการสอน','ใบงาน','ใบความรู้','แบบฝึกหัด','สไลด์ของครูต้นทาง','แผนการจัดการเรียนรู้','แบบทดสอบ']), other: true, required: true, showIf: { usageType: ['C'] } },
      { id: 'C_steps', type: 'checkbox', label: 'ขั้นการสอนที่นำคลิป/เทปไปใช้', options: opt(['ขั้นนำเข้าสู่บทเรียน','ขั้นสอน/อธิบายเนื้อหา','ขั้นกิจกรรม/ทดลอง','ขั้นสรุป','ขั้นประเมินผล']), required: true, showIf: { usageType: ['C'] } },
      { id: 'C_subjects', type: 'checkbox', label: 'วิชาที่นำสื่อ DLTV ไปใช้', options: opt(SUBJECTS), required: true, compact: true, showIf: { usageType: ['C'] } },
      { id: 'C_freq', type: 'radio', label: 'ความถี่ในการนำสื่อ DLTV ไปใช้', options: opt(['ทุกวัน','3–4 วัน/สัปดาห์','1–2 วัน/สัปดาห์','นาน ๆ ครั้ง']), required: true, showIf: { usageType: ['C'] } }
    ]
  },
  {
    id: 'opinion',
    title: 'ความคิดเห็น',
    subtitle: 'ความพึงพอใจ ปัญหา และข้อเสนอแนะ',
    icon: 'chat',
    questions: [
      {
        id: 'satisfaction', type: 'likert', label: 'ระดับความพึงพอใจต่อ DLTV', required: true,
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
      { id: 'problems', type: 'checkbox', label: 'ปัญหาที่พบในการใช้ DLTV', options: opt(['สัญญาณขาดหาย/ไม่ชัด','ไฟฟ้าดับบ่อย','อุปกรณ์ชำรุด','อินเทอร์เน็ตไม่เสถียร','การสอนเร็วเกินไป','ตารางออกอากาศไม่ตรงกับโรงเรียน','นักเรียนขาดสมาธิ','ขาดงบประมาณซ่อมบำรุง','ไม่พบปัญหา']), other: true, required: true },
      { id: 'needs', type: 'checkbox', label: 'สิ่งที่โรงเรียนต้องการได้รับการสนับสนุน', options: opt(['อุปกรณ์รับชม (ทีวี/จาน/กล่อง)','อินเทอร์เน็ต','การอบรมครูปลายทาง','คู่มือการใช้ DLTV','สื่อแบบออฟไลน์ (USB/ไฟล์)','งบประมาณซ่อมบำรุง']), other: true },
      { id: 'suggestion', type: 'textarea', label: 'ข้อเสนอแนะเพิ่มเติม', placeholder: 'พิมพ์ข้อเสนอแนะ หรือเรื่องที่อยากให้ DLTV พัฒนา' }
    ]
  }
];
