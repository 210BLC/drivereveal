// DriveReveal – floating "In Finder öffnen" button on Google Drive / Docs / Sheets / Slides
(() => {
  if (window.top !== window) return;               // only the main page, not embedded frames
  if (window.__driveRevealLoaded) return;
  window.__driveRevealLoaded = true;

  const ID_RE = /^[A-Za-z0-9_-]{10,128}$/;
  const IS_DRIVE = location.hostname === 'drive.google.com';

  function idFromLocation() {
    const m = location.pathname.match(/\/(?:d|folders)\/([^/]+)/);
    const id = m ? m[1] : new URLSearchParams(location.search).get('id');
    return id && ID_RE.test(id) ? id : null;
  }

  // In Drive's list/grid view a selected file carries its ID in data-id
  function selectedId() {
    if (!IS_DRIVE) return null;
    const el = document.querySelector(
      '[role="row"][aria-selected="true"][data-id],' +
      '[role="gridcell"][aria-selected="true"][data-id],' +
      '[role="option"][aria-selected="true"][data-id]'
    );
    const id = el && el.getAttribute('data-id');
    return id && ID_RE.test(id) ? id : null;
  }

  function current() {
    const sel = selectedId();
    if (sel) return { id: sel, selected: true };
    const id = idFromLocation();
    return id ? { id, selected: false } : null;
  }

  // Result messages (static text only – nothing from the page or the helper is inserted as HTML)
  const MESSAGES = {
    revealed:   ['Im Finder gezeigt ✓', 'Der lokale Pfad liegt in der Zwischenablage.'],
    opened:     ['Im Finder geöffnet ✓', 'Der lokale Pfad liegt in der Zwischenablage.'],
    notlocal:   ['Nicht lokal gefunden', 'Der Drive-Pfad liegt in der Zwischenablage.'],
    ambiguous:  ['Nicht eindeutig', 'Mehrere lokale Treffer – der Drive-Pfad liegt in der Zwischenablage.'],
    badname:    ['Ungewöhnlicher Dateiname', 'Aus Sicherheitsgründen bitte direkt in Drive suchen.'],
    notindrive: ['Nicht in deinem Drive', 'Nur »Für mich freigegeben«? Verknüpfung in »Meine Ablage« hinzufügen.'],
    nodb:       ['Drive für Desktop fehlt', 'Google Drive für Desktop starten und anmelden.'],
    nohelper:   ['Helper fehlt oder ist veraltet', 'Die Einrichtungsseite ist geöffnet – dort den Helper installieren.'],
    incomplete: ['Ordnerangaben unvollständig', 'Drive für Desktop kennt nicht alle Ordner – bitte direkt in Drive suchen.'],
    invalid:    ['Keine Datei erkannt', 'Datei öffnen oder in Drive eine Datei auswählen.'],
    error:      ['Hat nicht geklappt', 'Bitte nochmal versuchen.']
  };

  function showResult(status) {
    const [title, text] = MESSAGES[status] || MESSAGES.error;
    toastTitle.textContent = title;
    toastText.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
  }

  async function launch(id) {
    if (!ID_RE.test(id)) return;
    btn.classList.add('busy');
    showResult.pending = setTimeout(() => {
      toastTitle.textContent = 'Wird im Finder gezeigt …';
      toastText.textContent = '';
      toast.classList.add('show');
    }, 150);
    let status = 'error';
    try {
      const res = await chrome.runtime.sendMessage({ type: 'driveReveal:open', id });
      if (res && typeof res.status === 'string') status = res.status;
    } catch (e) { /* extension reloaded – keep 'error' */ }
    clearTimeout(showResult.pending);
    btn.classList.remove('busy');
    showResult(status);
  }

  // ---------- UI ----------
  const host = document.createElement('div');
  host.id = 'drive-reveal-root';
  host.style.cssText = 'all:initial;position:fixed;right:0;top:0;z-index:2147483000;';
  const root = host.attachShadow({ mode: 'closed' });

  const GLYPH = `
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M3 7.2c0-.9.7-1.6 1.6-1.6h3.8c.5 0 .9.2 1.2.5l1 1.1h4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M3 9.6c0-.8.7-1.5 1.5-1.5H11M3 9.6v8c0 .9.7 1.6 1.6 1.6h12.8c.9 0 1.6-.7 1.6-1.6v-4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M14.5 10.5 21 4M16.2 3.9H21v4.8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  root.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif; }
      .wrap { position: fixed; right: 0; transform: translateY(-50%); display: flex; align-items: center; pointer-events: none; }
      .btn {
        pointer-events: auto;
        display: flex; align-items: center; gap: 10px;
        height: 46px; padding: 0 14px 0 12px;
        border: 0; border-radius: 23px 0 0 23px;
        color: #fff; cursor: pointer; user-select: none;
        background: linear-gradient(135deg, #6D5BFF 0%, #3B6BF6 55%, #14B8C8 100%);
        box-shadow: 0 8px 24px rgba(20, 30, 90, .28), 0 1px 0 rgba(255,255,255,.25) inset;
        transform: translateX(calc(100% - 46px));
        transition: transform .28s cubic-bezier(.2,.8,.2,1), box-shadow .2s, opacity .2s;
        touch-action: none;
      }
      .wrap:hover .btn, .btn:focus-visible, .btn.busy { transform: translateX(0); }
      .btn:hover { box-shadow: 0 10px 30px rgba(20, 30, 90, .38), 0 1px 0 rgba(255,255,255,.3) inset; }
      .btn:active { filter: brightness(.95); }
      .btn:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
      .icon { flex: none; width: 22px; height: 22px; display: grid; place-items: center; }
      .label { display: flex; flex-direction: column; line-height: 1.15; white-space: nowrap; }
      .title { font-size: 13.5px; font-weight: 600; letter-spacing: .1px; }
      .sub { font-size: 11px; opacity: .82; }
      kbd { font: inherit; font-size: 10.5px; padding: 1px 5px; margin-left: 4px; border-radius: 5px; background: rgba(255,255,255,.2); }
      .creator { flex: none; width: 18px; height: 18px; margin-left: 2px; padding-left: 10px; box-sizing: content-box;
        border-left: 1px solid rgba(255,255,255,.28); background: var(--creator) no-repeat right center / 18px 18px; opacity: .9; }
      .toast .creator { position: absolute; right: 10px; bottom: 9px; width: 14px; height: 14px; padding: 0; border: 0;
        background-size: 14px 14px; opacity: .45; }
      .toast { padding-right: 32px !important; }
      .grip { width: 4px; height: 18px; margin-left: 4px; border-left: 2px dotted rgba(255,255,255,.55); cursor: ns-resize; }
      .hidden { opacity: 0; pointer-events: none !important; transform: translateX(110%) !important; }

      .toast {
        position: fixed; right: 18px; bottom: 22px; max-width: 320px;
        display: flex; gap: 10px; align-items: flex-start;
        padding: 12px 14px; border-radius: 14px;
        background: rgba(22, 24, 38, .92); color: #fff;
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 12px 34px rgba(0,0,0,.3);
        font-size: 13px; line-height: 1.35;
        opacity: 0; transform: translateY(8px); transition: opacity .2s, transform .2s;
        pointer-events: none;
      }
      .toast.show { opacity: 1; transform: translateY(0); }
      .toast b { display: block; font-weight: 600; margin-bottom: 2px; }
      .toast small { display: block; }
      .toast .dot { flex: none; width: 26px; height: 26px; border-radius: 8px; display: grid; place-items: center;
        background: linear-gradient(135deg, #6D5BFF, #14B8C8); }
      .toast small { opacity: .75; }
    </style>
    <div class="wrap hidden" part="wrap">
      <button class="btn" type="button" title="Im Finder öffnen (⌥⇧F) – zum Verschieben am Rand ziehen">
        <span class="icon">${GLYPH}</span>
        <span class="label">
          <span class="title">In Finder öffnen</span>
          <span class="sub">Pfad wird kopiert<kbd>⌥⇧F</kbd></span>
        </span>
        <span class="creator" aria-hidden="true"></span>
        <span class="grip" aria-hidden="true"></span>
      </button>
    </div>
    <div class="toast" role="status" aria-live="polite">
      <span class="dot">${GLYPH.replace('width="20" height="20"', 'width="16" height="16"')}</span>
      <span class="msg"><b class="t"></b><small class="x"></small></span>
      <span class="creator" aria-hidden="true"></span>
    </div>`;
  host.style.setProperty('--creator', `url("${chrome.runtime.getURL('icons/creator.png')}")`);

  const wrap = root.querySelector('.wrap');
  const btn = root.querySelector('.btn');
  const sub = root.querySelector('.sub');
  const toast = root.querySelector('.toast');
  const toastTitle = root.querySelector('.msg .t');
  const toastText = root.querySelector('.msg .x');
  let toastTimer;

  function reveal() {
    const c = current();
    if (!c) { showResult('invalid'); return false; }
    launch(c.id);
    return true;
  }

  // ---------- vertical position (drag) ----------
  let topPct = 72;
  function applyTop() { wrap.style.top = topPct + '%'; }
  applyTop();
  try {
    chrome.storage.local.get('driveRevealTop', (v) => {
      if (v && typeof v.driveRevealTop === 'number') { topPct = v.driveRevealTop; applyTop(); }
    });
  } catch (e) { /* storage unavailable */ }

  let drag = null;
  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    drag = { y: e.clientY, startTop: topPct, moved: false, id: current() };
    btn.setPointerCapture(e.pointerId);
  });
  btn.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) {
      topPct = Math.min(92, Math.max(8, drag.startTop + (dy / window.innerHeight) * 100));
      applyTop();
    }
  });
  btn.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) {
      try { chrome.storage.local.set({ driveRevealTop: topPct }); } catch (err) {}
      return;
    }
    // Use the file that was selected when the click started (Drive may clear selection on click)
    if (d.id) {
      launch(d.id.id);
    } else {
      reveal();
    }
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); }
  });
  // Keep Drive from treating clicks on the button as clicks into its file list
  ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu'].forEach((t) =>
    host.addEventListener(t, (e) => e.stopPropagation())
  );

  // ---------- show/hide as the page changes (Drive is a single-page app) ----------
  let lastKey = '';
  function refresh() {
    const c = current();
    const visible = !!c && !document.fullscreenElement;
    wrap.classList.toggle('hidden', !visible);
    const key = c ? c.id + (c.selected ? 's' : '') : '';
    if (key !== lastKey) {
      lastKey = key;
      sub.firstChild.textContent = c && c.selected ? 'Auswahl · Pfad wird kopiert' : 'Pfad wird kopiert';
    }
  }
  setInterval(refresh, 600);
  document.addEventListener('fullscreenchange', refresh);

  (document.body || document.documentElement).appendChild(host);
  refresh();

  // Toolbar button / keyboard shortcut from the background worker
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'driveReveal:reveal') sendResponse({ ok: reveal() });
  });
})();
