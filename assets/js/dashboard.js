/* =====================================================================
 * dashboard.js — แดชบอร์ดสรุปผล (ดึงข้อมูลจาก Apps Script action=stats)
 * ===================================================================== */
(() => {
  'use strict';
  const CFG = window.APP_CONFIG;
  const G = window.GROUPING;
  const ic = window.ICONS;
  const KEY_STORE = 'dltv-dashboard-key';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('th-TH');

  const TYPE_COLOR = { A: '#1f2b6e', B: '#f0a500', C: '#b8202f' };
  const TEACHER_GROUPS = ['1.1', '1.2', '2.1', '2.2'];
  const TG_LABEL = {
    '1.1': 'ครูครบชั้น · ครบวิชาเอก',
    '1.2': 'ครูครบชั้น · ไม่ครบวิชาเอก',
    '2.1': 'ครูไม่ครบชั้น · ครบวิชาเอก',
    '2.2': 'ครูไม่ครบชั้น · ไม่ครบวิชาเอก'
  };
  const LIKERT = window.SURVEY_STEPS.flatMap((s) => s.questions).find((q) => q.type === 'likert');

  let records = [];
  let filter = 'all';

  /* ---------- data ---------- */
  async function load() {
    $('#updated').textContent = 'กำลังโหลดข้อมูล...';
    $('#btnRefresh').disabled = true;
    try {
      if (!CFG.API_URL) {
        records = demoRecords();
        $('#demoBanner').innerHTML = `${ic('info')}<span><b>ข้อมูลตัวอย่าง:</b> ยังไม่ได้ตั้งค่า API_URL ใน <code>assets/js/config.js</code> จึงแสดงข้อมูลจำลองเพื่อดูหน้าตาแดชบอร์ด</span>`;
        $('#demoBanner').classList.remove('hidden');
        showDash();
        $('#updated').textContent = `ข้อมูลจำลอง · ${new Date().toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}`;
        return;
      }
      const key = localStorage.getItem(KEY_STORE) || '';
      const r = await fetch(`${CFG.API_URL}?action=stats&key=${encodeURIComponent(key)}`);
      const j = await r.json();
      if (!j.ok && j.error === 'unauthorized') { showKeyForm(!!key); return; }
      if (!j.ok) throw new Error(j.error || 'โหลดข้อมูลไม่สำเร็จ');
      records = j.records || [];
      showDash();
      $('#updated').textContent = `อัปเดตล่าสุด ${new Date(j.generatedAt || Date.now()).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} น.`;
    } catch (e) {
      console.error(e);
      $('#updated').innerHTML = `<span style="color:var(--red)">โหลดข้อมูลไม่สำเร็จ: ${esc(e.message)}</span>`;
    } finally {
      $('#btnRefresh').disabled = false;
    }
  }

  function showKeyForm(wrong) {
    $('#dash').classList.add('hidden');
    $('#keyForm').classList.remove('hidden');
    $('#updated').textContent = wrong ? 'รหัสไม่ถูกต้อง กรุณาลองใหม่' : 'ต้องใช้รหัสเพื่อเข้าดูข้อมูล';
  }
  function showDash() {
    $('#keyForm').classList.add('hidden');
    $('#dash').classList.remove('hidden');
    render();
  }

  /* ---------- helpers ---------- */
  function countBy(list, fn) {
    const m = {};
    list.forEach((r) => [].concat(fn(r)).forEach((k) => { if (k != null && k !== '') m[k] = (m[k] || 0) + 1; }));
    return m;
  }
  function bars(items, { color = '#2d3d96', total, suffix = '', max, decimals = 0 } = {}) {
    if (!items.length) return '<div class="empty-state">ยังไม่มีข้อมูล</div>';
    const mx = max || Math.max(...items.map((i) => i.value), 1);
    return `<div class="bars">${items.map((i) => {
      const pct = total ? Math.round((i.value / total) * 100) : null;
      return `<div class="bar">
        <span class="bar__label">${i.tag ? `<span class="bar__tag" style="${i.color ? `background:${i.color};color:#fff` : ''}">${esc(i.tag)}</span>` : ''}<span>${esc(i.label)}</span></span>
        <span class="bar__track"><span class="bar__fill" data-w="${(i.value / mx) * 100}" style="background:${i.color || color}"></span></span>
        <span class="bar__val">${decimals ? i.value.toFixed(decimals) : fmt(i.value)}${suffix}${pct != null ? `<small>${pct}%</small>` : ''}</span>
      </div>`;
    }).join('')}</div>`;
  }
  function animateBars() {
    requestAnimationFrame(() => document.querySelectorAll('.bar__fill').forEach((b) => { b.style.width = `${b.dataset.w}%`; }));
  }
  function mix(hex, t) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const m = (c) => Math.round(255 + (c - 255) * t);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  /* ---------- render ---------- */
  function render() {
    const list = filter === 'all' ? records : records.filter((r) => r.type === filter);
    const total = list.length;

    // KPIs
    const provinces = new Set(list.map((r) => r.province).filter(Boolean)).size;
    const groups = new Set(list.map((r) => r.group)).size;
    const overall = list.map((r) => Number(r.sat?.overall)).filter((n) => n > 0);
    const avg = overall.length ? overall.reduce((a, b) => a + b, 0) / overall.length : 0;
    const kpi = (icon, bg, fg, label, val) => `<div class="kpi"><div class="kpi__icon" style="background:${bg};color:${fg}">${ic(icon)}</div><div><small>${label}</small><b>${val}</b></div></div>`;
    $('#kpis').innerHTML =
      kpi('school', 'var(--navy-soft)', 'var(--navy)', 'โรงเรียนที่ตอบ', fmt(total)) +
      kpi('map', 'var(--teal-soft)', 'var(--teal)', 'จังหวัด', `${fmt(provinces)} <span>/ 77</span>`) +
      kpi('chart', 'var(--amber-soft)', 'var(--amber-ink)', 'กลุ่มย่อยที่มีข้อมูล', `${fmt(groups)} <span>/ ${filter === 'all' ? 84 : 28}</span>`) +
      kpi('sparkle', 'var(--red-soft)', 'var(--red)', 'พึงพอใจโดยรวม', avg ? `${avg.toFixed(2)} <span>/ 5</span>` : '–');

    // type
    const byType = countBy(records, (r) => r.type);
    $('#chartType').innerHTML = bars(Object.keys(G.usageTypes).map((k) => ({
      tag: k, label: G.usageTypes[k].label, value: byType[k] || 0, color: TYPE_COLOR[k]
    })), { total: records.length });

    // teacher
    const byTG = countBy(list, (r) => `${r.tc}.${r.tm}`);
    $('#chartTeacher').innerHTML = bars(TEACHER_GROUPS.map((k) => ({ tag: k, label: TG_LABEL[k], value: byTG[k] || 0 })), { total, color: '#f0a500' });

    // location
    const byLoc = countBy(list, (r) => r.loc);
    $('#chartLocation').innerHTML = bars(Object.entries(G.locations).map(([k, l]) => ({ tag: `.${k}`, label: l, value: byLoc[k] || 0 })), { total, color: '#0e8a87' });

    // satisfaction
    if (LIKERT) {
      const items = LIKERT.rows.map((row) => {
        const vals = list.map((r) => Number(r.sat?.[row.id])).filter((n) => n > 0);
        return { label: row.label, value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 };
      });
      $('#chartSat').innerHTML = items.some((i) => i.value) ? bars(items, { max: 5, decimals: 2, color: '#b8202f' }) : '<div class="empty-state">ยังไม่มีข้อมูล</div>';
    }

    // problems
    const byProb = countBy(list, (r) => (r.problems || []).map((p) => (p === '__other' ? 'อื่น ๆ' : p)));
    $('#chartProblems').innerHTML = bars(Object.entries(byProb).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v })), { total, color: '#2d3d96' });

    // province
    const byProv = countBy(list, (r) => r.province);
    $('#chartProvince').innerHTML = bars(Object.entries(byProv).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v })), { total, color: '#0e8a87' });

    renderHeat(list);
    renderRecent(list);
    animateBars();
  }

  function renderHeat(list) {
    const types = filter === 'all' ? Object.keys(G.usageTypes) : [filter];
    const locs = Object.keys(G.locations);
    const byGroup = countBy(list, (r) => r.group);
    const max = Math.max(1, ...Object.values(byGroup));
    let html = `<thead><tr><th></th>${locs.map((l) => `<th title="${esc(G.locations[l])}">.${l}<br><small>${esc(G.locations[l].replace(' หรือ stand alone พื้นที่ราบ', '/stand alone').replace('พื้นที่', ''))}</small></th>`).join('')}<th class="total">รวม</th></tr></thead><tbody>`;
    types.forEach((t, ti) => {
      if (ti > 0) html += '<tr class="type-gap"><td colspan="9"></td></tr>';
      TEACHER_GROUPS.forEach((tg) => {
        let rowTotal = 0;
        const cells = locs.map((l) => {
          const code = `${t}-${tg}.${l}`;
          const n = byGroup[code] || 0;
          rowTotal += n;
          const k = n ? 0.15 + 0.85 * (n / max) : 0;
          const bg = n ? mix(TYPE_COLOR[t], k) : '#f5f6fb';
          const fg = k > 0.55 ? '#fff' : 'var(--text)';
          return `<td class="${n ? '' : 'zero'}" style="background:${bg};color:${n ? fg : ''}" title="${code}: ${n} โรงเรียน">${n || '·'}</td>`;
        }).join('');
        html += `<tr><th class="rowh"><b style="color:${TYPE_COLOR[t]}">${t}-${tg}</b>${esc(TG_LABEL[tg])}</th>${cells}<td class="total">${rowTotal}</td></tr>`;
      });
    });
    $('#heat').innerHTML = `${html}</tbody>`;
  }

  function renderRecent(list) {
    const rows = [...list].sort((a, b) => String(b.time).localeCompare(String(a.time))).slice(0, 10);
    $('#recent').innerHTML = rows.length
      ? `<thead><tr><th>เวลาส่ง</th><th>โรงเรียน</th><th>จังหวัด</th><th>กลุ่ม</th></tr></thead><tbody>${rows.map((r) => `<tr>
          <td class="muted">${esc(new Date(r.time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }))}</td>
          <td>${esc(r.name)}</td><td>${esc(r.province)}</td><td><span class="code">${esc(r.group)}</span></td></tr>`).join('')}</tbody>`
      : '<tbody><tr><td class="empty-state">ยังไม่มีข้อมูล</td></tr></tbody>';
  }

  /* ---------- demo data ---------- */
  function demoRecords() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (arr, w) => {
      if (!w) return arr[Math.floor(rnd() * arr.length)];
      let x = rnd() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; }
      return arr[arr.length - 1];
    };
    const provs = ['เชียงใหม่', 'แม่ฮ่องสอน', 'ตาก', 'น่าน', 'อุบลราชธานี', 'นครราชสีมา', 'สุราษฎร์ธานี', 'กาญจนบุรี', 'ศรีสะเกษ', 'สกลนคร', 'ยะลา', 'ตราด', 'กระบี่', 'เลย'];
    const probs = ['สัญญาณขาดหาย/ไม่ชัด', 'ไฟฟ้าดับบ่อย', 'อุปกรณ์ชำรุด', 'อินเทอร์เน็ตไม่เสถียร', 'การสอนเร็วเกินไป', 'ตารางออกอากาศไม่ตรงกับโรงเรียน', 'นักเรียนขาดสมาธิ', 'ขาดงบประมาณซ่อมบำรุง'];
    const out = [];
    for (let i = 0; i < 186; i++) {
      const type = pick(['A', 'B', 'C'], [5, 3, 2]);
      const tc = pick(['1', '2'], [2, 3]);
      const tm = pick(['1', '2'], [1, 3]);
      const loc = pick(['1', '2', '3', '4', '5', '6', '7'], [6, 4, 1, 1, 2, 2, 2]);
      const sat = {};
      (LIKERT?.rows || []).forEach((r) => { sat[r.id] = String(pick([2, 3, 4, 5], [1, 3, 5, 3])); });
      out.push({
        id: `DEMO-${i}`, time: new Date(Date.now() - rnd() * 20 * 864e5).toISOString(),
        name: `โรงเรียนบ้าน${pick(['ห้วย', 'ดอย', 'หนอง', 'โคก', 'นา', 'ป่า'])}${pick(['ทราย', 'แดง', 'หลวง', 'ใหม่', 'สูง', 'งาม'])}`,
        province: pick(provs), type, tc, tm, loc, group: `${type}-${tc}.${tm}.${loc}`, sat,
        problems: probs.filter(() => rnd() < 0.3)
      });
    }
    try {
      JSON.parse(localStorage.getItem('dltv-demo-responses') || '[]').forEach((p) => out.push({
        id: p.id, time: p.meta.submittedAt, name: p.schoolName, province: p.province, type: p.usageType,
        tc: p.teacherClass, tm: p.teacherMajor, loc: p.location, group: p.groupCode, sat: p.raw.satisfaction || {}, problems: p.raw.problems || []
      }));
    } catch { /* ignore */ }
    return out;
  }

  /* ---------- init ---------- */
  function init() {
    $('#footYear').textContent = new Date().getFullYear() + 543;
    $('#navSurvey').innerHTML = `${ic('review')} <span>ทำแบบสำรวจ</span>`;
    $('#btnRefresh').innerHTML = `${ic('refresh')} รีเฟรช`;
    $('.keybox__icon').innerHTML = ic('lock');
    const tabs = [['all', 'ทั้งหมด'], ...Object.keys(G.usageTypes).map((k) => [k, `ประเภท ${k}`])];
    $('#typeTabs').innerHTML = tabs.map(([k, l]) => `<button type="button" data-f="${k}" class="${k === filter ? 'active' : ''}">${l}</button>`).join('');
    $('#typeTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      filter = b.dataset.f;
      document.querySelectorAll('#typeTabs button').forEach((x) => x.classList.toggle('active', x === b));
      render();
    });
    $('#btnRefresh').addEventListener('click', load);
    $('#keyForm').addEventListener('submit', (e) => {
      e.preventDefault();
      localStorage.setItem(KEY_STORE, $('#keyInput').value.trim());
      load();
    });
    load();
  }
  init();
})();
