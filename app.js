/* ===========================================================================
 * Tiny Tastes — Baby Allergen Tracker
 * A dependency-free, offline-first PWA. All data lives on-device in
 * localStorage; nothing is sent anywhere.
 * =========================================================================== */
(function () {
  'use strict';

  const STORE_KEY = 'tinyTastes.v1';
  const SCHEMA_VERSION = 1;
  // Human-readable build tag, surfaced in Settings and attached to feedback
  // emails so reports can be matched to a version. Bump alongside sw.js CACHE.
  const APP_VERSION = 'v14';
  // Where the Settings "Send feedback" button addresses email. Change this to
  // your own address (or clear it to hide the button).
  const FEEDBACK_EMAIL = 'tinytasteapp@gmail.com';
  const VALID_STATUSES = ['not_started', 'in_progress', 'established', 'reaction', 'avoiding'];
  const VALID_REACTIONS = ['none', 'mild', 'moderate', 'severe'];

  // How many clean (no-reaction) tries mark a food as "Tolerated". The user
  // picks this during setup; older docs without it fall back to the default.
  const DEFAULT_TOLERANCE_TARGET = 3;
  const TOLERANCE_MIN = 1, TOLERANCE_MAX = 10;
  function clampTolerance(n) {
    n = Math.round(Number(n));
    if (!Number.isFinite(n)) return DEFAULT_TOLERANCE_TARGET;
    return Math.min(TOLERANCE_MAX, Math.max(TOLERANCE_MIN, n));
  }
  // Current baby's threshold, guarding against a missing/old value.
  function toleranceTarget() {
    return (state && typeof state.toleranceTarget === 'number')
      ? clampTolerance(state.toleranceTarget) : DEFAULT_TOLERANCE_TARGET;
  }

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

  // Units for logging how much of a food was offered. `label` shows in the
  // dropdown; `amount` is composed as "<quantity> <unit>" for display.
  const UNITS = [
    'teaspoon(s)', 'tablespoon(s)', 'cup(s)', 'ounce(s)', 'ml',
    'gram(s)', 'piece(s)', 'bite(s)', 'spoonful(s)', 'pinch', 'drop(s)',
  ];

  const MEALS = [
    { key: 'breakfast', label: 'Breakfast', emoji: '🌅' },
    { key: 'lunch',     label: 'Lunch',     emoji: '🥪' },
    { key: 'dinner',    label: 'Dinner',    emoji: '🍽️' },
    { key: 'snack',     label: 'Snacks',    emoji: '🍎' },
  ];
  const MEAL_KEYS = MEALS.map(m => m.key);

  const STATUS_LABEL = {
    not_started: 'Not started',
    in_progress: 'Introducing',
    established: 'Tolerated',
    reaction: 'Had a reaction',
    avoiding: 'Avoiding',
  };

  /* ------------------------- Family sync config -------------------------
   * Optional shared store so the whole family can log feedings from their
   * own phones. Points at a Firebase Realtime Database (REST, plain fetch)
   * under a secret family code: <url>/families/<code>.json */
  const SYNC_KEY = 'tinyTastes.sync.v1';
  let sync = (function () {
    try {
      const s = JSON.parse(localStorage.getItem(SYNC_KEY));
      if (s && typeof s.url === 'string' && typeof s.code === 'string') return s;
    } catch (e) {}
    return null;
  })();
  function saveSyncCfg() {
    try {
      if (sync) localStorage.setItem(SYNC_KEY, JSON.stringify(sync));
      else localStorage.removeItem(SYNC_KEY);
    } catch (e) {}
  }
  function syncEndpoint() {
    return sync.url.replace(/\/+$/, '') + '/families/' + encodeURIComponent(sync.code) + '.json';
  }
  // Decode an invite ("...#join=<blob>" or the bare blob) into {url, code}.
  function parseInvite(str) {
    try {
      const m = String(str).match(/join=([^&\s]+)/);
      const blob = m ? m[1] : String(str).trim();
      const cfg = JSON.parse(atob(decodeURIComponent(blob)));
      // http allowed so local testing works; real invites carry https URLs
      if (cfg && /^https?:\/\//.test(cfg.u) && typeof cfg.c === 'string' && cfg.c) {
        return { url: cfg.u, code: cfg.c };
      }
    } catch (e) {}
    return null;
  }
  function inviteBlob() { return btoa(JSON.stringify({ u: sync.url, c: sync.code })); }
  // Arriving via an invite link auto-joins the family.
  if (location.hash.indexOf('join=') !== -1) {
    const cfg = parseInvite(location.hash);
    // "adopt" makes the first successful pull take the family's data wholesale,
    // so a fresh local profile never overwrites the real log.
    if (cfg) { sync = cfg; sync.adopt = true; saveSyncCfg(); }
    history.replaceState(null, '', location.pathname + location.search);
  }

  /* ---------------------------- State / store --------------------------- */
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return mergeCatalog(migrate(JSON.parse(raw)));
    } catch (e) {}
    return null; // triggers onboarding
  }

  /* Build a food record from a catalog entry (First Foods spreadsheet). */
  function foodFromCatalog(f) {
    const a = {
      id: uid(),
      name: f.name, emoji: f.emoji || '🍴',
      category: f.category || '', allergen: f.allergen || '',
      fpies: !!f.fpies, calcium: !!f.calcium, iron: !!f.iron,
      superfood: !!f.superfood, fff: !!f.fff,
      liked: !!f.liked, disliked: !!f.disliked,
      sheetTries: typeof f.sheetTries === 'number' ? f.sheetTries : 0,
      pinned: false,
      ideas: f.ideas || '',
      status: VALID_STATUSES.includes(f.status) ? f.status : 'not_started',
      notes: '',
      exposures: [],
    };
    if (f.introDate) {
      a.exposures.push({
        id: uid(),
        date: new Date(f.introDate + 'T12:00:00').toISOString(),
        amount: '', reaction: 'none', symptoms: [],
        notes: 'First taste — imported from the First Foods spreadsheet',
      });
    }
    return a;
  }

  /* Bring an existing install up to date with the spreadsheet catalog:
   * untouched default installs are replaced wholesale; anything with real
   * history keeps its data and gains the catalog foods it's missing. */
  function mergeCatalog(data) {
    if (!data || typeof FOOD_CATALOG === 'undefined' || !Array.isArray(FOOD_CATALOG) || !FOOD_CATALOG.length) return data;
    const oldDefaults = new Set(DEFAULT_ALLERGENS.map(d => d.name));
    const untouched = data.allergens.length > 0 &&
      data.allergens.every(a => a.exposures.length === 0 && !a.notes &&
        a.status === 'not_started' && oldDefaults.has(a.name));
    if (untouched && data.allergens.length <= DEFAULT_ALLERGENS.length) {
      data.allergens = FOOD_CATALOG.map(foodFromCatalog);
      return data;
    }
    // Old concept-level names map to their closest catalog food so we don't
    // create near-duplicates like "Egg" + "Eggs".
    const ALIAS = { 'egg': 'eggs', 'peanut': 'peanut butter', 'cow’s milk (dairy)': 'milk', 'sesame': 'sesame / tahini' };
    const have = new Set(data.allergens.map(a => ALIAS[a.name.toLowerCase()] || a.name.toLowerCase()));
    const dead = new Set(data.deletedFoods || []); // don't resurrect deleted catalog foods
    FOOD_CATALOG.forEach(f => {
      if (!have.has(f.name.toLowerCase()) && !dead.has(f.name.toLowerCase())) data.allergens.push(foodFromCatalog(f));
    });
    return data;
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
        allergen: str(a.allergen, ''),
        fpies: !!a.fpies, calcium: !!a.calcium, iron: !!a.iron,
        superfood: !!a.superfood, fff: !!a.fff,
        liked: !!a.liked, disliked: !!a.disliked,
        sheetTries: typeof a.sheetTries === 'number' ? a.sheetTries : 0,
        pinned: !!a.pinned,
        ideas: str(a.ideas, ''),
        status: VALID_STATUSES.includes(a.status) ? a.status : 'not_started',
        notes: str(a.notes, ''),
        exposures: Array.isArray(a.exposures)
          ? a.exposures.filter(e => e && typeof e === 'object').map(e => ({
              id: str(e.id, rid()),
              date: str(e.date, new Date().toISOString()),
              amount: str(e.amount, ''),
              quantity: str(e.quantity, ''),
              unit: str(e.unit, ''),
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
      toleranceTarget: clampTolerance(data.toleranceTarget),
      seenDisclaimer: !!data.seenDisclaimer,
      notifyWatch: !!data.notifyWatch,
      // deletion tombstones — keep deletes from being resurrected by family
      // sync or the catalog merge (capped so the doc doesn't grow forever)
      deletedExposures: Array.isArray(data.deletedExposures) ? data.deletedExposures.filter(x => typeof x === 'string').slice(-500) : [],
      deletedFoods: Array.isArray(data.deletedFoods) ? data.deletedFoods.filter(x => typeof x === 'string') : [],
      // meal-plan deletion tombstones ("date|meal|foodname"); pruned to the same
      // 30-day window as the plan itself so they can't be resurrected by sync.
      deletedPlan: Array.isArray(data.deletedPlan)
        ? data.deletedPlan.filter(x => typeof x === 'string' && x.slice(0, 10) >= isoDay(new Date(Date.now() - 30 * 86400000)))
        : [],
      mealPlan: sanitizePlan(data.mealPlan),
      createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
    };
  }

  /* Meal plan: { 'YYYY-MM-DD': { breakfast: [food names], lunch: [...], ... } }
   * Food names (not ids) so plans survive the cross-device food merge.
   * Days older than 30 days are pruned to keep the synced doc small. */
  function sanitizePlan(raw) {
    const plan = {};
    if (!raw || typeof raw !== 'object') return plan;
    const cutoff = isoDay(new Date(Date.now() - 30 * 86400000));
    Object.keys(raw).forEach(k => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k < cutoff) return;
      const src = raw[k];
      if (!src || typeof src !== 'object') return;
      const day = {};
      let any = false;
      MEAL_KEYS.forEach(m => {
        day[m] = Array.isArray(src[m]) ? src[m].filter(x => typeof x === 'string') : [];
        if (day[m].length) any = true;
      });
      if (any) plan[k] = day;
    });
    return plan;
  }
  function isoDay(d) {
    const x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }

  function seedState(child, tolerance) {
    const source = (typeof FOOD_CATALOG !== 'undefined' && Array.isArray(FOOD_CATALOG) && FOOD_CATALOG.length)
      ? FOOD_CATALOG
      : DEFAULT_ALLERGENS.map(d => Object.assign({ allergen: d.category }, d));
    return {
      version: SCHEMA_VERSION,
      child: child,
      allergens: source.map(foodFromCatalog),
      toleranceTarget: clampTolerance(tolerance),
      seenDisclaimer: false,
      notifyWatch: false,
      deletedExposures: [],
      deletedFoods: [],
      deletedPlan: [],
      mealPlan: {},
      createdAt: Date.now(),
      updatedAt: 0,
    };
  }

  /* fromSync=true skips the updatedAt bump + re-push when persisting a merge
   * that just came from the family store. */
  function save(fromSync) {
    if (!fromSync && state) state.updatedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    if (!fromSync) scheduleSyncPush();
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
  // function declaration (hoisted) — called from load()/mergeCatalog() at init
  function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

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
  function toLocalInput(iso) {
    const d = new Date(iso); const off = d.getTimezoneOffset();
    return new Date(d - off * 60000).toISOString().slice(0, 16);
  }
  function nowLocalInput() { return toLocalInput(new Date().toISOString()); }

  function allExposures() {
    const out = [];
    state.allergens.forEach(a => a.exposures.forEach(e => out.push(Object.assign({ allergen: a }, e))));
    return out.sort((x, y) => new Date(y.date) - new Date(x.date));
  }

  // Allergens introduced recently that still need watching (2h window).
  const WATCH_MS = 2 * 3600 * 1000;
  function activeWatch() {
    const now = Date.now();
    const out = [];
    state.allergens.forEach(a => a.exposures.forEach(e => {
      const age = now - new Date(e.date).getTime();
      if (age >= 0 && age <= WATCH_MS && e.reaction === 'none') {
        out.push({ allergen: a, exposure: e, minsLeft: Math.max(0, Math.round((WATCH_MS - age) / 60000)) });
      }
    }));
    return out;
  }

  function fmtCountdown(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? h + ':' + p(m) + ':' + p(sec) : m + ':' + p(sec);
  }

  /* Ticks the watch-window countdowns once a second; re-renders when one ends. */
  let watchTicker = null;
  function stopWatchTicker() { if (watchTicker) { clearInterval(watchTicker); watchTicker = null; } }
  function startWatchTicker() {
    stopWatchTicker();
    if (!view.querySelector('[data-cd-end]')) return;
    watchTicker = setInterval(() => {
      let expired = false;
      view.querySelectorAll('.cd-time[data-cd-end]').forEach(n => {
        const left = +n.dataset.cdEnd - Date.now();
        if (left <= 0) expired = true;
        n.textContent = fmtCountdown(left);
      });
      view.querySelectorAll('.cd-bar > div[data-cd-end]').forEach(b => {
        const start = +b.dataset.cdStart, end = +b.dataset.cdEnd;
        const pct = Math.min(100, Math.max(0, (Date.now() - start) / (end - start) * 100));
        b.style.width = (100 - pct) + '%';
      });
      if (expired) render(); // window over — banner disappears
    }, 1000);
  }

  /* --------------------- Watch-window notifications ---------------------
   * Best-effort local notifications: a halfway heads-up and an "all clear"
   * when the 2h window ends. They fire while the app is open (no push
   * server, so nothing runs once the app is fully closed). */
  const scheduledNotifs = [];
  function notifsSupported() { return 'Notification' in window; }

  function showNotif(title, body, tag) {
    const opts = { body: body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: tag };
    const fallback = () => { try { new Notification(title, opts); } catch (e) {} };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(title, opts)).catch(fallback);
    } else fallback();
  }

  function scheduleWatchNotifications() {
    scheduledNotifs.forEach(clearTimeout);
    scheduledNotifs.length = 0;
    if (!state || !state.notifyWatch || !notifsSupported() || Notification.permission !== 'granted') return;
    activeWatch().forEach(w => {
      const msLeft = new Date(w.exposure.date).getTime() + WATCH_MS - Date.now();
      if (msLeft <= 0) return;
      const name = w.allergen.name, baby = state.child.name;
      const halfway = msLeft - WATCH_MS / 2;
      if (halfway > 0) {
        scheduledNotifs.push(setTimeout(() => {
          showNotif('Halfway there — ' + name + ' 👀', '1 hour left in the watch window. Keep an eye on ' + baby + '.', 'tt-half-' + w.exposure.id);
        }, halfway));
      }
      scheduledNotifs.push(setTimeout(() => {
        showNotif('All clear for ' + name + ' 🎉', baby + '’s 2-hour watch window for ' + name + ' is over with no reaction logged. Keep offering it regularly!', 'tt-end-' + w.exposure.id);
      }, msLeft));
    });
  }

  /* ---------------------------- Family sync ----------------------------- */
  // Combine two documents: tastes (exposures) are unioned by id so everyone's
  // logs survive; scalar fields come from whichever document was saved last.
  function mergeStates(local, remote, preferRemote) {
    if (!remote) return local;
    if (!local) return remote;
    const remoteWins = preferRemote || (remote.updatedAt || 0) >= (local.updatedAt || 0);
    // deletions from either side win over the other side's copy
    const delExp = new Set((local.deletedExposures || []).concat(remote.deletedExposures || []));
    const delPlan = new Set((local.deletedPlan || []).concat(remote.deletedPlan || []));
    // ...except a food that's present (live) in the more-recently-saved document
    // beats a stale deletion tombstone from the other side. This is what makes
    // re-adding a food you previously deleted stick, instead of the old tombstone
    // silently dropping it again on the next family sync.
    const newerDoc = remoteWins ? remote : local;
    const liveInNewer = new Set((newerDoc.allergens || []).map(a => a.name.trim().toLowerCase()));
    const delFood = new Set((local.deletedFoods || []).concat(remote.deletedFoods || [])
      .filter(n => !liveInNewer.has(n)));
    const out = {
      version: SCHEMA_VERSION,
      child: remoteWins ? remote.child : local.child,
      toleranceTarget: clampTolerance((remoteWins ? remote.toleranceTarget : local.toleranceTarget)),
      seenDisclaimer: !!(local.seenDisclaimer || remote.seenDisclaimer),
      notifyWatch: !!local.notifyWatch, // notification choice stays per-device
      deletedExposures: Array.from(delExp).slice(-500),
      deletedFoods: Array.from(delFood),
      deletedPlan: Array.from(delPlan).slice(-1000),
      // meal plan merges per day: days only one side has are kept; a day both
      // sides edited goes to whichever document was saved last. Removed foods are
      // tombstoned in delPlan so a deletion can't be resurrected from the other
      // side (without this, deleting a day's last food just re-syncs it back).
      mealPlan: (function () {
        const lp = local.mealPlan || {}, rp = remote.mealPlan || {};
        const plan = {};
        Object.keys(lp).forEach(k => { plan[k] = lp[k]; });
        Object.keys(rp).forEach(k => { if (!plan[k] || remoteWins) plan[k] = rp[k]; });
        Object.keys(plan).forEach(k => {
          const day = plan[k] || {};
          let any = false;
          const cleaned = {};
          MEAL_KEYS.forEach(m => {
            cleaned[m] = (Array.isArray(day[m]) ? day[m] : [])
              .filter(name => !delPlan.has(k + '|' + m + '|' + String(name).toLowerCase()));
            if (cleaned[m].length) any = true;
          });
          if (any) plan[k] = cleaned; else delete plan[k];
        });
        return plan;
      })(),
      createdAt: Math.min(local.createdAt || Date.now(), remote.createdAt || Date.now()),
      updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
      allergens: [],
    };
    const key = (a) => a.name.trim().toLowerCase();
    const rByKey = new Map(remote.allergens.map(a => [key(a), a]));
    const localKeys = new Set();
    local.allergens.forEach(l => {
      localKeys.add(key(l));
      if (delFood.has(key(l))) return;
      const r = rByKey.get(key(l));
      if (!r) {
        l.exposures = (l.exposures || []).filter(e => !delExp.has(e.id));
        recomputeStatus(l);
        out.allergens.push(l);
        return;
      }
      const winner = remoteWins ? r : l, loser = remoteWins ? l : r;
      const m = Object.assign({}, loser, winner);
      const ids = new Set();
      m.exposures = (l.exposures || []).concat(r.exposures || [])
        .filter(e => !delExp.has(e.id) && !ids.has(e.id) && ids.add(e.id))
        .sort((x, y) => new Date(y.date) - new Date(x.date));
      if (l.status === 'avoiding' || r.status === 'avoiding') m.status = 'avoiding';
      recomputeStatus(m);
      out.allergens.push(m);
    });
    remote.allergens.forEach(r => {
      if (localKeys.has(key(r)) || delFood.has(key(r))) return;
      const m = Object.assign({}, r, { exposures: (r.exposures || []).filter(e => !delExp.has(e.id)) });
      recomputeStatus(m);
      out.allergens.push(m);
    });
    return out;
  }

  let syncPushTimer = null, syncBusy = false;
  function scheduleSyncPush() {
    if (!sync) return;
    clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(() => syncNow(false), 1200);
  }

  /* Pull the family document, merge it in, then push the result back. */
  function syncNow(preferRemote) {
    if (!sync || syncBusy) return Promise.resolve();
    syncBusy = true;
    return fetch(syncEndpoint(), { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .catch(() => null)
      .then(raw => {
        const remote = raw ? migrate(raw) : null;
        if (remote) {
          const adopt = preferRemote || !!(sync && sync.adopt);
          if (sync && sync.adopt) { delete sync.adopt; saveSyncCfg(); }
          const before = JSON.stringify(state);
          const merged = mergeCatalog(mergeStates(state, remote, adopt));
          if (merged && JSON.stringify(merged) !== before) {
            state = merged;
            save(true);
            scheduleWatchNotifications();
            // don't yank the UI out from under an open sheet
            if (!modalRoot.children.length) render();
          }
        }
        if (!state) return null;
        return fetch(syncEndpoint(), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state),
        }).catch(() => null);
      })
      .then(() => { syncBusy = false; })
      .catch(() => { syncBusy = false; });
  }

  function randomFamilyCode() {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let out = '';
    const buf = new Uint8Array(20);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
    else for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 256);
    buf.forEach(b => { out += chars[b % chars.length]; });
    return out;
  }

  // keep fresh while the app is open / comes back to the foreground
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(false); }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow(false);
  });

  function recomputeStatus(a) {
    if (a.status === 'avoiding') return; // user override stays
    const hasReaction = a.exposures.some(e => e.reaction && e.reaction !== 'none');
    // Tries checked off in the spreadsheet count toward tolerance too.
    const clean = a.exposures.filter(e => e.reaction === 'none').length + (a.sheetTries || 0);
    if (hasReaction) a.status = 'reaction';
    else if (clean >= toleranceTarget() || a.status === 'established') a.status = 'established';
    else if (a.exposures.length > 0 || (a.sheetTries || 0) > 0) a.status = 'in_progress';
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

  // Remembers which tab was last painted so a re-render only resets the scroll
  // position on an actual tab switch (see the note in renderInner).
  let lastRenderedTab = null;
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
    stopWatchTicker();
    if (!state) return renderOnboarding();
    if (!state.seenDisclaimer) return renderDisclaimerGate();

    leftBtn.hidden = !detailId;
    rightBtn.hidden = false;

    if (detailId) return renderDetail(detailId);

    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === currentTab));
    if (currentTab === 'home') renderHome();
    else if (currentTab === 'foods') renderFoods();
    else if (currentTab === 'plan') renderPlan();
    else if (currentTab === 'timeline') renderTimeline();
    else if (currentTab === 'learn') renderLearn();
    // Only jump to the top when the user actually switches to a different tab.
    // In-place re-renders (removing/adding a meal-plan food, logging an
    // exposure, flipping the plan week…) keep their scroll position so the
    // change stays visible where it was made instead of yanking to the top.
    if (currentTab !== lastRenderedTab) {
      view.scrollTop = 0;
      window.scrollTo(0, 0);
    }
    lastRenderedTab = currentTab;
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
            <input id="ob-name" type="text" placeholder="e.g. Leo" autocomplete="off" />
          </div>
          <div class="field">
            <label>Date of birth (optional)</label>
            <input id="ob-dob" type="date" />
          </div>
          <div class="field">
            <label>Clean tries before a food counts as tolerated</label>
            <select id="ob-tolerance">
              <option value="1">1 clean try</option>
              <option value="2">2 clean tries</option>
              <option value="3" selected>3 clean tries</option>
              <option value="4">4 clean tries</option>
              <option value="5">5 clean tries</option>
              <option value="6">6 clean tries</option>
              <option value="7">7 clean tries</option>
              <option value="8">8 clean tries</option>
              <option value="9">9 clean tries</option>
              <option value="10">10 clean tries</option>
            </select>
            <p class="hint">A food moves from “Introducing” to “Tolerated” after this many tries with no reaction. You can change this later in Settings.</p>
          </div>
          <button class="btn" id="ob-start">Get started</button>
        </div>
        <div class="card">
          <div class="field">
            <label>Joining your family's existing log? Paste the invite code from your text message:</label>
            <input id="ob-invite" type="text" placeholder="Invite code or link" autocomplete="off" />
          </div>
          <button class="btn secondary" id="ob-join">🔑 Join family</button>
        </div>
        <p class="disclaimer">Tiny Tastes is a personal tracking tool, not medical advice. Always talk with your pediatrician before introducing allergens — especially if your baby has eczema, a known food allergy, or a family history of allergies.</p>
      </div>
    `));
    $('#ob-start').onclick = () => {
      const name = $('#ob-name').value.trim() || 'Baby';
      const dob = $('#ob-dob').value || '';
      const tolerance = clampTolerance($('#ob-tolerance').value);
      state = seedState({ name, birthdate: dob }, tolerance);
      save();
      currentTab = 'home';
      render();
    };
    $('#ob-join').onclick = () => {
      const cfg = parseInvite($('#ob-invite').value);
      if (!cfg) { alert('That doesn’t look like an invite — paste the whole long code (or the full link) from the invite message.'); return; }
      sync = cfg; sync.adopt = true; saveSyncCfg();
      const btn = $('#ob-join');
      btn.textContent = 'Connecting…'; btn.disabled = true;
      syncNow(true).then(() => {
        if (state) { currentTab = 'home'; render(); }
        else {
          btn.textContent = '🔑 Join family'; btn.disabled = false;
          alert('Couldn’t reach your family’s log. Check your internet connection and that the whole code was pasted, then try again.');
        }
      });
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
    // starred foods lead the suggestions; remaining slots fill automatically
    const pinnedNext = state.allergens.filter(a => a.pinned && a.exposures.length === 0);
    const fillNext = state.allergens.filter(a => !a.pinned && a.exposures.length === 0).slice(0, Math.max(0, 3 - pinnedNext.length));
    const nextUp = pinnedNext.concat(fillNext);

    view.innerHTML = '';
    const c = el('<div></div>');

    c.appendChild(el(`
      <div>
        <h1 class="large-title">Hi ${esc(state.child.name)} 👋</h1>
        <p class="subtitle">${state.child.birthdate ? esc(ageString(state.child.birthdate)) : 'Let’s explore new foods together'}</p>
      </div>
    `));

    // iOS gives the installed Home Screen app separate storage from Safari,
    // so remind Safari users they'll re-join with the invite code after installing.
    if (sync && navigator.standalone === false) {
      c.appendChild(el(`<div class="banner info"><strong>📲 Make it an app</strong>Tap Share → Add to Home Screen. When the installed app opens, tap “🔑 Join family” on the welcome screen and paste the invite code from your text — the iPhone keeps the installed app's data separate from Safari's.</div>`));
    }

    // readiness note for young babies
    if (months !== null && months < 4) {
      c.appendChild(el(`<div class="banner info"><strong>Not quite yet</strong>Most babies start solids around 4–6 months, once they can sit with support and show interest in food. Check timing with your pediatrician.</div>`));
    }

    // active watch windows — live countdown, ticks every second
    watch.forEach(w => {
      const start = new Date(w.exposure.date).getTime();
      const end = start + WATCH_MS;
      c.appendChild(el(`<div class="banner watch">
        <strong>👀 Watching ${esc(w.allergen.name)} — <span class="cd-time" data-cd-end="${end}">${fmtCountdown(end - Date.now())}</span> left</strong>
        Introduced ${fmtTime(w.exposure.date)}. Keep an eye out for reactions until ${fmtTime(new Date(end).toISOString())}. If anything seems off, see “What to watch for” in Learn.
        <div class="cd-bar"><div data-cd-start="${start}" data-cd-end="${end}" style="width:${Math.min(100, Math.max(0, (end - Date.now()) / WATCH_MS * 100))}%"></div></div>
      </div>`));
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
    c.appendChild(el(`<button class="btn secondary" id="home-caregiver" style="margin-top:10px;">🧸 Safe foods for caregivers</button>`));

    // introducing dashboard — foods on their way to "tolerated" (clean tries)
    const introducing = state.allergens
      .filter(a => a.status === 'in_progress')
      .sort((a, b) => a.name.localeCompare(b.name));
    if (introducing.length) {
      c.appendChild(el(`<div class="section-title">Introducing now</div>`));
      const list = el('<div class="list"></div>');
      introducing.forEach(a => list.appendChild(introRow(a)));
      c.appendChild(list);
      c.appendChild(el(`<p class="hint">${toleranceTarget()} clean ${toleranceTarget() === 1 ? 'try' : 'tries'} and a food graduates to “Tolerated”.</p>`));
    }

    // today's meal plan, if one exists
    const todayPlan = state.mealPlan[isoDay(new Date())];
    if (todayPlan && MEAL_KEYS.some(m => (todayPlan[m] || []).length)) {
      c.appendChild(el(`<div class="section-title" style="display:flex;align-items:center;justify-content:space-between;">Today's plan<button class="edit-link" id="edit-plan">Edit</button></div>`));
      const card = el('<div class="card" id="today-plan-card" role="button" tabindex="0" aria-label="Open meal plan" style="padding:6px 16px;cursor:pointer;"></div>');
      MEALS.forEach(meal => {
        const names = todayPlan[meal.key] || [];
        if (!names.length) return;
        const pretty = names.map(n => { const a = foodByName(n); return (a ? a.emoji + ' ' : '') + n; }).join(', ');
        card.appendChild(el(`<div class="kv"><span class="k">${meal.emoji} ${meal.label}</span><span style="text-align:right;max-width:65%;">${esc(pretty)}</span></div>`));
      });
      c.appendChild(card);
    }

    if (reacted.length) {
      c.appendChild(el(`<div class="section-title">Needs attention</div>`));
      const list = el('<div class="list"></div>');
      reacted.forEach(a => list.appendChild(foodRow(a)));
      c.appendChild(list);
    }

    if (nextUp.length) {
      c.appendChild(el(`<div class="section-title" style="display:flex;align-items:center;justify-content:space-between;">Suggested next<button class="edit-link" id="edit-next">Edit</button></div>`));
      const list = el('<div class="list"></div>');
      nextUp.forEach(a => list.appendChild(foodRow(a)));
      c.appendChild(list);
    }

    c.appendChild(el(`<p class="disclaimer">Not medical advice. When in doubt, call your pediatrician.</p>`));
    view.appendChild(c);

    $('#home-log').onclick = () => openLogSheet(null);
    $('#home-caregiver').onclick = openCaregiverSheet;
    const editNext = $('#edit-next');
    if (editNext) editNext.onclick = openSuggestSheet;
    const goToPlan = () => { currentTab = 'plan'; planWeekOffset = 0; render(); };
    const editPlan = $('#edit-plan');
    if (editPlan) editPlan.onclick = goToPlan;
    const planCard = $('#today-plan-card');
    if (planCard) {
      planCard.onclick = goToPlan;
      planCard.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goToPlan(); } };
    }
    bindFoodRows(c);
    startWatchTicker();
  }

  /* ------------------- Edit the "Suggested next" list ------------------- */
  function openSuggestSheet() {
    const body = el('<div></div>');
    body.appendChild(el(`<p class="hint" style="margin:0 0 12px;">Star the foods you want to try next — they'll lead the “Suggested next” list on Home. Any empty spots are filled automatically.</p>`));
    body.appendChild(el(`<div class="field"><input id="sg-search" type="search" placeholder="🔍 Search untried foods…" autocomplete="off"/></div>`));
    const wrap = el('<div></div>');
    body.appendChild(wrap);

    function draw(filter) {
      wrap.innerHTML = '';
      const q = (filter || '').trim().toLowerCase();
      const foods = state.allergens
        .filter(a => a.exposures.length === 0)
        .filter(a => !q || a.name.toLowerCase().includes(q))
        .sort((a, b) => ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || a.name.localeCompare(b.name));
      if (!foods.length) {
        wrap.appendChild(el(`<div class="empty"><p>No untried foods match.</p></div>`));
        return;
      }
      const list = el('<div class="list"></div>');
      foods.forEach(a => {
        const row = el(`
          <button class="row">
            <span class="emoji">${esc(a.emoji)}</span>
            <span class="row-main"><div class="row-title">${esc(a.name)}</div></span>
            <span style="font-size:24px;line-height:1;color:${a.pinned ? 'var(--amber)' : 'var(--text-3)'};">${a.pinned ? '★' : '☆'}</span>
          </button>`);
        row.onclick = () => { a.pinned = !a.pinned; save(); render(); draw($('#sg-search', body).value); };
        list.appendChild(row);
      });
      wrap.appendChild(list);
    }
    draw('');
    $('#sg-search', body).oninput = (ev) => draw(ev.target.value);
    openSheet('Suggested next', body);
  }

  /* ------------------- Caregiver "safe foods" list ---------------------- */
  // Mirrors the spreadsheet's "Tried List for Caregivers" sheet: everything
  // baby has tried without a reaction, with likes and first-try dates.
  function triedFoods() {
    return state.allergens
      .filter(a => (a.status === 'established' || a.status === 'in_progress'))
      .sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : (a.status === 'established' ? -1 : 1)));
  }

  function openCaregiverSheet() {
    const foods = triedFoods();
    const body = el('<div></div>');
    body.appendChild(el(`<p class="hint" style="margin:0 0 12px;">Foods ${esc(state.child.name)} has tried with no reaction — handy for daycare, grandparents, and sitters.</p>`));
    if (!foods.length) {
      body.appendChild(el(`<div class="empty"><div class="big">🧸</div><p>Nothing tried yet — foods will appear here once introduced.</p></div>`));
    } else {
      const list = el('<div class="list" style="margin-bottom:14px;"></div>');
      foods.forEach(a => {
        const first = a.exposures.length
          ? a.exposures.reduce((m, e) => new Date(e.date) < new Date(m.date) ? e : m) : null;
        const mark = a.liked ? '👍 likes it' : (a.disliked ? '👎 not a fan' : '');
        const safe = a.status === 'established' ? '✅ safe' : '🟡 introducing';
        list.appendChild(el(`
          <div class="row" style="cursor:default;">
            <span class="emoji">${esc(a.emoji)}</span>
            <span class="row-main">
              <div class="row-title">${esc(a.name)}</div>
              <div class="row-sub">${safe}${first ? ' · since ' + fmtDate(first.date) : ''}${mark ? ' · ' + mark : ''}</div>
            </span>
          </div>`));
      });
      body.appendChild(list);

      const shareBtn = el(`<button class="btn">📤 Share this list</button>`);
      body.appendChild(shareBtn);
      shareBtn.onclick = () => {
        const lines = foods.map(a => {
          const bits = [a.status === 'established' ? '✅' : '🟡', a.name];
          if (a.liked) bits.push('(likes it)');
          if (a.disliked) bits.push('(not a fan)');
          return bits.join(' ');
        });
        const text = `Safe foods for ${state.child.name}\n${lines.join('\n')}\n\n(✅ tolerated · 🟡 still introducing — no reactions so far)`;
        if (navigator.share) {
          navigator.share({ title: `Safe foods for ${state.child.name}`, text }).catch(() => {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => alert('Copied to clipboard!'), () => alert(text));
        } else {
          alert(text);
        }
      };
    }
    openSheet(`Safe foods for ${state.child.name}`, body);
  }

  /* ------------------------------- Foods -------------------------------- */
  function statusBadge(a) { return `<span class="badge ${a.status}">${STATUS_LABEL[a.status]}</span>`; }

  function foodRow(a) {
    const last = a.exposures[0] ? a.exposures.reduce((m, e) => new Date(e.date) > new Date(m.date) ? e : m) : null;
    const tries = a.exposures.length + (a.sheetTries || 0);
    const likeMark = a.liked ? ' · 👍' : (a.disliked ? ' · 👎' : '');
    const sub = a.exposures.length
      ? `${tries} ${tries === 1 ? 'try' : 'tries'} · last ${relativeDay(last.date)}${likeMark}`
      : (a.sheetTries ? `${a.sheetTries} ${a.sheetTries === 1 ? 'try' : 'tries'}${likeMark}` : 'Not introduced yet');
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

  // Home-dashboard row for a food that's mid-introduction: shows progress
  // toward the clean tries that mark it tolerated (target chosen at setup).
  function introRow(a) {
    const target = toleranceTarget();
    const clean = a.exposures.filter(e => e.reaction === 'none').length + (a.sheetTries || 0);
    const done = Math.min(clean, target);
    const last = a.exposures.length ? a.exposures.reduce((m, e) => new Date(e.date) > new Date(m.date) ? e : m) : null;
    const likeMark = a.liked ? ' · 👍' : (a.disliked ? ' · 👎' : '');
    const sub = `${done} of ${target} clean tries${last ? ' · last ' + relativeDay(last.date) : ''}${likeMark}`;
    const row = el(`
      <button class="row" data-food="${a.id}">
        <span class="emoji">${esc(a.emoji)}</span>
        <span class="row-main">
          <div class="row-title">${esc(a.name)}</div>
          <div class="row-sub">${esc(sub)}</div>
          <div class="mini-progress"><div style="width:${Math.round(done / target * 100)}%"></div></div>
        </span>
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

  const CATEGORY_ORDER = ['Dairy', 'Fish', 'Fruits', 'Grains', 'Legumes', 'Meat', 'Nuts & Seeds', 'Special', 'Vegetables / Herbs'];

  function renderFoods() {
    setTitle('Foods');
    view.innerHTML = '';
    const c = el('<div></div>');
    c.appendChild(el(`<h1 class="large-title">Foods</h1><p class="subtitle">Tap a food to log a taste or see its history.</p>`));
    c.appendChild(el(`<div class="field"><input id="food-search" type="search" placeholder="🔍 Search foods…" autocomplete="off" /></div>`));

    const listWrap = el('<div id="food-groups"></div>');
    c.appendChild(listWrap);
    c.appendChild(el(`<button class="btn secondary center-cta" id="add-custom">＋ Add a custom food</button>`));
    view.appendChild(c);

    function drawGroups(filter) {
      listWrap.innerHTML = '';
      const q = (filter || '').trim().toLowerCase();
      const foods = state.allergens.filter(a => !q || a.name.toLowerCase().includes(q) || (a.allergen || '').toLowerCase().includes(q));
      if (!foods.length) {
        listWrap.appendChild(el(`<div class="empty"><p>No foods match “${esc(filter)}”.</p></div>`));
        return;
      }
      const byCat = new Map();
      foods.forEach(a => {
        const cat = a.category && CATEGORY_ORDER.includes(a.category) ? a.category : (a.category || 'Other');
        if (!byCat.has(cat)) byCat.set(cat, []);
        byCat.get(cat).push(a);
      });
      const cats = [...byCat.keys()].sort((x, y) => {
        const ix = CATEGORY_ORDER.indexOf(x), iy = CATEGORY_ORDER.indexOf(y);
        return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || x.localeCompare(y);
      });
      cats.forEach(cat => {
        listWrap.appendChild(el(`<div class="section-title">${esc(cat)}</div>`));
        const list = el('<div class="list"></div>');
        byCat.get(cat)
          .sort((a, b) => a.name.localeCompare(b.name))
          .forEach(a => list.appendChild(foodRow(a)));
        listWrap.appendChild(list);
        bindFoodRows(list);
      });
    }
    drawGroups('');
    $('#food-search').oninput = (ev) => drawGroups(ev.target.value);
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

    // spreadsheet facts: allergen class, FPIES, nutrients
    const tags = [];
    if (a.allergen && a.allergen !== 'Rare Allergen') tags.push(`<span class="badge reaction">⚠️ ${esc(a.allergen)}</span>`);
    else if (a.allergen === 'Rare Allergen') tags.push(`<span class="badge not_started">Rare allergen</span>`);
    if (a.fpies) tags.push(`<span class="badge avoiding">FPIES trigger*</span>`);
    if (a.calcium) tags.push(`<span class="badge established">Calcium</span>`);
    if (a.iron) tags.push(`<span class="badge established">Iron</span>`);
    if (a.superfood) tags.push(`<span class="badge established">Superfood</span>`);
    if (a.fff) tags.push(`<span class="badge in_progress">FFF</span>`);
    if (tags.length) {
      c.appendChild(el(`<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:14px;">${tags.join('')}</div>`));
      if (a.fpies) c.appendChild(el(`<p class="hint" style="text-align:center;">*Food Protein-Induced Enterocolitis Syndrome — a delayed (2–4h) reaction with repeated vomiting. Ask your pediatrician.</p>`));
    }

    if (a.status === 'reaction') {
      c.appendChild(el(`<div class="banner danger"><strong>A reaction was logged.</strong>Hold off on this food and check with your pediatrician or allergist before trying again.</div>`));
    }

    c.appendChild(el(`<button class="btn" id="d-log">＋ Log a taste of ${esc(a.name)}</button>`));

    if (a.ideas) {
      c.appendChild(el(`<div class="section-title">Serving ideas</div><div class="card"><p style="margin:0;font-size:14px;line-height:1.5;color:var(--text-2)">${esc(a.ideas)}</p></div>`));
    }

    c.appendChild(el(`<div class="section-title">History</div>`));
    if (a.sheetTries) {
      c.appendChild(el(`<p class="hint" style="margin-bottom:8px;">＋ ${a.sheetTries} more ${a.sheetTries === 1 ? 'try' : 'tries'} checked off in the First Foods spreadsheet.</p>`));
    }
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
    // liked / disliked
    manage.appendChild(el(`<div class="field" style="margin-top:14px;"><label>Verdict</label></div>`));
    const verdict = el(`<div class="btn-row">
      <button class="chip ${a.liked ? 'active' : ''}" id="d-liked" style="flex:1;">👍 Liked</button>
      <button class="chip ${a.disliked ? 'active' : ''}" id="d-disliked" style="flex:1;">👎 Disliked</button>
    </div>`);
    manage.appendChild(verdict);
    manage.appendChild(el(`<div class="field" style="margin-top:14px;"><label>Notes</label><textarea id="d-notes" placeholder="Anything you want to remember…">${esc(a.notes||'')}</textarea></div>`));
    const delBtn = el(`<button class="btn danger" id="d-del">Delete this food</button>`);
    manage.appendChild(delBtn);
    c.appendChild(manage);

    view.appendChild(c);

    $('#d-log').onclick = () => openLogSheet(a.id);
    $('#d-liked').onclick = () => { a.liked = !a.liked; if (a.liked) a.disliked = false; save(); render(); };
    $('#d-disliked').onclick = () => { a.disliked = !a.disliked; if (a.disliked) a.liked = false; save(); render(); };
    $('#d-notes').onchange = (ev) => { a.notes = ev.target.value; save(); };
    delBtn.onclick = () => {
      if (confirm(`Delete ${a.name} and its history? It will be removed on every family device.`)) {
        state.allergens = state.allergens.filter(x => x.id !== a.id);
        const k = a.name.trim().toLowerCase();
        if (state.deletedFoods.indexOf(k) === -1) state.deletedFoods.push(k);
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
    const edit = el(`<button class="btn center-cta">✏️ Edit this entry</button>`);
    edit.onclick = () => { closeSheet(); openLogSheet(a.id, e); };
    body.appendChild(edit);
    const del = el(`<button class="btn danger" style="margin-top:10px;">Delete this entry</button>`);
    del.onclick = () => {
      if (!confirm('Delete this taste? It will be removed on every family device.')) return;
      a.exposures = a.exposures.filter(x => x.id !== e.id);
      if (state.deletedExposures.indexOf(e.id) === -1) state.deletedExposures.push(e.id);
      recomputeStatus(a); save(); closeSheet(); render();
    };
    body.appendChild(del);
    openSheet('Taste of ' + a.name, body);
  }

  /* ----------------------------- Meal plan ------------------------------ */
  let planWeekOffset = 0;

  // Generic searchable food picker used by the meal planner.
  function openFoodPicker(title, onPick) {
    const body = el('<div></div>');
    body.appendChild(el(`<div class="field"><input id="fp-search" type="search" placeholder="🔍 Search foods…" autocomplete="off"/></div>`));
    const wrap = el('<div></div>');
    body.appendChild(wrap);
    function draw(q) {
      wrap.innerHTML = '';
      q = (q || '').trim().toLowerCase();
      const foods = state.allergens
        .filter(a => !q || a.name.toLowerCase().includes(q) || (a.allergen || '').toLowerCase().includes(q))
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 30);
      if (!foods.length) { wrap.appendChild(el(`<div class="empty"><p>No foods match.</p></div>`)); return; }
      const list = el('<div class="list"></div>');
      foods.forEach(a => {
        const r = el(`<button class="row"><span class="emoji">${esc(a.emoji)}</span><span class="row-main"><div class="row-title">${esc(a.name)}</div></span>${statusBadge(a)}</button>`);
        r.onclick = () => { closeSheet(); onPick(a); };
        list.appendChild(r);
      });
      wrap.appendChild(list);
    }
    draw('');
    $('#fp-search', body).oninput = (ev) => draw(ev.target.value);
    openSheet(title, body);
  }

  function planDay(k) {
    if (!state.mealPlan[k]) {
      state.mealPlan[k] = {};
      MEAL_KEYS.forEach(m => { state.mealPlan[k][m] = []; });
    }
    MEAL_KEYS.forEach(m => { if (!Array.isArray(state.mealPlan[k][m])) state.mealPlan[k][m] = []; });
    return state.mealPlan[k];
  }

  function foodByName(name) {
    return state.allergens.find(a => a.name.toLowerCase() === name.toLowerCase());
  }

  const planKey = (k, mealKey, name) => k + '|' + mealKey + '|' + String(name).toLowerCase();
  // Tombstone a removed plan entry so family sync can't resurrect it.
  function markPlanDeleted(k, mealKey, name) {
    if (!Array.isArray(state.deletedPlan)) state.deletedPlan = [];
    const key = planKey(k, mealKey, name);
    if (state.deletedPlan.indexOf(key) === -1) state.deletedPlan.push(key);
  }
  // Re-adding a food clears its tombstone, otherwise the merge would strip it.
  function unmarkPlanDeleted(k, mealKey, name) {
    if (!Array.isArray(state.deletedPlan)) return;
    const key = planKey(k, mealKey, name);
    state.deletedPlan = state.deletedPlan.filter(x => x !== key);
  }

  function mealChip(k, mealKey, name) {
    const a = foodByName(name);
    const warn = a && (a.status === 'reaction' || a.status === 'avoiding') ? ' ⚠️' : '';
    const isNew = a && a.exposures.length === 0 && !(a.sheetTries > 0);
    const chip = el(`<button class="chip" type="button">${a ? esc(a.emoji) + ' ' : ''}${esc(name)}${warn}${isNew ? ' <span style="opacity:.6;font-size:11px;">new</span>' : ''}<span class="x">✕</span></button>`);
    chip.onclick = () => {
      const day = planDay(k);
      day[mealKey] = day[mealKey].filter(n => n !== name);
      markPlanDeleted(k, mealKey, name);
      if (!MEAL_KEYS.some(m => day[m].length)) delete state.mealPlan[k];
      save(); render();
    };
    return chip;
  }

  function renderPlan() {
    setTitle('Meal plan');
    view.innerHTML = '';
    const c = el('<div></div>');
    c.appendChild(el(`<h1 class="large-title">Meal plan</h1><p class="subtitle">Plan the week together — everyone in the family sees the same plan.</p>`));

    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + planWeekOffset * 7);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const rangeLabel = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' – ' + end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const weekLabel = planWeekOffset === 0 ? 'This week' : (planWeekOffset === 1 ? 'Next week' : (planWeekOffset === -1 ? 'Last week' : rangeLabel));
    const head = el(`<div class="cal-head" style="margin-bottom:6px;">
      <button class="cal-nav" aria-label="Previous week">‹</button>
      <h3>${esc(weekLabel)}<span style="display:block;font-size:12px;font-weight:500;color:var(--text-2);text-align:center;">${esc(rangeLabel)}</span></h3>
      <button class="cal-nav" aria-label="Next week">›</button>
    </div>`);
    const [prev, next] = head.querySelectorAll('.cal-nav');
    prev.onclick = () => { planWeekOffset--; render(); };
    next.onclick = () => { planWeekOffset++; render(); };
    c.appendChild(head);

    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const k = isoDay(d);
      const isToday = k === isoDay(new Date());
      const card = el(`<div class="card" style="padding:14px 16px;">
        <div class="plan-day">${isToday ? '⭐ Today' : esc(d.toLocaleDateString(undefined, { weekday: 'long' }))} <span style="color:var(--text-3);font-weight:500;">· ${esc(d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</span></div>
      </div>`);
      const day = state.mealPlan[k];
      MEALS.forEach(meal => {
        const row = el(`<div class="meal-row"><div class="meal-label">${meal.emoji} ${meal.label}</div><div class="meal-chips"></div></div>`);
        const chips = $('.meal-chips', row);
        ((day && day[meal.key]) || []).forEach(name => chips.appendChild(mealChip(k, meal.key, name)));
        const add = el(`<button class="chip add" type="button">＋</button>`);
        add.onclick = () => openFoodPicker(`${meal.label} · ${isToday ? 'today' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`, (a) => {
          const dd = planDay(k);
          if (dd[meal.key].indexOf(a.name) === -1) dd[meal.key].push(a.name);
          unmarkPlanDeleted(k, meal.key, a.name);
          save(); render();
        });
        chips.appendChild(add);
        card.appendChild(row);
      });
      c.appendChild(card);
    }

    c.appendChild(el(`<p class="hint">⚠️ marks foods flagged “reaction” or “avoiding” — double-check before serving. “new” means it hasn't been tried yet: plan those earlier in the day so you can watch afterward.</p>`));
    view.appendChild(c);
  }

  /* ------------------------------ Timeline ------------------------------ */
  // 'list' (grouped by day, newest first) or 'calendar' (month grid).
  let tlView = (function () {
    try { return localStorage.getItem('tinyTastes.tlView') === 'calendar' ? 'calendar' : 'list'; } catch (e) { return 'list'; }
  })();
  let calCursor = null;   // {y, m} month being shown
  let calSelected = null; // dayKey of the tapped day

  function renderTimeline() {
    setTitle('Timeline');
    view.innerHTML = '';
    const c = el('<div></div>');
    c.appendChild(el(`<h1 class="large-title">Timeline</h1>`));

    const seg = el(`<div class="seg" style="margin-bottom:14px;">
      <button class="${tlView === 'list' ? 'active' : ''}" data-v="list">☰ List</button>
      <button class="${tlView === 'calendar' ? 'active' : ''}" data-v="calendar">📅 Calendar</button>
    </div>`);
    seg.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        tlView = b.dataset.v;
        try { localStorage.setItem('tinyTastes.tlView', tlView); } catch (e) {}
        render();
      };
    });
    c.appendChild(seg);

    const all = allExposures();
    if (!all.length) {
      c.appendChild(el(`<div class="empty"><div class="big">📅</div><p>No tastes logged yet.<br>Your history will appear here.</p></div>`));
      view.appendChild(c);
      return;
    }
    if (tlView === 'calendar') renderTlCalendar(c, all);
    else renderTlList(c, all);
    view.appendChild(c);
  }

  function tlRow(e) {
    const rx = REACTIONS.find(r => r.key === e.reaction) || REACTIONS[0];
    const row = el(`
      <button class="row">
        <span class="emoji">${esc(e.allergen.emoji)}</span>
        <span class="row-main">
          <div class="row-title">${esc(e.allergen.name)}</div>
          <div class="row-sub">${fmtTime(e.date)} · <span style="color:${rx.color}">${esc(rx.label)}</span>${e.amount ? ' · ' + esc(e.amount) : ''}</div>
        </span>
        <span class="chev">›</span>
      </button>`);
    row.onclick = () => openExposureDetail(e.allergen, e);
    return row;
  }

  function renderTlList(c, all) {
    let lastDay = null, dayBox = null;
    all.forEach(e => {
      const k = dayKey(e.date);
      if (k !== lastDay) {
        lastDay = k;
        dayBox = el(`<div class="tl-day"><div class="tl-date">${relativeDay(e.date)}</div><div class="list"></div></div>`);
        c.appendChild(dayBox);
      }
      $('.list', dayBox).appendChild(tlRow(e));
    });
  }

  function renderTlCalendar(c, all) {
    const byDay = new Map();
    all.forEach(e => {
      const k = dayKey(e.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(e);
    });

    const now = new Date();
    if (!calCursor) calCursor = { y: now.getFullYear(), m: now.getMonth() };
    const todayKey = dayKey(now.toISOString());
    if (!calSelected) calSelected = todayKey;

    const first = new Date(calCursor.y, calCursor.m, 1);
    const head = el(`<div class="cal-head">
      <button class="cal-nav" aria-label="Previous month">‹</button>
      <h3>${esc(first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))}</h3>
      <button class="cal-nav" aria-label="Next month">›</button>
    </div>`);
    const [prev, next] = head.querySelectorAll('.cal-nav');
    prev.onclick = () => { calCursor = calCursor.m === 0 ? { y: calCursor.y - 1, m: 11 } : { y: calCursor.y, m: calCursor.m - 1 }; render(); };
    next.onclick = () => { calCursor = calCursor.m === 11 ? { y: calCursor.y + 1, m: 0 } : { y: calCursor.y, m: calCursor.m + 1 }; render(); };

    const card = el(`<div class="card" style="padding:12px;"></div>`);
    card.appendChild(head);
    const grid = el(`<div class="cal-grid"></div>`);
    ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(d => grid.appendChild(el(`<div class="cal-dow">${d}</div>`)));
    for (let i = 0; i < first.getDay(); i++) grid.appendChild(el(`<div class="cal-cell empty"></div>`));
    const daysInMonth = new Date(calCursor.y, calCursor.m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const k = calCursor.y + '-' + calCursor.m + '-' + d;
      const entries = byDay.get(k) || [];
      const dots = entries.slice(0, 4).map(e => {
        const rx = REACTIONS.find(r => r.key === e.reaction) || REACTIONS[0];
        return `<i style="background:${rx.color}"></i>`;
      }).join('');
      const cell = el(`<button class="cal-cell ${k === todayKey ? 'today' : ''} ${k === calSelected ? 'selected' : ''}">
        <span>${d}</span><span class="dots">${dots}</span>
      </button>`);
      cell.onclick = () => { calSelected = k; render(); };
      grid.appendChild(cell);
    }
    card.appendChild(grid);
    c.appendChild(card);

    // tastes on the selected day
    const sel = byDay.get(calSelected) || [];
    const selParts = calSelected.split('-').map(Number);
    const selDate = new Date(selParts[0], selParts[1], selParts[2], 12);
    c.appendChild(el(`<div class="section-title">${esc(relativeDay(selDate.toISOString()))}</div>`));
    if (!sel.length) {
      c.appendChild(el(`<div class="card"><p style="margin:0;color:var(--text-2)">No tastes logged this day.</p></div>`));
    } else {
      const list = el('<div class="list"></div>');
      sel.slice().sort((x, y) => new Date(y.date) - new Date(x.date)).forEach(e => list.appendChild(tlRow(e)));
      c.appendChild(list);
    }
  }

  /* ------------------------------- Learn -------------------------------- */
  function neverFoodsHtml() {
    if (typeof NEVER_FOODS === 'undefined' || !Array.isArray(NEVER_FOODS) || !NEVER_FOODS.length) return '';
    const rows = NEVER_FOODS.map(([name, why, adapt]) => `
      <div style="padding:11px 0;border-bottom:0.5px solid var(--separator);">
        <div style="font-weight:600;font-size:15px;">${esc(name)}</div>
        <div style="font-size:12px;color:var(--red);margin:2px 0;">${esc(why)}</div>
        <div style="font-size:13px;color:var(--text-2);line-height:1.4;">↳ ${esc(adapt)}</div>
      </div>`).join('');
    return `
      <div class="section-title">⛔ ${NEVER_FOODS.length} foods never to feed babies</div>
      <div class="card">${rows}</div>`;
  }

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

        ${neverFoodsHtml()}

        <p class="disclaimer">Tiny Tastes provides general information for convenience only and is <strong>not a substitute for professional medical advice</strong>. Guidelines vary by country and child. Always follow your pediatrician's or allergist's guidance, especially if your baby has eczema, a known allergy, or a family history of allergies.</p>
      </div>
    `));
  }

  /* ----------------------------- Log sheet ------------------------------ */
  // Pass editExp (an existing exposure of allergenId) to edit it in place.
  // Split a stored exposure into { quantity, unit } for the amount picker.
  // Prefers the structured fields; otherwise best-effort parses legacy free
  // text like "½ teaspoon" so old logs stay editable without data loss.
  function parseAmount(exp) {
    if (!exp) return { quantity: '', unit: '' };
    if (exp.quantity != null || exp.unit != null) {
      return { quantity: (exp.quantity || '').trim(), unit: exp.unit || '' };
    }
    const raw = (exp.amount || '').trim();
    if (!raw) return { quantity: '', unit: '' };
    const lower = raw.toLowerCase();
    // Match against known units by their base word (unit minus the "(s)").
    const match = UNITS.find(u => {
      const base = u.replace('(s)', '').toLowerCase();
      return lower.includes(base);
    });
    if (match) {
      const base = match.replace('(s)', '').toLowerCase();
      const quantity = raw.slice(0, lower.indexOf(base)).trim();
      return { quantity, unit: match };
    }
    return { quantity: raw, unit: '' };
  }

  function openLogSheet(allergenId, editExp) {
    let reaction = editExp ? editExp.reaction : 'none';
    let symptoms = editExp ? editExp.symptoms.slice() : [];
    const body = el('<div></div>');

    // Food picker — search instead of a 150-entry dropdown. When logging a new
    // taste you can pick several foods at once (e.g. a mixed meal); editing an
    // existing entry stays locked to that one food.
    const editing = !!editExp;
    let chosen = allergenId ? state.allergens.filter(x => x.id === allergenId) : [];
    const foodField = el(`<div class="field"><label>${editing ? 'Which food?' : 'Which foods?'}</label>${editing ? '' : '<p class="hint" style="margin:-4px 0 8px;">Pick one or more — the details below apply to each.</p>'}<div id="ls-pick"></div></div>`);
    const pickBox = $('#ls-pick', foodField);
    function drawPick() {
      pickBox.innerHTML = '';
      // Show each already-picked food as a removable chip/row.
      chosen.forEach(food => {
        const row = el(`<div style="display:flex;align-items:center;gap:10px;background:var(--fill);border-radius:12px;padding:10px 14px;margin-bottom:8px;">
          <span style="font-size:24px;">${esc(food.emoji)}</span>
          <span style="flex:1;font-size:16px;font-weight:500;">${esc(food.name)}</span>
          ${editing ? '' : '<button class="edit-link" type="button">Remove</button>'}
        </div>`);
        const remove = $('.edit-link', row);
        if (remove) remove.onclick = () => { chosen = chosen.filter(x => x !== food); drawPick(); };
        pickBox.appendChild(row);
      });
      // When editing, the food is fixed. Otherwise always offer the search box
      // so more foods can be added to this taste.
      if (!editing) {
        const input = el(`<input type="search" placeholder="🔍 ${chosen.length ? 'Add another food…' : 'Search foods…'}" autocomplete="off"/>`);
        const results = el(`<div class="list" style="margin-top:8px;max-height:260px;overflow-y:auto;"></div>`);
        const drawResults = (q) => {
          results.innerHTML = '';
          q = (q || '').trim().toLowerCase();
          state.allergens
            .filter(a => !chosen.includes(a))
            .filter(a => !q || a.name.toLowerCase().includes(q) || (a.allergen || '').toLowerCase().includes(q))
            .sort((a, b) => a.name.localeCompare(b.name))
            .slice(0, 8)
            .forEach(a => {
              const r = el(`<button class="row" type="button"><span class="emoji">${esc(a.emoji)}</span><span class="row-main"><div class="row-title">${esc(a.name)}</div></span>${statusBadge(a)}</button>`);
              r.onclick = () => { chosen.push(a); drawPick(); };
              results.appendChild(r);
            });
          if (!results.children.length) results.appendChild(el(`<div style="padding:14px;color:var(--text-2);font-size:14px;">No foods match “${esc(q)}”.</div>`));
        };
        input.oninput = (ev) => drawResults(ev.target.value);
        drawResults('');
        pickBox.appendChild(input);
        pickBox.appendChild(results);
      }
    }
    drawPick();
    body.appendChild(foodField);

    body.appendChild(el(`<div class="field"><label>When</label><input id="ls-when" type="datetime-local" value="${editExp ? toLocalInput(editExp.date) : nowLocalInput()}" max="${nowLocalInput()}"/></div>`));
    // Amount: a quantity + a unit picked from a list, rather than free text.
    const amt = parseAmount(editExp);
    const amountField = el(`<div class="field">
      <label>Amount (optional)</label>
      <div style="display:flex;gap:8px;">
        <input id="ls-qty" type="text" inputmode="decimal" placeholder="e.g. ½" autocomplete="off" style="flex:0 0 40%;" value="${esc(amt.quantity)}"/>
        <select id="ls-unit" style="flex:1;">
          <option value=""${amt.unit ? '' : ' selected'}>Unit…</option>
          ${UNITS.map(u => `<option value="${esc(u)}"${amt.unit === u ? ' selected' : ''}>${esc(u)}</option>`).join('')}
        </select>
      </div>
    </div>`);
    body.appendChild(amountField);

    // reaction segmented
    body.appendChild(el(`<div class="field"><label>Reaction</label></div>`));
    const seg = el(`<div class="seg"></div>`);
    REACTIONS.forEach(r => {
      const b = el(`<button class="r-${r.key} ${r.key === reaction ? 'active' : ''}">${r.label}</button>`);
      b.onclick = () => { reaction = r.key; seg.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); toggleSymptoms(); };
      seg.appendChild(b);
    });
    body.appendChild(seg);

    // symptoms (only when reaction != none)
    const symWrap = el(`<div class="field" id="ls-symwrap" style="display:none;margin-top:14px;"><label>Symptoms seen</label><div class="chips" id="ls-syms"></div></div>`);
    const symBox = $('#ls-syms', symWrap);
    SYMPTOMS.forEach(s => {
      const ch = el(`<button class="chip ${symptoms.includes(s) ? 'active' : ''}" type="button">${esc(s)}</button>`);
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

    const notesField = el(`<div class="field"><label>Notes (optional)</label><textarea id="ls-notes" placeholder="How did it go? Anything to remember?"></textarea></div>`);
    if (editExp) $('textarea', notesField).value = editExp.notes;
    body.appendChild(notesField);

    const saveBtn = el(`<button class="btn">${editExp ? 'Save changes' : 'Save'}</button>`);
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
    toggleSymptoms();

    saveBtn.onclick = () => {
      if (!chosen.length) { alert('Pick a food first — search for it at the top of this form.'); return; }
      const whenVal = $('#ls-when', body).value;
      const qty = $('#ls-qty', body).value.trim();
      const unit = $('#ls-unit', body).value;
      const fields = {
        date: whenVal ? new Date(whenVal).toISOString() : new Date().toISOString(),
        quantity: qty,
        unit: unit,
        amount: [qty, unit].filter(Boolean).join(' '),
        reaction: reaction,
        symptoms: symptoms.slice(),
        notes: $('#ls-notes', body).value.trim(),
      };
      if (editExp) {
        const a = chosen[0];
        const ex = a.exposures.find(x => x.id === editExp.id);
        if (ex) Object.assign(ex, fields);
        recomputeStatus(a);
      } else {
        // Record the same taste against every selected food.
        chosen.forEach(a => {
          a.exposures.push(Object.assign({ id: uid() }, fields));
          recomputeStatus(a);
        });
      }
      save();
      scheduleWatchNotifications();
      closeSheet();
      render();
    };

    openSheet(editExp ? 'Edit taste of ' + a2name(allergenId) : 'Log a taste', body);
  }
  function a2name(id) { const a = state.allergens.find(x => x.id === id); return a ? a.name : 'food'; }

  function openAddFoodSheet() {
    const catOpts = CATEGORY_ORDER
      .map(cat => `<option value="${esc(cat)}"${cat === 'Fruits' ? ' selected' : ''}>${esc(cat)}</option>`)
      .join('');
    const body = el(`<div>
      <div class="field"><label>Food name</label><input id="af-name" type="text" placeholder="e.g. Kiwi" autocomplete="off"/></div>
      <div class="field"><label>Emoji (optional)</label><input id="af-emoji" type="text" placeholder="🥝" maxlength="2"/></div>
      <div class="field"><label>Category</label>
        <select id="af-cat">${catOpts}</select>
      </div>
      <div class="field"><label>Allergen family (optional)</label><input id="af-allergen" type="text" placeholder="e.g. Kiwi, Tree Nuts — leave blank if none" autocomplete="off"/></div>
      <div class="field"><label>Serving ideas (optional)</label><textarea id="af-ideas" placeholder="e.g. Soft ripe wedges, skin removed, sized for baby-led weaning"></textarea></div>
      <button class="btn" id="af-save">Add food</button>
    </div>`);
    $('#af-save', body).onclick = () => {
      const name = $('#af-name', body).value.trim();
      if (!name) { alert('Give the food a name first.'); return; }
      // Don't create a duplicate of a food that's already in the list.
      const existing = state.allergens.find(a => a.name.trim().toLowerCase() === name.toLowerCase());
      if (existing) {
        alert(`${existing.name} is already in your foods list.`);
        closeSheet(); detailId = existing.id; render();
        return;
      }
      // re-adding a previously deleted food lifts its tombstone
      state.deletedFoods = state.deletedFoods.filter(n => n !== name.toLowerCase());
      const food = {
        id: uid(), name,
        emoji: $('#af-emoji', body).value.trim() || '🍴',
        category: $('#af-cat', body).value || 'Other',
        allergen: $('#af-allergen', body).value.trim(),
        ideas: $('#af-ideas', body).value.trim(),
        status: 'not_started', notes: '', exposures: [],
      };
      state.allergens.push(food);
      save(); closeSheet();
      detailId = food.id; // jump straight to the new food so it's easy to log a taste
      render();
    };
    openSheet('Add a food', body);
  }

  /* ----------------------------- Settings ------------------------------- */
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `tiny-tastes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openSettings() {
    const body = el('<div></div>');
    const curTolerance = toleranceTarget();
    const tolOpts = [];
    for (let n = TOLERANCE_MIN; n <= TOLERANCE_MAX; n++) {
      tolOpts.push(`<option value="${n}"${n === curTolerance ? ' selected' : ''}>${n} clean ${n === 1 ? 'try' : 'tries'}</option>`);
    }
    body.appendChild(el(`
      <div class="field"><label>Baby's name</label><input id="st-name" type="text" value="${esc(state.child.name)}"/></div>
      <div class="field"><label>Date of birth</label><input id="st-dob" type="date" value="${esc(state.child.birthdate||'')}"/></div>
      <div class="field"><label>Clean tries before a food counts as tolerated</label><select id="st-tolerance">${tolOpts.join('')}</select><p class="hint">A food moves from “Introducing” to “Tolerated” after this many tries with no reaction.</p></div>
    `));
    const saveProfile = el(`<button class="btn secondary">Save profile</button>`);
    body.appendChild(saveProfile);

    body.appendChild(el(`<div class="section-title">Reminders</div>`));
    const notifOn = () => state.notifyWatch && notifsSupported() && Notification.permission === 'granted';
    const notifBtn = el(`<button class="btn secondary">${notifOn() ? '🔔 Watch-window alerts: On' : '🔕 Watch-window alerts: Off'}</button>`);
    body.appendChild(notifBtn);
    body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">Get a heads-up halfway through and an “all clear” at the end of the 2-hour watch window after a new food. Works while the app is open. On iPhone, install the app to your Home Screen first.</p>`));
    notifBtn.onclick = () => {
      if (notifOn()) {
        state.notifyWatch = false; save(); scheduleWatchNotifications();
        notifBtn.textContent = '🔕 Watch-window alerts: Off';
        return;
      }
      if (!notifsSupported()) { alert('Notifications aren’t available in this browser. On iPhone, add Tiny Tastes to your Home Screen (Share → Add to Home Screen) and enable alerts from there.'); return; }
      Notification.requestPermission().then(perm => {
        if (perm === 'granted') {
          state.notifyWatch = true; save(); scheduleWatchNotifications();
          notifBtn.textContent = '🔔 Watch-window alerts: On';
        } else {
          alert('Notifications are blocked for Tiny Tastes. Allow them in your browser/phone settings, then try again.');
        }
      });
    };

    body.appendChild(el(`<div class="section-title">Family sync</div>`));
    if (sync) {
      body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">✅ Connected — everyone with your family code sees the same log and can record feedings from their own phone. Changes sync automatically while the app is open.</p>`));
      const inviteBtn = el(`<button class="btn" style="margin-bottom:10px;">👨‍👩‍👧 Invite family</button>`);
      const disconnectBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">Disconnect this device</button>`);
      body.appendChild(inviteBtn); body.appendChild(disconnectBtn);
      inviteBtn.onclick = () => {
        const url = location.origin + location.pathname;
        const blob = inviteBlob();
        const text = `Help me track ${state.child.name}'s food introductions with Tiny Tastes 🥄\n\n1) Open this link in Safari: ${url}\n2) Tap Share → Add to Home Screen, then open Tiny Tastes from your Home Screen.\n3) On the welcome screen, tap “🔑 Join family” and paste this invite code:\n${blob}`;
        if (navigator.share) navigator.share({ title: 'Tiny Tastes', text: text }).catch(() => {});
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => alert('Invite copied — paste it to your family!'), () => alert(text));
        else alert(text);
      };
      disconnectBtn.onclick = () => {
        if (!confirm('Stop syncing on this device? Your data stays on the phone; the family copy is untouched.')) return;
        sync = null; saveSyncCfg(); closeSheet(); openSettings();
      };
    } else {
      body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">Let your partner and grandparents log feedings from their own phones — everyone shares one live food log. One person sets it up with a free Firebase database (5 minutes, see the README), then invites the rest.</p>`));
      const urlField = el(`<div class="field"><label>Database URL (setup — one person only)</label><input id="st-sync-url" type="url" placeholder="https://your-project-default-rtdb.firebaseio.com" autocomplete="off"/></div>`);
      const startBtn = el(`<button class="btn secondary" style="margin-bottom:14px;">🚀 Start family sync</button>`);
      const inviteField = el(`<div class="field"><label>Got an invite from family?</label><input id="st-invite" type="text" placeholder="Paste the invite code or link" autocomplete="off"/></div>`);
      const joinBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">🔑 Join with an invite</button>`);
      body.appendChild(urlField); body.appendChild(startBtn);
      body.appendChild(inviteField); body.appendChild(joinBtn);
      startBtn.onclick = () => {
        const url = $('#st-sync-url', body).value.trim();
        if (!/^https:\/\/.+/.test(url)) { alert('Paste your Firebase database URL first — it looks like https://your-project-default-rtdb.firebaseio.com (see the README for the 5-minute setup).'); return; }
        sync = { url: url, code: randomFamilyCode() };
        saveSyncCfg();
        syncNow(false);
        closeSheet(); openSettings();
        alert('Family sync is on! Now tap “Invite family” to add everyone else.');
      };
      joinBtn.onclick = () => {
        const cfg = parseInvite($('#st-invite', body).value);
        if (!cfg) { alert('That doesn’t look like a Tiny Tastes invite — paste the whole code or link from the invite message.'); return; }
        sync = cfg; sync.adopt = true; saveSyncCfg();
        syncNow(true); // adopt the family's existing data
        closeSheet(); openSettings();
      };
    }

    const shareDataBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">📤 Share my data (backup file)</button>`);
    body.appendChild(shareDataBtn);
    shareDataBtn.onclick = () => {
      const json = JSON.stringify(state, null, 2);
      const fname = `tiny-tastes-${new Date().toISOString().slice(0, 10)}.json`;
      const file = (typeof File !== 'undefined') ? new File([json], fname, { type: 'application/json' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Tiny Tastes backup', text: `${state.child.name}'s food history — open Tiny Tastes → Settings → Import backup.` }).catch(() => {});
      } else {
        exportBackup();
        alert('Backup downloaded — send the file to your family, and they can load it with Settings → Import backup.');
      }
    };

    body.appendChild(el(`<div class="section-title">Your data</div>`));
    body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">Everything is stored only on this device. Export a backup so you don't lose it (e.g. if you clear Safari, or to move to a new phone).</p>`));
    const exportBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">⬇︎ Export backup (.json)</button>`);
    const importBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">⬆︎ Import backup</button>`);
    const resetBtn = el(`<button class="btn danger">Reset everything</button>`);
    const fileInput = el(`<input type="file" accept="application/json,.json" style="display:none"/>`);
    body.appendChild(exportBtn); body.appendChild(importBtn); body.appendChild(resetBtn); body.appendChild(fileInput);

    if (FEEDBACK_EMAIL) {
      body.appendChild(el(`<div class="section-title">Feedback</div>`));
      body.appendChild(el(`<p class="hint" style="margin-bottom:10px;">Found a bug or have an idea? I'd love to hear it — this app is a work in progress.</p>`));
      const feedbackBtn = el(`<button class="btn secondary" style="margin-bottom:10px;">✉️ Send feedback</button>`);
      body.appendChild(feedbackBtn);
      feedbackBtn.onclick = () => {
        const subject = encodeURIComponent('Tiny Tastes feedback');
        const mailBody = encodeURIComponent(`\n\n— sent from Tiny Tastes ${APP_VERSION}`);
        location.href = `mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${mailBody}`;
      };
    }

    body.appendChild(el(`<p class="disclaimer">Tiny Tastes ${APP_VERSION} · a tracking tool that does not provide medical advice.</p>`));

    saveProfile.onclick = () => {
      state.child.name = $('#st-name', body).value.trim() || 'Baby';
      state.child.birthdate = $('#st-dob', body).value || '';
      state.toleranceTarget = clampTolerance($('#st-tolerance', body).value);
      // Re-evaluate every food against the new threshold (a lower target may
      // promote foods to "Tolerated"; a higher one is respected going forward).
      state.allergens.forEach(recomputeStatus);
      save(); closeSheet(); render();
    };
    exportBtn.onclick = exportBackup;
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = () => {
      const f = fileInput.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          // merge the catalog too — the backup may predate the spreadsheet foods
          const data = mergeCatalog(migrate(JSON.parse(reader.result)));
          if (!data) throw new Error('bad file');
          state = data; save(); scheduleWatchNotifications(); closeSheet(); render();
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
  if (state) scheduleWatchNotifications();
  if (sync) syncNow(false); // sync.adopt (set when joining) prefers family data
})();
