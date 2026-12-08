/* =====================================================================
 * dashboard.js — แดชบอร์ดสรุปผล (ดึงข้อมูลจาก Apps Script action=stats)
 * ===================================================================== */
(() => {
  'use strict';
  const CFG = window.APP_CONFIG;
  const G = window.GROUPING;
  const ic = window.ICONS;
  const SESSION_KEY = 'dltv-admin-session';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('th-TH');

  const TYPE_COLOR = { A: '#1f2b6e', B: '#f0a500', C: '#b8202f', N: '#8a90a6' };
  const TYPES = Object.keys(G.usageTypes);                       // A B C (84 กลุ่ม)
  const ALL_TYPES = TYPES.concat(Object.keys(G.otherTypes || {})); // + N
  const typeInfo = (t) => G.usageTypes[t] || (G.otherTypes || {})[t] || { label: t, short: t };
  const Q = Object.fromEntries(window.SURVEY_STEPS.flatMap((s) => s.questions).map((q) => [q.id, q]));
  // หัวข้อเปรียบเทียบการจัดการเรียนการสอน (id ตรงกับข้อคำถามใน config.js)
  const PRACTICE = [
    { id: 'classOrg', title: 'การจัดชั้นเรียน' },
    { id: 'teachingMethods', title: 'วิธีการสอน' },
    { id: 'assessment', title: 'การวัดประเมินผล' },
    { id: 'helpers', title: 'ผู้ช่วยจัดการเรียน' },
    { id: 'remedial', title: 'การสอนซ่อมเสริม' },
    { id: 'live_before', title: 'ครูทำอะไรก่อนคาบ DLTV', types: ['A', 'B'] },
    { id: 'live_during', title: 'ครูทำอะไรระหว่างออกอากาศ', types: ['A', 'B'] },
    { id: 'live_after', title: 'ครูทำอะไรหลังคาบ DLTV', types: ['A', 'B'] },
    { id: 'live_multigrade', title: 'จัดการหลายชั้นพร้อมกัน', types: ['A', 'B'] },
    { id: 'live_schedule', title: 'ดูสด / ดูย้อนหลัง', types: ['A', 'B'] },
    { id: 'B_criteria', title: 'เกณฑ์เลือกวิชาที่ใช้ DLTV', types: ['B'] },
    { id: 'B_subjectsDLTV', title: 'วิชาที่เรียนจาก DLTV', types: ['B'] },
    { id: 'C_materials', title: 'สื่อที่นำไปใช้', types: ['C'] },
    { id: 'C_steps', title: 'ขั้นการสอนที่ใช้คลิป', types: ['C'] },
    { id: 'C_adapt', title: 'การปรับสื่อก่อนใช้', types: ['C'] },
    { id: 'N_reason', title: 'เหตุผลที่ไม่ใช้ DLTV', types: ['N'] }
  ].filter((p) => Q[p.id]);
  let practice = PRACTICE[0] && PRACTICE[0].id;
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

  /* ---------- auth & data ---------- */
  // รหัสผ่านถูกตรวจที่ Apps Script (ไม่เก็บรหัสผ่านไว้ในโค้ดหน้าเว็บ)
  // เก็บรหัสไว้ใน sessionStorage เฉพาะแท็บนี้ ปิดแท็บแล้วต้องเข้าสู่ระบบใหม่
  const getKey = () => { try { return sessionStorage.getItem(SESSION_KEY) || ''; } catch { return ''; } };
  const setKey = (k) => { try { k ? sessionStorage.setItem(SESSION_KEY, k) : sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } };

  async function fetchStats(key) {
    if (!CFG.API_URL) {
      await new Promise((r) => setTimeout(r, 500));
      return { ok: true, demo: true, records: demoRecords(), generatedAt: new Date().toISOString() };
    }
    const r = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action: 'stats', key }) });
    return r.json();
  }

  async function login(key, silent = false) {
    const btn = $('#btnLogin');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังตรวจสอบ...';
    $('#loginErr').textContent = '';
    try {
      const j = await fetchStats(key);
      if (!j.ok) {
        if (j.error === 'unauthorized') {
          setKey('');
          if (!silent) {
            $('#loginErr').textContent = 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่';
            const f = $('#loginForm'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
            $('#pwInput').select();
          }
          showLogin();
          return;
        }
        throw new Error(j.error || 'โหลดข้อมูลไม่สำเร็จ');
      }
      setKey(key);
      apply(j);
    } catch (e) {
      console.error(e);
      showLogin();
      $('#loginErr').textContent = `เชื่อมต่อระบบไม่สำเร็จ: ${e.message}`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'เข้าสู่ระบบ';
    }
  }

  async function refresh() {
    $('#btnRefresh').disabled = true;
    $('#updated').textContent = 'กำลังโหลดข้อมูล...';
    try {
      const j = await fetchStats(getKey());
      if (!j.ok && j.error === 'unauthorized') { logout(); return; }
      if (!j.ok) throw new Error(j.error);
      apply(j);
    } catch (e) {
      $('#updated').innerHTML = `<span style="color:var(--red)">โหลดข้อมูลไม่สำเร็จ: ${esc(e.message)}</span>`;
    } finally {
      $('#btnRefresh').disabled = false;
    }
  }

  function apply(j) {
    records = j.records || [];
    $('#demoBanner').classList.toggle('hidden', !j.demo);
    if (j.demo) $('#demoBanner').innerHTML = `${ic('info')}<span><b>ข้อมูลตัวอย่าง:</b> ยังไม่ได้ตั้งค่า API_URL ใน <code>assets/js/config.js</code> จึงแสดงข้อมูลจำลอง (และยังไม่ได้ตรวจรหัสผ่านจริง)</span>`;
    showDash();
    $('#updated').textContent = `${j.demo ? 'ข้อมูลจำลอง' : 'อัปเดตล่าสุด'} ${new Date(j.generatedAt || Date.now()).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })} น.`;
  }

  function showLogin() {
    ['#dash', '#dashHead', '#demoBanner', '#adminPill', '#btnLogout'].forEach((id) => $(id).classList.add('hidden'));
    $('#loginForm').classList.remove('hidden');
    setTimeout(() => $('#pwInput').focus(), 50);
  }
  function showDash() {
    $('#loginForm').classList.add('hidden');
    ['#dash', '#dashHead', '#adminPill', '#btnLogout'].forEach((id) => $(id).classList.remove('hidden'));
    $('#dash').classList.remove('view-in'); void $('#dash').offsetWidth; $('#dash').classList.add('view-in');
    render();
  }
  function logout() {
    setKey('');
    records = [];
    $('#pwInput').value = '';
    $('#loginErr').textContent = '';
    showLogin();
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
      return `<div class="bar ${i.drill ? 'is-drill' : ''}" ${i.drill ? `data-drill="${esc(i.drill)}" role="button" tabindex="0"` : ''}>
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
    const groups = new Set(list.filter((r) => TYPES.includes(r.type)).map((r) => r.group)).size;
    const overall = list.map((r) => Number(r.sat?.overall)).filter((n) => n > 0);
    const avg = overall.length ? overall.reduce((a, b) => a + b, 0) / overall.length : 0;
    const kpi = (icon, bg, fg, label, val) => `<div class="kpi"><div class="kpi__icon" style="background:${bg};color:${fg}">${ic(icon)}</div><div><small>${label}</small><b>${val}</b></div></div>`;
    $('#kpis').innerHTML =
      kpi('school', 'var(--navy-soft)', 'var(--navy)', 'โรงเรียนที่ตอบ', fmt(total)) +
      kpi('map', 'var(--teal-soft)', 'var(--teal)', 'จังหวัด', `${fmt(provinces)} <span>/ 77</span>`) +
      kpi('chart', 'var(--amber-soft)', 'var(--amber-ink)', 'กลุ่มย่อยที่มีข้อมูล', filter === 'N' ? '–' : `${fmt(groups)} <span>/ ${filter === 'all' ? 84 : 28}</span>`) +
      kpi('sparkle', 'var(--red-soft)', 'var(--red)', 'พึงพอใจโดยรวม', avg ? `${avg.toFixed(2)} <span>/ 5</span>` : '–');

    // type
    const byType = countBy(records, (r) => r.type);
    $('#chartType').innerHTML = bars(ALL_TYPES.filter((k) => TYPES.includes(k) || byType[k]).map((k) => ({
      tag: k, label: typeInfo(k).label, value: byType[k] || 0, color: TYPE_COLOR[k], drill: `type:${k}`
    })), { total: records.length });

    // teacher
    const byTG = countBy(list, (r) => `${r.tc}.${r.tm}`);
    $('#chartTeacher').innerHTML = bars(TEACHER_GROUPS.map((k) => ({ tag: k, label: TG_LABEL[k], value: byTG[k] || 0, drill: `tg:${k}` })), { total, color: '#f0a500' });

    // location
    const byLoc = countBy(list, (r) => r.loc);
    $('#chartLocation').innerHTML = bars(Object.entries(G.locations).map(([k, l]) => ({ tag: `.${k}`, label: l, value: byLoc[k] || 0, drill: `loc:${k}` })), { total, color: '#0e8a87' });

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
    $('#chartProblems').innerHTML = bars(Object.entries(byProb).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v, drill: `prob:${k === 'อื่น ๆ' ? '__other' : k}` })), { total, color: '#2d3d96' });

    // province
    const byProv = countBy(list, (r) => r.province);
    $('#chartProvince').innerHTML = bars(Object.entries(byProv).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, value: v, drill: `prov:${k}` })), { total, color: '#0e8a87' });

    renderHeat(list);
    renderPractice(list);
    renderRecent(list);
    animateBars();
  }

  function renderHeat(list) {
    const types = filter === 'all' ? TYPES : TYPES.includes(filter) ? [filter] : [];
    const locs = Object.keys(G.locations);
    const byGroup = {};
    list.forEach((r) => { (byGroup[r.group] = byGroup[r.group] || []).push(r); });
    const max = Math.max(1, ...Object.values(byGroup).map((a) => a.length));
    const shortLoc = (l) => G.locations[l].replace(' หรือ stand alone พื้นที่ราบ', '/stand alone').replace('พื้นที่', '');
    let html = `<colgroup><col class="heat__c0">${locs.map(() => '<col>').join('')}<col class="heat__ct"></colgroup>
      <thead><tr><th></th>${locs.map((l) => `<th class="is-drill" data-drill="loc:${l}" title="ดูโรงเรียนทั้งหมดที่ตั้ง ${esc(G.locations[l])}">.${l}<br><small>${esc(shortLoc(l))}</small></th>`).join('')}<th class="total">รวม</th></tr></thead><tbody>`;
    types.forEach((t, ti) => {
      if (ti > 0) html += `<tr class="type-gap"><td colspan="${locs.length + 2}"></td></tr>`;
      TEACHER_GROUPS.forEach((tg) => {
        let rowTotal = 0;
        const cells = locs.map((l) => {
          const code = `${t}-${tg}.${l}`;
          const arr = byGroup[code] || [];
          const n = arr.length;
          rowTotal += n;
          const k = n ? 0.15 + 0.85 * (n / max) : 0;
          const bg = n ? mix(TYPE_COLOR[t], k) : '#f5f6fb';
          const fg = k > 0.55 ? '#fff' : 'var(--text)';
          const tip = n ? `${code} · ${n} โรงเรียน\n${arr.slice(0, 5).map((r) => '• ' + r.name).join('\n')}${n > 5 ? `\n… และอีก ${n - 5} โรงเรียน` : ''}` : `${code} · ยังไม่มีโรงเรียน`;
          return `<td class="${n ? 'is-drill' : 'zero'}" style="background:${bg};color:${n ? fg : ''}" ${n ? `data-drill="group:${code}" role="button" tabindex="0"` : ''} title="${esc(tip)}">${n || '·'}</td>`;
        }).join('');
        html += `<tr><th class="rowh is-drill" data-drill="row:${t}-${tg}" title="ดูโรงเรียนทั้งแถว"><b style="color:${TYPE_COLOR[t]}">${t}-${tg}</b>${esc(TG_LABEL[tg])}</th>${cells}<td class="total ${rowTotal ? 'is-drill' : ''}" ${rowTotal ? `data-drill="row:${t}-${tg}"` : ''}>${rowTotal}</td></tr>`;
      });
    });
    $('#heat').innerHTML = `${html}</tbody>`;
  }

  /* ---------- การจัดการเรียนการสอนแยกตามประเภท ---------- */
  function optionLabel(q, v) {
    if (v === '__other') return 'อื่น ๆ';
    const o = (q.options || []).find((x) => x.value === v);
    return o ? o.label : v;
  }
  function renderPractice(list) {
    const avail = PRACTICE.filter((p) => !p.types || filter === 'all' || p.types.includes(filter));
    if (!avail.find((p) => p.id === practice)) practice = avail[0] && avail[0].id;
    $('#practiceTabs').innerHTML = avail.map((p) => `<button type="button" class="chip ${p.id === practice ? 'active' : ''}" data-p="${p.id}">${esc(p.title)}${p.types ? ` <small>${p.types.join('/')}</small>` : ''}</button>`).join('');
    const p = PRACTICE.find((x) => x.id === practice);
    if (!p) { $('#practiceBody').innerHTML = '<div class="empty-state">ยังไม่มีข้อมูล</div>'; return; }
    const q = Q[p.id];
    const vals = (r) => [].concat((r.ans || {})[p.id] || []);
    const types = filter === 'all' ? (p.types || TYPES) : [filter];
    const pool = list.filter((r) => types.includes(r.type));
    const answered = pool.filter((r) => vals(r).length);
    $('#practiceNote').textContent = `${q.label} · ${q.type === 'checkbox' ? 'เลือกได้หลายข้อ' : 'เลือก 1 ข้อ'} · ร้อยละของโรงเรียนในแต่ละประเภท`;
    if (!answered.length) { $('#practiceBody').innerHTML = '<div class="empty-state">ยังไม่มีข้อมูล</div>'; return; }

    const counts = countBy(answered, vals);
    const options = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    if (types.length === 1) {
      $('#practiceBody').innerHTML = bars(options.map((o) => ({ label: optionLabel(q, o), value: counts[o] })), { total: answered.length, color: TYPE_COLOR[types[0]] });
      return;
    }
    const nBy = Object.fromEntries(types.map((t) => [t, answered.filter((r) => r.type === t).length]));
    const cBy = Object.fromEntries(types.map((t) => [t, countBy(answered.filter((r) => r.type === t), vals)]));
    $('#practiceBody').innerHTML = `<div class="table-wrap"><table class="cmp">
      <thead><tr><th>คำตอบ</th>${types.map((t) => `<th><span class="bar__tag" style="background:${TYPE_COLOR[t]};color:#fff">${t}</span> ${esc(typeInfo(t).short)}<br><small>${nBy[t]} โรงเรียน</small></th>`).join('')}</tr></thead>
      <tbody>${options.map((o) => `<tr><td>${esc(optionLabel(q, o))}</td>${types.map((t) => {
        const pct = nBy[t] ? Math.round(((cBy[t][o] || 0) / nBy[t]) * 100) : 0;
        const top = nBy[t] && types.every((u) => !nBy[u] || pct >= Math.round(((cBy[u][o] || 0) / nBy[u]) * 100)) && pct > 0;
        return `<td><div class="cmp__cell ${top ? 'is-top' : ''}"><span class="cmp__bar"><i data-w="${pct}" style="background:${TYPE_COLOR[t]}"></i></span><b>${nBy[t] ? pct + '%' : '–'}</b></div></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>`;
    requestAnimationFrame(() => document.querySelectorAll('.cmp__bar i').forEach((b) => { b.style.width = `${b.dataset.w}%`; }));
  }

  function renderRecent(list) {
    const rows = [...list].sort((a, b) => String(b.time).localeCompare(String(a.time))).slice(0, 10);
    $('#recent').innerHTML = rows.length
      ? `<thead><tr><th>เวลาส่ง</th><th>โรงเรียน</th><th>จังหวัด</th><th>กลุ่ม</th></tr></thead><tbody>${rows.map((r) => `<tr class="is-drill" data-school="${esc(r.id)}" tabindex="0">
          <td class="muted">${esc(new Date(r.time).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }))}</td>
          <td><b>${esc(r.name)}</b></td><td>${esc(r.province)}</td><td><span class="code" style="--tc:${TYPE_COLOR[r.type]}">${esc(r.group)}</span></td></tr>`).join('')}</tbody>`
      : '<tbody><tr><td class="empty-state">ยังไม่มีข้อมูล</td></tr></tbody>';
  }

  /* =================================================================
   * Drill-down: แผงด้านข้าง (รายชื่อโรงเรียน + รายละเอียดรายโรงเรียน)
   * ================================================================= */
  const CLS = window.DLTV_CLASSIFY;
  const TG_FULL = (r) => `${G.teacherClass[r.tc] || '-'} · ${G.teacherMajor[r.tm] || '-'}`;
  let nav = [];          // ประวัติการเปิด (สำหรับปุ่มย้อนกลับ)
  let listSort = 'name';
  const currentList = () => (filter === 'all' ? records : records.filter((r) => r.type === filter));
  const sum = (arr) => arr.reduce((a, b) => a + (Number(b) || 0), 0);
  const avg = (arr) => { const v = arr.map(Number).filter((n) => n > 0); return v.length ? sum(v) / v.length : 0; };
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

  function drillPred(spec) {
    const i = spec.indexOf(':');
    const k = i < 0 ? spec : spec.slice(0, i);
    const v = i < 0 ? '' : spec.slice(i + 1);
    switch (k) {
      case 'group': return (r) => r.group === v;
      case 'row': return (r) => `${r.type}-${r.tc}.${r.tm}` === v;
      case 'loc': return (r) => r.loc === v && TYPES.includes(r.type);
      case 'type': return (r) => r.type === v;
      case 'tg': return (r) => `${r.tc}.${r.tm}` === v;
      case 'prov': return (r) => r.province === v;
      case 'prob': return (r) => (r.problems || []).includes(v);
      case 'search': {
        const q = v.trim().toLowerCase();
        return (r) => [r.name, r.province, r.ans && r.ans.district, r.ans && r.ans.area, r.group].some((x) => String(x || '').toLowerCase().includes(q));
      }
      default: return () => true;
    }
  }
  function drillTitle(spec) {
    const [k, ...rest] = spec.split(':');
    const v = rest.join(':');
    switch (k) {
      case 'group': return { code: v, title: `กลุ่ม ${v}` };
      case 'row': return { code: v, title: `กลุ่ม ${v} (ทุกลักษณะที่ตั้ง)` };
      case 'loc': return { code: `.${v}`, title: G.locations[v] };
      case 'type': return { code: v, title: typeInfo(v).label };
      case 'tg': return { code: v, title: TG_LABEL[v] };
      case 'prov': return { code: 'จ.', title: `จังหวัด${v}` };
      case 'prob': return { code: '!', title: `ปัญหา: ${v === '__other' ? 'อื่น ๆ' : v}` };
      case 'search': return { code: '⌕', title: `ผลการค้นหา “${v}”` };
      default: return { code: '', title: 'โรงเรียนทั้งหมด' };
    }
  }
  function groupChips(spec) {
    const [k, v] = [spec.split(':')[0], spec.split(':').slice(1).join(':')];
    if (k !== 'group' && k !== 'row') return '';
    const m = /^([A-Z])-(\d)\.(\d)(?:\.(\d))?$/.exec(v);
    if (!m) return '';
    return `<div class="chipline">
      <span class="pill" style="--pc:${TYPE_COLOR[m[1]]}"><b>${m[1]}</b> ${esc(typeInfo(m[1]).label)}</span>
      <span class="pill"><b>${m[2]}</b> ${esc(G.teacherClass[m[2]])}</span>
      <span class="pill"><b>.${m[3]}</b> ${esc(G.teacherMajor[m[3]])}</span>
      ${m[4] ? `<span class="pill"><b>.${m[4]}</b> ${esc(G.locations[m[4]])}</span>` : ''}</div>`;
  }

  function openDrawer() {
    const d = $('#drawer');
    d.classList.add('open');
    d.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  }
  function closeDrawer() {
    const d = $('#drawer');
    d.classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    nav = [];
  }
  function showView(view, push = true) {
    if (push) nav.push(view);
    $('#drawerBack').classList.toggle('hidden', nav.length < 2);
    const body = $('#drawerBody');
    body.scrollTop = 0;
    body.innerHTML = '';
    if (view.kind === 'list') renderList(view.spec);
    else renderSchool(view.id);
    body.classList.remove('slide-in'); void body.offsetWidth; body.classList.add('slide-in');
    openDrawer();
    setTimeout(() => {
      const ds = $('#drawerSearch');
      if (ds) { ds.focus(); ds.setSelectionRange(ds.value.length, ds.value.length); }
      else $('#drawer [data-close].drawer__btn').focus({ preventScroll: true });
    }, 60);
  }
  const openList = (spec) => showView({ kind: 'list', spec });
  const openSchool = (id) => showView({ kind: 'school', id });

  /* ---------- มุมมองรายชื่อ + สรุปกลุ่ม ---------- */
  function topOf(list, id, n = 3) {
    const q = Q[id];
    if (!q) return [];
    const c = countBy(list, (r) => [].concat((r.ans || {})[id] || []));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(([v, k]) => ({ label: optionLabel(q, v), pct: pct(k, list.length) }));
  }
  function renderList(spec) {
    const list = currentList().filter(drillPred(spec));
    const t = drillTitle(spec);
    $('#drawerTitle').innerHTML = `<span class="dt-code">${esc(t.code)}</span><div><b>${esc(t.title)}</b><small>${fmt(list.length)} โรงเรียน${filter !== 'all' ? ` · ตัวกรอง: ${esc(typeInfo(filter).short)}` : ''}</small></div>`;
    const isSearch = spec.startsWith('search:');
    if (isSearch && !$('#drawerSearch')) {
      $('#drawerBody').innerHTML = `<label class="search search--drawer">${ic('search')}<input type="search" id="drawerSearch" value="${esc(spec.slice(7))}" placeholder="พิมพ์ชื่อโรงเรียน อำเภอ จังหวัด หรือรหัสกลุ่ม" autocomplete="off"></label><div id="listWrap"></div>`;
    } else if (!isSearch) {
      $('#drawerBody').innerHTML = '<div id="listWrap"></div>';
    }
    const wrap = $('#listWrap');
    if (!list.length) { wrap.innerHTML = `${groupChips(spec)}<div class="empty-state">${isSearch ? 'ไม่พบโรงเรียนที่ตรงกับคำค้น' : 'ยังไม่มีโรงเรียนในกลุ่มนี้'}</div>`; return; }

    const students = sum(list.map((r) => r.totals && r.totals.students));
    const teachers = avg(list.map((r) => r.totals && r.totals.teachers));
    const sat = avg(list.map((r) => r.sat && r.sat.overall));
    const insight = (title, id) => {
      const top = topOf(list, id);
      return top.length ? `<div class="insight"><h5>${esc(title)}</h5>${top.map((x) => `<div class="insight__row"><span>${esc(x.label)}</span><i style="--w:${x.pct}%"></i><b>${x.pct}%</b></div>`).join('')}</div>` : '';
    };
    const probs = Object.entries(countBy(list, (r) => r.problems || [])).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([v, k]) => ({ label: v === '__other' ? 'อื่น ๆ' : v, pct: pct(k, list.length) }));
    const sorters = {
      name: (a, b) => String(a.name).localeCompare(String(b.name), 'th'),
      students: (a, b) => ((b.totals || {}).students || 0) - ((a.totals || {}).students || 0),
      recent: (a, b) => String(b.time).localeCompare(String(a.time))
    };
    const rows = [...list].sort(sorters[listSort] || sorters.name);

    wrap.innerHTML = `
      ${groupChips(spec)}
      <div class="mini-kpis">
        <div><small>โรงเรียน</small><b>${fmt(list.length)}</b></div>
        <div><small>นักเรียนรวม</small><b>${fmt(students)}</b></div>
        <div><small>ครูเฉลี่ย/โรง</small><b>${teachers ? teachers.toFixed(1) : '–'}</b></div>
        <div><small>พึงพอใจโดยรวม</small><b>${sat ? sat.toFixed(2) : '–'}</b></div>
      </div>
      <section class="dsec"><h4>${ic('sparkle')} ลักษณะเด่นของกลุ่มนี้</h4>
        <div class="insights">
          ${insight('การจัดชั้นเรียน', 'classOrg')}
          ${insight('วิธีการสอนที่ใช้บ่อย', 'teachingMethods')}
          ${insight('การจัดการเมื่อหลายชั้นเรียนพร้อมกัน', 'live_multigrade')}
          ${probs.length ? `<div class="insight"><h5>ปัญหาที่พบบ่อย</h5>${probs.map((x) => `<div class="insight__row"><span>${esc(x.label)}</span><i style="--w:${x.pct}%"></i><b>${x.pct}%</b></div>`).join('')}</div>` : ''}
        </div>
      </section>
      <section class="dsec">
        <div class="dsec__head"><h4>${ic('school')} รายชื่อโรงเรียน</h4>
          <select class="select select--sm" id="listSort" aria-label="เรียงลำดับ">
            <option value="name" ${listSort === 'name' ? 'selected' : ''}>เรียงตามชื่อ</option>
            <option value="students" ${listSort === 'students' ? 'selected' : ''}>นักเรียนมาก → น้อย</option>
            <option value="recent" ${listSort === 'recent' ? 'selected' : ''}>ส่งล่าสุด</option>
          </select></div>
        <div class="slist">${rows.map((r) => `
          <button type="button" class="srow" data-school="${esc(r.id)}">
            <span class="srow__code" style="--tc:${TYPE_COLOR[r.type] || '#888'}">${esc(r.group)}</span>
            <span class="srow__main"><b>${esc(r.name)}</b><small>${esc([r.ans && r.ans.district && 'อ.' + r.ans.district, 'จ.' + r.province].filter(Boolean).join(' '))}</small></span>
            <span class="srow__nums"><b>${fmt((r.totals || {}).students)}</b><small>นักเรียน</small></span>
            <span class="srow__nums"><b>${fmt((r.totals || {}).teachers)}</b><small>ครู</small></span>
            ${ic('right', 'srow__go')}
          </button>`).join('')}
        </div>
      </section>`;
  }

  /* ---------- มุมมองรายละเอียดโรงเรียน ---------- */
  function valueHtml(q, v) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '<span class="muted">–</span>';
    if (q.type === 'checkbox') return `<div class="tags">${v.map((x) => `<span class="tag">${esc(optionLabel(q, x))}</span>`).join('')}</div>`;
    if (['radio', 'select', 'cards'].includes(q.type)) return `<span class="val">${esc(optionLabel(q, v))}</span>`;
    if (q.type === 'number') return `<span class="val">${esc(fmt(v))}</span>`;
    if (q.type === 'textarea') return `<blockquote class="quote">${esc(v)}</blockquote>`;
    if (q.type === 'likert') {
      return `<div class="likes">${q.rows.map((r) => { const n = Number(v[r.id]) || 0; return `<div class="likes__row"><span>${esc(r.label)}</span><i style="--w:${n * 20}%"></i><b>${n || '–'}</b></div>`; }).join('')}</div>`;
    }
    return `<span class="val">${esc(v)}</span>`;
  }
  function stepSection(stepId, title, icon, skip = []) {
    const step = window.SURVEY_STEPS.find((s) => s.id === stepId);
    if (!step) return '';
    return (r) => {
      const a = r.ans || {};
      const rows = step.questions.filter((q) => q.type !== 'heading' && !skip.includes(q.id) && a[q.id] != null && !(Array.isArray(a[q.id]) && !a[q.id].length) && a[q.id] !== '');
      if (!rows.length) return '';
      return `<section class="dsec"><h4>${ic(icon)} ${esc(title)}</h4><dl class="dl">${rows.map((q) => `<dt>${esc(q.label)}</dt><dd>${valueHtml(q, a[q.id])}</dd>`).join('')}</dl></section>`;
    };
  }
  const SEC_AREA = stepSection('area', 'ที่ตั้งและสภาพพื้นที่', 'map');
  const SEC_TEACH = stepSection('teaching', 'การจัดการเรียนการสอน', 'play');
  const SEC_OPINION = stepSection('opinion', 'ความคิดเห็น', 'chat');
  const SEC_STAFF = stepSection('teachers', 'ข้อมูลครูเพิ่มเติม', 'users', ['majors']);

  function renderSchool(id) {
    const r = records.find((x) => String(x.id) === String(id));
    if (!r) { $('#drawerBody').innerHTML = '<div class="empty-state">ไม่พบข้อมูลโรงเรียน</div>'; return; }
    const a = r.ans || {};
    const tot = r.totals || {};
    $('#drawerTitle').innerHTML = `<span class="dt-code" style="background:${TYPE_COLOR[r.type]}">${esc(r.type)}</span><div><b>${esc(r.name)}</b><small>${esc([a.subdistrict && 'ต.' + a.subdistrict, a.district && 'อ.' + a.district, 'จ.' + r.province].filter(Boolean).join(' '))}${a.area ? ' · ' + esc(a.area) : ''}</small></div>`;

    // ตารางรายชั้น
    const gq = Q.grades;
    const levels = a.levels || [];
    const grades = a.grades || {};
    const gradeTable = gq && levels.length ? `<section class="dsec"><h4>${ic('tv')} ชั้นเรียนและการใช้ DLTV</h4>
      <div class="table-wrap"><table class="gtable"><thead><tr><th>ชั้น</th><th>นักเรียน</th><th>ห้อง</th><th>เรียนจาก DLTV เต็มคาบ</th><th>ควบชั้น</th><th>ใช้สื่อประกอบ</th></tr></thead><tbody>
      ${levels.map((l) => {
        const g = grades[l] || {};
        const share = (gq.cols.find((c) => c.id === 'dltv').options.find((o) => o.value === g.dltv) || {}).label || '–';
        const yes = (v) => (v === true || v === 'true' ? `<span class="yes">${ic('check')}</span>` : '<span class="muted">–</span>');
        return `<tr><th>${esc(l)}</th><td>${fmt(g.students)}</td><td>${fmt(g.rooms || 1)}</td><td><span class="share share--${esc(g.dltv)}">${esc(share)}</span></td><td>${yes(g.combined)}</td><td>${yes(g.materials)}</td></tr>`;
      }).join('')}</tbody></table></div></section>` : '';

    // ครูแยกวิชาเอก
    const mq = Q.majors;
    const majors = a.majors || {};
    const needCore = levels.some((l) => !/^อนุบาล/.test(l));
    const needEarly = levels.some((l) => /^อนุบาล/.test(l));
    const required = (needCore ? CLS.RULES.CORE_MAJORS : []).concat(needEarly ? [CLS.RULES.EARLY_MAJOR] : []);
    const majorChips = mq ? `<section class="dsec"><h4>${ic('users')} ครูผู้สอนแยกตามวิชาเอก <span class="muted small">รวม ${fmt(tot.teachers)} คน</span></h4>
      <div class="majors">${mq.rows.map((m) => {
        const n = Number(majors[m.id]) || 0;
        const req = required.includes(m.id);
        const cls = n > 0 ? 'has' : req ? 'miss' : 'none';
        return `<span class="major major--${cls}">${esc(m.label)}<b>${n > 0 ? n : req ? 'ขาด' : 0}</b></span>`;
      }).join('')}</div></section>` : '';

    const flags = (r.flags || []).map((k) => `<span class="pill"><b>.${k}</b> ${esc(G.locations[k])}</span>`).join('');
    $('#drawerBody').innerHTML = `
      <div class="school-hero" style="--tc:${TYPE_COLOR[r.type] || '#888'}">
        <div class="school-hero__code">${esc(r.group)}</div>
        <div class="school-hero__desc">${esc(typeInfo(r.type).label)}<br>${esc(TG_FULL(r))}<br>${esc(G.locations[r.loc] || '-')}</div>
        <div class="school-hero__meta">ส่งเมื่อ ${esc(new Date(r.time).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}${r.id ? ` · ${esc(r.id)}` : ''}</div>
      </div>
      <div class="mini-kpis">
        <div><small>ชั้นที่เปิด</small><b>${fmt(tot.grades || levels.length)}</b></div>
        <div><small>นักเรียน</small><b>${fmt(tot.students)}</b></div>
        <div><small>ห้องเรียน</small><b>${fmt(tot.sections)}</b></div>
        <div><small>ครูผู้สอน</small><b>${fmt(tot.teachers)}</b></div>
      </div>
      ${(r.reasons || []).length ? `<section class="dsec"><h4>${ic('shield')} เหตุผลการจัดกลุ่ม (ระบบคำนวณ)</h4>
        <ul class="reasons">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${flags ? `<div class="chipline"><small class="muted">ลักษณะพื้นที่ที่พบ:</small> ${flags}</div>` : ''}</section>` : ''}
      ${gradeTable}
      ${majorChips}
      ${SEC_STAFF ? SEC_STAFF(r) : ''}
      ${SEC_AREA ? SEC_AREA(r) : ''}
      ${SEC_TEACH ? SEC_TEACH(r) : ''}
      ${SEC_OPINION ? SEC_OPINION(r) : ''}`;
  }

  /* ---------- demo data (สร้างคำตอบจำลองแล้วจัดกลุ่มด้วยกฎจริง) ---------- */
  function demoRecords() {
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (arr, w) => {
      if (!w) return arr[Math.floor(rnd() * arr.length)];
      let x = rnd() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; }
      return arr[arr.length - 1];
    };
    const some = (arr, p) => arr.filter(() => rnd() < p);
    const vals = (id) => ((Q[id] && Q[id].options) || []).map((o) => o.value);
    const places = [
      ['เชียงใหม่', 'อมก๋อย'], ['เชียงใหม่', 'แม่แจ่ม'], ['แม่ฮ่องสอน', 'สบเมย'], ['แม่ฮ่องสอน', 'ปาย'], ['ตาก', 'อุ้มผาง'], ['ตาก', 'ท่าสองยาง'],
      ['น่าน', 'บ่อเกลือ'], ['อุบลราชธานี', 'น้ำยืน'], ['นครราชสีมา', 'เสิงสาง'], ['สุราษฎร์ธานี', 'เกาะพะงัน'], ['กาญจนบุรี', 'ทองผาภูมิ'],
      ['ศรีสะเกษ', 'ขุนหาญ'], ['สกลนคร', 'ภูพาน'], ['ยะลา', 'เบตง'], ['ตราด', 'เกาะกูด'], ['กระบี่', 'เกาะลันตา'], ['เลย', 'ด่านซ้าย'], ['ขอนแก่น', 'ภูเวียง']
    ];
    const pre = ['บ้าน', 'บ้าน', 'บ้าน', 'ชุมชน', 'ตชด.'];
    const n1 = ['ห้วย', 'ดอย', 'หนอง', 'โคก', 'นา', 'ป่า', 'แม่', 'ทุ่ง', 'ผา', 'ซับ', 'เกาะ', 'คลอง'];
    const n2 = ['ทราย', 'แดง', 'หลวง', 'ใหม่', 'สูง', 'งาม', 'ตอง', 'เย็น', 'ขาม', 'สะแก', 'โพธิ์', 'ไผ่', 'จันทร์', 'ปลาหลด'];
    const LV = ['อนุบาล 2', 'อนุบาล 3', 'ป.1', 'ป.2', 'ป.3', 'ป.4', 'ป.5', 'ป.6'];
    const MAJ = ['thai', 'math', 'science', 'social', 'health', 'art', 'career', 'english', 'early', 'other'];
    const stories = ['08.30 ป.1–2 เรียนภาษาไทยจาก DLTV ห้องเดียวกัน ครูดูแลและหยุดคลิปอธิบายเป็นภาษากะเหรี่ยง บ่ายครูสอนซ่อมเสริมคณิต',
      'เช้าเรียนตามตารางออกอากาศ ป.4–6 ใช้หูฟังแยกจอ ครู 1 คนเดินดูทั้งสองชั้น หลังเลิกเรียนตรวจใบงาน',
      'ครูสอนเองเป็นหลัก ใช้คลิป DLTV ช่วงนำเข้าสู่บทเรียนและกิจกรรมทดลองวิทยาศาสตร์', ''];
    const out = [];
    const used = new Set();
    for (let i = 0; i < 186; i++) {
      const target = pick(['A', 'B', 'C', 'N'], [5, 3, 2, 0.35]);
      const [province, district] = pick(places);
      let name;
      do { name = `โรงเรียน${pick(pre)}${pick(n1)}${pick(n2)}`; } while (used.has(name) && used.size < 900);
      used.add(name);
      const levels = (rnd() < 0.6 ? LV : LV.slice(2)).concat(rnd() < 0.08 ? ['ม.1', 'ม.2', 'ม.3'] : []);
      const grades = {};
      levels.forEach((l) => {
        const dltv = target === 'A' ? '100' : target === 'B' ? pick(['100', '75', '50', '25', '0'], [3, 2, 2, 1, 2]) : '0';
        grades[l] = { students: String(3 + Math.floor(rnd() * 16)), rooms: rnd() < 0.08 ? '2' : '1', dltv, combined: rnd() < 0.45, materials: target === 'C' ? true : target === 'N' ? false : rnd() < 0.4 };
      });
      if (target === 'B' && levels.every((l) => grades[l].dltv === '100' || grades[l].dltv === '0')) grades[levels[0]].dltv = '50';
      const nT = 2 + Math.floor(rnd() * (rnd() < 0.3 ? 9 : 5));
      const majors = {};
      for (let k = 0; k < nT; k++) { const m = pick(MAJ, [3, 2, 1.2, 1.5, 1, 0.8, 1, 1, 1, 1.5]); majors[m] = String((Number(majors[m]) || 0) + 1); }
      const terrain = pick(['flat', 'standalone', 'mountain', 'island'], [4, 1, 4, 0.8]);
      const hazards = some(['flood', 'landslide', 'storm', 'fire', 'unrest'], province === 'ยะลา' ? 0.5 : 0.12);
      const raw = {
        schoolName: name, province, district, subdistrict: '', area: `สพป.${province} เขต ${1 + Math.floor(rnd() * 3)}`, levels, grades, majors,
        contractTeachers: String(Math.floor(rnd() * 2)), adminTeaches: pick(vals('adminTeaches')), outOfField: pick(vals('outOfField')),
        terrain, distanceKm: String(5 + Math.floor(rnd() * (terrain === 'mountain' ? 120 : 40))),
        travelTime: pick(vals('travelTime'), terrain === 'mountain' ? [1, 2, 3, 3] : [4, 3, 1, 0.5]),
        roadRain: pick(vals('roadRain'), terrain === 'mountain' ? [1, 3, 2] : [5, 2, 0.5]),
        electricity: pick(vals('electricity'), [5, 2, terrain === 'mountain' ? 2 : 0.3, 0.2]),
        borderDist: pick(vals('borderDist'), ['ตาก', 'แม่ฮ่องสอน', 'ยะลา', 'ศรีสะเกษ', 'น่าน'].includes(province) ? [2, 2, 1, 1] : [0.2, 0.3, 1, 5]),
        ethnicPct: String(terrain === 'mountain' ? Math.floor(rnd() * 100) : Math.floor(rnd() * 25)),
        hazards: hazards.length ? hazards : ['none'], closureDays: hazards.length ? String(Math.floor(rnd() * 6)) : undefined
      };
      const c = CLS.classify(raw);
      // คำตอบตอนที่ 5–6 ตามประเภทที่คำนวณได้
      const bias = { A: 0, B: 2, C: 4, N: 1 }[c.type] || 0;
      window.SURVEY_STEPS.filter((s) => s.id === 'teaching' || s.id === 'opinion').forEach((s) => s.questions.forEach((q) => {
        if (q.type === 'heading' || (q.showIf && q.showIf._type && !q.showIf._type.includes(c.type))) return;
        const opts = (q.options || []).map((o) => o.value);
        if (q.type === 'checkbox') {
          let v = opts.filter((o, j) => o !== q.exclusive && rnd() < (((j + bias) % opts.length) < 3 ? 0.62 : 0.18));
          if (!v.length) v = [opts[bias % opts.length]];
          raw[q.id] = v;
        } else if (q.type === 'radio') raw[q.id] = opts[(Math.floor(rnd() * 2) + bias) % opts.length];
        else if (q.type === 'likert') { raw[q.id] = {}; q.rows.forEach((r) => { raw[q.id][r.id] = String(pick([2, 3, 4, 5], [1, 3, 5, 3])); }); }
        else if (q.id === 'dayStory') raw[q.id] = pick(stories);
        else if (q.id === 'suggestion') raw[q.id] = pick(['อยากได้สื่อแบบออฟไลน์สำหรับช่วงไฟดับ', 'อยากให้มีคู่มือการสอนควบชั้นด้วย DLTV', '', '']);
      }));
      out.push({
        id: `DEMO-${String(i + 1).padStart(3, '0')}`, time: new Date(Date.now() - rnd() * 20 * 864e5).toISOString(),
        name, province, type: c.type, tc: c.tc, tm: c.tm, loc: c.loc, group: c.code, flags: c.flags, totals: c.totals, reasons: c.reasons,
        sat: raw.satisfaction || {}, problems: raw.problems || [], ans: raw
      });
    }
    try {
      JSON.parse(localStorage.getItem('dltv-demo-responses') || '[]').forEach((p) => {
        const c = CLS.classify(p.raw || {});
        out.push({
          id: p.id, time: p.meta.submittedAt, name: p.schoolName, province: p.province, type: c.type, tc: c.tc, tm: c.tm, loc: c.loc,
          group: c.code, flags: c.flags, totals: c.totals, reasons: c.reasons, sat: p.raw.satisfaction || {}, problems: p.raw.problems || [],
          ans: { ...p.raw, area: p.area }
        });
      });
    } catch { /* ignore */ }
    return out;
  }

  /* ---------- init ---------- */
  function init() {
    $('#footYear').textContent = new Date().getFullYear() + 543;
    $('#navSurvey').innerHTML = `${ic('review')} <span>ทำแบบสำรวจ</span>`;
    $('#btnRefresh').innerHTML = `${ic('refresh')} รีเฟรช`;
    const tabs = [['all', 'ทั้งหมด'], ...TYPES.map((k) => [k, `ประเภท ${k}`]), ...Object.keys(G.otherTypes || {}).map((k) => [k, 'ไม่ใช้ DLTV'])];
    $('#typeTabs').innerHTML = tabs.map(([k, l]) => `<button type="button" data-f="${k}" class="${k === filter ? 'active' : ''}">${l}</button>`).join('');
    $('#typeTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      filter = b.dataset.f;
      document.querySelectorAll('#typeTabs button').forEach((x) => x.classList.toggle('active', x === b));
      render();
    });
    $('#practiceTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-p]');
      if (!b) return;
      practice = b.dataset.p;
      renderPractice(filter === 'all' ? records : records.filter((r) => r.type === filter));
    });
    // drill-down: กดช่อง/แท่ง/แถว เพื่อเปิดรายชื่อโรงเรียน หรือรายละเอียดโรงเรียน
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) { closeDrawer(); return; }
      const sch = e.target.closest('[data-school]');
      if (sch) { openSchool(sch.dataset.school); return; }
      const d = e.target.closest('[data-drill]');
      if (d) { nav = []; openList(d.dataset.drill); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#drawer').classList.contains('open')) closeDrawer();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-drill], tr[data-school]')) { e.preventDefault(); e.target.click(); }
    });
    document.addEventListener('change', (e) => {
      if (e.target.id === 'listSort') { listSort = e.target.value; renderList(nav[nav.length - 1].spec); }
    });
    $('#drawerBack').innerHTML = ic('left');
    $('#drawer .drawer__btn[data-close]').innerHTML = '<span aria-hidden="true">✕</span>';
    $('#drawerBack').addEventListener('click', () => { nav.pop(); showView(nav[nav.length - 1], false); });
    $('#searchIcon').innerHTML = ic('search');
    let searchTimer;
    const startSearch = (v) => { $('#searchInput').value = ''; nav = []; openList(`search:${v}`); };
    $('#searchInput').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      const v = e.target.value.trim();
      searchTimer = setTimeout(() => { if (v.length >= 2) startSearch(v); }, 400);
    });
    $('#searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { clearTimeout(searchTimer); const v = e.target.value.trim(); if (v) startSearch(v); }
    });
    document.addEventListener('input', (e) => {
      if (e.target.id !== 'drawerSearch') return;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        const top = nav[nav.length - 1];
        if (!$('#drawer').classList.contains('open') || !top || top.kind !== 'list' || !top.spec.startsWith('search:') || !$('#drawerSearch')) return;
        const spec = `search:${e.target.value.trim()}`;
        nav[nav.length - 1] = { kind: 'list', spec };
        renderList(spec);
      }, 250);
    });
    $('#btnRefresh').addEventListener('click', refresh);
    $('#btnLogout').innerHTML = `${ic('lock')} ออกจากระบบ`;
    $('#btnLogout').addEventListener('click', logout);
    $('#adminPill').innerHTML = `${ic('shield')} <span>ผู้ดูแลระบบ</span>`;
    $('#backSurvey').innerHTML = `${ic('left')} กลับไปหน้าแบบสำรวจ`;
    $('#btnEye').innerHTML = ic('eye');
    $('#btnEye').addEventListener('click', () => {
      const i = $('#pwInput');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('#btnEye').innerHTML = ic(i.type === 'password' ? 'eye' : 'eyeOff');
      $('#btnEye').setAttribute('aria-label', i.type === 'password' ? 'แสดงรหัสผ่าน' : 'ซ่อนรหัสผ่าน');
    });
    if (!CFG.API_URL) $('#loginNote').textContent = 'โหมดทดลอง: ยังไม่ได้เชื่อมต่อ backend รหัสผ่านจะถูกตรวจจริงเมื่อตั้งค่า API_URL';
    $('#loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const pw = $('#pwInput').value;
      if (!pw) { $('#loginErr').textContent = 'กรุณากรอกรหัสผ่าน'; return; }
      login(pw);
    });
    if (getKey()) login(getKey(), true); else showLogin();
  }
  init();
})();
