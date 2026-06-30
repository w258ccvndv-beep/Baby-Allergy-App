/* ===========================================================================
 * Tiny Tastes — Baby Allergen Tracker
 * A dependency-free, offline-first PWA. All data lives on-device in
 * localStorage; nothing is sent anywhere.
 * =========================================================================== */
(function () {
  'use strict';

  const STORE_KEY = 'tinyTastes.v1';
  const SCHEMA_VERSION = 1;
  const VALID_STATUSES = ['not_started', 'in_progress', 'established', 'reaction', 'avoiding'];
  const VALID_REACTIONS = ['none', 'mild', 'moderate', 'severe'];

  /* ---- Default allergen catalogue (the "Big 9" + common extras) --------- */
  const DEFAULT_ALLERGENS = [
    { name: 'Peanut',    emoji: '🥜', category: 'Peanut',    ideas: 'Thin smooth peanut butter mixed into warm water, breastmilk/formula, or stirred into purée. Never whole peanuts or thick globs (choking risk).' },
    { name: 'Egg',       emoji: '🥚', category: 'Egg',       ideas: 'Well-cooked scrambled egg mashed soft, or hard-boiled yolk/white mashed into purée.' },
    { name: 'Cow’s Milk (Dairy)', emoji: '🥛', category: 'Milk', ideas: 'Plain whole-milk yogurt or a little grated cheese. (Plain cow’s milk as a drink waits until ~12 months.)' },
    { name: 'Tree Nuts', emoji: '🌰', category: 'Tree Nut',  ideas: 'Smooth almond/cashew butter thinned into purée. Introduce nuts one type at a time.' },
    { name: 'Soy',       emoji: '🫘', category: 'Soy',       ideas: 'Silken tofu mashed, edamame purée, or a little plain soy yogurt.' },
    { name: 'Wheat',     emoji: '🌾', category: 'Wheat',     ideas: 'Iron-fortified wheat cereal, a strip of soft toast, or well-cooked pasta.' },
    { name: 'Fish',      emoji: '🐟', category: 'Fish',      ideas: 'Well-cooked, flaked low-mercury fish (salmon, cod) — bones carefully removed, mashed soft.' },
    { name: 'Shellfish', emoji: '🦐', category: 'Shellfish', ideas: 'Well-cooked shellfish finely minced or puréed. Introduce after other allergens are going well.' },
    { name: 'Sesame',    emoji: '🫓', category: 'Sesame',    ideas: 'Smooth tahini thinned into purée or a little hummus.' },
  ];

  const REACTIONS = [
    { key: 'none',     label: 'No reaction', color: 'var(--green)' },
    { key: 'mild',     label: 'Mild',        color: 'var(--amber)' },
    { key: 'moderate', label: 'Moderate',    color: '#ff6a00' },
    { key: 'severe',   label: 'Severe',      color: 'var(--red)' },
  ];

  const SYMPTOMS = [
    'Hives / welts', 'Skin redness or rash', 'Swelling (lips, face, eyes)',
    'Vomiting', 'Diarrhea', 'Runny / stuffy nose', 'Coughing or wheezing',
    'Trouble breathing', 'Pale / floppy / very sleepy', 'Lots of crying / distress',
  ];

  const SEVERE_FLAGS = ['Trouble breathing', 'Swelling (lips, face, eyes)', 'Pale / floppy / very sleepy'];

  const STATUS_LABEL = {
    not_started: 'Not started',
    in_progress: 'Introducing',
    established: 'Tolerated',
    reaction: 'Had a reaction',
    avoiding: 'Avoiding',
  };

  /* ---------------------------- State / store --------------------------- */
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return migrate(JSON.parse(raw));
    } catch (e) {}
    return null; // triggers onboarding
  }

  /* Validate + normalize a persisted/imported document into the current shape.
   * Returns null if the input can't be recognized as Tiny Tastes data so the
   * app falls back to onboarding instead of crashing on bad/old/foreign files. */
  function migrate(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.allergens)) return null;
    // self-contained id generator (uid() may be in its TDZ during initial load)
    const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
    const str = (v, d) => (typeof v === 'string' ? v : d);

    const child = (data.child && typeof data.child === 'object') ? data.child : {};
    const allergens = data.allergens
      .filter(a => a && typeof a === 'object')
      .map(a => ({
        id: str(a.id, rid()),
        name: str(a.name, 'Food'),
        emoji: str(a.emoji, '🍴'),
        category: str(a.category, str(a.name, '')),
        ideas: str(a.ideas, ''),
        status: VALID_STATUSES.includes(a.status) ? a.status : 'not_started',
        notes: str(a.notes, ''),
        exposures: Array.isArray(a.exposures)
          ? a.exposures.filter(e => e && typeof e === 'object').map(e => ({
              id: str(e.id, rid()),
              date: str(e.date, new Date().toISOString()),
              amount: str(e.amount, ''),
              reaction: VALID_REACTIONS.includes(e.reaction) ? e.reaction : 'none',
              symptoms: Array.isArray(e.symptoms) ? e.symptoms.filter(s => typeof s === 'string') : [],
              notes: str(e.notes, ''),
            }))
          : [],
      }));

    return {
      version: SCHEMA_VERSION,
      child: { name: str(child.name, '').trim() || 'Baby', birthdate: str(child.birthdate, '') },
      allergens,
      seenDisclaimer: !!data.seenDisclaimer,
      createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
    };
  }

  function seedState(child) {
    return {
      version: SCHEMA_VERSION,
      child: child,
      allergens: DEFAULT_ALLERGENS.map((a, i) => ({
        id: 'a' + i + '_' + Date.now(),
        name: a.name, emoji: a.emoji, category: a.category, ideas: a.ideas,
        status: 'not_started',
        notes: '',
        exposures: [],
      })),
      seenDisclaimer: false,
      createdAt: Date.now(),
    };
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ------------------------------ Helpers ------------------------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const el = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    // Return the single root element, or the whole fragment when the template
    // has multiple sibling roots (so none are silently dropped on append).
    return t.content.childNodes.length === 1 ? t.content.firstChild : t.content;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  function ageString(birthdate) {
    if (!birthdate) return '';
    const b = new Date(birthdate), now = new Date();
    let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
    if (now.getDate() < b.getDate()) months--;
    if (months < 0) return 'not born yet';
    if (months < 1) {
      const days = Math.floor((now - b) / 86400000);
      return days + (days === 1 ? ' day old' : ' days old');
    }
    if (months < 24) return months + (months === 1 ? ' month old' : ' months old');
    const y = Math.floor(months / 12), m = months % 12;
    return y + 'y' + (m ? ' ' + m + 'm' : '') + ' old';
  }
  function ageMonths(birthdate) {
    if (!birthdate) return null;
    const b = new Date(birthdate), now = new Date();
    let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
    if (now.getDate() < b.getDate()) months--;
    return months;
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  function fmtTime(iso) { return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function dayKey(iso) { const d = new Date(iso); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function relativeDay(iso) {
    const d = new Date(iso); const today = new Date();
    const diff = Math.round((new Date(today.getFullYear(),today.getMonth(),today.getDate()) - new Date(d.getFullYear(),d.getMonth(),d.getDate())) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7 && diff > 0) return diff + ' days ago';
    return fmtDate(iso);
  }
  function nowLocalInput() {
    const d = new Date(); const off = d.getTimezoneOffset();
    return new Date(d - off * 60000).toISOString().slice(0, 16);
  }

  function allExposures() {
    const out = [];
    state.allergens.forEach(a => a.exposures.forEach(e => out.push(Object.assign({ allergen: a }, e))));
    return out.sort((x, y) => new Date(y.date) - new Date(x.date));
  }

  // Allergens introduced recently that still need watching (2h window).
  function activeWatch() {
    const now = Date.now();
    const out = [];
    state.allergens.forEach(a => a.exposures.forEach(e => {
      const age = now - new Date(e.date).getTime();
      if (age >= 0 && age <= 2 * 3600 * 1000 && e.reaction === 'none') {
        out.push({ allergen: a, exposure: e, minsLeft: Math.max(0, Math.round((2 * 3600 * 1000 - age) / 60000)) });
      }
    }));
    return out;
  }

  function recomputeStatus(a) {
    if (a.status === 'avoiding') return; // user override stays
    const hasReaction = a.exposures.some(e => e.reaction && e.reaction !== 'none');
    const clean = a.exposures.filter(e => e.reaction === 'none').length;
    if (hasReaction) a.status = 'reaction';
    else if (clean >= 3) a.status = 'established';
    else if (a.exposures.length > 0) a.status = 'in_progress';
    else a.status = 'not_started';
  }

  /* ============================ Rendering =============================== */
  const view = $('#view');
  const titleEl = $('#topbar-title');
  const leftBtn = $('#topbar-left');
  const rightBtn = $('#topbar-right');
  let currentTab = 'home';
  let detailId = null;

  function setTitle(t) { titleEl.textContent = t; }

  function render() {
    try {
      renderInner();
    } catch (err) {
      // Never leave the user on a blank screen — offer a recovery path.
      view.innerHTML = '';
      view.appendChild(el(`<div class="empty"><div class="big">⚠️</div><p>Something went wrong displaying your data.<br>Your saved data is untouched.</p></div>`));
      const reset = el(`<button class="btn danger center-cta">Reset app</button>`);
      reset.onclick = () => {
        if (confirm('Erase all data and start over? This cannot be undone.')) {
          localStorage.removeItem(STORE_KEY); state = null; detailId = null; render();
        }
      };
      view.appendChild(reset);
    }
  }

  function renderInner() {
    if (!state) return renderOnboarding();
    if (!state.seenDisclaimer) return renderDisclaimerGate();

    leftBtn.hidden = !detailId;
    rightBtn.hidden = false;

    if (detailId) return renderDetail(detailId);

    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === currentTab));
    if (currentTab === 'home') renderHome();
    else if (currentTab === 'foods') renderFoods();
    else if (currentTab === 'timeline') renderTimeline();
    else if (currentTab === 'learn') renderLearn();
    view.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  /* ---------------------------- Onboarding ------------------------------ */
  function renderOnboarding() {
    leftBtn.hidden = true; rightBtn.hidden = true;
    setTitle('Welcome');
    view.innerHTML = '';
    view.appendChild(el(`
      <div>
        <div style="text-align:center;margin:30px 0 10px;">
          <div style="font-size:64px;">🥄</div>
          <h1 class="large-title" style="margin-bottom:6px;">Tiny Tastes</h1>
          <p class="subtitle">Introduce common allergens to your little one — safely, one food at a time.</p>
        </div>
        <div class="card">
          <div class="field">
            <label>Baby's name (or nickname)</label>
            <input id="ob-name" type="text" placeholder="e.g. Olive" autocomplete="off" />
          </div>
          <div class="field">
            <label>Date of birth (optional)</label>
            <input id="ob-dob" type="date" />
          </div>
          <button class="btn" id="ob-start">Get started</button>
        </div>
        <p class="disclaimer">Tiny Tastes is a personal tracking tool, not medical advice. Always talk with your pediatrician before introducing allergens — especially if your baby has eczema, a known food allergy, or a family history of allergies.</p>
      </div>
    `));
    $('#ob-start').onclick = () => {
      const name = $('#ob-name').value.trim() || 'Baby';
      const dob = $('#ob-dob').value || '';
      state = seedState({ name, birthdate: dob });
      save();
      currentTab = 'home';
      render();
    };
  }

  function renderDisclaimerGate() {
    leftBtn.hidden = true; rightBtn.hidden = true;
    setTitle('Before you start');
    view.innerHTML = '';
    view.appendChild(el(`
      <div>
        <h1 class="large-title">A quick note</h1>
        <div class="banner danger" style="margin-top:8px;">
          <strong>This app does not give medical advice.</strong>
          It helps you keep a record. Your pediatrician or allergist is your source of truth.
        </div>
        <div class="prose">
          <ul>
            <li>Talk to your doctor before starting — particularly with eczema, prior reactions, or family allergy history.</li>
            <li>Introduce <strong>one</strong> new allergen at a time, earlier in the day, when baby is healthy.</li>
            <li>Watch closely for ~2 hours afterward.</li>
            <li><strong>Call emergency services (911) immediately</strong> for trouble breathing, swelling of the face/lips/tongue, repeated vomiting, or a baby who becomes pale, floppy, or very sleepy.</li>
          </ul>
        </div>
        <button class="btn center-cta" id="dg-ok">I understand — continue</button>
      </div>
    `));
    $('#dg-ok').onclick = () => { state.seenDisclaimer = true; save(); render(); };
  }

  /* ------------------------------- Home --------------------------------- */
  function ringSvg(done, total) {
    const r = 42, c = 2 * Math.PI * r;
    const pct = total ? done / total : 0;
    return `<svg width="96" height="96" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="var(--fill)" stroke-width="9"/>
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="url(#g)" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/>
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/>
      </linearGradient></defs>
    </svg>`;
  }

  function renderHome() {
    setTitle('Tiny Tastes');
    const total = state.allergens.length;
    const tolerated = state.allergens.filter(a => a.status === 'established').length;
    const reacted = state.allergens.filter(a => a.status === 'reaction');
    const started = state.allergens.filter(a => a.exposures.length > 0).length;
    const months = ageMonths(state.child.birthdate);
    const watch = activeWatch();
    const nextUp = state.allergens.filter(a => a.exposures.length === 0).slice(0, 3);

    view.innerHTML = '';
    const c = el('<div></div>');

    c.appendChild(el(`
      <div>
        <h1 class="large-title">Hi ${esc(state.child.name)} 👋</h1>
        <p class="subtitle">${state.child.birthdate ? esc(ageString(state.child.birthdate)) : 'Let’s explore new foods together'}</p>
      </div>
    `));

    // readiness note for young babies
    if (months !== null && months < 4) {
      c.appendChild(el(`<div class="banner info"><strong>Not quite yet</strong>Most babies start solids around 4–6 months, once they can sit with support and show interest in food. Check timing with your pediatrician.</div>`));
    }

    // active watch windows
    watch.forEach(w => {
      c.appendChild(el(`<div class="banner watch"><strong>👀 Watching ${esc(w.allergen.name)}</strong>Introduced ${fmtTime(w.exposure.date)}. Keep an eye out for reactions for about ${w.minsLeft} more min. If anything seems off, see “What to watch for” in Learn.</div>`));
    });

    // progress hero
    const hero = el(`
      <div class="card">
        <div class="hero">
          <div class="ring">${ringSvg(tolerated, total)}<div class="ring-label"><div class="ring-num">${tolerated}/${total}</div><div class="ring-cap">tolerated</div></div></div>
          <div class="hero-text">
            <h2>${started} of ${total} started</h2>
            <p>${tolerated} tolerated well${reacted.length ? ` · ${reacted.length} to watch` : ''}</p>
          </div>
        </div>
      </div>
    `);
    c.appendChild(hero);

    c.appendChild(el(`<button class="btn" id="home-log">＋ Log a food</button>`));

    if (reacted.length) {
      c.appendChild(el(`<div class="section-title">Needs attention</div>`));
      const list = el('<div class="list"></div>');
      reacted.forEach(a => list.appendChild(foodRow(a)));
      c.appendChild(list);
    }

    if (nextUp.length) {
      c.appendChild(el(`<div class="section-title">Suggested next</div>`));
      const list = el('<div class="list"></div>');
      nextUp.forEach(a => list.appendChild(foodRow(a)));
      c.appendChild(list);
    }

    c.appendChild(el(`<p class="disclaimer">Not medical advice. When in doubt, call your pediatrician.</p>`));
    view.appendChild(c);

    $('#home-log').onclick = () => openLogSheet(null);
    bindFoodRows(c);
  }

  /* ------------------------------- Foods -------------------------------- */
  function statusBadge(a) { return `<span class="badge ${a.status}">${STATUS_LABEL[a.status]}</span>`; }

  function foodRow(a) {
    const last = a.exposures[0] ? a.exposures.reduce((m, e) => new Date(e.date) > new Date(m.date) ? e : m) : null;
    const sub = a.exposures.length
      ? `${a.exposures.length} ${a.exposures.length === 1 ? 'time' : 'times'} · last ${relativeDay(last.date)}`
      : 'Not introduced yet';
    const row = el(`
      <button class="row" data-food="${a.id}">
        <span class="emoji">${esc(a.emoji)}</span>
        <span class="row-main">
          <div class="row-title">${esc(a.name)}</div>
          <div class="row-sub">${esc(sub)}</div>
        </span>
        ${statusBadge(a)}
        <span class="chev">›</span>
      </button>
    `);
    return row;
  }

  function bindFoodRows(root) {
    (root || view).querySelectorAll('[data-food]').forEach(b => {
      b.onclick = () => { detailId = b.dataset.food; render(); };
    });
  }

  function renderFoods() {
    setTitle('Foods');
    view.innerHTML = '';
    const c = el('<div></div>');
    c.appendChild(el(`<h1 class="large-title">Foods</h1><p class="subtitle">Tap a food to log a taste or see its history.</p>`));

    const order = { reaction: 0, in_progress: 1, not_started: 2, established: 3, avoiding: 4 };
    const sorted = state.allergens.slice().sort((a, b) => (order[a.status] - order[b.status]));
    const list = el('<div class="list"></div>');
    sorted.forEach(a => list.appendChild(foodRow(a)));
    c.appendChild(list);

    c.appendChild(el(`<button class="btn secondary center-cta" id="add-custom">＋ Add a custom food</button>`));
    view.appendChild(c);
    bindFoodRows(c);
    $('#add-custom').onclick = openAddFoodSheet;
  }

  /* --------------------------- Allergen detail -------------------------- */
  function renderDetail(id) {
    const a = state.allergens.find(x => x.id === id);
    if (!a) { detailId = null; return render(); }
    setTitle(a.name);
    view.innerHTML = '';
    const c = el('<div></div>');

    c.appendChild(el(`
      <div style="text-align:center;margin:14px 0 8px;">
        <div style="font-size:56px;">${esc(a.emoji)}</div>
        <h1 class="large-title" style="margin:6px 0 8px;">${esc(a.name)}</h1>
        <div>${statusBadge(a)}</div>
      </div>
    `));

    if (a.status === 'reaction') {
      c.appendChild(el(`<div class="banner danger"><strong>A reaction was logged.</strong>Hold off on this food and check with your pediatrician or allergist before trying again.</div>`));
    }

    c.appendChild(el(`<button class="btn" id="d-log">＋ Log a taste of ${esc(a.name)}</button>`));

    if (a.ideas) {
      c.appendChild(el(`<div class="section-title">Serving ideas</div><div class="card"><p style="margin:0;font-size:14px;line-height:1.5;color:var(--text-2)">${esc(a.ideas)}</p></div>`));
    }

    c.appendChild(el(`<div class="section-title">History</div>`));
    if (!a.exposures.length) {
      c.appendChild(el(`<div class="card"><p style="margin:0;color:var(--text-2)">No tastes logged yet.</p></div>`));
    } else {
      const list = el('<div class="list"></div>');
      a.exposures.slice().sort((x, y) => new Date(y.date) - new Date(x.date)).forEach(e => {
        const rx = REACTIONS.find(r => r.key === e.reaction) || REACTIONS[0];
        const sym = (e.symptoms && e.symptoms.length) ? ` · ${e.symptoms.length} symptom${e.symptoms.length > 1 ? 's' : ''}` : '';
        const row = el(`
          <button class="row" data-exp="${e.id}">
            <span class="tl-dot" style="background:${rx.color};margin-top:0;width:12px;height:12px;"></span>
            <span class="row-main">
              <div class="row-title">${fmtDate(e.date)} · ${fmtTime(e.date)}</div>
              <div class="row-sub">${esc(rx.label)}${e.amount ? ' · ' + esc(e.amount) : ''}${sym}${e.notes ? ' · ' + esc(e.notes) : ''}</div>
            </span>
            <span class="chev">›</span>
          </button>
        `);
        row.onclick = () => openExposureDetail(a, e);
        list.appendChild(row);
      });
      c.appendChild(list);
    }

    // status override + notes + delete
    c.appendChild(el(`<div class="section-title">Manage</div>`));
    const manage = el('<div class="card"></div>');
    manage.appendChild(el(`<div class="field"><label>Status</label></div>`));
    const seg = el(`<div class="seg"></div>`);
    ['not_started','in_progress','established','reaction','avoiding'].forEach(s => {
      const b = el(`<button class="${a.status===s?'active':''}" style="font-size:12px;">${STATUS_LABEL[s]}</button>`);
      b.onclick = () => { a.status = s; save(); render(); };
      seg.appendChild(b);
    });
    manage.appendChild(seg);
    manage.appendChild(el(`<div class="field" style="margin-top:14px;"><label>Notes</label><textarea id="d-notes" placeholder="Anything you want to remember…">${esc(a.notes||'')}</textarea></div>`));
    const delBtn = el(`<button class="btn danger" id="d-del">Delete this food</button>`);
    manage.appendChild(delBtn);
    c.appendChild(manage);

    view.appendChild(c);

    $('#d-log').onclick = () => openLogSheet(a.id);
    $('#d-notes').onchange = (ev) => { a.notes = ev.target.value; save(); };
    delBtn.onclick = () => {
      if (confirm(`Delete ${a.name} and its history?`)) {
        state.allergens = state.allergens.filter(x => x.id !== a.id);
        save(); detailId = null; render();
      }
    };
    leftBtn.onclick = () => { detailId = null; render(); };
  }

  function openExposureDetail(a, e) {
    const rx = REACTIONS.find(r => r.key === e.reaction) || REACTIONS[0];
    const body = el(`<div>
      <div class="kv"><span class="k">When</span><span>${fmtDate(e.date)} · ${fmtTime(e.date)}</span></div>
      <div class="kv"><span class="k">Reaction</span><span style="color:${rx.color};font-weight:600">${esc(rx.label)}</span></div>
      ${e.amount ? `<div class="kv"><span class="k">Amount</span><span>${esc(e.amount)}</span></div>` : ''}
      ${(e.symptoms&&e.symptoms.length)?`<div class="kv"><span class="k">Symptoms</span><span style="text-align:right;max-width:60%">${esc(e.symptoms.join(', '))}</span></div>`:''}
      ${e.notes ? `<div class="kv"><span class="k">Notes</span><span style="text-align:right;max-width:60%">${esc(e.notes)}</span></div>` : ''}
    </div>`);
    const del = el(`<button class="btn danger center-cta">Delete this entry</button>`);
    del.onclick = () => {
      a.exposures = a.exposures.filter(x => x.id !== e.id);
      recomputeStatus(a); save(); closeSheet(); render();
    };
    body.appendChild(del);
    openSheet('Taste of ' + a.name, body);
  }

  /* ------------------------------ Timeline ------------------------------ */
  function renderTimeline() {
    setTitle('Timeline');
    view.innerHTML = '';
    const c = el('<div></div>');
    c.appendChild(el(`<h1 class="large-title">Timeline</h1>`));
    const all = allExposures();
    if (!all.length) {
      c.appendChild(el(`<div class="empty"><div class="big">📅</div><p>No tastes logged yet.<br>Your history will appear here.</p></div>`));
      view.appendChild(c);
      return;
    }
    let lastDay = null, dayBox = null;
    all.forEach(e => {
      const k = dayKey(e.date);
      if (k !== lastDay) {
        lastDay = k;
        dayBox = el(`<div class="tl-day"><div class="tl-date">${relativeDay(e.date)}</div><div class="list"></div></div>`);
        c.appendChild(dayBox);
      }
      const rx = REACTIONS.find(r => r.key === e.reaction) || REACTIONS[0];
      const row = el(`
        <button class="row" >
          <span class="emoji">${esc(e.allergen.emoji)}</span>
          <span class="row-main">
            <div class="row-title">${esc(e.allergen.name)}</div>
            <div class="row-sub">${fmtTime(e.date)} · <span style="color:${rx.color}">${esc(rx.label)}</span>${e.amount ? ' · ' + esc(e.amount) : ''}</div>
          </span>
          <span class="chev">›</span>
        </button>`);
      row.onclick = () => openExposureDetail(e.allergen, e);
      $('.list', dayBox).appendChild(row);
    });
    view.appendChild(c);
  }

  /* ------------------------------- Learn -------------------------------- */
  function renderLearn() {
    setTitle('Learn');
    view.innerHTML = '';
    view.appendChild(el(`
      <div>
        <h1 class="large-title">Learn</h1>
        <div class="banner danger"><strong>Emergency signs — call 911</strong>Trouble breathing or noisy breathing, swelling of the lips/tongue/face, repeated vomiting, or a baby who turns pale, floppy, or very sleepy. Don't wait.</div>

        <div class="prose card">
          <h4>The basics</h4>
          <ul>
            <li>Start solids around <strong>4–6 months</strong>, once baby can sit with support and shows interest. Confirm timing with your pediatrician.</li>
            <li>Introducing allergens <strong>early and regularly</strong> may help reduce the risk of developing food allergies.</li>
            <li>Offer one new allergen at a time so you know what caused any reaction.</li>
          </ul>

          <h4>How to introduce a new allergen</h4>
          <ul>
            <li>Pick a day baby is <strong>healthy</strong> (no cold, fever, or bad eczema flare).</li>
            <li>Offer it <strong>earlier in the day</strong>, not right before bed, so you can watch.</li>
            <li>Start with a <strong>small amount</strong>; if all is well, gradually offer more.</li>
            <li>Keep it in the diet <strong>regularly</strong> (a few times a week) once tolerated.</li>
          </ul>

          <h4>What to watch for (first ~2 hours)</h4>
          <ul>
            <li><strong>Mild:</strong> a few hives, mild redness, some sneezing or a runny nose.</li>
            <li><strong>More serious:</strong> widespread hives, vomiting, swelling, coughing/wheezing, trouble breathing, or unusual sleepiness/floppiness.</li>
          </ul>

          <h4>Safety while feeding</h4>
          <ul>
            <li>Always supervise; baby should be <strong>sitting upright</strong>.</li>
            <li>Avoid choking hazards — <strong>no whole nuts, no globs of nut butter, no hard chunks.</strong> Thin and smooth instead.</li>
          </ul>
        </div>

        <p class="disclaimer">Tiny Tastes provides general information for convenience only and is <strong>not a substitute for professional medical advice</strong>. Guidelines vary by country and child. Always follow your pediatrician's or allergist's guidance, especially if your baby has eczema, a known allergy, or a family history of allergies.</p>
      </div>
    `));
  }

  /* ----------------------------- Log sheet ------------------------------ */
  function openLogSheet(allergenId) {
    let reaction = 'none';
    let symptoms = [];
    const body = el('<div></div>');

    // food selector
    const foodField = el(`<div class="field"><label>Which food?</label><select id="ls-food"></select></div>`);
    const sel = $('select', foodField);
    state.allergens.forEach(a => {
      const o = document.createElement('option');
      o.value = a.id; o.textContent = a.emoji + '  ' + a.name;
      if (a.id === allergenId) o.selected = true;
      sel.appendChild(o);
    });
    body.appendChild(foodField);

    body.appendChild(el(`<div class="field"><label>When</label><input id="ls-when" type="datetime-local" value="${nowLocalInput()}" max="${nowLocalInput()}"/></div>`));
    body.appendChild(el(`<div class="field"><label>Amount (optional)</label><input id="ls-amount" type="text" placeholder="e.g. ½ teaspoon" autocomplete="off"/></div>`));

    // reaction segmented
    body.appendChild(el(`<div class="field"><label>Reaction</label></div>`));
    const seg = el(`<div class="seg"></div>`);
    REACTIONS.forEach(r => {
      const b = el(`<button class="r-${r.key} ${r.key==='none'?'active':''}">${r.label}</button>`);
      b.onclick = () => { reaction = r.key; seg.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); toggleSymptoms(); };
      seg.appendChild(b);
    });
    body.appendChild(seg);

    // symptoms (only when reaction != none)
    const symWrap = el(`<div class="field" id="ls-symwrap" style="display:none;margin-top:14px;"><label>Symptoms seen</label><div class="chips" id="ls-syms"></div></div>`);
    const symBox = $('#ls-syms', symWrap);
    SYMPTOMS.forEach(s => {
      const ch = el(`<button class="chip" type="button">${esc(s)}</button>`);
      ch.onclick = () => {
        const i = symptoms.indexOf(s);
        if (i >= 0) { symptoms.splice(i, 1); ch.classList.remove('active'); }
        else { symptoms.push(s); ch.classList.add('active'); }
        checkSevere();
      };
      symBox.appendChild(ch);
    });
    body.appendChild(symWrap);

    const severeBanner = el(`<div class="banner danger" id="ls-severe" style="display:none;">⚠️ Some of these can be signs of a serious reaction. If your baby is struggling to breathe, swelling, or becoming floppy/pale, <strong>call 911 now.</strong></div>`);
    body.appendChild(severeBanner);

    body.appendChild(el(`<div class="field"><label>Notes (optional)</label><textarea id="ls-notes" placeholder="How did it go? Anything to remember?"></textarea></div>`));

    const saveBtn = el(`<button class="btn">Save</button>`);
    body.appendChild(saveBtn);

    function toggleSymptoms() {
      symWrap.style.display = reaction === 'none' ? 'none' : 'block';
      if (reaction === 'none') { symptoms = []; symBox.querySelectorAll('.chip').forEach(c => c.classList.remove('active')); }
      checkSevere();
    }
    function checkSevere() {
      const danger = reaction === 'severe' || symptoms.some(s => SEVERE_FLAGS.includes(s));
      severeBanner.style.display = danger ? 'block' : 'none';
    }

    saveBtn.onclick = () => {
      const a = state.allergens.find(x => x.id === sel.value);
      if (!a) return;
      const whenVal = $('#ls-when', body).value;
      const exp = {
        id: uid(),
        date: whenVal ? new Date(whenVal).toISOString() : new Date().toISOString(),
        amount: $('#ls-amount', body).value.trim(),
        reaction: reaction,
        symptoms: symptoms.slice(),
        notes: $('#ls-notes', body).value.trim(),
      };
      a.exposures.push(exp);
      recomputeStatus(a);
      save();
      closeSheet();
      render();
    };

    openSheet('Log a taste', body);
  }

  function openAddFoodSheet() {
    const body = el(`<div>
      <div class="field"><label>Food name</label><input id="af-name" type="text" placeholder="e.g. Kiwi" autocomplete="off"/></div>
      <div class="field"><label>Emoji (optional)</label><input id="af-emoji" type="text" placeholder="🥝" maxlength="2"/></div>
      <button class="btn" id="af-save">Add food</button>
    </div>`);
    $('#af-save', body).onclick = () => {
      const name = $('#af-name', body).value.trim();
      if (!name) return;
      state.allergens.push({ id: uid(), name, emoji: $('#af-emoji', body).value.trim() || '🍴', category: name, ideas: '', status: 'not_started', notes: '', exposures: [] });
      save(); closeSheet(); render();
    };
    openSheet('Add a food', body);
  }

  /* ----------------------------- Settings ------------------------------- */
  function openSettings() {
    const body = el('<div></div>');
    body.appendChild(el(`
      <div class="field"><label>Baby's name</label><input id="st-name" type="text" value="${esc(state.child.name)}"/></div>
      <div class="field"><label>Date of birth</label><input id="st-dob" type="date" value="${esc(state.child.birthdate||'')}"/></div>
    `));
    const saveProfile = el(`<button class="btn secondary">Save profile</button>`);
    body.appendChild(saveProfile);

    body.appendChild(el(`<div class="section-title">Your data</div>`));
    body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">Everything is stored only on this device. Export a backup so you don't lose it (e.g. if you clear Safari, or to move to a new phone).</p>`));
    const exportBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">⬇︎ Export backup (.json)</button>`);
    const importBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">⬆︎ Import backup</button>`);
    const resetBtn = el(`<button class="btn danger">Reset everything</button>`);
    const fileInput = el(`<input type="file" accept="application/json,.json" style="display:none"/>`);
    body.appendChild(exportBtn); body.appendChild(importBtn); body.appendChild(resetBtn); body.appendChild(fileInput);

    body.appendChild(el(`<p class="disclaimer">Tiny Tastes is a tracking tool and does not provide medical advice.</p>`));

    saveProfile.onclick = () => {
      state.child.name = $('#st-name', body).value.trim() || 'Baby';
      state.child.birthdate = $('#st-dob', body).value || '';
      save(); closeSheet(); render();
    };
    exportBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `tiny-tastes-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = () => {
      const f = fileInput.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = migrate(JSON.parse(reader.result));
          if (!data) throw new Error('bad file');
          state = data; save(); closeSheet(); render();
        } catch (e) { alert('Sorry, that file could not be read.'); }
      };
      reader.readAsText(f);
    };
    resetBtn.onclick = () => {
      if (confirm('Erase all data and start over? This cannot be undone.')) {
        localStorage.removeItem(STORE_KEY); state = null; detailId = null; closeSheet(); render();
      }
    };

    openSheet('Settings', body);
  }

  /* ------------------------------ Sheets -------------------------------- */
  const modalRoot = $('#modal-root');
  function openSheet(title, bodyNode) {
    closeSheet();
    const backdrop = el(`<div class="sheet-backdrop"></div>`);
    const sheet = el(`<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div><div class="sheet-head"><h3>${esc(title)}</h3><button class="sheet-close">Done</button></div></div>`);
    sheet.appendChild(bodyNode);
    modalRoot.appendChild(backdrop);
    modalRoot.appendChild(sheet);
    backdrop.onclick = closeSheet;
    $('.sheet-close', sheet).onclick = closeSheet;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ------------------------------- Wire up ------------------------------ */
  document.querySelectorAll('.tab').forEach(t => {
    t.onclick = () => { currentTab = t.dataset.tab; detailId = null; render(); };
  });
  rightBtn.onclick = () => { if (state) openSettings(); };

  render();
})();
