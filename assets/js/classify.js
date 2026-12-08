/* =====================================================================
 * classify.js — กฎการจัดกลุ่มโรงเรียนอัตโนมัติ (84 กลุ่มย่อย)
 * ---------------------------------------------------------------------
 * ไฟล์นี้ใช้ร่วมกัน 2 ที่ (เนื้อหาต้องเหมือนกันทุกตัวอักษร):
 *   - frontend/assets/js/classify.js  (หน้าเว็บ)
 *   - backend/Classify.gs              (Apps Script — คำนวณซ้ำเป็นค่าจริงที่บันทึก)
 * โรงเรียนไม่ได้เลือกกลุ่มเอง ระบบคำนวณจากข้อมูลข้อเท็จจริงในแบบสำรวจ
 *
 * 1) ประเภทการใช้ DLTV (จากตอนที่ 2: สัดส่วนคาบที่เรียนจาก DLTV เต็มคาบ รายชั้น)
 *    A = ทุกชั้นเรียนจาก DLTV เต็มคาบ 100%
 *    B = มีอย่างน้อย 1 ชั้นที่เรียนจาก DLTV เต็มคาบ (แต่ไม่ครบ 100% ทุกชั้น)
 *    C = ไม่มีชั้นใดเรียนจาก DLTV เต็มคาบ แต่ครูนำสื่อ DLTV ไปประกอบการสอน
 *    N = ไม่ได้ใช้ DLTV (นอกกลุ่ม 84)
 * 2) ครูครบชั้น (จากตอนที่ 2–3): จำนวนครูผู้สอน ≥ จำนวนห้องเรียนทั้งหมด → 1 ไม่เช่นนั้น → 2
 * 3) ครูครบวิชาเอก (จากตอนที่ 3): มีครูอย่างน้อย 1 คนในทุกวิชาเอกที่จำเป็น → 1 ไม่เช่นนั้น → 2
 *    (เปิด ป./ม. ต้องมีครบ 8 กลุ่มสาระ, เปิดอนุบาลต้องมีครูปฐมวัย)
 * 4) ลักษณะที่ตั้ง (จากตอนที่ 4): ตรวจทุกลักษณะ แล้วเลือกรหัสหลักตามลำดับความสำคัญ
 *    LOCATION_PRIORITY (ลักษณะอื่นที่พบเก็บไว้ใน flags ด้วย)
 * ===================================================================== */
var DLTV_CLASSIFY = (function () {
  var RULES = {
    FULL: '100',          // ค่า "ทุกคาบ (100%)"
    NONE: '0',            // ค่า "ไม่ได้เรียนจาก DLTV เต็มคาบ"
    CORE_MAJORS: ['thai', 'math', 'science', 'social', 'health', 'art', 'career', 'english'],
    EARLY_MAJOR: 'early',
    LOCATION_PRIORITY: ['4', '3', '5', '6', '7', '2', '1'], // เสี่ยงภัย > เกาะ/stand alone > ทุรกันดาร > ชายแดน > ชนกลุ่มน้อย > ภูเขา > ราบ
    BORDER_NEAR: ['le5', '6to20'],  // ห่างแนวชายแดนไม่เกิน 20 กม.
    ETHNIC_MIN_PCT: 50,             // นักเรียนกลุ่มชาติพันธุ์ ≥ 50%
    REMOTE_MIN_SIGNALS: 2,          // สัญญาณความทุรกันดารอย่างน้อย 2 ข้อ
    REMOTE_TRAVEL: ['60to120', 'gt120'],
    REMOTE_ROAD: ['hard', 'cut'],
    REMOTE_ELECTRIC: ['alt', 'none'],
    NATURAL_HAZARDS: ['flood', 'landslide', 'storm', 'fire']
  };

  var LABELS = {
    type: { A: 'ใช้ DLTV 100% ทุกคาบ ทุกวิชา ทุกชั้น', B: 'ใช้ DLTV บางคาบ บางวิชา บางชั้น', C: 'ใช้ DLTV เป็นสื่อการเรียนรู้', N: 'ไม่ได้ใช้ DLTV' },
    tc: { 1: 'ครูครบชั้น', 2: 'ครูไม่ครบชั้น' },
    tm: { 1: 'ครูครบทุกวิชาเอก', 2: 'ครูไม่ครบทุกวิชาเอก' },
    loc: { 1: 'พื้นที่ราบ', 2: 'ภูเขา', 3: 'เกาะ หรือ stand alone พื้นที่ราบ', 4: 'พื้นที่เสี่ยงภัย', 5: 'พื้นที่ทุรกันดาร', 6: 'พื้นที่ชายแดน', 7: 'พื้นที่ชนกลุ่มน้อย' },
    major: { thai: 'ภาษาไทย', math: 'คณิตศาสตร์', science: 'วิทยาศาสตร์และเทคโนโลยี', social: 'สังคมศึกษา', health: 'สุขศึกษาและพลศึกษา', art: 'ศิลปะ/ดนตรี', career: 'การงานอาชีพ', english: 'ภาษาอังกฤษ', early: 'ปฐมวัย' }
  };

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function has(arr, v) { return (arr || []).indexOf(v) !== -1; }
  function isTrue(v) { return v === true || v === 'true' || v === '1' || v === 1; }

  function classify(a) {
    a = a || {};
    var R = RULES;
    var levels = a.levels || [];
    var grades = a.grades || {};
    var majors = a.majors || {};
    var reasons = [];

    // ---------- 1) ประเภท ----------
    var rows = levels.map(function (l) { return grades[l] || {}; });
    var fullCount = rows.filter(function (r) { return r.dltv === R.FULL; }).length;
    var anyFull = rows.some(function (r) { return r.dltv && r.dltv !== R.NONE; });
    var anyMat = rows.some(function (r) { return isTrue(r.materials); });
    var type;
    if (rows.length && fullCount === rows.length) { type = 'A'; reasons.push('ทุกชั้น (' + rows.length + ' ชั้น) เรียนจาก DLTV เต็มคาบ 100%'); }
    else if (anyFull) { type = 'B'; reasons.push('เรียนจาก DLTV เต็มคาบบางส่วน (100% ' + fullCount + '/' + rows.length + ' ชั้น)'); }
    else if (anyMat) { type = 'C'; reasons.push('ไม่มีชั้นที่เรียนจาก DLTV เต็มคาบ แต่ครูใช้สื่อ DLTV ประกอบการสอน'); }
    else { type = 'N'; reasons.push('ไม่มีการใช้ DLTV'); }

    // ---------- 2) ครูครบชั้น ----------
    var students = 0, sections = 0;
    rows.forEach(function (r) { students += num(r.students); sections += Math.max(1, num(r.rooms) || 1); });
    var teachers = 0;
    Object.keys(majors).forEach(function (k) { teachers += num(majors[k]); });
    var tc = teachers >= sections ? '1' : '2';
    reasons.push('ครูผู้สอน ' + teachers + ' คน ' + (tc === '1' ? '≥' : '<') + ' ห้องเรียน ' + sections + ' ห้อง');

    // ---------- 3) ครูครบวิชาเอก ----------
    var needCore = levels.some(function (l) { return !/^อนุบาล/.test(l); });
    var needEarly = levels.some(function (l) { return /^อนุบาล/.test(l); });
    var required = (needCore ? R.CORE_MAJORS : []).concat(needEarly ? [R.EARLY_MAJOR] : []);
    var missing = required.filter(function (id) { return num(majors[id]) < 1; });
    var tm = missing.length ? '2' : '1';
    reasons.push(missing.length
      ? 'ขาดครูวิชาเอก: ' + missing.map(function (id) { return LABELS.major[id] || id; }).join(', ')
      : 'มีครูครบทุกวิชาเอกที่จำเป็น (' + required.length + ' วิชาเอก)');

    // ---------- 4) ลักษณะที่ตั้ง ----------
    var hazards = a.hazards || [];
    var natural = hazards.filter(function (h) { return has(R.NATURAL_HAZARDS, h); });
    var remoteSignals = [];
    if (has(R.REMOTE_TRAVEL, a.travelTime)) remoteSignals.push('เดินทางถึงอำเภอเกิน 1 ชม.');
    if (has(R.REMOTE_ROAD, a.roadRain)) remoteSignals.push('ถนนลำบาก/ขาดช่วงฤดูฝน');
    if (has(R.REMOTE_ELECTRIC, a.electricity)) remoteSignals.push('ไม่มีไฟฟ้าจากการไฟฟ้า');
    var flags = {
      1: a.terrain === 'flat',
      2: a.terrain === 'mountain',
      3: a.terrain === 'island' || a.terrain === 'standalone',
      4: has(hazards, 'unrest') || (natural.length > 0 && num(a.closureDays) >= 1),
      5: remoteSignals.length >= R.REMOTE_MIN_SIGNALS,
      6: has(R.BORDER_NEAR, a.borderDist),
      7: num(a.ethnicPct) >= R.ETHNIC_MIN_PCT
    };
    var loc = '1';
    for (var i = 0; i < R.LOCATION_PRIORITY.length; i++) {
      if (flags[R.LOCATION_PRIORITY[i]]) { loc = R.LOCATION_PRIORITY[i]; break; }
    }
    var found = Object.keys(flags).filter(function (k) { return flags[k]; });
    reasons.push('ที่ตั้ง: ' + LABELS.loc[loc] + (found.length > 1 ? ' (พบลักษณะ: ' + found.map(function (k) { return '.' + k; }).join(' ') + ')' : '') +
      (flags[5] ? ' · ทุรกันดาร: ' + remoteSignals.join(', ') : ''));

    return {
      type: type, tc: tc, tm: tm, loc: loc,
      code: type + '-' + tc + '.' + tm + '.' + loc,
      inGroups: type !== 'N',
      flags: found,
      missingMajors: missing,
      totals: { students: students, sections: sections, teachers: teachers, grades: rows.length },
      reasons: reasons
    };
  }

  return { classify: classify, RULES: RULES, LABELS: LABELS };
})();
