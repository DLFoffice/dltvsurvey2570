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
  const isInput = (q) => q.type !== 'heading';
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAST_DOC_KEY = 'dltv-survey-last-doc';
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

  /* ระบบคำนวณกลุ่มเองจากข้อเท็จจริง (classify.js) — โรงเรียนไม่ได้เลือกเอง */
  const CLS = window.DLTV_CLASSIFY;
  const SHOW_GROUP = !!CFG.SHOW_GROUP_TO_RESPONDENT;
  let cls = null;
  function recompute() {
    const a = state.answers;
    cls = CLS.classify(a);
    const lv = a.levels || [];
    const typeReady = lv.length > 0 && lv.every((l) => a.grades && a.grades[l] && a.grades[l].dltv);
    const teacherTotal = Object.values(a.majors || {}).reduce((n, x) => n + (Number(x) || 0), 0);
    a._type = typeReady ? cls.type : null;
    a._tc = typeReady && teacherTotal > 0 ? cls.tc : null;
    a._tm = teacherTotal > 0 ? cls.tm : null;
    a._loc = a.terrain && a.borderDist ? cls.loc : null;
    return cls;
  }
  function getGroup() {
    const a = state.answers;
    return { type: a._type || null, tc: a._tc || null, tm: a._tm || null, loc: a._loc || null };
  }
  function codeOf(g = getGroup(), html = false) {
    const p = (v) => (v ? esc(v) : html ? '<span class="q">?</span>' : '?');
    return `${p(g.type)}-${p(g.tc)}.${p(g.tm)}.${p(g.loc)}`;
  }
  const isComplete = (g = getGroup()) => g.type && g.tc && g.tm && g.loc;
  const typeLabel = (t) => (G.usageTypes[t] || G.otherTypes[t] || { label: t || '-', short: t || '-' });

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
  const dependents = (qid) => ALL_Q.filter((q) => q.optionsFrom === qid || q.excludeAnswer === qid || q.rowsFrom === qid);
  const sumObj = (o) => Object.values(o || {}).reduce((n, x) => n + (Number(x) || 0), 0);

  function sanitize(q) {
    if (q.type === 'gradeMatrix') {
      const rows = state.answers[q.rowsFrom] || [];
      const cur = state.answers[q.id] || {};
      const defaults = Object.fromEntries(q.cols.filter((c) => c.default != null).map((c) => [c.id, c.default]));
      const out = {};
      rows.forEach((r) => { out[r] = { ...defaults, ...(cur[r] || {}) }; });
      state.answers[q.id] = out;
      return;
    }
    if (q.type !== 'checkbox' || q.options) return;
    const allowed = getOptions(q).map((o) => o.value);
    const cur = state.answers[q.id];
    if (Array.isArray(cur)) state.answers[q.id] = cur.filter((v) => allowed.includes(v));
  }

  function gmSummary(q) {
    const d = state.answers[q.id] || {};
    const rows = state.answers[q.rowsFrom] || [];
    const st = rows.reduce((n, r) => n + (Number((d[r] || {}).students) || 0), 0);
    const rm = rows.reduce((n, r) => n + Math.max(1, Number((d[r] || {}).rooms) || 1), 0);
    return `รวม ${rows.length} ชั้น · นักเรียน ${st} คน · ${rm} ห้องเรียน`;
  }
  function updateSums(q) {
    const box = $(`[data-sum="${q.id}"]`, el.form);
    if (!box) return;
    box.textContent = q.type === 'gradeMatrix' ? gmSummary(q) : `${sumObj(state.answers[q.id])} คน`;
  }

  /* ---------------- rendering: questions ---------------- */
  function renderQuestion(q, i = 0) {
    if (q.type === 'heading') {
      return `<div class="q q--heading ${visible(q) ? '' : 'hidden'}" data-q="${q.id}" style="--i:${i}">
        <div class="section-sep">${esc(q.label)}</div>${q.help ? `<span class="q__help">${esc(q.help)}</span>` : ''}</div>`;
    }
    const v = state.answers[q.id];
    const cls = ['q', q.half && 'q--half', q.third && 'q--third', !visible(q) && 'hidden'].filter(Boolean).join(' ');
    const req = q.required ? '<span class="req" aria-hidden="true">*</span>' : '';
    const isGroup = ['radio', 'checkbox', 'cards', 'likert', 'gradeMatrix', 'numberGrid'].includes(q.type);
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
      case 'gradeMatrix': {
        const rows = state.answers[q.rowsFrom] || [];
        if (!rows.length) {
          body = `<div class="notice notice--info">${ic('info')}<span>กรุณาเลือก “${esc(Q_BY_ID[q.rowsFrom].label)}” ในขั้นที่ 1 ก่อน</span></div>`;
          break;
        }
        const data = v || {};
        const cell = (r, c, val) => {
          const name = `${q.id}::${r}::${c.id}`;
          if (c.type === 'toggle') {
            return `<label class="gm__cell gm__tog"><input type="checkbox" name="${esc(name)}" value="1" ${val === true ? 'checked' : ''}><span class="switch" aria-hidden="true"></span><small>${esc(c.label)}</small></label>`;
          }
          if (c.type === 'select') {
            return `<label class="gm__cell gm__cell--wide"><small>${esc(c.label)}</small><select class="select select--sm" name="${esc(name)}"><option value="">— เลือก —</option>${
              c.options.map((o) => `<option value="${esc(o.value)}" ${o.value === val ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
          }
          return `<label class="gm__cell"><small>${esc(c.label)}</small><input class="input input--sm" type="number" inputmode="numeric" min="${c.min ?? 0}" name="${esc(name)}" value="${esc(val ?? '')}"></label>`;
        };
        body = `<div class="gm" role="group" aria-labelledby="l_${q.id}">
          <div class="gm__head"><span>ชั้น</span>${q.cols.map((c) => `<span>${esc(c.label)}</span>`).join('')}</div>
          ${rows.map((r) => `<div class="gm__row" data-row="${esc(r)}"><b class="gm__grade">${esc(r)}</b>${q.cols.map((c) => cell(r, c, (data[r] || {})[c.id])).join('')}</div>`).join('')}
          <div class="gm__tools"><span class="gm__sum" data-sum="${q.id}">${gmSummary(q)}</span>
            ${rows.length > 1 ? `<button type="button" class="linkbtn" data-copy="${q.id}">${ic('refresh')} ใช้ค่าการใช้ DLTV ของ ${esc(rows[0])} กับทุกชั้น</button>` : ''}</div>
        </div>`;
        break;
      }
      case 'numberGrid': {
        const data = v || {};
        body = `<div class="ng" role="group" aria-labelledby="l_${q.id}">${q.rows.map((r) => {
          const name = `${q.id}::${r.id}`;
          return `<div class="ng__row"><span>${esc(r.label)}</span><div class="ng__ctl">
            <button type="button" class="ng__btn" data-step="-1" data-name="${esc(name)}" aria-label="ลด">−</button>
            <input class="input input--sm" type="number" inputmode="numeric" min="0" name="${esc(name)}" value="${esc(data[r.id] ?? '')}" placeholder="0" aria-label="${esc(r.label)}">
            <button type="button" class="ng__btn" data-step="1" data-name="${esc(name)}" aria-label="เพิ่ม">+</button></div></div>`;
        }).join('')}
          <div class="ng__total"><span>${esc(q.totalLabel || 'รวม')}</span><b data-sum="${q.id}">${sumObj(data)} คน</b></div></div>`;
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

    return `<div class="${cls}" data-q="${q.id}" style="--i:${Math.min(i, 8)}">${label}${body}
      ${q.help ? `<span class="q__help">${esc(q.help)}</span>` : ''}
      <span class="q__slot"></span>
      <span class="q__err" role="alert">${ic('alert')}<span></span></span>
    </div>`;
  }

  /* ---------------- rendering: step ---------------- */
  function renderStep(dir = 'fwd') {
    const step = STEPS[state.step];
    STEPS.forEach((s) => s.questions.forEach(sanitize));
    recompute();
    let html = `<div class="step-head">
      <div class="step-head__icon">${ic(step.icon)}</div>
      <div><small>ขั้นที่ ${state.step + 1} จาก ${STEPS.length}</small><h2>${esc(step.title)}</h2><p>${esc(step.subtitle || '')}</p></div>
    </div>`;

    if (step.review) {
      html += renderReview();
    } else {
      html += '<div class="qgrid">';
      step.questions.forEach((q, i) => { html += renderQuestion(q, i); });
      html += '</div>';
    }

    el.form.innerHTML = html;
    // แอนิเมชันเปลี่ยนขั้น (ซ้าย/ขวา ตามทิศทาง)
    el.form.classList.remove('anim-fwd', 'anim-back');
    void el.form.offsetWidth;
    el.form.classList.add(dir === 'back' ? 'anim-back' : 'anim-fwd');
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
    if (!SHOW_GROUP) {
      el.groupCard.innerHTML = `<h4>${ic('sparkle')} จัดกลุ่มอัตโนมัติ</h4>
        <p class="gc-note">โรงเรียนไม่ต้องเลือกกลุ่มเอง ระบบจะประมวลผลจากข้อมูลชั้นเรียน ครู และสภาพพื้นที่ที่กรอก</p>
        <p class="gc-note"><b>กรุณาตอบตามข้อเท็จจริง</b> เพื่อให้มูลนิธิฯ สนับสนุนได้ตรงกับบริบทของโรงเรียน</p>`;
      el.mCode.classList.add('hidden');
      return;
    }
    const g = getGroup();
    const row = (val, badge, text, placeholder) =>
      `<li class="${val ? 'set' : 'pending'}"><i>${val ? esc(badge) : '·'}</i><span>${val ? esc(text) : placeholder}</span></li>`;
    el.groupCard.innerHTML = `<h4>รหัสกลุ่มของโรงเรียน</h4>
      <div class="gc-code">${codeOf(g, true)}</div>
      <ul>
        ${row(g.type, g.type, g.type && typeLabel(g.type).label, 'ประเภทการใช้ DLTV')}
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
  function gmRowText(q, d) {
    return q.cols.map((c) => {
      const val = d[c.id];
      if (c.type === 'toggle') return val === true ? c.label : '';
      if (isEmpty(val)) return '';
      if (c.type === 'select') return `${c.label}: ${(c.options.find((o) => o.value === val) || {}).label || val}`;
      return `${c.label} ${val}`;
    }).filter(Boolean).join(' · ');
  }
  function formatAnswer(q) {
    const v = state.answers[q.id];
    if (isEmpty(v) && q.type !== 'likert') return '';
    switch (q.type) {
      case 'checkbox': return v.map((x) => labelOf(q, x)).join(', ');
      case 'radio': case 'select': case 'cards': return labelOf(q, v);
      case 'likert': return q.rows.filter((r) => v && v[r.id]).map((r) => `${r.label}: ${v[r.id]} (${q.scale[v[r.id] - 1]})`).join('\n');
      case 'gradeMatrix': return (state.answers[q.rowsFrom] || []).map((r) => `${r}: ${gmRowText(q, (v || {})[r] || {})}`).join('\n');
      case 'numberGrid': {
        const parts = q.rows.filter((r) => Number(v[r.id]) > 0).map((r) => `${r.label} ${Number(v[r.id])}`);
        return `${parts.join(', ') || '-'} (รวม ${sumObj(v)} คน)`;
      }
      default: return String(v).trim();
    }
  }

  function renderReview() {
    recompute();
    const g = getGroup();
    const desc = isComplete(g)
      ? `${typeLabel(g.type).label} → ${G.teacherClass[g.tc]} → ${G.teacherMajor[g.tm]} → ${G.locations[g.loc]}`
      : 'ข้อมูลการจัดกลุ่มยังไม่ครบ';
    let html = `<div class="review">${SHOW_GROUP
      ? `<div class="review-group"><div><small style="opacity:.75">รหัสกลุ่มของโรงเรียน</small><div class="code">${codeOf(g)}</div></div><div class="desc">${esc(desc)}</div></div>`
      : `<div class="notice notice--info">${ic('sparkle')}<span>ระบบจะจัดกลุ่มโรงเรียนจากข้อมูลข้างล่างโดยอัตโนมัติ กรุณาตรวจสอบให้ตรงกับข้อเท็จจริง โดยเฉพาะ <b>ข้อมูลรายชั้นเรียน</b> และ <b>จำนวนครูแยกวิชาเอก</b></span></div>`}`;
    STEPS.forEach((s, i) => {
      if (s.review) return;
      const items = s.questions.filter((q) => visible(q) && isInput(q));
      html += `<div class="review__block"><div class="review__head"><h3>${ic(s.icon)} ${esc(s.title)}</h3>
        <button type="button" data-go="${i}">${ic('edit')} แก้ไข</button></div><dl>${
        items.map((q) => {
          const a = formatAnswer(q);
          return `<dt>${esc(q.label)}</dt><dd>${a ? esc(a).replace(/\n/g, '<br>') : '<span class="empty">— ไม่ได้ระบุ —</span>'}</dd>`;
        }).join('')
      }</dl></div>`;
    });
    html += `<label class="confirm"><input type="checkbox" id="confirmChk" ${state.confirmed ? 'checked' : ''}>
      <span>ข้าพเจ้าขอรับรองว่าข้อมูลข้างต้นถูกต้องตามความเป็นจริง และยินยอมให้มูลนิธิฯ ใช้ข้อมูลเพื่อการพัฒนา DLTV</span></label>
      <div class="doc-preview"><span>${ic('review')} หลังส่งแล้ว ท่านจะพิมพ์หรือบันทึก <b>เอกสารยืนยัน (PDF)</b> ให้${esc(state.answers.certifierPosition === OTHER ? 'ผู้รับรอง' : state.answers.certifierPosition || 'ผู้รับรอง')}ลงนามได้</span>
        <button type="button" class="btn btn--ghost btn--sm" id="btnPreviewDoc">${ic('review')} ดูตัวอย่างเอกสาร</button></div></div>`;
    return html;
  }

  /* ---------------- validation ---------------- */
  function validateQ(q) {
    const v = state.answers[q.id];
    if (q.type === 'gradeMatrix') {
      const rows = state.answers[q.rowsFrom] || [];
      if (!rows.length) return 'กรุณาเลือกระดับชั้นที่เปิดสอนในขั้นที่ 1 ก่อน';
      const bad = gmBadRows(q);
      return bad.length ? `กรุณากรอกข้อมูลให้ครบและถูกต้อง: ${bad.join(', ')}` : '';
    }
    if (q.type === 'numberGrid') {
      const d = v || {};
      if (q.rows.some((r) => !isEmpty(d[r.id]) && (!Number.isInteger(Number(d[r.id])) || Number(d[r.id]) < 0))) return 'กรุณากรอกจำนวนเต็มตั้งแต่ 0 ขึ้นไป';
      if (q.required && sumObj(d) < (q.minTotal || 1)) return `กรุณากรอกจำนวนครูอย่างน้อย ${q.minTotal || 1} คน`;
      return '';
    }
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
      if (q.max != null && n > q.max) return `ต้องไม่เกิน ${q.max}`;
    }
    return '';
  }

  function gmBadRows(q) {
    const d = state.answers[q.id] || {};
    return (state.answers[q.rowsFrom] || []).filter((r) => q.cols.some((c) => {
      if (!c.required) return false;
      const val = (d[r] || {})[c.id];
      if (isEmpty(val)) return true;
      if (c.type === 'number') { const n = Number(val); return !Number.isInteger(n) || n < (c.min ?? 0); }
      return false;
    }));
  }
  function showError(q, msg) {
    const box = $(`.q[data-q="${q.id}"]`, el.form);
    if (!box || !isInput(q)) return;
    box.classList.toggle('has-error', !!msg);
    $('.q__err span', box).textContent = msg || '';
    if (q.type === 'likert') {
      const v = state.answers[q.id] || {};
      $$('.likert__row', box).forEach((r) => r.classList.toggle('is-missing', !!msg && !v[r.dataset.row]));
    }
    if (q.type === 'gradeMatrix') {
      const bad = msg ? gmBadRows(q) : [];
      $$('.gm__row', box).forEach((r) => r.classList.toggle('is-missing', bad.includes(r.dataset.row)));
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

    if (name.includes('::')) {
      const parts = name.split('::');
      qid = parts[0];
      const cur = { ...(state.answers[qid] || {}) };
      if (parts.length === 3) cur[parts[1]] = { ...(cur[parts[1]] || {}), [parts[2]]: t.type === 'checkbox' ? t.checked : t.value };
      else cur[parts[1]] = t.value;
      state.answers[qid] = cur;
      if (Q_BY_ID[qid]) updateSums(Q_BY_ID[qid]);
      if (e.type === 'change') t.closest('.gm__row')?.classList.remove('is-missing');
    } else if (name.endsWith(OTHER)) {
      qid = name.slice(0, -OTHER.length);
      state.answers[name] = t.value;
    } else if (name.includes('.')) {
      const [id, row] = name.split('.');
      qid = id;
      state.answers[id] = { ...(state.answers[id] || {}), [row]: t.value };
      t.closest('.likert__row')?.classList.add('is-answered');
      t.closest('.likert__row')?.classList.remove('is-missing');
    } else if (t.type === 'checkbox') {
      const ex = Q_BY_ID[name] && Q_BY_ID[name].exclusive;
      if (ex && t.checked) { // ตัวเลือกเฉพาะ เช่น "ไม่มี" จะล้างตัวเลือกอื่น และกลับกัน
        $$(`input[name="${CSS.escape(name)}"]`, el.form).forEach((x) => {
          if (x !== t && (t.value === ex || x.value === ex)) x.checked = false;
        });
      }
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
    recompute();
    refreshVisibility();
    if (q && q.role) renderGroup();
    if (CFG.AUTO_ADVANCE && q && e.type === 'change' && t.type === 'radio' && t.checked && t.value !== OTHER) {
      if (name.includes('.')) scheduleNextRow(t, q);
      else if (['cards', 'radio'].includes(q.type)) scheduleAdvance(q);
    }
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
    clearTimeout(advTimer);
    const target = Math.max(0, Math.min(STEPS.length - 1, i));
    const dir = target < state.step ? 'back' : 'fwd';
    state.step = target;
    state.maxStep = Math.max(state.maxStep, state.step);
    renderStep(dir);
    saveDraft();
    window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
  }

  /* ---------------- auto-advance & focus ---------------- */
  let advTimer;
  function focusBox(box) {
    if (!box) return;
    box.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
    box.classList.remove('is-focus');
    void box.offsetWidth;
    box.classList.add('is-focus');
    setTimeout(() => box.classList.remove('is-focus'), 1500);
  }
  // หลังเลือกคำตอบ: ไปข้อที่ยังไม่ได้ตอบถัดไป หรือถ้าครบทั้งขั้นแล้วไปขั้นถัดไป
  function scheduleAdvance(q, delay = 380) {
    clearTimeout(advTimer);
    advTimer = setTimeout(() => {
      const step = STEPS[state.step];
      if (step.review) return;
      const qs = step.questions.filter((x) => visible(x) && isInput(x));
      const idx = qs.indexOf(q);
      if (idx < 0) return;
      const nextQ = qs.slice(idx + 1).find((x) => x.required && validateQ(x));
      if (nextQ) { focusBox($(`.q[data-q="${nextQ.id}"]`, el.form)); return; }
      if (qs.some((x) => validateQ(x))) return;
      el.next.classList.add('is-pulse');
      advTimer = setTimeout(() => { el.next.classList.remove('is-pulse'); next(); }, 420);
    }, delay);
  }
  function scheduleNextRow(input, q) {
    const box = input.closest('.q');
    const rows = $$('.likert__row', box);
    const cur = input.closest('.likert__row');
    const nextRow = rows.slice(rows.indexOf(cur) + 1).find((r) => !r.classList.contains('is-answered'));
    clearTimeout(advTimer);
    if (nextRow) advTimer = setTimeout(() => focusBox(nextRow), 300);
    else if (rows.every((r) => r.classList.contains('is-answered'))) scheduleAdvance(q, 300);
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
    const c = recompute();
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
    STEPS.forEach((s) => s.questions.filter((q) => visible(q) && isInput(q)).forEach((q) => {
      raw[q.id] = a[q.id] ?? null;
      if (q.other && a[q.id + OTHER]) raw[q.id + OTHER] = a[q.id + OTHER];
      if (q.type === 'likert') {
        q.rows.forEach((r) => add(`${q.label} – ${r.label}`, a[q.id]?.[r.id] ? Number(a[q.id][r.id]) : ''));
      } else if (q.type === 'number') {
        add(q.label, isEmpty(a[q.id]) ? '' : Number(a[q.id]));
      } else if (q.type === 'gradeMatrix') {
        (a[q.rowsFrom] || []).forEach((r) => add(`ชั้น ${r}`, gmRowText(q, (a[q.id] || {})[r] || {})));
      } else if (q.type === 'numberGrid') {
        q.rows.forEach((r) => add(`ครูวิชาเอก – ${r.label}`, Number((a[q.id] || {})[r.id]) || 0));
      } else {
        add(q.label, formatAnswer(q));
      }
    }));
    add('รวมนักเรียน (คน)', c.totals.students);
    add('รวมห้องเรียน (ห้อง)', c.totals.sections);
    add('รวมครูผู้สอน (คน)', c.totals.teachers);
    // ค่าการจัดกลุ่มจากหน้าเว็บ (Apps Script จะคำนวณซ้ำจาก raw และใช้ค่าที่คำนวณเองเป็นค่าจริง)
    return {
      groupCode: c.code,
      usageType: c.type,
      teacherClass: c.tc,
      teacherMajor: c.tm,
      teacherGroup: `${c.tc}.${c.tm}`,
      location: c.loc,
      classification: { reasons: c.reasons, flags: c.flags, missingMajors: c.missingMajors, totals: c.totals },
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

  /* ---------------- เอกสารยืนยัน (พิมพ์ / บันทึกเป็น PDF) ---------------- */
  function buildDoc(ref, { draft = false, submittedAt = new Date() } = {}) {
    const a = state.answers;
    const g = getGroup();
    const pos = (id) => (a[id] === OTHER ? a[id + OTHER] || '' : a[id] || '');
    const dline = (v) => (v ? esc(v) : '........................................................');
    const date = new Date(submittedAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
    const groupDesc = isComplete(g)
      ? `${typeLabel(g.type).label} · ${G.teacherClass[g.tc]} · ${G.teacherMajor[g.tm]} · ${G.locations[g.loc]}` : '-';

    const sections = STEPS.filter((s) => !s.review).map((s, i) => {
      const rows = s.questions.filter((q) => visible(q) && isInput(q)).map((q) => {
        const v = formatAnswer(q);
        return `<tr><th>${esc(q.label)}</th><td>${v ? esc(v).replace(/\n/g, '<br>') : '<span class="pdoc__empty">-</span>'}</td></tr>`;
      }).join('');
      return `<section class="pdoc__sec"><h2>ตอนที่ ${i + 1} ${esc(s.title)}</h2><table class="pdoc__ans">${rows}</table></section>`;
    }).join('');

    return `<div class="pdoc ${draft ? 'pdoc--draft' : ''}">
      ${draft ? '<div class="pdoc__draft">ฉบับร่าง · ยังไม่ได้ส่งแบบสำรวจ</div>' : ''}
      <header class="pdoc__head">
        <img src="assets/img/logo-foundation.png" alt="">
        <div><h1>แบบยืนยันข้อมูลการสำรวจโรงเรียนที่ใช้ DLTV</h1>
          <p>ปีการศึกษา ${esc(CFG.YEAR)}</p><p>${esc(CFG.SUBTITLE)}</p></div>
        <img src="assets/img/logo-dltv.png" alt="">
      </header>
      <table class="pdoc__meta">
        <tr><th>เลขอ้างอิง</th><td><b>${esc(ref)}</b></td><th>วันที่</th><td>${esc(date)}</td></tr>
        <tr><th>โรงเรียน</th><td colspan="3">${esc(a.schoolName || '-')} (รหัส ${esc(a.schoolCode || '-')}) · ${esc(a.area || '')} · จ.${esc(a.province || '')}</td></tr>
        ${SHOW_GROUP ? `<tr><th>รหัสกลุ่ม</th><td colspan="3"><b class="pdoc__code">${esc(codeOf(g))}</b> ${esc(groupDesc)}</td></tr>` : ''}
      </table>
      ${sections}
      <section class="pdoc__sign">
        <p class="pdoc__cert">ข้าพเจ้าขอรับรองว่าข้อมูลข้างต้นถูกต้องตามความเป็นจริง และยินยอมให้มูลนิธิการศึกษาทางไกลผ่านดาวเทียม ในพระบรมราชูปถัมภ์ ใช้ข้อมูลเพื่อการพัฒนา DLTV</p>
        <div class="pdoc__signs">
          <div><p class="pdoc__role">ผู้ให้ข้อมูล</p><p class="pdoc__line">ลงชื่อ ......................................................</p>
            <p>( ${dline(a.respondentName)} )</p><p>ตำแหน่ง ${dline(pos('respondentRole'))}</p><p>วันที่ ........ / ........ / ............</p></div>
          <div><p class="pdoc__role">ผู้รับรองข้อมูล</p><p class="pdoc__line">ลงชื่อ ......................................................</p>
            <p>( ${dline(a.certifierName)} )</p><p>ตำแหน่ง ${dline(pos('certifierPosition'))}</p><p>${esc(a.schoolName || '')}</p><p>วันที่ ........ / ........ / ............</p></div>
        </div>
      </section>
      <footer class="pdoc__foot">เอกสารนี้สร้างจากระบบแบบสำรวจโรงเรียนที่ใช้ DLTV · เลขอ้างอิง ${esc(ref)}</footer>
    </div>`;
  }

  function printDoc(html, ref) {
    let host = $('#printDoc');
    if (!host) { host = document.createElement('div'); host.id = 'printDoc'; document.body.appendChild(host); }
    host.innerHTML = html;
    const oldTitle = document.title;
    document.title = `เอกสารยืนยัน DLTV ${ref || ''}`.trim();
    const restore = () => { document.title = oldTitle; window.removeEventListener('afterprint', restore); };
    window.addEventListener('afterprint', restore);
    const imgs = $$('img', host);
    Promise.all(imgs.map((im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))))
      .then(() => setTimeout(() => window.print(), 120));
  }

  function showDone(res, payload) {
    const g = getGroup();
    const docHtml = buildDoc(res.id, { submittedAt: payload.meta.submittedAt });
    try { localStorage.setItem(LAST_DOC_KEY, JSON.stringify({ html: docHtml, ref: res.id, school: payload.schoolName })); } catch { /* ignore */ }
    el.done.innerHTML = `<div class="done__icon">${ic('check')}</div>
      <h2>ส่งแบบสำรวจเรียบร้อยแล้ว</h2>
      <p class="muted">ขอขอบคุณ${esc(payload.schoolName)}ที่สละเวลาให้ข้อมูล<br>ข้อมูลของท่านมีคุณค่าต่อการพัฒนา DLTV</p>
      <div class="ref"><small>เลขอ้างอิง</small><b>${esc(res.id)}</b></div><br>
      ${SHOW_GROUP ? `<div class="group-pill">กลุ่ม <b>${esc(payload.groupCode)}</b> · ${esc(typeLabel(payload.usageType).short)} · ${esc(G.locations[payload.location])}</div>` : ''}
      ${res.updated ? `<div class="notice notice--info" style="justify-content:center">${ic('refresh')}<span>ระบบได้แทนที่ข้อมูลที่โรงเรียนเคยส่งไว้ก่อนหน้าแล้ว</span></div><br>` : ''}
      ${res.demo ? `<div class="demo-note">${ic('info')}<span><b>โหมดทดลอง:</b> ยังไม่ได้ตั้งค่า API_URL ใน config.js ข้อมูลจึงถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น</span></div>` : ''}
      <div class="doc-card">
        <div class="doc-card__icon">${ic('review')}</div>
        <div class="doc-card__text"><b>เอกสารยืนยันข้อมูล (PDF)</b><span>พิมพ์หรือบันทึกเป็น PDF ให้ผู้รับรอง (${esc(payload.raw.certifierName || 'ผู้อำนวยการโรงเรียน')}) ลงนาม เพื่อเป็นหลักฐานยืนยันอีกทาง</span></div>
        <button class="btn btn--accent" id="btnPrint">${ic('save')} บันทึก PDF</button>
      </div>
      <div class="done__actions">
        <button class="btn btn--ghost" id="btnAgain">${ic('refresh')} ทำแบบสำรวจของโรงเรียนอื่น</button>
      </div>`;
    state = freshState();
    showView('done');
    $('#btnAgain').addEventListener('click', () => { state = freshState(); startSurvey(); });
    $('#btnPrint').addEventListener('click', () => printDoc(docHtml, res.id));
  }

  /* ---------------- views ---------------- */
  function showView(v) {
    clearTimeout(advTimer);
    [['landing', el.landing], ['survey', el.survey], ['done', el.done]].forEach(([k, node]) => {
      node.classList.toggle('hidden', v !== k);
      node.classList.remove('view-in');
      if (v === k) { void node.offsetWidth; node.classList.add('view-in'); }
    });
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
    let last = null;
    try { last = JSON.parse(localStorage.getItem(LAST_DOC_KEY)); } catch { /* ignore */ }
    $('#lastDoc').innerHTML = last ? `<button type="button" class="linkbtn" id="btnLastDoc">${ic('save')} พิมพ์เอกสารยืนยันที่ส่งล่าสุด (${esc(last.school || '')} · ${esc(last.ref)})</button>` : '';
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
    $('#navDashboard').innerHTML = `${ic('lock')} <span>สำหรับผู้ดูแล</span>`;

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
      const stepBtn = e.target.closest('.ng__btn');
      if (stepBtn) {
        const inp = $(`input[name="${CSS.escape(stepBtn.dataset.name)}"]`, el.form);
        if (inp) {
          inp.value = Math.max(0, (Number(inp.value) || 0) + Number(stepBtn.dataset.step));
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      const copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) {
        const q = Q_BY_ID[copyBtn.dataset.copy];
        const rows = state.answers[q.rowsFrom] || [];
        const d = state.answers[q.id] || {};
        const first = d[rows[0]] || {};
        rows.slice(1).forEach((r) => { d[r] = { ...(d[r] || {}), dltv: first.dltv, materials: first.materials, combined: first.combined }; });
        state.answers[q.id] = d;
        const box = $(`.q[data-q="${q.id}"]`, el.form);
        box.outerHTML = renderQuestion(q);
        recompute(); saveDraft();
        toast('คัดลอกค่าการใช้ DLTV ไปทุกชั้นแล้ว');
        return;
      }
      if (e.target.closest('#btnPreviewDoc')) { printDoc(buildDoc('ฉบับร่าง', { draft: true }), 'ฉบับร่าง'); return; }
      if (e.target.closest('#btnLastDoc')) {
        try { const d = JSON.parse(localStorage.getItem(LAST_DOC_KEY)); if (d) printDoc(d.html, d.ref); } catch { /* ignore */ }
        return;
      }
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
