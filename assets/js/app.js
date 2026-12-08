/* =====================================================================
 * app.js — ตัวขับเคลื่อนแบบสำรวจ (สร้างฟอร์มจาก config.js อัตโนมัติ)
 * ===================================================================== */
(() => {
  'use strict';

  const CFG = window.APP_CONFIG;
  const G = window.GROUPING;
  const ic = window.ICONS;
  const OTHER = '__other';
  const DRAFT_KEY = 'dltv-survey-draft-v1';

  const STEPS = [
    ...window.SURVEY_STEPS,
    { id: 'review', title: 'ตรวจสอบและส่ง', subtitle: 'ตรวจสอบความถูกต้องของข้อมูลก่อนส่ง', icon: 'review', review: true, questions: [] }
  ];
  const ALL_Q = STEPS.flatMap((s) => s.questions);
  const Q_BY_ID = Object.fromEntries(ALL_Q.map((q) => [q.id, q]));

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isEmpty = (v) => v == null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');

  const el = {
    landing: $('#landing'), survey: $('#survey'), done: $('#done'),
    form: $('#stepForm'), stepper: $('#stepper'), groupCard: $('#groupCard'),
    back: $('#btnBack'), next: $('#btnNext'), start: $('#btnStart'), reset: $('#btnReset'),
    progress: $('#progressBar'), mStep: $('#mStepLabel'), mCode: $('#mGroupCode'),
    autosave: $('#autosave'), toast: $('#toast'), draftNote: $('#draftNote')
  };

  /* ---------------- state ---------------- */
  const freshState = () => ({ answers: {}, step: 0, maxStep: 0, startedAt: null });
  let state = loadDraft() || freshState();

  function loadDraft() {
    try { const s = JSON.parse(localStorage.getItem(DRAFT_KEY)); return s && s.answers ? s : null; } catch { return null; }
  }
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
      const t = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
      el.autosave.innerHTML = `${ic('save')} บันทึกแบบร่างอัตโนมัติ ${t} น.`;
    } catch { /* storage unavailable */ }
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } }

  /* ---------------- conditions & grouping ---------------- */
  function matches(qid, values) {
    const a = state.answers[qid];
    return Array.isArray(a) ? a.some((v) => values.includes(v)) : values.includes(a);
  }
  const cond = (c) => !c || Object.entries(c).every(([k, v]) => matches(k, v));
  const visible = (q) => cond(q.showIf);

  function getGroup() {
    const a = state.answers;
    return { type: a.usageType || null, tc: a.teacherClass || null, tm: a.teacherMajor || null, loc: a.location || null };
  }
  function codeOf(g = getGroup(), html = false) {
    const p = (v) => (v ? esc(v) : html ? '<span class="q">?</span>' : '?');
    return `${p(g.type)}-${p(g.tc)}.${p(g.tm)}.${p(g.loc)}`;
  }
  const isComplete = (g = getGroup()) => g.type && g.tc && g.tm && g.loc;

  function getOptions(q) {
    if (q.options) return q.options;
    if (q.optionsFrom) return (state.answers[q.optionsFrom] || []).map((v) => ({ value: v, label: v }));
    if (q.optionsFromGrouping) {
      return Object.entries(G[q.optionsFromGrouping])
        .filter(([k]) => k !== state.answers[q.excludeAnswer])
        .map(([k, l]) => ({ value: k, label: l }));
    }
    return [];
  }
  const dependents = (qid) => ALL_Q.filter((q) => q.optionsFrom === qid || q.excludeAnswer === qid);

  function sanitize(q) {
    if (q.type !== 'checkbox' || q.options) return;
    const allowed = getOptions(q).map((o) => o.value);
    const cur = state.answers[q.id];
    if (Array.isArray(cur)) state.answers[q.id] = cur.filter((v) => allowed.includes(v));
  }

  /* ---------------- rendering: questions ---------------- */
  function renderQuestion(q) {
    const v = state.answers[q.id];
    const cls = ['q', q.half && 'q--half', q.third && 'q--third', !visible(q) && 'hidden'].filter(Boolean).join(' ');
    const req = q.required ? '<span class="req" aria-hidden="true">*</span>' : '';
    const isGroup = ['radio', 'checkbox', 'cards', 'likert'].includes(q.type);
    const label = isGroup
      ? `<span class="q__label" id="l_${q.id}">${esc(q.label)}${req}</span>`
      : `<label class="q__label" for="f_${q.id}">${esc(q.label)}${req}</label>`;
    let body = '';

    switch (q.type) {
      case 'text': case 'tel': case 'email': case 'number':
        body = `<input class="input" id="f_${q.id}" name="${q.id}" type="${q.type}"
          ${q.inputmode ? `inputmode="${q.inputmode}"` : q.type === 'number' ? 'inputmode="numeric"' : ''}
          ${q.min != null ? `min="${q.min}"` : ''} placeholder="${esc(q.placeholder || '')}" value="${esc(v || '')}"
          ${q.required ? 'aria-required="true"' : ''}>`;
        break;
      case 'textarea':
        body = `<textarea class="textarea" id="f_${q.id}" name="${q.id}" placeholder="${esc(q.placeholder || '')}">${esc(v || '')}</textarea>`;
        break;
      case 'select':
        body = `<select class="select" id="f_${q.id}" name="${q.id}"><option value="">— เลือก —</option>${
          getOptions(q).map((o) => `<option value="${esc(o.value)}" ${o.value === v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')
        }</select>`;
        break;
      case 'radio': case 'checkbox': {
        const opts = [...getOptions(q), ...(q.other ? [{ value: OTHER, label: 'อื่น ๆ (โปรดระบุ)' }] : [])];
        const sel = q.type === 'checkbox' ? v || [] : [v];
        if (!opts.length) {
          body = `<div class="notice notice--info">${ic('info')}<span>${q.optionsFrom ? `กรุณาเลือก “${esc(Q_BY_ID[q.optionsFrom].label)}” ในขั้นข้อมูลโรงเรียนก่อน` : 'ไม่มีตัวเลือก'}</span></div>`;
          break;
        }
        body = `<div class="choices ${q.compact ? 'choices--compact' : ''}" role="${q.type === 'radio' ? 'radiogroup' : 'group'}" aria-labelledby="l_${q.id}">${
          opts.map((o, i) => `<div class="choice">
            <input type="${q.type}" id="c_${q.id}_${i}" name="${q.id}" value="${esc(o.value)}" ${sel.includes(o.value) ? 'checked' : ''}>
            <label for="c_${q.id}_${i}"><span class="mark">${ic('check')}</span><span>${esc(o.label)}</span></label>
          </div>`).join('')
        }</div>`;
        if (q.other) {
          body += `<input class="input other-input ${sel.includes(OTHER) ? '' : 'hidden'}" name="${q.id}${OTHER}" placeholder="โปรดระบุ" value="${esc(state.answers[q.id + OTHER] || '')}">`;
        }
        break;
      }
      case 'cards': {
        const layout = q.layout === 'grid' ? 'cards--grid' : q.layout === 'stack' ? 'cards--stack' : '';
        body = `<div class="cards ${layout}" role="radiogroup" aria-labelledby="l_${q.id}">${
          q.options.map((o, i) => `<div class="card-opt">
            <input type="radio" id="c_${q.id}_${i}" name="${q.id}" value="${esc(o.value)}" ${o.value === v ? 'checked' : ''}>
            <label for="c_${q.id}_${i}">
              ${q.layout === 'grid' ? `<span class="num-tag">.${esc(o.value)}</span>` : ''}
              <span class="badge">${o.icon ? ic(o.icon) : esc(o.badge || o.value)}</span>
              <span class="ctext"><b>${esc(o.label)}</b>${o.desc ? `<span>${esc(o.desc)}</span>` : ''}</span>
              <span class="tick">${ic('check')}</span>
            </label>
          </div>`).join('')
        }</div>`;
        break;
      }
      case 'likert': {
        const cur = v || {};
        body = `<div class="likert" role="group" aria-labelledby="l_${q.id}">
          <div class="likert__scale"><span></span>${q.scale.map((s, i) => `<span>${i + 1}<br>${esc(s)}</span>`).join('')}</div>
          ${q.rows.map((r) => `<div class="likert__row ${cur[r.id] ? 'is-answered' : ''}" data-row="${r.id}" role="radiogroup" aria-label="${esc(r.label)}">
            <span class="likert__label">${esc(r.label)}</span>
            ${q.scale.map((s, i) => {
              const n = String(i + 1);
              return `<div class="likert__opt"><input type="radio" id="lk_${q.id}_${r.id}_${n}" name="${q.id}.${r.id}" value="${n}" ${cur[r.id] === n ? 'checked' : ''}>
                <label for="lk_${q.id}_${r.id}_${n}" title="${esc(s)}">${n}</label><small>${i === 0 || i === 4 ? esc(s) : ''}</small></div>`;
            }).join('')}
          </div>`).join('')}
        </div>`;
        break;
      }
    }

    return `<div class="${cls}" data-q="${q.id}">${label}${body}
      ${q.help ? `<span class="q__help">${esc(q.help)}</span>` : ''}
      <span class="q__slot"></span>
      <span class="q__err" role="alert">${ic('alert')}<span></span></span>
    </div>`;
  }

  /* ---------------- rendering: step ---------------- */
  function renderStep() {
    const step = STEPS[state.step];
    STEPS.forEach((s) => s.questions.forEach(sanitize));
    let html = `<div class="step-head">
      <div class="step-head__icon">${ic(step.icon)}</div>
      <div><small>ขั้นที่ ${state.step + 1} จาก ${STEPS.length}</small><h2>${esc(step.title)}</h2><p>${esc(step.subtitle || '')}</p></div>
    </div>`;

    if (step.review) {
      html += renderReview();
    } else {
      const type = state.answers.usageType;
      const hasTypeQs = step.questions.some((q) => q.showIf && q.showIf.usageType);
      if (hasTypeQs && type) {
        html += `<div class="type-banner"><b>${esc(type)}</b><span>โรงเรียนของคุณอยู่ในประเภท <strong>${esc(G.usageTypes[type].label)}</strong> — ระบบแสดงคำถามที่เกี่ยวข้องให้โดยอัตโนมัติ</span></div>`;
      }
      html += '<div class="qgrid">';
      let sepDone = false;
      step.questions.forEach((q) => {
        if (!sepDone && q.showIf && q.showIf.usageType && visible(q)) {
          html += `<div class="section-sep">คำถามเฉพาะประเภท ${esc(type)}</div>`;
          sepDone = true;
        }
        html += renderQuestion(q);
      });
      html += '</div>';
    }

    el.form.innerHTML = html;
    renderChrome();
  }

  function renderChrome() {
    // stepper
    el.stepper.innerHTML = STEPS.map((s, i) => {
      const cls = i === state.step ? 'is-current' : i < state.step || i <= state.maxStep ? (i < state.maxStep || i < state.step ? 'is-done' : '') : '';
      const canGo = i <= state.maxStep && i !== state.step;
      return `<li class="${cls}"><button type="button" data-go="${i}" ${canGo ? '' : 'disabled'}>
        <span class="num">${cls === 'is-done' ? ic('check') : ic(s.icon)}</span>
        <span class="lbl"><small>ขั้นที่ ${i + 1}</small><b>${esc(s.title)}</b></span></button></li>`;
    }).join('');

    // progress
    const pct = Math.round(((state.step) / (STEPS.length - 1)) * 100);
    el.progress.style.width = `${Math.max(4, pct)}%`;
    el.mStep.textContent = `ขั้นที่ ${state.step + 1}/${STEPS.length} · ${STEPS[state.step].title}`;

    // buttons
    el.back.innerHTML = `${ic('left')} ${state.step === 0 ? 'หน้าแรก' : 'ย้อนกลับ'}`;
    el.next.innerHTML = STEPS[state.step].review ? `${ic('send')} ส่งแบบสำรวจ` : `ถัดไป ${ic('right')}`;
    el.next.className = STEPS[state.step].review ? 'btn btn--accent' : 'btn btn--primary';

    renderGroup();
  }

  function renderGroup() {
    const g = getGroup();
    const row = (val, badge, text, placeholder) =>
      `<li class="${val ? 'set' : 'pending'}"><i>${val ? esc(badge) : '·'}</i><span>${val ? esc(text) : placeholder}</span></li>`;
    el.groupCard.innerHTML = `<h4>รหัสกลุ่มของโรงเรียน</h4>
      <div class="gc-code">${codeOf(g, true)}</div>
      <ul>
        ${row(g.type, g.type, g.type && G.usageTypes[g.type].label, 'ประเภทการใช้ DLTV')}
        ${row(g.tc, g.tc, G.teacherClass[g.tc], 'ครูครบชั้น / ไม่ครบชั้น')}
        ${row(g.tm, `.${g.tm}`, G.teacherMajor[g.tm], 'ครูครบ / ไม่ครบวิชาเอก')}
        ${row(g.loc, `.${g.loc}`, G.locations[g.loc], 'ลักษณะที่ตั้ง')}
      </ul>`;
    el.mCode.innerHTML = codeOf(g, false);
    el.mCode.classList.toggle('hidden', !g.type);
  }

  /* ---------------- formatting answers ---------------- */
  function labelOf(q, val) {
    if (val === OTHER) return `อื่น ๆ: ${state.answers[q.id + OTHER] || ''}`;
    const o = (q.type === 'cards' ? q.options : getOptions(q)).find((x) => x.value === val);
    if (!o) return val;
    if (q.role === 'usageType') return `${val} – ${o.label}`;
    return o.label;
  }
  function formatAnswer(q) {
    const v = state.answers[q.id];
    if (isEmpty(v) && q.type !== 'likert') return '';
    switch (q.type) {
      case 'checkbox': return v.map((x) => labelOf(q, x)).join(', ');
      case 'radio': case 'select': case 'cards': return labelOf(q, v);
      case 'likert': return q.rows.filter((r) => v && v[r.id]).map((r) => `${r.label}: ${v[r.id]} (${q.scale[v[r.id] - 1]})`).join('\n');
      default: return String(v).trim();
    }
  }

  function renderReview() {
    const g = getGroup();
    const desc = isComplete(g)
      ? `${G.usageTypes[g.type].label} → ${G.teacherClass[g.tc]} → ${G.teacherMajor[g.tm]} → ${G.locations[g.loc]}`
      : 'ข้อมูลการจัดกลุ่มยังไม่ครบ';
    let html = `<div class="review">
      <div class="review-group"><div><small style="opacity:.75">รหัสกลุ่มของโรงเรียน</small><div class="code">${codeOf(g)}</div></div><div class="desc">${esc(desc)}</div></div>`;
    STEPS.forEach((s, i) => {
      if (s.review) return;
      const items = s.questions.filter(visible);
      html += `<div class="review__block"><div class="review__head"><h3>${ic(s.icon)} ${esc(s.title)}</h3>
        <button type="button" data-go="${i}">${ic('edit')} แก้ไข</button></div><dl>${
        items.map((q) => {
          const a = formatAnswer(q);
          return `<dt>${esc(q.label)}</dt><dd>${a ? esc(a).replace(/\n/g, '<br>') : '<span class="empty">— ไม่ได้ระบุ —</span>'}</dd>`;
        }).join('')
      }</dl></div>`;
    });
    html += `<label class="confirm"><input type="checkbox" id="confirmChk" ${state.confirmed ? 'checked' : ''}>
      <span>ข้าพเจ้าขอรับรองว่าข้อมูลข้างต้นถูกต้องตามความเป็นจริง และยินยอมให้มูลนิธิฯ ใช้ข้อมูลเพื่อการพัฒนา DLTV</span></label></div>`;
    return html;
  }

  /* ---------------- validation ---------------- */
  function validateQ(q) {
    const v = state.answers[q.id];
    if (q.type === 'likert') {
      const missing = q.rows.filter((r) => !(v && v[r.id]));
      return q.required && missing.length ? `กรุณาให้คะแนนให้ครบทุกข้อ (เหลืออีก ${missing.length} ข้อ)` : '';
    }
    if (q.type === 'checkbox' || q.type === 'radio') {
      const arr = q.type === 'checkbox' ? v || [] : v ? [v] : [];
      if (q.required && !arr.length) return q.type === 'checkbox' ? 'กรุณาเลือกอย่างน้อย 1 ข้อ' : 'กรุณาเลือกคำตอบ';
      if (arr.includes(OTHER) && isEmpty(state.answers[q.id + OTHER])) return 'กรุณาระบุรายละเอียดในช่อง “อื่น ๆ”';
      return '';
    }
    if (isEmpty(v)) return q.required ? (['cards', 'select'].includes(q.type) ? 'กรุณาเลือกคำตอบ' : 'กรุณากรอกข้อมูล') : '';
    const s = String(v).trim();
    if (q.pattern && !new RegExp(q.pattern).test(s.replace(/[-\s]/g, ''))) return q.patternMsg || 'รูปแบบข้อมูลไม่ถูกต้อง';
    if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'รูปแบบอีเมลไม่ถูกต้อง';
    if (q.type === 'number') {
      const n = Number(s);
      if (!Number.isFinite(n) || !Number.isInteger(n)) return 'กรุณากรอกเป็นจำนวนเต็ม';
      if (q.min != null && n < q.min) return `ต้องไม่น้อยกว่า ${q.min}`;
    }
    return '';
  }

  function showError(q, msg) {
    const box = $(`.q[data-q="${q.id}"]`, el.form);
    if (!box) return;
    box.classList.toggle('has-error', !!msg);
    $('.q__err span', box).textContent = msg || '';
    if (q.type === 'likert') {
      const v = state.answers[q.id] || {};
      $$('.likert__row', box).forEach((r) => r.classList.toggle('is-missing', !!msg && !v[r.dataset.row]));
    }
  }

  function validateStep(i) {
    let first = null;
    STEPS[i].questions.filter(visible).forEach((q) => {
      const msg = validateQ(q);
      showError(q, msg);
      if (msg && !first) first = q;
    });
    return first;
  }

  // ตรวจทุกขั้น (ใช้ก่อนส่ง)
  function firstInvalidStep() {
    for (let i = 0; i < STEPS.length - 1; i++) {
      if (STEPS[i].questions.filter(visible).some((q) => validateQ(q))) return i;
    }
    return -1;
  }

  /* ---------------- events ---------------- */
  function onChange(e) {
    const t = e.target;
    if (t.id === 'confirmChk') { state.confirmed = t.checked; saveDraft(); return; }
    const name = t.name;
    if (!name) return;
    let qid = name;

    if (name.endsWith(OTHER)) {
      qid = name.slice(0, -OTHER.length);
      state.answers[name] = t.value;
    } else if (name.includes('.')) {
      const [id, row] = name.split('.');
      qid = id;
      state.answers[id] = { ...(state.answers[id] || {}), [row]: t.value };
      t.closest('.likert__row')?.classList.add('is-answered');
      t.closest('.likert__row')?.classList.remove('is-missing');
    } else if (t.type === 'checkbox') {
      state.answers[name] = $$(`input[name="${CSS.escape(name)}"]:checked`, el.form).map((x) => x.value);
    } else {
      state.answers[name] = t.value;
    }

    const q = Q_BY_ID[qid];
    if (q && $(`.q[data-q="${qid}"]`, el.form)?.classList.contains('has-error') && e.type === 'change') {
      const msg = validateQ(q);
      if (q.type !== 'likert' || !msg) showError(q, msg);
    } else if (q && e.type === 'input') {
      const box = $(`.q[data-q="${qid}"]`, el.form);
      if (box?.classList.contains('has-error') && !validateQ(q)) showError(q, '');
    }

    if (q && q.other) {
      const sel = q.type === 'checkbox' ? state.answers[qid] || [] : [state.answers[qid]];
      const other = $(`input[name="${qid}${OTHER}"]`, el.form);
      if (other) {
        const show = sel.includes(OTHER);
        other.classList.toggle('hidden', !show);
        if (show && t.value === OTHER && t.checked) other.focus();
      }
    }

    // อัปเดตคำถามที่ขึ้นกับข้อนี้
    dependents(qid).forEach((dq) => {
      sanitize(dq);
      const box = $(`.q[data-q="${dq.id}"]`, el.form);
      if (box) box.outerHTML = renderQuestion(dq);
    });
    refreshVisibility();
    if (q && q.role) renderGroup();
    if (!state.startedAt) state.startedAt = new Date().toISOString();
    saveDraft();
  }

  function refreshVisibility() {
    STEPS[state.step].questions.forEach((q) => {
      const box = $(`.q[data-q="${q.id}"]`, el.form);
      if (box) box.classList.toggle('hidden', !visible(q));
    });
  }

  async function checkDuplicate(code) {
    const box = $('.q[data-q="schoolCode"] .q__slot', el.form);
    if (!box || !CFG.API_URL || !/^(\d{8}|\d{10})$/.test(code)) { if (box) box.innerHTML = ''; return; }
    try {
      const r = await fetch(`${CFG.API_URL}?action=check&code=${encodeURIComponent(code)}`);
      const j = await r.json();
      box.innerHTML = j.ok && j.exists
        ? `<div class="notice notice--warn">${ic('info')}<span>โรงเรียนนี้เคยส่งแบบสำรวจแล้ว${j.submittedAt ? ` เมื่อ ${esc(new Date(j.submittedAt).toLocaleDateString('th-TH', { dateStyle: 'medium' }))}` : ''} — หากส่งอีกครั้ง ข้อมูลเดิมจะถูกแทนที่ด้วยข้อมูลใหม่</span></div>`
        : '';
    } catch { box.innerHTML = ''; }
  }

  function goTo(i) {
    state.step = Math.max(0, Math.min(STEPS.length - 1, i));
    state.maxStep = Math.max(state.maxStep, state.step);
    renderStep();
    saveDraft();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function next() {
    if (STEPS[state.step].review) return submit();
    const bad = validateStep(state.step);
    if (bad) {
      const box = $(`.q[data-q="${bad.id}"]`, el.form);
      box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => $('input:not([type=hidden]),select,textarea', box)?.focus({ preventScroll: true }), 350);
      toast('กรุณาตอบคำถามที่จำเป็นให้ครบ', true);
      return;
    }
    goTo(state.step + 1);
  }

  function back() {
    if (state.step === 0) { showView('landing'); return; }
    goTo(state.step - 1);
  }

  /* ---------------- submit ---------------- */
  function buildPayload() {
    const g = getGroup();
    const a = state.answers;
    const fields = [];
    const used = new Set();
    const add = (key, value) => {
      let k = key; let n = 2;
      while (used.has(k)) k = `${key} (${n++})`;
      used.add(k);
      fields.push({ key: k, value });
    };
    const raw = {};
    STEPS.forEach((s) => s.questions.filter(visible).forEach((q) => {
      raw[q.id] = a[q.id] ?? null;
      if (q.other && a[q.id + OTHER]) raw[q.id + OTHER] = a[q.id + OTHER];
      if (q.type === 'likert') {
        q.rows.forEach((r) => add(`${q.label} – ${r.label}`, a[q.id]?.[r.id] ? Number(a[q.id][r.id]) : ''));
      } else if (q.type === 'number') {
        add(q.label, isEmpty(a[q.id]) ? '' : Number(a[q.id]));
      } else {
        add(q.label, formatAnswer(q));
      }
    }));
    return {
      groupCode: codeOf(g),
      usageType: g.type,
      teacherClass: g.tc,
      teacherMajor: g.tm,
      teacherGroup: `${g.tc}.${g.tm}`,
      location: g.loc,
      schoolCode: String(a.schoolCode || '').trim(),
      schoolName: String(a.schoolName || '').trim(),
      province: a.province || '',
      area: String(a.area || '').trim(),
      fields,
      raw,
      meta: { startedAt: state.startedAt, submittedAt: new Date().toISOString(), userAgent: navigator.userAgent, version: CFG.VERSION }
    };
  }

  let submitting = false;
  async function submit() {
    if (submitting) return;
    const badStep = firstInvalidStep();
    if (badStep >= 0) {
      toast(`ข้อมูลในขั้น “${STEPS[badStep].title}” ยังไม่ครบ`, true);
      goTo(badStep);
      setTimeout(() => validateStep(badStep), 50);
      return;
    }
    if (!state.confirmed) {
      toast('กรุณาติ๊กยืนยันความถูกต้องของข้อมูลก่อนส่ง', true);
      $('.confirm', el.form)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    submitting = true;
    const label = el.next.innerHTML;
    el.next.disabled = true;
    el.back.disabled = true;
    el.next.innerHTML = '<span class="spinner"></span> กำลังส่ง...';
    const payload = buildPayload();
    try {
      let res;
      if (!CFG.API_URL) {
        await sleep(900);
        res = { ok: true, id: `DEMO-${Date.now().toString(36).toUpperCase()}`, demo: true };
        try {
          const list = JSON.parse(localStorage.getItem('dltv-demo-responses') || '[]');
          list.push({ ...payload, id: res.id });
          localStorage.setItem('dltv-demo-responses', JSON.stringify(list));
        } catch { /* ignore */ }
      } else {
        // ส่งเป็น text/plain เพื่อหลีกเลี่ยง CORS preflight ของ Apps Script
        const r = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action: 'submit', data: payload }) });
        res = await r.json();
      }
      if (!res.ok) throw new Error(res.error || 'ส่งข้อมูลไม่สำเร็จ');
      clearDraft();
      showDone(res, payload);
    } catch (err) {
      console.error(err);
      toast(`ส่งไม่สำเร็จ: ${err.message || 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'} (ข้อมูลยังถูกบันทึกไว้)`, true, 6000);
      el.next.innerHTML = label;
    } finally {
      submitting = false;
      el.next.disabled = false;
      el.back.disabled = false;
    }
  }

  function showDone(res, payload) {
    const g = getGroup();
    el.done.innerHTML = `<div class="done__icon">${ic('check')}</div>
      <h2>ส่งแบบสำรวจเรียบร้อยแล้ว</h2>
      <p class="muted">ขอขอบคุณ${esc(payload.schoolName)}ที่สละเวลาให้ข้อมูล<br>ข้อมูลของท่านมีคุณค่าต่อการพัฒนา DLTV</p>
      <div class="ref"><small>เลขอ้างอิง</small><b>${esc(res.id)}</b></div><br>
      <div class="group-pill">กลุ่ม <b>${esc(payload.groupCode)}</b> · ${esc(G.usageTypes[g.type].short)} · ${esc(G.locations[g.loc])}</div>
      ${res.updated ? `<div class="notice notice--info" style="justify-content:center">${ic('refresh')}<span>ระบบได้แทนที่ข้อมูลที่โรงเรียนเคยส่งไว้ก่อนหน้าแล้ว</span></div><br>` : ''}
      ${res.demo ? `<div class="demo-note">${ic('info')}<span><b>โหมดทดลอง:</b> ยังไม่ได้ตั้งค่า API_URL ใน config.js ข้อมูลจึงถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น</span></div>` : ''}
      <div class="done__actions">
        <button class="btn btn--primary" id="btnAgain">${ic('refresh')} ทำแบบสำรวจของโรงเรียนอื่น</button>
        <a class="btn btn--ghost" href="dashboard.html">${ic('chart')} ดูภาพรวม</a>
      </div>`;
    state = freshState();
    showView('done');
    $('#btnAgain').addEventListener('click', () => { state = freshState(); startSurvey(); });
  }

  /* ---------------- views ---------------- */
  function showView(v) {
    el.landing.classList.toggle('hidden', v !== 'landing');
    el.survey.classList.toggle('hidden', v !== 'survey');
    el.done.classList.toggle('hidden', v !== 'done');
    if (v === 'landing') renderLanding();
    window.scrollTo({ top: 0 });
  }
  function startSurvey() {
    if (!state.startedAt) state.startedAt = new Date().toISOString();
    showView('survey');
    renderStep();
  }
  function hasDraft() { return Object.keys(state.answers).length > 0; }

  function renderLanding() {
    const qCount = STEPS.reduce((n, s) => n + s.questions.length, 0);
    $('#heroEyebrow').innerHTML = `${ic('sparkle')} ปีการศึกษา ${esc(CFG.YEAR)}`;
    $('#metaTime').innerHTML = `${ic('clock')} ใช้เวลาประมาณ 10–15 นาที`;
    $('#metaSteps').innerHTML = `${ic('review')} ${STEPS.length} ขั้นตอน · ~${qCount} ข้อ`;
    $('#metaSave').innerHTML = `${ic('shield')} บันทึกแบบร่างอัตโนมัติ`;
    const draft = hasDraft();
    el.start.innerHTML = draft ? `ทำต่อจากที่ค้างไว้ ${ic('right')}` : `เริ่มทำแบบสำรวจ ${ic('right')}`;
    el.reset.classList.toggle('hidden', !draft);
    el.draftNote.classList.toggle('hidden', !draft);
    if (draft) el.draftNote.innerHTML = `${ic('save')} มีแบบร่างที่บันทึกไว้ (ถึงขั้นที่ ${state.maxStep + 1}: ${esc(STEPS[state.maxStep].title)})`;
  }

  let toastTimer;
  function toast(msg, error = false, ms = 3200) {
    el.toast.innerHTML = `${ic(error ? 'alert' : 'check')} <span>${esc(msg)}</span>`;
    el.toast.classList.toggle('toast--error', error);
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
  }

  /* ---------------- init ---------------- */
  function init() {
    document.title = CFG.TITLE;
    $('#footYear').textContent = new Date().getFullYear() + 543;
    $('#navDashboard').innerHTML = `${ic('chart')} <span>ภาพรวมผลสำรวจ</span>`;

    el.form.addEventListener('change', onChange);
    el.form.addEventListener('input', (e) => { if (!['radio', 'checkbox'].includes(e.target.type)) onChange(e); });
    el.form.addEventListener('submit', (e) => e.preventDefault());
    el.form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !['radio', 'checkbox'].includes(e.target.type)) { e.preventDefault(); next(); }
    });
    el.form.addEventListener('focusout', (e) => {
      if (e.target.name === 'schoolCode') checkDuplicate(String(e.target.value).trim());
    });
    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go && !go.disabled) goTo(Number(go.dataset.go));
    });
    el.next.addEventListener('click', next);
    el.back.addEventListener('click', back);
    el.start.addEventListener('click', startSurvey);
    el.reset.addEventListener('click', () => { clearDraft(); state = freshState(); startSurvey(); });

    showView('landing');
  }

  init();
})();
